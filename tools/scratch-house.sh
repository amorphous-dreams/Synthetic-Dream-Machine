#!/usr/bin/env bash
# scratch-house — the test-gate ladder's rung 3: a scratch container house the AI seat raises, proves and lowers with no hand.
#
#   tools/scratch-house.sh seat  home=<dir> house=<dir> [port=<n>] [project=<name>]
#        writes <home>/.lares/lares-surface.env (its own compose project, house root, port and images) and an EMPTY stand-in
#        for every forge bind under HOME (docker-compose.surface.yml's forge volumes): an exiting `claude` stub, empty codex and
#        copilot package dirs, empty ~/.claude ~/.codex ~/.copilot ~/.venv ~/.ssh, an empty ~/.gitconfig, an empty <house>/run/ssh
#        (no login agent), and the stage compose (surface-stage.yml with its override) the keeper's staged founding stands on. The scratch forge stands with no hands: nothing here copies, links or binds the account's own credentials.
#   tools/scratch-house.sh guard home=<dir>     the home guards alone (no env file read): the caller's static refusal of an unguarded home
#   tools/scratch-house.sh check home=<dir>     the static refusals alone (no docker): prints the plan, or refuses by name
#   tools/scratch-house.sh build home=<dir>     builds both scratch images from this checkout under the heavy lock
#   tools/scratch-house.sh up    home=<dir>     the shim's own `up` under the scratch HOME
#   tools/scratch-house.sh read  home=<dir>     proves the vessel answers: its health, then the shim's census and status reads
#   tools/scratch-house.sh stage home=<dir>
#        readies the keeper's staged founding: marks the house scratch (tools/test-scratch-marker.mjs, which refuses a root
#        holding custody), makes the house's class directories, lays the seeds (a realm wiki leaf, that realm's bag leaf and
#        the h0 face's personal leaf, one tiddler each, beside the forge's realm wiki), stands the pūlama dark over the stage compose and reports the
#        image digest, seed frame and closure to it, as the shim's own `stand_pulama` does (the frame line stands pinned to the
#        shim's by tools/scratch-house.test.mjs). Refuses unless the scratch gate holds and no vessel runs.
#   tools/scratch-house.sh found home=<dir> [pet=<name>] [faces=<pet1>,<pet2>]
#        the staged founding: `found hearth=true faces=…` runs inside the keeper's container with no terminal (the stage override
#        seats the harness route there), seals the vessel, persona zero and each face `faces=` names (default
#        rehearsal-heron,rehearsal-egret), and lights the keeper by that same route. Asserts the keeper read `opens` or
#        `already-unlocked` and the image stands admitted. Refuses unless the scratch gate holds, the marker stands and no vessel
#        runs. `up` then stands the vessel over the lit keeper and pours every face, and nothing else walks them.
#   tools/scratch-house.sh witness home=<dir> [phase=before|after] [pet=<name>]
#        reads the staged scene, each read by exit code. phase=before (after stage, before found) is the negative control: the
#        keeper reads dark and no admission record rests, so the reads below can fail, and the seeds rest on disk. phase=after (default, over the standing
#        vessel): the keeper lit with the fire, an admission record under hearth/pulama/records, `pulama status` rc 0, the
#        vessel and forge-node healthy, census rc 0, no `[vessel-identity] no key file` in the vessel's log, a wiki put read
#        back by get, each seed the stage laid read back by get on its wiki's recipe (`realm wiki notes poured`, `realm bag
#        notes poured`, `h0 personal notes poured`), and `spirit om` then `spirit hum` for the rehearsal pet, each rc 0. THE ROAD: every face the founding
#        sealed (pet= at h0, each faces= name at h1 onward) stands labelled in config/face-labels with its pet-name at its
#        ordinal, and the last `up`'s own lines (<home>/.lares/scratch-up.log) name each face poured whole and the vessel
#        resting on h0, so found -> up stands the house with no `persona new` and no `wear 0`.
#   tools/scratch-house.sh rest  home=<dir>     closes it as a person would: vessel, then keeper, then nothing stands
#   tools/scratch-house.sh down  home=<dir>     takes the scratch project down (pūlama profile too) and reads zero containers
#        and REMOVES THAT PROJECT'S OWN VOLUMES (the keeper's device and its socket); no other project's volume gets touched
#   tools/scratch-house.sh prove home=<dir> [house=<dir>] [build=true]
#        [seat (when house= names one)] -> [build] -> stage -> witness before -> found (faces=) -> up -> read -> witness after -> rest -> down
#        end to end; the down runs whatever any step answered, and takes the project's volumes with it
#
# WHAT THE RUNG REACHES: `up` stands the keeper DARK and the vessel at the locked floor, where it serves its public shelf and
# answers reads. `stage` then `found` light the keeper by the staged founding over a scratch house alone: the stage override
# seats the harness route inside the keeper, and the scratch gate (guards above, the stage files, the marker) holds before either
# act. This tool never resets and never founds or lights an operator's house: the operator's founding stays the operator's own,
# under the shim on a terminal.
#
# THE GUARDS (any doubt refuses): HOME must name a directory away from the account's home; its env file must name a project
# other than lares-surface and a house root other than the account's own house; the operator's env file is never read as the
# scratch one. The forge binds the scratch house's own empty run/ssh, so no agent of the account's reaches it.
# Self-test (static, no docker): tools/scratch-house.test.mjs.
set -euo pipefail

ROOT=$(cd "$(dirname "$0")/.." && pwd)
HEAVY_LOCK=${SCRATCH_HEAVY_LOCK:-$(dirname "$ROOT")/.heavy.lock}
die() { printf 'scratch-house: %s\n' "$*" >&2; exit 2; }
CLI="packages/lares-cli/bin/lares.mjs"
PULAMA_MAIN="packages/lararium-node/dist/src/pulama-main.js"
PULAMA_CLOSURE_FORMAT='{{ index .Config.Labels "lares.pulama.closure" }}'

[ "$#" -gt 0 ] || die "usage: scratch-house.sh guard|seat|check|build|up|read|stage|found|witness|rest|down|prove home=<dir> [...]"
verb=$1; shift
home=""; house=""; port=4391; project=lares-scratch; build=""; pet=rehearsal; faces=rehearsal-heron,rehearsal-egret; phase=after; round=1; workspace=$ROOT
for a in "$@"; do
  case "$a" in
    home=*) home=${a#home=} ;;
    house=*) house=${a#house=} ;;
    port=*) port=${a#port=} ;;
    project=*) project=${a#project=} ;;
    build=*) build=${a#build=} ;;
    pet=*) pet=${a#pet=} ;;
    faces=*) faces=${a#faces=} ;;
    phase=*) phase=${a#phase=} ;;
    round=*) round=${a#round=} ;;
    workspace=*) workspace=${a#workspace=} ;;
    *) die "$verb takes home=, house=, port=, project=, build=, pet=, faces=, phase=, round= and workspace=, and \"$a\" names none of them" ;;
  esac
done
case "$round" in ''|*[!0-9]*|0) die "round= wants the founding's number over this house, from 1" ;; esac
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
LARES_WORKSPACE=$workspace
EOF
  stage_file_text "$env_file" > "$stage_file"
  stage_over_text "$house" > "$stage_over"
  mods=$home/.nvm/versions/node/v24.15.0/lib/node_modules
  mkdir -p "$home/.local/bin" "$mods/@openai/codex" "$mods/@github/copilot" \
    "$home/.claude" "$home/.codex" "$home/.copilot" "$home/.venv" "$home/.ssh"
  # The stub answers its name and refuses all work: the forge's launch-caps probe reads one body present (`--version`),
  # so forge-node stands healthy, and any launch the stub meets exits 1 having run nothing.
  printf '#!/bin/sh\n[ "$1" = --version ] && { echo "0.0.0 (scratch stand-in)"; exit 0; }\necho "scratch stand-in: no claude in a scratch forge" >&2\nexit 1\n' > "$home/.local/bin/claude"
  chmod 755 "$home/.local/bin/claude"
  [ -e "$home/.gitconfig" ] || : > "$home/.gitconfig"
  mkdir -p "$house/run/ssh"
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
  for p in .local/bin/claude .gitconfig .claude .codex .copilot .venv .ssh \
    .nvm/versions/node/v24.15.0/lib/node_modules/@openai/codex .nvm/versions/node/v24.15.0/lib/node_modules/@github/copilot; do
    [ -e "$home/$p" ] || die "stand-in $p stands missing; run seat"
    [ ! -L "$home/$p" ] || die "stand-in $p reads as a link; a scratch home holds stand-ins, never links"
  done
  for d in .claude .codex .copilot .venv .ssh; do
    [ -z "$(ls -A "$home/$d")" ] || die "stand-in $d holds files; a scratch forge stands with no hands"
  done
  [ -z "$(ls -A "$s_house/run/ssh" 2>/dev/null)" ] || die "$s_house/run/ssh holds files; a scratch forge reaches no login agent"
  [ ! -s "$home/.gitconfig" ] || die "stand-in .gitconfig holds content"
  [ ! -L "$mods" ] || die "stand-in node_modules reads as a link"
  [ -f "$stage_file" ] && [ -f "$stage_over" ] || die "the stage files stand missing under $home/.lares; run seat"
  stage_file_text "$env_file" | cmp -s - "$stage_file" || die "the stage file names more or other than this checkout's surface compose and the scratch override; run seat"
  stage_over_text "$s_house" | cmp -s - "$stage_over" || die "the stage override names more or other than this checkout's tools and the scratch house's marker; run seat"
  printf 'scratch-house: home %s · project %s · house %s\n' "$home" "$s_project" "$s_house"
}

scratch_env() {
  export HOME="$home"
  export DOCKER_CONFIG=${DOCKER_CONFIG:-$account_home/.docker}
  # The shim and `dc` read the stage compose (the surface compose plus the keeper's test seat) through the shim's own compose-file name.
  export LARES_COMPOSE_FILE="$stage_file"
  unset LAR_ROOT SSH_AUTH_SOCK LARES_HOST_CLAUDE_BIN LARES_HOST_NODE_MODULES_DIR LARES_FORGE_CHECKOUT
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

# THE STAND'S OWN LINES rest beside the env file, so the witness reads what this `up` poured (its `pour:` lines) and nothing older.
up_log=$home/.lares/scratch-up.log
up() { (cd "$ROOT" && bash tools/lares-container.sh up </dev/null) 2>&1 | tee "$up_log"; }

read_vessel() {
  p=$(resolved_project)
  id=$(dc ps -q --status running lares | head -n 1)
  [ -n "$id" ] || die "no vessel runs in project $p"
  health=$(docker inspect --format '{{.State.Health.Status}}' "$id" 2>/dev/null || printf 'none')
  printf 'scratch-house: vessel %s health=%s\n' "$id" "$health"
  [ "$health" = healthy ] || die "the vessel reads $health"
  rc=0
  (cd "$ROOT" && bash tools/lares-container.sh vessel census </dev/null) || rc=$?
  printf 'scratch-house: census exit=%s\n' "$rc"
  (cd "$ROOT" && bash tools/lares-container.sh pulama status </dev/null) || printf 'scratch-house: pulama status exit=%s\n' "$?"
  return "$rc"
}

# THE SCRATCH GATE: every stage or found act passes it first. The top-level guards (HOME apart from the account, an env file that
# is not the operator's) already held; here the static refusals of `check` hold, the compose resolves a project other than
# lares-surface, and the scratch house stands apart from the operator's.
scratch_gate() { # $1 = running: the act reads a standing vessel, so none-standing is no part of its gate
  check >/dev/null
  resolved_project >/dev/null
  [ -n "$s_house" ] && [ "$(realpath -m -- "$s_house")" != "$(realpath -m -- "$account_home")" ] || die "the scratch house names the account's home"
  if [ "${1:-}" != running ] && [ -n "$(dc ps -q --status running lares)" ]; then die "a vessel runs in the scratch project; the staged founding runs with none standing (down first)"; fi
}

# The class directories the shim's `ensure_house` makes, made here so the keeper's binds find them as the operator.
stage_dirs() {
  for c in hearth sensoriums faces realms library config forge; do mkdir -p -- "$s_house/$c" || die "cannot make $s_house/$c"; done
  mkdir -p -- "$s_house/forge/benches" "$s_house/hearth/pulama" "$s_house/lock" "$s_house/realms/forge/wikis/forge" || die "cannot make the keeper's state directory under $s_house"
  # The forge reads its own realm's shore as ground (tools/forge-launch.mjs ground: readdir of realms/forge/wikis/forge); an
  # operator's house keeps that root on disk across a founding, and a fresh scratch house seeds it empty here.
}

# THE SEEDS: one leaf of each kind an operator's house carries beyond the forge's realm wiki, so the founding's pours meet the
# real house's shape: a second realm's wiki leaf (wikiLeavesOf), that realm's bag leaf, the canon its wiki rides over
# (bagLeavesOf), and the h0 face's personal leaf (the face pool's `<realm>/wikis/<slug>/personal/` pour). Each line names the wiki slug, the
# leaf under the house root, the one tiddler's title, then the witness's reading for it.
seed_leaves() {
  printf '%s\n' \
    "notes realms/notes/wikis/notes scratch-seed-realm-wiki realm wiki notes poured" \
    "notes realms/notes/bags/notes scratch-seed-realm-bag realm bag notes poured" \
    "notes faces/$pet/notes/wikis/notes/personal scratch-seed-h0-personal h0 personal notes poured"
}
# A seed's text names its own title, so a read that echoes back only the asked-for title never matches it.
seed_text() { printf 'the %s seed rests poured' "$1"; }
# Each leaf holds one `.tid` in the form the house's own mirrors write: the title field, a blank line, then the text.
stage_seeds() {
  while read -r s_slug s_dir s_title _; do
    mkdir -p -- "$s_house/$s_dir" || die "cannot make the seed leaf $s_house/$s_dir"
    printf 'title: %s\n\n%s\n' "$s_title" "$(seed_text "$s_title")" > "$s_house/$s_dir/$s_title.tid" || die "cannot lay the seed $s_title for $s_slug"
  done < <(seed_leaves)
}

stage_keeper() {
  scratch_gate
  # The vessel reads its checkout through the workspace bind, and git inside it must find the repository there: a linked
  # worktree's `.git` names a gitdir outside the bind, so the census reads "unanswered". A plain clone holds its own `.git`.
  s_ws=$(env_value LARES_WORKSPACE "$env_file")
  [ -d "$s_ws/.git" ] || die "the workspace $s_ws holds no .git directory (a linked worktree reads no checkout inside the vessel); clone one (git clone --branch <branch> <repo> <dir>) and seat workspace=<dir>"
  stage_dirs
  stage_seeds
  (cd "$ROOT" && node tools/test-scratch-marker.mjs "$s_house") || die "the scratch marker refused $s_house"
  [ -f "$s_house/.lar-test-scratch" ] || die "the marker stands missing at $s_house/.lar-test-scratch"
  dc up -d --no-recreate pulama </dev/null || die "the pūlama did not stand"
  image=$(env_value LARES_IMAGE "$env_file")
  digest=$(docker image inspect --format '{{.Id}}' "$image" | tr -d '\r') || die "the scratch image $image stands missing; run build first"
  # The seed frame stays word for word the shim's stand_pulama line (a pin test reads both files).
  frame=$(docker run --rm -e LAR_ROOT=/lar "$image" node "$CLI" vessel floor seed genesis=/app/genesis image="$digest" 2>/dev/null | tail -n 1) || frame=""
  case "$frame" in '{'*) report=$frame ;; *) report=$digest ;; esac
  dc exec -T pulama node "$PULAMA_MAIN" image "$report" </dev/null || die "the pūlama refused the image report for $digest"
  id=$(dc ps -q --status running pulama) || die "the pūlama's container reads no id"
  closure=$(docker inspect --format "$PULAMA_CLOSURE_FORMAT" "$id" 2>/dev/null | tr -d '\r') || closure=""
  if grep -Eq '^sha256:[0-9a-f]{64}$' <<<"$closure"; then
    dc exec -T pulama node "$PULAMA_MAIN" closure "$closure" </dev/null >/dev/null || die "the pūlama refused its closure report"
  fi
  printf 'scratch-house: keeper staged dark over %s (image %s)\n' "$s_house" "$digest"
}

found_staged() {
  scratch_gate
  [ -f "$s_house/.lar-test-scratch" ] || die "no scratch marker at $s_house; run stage first (nothing founded)"
  [ -n "$(dc ps -q --status running pulama)" ] || die "no pūlama runs in the scratch project; run stage first (nothing founded)"
  case "$pet" in ''|*[!a-z0-9-]*) die "pet= wants a lowercase name of letters, digits and hyphens" ;; esac
  case "$faces" in ''|*[!a-z0-9,-]*|,*|*,|*,,*) die "faces= wants comma-joined lowercase names of letters, digits and hyphens" ;; esac
  rc=0
  out=$(dc exec -T pulama node "$CLI" found hearth=true name="$pet" faces="$faces" skip-build=true root=/lar genesis=/app/genesis json=true </dev/null) || rc=$?
  printf '%s\n' "$out"
  [ "$rc" = 0 ] || die "the staged founding exited $rc (nothing further stands on it)"
  flat=$(printf '%s' "$out" | tr -d ' \t\r\n')
  case "$flat" in *'"reading":"opens"'*|*'"reading":"already-unlocked"'*) ;; *) die "the keeper read no opening route (above)" ;; esac
  case "$flat" in *'"admit":"admitted"'*|*'"admit":"already-admitted"'*) ;; *) die "the keeper admitted no image (above)" ;; esac
  printf 'scratch-house: founded %s with faces %s; the keeper stands lit and the image admitted\n' "$pet" "$faces"
}

# The keeper's status, flattened as the shim's own reads flatten it.
keeper_flat() { dc exec -T pulama node "$PULAMA_MAIN" status </dev/null 2>/dev/null | tr -d ' \t\r\n'; }
# Whether an admission record rests under the keeper's state (the shim's own `pulama_admitted_last` read of the same directory).
admitted_record_stands() {
  a_dir="$s_house/hearth/pulama/records"
  [ -d "$a_dir" ] || return 1
  grep -l 'lares/pulama/admitted/' "$a_dir"/*.json >/dev/null 2>&1
}
wit() { printf 'scratch-house: witness %-34s %s\n' "$1" "$2"; }

witness_scene() {
  flat=$(keeper_flat) || flat=""
  if [ "$phase" = before ]; then
    # THE NEGATIVE CONTROL: before the founding the same reads must come back dark and absent, else the reads below prove nothing.
    case "$flat" in *'"lit":true'*) die "witness before: the keeper reads lit ahead of any founding, so the lit read cannot fail" ;; esac
    if admitted_record_stands; then die "witness before: an admission record rests ahead of any founding, so the record read cannot fail"; fi
    wit "keeper dark, no admission (control)" ok
    while read -r s_slug s_dir s_title _; do
      [ -f "$s_house/$s_dir/$s_title.tid" ] || die "witness before: the stage laid no seed $s_title under $s_house/$s_dir"
    done < <(seed_leaves)
    wit "seeds rest on disk (realm wiki, bag, personal)" ok
    return 0
  fi
  [ "$phase" = after ] || die "phase= wants before or after"
  case "$flat" in *'"lit":true'*) ;; *) die "witness: the keeper reads no lit (status: $flat)" ;; esac
  case "$flat" in *'"fire":true'*) ;; *) die "witness: the keeper holds no fire (status: $flat)" ;; esac
  wit "keeper lit, fire held" ok
  (cd "$ROOT" && bash tools/lares-container.sh pulama status </dev/null >/dev/null) || die "witness: the shim's pulama status exits nonzero"
  wit "shim pulama status" ok
  admitted_record_stands || die "witness: no lares/pulama/admitted record rests under $s_house/hearth/pulama/records"
  wit "admission record rests" ok
  for svc in lares forge-node; do
    cid=$(dc ps -q --status running "$svc" | head -n 1)
    [ -n "$cid" ] || die "witness: no $svc runs"
    health=$(docker inspect --format '{{.State.Health.Status}}' "$cid" 2>/dev/null || printf 'none')
    if [ "$health" = healthy ]; then wit "$svc healthy" ok; continue; fi
    # The scratch forge stands with no hands by law (its stand-ins answer no body), so its probe reads one relation
    # broken: the launch caps (no cap's ground stands). Ground and door must still answer; any other broken relation reads red.
    [ "$svc" = forge-node ] || die "witness: $svc reads $health"
    # The last probe alone speaks for now: earlier probes may name a door still standing up.
    said=$(docker inspect --format '{{json .State.Health.Log}}' "$cid" 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const l=JSON.parse(s||"[]");process.stdout.write(String((l[l.length-1]||{}).Output||""))})') || said=""
    case "$said" in *'"relation":"launch caps"'*) ;; *) die "witness: forge-node reads $health, and not for its absent hands: $said" ;; esac
    case "$said" in *'"relation":"ground"'*|*'"relation":"door"'*) die "witness: forge-node reads a broken relation beside its hands: $said" ;; esac
    wit "forge-node stands handless (ground, door answer)" ok
  done
  (cd "$ROOT" && bash tools/lares-container.sh vessel census </dev/null >/dev/null) || die "witness: census exits nonzero"
  wit "census" ok
  vid=$(dc ps -q --status running lares | head -n 1)
  if docker logs "$vid" 2>&1 | grep -F '[vessel-identity] no key file' >/dev/null; then die "witness: the vessel's log names a missing identity key file"; fi
  wit "vessel log names no missing key" ok
  # THE WIKI: a put by the staged face reads back by get (the recipe a bare put lands in stands unread here; a red names it).
  wproject=$(env_value COMPOSE_PROJECT_NAME "$env_file")
  # THE EARLIER HOUSES' WORDS: a founding over folders an earlier house wrote reads back what each of them put, before it writes its own.
  n=1
  while [ "$n" -lt "$round" ]; do
    dc exec -T lares node "$CLI" get title="lar:///rehearsal.surface.stands/$wproject-$n" json=true </dev/null | grep -F "rehearsal-$wproject-$n" >/dev/null || die "witness: the words founding $n wrote never crossed into founding $round"
    wit "founding $n's words read here" ok
    n=$((n + 1))
  done
  wtitle="lar:///rehearsal.surface.stands/$wproject-$round"
  wtext="rehearsal-$wproject-$round"
  dc exec -T lares node "$CLI" put title="$wtitle" text="$wtext" json=true </dev/null >/dev/null || die "witness: put refused"
  dc exec -T lares node "$CLI" get title="$wtitle" json=true </dev/null | grep -F "$wtext" >/dev/null || die "witness: get read back no $wtext"
  wit "wiki put then get" ok
  # THE SEEDS POURED: each record the stage laid reads back through the vessel's get door on its wiki's recipe, by its title; a
  # leaf the founding's pour never minted or never poured reads red here by its own name.
  while read -r s_slug s_dir s_title s_name; do
    s_text=$(seed_text "$s_title")
    dc exec -T lares node "$CLI" get title="lar://$s_slug/#$s_title" json=true </dev/null | grep -F "$s_text" >/dev/null || die "witness: $s_name fails: get title=lar://$s_slug/#$s_title reads no \"$s_text\" (leaf $s_dir)"
    wit "$s_name" ok
  done < <(seed_leaves)
  # THE BREATH: a stream wakes (om) and ends (hum) for the rehearsal pet, each exit 0.
  # No pet founds without its intent (mantle.holds.intent): the founding om seeds it; a pet already standing wakes without one.
  dc exec -T lares node "$CLI" spirit om "$pet" intent="the rehearsal breath: om then hum, each exit 0" </dev/null >/dev/null \
    || dc exec -T lares node "$CLI" spirit om "$pet" </dev/null >/dev/null || die "witness: spirit om refused for $pet"
  dc exec -T lares node "$CLI" spirit hum "$pet" </dev/null >/dev/null || die "witness: spirit hum refused for $pet"
  wit "spirit om then hum" ok
  # THE ROAD: found -> up alone names and pours every face the founding sealed. Each label reads inside the vessel (the shelf
  # rests owner-only), and each pour line comes off the last `up`'s own log.
  h=0
  for p in "$pet" $(printf '%s' "$faces" | tr ',' ' '); do
    dc exec -T lares node -e 'const fs=require("fs"),d="/lar/config/face-labels";const[p,h]=process.argv.slice(1);const hit=fs.readdirSync(d).filter(n=>n.endsWith(".json")).map(n=>JSON.parse(fs.readFileSync(d+"/"+n,"utf8"))).some(l=>l.petname===p&&l.handleIndex===Number(h));process.exit(hit?0:1)' "$p" "$h" </dev/null || die "witness: no face label names $p at h$h under config/face-labels"
    grep -qF "pour: $p@daemon poured whole" "$up_log" || die "witness: the last up never names $p@daemon poured whole ($up_log)"
    wit "h$h $p labelled and poured" ok
    h=$((h + 1))
  done
  grep -qF "pour: the vessel rests on $pet@daemon" "$up_log" || die "witness: the last up never names the vessel resting on $pet@daemon ($up_log)"
  wit "the vessel rests on h0" ok
}

# THE PLAIN CLOSE, as a person types it: the keeper refuses to leave first, `down` rests the vessel and names what stands, the
# keeper leaves next, and the last `down` says the whole house stands down. The vessel's own last line proves its words reached rest.
shim() { (cd "$ROOT" && bash tools/lares-container.sh "$@" </dev/null) 2>&1; }
rest() {
  rest_log="$home/scratch-rest.log"
  if said=$(shim pulama down); then die "rest: the keeper left while the vessel stood"; fi
  case "$said" in *"the vessel still stands"*) wit "the keeper stays while the vessel stands" ok ;; *) die "rest: the keeper's refusal reads otherwise: $said" ;; esac
  dc logs -f --tail 0 --no-log-prefix lares > "$rest_log" 2>&1 & follow=$!
  said=$(shim down) || die "rest: down answered $?: $said"
  wait "$follow" || true
  printf '%s\n' "$said" | sed 's/^/  down: /'
  grep -qF "shutdown complete — composition closed durably" "$rest_log" || die "rest: the vessel never said it closed durably; its log ends: $(tail -n 5 "$rest_log")"
  wit "the vessel closes durably" ok
  case "$said" in *"still standing after this down: "*pulama*) ;; *) die "rest: down never names the keeper that still stands" ;; esac
  [ -n "$(dc ps -q --status running pulama)" ] || die "rest: the keeper left with the vessel"
  wit "down names the keeper, still lit" ok
  said=$(shim pulama down) || die "rest: pulama down answered $?: $said"
  said=$(shim down) || die "rest: the last down answered $?: $said"
  printf '%s\n' "$said" | sed 's/^/  down: /'
  case "$said" in *"the whole house stands down"*) wit "the whole house stands down" ok ;; *) die "rest: the last down names something still standing" ;; esac
}

down() {
  p=$(resolved_project)
  dc down -v
  left=$(docker ps -aq --filter "label=com.docker.compose.project=$p" | wc -l | tr -d ' ')
  printf 'scratch-house: %s containers remain in project %s\n' "$left" "$p"
  [ "$left" = 0 ]
}

case "$verb" in
  guard) printf 'scratch-house: the guards hold for home %s\n' "$home" ;;
  seat) seat ;;
  check) check ;;
  build) check; scratch_env; resolved_project >/dev/null; build_images ;;
  up) check; scratch_env; resolved_project >/dev/null; up ;;
  read) check; scratch_env; read_vessel ;;
  rest) check; scratch_env; scratch_gate running; rest ;;
  down) check; scratch_env; down ;;
  witness) scratch_env; scratch_gate running; witness_scene ;;
  prove)
    [ -z "$house" ] || seat
    check; scratch_env; resolved_project >/dev/null
    [ "$build" != true ] || build_images
    # Each step runs only while every step before it answered 0; the down runs whatever came before.
    rc_stage=0; rc_before=0; rc_found=0; rc_up=0; rc_read=0; rc_after=0; rc_rest=0; rc_down=0
    (phase=before; stage_keeper && witness_scene) || rc_stage=$?
    [ "$rc_stage" -ne 0 ] || (found_staged) || rc_found=$?
    [ "$rc_stage" -ne 0 ] || [ "$rc_found" -ne 0 ] || up || rc_up=$?
    # `up` alone pours every face and rests on face 0, so the census reads a worn face with no `wear 0` walked by hand.
    [ "$rc_stage" -ne 0 ] || [ "$rc_found" -ne 0 ] || [ "$rc_up" -ne 0 ] || read_vessel || rc_read=$?
    [ "$rc_stage" -ne 0 ] || [ "$rc_found" -ne 0 ] || [ "$rc_up" -ne 0 ] || [ "$rc_read" -ne 0 ] || (phase=after; scratch_gate running; witness_scene) || rc_after=$?
    [ $((rc_stage + rc_found + rc_up + rc_read + rc_after)) -ne 0 ] || (rest) || rc_rest=$?
    down || rc_down=$?
    printf 'scratch-house: prove stage+before=%s found=%s up=%s read=%s after=%s rest=%s down=%s\n' "$rc_stage" "$rc_found" "$rc_up" "$rc_read" "$rc_after" "$rc_rest" "$rc_down"
    [ "$rc_stage" = 0 ] && [ "$rc_found" = 0 ] && [ "$rc_up" = 0 ] && [ "$rc_read" = 0 ] && [ "$rc_after" = 0 ] && [ "$rc_rest" = 0 ] && [ "$rc_down" = 0 ] ;;
  stage) scratch_env; stage_keeper ;;
  found) scratch_env; found_staged ;;
  *) die "no verb \"$verb\"; guard|seat|check|build|up|read|stage|found|witness|rest|down|prove" ;;
esac
