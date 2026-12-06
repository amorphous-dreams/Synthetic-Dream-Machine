#!/usr/bin/env bash
# meme-check-staged — refuse a commit that carries a `.mem` whose block check fails to cover its body.
#
# The instrument is `lares meme check`: read alone, write nothing, exit 1 on drift. A standing
# instrument guards nothing until something invokes it at the one moment that matters. This runs it over what the commit CARRIES — the staged blobs, never the working tree —
# so a carrier edited after `git add` is judged as the index holds it, which is what the commit records.
#
# The blobs land under a scratch tree that mirrors their paths, and the check runs from inside it, so
# every line it prints names the repo-relative file. The scratch tree is a git tree of its own, so the
# check's dirty-carrier scan reads an empty answer rather than an absent one.
#
# FAIL CLOSED. A CLI that cannot start refuses with the main checkout named; a check that cannot run never passes.
# The refusal never advises skipping the hook: a dist-less worktree reaches the common checkout's CLI instead (tools/staged-lares.sh).
#
#   install:  git config core.hooksPath .githooks        (`.githooks/pre-commit` execs this script)
#   witness:  tools/meme-check-hook-witness.sh
set -uo pipefail
REPO="$(git rev-parse --show-toplevel)" || exit 1
cd "$REPO" || exit 1
# Resolve the explicit CLI, the common checkout, then the script checkout when the gate fires.
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
GATE="meme-check-staged"
source "$HERE/tools/staged-lares.sh"

mapfile -d '' STAGED < <(git diff --cached --name-only --diff-filter=ACMR -z -- '*.mem')
[ "${#STAGED[@]}" -eq 0 ] && exit 0

resolve_staged_lares || exit 1

SCRATCH="$(mktemp -d "${TMPDIR:-/tmp}/meme-check-staged-XXXXXX")" || exit 1
trap 'rm -rf "$SCRATCH"' EXIT
for f in "${STAGED[@]}"; do
  mkdir -p "$SCRATCH/$(dirname "$f")"
  git show ":$f" > "$SCRATCH/$f" || { echo "[meme-check-staged] cannot read the staged blob for $f" >&2; exit 1; }
done
# The scratch tree stands as its own repo, so it inherits none of the hook's git env. Inside a linked
# worktree the hook carries `GIT_DIR=<repo>/.git/worktrees/<name>`, and `-C` moves only the working
# directory: an inherited GIT_DIR would point `init` at the worktree's gitdir, which reads as bare and
# writes `core.bare = true` into the config every worktree shares.
SCRATCH_ENV=(env -u GIT_DIR -u GIT_WORK_TREE -u GIT_INDEX_FILE -u GIT_COMMON_DIR -u GIT_PREFIX
  -u GIT_OBJECT_DIRECTORY -u GIT_ALTERNATE_OBJECT_DIRECTORIES)
"${SCRATCH_ENV[@]}" git -C "$SCRATCH" init -q

OUT="$(cd "$SCRATCH" && "${SCRATCH_ENV[@]}" node "$LARES" meme check "${STAGED[@]}" 2>&1)"
CODE=$?
if [ "$CODE" -eq 0 ]; then
  echo "[meme-check-staged] ${#STAGED[@]} staged carrier(s) canonical"
  exit 0
fi
if ! printf '%s\n' "$OUT" | grep -Eq '^(would normalize|flagged): '; then
  printf '[meme-check-staged] REFUSED — CLI check failed at %s:\n%s\n' "$LARES" "$OUT" >&2
  exit 1
fi
echo "[meme-check-staged] REFUSED — a staged carrier drifted from canonical form:" >&2
printf '%s\n' "$OUT" | grep -E '^(would normalize|flagged): ' | sed 's/^/  /' >&2
printf '%s\n' "$OUT" | grep -E '^  - ' | sed 's/^/  /' >&2
echo "  re-stamp with: lares meme normalize <file>   then stage it again." >&2
exit 1
