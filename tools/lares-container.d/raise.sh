# THE STAND (`up`, and the rebuild's stand): the moved-image down path, the pūlama, the vessel healthy, the revision and
# image lines, then the unlock or the hint. Inside a rebuild under a pūlama the unlock waits for the admit.
REBUILDING=""
up_forge_alone() { # reads up_verb's workspace_files; the forge's binds match the full up's, so its config hash reads the same
  if [ -n "$workspace_files" ]; then
    override=$(mktemp)
    printf 'services:\n  forge-node:\n    volumes:%s\n' "$workspace_files" > "$override"
    fa_svcs=$(raise_services "$override") || return 2
  else
    fa_svcs=$(raise_services "") || return 2
  fi
  case " $fa_svcs " in
    *" forge-node "*) ;;
    *) printf '%s\n' 'lares-container: up forge: the plan above names no forge to raise; nothing raised, and the vessel stands untouched' >&2; return 0 ;;
  esac
  printf '%s\n' 'lares-container: up forge: the forge raises alone; the vessel stands untouched' >&2
  if [ -n "$override" ]; then
    if [ -n "$ENV_ARGS" ]; then docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE_PATH" -f "$override" up -d --wait --no-deps forge-node
    else docker compose --env-file /dev/null -f "$COMPOSE_FILE_PATH" -f "$override" up -d --wait --no-deps forge-node; fi
  else
    compose up -d --wait --no-deps forge-node
  fi
  sh "$HERE/house-agent.sh" status house="$HOUSE" >&2 || :
}
# THE FORGE FINISHES ALONE (vulcan-benches, KUKULU TAKES THREE CYCLES): `up forge` raises the forge by the same plan and binds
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
      capture=*)
        c_arg=${1#capture=}
        [ -n "$c_arg" ] || die "capture= wants a directory"
        dir=$(CDPATH= cd -- "$c_arg" 2>/dev/null && pwd -P) || die "capture=: $c_arg is no directory"
        case "$dir" in
          /|/home|"$(CDPATH= cd -- "${HOME:-/nonexistent}" 2>/dev/null && pwd -P)") die "capture= refuses $dir — name a session root inside it, never a home directory whole" ;;
        esac
        [ ! -S "$dir" ] || die "capture= refuses $dir — it holds a socket, not a session root"
        # The path rides the override as a single-quoted YAML scalar (a quote doubles, nothing else escapes), with
        # each dollar sign doubled so compose reads it as a literal and interpolates nothing.
        case "$dir" in *"
"*) die "capture= refuses a path that holds a newline" ;; esac
        yaml_dir=$(printf '%s' "$dir" | sed -e "s/'/''/g" -e 's/\$/$$/g')
        n=$((n + 1))
        files="$files
      - type: bind
        source: '$yaml_dir'
        target: /capture/$n
        read_only: true"
        shift ;;
      workspace=*)
        workspace_bind "${1#workspace=}"
        shift ;;
      *) die "up takes forge, capture=<dir> and workspace=<name>=<dir>, and \"$1\" names none of them" ;;
    esac
  done
  configured=$(value_of LARES_WORKSPACES)
  if [ -n "$configured" ]; then
    old_ifs=$IFS; IFS=';'
    for pair in $configured; do IFS=$old_ifs; [ -z "$pair" ] || workspace_bind "$pair"; IFS=';'; done
    IFS=$old_ifs
  fi
  if [ -n "$FORGE_ALONE" ]; then
    [ -z "$files" ] || die "up forge takes no capture=: a capture binds the vessel, which this act leaves standing"
    up_forge_alone; return $?
  fi
  down_if_moved
  stand_pulama
  # THE BOOT ORDER (steps 2 and 3), outside a rebuild or a hoʻāla, which walk their own: the keeper lights by the cheapest living
  # answer BEFORE the vessel composes, and where no vessel stands yet, the image the tag names stands admitted, or the tag steps
  # back to the admitted one, or the stand stops before a vessel starts and names the admit.
  if [ -z "$REBUILDING" ]; then
    keeper_light || printf 'lares-container: the keeper stays dark: %s; the vessel stands at the locked floor until it lights\n' "$KL_WHY" >&2
    if ! running_vessel; then
      admitted_image_or_name || die "up stops before a vessel starts: $IA_WHY (nothing started)"
      [ -z "$IA_STEPPED" ] || stand_pulama
    fi
  fi
  # THE HELD DIGEST RETURNS RIGHT BEFORE THE VESSEL COMPOSES (vulcan.roots.the-digest-split): the keeper's restand, its waking and
  # any act beside the rite ran since the rebuild's first hold, and compose resolves the tag only here.
  [ -z "$REBUILDING" ] || hold_staged_digest at-up
  if [ -n "$files$workspace_files" ]; then
    override=$(mktemp)
    printf 'services:\n  lares:\n    volumes:%s%s\n' "$files" "$workspace_files" > "$override"
    if [ -n "$workspace_files" ]; then printf '  forge-node:\n    volumes:%s\n' "$workspace_files" >> "$override"; fi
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
  if [ -n "$REBUILDING" ]; then return 0; fi
  dial_or_name
  pour_lit_faces
  land_forge_shards
  turn_helpers
  stand_porch
  pour_host_outbox
  sh "$HERE/house-agent.sh" status house="$HOUSE" >&2 || :
}

# A hand pours the line of the wiki it writes to; the raise pours every line the host's outbox still holds, beside the raise.
pour_host_outbox() {
  po_live="$HOUSE/cli/current/packages/lares-cli/dist/src/outbox-live.js"
  [ -f "$po_live" ] && command -v node >/dev/null 2>&1 || return 0
  LARES_HOUSE="$HOUSE" node --input-type=module -e 'await (await import(process.argv[1])).pourBeforeCall()' "$po_live" </dev/null >&2 &
}

# THE STAND'S POUR (operator ruling 2026-12-13, lay-and-bundle-burn): once the vessel holds its key, `lares wear pour=true` wears
# each lit face settled once, writes its label off the pet-name its founding sealed, and rests on the face worn (else face 0), so
# the founding road reads found -> up -> census and no `persona new` walks a face the founding sealed. The pour runs idempotently;
# a pour that did not land whole names its face, and the vessel stands either way. The `up` a hand types then answers 6: the house
# stands, and a face still waits for its files.
POUR_TORN=""
pour_lit_faces() {
  key_held || return 0
  # shellcheck disable=SC2046
  if waited_exec $(pass_env) -T lares node "$CLI" wear pour=true </dev/null; then return 0; fi
  printf '%s\n' 'lares-container: the stand'"'"'s pour did not land whole (the lines above name each face); `lares wear N pour=true` pours one again, and the vessel stands' >&2
  POUR_TORN=yes
}

# THE STAND LANDS THE FORGE SHARDS (forge.shards.land): a founding clears the hearth, and the shard records rest in no mirror, so
# nothing but a hand ever carried them back and `lares lar:///forge.law.ash-list` refused `forge-shards-absent`. Once the vessel holds
# its key, the host lands them from this checkout through its own `lares` (the vessel image carries no tools/). The land is
# idempotent (it writes what differs); a land that failed names its cure, and the vessel stands either way.
land_forge_shards() {
  key_held || return 0
  [ -f "$HERE/forge-shards.mjs" ] || return 0
  command -v node >/dev/null 2>&1 && command -v lares >/dev/null 2>&1 || { printf "%s\n" "lares-container: the forge shards stay unlanded (no host node or lares on PATH); run \`node tools/forge-shards.mjs land\` from the checkout" >&2; return 0; }
  if node "$HERE/forge-shards.mjs" land </dev/null >/dev/null; then return 0; fi
  printf "%s\n" "lares-container: the forge shards did not land (the lines above name why); \`node tools/forge-shards.mjs land\` lands them again, and the vessel stands" >&2
}

# THE HELPER SERVICE TAKES THE RAISE'S CODE WITHOUT FALLING (tools/agathodaemon-hand.mjs): a container this raise left standing still runs the
# code it first read, so SIGHUP has it read its file again in the same process, and every helper beneath it works on.
turn_helpers() {
  case " $up_svcs " in *" agathodaemon "*) return 0 ;; esac
  th_id=$(compose ps -q --status running agathodaemon 2>/dev/null | tr -d '\r' | sed -n '1p') || th_id=""
  [ -n "$th_id" ] || return 0
  docker kill --signal=HUP "$th_id" >/dev/null || printf '%s\n' 'lares-container: the helper service kept its old code (above); the next raise turns it, and the vessel stands' >&2
}

# THE PORCH STANDS BESIDE EACH RAISE (lar:///ha.ka.ba/memory/rulings/the-lanai-stands-beside-the-house): the lanai's keeper runs on
# the host, never in a container, so the raise's own tail stands it here, no verb of its own. The keeper's `stand` holds the whole
# act (tools/porch-keeper.mjs `standPorch`): it stops the keeper the house's owner record names, starts one on the release
# `cli/current` names, and rests its pid and log under `$HOUSE/run/porch`. A stand that failed names its cure; the vessel stands
# either way.
stand_porch() {
  [ -f "$HERE/porch-keeper.mjs" ] || return 0
  [ -e "$HOUSE/cli/current" ] || { printf '%s\n' 'lares-container: the porch keeper stays dark: no released CLI tree stands at $LARES_HOUSE/cli/current (`pnpm run build:host` cuts one), and the keeper stands only on a release' >&2; return 0; }
  command -v node >/dev/null 2>&1 || { printf '%s\n' 'lares-container: the porch keeper stays dark (no host node on PATH); `LAR_ROOT=<house> node tools/porch-keeper.mjs stand` stands it' >&2; return 0; }
  if LAR_ROOT="$HOUSE" node "$HERE/porch-keeper.mjs" stand </dev/null >&2; then return 0; fi
  printf '%s\n' 'lares-container: the porch keeper did not stand (above); `LAR_ROOT=<house> node tools/porch-keeper.mjs stand` stands it again, and the vessel stands' >&2
}

pulama_restand() {
  # THE PŪLAMA RE-STANDS ON THE IMAGE THAT STANDS. `up` never recreates a lit pūlama, so after a `build` this verb
  # does: with no vessel standing (down first), it locks a running pūlama (every session drops, every key zero-fills),
  # then recreates it on the current image. It stands unlit: `lares pulama light admit=true` lights it by the operator's
  # route and admits the image under the same proof. It reads no route and types none.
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
  else printf 'lares-container: the pūlama stands unlit on %s; `lares pulama light admit=true` on a terminal lights it by your route and admits the image under the same proof\n' "${restand_digest:-$restand_image}" >&2; fi
}

