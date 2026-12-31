#!/usr/bin/env bash
# packs mod/ into mod.zip, as Phigros++ installs it: init.lua and mod.json at its root, and nothing else than the mod
#   test/pack.sh 0.1.0-alpha.1
set -euo pipefail
cd "$(dirname "$0")/.."

grep -qF "version = \"$1\"" mod/config.lua || { echo "mod/config.lua isn't version $1" >&2; exit 1; }
if grep -qF "example.workers.dev" mod/config.lua; then echo "mod/config.lua has no server yet" >&2; exit 1; fi

rm -f mod.zip
(cd mod && zip -qrX ../mod.zip . -x '.*' '*/.*' 'sounds/README.md')
files=$(unzip -Z1 mod.zip | grep -v '/$')
grep -qx "init.lua" <<<"$files" || { echo "init.lua isn't at the root of mod.zip" >&2; exit 1; }
grep -qx "mod.json" <<<"$files" || { echo "mod.json isn't at the root of mod.zip" >&2; exit 1; }
if other=$(grep -vE '\.lua$|^mod\.json$|^sounds/(heartbeat|tick|sweep|ready|pick|ban|last|rise|win|lose)\.ogg$|^lights\.(mp4|jpg)$' <<<"$files"); then echo "mod.zip has files it shouldn't: $other" >&2; exit 1; fi
echo "$files"
