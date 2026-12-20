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

# Keep deploy logic in a temp script so rolling back to pre-T07 refs still works
TMP_DEPLOY="$(mktemp)"
trap 'rm -f "$TMP_DEPLOY"' EXIT
cp deploy/deploy.sh "$TMP_DEPLOY"

git fetch origin --tags
CHECKOUT_REF="$TARGET_REF"
if git show-ref --verify --quiet "refs/remotes/origin/$TARGET_REF"; then
  CHECKOUT_REF="origin/$TARGET_REF"
fi
git checkout --detach "$CHECKOUT_REF"

VERIFY_VERSION=0
if grep -q "'/version'" src/api/app.ts 2>/dev/null; then
  VERIFY_VERSION=1
fi

ROOT_DIR="$ROOT_DIR" VERIFY_VERSION="$VERIFY_VERSION" bash "$TMP_DEPLOY"

echo "Rollback deploy complete at $(git rev-parse HEAD) (verifyVersion=$VERIFY_VERSION)."
echo "Verify public /health, /version (if supported), /app/, and restore a DB backup from ~/backups/ if schema compatibility requires it."
