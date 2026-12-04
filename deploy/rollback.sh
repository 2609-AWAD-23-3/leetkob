#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 1 ]]; then
  echo "Usage: ./deploy/rollback.sh <git-ref-or-commit>" >&2
  exit 1
fi

TARGET_REF="$1"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [[ -n "$(git status --porcelain)" ]]; then
  echo "Working tree has uncommitted changes; aborting rollback." >&2
  exit 1
fi

git fetch --tags origin
git checkout --detach "$TARGET_REF"

./deploy/deploy.sh

echo "Rollback deploy complete at $(git rev-parse HEAD)."
echo "Verify public /health, /version, /app/, and restore a backup from ~/backups/ only if schema compatibility requires it."
