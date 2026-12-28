#!/usr/bin/env bash
# restamp-staged — a commit seals its own memes, so nobody's edit waits on a stamp (lar:///ha.ka.ba/kina/a-landing-leaves-its-stamp-behind).
#
# The pre-commit hook runs this BEFORE its gates. It writes what a machine can derive from the words a person staged, and judges
# nothing: the gates after it still read the whole commit, and refuse whatever this could not set right.
#
#   1. each staged `.mem` reads through the normalize law, and its fresh seal goes into the index
#   2. a staged submission source draws its `.md` pair again
#   3. a staged boot seed draws the checkout's own projections of it again (`lares repo tend`)
#
# THE INDEX DECIDES, never the disk. The staged words get sealed as staged. The file on disk takes the seal only where it read the
# same as the index before; a file that holds more edits than the person staged keeps every byte. Steps 2 and 3 read the disk, so
# they run only where the source's disk and index agree, and they never write over a projection the person edited apart.
#
#   install:  git config core.hooksPath .githooks        (`.githooks/pre-commit` runs this script first)
#   test:     tools/restamp-staged.test.mjs
set -uo pipefail
REPO="$(git rev-parse --show-toplevel)" || exit 0
cd "$REPO" || exit 0
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
GATE="restamp-staged"
source "$HERE/tools/staged-lares.sh"

mapfile -d '' STAGED < <(git diff --cached --name-only --diff-filter=ACMR -z -- '*.mem')
[ "${#STAGED[@]}" -eq 0 ] && exit 0
# With no CLI nothing gets sealed here, and the gate that follows names the cure.
resolve_staged_lares 2>/dev/null || exit 0

SCRATCH="$(mktemp -d "${TMPDIR:-/tmp}/restamp-staged-XXXXXX")" || exit 0
trap 'rm -rf "$SCRATCH"' EXIT
say() { printf '[restamp-staged] %s\n' "$*"; }
agrees() { git diff --quiet -- "$1"; }   # the disk reads as the index does
# `git commit <path>` hands the hook an index of its own and keeps the main one apart, so the post-commit hook seats these there too.
NOTE="$(git rev-parse --path-format=absolute --git-dir)/lares-restamped"
rm -f "$NOTE"
stage_blob() { # $1 = path, $2 = file holding the new bytes
  local mode old new
  read -r mode old _ < <(git ls-files -s -- "$1")
  new="$(git hash-object -w --no-filters -- "$2")" || return 1
  [ "$new" = "$old" ] && return 0
  git update-index --cacheinfo "$mode,$new,$1" && printf '%s %s %s\t%s\n' "$mode" "$old" "$new" "$1" >> "$NOTE"
}

for f in "${STAGED[@]}"; do
  mkdir -p "$SCRATCH/now/$(dirname "$f")" "$SCRATCH/was/$(dirname "$f")"
  git show ":$f" > "$SCRATCH/was/$f" && cp -- "$SCRATCH/was/$f" "$SCRATCH/now/$f"
done
normalize() { (cd "$SCRATCH/now" && node "$LARES" meme normalize "$@") >/dev/null 2>&1; }
# One call seals them all. A meme it refuses can stop the rest, so then each takes a call of its own.
normalize "${STAGED[@]}" || { [ "${#STAGED[@]}" -gt 1 ] && for f in "${STAGED[@]}"; do normalize "$f" || cp -- "$SCRATCH/was/$f" "$SCRATCH/now/$f"; done; }
for f in "${STAGED[@]}"; do
  cmp -s -- "$SCRATCH/now/$f" "$SCRATCH/was/$f" && continue
  same=no; agrees "$f" && same=yes
  stage_blob "$f" "$SCRATCH/now/$f" || continue
  if [ "$same" = yes ]; then cat -- "$SCRATCH/now/$f" > "$f"; say "sealed $f"
  else say "sealed $f as staged; the file on disk holds other edits and keeps them"; fi
done

has_staged() { printf '%s\0' "${STAGED[@]}" | grep -qzFx -- "$1"; }
# Draw projections again: $1 = their source, then the command after `--`, over the paths between. Every path must read clean.
redraw() {
  local source="$1" paths=() p; shift
  while [ "$1" != "--" ]; do paths+=("$1"); shift; done; shift
  agrees "$source" || return 0
  for p in "${paths[@]}"; do [ ! -e "$p" ] || agrees "$p" || { say "$p holds edits of its own, so nothing draws it again"; return 0; }; done
  "$@" >/dev/null 2>&1 || return 0
  for p in "${paths[@]}"; do
    [ -f "$p" ] && ! agrees "$p" || continue
    stage_blob "$p" "$p" && say "drew $p again from $source"
  done
}

SHELF="bags/lararium/ha.ka.ba/lares/api/pono/submissions"
for meta in "$SHELF"/*.md.meta; do
  [ -f "$meta" ] || continue
  uri="$(sed -n 's/^source: //p' "$meta" | head -n 1)"; src="bags/lararium/${uri#lar:///}.mem"
  if [ -n "$uri" ] && has_staged "$src"; then redraw "$src" "${meta%.meta}" "$meta" -- node "$LARES" meme project to=md "$src" out="$SHELF"; fi
done

CARRIER="bags/lararium/ha.ka.ba/lares/cli/reality-tunnel.mem"
if [ -f "$CARRIER" ]; then
  seed="$(sed -n 's/^seed *= *"\([^"]*\)".*/\1/p' "$CARRIER" | head -n 1)"
  if [ -n "$seed" ] && has_staged "$seed"; then
    mapfile -t drawn < <(git grep -l --cached -F "projected by lares repo tend from $seed" -- .claude .codex .github 2>/dev/null)
    [ "${#drawn[@]}" -eq 0 ] || redraw "$seed" "${drawn[@]}" -- node "$LARES" repo tend root="$REPO"
  fi
fi
[ -s "$NOTE" ] || rm -f "$NOTE"
exit 0
