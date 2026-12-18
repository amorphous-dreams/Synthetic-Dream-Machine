# DAM: reads a fallen vessel on the host or routes its existing read into the container.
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
  printf '%s\n' "$hr_seen" | while IFS= read -r hr_line; do
    [ -n "$hr_line" ] || continue
    printf 'held in quarantine: %s (%s)\n' "${hr_line%%=*}" "${hr_line#*=}"
  done
  printf '%s\n' 'hand act: `lares vessel stop` stops the vessel (a fallen engine reads the stop as the hand'"'"'s, clears the count and frees each id held in flight), then `lares vessel stand`; with the vessel stopped, `lares vessel release <documentId> [keep=true|fresh=true]` asks the next stand to end a quarantine hold'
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
