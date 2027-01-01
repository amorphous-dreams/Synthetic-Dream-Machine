#!/usr/bin/env bash
# page-walks — every walk a real Chromium takes over the built page (packages/lararium-web, `LAR_BROWSER=1`), dealt over shards.
#
# The per-push run walks three of them (tools/ci-cells.mjs BROWSER_DIM names those); this one walks each file the package's
# launched-walk projects list, so a walk that joins a project joins the count with no edit here. The browser comes from the
# pinned Playwright image. The walks that stand a node vessel beside the page ride their own cell (vitest.crossing.config.ts).
#
# Usage:  tools/page-walks.sh --list            (one `<shard> <seconds>` per line; the held-out plan unfolds one cell from each)
#         tools/page-walks.sh shard-<n>         (walk that shard)
set -euo pipefail
SHARDS=4
if [ "${1:-}" = "--list" ]; then for n in $(seq 1 "$SHARDS"); do echo "shard-$n 900"; done; exit 0; fi
[[ "${1:-}" =~ ^shard-([1-9])$ ]] && [ "${BASH_REMATCH[1]}" -le "$SHARDS" ] || { echo "page-walks: name one shard of --list" >&2; exit 2; }
n="${BASH_REMATCH[1]}"
house="${RUNNER_TEMP:-$(mktemp -d)}/page-walks-$n"
mkdir -p "$house"
top="$(git rev-parse --show-toplevel)"
cd "$top"
# A LATER RELEASE OF CANON, for the walk where a shipped page moves under a person's copy: this checkout's with one line more on two pages,
# and every page whole, since the committed release carries the doors' pages alone. It rests in this run's own folder, and the two pages go
# back as they stood, whichever way this script ends.
pages=(bags/lararium/ha.ka.ba/lares/ref/RFC-4151.mem bags/lararium/ha.ka.ba/lares/ref/RFC-6962.mem)
git diff --quiet HEAD -- "${pages[@]}" || { echo "page-walks: ${pages[*]} hold unsaved edits, and this run would write over them" >&2; exit 2; }
trap 'git -C "$top" checkout -q HEAD -- "${pages[@]}"' EXIT
for page in "${pages[@]}"; do sed -i '0,/^<<~ ahu /s//the shipped page says more\n\n&/' "$page"; done
cp -r genesis "$house/genesis-moved"
LAR_ROOT="$house" packages/lararium-node/node_modules/.bin/tsx packages/lararium-node/scripts/build-genesis-island.ts --release --genesis "$house/genesis-moved"
git checkout -q HEAD -- "${pages[@]}"
cd packages/lararium-web
export PW_HOUSE=1 LAR_BROWSER=1 LAR_ROOT="$house" LAR_GENESIS_MOVED="$house/genesis-moved"
export PW_ENV="LAR_BROWSER LAR_ROOT LAR_GENESIS_MOVED" PW_MOUNTS="$house"
../../tools/pw-container.sh node node_modules/vitest/vitest.mjs run \
  --project shore-writes-e2e --project ceremony-e2e --project a-tab-keeps-its-name-e2e --project rest-before-reload-e2e \
  --maxWorkers=1 --shard="$n/$SHARDS"
