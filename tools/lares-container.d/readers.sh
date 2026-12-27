# DAM: reads a fallen vessel on the host or routes its existing read into the container.
# THE STEP-IN READ ON THE HOST. A fallen engine answers no verb, and docker itself may reach no CLI (the daemon wedged, the
# container mid-restart, an exec docker refuses). The fall rests its count beside the store, a plain file under the hearth
# bind, so the shim reads it here with no container: the falls file as the vessel wrote it, and the hand act. It opens no
# store and writes nothing.
host_read() { # $1 = why docker reaches no CLI
  hr_store="$HOUSE/hearth/vessel"
  printf 'lares-container: %s, so the read runs on the host over %s (no verb, nothing opened)\n' "$1" "$hr_store" >&2
  if [ ! -d "$hr_store" ]; then printf 'store absent: %s (no vessel founded at this house)\n' "$hr_store"; return 0; fi
  if [ -f "$hr_store/.engine-falls" ]; then
    printf 'engine falls (%s):\n' "$hr_store/.engine-falls"
    sed 's/^/  /' "$hr_store/.engine-falls"
  else
    printf 'engine falls: none resting\n'
  fi
  printf '%s\n' 'hand act: `lares vessel stop` stops the vessel (a fallen engine reads the stop as the hand'"'"'s and clears the count), then `lares vessel stand`'
}

# `vessel read`: inside the standing vessel, on the host where none stands or docker reaches none. A fallen engine answers
# no standing verdict, so the read asks none after it.
vessel_read() {
  follow_up=""
  if ! vr_running=$(compose ps -q --status running lares 2>/dev/null); then host_read "docker compose ps failed"; return 0; fi
  vr_restarting=$(compose ps -q --status restarting lares 2>/dev/null) || vr_restarting=""
  if [ -z "$vr_running" ] && [ -n "$vr_restarting" ]; then host_read "the vessel container restarts, so no command reaches it"; return 0; fi
  if [ -z "$vr_running" ]; then host_read "no vessel stands"; return 0; fi
  if route_cli vessel "$@"; then return 0; else vr_rc=$?; fi
  case "$vr_rc" in
    125|126|127) host_read "docker could not run the read (exit $vr_rc)"; return 0 ;;
  esac
  return "$vr_rc"
}
