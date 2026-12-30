#!/bin/bash
# fenced.sh <command…>: run it where a live house on this machine cannot be read, dialled, signalled or written.
#   packages/lararium-node/tests/support/fenced.sh npx vitest run --maxWorkers=1 --config vitest.e2e.config.ts tests/e2e/one-word-rests-the-house.test.ts
# Prove it before any rite, from inside: the live port refuses, ~/.lares holds the env file alone, a live process id reads as none,
# and docker answers nothing. The env file stays readable, since the shim's scratch gate compares against it. /tmp rests in $FENCE_TMP.
ROOT=$(cd "$(dirname "$0")/../../../.." && pwd) || exit 1
TMP=${FENCE_TMP:-$HOME/.cache/lares-fence/tmp}; mkdir -p "$TMP" || exit 1
exec nice bwrap --ro-bind / / --dev /dev --proc /proc --unshare-pid --unshare-net --unshare-ipc --die-with-parent \
  --tmpfs /run --tmpfs /mnt --bind "$TMP" /tmp --tmpfs "$HOME/.lares" --ro-bind "$HOME/.lares/lares-surface.env" "$HOME/.lares/lares-surface.env" \
  --bind "$ROOT" "$ROOT" --chdir "$ROOT/packages/lararium-node" --setenv DOCKER_HOST unix:///no/docker/here --setenv CLAUDECODE 1 --unsetenv LAR_ROOT "$@"
