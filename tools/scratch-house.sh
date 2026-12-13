#!/usr/bin/env bash
# scratch-house — the test-gate ladder's rung 3: a scratch container house the AI seat raises, proves and lowers with no hand.
#
#   tools/scratch-house.sh seat  home=<dir> house=<dir> [port=<n>] [project=<name>]
#        writes <home>/.lares/lares-surface.env (its own compose project, house root, port and images) and an EMPTY stand-in
#        for every forge bind under HOME (docker-compose.surface.yml's forge volumes): an exiting `claude` stub, empty codex and
#        copilot package dirs, empty ~/.claude ~/.codex ~/.copilot ~/.ssh, an empty ~/.gitconfig, and an empty agent-socket
#        stand-in, and the stage compose (surface-stage.yml with its override) the keeper's staged founding stands on. The scratch forge stands with no hands: nothing here copies, links or binds the account's own credentials.
#   tools/scratch-house.sh check home=<dir>     the static refusals alone (no docker): prints the plan, or refuses by name
#   tools/scratch-house.sh build home=<dir>     builds both scratch images from this checkout under the heavy lock
#   tools/scratch-house.sh up    home=<dir>     the shim's own `up` under the scratch HOME
#   tools/scratch-house.sh read  home=<dir>     proves the vessel answers: its health, then the shim's census and status reads
#   tools/scratch-house.sh stage home=<dir>
#        readies the keeper's staged founding: marks the house scratch (tools/test-scratch-marker.mjs, which refuses a root
#        holding custody), makes the house's class directories, stands the pūlama dark over the stage compose and reports the
#        image digest, seed frame and closure to it, as the shim's own `stand_pulama` does (the frame line stands pinned to the
#        shim's by tools/scratch-house.test.mjs). Refuses unless the scratch gate holds and no vessel runs.
#   tools/scratch-house.sh found home=<dir> [pet=<name>]
#        the staged founding: `found hearth=true` runs inside the keeper's container with no terminal (the stage override seats
#        the harness route there), seals the vessel and its face, and lights the keeper by that same route. Asserts the keeper
#        read `opens` or `already-unlocked` and the image stands admitted. Refuses unless the scratch gate holds, the marker
#        stands and no vessel runs. `up` then stands the vessel over the lit keeper.
#   tools/scratch-house.sh down  home=<dir>     takes the scratch project down (pūlama profile too) and reads zero containers
#   tools/scratch-house.sh prove home=<dir> [build=true]
#        up -> read -> down end to end; the down runs whatever the up or read answered
#
# WHAT THE RUNG REACHES: `up` stands the keeper DARK and the vessel at the locked floor, where it serves its public shelf and
# answers reads. `stage` then `found` light the keeper by the staged founding over a scratch house alone: the stage override
# seats the harness route inside the keeper, and the scratch gate (guards above, the stage files, the marker) holds before either
# act. This tool never resets and never founds or lights an operator's house: the operator's founding stays the operator's own,
# under the shim on a terminal.
#
# THE GUARDS (any doubt refuses): HOME must name a directory away from the account's home; its env file must name a project
# other than lares-surface and a house root other than the account's own house; the operator's env file is never read as the
# scratch one. SSH_AUTH_SOCK points at the stand-in, so the account's agent socket never binds into the forge.
# Self-test (static, no docker): tools/scratch-house.test.mjs.
set -euo pipefail

ROOT=$(cd "$(dirname "$0")/.." && pwd)
HEAVY_LOCK=${SCRATCH_HEAVY_LOCK:-$(dirname "$ROOT")/.heavy.lock}
die() { printf 'scratch-house: %s\n' "$*" >&2; exit 2; }
CLI="packages/lares-cli/bin/lares.mjs"
PULAMA_MAIN="packages/lararium-node/dist/src/pulama-main.js"
PULAMA_CLOSURE_FORMAT='{{ index .Config.Labels "lares.pulama.closure" }}'

[ "$#" -gt 0 ] || die "usage: scratch-house.sh seat|check|build|up|read|stage|found|down|prove home=<dir> [...]"
verb=$1; shift
home=""; house=""; port=4391; project=lares-scratch; build=""; pet=rehearsal
for a in "$@"; do
  case "$a" in
    home=*) home=${a#home=} ;;
    house=*) house=${a#house=} ;;
    port=*) port=${a#port=} ;;
    project=*) project=${a#project=} ;;
    build=*) build=${a#build=} ;;
    pet=*) pet=${a#pet=} ;;
    *) die "$verb takes home=, house=, port=, project=, build= and pet=, and \"$a\" names none of them" ;;
  esac
done
[ -n "$home" ] || die "$verb wants home=<dir>: the scratch HOME"
case "$home" in /*) ;; *) die "home= wants an absolute path, and \"$home\" reads relative" ;; esac

account_home=$(getent passwd "$(id -u)" 2>/dev/null | cut -d: -f6) || account_home=""
[ -n "$account_home" ] || die "the account's home answers no read, so no scratch home can stand apart from it"
same_path() { [ "$(realpath -m -- "$1")" = "$(realpath -m -- "$2")" ]; }
inside() { case "$(realpath -m -- "$1")/" in "$(realpath -m -- "$2")/"*) return 0 ;; esac; return 1; }
if inside "$home" "$account_home"; then die "home= $home rests inside the account's home; a scratch home stands apart from it"; fi

env_file=$home/.lares/lares-surface.env
stage_file=$home/.lares/surface-stage.yml
stage_over=$home/.lares/surface-stage.override.yml
op_env=$account_home/.lares/lares-surface.env
same_path "$env_file" "$op_env" && die "the scratch env file would be the operator's own"
env_value() { [ -f "$2" ] || return 0; sed -n "s/^[[:space:]]*$1=//p" "$2" | tail -n 1; } # an absent env file names nothing (a host with no house of its own, like a CI runner)

# THE STAGE FILES (the surface rehearsal's own compose, beside the env file under the scratch HOME). The stage file includes the
# surface compose by this checkout's absolute path plus the override, so docker-compose.surface.yml stays byte-identical and
# carries neither LAR_STAGE_DIR nor LARES_TEST_FOUNDING. The override seats the harness route on the two keeper services alone
# (the founding runs inside the keeper): the test-ward-route import, this checkout's tools read-only (the product image never
# copies it), and the house's scratch marker as a one-file read-only bind. The shim and `dc` both read the stage file through
# LARES_COMPOSE_FILE. Seat and check write and compare the same text, so a stage file that names another checkout or house refuses.
stage_file_text() { # $1 = env file path
  cat <<EOF
include:
  - path:
      - $ROOT/docker-compose.surface.yml
      - $stage_over
    env_file: $1
EOF
}
stage_over_text() { # $1 = the scratch house root
  cat <<EOF
x-stage-seat: &stage-seat
  environment:
    LAR_STAGE_DIR: /lar
    LARES_TEST_FOUNDING: "1"
    NODE_OPTIONS: "--import=file:///app/tools/test-ward-route.mjs"
  volumes:
    - type: bind
      source: $ROOT/tools
      target: /app/tools
      read_only: true
    - type: bind
      source: $1/.lar-test-scratch
      target: /lar/.lar-test-scratch
      read_only: true
services:
  pulama: *stage-seat
  pulama-b: *stage-seat
EOF
}

seat() {
  [ -n "$house" ] || die "seat wants house=<dir>: the scratch house root"
  case "$house" in /*) ;; *) die "house= wants an absolute path" ;; esac
  [ "$project" != lares-surface ] || die "project= names the operator's project"
  op_house=$(env_value LARES_HOUSE "$op_env")
  [ -z "$op_house" ] || ! same_path "$house" "$op_house" || die "house= names the operator's house"
  case "$port" in ''|*[!0-9]*) die "port= wants a number" ;; esac
  mkdir -p "$home/.lares" "$house"
  cat > "$env_file" <<EOF
COMPOSE_PROJECT_NAME=$project
LARES_HOUSE=$house
LARES_PORT=$port
LARES_IMAGE=$project:local
LARES_FORGE_IMAGE=$project-forge:local
LARES_WORKSPACE=$ROOT
EOF
  stage_file_text "$env_file" > "$stage_file"
  stage_over_text "$house" > "$stage_over"
  mods=$home/.nvm/versions/node/v24.15.0/lib/node_modules
  mkdir -p "$home/.local/bin" "$mods/@openai/codex" "$mods/@github/copilot" \
    "$home/.claude" "$home/.codex" "$home/.copilot" "$home/.ssh"
  printf '#!/bin/sh\necho "scratch stand-in: no claude in a scratch forge" >&2\nexit 1\n' > "$home/.local/bin/claude"
  chmod 755 "$home/.local/bin/claude"
  [ -e "$home/.gitconfig" ] || : > "$home/.gitconfig"
  [ -e "$home/.ssh-agent-stand-in" ] || : > "$home/.ssh-agent-stand-in"
  printf 'scratch-house: seated %s (project %s, house %s, port %s)\n' "$home" "$project" "$house" "$port"
}

# The static refusals over a seated home: every stand-in present, none a link, the env file apart from the operator's.
check() {
  [ -f "$env_file" ] || die "no env file at $env_file; run seat first"
  s_project=$(env_value COMPOSE_PROJECT_NAME "$env_file"); s_house=$(env_value LARES_HOUSE "$env_file")
  [ -n "$s_project" ] && [ "$s_project" != lares-surface ] || die "the env file names project \"$s_project\"; a scratch house names its own"
  [ -n "$s_house" ] || die "the env file names no LARES_HOUSE"
  op_house=$(env_value LARES_HOUSE "$op_env")
  [ -z "$op_house" ] || ! same_path "$s_house" "$op_house" || die "the env file names the operator's house"
  mods=$home/.nvm/versions/node/v24.15.0/lib/node_modules
  for p in .local/bin/claude .gitconfig .ssh-agent-stand-in .claude .codex .copilot .ssh \
    .nvm/versions/node/v24.15.0/lib/node_modules/@openai/codex .nvm/versions/node/v24.15.0/lib/node_modules/@github/copilot; do
    [ -e "$home/$p" ] || die "stand-in $p stands missing; run seat"
    [ ! -L "$home/$p" ] || die "stand-in $p reads as a link; a scratch home holds stand-ins, never links"
  done
  for d in .claude .codex .copilot .ssh; do
    [ -z "$(ls -A "$home/$d")" ] || die "stand-in $d holds files; a scratch forge stands with no hands"
  done
  [ ! -s "$home/.gitconfig" ] || die "stand-in .gitconfig holds content"
  [ ! -L "$mods" ] || die "stand-in node_modules reads as a link"
  [ -f "$stage_file" ] && [ -f "$stage_over" ] || die "the stage files stand missing under $home/.lares; run seat"
  stage_file_text "$env_file" | cmp -s - "$stage_file" || die "the stage file names more or other than this checkout's surface compose and the scratch override; run seat"
  stage_over_text "$s_house" | cmp -s - "$stage_over" || die "the stage override names more or other than this checkout's tools and the scratch house's marker; run seat"
  printf 'scratch-house: home %s · project %s · house %s\n' "$home" "$s_project" "$s_house"
}

scratch_env() {
  export HOME="$home" SSH_AUTH_SOCK="$home/.ssh-agent-stand-in"
  export DOCKER_CONFIG=${DOCKER_CONFIG:-$account_home/.docker}
  # The shim and `dc` read the stage compose (the surface compose plus the keeper's test seat) through the shim's own compose-file name.
  export LARES_COMPOSE_FILE="$stage_file"
  unset LAR_ROOT LARES_HOST_CLAUDE_BIN LARES_HOST_CODEX_DIR LARES_HOST_COPILOT_DIR LARES_FORGE_CHECKOUT
}
dc() { docker compose --env-file "$env_file" -f "$stage_file" --profile pulama "$@"; }
resolved_project() {
  r=$(dc config 2>/dev/null | sed -n 's/^name:[[:space:]]*//p' | head -n 1)
  [ -n "$r" ] && [ "$r" != lares-surface ] || die "compose resolves project \"$r\" under $env_file; refusing"
  printf '%s' "$r"
}

build_images() {
  export GIT_REV; GIT_REV=$(git -C "$ROOT" rev-parse HEAD)
  printf 'scratch-house: building %s and its forge from %s under %s\n' "$(env_value LARES_IMAGE "$env_file")" "$GIT_REV" "$HEAVY_LOCK"
  flock "$HEAVY_LOCK" docker compose --env-file "$env_file" -f "$ROOT/docker-compose.surface.yml" build lares forge-node
}

up() { (cd "$ROOT" && bash tools/lares-container.sh up </dev/null); }

read_vessel() {
  p=$(resolved_project)
  id=$(dc ps -q --status running lares | head -n 1)
  [ -n "$id" ] || die "no vessel runs in project $p"
  health=$(docker inspect --format '{{.State.Health.Status}}' "$id" 2>/dev/null || printf 'none')
  printf 'scratch-house: vessel %s health=%s\n' "$id" "$health"
  [ "$health" = healthy ] || die "the vessel reads $health"
  rc=0
  (cd "$ROOT" && bash tools/lares-container.sh census </dev/null) || rc=$?
  printf 'scratch-house: census exit=%s\n' "$rc"
  (cd "$ROOT" && bash tools/lares-container.sh pulama status </dev/null) || printf 'scratch-house: pulama status exit=%s\n' "$?"
  return "$rc"
}

# THE SCRATCH GATE: every stage or found act passes it first. The top-level guards (HOME apart from the account, an env file that
# is not the operator's) already held; here the static refusals of `check` hold, the compose resolves a project other than
# lares-surface, and the scratch house stands apart from the operator's.
scratch_gate() {
  check >/dev/null
  resolved_project >/dev/null
  [ -n "$s_house" ] && [ "$(realpath -m -- "$s_house")" != "$(realpath -m -- "$account_home")" ] || die "the scratch house names the account's home"
  if [ -n "$(dc ps -q --status running lares)" ]; then die "a vessel runs in the scratch project; the staged founding runs with none standing (down first)"; fi
}

# The class directories the shim's `ensure_house` makes, made here so the keeper's binds find them as the operator.
stage_dirs() {
  for c in hearth sensoriums faces realms library config forge; do mkdir -p -- "$s_house/$c"; done
  mkdir -p -- "$s_house/forge/benches" "$s_house/hearth/pulama" "$s_house/lock"
}

stage_keeper() {
  scratch_gate
  stage_dirs
  (cd "$ROOT" && node tools/test-scratch-marker.mjs "$s_house") || die "the scratch marker refused $s_house"
  [ -f "$s_house/.lar-test-scratch" ] || die "the marker stands missing at $s_house/.lar-test-scratch"
  dc up -d --no-recreate pulama </dev/null || die "the pūlama did not stand"
  image=$(env_value LARES_IMAGE "$env_file")
  digest=$(docker image inspect --format '{{.Id}}' "$image" | tr -d '\r') || die "the scratch image $image stands missing; run build first"
  # The seed frame stays word for word the shim's stand_pulama line (a pin test reads both files).
  frame=$(docker run --rm -e LAR_ROOT=/lar "$image" node "$CLI" vessel floor seed genesis=/app/genesis image="$digest" 2>/dev/null | tail -n 1) || frame=""
  case "$frame" in '{'*) report=$frame ;; *) report=$digest ;; esac
  dc exec -T pulama node "$PULAMA_MAIN" image "$report" </dev/null || die "the pūlama refused the image report for $digest"
  id=$(dc ps -q --status running pulama)
  closure=$(docker inspect --format "$PULAMA_CLOSURE_FORMAT" "$id" 2>/dev/null | tr -d '\r') || closure=""
  if printf '%s' "$closure" | grep -Eq '^sha256:[0-9a-f]{64}$'; then
    dc exec -T pulama node "$PULAMA_MAIN" closure "$closure" </dev/null >/dev/null || die "the pūlama refused its closure report"
  fi
  printf 'scratch-house: keeper staged dark over %s (image %s)\n' "$s_house" "$digest"
}

found_staged() {
  scratch_gate
  [ -f "$s_house/.lar-test-scratch" ] || die "no scratch marker at $s_house; run stage first (nothing founded)"
  [ -n "$(dc ps -q --status running pulama)" ] || die "no pūlama runs in the scratch project; run stage first (nothing founded)"
  case "$pet" in ''|*[!a-z0-9-]*) die "pet= wants a lowercase name of letters, digits and hyphens" ;; esac
  rc=0
  out=$(dc exec -T pulama node "$CLI" found hearth=true name="$pet" skip-build=true root=/lar genesis=/app/genesis json=true </dev/null) || rc=$?
  printf '%s\n' "$out"
  [ "$rc" = 0 ] || die "the staged founding exited $rc (nothing further stands on it)"
  flat=$(printf '%s' "$out" | tr -d ' \t\r\n')
  case "$flat" in *'"reading":"opens"'*|*'"reading":"already-unlocked"'*) ;; *) die "the keeper read no opening route (above)" ;; esac
  case "$flat" in *'"admit":"admitted"'*|*'"admit":"already-admitted"'*) ;; *) die "the keeper admitted no image (above)" ;; esac
  printf 'scratch-house: founded %s; the keeper stands lit and the image admitted\n' "$pet"
}

down() {
  p=$(resolved_project)
  dc down
  left=$(docker ps -aq --filter "label=com.docker.compose.project=$p" | wc -l | tr -d ' ')
  printf 'scratch-house: %s containers remain in project %s\n' "$left" "$p"
  [ "$left" = 0 ]
}

case "$verb" in
  seat) seat ;;
  check) check ;;
  build) check; scratch_env; resolved_project >/dev/null; build_images ;;
  up) check; scratch_env; resolved_project >/dev/null; up ;;
  read) check; scratch_env; read_vessel ;;
  down) check; scratch_env; down ;;
  prove)
    check; scratch_env; resolved_project >/dev/null
    [ "$build" != true ] || build_images
    up_rc=0; read_rc=0; down_rc=0
    up || up_rc=$?
    [ "$up_rc" -ne 0 ] || read_vessel || read_rc=$?
    down || down_rc=$?
    printf 'scratch-house: prove up=%s read=%s down=%s\n' "$up_rc" "$read_rc" "$down_rc"
    [ "$up_rc" = 0 ] && [ "$read_rc" = 0 ] && [ "$down_rc" = 0 ] ;;
  stage) stage_keeper ;;
  found) found_staged ;;
  *) die "no verb \"$verb\"; seat|check|build|up|read|stage|found|down|prove" ;;
esac
