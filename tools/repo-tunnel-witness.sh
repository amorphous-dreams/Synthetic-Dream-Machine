#!/usr/bin/env bash
# repo-tunnel-witness — the checkout holds its declared reality tunnel (lar:///ha.ka.ba/lares/cli/reality-tunnel).
#
# `lares repo read` answers every repo item against the carrier's tunnel: the seed's links, CLAUDE.md's
# import, the scouts, the files Copilot reads beside CLAUDE.md, Codex's doc cap, the rule exclude. It
# exits 0 aligned, 1 drift, 3 foreign bytes; a carrier the engine cannot parse fails it outright.
#
# ── A ZERO PROVES NOTHING WITHOUT A POSITIVE ───────────────────────────────────────────────────
# `--control` stands a scratch clone whose seed link reads as a regular file, the shape a checkout
# under `core.symlinks=false` leaves, and MUST read foreign. A witness green on its own control reads blind.
#
# Usage:  tools/repo-tunnel-witness.sh             read the checkout
#         tools/repo-tunnel-witness.sh --control   the known positive: must read red
# Exit:   0 aligned · non-zero off the tunnel (or a control that read green)
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1
LARES="${LARES_BIN:-packages/lares-cli/dist/src/bin/lares.js}"
[ -f "$LARES" ] || { echo "repo-tunnel-witness: no built CLI at $LARES (pnpm build)" >&2; exit 1; }

if [ "${1:-}" = "--control" ]; then
  scratch="$(mktemp -d "${TMPDIR:-/tmp}/repo-tunnel-control-XXXXXX")" || exit 1
  trap 'rm -rf "$scratch"' EXIT
  for f in bags/lararium/ha.ka.ba/lares/cli/reality-tunnel.mem bags/lararium/ha.ka.ba/lares/api/noosphere-boot.mem; do
    mkdir -p "$scratch/$(dirname "$f")" && cp "$f" "$scratch/$f"
  done
  mkdir -p "$scratch/.claude" && printf '../bags/lararium/ha.ka.ba/lares/api/noosphere-boot.mem' > "$scratch/.claude/noosphere-boot"
  state="$(node --input-type=module -e "
    const { read } = await import('$PWD/packages/lares-cli/dist/src/reality-tunnel/engine.js');
    const { Ledger } = await import('$PWD/packages/lares-cli/dist/src/reality-tunnel/engine.js');
    const { repoItems } = await import('$PWD/packages/lares-cli/dist/src/reality-tunnel/catalog.js');
    const entry = read(repoItems('$scratch'), new Ledger('$scratch/.ledger')).find((r) => r.id === 'claude.seed-link');
    console.log(entry.state);")"
  if [ "$state" = "foreign" ]; then
    echo "repo-tunnel-witness: the control read red (a linkless checkout names itself)"
    exit 0
  fi
  echo "repo-tunnel-witness: BLIND — the control's regular-file link read $state" >&2
  exit 1
fi

# `root=` names this checkout: a borrowed CLI (`LARES_BIN`) keeps its own checkout unless told which one to read.
out="$(node "$LARES" repo read root="$PWD" json=true)"; code=$?
if [ "$code" -eq 0 ]; then echo "repo-tunnel-witness: $PWD holds its reality tunnel"; exit 0; fi
printf '%s\n' "$out" | node -e 'let s="";process.stdin.on("data",c=>s+=c).on("end",()=>{try{for(const r of JSON.parse(s).data.entries)if(r.state!=="aligned"&&r.state!=="absent")console.error(`  ${r.state} ${r.id}: ${r.detail} (${r.path})`)}catch{console.error(s)}})'
echo "repo-tunnel-witness: $PWD stands off the tunnel (exit $code) — lares repo tend root=\"$PWD\"" >&2
exit "$code"
