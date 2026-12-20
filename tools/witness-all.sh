#!/usr/bin/env bash
# witness-all — run every witness, then report. Never short-circuit.
#
# Chaining them with `&&` would let a red in the first HIDE the second entirely, so a long-standing
# failure anywhere would quietly shrink the check to nothing — the same silence these witnesses exist to
# break. Each runs, each reports, and the exit is the worst of them.
#
# ── THE ROSTER IS GLOBBED, AND ITS EXCLUSIONS ARE NAMED ─────────────────────────────────────────
# A hand-kept list of witnesses cannot notice a witness it was never told about. Measured: this file
# named nineteen while `tools/` held twenty-five, and one of the six left out — mesh-coverage — needs
# nothing but a shell and had simply never been added, so it ran in no gate at all. A new witness now
# enrols itself by existing; leaving one out is a DECLARED act with its reason beside it.
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1
# Every `lares` CLI a witness spawns on a staged root takes the harness's explicit ward and face routes (the product binary answers
# neither from a file; seat-harness#/the-ward).
export NODE_OPTIONS="${NODE_OPTIONS:+$NODE_OPTIONS }--import=file://$PWD/tools/test-ward-route.mjs"

# Witnesses that stand real containers or drive a real browser. They are entry points of their own
# (`tools/civic-witness.sh`, `tools/browser-weld-witness.sh`) because they need a runtime this script
# must not assume — not because they matter less.
declare -A HELD_OUT=(
  [civic-witness]="stands containerized vessels — run it directly"
  [harbor-walk-witness]="stands a docker vessel"
  [crossing-witness]="stands a docker-compose crossing matrix"
  [herm-mesh-witness]="stands the docker-compose relay mesh"
  [herm-mesh-roll-witness]="stands the docker-compose relay mesh and rolls A's charter between its joins"
  [mesh-scenarios]="stands the docker-compose mesh on the product image, scenario by scenario — needs docker"
  [browser-weld-witness]="drives a real browser against a standing web surface"
  [shows-press-witness]="founds a scratch vessel and presses every carrier's #/shows example through \`lares -\` — a floor command: node tools/bench-run.mjs --holder shows-press -- tools/shows-press-witness.sh"
  [tree-clean-witness]="the e2e set runs through the CI shards; a local run stages vessels and reads any write into the tracked tree as red"
  [witness-all]="this script"
)

# Witnesses in the default roster that still stand docker compose services or a container image. `--static` leaves
# them to CI and the train, which carry docker, and runs every other witness; a bare run stays whole.
declare -A DOCKER=(
  [household-https-witness]="stands the compose issuer and terminator with a Pebble test authority on the product image — needs docker"
  [household-resolver-witness]="stands the compose records check and resolver — needs docker"
)

# Static witnesses slow enough to leave the lane's FAST tier (`--fast`, which implies `--static`): measured run times on the
# box, each over a minute where every other static witness ran under 30 seconds (measured 2026-10-31). The cloud's long tier and the train run them.
declare -A SLOW=(
  [contract-witness]="373s — founds vessels and walks the contract handshake end to end"
  [custody-census-witness]="69s — walks the custody census over every carrier"
  [law-mutants-witness]="134s — kills every mutant of the law tables"
)

# Witnesses that read the forge's ground or the landing's bake, never the change: `--fast` leaves them to the
# landing's checkout (`tools/talos-land.mjs` runs `--except-apart`, which keeps them) and CI. talos.mem #/kulana names the law.
declare -A LANDING=(
  [repo-tunnel-witness]="reads the checkout's own reality tunnel and git config (the mem-seal driver, hooksPath), which a bench cut from the forge's mirror never carries — the landing's checkout runs it"
  [genesis-parity-witness]="reads genesis against the built bundle, which a bench leaves to the landing's bake — the landing bakes and runs parity before every push"
)

# Witnesses heavy enough to run in a CI cell of their own (`tools/ci-cells.mjs` names the cell of each). A bare run
# still runs them all; `--except-apart` leaves them to their cells, and `--only <name>` runs exactly one of them.
APART=(contract-witness)
# THE BARE TIER (`--bare`, inside `--fast`): the witnesses that pass on a checkout with no node_modules and no dist. A landing asks them
# before it builds. A witness that comes to need a build leaves this list.
BARE=(meme-check-hook-witness exact-deps-witness submission-currency-hook-witness mesh-coverage-witness disk-witness vessel-parity-witness barrier-witness pre-commit-hook-witness test-credential-witness direct-repo-witness suite-roots-witness source-pointer-witness seed-census-witness hearths-gate-witness test-reads-source-witness evergreen-boundary-witness row-blur-witness speech-ward-witness)
is_bare() { local a; for a in "${BARE[@]}"; do [ "$a" = "$1" ] && return 0; done; return 1; }

mode=all
static=0
fast=0
bare=0
only=""
list=0
jobs=1
while [ "$#" -gt 0 ]; do
  case "$1" in
    --list) list=1 ;;
    --jobs) jobs="${2:-1}"; shift ;;
    --except-apart) mode=except ;;
    --static) static=1 ;;
    --fast) static=1; fast=1 ;;
    --bare) static=1; fast=1; bare=1 ;;
    --only) mode=only; only="${2:-}"; shift ;;
    *) echo "witness-all: unknown argument $1" >&2; exit 2 ;;
  esac
  shift
done
is_apart() { local a; for a in "${APART[@]}"; do [ "$a" = "$1" ] && return 0; done; return 1; }
if [ "$mode" = only ] && ! is_apart "$only"; then
  echo "witness-all: --only names '$only', which is no apart witness (${APART[*]})" >&2
  exit 2
fi

status=0
logs="$(mktemp -d)"
held=()
apart_skipped=()
docker_skipped=()
slow_skipped=()
landing_skipped=()
order=()
declare -A exit_of=()
declare -A seen=()
for path in tools/*witness*.sh; do
  w="$(basename "$path" .sh)"
  seen[$w]=1
  if [ "$bare" -eq 1 ] && ! is_bare "$w"; then continue; fi
  if [ -n "${HELD_OUT[$w]:-}" ]; then held+=("$w — ${HELD_OUT[$w]}"); continue; fi
  if [ "$static" -eq 1 ] && [ -n "${DOCKER[$w]:-}" ]; then docker_skipped+=("$w — ${DOCKER[$w]}"); continue; fi
  if [ "$fast" -eq 1 ] && [ -n "${SLOW[$w]:-}" ]; then slow_skipped+=("$w — ${SLOW[$w]}"); continue; fi
  if [ "$fast" -eq 1 ] && [ -n "${LANDING[$w]:-}" ]; then landing_skipped+=("$w — ${LANDING[$w]}"); continue; fi
  case "$mode" in
    except) is_apart "$w" && { apart_skipped+=("$w"); continue; } ;;
    only) [ "$w" = "$only" ] || continue ;;
  esac
  if [ "$list" -eq 1 ]; then echo "$w"; continue; fi
  if [ "$jobs" -gt 1 ]; then
    # Parallel: each witness logs to its own file, the log prints whole below in roster order.
    while [ "$(jobs -rp | wc -l)" -ge "$jobs" ]; do wait -n; done
    ( "$path" >"$logs/$w.log" 2>&1; echo $? >"$logs/$w.rc" ) &
    order+=("$w")
    continue
  fi
  echo "── $w ──"
  "$path"
  rc=$?
  order+=("$w")
  exit_of[$w]=$rc
  [ "$rc" -gt "$status" ] && status="$rc"
done
wait
if [ "$jobs" -gt 1 ]; then
  for w in "${order[@]}"; do
    echo "── $w ──"; cat "$logs/$w.log"
    rc="$(cat "$logs/$w.rc")"; exit_of[$w]=$rc
    [ "$rc" -gt "$status" ] && status="$rc"
  done
  rm -rf "$logs"
fi
# AN ENTRY POINT OUTSIDE THE GLOB IS STILL NAMED. `mesh-scenarios` carries no "witness" in its name, so
# the glob never sees it; a held-out declared here but never listed would be a silent omission wearing
# a declaration. Every declared hold-out that stands as a file is reported, glob or no glob.
for w in "${!HELD_OUT[@]}"; do
  [ -n "${seen[$w]:-}" ] && continue
  [ -f "tools/$w.sh" ] && held+=("$w — ${HELD_OUT[$w]}")
done

[ "$list" -eq 1 ] && exit 0

if [ "$mode" = except ] && [ "${#apart_skipped[@]}" -gt 0 ]; then
  echo "── run apart, in cells of their own ──"
  printf '  %s\n' "${apart_skipped[@]}"
fi

if [ "${#slow_skipped[@]}" -gt 0 ]; then
  echo "── slow witnesses left to the long tier (--fast) ──"
  printf '  %s\n' "${slow_skipped[@]}"
fi

if [ "${#landing_skipped[@]}" -gt 0 ]; then
  echo "── ground and landing witnesses left to the landing (--fast) ──"
  printf '  %s\n' "${landing_skipped[@]}"
fi

if [ "${#docker_skipped[@]}" -gt 0 ]; then
  echo "── docker witnesses left to CI and the train (--static) ──"
  printf '  %s\n' "${docker_skipped[@]}"
fi

if [ "$mode" != only ] && [ "${#held[@]}" -gt 0 ]; then
  echo "── held out of this run ──"
  printf '  %s\n' "${held[@]}"
fi

# THE VERDICT TABLE IS THE COUNTABLE SURFACE. A reader who wants to know how many reds stand should
# never have to scroll a transcript to find out — this table is the one place that count lives,
# one line per witness that ran, each line reporting the exit code the witness itself returned.
echo "── verdict ──"
for w in "${order[@]}"; do
  rc="${exit_of[$w]}"
  if [ "$rc" -eq 0 ]; then verdict="ok "; else verdict="RED"; fi
  printf '  %-28s %s  exit %s\n' "$w" "$verdict" "$rc"
done

[ "$status" -eq 0 ] && echo "witness-all: every witness clean"
exit "$status"
