#!/usr/bin/env bash
# row-blur-witness — the house never says "row" for its own things; the reader and its law live in tools/row-blur-witness.mjs.
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1
exec node tools/row-blur-witness.mjs
