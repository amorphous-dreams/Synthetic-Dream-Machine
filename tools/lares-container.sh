#!/bin/sh
# lares-container — the HOST shim for the surface vessel (docker-compose.surface.yml).
#
#   lares-container.sh up [--capture <dir>]... [--workspace <name>=<dir>]...
#                                                stand the vessel (detached) and wait until it answers healthy
#   lares-container.sh down [compose-down args]  stop it and remove its container (the house stays in LARES_HOUSE),
#                                                after a census of what a stop would drop (below)
#   lares-container.sh reset                     clear a stopped vessel's hearth (LARES_HOUSE/hearth alone) after
#                                                terminal confirmation; sensoriums, projections, library and config stay
#   lares-container.sh found [vessel-found args] the founding act, under a TTY (it gathers the human route ONCE: a passphrase
#                                                and/or a paper pin, a passphrase alone under the pūlama, and `hearth=true`
#                                                prints the seed card and reads it back; with no TTY the CLI refuses
#                                                CredentialTtyRefusal). Under the pūlama it runs inside the keeper and lights it
#   lares-container.sh persona new <N> name=<pet> [persona-new args]
#                                                under the pūlama, a face no custody stands for yet founds at the keeper first:
#                                                the vessel stands down, `found face=<N> name=<pet>` runs inside the keeper on
#                                                this terminal (your route once: it opens the vessel's tree and seals the face's
#                                                own), the keeper lights and admits it, `up` stands the vessel again with no
#                                                prompt, and the vessel's `persona new` names and pours it; a face that stands
#                                                already goes straight to the vessel
#   lares-container.sh logs [compose-logs args]  follow the vessel's log
#   lares-container.sh build [--at <rev>] [compose-build args]
#                                                build the vessel image (every package the vessel runs) from one commit
#                                                (HEAD unless --at names another), unpacked from its archive under the
#                                                house's cache, through the env file, stamping that revision as its
#                                                label; an uncommitted or untracked file never rides it, and a dirty
#                                                tree builds from HEAD and names what it left out; no checkout refuses
#   lares-container.sh rebuild [--at <rev> | --prior] [--image]
#                                                the restand `lares rite kukulu` calls (the one human verb): the image of
#                                                the revision (the tag, a kept rev tag, or a build), then down (keep,
#                                                census), the pūlama re-stood and lit on this terminal where its code moved
#                                                or it stands unlit, up, its admit where owed, the last face worn. It reads
#                                                where the house stands each run, so a stopped run picks up from there; with
#                                                no terminal, a light or admit owed stops it before anything moves.
#                                                `--image` stops after the image and prints the reading as one JSON line; `--keep-after-landing` (the rite's) leaves a keep a down
#                                                left owed to `keep-owed`, which the rite runs once it lands its halves
#   lares-container.sh keep-owed                 run the keep a down left owed (`run/keep-owed`) once the census reads
#                                                clean, or name its deferral; it waits while a kūkulu half rests unlanded
#   lares-container.sh vessel-image              print the image the running vessel runs, by digest (the rite lands over it)
#   lares-container.sh vessel stand              stand the vessel when none stands; restart it when its standing no
#                                                longer matches its state on disk; otherwise print the standing.
#                                                Every stand and restart this shim performs (`up` too) warns when the
#                                                image's revision label differs from the checkout's HEAD
#   lares-container.sh vessel stop               stop the vessel's container (state stays; `up` stands it again)
#   lares-container.sh vault unlock              hand the standing vessel a credential typed on this TTY: it opens its
#                                                vessel key and composes with what the key opens
#   lares-container.sh vault lock                the standing vessel drops its key and stands at the floor
#   lares-container.sh rite hoala             THE WAKING (`lares rite hoala`, hoʻāla): read where the house stands and walk only
#                                                what that asks, keeper first (below); it builds no image and moves no checkout
#   lares-container.sh lei kui rite=hoala returns=<n> [yes=true]
#                                                string a HOʻĀLA LEI on this terminal (the pūlama reads the route): each host
#                                                restart then relights the keeper with no route, one counted return each;
#                                                `lei unstring rite=hoala` ends it at once, `lei show rite=hoala` reads it
#   lares-container.sh <anything else>           run the lares CLI: inside the standing vessel, or through the offline
#                                                door when no vessel stands (vault status|bind|unbind read their
#                                                credential on that TTY)
#
# THE HOST `lares` COMES THROUGH HERE. With LAR_ROOT unset and the env file below standing, the host CLI hands every
# vessel verb to this shim with the same argv (packages/lares-cli/src/host-bridge.ts), so `lares <verb>` from the host
# shell answers from the vessel; host verbs (home, repo, help) stay on the host. The attach (`-t`) asks a terminal on
# stdin AND stdout, and NO_COLOR, TERM, COLORTERM and LARES_DEBUG cross into the vessel by name (`-e NAME`).
#
# ONE HUMAN VERB RAISES THE HOUSE: `lares rite kukulu`. It fast-forwards the checkout where it stands clean and behind its
# upstream, then calls `rebuild` here, which reads where the house stands and walks only what remains; a kukulu lei spends a
# return where one stands, so a day that needs no route asks none. The pūlama's light and admit read the route inside the
# pūlama, attached to this terminal; this shim never reads or types one.
#
# THE BOOT ORDER: KEEPER FIRST. Every stand this shim performs (`up`, `vessel stand`, a lift, `vault unlock`, `rite hoala`,
# the kūkulu's own) walks one order, and each layer reads before the next moves:
#   1  THE KEEPER stands (the pūlama's container), before any vessel composes, and a handoff a crash cut short settles.
#   2  THE KEEPER LIGHTS BY THE CHEAPEST LIVING ANSWER (`keeper_light`): it stands lit already; else a lit successor takes the
#      fire (`keeper_settle`); else a hoʻāla lei with a return left relights it with no route (`pulama-main.js hoala`), across
#      a move of the keeper's own code too, stepping back to the prior closure's kept image where the new code fails its waking; else
#      it asks the hand's route ONCE on this terminal (`light admit=true`: one proof lights and admits); with no terminal it stays
#      dark and the line names the one act.
#   3  THE IMAGE the tag names stands admitted at the keeper, or a kūkulu offer carries it (`admitted_image_or_name`); else a
#      standing hoʻāla lei admits it, one return spent and no hand asked (the lei carries the operator's authorization); else the
#      tag steps back to an admitted image kept here (the unadmitted build keeps its revision tag for `lares rite kukulu`),
#      or the stand stops BEFORE a vessel starts and names the admit.
#   4  THE VESSEL stands, and UNLOCKS BY THE KEEPER'S DIAL as part of standing: no route rides a vessel under a pūlama, so no
#      unlock try spends there; the try budget counts only routes presented at the keeper's hand door.
#   5  THE FACE last worn wears again.
# `lares rite hoala` names that whole walk for a hand (or, where a hoʻāla lei licenses it, a seat) and prints one verdict
# line: what it found, what it did, what stands now.
#
# A VESSEL STANDS HOLDING NO KEY. Every start returns it to the floor: it carries and serves its public shelf and
# every sovereign act waits. So after `up`, after `vessel stand`, and after each restart this shim performs, it runs
# `vault unlock` attached when this shell holds a TTY, and otherwise names that one command. No flag, env var or
# pipe carries a credential, and this shim never reads one.
#
# ONE STORE DOOR. While a vessel stands the CLI runs by `compose exec`, sharing the daemon's /tmp (the UDS
# rendezvous), uid and environment. With no vessel standing, one `compose run` of the `offline` service owns the
# store for that act. So a hearth founds before `up`: `found hearth=true name=<label> faces=<pet>,…` (the Stable founding act:
# the place, persona zero, its seed charter, each face it names), then up. Under the house's pūlama (LARES_PULAMA=1) the founding
# runs inside the keeper's container instead, reads the route once, and lights the keeper by it, so `up` asks no route. A place
# standing already lifts the same way, with the vessel stopped first: the act holds the store.
#
# THE HOST HOLDS THE ENGINE. The app gets no docker socket, and the CLI inside never stops or starts the daemon.
# Each exec'd verb that succeeds REPORTS the CLI's standing verdict as it leaves, asked by nothing: one line in the house's
# config bind named by the exec's own tag (config/standing-report.<LARES_EXEC_TAG>: attach | restand <reason> | unread; one
# CLI process per call), and the shim restarts the vessel itself when the report reads `restand` (a face lit after boot). The
# exit code stays the verb's own. Each island owns its own contract: the image owns what its CLI reports, and this shim owns
# only reading it, so an image that reports nothing (one older than the report) gets one reading after the verb
# (`vessel stand observe=true json=true`) and a skew between shim and image breaks no call. `vessel stop` stops the container.
# One lararium per HUMAN: nothing here names a face.
#
# A STOP NEVER DROPS CONTENT. A stopped container holds no memory to count, so `down` asks the standing vessel first
# (`vessel census`, by compose exec): the saves its sealed rest holds in memory alone and the carriers its disk projector has
# not settled. A save at rest under the vessel's key (sealed-pending under its face, or an unnamed peer push in the vessel's
# inbox) has landed: the census names it `kept` and a stop keeps it. A clean answer stops, printing each unasked row
# (`census: unasked`, an unnamed document's sync states alone, no content) and each kept row it names. Any item, or a census
# that cannot answer (a wedged vessel, a failed exec, the bound passing), prints what it learned and refuses, naming the way
# that lands it, by the vessel's state (`wear N` where faces stand open and none worn, `vault unlock` where the key stands
# shut, a wait where a worn face holds it), then `down` again. No typed word stops over an item. With no vessel standing,
# `down` runs as it always has.
#
# LARES_HOUSE and LARES_WORKSPACE come from the environment or the operator's `~/.lares/lares-surface.env` (KEY=VALUE
# lines, as compose reads them). LARES_WORKSPACE names the workspace the house lays canon from and projects into, a
# projection target the operator names; for the Kahu cabal it names the repo checkout, the working surface
# (founding-runbook#/prepare). Neither standing refuses by name, and so does a LARES_HOUSE that reads relative.
# LARES_HOUSE names the ONE host house root: its hearth, sensoriums, projections, library and config bind under /lar,
# and this shim makes those five directories as the operator before any container stands. THE ENV FILE RESTS OUTSIDE EVERY
# BIND, at `~/.lares/lares-surface.env`, the same file the MCP seat's resolver reads to know the hearth stands in this
# container; an env file inside one of the five binds refuses by name. The checkout carries no operator config, so no
# file beside the compose file is read.
set -eu

HERE=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(dirname -- "$HERE")
COMPOSE_FILE_PATH="${LARES_COMPOSE_FILE:-$ROOT/docker-compose.surface.yml}"
ENV_FILE="${HOME:?set HOME to name the operator home that holds .lares/lares-surface.env}/.lares/lares-surface.env"
CLI="packages/lares-cli/bin/lares.mjs"

die() { printf 'lares-container: %s\n' "$*" >&2; exit 2; }

set_in_env_file() { # $1 = name; true when the env file carries a non-empty value for it
  [ -f "$ENV_FILE" ] && grep -Eq "^[[:space:]]*$1=[^[:space:]]" "$ENV_FILE"
}
for name in LARES_HOUSE LARES_WORKSPACE; do
  eval "val=\${$name:-}"
  if [ -z "$val" ] && ! set_in_env_file "$name"; then
    die "$name stands in neither the environment nor $ENV_FILE — set it (the host directory mounted for the vessel)"
  fi
done

# The value one name carries: the environment first, else the env file's last plain KEY=VALUE line for it.
value_of() { # $1 = name
  eval "v=\${$1:-}"
  if [ -z "$v" ] && [ -f "$ENV_FILE" ]; then v=$(sed -n "s/^[[:space:]]*$1=//p" "$ENV_FILE" | tail -n 1); fi
  printf '%s' "$v"
}
HOUSE=$(value_of LARES_HOUSE)
case "$HOUSE" in /*) ;; *) die "LARES_HOUSE ($HOUSE) reads relative — name the host house root by an absolute path" ;; esac
HOUSE_CLASSES="hearth sensoriums faces realms library config forge"
# THE PŪLAMA (road L47e): with LARES_PULAMA=1 the house's custody holder stands in its own container beside the vessel,
# lit by the operator's own route (the founding, else `up` or `lares rite hoala` on a terminal), and outlives every vessel restart. Its private state rests under
# LARES_HOUSE/hearth/pulama on the host, so it keeps the operator's ownership and a founding's reset clears it with the hearth. Its socket
# rests in a named Docker volume the pūlama and the vessel share and no host path reaches: the shim never makes, reads or
# clears a socket on the host, and every pūlama verb enters through `compose exec pulama`. Unset, the vessel holds custody
# itself.
#
# THE PŪLAMA BELONGS TO ITS HOUSE. The env file's LARES_PULAMA=1 names the pūlama of the env file's own house; a
# LARES_HOUSE in the environment naming another house (a new house founding beside the standing one) stands that vessel
# holding its own custody, and the line says so once, at the verb that stands or raises that vessel (`up`, `rebuild`,
# `vessel stand`, a `pulama` verb), never on every shim line. LARES_PULAMA in the environment speaks for whichever house stands.
PULAMA_MODE=""
pulama_word=$(value_of LARES_PULAMA)
if [ -z "${LARES_PULAMA:-}" ] && [ "$pulama_word" = 1 ] && [ -f "$ENV_FILE" ]; then
  file_house=$(sed -n "s/^[[:space:]]*LARES_HOUSE=//p" "$ENV_FILE" | tail -n 1)
  if [ -n "$file_house" ] && [ "$file_house" != "$HOUSE" ]; then
    case "${1:-} ${2:-}" in
      "up "*|"rebuild "*|"vessel stand"|"pulama "*)
        printf 'lares-container: LARES_PULAMA=1 in %s names the pūlama of %s; this house (%s) holds its own custody\n' "$ENV_FILE" "$file_house" "$HOUSE" >&2 ;;
    esac
    pulama_word=""
  fi
fi
if [ "$pulama_word" = 1 ]; then
  PULAMA_MODE=yes
    export LAR_PULAMA_SOCKET=/pulama/socket/pulama.sock
  # The kūkulu's offer (its lei and the standing vessel's vouch) rests in the config bind, which the rite writes on the host.
  export LAR_KUKULU_OFFER=/lar/config/kukulu-offer.json
fi
PULAMA_MAIN="packages/lararium-node/dist/src/pulama-main.js"
# THE ENV FILE RESTS OUTSIDE EVERY BIND: inside one, the container would read (and a reset could clear) the file that
# names its own mounts.
env_real=$(realpath -m -- "$ENV_FILE")
house_real=$(realpath -m -- "$HOUSE")
for class in $HOUSE_CLASSES; do
  case "$env_real" in "$house_real/$class"|"$house_real/$class"/*) die "the env file $ENV_FILE sits inside LARES_HOUSE's $class bind — keep it outside every bind" ;; esac
done

# THE HOUSE KEEPS ITSELF: where a keep workspace stands named, down runs the host's `rite keep if-due=true` while the vessel
# still stands (it keeps only a house that moved); a keep that refuses never blocks the down. LARES_HOST_CLI names the
# host's lares door, else the checkout's own bin under the host's node. A keep that refuses leaves the house's
# `run/keep-owed` mark, which outlives this invocation (a Ctrl+C, a later run), and a keep that keeps clears it.
KEEP_SAID=""
keep_owed_mark() { printf '%s' "$HOUSE/run/keep-owed"; }
# THE KEEP'S WORDS OUTLIVE THE PASTE: the keep's stderr (its refusal text included) streams to the terminal and rests at the
# house's run/keep-last.log, overwritten each keep, so the next refusal leaves its words on disk. A log that cannot be written
# never blocks the keep (stderr then flows to the terminal alone).
keep_run() {
  kr_log="$HOUSE/run/keep-last.log"; kr_fifo="$HOUSE/run/.keep-last.fifo.$$"
  # The log and the fifo are the operator's alone (umask 077 in this subshell-bound scope; a keep's words may name paths).
  kr_umask=$(umask); umask 077
  if mkdir -p -- "$HOUSE/run" 2>/dev/null && mkfifo -m 600 "$kr_fifo" 2>/dev/null; then
    umask "$kr_umask"
    ( umask 077; exec tee -- "$kr_log" < "$kr_fifo" >&2 ) &
    kr_tee=$!
    "$@" rite keep if-due=true json=true 2>"$kr_fifo"; kr_rc=$?
    wait "$kr_tee" 2>/dev/null; rm -f -- "$kr_fifo"
    return "$kr_rc"
  fi
  umask "$kr_umask"
  "$@" rite keep if-due=true json=true
}
keep_before_down() {
  KEEP_SAID="no keep workspace named"
  [ -n "$(value_of LARES_KEEP_WORKSPACE)$(value_of LARES_WORKSPACES)" ] || return 0
  host_cli=$(value_of LARES_HOST_CLI)
  if [ -n "$host_cli" ]; then set -- "$host_cli"
  elif command -v node >/dev/null 2>&1; then
    kb_bin="$HOUSE/cli/current/packages/lares-cli/bin/lares.mjs"; [ -f "$kb_bin" ] || kb_bin="$ROOT/packages/lares-cli/bin/lares.mjs"
    set -- node "$kb_bin"
  else KEEP_SAID="no host node answered, so nothing kept"; printf '%s\n' 'lares-container: no host node answers, so down keeps nothing; `lares rite keep` keeps by hand' >&2; return 0; fi
  # A LOCKED VESSEL CUTS NO KEEP, AND SAYS SO: the keep reads the house through the vessel's key, so over a shut key it would
  # only refuse (`vessel-locked`, `flush-unavailable`). The down names the skip in one line and goes on to its census, which reads
  # what a stop would drop; the next keep (`rite keep if-due=true`, at the next down or by hand) keeps a house that moved.
  if key_shut; then
    KEEP_SAID="skipped: the vessel stands locked, and a locked vessel cuts no keep"
    printf '%s\n' 'lares-container: the keep skips a locked vessel (it reads the house through the vessel'"'"'s key); the census below names what a stop would drop, and `lares rite keep` keeps a house that moved once it stands unlocked' >&2
    return 0
  fi
  # SAID UP FRONT: a house that moved cuts and pushes a keep inside the stop, which can take minutes.
  printf '%s\n' 'lares-container: keeping first (rite keep if-due=true): a house that moved cuts and pushes its keep before the stop' >&2
  # THE MARK CLEARS ON A REAL KEEP alone: a successful envelope (`"ok":true`) naming its workspace (`data.workspace`, non-empty).
  # An answer naming no workspace kept nothing; an empty or malformed one reads as nothing kept. Either way the keep stays owed.
  if kb_out=$(keep_run "$@"); then
    # The envelope parses as JSON (python3: the host carries no jq); a reader that cannot parse it reads nothing kept.
    # STRICT: no NaN or Infinity, `ok` the boolean true, `data` an object, `data.workspace` a non-empty string (or null: none named).
    kb_rc=0
    kb_read=$(printf '%s' "$kb_out" | python3 -c 'import json, sys
def reject(name):
    raise ValueError(name)
lines = [l for l in sys.stdin.read().splitlines() if l.strip()]
try:
    d = json.loads(lines[-1], parse_constant=reject)
except Exception:
    sys.exit(0)
if not isinstance(d, dict) or d.get("ok") is not True or not isinstance(d.get("data"), dict):
    sys.exit(0)
data = d["data"]
w = data.get("workspace")
if w is None and "workspace" in data:
    print("none")
elif isinstance(w, str) and w.strip():
    print("kept")' 2>/dev/null) || { kb_rc=$?; kb_read=""; }
    # ANY ANSWER THAT READS AS NO REAL KEEP WRITES THE MARK (a first down holds none yet), so the next raise keeps again.
    case "$kb_read" in
      kept) KEEP_SAID="kept (rite keep if-due=true)"; rm -f -- "$(keep_owed_mark)" ;;
      none) KEEP_SAID="no keep workspace resolved, so nothing kept; the keep stays owed" ;;
      *) if [ "$kb_rc" -eq 127 ]; then KEEP_SAID="python3 answers nowhere on this host, so the keep's answer reads unread; the keep stays owed"; printf 'lares-container: %s\n' "$KEEP_SAID" >&2
         else KEEP_SAID="the keep answered no envelope naming its workspace, so nothing reads kept; the keep stays owed"; fi ;;
    esac
    [ "$kb_read" = kept ] || { mkdir -p -- "$HOUSE/run" && : > "$(keep_owed_mark)"; }
  else KEEP_SAID="the keep did not complete"; mkdir -p -- "$HOUSE/run" && : > "$(keep_owed_mark)"; printf '%s\n' 'lares-container: the keep did not complete (above, and in $HOUSE/run/keep-last.log); down goes on, and `lares rite keep` keeps by hand' >&2; fi
}

# Make every bound class as the operator, so the engine never makes one owned by root.
ensure_house() {
  for class in $HOUSE_CLASSES; do
    mkdir -p -- "$HOUSE/$class" || die "cannot make $HOUSE/$class — make it as the operator, then run again"
  done
  mkdir -p -- "$HOUSE/forge/benches" || die "cannot make $HOUSE/forge/benches"
  # The pūlama's state rests inside the hearth (a founding clears it); the keeper binds it at /pulama/state.
  if [ -n "$PULAMA_MODE" ]; then mkdir -p -- "$HOUSE/hearth/pulama" || die "cannot make $HOUSE/hearth/pulama"; fi
  # The one lock directory: the host's hands lock here and the forge binds it at /lar/lock (floor.lock).
  mkdir -p -- "$HOUSE/lock" || die "cannot make $HOUSE/lock"
  # A host directory at pulama/socket mounts nowhere (the socket rides a named volume); the shim names it and never removes it.
  if [ -e "$HOUSE/pulama/socket" ]; then
    printf 'lares-container: %s mounts nowhere (the pūlama'"'"'s socket rides a named volume); remove it by hand: rm -r -- %s\n' "$HOUSE/pulama/socket" "$HOUSE/pulama/socket" >&2
  fi
}

ENV_ARGS=""
if [ -f "$ENV_FILE" ]; then ENV_ARGS=yes; fi

compose() {
  if [ -n "$ENV_ARGS" ]; then
    docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE_PATH" "$@"
  else
    docker compose --env-file /dev/null -f "$COMPOSE_FILE_PATH" "$@"
  fi
}

# Whether a vessel stands. A `ps` that fails reads as UNKNOWN, never as "none stands": the offline door opens only
# on a reading, so a broken engine never routes an act beside a live holder.
running_vessel() {
  running_id=$(compose ps -q --status running lares) || die "cannot read the vessel's state (docker compose ps failed); nothing ran"
  [ -n "$running_id" ]
}

# The CLI's own reading of the standing vessel against its state on disk. It runs without a TTY: the answer is JSON
# for this script, never a prompt.
observe_output=""
observe_standing() { observe_output=$(compose exec -T lares node "$CLI" vessel stand observe=true json=true); }
# An answer counts only when it names a verdict this shim knows; an empty or unreadable answer names none.
verdict_known() {
  printf '%s\n' "$observe_output" | grep -Eq '"standing"[[:space:]]*:[[:space:]]*\{[^}]*"act"[[:space:]]*:[[:space:]]*"(attach|restand)"'
}
verdict_restand() {
  printf '%s\n' "$observe_output" | grep -Eq '"standing"[[:space:]]*:[[:space:]]*\{[^}]*"act"[[:space:]]*:[[:space:]]*"restand"'
}

# Does the standing vessel hold its key? The custody door answers on `vault status json=true`; anything but a plain
# `"unlocked":true` reads as not held.
key_held() {
  compose exec -T lares node "$CLI" vault status json=true 2>/dev/null | grep -q '"unlocked"[[:space:]]*:[[:space:]]*true'
}
# Does the standing vessel read its key SHUT? Only a plain `"unlocked":false` answers yes: a status that reads nothing decides
# nothing here (the keep before a down skips a vessel it read locked, and runs as ever over one it could not read).
key_shut() {
  compose exec -T lares node "$CLI" vault status json=true 2>/dev/null | grep -q '"unlocked"[[:space:]]*:[[:space:]]*false'
}

# THE FACE TO WEAR AGAIN. The mount is the composition's own state and never survives a restart, so the shim keeps the
# face the operator last wore through it (`vault unlock face=N`) in the house's config (`config/last-worn-face`, a reset
# keeps it): after a stand or a restart it opens every face the credential opens and wears that one again.
# AN EMPTY MEMORY NAMES NO FACE. A file that reads empty (or absent, or no ordinal) answers empty, and the shim wears
# nothing: a `wear` writes the pūlama's `face.worn`, which it wears again after every restart, so a guessed face 0 would
# outlive the guess. The vessel's own mount stands instead (node-vessel-identity's daemonMountOf: face 0 where it stands
# open, else the lowest face open, under a pūlama the lowest it lends lit).
WORN_FACE_FILE="$HOUSE/config/last-worn-face"
last_worn_face() {
  worn=$(cat -- "$WORN_FACE_FILE" 2>/dev/null) || worn=""
  case "$worn" in ''|*[!0-9]*) worn="" ;; esac
  printf '%s' "$worn"
}
NO_FACE_REMEMBERED='no face rests remembered (config/last-worn-face reads empty), so the shim wears none and the vessel'"'"'s own mount stands; another face: wear N'
# THE SHIM'S OWN WEAR TURNS OVER THE SHORE'S FLUSH. A wear that turns the face flushes every shore first, and refuses
# `shore-unwritten` where records stay unwritten. The shim wears only a face just opened, which no hand has touched since, so it
# carries `yes=true`; the wear's own lines (the flush's reading among them) ride stderr. A refusal reads as itself: a
# `shore-unwritten` that ever surfaces names the flush, never a lend or a lock. `yes=true` speaks for the shore alone: where a face
# whose light refused holds saves in memory alone, the vessel refuses `saves-held` all the same, and the shim names the refusal
# and the act that lights that face. $1 = the face; sets SW_WHY on a refusal.
shim_wear() {
  SW_WHY=""
  # shellcheck disable=SC2046
  if sw_out=$(waited_exec $(pass_env) -T lares node "$CLI" wear "$1" yes=true </dev/null 2>&1); then sw_rc=0; else sw_rc=$?; fi
  [ -z "$sw_out" ] || printf '%s\n' "$sw_out" >&2
  [ "$sw_rc" -eq 0 ] && return 0
  case "$sw_out" in
    *saves-held*|*"save(s) in memory that no seat has sealed"*) SW_WHY="h$1 did not turn: a face whose light refused holds saves no seat has sealed (the lines above name it and the act that lights it, so its own seat seals them); wear h$1 after that" ;;
    *shore-unwritten*|*"the shore's flush left records unwritten"*) SW_WHY="h$1 did not turn: the shore's flush left records unwritten (the lines above name each; they rest in the store); wear it with \`lares-container.sh wear $1 yes=true\`, or read them with \`lares-container.sh shore\`" ;;
    *) SW_WHY="h$1 stands dark at the pūlama, or the vessel serves no such face; light it with \`lares pulama light $1\`, or wear another face with \`lares-container.sh wear N\`" ;;
  esac
  return "$sw_rc"
}
# After an unlock that landed: wear the face last worn, or, with none remembered, say the vessel's own mount stands.
wear_after_unlock() {
  if [ -z "$wear" ]; then printf 'lares-container: the vessel opened; %s\n' "$NO_FACE_REMEMBERED" >&2; return 0; fi
  shim_wear "$wear" || printf 'lares-container: the vessel opened, but %s\n' "$SW_WHY" >&2
}
remember_worn_face() { # the argv of a `vault unlock` that landed
  face=""
  while [ "$#" -gt 0 ]; do
    case "$1" in
      face=*) face=${1#face=} ;;
    esac
    shift
  done
  case "$face" in ''|*[!0-9]*) return 0 ;; esac
  mkdir -p -- "$HOUSE/config" && printf '%s\n' "$face" > "$WORN_FACE_FILE" || printf '%s\n' 'lares-container: the worn face could not be remembered; the next stand wears the face remembered before, or none' >&2
}

# THE MOUNT, read: the census frame (`vessel census json=true`, bounded as down's census is) names `worn` beside the lit
# set, null where faces stand lent and none worn. Any other answer, or none, reads as no need to wear.
none_worn() {
  run_census json=true >/dev/null 2>&1 || true
  printf '%s\n' "$census_out" | grep -q '"worn"[[:space:]]*:[[:space:]]*null'
}
wear_last_face() {
  wear=$(last_worn_face)
  if [ -z "$wear" ]; then
    WORE=""
    printf '%s\n' 'lares-container: faces stand lent and none worn, and no face rests remembered (config/last-worn-face reads empty); the shim wears none: wear one with `lares-container.sh wear N`' >&2
    return 0
  fi
  printf 'lares-container: faces stand lent and none worn; wearing h%s, the face last worn\n' "$wear" >&2
  # shellcheck disable=SC2046
  if shim_wear "$wear"; then WORE="h$wear"
  else WORE=""; printf 'lares-container: %s\n' "$SW_WHY" >&2; fi
}
WORE=""

# The vessel just stood (or restarted), so it holds no key. With a TTY, run the unlock attached: it opens every face the
# credential opens (`--all`), then `lares wear` takes the last worn face again (none remembered: the vessel's own mount); without one, name both commands. A refused or
# abandoned unlock leaves the vessel standing at the floor and never fails the act that stood it. A hint never names the
# bare command that fails on a vessel of several faces.
unlock_or_name() {
  if key_held; then
    # A HELD KEY IS NOT A WORN FACE. Under a pūlama the vessel redials its key at boot, while the mount lives in process
    # memory and leaves with every restart: the census frame names the worn face, and over faces lent and none worn the
    # shim wears the face last worn.
    if none_worn; then wear_last_face; fi
    return 0
  fi
  wear=$(last_worn_face)
  if [ -n "$PULAMA_MODE" ]; then
    # UNDER A PŪLAMA THE ROUTE GOES TO THE PŪLAMA ALONE. The vessel's own unlock asks nothing there (it redials the
    # pūlama), so it runs detached from this terminal: an image that prompts anyway reads no keystroke.
    # shellcheck disable=SC2046
    if waited_exec $(pass_env) -T lares node "$CLI" vault unlock all=true </dev/null; then
      wear_after_unlock
      return 0
    fi
    # THE DIAL FOUND NO SESSION: a keeper gone dark since this vessel stood lights by the cheapest living answer (`keeper_light`),
    # and where this run lit it, the vessel dials once more. A silent keeper spends no try: no route rode the dial.
    if keeper_light && [ -n "$KL_BY" ]; then
      # shellcheck disable=SC2046
      if waited_exec $(pass_env) -T lares node "$CLI" vault unlock all=true </dev/null; then wear_after_unlock; return 0; fi
    fi
    printf '%s\n' 'lares-container: the vessel stands at the floor, unserved by the pūlama; `lares rite hoala` reads why (the keeper, the image, the vessel) and walks what each asks. By hand: read it with `lares-container.sh pulama status`, light it with `lares-container.sh up` on a terminal, admit the image that stands with `lares-container.sh pulama admit`, or raise a served vessel with `lares rite kukulu`' >&2
    return 0
  fi
  if [ -n "$wear" ]; then then_wear=", then wear h$wear"; else then_wear=", then the vessel's own mount"; fi
  if [ -n "$HAVE_TTY" ]; then
    printf 'lares-container: the vessel stands holding no vessel key; unlocking it on this terminal (every face the credential opens%s)\n' "$then_wear" >&2
    # shellcheck disable=SC2046
    if ! waited_exec $(pass_env) lares node "$CLI" vault unlock all=true; then
      if [ -n "$wear" ]; then printf 'lares-container: the vessel still stands at the floor; open every face the credential opens with `lares-container.sh vault unlock all=true`, then `lares-container.sh wear %s`\n' "$wear" >&2
      else printf '%s\n' 'lares-container: the vessel still stands at the floor; open every face the credential opens with `lares-container.sh vault unlock all=true`' >&2; fi
    else
      wear_after_unlock
    fi
  elif [ -n "$wear" ]; then
    printf 'lares-container: the vessel stands holding no vessel key; open it on a terminal: lares-container.sh vault unlock all=true, then lares-container.sh wear %s (every face the credential opens, then wear h%s; another face: wear N)\n' "$wear" "$wear" >&2
  else
    printf '%s\n' 'lares-container: the vessel stands holding no vessel key; open it on a terminal: lares-container.sh vault unlock all=true (every face the credential opens; no face rests remembered, so the vessel mounts its own; another face: wear N)' >&2
  fi
}

# THE IMAGE'S REVISION LABEL AGAINST THE CHECKOUT'S HEAD. A build bakes the commit it built from into the image; an image
# that names another revision, or none, runs older code than the checkout holds. Uncommitted changes never ride an image
# (a build reads the commit), so the label reads against HEAD alone. It warns and stands: the operator decides whether
# the rebuild is owed. No git, or no checkout: it skips.
SHIM_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd -P)
GIT_REV=""; GIT_DIRTY=""
if GIT_REV=$(git -C "$SHIM_DIR" rev-parse HEAD 2>/dev/null) && [ -n "$GIT_REV" ]; then
  if [ -n "$(git -C "$SHIM_DIR" status --porcelain --untracked-files=no 2>/dev/null)" ]; then GIT_DIRTY=yes; GIT_REV="$GIT_REV-dirty"; fi
  export GIT_REV
else
  GIT_REV=""
fi
warn_image_revision() {
  if [ -z "$GIT_REV" ]; then
    printf '%s\n' 'lares-container: no git checkout answers here, so the image revision check is skipped' >&2
    return 0
  fi
  cid=$(compose ps -q lares 2>/dev/null) || return 0
  [ -n "$cid" ] || return 0
  label=$(docker inspect --format '{{ index .Config.Labels "org.opencontainers.image.revision" }}' "$cid" 2>/dev/null | LC_ALL=C sed -e 's/[[:cntrl:]]//g' -e 's/\xc2[\x80-\x9f]//g') || return 0
  [ "$label" != "${GIT_REV%-dirty}" ] || return 0
  if [ -n "$GIT_DIRTY" ]; then
    printf 'lares-container: the image names revision %s and the checkout stands at %s, beside uncommitted changes no image carries; rebuild from the commit with `tools/lares-container.sh build`, then `up` again\n' "${label:-none}" "${GIT_REV%-dirty}" >&2
  else
    printf 'lares-container: the image names revision %s and the checkout stands at %s; rebuild with `tools/lares-container.sh build`, then `up` again\n' "${label:-none}" "$GIT_REV" >&2
  fi
}

lift_vessel() {
  reason=$(printf '%s\n' "$observe_output" | sed -n 's/.*"standing"[[:space:]]*:[[:space:]]*{[^}]*"reason"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p')
  printf 'lares-container: %s; restarting the vessel\n' "${reason:-the standing requires a re-stand}" >&2
  # A lift over a moved image recreates the vessel, so the down path runs first; on the image that stands, a restart.
  if vessel_moved; then down_if_moved
  elif ! compose restart lares; then printf '%s\n' 'lares-container: the vessel restart failed' >&2; return 1; fi
  if ! up_with_workspaces; then printf '%s\n' 'lares-container: the vessel did not answer healthy after its restart' >&2; return 1; fi
  warn_image_revision
  unlock_or_name
}

# Any CLI verb: inside the standing vessel, else through the offline door. A verb that succeeds inside a standing
# vessel names the standing verdict as it leaves, and the shim lifts the vessel when the verdict asks for it. A caller
# that asked for the reading itself (`observe=true`) gets that reading alone.
follow_up=yes
route_cli() {
  # ONE HOUSE, ONE ENGINE, ONE DOOR (lar:///ha.ka.ba/lararium/api/lares-lararium-binding): a record call (get, put, delete, rename,
  # msg, watch, an address, `-`) rides the vessel's own socket from the host CLI (packages/lares-cli/src/house-door.ts), its
  # stdin and host files read on the host; no second CLI boots here for it.
  case "${1:-}" in
    get|put|delete|rename|msg|watch|-|lar:///*)
      printf 'lares-container: %s names a record call, which rides the house door from the host CLI; run `lares %s ...`\n' "$1" "$1" >&2
      return 2 ;;
  esac
  # A named host file crosses the container boundary as raw stdin (the spirit verbs that take `file=`: ah, and hum, whose
  # return and compaction carry ride words; packages/lares-cli/src/hum-end.ts).
  # Rotate the positional arguments while replacing only the consuming value, preserving every other byte of argv.
  stream_file=""
  stream_door=""
  case "${1:-} ${2:-}" in "spirit ah"|"spirit hum") stream_door=yes ;; esac
  if [ -n "$stream_door" ]; then
    stream_n=0 stream_kind="" stream_empty=""
    # One pass names the text sources: a `file=` or `append=` param, each a token of its own; a token past `--` rides untouched.
    for stream_arg do
      case "$stream_arg" in
        --) break ;;
        file=*|append=*) stream_n=$((stream_n + 1)); stream_kind="${stream_arg%%=*}="; [ -n "${stream_arg#*=}" ] || stream_empty=yes ;;
      esac
    done
    if [ "$stream_n" -gt 1 ]; then printf 'lares-container: name one text source: file= or append=, once\n' >&2; return 2; fi
    if [ -n "$stream_empty" ]; then printf 'lares-container: %s names no host file (an empty value)\n' "$stream_kind" >&2; return 2; fi
    # Every spirit verb streams its one named source: `file=` (the whole text) and `append=` (words at the end).
    if [ "$stream_n" -eq 1 ]; then
      stream_count=$# stream_end="" stream_i=0
      while [ "$stream_i" -lt "$stream_count" ]; do
        stream_arg=$1; shift; stream_i=$((stream_i + 1))
        if [ -z "$stream_end" ]; then
          case "$stream_arg" in
            --) stream_end=yes ;;
            file=*|append=*)
              stream_value=${stream_arg#*=}
              if [ "$stream_value" != - ]; then stream_file=$stream_value; stream_arg="${stream_arg%%=*}=-"; fi ;;
          esac
        fi
        set -- "$@" "$stream_arg"
      done
      if [ -n "$stream_file" ]; then
        if [ "$(stat -f -c %T -- "$stream_file" 2>/dev/null || :)" = proc ] || [ ! -r "$stream_file" ] || [ ! -f "$stream_file" ]; then printf 'lares-container: cannot read host file %s\n' "$stream_file" >&2; return 2; fi
      fi
    fi
  fi
  if running_vessel; then
    # ONE CLI PER CALL, AND THE STANDING ARRIVES AS A REPORT (`standing-report.ts`): the exec carries no word that asks, the
    # verb's exit stays its own, and a verb that succeeded leaves one line in config/standing-report.<tag>. A report this run
    # did not ask for (a call that reads no standing) still gets removed, so none outlives its call.
    report_file=$(report_path)
    drop_report
    # shellcheck disable=SC2046
    if [ -n "$stream_file" ]; then
      exec 4<&3
      exec 3< "$stream_file"
      if reported_exec $(pass_env) -T lares node "$CLI" "$@"; then rc=0; else rc=$?; fi
      exec 3<&4
      exec 4<&-
    elif reported_exec $(pass_env) $(tty_flag) lares node "$CLI" "$@"; then rc=0; else rc=$?; fi
    report=""
    if [ -n "$report_file" ] && [ -f "$report_file" ]; then
      report=$(head -n 1 -- "$report_file" | tr -d '\r')
      drop_report
    fi
    if [ -z "$follow_up" ] || [ "$rc" -ne 0 ]; then return "$rc"; fi
    # The verb landed. A verdict that fails to read leaves a possible lift unperformed, so it never passes silently.
    case "$report" in
      attach) return 0 ;;
      restand|restand\ *)
        # The report's reason names the lift as an observe reading's does (lift_vessel reads it there).
        rp_reason=$(printf '%s' "${report#restand}" | sed 's/^ *//' | tr -d '"\\')
        observe_output="{\"data\":{\"standing\":{\"act\":\"restand\",\"reason\":\"$rp_reason\"}}}"
        [ -n "$rp_reason" ] || observe_output=""
        lift_vessel ;;
      unread)
        printf '%s\n' 'lares-container: the verb succeeded, and the standing check after it answered no verdict; run `lares-container.sh vessel stand`' >&2
        return 1 ;;
      *)
        # NO REPORT ARRIVED: the image's CLI reports none (older than the report), so one reading follows the verb.
        if ! observe_standing || ! verdict_known; then
          printf '%s\n' 'lares-container: the verb succeeded, and the standing check after it answered no verdict; run `lares-container.sh vessel stand`' >&2
          return 1
        fi
        if verdict_restand; then lift_vessel; fi ;;
    esac
  else
    printf '%s\n' 'lares-container: no vessel stands; this act runs offline on the store' >&2
    ensure_house
    # shellcheck disable=SC2046
    if [ -n "$stream_file" ]; then
      exec 4<&3
      exec 3< "$stream_file"
      waited_run $(pass_env) -T offline "$@"
      rc=$?
      exec 3<&4
      exec 4<&-
      return "$rc"
    else waited_run $(pass_env) $(tty_flag) offline "$@"; fi
  fi
}

# THE STEP-IN READ ON THE HOST. A fallen engine answers no verb, and docker itself may reach no CLI (the daemon wedged, the
# container mid-restart, an exec docker refuses). The fall rests its count beside the store and each quarantined id rests a
# manifest, both plain files under the hearth bind, so the shim reads them here with no container: the falls file as the
# vessel wrote it, the ids held in flight, the ids held in quarantine, and the hand act. It opens no store and writes nothing.
host_read() { # $1 = why docker reaches no CLI
  hr_store="$HOUSE/hearth/vessel"
  printf 'lares-container: %s, so the read runs on the host over %s (no verb, nothing opened)\n' "$1" "$hr_store" >&2
  if [ ! -d "$hr_store" ]; then printf 'store absent: %s (no vessel founded at this house)\n' "$hr_store"; return 0; fi
  if [ -f "$hr_store/.engine-falls" ]; then
    printf 'engine falls (%s):\n' "$hr_store/.engine-falls"
    sed 's/^/  /' "$hr_store/.engine-falls"
    sed -n 's/.*"inFlight"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$hr_store/.engine-falls" | sort -u | while IFS= read -r hr_id; do
      printf 'held in flight: %s\n' "$hr_id"
    done
  else
    printf 'engine falls: none resting\n'
  fi
  # One line per held id: an id held across several manifests names the last one the glob reads (dated dirs, oldest first).
  hr_seen=""
  for hr_m in "$hr_store"/quarantine-torn-snapshots-*/*.manifest.json; do
    [ -f "$hr_m" ] || continue
    if grep -q '"released"' "$hr_m"; then continue; fi
    hr_id=$(sed -n 's/.*"documentId"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$hr_m" | head -n 1)
    hr_seen=$(printf '%s\n' "$hr_seen" | awk -F= -v id="$hr_id" 'NF && $1 != id')
    hr_seen=$(printf '%s\n%s=%s' "$hr_seen" "$hr_id" "$hr_m")
  done
  printf '%s\n' "$hr_seen" | while IFS= read -r hr_row; do
    [ -n "$hr_row" ] || continue
    printf 'held in quarantine: %s (%s)\n' "${hr_row%%=*}" "${hr_row#*=}"
  done
  printf '%s\n' 'hand act: `lares vessel stop` stops the vessel (a fallen engine reads the stop as the hand'"'"'s, clears the count and frees each id held in flight), then `lares vessel stand`; with the vessel stopped, `lares vessel release <documentId> [keep=true|fresh=true]` ends a quarantine hold'
}

# `vessel read`: inside the container where docker reaches one, on the host where it reaches none. A fallen engine answers
# no standing verdict, so the read asks none after it.
vessel_read() {
  follow_up=""
  if ! vr_running=$(compose ps -q --status running lares 2>/dev/null); then host_read "docker compose ps failed"; return 0; fi
  vr_restarting=$(compose ps -q --status restarting lares 2>/dev/null) || vr_restarting=""
  if [ -z "$vr_running" ] && [ -n "$vr_restarting" ]; then host_read "the vessel container restarts, so no command reaches it"; return 0; fi
  if route_cli vessel "$@"; then return 0; else vr_rc=$?; fi
  case "$vr_rc" in
    125|126|127) host_read "docker could not run the read (exit $vr_rc)"; return 0 ;;
  esac
  return "$vr_rc"
}

# THE CENSUS BEFORE A STOP, bounded: the census itself waits on its own lines (ten seconds for the custody door, fifteen
# per island page), and this bound stands over the whole exec, so a wedged vessel never hangs `down`.
CENSUS_WAIT_SECONDS=60
census_out=""; census_err=""; census_timed_out=""; CENSUS_RESTARTED=""; CENSUS_FLUSHED=""
run_census() { # $1 = json=false (the default: the lines down prints) or json=true (the frame a mount read greps)
  census_fmt=${1:-json=false}
  census_dir=$(mktemp -d) || return 125
  (
    if [ -n "$ENV_ARGS" ]; then exec docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE_PATH" exec -T lares node "$CLI" vessel census "$census_fmt"
    else exec docker compose --env-file /dev/null -f "$COMPOSE_FILE_PATH" exec -T lares node "$CLI" vessel census "$census_fmt"; fi
  ) >"$census_dir/out" 2>"$census_dir/err" </dev/null &
  census_pid=$!
  # The watch polls once a second and leaves on its own once the exec ends, so no sleeper outlives the census by more
  # than a second; past the bound it marks the timeout, then stops the exec (TERM, and KILL five seconds on).
  (
    waited=0
    while kill -0 "$census_pid" 2>/dev/null; do
      if [ "$waited" -ge "$CENSUS_WAIT_SECONDS" ]; then
        : > "$census_dir/timed-out"
        kill -TERM "$census_pid" 2>/dev/null
        for _ in 1 2 3 4 5; do kill -0 "$census_pid" 2>/dev/null || exit 0; sleep 1; done
        kill -KILL "$census_pid" 2>/dev/null
        exit 0
      fi
      sleep 1
      waited=$((waited + 1))
    done
  ) >/dev/null 2>&1 &
  if wait "$census_pid"; then census_rc=0; else census_rc=$?; fi
  census_out=$(cat "$census_dir/out")
  census_err=$(cat "$census_dir/err")
  census_timed_out=""; if [ -e "$census_dir/timed-out" ]; then census_timed_out=yes; fi
  rm -rf -- "$census_dir"
  return "$census_rc"
}

# THE WAY TO SETTLE READS THE VESSEL'S STATE: faces open and none worn (the census says so) wear one; a key the vessel holds
# under a worn face waits alone; a key it does not hold, or a census that never answered, unlocks.
settle_way() {
  if printf '%s\n' "$census_err" | grep -q '^census: no face worn'; then
    printf '%s' '  - wear a face and let it settle: tools/lares-container.sh wear N (faces stand open and none worn), then tools/lares-container.sh down again'
  elif [ -z "$census_timed_out" ] && ! printf '%s\n' "$census_err" | grep -q '^census: vessel locked' && key_held; then
    printf '%s' '  - let it settle: give the vessel a moment, then tools/lares-container.sh down again'
  else
    printf '%s' '  - unlock it and let it settle: tools/lares-container.sh vault unlock, then tools/lares-container.sh down again'
  fi
}

# The way on, then the refusal: the vessel stands until what the census names lands.
refuse_stop() {
  printf '%s\n' 'lares-container: the vessel stands. The way on:' "$(settle_way)" >&2
  die "down refuses: the vessel stands until what the census names lands"
}

# A CENSUS THAT CANNOT ANSWER reads its vessel's memory as unknown: the house stops it on no word. A vessel that stays wedged
# past its logs stops by hand, outside the census, and what its memory held reads unknown.
refuse_unread_stop() {
  printf '%s\n' 'lares-container: the vessel stands. The way on:' \
    '  - read why it does not answer: tools/lares-container.sh logs, then tools/lares-container.sh down again' \
    '  - restart the vessel container on the same image (custody and image unchanged; docker compose restart lares), then tools/lares-container.sh down again' \
    '  - a vessel that never answers stops by hand, outside the census: docker stop <its container> (what its memory held reads unknown)' >&2
  die "down refuses: the census could not answer, so what the vessel holds reads unknown"
}

# A CENSUS OF HELD SAVES ALONE says so plainly before the refusal: how many documents, that each waits in this process's memory
# alone for a session in this vessel, and that no carrier and no untracked file waits. Under a restand it adds that the keep
# runs after the raise once the new vessel's census reads clean.
held_only_line() {
  ho_lines=$(printf '%s\n' "$census_out" | sed -e '/^$/d')
  [ -n "$ho_lines" ] || return 0
  if printf '%s\n' "$ho_lines" | grep -qv '^held-save '; then return 0; fi
  ho_n=$(printf '%s\n' "$ho_lines" | wc -l | tr -d ' ')
  if [ "$ho_n" = 1 ]; then ho_docs="1 document"; else ho_docs="$ho_n documents"; fi
  ho_more=""; [ -z "$IN_REBUILD" ] || ho_more="; the keep runs after the raise once the new vessel's census reads clean"
  printf 'lares-container: the census names held saves alone (%s): each a save the sealed rest keeps in memory alone until a session books it in this vessel; no carrier and no untracked file waits; the way on below lands them%s\n' "$ho_docs" "$ho_more" >&2
}

# Census the standing vessel; return only when the stop may go on (clean: nothing rests in memory alone).
census_before_stop() {
  if run_census; then rc=0; else rc=$?; fi
  if [ "$rc" -eq 0 ] && printf '%s\n' "$census_out" | grep -q '^census: clean'; then
    # AN UNASKED ROW (an unnamed document's sync states alone, no content) leaves with the stop: each line names it, never silent.
    printf '%s\n' "$census_err" | grep '^census: unasked' >&2 || true
    # A KEPT ROW (its content at rest under the vessel's key) stays with the house: each line names it, never silent.
    printf '%s\n' "$census_err" | grep '^census: kept' >&2 || true
    # AN OWED WRITE (a record at rest whose file the projector's queue still owes) stays with the house: each line names it.
    printf '%s\n' "$census_err" | grep '^census: owed' >&2 || true
    # LOCKED SINCE BOOT: the census read clean because no key ever opened in this vessel's life, so no act wrote. One line says so.
    if printf '%s\n' "$census_out" | grep -q '^census: clean — the vessel stood locked since it booted'; then
      printf '%s\n' 'lares-container: down asks nothing: the vessel stood locked since it booted, so no act wrote and nothing waits in memory to drop' >&2
    fi
    return 0
  fi
  # A LOCKED HEARTH: the census names the cure in one line (`census: vessel locked: …`); say it plainly, not "could not answer".
  if [ -z "$census_timed_out" ] && printf '%s\n' "$census_err" | grep -q '^census: vessel locked'; then
    # A KEY THAT OPENED AND SHUT AGAIN (or a vessel too old to say): what its memory holds reads UNREAD, never assumed lost or clean.
    printf '%s\n' 'lares-container: what the locked vessel holds reads unread (its key opened in this life, or its image predates the locked census); a vessel locked since it booted stops with no ask' >&2
    die "down refuses: vessel locked: run tools/lares-container.sh vault unlock, then down"
  fi
  # A VESSEL THAT ANSWERS NO CENSUS (a hung main thread, a census exec that ends in status 2) restarts on its own image where the
  # seat holds a lei: custody and image stay as they stand, the lei already licensed this down at its entry, and one retry of the
  # census follows. A hand takes the same restart by its own word (the line `refuse_unread_stop` offers). The restart runs once.
  if [ "$rc" -ne 3 ] && [ "$HOST_CHAIN" = ai ] && [ -z "$CENSUS_RESTARTED" ]; then
    CENSUS_RESTARTED=yes
    printf '%s\n' 'lares-container: down: the census could not answer; the lei licenses a restart of the vessel container on the same image (custody and image unchanged), then the census runs once more' >&2
    if compose restart lares && up_with_workspaces; then census_before_stop; return $?; fi
    printf '%s\n' 'lares-container: the vessel did not answer healthy after its restart' >&2
    refuse_unread_stop
  fi
  # A FAILED CARRIER ONE FLUSH CURES never refuses the stop: the down flushes every island's shore once (`lares shore flush`,
  # the teardown's own flush through the custody door), names what it wrote, and reads the census again. A flush that fails
  # names its cause, and the second census decides; the flush runs once per down.
  if [ "$rc" -eq 3 ] && [ -z "$census_timed_out" ] && [ -z "$CENSUS_FLUSHED" ] && printf '%s\n' "$census_out" | grep -q '^carrier  failed '; then
    CENSUS_FLUSHED=yes
    printf '%s\n' 'lares-container: down: the census names a carrier whose write failed; the shores flush once, then the census reads again' >&2
    if cf_out=$(compose exec -T lares node "$CLI" shore flush </dev/null 2>&1); then cf_rc=0; else cf_rc=$?; fi
    printf '%s\n' "$cf_out" | sed -e '/^$/d' -e 's/^/  /' >&2
    if [ "$cf_rc" -ne 0 ]; then
      case "$cf_rc" in
        4) cf_why="a carrier stayed unwritten (its line above names why)" ;;
        3) cf_why="an island, or the vessel, could not answer the flush" ;;
        *) cf_why="the flush exec ended with status $cf_rc" ;;
      esac
      printf 'lares-container: down: the shore flush did not cure it: %s\n' "$cf_why" >&2
    fi
    census_before_stop; return $?
  fi
  if [ "$rc" -eq 3 ] && [ -z "$census_timed_out" ]; then
    printf '%s\n' 'lares-container: down refuses: the census names content that rests nowhere yet, and a stop now drops it:' >&2
    printf '%s\n' "$census_out" | sed -e '/^$/d' -e 's/^/  /' >&2
    # Each unasked row beside the items (sync states alone, no content): named, never hidden.
    printf '%s\n' "$census_err" | grep '^census: unasked' | sed -e 's/^/  /' >&2 || true
    held_only_line
    refuse_stop
  else
    if [ -n "$census_timed_out" ]; then why="no answer within ${CENSUS_WAIT_SECONDS}s (the vessel may stand wedged)"
    else why="the census exec ended with status $rc"; fi
    printf 'lares-container: down refuses: the census could not answer (%s), so what a stop would drop reads unknown\n' "$why" >&2
    if [ "${LARES_DEBUG:-}" = 1 ]; then
      if [ -n "$census_out" ]; then printf '%s\n' "$census_out" | sed -e '/^$/d' -e 's/^/  /' >&2; fi
      if [ -n "$census_err" ]; then printf '%s\n' "$census_err" | sed -e '/^$/d' -e 's/^/  /' >&2; fi
    fi
    refuse_unread_stop
  fi
}

# Read the terminal NOW: inside `$(tty_flag)` stdout is the substitution's pipe, so a `[ -t 1 ]` there is always false
# and every founding would lose its TTY.
HAVE_TTY=""
if [ -t 0 ] && [ -t 1 ]; then HAVE_TTY=yes; fi
tty_flag() { if [ -z "$HAVE_TTY" ]; then printf -- '-T'; fi; }
# THE ATTACH READS BOTH ENDS. Piped stdin never attaches; and a piped stdout never attaches either, since a pseudo-
# terminal would fold stderr into stdout and turn every newline into CRLF, so `lares … json=true | jq` would read noise.

# DISPLAY, DEBUG AND THE SEAT MARK RIDE BY NAME. Each of these the caller's environment sets crosses into the vessel as
# `-e NAME` (compose reads the value from this environment), so no value rides argv; no other name crosses, and no
# credential. The harness marks (CLAUDECODE, CODEX_SANDBOX, CODEX_SANDBOX_NETWORK_DISABLED, and the launcher's LARES_SEAT on an
# unwalled Codex seat) make the CLI ask as an AI
# seat (#231's seat-canon-reach); a process's ancestry cannot cross the container boundary, so the mark is its one carrier.
# THE HOST CHAIN CROSSES AS THE MARK, AT THIS DOOR (hitl-reads-a-hand). Inside the vessel an exec'd process has parent pid 0, so
# nothing there can see a harness on the host. Before any act this shim walks its OWN host chain (`host_chain_kind`, the
# same reading as `branchKind` in packages/lararium-node/src/uds-peer.ts): a harness mark in a link's launch environment, or a
# link named `claude` / `codex*`, reads `ai`; a link whose /proc stat reads nothing (or a walk past 64 links) reads `unknown`;
# a walk that reaches pid 0 having read every link reads `hand`. Anything but `hand` exports CLAUDECODE=1, so `pass_env` hands
# the seat mark in by name, a stripped mark (`env -u CLAUDECODE`) included. The host `lares` reads the same before it forwards
# (host-bridge `forwardEnvFor`), and its chain runs through this walk too, so both doors meet one gate here.
host_chain_mark() { # $1 = a key=value entry of a launch environment
  case "$1" in
    CLAUDECODE=1) return 0 ;;
    CODEX_SANDBOX=?*|CODEX_SANDBOX_NETWORK_DISABLED=?*|LARES_SEAT=?*) return 0 ;;
  esac
  return 1
}
host_chain_named() { # $1 = a name (comm or argv entry): `claude`, or anything starting `codex`
  hn_base=${1##*/}
  case "$hn_base" in claude|codex*) return 0 ;; esac
  return 1
}
host_chain_kind() {
  hk_pid=$$ hk_n=0
  while [ "$hk_pid" -gt 0 ]; do
    if [ "$hk_n" -ge 64 ]; then echo unknown; return; fi
    hk_n=$((hk_n + 1))
    hk_stat=$(cat "/proc/$hk_pid/stat" 2>/dev/null) || hk_stat=""
    if [ -z "$hk_stat" ]; then echo unknown; return; fi
    if [ -r "/proc/$hk_pid/environ" ]; then
      hk_hit=$(tr '\0' '\n' < "/proc/$hk_pid/environ" 2>/dev/null | while IFS= read -r hk_e; do if host_chain_mark "$hk_e"; then echo y; break; fi; done)
      if [ -n "$hk_hit" ]; then echo ai; return; fi
    fi
    hk_comm=${hk_stat#*\(}; hk_comm=${hk_comm%\)*}
    if host_chain_named "$hk_comm"; then echo ai; return; fi
    if [ -r "/proc/$hk_pid/cmdline" ]; then
      hk_hit=$(tr '\0' '\n' < "/proc/$hk_pid/cmdline" 2>/dev/null | head -n 2 | while IFS= read -r hk_a; do if [ -n "$hk_a" ] && host_chain_named "$hk_a"; then echo y; break; fi; done)
      if [ -n "$hk_hit" ]; then echo ai; return; fi
    fi
    hk_rest=${hk_stat##*) }
    # shellcheck disable=SC2086
    set -- $hk_rest
    hk_next=${2:-}
    case "$hk_next" in ''|*[!0-9]*) echo unknown; return ;; esac
    hk_pid=$hk_next
  done
  echo hand
}
HOST_CHAIN=$(host_chain_kind)
if [ "$HOST_CHAIN" != hand ]; then CLAUDECODE=1; export CLAUDECODE; fi

# LARES_SUMMONED crosses too (comms-ux-enacts landing 17): the host launch cap names a summoned process's own stream
# (`<pet>`, the Spirit's one stream) there, so its `lares msg` defaults to that stream and its own summons fork off its head. A name, never a grant.
pass_env() {
  for name in NO_COLOR TERM COLORTERM LARES_DEBUG CLAUDECODE CODEX_SANDBOX CODEX_SANDBOX_NETWORK_DISABLED LARES_SEAT LARES_SUMMONED; do
    eval "isset=\${$name+x}"
    if [ -n "$isset" ]; then printf -- '-e %s ' "$name"; fi
  done
}

# A SIGNAL NEVER STRANDS AN ACT INSIDE THE VESSEL. Docker forwards no signal to an exec'd process, and a killed
# `compose run` client leaves its container running (measured: tests/host-bridge-real-docker.test.ts). So every act
# runs as a WAITED child (its stdin handed on from fd 3, since an async child would read /dev/null), and TERM, HUP and
# INT trap: the shim ends the compose client, stops what it started inside the vessel, then ends by the same signal.
# An exec carries LARES_EXEC_TAG (by name, a random value of this run), and the stop signals each vessel process whose
# environment holds that tag; a run names its container (lares-offline-<tag>), and the stop stops and removes it.
# Nothing detaches: the child stays in this terminal's foreground group, so a credential prompt keeps its TTY.
LARES_EXEC_TAG=$(od -An -N8 -tx1 /dev/urandom | tr -d ' \n')
export LARES_EXEC_TAG
RUN_NAME="lares-offline-$LARES_EXEC_TAG"
if { true <&0; } 2>/dev/null; then exec 3<&0; else exec 3</dev/null; fi
act_kind=""; act_pid=""; caught=""

stop_act() { # $1 = the signal caught
  caught=$1
  kill -TERM "$act_pid" 2>/dev/null
  if [ "$act_kind" = run ]; then
    docker stop -t 10 "$RUN_NAME" >/dev/null 2>&1
    docker rm -f "$RUN_NAME" >/dev/null 2>&1
  else
    # shellcheck disable=SC2016
    compose exec -T lares sh -c 'for p in /proc/[0-9]*; do pid=${p#/proc/}; [ "$pid" = "$$" ] && continue; if tr "\0" "\n" < "$p/environ" 2>/dev/null | grep -qx "LARES_EXEC_TAG=$2"; then kill -s "$1" "$pid" 2>/dev/null; fi; done' stop "$caught" "$LARES_EXEC_TAG" </dev/null >/dev/null 2>&1
  fi
}

run_waited() { # $1 = exec|run; the rest = the compose argv
  act_kind=$1; shift
  # THE TRAPS STAND BEFORE THE ACT: a signal that lands between the spawn and the traps would end this shell by default and
  # leave the act running. A signal caught before the act's pid is known stops it again once the pid is known.
  act_pid=""
  trap 'stop_act TERM' TERM
  trap 'stop_act HUP' HUP
  trap 'stop_act INT' INT
  # The subshell EXECS docker, so the pid waited on and signalled names the compose client itself.
  (
    trap - TERM HUP INT
    if [ -n "$ENV_ARGS" ]; then exec docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE_PATH" "$@"
    else exec docker compose --env-file /dev/null -f "$COMPOSE_FILE_PATH" "$@"; fi
  ) <&3 3<&- &
  act_pid=$!
  if [ -n "$caught" ]; then stop_act "$caught"; fi
  while :; do
    if wait "$act_pid"; then act_rc=0; else act_rc=$?; fi
    kill -0 "$act_pid" 2>/dev/null || break
  done
  trap - TERM HUP INT
  # A CALL A SIGNAL ENDS READS NO REPORT: its own report goes with it, so none outlives its call.
  if [ -n "$caught" ]; then drop_report; kill -s "$caught" "$$"; exit "$act_rc"; fi
  return "$act_rc"
}
# THE STANDING REPORT an exec'd verb leaves (`standing-report.ts`) rests at config/standing-report.<this run's tag>. Only
# route_cli reads it (`reported_exec`); every other exec drops it as it returns, so no report outlives its call.
report_path() { if [ -n "$HOUSE" ]; then printf '%s/config/standing-report.%s' "$HOUSE" "$LARES_EXEC_TAG"; fi; }
drop_report() { rp=$(report_path); [ -z "$rp" ] || rm -f -- "$rp" 2>/dev/null; return 0; }
reported_exec() { run_waited exec exec -e LARES_EXEC_TAG "$@"; }
waited_exec() { if run_waited exec exec -e LARES_EXEC_TAG "$@"; then we_rc=0; else we_rc=$?; fi; drop_report; return "$we_rc"; }
waited_run() { run_waited run --profile offline run --rm --name "$RUN_NAME" "$@"; }

[ "$#" -gt 0 ] || die "usage: lares-container.sh up|down|reset|found|logs|build|rebuild|pulama|vessel stand|<lares verb…> (build builds the vessel image, every package, from a commit; rebuild is the restand \`lares rite kukulu\` walks)"
verb=$1; shift

# A WORKSPACE (cabal-realm#/the-working-layer): an operator-configured directory a private wiki's workspace mirror rests in,
# bound read-write at `/lar/workspaces/<name>` (a wiki's share row names it: `lares wiki share <wiki> workspace=<name>`).
# They come from `--workspace <name>=<dir>` on `up` and from LARES_WORKSPACES (the environment or the env file: `;`-separated
# `<name>=<dir>` pairs, so they stand on every up). A workspace inside LARES_HOUSE/hearth refuses by name: a re-founding
# clears the hearth. The checkout and LARES_WORKSPACE bind like any directory (founding road rank 4j: the checkout counts as
# the cabal's working surface). A name binds once.
workspace_names=" "
workspace_bind() { # $1 = name=dir; appends one bind to $workspace_files
  pair=$1
  case "$pair" in *=*) ;; *) die "--workspace wants <name>=<dir>, and \"$pair\" names no '='" ;; esac
  name=${pair%%=*}; wdir=${pair#*=}
  printf '%s' "$name" | grep -Eq '^[a-z0-9][a-z0-9._-]{0,63}$' || die "--workspace: \"$name\" names no workspace (lower-case letters, digits, '.', '_' and '-')"
  case "$workspace_names" in *" $name "*) die "--workspace: \"$name\" binds once" ;; esac
  real=$(realpath -e -- "$wdir" 2>/dev/null) || die "--workspace $name: $wdir is no directory"
  [ -d "$real" ] || die "--workspace $name: $wdir is no directory"
  hearth_real=$(realpath -m -- "$HOUSE/hearth")
  case "$real/" in "$hearth_real/"*) die "--workspace $name refuses $real — it rests inside the hearth ($hearth_real)" ;; esac
  case "$real" in *"
"*) die "--workspace refuses a path that holds a newline" ;; esac
  yaml_dir=$(printf '%s' "$real" | sed -e "s/'/''/g" -e 's/\$/$$/g')
  workspace_names="$workspace_names$name "
  workspace_files="$workspace_files
      - type: bind
        source: '$yaml_dir'
        target: /lar/workspaces/$name"
}

# THE RAISE PLAN: an `up` names the vessel, and
# names the forge only where its own image moved (the id its container runs against the id its tag holds), its own service
# definition moved (the config hash its container carries against `compose config --hash`), or no forge stands; a forge a live
# body still works in holds until the raise after that body exits (`bodies=`, read inside the forge). One line per
# container names what the raise does to it and why. Where no node or no tool answers, both raise as compose reads them.
raise_services() { # $1 = an override file, or nothing; prints the services the up names, the vessel first
  if [ ! -f "$HERE/raise-plan.mjs" ] || ! command -v node >/dev/null 2>&1; then printf 'lares forge'; return 0; fi
  if [ -n "$1" ]; then rp_hashes=$(compose -f "$1" config --hash lares,forge 2>/dev/null) || rp_hashes=""
  else rp_hashes=$(compose config --hash lares,forge 2>/dev/null) || rp_hashes=""; fi
  rp_hashes=$(printf '%s\n' "$rp_hashes" | tr -d '\r')
  unset rp_bodies
  set --
  for rp_svc in lares forge; do
    case $rp_svc in lares) rp_ref=$IMAGE_REF ;; *) rp_ref=$FORGE_REF ;; esac
    rp_ti=$(docker image inspect --format '{{.Id}}' "$rp_ref" 2>/dev/null | tr -d '\r') || rp_ti=""
    rp_th=$(printf '%s\n' "$rp_hashes" | awk -v s="$rp_svc" '$1 == s { print $2; exit }')
    rp_id=$(compose ps -q --status running "$rp_svc" 2>/dev/null | tr -d '\r' | sed -n '1p') || rp_id=""
    if [ -z "$rp_id" ]; then rp_ri=-; rp_rh=-
    else
      rp_ri=$(docker inspect --format '{{.Image}}' "$rp_id" 2>/dev/null | tr -d '\r') || rp_ri=""
      rp_rh=$(docker inspect --format '{{ index .Config.Labels "com.docker.compose.config-hash" }}' "$rp_id" 2>/dev/null | tr -d '\r') || rp_rh=""
    fi
    set -- "$@" "$rp_svc" "${rp_ri:-?}" "${rp_rh:-?}" "${rp_ti:-?}" "${rp_th:-?}"
    # THE RAISE NEVER ORPHANS A BODY (held-out-map/2026-12-08-forge-rebuild-orphans): a standing forge names the benches a live
    # body works in, read inside it (its pids answer only there). THE READER TRAVELS WITH THE RAISE: this checkout's
    # forge-bodies.mjs pipes in on stdin, so the code that asks matches the code that answers, whatever tree the forge carries.
    # An unknown never licenses a kill and never holds silent: the raise stops, naming the reader's cause.
    if [ "$rp_svc" = forge ] && [ -n "$rp_id" ]; then
      rp_err=$(mktemp)
      if ! rp_bodies=$(docker exec -i "$rp_id" node --input-type=module - < "$HERE/forge-bodies.mjs" 2>"$rp_err"); then
        rp_why=$(tr -d '\r' < "$rp_err" | awk 'NF { l = $0 } END { print l }'); rm -f "$rp_err"
        printf 'lares-container: raise stops: the live bodies inside the forge (%s) read unknown: %s; nothing raised. An unknown never licenses a kill: cure the cause, or stop the forge by hand once its bodies end, then raise again\n' "$rp_id" "${rp_why:-the reader exited with no cause}" >&2
        return 2
      fi
      rm -f "$rp_err"
      rp_bodies=$(printf '%s' "$rp_bodies" | tr -d '\r\n')
    fi
  done
  [ -z "${rp_bodies+x}" ] || set -- "bodies=${rp_bodies:--}" "$@"
  rp_up=$(node "$HERE/raise-plan.mjs" plan "$@") || { printf 'lares forge'; return 0; }
  rp_list=lares
  for rp_s in $rp_up; do [ "$rp_s" = lares ] || rp_list="$rp_list $rp_s"; done
  printf '%s' "$rp_list"
}

# THE RESTART KEEPS THE WORKSPACES: compose recreates a container whose configuration moved, so a restart's `up` carries every
# LARES_WORKSPACES bind, as the operator's `up` did. A workspace named by `--workspace` alone rides that one `up`.
up_with_workspaces() {
  workspace_files=""; workspace_names=" "
  configured=$(value_of LARES_WORKSPACES)
  if [ -n "$configured" ]; then
    old_ifs=$IFS; IFS=';'
    for pair in $configured; do IFS=$old_ifs; [ -z "$pair" ] || workspace_bind "$pair"; IFS=';'; done
    IFS=$old_ifs
  fi
  # shellcheck disable=SC2086
  if [ -z "$workspace_files" ]; then ws_svcs=$(raise_services "") || return 2; compose up -d --wait $ws_svcs; return $?; fi
  ws_override=$(mktemp)
  printf 'services:\n  lares:\n    volumes:%s\n  forge:\n    volumes:%s\n' "$workspace_files" "$workspace_files" > "$ws_override"
  ws_svcs=$(raise_services "$ws_override") || { rm -f "$ws_override"; return 2; }
  # shellcheck disable=SC2086
  if [ -n "$ENV_ARGS" ]; then docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE_PATH" -f "$ws_override" up -d --wait $ws_svcs; ws_rc=$?
  else docker compose --env-file /dev/null -f "$COMPOSE_FILE_PATH" -f "$ws_override" up -d --wait $ws_svcs; ws_rc=$?; fi
  rm -f "$ws_override"
  return "$ws_rc"
}

# The pūlama stands before any vessel: up with --no-recreate leaves a lit one lit. Then the host reports the image digest
# the vessel will raise, since a vessel never vouches for its own face.
# The digest of the image a vessel stands from: what up reports to the pūlama.
image_digest() {
  image=$(value_of LARES_IMAGE); [ -n "$image" ] || image=lares-surface:local
  digest=$(docker image inspect --format '{{.Id}}' "$image") || die "cannot read the vessel image's digest ($image); nothing raised"
}
stand_pulama() {
  [ -n "$PULAMA_MODE" ] || return 0
  keeper_settle
  compose --profile pulama up -d --no-recreate "$(pulama_svc)" || die "the pūlama did not stand; nothing raised"
  image_digest
  # THE IMAGE OFFERS ITS SEED BESIDE ITS DIGEST. A one-shot of the image itself reads the seed it carries (no house
  # mounted: the pūlama compares nothing, and the founding record reads at boot, inside the vessel) and prints the whole
  # frame on one stdout line; rebuild chatter rides stderr. A read that prints no frame falls back to the bare digest,
  # so a seed read never blocks a stand.
  frame=$(docker run --rm -e LAR_ROOT=/lar "$image" node "$CLI" vessel floor seed genesis=/app/genesis image="$digest" 2>/dev/null | tail -n 1) || frame=""
  case "$frame" in '{'*) report=$frame ;; *) report=$digest ;; esac
  sp_svc=$(pulama_svc)
  compose --profile pulama exec -T "$sp_svc" node "$PULAMA_MAIN" image "$report" || die "the pūlama refused the image report for $digest; nothing raised"
  # THE KEEPER'S OWN CLOSURE, read off the container it runs (never the tag, which a build moved ahead of any restand).
  sp_id=$(compose --profile pulama ps -q --status running "$sp_svc" 2>/dev/null) || sp_id=""
  sp_closure=$(closure_label container "$sp_id")
  [ -z "$sp_closure" ] || compose --profile pulama exec -T "$sp_svc" node "$PULAMA_MAIN" closure "$sp_closure" </dev/null >/dev/null || printf '%s\n' 'lares-container: the pūlama refused its closure report, so no successor names what it hands from' >&2
}
# Does a pūlama run beside the vessel? It reads the container itself, whatever LARES_PULAMA now says: running, absent, or
# unknown where the ps fails.
# THE FIRE'S SERVICE (the keeper tally): two keeper services stand in the compose file, `pulama` and `pulama-b`, so a successor can
# stand beside the lit keeper. Exactly one holds the fire: the vessel socket. `pulama_svc` names the keeper that holds it, read off
# each running keeper's own status (`"fire":true`); with one running it names that one, and with none it names `pulama` (the one
# `up` stands first). `other_svc` names the one a successor stands in.
svc_running() { compose --profile pulama ps -q --status running "$1" 2>/dev/null; }
svc_status() { compose --profile pulama exec -T "$1" node "$PULAMA_MAIN" status </dev/null 2>/dev/null | tr -d ' \t\r\n'; }
pulama_svc() {
  sv_a=$(svc_running pulama) || sv_a=""
  sv_b=$(svc_running pulama-b) || sv_b=""
  if [ -n "$sv_b" ] && [ -z "$sv_a" ]; then printf pulama-b; return 0; fi
  if [ -n "$sv_b" ] && [ -n "$sv_a" ]; then
    case "$(svc_status pulama-b)" in *'"fire":true'*) printf pulama-b; return 0 ;; esac
  fi
  printf pulama
}
other_svc() { if [ "$1" = pulama ]; then printf pulama-b; else printf pulama; fi; }
pulama_state() {
  p_id=$(compose --profile pulama ps -q --status running "$(pulama_svc)") || { printf unknown; return 0; }
  if [ -n "$p_id" ]; then printf running; else printf absent; fi
}

# THE PŪLAMA'S CODE AGAINST THE IMAGE THAT STANDS. `up` keeps a lit pūlama lit (--no-recreate), so after a `build` it runs
# the image it stood from. The pūlama runs the vessel's image, so the image id moves with every vessel build; what decides
# a re-stand is the pūlama's own code closure, the `lares.pulama.closure` label a build stamps. One reading serves the
# line `up` and `pulama status` print and the `rebuild` verb's choice:
#   absent         no pūlama runs
#   level          the pūlama runs the image that stands
#   closure-level  it runs an older image whose code closure matches the new one: it stays lit, no restand owed
#   moved          the closure moved, or either side carries none: `pulama restand`, then a light by hand
#   unread         a read failed: it names nothing and blocks nothing (rebuild refuses on it)
PULAMA_CLOSURE_FORMAT='{{ index .Config.Labels "lares.pulama.closure" }}'
closure_label() { # $1 = image|container, $2 = the reference; a label that reads no digest reads empty
  if [ "$1" = image ]; then c_out=$(docker image inspect --format "$PULAMA_CLOSURE_FORMAT" "$2" 2>/dev/null | tr -d '\r') || c_out=""
  else c_out=$(docker inspect --format "$PULAMA_CLOSURE_FORMAT" "$2" 2>/dev/null | tr -d '\r') || c_out=""; fi
  if printf '%s' "$c_out" | grep -Eq '^sha256:[0-9a-f]{64}$'; then printf '%s' "$c_out"; fi
}
pr_state=unread; pr_ran=""; pr_stands=""; pr_closure=""
pulama_reading() {
  pr_state=unread; pr_ran=""; pr_stands=""; pr_closure=""
  pr_id=$(compose --profile pulama ps -q --status running "$(pulama_svc)" 2>/dev/null) || return 0
  if [ -z "$pr_id" ]; then pr_state=absent; return 0; fi
  pr_ran=$(docker inspect --format '{{.Image}}' "$pr_id" 2>/dev/null) || pr_ran=""
  pr_stands=$(docker image inspect --format '{{.Id}}' "$IMAGE_REF" 2>/dev/null) || pr_stands=""
  pr_ran=$(printf '%s' "$pr_ran" | tr -d '\r'); pr_stands=$(printf '%s' "$pr_stands" | tr -d '\r')
  [ -n "$pr_ran" ] && [ -n "$pr_stands" ] || return 0
  if [ "$pr_ran" = "$pr_stands" ]; then pr_state=level; return 0; fi
  pr_closure=$(closure_label container "$pr_id")
  if [ -n "$pr_closure" ] && [ "$pr_closure" = "$(closure_label image "$IMAGE_REF")" ]; then pr_state=closure-level; else pr_state=moved; fi
}
# THE IMAGE LINE (road rank 4l, L6): wherever a pūlama runs, `up` and `pulama status` print one line naming its image
# beside the image the tag names and, where a vessel stands, the vessel's own.
vessel_clause() {
  v_id=$(compose ps -q --status running lares 2>/dev/null) || return 0
  [ -n "$v_id" ] || return 0
  v_img=$(docker inspect --format '{{.Image}}' "$v_id" 2>/dev/null) || return 0
  v_img=$(printf '%s' "$v_img" | tr -d '\r')
  [ -z "$v_img" ] || printf ' (the vessel runs %s)' "$v_img"
}
warn_pulama_skew() {
  [ -n "$PULAMA_MODE" ] || return 0
  pulama_reading
  case "$pr_state" in absent|unread) return 0 ;; esac
  pr_vessel=$(vessel_clause)
  case "$pr_state" in
    level) printf 'lares-container: the pūlama runs image %s, and %s stands at the same %s%s\n' "$pr_ran" "$IMAGE_REF" "$pr_stands" "$pr_vessel" >&2 ;;
    moved) printf 'lares-container: the pūlama runs image %s, and %s stands at %s%s; its code closure moved (or reads unlabeled), so it keeps the older code until `lares rite kukulu` re-stands it (`pulama restand`) and lights it on a terminal\n' "$pr_ran" "$IMAGE_REF" "$pr_stands" "$pr_vessel" >&2 ;;
    closure-level) printf 'lares-container: the pūlama runs image %s, and %s stands at %s%s; its code closure reads the same (%s), so it stands lit and owes no restand\n' "$pr_ran" "$IMAGE_REF" "$pr_stands" "$pr_vessel" "$(printf '%s' "$pr_closure" | cut -c1-19)" >&2 ;;
  esac
}

# THE VESSEL'S LOG OUTLIVES THE DOWN. A down removes the container, and its log leaves with it, so the down path saves
# the vessel's log to the house's run/vessel-last.log first, overwritten each down, and names the file. Where the vessel
# folds its log into records (`vessel-log-sink`: one JSON line per event change in its tmpfs /lar/run/vessel-live.log),
# the file takes the CLOSING SLICE: each event's last line, one per event, in the order each last changed. Where no live
# log reads, it takes the last VESSEL_LOG_LINES raw lines (stdout and stderr). A log that cannot be read is named and
# never blocks the down.
VESSEL_LOG_LINES=20000
# The closing slice of a live log on stdin: each (boot, key)'s last line, ordered by where it last stood.
closing_slice() {
  awk '{ if (match($0, /"key":"[^"]*"/)) { k = substr($0, RSTART, RLENGTH); b = ""; if (match($0, /"boot":"[^"]*"/)) b = substr($0, RSTART, RLENGTH); last[b k] = $0; pos[b k] = NR } }
       END { for (k in last) printf "%d\t%s\n", pos[k], last[k] }' | sort -n | cut -f2-
}
save_vessel_log() { # $1 = the running vessel's container id
  sv_id=$(printf '%s\n' "$1" | tr -d '\r' | sed -n '1p')
  sv_file="$HOUSE/run/vessel-last.log"
  mkdir -p -- "$HOUSE/run" 2>/dev/null || true
  if sv_live=$(docker exec "$sv_id" cat /lar/run/vessel-live.log 2>/dev/null) && [ -n "$sv_live" ] \
     && printf '%s\n' "$sv_live" | closing_slice > "$sv_file" && [ -s "$sv_file" ]; then
    printf "lares-container: the vessel's closing slice (%s event(s), one line each) rests at %s\n" "$(wc -l < "$sv_file" | tr -d ' ')" "$sv_file" >&2
  elif docker logs --tail "$VESSEL_LOG_LINES" "$sv_id" > "$sv_file" 2>&1; then
    printf "lares-container: the vessel's log (its last %s lines) rests at %s\n" "$VESSEL_LOG_LINES" "$sv_file" >&2
  else
    printf '%s\n' "lares-container: the vessel's log could not be read; the down goes on" >&2
  fi
}

# THE STOP'S OWN LINES JOIN THE SAVED LOG. The save above reads while the vessel still stands, so it ends before the
# stand-down speaks. Once the vessel stopped and before its container leaves, the lines from its last `graceful shutdown`
# line on (the flush spans, each `[sealed-rest]` stand-down row, `N save(s) leave unsealed`) append to that file as the
# engine printed them, and one line names their count. A stop that printed none appends nothing and says nothing; a log
# that cannot be read never blocks the removal.
STAND_DOWN_LINES=2000
keep_stand_down() { # $1 = the stopped vessel's container id
  sd_id=$(printf '%s\n' "$1" | tr -d '\r' | sed -n '1p')
  [ -n "$sd_id" ] || return 0
  sd_said=$(docker logs --tail "$STAND_DOWN_LINES" "$sd_id" 2>&1 | awk '/graceful shutdown/ { n = 0; on = 1 } on { buf[++n] = $0 } END { for (i = 1; i <= n; i++) print buf[i] }') || return 0
  [ -n "$sd_said" ] || return 0
  if printf '%s\n' "$sd_said" >> "$HOUSE/run/vessel-last.log" 2>/dev/null; then
    printf "lares-container: the stop's own lines (%s, from its graceful shutdown on) join the saved log\n" "$(printf '%s\n' "$sd_said" | wc -l | tr -d ' ')" >&2
  fi
  return 0
}

# THE DOWN PATH (`down`, and every act that must stop the vessel first): the keep while the vessel stands, the census,
# the refusal of a silent stop, the vessel's log; then the vessel alone stops where a pūlama runs or a raise stops it, or the
# whole project downs.
D_VESSEL_ONLY=""
down_vessel() { # $@ = compose-down options
  # A pūlama that reads unknown stops nothing: a full down would take a lit pūlama with it.
  d_pulama=$(pulama_state)
  [ "$d_pulama" != unknown ] || die "down refuses: docker compose ps failed for the pūlama, so whether the pūlama stands reads unknown; the vessel and the pūlama stand"
  # A ps that fails reads as UNKNOWN: whether a vessel stands, and what it holds, goes uncounted, so the same
  # refusal guards the stop.
  if ! down_id=$(compose ps -q --status running lares); then
    printf '%s\n' 'lares-container: down refuses: docker compose ps failed, so whether a vessel stands reads unknown' >&2
    refuse_unread_stop
  elif [ -n "$down_id" ]; then
    # UNDER THE RITE an owed keep waits for its landing: the down keeps nothing while the mark stands.
    if [ -n "$R_KEEP_LATER" ] && [ -e "$(keep_owed_mark)" ]; then
      KEEP_SAID="owed; it runs after the rite lands its halves"
      printf '%s\n' "lares-container: the keep a down left owed waits for the rite's landing; this down keeps nothing" >&2
    else keep_before_down; fi
    census_before_stop
    save_vessel_log "$down_id"
  else
    KEEP_SAID="no vessel stood, so no keep ran"
  fi
  # A RAISE STOPS THE VESSEL ALONE (forge-survives-raise): under the rite (`rebuild`), and in an `up` over a moved image, the
  # forge and whatever crafts inside it stand through; only the operator's own `down` takes the whole project down.
  if [ "$d_pulama" != running ] && { [ -n "$IN_REBUILD" ] || [ -n "$D_VESSEL_ONLY" ]; }; then
    printf '%s\n' 'lares-container: the raise stops the vessel alone; the forge stands' >&2
  fi
  if [ "$d_pulama" = running ] || [ -n "$IN_REBUILD" ] || [ -n "$D_VESSEL_ONLY" ]; then
    # The pūlama keeps the hearth lit through the rebuild: the vessel alone stops (with down's options) and leaves.
    compose stop "$@" lares && { keep_stand_down "${down_id:-}"; compose rm -f lares; drop_dead_reports; }
  else
    compose down --remove-orphans "$@" && drop_dead_reports
  fi
}

# THE VESSEL'S STOP ENDS EVERY EXEC IT HELD, so a standing report left in config/ then names a call that ended unread (a shim
# killed past its traps): its writer's fate decides, and the stop clears them.
drop_dead_reports() { [ -z "$HOUSE" ] || rm -f -- "$HOUSE"/config/standing-report.* 2>/dev/null; return 0; }

# A MOVED IMAGE NEVER RECREATES SILENTLY (road rank 4l, RD4). Compose recreates a vessel whose image moved, and a
# recreate drops whatever the vessel holds in memory. So `up`, and a lift, over a running vessel whose image differs from
# the image the tag names runs the down path first. A read that fails names no move (the act goes on as it did).
vessel_moved() {
  m_id=$(compose ps -q --status running lares 2>/dev/null) || return 1
  [ -n "$m_id" ] || return 1
  m_ran=$(docker inspect --format '{{.Image}}' "$m_id" 2>/dev/null) || m_ran=""
  m_stands=$(docker image inspect --format '{{.Id}}' "$IMAGE_REF" 2>/dev/null) || m_stands=""
  m_ran=$(printf '%s' "$m_ran" | tr -d '\r'); m_stands=$(printf '%s' "$m_stands" | tr -d '\r')
  [ -n "$m_ran" ] && [ -n "$m_stands" ] && [ "$m_ran" != "$m_stands" ]
}
down_if_moved() {
  vessel_moved || return 0
  printf 'lares-container: the vessel runs image %s, and %s stands at %s; the down path runs first (keep, census), never a silent recreate\n' "$m_ran" "$IMAGE_REF" "$m_stands" >&2
  D_VESSEL_ONLY=yes; down_vessel || die "the down path did not complete (above); the vessel stands on its older image"
}

# THE IMAGE BUILDS FROM A COMMIT (road rank 4l, RD2), never from the live tree. `git archive <rev>`, and each submodule's
# own archive at the commit the revision pins, unpack in a scratch folder under the house's cache (outside the checkout
# and outside every bind), and compose builds from there through the env file, an override naming that folder as the
# context and the revision as the label. So an untracked or uncommitted file never rides an image; a dirty tree builds
# from HEAD and names what it left out. A submodule whose checkout lacks the pinned commit is named and left out.
IMAGE_REF=$(value_of LARES_IMAGE); [ -n "$IMAGE_REF" ] || IMAGE_REF=lares-surface:local
FORGE_REF=$(value_of LARES_FORGE_IMAGE); [ -n "$FORGE_REF" ] || FORGE_REF=lares-forge:local
case "${IMAGE_REF##*/}" in *:*) IMAGE_REPO=${IMAGE_REF%:*} ;; *) IMAGE_REPO=$IMAGE_REF ;; esac
BUILT_REV=""

# THE OUTGOING IMAGE KEEPS A REVISION TAG (road rank 4l, RD3). Before a build moves the image tag, the image it held
# takes `<repo>:rev-<12 hex of its revision label>` (`rev-unlabeled-<12 hex of its id>` where it names no revision), so
# the house can step back by hand. After a build lands, the newest three revision tags stand and the rest untag, never a
# hand tag (a tag this shim did not write), an image a container runs, or the image the pūlama admitted last or last
# raised. A prune only untags: the pūlama's admission record of a pruned image stays in its state.
REV_TAGS_KEPT=3
tag_outgoing() {
  t_line=$(docker image inspect --format '{{.Id}}|{{ index .Config.Labels "org.opencontainers.image.revision" }}' "$IMAGE_REF" 2>/dev/null | tr -d '\r') || t_line=""
  [ -n "$t_line" ] || { printf 'lares-container: no image stands at %s yet, so no outgoing image takes a revision tag\n' "$IMAGE_REF" >&2; return 0; }
  t_id=${t_line%%|*}; t_rev=${t_line#*|}
  if printf '%s' "$t_rev" | grep -Eq '^[0-9a-f]{12,40}(-dirty)?$'; then
    t_tag="rev-$(printf '%s' "$t_rev" | cut -c1-12)"
    case "$t_rev" in *-dirty) t_tag="$t_tag-dirty" ;; esac
  else
    t_tag="rev-unlabeled-$(printf '%s' "${t_id#sha256:}" | cut -c1-12)"
  fi
  if docker tag "$IMAGE_REF" "$IMAGE_REPO:$t_tag"; then
    printf 'lares-container: the outgoing image keeps the tag %s:%s\n' "$IMAGE_REPO" "$t_tag" >&2
  else
    printf 'lares-container: the outgoing image could not take the tag %s:%s; the build goes on\n' "$IMAGE_REPO" "$t_tag" >&2
  fi
}
# The image the pūlama admitted last (its newest admission row, read from its state on the host) and the image it last
# raised (the host's report). Either may read empty.
pulama_admitted_last() {
  a_dir="$HOUSE/hearth/pulama/records"
  [ -d "$a_dir" ] || return 0
  # shellcheck disable=SC2012
  a_row=$(grep -l 'lares/pulama/admitted/' "$a_dir"/*.json 2>/dev/null | xargs -r ls -t 2>/dev/null | head -n 1) || a_row=""
  [ -n "$a_row" ] || return 0
  sed -n 's/.*image\\*"[[:space:]]*:[[:space:]]*\\*"\(sha256:[0-9a-f]\{64\}\).*/\1/p' "$a_row" 2>/dev/null | head -n 1
}
prune_rev_tags() {
  p_tags=$(docker image ls --format '{{.Tag}}' "$IMAGE_REPO" 2>/dev/null | tr -d '\r') || return 0
  p_admitted=$(pulama_admitted_last)
  p_raised=$(tr -d '\r\n' < "$HOUSE/hearth/pulama/image" 2>/dev/null) || p_raised=""
  p_rows=""
  for p_tag in $p_tags; do
    printf '%s' "$p_tag" | grep -Eq '^rev-([0-9a-f]{12}(-dirty)?|unlabeled-[0-9a-f]{1,12})$' || continue
    p_info=$(docker image inspect --format '{{.Created}} {{.Id}}' "$IMAGE_REPO:$p_tag" 2>/dev/null | tr -d '\r') || continue
    [ -n "$p_info" ] || continue
    p_rows="$p_rows$p_info $p_tag
"
  done
  [ -n "$p_rows" ] || return 0
  p_n=0
  printf '%s' "$p_rows" | LC_ALL=C sort -r | while read -r p_created p_id p_tag; do
    p_n=$((p_n + 1))
    [ "$p_n" -gt "$REV_TAGS_KEPT" ] || continue
    if [ -n "$p_admitted" ] && [ "$p_id" = "$p_admitted" ]; then printf 'lares-container: keeps %s:%s: the pūlama admitted it last\n' "$IMAGE_REPO" "$p_tag" >&2; continue; fi
    if [ -n "$p_raised" ] && [ "$p_id" = "$p_raised" ]; then printf 'lares-container: keeps %s:%s: the image the pūlama last raised\n' "$IMAGE_REPO" "$p_tag" >&2; continue; fi
    p_runs=$(docker ps -q --filter "ancestor=$p_id" 2>/dev/null) || p_runs="unknown"
    if [ -n "$p_runs" ]; then printf 'lares-container: keeps %s:%s: a container runs it\n' "$IMAGE_REPO" "$p_tag" >&2; continue; fi
    if docker rmi "$IMAGE_REPO:$p_tag" >/dev/null; then printf 'lares-container: pruned %s:%s (created %s)\n' "$IMAGE_REPO" "$p_tag" "$p_created" >&2
    else printf 'lares-container: %s:%s could not prune; it stands\n' "$IMAGE_REPO" "$p_tag" >&2; fi
  done
}
# THE FLOOR TAKES IMAGE BUILDS TOO (mandate/floor-gate-1, operator Q4; floor-in-the-wiki#4). An image build writes as much as
# a test battery (the box's docker held ~54G, 22G of it build cache, the night the VHD died), so the compose build asks the
# work floor like any heavy run: `lares floor run holder=image-build -- <compose build>` (the herm's one judge admits it by
# C: headroom and the load against the cores; the host gate meters C: and stops the build below the disk floor; a dark
# house runs it as a metered lone run). A build already inside a held run (a kūkulu under `lares floor run`) runs on:
# tools/floor-held.mjs reads the run's key off its ancestry. With no host node, or a host CLI not yet built (a cold clone's
# first build), no floor answers, so the image builds unpaced and the line says so. After each build the build CACHE
# prunes (`docker builder prune --all`): cache only, never an image, so the kept revision tags still back
# `lares rite kukulu rollback=` (the image before) and `rollback=<rev>`.
floor_run() { # the command, run under its place on the work floor; answers the command's own exit code
  if ! command -v node >/dev/null 2>&1; then
    printf '%s\n' 'lares-container: no host node reads the work floor here, so the image builds unpaced' >&2
    "$@"; return $?
  fi
  if node "$HERE/floor-held.mjs" >/dev/null 2>&1; then
    printf '%s\n' 'lares-container: the floor already stands held by this run; the image builds inside it' >&2
    "$@"; return $?
  fi
  fr_bin=${LARES_BIN:-$HERE/../packages/lares-cli/bin/lares.mjs}
  if [ -z "${LARES_BIN:-}" ] && [ ! -f "$HERE/../packages/lares-cli/dist/src/bin/lares.js" ]; then
    printf '%s\n' 'lares-container: the host CLI stands unbuilt (a cold clone), so no work floor answers; the image builds unpaced, and the next build asks the floor once `pnpm run build:host` lands' >&2
    "$@"; return $?
  fi
  printf '%s\n' 'lares-container: the image build asks the floor (lares floor run holder=image-build)' >&2
  node "$fr_bin" floor run holder=image-build -- "$@"
}
prune_build_cache() {
  if docker builder prune --all --force >/dev/null 2>&1; then printf 'lares-container: the build cache pruned (cache only; every image stands)\n' >&2
  else printf 'lares-container: the build cache could not prune; it stands\n' >&2; fi
}
build_image() { # $1 = the revision; the rest = compose-build args
  b_at=$1; shift
  [ -n "$GIT_REV" ] || die "build refuses: no git checkout answers at $SHIM_DIR, so the image's revision label would name no commit; build from a checkout"
  b_top=$(git -C "$SHIM_DIR" rev-parse --show-toplevel) || die "build refuses: no git checkout answers at $SHIM_DIR"
  b_rev=$(git -C "$b_top" rev-parse --verify --quiet "$b_at^{commit}") || die "build refuses: $b_at names no commit in $b_top; nothing built"
  b_short=$(printf '%s' "$b_rev" | cut -c1-12)
  b_left=$(git -C "$b_top" status --porcelain 2>/dev/null) || b_left=""
  if [ -n "$b_left" ]; then
    printf 'lares-container: the checkout holds %s uncommitted or untracked path(s); the image builds from %s and leaves them out:\n' "$(printf '%s\n' "$b_left" | wc -l | tr -d ' ')" "$b_short" >&2
    printf '%s\n' "$b_left" | head -n 20 | sed 's/^/  /' >&2
  fi
  mkdir -p -- "$HOUSE/cache" || die "cannot make $HOUSE/cache; nothing built"
  b_ctx=$(mktemp -d "$HOUSE/cache/build.XXXXXX") || die "cannot make a scratch folder under $HOUSE/cache; nothing built"
  b_ov="$HOUSE/cache/build-override.${b_ctx##*.}"
  case "$(realpath -m -- "$b_ctx")/" in "$(realpath -m -- "$b_top")/"*) rm -rf -- "$b_ctx"; die "build refuses: the house's cache ($HOUSE/cache) rests inside the checkout; name a LARES_HOUSE outside it" ;; esac
  case "$b_ctx" in *"'"*|*"
"*) rm -rf -- "$b_ctx"; die "build refuses a house path that holds a quote or a newline" ;; esac
  b_fail() { rm -rf -- "$b_ctx" "$b_ctx.tar" "$b_ov"; die "$1"; }
  git -C "$b_top" archive --format=tar -o "$b_ctx.tar" "$b_rev" && tar -xf "$b_ctx.tar" -C "$b_ctx" || b_fail "the archive of $b_short did not unpack; nothing built"
  rm -f -- "$b_ctx.tar"
  # Each submodule at the commit this revision pins (a gitlink: mode 160000), from its own checkout.
  b_mods=$(git -C "$b_top" ls-tree -r "$b_rev" | awk -F '\t' '$1 ~ / commit / { split($1, m, " "); print m[3] " " $2 }')
  if [ -n "$b_mods" ]; then
    while IFS=' ' read -r b_sha b_path; do
      [ -n "$b_sha" ] || continue
      if [ -e "$b_top/$b_path/.git" ] && git -C "$b_top/$b_path" cat-file -e "$b_sha^{commit}" 2>/dev/null; then
        mkdir -p -- "$b_ctx/$b_path"
        git -C "$b_top/$b_path" archive --format=tar -o "$b_ctx.tar" "$b_sha" && tar -xf "$b_ctx.tar" -C "$b_ctx/$b_path" || b_fail "the submodule $b_path at $(printf '%s' "$b_sha" | cut -c1-12) did not unpack; nothing built"
        rm -f -- "$b_ctx.tar"
      else
        printf 'lares-container: the submodule %s stands unchecked-out or lacks its pinned commit %s here, so the image builds without it\n' "$b_path" "$(printf '%s' "$b_sha" | cut -c1-12)" >&2
      fi
    done <<EOF
$b_mods
EOF
  fi
  # THE PŪLAMA'S CODE CLOSURE rides the image as a label (`lares.pulama.closure`): the pūlama runs the vessel's image, so a
  # build compares this digest, never the image id, to decide whether the standing pūlama must re-stand and re-light.
  b_closure=""
  if command -v node >/dev/null 2>&1; then b_closure=$(node "$HERE/pulama-closure.mjs" "$b_ctx" 2>/dev/null | tr -d '\r') || b_closure=""; fi
  if printf '%s' "$b_closure" | grep -Eq '^sha256:[0-9a-f]{64}$'; then
    printf "lares-container: the pūlama's code closure reads %s\n" "$(printf '%s' "$b_closure" | cut -c1-19)" >&2
  else
    b_closure=""
    printf '%s\n' 'lares-container: no pūlama code closure reads from this tree (no host node, or no pūlama entry), so the image carries none and a pūlama beside it reads as moved' >&2
  fi
  # THE FORGE'S OWN CLOSURE rides its image as a label (`lares.forge.closure`): Dockerfile.forge and the context inputs it reads
  # (tools/raise-plan.mjs). The forge reads no vessel image: it borrows the house's lares CLI tree at run time through the
  # read-only checkout bind (as it borrows the host's claude, codex and copilot), so a CLI change goes live there with no build and
  # no restart. The forge builds where its own closure moved, where its image carries none, or where no closure reads (no host
  # node, no tool), and otherwise its image keeps and its container stands through the raise.
  b_forge=forge; b_fclosure=""
  if command -v node >/dev/null 2>&1 && [ -f "$HERE/raise-plan.mjs" ]; then b_fclosure=$(node "$HERE/raise-plan.mjs" closure "$b_ctx" 2>/dev/null | tr -d '\r') || b_fclosure=""; fi
  if printf '%s' "$b_fclosure" | grep -Eq '^sha256:[0-9a-f]{64}$'; then
    b_fwas=$(docker image inspect --format '{{ index .Config.Labels "lares.forge.closure" }}' "$FORGE_REF" 2>/dev/null | tr -d '\r') || b_fwas=""
    if [ "$b_fwas" = "$b_fclosure" ]; then
      b_forge=""
      printf "lares-container: the forge's own closure stands unmoved (%s); its image keeps, and the forge stands through this raise\n" "$(printf '%s' "$b_fclosure" | cut -c1-19)" >&2
    else
      printf "lares-container: the forge's own closure moved (%s -> %s); the forge builds too\n" "$(printf '%s' "${b_fwas:-none}" | cut -c1-19)" "$(printf '%s' "$b_fclosure" | cut -c1-19)" >&2
    fi
  else
    b_fclosure=""
    printf '%s\n' "lares-container: no forge closure reads from this tree (no host node, or no Dockerfile.forge input), so the forge builds beside the vessel" >&2
  fi
  printf "services:\n  lares:\n    build:\n      context: '%s'\n      args:\n        GIT_REV: '%s'\n        PULAMA_CLOSURE: '%s'\n  forge:\n    build:\n      context: '%s'\n      args:\n        FORGE_CLOSURE: '%s'\n" "$b_ctx" "$b_rev" "$b_closure" "$b_ctx" "$b_fclosure" > "$b_ov"
  GIT_REV=$b_rev; export GIT_REV
  tag_outgoing
  printf 'lares-container: building the vessel image (every package) from commit %s\n' "$b_short" >&2
  if [ -n "$ENV_ARGS" ]; then b_envf=$ENV_FILE; else b_envf=/dev/null; fi
  if floor_run docker compose --env-file "$b_envf" -f "$COMPOSE_FILE_PATH" -f "$b_ov" build "$@" lares $b_forge; then b_rc=0; else b_rc=$?; fi
  prune_build_cache
  rm -rf -- "$b_ctx" "$b_ov"
  [ "$b_rc" -eq 0 ] || die "the build failed (above); $IMAGE_REF stands as it stood"
  BUILT_REV=$b_rev
  prune_rev_tags
  printf 'lares-container: the vessel image stands rebuilt from %s (revision %s); `up` stands it\n' "$b_short" "$b_rev" >&2
  build_host "$b_top" "$b_rev"
}

# THE HOST BUILDS FROM THE SAME REVISION. The host's own `lares` runs this checkout's build, so an image built from the
# commit the checkout stands at takes the host CLI with it (`pnpm run build:host`): one verb keeps the two in step. A
# checkout standing elsewhere (a `--at` of another commit) keeps its own build, and the line names both revisions.
build_host() { # $1 = the checkout's top, $2 = the revision the image carries
  h_head=$(git -C "$1" rev-parse HEAD 2>/dev/null) || h_head=""
  h_short=$(printf '%s' "$2" | cut -c1-12)
  if [ "$h_head" != "$2" ]; then
    printf 'lares-container: the checkout stands at %s and the image carries %s, so the host CLI keeps its own build; build from the checkout'"'"'s commit to bring both into step\n' "$(printf '%s' "$h_head" | cut -c1-12)" "$h_short" >&2
    return 0
  fi
  printf 'lares-container: the host CLI builds from %s, the revision the image carries\n' "$h_short" >&2
  pnpm --dir "$1" run --silent build:host >&2 || die "the host CLI build failed (above); the image stands built from $h_short, and the host keeps its prior build"
}

# THE STAND (`up`, and the rebuild's stand): the moved-image down path, the pūlama, the vessel healthy, the revision and
# image lines, then the unlock or the hint. Inside a rebuild under a pūlama the unlock waits for the admit.
REBUILDING=""
up_forge_alone() { # reads up_verb's workspace_files; the forge's binds match the full up's, so its config hash reads the same
  if [ -n "$workspace_files" ]; then
    override=$(mktemp)
    printf 'services:\n  forge:\n    volumes:%s\n' "$workspace_files" > "$override"
    fa_svcs=$(raise_services "$override") || return 2
  else
    fa_svcs=$(raise_services "") || return 2
  fi
  case " $fa_svcs " in
    *" forge "*) ;;
    *) printf '%s\n' 'lares-container: up forge: the plan above names no forge to raise; nothing raised, and the vessel stands untouched' >&2; return 0 ;;
  esac
  printf '%s\n' 'lares-container: up forge: the forge raises alone; the vessel stands untouched' >&2
  if [ -n "$override" ]; then
    if [ -n "$ENV_ARGS" ]; then docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE_PATH" -f "$override" up -d --wait --no-deps forge
    else docker compose --env-file /dev/null -f "$COMPOSE_FILE_PATH" -f "$override" up -d --wait --no-deps forge; fi
  else
    compose up -d --wait --no-deps forge
  fi
}
# THE FORGE FINISHES ALONE (vulcan-benches#13, KUKULU TAKES THREE CYCLES): `up forge` raises the forge by the same plan and binds
# and touches no vessel: no down path, no keeper, no unlock. A raise that held the forge for its live bodies names this act, so
# the forge finishes once they hum and the whole rite never runs again for it. Where bodies still work, it holds again and says so.
FORGE_ALONE=""
up_verb() {
  ensure_house
  override=""; n=0; files=""; workspace_files=""; workspace_names=" "
  trap '[ -z "$override" ] || rm -f "$override"' EXIT
  while [ "$#" -gt 0 ]; do
    case "$1" in
      forge) FORGE_ALONE=yes; shift ;;
      --capture)
        [ "$#" -ge 2 ] || die "--capture wants a directory"
        dir=$(CDPATH= cd -- "$2" 2>/dev/null && pwd -P) || die "--capture: $2 is no directory"
        case "$dir" in
          /|/home|"$(CDPATH= cd -- "${HOME:-/nonexistent}" 2>/dev/null && pwd -P)") die "--capture refuses $dir — name a session root inside it, never a home directory whole" ;;
        esac
        [ ! -S "$dir" ] || die "--capture refuses $dir — it is a socket, not a session root"
        # The path rides the override as a single-quoted YAML scalar (a quote doubles, nothing else escapes), with
        # each dollar sign doubled so compose reads it as a literal and interpolates nothing.
        case "$dir" in *"
"*) die "--capture refuses a path that holds a newline" ;; esac
        yaml_dir=$(printf '%s' "$dir" | sed -e "s/'/''/g" -e 's/\$/$$/g')
        n=$((n + 1))
        files="$files
      - type: bind
        source: '$yaml_dir'
        target: /capture/$n
        read_only: true"
        shift 2 ;;
      --workspace)
        [ "$#" -ge 2 ] || die "--workspace wants <name>=<dir>"
        workspace_bind "$2"
        shift 2 ;;
      *) die "unknown option $1 for up" ;;
    esac
  done
  configured=$(value_of LARES_WORKSPACES)
  if [ -n "$configured" ]; then
    old_ifs=$IFS; IFS=';'
    for pair in $configured; do IFS=$old_ifs; [ -z "$pair" ] || workspace_bind "$pair"; IFS=';'; done
    IFS=$old_ifs
  fi
  if [ -n "$FORGE_ALONE" ]; then
    [ -z "$files" ] || die "up forge takes no --capture: a capture binds the vessel, which this act leaves standing"
    up_forge_alone; return $?
  fi
  down_if_moved
  stand_pulama
  # THE BOOT ORDER (steps 2 and 3), outside a rebuild or a hoʻāla, which walk their own: the keeper lights by the cheapest living
  # answer BEFORE the vessel composes, and where no vessel stands yet, the image the tag names stands admitted, or the tag steps
  # back to the admitted one, or the stand stops before a vessel starts and names the admit.
  if [ -z "$REBUILDING" ] && [ -n "$PULAMA_MODE" ]; then
    keeper_light || printf 'lares-container: the keeper stays dark: %s; the vessel stands at the locked floor until it lights\n' "$KL_WHY" >&2
    if ! running_vessel; then
      admitted_image_or_name || die "up stops before a vessel starts: $IA_WHY (nothing started)"
      [ -z "$IA_STEPPED" ] || stand_pulama
    fi
  fi
  if [ -n "$files$workspace_files" ]; then
    override=$(mktemp)
    printf 'services:\n  lares:\n    volumes:%s%s\n' "$files" "$workspace_files" > "$override"
    if [ -n "$workspace_files" ]; then printf '  forge:\n    volumes:%s\n' "$workspace_files" >> "$override"; fi
    up_svcs=$(raise_services "$override") || { rm -f "$override"; exit 2; }
    # shellcheck disable=SC2086
    if [ -n "$ENV_ARGS" ]; then
      docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE_PATH" -f "$override" up -d --wait $up_svcs
    else
      docker compose --env-file /dev/null -f "$COMPOSE_FILE_PATH" -f "$override" up -d --wait $up_svcs
    fi
    up_rc=$?
  else
    up_svcs=$(raise_services "") || exit 2
    # shellcheck disable=SC2086
    if compose up -d --wait $up_svcs; then up_rc=0; else up_rc=$?; fi
  fi
  if [ "$up_rc" -ne 0 ]; then printf '%s\n' 'lares-container: the vessel did not become ready — check tools/lares-container.sh logs; if it already runs, run up again' >&2; exit "$up_rc"; fi
  warn_image_revision
  warn_pulama_skew
  if [ -n "$REBUILDING" ] && [ -n "$PULAMA_MODE" ]; then return 0; fi
  unlock_or_name
}

pulama_restand() {
  # THE PŪLAMA RE-STANDS ON THE IMAGE THAT STANDS. `up` never recreates a lit pūlama, so after a `build` this verb
  # does: with no vessel standing (down first), it locks a running pūlama (every session drops, every key zero-fills),
  # then recreates it on the current image. It stands unlit: `up` on a terminal lights it by the operator's route and
  # admits the image under the same proof (the boot order's `keeper_light`). It reads no route and types none.
  restand_vessel=$(compose ps -q --status running lares) || die "pulama restand refuses: docker compose ps failed, so whether a vessel stands reads unknown; nothing recreated"
  [ -z "$restand_vessel" ] || die "pulama restand refuses while the lares vessel stands; run \`tools/lares-container.sh down\` first (nothing recreated)"
  restand_state=$(pulama_state)
  [ "$restand_state" != unknown ] || die "pulama restand refuses: docker compose ps failed for the pūlama, so whether it stands reads unknown; nothing recreated"
  ensure_house
  restand_svc=$(pulama_svc)
  if [ "$restand_state" = running ]; then
    compose --profile pulama exec -T "$restand_svc" node "$PULAMA_MAIN" lock </dev/null || die "the pūlama refused the lock; nothing recreated"
  fi
  # A SUCCESSOR LEFT STANDING (a handoff that stopped) goes down first: the struck fire relights ONE keeper.
  restand_other=$(other_svc "$restand_svc")
  restand_left=$(compose --profile pulama ps -q --status running "$restand_other" 2>/dev/null) || restand_left=""
  [ -z "$restand_left" ] || compose --profile pulama stop "$restand_other" >/dev/null || die "the successor keeper ($restand_other) did not stop; nothing recreated"
  compose --profile pulama up -d --force-recreate "$restand_svc" || die "the pūlama did not stand on the current image"
  restand_image=$(value_of LARES_IMAGE); [ -n "$restand_image" ] || restand_image=lares-surface:local
  restand_digest=$(docker image inspect --format '{{.Id}}' "$restand_image" 2>/dev/null) || restand_digest=""
  restand_digest=$(printf '%s' "$restand_digest" | tr -d '\r')
  if [ -n "$IN_REBUILD" ]; then printf 'lares-container: the pūlama stands unlit on %s\n' "${restand_digest:-$restand_image}" >&2
  else printf 'lares-container: the pūlama stands unlit on %s; `tools/lares-container.sh up` on a terminal lights it by your route and admits the image under the same proof (`lares rite kukulu` on a terminal walks all of it)\n' "${restand_digest:-$restand_image}" >&2; fi
}

# THE RESTAND (road rank 4l, L7, folded under `lares rite kukulu`, the one human verb that calls it): `rebuild` raises the
# house onto the image of one revision. It reads where the house stands on every run and walks only what remains, so a run
# that stopped (a refused census, a light not yet typed, no terminal) picks up from wherever the house stands; no file
# remembers a half-done run.
#   1  the image of the revision (HEAD, `--at <rev>`, or `--prior`: the newest kept image before the one the tag holds):
#      the tag holds it already; else a kept `<repo>:rev-<12 hex>` tag does, and it takes the tag (no build); else a build
#      from the commit. `--image` stops here and prints ONE JSON line on stdout naming where the house stands (the rite's
#      reading: the revision, the image, the vessel, the pūlama, lit, admitted, a kūkulu offer)
#   2  under a pūlama: a light is owed where none runs, where its code closure moved, or where it stands unlit; an admit
#      where a new vessel rises on an image the pūlama has not admitted and no kūkulu offer carries. With no terminal, a
#      light or an admit owed stops HERE, before anything moves, and names the hand act
#   3  the down path (keep, census) where the vessel runs another image or the pūlama re-stands; a vessel already on the
#      image stays standing
#   4  the pūlama re-stands where its code moved, then lights ATTACHED on this terminal: the pūlama reads the route
#   5  up on the image; under a pūlama its admit, attached, where owed (a vessel left standing at the floor on an image
#      neither admitted nor offered, as a Ctrl+C at the admit leaves it, owes it too), then the vessel's unlock (detached)
#      and the face last worn; a keep that refused before the down runs now where the new census reads clean
#   6  one closing line: the revision, the worn face, the keep
# It never switches a branch, never moves the checkout, and never reads or types a route.
IN_REBUILD=""
worn_now() { # the face the census frame names worn, or nothing
  run_census json=true >/dev/null 2>&1 || true
  printf '%s\n' "$census_out" | sed -n 's/.*"worn"[[:space:]]*:[[:space:]]*\([0-9][0-9]*\).*/\1/p' | head -n 1
}
label_of() { # $1 = an image reference; the revision its label names, or nothing
  docker image inspect --format '{{ index .Config.Labels "org.opencontainers.image.revision" }}' "$1" 2>/dev/null | LC_ALL=C sed -e 's/[[:cntrl:]]//g'
}
image_id() { docker image inspect --format '{{.Id}}' "$IMAGE_REF" 2>/dev/null | tr -d '\r'; }
# THE PRIOR IMAGE: the newest kept `rev-<12 hex>` tag whose image the tag does not hold now, read by its revision label.
prior_revision() {
  pv_cur=$(image_id) || pv_cur=""
  pv_tags=$(docker image ls --format '{{.Tag}}' "$IMAGE_REPO" 2>/dev/null | tr -d '\r') || return 0
  pv_rows=""
  for pv_tag in $pv_tags; do
    printf '%s' "$pv_tag" | grep -Eq '^rev-[0-9a-f]{12}$' || continue
    pv_info=$(docker image inspect --format '{{.Created}} {{.Id}}' "$IMAGE_REPO:$pv_tag" 2>/dev/null | tr -d '\r') || continue
    [ -n "$pv_info" ] && [ "${pv_info#* }" != "$pv_cur" ] || continue
    pv_rows="$pv_rows$pv_info $pv_tag
"
  done
  [ -n "$pv_rows" ] || return 0
  pv_best=$(printf '%s' "$pv_rows" | LC_ALL=C sort -r | head -n 1)
  label_of "$IMAGE_REPO:${pv_best##* }"
}
R_REV=""; R_HOW=""
resolve_image() { # $1 = a revision, or nothing for the prior image
  [ -n "$GIT_REV" ] || die "rebuild refuses: no git checkout answers at $SHIM_DIR, so no revision names the image; run it from a checkout"
  ri_top=$(git -C "$SHIM_DIR" rev-parse --show-toplevel) || die "rebuild refuses: no git checkout answers at $SHIM_DIR"
  if [ -z "$1" ]; then
    R_REV=$(prior_revision)
    printf '%s' "$R_REV" | grep -Eq '^[0-9a-f]{40}$' || die "rebuild --prior finds no kept image before the one $IMAGE_REF holds (a kept image carries the tag $IMAGE_REPO:rev-<12 hex> and its revision label); nothing moved"
  else
    R_REV=$(git -C "$ri_top" rev-parse --verify --quiet "$1^{commit}") || die "rebuild refuses: $1 names no commit in $ri_top; nothing moved"
  fi
  ri_short=$(printf '%s' "$R_REV" | cut -c1-12)
  if [ "$(label_of "$IMAGE_REF")" = "$R_REV" ]; then
    R_HOW=stood
    printf 'lares-container: %s holds the image of %s already; no build\n' "$IMAGE_REF" "$ri_short"
    return 0
  fi
  ri_kept="$IMAGE_REPO:rev-$ri_short"
  if [ "$(label_of "$ri_kept")" = "$R_REV" ]; then
    tag_outgoing
    docker tag "$ri_kept" "$IMAGE_REF" || die "the kept image $ri_kept could not take the tag $IMAGE_REF; it stands as it stood"
    R_HOW=kept
    printf 'lares-container: %s now holds the kept image %s; no build\n' "$IMAGE_REF" "$ri_kept"
    return 0
  fi
  [ -n "$1" ] || die "rebuild --prior: the kept tag $ri_kept no longer holds revision $ri_short; nothing moved"
  build_image "$R_REV"
  R_HOW=built
}
# THE PŪLAMA'S OWN STATUS (`pulama-main.js status`, read detached): whether it stands lit, and whether the admitted set it
# reads under its key names the image and no tombstone ends it. An unlit pūlama lists no admission; a status that never
# answers leaves both unread.
ps_lit=""; ps_admitted=""; ps_vest=""; ps_struck=""; ps_successor=""; ps_stale=""; ps_lei=""; ps_hoala=""; ps_remain=""
pulama_status_read() { # $1 = the image digest
  ps_lit=""; ps_admitted=""; ps_vest=""; ps_struck=""; ps_successor=""; ps_stale=""; ps_closure=""; ps_lei=""; ps_hoala=""; ps_remain=""
  ps_flat=$(compose --profile pulama exec -T "$(pulama_svc)" node "$PULAMA_MAIN" status </dev/null 2>/dev/null | tr -d ' \t\r\n') || return 0
  # THE KEEPER TALLY: the live successor's successor closure where it can vest, whether the struck fire is due, and any live successor.
  ps_vest=$(printf '%s' "$ps_flat" | sed -n 's/.*"vestReady":"\(sha256:[0-9a-f]\{64\}\)".*/\1/p')
  ps_successor=$(printf '%s' "$ps_flat" | sed -n 's/.*"successor":"\(sha256:[0-9a-f]\{64\}\)".*/\1/p')
  ps_closure=$(printf '%s' "$ps_flat" | sed -n 's/.*"closure":"\(sha256:[0-9a-f]\{64\}\)".*/\1/p')
  # A STALE live successor (`staleSuccessor`: a self-successor, or one a keeper of another closure rested) binds nothing current: the
  # lei's commit supersedes it, so the lei reading treats it as none (the pūlama decides by closures and rows, never a clock).
  case "$ps_flat" in *'"staleSuccessor":true'*) ps_stale=$(printf '%s' "$ps_flat" | sed -n 's/.*"staleSuccessorWhy":"\([a-z-]*\)".*/\1/p'); ps_stale=${ps_stale:-stale} ;; esac
  case "$ps_flat" in *'"struckDue":true'*) ps_struck=yes ;; esac
  # THE LINKS LEFT before the struck fire (`remain`): the reading carries it, and a vested raise says it.
  ps_remain=$(printf '%s' "$ps_flat" | sed -n 's/.*"remain":\([0-9][0-9]*\).*/\1/p')
  # THE KEEPER LEI: a return could spend (the keeper's own bounds; the host adds its testimony at the spend).
  case "$ps_flat" in *'"leiReady":true'*) ps_lei=yes ;; esac
  # THE HOʻĀLA LEI: the returns it holds left (a count the keeper names lit or unlit); empty where none stands or none remains.
  ps_hoala=$(printf '%s' "$ps_flat" | sed -n 's/.*"hoala":{[^}]*"left":\([0-9][0-9]*\).*/\1/p')
  [ "$ps_hoala" != 0 ] || ps_hoala=""
  case "$ps_flat" in *'"lit":true'*) ps_lit=yes ;; *'"lit":false'*) ps_lit=no; return 0 ;; *) return 0 ;; esac
  ps_list=$(printf '%s' "$ps_flat" | sed -n 's/.*"admitted":\[\([^]]*\)\].*/\1/p')
  ps_ended=$(printf '%s' "$ps_flat" | sed -n 's/.*"ended":\[\([^]]*\)\].*/\1/p')
  ps_admitted=no
  case "$ps_list" in *"\"$1\""*) case "$ps_ended" in *"\"$1\""*) ;; *) ps_admitted=yes ;; esac ;; esac
}
# A kūkulu offer the standing vessel rested (config/kukulu-offer.json) whose vouch names the image: the next vessel offers
# it once, and the pūlama lends on it with no admit.
# It reads the vouch's own `image` field, never a digest that merely begins another.
offer_carries() { [ -n "$1" ] && [ -f "$HOUSE/config/kukulu-offer.json" ] && grep -qF -- "\"image\":\"$1\"" "$HOUSE/config/kukulu-offer.json"; }
# AN OFFER OUTLIVES NO IMAGE: a resting offer whose vouches name no image the tag holds owns nothing for the next vessel (the pūlama
# reads it as no offer), so the stage and the raise set it down by name before any vessel carries it.
offer_drop_stale() {
  od_file="$HOUSE/config/kukulu-offer.json"
  [ -f "$od_file" ] || return 0
  od_image=$(image_id) || od_image=""
  [ -n "$od_image" ] || return 0
  ! offer_carries "$od_image" || return 0
  rm -f -- "$od_file" || return 0
  printf 'lares-container: the kūkulu offer that rested vouches for another image than %s holds (%s); it owned nothing for the next vessel, and it goes\n' "$IMAGE_REF" "$od_image" >&2
}
# Does a vessel run the image the tag names? vo_running reads yes wherever a vessel runs at all.
vo_running=""
vessel_on_image() {
  vo_running=""
  vo_id=$(compose ps -q --status running lares 2>/dev/null) || return 1
  [ -n "$vo_id" ] || return 1
  vo_running=yes
  vo_ran=$(docker inspect --format '{{.Image}}' "$vo_id" 2>/dev/null | tr -d '\r') || return 1
  vo_stands=$(image_id) || return 1
  [ -n "$vo_ran" ] && [ "$vo_ran" = "$vo_stands" ]
}
print_reading() {
  rd_image=$(image_id) || rd_image=""
  if vessel_on_image; then rd_current=true; else rd_current=false; fi
  if [ -n "$vo_running" ]; then rd_vessel=standing; else rd_vessel=down; fi
  rd_pulama=off; rd_lit=null; rd_admitted=null; rd_keeper=""
  if [ -n "$PULAMA_MODE" ]; then
    pulama_reading; rd_pulama=$pr_state
    case "$pr_state" in
      absent|unread) ;;
      *) pulama_status_read "$rd_image"
         case "$ps_lit" in yes) rd_lit=true ;; no) rd_lit=false ;; esac
         case "$ps_admitted" in yes) rd_admitted=true ;; no) rd_admitted=false ;; esac
         if [ "$pr_state" = moved ]; then
           if [ -n "$ps_struck" ]; then rd_keeper=',"keeper":"struck-due"'
           elif [ -n "$ps_vest" ] && [ "$ps_vest" = "$(closure_label image "$IMAGE_REF")" ]; then rd_keeper=',"keeper":"vests"'
           elif [ -n "$ps_lei" ] && [ "$ps_lit" = yes ] && { [ -z "$ps_successor" ] || [ -n "$ps_stale" ]; }; then rd_keeper=',"keeper":"lei"'; fi
         fi ;;
    esac
  fi
  # An offer that rests names when it rested (its file's time, UTC), so a resumed rite names the begin it picks up.
  rd_at=""
  if offer_carries "$rd_image"; then
    rd_offer=true
    rd_when=$(date -u -r "$HOUSE/config/kukulu-offer.json" +%Y-%m-%dT%H:%M:%SZ 2>/dev/null) || rd_when=""
    if printf '%s' "$rd_when" | grep -Eq '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$'; then rd_at=",\"offerAt\":\"$rd_when\""; fi
  else rd_offer=false; fi
  # A HOʻĀLA LEI WITH A RETURN LEFT rides the reading (`"hoala":true`): the rite then asks no hand for a light or an admit it covers.
  rd_hoala=""; [ -z "${ps_hoala:-}" ] || rd_hoala=',"hoala":true'
  rd_remain=""; [ -z "${ps_remain:-}" ] || rd_remain=",\"remain\":$ps_remain"
  printf '{"op":"rebuild-image","revision":"%s","image":"%s","how":"%s","vessel":"%s","current":%s,"pulama":"%s","lit":%s,"admitted":%s,"offer":%s%s%s%s%s}\n' \
    "$R_REV" "$rd_image" "$R_HOW" "$rd_vessel" "$rd_current" "$rd_pulama" "$rd_lit" "$rd_admitted" "$rd_offer" "$rd_keeper" "$rd_at" "$rd_hoala" "$rd_remain"
}
# THE KUKULU LEI on a branch, read in the standing vessel as the rite's leiStands reads it, printed as one word: `yes` (a return
# left), `returns-spent`, or the cause it stands not (`absent`, ...); nothing where the vessel answers no reading.
kukulu_lei_word() { # $1 = the branch
  compose exec -T lares node "$CLI" lei show rite=kukulu branch="$1" json=true </dev/null 2>/dev/null | node -e '
      let s = ""; process.stdin.on("data", (d) => { s += d; }).on("end", () => {
        let o; try { o = JSON.parse(s.trim().split("\n").at(-1) ?? "").data; } catch { return; }
        if (!o || typeof o !== "object") return;
        const read = (Array.isArray(o.faces) ? o.faces.map((f) => f.lei) : [o.lei]).filter((l) => typeof l === "object" && l !== null);
        if (read.length === 0) return;
        if (read.some((l) => l.standing === true && Number(l.returnsLeft ?? 0) > 0)) { process.stdout.write("yes"); return; }
        const causes = read.map((l) => (l.standing === true ? "returns-spent" : typeof l.refusal === "string" ? l.refusal : null));
        if (causes.every((c) => c === null)) return;
        process.stdout.write(causes.find((c) => c !== null && c !== "absent") ?? "absent");
      });' 2>/dev/null || true
}
# THE KUKULU LEI WHERE IT RESTS, with no vessel to ask: the pūlama's own records on the host (`hearth/pulama/records`) hold each lei
# strung through its hand door, each return spent and each unstringing; tools/pulama-lei-read.mjs prints the same word
# `kukulu_lei_word` does. A vessel whose main thread spins answers no reading, and the build that would cure it asks that reading.
kukulu_lei_word_at_rest() { # $1 = the branch
  command -v node >/dev/null 2>&1 || return 0
  [ -f "$HERE/pulama-lei-read.mjs" ] || return 0
  node "$HERE/pulama-lei-read.mjs" "$HOUSE/hearth/pulama/records" kukulu "$1" 2>/dev/null | tr -d '\r' || true
}
# THE RESTAND SPENDS THE LEI (course ai-restand-spends-lei): an AI seat on this shim's own host chain (`host_chain_kind` reads
# `ai`) runs up, down, vessel stand, vessel stop and build only under a standing kukulu lei on the checkout's branch with a
# return left, read as the rite reads it; one standing lei among the vessel's faces licenses. A hand (chain reads `hand`) passes
# untouched. The rite's own steps (`rebuild`, `keeper-stand`, `keep-owed`) never come through here. The vessel's own reading wins
# where it answers; where it answers nothing (no vessel stands, or its main thread spins) the lei reads where it rests, off the
# pūlama's records (`kukulu_lei_word_at_rest`), so a hung vessel never blocks the build that cures it. Where neither reads, the
# refusal says so and names the read to take again.
ai_restand_gate() { # $1 = the verb as typed
  [ "$HOST_CHAIN" = ai ] || return 0
  ag_top=$(git -C "$SHIM_DIR" rev-parse --show-toplevel 2>/dev/null) || ag_top=""
  ag_branch=""
  if [ -n "$ag_top" ]; then ag_branch=$(git -C "$ag_top" rev-parse --abbrev-ref HEAD 2>/dev/null) || ag_branch=""; fi
  case "$ag_branch" in
    ''|HEAD) die "$1 refused to an AI seat: the checkout stands on no branch, so no kukulu lei reads for it; a hand runs \`$1\` at their own terminal (nothing ran)" ;;
  esac
  ag_id=$(compose ps -q --status running lares 2>/dev/null) || ag_id=""
  ag_id=$(printf '%s\n' "$ag_id" | tr -d '\r' | sed -n '1p')
  ag_lei=""
  if [ -n "$ag_id" ]; then ag_lei=$(kukulu_lei_word "$ag_branch") || ag_lei=""; fi
  if [ "$ag_lei" = yes ]; then return 0; fi
  if [ -z "$ag_lei" ]; then
    ag_lei=$(kukulu_lei_word_at_rest "$ag_branch") || ag_lei=""
    if [ "$ag_lei" = yes ]; then
      printf 'lares-container: the vessel answered no reading of the kukulu lei on %s; it reads at rest in the pūlama'"'"'s records, with a return left, and licenses %s\n' "$ag_branch" "$1" >&2
      return 0
    fi
  fi
  case "$ag_lei" in
    # NO VESSEL AND NO ROW AT REST: the lei reads nowhere.
    '') if [ -z "$ag_id" ]; then
          # shellcheck disable=SC2016
          die "$1 refused to an AI seat: no kukulu lei licenses it, because the lei reads nowhere while no vessel stands and the pūlama's records at rest hold none; a hand runs \`$1\` at their own terminal (nothing ran)"
        fi
        # A LEI UNREAD NAMES ITS READ, never a string: the vessel held the read behind another act, and a lei may stand there whole.
        die "$1 refused to an AI seat: the kukulu lei on $ag_branch answered no reading, so nothing licenses it yet; read it with \`lares lei show rite=kukulu branch=$ag_branch\`, then run \`$1\` again (nothing ran)" ;;
    returns-spent) ag_why="the kukulu lei on $ag_branch stands with no return left" ;;
    *) ag_why="no standing kukulu lei on $ag_branch ($ag_lei)" ;;
  esac
  # shellcheck disable=SC2016
  die "$1 refused to an AI seat: $ag_why; a hand strings one: lares lei kui rite=kukulu branch=$ag_branch returns=<n> all=true (nothing ran)"
}
# THE KŪKULU READING (course pulama-unblur): before any rite, one line says whether the next `lares rite kukulu` runs alone or
# needs a hand, read off the sync the rite reads first, the closure of the head it would build (tools/pulama-closure.mjs over a
# fresh archive of it) against the running pūlama's label, the pūlama's own status (lit, struckDue, vestReady, leiReady, successor),
# the kukulu lei on the checkout's branch (`lei show` in the standing vessel), the image the vessel runs and the image of the head
# where one stands already (its admission, a resting offer). The verdict walks the gates the rite
# walks with no terminal (packages/lares-cli/src/rite-kukulu.ts `kukuluHand`); one table welds the two (lares-container.test.mjs).
kukulu_reading() {
  kr_top=$(git -C "$SHIM_DIR" rev-parse --show-toplevel 2>/dev/null) || kr_top=""
  kr_head=""; kr_branch=""; kr_mine=""
  if [ -n "$kr_top" ]; then
    kr_head=$(git -C "$kr_top" rev-parse HEAD 2>/dev/null) || kr_head=""
    kr_branch=$(git -C "$kr_top" rev-parse --abbrev-ref HEAD 2>/dev/null) || kr_branch=""
  fi
  # THE SYNC READS FIRST, as the rite's fast-forward reads it (rite-kukulu.ts `syncPlan`, over the last fetch: no fetch here): a
  # detached head, a diverged branch, or a tracked edit behind the upstream stops the rite before any image; a clean branch behind
  # its upstream fast-forwards, so the reading reads the upstream's head.
  kr_suffix=""; kr_stop=""
  if [ "$kr_branch" = HEAD ]; then kr_stop='the checkout stands detached'
  elif [ -n "$kr_branch" ]; then
    kr_up=$(git -C "$kr_top" rev-parse --abbrev-ref --symbolic-full-name '@{upstream}' 2>/dev/null) || kr_up=""
    if [ -n "$kr_up" ]; then
      kr_counts=$(git -C "$kr_top" rev-list --left-right --count 'HEAD...@{upstream}' 2>/dev/null) || kr_counts="0 0"
      kr_ahead=$(printf '%s' "$kr_counts" | awk '{print $1+0}'); kr_behind=$(printf '%s' "$kr_counts" | awk '{print $2+0}')
      kr_dirty=$(git -C "$kr_top" status --porcelain --untracked-files=no --ignore-submodules=all 2>/dev/null) || kr_dirty=""
      if [ "$kr_behind" -gt 0 ]; then
        if [ "$kr_ahead" -gt 0 ]; then kr_stop="the checkout and $kr_up diverged; the rite stops at the sync"
        elif [ -n "$kr_dirty" ]; then kr_stop="the tree holds changes behind $kr_up; the rite stops at the sync"
        else
          kr_head=$(git -C "$kr_top" rev-parse '@{upstream}' 2>/dev/null) || kr_head=""
          kr_suffix=" (after the fast-forward to $kr_up)"
        fi
      fi
    fi
  fi
  if [ -n "$kr_stop" ]; then
    printf 'lares-container: kūkulu at %s: needs your hand: %s\n' "$(printf '%s' "${kr_head:-no-head}" | cut -c1-12)" "$kr_stop" >&2
    return 0
  fi
  kr_paths=""
  for kr_p in packages pnpm-workspace.yaml tsconfig.base.json pnpm-lock.yaml; do
    [ -z "$kr_head" ] || ! git -C "$kr_top" cat-file -e "$kr_head:$kr_p" 2>/dev/null || kr_paths="$kr_paths $kr_p"
  done
  if [ -n "$kr_paths" ] && command -v node >/dev/null 2>&1 && kr_ctx=$(mktemp -d); then
    # shellcheck disable=SC2086
    if git -C "$kr_top" archive --format=tar "$kr_head" -- $kr_paths 2>/dev/null | tar -xf - -C "$kr_ctx" 2>/dev/null; then
      kr_mine=$(node "$HERE/pulama-closure.mjs" "$kr_ctx" 2>/dev/null | tr -d '\r') || kr_mine=""
    fi
    rm -rf -- "$kr_ctx"
  fi
  printf '%s' "$kr_mine" | grep -Eq '^sha256:[0-9a-f]{64}$' || kr_mine=""
  kr_at=$(printf '%s' "${kr_head:-no-head}" | cut -c1-12)
  if [ -z "$kr_mine" ]; then
    printf "lares-container: kūkulu at %s: reads unknown: the checkout's pūlama closure reads nowhere (no host node, no checkout, or no pūlama entry)\n" "$kr_at" >&2
    return 0
  fi
  # THE PŪLAMA AGAINST THE CHECKOUT: absent, level (the same closure), moved (another, or none labelled), unread.
  kr_pulama=unread; kr_ran=""; kr_lit=""; kr_keeper=""
  if kr_id=$(compose --profile pulama ps -q --status running "$(pulama_svc)" 2>/dev/null); then
    if [ -z "$kr_id" ]; then kr_pulama=absent
    else
      kr_ran=$(closure_label container "$kr_id")
      if [ -n "$kr_ran" ] && [ "$kr_ran" = "$kr_mine" ]; then kr_pulama=level; else kr_pulama=moved; fi
    fi
  fi
  # THE VESSEL: whether one stands, and whether it already runs the image of the checkout's head (its revision label).
  kr_vessel=down; kr_current=false; kr_image=""
  kr_vid=$(compose ps -q --status running lares 2>/dev/null) || kr_vid=""
  kr_vid=$(printf '%s\n' "$kr_vid" | tr -d '\r' | sed -n '1p')
  if [ -n "$kr_vid" ]; then
    kr_vessel=standing
    kr_image=$(docker inspect --format '{{.Image}}' "$kr_vid" 2>/dev/null | tr -d '\r') || kr_image=""
    if [ -n "$kr_image" ] && [ "$(label_of "$kr_image")" = "$kr_head" ]; then kr_current=true; fi
  fi
  # THE IMAGE OF THE HEAD, wherever one stands already: the tag's (the image the rite's stage stands with no build), else a kept
  # image `rev-<head12>` carrying the head's revision label (the one resolve_image re-tags with no build), else the one the vessel
  # runs. Its admission and a resting offer read as the rite reads them; an image yet to build carries neither.
  kr_himg=""
  kr_tag=$(image_id) || kr_tag=""
  kr_kept="$IMAGE_REPO:rev-$(printf '%s' "$kr_head" | cut -c1-12)"
  if [ -n "$kr_tag" ] && [ "$(label_of "$IMAGE_REF")" = "$kr_head" ]; then kr_himg=$kr_tag
  elif [ -n "$kr_head" ] && [ "$(label_of "$kr_kept")" = "$kr_head" ]; then
    kr_himg=$(docker image inspect --format '{{.Id}}' "$kr_kept" 2>/dev/null | tr -d '\r') || kr_himg=""
  elif [ "$kr_current" = true ]; then kr_himg=$kr_image; fi
  kr_admitted=false; kr_offer=false
  if [ -n "$kr_himg" ] && offer_carries "$kr_himg"; then kr_offer=true; fi
  case "$kr_pulama" in
    absent|unread) ;;
    *) pulama_status_read "$kr_himg"
       kr_lit=$ps_lit
       if [ -n "$kr_himg" ] && [ "$ps_admitted" = yes ]; then kr_admitted=true; fi
       if [ "$kr_pulama" = moved ]; then
         if [ -n "$ps_struck" ]; then kr_keeper=struck-due
         elif [ -n "$ps_vest" ] && [ "$ps_vest" = "$kr_mine" ]; then kr_keeper=vests
         elif [ -n "$ps_lei" ] && [ "$ps_lit" = yes ] && { [ -z "$ps_successor" ] || [ -n "$ps_stale" ]; }; then kr_keeper=lei; fi
       fi ;;
  esac
  # THE KUKULU LEI on the checkout's branch, as the rite's leiStands reads it: yes (a return left), or the cause it stands not.
  kr_lei=""
  if [ "$kr_vessel" = standing ] && [ -n "$kr_branch" ]; then kr_lei=$(kukulu_lei_word "$kr_branch") || kr_lei=""; fi
  # THE VERDICT, gate by gate as the rite walks them with no terminal (rite-kukulu.ts `kukuluHand`).
  kr_lei_ok=""; kr_lei_gone=""
  case "$kr_lei" in yes) kr_lei_ok=yes ;; ''|returns-spent) ;; *) kr_lei_gone=yes ;; esac
  # shellcheck disable=SC2016
  kr_lei_unread='reads unknown: the kukulu lei answered no reading (read it with `lares lei show rite=kukulu`)'
  kr_offered=$kr_keeper; kr_by_lei=""
  if [ "$kr_pulama" = moved ] && [ "$kr_keeper" = lei ] && [ "$kr_lit" = yes ] && [ -n "$kr_lei_ok" ]; then kr_by_lei=yes; kr_keeper=vests
  elif [ "$kr_keeper" = lei ] || { [ "$kr_keeper" = vests ] && [ -n "$kr_lei_gone" ]; }; then kr_keeper=""; fi
  if [ "$kr_pulama" = unread ] || { [ "$kr_pulama" = level ] && [ -z "$kr_lit" ]; }; then
    # shellcheck disable=SC2016
    kr_say='reads unknown: whether the pūlama stands lit, or what it runs (read it with `lares pulama status`)'
  elif [ "$kr_pulama" = absent ]; then kr_say='needs your hand: no pūlama runs'
  elif [ "$kr_lit" = no ]; then kr_say='needs your hand: the pūlama stands unlit'
  elif [ "$kr_pulama" = moved ] && ! { [ "$kr_keeper" = vests ] && [ "$kr_lit" = yes ]; }; then
    # A lei that answered no read decides the keeper lei's path where the pūlama offers one; elsewhere the light stays owed.
    if [ "$kr_keeper" = struck-due ]; then kr_say='needs your hand: closure moved; struck due'
    elif [ "$kr_offered" = lei ] && [ -z "$kr_lei" ] && [ "$kr_vessel" = standing ] && [ "$kr_lit" = yes ]; then kr_say=$kr_lei_unread
    elif [ -z "$kr_lei" ] && [ "$kr_vessel" = down ]; then kr_say='needs your hand: closure moved; no vessel stands to read the kukulu lei'
    elif [ "$kr_offered" = lei ] && [ "$kr_lei" = returns-spent ]; then kr_say="needs your hand: closure moved; the kukulu lei's returns lie spent"
    elif [ -n "$kr_lei_ok" ] || [ -z "$kr_lei" ]; then kr_say='needs your hand: closure moved; keeper lei path off'
    else kr_say='needs your hand: closure moved; no standing kukulu lei'; fi
  elif [ "$kr_current" = true ] && [ "$kr_pulama" != moved ]; then kr_say='runs alone'
  elif [ "$kr_vessel" = standing ] && [ "$kr_lei" = returns-spent ]; then kr_say="needs your hand: the kukulu lei's returns lie spent"
  elif ! { [ "$kr_vessel" = standing ] && [ -n "$kr_lei_ok" ]; } && [ "$kr_admitted" != true ] && [ "$kr_offer" != true ]; then
    if [ "$kr_vessel" = down ]; then kr_say="needs your hand: no vessel stands to begin the rite (the pūlama's admit of the new image reads your route)"
    elif [ -z "$kr_lei" ]; then kr_say=$kr_lei_unread
    else kr_say="needs your hand: no standing kukulu lei (the pūlama's admit of the new image reads your route)"; fi
  elif [ -n "$kr_by_lei" ]; then kr_say='keeper vests under the standing lei'
  elif [ "$kr_pulama" = moved ] && [ "$kr_keeper" = vests ]; then kr_say='keeper vests under your successor'
  else kr_say='runs alone'; fi
  kr_say="$kr_say$kr_suffix"
  printf 'lares-container: kūkulu at %s: %s · closure %s · pūlama %s\n' "$kr_at" "$kr_say" "$(printf '%s' "$kr_mine" | cut -c1-19)" "$(if [ -n "$kr_ran" ]; then printf '%s' "$kr_ran" | cut -c1-19; else printf none; fi)" >&2
}
HAND_LINE='your hand: lares rite kukulu on a terminal'
# THE KEEP AFTER THE RAISE: a keep a down left owed (`run/keep-owed`, this run's or an earlier one's) runs again once the new
# vessel's census reads clean, so a restand never skips the keep silently; a census that still names items defers it by name.
# Under the rite (`rebuild --keep-after-landing`) the raise names it owed, and the rite runs `keep-owed` after its landing.
R_KEEP_LATER=""
keep_after_raise() {
  [ -e "$(keep_owed_mark)" ] || return 0
  if run_census && printf '%s\n' "$census_out" | grep -q '^census: clean'; then
    printf '%s\n' "lares-container: the keep before the down did not complete; the new vessel's census reads clean, so the keep runs now" >&2
    keep_before_down
    if [ "$KEEP_SAID" = "kept (rite keep if-due=true)" ]; then KEEP_SAID="kept after the raise (rite keep if-due=true)"; fi
  else
    # shellcheck disable=SC2016
    KEEP_SAID='deferred: the census after the raise still names what rests nowhere yet; `lares rite keep` keeps once it reads clean'
  fi
}
# THE HANDED FIRE (the keeper tally) rides a live rite. Before the vessel's offer, the rite stands a successor in the other keeper
# service (`keeper-stand`): the host reports the image and the closure its container's label reads, and the successor offers a
# one-handoff key, which the rite's vouches then name. Here, inside the raise (`rebuild --keeper-to <key>`), the lit keeper vests to
# that key: the frame carries the rite's offer (`kukulu-offer.json`), the vest begins the rite itself (one lei return), and the
# successor opens the slot and lands the pair. A refusal or a red pair stops the successor, leaves the lit fire burning and the
# vessel as it stood, and names the cure that runs from there. The slot crosses this pipe once, sealed to the successor's key.
KV_OLD=""; KV_NEW=""; R_KEEPER_TO=""
keeper_reading() { printf '%s' "$1" | tr -d ' \t\r\n' | sed -n 's/.*"reading":"\([a-z-]*\)".*/\1/p'; }
# THE SUCCESSOR THE KUKULU LEI LICENSES, PANI (internal: `lares rite kukulu` calls `pulama name-successor --lei <rev> <branch>`, never a person at a
# terminal, and no help names it; no route; operator ruling 2026-11-24:
# the keeper lei keeps no count of its own, it rides the kukulu lei the rite read standing on the branch with returns left, and
# the vest's live rite spends that lei's return). The host's guards before the keeper rests the commit:
# The revision reads reachable from origin/develop or origin/main as fetched (the rite's own fetch), the checkout's tracked tree
# clean, its closure D′ off two fresh archives the same, the built image's closure label equal to D′, each lit face of one device
# (a count read nowhere reads one). The LOCAL bench verdict resting over that very tree and the CI push run, where gh answers (read
# with `gh … --jq`, no jq on host), ride beside it as annotation and never block (ruling 2026-11-25-web2-annotates); the rite runs
# no suite. Then the keeper checks its own bounds
# (no fork, no hand commit, no vested commit unlanded, the last pair par, struck-due false) and
# rests the same commit `name-successor` rests, naming the license. These guards bind against accident: a host can send the commit
# itself, so the real gate stands at host access plus a standing kukulu lei.
keeper_commit_lei() { # $1 = the revision, $2 = the branch whose kukulu lei licenses it
  kl_cure='or name the successor by hand on a terminal: lares pulama name-successor'
  printf '%s' "$2" | grep -Eq '^[A-Za-z0-9._/-]+$' || die "pulama name-successor --lei: \"$2\" names no branch (keeper-lei-testimony-malformed); no successor named: run lares rite kukulu again, $kl_cure"
  command -v node >/dev/null 2>&1 || die "pulama name-successor --lei reads the closure with the host's node, and none answers here; no successor named: install node on the host, $kl_cure"
  kl_top=$(git -C "$SHIM_DIR" rev-parse --show-toplevel) || die "pulama name-successor --lei reads a revision from a checkout, and none answers at $SHIM_DIR; no successor named: $kl_cure"
  kl_rev=$(git -C "$kl_top" rev-parse --verify --quiet "$1^{commit}") || die "pulama name-successor --lei: $1 names no commit; no successor named: lares rite kukulu names the revision it raised, $kl_cure"
  kl_tree=$(git -C "$kl_top" rev-parse "$kl_rev^{tree}") || die "pulama name-successor --lei: the tree of $kl_rev reads nowhere; no successor named: $kl_cure"
  kl_reach=""
  for kl_ref in refs/remotes/origin/develop refs/remotes/origin/main; do
    git -C "$kl_top" rev-parse --verify --quiet "$kl_ref" >/dev/null || continue
    if git -C "$kl_top" merge-base --is-ancestor "$kl_rev" "$kl_ref"; then kl_reach=${kl_ref#refs/remotes/}; break; fi
  done
  [ -n "$kl_reach" ] || die "pulama name-successor --lei: $kl_rev reads reachable from neither origin/develop nor origin/main as fetched (keeper-lei-unreachable), so the kukulu lei licenses no commit on it; land it through the merge gate, then lares rite kukulu again, $kl_cure"
  [ -z "$(git -C "$kl_top" status --porcelain --untracked-files=no)" ] || die "pulama name-successor --lei: the checkout carries uncommitted tracked changes (keeper-lei-tree-dirty); commit or drop them (git -C $kl_top status), then lares rite kukulu again, $kl_cure"
  kl_closure() {
    ensure_house; mkdir -p -- "$HOUSE/cache" || return 1
    kl_ctx=$(mktemp -d "$HOUSE/cache/keeper.XXXXXX") || return 1
    git -C "$kl_top" archive --format=tar "$kl_rev" | tar -xf - -C "$kl_ctx" && node "$HERE/pulama-closure.mjs" "$kl_ctx" | tr -d '\r'
    kl_rc=$?; rm -rf -- "$kl_ctx"; return "$kl_rc"
  }
  kl_d=$(kl_closure) || kl_d=""
  printf '%s' "$kl_d" | grep -Eq '^sha256:[0-9a-f]{64}$' || die "pulama name-successor --lei: no pūlama closure reads from a clean archive of $kl_rev; no successor named: $kl_cure"
  kl_again=$(kl_closure) || kl_again=""
  [ "$kl_again" = "$kl_d" ] || die "pulama name-successor --lei: the fresh-archive re-check reads ${kl_again:-no closure}, not $kl_d (keeper-lei-recheck-differs); no successor named: $kl_cure"
  kl_label=$(closure_label image "$IMAGE_REF")
  [ "$kl_label" = "$kl_d" ] || die "pulama name-successor --lei: the built image's closure label reads ${kl_label:-nothing}, and the archive of $kl_rev reads $kl_d (keeper-lei-image-differs); no successor named: rebuild the image from that revision with lares rite kukulu, $kl_cure"
  # ONE DEVICE PER LIT FACE: the standing vessel reads each lit face's signed admission fold, as the routed commit's count does. A count
  # read nowhere (the vessel locked or down, exactly when the rite heals it) reads one device and says so; a count above one refuses.
  kl_most=""; kl_unread=""
  if run_census json=true >/dev/null 2>&1; then
    kl_lit=$(printf '%s\n' "$census_out" | tr -d ' \t\r\n' | sed -n 's/.*"facesLit":\[\([0-9,]*\)\].*/\1/p' | tr ',' ' ')
    [ -n "$kl_lit" ] || kl_unread=yes
    for kl_face in $kl_lit; do
      kl_n=$(compose exec -T lares node "$CLI" intent show face="$kl_face" json=true </dev/null 2>/dev/null | tr -d ' \t\r\n' | sed -n 's/.*"devices":\([0-9][0-9]*\).*/\1/p')
      if [ -z "$kl_n" ]; then kl_unread=yes; elif [ -z "$kl_most" ] || [ "$kl_n" -gt "$kl_most" ]; then kl_most=$kl_n; fi
    done
  else kl_unread=yes; fi
  if [ -z "$kl_most" ] || { [ -n "$kl_unread" ] && [ "$kl_most" -le 1 ]; }; then
    [ -z "$kl_unread" ] || printf '%s\n' 'lares-container: name-successor --lei: the vessel read no device count for every lit face; the commit reads one device (unknown, annotated here)' >&2
    kl_most=1
  fi
  [ "$kl_most" -eq 1 ] || die "pulama name-successor --lei: a lit face holds $kl_most devices (keeper-lei-cosign-owed), and a keeper lei hands the fire for one-device faces alone; no successor named: name the successor by hand on a terminal, which asks the co-sign: lares pulama name-successor"
  # THE LOCAL WITNESS READS, NEVER RUNS (ruling 2026-11-25-web2-annotates: web2 annotates, never decides). A bench verdict resting
  # under the house's cache over the exact revision and tree the image carries (`node tools/bench-gate.mjs --verdict`, run on the
  # floor beforehand) rides WHOLE to the keeper, which hashes those bytes itself and seals the hash into its signed commit. A verdict
  # missing, red, or over another tree rides as its reading, and the raise goes on: the live raise judges. The rite runs no suite.
  kl_bench="$HOUSE/cache/bench/$kl_rev.json"
  kl_verdict=$(node -e 'const fs=require("fs"),c=require("crypto");const[f,rev,tree]=process.argv.slice(1);let b;try{b=fs.readFileSync(f,"utf8")}catch{console.log("unread");process.exit(0)}let v;try{v=JSON.parse(b)}catch{console.log("unread");process.exit(0)}if(!v||v.kind!=="lares-bench-verdict"||JSON.stringify(v)!==b){console.log("unread");process.exit(0)}if(v.rev!==rev||v.tree!==tree){console.log("differs");process.exit(0)}if(v.code!==0||!/^BENCH GATE GREEN/.test(String(v.line))){console.log("red");process.exit(0)}console.log("green sha256:"+c.createHash("sha256").update(b).digest("hex"))' "$kl_bench" "$kl_rev" "$kl_tree" 2>/dev/null | tr -d '\r')
  kl_bench_line=$(node -e 'try{process.stdout.write(String(JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).line))}catch{}' "$kl_bench" 2>/dev/null | tr -d '\r\n')
  kl_bench_doc=$(node -e 'try{const b=require("fs").readFileSync(process.argv[1],"utf8");JSON.parse(b);process.stdout.write(b)}catch{process.stdout.write("null")}' "$kl_bench" 2>/dev/null) || kl_bench_doc=null
  [ -n "$kl_bench_doc" ] || kl_bench_doc=null
  case "$kl_verdict" in
    green\ sha256:*) kl_bench_hash=${kl_verdict#green }; kl_bench_said="the bench verdict $kl_bench_hash green"
      printf 'lares-container: name-successor --lei: bench verdict %s green over %s: %s\n' "$kl_bench_hash" "$kl_rev" "$kl_bench_line" >&2 ;;
    red) kl_bench_said="the bench verdict red (annotated)"
      printf 'lares-container: name-successor --lei: the bench verdict over %s reads %s (keeper-lei-bench-red); an annotation, never a gate: the live raise judges\n' "$kl_rev" "${kl_bench_line:-red}" >&2 ;;
    differs) kl_bench_said="the bench verdict over another tree (annotated)"
      printf 'lares-container: name-successor --lei: the bench verdict at %s names another revision or tree than %s (keeper-lei-bench-differs); an annotation, never a gate: the live raise judges\n' "$kl_bench" "$kl_rev" >&2 ;;
    *) kl_bench_said="no bench verdict (annotated)"
      printf 'lares-container: name-successor --lei: no bench verdict rests over %s at %s (keeper-lei-bench-unread); an annotation, never a gate: the live raise judges (the floor writes one: lares floor run -- node tools/bench-gate.mjs --verdict %s)\n' "$kl_rev" "$kl_bench" "$kl_bench" >&2 ;;
  esac
  # CI DEMOTES TO ANNOTATION: where gh answers, its conclusion rides beside the vest (a red one prints loudly); a gh absent or a
  # GitHub unreachable reads `unread`, and neither blocks.
  kl_ci=""
  if command -v gh >/dev/null 2>&1; then
    kl_ci=$(cd "$kl_top" && timeout 20 gh run list --commit "$kl_rev" --workflow CI --event push --limit 1 --json databaseId,status,conclusion --jq '.[0] | "\(.databaseId):\(.status):\(.conclusion)"' </dev/null 2>/dev/null | tr -d '\r') || kl_ci=""
  fi
  printf '%s' "$kl_ci" | grep -Eq '^[0-9]+:[a-z_]+:[a-z_]*$' || kl_ci=unread
  case "$kl_ci" in
    unread) printf 'lares-container: name-successor --lei: the CI push run on %s reads unread (no gh, or GitHub unreachable); an annotation, never a gate\n' "$kl_rev" >&2 ;;
    *:completed:success) printf 'lares-container: name-successor --lei: the CI push run on %s reads %s; an annotation, never a gate\n' "$kl_rev" "$kl_ci" >&2 ;;
    *:completed:*) printf 'lares-container: name-successor --lei: !!! CI RED !!! the CI push run on %s reads %s; the local verdict decides and the vest carries this beside it (an annotation, never a gate): read it with gh run view %s\n' "$kl_rev" "$kl_ci" "${kl_ci%%:*}" >&2 ;;
    *) printf 'lares-container: name-successor --lei: the CI push run on %s reads %s (not done); an annotation, never a gate\n' "$kl_rev" "$kl_ci" >&2 ;;
  esac
  printf 'lares-container: name-successor --lei: %s reads reachable from %s, clean, closure %s twice, the image labelled the same, %s, every lit face of one device; the keeper rests the commit the kukulu lei of %s licenses\n' "$kl_rev" "$kl_reach" "$kl_d" "$kl_bench_said" "$2" >&2
  kl_frame=$(printf '{"next":"%s","branch":"%s","rev":"%s","tree":"%s","recheck":"same","image":"%s","bench":%s,"ci":"%s","devices":%s}' "$kl_d" "$2" "$kl_rev" "$kl_tree" "$kl_label" "$kl_bench_doc" "$kl_ci" "$kl_most")
  compose --profile pulama exec -T "$(pulama_svc)" node "$PULAMA_MAIN" name-successor-lei "$kl_frame" </dev/null
}
# STAND THE SUCCESSOR (`keeper-stand`, the rite's step before its offer): one JSON line on stdout, {"to","closure","svc"}.
keeper_stand() {
  ks_old=$(pulama_svc); ks_new=$(other_svc "$ks_old")
  ks_fail() { compose --profile pulama stop "$ks_new" >/dev/null 2>&1 || true; die "keeper-stand: $1; the successor stopped and the old fire burns on: \`lares rite kukulu\` on a terminal relights struck"; }
  ensure_house
  compose --profile pulama up -d --force-recreate "$ks_new" >&2 || ks_fail "the successor keeper ($ks_new) did not stand"
  ks_id=$(svc_running "$ks_new") || ks_id=""
  ks_closure=$(closure_label container "$ks_id")
  [ -n "$ks_closure" ] || ks_fail "the successor's container carries no pūlama closure label"
  ks_digest=$(image_id) || ks_digest=""
  [ -n "$ks_digest" ] || ks_fail "the image the successor serves reads no digest"
  compose --profile pulama exec -T "$ks_new" node "$PULAMA_MAIN" image "$ks_digest" </dev/null >/dev/null || ks_fail "the successor refused the image report"
  compose --profile pulama exec -T "$ks_new" node "$PULAMA_MAIN" closure "$ks_closure" </dev/null >/dev/null || ks_fail "the successor refused its closure report"
  ks_offer=$(compose --profile pulama exec -T "$ks_new" node "$PULAMA_MAIN" keeper-offer </dev/null) || ks_fail "the successor offered no key ($(keeper_reading "$ks_offer"))"
  ks_to=$(printf '%s' "$ks_offer" | tr -d ' \t\r\n' | sed -n 's/.*"to":"\([0-9a-f]\{64\}\)".*/\1/p')
  [ -n "$ks_to" ] || ks_fail "the successor's offer named no key"
  printf '{"op":"keeper-stand","to":"%s","closure":"%s","svc":"%s"}\n' "$ks_to" "$ks_closure" "$ks_new"
}
keeper_vest() {
  KV_OLD=$(pulama_svc); KV_NEW=$(other_svc "$KV_OLD")
  command -v node >/dev/null 2>&1 || die "the keeper handoff reads the vest's answer with the host's node, and none answers here; nothing moved: \`lares rite kukulu\` on a terminal relights struck"
  kv_fail() {
    compose --profile pulama stop "$KV_NEW" >/dev/null 2>&1 || true
    die "$1; the successor stopped and the old fire still burns, the vessel as it stood. The cure that runs from here: \`lares rite kukulu\` on a terminal (the struck fire: one keeper relit by passphrase)"
  }
  printf 'lares-container: rebuild: a successor names this closure and the rite carries the move, so the living fire passes to the successor (%s) with no route\n' "$KV_NEW" >&2
  kv_id=$(svc_running "$KV_NEW") || kv_id=""
  [ -n "$kv_id" ] || kv_fail "no successor stands in $KV_NEW (the rite stands one before its offer)"
  kv_closure=$(closure_label container "$kv_id")
  [ -n "$kv_closure" ] || kv_fail "the successor's container carries no pūlama closure label"
  kv_file="$HOUSE/config/kukulu-offer.json"
  [ -f "$kv_file" ] || kv_fail "no kūkulu offer rests ($kv_file), so no live rite carries the vest"
  kv_frame=$(KV_TO="$R_KEEPER_TO" KV_CLOSURE="$kv_closure" node -e 'const fs=require("fs");process.stdout.write(JSON.stringify({to:process.env.KV_TO,closure:process.env.KV_CLOSURE,offer:JSON.parse(fs.readFileSync(process.argv[1],"utf8"))}))' "$kv_file") || kv_fail "the kūkulu offer reads as no JSON"
  kv_vest=$(compose --profile pulama exec -T "$KV_OLD" node "$PULAMA_MAIN" keeper-vest "$kv_frame" </dev/null) || kv_fail "the lit keeper refused the vest ($(keeper_reading "$kv_vest"))"
  kv_slot=$(printf '%s' "$kv_vest" | node -e 'let s="";process.stdin.on("data",(d)=>s+=d).on("end",()=>{const a=JSON.parse(s);if(!a.slot)process.exit(1);process.stdout.write(JSON.stringify({slot:a.slot}))})') || kv_fail "the vest's answer carried no slot"
  kv_land=$(compose --profile pulama exec -T "$KV_NEW" node "$PULAMA_MAIN" keeper-receive "$kv_slot" </dev/null) || kv_fail "the successor read the keeper pair red ($(keeper_reading "$kv_land")) and locked; the old keeper passes the fire and writes nothing"
  # EVERY VESTED HANDOFF SAYS THE LINKS LEFT before the struck fire (the successor's answer names it).
  kv_remain=$(printf '%s' "$kv_land" | node -e 'let s="";process.stdin.on("data",(d)=>s+=d).on("end",()=>{try{const a=JSON.parse(s);if(typeof a.line==="string")process.stdout.write(a.line)}catch{}})') || kv_remain=""
  printf 'lares-container: rebuild: the keeper pair reads par; the successor (%s) stands lit by vest, and asked no route%s\n' "$KV_NEW" "${kv_remain:+; $kv_remain}" >&2
}
# After the down (the fire-holder still served the vessel's keep and census): the fire-holder locks and stops, then the successor
# claims the vessel socket. Two keepers never both hold it: the claim refuses while the fire-holder still answers.
keeper_take_fire() {
  compose --profile pulama exec -T "$KV_OLD" node "$PULAMA_MAIN" lock </dev/null >/dev/null || die "the old keeper ($KV_OLD) refused its lock; the successor stands lit beside it: \`lares rite kukulu\` again finishes the handoff"
  compose --profile pulama stop "$KV_OLD" >/dev/null || die "the old keeper ($KV_OLD) did not stop; \`lares rite kukulu\` again finishes the handoff"
  compose --profile pulama exec -T "$KV_NEW" node "$PULAMA_MAIN" take-fire </dev/null >/dev/null || die "the successor ($KV_NEW) could not take the vessel socket; \`lares rite kukulu\` again takes it once the old keeper lets go"
  printf 'lares-container: rebuild: the living fire passed to %s; it holds the vessel socket\n' "$KV_NEW" >&2
}
# THE HANDOFF SETTLES ON EVERY RUN: two keepers standing (a handoff a crash or a Ctrl+C cut short) finish where the successor
# stands lit and the fire-holder passes it (lock and stop the fire-holder, the successor takes the fire), and unwind otherwise (the
# successor stops), unless this run carries the move the rite stood the successor for. One keeper lit and holding no socket (the
# old one stopped, the take never ran) takes the fire. So no state leaves the house with no keeper holding the fire.
keeper_settle() {
  [ -n "$PULAMA_MODE" ] || return 0
  se_a=$(svc_running pulama) || se_a=""
  se_b=$(svc_running pulama-b) || se_b=""
  if [ -n "$se_a" ] && [ -n "$se_b" ]; then
    se_fa=$(svc_status pulama); se_fb=$(svc_status pulama-b)
    case "$se_fb" in *'"fire":true'*) se_hold=pulama-b; se_hs=$se_fb; se_other=pulama; se_os=$se_fa ;; *) se_hold=pulama; se_hs=$se_fa; se_other=pulama-b; se_os=$se_fb ;; esac
    se_olit=""; se_pass=""
    case "$se_os" in *'"lit":true'*) se_olit=yes ;; esac
    case "$se_hs" in *'"passing":true'*) se_pass=yes ;; esac
    # THE LIT, PAR-LANDED SUCCESSOR WINS (blind read F5): a fire-holder that restarted stands unlit and lost its passing with it, so a
    # successor standing lit whose landing reads par takes the fire rather than stopping for the unlit keeper.
    se_hlit=""; case "$se_hs" in *'"lit":true'*) se_hlit=yes ;; esac
    se_opar=""; case "$se_os" in *'"last":"par"'*) se_opar=yes ;; esac
    if [ -n "$se_olit" ] && [ -z "$se_hlit" ] && [ -n "$se_opar" ]; then
      printf 'lares-container: two keepers stand, the fire-holder (%s) stands unlit, and %s stands lit and landed par; %s takes the fire\n' "$se_hold" "$se_other" "$se_other" >&2
      KV_OLD=$se_hold; KV_NEW=$se_other; keeper_take_fire
      return 0
    fi
    if [ -n "$se_olit" ] && [ -n "$se_pass" ]; then
      printf 'lares-container: two keepers stand and the handoff was cut short after the vest; it finishes: %s takes the fire from %s\n' "$se_other" "$se_hold" >&2
      KV_OLD=$se_hold; KV_NEW=$se_other; keeper_take_fire
      return 0
    fi
    # A SUCCESSOR THE RITE STOOD FOR THIS RUN'S MOVE waits unlit for its vest; any other second keeper stops.
    if [ -z "$se_olit" ] && [ -n "$R_KEEPER_TO" ]; then return 0; fi
    printf 'lares-container: two keepers stand and no vest passed the fire; the successor (%s) stops and %s keeps it\n' "$se_other" "$se_hold" >&2
    compose --profile pulama stop "$se_other" >/dev/null || die "the successor keeper ($se_other) did not stop; \`lares pulama down\`, then \`lares rite kukulu\` on a terminal"
    return 0
  fi
  se_one=""; [ -n "$se_a" ] && se_one=pulama; [ -n "$se_b" ] && se_one=pulama-b
  [ -n "$se_one" ] || return 0
  se_st=$(svc_status "$se_one")
  case "$se_st" in
    *'"lit":true'*'"fire":false'*|*'"fire":false'*'"lit":true'*)
      printf 'lares-container: %s stands lit and holds no vessel socket (a handoff stopped before the take); it takes the fire\n' "$se_one" >&2
      compose --profile pulama exec -T "$se_one" node "$PULAMA_MAIN" take-fire </dev/null >/dev/null || die "the keeper ($se_one) could not take the vessel socket; \`lares pulama status\` names who holds it" ;;
  esac
}
# THE HOʻĀLA LEI SPENDS ONE RETURN (`pulama-hoala`): the keeper that stands unlit after a restart opens the slot the hand's
# stringing left at rest, under the device key its own volume holds, and stands lit with no route and no terminal. The host
# reports the keeper's closure first (the lei licenses the keeper code it was strung under, and a keeper whose code moved takes
# the hand's light). It answers 0 lit; else KL_WHY names why the lei lit nothing. No clock rides it: the lei counts returns.
KL_BY=""; KL_WHY=""; KL_LEFT=""
HOALA_LEI_STRING='lares lei kui rite=kukulu returns=<n> all=true'
# THE KUKULU LEI'S KEEPER HALF (one lei, operator ruling 2026-12-03 late; one proof, 2026-12-04): a kui strings the keeper's sealed
# restart slot with the same returns IN THE SAME pūlama exec as the vessel half, under the ONE route that exec reads (`lei kui
# '<terms>' --keeper <returns>`); an unstring destroys it with no route. A restring leaves the keeper half standing.
# `kukulu_keeper_half kui <returns> <--yes>` readies the keeper half before the route reads: it checks the count, reports the
# keeper's closure, names the custody the half moves, and sets KH_ARGS (the words the one pūlama exec carries).
KH_ARGS=""
kukulu_keeper_half() {
  case "$1" in
    kui)
      kh_returns=${2:-6}
      printf '%s' "$kh_returns" | grep -Eq '^[1-9][0-9]{0,3}$' || die "the kukulu lei keeper half names its returns, a count of at least one: $HOALA_LEI_STRING (nothing strung)"
      kh_id=$(svc_running "$(pulama_svc)") || kh_id=""
      kh_closure=$(closure_label container "$kh_id")
      [ -z "$kh_closure" ] || compose --profile pulama exec -T "$(pulama_svc)" node "$PULAMA_MAIN" closure "$kh_closure" </dev/null >/dev/null 2>&1 || true
      # THE CUSTODY IT MOVES, said before the route reads: what rests, where, and who could use it.
      printf '%s\n' 'lares-container: the kukulu lei'"'"'s keeper half rests the keys this keeper holds on THIS machine, sealed, in two halves: the slot in the house (hearth/pulama), its key in the keeper'"'"'s own Docker volume. Whoever reads BOTH (Docker as you plus the house directory, or the raw disk) wakes the keeper and admits a raise with no route while a return stands. `lares lei unstring rite=kukulu` destroys both at once.' >&2
      KH_ARGS="--keeper $kh_returns${3:+ $3}" ;;
    unstring) compose --profile pulama exec -T "$(pulama_svc)" node "$PULAMA_MAIN" hoala-unstring </dev/null ;;
    *) return 0 ;;
  esac
}
keeper_wake_by_lei() {
  kb_svc=$(pulama_svc)
  kb_id=$(svc_running "$kb_svc") || kb_id=""
  [ -n "$kb_id" ] || { KL_WHY="no keeper runs"; return 1; }
  kb_closure=$(closure_label container "$kb_id")
  [ -z "$kb_closure" ] || compose --profile pulama exec -T "$kb_svc" node "$PULAMA_MAIN" closure "$kb_closure" </dev/null >/dev/null 2>&1 || true
  kb_out=$(compose --profile pulama exec -T "$kb_svc" node "$PULAMA_MAIN" hoala </dev/null 2>/dev/null) || true
  kb_flat=$(printf '%s' "$kb_out" | tr -d ' \t\r\n')
  kb_reading=$(printf '%s' "$kb_flat" | sed -n 's/.*"reading":"\([a-z-]*\)".*/\1/p')
  case "$kb_reading" in
    woke)
      KL_BY=lei
      KL_LEFT=$(printf '%s' "$kb_flat" | sed -n 's/.*"left":\([0-9][0-9]*\).*/\1/p'); KL_LEFT=${KL_LEFT:-0}
      printf 'lares-container: the keeper stands lit again by the kukulu lei keeper half: one return spent, %s left; it asked no route and left one receipt (`lares pulama tessera`)\n' "$KL_LEFT" >&2
      [ "$KL_LEFT" != 0 ] || printf 'lares-container: the returns of the kukulu lei keeper half lie spent, so the next restart stops at the locked floor; string another on a terminal: %s\n' "$HOALA_LEI_STRING" >&2
      return 0 ;;
    keeper-lit) return 0 ;;
    ''|hoala-lei-absent|hoala-unavailable) KL_WHY="no kukulu lei keeper half stands" ;;
    hoala-returns-spent) KL_WHY="the returns of the kukulu lei keeper half lie spent" ;;
    hoala-lei-unstrung) KL_WHY="the kukulu lei keeper half stands unstrung" ;;
    hoala-keeper-lived) KL_WHY="a hand locked this keeper, and the kukulu lei keeper half wakes a restarted keeper alone" ;;
    closure-unreported) KL_WHY="the keeper's image carries no closure label, so the kukulu lei keeper half reads no keeper to license" ;;
    *) KL_WHY="the kukulu lei keeper half refused ($kb_reading) and what rested stands destroyed" ;;
  esac
  return 1
}
# THE LEI WAKES ACROSS A CODE MOVE, AND THE PRIOR CLOSURE STAYS THE ROLLBACK (operator ruling, 2026-11-26: "the leis + rollbacks
# handles that case too"). A keeper whose code closure moved since the hoʻāla lei was strung wakes under the lei as a level one
# does, and the line names the rollback target. Where the NEW keeper code fails its own waking (the keeper locks and keeps what
# rests), this steps the keeper back: the kept image whose closure label reads the lei's own closure (`<repo>:rev-…`) stands as
# the keeper again and wakes by the same lei; the vessel's tag steps back to its admitted image beside it. No route gets asked.
# It answers 0 lit (KL_PRIOR names a closure kept as the rollback; KL_ROLLED the image the keeper stepped back to), else 1 with KL_WHY.
KL_PRIOR=""; KL_ROLLED=""
keeper_wake_or_rollback() {
  KL_PRIOR=""; KL_ROLLED=""
  kw_svc=$(pulama_svc)
  kw_lei=$(svc_status "$kw_svc" | sed -n 's/.*"hoala":{[^}]*"closure":"\(sha256:[0-9a-f]\{64\}\)".*/\1/p')
  kw_id=$(svc_running "$kw_svc") || kw_id=""
  kw_now=$(closure_label container "$kw_id")
  kw_moved=""; if [ -n "$kw_lei" ] && [ -n "$kw_now" ] && [ "$kw_lei" != "$kw_now" ]; then kw_moved=yes; fi
  if keeper_wake_by_lei; then
    if [ -n "$kw_moved" ] && [ "$KL_BY" = lei ]; then
      KL_PRIOR=$kw_lei
      printf 'lares-container: the keeper woke under its NEW code closure %s by the lei; the prior closure %s stays the rollback (its image keeps its revision tag: `lares rite kukulu rollback=true`)\n' "$(printf '%s' "$kw_now" | cut -c1-19)" "$(printf '%s' "$kw_lei" | cut -c1-19)" >&2
    fi
    return 0
  fi
  [ -n "$kw_moved" ] || return 1
  # ONLY A CHECK THE NEW CODE FAILED steps back: a lei that stands not (absent, spent, unstrung), or a keeper a hand locked, names itself.
  case "$kb_reading" in ''|hoala-lei-absent|hoala-unavailable|hoala-returns-spent|hoala-lei-unstrung|hoala-keeper-lived|closure-unreported) return 1 ;; esac
  kw_failed=$kb_reading
  kw_tags=$(docker image ls --format '{{.Tag}}' "$IMAGE_REPO" 2>/dev/null | tr -d '\r') || kw_tags=""
  for kw_t in $kw_tags; do
    case "$kw_t" in rev-*) ;; *) continue ;; esac
    [ "$(closure_label image "$IMAGE_REPO:$kw_t")" = "$kw_lei" ] || continue
    printf 'lares-container: the new keeper code failed its waking (%s) and locked, keeping what rests; the keeper steps back to the prior closure %s on %s\n' "$kw_failed" "$(printf '%s' "$kw_lei" | cut -c1-19)" "$IMAGE_REPO:$kw_t" >&2
    # The prior image stands as the keeper for this recreate alone: the environment names it over the env file's image.
    ( LARES_IMAGE="$IMAGE_REPO:$kw_t"; export LARES_IMAGE; compose --profile pulama up -d --force-recreate "$kw_svc" ) >&2 || { KL_WHY="the new keeper code failed its waking ($kw_failed), and the prior keeper image $IMAGE_REPO:$kw_t did not stand; stand it by hand: LARES_IMAGE=$IMAGE_REPO:$kw_t lares pulama restand, then \`lares rite hoala\`"; return 1; }
    if keeper_wake_by_lei; then
      KL_ROLLED="$IMAGE_REPO:$kw_t"; KL_PRIOR=$kw_lei
      # THE VESSEL'S TAG STEPS BACK BESIDE ITS KEEPER where the image it names stands unadmitted (never under the lei: this build's code just failed).
      admitted_image_or_name step-only || true
      return 0
    fi
    KL_WHY="the new keeper code failed its waking ($kw_failed), and the prior keeper on $IMAGE_REPO:$kw_t woke nothing either ($KL_WHY)"
    return 1
  done
  KL_WHY="the new keeper code failed its waking ($kw_failed), and no kept image carries the prior keeper closure $(printf '%s' "$kw_lei" | cut -c1-19) to step back to"
  return 1
}
# THE KEEPER LIGHTS BY THE CHEAPEST LIVING ANSWER (boot order, step 2). It stands lit: nothing. A lit successor took the fire
# already (`keeper_settle`, inside `stand_pulama`). Else the hoʻāla lei, with no route. Else, on a terminal a HAND holds, the
# keeper reads the route ONCE (`light admit=true`: the struck fire's one proof lights and admits the reported image); a miss leaves
# it dark and names the act, never a second prompt. A seat never reaches the route. It answers 0 lit, else 1 with KL_WHY.
# THE HAND'S LIGHT LANDS ITS OWN LINK (both lights: the rebuild's, and the boot order's `keeper_light`): the keeper rests the link the
# struck fire lit, so the handed count starts over. A red pair stops loudly and locks nothing.
keeper_land_struck() {
  kl_out=$(compose --profile pulama exec -T "$(pulama_svc)" node "$PULAMA_MAIN" keeper-land </dev/null 2>/dev/null) || {
    kl_why=$(printf '%s' "$kl_out" | tr -d ' \t\r\n' | sed -n 's/.*"red":"\([a-z-]*\)".*/\1/p')
    die "the keeper pair reads red (${kl_why:-unread}) after the hand's light: the keeper stands lit and nothing locked; read it with \`lares pulama status\`, then \`lares rite kukulu\` picks up from here"
  }
}
keeper_light() {
  [ -n "$PULAMA_MODE" ] || return 0
  KL_BY=""; KL_WHY=""; KL_LEFT=""
  case "$(svc_status "$(pulama_svc)")" in
    *'"lit":true'*) return 0 ;;
    *'"lit":false'*) ;;
    *) KL_WHY="the keeper answers no status (read it with \`lares pulama status\`)"; return 1 ;;
  esac
  if keeper_wake_or_rollback; then return 0; fi
  if [ -z "$HAVE_TTY" ] || [ "$HOST_CHAIN" != hand ]; then
    KL_WHY="$KL_WHY, and the keeper's light reads a hand's route on a terminal: run \`lares rite hoala\` on one (then, so the next restart asks nothing: $HOALA_LEI_STRING)"
    return 1
  fi
  printf 'lares-container: the keeper stands dark (%s); it lights on this terminal with one route (the keeper reads it, this shim never does)\n' "$KL_WHY" >&2
  compose --profile pulama exec "$(pulama_svc)" node "$PULAMA_MAIN" light admit=true || true
  case "$(svc_status "$(pulama_svc)")" in
    *'"lit":true'*'"struckDue":true'*) KL_BY=hand; KL_WHY=""; keeper_land_struck; return 0 ;;
    *'"lit":true'*) KL_BY=hand; KL_WHY=""; return 0 ;;
  esac
  KL_WHY="the route lit nothing (one prompt, no second try here: run \`lares rite hoala\` again, and \`lares pulama status\` reads the tries left)"
  return 1
}
# THE IMAGE THE TAG NAMES STANDS ADMITTED, OR THE STAND NAMES IT (boot order, step 3). Under a lit keeper, before a vessel
# starts: the image the tag holds stands in the keeper's admitted set, or a kūkulu offer carries it; else the tag STEPS BACK to
# an admitted image kept here (`<repo>:rev-…`, newest first), and the build it held keeps its own revision tag, so
# `lares rite kukulu` raises it through its gate with no second build. With no admitted image kept, it answers 1 and IA_WHY
# names the image and the two acts that admit one. A dark keeper lists no admission: the light comes first, and this reads nothing.
#
# THE LEI'S CAPS LICENSE THE ADMIT (operator ruling, 2026-11-26: "standing lei caps grant the operator provided authz until the lei
# expires by spends"). Before any step back and before any hand: where a hoʻāla lei stands with a return left for this keeper's
# closure, the keeper admits the image the tag names under the lei, spends ONE return and rests its receipt, with no route and no
# terminal (`keeper_admit_by_lei`). The hand's admit stays the path only where no standing lei covers it: none strung, its
# returns spent, or unstrung (a moved keeper code stops nothing: the lei spends across it). `step-only` ($1) holds the lei out: a build whose gate just
# REFUSED never admits under a lei, it only steps back.
IA_STEPPED=""; IA_WHY=""; IA_BY=""; IA_LEFT=""; IA_LEI_WHY=""
keeper_admit_by_lei() {
  ka_out=$(compose --profile pulama exec -T "$(pulama_svc)" node "$PULAMA_MAIN" hoala-admit </dev/null 2>/dev/null) || true
  ka_flat=$(printf '%s' "$ka_out" | tr -d ' \t\r\n')
  ka_reading=$(printf '%s' "$ka_flat" | sed -n 's/.*"reading":"\([a-z-]*\)".*/\1/p')
  case "$ka_reading" in
    admitted)
      IA_BY=lei
      IA_LEFT=$(printf '%s' "$ka_flat" | sed -n 's/.*"left":\([0-9][0-9]*\).*/\1/p'); IA_LEFT=${IA_LEFT:-0}
      printf 'lares-container: the pūlama admitted %s under the kukulu lei keeper half: one return spent, %s left; it asked no route and left one receipt (`lares pulama tessera`)\n' "$1" "$IA_LEFT" >&2
      [ "$IA_LEFT" != 0 ] || printf 'lares-container: the returns of the kukulu lei keeper half lie spent; string another on a terminal: %s\n' "$HOALA_LEI_STRING" >&2
      return 0 ;;
    already-admitted) return 0 ;;
    ''|hoala-lei-absent|hoala-unavailable) IA_LEI_WHY="no kukulu lei keeper half stands" ;;
    hoala-returns-spent) IA_LEI_WHY="the returns of the kukulu lei keeper half lie spent" ;;
    hoala-lei-unstrung) IA_LEI_WHY="the kukulu lei keeper half stands unstrung" ;;
    closure-unreported) IA_LEI_WHY="the keeper's image carries no closure label, so the kukulu lei keeper half reads no keeper to license" ;;
    *) IA_LEI_WHY="the kukulu lei keeper half refused ($ka_reading)" ;;
  esac
  return 1
}
admitted_image_or_name() { # $1 = `step-only` to hold the lei's admit out, or nothing
  IA_STEPPED=""; IA_WHY=""; IA_BY=""; IA_LEFT=""; IA_LEI_WHY=""
  [ -n "$PULAMA_MODE" ] || return 0
  ia_digest=$(image_id) || ia_digest=""
  [ -n "$ia_digest" ] || return 0
  pulama_status_read "$ia_digest"
  [ "$ps_lit" = yes ] || return 0
  [ "$ps_admitted" != yes ] || return 0
  if offer_carries "$ia_digest"; then return 0; fi
  if [ "${1:-}" != step-only ] && keeper_admit_by_lei "$ia_digest"; then return 0; fi
  # THE STATUS READ AGAIN: the lei's spend ran no admit, and the admitted set reads as it stood for the step back below.
  pulama_status_read "$ia_digest"
  ia_tags=$(docker image ls --format '{{.Tag}}' "$IMAGE_REPO" 2>/dev/null | tr -d '\r') || ia_tags=""
  for ia_t in $ia_tags; do
    case "$ia_t" in rev-*) ;; *) continue ;; esac
    ia_id=$(docker image inspect --format '{{.Id}}' "$IMAGE_REPO:$ia_t" 2>/dev/null | tr -d '\r') || continue
    [ -n "$ia_id" ] && [ "$ia_id" != "$ia_digest" ] || continue
    case "$ps_list" in *"\"$ia_id\""*) ;; *) continue ;; esac
    case "$ps_ended" in *"\"$ia_id\""*) continue ;; esac
    tag_outgoing
    docker tag "$IMAGE_REPO:$ia_t" "$IMAGE_REF" || die "the admitted image $IMAGE_REPO:$ia_t could not take the tag $IMAGE_REF; nothing started: tag it by hand (docker tag $IMAGE_REPO:$ia_t $IMAGE_REF), then run this again"
    IA_STEPPED=$ia_t
    printf 'lares-container: %s held %s, an image the pūlama never admitted (a build no gate passed, and no hand admitted); the tag steps back to the admitted image %s (%s), and the unadmitted build keeps its revision tag: `lares rite kukulu` raises it through its gate\n' "$IMAGE_REF" "$ia_digest" "$IMAGE_REPO:$ia_t" "$ia_id" >&2
    return 0
  done
  IA_WHY="$IMAGE_REF holds $ia_digest, an image the pūlama never admitted and no kūkulu offer carries, and no admitted image stands kept here; admit it by hand on a terminal (\`lares pulama admit\`), or raise it through its gate (\`lares rite kukulu\`)"
  [ -z "$IA_LEI_WHY" ] || IA_WHY="$IA_WHY; no standing lei covers the admit ($IA_LEI_WHY: $HOALA_LEI_STRING)"
  return 1
}

# THE RITE HOʻĀLA (`lares rite hoala`, to waken): one act for a house that stands built and sleeps (a host restart, a keeper
# gone dark, a tag left on an ungated build, a vessel at the floor). It reads the three layers in the boot order and does only
# what each asks: the keeper dark -> its light (the hoʻāla lei, else the hand's route once); the image unadmitted -> the tag
# steps back to the admitted image (through the down path where a vessel runs the unadmitted one), or the rite stops and names
# the admit; no vessel -> it stands; the vessel locked -> the keeper's dial opens it (a vessel that stays shut restarts ONCE, a
# fresh boot, and dials again); the face last worn wears. A house that stands awake gets its status line and nothing moves. It
# builds no image and moves no checkout (those stay the kūkulu's, the rite that raises a new image), and it reads no route.
# CUSTODY AT THE JOINT: the route or the lei, never a seat. An AI seat's hoʻāla lights by the hoʻāla lei and dials; it stops a
# running vessel (the down path, which bears data) only in a run where that lei spent a return. Standing a vessel, or restarting
# one the keeper holds at the locked floor, bears no data, so any seat does it: the house never waits on a human to wake.
rs_found=""; rs_did=""
rs_note_found() { rs_found="${rs_found:+$rs_found, }$1"; }
rs_note_did() { rs_did="${rs_did:+$rs_did, }$1"; }
hoala_verdict() { # $1 = what stands now where the rite stopped short, or nothing to read it
  rv_now=${1:-}
  if [ -z "$rv_now" ]; then
    run_census json=true >/dev/null 2>&1 || true
    rv_flat=$(printf '%s' "$census_out" | tr -d ' \t\r\n')
    rv_lit=$(printf '%s' "$rv_flat" | sed -n 's/.*"facesLit":\[\([0-9,]*\)\].*/\1/p')
    rv_worn=$(printf '%s' "$rv_flat" | sed -n 's/.*"worn":\([0-9][0-9]*\).*/\1/p')
    if key_held; then rv_now="the vessel unlocked"; else rv_now="the vessel LOCKED"; fi
    [ -z "$PULAMA_MODE" ] || rv_now="the keeper lit, $rv_now"
    if [ -n "$rv_lit" ]; then rv_now="$rv_now, faces open: $(printf '%s' "$rv_lit" | sed -e 's/,/, h/g' -e 's/^/h/')"; else rv_now="$rv_now, faces open: none read"; fi
    if [ -n "$rv_worn" ]; then rv_now="$rv_now, wearing h$rv_worn"; else rv_now="$rv_now, no face worn"; fi
  fi
  printf 'lares-container: hoala: found %s; did %s; now %s\n' "${rs_found:-the house standing awake}" "${rs_did:-nothing}" "$rv_now"
}
hoala_stop() { hoala_verdict "$1"; exit 1; }
hoala_seat_gate() { # $1 = the data-bearing vessel act this run would take (the down path's stop)
  [ "$HOST_CHAIN" != hand ] || return 0
  # THE LEI CARRIES THE OPERATOR'S AUTHORIZATION by counted spends: a run where it spent a return (the light, or the admit) licenses
  # the stop of that same waking.
  [ "$KL_BY" != lei ] || return 0
  [ "$IA_BY" != lei ] || return 0
  hoala_stop "the house waits on a hand: an AI seat's hoʻāla lights and admits by the kukulu lei keeper half and dials, and it may $1 only in a run where that lei spent a return; a hand runs \`lares rite hoala\` on a terminal"
}
hoala_verb() {
  [ "$#" -eq 0 ] || die "rite hoala takes no argument: it reads where the house stands and walks only what that asks"
  rs_found=""; rs_did=""; rs_stood=""; KL_BY=""; IA_BY=""
  ensure_house
  rs_vessel=$(compose ps -q --status running lares) || die "rite hoala stops before anything moves: docker compose ps failed, so whether a vessel stands reads unknown"
  # A HOUSE THAT STANDS AWAKE: one status line, and nothing moves.
  rs_held=""; if [ -n "$rs_vessel" ] && key_held; then rs_held=yes; fi
  # 1 + 2  THE KEEPER, first: stood, settled, lit by the cheapest living answer.
  if [ -n "$PULAMA_MODE" ]; then
    rs_keeper=$(pulama_state)
    [ "$rs_keeper" != unknown ] || die "rite hoala stops before anything moves: docker compose ps failed for the pūlama, so whether a keeper stands reads unknown"
    if [ "$rs_keeper" = absent ]; then rs_note_found "no keeper standing"; rs_note_did "stood the keeper"; fi
    stand_pulama
    case "$(svc_status "$(pulama_svc)")" in
      *'"lit":true'*) ;;
      *)
        rs_note_found "the keeper dark"
        if keeper_light; then
          case "$KL_BY" in
            lei)
              if [ -n "$KL_ROLLED" ]; then rs_note_found "the new keeper code failing its waking"; rs_note_did "stepped the keeper back to the prior closure on $KL_ROLLED and lit it there by the kukulu lei keeper half ($KL_LEFT return(s) left)"
              elif [ -n "$KL_PRIOR" ]; then rs_note_found "the keeper's code moved"; rs_note_did "lit the keeper under its new code by the kukulu lei keeper half ($KL_LEFT return(s) left; rollback: the prior closure $(printf '%s' "$KL_PRIOR" | cut -c1-19) stays tagged, \`lares rite kukulu rollback=true\`)"
              else rs_note_did "lit the keeper by the kukulu lei keeper half ($KL_LEFT return(s) left)"; fi ;;
            hand) rs_note_did "lit the keeper by your route" ;;
            *) rs_note_did "the keeper stands lit" ;;
          esac
        else hoala_stop "the keeper stays dark and the vessel at the locked floor: $KL_WHY"; fi ;;
    esac
    # 3  THE IMAGE: only where the vessel does not already stand unlocked on it.
    if [ -z "$rs_held" ]; then
      if admitted_image_or_name; then
        if [ "$IA_BY" = lei ]; then rs_note_found "the tag on an image the keeper never admitted"; rs_note_did "admitted it under the kukulu lei keeper half ($IA_LEFT return(s) left)"; fi
        if [ -n "$IA_STEPPED" ]; then rs_note_found "the tag on an image the keeper never admitted"; rs_note_did "stepped the tag back to the admitted image $IMAGE_REPO:$IA_STEPPED"; stand_pulama; fi
      else
        rs_note_found "the tag on an image the keeper never admitted"
        # NO ADMITTED IMAGE TO STAND ON: a hand at a terminal admits this one under ONE route (the keeper reads it and names the
        # image it admits); a seat, or no terminal, stops and the verdict names the admit and the kūkulu.
        [ -n "$HAVE_TTY" ] && [ "$HOST_CHAIN" = hand ] || hoala_stop "nothing started: $IA_WHY"
        printf 'lares-container: hoala: %s; the pūlama admits it on this terminal under your route (Ctrl+C leaves it unadmitted)\n' "$IA_WHY" >&2
        compose --profile pulama exec "$(pulama_svc)" node "$PULAMA_MAIN" admit || true
        pulama_status_read "$(image_id)"
        [ "$ps_admitted" = yes ] || hoala_stop "the pūlama admitted nothing (above), so nothing started: $IA_WHY"
        rs_note_did "admitted the image by your route"
      fi
      if [ -n "$rs_vessel" ] && vessel_moved; then
        rs_note_found "the vessel on another image than the tag names"
        hoala_seat_gate "stop the vessel"
        down_vessel || die "the down path did not complete (above); the vessel stands on its image"
        rs_note_did "stopped the vessel through the down path (keep: ${KEEP_SAID:-none ran})"
        rs_vessel=""
      fi
    fi
  fi
  # 4  THE VESSEL: stood where none stands, then opened by the keeper's dial (or, with no pūlama, by its own unlock).
  if [ -z "$rs_vessel" ]; then
    rs_note_found "no vessel standing"
    REBUILDING=yes; up_verb; REBUILDING=""
    rs_note_did "stood the vessel"
    rs_stood=yes
  fi
  if [ -z "$rs_held" ] && ! key_held; then
    rs_note_found "the vessel locked"
    # WITH NO PŪLAMA the stand above already asked its own unlock once on this terminal: a house still locked stops, never a second prompt.
    if [ -z "$PULAMA_MODE" ] && [ -n "$rs_stood" ]; then hoala_stop "the vessel stands at the locked floor: its unlock opened nothing (above), or no terminal stood to ask on; run \`lares rite hoala\` on a terminal (\`lares vault status\` reads the tries left)"; fi
    if [ -n "$PULAMA_MODE" ]; then
      # shellcheck disable=SC2046
      if waited_exec $(pass_env) -T lares node "$CLI" vault unlock all=true </dev/null; then rs_note_did "opened the vessel by the keeper's dial"
      else
        # A FRESH BOOT, ONCE: a vessel that stays shut under a lit keeper serving its image restarts and dials again. A locked vessel
        # holds no session and bears no unflushed data, so a seat restarts it as a hand does.
        printf '%s\n' 'lares-container: hoala: the vessel stayed shut under a lit keeper; it restarts once (a fresh boot) and dials again' >&2
        compose restart lares >&2 && up_with_workspaces >&2 || hoala_stop "the vessel did not answer healthy after its restart: read \`lares-container.sh logs\`"
        # shellcheck disable=SC2046
        waited_exec $(pass_env) -T lares node "$CLI" vault unlock all=true </dev/null || hoala_stop "the keeper stands lit and the vessel stays at the locked floor after a fresh boot; the line above names what the keeper waits on (\`lares pulama status\` reads it; an image it never admitted takes \`lares pulama admit\` or \`lares rite kukulu\`)"
        rs_note_did "restarted the vessel and opened it by the keeper's dial"
      fi
    else
      # NO PŪLAMA: the vessel holds its own custody and its own try budget. Tries spent this boot -> a fresh boot resets the count
      # (a restart resets it by design); then its own unlock reads the hand's route on this terminal.
      if compose exec -T lares node "$CLI" vault status json=true 2>/dev/null | grep -q '"attemptsLeft"[[:space:]]*:[[:space:]]*0[^0-9]'; then
        rs_note_found "its unlock tries spent this boot"
        compose restart lares >&2 && up_with_workspaces >&2 || hoala_stop "the vessel did not answer healthy after its restart: read \`lares-container.sh logs\`"
        rs_note_did "restarted the vessel (a fresh boot, a fresh try budget)"
      fi
      [ -n "$HAVE_TTY" ] && [ "$HOST_CHAIN" = hand ] || hoala_stop "the vessel stands at the locked floor, and its unlock reads a hand's route on a terminal: run \`lares rite hoala\` on one"
      # shellcheck disable=SC2046
      waited_exec $(pass_env) lares node "$CLI" vault unlock all=true || hoala_stop "the vessel stays at the locked floor (above); \`lares vault status\` reads the tries left"
      rs_note_did "opened the vessel by your route"
    fi
  fi
  # 5  THE FACE last worn.
  if none_worn; then wear_last_face; [ -z "$WORE" ] || rs_note_did "wore $WORE"; fi
  hoala_verdict
}

stand_house() {
  keeper_settle
  s_digest=$(image_id) || s_digest=""
  s_restand=""; s_light=""; s_admit=""; s_stays=""; s_why=""; s_vest=""; s_wake=""
  if vessel_on_image; then s_stays=yes; fi
  if [ -n "$PULAMA_MODE" ]; then
    pulama_reading
    case "$pr_state" in
      unread) die "rebuild stops before anything moves: whether the pūlama stands, or what it runs, reads unknown (read it with \`tools/lares-container.sh pulama status\`)" ;;
      absent) s_restand=yes; s_light=yes; s_why="no pūlama runs" ;;
      moved)
         # THE HANDED FIRE: a lit keeper whose live successor names the closure the new image carries vests its successor with no
         # route; else (no commit, another closure, the struck fire due, an unlit keeper) the struck fire relights by hand.
         pulama_status_read "$s_digest"
         if [ -n "$R_KEEPER_TO" ] && [ "$ps_lit" = yes ] && [ -z "$ps_struck" ] && [ -n "$ps_vest" ] && [ "$ps_vest" = "$(closure_label image "$IMAGE_REF")" ]; then s_vest=yes
         else
           s_restand=yes; s_light=yes; s_why="the pūlama's code closure moved"
           # THE HOʻĀLA LEI CARRIES THE LIGHT ACROSS THE MOVE: with a return left, the re-stood keeper wakes under its new code by the
           # lei (no route), and steps back to the prior closure where that code fails its waking (`keeper_wake_or_rollback`).
           if [ -n "$ps_hoala" ] && [ -z "$ps_struck" ]; then s_light=""; s_wake=yes; fi
           [ -z "$ps_struck" ] || s_why="the pūlama's code closure moved and the keeper's handed run owes the struck fire"
         fi ;;
      *) pulama_status_read "$s_digest"
         case "$ps_lit" in
           yes) ;;
           # THE CHEAPEST LIVING ANSWER FIRST: a hoʻāla lei with a return left relights the keeper here, with no route.
           no) if keeper_wake_by_lei; then pulama_status_read "$s_digest"; else s_light=yes; s_why="the pūlama stands unlit"; fi ;;
           *) die "rebuild stops before anything moves: the pūlama answers no status, so whether it stands lit reads unknown (read it with \`tools/lares-container.sh pulama status\`)" ;;
         esac ;;
    esac
    [ -z "$s_restand" ] && [ -z "$s_vest" ] || s_stays=""
    if [ -z "$s_light" ] && [ -z "$s_stays" ] && [ "$ps_admitted" != yes ] && ! offer_carries "$s_digest"; then s_admit=yes; fi
    # A CTRL+C AT THE ADMIT left the vessel standing on the image at the floor, the image unadmitted and no offer carrying it:
    # the admit it never took is owed again, never a bare unlock that cannot open.
    if [ -z "$s_light" ] && [ -n "$s_stays" ] && [ "$ps_admitted" != yes ] && ! offer_carries "$s_digest" && ! key_held; then s_admit=yes; fi
    if [ -z "$HAVE_TTY" ]; then
      [ -z "$s_light" ] || die "rebuild stops before anything moves: $s_why, and its light reads your route on a terminal; $HAND_LINE"
      [ -z "$s_admit" ] || [ -n "$ps_hoala" ] || die "rebuild stops before anything moves: the pūlama has not admitted this image and no kūkulu offer carries it, and its admit reads your route on a terminal; $HAND_LINE (or string a kukulu lei first: lares lei kui rite=kukulu branch=<name> returns=<n> all=true)"
    fi
  fi
  # THE VEST RUNS BEFORE THE DOWN: a red pair, or a crash, leaves the vessel standing on the lit fire, and nothing moved.
  [ -z "$s_vest" ] || keeper_vest
  if [ -n "$s_stays" ]; then
    KEEP_SAID="the vessel stayed standing, so no keep ran"
    printf 'lares-container: rebuild: the vessel runs %s already and stays standing\n' "$s_digest" >&2
  else
    printf '%s\n' 'lares-container: rebuild: the down path (keep, census)' >&2
    down_vessel
  fi
  [ -z "$s_vest" ] || keeper_take_fire
  [ -z "$s_restand" ] || pulama_restand
  if [ -n "$s_wake" ]; then
    printf '%s\n' 'lares-container: rebuild: the pūlama'"'"'s code closure moved and the kukulu lei keeper half holds a return; the keeper wakes under its new code by the lei, and asks no route' >&2
    if keeper_wake_or_rollback; then
      [ -z "$KL_ROLLED" ] || printf 'lares-container: rebuild: the keeper stands on its prior closure (%s); the new keeper code waits for its cure, and `lares rite kukulu` raises it again\n' "$KL_ROLLED" >&2
      pulama_status_read "$s_digest"
      if [ -z "$s_stays" ] && [ "$ps_admitted" != yes ] && ! offer_carries "$s_digest"; then s_admit=yes; fi
    else
      # NO LEI WOKE IT AND NO ROLLBACK STOOD: the hand's light remains, on a terminal.
      s_light=yes; s_why="the pūlama's code closure moved, and $KL_WHY"
      [ -n "$HAVE_TTY" ] || die "the keeper stands dark: $s_why; its light reads your route on a terminal: $HAND_LINE"
    fi
  fi
  if [ -n "$s_light" ]; then
    # THE STRUCK FIRE IS ONE PROOF: where a new vessel rises on an image no offer carries, the light admits it under the same route.
    s_light_admit=""
    if [ -z "$s_stays" ] && ! offer_carries "$s_digest"; then s_light_admit=admit=true; fi
    printf 'lares-container: rebuild: %s; the pūlama lights on this terminal (it reads your route, this shim never does)\n' "$s_why" >&2
    # shellcheck disable=SC2086
    compose --profile pulama exec "$(pulama_svc)" node "$PULAMA_MAIN" light $s_light_admit || true
    pulama_status_read "$s_digest"
    [ "$ps_lit" = yes ] || die "the pūlama did not light (above); run \`lares rite kukulu\` again on a terminal, and it picks up from here"
    # A LIVE SUCCESSOR LANDS STRUCK, ONLY ON ITS OWN CLOSURE (blind read F7): the chain records the hand's relight where the keeper
    # now runs the closure the commit names, and a red pair stops loudly (it locks nothing). A plain relight on another closure leaves
    # the commit standing for its own rite.
    # A DUE RUN LANDS STRUCK WHATEVER STANDS PENDING: the keeper rests its own link, so the handed count starts over.
    if [ -z "$ps_struck" ] && [ -n "$ps_successor" ] && [ "$ps_closure" != "$ps_successor" ]; then
      if [ -n "$ps_stale" ]; then printf 'lares-container: rebuild: a successor pūlama stands pending, naming %s, and reads stale (%s; a self-successor moves nothing); the next kukulu lei successor supersedes it\n' "$ps_successor" "$ps_stale" >&2
      else printf 'lares-container: rebuild: a successor pūlama stands pending, naming %s, and this keeper runs %s; it stays for its own rite\n' "$ps_successor" "${ps_closure:-no reported closure}" >&2; fi
    fi
    if [ -n "$ps_struck" ] || { [ -n "$ps_successor" ] && [ "$ps_closure" = "$ps_successor" ]; }; then keeper_land_struck; fi
    if [ -z "$s_stays" ] && [ "$ps_admitted" != yes ] && ! offer_carries "$s_digest"; then s_admit=yes; fi
  fi
  if [ -z "$s_stays" ]; then REBUILDING=yes; up_verb; fi
  if [ -n "$PULAMA_MODE" ]; then
    if [ -n "$s_admit" ]; then
      # THE LEI'S CAPS LICENSE THE ADMIT: a hoʻāla lei with a return left admits the image with no route; the hand's admit stays the
      # path where none covers it.
      if keeper_admit_by_lei "$s_digest"; then s_admit=""; fi
    fi
    if [ -n "$s_admit" ]; then
      [ -n "$HAVE_TTY" ] || die "the pūlama has not admitted this image, no kūkulu offer carries it and no standing lei covers the admit ($IA_LEI_WHY); its admit reads your route on a terminal: $HAND_LINE"
      printf '%s\n' 'lares-container: rebuild: the pūlama admits the image; it reads your route on this terminal' >&2
      compose --profile pulama exec "$(pulama_svc)" node "$PULAMA_MAIN" admit || die "the pūlama admitted nothing (above); the vessel stands at the floor: \`tools/lares-container.sh pulama admit\`, then \`tools/lares-container.sh vault unlock all=true\`"
    fi
    if [ -n "$s_stays" ]; then unlock_or_name
    else
      # shellcheck disable=SC2046
      waited_exec $(pass_env) -T lares node "$CLI" vault unlock all=true </dev/null || die "the vessel did not open (above); read it with \`tools/lares-container.sh pulama status\`, then \`tools/lares-container.sh vault unlock all=true\`"
      if none_worn; then wear_last_face; fi
    fi
  elif [ -n "$s_stays" ]; then unlock_or_name; fi
  if [ -n "$R_KEEP_LATER" ] && [ -e "$(keep_owed_mark)" ]; then KEEP_SAID="owed; it runs after the rite lands its halves"
  else keep_after_raise; fi
  r_worn=${WORE#h}; [ -n "$r_worn" ] || r_worn=$(worn_now)
  r_rev=$(label_of "$IMAGE_REF" | cut -c1-12)
  if [ -n "$r_worn" ]; then r_wearing="wearing h$r_worn"; else r_wearing="no face worn (wear one: \`tools/lares-container.sh wear N\`)"; fi
  printf 'lares-container: the house stands on revision %s, %s; keep: %s\n' "${r_rev:-unlabeled}" "$r_wearing" "${KEEP_SAID:-none ran}" >&2
}
rebuild_verb() {
  r_at=HEAD; r_at_given=""; r_prior=""; r_image=""
  while [ "$#" -gt 0 ]; do
    case "$1" in
      --at) [ "$#" -ge 2 ] || die "rebuild --at wants a revision"; r_at=$2; r_at_given=yes; shift 2 ;;
      --prior) r_prior=yes; shift ;;
      --image) r_image=yes; shift ;;
      --keep-after-landing) R_KEEP_LATER=yes; shift ;;
      --keeper-to) [ "$#" -ge 2 ] && printf '%s' "$2" | grep -Eq '^[0-9a-f]{64}$' || die "rebuild --keeper-to wants the successor's key (64 hex), as keeper-stand printed it"; R_KEEPER_TO=$2; shift 2 ;;
      *) die "rebuild takes --at <rev>, --prior, --image, --keep-after-landing and --keeper-to <key>, and \"$1\" names none of them" ;;
    esac
  done
  [ -z "$r_prior" ] || [ -z "$r_at_given" ] || die "rebuild takes --at <rev> or --prior, never both"
  IN_REBUILD=yes
  # Every line the image step prints rides stderr, so stdout carries the reading alone.
  if [ -n "$r_prior" ]; then resolve_image "" >&2; else resolve_image "$r_at" >&2; fi
  offer_drop_stale
  if [ -n "$r_image" ]; then print_reading; return 0; fi
  stand_house
}

# THE KEEP THE RITE RUNS AFTER ITS LANDING (`keep-owed`): the keep a down left owed, once the census reads clean, or its
# deferral by name; with no keep owed it runs nothing.
keep_owed_verb() {
  [ "$#" -eq 0 ] || die "keep-owed takes no argument"
  if [ ! -e "$(keep_owed_mark)" ]; then printf '%s\n' 'lares-container: keep: none owed' >&2; return 0; fi
  # THE KEEP WAITS FOR THE LANDING: a kūkulu half resting unlanded on any line, or a debt read that fails, keeps nothing.
  # The read's own exit status counts (a separate capture, never masked by a pipeline): a failed read waits.
  # The read names a face, so a house with several faces open never refuses it for no face named: the
  # face last worn, else face 0, the keep's face.
  ko_face=$(last_worn_face); [ -n "$ko_face" ] || ko_face=0
  ko_read=ok
  if ko_raw=$(compose exec -T lares node "$CLI" rite receipts rite=kukulu face="$ko_face" json=true </dev/null 2>/dev/null); then ko_debt=$(printf '%s' "$ko_raw" | tr -d ' \t\r\n'); else ko_debt=""; ko_read=refused; fi
  case "$ko_debt" in
    *'"pending":[]'*) ;;
    *)
      ko_why=''
      [ "$ko_read" = refused ] && ko_why='; the debt read refused (with several faces open and none worn, wear a face: `lares wear N`)'
      printf '%s\n' "lares-container: keep: owed; a kūkulu half rests unlanded (or the debt reads nowhere), so the keep waits for \`lares rite kukulu\` to land it$ko_why" >&2; return 0 ;;
  esac
  keep_after_raise
  printf 'lares-container: keep: %s\n' "$KEEP_SAID" >&2
}

case "$verb" in
  # `up forge` stands no vessel and touches no custody, so no kukulu lei gates it (custody lives at the doors alone).
  up) [ "${1:-}" = forge ] || ai_restand_gate up; up_verb "$@" ;;
  rebuild) rebuild_verb "$@" ;;
  keep-owed) keep_owed_verb "$@" ;;
  keeper-stand)
    # THE RITE'S STEP BEFORE ITS OFFER (the keeper tally): a successor keeper stands beside the lit one and offers its key.
    [ "$#" -eq 0 ] || die "keeper-stand takes no argument"
    [ -n "$PULAMA_MODE" ] || die "keeper-stand needs LARES_PULAMA=1"
    keeper_stand ;;
  vessel-image)
    # THE IMAGE THE RUNNING VESSEL RUNS, by digest (the rite lands over it, never over a tag that may have moved); none prints nothing.
    [ "$#" -eq 0 ] || die "vessel-image takes no argument"
    vi_id=$(compose ps -q --status running lares 2>/dev/null) || vi_id=""
    # An inspect that fails exits non-zero and prints nothing: the rite reads the image as unknown, never the staged digest.
    if [ -n "$vi_id" ]; then
      vi_image=$(docker inspect --format '{{.Image}}' "$vi_id" 2>/dev/null) || die "vessel-image: the running vessel's image reads nowhere (docker inspect failed)"
      printf '%s\n' "$vi_image" | tr -d '\r'
    fi ;;
  down) ai_restand_gate down; down_vessel "$@" ;;
  pulama)
    [ -n "$PULAMA_MODE" ] || die "pulama needs LARES_PULAMA=1 in the environment or $ENV_FILE"
    case "${1:-}" in
      down) compose --profile pulama stop pulama pulama-b ;;
      restand)
        [ "$#" -eq 1 ] || die "pulama restand takes no arguments"
        pulama_restand ;;
      name-successor)
        if [ "${2:-}" = --lei ]; then
          # INTERNAL: the rite's own step (`lares rite kukulu` calls it with no terminal); a person at a terminal is refused.
          [ -z "$HAVE_TTY" ] || die "pulama name-successor --lei is the rite's own step, never a hand verb; run lares rite kukulu (no successor named)"
          [ "$#" -eq 4 ] || die "pulama name-successor --lei takes the revision and the branch whose kukulu lei licenses it, as lares rite kukulu names them"
          keeper_commit_lei "$3" "$4"
        else
        # THE CONSENT SCREEN (the keeper tally, closure strength T1): the successor closure D′ of a revision, read on a clean
        # archive of that commit (never the working tree), and the source tree it names; the clean-tree re-check archives it
        # again and compares; then the pūlama proves the route on this terminal. Nothing here reads or types a route.
        [ "$#" -le 2 ] || die "pulama name-successor takes at most one revision"
        [ -n "$HAVE_TTY" ] || die "pulama name-successor reads your route on a terminal; run \`lares pulama name-successor\` on one (no successor named)"
        command -v node >/dev/null 2>&1 || die "pulama name-successor reads the closure with the host's node, and none answers here; no successor named"
        kc_top=$(git -C "$SHIM_DIR" rev-parse --show-toplevel) || die "pulama name-successor reads a revision from a checkout, and none answers at $SHIM_DIR"
        kc_rev=$(git -C "$kc_top" rev-parse --verify --quiet "${2:-HEAD}^{commit}") || die "pulama name-successor: ${2:-HEAD} names no commit; no successor named"
        kc_tree=$(git -C "$kc_top" rev-parse "$kc_rev^{tree}") || die "pulama name-successor: the tree of $kc_rev reads nowhere; no successor named"
        kc_closure() {
          ensure_house; mkdir -p -- "$HOUSE/cache" || return 1
          kc_ctx=$(mktemp -d "$HOUSE/cache/keeper.XXXXXX") || return 1
          git -C "$kc_top" archive --format=tar "$kc_rev" | tar -xf - -C "$kc_ctx" && node "$HERE/pulama-closure.mjs" "$kc_ctx" | tr -d '\r'
          kc_rc=$?; rm -rf -- "$kc_ctx"; return "$kc_rc"
        }
        kc_d=$(kc_closure) || kc_d=""
        printf '%s' "$kc_d" | grep -Eq '^sha256:[0-9a-f]{64}$' || die "pulama name-successor: no pūlama closure reads from a clean archive of $kc_rev; no successor named"
        printf 'lares-container: name-successor: the successor closure D′ = %s\n' "$kc_d" >&2
        printf 'lares-container: name-successor: read from a clean archive of revision %s, source tree %s\n' "$kc_rev" "$kc_tree" >&2
        printf 'lares-container: name-successor: the next `lares rite kukulu` that raises an image with this closure hands the living fire to it with no route\n' >&2
        printf 'run the clean-tree re-check (tools/pulama-closure.mjs on a fresh archive of %s)? [Y/n] ' "$(printf '%s' "$kc_rev" | cut -c1-12)" >&2
        kc_ans=""; read -r kc_ans || kc_ans=n
        case "$kc_ans" in
          ''|y|Y|yes)
            kc_again=$(kc_closure) || kc_again=""
            [ "$kc_again" = "$kc_d" ] || die "pulama name-successor: the re-check reads ${kc_again:-no closure}, not $kc_d; no successor named"
            printf '%s\n' 'lares-container: name-successor: the re-check reads the same closure' >&2 ;;
          *) printf '%s\n' 'lares-container: name-successor: the re-check skipped by your word' >&2 ;;
        esac
        # THE DEVICE COUNT rides the commit's own body (the co-sign fails closed): the standing vessel reads each lit face's signed
        # admission fold (`lares intent show face=N`), and the most any face holds goes in. A vessel down, or a face unread, sends
        # none, and the vest reads one device.
        kc_most=""; kc_unread=""
        if run_census json=true >/dev/null 2>&1; then
          kc_lit=$(printf '%s\n' "$census_out" | tr -d ' \t\r\n' | sed -n 's/.*"facesLit":\[\([0-9,]*\)\].*/\1/p' | tr ',' ' ')
          [ -n "$kc_lit" ] || kc_unread=yes
          for kc_face in $kc_lit; do
            kc_n=$(compose exec -T lares node "$CLI" intent show face="$kc_face" json=true </dev/null 2>/dev/null | tr -d ' \t\r\n' | sed -n 's/.*"devices":\([0-9][0-9]*\).*/\1/p')
            if [ -z "$kc_n" ]; then kc_unread=yes; elif [ -z "$kc_most" ] || [ "$kc_n" -gt "$kc_most" ]; then kc_most=$kc_n; fi
          done
        else kc_unread=yes; fi
        if [ -n "$kc_unread" ] || [ -z "$kc_most" ]; then
          printf '%s\n' 'lares-container: name-successor: the vessel read no device count for every lit face, so the commit carries none and the vest reads one device (unknown, annotated here)' >&2
          kc_dev=""
        else
          printf 'lares-container: name-successor: the lit faces hold at most %s device(s)\n' "$kc_most" >&2
          kc_dev="--devices $kc_most"
        fi
        # THE CARRIED CO-SIGN (keeper-tessera#/vesting): past one device the vessel asks `ward-keeper-vest` over (D′, the chain head,
        # the commit's nonce, the roster) on each lit face, another device of that roster approves it in its own ward dialog, and the
        # commit carries the spends. It proves the vessel's own roster approving, not consent past what that roster holds.
        # The nonce rests in the house cache while the ask waits, so the re-run after the approve asks over the same commit.
        kc_cosign=""
        if [ -n "$kc_dev" ] && [ "$kc_most" -gt 1 ]; then
          kc_status=$(compose --profile pulama exec -T "$(pulama_svc)" node "$PULAMA_MAIN" status </dev/null 2>/dev/null | tr -d ' \t\r\n')
          kc_prev=$(printf '%s' "$kc_status" | sed -n 's/.*"keeper":{[^}]*"tip":"\([0-9a-f]\{64\}\)".*/\1/p'); [ -n "$kc_prev" ] || kc_prev=none
          printf '%s' "$kc_status" | grep -q '"keeper":{' || die "pulama name-successor: the lit keeper answered no chain head, so no co-sign can name the commit; read \`lares pulama status\`, then \`lares pulama name-successor\` again (no successor named)"
          kc_held="$HOUSE/cache/keeper-cosign-${kc_d#sha256:}-$kc_prev"
          [ -s "$kc_held" ] || { mkdir -p "$HOUSE/cache" && od -An -tx1 -N32 /dev/urandom | tr -d ' \n' > "$kc_held"; } || die "pulama name-successor: the house cache took no nonce; no successor named"
          kc_nonce=$(cat "$kc_held")
          kc_faces=""
          for kc_face in $kc_lit; do
            kc_one=$(compose exec -T lares node "$CLI" intent keeper-cosign "$kc_d" prev="$kc_prev" nonce="$kc_nonce" face="$kc_face" </dev/null 2>"$HOUSE/cache/keeper-cosign.err") || {
              kc_why=$(tr '\n' ' ' < "$HOUSE/cache/keeper-cosign.err"); rm -f "$HOUSE/cache/keeper-cosign.err"
              case "$kc_why" in
                *ward-awaiting-cosign*) die "pulama name-successor: face h$kc_face asks a second device to co-sign the vest (${kc_why##*ward-awaiting-cosign: }); approve it on another device of the face (its ward dialog, or \`lares intent answer <ask> face=$kc_face executor=<this vessel's atom>\` on a node), then run \`lares pulama name-successor\` again (no successor named)" ;;
                *) die "pulama name-successor: the co-sign of face h$kc_face refused ($kc_why); no successor named: read it with \`lares intent show face=$kc_face\`, or light the successor by hand: \`lares rite kukulu\`" ;;
              esac
            }
            kc_faces="${kc_faces:+$kc_faces,}$kc_one"
          done
          rm -f "$HOUSE/cache/keeper-cosign.err"
          kc_cosign="{\"nonce\":\"$kc_nonce\",\"faces\":[$kc_faces]}"
          printf '%s\n' 'lares-container: name-successor: the co-sign of each face spent: another atom of the roster this vessel read approved the vest (the keeper checks the roster of this vessel, not the admission chain of the face); the commit carries the spends' >&2
        fi
        # shellcheck disable=SC2046,SC2086
        if [ -n "$kc_cosign" ]; then
          compose --profile pulama exec $(tty_flag) "$(pulama_svc)" node "$PULAMA_MAIN" name-successor "$kc_d" $kc_dev --cosign "$kc_cosign" && rm -f "$kc_held"
        else
          compose --profile pulama exec $(tty_flag) "$(pulama_svc)" node "$PULAMA_MAIN" name-successor "$kc_d" $kc_dev
        fi
        fi ;;
      light)
        # `pulama light [<N>…] [admit=true]`: the route reads on this terminal inside the keeper (never here). Faces named light
        # alone, so a face the hand locked stays dark until named; none named lights every face the route fits. `admit=true`
        # admits the image the keeper hears under the same route. Lighting a face widens reach: re-reach asks a human route.
        shift
        for lt_word in "$@"; do
          case "$lt_word" in admit=true) ;; ''|*[!0-9]*) die "pulama light takes face ordinals (numbers) and admit=true" ;; esac
        done
        # shellcheck disable=SC2046
        compose --profile pulama exec $(tty_flag) "$(pulama_svc)" node "$PULAMA_MAIN" light "$@" ;;
      lock)
        # `pulama lock <N>…` DARKENS THOSE FACES at the keeper holding the fire: each closes at every vessel live (a seat wearing
        # one loses its reach, and the vessel names why), then its key locks. No route: darkening lowers reach alone.
        if [ "$#" -gt 1 ]; then
          shift
          for face in "$@"; do
            case "$face" in ''|*[!0-9]*) die "pulama lock takes face ordinals (numbers), or none to darken every face" ;; esac
          done
          compose --profile pulama exec -T "$(pulama_svc)" node "$PULAMA_MAIN" lock "$@" </dev/null || die "the keeper did not darken every face named (above)"
          exit 0
        fi
        # THE OPERATOR'S BARE LOCK REACHES EVERY KEEPER THAT STANDS: the one holding the fire, and a successor lit beside it.
        lk_any=""
        for lk_svc in pulama pulama-b; do
          lk_id=$(svc_running "$lk_svc") || lk_id=""
          [ -n "$lk_id" ] || continue
          lk_any=yes
          compose --profile pulama exec -T "$lk_svc" node "$PULAMA_MAIN" lock </dev/null || die "the keeper in $lk_svc refused the lock"
        done
        [ -n "$lk_any" ] || die "no keeper stands to lock" ;;
      take-fire)
        [ "$#" -eq 1 ] || die "pulama take-fire takes no arguments"
        keeper_settle
        compose --profile pulama exec -T "$(pulama_svc)" node "$PULAMA_MAIN" status </dev/null ;;
      status|tessera)
        if [ "$1" = status ]; then warn_pulama_skew; kukulu_reading; fi
        # light reads the operator's route on a real terminal inside the pūlama, never through a pipe.
        # shellcheck disable=SC2046
        compose --profile pulama exec $(tty_flag) "$(pulama_svc)" node "$PULAMA_MAIN" "$1" ;;
      admit)
        # admit trusts the IMAGE the keeper hears and names no face: the faces a vessel wears are the faces lit there
        # (`pulama light <N>…`, `pulama lock <N>…`). It reads the route the same way.
        [ "$#" -eq 1 ] || die "pulama admit names no face: it admits the image alone; \`pulama light <N>…\` lights a face, \`pulama lock <N>…\` darkens one"
        shift
        # WITH NO TERMINAL THE HOʻĀLA LEI ADMITS (the rite's pre-raise admit, `lares rite kukulu` with no terminal): the keeper hears the
        # image the tag holds, then admits it under the lei, one return, no route. A lei that covers nothing refuses by name, and the
        # rite stops before its raise.
        if [ -z "$HAVE_TTY" ]; then
          stand_pulama
          pa_digest=$(image_id) || pa_digest=""
          [ -n "$pa_digest" ] || die "pulama admit: the tag $IMAGE_REF reads no digest, so nothing admits"
          keeper_admit_by_lei "$pa_digest" || die "pulama admit: $IA_LEI_WHY, so the image $pa_digest stands unadmitted; admit it by hand on a terminal (\`lares pulama admit\`), or string the kukulu lei: $HOALA_LEI_STRING"
          printf 'lares-container: pulama admit: %s stands admitted\n' "$pa_digest" >&2
          exit 0
        fi
        # shellcheck disable=SC2046
        compose --profile pulama exec $(tty_flag) "$(pulama_svc)" node "$PULAMA_MAIN" admit ;;
      recard)
        # recard proves a stale face's OWN route (its light on the vessel refused FaceHoldsNoPrekeySecret) on a real terminal inside
        # the pūlama, which holds its key; one grant rests, and `lares vault recard face=N` at the vessel spends it and arms the light.
        [ "$#" -eq 2 ] || die "pulama recard takes one face ordinal (a number)"
        case "$2" in ''|*[!0-9]*) die "pulama recard takes one face ordinal (a number)" ;; esac
        # shellcheck disable=SC2046
        compose --profile pulama exec $(tty_flag) "$(pulama_svc)" node "$PULAMA_MAIN" recard "$2" ;;
      backup)
        # backup carries face N off the house under its OWN route, typed once on this terminal inside the pūlama: the keeper opens
        # the face root there and binds the bundle under that same route, the vessel cuts the body with the root left out, and the
        # keeper seals it whole. The bundle lands at config/face-N.bundle; one that already stands there refuses before any route.
        [ "$#" -eq 2 ] || die "pulama backup takes one face ordinal (a number)"
        case "$2" in ''|*[!0-9]*) die "pulama backup takes one face ordinal (a number)" ;; esac
        [ ! -e "$HOUSE/config/face-$2.bundle" ] || die "pulama backup: $HOUSE/config/face-$2.bundle already stands; move it aside (a cut never writes over one), then back up again"
        # shellcheck disable=SC2046
        compose --profile pulama exec $(tty_flag) "$(pulama_svc)" node "$PULAMA_MAIN" backup "$2" || exit $?
        # The vessel's half asks no route: it cuts the body, and the pūlama seals the bundle whole.
        # shellcheck disable=SC2046
        waited_exec $(pass_env) -T lares node "$CLI" vault backup "face=$2" "out=/lar/config/face-$2.bundle" </dev/null ;;
      rekey)
        # rekey moves ONE slot (the vessel's tree, or face N's) to a new passphrase: the pūlama reads the slot's current route and
        # the new one twice on this terminal, inside its own container, so no route rides argv, the environment or a file.
        [ "$#" -eq 2 ] || die "pulama rekey takes one slot: vessel, or a face ordinal (a number)"
        case "$2" in vessel) ;; ''|*[!0-9]*) die "pulama rekey takes one slot: vessel, or a face ordinal (a number)" ;; esac
        # shellcheck disable=SC2046
        compose --profile pulama exec $(tty_flag) "$(pulama_svc)" node "$PULAMA_MAIN" rekey "$2" ;;
      unadmit)
        # unadmit ends one image's admission: the route proves on a real terminal inside the pūlama, and a signed
        # tombstone naming the admission's tessera rests; the gate then reads pulama-image-unadmitted.
        [ "$#" -eq 2 ] || die "pulama unadmit takes one image digest (sha256:<64 hex>)"
        case "$2" in sha256:*) hex=${2#sha256:} ;; *) die "pulama unadmit takes one image digest (sha256:<64 hex>)" ;; esac
        case "$hex" in *[!0-9a-f]*|'') die "pulama unadmit takes one image digest (sha256:<64 hex>)" ;; esac
        [ "${#hex}" -eq 64 ] || die "pulama unadmit takes one image digest (sha256:<64 hex>)"
        # shellcheck disable=SC2046
        compose --profile pulama exec $(tty_flag) "$(pulama_svc)" node "$PULAMA_MAIN" unadmit "$2" ;;
      keep-seat)
        # THE KEEP SEAT ON A PŪLAMA HOUSE: the pūlama proves the steward's route on this terminal and answers the WRAPPED
        # seat plus the local signing seed on one stdout line; the shim writes that line VERBATIM as config/keep-seat.json
        # (0600, temp file then rename), since the house CLI reads it whole. The pūlama reads config read-only (its label shelf) and writes nothing there. The signer is
        # secret: it never reaches the screen, a log or argv, only the file.
        reseat=""; [ "${2:-}" = --reseat ] && reseat=yes
        [ "$#" -le 2 ] || die "pulama keep-seat takes only --reseat"
        [ -n "$HAVE_TTY" ] || die "pulama keep-seat reads its route on a terminal; run it on one (nothing seated)"
        seat_file="$HOUSE/config/keep-seat.json"
        if [ -e "$seat_file" ] && [ -z "$reseat" ]; then die "a keep seat already rests at $seat_file; pass --reseat to replace it"; fi
        # THE ROUTE RIDES A FORCED TERMINAL, THE ANSWER A CAPTURE: a captured stdout makes compose drop the pseudo-terminal
        # (`--no-TTY` defaults to "stdout reads no terminal"), and the pūlama then refuses route-needs-a-terminal, so the
        # exec forces one (`--no-TTY=false`): the operator's keystrokes reach the pūlama's pty in raw mode (no echo), while
        # every byte it writes, its own prompt and the seat line, folds into the capture and never reaches the screen. The
        # shim's line below stands as the prompt; the CRLF the pty writes strips before the one seat line is read, and the
        # capture clears at once (a key typed before the pūlama lifts echo lands there, never on screen or in a log).
        printf '%s\n' 'lares-container: the pūlama now reads the steward'"'"'s route to seat the keep: type it, then Enter (typed, unseen)' >&2
        out=$(compose --profile pulama exec --no-TTY=false "$(pulama_svc)" node "$PULAMA_MAIN" keep-seat) || true
        line=$(printf '%s\n' "$out" | tr -d '\r' | grep '^{"op":"keep-seat"' | tail -n 1)
        out=""
        case "$line" in
          *'"reading":"seated"'*) ;;
          *'"reading":"refused"'*) die "the pūlama seated nothing: $(printf '%s' "$line" | sed -e 's/.*"code":"\([^"]*\)".*"message":"\([^"]*\)".*/\1 (\2)/')" ;;
          *) die "the pūlama answered no seat; nothing written" ;;
        esac
        case "$line" in *'"signer":"'*'"seat":{'*|*'"seat":{'*'"signer":"'*) ;; *) die "the pūlama's seat line read malformed; nothing written" ;; esac
        file=$line
        mkdir -p -- "$HOUSE/config" || die "cannot make $HOUSE/config; nothing written"
        tmp="$seat_file.$$.tmp"
        ( umask 077; printf '%s\n' "$file" > "$tmp" ) && chmod 600 "$tmp" && mv -f -- "$tmp" "$seat_file" || { rm -f -- "$tmp"; die "the seat could not be written to $seat_file"; }
        printf 'lares-container: the keep seat rests at %s (0600); a keep now seals under it\n' "$seat_file" >&2 ;;
      *) die "pulama takes down, restand, light [<N>…] [admit=true], lock [<N>…], admit, unadmit <digest>, recard <N>, backup <N>, rekey vessel|<N>, keep-seat, name-successor [<rev>], take-fire, status or tessera" ;;
    esac ;;
  reset)
    [ "$#" -eq 0 ] || die "reset takes no arguments"
    # The hearth's clearing stays the operator's: a harness on this shim's own chain (or its mark) refuses by name before
    # the terminal and the typed word are read. An unread chain falls through to those two, which an AI seat rarely holds.
    [ "$HOST_CHAIN" != ai ] || die "reset refused hand-act-only: an AI seat never clears the hearth; the operator runs tools/lares-container.sh reset at their own terminal (nothing removed)"
    if running_vessel; then die "reset refuses while the lares vessel stands; run tools/lares-container.sh down first"; fi
    [ -n "$HAVE_TTY" ] || die "reset needs a terminal; nothing removed"
    # Compose accepts plain KEY=VALUE lines; reset accepts literal paths alone and resolves symlinks before clearing.
    # IT CLEARS THE HEARTH ALONE: sensoriums, projections, library, config, the env file and the image stay.
    house=$HOUSE
    workspace=$(value_of LARES_WORKSPACE)
    case "$house" in /*) ;; *) die "reset refuses an empty or non-absolute LARES_HOUSE" ;; esac
    case "$workspace" in /*) ;; *) die "reset refuses an empty or non-absolute LARES_WORKSPACE" ;; esac
    house=$(realpath -e -- "$house") || die "reset cannot resolve LARES_HOUSE"
    workspace=$(realpath -m -- "$workspace") || die "reset cannot resolve LARES_WORKSPACE"
    home=$(realpath -m -- "$HOME") || die "reset cannot resolve HOME"
    [ -d "$house" ] || die "reset needs LARES_HOUSE to name a directory"
    case "$house" in /|"$home"|"$workspace"|"$workspace"/*) die "reset refuses unsafe LARES_HOUSE: $house" ;; esac
    case "$workspace/" in "$house/"*) die "reset refuses LARES_HOUSE containing LARES_WORKSPACE: $house" ;; esac
    case "$home/" in "$house/"*) die "reset refuses LARES_HOUSE containing HOME: $house" ;; esac
    hearth=$(realpath -e -- "$house/hearth") || die "reset finds no hearth at $house/hearth; nothing removed"
    [ "$hearth" = "$house/hearth" ] || die "reset refuses a hearth that resolves outside LARES_HOUSE ($hearth); nothing removed"
    [ -d "$hearth" ] || die "reset needs $house/hearth to name a directory"
    # Any running container that binds the hearth holds the store: a founding run, a harness, a hand-started one.
    holders=$(docker ps -q --filter "volume=$hearth") || die "cannot read running containers (docker ps failed); nothing removed"
    [ -z "$holders" ] || die "reset refuses while a running container binds $hearth: $holders"
    printf 'LARES_HOUSE: %s\nReset removes every entry inside %s (the pūlama'"'"'s hearth/pulama with it); the hearth directory itself, sensoriums, faces, realms, library, config, the env file and the image stay.\nThe faces and realms stay, and with them the private memory of every face in cleartext (%s/faces/<pet>/wikis/*, bags/*, and each realm under %s/realms/<pet>/): a re-founding never clears them, and the next founding and each persona new under the same pet-name ingest them again, idempotently. An export (lares export <dest>) carries that memory to another machine; a bundle exported under %s/config stays, and so does its import journal (keyed by the faces it landed on, so the re-founded faces import it afresh); the next export names those folders and the step that clears them.\nType re-found to proceed: ' "$house" "$hearth" "$house" "$house" "$house"
    IFS= read -r answer || die "reset confirmation not read; nothing removed"
    [ "$answer" = re-found ] || die "reset confirmation did not match; nothing removed"
    failed=""
    for entry in "$hearth"/* "$hearth"/.[!.]* "$hearth"/..?*; do
      [ -e "$entry" ] || [ -L "$entry" ] || continue
      if ! rm -rf -- "$entry"; then
        printf 'lares-container: cannot remove %s; clear it with its owner or administrator, then run reset again (no sudo runs here)\n' "$entry" >&2
        failed=yes
      fi
    done
    [ -z "$failed" ] || exit 1
    printf '%s\n' 'lares-container: hearth cleared; sensoriums, faces, realms, library and config stand; the hearth can be founded again.' ;;
  logs)  compose logs "$@" lares ;;
  build)
    at=HEAD
    if [ "${1:-}" = --at ]; then [ "$#" -ge 2 ] || die "build --at wants a revision"; at=$2; shift 2; fi
    ai_restand_gate build; build_image "$at" "$@" ;;
  found)
    ensure_house
    if [ -n "$PULAMA_MODE" ]; then
      # THE FOUNDING RUNS UNDER THE PŪLAMA'S CUSTODY (operator ruling 2026-12-09): the keeper stands unlit and hears the image,
      # then the founding verb runs inside the keeper's container on this terminal. It reads the route ONCE, seals the vessel and
      # every face it names, and lights the keeper by that same route at its hand door (admitting the image), so `up` asks
      # nothing. No vessel stands meanwhile, and none ever holds the route.
      if running_vessel; then die "a founding runs with no vessel standing; run tools/lares-container.sh down first (nothing founded)"; fi
      [ -n "$HAVE_TTY" ] || die "the founding reads your route on a terminal inside the pūlama; run it on one (nothing founded)"
      stand_pulama
      # shellcheck disable=SC2046
      compose --profile pulama exec $(pass_env) "$(pulama_svc)" node "$CLI" vessel found skip-build=true root=/lar genesis=/app/genesis "$@"
    else
      # shellcheck disable=SC2046
      waited_run $(pass_env) $(tty_flag) offline vessel found skip-build=true root=/lar genesis=/app/genesis "$@"
    fi ;;
  vessel)
    observing=""
    for arg in "$@"; do if [ "$arg" = observe=true ]; then observing=yes; fi; done
    case "${1:-}" in
      stand)
        [ -n "$observing" ] || ai_restand_gate "vessel stand"
        if [ -n "$observing" ]; then follow_up=""; route_cli "$verb" "$@"
        elif [ "$#" -gt 1 ]; then route_cli "$verb" "$@"
        else
          # The no-argument acting stand belongs to the host: it stands, restarts on a `restand` verdict, or prints
          # the standing. Option-bearing forms go to the CLI, which owns their validation and execution.
          # THE BOOT ORDER holds here as at `up`: the keeper stands and lights first, the image stands admitted (or the tag steps
          # back, or the stand stops and names the admit), then the vessel composes and the keeper's dial opens it.
          if ! running_vessel; then
            ensure_house; stand_pulama
            if [ -n "$PULAMA_MODE" ]; then
              keeper_light || printf 'lares-container: the keeper stays dark: %s; the vessel stands at the locked floor until it lights\n' "$KL_WHY" >&2
              admitted_image_or_name || die "vessel stand stops before a vessel starts: $IA_WHY (nothing started)"
              [ -z "$IA_STEPPED" ] || stand_pulama
            fi
            vs_svcs=$(raise_services "") || exit 2
            # shellcheck disable=SC2086
            compose up -d --wait $vs_svcs; warn_image_revision; unlock_or_name
          elif ! observe_standing || ! verdict_known; then die "the standing vessel answered no verdict"
          elif verdict_restand; then lift_vessel
          else printf '%s\n' "$observe_output"; fi
        fi ;;
      # Stopping the daemon stops the container's main process: a host act. A fallen engine reads the signal as the hand's
      # stop: it clears the restart count (and the holds it carries) and exits 0.
      stop) [ "$#" -eq 1 ] || die "vessel stop takes no option through this shim"; ai_restand_gate "vessel stop"; compose stop lares ;;
      # THE STEP-IN READ asks no standing verdict after it: a fallen engine answers none, and the read reads its files.
      read) vessel_read "$@" ;;
      # THE RELEASE HOLDS THE STORE: a standing container refuses here, naming the stop, before anything execs; a stopped
      # one hands the act to the offline door, whose CLI claims the store for it.
      release)
        # A PAUSED container still holds the store (its process stands frozen mid-act), so it reads as standing here.
        if running_vessel || [ -n "$(compose ps -q --status paused lares 2>/dev/null)" ]; then die "vessel release holds the store, and a vessel stands; stop it first with \`lares vessel stop\`, then release again"; fi
        route_cli "$verb" "$@" ;;
      rite) route_cli "$verb" "$@" ;;
      *) route_cli "$verb" "$@" ;;
    esac ;;
  lei)
    # THE LEI HAND DOOR UNDER A PŪLAMA (#269): the pūlama opens no document, so the vessel reads the act's terms (the
    # face, and for a restring the line's tip), the pūlama reads the route on THIS terminal and signs one record, and the
    # vessel lands it. The signing's terminal output shows here as it runs (its prompt among it); the answer is the last
    # object it prints, from its opening brace at the line's start to the end, joined onto one line. A signing that answers
    # no record lands nothing. Without a pūlama, every lei act routes as before.
    #
    # ONE KUKULU LEI (operator ruling, 2026-12-03 late: "the kukulu lei covers all the needed ocaps"): the kukulu lei carries every
    # raise ocap, and its KEEPER HALF (the sealed restart slot the keeper's own records hold, which wakes a restarted keeper and admits
    # a raise's image) strings and unstrings WITH it under the same hand act. The hoʻāla lei's own verbs stand burned: no second lei.
    lei_rite=""; lei_returns=""; lei_yes=""
    for lei_arg in "$@"; do
      case "$lei_arg" in rite=*) lei_rite=${lei_arg#rite=} ;; returns=*) lei_returns=${lei_arg#returns=} ;; yes=true) lei_yes=--yes ;; esac
    done
    if [ "$lei_rite" = hoala ]; then
      die "lei ${1:-} rite=hoala refused: the hoʻāla lei folded into the kukulu lei: its keeper half strings and unstrings with it: lares lei ${1:-kui} rite=kukulu (nothing moved)"
    fi
    case "${1:-}" in
      kui|restring|unstring)
        if [ -n "$PULAMA_MODE" ]; then
          act=$1
          [ -n "$HAVE_TTY" ] || die "lei under a pūlama reads its route on a terminal; run it on one (nothing signed)"
          # shellcheck disable=SC2046
          terms=$(compose exec $(pass_env) -T lares node "$CLI" lei terms "$@" </dev/null) || exit $?
          # ONE PROOF: a kukulu kui readies its keeper half here, before the route reads, and the one exec below strings both halves.
          KH_ARGS=""
          if [ "$lei_rite" = kukulu ] && [ "$act" = kui ]; then kukulu_keeper_half kui "$lei_returns" "$lei_yes"; fi
          # The answer rides a pipe (tee, then the last printed object), and a captured stdout makes compose drop the pty, so the
          # exec forces one (`--no-TTY=false`): the pūlama reads the route on the operator's terminal.
          # shellcheck disable=SC2086
          answer=$(compose --profile pulama exec --no-TTY=false "$(pulama_svc)" node "$PULAMA_MAIN" lei "$act" "$terms" $KH_ARGS | tee /dev/stderr | tr -d '\r' | awk '/^\{/ { seen = 1; answer = "" } seen { answer = answer $0 } END { if (seen) print answer }')
          [ -n "$answer" ] || die "the pūlama signed nothing; nothing lands"
          lk_reading=""
          [ -z "$KH_ARGS" ] || lk_reading=$(printf '%s' "$answer" | tr -d ' \t\n' | sed -n 's/.*"keeper":{[^}]*"reading":"\([a-z-]*\)".*/\1/p')
          # shellcheck disable=SC2046
          lk_rc=0; waited_exec $(pass_env) -T lares node "$CLI" lei land "$answer" </dev/null || lk_rc=$?
          if [ "$lk_rc" != 0 ]; then
            # A VESSEL HALF THAT LANDS NOTHING UNDOES THE KEEPER HALF the one signing strung: no keeper half outlives its vessel half.
            if [ "$lk_reading" = strung ]; then
              printf '%s\n' 'lares-container: the vessel half landed nothing, so the keeper half the same route strung gets unstrung; string the kukulu lei again' >&2
              kukulu_keeper_half unstring >/dev/null || true
            fi
            exit "$lk_rc"
          fi
          # THE KUKULU LEI'S KEEPER HALF moved with the vessel half: a kui strung it under the same route, an unstring ends it.
          if [ "$lei_rite" = kukulu ] && [ "$act" = unstring ]; then kukulu_keeper_half unstring; exit $?; fi
          if [ -n "$KH_ARGS" ]; then
            if [ "$lk_reading" = strung ]; then printf '%s\n' 'lares-container: one route, both halves strung: the vessel half landed, and the keeper half rests sealed under the same proof' >&2; exit 0; fi
            die "the vessel half stands strung; the keeper half refused (${lk_reading:-no answer}); its cure: light the keeper (\`lares rite hoala\` on a terminal) or raise it with its device volume (\`lares rite kukulu\`), then $HOALA_LEI_STRING"
          fi
          exit 0
        fi ;;
    esac
    route_cli "$verb" "$@" ;;
  kahua)
    # A KAHUA HAND ACT UNDER A PŪLAMA, in the lei pattern: the vessel holds no face root, so `kahua lift|withdraw|carry …` reads
    # the terms in the vessel (`terms=true`: every gate, the preview and the digest typed back on THIS terminal, then ONE line naming
    # the face, the record's kind and the one unsigned act), the pūlama checks it, reads the route on this terminal and its face
    # root signs that one record (`sign`), and the vessel lands it (`land=`), building the act afresh and landing it only over a
    # byte-equal body. Neither vessel step asks a passphrase. Without a pūlama, or for any other kahua act, it routes as before.
    if [ -n "$PULAMA_MODE" ] && { [ "${1:-}" = lift ] || [ "${1:-}" = withdraw ] || [ "${1:-}" = carry ]; }; then
      kh_hand=""
      for kh_arg do case "$kh_arg" in terms=*|land=*) kh_hand=yes ;; esac; done
      if [ -z "$kh_hand" ]; then
        [ -n "$HAVE_TTY" ] || die "kahua $1 under a pūlama reads its route on a terminal; run it on one (nothing signed)"
        # The terms read rides a pty (the preview and its typed-back digest read here); the terms line is the last `{"face":` line.
        # shellcheck disable=SC2046
        terms=$(compose exec --no-TTY=false $(pass_env) lares node "$CLI" kahua "$@" terms=true | tee /dev/stderr | tr -d '\r' | awk '/^\{"face":/ { line = $0 } END { if (line != "") print line }')
        [ -n "$terms" ] || die "the vessel named nothing for the pūlama to sign (its answer above); nothing signed"
        answer=$(compose --profile pulama exec --no-TTY=false "$(pulama_svc)" node "$PULAMA_MAIN" sign "$terms" | tee /dev/stderr | tr -d '\r' | awk '/^\{/ { seen = 1; answer = "" } seen { answer = answer $0 } END { if (seen) print answer }')
        [ -n "$answer" ] || die "the pūlama signed nothing; nothing lands"
        # shellcheck disable=SC2046
        waited_exec $(pass_env) -T lares node "$CLI" kahua "$@" land="$answer" </dev/null
        exit $?
      fi
    fi
    route_cli "$verb" "$@" ;;
  nexus)
    # THE OFFERING'S SIGNATURE UNDER A PŪLAMA, in the lei pattern: the vessel holds no face root, so `nexus publish plugins …
    # apply=true` reads the terms in the vessel (the face and the closed descriptor its root signs: `terms=true`), the pūlama reads
    # the route on THIS terminal and its face root signs that one descriptor (`publish`), and the vessel lands the signed
    # offering over the same source (`land=`). The answer is the last object the signing prints, joined onto one line; a
    # signing that answers no offering lands nothing. Without a pūlama, or without apply=true, every nexus act routes as before.
    if [ -n "$PULAMA_MODE" ] && [ "${1:-}" = publish ] && [ "${2:-}" = plugins ]; then
      np_apply=""
      for np_arg do [ "$np_arg" = apply=true ] && np_apply=yes; done
      if [ -n "$np_apply" ]; then
        [ -n "$HAVE_TTY" ] || die "nexus publish under a pūlama reads its route on a terminal; run it on one (nothing signed)"
        np_count=$#; np_i=0
        while [ "$np_i" -lt "$np_count" ]; do
          np_arg=$1; shift; np_i=$((np_i + 1))
          [ "$np_arg" = apply=true ] || set -- "$@" "$np_arg"
        done
        # shellcheck disable=SC2046
        terms=$(compose exec $(pass_env) -T lares node "$CLI" nexus "$@" terms=true </dev/null) || exit $?
        answer=$(compose --profile pulama exec --no-TTY=false "$(pulama_svc)" node "$PULAMA_MAIN" publish "$terms" | tee /dev/stderr | tr -d '\r' | awk '/^\{/ { seen = 1; answer = "" } seen { answer = answer $0 } END { if (seen) print answer }')
        [ -n "$answer" ] || die "the pūlama signed nothing; nothing lands"
        # shellcheck disable=SC2046
        waited_exec $(pass_env) -T lares node "$CLI" nexus "$@" land="$answer" </dev/null
        exit $?
      fi
    fi
    route_cli "$verb" "$@" ;;
  rite)
    # `rite hoala` is the host's own walk (it stands and wakes containers); every other rite routes as any CLI verb does.
    case "${1:-}" in
      hoala|hoʻāla) shift; hoala_verb "$@" ;;
      *) route_cli "$verb" "$@" ;;
    esac ;;
  wear)
    # `lares wear N` moves the daemon mount inside the lent set and asks no route; a wear that landed names the face the
    # operator wears, which the shim keeps for the next stand.
    if route_cli "$verb" "$@"; then rc=0; else rc=$?; fi
    if [ "$rc" -eq 0 ]; then
      for arg in "$@"; do case "$arg" in ''|*[!0-9]*) ;; *) remember_worn_face "face=$arg"; break ;; esac; done
    fi
    exit "$rc" ;;
  vault)
    # A `vault unlock face=N` that landed names the face the operator wears: the shim keeps it for the next stand.
    # Under a pūlama the unlock runs detached from this terminal: the route goes to the pūlama (its light, `keeper_light`), never
    # into a vessel's prompt.
    if [ -n "$PULAMA_MODE" ] && [ "${1:-}" = unlock ]; then
      attached=$HAVE_TTY; HAVE_TTY=""
      if route_cli "$verb" "$@" </dev/null; then rc=0; else rc=$?; fi
      HAVE_TTY=$attached
      # A SILENT OR DARK KEEPER SPENDS NO TRY, AND THE UNLOCK FALLS THROUGH TO ITS LIGHT. Where the dial found no session, the
      # keeper stands first and lights by the cheapest living answer (the hoʻāla lei, else the hand's route ONCE on this
      # terminal), and where this run lit it the vessel dials once more. The route goes to the keeper alone, never the vessel.
      if [ "$rc" -ne 0 ] && running_vessel; then
        [ "$(pulama_state)" = running ] || { ensure_house; compose --profile pulama up -d --no-recreate "$(pulama_svc)" >&2 || true; }
        if keeper_light && [ -n "$KL_BY" ]; then
          HAVE_TTY=""
          if route_cli "$verb" "$@" </dev/null; then rc=0; else rc=$?; fi
          HAVE_TTY=$attached
        elif [ -n "$KL_WHY" ]; then printf 'lares-container: the keeper stays dark: %s\n' "$KL_WHY" >&2; fi
      fi
    elif route_cli "$verb" "$@"; then rc=0; else rc=$?; fi
    if [ "$rc" -eq 0 ] && [ "${1:-}" = unlock ]; then
      remember_worn_face "$@"
      # An unlock under a pūlama that named no face can leave faces lent and none worn: the shim wears the last one.
      if [ -n "$PULAMA_MODE" ] && [ -z "$face" ] && none_worn; then wear_last_face; fi
      # THE UNLOCK'S FACE REACHES THE PŪLAMA. The pūlama keeps the face worn in memory and wears it again after a restart,
      # and only `wear` writes that memory, never the unlock: the shim follows a named face with `wear N`, the chain `up`
      # walks, so the pūlama's memory and the face this shim keeps name one face.
      case "$face" in
        ''|*[!0-9]*) ;;
        *) if [ -n "$PULAMA_MODE" ]; then
             # shellcheck disable=SC2046
             waited_exec $(pass_env) -T lares node "$CLI" wear "$face" </dev/null || printf 'lares-container: the vessel opened h%s, but the wear that tells the pūlama refused; a restart re-wears the face last worn: run `lares-container.sh wear %s`\n' "$face" "$face" >&2
           fi ;;
      esac
    fi
    exit "$rc" ;;
  persona)
    # A FACE AFTER THE FOUNDING FOUNDS AT THE KEEPER (operator ruling 2026-12-09): under the pūlama the vessel never sees a route, so
    # `persona new N` for a face no custody stands for walks the keeper's founding first, then hands the vessel the naming and the
    # pour. The floor index (plaintext, outside every seal) says whether face N stands; the host's node reads it.
    if [ -n "$PULAMA_MODE" ] && [ "${1:-}" = new ]; then
      pn_n=${2:-}
      case "$pn_n" in ''|*[!0-9]*) route_cli "$verb" "$@"; exit $? ;; esac
      pn_name=""
      for arg in "$@"; do case "$arg" in name=*) pn_name=${arg#name=} ;; esac; done
      pn_index="$HOUSE/hearth/identity/face-index.json"
      command -v node >/dev/null 2>&1 || die "persona new reads the floor index with the host's node, and none answers here; nothing founded"
      if ! node -e 'const f=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).faces[Number(process.argv[2])]; process.exit(f && f.fcid ? 0 : 1)' "$pn_index" "$pn_n" 2>/dev/null; then
        [ -n "$pn_name" ] || die "persona new $pn_n needs the face's private label: name='<pet>' (nothing founded)"
        [ -n "$HAVE_TTY" ] || die "face h$pn_n founds at the pūlama on your terminal (your route once); run tools/lares-container.sh persona new $pn_n name=<pet> on one (nothing founded)"
        printf 'lares-container: face h%s founds at the pūlama: the vessel stands down, the keeper founds, lights and admits the face by your route (once), then the vessel stands again and names it\n' "$pn_n" >&2
        if running_vessel; then D_VESSEL_ONLY=yes; down_vessel || die "the vessel did not stand down, so face h$pn_n founded nothing"; D_VESSEL_ONLY=""; fi
        ensure_house; stand_pulama
        # shellcheck disable=SC2046
        compose --profile pulama exec $(pass_env) "$(pulama_svc)" node "$CLI" vessel found skip-build=true root=/lar genesis=/app/genesis face="$pn_n" name="$pn_name" || die "face h$pn_n did not found at the pūlama; the vessel stays down (tools/lares-container.sh up stands it)"
        up_verb || die "face h$pn_n stands founded at the pūlama, and the vessel did not stand again: tools/lares-container.sh up, then persona new $pn_n name=$pn_name"
      fi
    fi
    route_cli "$verb" "$@" ;;
  *) route_cli "$verb" "$@" ;;
esac
