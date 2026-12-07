#!/usr/bin/env bash
# image-copies-witness — EVERY PATH AN IMAGE COPIES STANDS IN THE TREE.
# A build-context COPY names its sources by path; a rename the packages' builds never read (Dockerfile.forge copied
# landing-laws.ts by name after 70c3eb511's parent renamed it) reads green at every gate and stops kūkulu at the image.
# A COPY --from reads another stage, never the tree, and a source with a glob may match nothing (`pnpm-lock.yaml*`).
# Control: a Dockerfile naming a path the tree lacks reads red by name.
set -euo pipefail
cd "$(dirname "$0")/.."

missing_in() { # <dockerfile>: prints each build-context COPY source the tree lacks
  grep -hE '^\s*COPY\s' "$1" | grep -v -- '--from=' | while read -r -a w; do
    srcs=()
    for t in "${w[@]:1}"; do case "$t" in --*) ;; *) srcs+=("$t") ;; esac; done
    for s in "${srcs[@]:0:${#srcs[@]}-1}"; do
      case "$s" in *[*?[]*) continue ;; esac
      [ -e "$s" ] || echo "$1: COPY $s"
    done
  done
}

control="$(mktemp)"; trap 'rm -f "$control"' EXIT
printf 'FROM scratch\nCOPY --chown=node:node tools/no-such-file.mjs /app/x\nCOPY --from=build /nowhere /y\nCOPY package.json ./\n' > "$control"
[ "$(missing_in "$control")" = "$control: COPY tools/no-such-file.mjs" ] || { echo "[image-copies] CONTROL failed: the witness cannot see a missing path"; exit 1; }

red=0; n=0
for f in Dockerfile Dockerfile.*; do
  case "$f" in *.dockerignore) continue ;; esac
  n=$((n + 1))
  out="$(missing_in "$f")"
  [ -z "$out" ] || { echo "$out" | sed 's/^/  RED /'; red=1; }
done
[ "$red" -eq 0 ] && echo "[image-copies] $n Dockerfile(s): every build-context COPY source stands (control red as it must)" || { echo "[image-copies] a COPY names a path the tree lacks: true the Dockerfile or the rename"; exit 1; }
