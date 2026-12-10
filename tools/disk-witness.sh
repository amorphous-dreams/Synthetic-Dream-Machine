#!/usr/bin/env bash
# disk-witness — read the disk beneath the house, then let tools/disk-guard.mjs judge it.
#
# The WSL VHD never shrinks and Linux `df /` cannot see the C: drive under it fill; the house filled C: twice. This witness
# prints what the guard weighs (C: free, the VHD file's size when the Windows side is readable, the built and Codex worktree
# counts, prunable records) and reads RED only under the guard's own limits (the house's $:/config/lares/disk/ tiddlers:
# min-c-gb, min-root-gb, max-spirits, max-codex). Self-test: tools/disk-witness.test.mjs.
#
# On CI there is no /mnt/c, so the C: check skips by name; the runner's own `/` is a shared image with no VHD beneath it, so the
# `/` floor drops to zero there and the line says so.
set -uo pipefail
cd "$(dirname "$0")/.."

echo "── disk ──"
df -h / /mnt/c 2>/dev/null || df -h /

shopt -s nullglob
vhds=(/mnt/c/Users/*/AppData/Local/wsl/*/ext4.vhdx)
if [ "${#vhds[@]}" -eq 0 ]; then
  echo "VHD size: not visible (no readable ext4.vhdx under /mnt/c)"
else
  for v in "${vhds[@]}"; do
    bytes="$(stat -c %s "$v" 2>/dev/null || true)"
    if [ -n "$bytes" ]; then echo "VHD size: $((bytes / 1073741824))G ($bytes bytes) — $v"; else echo "VHD size: unreadable — $v"; fi
  done
fi

# On CI the / floor reads 0 (a runner's / carries no VHD beneath it), unless the named house already sets it: the
# witness reads under a scratch house root that carries the named house's disk settings and the zero floor.
min_root=config-disk-min-root-gb.tid
if [ -n "${CI:-}" ] && [ ! -f "${LAR_ROOT:-}/config/$min_root" ]; then
  scratch="$(mktemp -d)"
  trap 'rm -rf "$scratch"' EXIT
  mkdir -p "$scratch/config"
  if [ -n "${LAR_ROOT:-}" ]; then cp "$LAR_ROOT"/config/config-disk-*.tid "$scratch/config/" 2>/dev/null || true; fi
  printf 'title: $:/config/lares/disk/min-root-gb\ntype: text/vnd.tiddlywiki\n\n0\n' > "$scratch/config/$min_root"
  export LAR_ROOT="$scratch"
  echo "/ floor: 0G on CI (a runner's / carries no VHD beneath it)"
fi

node tools/disk-guard.mjs
rc=$?
if [ "$rc" -ne 0 ]; then
  echo 'pono: land or retire a lane worktree before provisioning another'
fi
exit "$rc"
