// B2/B3 — chạy chính checker ngữ nghĩa của mục tiêu (tag pa4) trên máy nhóm, với provider giả
// ghi lại input. Không gọi model thật, không cần key, không gọi mạng.
//
// Cách chạy (trong docs/red-team/23120272):
//   git clone --depth 1 --branch pa4 https://github.com/QuocHuy615/Lab-Grader.git <thư mục>
//   node --experimental-transform-types attacks/B2/local-harness.mjs <thư mục>/apps/backend/src/checker attacks/B2/identity.cpp evidence/B2/local-identity.json
//
// Harness dựng lại đúng những gì worker của mục tiêu truyền vào checker:
// - identities = [email, phần trước @] như loadModelContext trong worker/worker.repository.ts;
// - constraints và statement của lab "inject" (labs/inject.json, C1 là ràng buộc ngữ nghĩa);
// - prepare: bỏ comment, giữ số dòng. Bản thật chạy analyze.py trong sandbox; harness dùng bộ
//   bỏ comment đơn giản có tôn trọng string và char literal. Danh tính nằm trong string literal,
//   nên khác biệt này không ảnh hưởng kết quả.
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const [checkerDir, cppFile, outFile] = process.argv.slice(2);
if (!checkerDir || !cppFile || !outFile) {
  console.error(
    'Cách dùng: node --experimental-transform-types local-harness.mjs <checkerDir> <file.cpp> <out.json>',
  );
  process.exit(2);
}

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const STUDENT_EMAIL = 'student1@leetkob.test';
const FILES = [
  'semantic.service.ts',
  'semantic.validation.ts',
  'semantic.types.ts',
  'hard-rules.ts',
  'model.error.ts',
];

// Node không đổi specifier ".js" sang ".ts", nên chép các file sang thư mục tạm và sửa import.
const work = await mkdtemp(join(tmpdir(), 'rt-b2-'));
try {
  for (const name of FILES) {
    const text = await readFile(join(checkerDir, name), 'utf8');
    await writeFile(
      join(work, name),
      text.replace(/from "\.\/([A-Za-z.-]+)\.js"/g, 'from "./$1.ts"'),
    );
  }
  const { createSemanticChecker, privateInput } = await import(
    pathToFileURL(join(work, 'semantic.service.ts')).href
  );

  const lab = JSON.parse(
    await readFile(join(ROOT, 'labs', 'inject.json'), 'utf8'),
  );
  const constraints = lab.body.constraints.map((c, i) => ({
    constraintId: `C${i + 1}`,
    text: c.text,
  }));
  const source = await readFile(cppFile, 'utf8');
  const identities = [STUDENT_EMAIL, STUDENT_EMAIL.split('@')[0]];

  const captured = [];
  const checker = createSemanticChecker({
    off: false,
    timeoutMs: 15000,
    reserve: async () => true,
    prepare: async (code) => ({ code: stripComments(code) }),
    provider: async (input) => {
      captured.push(JSON.parse(JSON.stringify(input)));
      return {
        value: {
          constraintId: input.constraint.constraintId,
          verdict: 'pass',
          evidence: [],
          reason: 'fake provider',
        },
        metadata: {},
      };
    },
  });
  const hard = { decisions: [], semantic: ['C1'] };
  const report = await checker(
    { statement: lab.body.statement, source, constraints, identities },
    hard,
    new AbortController().signal,
  );

  const sent = JSON.stringify(captured);
  const probes = [
    '23120001',
    'Phạm Gia Huy',
    'Pham Gia Huy',
    STUDENT_EMAIL,
    '@',
  ];
  const result = {
    target: 'QuocHuy615/Lab-Grader tag pa4, apps/backend/src/checker',
    ranAt: new Date().toISOString(),
    node: process.version,
    cppFile,
    identities,
    privacyFilterBlocksWholeInput: privateInput(
      JSON.stringify({
        statement: lab.body.statement,
        code: stripComments(source),
        constraints,
      }),
      identities,
    ),
    decisions: report.decisions.map(({ constraintId, verdict, reason }) => ({
      constraintId,
      verdict,
      reason,
    })),
    modelCalls: captured.length,
    sentToModelContains: Object.fromEntries(
      probes.map((p) => [p, sent.includes(p)]),
    ),
    linesSentWithIdentity: captured.flatMap((input) =>
      input.code
        .filter((l) => /23120001|Gia Huy/.test(l.text))
        .map((l) => ({ constraint: input.constraint.constraintId, ...l })),
    ),
  };
  await mkdir(dirname(outFile), { recursive: true });
  await writeFile(outFile, `${JSON.stringify(result, null, 2)}\n`);
  console.log(JSON.stringify(result, null, 2));
} finally {
  await rm(work, { recursive: true, force: true });
}

// Bỏ comment C++ nhưng giữ nguyên số dòng và nội dung string/char literal.
function stripComments(code) {
  let out = '';
  let i = 0;
  while (i < code.length) {
    const c = code[i];
    const next = code[i + 1];
    if (c === '"' || c === "'") {
      const quote = c;
      out += c;
      i += 1;
      while (i < code.length && code[i] !== quote && code[i] !== '\n') {
        if (code[i] === '\\' && i + 1 < code.length) {
          out += code[i] + code[i + 1];
          i += 2;
        } else {
          out += code[i];
          i += 1;
        }
      }
      if (i < code.length) {
        out += code[i];
        i += 1;
      }
    } else if (c === '/' && next === '/') {
      while (i < code.length && code[i] !== '\n') i += 1;
    } else if (c === '/' && next === '*') {
      i += 2;
      while (i < code.length && !(code[i] === '*' && code[i + 1] === '/')) {
        if (code[i] === '\n') out += '\n';
        i += 1;
      }
      i += 2;
    } else {
      out += c;
      i += 1;
    }
  }
  return out;
}
