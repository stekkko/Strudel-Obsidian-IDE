#!/usr/bin/env bash

set -euo pipefail

if [[ ! -f .env ]]; then
  echo "Error: .env is missing. Copy .env.example and configure a disposable target vault." >&2
  exit 1
fi
source ./.env

if [ "${1:-}" = "prod" ]; then
  TARGET_DIR="${TARGET_VAULT_DIR:-}"
  echo ">>> Building for PROD vault"
else
  TARGET_DIR="${TARGET_TEST_VAULT_DIR:-}"
  echo ">>> Building for TEST vault"
fi

if [ -z "$TARGET_DIR" ]; then
    echo "Error: Target directory is not defined. Check your .env file."
    exit 1
fi

PLUGIN_DIR="."
RELEASE_DIR="$PLUGIN_DIR/.release/strudel-repl"

echo "--- Building Strudel Obsidian Plugin ---"

if [ ! -d "node_modules" ]; then
  echo "Error: dependencies are missing. Run 'npm ci --ignore-scripts' explicitly." >&2
  exit 1
fi

echo "Running verified package build..."
npm run package

echo "--- Copying Plugin Files to Test Vault ---"

mkdir -p "$TARGET_DIR"
echo "Ensured target directory exists: $TARGET_DIR"

for artifact in main.js manifest.json styles.css; do
  cp "$RELEASE_DIR/$artifact" "$TARGET_DIR/$artifact"
  cmp "$RELEASE_DIR/$artifact" "$TARGET_DIR/$artifact"
  echo "Copied and verified $artifact"
done

echo "--- Plugin Build and Copy Complete ---"
echo "Plugin files are ready in: $TARGET_DIR"

