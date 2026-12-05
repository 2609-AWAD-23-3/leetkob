#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="${ROOT_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
cd "$ROOT_DIR"

ENV_FILE="${ENV_FILE:-deploy/.env}"
COMPOSE_FILE="deploy/compose.yml"
BACKUP_DIR="${BACKUP_DIR:-$HOME/backups}"
VERIFY_VERSION="${VERIFY_VERSION:-1}"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Missing $ENV_FILE. Copy deploy/.env.example to deploy/.env first." >&2
  exit 1
fi

BUILD_COMMIT="$(git rev-parse HEAD)"
if [[ ! "$BUILD_COMMIT" =~ ^[0-9a-f]{40}$ ]]; then
  echo "Invalid BUILD_COMMIT: $BUILD_COMMIT" >&2
  exit 1
fi

BUILD_TAG="$(git describe --tags --exact-match 2>/dev/null || true)"
BUILD_BUILT_AT="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

export BUILD_COMMIT BUILD_TAG BUILD_BUILT_AT

# Pre-build images before stopping running containers so npm ci / vite build cause zero downtime
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" build

# Pre-deploy Postgres backup when database container is already running
if docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" ps --status running --services 2>/dev/null | grep -qx 'postgres'; then
  mkdir -p "$BACKUP_DIR"
  BACKUP_FILE="$BACKUP_DIR/backup-$(date -u +%Y%m%dT%H%M%SZ)-${BUILD_COMMIT:0:7}.sql"
  docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T postgres \
    sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' > "$BACKUP_FILE"
  echo "Saved pre-deploy Postgres backup to $BACKUP_FILE"
fi

# Stop api and worker together so schema and runtime versions stay aligned during container swap
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" stop api worker >/dev/null 2>&1 || true

docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" up -d --no-build

# Verify /health (and /version when VERIFY_VERSION=1) inside api container
for _ in $(seq 1 30); do
  if docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T api node -e "
    const verifyVersion = '$VERIFY_VERSION' === '1';
    Promise.all([
      fetch('http://127.0.0.1:3000/health').then((r) => { if (!r.ok) process.exit(1); }),
      verifyVersion
        ? fetch('http://127.0.0.1:3000/version').then(async (r) => {
            if (!r.ok) process.exit(1);
            const body = await r.json();
            if (body.commit !== '$BUILD_COMMIT' || body.commit === 'unknown') process.exit(1);
          })
        : Promise.resolve(),
    ]).catch(() => process.exit(1));
  " >/dev/null 2>&1; then
    echo "Verified API /health (verifyVersion=$VERIFY_VERSION, commit=$BUILD_COMMIT, tag=${BUILD_TAG:-null}, builtAt=$BUILD_BUILT_AT)"
    exit 0
  fi
  sleep 2
done

echo "Deploy verification failed: /health or /version did not match commit=$BUILD_COMMIT" >&2
exit 1
