#!/bin/sh
# harbor-walk-witness — the container vessel's first walk, through the host shim (tools/lares-container.sh),
# with founding through the harness's explicit one-shot test door.
#
#   LEG 1  the hearth before `up`: found hearth=true (the Stable founding act: the place, persona zero, its seed charter,
#          the face) → up → unlock. The vessel boots once and rests at the floor holding no key; the unlock names
#          face zero and composes the vessel in place as a Lararium mounting it, with its working layer attached, and the
#          workspace receives the projected carrier of a canon bag sourced there, while every private plane stays under the
#          house's projections.
#   LEG 2  a place lifted to a hearth after `up`: found → up → unlock (a faceless vessel stands as a herm) → a face
#          refuses on a place with no seed charter → stop → found hearth=true over the standing place → up. The lifted
#          boot rests at the floor, and a second unlock composes the Lararium.
#   CONTROL  a reading verb after the lift restarts nothing; a sovereign verb at the floor refuses and names
#            `lares wear`.
#
# Each leg founds through the TEST door on its own `mktemp` house root, LARES_HOUSE (tools/test-scratch-marker.mjs, then
# tools/seed-test-custody.mjs, mounted read-only into a one-shot container of the image; the image itself carries
# neither tool). The scratch marker rests at the house root, which the surface binds no part of, so each leg reads the
# surface compose through a witness overlay that binds the marker alone, read-only, at /lar/.lar-test-scratch. The seeding
# run binds each of the five classes by name as well: the image declares each one a volume, which would otherwise shadow
# the house root's own directories under the one parent bind. Each founding mounts the tools and imports test-ward-route.mjs in that one-shot CLI process,
# seating its ward, face route and read-back stand-in explicitly; the marker alone authorizes none of them.
# EVERY BOOT RESTS AT THE FLOOR, and only a terminal opens a vessel key; the witness holds none, so
# it opens each standing boot through the same test door (tools/unlock-staged-container.sh: the door's files ride
# into the standing container, and the unlock frame goes out under the published test route; the door refuses
# any root without the scratch marker). The witness removes only the containers of its own compose project and
# the directories it made.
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
FILE="$ROOT/docker-compose.surface.yml"
FAILURES=0
SCRATCH_HOUSE=""
SCRATCH_WORKSPACE=""
OVERLAY=""
SCRATCH_HOME=""
ACCOUNT_HOME=$HOME
export DOCKER_CONFIG="${DOCKER_CONFIG:-$HOME/.docker}"

case "$PORT" in 54[0-9][0-9]) ;; *) printf 'harbor-walk-witness: port %s lies outside 5400-5499\n' "$PORT" >&2; exit 2 ;; esac

LARES_UID=$(id -u); LARES_GID=$(id -g)
export COMPOSE_PROJECT_NAME="$PROJECT" LARES_PORT="$PORT" LARES_IMAGE="$IMAGE" LARES_UID LARES_GID

# The surface compose and the witness overlay, merged into one file so the product shim (which reads one compose file)
# meets the same project the witness drives.
compose() { docker compose -f "${OVERLAY:-$FILE}" "$@"; }
lares() { LARES_COMPOSE_FILE="${OVERLAY:-$FILE}" "$ROOT/tools/lares-container.sh" "$@"; }
# The product shim gathers from a terminal. This harness seats its own routes on each founding alone,
# as household-https-witness does; neither the standing vessel nor the product shim loads the harness.
found_staged() {
  compose run --rm --no-deps -T -v "$ROOT/tools:/app/tools:ro" \
    -e NODE_OPTIONS=--import=file:///app/tools/test-ward-route.mjs \
    --entrypoint node lares packages/lares-cli/bin/lares.mjs found skip-build=true root=/lar genesis=/app/genesis "$@"
}

drop_scratch() {
  # The keeper the shim stood (profile pulama) and the project's own volumes leave with the leg.
  compose --profile pulama down -v --remove-orphans >/dev/null 2>&1 || :
  [ -z "$SCRATCH_HOUSE" ] || rm -rf -- "$SCRATCH_HOUSE"
  [ -z "$SCRATCH_WORKSPACE" ] || rm -rf -- "$SCRATCH_WORKSPACE"
  [ -z "$OVERLAY" ] || rm -f -- "$OVERLAY" "$OVERLAY.part"
  [ -z "$SCRATCH_HOME" ] || rm -rf -- "$SCRATCH_HOME"
  SCRATCH_HOUSE=""; SCRATCH_WORKSPACE=""; OVERLAY=""; SCRATCH_HOME=""; HOME=$ACCOUNT_HOME; unset LARES_HOUSE
}
# The witness's own tag goes once its project stands down; a tag it never built (another run's project refused it) stays.
drop_own_tag() {
  [ -z "$OWN_BUILT" ] || docker rmi "$OWN_TAG" >/dev/null 2>&1 || :
  [ -z "$OWN_FORGE" ] || docker rmi "$OWN_FORGE" >/dev/null 2>&1 || :
  OWN_BUILT=""; OWN_FORGE=""
}
finish() { drop_scratch; drop_own_tag; }
trap finish EXIT HUP INT TERM

# A fresh house root and workspace, staged through the test door, and the overlay that binds its marker.
new_scratch() {
  SCRATCH_HOUSE=$(mktemp -d "${TMPDIR:-/tmp}/harbor-house.XXXXXX")
  SCRATCH_WORKSPACE=$(mktemp -d "${TMPDIR:-/tmp}/harbor-workspace.XXXXXX")
  mkdir -p "$SCRATCH_HOUSE/hearth" "$SCRATCH_HOUSE/sensoriums" "$SCRATCH_HOUSE/faces" "$SCRATCH_HOUSE/realms" "$SCRATCH_HOUSE/config"
  # The forge reads its realm's shore as ground; an operator's house keeps that root across a founding, and a scratch house
  # seeds it empty, as tools/scratch-house.sh's stage does.
  mkdir -p "$SCRATCH_HOUSE/realms/forge/wikis/forge" "$SCRATCH_HOUSE/forge/benches" "$SCRATCH_HOUSE/lock"
  export LARES_HOUSE="$SCRATCH_HOUSE" LARES_WORKSPACE="$SCRATCH_WORKSPACE"
  # THE LEG STANDS ITS OWN SCRATCH HOUSE (operator ruling 2026-12-18): `tools/scratch-house.sh seat` writes a scratch HOME
  # whose env file names this leg's project, house root and port, with an empty stand-in for every forge bind, and the product
  # shim runs under it, so it reads no account ~/.lares, hearth, lei or image tag, and its AI-seat gate reads a scratch house.
  # The env file then names the witness's image and the forge image the account holds, by digest, so no up builds or moves a tag.
  SCRATCH_HOME=$(mktemp -d "${TMPDIR:-/tmp}/harbor-home.XXXXXX")
  HOME=$ACCOUNT_HOME DOCKER_CONFIG=$DOCKER_CONFIG bash "$ROOT/tools/scratch-house.sh" seat home="$SCRATCH_HOME" house="$SCRATCH_HOUSE" \
    port="$PORT" project="$PROJECT" workspace="$SCRATCH_WORKSPACE" >/dev/null
  printf 'LARES_IMAGE=%s\nLARES_FORGE_IMAGE=%s\n' "$IMAGE" "$FORGE_ID" >> "$SCRATCH_HOME/.lares/lares-surface.env"
  export HOME="$SCRATCH_HOME" SSH_AUTH_SOCK="$SCRATCH_HOME/.ssh-agent-stand-in"
  docker run --rm --name "$PROJECT-seed" --user "$LARES_UID:$LARES_GID" \
    -v "$LARES_HOUSE:/lar" -v "$LARES_HOUSE/hearth:/lar/hearth" -v "$LARES_HOUSE/sensoriums:/lar/sensoriums" -v "$LARES_HOUSE/faces:/lar/faces" -v "$LARES_HOUSE/realms:/lar/realms" -v "$LARES_HOUSE/config:/lar/config" -v "$ROOT/tools:/app/tools:ro" --tmpfs /tmp:mode=1777 \
    --entrypoint sh "$IMAGE" -ec \
    'node tools/test-scratch-marker.mjs /lar && node tools/seed-test-custody.mjs /lar'
  OVERLAY=$(mktemp "${TMPDIR:-/tmp}/harbor-compose.XXXXXX")
  printf 'services:\n' > "$OVERLAY.part"
  for svc in lares; do
    printf '  %s:\n    volumes:\n      - type: bind\n        source: %s/.lar-test-scratch\n        target: /lar/.lar-test-scratch\n        read_only: true\n' "$svc" "$SCRATCH_HOUSE" >> "$OVERLAY.part"
  done
  # The merged file keeps the keeper (profile pulama): the product shim stands the pūlama before the vessel.
  docker compose --profile pulama -f "$FILE" -f "$OVERLAY.part" config > "$OVERLAY"
}

# Open the standing vessel's key through the test door and print the daemon's answer.
unlock_staged() { "$ROOT/tools/unlock-staged-container.sh" "$(compose ps -q lares)"; }

# Reach the product's no-charter guard beyond the face-route prompt. The unlock
# door already copied /app/tools; seat this route in the CLI process alone.
persona_staged() {
  docker cp "$ROOT/tools/test-ward-route.mjs" "$(compose ps -q lares):/app/tools/test-ward-route.mjs" >/dev/null
  compose exec -T -e NODE_OPTIONS=--import=file:///app/tools/test-ward-route.mjs \
    lares node packages/lares-cli/bin/lares.mjs persona "$@"
}

# A matching message proves refusal only when the command also exits nonzero.
refusal_names() { [ "$1" -ne 0 ] && contains "$2" "$3"; }

result() {
  label=$1; shift
  if "$@"; then printf 'PASS %s\n' "$label"
  else printf 'FAIL %s\n' "$label"; FAILURES=$((FAILURES + 1)); fi
}
contains() { printf '%s' "$1" | grep -q -- "$2"; }
not_contains() { ! contains "$1" "$2"; }
started_at() { docker inspect -f '{{.State.StartedAt}}' "$(compose ps -q lares)"; }
# The log of the vessel's CURRENT boot alone: an earlier boot's lines never answer for this one.
boot_log() { docker logs --since "$(started_at)" "$(compose ps -q lares)" 2>&1; }

if [ -n "$(compose ps -a -q 2>/dev/null)" ]; then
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
contains 'live — wiki: lares' 'live — wiki:' || { printf 'harbor-walk-witness: the contains scanner matches nothing\n' >&2; exit 2; }
not_contains 'live — wiki-less wayfarer' 'live — wiki:' || { printf 'harbor-walk-witness: the not_contains scanner misreads\n' >&2; exit 2; }

printf '── leg 1: a face before up\n'
new_scratch
# Source membership gets captured when projection grants stand, before unlock.
# Crossroads carries a public mirror on every hearth. Lares/lararium canon also
# require Kahu admission; making a directory grants neither on this fresh house.
mkdir -p "$SCRATCH_WORKSPACE/bags/crossroads"
found_staged hearth=true name=ci-face
lares up
floor=$(boot_log)
# A locked list may disclose public floor indices. Founding needs the key and
# refuses before asking a face route, so it supplies the sovereign control.
refused_rc=0
refused=$(lares persona new 1 name=locked-probe json=true 2>&1) || refused_rc=$?
result 'leg 1: the boot rests at the floor holding no key'      contains "$floor" 'stands holding no vessel key'
result 'leg 1: the floor composes no Lararium'                  not_contains "$floor" 'live — wiki:'
result 'control: a sovereign verb at the floor names the unlock' refusal_names "$refused_rc" "$refused" 'lares wear'
[ "$refused_rc" -ne 0 ] && contains "$refused" 'lares wear' || printf 'floor control response (exit %s): %s\n' "$refused_rc" "$refused"
before=$(started_at)
opened=$(unlock_staged 2>&1 || :)
result 'leg 1: the unlock opens the key onto a hearth'          contains "$opened" '"standing":"hearth"'
personas=$(lares persona list json=true)
log=$(boot_log)
result 'leg 1: the unlock opens face zero'                      contains "$personas" '"handleIndex":0'
result 'leg 1: the unlocked boot stands as a Lararium'          contains "$log" 'live — wiki:'
result 'leg 1: the working layer attaches'                      contains "$log" 'working layer attached'
result 'leg 1: the unlock restarted no container'               test "$before" = "$(started_at)"
result 'leg 1: the engine restarted nothing'                    test "$(docker inspect -f '{{.RestartCount}}' "$(compose ps -q lares)")" = 0
# The mirror root splits by origin (operator ruling 2026-11-01): a canon bag whose source stands in the workspace projects
# back there, while the house's private planes (the daemon wiki, the store, custody) land under the house root alone.
mkdir -p "$SCRATCH_WORKSPACE/wikis/inbox/ha.ka.ba/lares/docs"
sed -e 's#ha.ka.ba/lares/docs/federation#ha.ka.ba/lares/docs/harbor-walk-probe#g' \
  "$ROOT/bags/lares/ha.ka.ba/lares/docs/federation.mem" > "$SCRATCH_WORKSPACE/wikis/inbox/ha.ka.ba/lares/docs/harbor-walk-probe.mem"
lares meme normalize /workspace/wikis/inbox/ha.ka.ba/lares/docs/harbor-walk-probe.mem >/dev/null
# Keep the settle answer visible: a record can land with no granted mirror.
lares ingest source=/workspace/wikis/inbox/ha.ka.ba/lares/docs/harbor-walk-probe.mem to=lar:///ha.ka.ba/bags/crossroads apply=true yes=true
projected="$SCRATCH_WORKSPACE/bags/crossroads/ha.ka.ba/lares/docs/harbor-walk-probe.mem"
# The projector publishes the file; the witness watches the workspace for it (tools/await-event.mjs: the watch stands, then
# the read, then the wait). A projection that never lands holds here until the outer job ends the witness.
node "$HERE/await-event.mjs" file="$projected" under="$SCRATCH_WORKSPACE"
result 'leg 1: a sourced canon bag projects back under /workspace/bags' test -f "$projected"
result 'leg 1: the house writes no private plane under /workspace' test -z "$(find "$SCRATCH_WORKSPACE" -mindepth 1 \( -path "$SCRATCH_WORKSPACE/bags" -o -path "$SCRATCH_WORKSPACE/wikis" \) -prune -o -print -quit)$(find "$SCRATCH_WORKSPACE/bags" "$SCRATCH_WORKSPACE/wikis" -maxdepth 1 \( -name daemon -o -name kahua \) -print -quit)"
# The daemon recipe explicitly includes the public crossroads library.
got=$(lares get title=lar:///ha.ka.ba/lares/docs/harbor-walk-probe aperture=arc json=true 2>&1 || :)
result "leg 1: the wiki's recipe resolves the carrier"          contains "$got" '"ok":true'
drop_scratch

printf '── leg 2: a face after up\n'
new_scratch
found_staged
lares up
opened=$(unlock_staged 2>&1 || :)
log=$(boot_log)
result 'leg 2: the faceless unlock opens the key onto a herm'   contains "$opened" '"standing":"herm"'
result 'leg 2: the faceless vessel stands as a herm'            contains "$log" 'live — wiki-less wayfarer'
result 'leg 2: the faceless vessel composes no Lararium'        not_contains "$log" 'live — wiki:'
faceless_rc=0
faceless=$(persona_staged new 0 name=ci-face 2>&1) || faceless_rc=$?
result 'leg 2: a face refuses on a place with no seed charter' refusal_names "$faceless_rc" "$faceless" 'no seed charter stands here'
[ "$faceless_rc" -ne 0 ] && contains "$faceless" 'no seed charter stands here' || printf 'faceless control response (exit %s): %s\n' "$faceless_rc" "$faceless"
lares vessel stop
found_staged hearth=true name=ci-face
lares up
result 'leg 2: the lifted boot rests at the floor'              contains "$(boot_log)" 'stands holding no vessel key'
opened=$(unlock_staged 2>&1 || :)
log=$(boot_log)
result 'leg 2: the second unlock opens the key onto a hearth'   contains "$opened" '"standing":"hearth"'
result 'leg 2: the lifted boot stands as a Lararium'            contains "$log" 'live — wiki:'
# A vessel that first booted at the waking floor still attaches its working layer once a face lifts it: a save
# through the daemon wiki lands in the working layer, never in the daemon's canon bag.
result 'leg 2: the working layer attaches after the lift'       contains "$log" 'working layer attached'
result 'leg 2: no working-layer attach refusal'              not_contains "$log" 'WorkingLayerAttachRefusal'
anchor=$(lares get meme=true json=true 2>&1 || :)
result 'leg 2: the daemon wiki writes into its working layer'   contains "$anchor" 'wikis/daemon/working'
before=$(started_at)
lares persona list json=true >/dev/null
result 'control: a reading verb restarts nothing'               test "$before" = "$(started_at)"
drop_scratch

if [ "$FAILURES" -ne 0 ]; then printf 'FAIL harbor walk: %s assertion(s) failed\n' "$FAILURES"; exit 1; fi
printf 'PASS harbor walk: every assertion held\n'
