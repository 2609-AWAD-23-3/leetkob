import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createApp } from '../../dist/api/app.js';
import * as sharedConfig from '../../dist/shared/config.js';

const ROOT = process.cwd();
const VALID_COMMIT = 'A1B2C3D4E5F60718293A4B5C6D7E8F9012345678';
const VALID_COMMIT_LOWER = VALID_COMMIT.toLowerCase();

test('GET /version requires no auth, sets Cache-Control: no-store, and returns build version metadata', async (t) => {
  assert.equal(
    typeof sharedConfig.loadBuildVersion,
    'function',
    'loadBuildVersion must be exported from src/shared/config.ts',
  );
  const version = sharedConfig.loadBuildVersion({
    APP_BUILD_COMMIT: VALID_COMMIT,
    APP_BUILD_TAG: 'pa5',
    APP_BUILD_BUILT_AT: '2026-12-16T10:00:00Z',
    SECRET_API_KEY: 'must-not-leak',
  });
  const app = createApp({ version });
  t.after(() => app.close());

  const res = await app.inject({ method: 'GET', url: '/version' });
  assert.equal(res.statusCode, 200);
  assert.match(res.headers['content-type'] ?? '', /^application\/json\b/i);
  assert.equal(res.headers['cache-control'], 'no-store');
  assert.deepEqual(res.json(), {
    commit: VALID_COMMIT_LOWER,
    shortCommit: VALID_COMMIT_LOWER.slice(0, 7),
    tag: 'pa5',
    builtAt: '2026-12-16T10:00:00Z',
  });
});

test('loadBuildVersion returns tag: null when APP_BUILD_TAG is empty or unset', () => {
  assert.equal(typeof sharedConfig.loadBuildVersion, 'function');
  const fromEmpty = sharedConfig.loadBuildVersion({
    APP_BUILD_COMMIT: `  ${VALID_COMMIT}  `,
    APP_BUILD_TAG: '   ',
    APP_BUILD_BUILT_AT: '2026-12-05T01:00:00Z',
  });
  assert.deepEqual(fromEmpty, {
    commit: VALID_COMMIT_LOWER,
    shortCommit: VALID_COMMIT_LOWER.slice(0, 7),
    tag: null,
    builtAt: '2026-12-05T01:00:00Z',
  });

  const fromUnset = sharedConfig.loadBuildVersion({
    APP_BUILD_COMMIT: VALID_COMMIT_LOWER,
  });
  assert.deepEqual(fromUnset, {
    commit: VALID_COMMIT_LOWER,
    shortCommit: VALID_COMMIT_LOWER.slice(0, 7),
    tag: null,
    builtAt: 'unknown',
  });
});

test('loadBuildVersion returns commit: "unknown" and tag: null when commit is missing or malformed', () => {
  assert.equal(typeof sharedConfig.loadBuildVersion, 'function');
  for (const badCommit of [
    undefined,
    '',
    '   ',
    'abc1234',
    `${'z'.repeat(40)}`,
  ]) {
    const version = sharedConfig.loadBuildVersion({
      ...(badCommit === undefined ? {} : { APP_BUILD_COMMIT: badCommit }),
      APP_BUILD_TAG: 'pa5',
      APP_BUILD_BUILT_AT: '2026-12-05T01:00:00Z',
    });
    assert.deepEqual(version, {
      commit: 'unknown',
      shortCommit: 'unknown',
      tag: null,
      builtAt: '2026-12-05T01:00:00Z',
    });
  }
});

test('GET /version falls back to process.env when AppOptions.version is omitted', async (t) => {
  const prevCommit = process.env.APP_BUILD_COMMIT;
  const prevTag = process.env.APP_BUILD_TAG;
  const prevBuiltAt = process.env.APP_BUILD_BUILT_AT;
  process.env.APP_BUILD_COMMIT = VALID_COMMIT_LOWER;
  delete process.env.APP_BUILD_TAG;
  process.env.APP_BUILD_BUILT_AT = '2026-12-05T01:30:00Z';
  t.after(() => {
    if (prevCommit === undefined) delete process.env.APP_BUILD_COMMIT;
    else process.env.APP_BUILD_COMMIT = prevCommit;
    if (prevTag === undefined) delete process.env.APP_BUILD_TAG;
    else process.env.APP_BUILD_TAG = prevTag;
    if (prevBuiltAt === undefined) delete process.env.APP_BUILD_BUILT_AT;
    else process.env.APP_BUILD_BUILT_AT = prevBuiltAt;
  });

  const app = createApp();
  t.after(() => app.close());

  const res = await app.inject({ method: 'GET', url: '/version' });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.json(), {
    commit: VALID_COMMIT_LOWER,
    shortCommit: VALID_COMMIT_LOWER.slice(0, 7),
    tag: null,
    builtAt: '2026-12-05T01:30:00Z',
  });
});

test('PA05 deployment files configure SSE without compression, SPA /app/, and build args', () => {
  const caddyfile = readFileSync(join(ROOT, 'deploy/Caddyfile'), 'utf8');
  const sseMatch = caddyfile.match(/handle\s+@sse\s*\{([\s\S]*?)\n\t\}/);
  assert.ok(
    caddyfile.includes('/labs/*/submissions/mine/events'),
    'Caddyfile must route SSE path /labs/*/submissions/mine/events explicitly',
  );
  assert.ok(sseMatch, 'Caddyfile must define an exclusive handle @sse block');
  assert.match(sseMatch[1], /reverse_proxy\s+api:3000/);
  assert.match(sseMatch[1], /flush_interval\s+-1/);
  assert.doesNotMatch(
    sseMatch[1],
    /\bencode\b/,
    'SSE handler must not apply compression',
  );

  const assetsMatch = caddyfile.match(
    /handle_path\s+\/app\/assets\/\*\s*\{([\s\S]*?)\n\t\}/,
  );
  assert.ok(
    assetsMatch,
    'Caddyfile must define an exclusive handle_path /app/assets/* block',
  );
  assert.doesNotMatch(
    assetsMatch[1],
    /\btry_files\b/,
    'Stale hashed asset requests must return 404, never fallback to index.html',
  );
  assert.match(assetsMatch[1], /\bfile_server\b/);

  const appMatch = caddyfile.match(
    /handle_path\s+\/app\/\*\s*\{([\s\S]*?)\n\t\}/,
  );
  assert.ok(appMatch, 'Caddyfile must define handle_path /app/*');
  assert.match(appMatch[1], /try_files\s+\{path\}\s+\/index\.html/);
  assert.match(appMatch[1], /Content-Security-Policy\s+"default-src 'self'"/);
  assert.match(appMatch[1], /Cache-Control\s+"no-cache"/);
  assert.match(caddyfile, /reverse_proxy\s+api:3000/);

  const deployScript = readFileSync(join(ROOT, 'deploy/deploy.sh'), 'utf8');
  const buildPos = deployScript.indexOf(
    'docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" build',
  );
  const stopPos = deployScript.indexOf('stop api worker');
  assert.ok(
    buildPos !== -1 && stopPos !== -1 && buildPos < stopPos,
    'deploy.sh must build images before stopping api/worker',
  );
  assert.match(deployScript, /up\s+-d\s+--no-build/);

  const rollbackScript = readFileSync(join(ROOT, 'deploy/rollback.sh'), 'utf8');
  assert.match(rollbackScript, /git fetch origin --tags/);
  assert.match(rollbackScript, /cp deploy\/deploy\.sh/);

  const apiDockerfile = readFileSync(
    join(ROOT, 'docker/api.Dockerfile'),
    'utf8',
  );
  for (const pair of [
    ['BUILD_COMMIT', 'APP_BUILD_COMMIT'],
    ['BUILD_TAG', 'APP_BUILD_TAG'],
    ['BUILD_BUILT_AT', 'APP_BUILD_BUILT_AT'],
  ]) {
    assert.ok(apiDockerfile.includes(`ARG ${pair[0]}`));
    assert.ok(apiDockerfile.includes(`${pair[1]}=$${pair[0]}`));
  }

  const compose = readFileSync(join(ROOT, 'deploy/compose.yml'), 'utf8');
  assert.match(compose, /BUILD_COMMIT:\s*\$\{BUILD_COMMIT:-unknown\}/);
  assert.match(compose, /BUILD_TAG:\s*\$\{BUILD_TAG:-\}/);
  assert.match(compose, /BUILD_BUILT_AT:\s*\$\{BUILD_BUILT_AT:-unknown\}/);
  assert.match(compose, /dockerfile:\s*docker\/caddy\.Dockerfile/);
});
