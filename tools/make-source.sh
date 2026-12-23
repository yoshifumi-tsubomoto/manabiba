#!/bin/bash
# 配布用：仕様書の索引と、ソースコード一式（docs/manabiba-source.zip）を作り直す。版を上げるたびに実行する
set -e
cd "$(dirname "$0")/.."
V=$(sed -n "s/^const APP_VERSION = '\(.*\)';.*/\1/p" gas/Code.gs)
grep -q "\"version\": *\"$V\"" docs/version.json || { echo "× docs/version.json の版が $V ではありません"; exit 1; }
head -1 NOTICE | grep -q "v$V " || { echo "× NOTICE の版が $V ではありません"; exit 1; }
node tools/check.js && node tools/index.js --parts
D=$(mktemp -d); T="$D/manabiba-v$V"; mkdir -p "$T/docs"
cp -r README.md CLAUDE.md LICENSE NOTICE gas ink guide spec tools parts "$T/"; cp -r docs/demo "$T/docs/"
cp spec/SPEC.md "$T/spec/SPEC.txt"
rm -f docs/manabiba-source.zip; (cd "$D" && zip -qrX - "manabiba-v$V") > docs/manabiba-source.zip
rm -rf "$D"; echo "docs/manabiba-source.zip（v$V、$(du -h docs/manabiba-source.zip | cut -f1)）"
