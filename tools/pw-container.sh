#!/usr/bin/env bash
# pw-container — run one command inside the pinned official Playwright image, on the host's workspace.
#
# WHY IT EXISTS. `playwright install-deps` is an apt step, and apt on a hosted runner stalled past its five minutes at least
# six times in one day. The official image carries the system libraries and all three engines already, so a browser step
# that runs here installs nothing. The image is pinned by tag AND digest (docker-compose.capability-probe.yml holds it;
# `--pin` answers it), and tools/workflow-law.test.mjs holds that pin to the repo's `playwright` version.
#
# THIS IS NOT A SANDBOX. The container shares the host network and IPC, mounts the workspace writable and runs as the caller's
# uid: it supplies system libraries and engines, and nothing more. A step must not run untrusted code here on the strength of it.
# Only the workspace (its .git read-only) and the paths named in `PW_MOUNTS` are mounted: never the runner's whole temp dir
# (which holds the runner's file-command and credential files).
#
# WHAT IT CHANGES, AND WHAT IT LEAVES. The workspace, the runner temp dir and the extra mounts in `PW_MOUNTS` (space-separated
# absolute paths) ride in at their own paths, so every path a step names reads the same inside. The command runs as the
# caller's uid and gid (nothing root-owned lands in the workspace) on the host network (a dev server on localhost answers).
# HOME becomes a scratch dir unless the caller sets one; `PW_ENV` (space-separated names) lists the variables to forward.
# A STEP THAT STANDS A HOUSE says `PW_HOUSE=1`, and the machine's own `node` and `ss` ride in ahead of the image's. The image carries
# another Node than the house runs, and no `ss`; the vessel's door reads through `ss` who asks for a hand-only act, and refuses unread.
#
# A FORGE BENCH stands at one path on this machine and another in the forge, and its git answers at the forge's paths alone. `PW_AT`
# names the path the workspace takes inside, and `PW_GITS=<here>:<inside>` its history; tools/bench-walk.sh fills both.
#
# Usage:  tools/pw-container.sh <command> [args...]      (PW_IMAGE, when set, must equal the pin)
#         tools/pw-container.sh --pin                      (prints the pin)
set -euo pipefail


# THE ONE IMAGE. The pin is read from the file tools/workflow-law.test.mjs reads, and `PW_IMAGE` must EQUAL it: a caller
# can name the image but never swap it, so an unpinned tag, a changed digest or another image refuses before docker runs.
root="${PW_ROOT:-$(git rev-parse --show-toplevel)}"
at="${PW_AT:-$root}"
pin="$(grep -oE 'mcr\.microsoft\.com/playwright:v[0-9.]+-noble@sha256:[0-9a-f]{64}' "$root/docker-compose.capability-probe.yml" | head -1)"
[ -n "$pin" ] || { echo "pw-container: docker-compose.capability-probe.yml names no pinned Playwright image" >&2; exit 2; }
# `--pin` answers the pin and runs nothing: the workflows read the one record through it, so none restates the image.
if [ "${1:-}" = "--pin" ]; then echo "$pin"; exit 0; fi
[ "$#" -gt 0 ] || { echo "pw-container: no command" >&2; exit 2; }
image="${PW_IMAGE:-$pin}"
if [ "$image" != "$pin" ]; then
  echo "pw-container: refusing PW_IMAGE=$image; the one pinned image is $pin" >&2
  exit 2
fi

# The pull is the one network step left; it takes three attempts, each bounded, so a stall names itself.
if ! docker image inspect "$image" >/dev/null 2>&1; then
  pulled=0
  for attempt in 1 2 3; do
    if timeout 300s docker pull --quiet "$image" >/dev/null; then pulled=1; break; fi
    echo "pw-container: pull attempt $attempt failed; retrying" >&2
  done
  [ "$pulled" -eq 1 ] || { echo "pw-container: the image never pulled" >&2; exit 1; }
fi

args=(--rm --network host --ipc=host --init --user "$(id -u):$(id -g)" -w "$at${PWD#"$root"}" -v "$root:$at")
# The repo's own .git rides read-only: no step in the container writes history, and nothing in it needs to.
if [ -d "$root/.git" ]; then args+=(-v "$root/.git:$at/.git:ro"); fi
for m in ${PW_MOUNTS:-}; do args+=(-v "$m:$m"); done
scratch_home="$(mktemp -d)"
trap 'rm -rf "$scratch_home"' EXIT
args+=(-v "$scratch_home:$scratch_home" -e "HOME=${HOME_INSIDE:-$scratch_home}")
if [ -n "${CI:-}" ]; then args+=(-e CI); fi
# A worktree keeps its history outside its own folder; that folder rides in read-only too.
if [ -n "${PW_GITS:-}" ]; then args+=(-v "$PW_GITS:ro")
else
  gits="$(git rev-parse --path-format=absolute --git-common-dir)"
  case "$gits" in "$root"/*) ;; *) args+=(-v "$gits:$gits:ro") ;; esac
fi
if [ "${PW_HOUSE:-}" = 1 ]; then
  node="$(readlink -f "$(command -v node)")"; ss="$(readlink -f "$(command -v ss)")" || { echo "pw-container: PW_HOUSE=1 needs this machine's node and ss" >&2; exit 2; }
  house="$scratch_home/.house-tools"; mkdir -p "$house/lib"
  cp "$ss" "$house/ss.bin"
  # `ss` rides with its own loader and every library it names, the C library among them: the machine may run a newer system than the image.
  ldd "$ss" | awk '$3 ~ /^\// {print $3}' | while read -r lib; do cp -L "$lib" "$house/lib/"; done
  cp -L "$(ldd "$ss" | awk '$1 ~ /^\/.*ld-/ {print $1}')" "$house/lib/ld.so"
  printf '#!/bin/sh\nexec %s/lib/ld.so --library-path %s/lib %s/ss.bin "$@"\n' "$house" "$house" "$house" > "$house/ss"
  chmod +x "$house/ss"
  args+=(-v "$node:$house/node:ro" -e "PATH=$house:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin")
fi
for v in ${PW_ENV:-}; do
  if [ -n "${!v+x}" ]; then args+=(-e "$v"); fi
done

docker run "${args[@]}" "$image" "$@"
