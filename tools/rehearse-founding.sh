#!/usr/bin/env bash
# rehearse-founding — the REHEARSAL branch of the founding rite, run as a repeatable cycle by a spirit on scratch.
#
# The rite forks (founding-runbook#/rehearse): the OPERATOR founding runs once on the real hearth, under the pūlama's custody,
# by `tools/lares-container.sh found` on the operator's own terminal and clears by `reset`; a REHEARSAL founding runs in
# containers, disposably, as many times as it takes. This script stands the rehearsal branch and the burn IS its clear. The
# operator's founding stays the operator's own: no stage here touches the operator's house, home or project.
#
#   tools/rehearse-founding.sh [surface|mesh|all] home=<dir> [house=<dir>] [port=<n>] [workspace=<dir>] [image=<project>] [--plan]
#
#   surface (default)   the shipped surface stack, founded under its pūlama: BURN → FOUND → WITNESS → BURN, × CYCLES. It runs
#                       tools/scratch-house.sh over a scratch HOME and house (home= names the scratch HOME, apart from the
#                       account's own; house= defaults to <home>/house): seat, stage the keeper dark with the harness route,
#                       found inside the keeper with no terminal (persona zero and two faces, `faces=`), stand the vessel over
#                       the lit keeper (that `up` alone names and pours every face), then read the scene.
#   mesh                the disposable DreamNet mesh: BURN → FOUND → WITNESS carry → WITNESS partition → BURN, × CYCLES.
#   all                 both, surface first.
#   --plan              prints the cycle plan, runs no docker, and refuses an unguarded home.
#
# TWO IMAGE ROADS. The surface stack builds `<project>:local` and its forge through `scratch-house.sh build` under the heavy lock,
# or, given image=<project>, reuses the pair a standing project built (`<project>:local` and `<project>-forge:local`): the run
# tags that pair as its own and builds nothing. The mesh runs the digest `tools/harness-image.sh --resolve` names. Each road
# builds for its own stage alone.
#
# A RUN LEAVES NO IMAGE OF ITS OWN. Whether the run built its pair or tagged a standing one, the two tags it made
# (`lares-rehearse-<pid>:local` and `lares-rehearse-<pid>-forge:local`) go at the end, by exact tag through `docker rmi`, never an
# image prune. A reused pair keeps its own tags and layers, since removing the run's alias drops one name only.
#
# PER-RUN PROJECTS. Each run names its own compose projects (lares-rehearse-<pid> for the surface, rehearse-mesh-<pid> for the
# mesh), so a cycle never takes down another run's stack, the operator's lares-surface included. The compose project name outranks
# a file's `name:`; the scratch env file and COMPOSE_PROJECT_NAME carry these.
#
# THE HUMAN ROUTE. A real founding gathers its route from a TTY. The rehearsal founds on scratch only, through the harness's
# explicit test route (tools/test-ward-route.mjs, seated by NODE_OPTIONS under LARES_TEST_FOUNDING, and only on a root marked by
# tools/test-scratch-marker.mjs), never a production bypass flag or an env passphrase:
#   · surface  the stage override (scratch-house.sh seat) seats it on the keeper services; docker-compose.surface.yml itself
#              carries neither LAR_STAGE_DIR nor LARES_TEST_FOUNDING.
#   · mesh     docker-compose.mesh.yml seats it (x-test-founding) through tools/test-container-route.sh in each container's boot;
#              tools/seed-test-custody.mjs remains for the boot's resume fork alone.
#
# WHAT A SURFACE CYCLE WITNESSES (each by exit code, no metaphysics):
#   · CONTROL    before the founding the keeper reads dark and no admission record rests, so the reads below can fail.
#   · FOUND      the staged founding inside the keeper, with two faces beside persona zero (`faces=`), lights it and admits the
#                image (`opens` or `already-unlocked`, `admitted`).
#   · KEEPER     lit with the fire, `pulama status` answering, an admission record resting under hearth/pulama/records.
#   · VESSEL     lares and forge-node healthy, census answering, no missing identity key file in the vessel's log.
#   · WIKI       a put read back by get; a stream wakes (om) and ends (hum) for the rehearsal pet.
#   · ROAD       found -> up alone: every face the founding sealed stands labelled (config/face-labels, its pet-name at its
#                ordinal), the `up`'s own lines name each face poured whole, and the vessel rests on h0; no `persona new`.
#   · REFOUND    each cycle past the first clears the hearth alone and founds over the faces, realms and config the last house left,
#                and what every earlier founding wrote reads back in the new house.
#   · BURN       compose down -v takes the project's containers and volumes (read 0 of each); the house clears under its marker.
#   · OPERATOR   the operator's lares-surface containers read identical before and after the run.
#
# WHAT A MESH CYCLE WITNESSES:
#   · FOUND      the three herms found from void and serve (pins first: tools/mesh-pins.mjs --up), and a reader vessel founds
#                on a scratch root through the same harness route.
#   · CARRY      the source Herm's announced dial crosses source → relay-1 → relay-2, DECODED and signature-verified at each hop
#                (tools/herm-mesh-witness.sh reads through a real client).
#   · PARTITION  the harness CUTS relay-1. relay-2's only configured peer dies, yet its pointer ADVANCES while still carrying the
#                dial, which shows it learned the source's endpoint from the carried dial and pulls DIRECTLY. Then relay-1 returns.
#   The lararium-a/b and browser vessels stand in held-out cells (tools/mesh-scenarios.sh); this stage leaves them down.
#
# WHAT A CYCLE DOES NOT WITNESS, so a green run never reads as more than it proves:
#   · two OS hosts (containers on one kernel, one clock, one disk).
#   · a browser vessel or the secure-context wall (the mesh-scenarios cells walk browser-a and browser-b).
#   · remote @cad CAS transit to a holder outside this process tree (stays field-open).
#   · bilateral genesis between two operator-sovereign hearths signing each other in.
#   · a CONTRACTED founding (a vessel standing under a root it does not hold).
#   · the operator's founding under the real keeper's TTY route (the staged route replaces the terminal).
#
# THE RUN AMENDS THE RITE, never the reverse. Where a cycle contradicts a movement in founding-runbook, the run wins and the
# movement gets rewritten. The rite earns `status = live` only after a rehearsal completes end-to-end without an amendment.
#
# Environment: CYCLES (default 2) and KEEP=1 (leave the final mesh standing; the surface cycle always lowers, since
# scratch-house prove ends in its down).
# Prereq: Docker for either stage; the checkout built (packages/*/dist) for the harness marker and route.
# Meme: lar:///ha.ka.ba/lararium/mesh/founding-runbook#/rehearse

set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
CYCLES="${CYCLES:-2}"
KEEP="${KEEP:-0}"
cd "$ROOT"

say()  { printf "%s\n" "$*"; }
rule() { say "═══════════════════════════════════════════════════════════════"; }
die()  { printf 'rehearse-founding: %s\n' "$*" >&2; exit 2; }

which=surface; home=""; house=""; port=4391; plan=no; workspace=""; image=""
for a in "$@"; do
  case "$a" in
    surface|mesh|all) which=$a ;;
    home=*) home=${a#home=} ;;
    house=*) house=${a#house=} ;;
    port=*) port=${a#port=} ;;
    workspace=*) workspace=${a#workspace=} ;;
    image=*) image=${a#image=} ;;
    --plan) plan=yes ;;
    *) die "takes surface|mesh|all, home=, house=, port=, workspace=, image= and --plan, and \"$a\" names none of them" ;;
  esac
done
case "$CYCLES" in ''|*[!0-9]*|0) die "CYCLES wants a whole number above zero" ;; esac
case "$port" in ''|*[!0-9]*) die "port= wants a number" ;; esac
case "$image" in
  *[!a-z0-9_.-]*) die "image= wants a compose project name (lowercase letters, digits, - _ .)" ;;
  -*|.*|_*) die "image= wants a compose project name that opens on a letter or digit" ;;
esac

RUN=$$
SURFACE_PROJECT="lares-rehearse-$RUN"
MESH_PROJECT="rehearse-mesh-$RUN"
COMPOSE_FILE="docker-compose.mesh.yml"

wants_surface() { [ "$which" = surface ] || [ "$which" = all ]; }
wants_mesh()    { [ "$which" = mesh ] || [ "$which" = all ]; }

if wants_surface; then
  [ -n "$home" ] || die "the surface stage wants home=<dir>: a scratch HOME apart from the account's own"
  [ -n "$house" ] || house="$home/house"
  # ONE COPY OF THE GUARDS: scratch-house.sh refuses a home inside the account's, a relative one and the operator's own env file.
  bash tools/scratch-house.sh guard home="$home" >/dev/null || exit $?
  case "$house" in /*) ;; *) die "house= wants an absolute path" ;; esac
fi

# ── THE PLAN ──────────────────────────────────────────────────────────────────────────────────────
print_plan() {
  rule; say "  REHEARSAL PLAN — $which, ${CYCLES} cycle(s) (nothing runs)"; rule
  if wants_surface; then
    say "  surface   project $SURFACE_PROJECT · home $home · house $house · port $port"
    if [ -n "$image" ]; then
      say "     once     seat (scratch HOME, stand-ins, stage compose) → reuse image pair of project $image (tag as this run's own, no build)"
    else
      say "     once     seat (scratch HOME, stand-ins, stage compose) → build (heavy lock)"
    fi
    say "     refound  each cycle past the first clears the hearth alone, founds over the last house's folders, and reads its words back"
    say "     cycle    burn → stage (marker, keeper dark, image report) → witness before (control)"
    say "              → found inside the keeper (no terminal, faces=) → up over the lit keeper (pours every face) → read"
    say "              → witness after (keeper, vessel, forge, wiki, om/hum, each face labelled and poured) → down -v → read 0 containers, 0 volumes"
    say "     end      remove this run's own image tags ($SURFACE_PROJECT:local, $SURFACE_PROJECT-forge:local), by exact tag"
  fi
  if wants_mesh; then
    say "  mesh      project $MESH_PROJECT · $COMPOSE_FILE · image by tools/harness-image.sh --resolve"
    say "     cycle    burn → found (mesh-pins --up herm-source herm-relay herm-relay-2; reader vessel on a scratch root)"
    say "              → witness carry → witness partition → burn"
  fi
  rule
}
if [ "$plan" = yes ]; then print_plan; exit 0; fi

LOGDIR="$(mktemp -d)"
green=0; red=0; FAILED_CYCLES=""
MESH_READY=no; SURFACE_SEATED=no; SURFACE_IMAGES_OWNED=no

step() {  # step <label> <log> <command...> — run, capture, report, return the command's exit code
  #
  # THE STATUS RIDES OUT OF THE COMMAND ITSELF. Under errexit a failing command would end this runner, and a condition-form
  # `if` would report the condition and never the command. So the command runs as the left side of `||`, its code lands in `ec`,
  # and `self_test` below keeps that law enforced rather than merely written. (A function run this way loses errexit inside it,
  # so each function chains its own commands with `&&` or `|| return`.)
  local label="$1" log="$2"; shift 2
  printf "   %-38s " "$label"
  local t0 t1 ec=0
  t0=$(date +%s)
  "$@" >"${LOGDIR}/${log}.log" 2>&1 || ec=$?
  t1=$(date +%s)
  if [ "$ec" -eq 0 ]; then
    say "✓ ($((t1 - t0))s)"; return 0
  fi
  say "✗ exit ${ec} ($((t1 - t0))s)"
  if [ -f "${LOGDIR}/${log}.log" ]; then
    grep -iE "✗|fail|fatal|error|refus" "${LOGDIR}/${log}.log" | tail -4 | sed 's/^/        /' || true
  fi
  return "$ec"
}

self_test() {  # prove the detector DETECTS — an instrument that cannot fail certifies nothing
  #
  # The house method, turned on this runner: force a step to fail and assert the runner reports it.
  # A green suite whose detector cannot go red measures the detector's silence, never the system.
  local out got=0
  out="$(step "self-test (must fail)" "selftest" sh -c 'exit 3' 2>&1)" || got=$?
  printf "   %-38s " "self-test"
  if [ "$got" -eq 3 ] && grep -q "✗ exit 3" <<<"$out"; then
    say "✓ the detector detects (a failing step returns 3 and prints ✗)"; return 0
  fi
  say "✗ THE DETECTOR IS BLIND — a failing step reported ${got}. Every verdict below reads void."
  return 1
}

# ── THE SURFACE STAGE ─────────────────────────────────────────────────────────────────────────────
operator_ids() { docker ps -aq --filter "label=com.docker.compose.project=lares-surface" | sort | tr '\n' ' '; }

# The house clears under its own guard: the scratch marker stands there, the path runs deep, and it names neither the account's
# home nor the operator's house. A house with no marker stands untouched.
guard_house() {
  local real acct op_env op_house
  real=$(realpath -m -- "$house")
  acct=$(getent passwd "$(id -u)" | cut -d: -f6)
  [ -n "$acct" ] || die "the account's home answers no read; the house stays"
  [ "$(printf '%s' "$real" | tr -cd '/' | wc -c)" -ge 3 ] || die "house $real runs too shallow to clear"
  [ "$real" != "$(realpath -m -- "$acct")" ] || die "house names the account's home; it stays"
  op_env="$acct/.lares/lares-surface.env"
  op_house=""
  if [ -f "$op_env" ]; then op_house=$(sed -n 's/^[[:space:]]*LARES_HOUSE=//p' "$op_env" | tail -n 1); fi
  if [ -n "$op_house" ] && [ "$real" = "$(realpath -m -- "$op_house")" ]; then die "house names the operator's house; it stays"; fi
}
clear_house() {
  [ -d "$house" ] || return 0
  [ -f "$house/.lar-test-scratch" ] || return 0
  guard_house
  find "$(realpath -m -- "$house")" -mindepth 1 -maxdepth 1 -exec rm -rf -- {} +
}

surface_lower() { if [ "$SURFACE_SEATED" = yes ]; then bash tools/scratch-house.sh down home="$home" >/dev/null 2>&1 || true; fi; }
surface_burn() { surface_lower; clear_house; }

# THE RE-FOUNDING'S CLEAR (founding-runbook#/fresh-state): the hearth goes with its identity, and so does the config bound to that
# identity. The faces, the realms and the rest of the config stay as the last house left them, the names its faces wore among them, and the next founding stands over them.
clear_hearth() {
  [ -f "$house/.lar-test-scratch" ] || { echo "no scratch marker at $house; nothing clears" >&2; return 1; }
  [ -d "$house/faces" ] && [ -d "$house/realms" ] || { echo "the last house left no faces or realms at $house, so this cycle would found over nothing" >&2; return 1; }
  guard_house
  rm -rf -- "$house/hearth" "$house/lock" "$house/run" "$house/cache" "$house/config/last-worn-face" "$house/config/kukulu-permanent.json" &&
    find "$house/config" -maxdepth 1 -name 'standing-report.*' -delete
}
surface_refound() { surface_lower; clear_hearth; }

# The project's containers and volumes read zero once the burn lands.
surface_left() {
  local c v
  c=$(docker ps -aq --filter "label=com.docker.compose.project=$SURFACE_PROJECT" | wc -l | tr -d ' ')
  v=$(docker volume ls -q --filter "label=com.docker.compose.project=$SURFACE_PROJECT" | wc -l | tr -d ' ')
  say "project $SURFACE_PROJECT: $c containers, $v volumes remain"
  [ "$c" = 0 ] && [ "$v" = 0 ]
}

show_witness() { # $1 = log name: the witness lines the walk printed
  if [ -f "${LOGDIR}/$1.log" ]; then grep -h 'scratch-house: witness' "${LOGDIR}/$1.log" | sed 's/^scratch-house: /        /' || true; fi
}

surface_prepare() {
  step "surface seat" "surface-seat" bash tools/scratch-house.sh seat home="$home" house="$house" port="$port" project="$SURFACE_PROJECT" ${workspace:+workspace="$workspace"} || return 1
  SURFACE_SEATED=yes
  # From here the run owns two tags, and the end of the run removes them.
  SURFACE_IMAGES_OWNED=yes
  if [ -n "$image" ]; then
    step "surface image reuse ($image)" "surface-image" surface_reuse_images || return 1
  else
    step "surface build (heavy lock)" "surface-build" bash tools/scratch-house.sh build home="$home" || return 1
  fi
}

# The standing project's pair gets this run's two tags; the layers stay shared, and no build runs.
surface_reuse_images() {
  local src
  for src in "$image:local" "$image-forge:local"; do
    docker image inspect "$src" >/dev/null 2>&1 || { echo "the standing image $src stands missing; build it first" >&2; return 1; }
  done
  docker tag "$image:local" "$SURFACE_PROJECT:local" && docker tag "$image-forge:local" "$SURFACE_PROJECT-forge:local"
}

# The run's own two tags go, by exact tag (never an image prune); a tag that stands absent needs no removal.
surface_images_remove() {
  local tag
  for tag in "$SURFACE_PROJECT:local" "$SURFACE_PROJECT-forge:local"; do
    if docker image inspect "$tag" >/dev/null 2>&1; then docker rmi "$tag" >/dev/null 2>&1 || true; fi
  done
}

surface_cycle() { # $1 = cycle number
  local r=0
  # The first cycle founds from void; each later one founds over the folders the last house wrote.
  if [ "$1" -eq 1 ]; then step "surface burn (void start)" "surface-burn-$1" surface_burn || r=1
  else step "surface hearth clears (folders stay)" "surface-burn-$1" surface_refound || r=1; fi
  step "surface prove (stage→found→up→witness→down)" "surface-prove-$1" bash tools/scratch-house.sh prove home="$home" port="$port" round="$1" || r=1
  show_witness "surface-prove-$1"
  step "surface burn reads zero left" "surface-left-$1" surface_left || r=1
  if [ "$1" -eq "$CYCLES" ]; then step "surface house clears" "surface-clear-$1" clear_house || r=1; fi
  return "$r"
}

# ── THE MESH STAGE ────────────────────────────────────────────────────────────────────────────────
mesh_prepare() {
  # One product image, named by digest, serves every container of the mesh stage.
  LARES_HARNESS_IMAGE="$(tools/harness-image.sh --resolve)" || return $?
  export LARES_HARNESS_IMAGE
  export COMPOSE_PROJECT_NAME="$MESH_PROJECT"
  MESH_READY=yes
}

mesh_compose() { docker compose -f "$COMPOSE_FILE" "$@"; }

# held_on <stream command…> -- <reading command…>: the event stream stands first, the reading runs once, and each line the
# stream prints owes one more reading; the wait ends when the reading holds. No clock ends it (the shape tools/mesh-scenarios.sh holds).
held_on() {
  local stream=() fifo pid line rc=1
  while [ "$#" -gt 0 ] && [ "$1" != "--" ]; do stream+=("$1"); shift; done
  shift
  fifo=$(mktemp -u); mkfifo "$fifo"
  "${stream[@]}" >"$fifo" 2>&1 &
  pid=$!
  exec 9<"$fifo"
  while :; do
    if "$@"; then rc=0; break; fi
    IFS= read -r line <&9 || { if "$@"; then rc=0; fi; break; }
    while read -r -t 0 line <&9 && IFS= read -r line <&9; do :; done
  done
  exec 9<&-
  kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; rm -f "$fifo"
  return "$rc"
}
mesh_network_released() { ! docker network ls --format '{{.Name}}' | grep "^${MESH_PROJECT}_mesh\$" >/dev/null; }

mesh_burn() {  # the mesh's clear: idempotent, and it waits for the network to release (down -v returns before it does)
  mesh_compose down -v >/dev/null 2>&1 || true
  unset HERM_SOURCE_PUBLISHER HERM_RELAY_PUBLISHER HERM_RELAY_2_PUBLISHER LARARIUM_A_PUBLISHER LARARIUM_B_PUBLISHER
  rm -f .mesh-pins.env
  held_on docker events --filter type=network --filter event=destroy -- mesh_network_released || true
}

# The reader vessel the witnesses dial as (peers prove first): a scratch root marked for the test door, with the tracked genesis,
# founded through the harness route (the held-out herm-mesh cell stands the same reader).
READER_ROOT=""
mesh_reader() {
  READER_ROOT="$LOGDIR/reader-root"
  mkdir -p "$READER_ROOT" || return 1
  node tools/test-scratch-marker.mjs "$READER_ROOT" || return 1
  git ls-files -z genesis/ | xargs -0 -I{} cp --parents "{}" "$READER_ROOT/" || return 1
  LAR_ROOT="$READER_ROOT" NODE_OPTIONS="--import=file://$ROOT/tools/test-ward-route.mjs" node packages/lares-cli/bin/lares.mjs found skip-build=true
}
mesh_found() {
  node tools/mesh-pins.mjs --up herm-source herm-relay herm-relay-2 && mesh_reader
}
mesh_witness_run() { # $1 = carry|partition
  [ -d "$READER_ROOT" ] || { echo "the reader root stands missing; found first" >&2; return 1; }
  local seat="--import=file://$ROOT/tools/test-ward-route.mjs"
  if [ "$1" = carry ]; then LAR_ROOT="$READER_ROOT" NODE_OPTIONS="$seat" bash tools/herm-mesh-witness.sh
  else LAR_ROOT="$READER_ROOT" NODE_OPTIONS="$seat" node tools/herm-mesh-partition.mjs; fi
}

mesh_cycle() { # $1 = cycle number; $2 = yes when this cycle leaves the mesh standing
  local r=0
  step "mesh burn (void start)" "mesh-burn-$1" mesh_burn || r=1
  step "mesh found (pins, 3 herms, reader)" "mesh-found-$1" mesh_found || r=1
  if [ "$r" -eq 0 ]; then step "mesh witness: carry" "mesh-carry-$1" mesh_witness_run carry || r=1; fi
  if [ "$r" -eq 0 ]; then step "mesh witness: partition" "mesh-part-$1" mesh_witness_run partition || r=1; fi
  if [ "$2" = yes ]; then say "   (mesh left standing — KEEP=1)"
  else step "mesh burn" "mesh-end-$1" mesh_burn || r=1; fi
  return "$r"
}

cleanup() {
  if [ "$MESH_READY" = yes ] && [ "$KEEP" != "1" ]; then mesh_compose down -v >/dev/null 2>&1 || true; fi
  if wants_surface && [ "$SURFACE_SEATED" = yes ]; then bash tools/scratch-house.sh down home="$home" >/dev/null 2>&1 || true; fi
  if [ "$SURFACE_IMAGES_OWNED" = yes ]; then surface_images_remove; fi
}
trap cleanup EXIT

# ── PREFLIGHT — the things a cycle cannot supply for itself ──────────────────────────────────────
rule; say "  REHEARSAL FOUNDING — $which, ${CYCLES} cycle(s)"; rule

command -v docker >/dev/null 2>&1 || { say "✗ PREFLIGHT: docker absent — the rehearsal branch needs it. (The operator's founding does not.)"; exit 2; }
docker compose version >/dev/null 2>&1 || { say "✗ PREFLIGHT: 'docker compose' unavailable (v2 plugin missing?)."; exit 2; }
say "   preflight                              ✓ docker stands"
self_test || exit 2

prepared=1
if wants_surface; then surface_prepare || prepared=0; fi
if [ "$prepared" -eq 1 ] && wants_mesh; then step "mesh image digest" "mesh-image" mesh_prepare || prepared=0; fi
say ""

OPERATOR_BEFORE=""
if wants_surface; then OPERATOR_BEFORE=$(operator_ids); fi

# ── THE CYCLE ─────────────────────────────────────────────────────────────────────────────────────
c=1
while [ "$c" -le "$CYCLES" ]; do
  say "── cycle ${c}/${CYCLES} ──────────────────────────────────────────────"
  ok=1
  if [ "$prepared" -ne 1 ]; then ok=0; say "   (a preparation step failed above; the cycle reads red)"; fi
  if [ "$ok" -eq 1 ] && wants_surface; then surface_cycle "$c" || ok=0; fi
  if [ "$ok" -eq 1 ] && wants_mesh; then
    keep_now=no; if [ "$c" -eq "$CYCLES" ] && [ "$KEEP" = "1" ]; then keep_now=yes; fi
    mesh_cycle "$c" "$keep_now" || ok=0
  fi
  if [ "$ok" -eq 1 ]; then
    green=$((green + 1)); say "   cycle ${c}: GREEN"
  else
    red=$((red + 1)); FAILED_CYCLES="${FAILED_CYCLES} ${c}"; say "   cycle ${c}: RED"
  fi
  say ""
  c=$((c + 1))
done

# The operator's own stack reads identical after the run (the surface stage touches none of it).
if wants_surface; then
  OPERATOR_AFTER=$(operator_ids)
  printf "   %-38s " "operator lares-surface untouched"
  if [ "$OPERATOR_BEFORE" = "$OPERATOR_AFTER" ]; then say "✓"; else say "✗ the operator's containers moved: [$OPERATOR_BEFORE] -> [$OPERATOR_AFTER]"; red=$((red + 1)); fi
fi

# ── THE VERDICT ───────────────────────────────────────────────────────────────────────────────────
rule
say "  cycles green: ${green}/${CYCLES}"
if [ "$red" -gt 0 ]; then
  say "  cycles red:  ${red} →${FAILED_CYCLES}"
  say "  logs:        ${LOGDIR}"
  rule
  say "  A RED CYCLE AMENDS THE RITE. Read the log, then rewrite the movement it contradicts"
  say "  (founding-runbook) — the run wins, never the document."
  exit 1
fi
rule
if wants_surface; then
  say "  Every surface cycle founded from void under the keeper (the staged route, no terminal), lit it and admitted the image,"
  say "  stood the vessel and forge over it, read the scene, and burned clean: 0 containers and 0 volumes left, the operator's"
  say "  own stack untouched."
fi
if wants_mesh; then
  say "  Every mesh cycle founded the herms from void, carried the dial through two hops with the signature verified at each,"
  say "  survived the relay cut on a learned dial, and burned clean."
fi
say ""
say "  BOUND, stated: one kernel · one clock · one disk. No second OS host, no remote @cad transit, no bilateral genesis,"
say "  no CONTRACTED founding, and the operator's TTY founding stands replaced by the staged route. A green rehearsal"
say "  buys confidence in the SEQUENCE, never in the field."
say ""
say "  next: repeat until it bores (CYCLES=…) — boredom names the readiness the operator's founding needs."
rule
exit 0
