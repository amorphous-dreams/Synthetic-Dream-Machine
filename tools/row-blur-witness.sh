#!/usr/bin/env bash
# row-blur-witness — the word "row" burns out of the house's own words (operator ruling 2026-12-10), held per area to a
# floor that only lowers, with every persisted name still carrying the word named as owed. The walk, its exception
# class and its ratchet live in tools/row-blur-witness.mjs; this entry enrols it in tools/witness-all.sh by name.
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1
exec node tools/row-blur-witness.mjs "$@"
