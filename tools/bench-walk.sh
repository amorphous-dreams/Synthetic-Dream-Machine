#!/usr/bin/env bash
# bench-walk — walk a forge bench's own page where the bench lies, from the machine that holds the forge's folders.
#
# A forge bench holds its strand, its builds and its history; the forge container holds no browser libraries, and this machine's git
# cannot read a bench whose history rests at the forge's path. The pinned browser image takes both folders at the paths the forge gives
# them, so nothing gets copied, pushed or built twice.
#
# Usage:  tools/bench-walk.sh <bench> <vitest args...>      (paths as packages/lararium-web reads them)
#   e.g.  tools/bench-walk.sh ahi-skins --project shore-writes-e2e tests/e2e/notes-beside.e2e.test.ts
# LARES_HOUSE names the house root (default ~/.lares). The bench's own page build gets walked: build it in the forge first.
set -euo pipefail
[ "$#" -ge 2 ] || { sed -n '8,10p' "$0" >&2; exit 2; }
here="$(cd "$(dirname "$0")" && pwd)"
house="${LARES_HOUSE:-$HOME/.lares}"; bench="$house/forge/benches/$1"; name="$1"; shift
[ -f "$bench/.git" ] || { echo "bench-walk: $bench holds no forge bench" >&2; exit 2; }
# `gitdir: /lar/realms/forge/repos/<repo>.git/worktrees/<bench>`, a path the forge reads.
gits="$(sed -n 's#^gitdir: \(/lar/.*\)/worktrees/.*#\1#p' "$bench/.git")"
[ -n "$gits" ] && [ -d "$house/${gits#/lar/}" ] || { echo "bench-walk: $bench names no history this machine holds" >&2; exit 2; }
scratch="$(mktemp -d "${TMPDIR:-/tmp}/bench-walk-XXXXXX")"
cd "$bench/packages/lararium-web"
export LAR_BROWSER=1 LAR_ROOT="$scratch" LAR_STAGE_DIR="$scratch"
PW_HOUSE=1 PW_ROOT="$bench" PW_AT="/forge/benches/$name" PW_GITS="$house/${gits#/lar/}:$gits" PW_MOUNTS="$scratch" \
  PW_ENV="LAR_BROWSER LAR_ROOT LAR_STAGE_DIR LAR_WALK_LOG" bash "$here/pw-container.sh" node node_modules/vitest/vitest.mjs run --maxWorkers=1 "$@"
