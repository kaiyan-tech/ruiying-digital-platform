#!/usr/bin/env bash
set -euo pipefail

echo "▶ [1/4] Typecheck..."
pnpm typecheck

echo "▶ [2/4] Build..."
pnpm build

echo "▶ [3/4] Unit Tests..."
pnpm test

echo "▶ [4/4] Prettier Format Check..."
pnpm format:check

echo "✅ Local CI passed."
