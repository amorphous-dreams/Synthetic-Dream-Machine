#!/bin/sh
# harbor-walk-witness — the container vessel's first walk, through the host shim (tools/lares-container.sh), on a scratch
# house of its own (operator ruling 2026-12-18: the https and harbor test containers stand scratch houses).
#
#   THE WALK  seat → stage → found → up, each through tools/scratch-house.sh: a scratch HOME whose env file names this run's
#             project, house root, port and image; the keeper stands dark over the staged house; the founding runs inside the
#             keeper (`found hearth=true name=ci-face`), lights it and admits the image; the shim's `up` then stands the vessel
#             over the lit keeper, so the vessel composes as a Lararium before the forge's health check asks its door.
#   LEG       the up composes face zero as a Lararium with its working layer attached; a canon bag sourced in the workspace
#             projects back there while every private plane stays under the house; the wiki's recipe resolves the carrier.
#   CONTROL   a reading verb after the stand restarts nothing, and the engine restarted nothing.
#
# The floor walk (a boot holding no key, then the test door's unlock) and the herm lifted to a hearth burned with this move:
# the shim's `up --wait` stands the forge beside the vessel, and the forge's ground reads a worn vessel's door, so a boot at the
# floor never passes the shim's raise. The witness removes only its own project's containers and volumes and the directories it made.
#
#   HARBOR_PROJECT  compose project name (default lares-harbor-walk)
#   HARBOR_PORT     loopback port the vessel publishes (default 5460; 5400-5499)
#   HARBOR_IMAGE    a named product image, read as given and never built; absent, the witness refuses. Unset, the witness
#                   builds THIS tree on every run (the layer cache keeps an unchanged tree cheap) under its own tag,
#                   `lares-surface-witness:<project>-<12 hex of the tree's source digest>`, and removes that tag at its end.
#                   It never writes `lares-surface:local` (the tag the house's shim stands the vessel from) nor any `rev-*`
#                   tag; the product shim it drives keeps its outgoing tags under the witness's own repository
#                   (kīnā raise-rerun-splits-the-digest).
#   GIT_REV         the confirmed checkout revision to bake into a newly built image's revision label.
set -eu

HERE=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(dirname -- "$HERE")
PROJECT=${HARBOR_PROJECT:-lares-harbor-walk}
PORT=${HARBOR_PORT:-5460}
OWN_TAG=""
if [ -n "${HARBOR_IMAGE:-}" ]; then IMAGE=$HARBOR_IMAGE
else
  TREE_HEX=$(node "$HERE/witness-image-tag.mjs" "$ROOT") || { printf 'harbor-walk-witness: the tree names no source digest\n' >&2; exit 2; }
  OWN_TAG=lares-surface-witness:$PROJECT-$TREE_HEX
  IMAGE=$OWN_TAG
fi
OWN_BUILT=""
OWN_FORGE=""
FAILURES=0
SCRATCH_HOUSE=""
SCRATCH_WORKSPACE=""
SCRATCH_HOME=""
ACCOUNT_HOME=$HOME
export DOCKER_CONFIG="${DOCKER_CONFIG:-$HOME/.docker}"

case "$PORT" in 54[0-9][0-9]) ;; *) printf 'harbor-walk-witness: port %s lies outside 5400-5499\n' "$PORT" >&2; exit 2 ;; esac

LARES_UID=$(id -u); LARES_GID=$(id -g)
export COMPOSE_PROJECT_NAME="$PROJECT" LARES_PORT="$PORT" LARES_IMAGE="$IMAGE" LARES_UID LARES_GID

# THE SCRATCH HOUSE'S OWN ROADS: compose reads the scratch env file and the stage file seat wrote (the surface compose plus the
# keeper's test seat), and the product shim reads the same through LARES_COMPOSE_FILE, under the scratch HOME.
compose() { docker compose --env-file "$SCRATCH_HOME/.lares/lares-surface.env" -f "$SCRATCH_HOME/.lares/surface-stage.yml" --profile pulama "$@"; }
lares() { (cd "$ROOT" && LARES_COMPOSE_FILE="$SCRATCH_HOME/.lares/surface-stage.yml" "$ROOT/tools/lares-container.sh" "$@" </dev/null); }
scratch() { verb=$1; shift; bash "$ROOT/tools/scratch-house.sh" "$verb" home="$SCRATCH_HOME" "$@"; }

drop_scratch() {
  # The keeper and the vessel leave with the house, and the project's own volumes with them.
  [ -z "$SCRATCH_HOME" ] || compose down -v --remove-orphans >/dev/null 2>&1 || :
  [ -z "$SCRATCH_HOUSE" ] || rm -rf -- "$SCRATCH_HOUSE"
  [ -z "$SCRATCH_WORKSPACE" ] || rm -rf -- "$SCRATCH_WORKSPACE"
  [ -z "$SCRATCH_HOME" ] || rm -rf -- "$SCRATCH_HOME"
  SCRATCH_HOUSE=""; SCRATCH_WORKSPACE=""; SCRATCH_HOME=""; HOME=$ACCOUNT_HOME; unset LARES_HOUSE
}
# The witness's own tag goes once its project stands down; a tag it never built (another run's project refused it) stays.
drop_own_tag() {
  [ -z "$OWN_BUILT" ] || docker rmi "$OWN_TAG" >/dev/null 2>&1 || :
  [ -z "$OWN_FORGE" ] || docker rmi "$OWN_FORGE" >/dev/null 2>&1 || :
  OWN_BUILT=""; OWN_FORGE=""
}
finish() { drop_scratch; drop_own_tag; }
trap finish EXIT HUP INT TERM

# A fresh scratch house: its root, its workspace (a repository of its own, since the keeper's stage reads one there), and the
# scratch HOME seat writes, its env file then naming the witness's image and the forge image the account holds, by digest, so
# no act builds or moves a tag.
new_scratch() {
  SCRATCH_HOUSE=$(mktemp -d "${TMPDIR:-/tmp}/harbor-house.XXXXXX")
  SCRATCH_WORKSPACE=$(mktemp -d "${TMPDIR:-/tmp}/harbor-workspace.XXXXXX")
  SCRATCH_HOME=$(mktemp -d "${TMPDIR:-/tmp}/harbor-home.XXXXXX")
  git init -q "$SCRATCH_WORKSPACE"
  export LARES_HOUSE="$SCRATCH_HOUSE" LARES_WORKSPACE="$SCRATCH_WORKSPACE"
  scratch seat house="$SCRATCH_HOUSE" port="$PORT" project="$PROJECT" workspace="$SCRATCH_WORKSPACE" >/dev/null
  printf 'LARES_IMAGE=%s\nLARES_FORGE_IMAGE=%s\n' "$IMAGE" "$FORGE_ID" >> "$SCRATCH_HOME/.lares/lares-surface.env"
  export HOME="$SCRATCH_HOME" SSH_AUTH_SOCK="$SCRATCH_HOME/.ssh-agent-stand-in"
}


result() {
  label=$1; shift
  if "$@"; then printf 'PASS %s\n' "$label"
  else
    printf 'FAIL %s\n' "$label"; FAILURES=$((FAILURES + 1))
    # A scanner that missed prints what it read, so a red names its own cause.
    case "$1" in contains|not_contains) printf '%s\n' "$2" | head -n 8 | sed 's/^/    read: /' ;; esac
  fi
}
contains() { printf '%s' "$1" | grep -q -- "$2"; }
not_contains() { ! contains "$1" "$2"; }
started_at() { docker inspect -f '{{.State.StartedAt}}' "$(compose ps -q lares)"; }
# The log of the vessel's CURRENT boot alone: an earlier boot's lines never answer for this one.
boot_log() { docker logs --since "$(started_at)" "$(compose ps -q lares)" 2>&1; }

if [ -n "$(docker ps -a -q --filter "label=com.docker.compose.project=$PROJECT" 2>/dev/null)" ]; then
  printf 'harbor-walk-witness: project %s already stands; pick another HARBOR_PROJECT\n' "$PROJECT" >&2; exit 2
fi
if [ -n "$OWN_TAG" ]; then
  OWN_BUILT=yes
  docker build -f "$ROOT/Dockerfile" --target serve --build-arg "GIT_REV=${GIT_REV:-unknown}" -t "$OWN_TAG" "$ROOT"
elif ! docker image inspect "$IMAGE" >/dev/null 2>&1; then
  printf 'harbor-walk-witness: HARBOR_IMAGE %s stands absent; the witness builds only its own tag\n' "$IMAGE" >&2; exit 2
fi
# The forge the shim's up stands beside the vessel: the account's forge image by digest, read and never retagged; absent, compose
# builds it under the witness's own repository, removed at the run's end with the witness's own tag.
FORGE_ID=$(docker image inspect --format '{{.Id}}' lares-forge:local 2>/dev/null | tr -d '\r') || FORGE_ID=""
[ -n "$FORGE_ID" ] || { FORGE_ID=lares-surface-witness:$PROJECT-forge; OWN_FORGE=$FORGE_ID; }

# The scanners prove themselves on a known positive before any leg trusts them.
contains 'live — wiki: lararium' 'live — wiki:' || { printf 'harbor-walk-witness: the contains scanner matches nothing\n' >&2; exit 2; }
not_contains 'live — wiki-less wayfarer' 'live — wiki:' || { printf 'harbor-walk-witness: the not_contains scanner misreads\n' >&2; exit 2; }

printf '── the walk: a scratch house stood through its keeper\n'
new_scratch
# A checkout holding a crossroads source pulls no page back into itself: the pages rest in the herm realm.
mkdir -p "$SCRATCH_WORKSPACE/bags/crossroads"
scratch stage >/dev/null
scratch found pet=ci-face faces=ci-egret
# A raise that fails keeps the forge's health reads and both services' last lines in the run's log, so a red below names its cause.
if ! scratch up; then
  docker inspect -f '{{json .State.Health.Log}}' "$(compose ps -a -q forge-node)" 2>&1 | head -c 2000 | sed 's/^/    forge health: /'; echo
  compose logs --no-color --tail 40 lares forge-node 2>&1 | sed 's/^/    log: /'
fi
personas=$(lares persona list json=true)
log=$(boot_log)
result 'the up opens face zero'                                contains "$personas" '"handleIndex":0'
result 'the stood vessel composes as a Lararium'               contains "$log" 'live — wiki:'
result 'the working layer attaches'                            contains "$log" 'working layer attached'
result 'the forge stands healthy beside it'                    test "$(docker inspect -f '{{.State.Health.Status}}' "$(compose ps -q forge-node)")" = healthy
result 'the engine restarted nothing'                          test "$(docker inspect -f '{{.RestartCount}}' "$(compose ps -q lares)")" = 0
# The mirror root splits by origin (operator ruling 2026-11-01): a canon bag whose source stands in the workspace projects
# back there, while the house's private planes (the daemon wiki, the store, custody) land under the house root alone.
mkdir -p "$SCRATCH_WORKSPACE/wikis/inbox/ha.ka.ba/lares/docs"
sed -e 's#ha.ka.ba/lares/docs/federation#ha.ka.ba/lares/docs/harbor-walk-probe#g' \
  "$ROOT/bags/lararium/ha.ka.ba/lares/docs/federation.mem" > "$SCRATCH_WORKSPACE/wikis/inbox/ha.ka.ba/lares/docs/harbor-walk-probe.mem"
lares meme normalize /workspace/wikis/inbox/ha.ka.ba/lares/docs/harbor-walk-probe.mem >/dev/null
# Keep the settle answer visible: a record can land with no granted mirror.
lares ingest source=/workspace/wikis/inbox/ha.ka.ba/lares/docs/harbor-walk-probe.mem to=lar:///ha.ka.ba/bags/crossroads apply=true yes=true
projected="$SCRATCH_HOUSE/realms/herm/wikis/crossroads/ha.ka.ba/lares/docs/harbor-walk-probe.mem"
# The read wakes the crossroads' own wiki, whose island projects its pages. A record call rides the house door, which the shim
# leaves to a CLI beside the vessel: the witness asks the vessel's own CLI inside its container.
got=$(compose exec -T lares node packages/lares-cli/bin/lares.mjs get title=herm:lar://crossroads/ha.ka.ba/lares/docs/harbor-walk-probe aperture=arc json=true 2>&1 </dev/null || :)
# The projector publishes the file; the witness watches the house for it (tools/await-event.mjs: the watch stands, then
# the read, then the wait). A projection that never lands holds here until the outer job ends the witness.
node "$HERE/await-event.mjs" file="$projected" under="$SCRATCH_HOUSE"
result 'the crossroads page rests in the herm realm'            test -f "$projected"
result 'the checkout takes no crossroads page'                  test ! -e "$SCRATCH_WORKSPACE/bags/crossroads/ha.ka.ba"
result 'the house writes no private plane under /workspace'     test -z "$(find "$SCRATCH_WORKSPACE" -mindepth 1 \( -path "$SCRATCH_WORKSPACE/bags" -o -path "$SCRATCH_WORKSPACE/wikis" -o -path "$SCRATCH_WORKSPACE/.git" \) -prune -o -print -quit)$(find "$SCRATCH_WORKSPACE/bags" "$SCRATCH_WORKSPACE/wikis" -maxdepth 1 \( -name daemon -o -name kahua \) -print -quit)"
result "the crossroads wiki answers the carrier"               contains "$got" '"ok":true'
before=$(started_at)
lares persona list json=true >/dev/null
result 'control: a reading verb restarts nothing'               test "$before" = "$(started_at)"
drop_scratch

if [ "$FAILURES" -ne 0 ]; then printf 'FAIL harbor walk: %s assertion(s) failed\n' "$FAILURES"; exit 1; fi
printf 'PASS harbor walk: every assertion held\n'
