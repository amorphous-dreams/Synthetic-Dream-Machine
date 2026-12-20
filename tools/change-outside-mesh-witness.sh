#!/usr/bin/env bash
# change-outside-mesh-witness — the count of `.change(` and `.changeAt(` calls outside mesh only ever falls (ratchet).
# A document write outside mesh enters through a named mesh door (`landIntent` and its kin); each landing lowers the ceiling.
# Three pass-through adapters (operator-daemon-behavior twice, open-node-vessel once) forward a caller's change and write nothing; the count carries them
# until the engine jump turns them, and its meaning reaches no further than the writers.
# Plan: lar:///ha.ka.ba/memory/forge/plans/the-engine-enters-by-mesh
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1
ceiling=33
count=$(grep -rnE '\.(change|changeAt)\(' packages/*/src --include='*.ts' --include='*.mjs' | grep -vc '^packages/lararium-mesh/')
if [ "$count" -gt "$ceiling" ]; then echo "change-outside-mesh: $count call(s), ceiling $ceiling: a write bypasses the mesh doors"; exit 1; fi
[ "$count" -lt "$ceiling" ] && echo "change-outside-mesh: $count call(s), ceiling $ceiling: lower the ceiling to $count" || echo "change-outside-mesh: $count call(s), at its ceiling"
