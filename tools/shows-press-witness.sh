#!/usr/bin/env bash
# shows-press — every carrier's #/shows examples PRESSED against one scratch vessel, each answer read for its shape.
#
# The parse witness (W4, affordance-examples-parse.law.test.ts) holds each example to its door's arg law; an example that
# parses can still lie about what the door answers. This founds one vessel under a scratch LAR_ROOT (never the operator's
# house, never LAR_BAGS at the checkout), presses each record's sigil through `lares -` (the one `call` door the glass's ▶
# button also presses), and prints one census line per carrier and a totals line. Records that need a hand act or a live
# custody door, or bind a <placeholder>, read `held`, each named with its reason. See tools/shows-press.mjs.
#
# A floor command: it stands a vessel, so witness-all holds it out (HELD_OUT) and the familiar runs it through the floor:
#   node tools/bench-run.mjs --holder shows-press -- tools/shows-press-witness.sh
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1
# Each `lares` child it spawns takes the harness's test ward route by its own `--import` (tools/shows-press.mjs).
node tools/shows-press.mjs "$@"
