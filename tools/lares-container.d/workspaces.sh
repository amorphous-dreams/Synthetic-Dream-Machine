# DAM: carries workspace binds and the compose raise plan; reads the host house and writes the existing compose override.
# A WORKSPACE (cabal-realm#/the-working-layer): an operator-configured directory a private wiki's workspace mirror rests in,
# bound read-write at `/lar/workspaces/<name>` (a wiki's share line names it: `lares wiki share <wiki> workspace=<name>`).
# They come from `workspace=<name>=<dir>` on `up` and from LARES_WORKSPACES (the environment or the env file: `;`-separated
# `<name>=<dir>` pairs, so they stand on every up). A workspace inside LARES_HOUSE/hearth refuses by name: a re-founding
# clears the hearth. The checkout and LARES_WORKSPACE bind like any directory (founding road rank 4j: the checkout counts as
# the cabal's working surface). A name binds once.
workspace_names=" "
workspace_bind() { # $1 = name=dir; appends one bind to $workspace_files
  pair=$1
  case "$pair" in *=*) ;; *) die "workspace= wants <name>=<dir>, and \"$pair\" names no '='" ;; esac
  name=${pair%%=*}; wdir=${pair#*=}
  printf '%s' "$name" | grep -Eq '^[a-z0-9][a-z0-9._-]{0,63}$' || die "workspace=: \"$name\" names no workspace (lower-case letters, digits, '.', '_' and '-')"
  case "$workspace_names" in *" $name "*) die "workspace=: \"$name\" binds once" ;; esac
  real=$(realpath -e -- "$wdir" 2>/dev/null) || die "workspace=$name: $wdir is no directory"
  case "$real" in /tmp/*) printf 'lares-container: workspace=%s rests under /tmp; a restart can take it and the containers will not start\n' "$name" >&2 ;; esac
  [ -d "$real" ] || die "workspace=$name: $wdir is no directory"
  hearth_real=$(realpath -m -- "$HOUSE/hearth")
  case "$real/" in "$hearth_real/"*) die "workspace=$name refuses $real — it rests inside the hearth ($hearth_real)" ;; esac
  case "$real" in *"
"*) die "workspace= refuses a path that holds a newline" ;; esac
  yaml_dir=$(printf '%s' "$real" | sed -e "s/'/''/g" -e 's/\$/$$/g')
  workspace_names="$workspace_names$name "
  workspace_files="$workspace_files
      - type: bind
        source: '$yaml_dir'
        target: /lar/workspaces/$name"
}

# THE RAISE PLAN: an `up` names the vessel, and
# names the forge and the helper service only where its own image moved (the id its container runs against the id its tag holds), its own service
# definition moved (the config hash its container carries against `compose config --hash`), or no forge stands; a forge a live
# body still works in holds until the raise after that body exits (`bodies:<service>=`, read inside that service). One line per
# container names what the raise does to it and why. Where no node or no tool answers, both raise as compose reads them.
raise_services() { # $1 = an override file, or nothing; prints the services the up names, the vessel first
  if [ ! -f "$HERE/raise-plan.mjs" ] || ! command -v node >/dev/null 2>&1; then printf 'lares forge-node agathodaemon'; return 0; fi
  if [ -n "$1" ]; then rp_hashes=$(compose -f "$1" config --hash lares,forge-node,agathodaemon 2>/dev/null) || rp_hashes=""
  else rp_hashes=$(compose config --hash lares,forge-node,agathodaemon 2>/dev/null) || rp_hashes=""; fi
  rp_hashes=$(printf '%s\n' "$rp_hashes" | tr -d '\r')
  rp_words=""
  set --
  for rp_svc in lares forge-node agathodaemon; do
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
    # A FORGE THAT STAYS GETS NO QUESTION: its image and its definition read unmoved, so the plan keeps it whatever works inside, and
    # a forge too busy to answer keeps no vessel down (lar:///ha.ka.ba/kina/one-hung-read-froze-the-forge).
    rp_stays=""
    [ -z "$rp_ri" ] || [ -z "$rp_rh" ] || [ "$rp_ri" != "$rp_ti" ] || [ "$rp_rh" != "$rp_th" ] || rp_stays=1
    if [ "$rp_svc" != lares ] && [ -n "$rp_id" ] && [ -z "$rp_stays" ]; then
      rp_err=$(mktemp)
      if [ "$rp_svc" = forge-node ]; then rp_bodies=$(docker exec -i "$rp_id" node --input-type=module - < "$HERE/forge-bodies.mjs" 2>"$rp_err") || rp_bodies='!'
      else rp_bodies=$(docker exec "$rp_id" node /app/tools/agathodaemon-hand.mjs bodies </dev/null 2>"$rp_err") || rp_bodies='?'; fi  # unread: the plan holds this one service and the rest raises
      if [ "$rp_bodies" = '!' ]; then
        rp_why=$(tr -d '\r' < "$rp_err" | awk 'NF { l = $0 } END { print l }'); rm -f "$rp_err"
        printf 'lares-container: raise stops: the live bodies inside %s (%s) read unknown: %s; nothing raised. An unknown never licenses a kill: cure the cause, or stop that container by hand once its bodies end, then raise again\n' "$rp_svc" "$rp_id" "${rp_why:-the reader exited with no cause}" >&2
        return 2
      fi
      rm -f "$rp_err"
      rp_bodies=$(printf '%s' "$rp_bodies" | tr -d '\r\n')
      rp_words="$rp_words bodies:$rp_svc=${rp_bodies:--}"
    fi
  done
  # shellcheck disable=SC2086
  rp_up=$(node "$HERE/raise-plan.mjs" plan $rp_words "$@") || { printf 'lares forge-node agathodaemon'; return 0; }
  rp_list=lares
  for rp_s in $rp_up; do [ "$rp_s" = lares ] || rp_list="$rp_list $rp_s"; done
  printf '%s' "$rp_list"
}

# THE RESTART KEEPS THE WORKSPACES: compose recreates a container whose configuration moved, so a restart's `up` carries every
# LARES_WORKSPACES bind, as the operator's `up` did. A workspace named by `workspace=` alone rides that one `up`.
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
  printf 'services:\n  lares:\n    volumes:%s\n  forge-node:\n    volumes:%s\n' "$workspace_files" "$workspace_files" > "$ws_override"
  ws_svcs=$(raise_services "$ws_override") || { rm -f "$ws_override"; return 2; }
  # shellcheck disable=SC2086
  if [ -n "$ENV_ARGS" ]; then docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE_PATH" -f "$ws_override" up -d --wait $ws_svcs; ws_rc=$?
  else docker compose --env-file /dev/null -f "$COMPOSE_FILE_PATH" -f "$ws_override" up -d --wait $ws_svcs; ws_rc=$?; fi
  rm -f "$ws_override"
  return "$ws_rc"
}
