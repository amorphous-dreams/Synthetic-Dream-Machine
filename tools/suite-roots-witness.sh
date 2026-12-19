#!/usr/bin/env bash
# suite-roots-witness — a test suite that spawns the lares CLI, a hook or a house-root resolver names its OWN scratch LAR_ROOT, and a
# spawn env naming no root refuses (the hooks' resolver answers null; HouseRootUnnamed everywhere else). A suite that rides the
# runner's inherited root passes only by the runner's luck (tools/suite-roots-witness.mjs reads each spawn call from source).
#
# Usage:  tools/suite-roots-witness.sh          (exits non-zero on any suite that spawns a house door with no root named)
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1
node tools/suite-roots-witness.mjs
