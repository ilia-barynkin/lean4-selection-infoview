#!/usr/bin/env bash

set -euo pipefail
project_dir=$(cd -- "$(dirname -- "$0")/.." && pwd -P)
cd -- "$project_dir"

VER="${1:-$(node -p "require('./companion/package.json').version")}"
echo $VER

cd /mnt/repos/repos/lean4-selection-infoview/companion
npx --yes @vscode/vsce package --no-dependencies --allow-missing-repository --out ../lean-selection-infoview-$VER.vsix
