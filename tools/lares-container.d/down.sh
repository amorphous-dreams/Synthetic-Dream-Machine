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
# line on (the flush spans, each `[sealed-rest]` stand-down line, `N save(s) leave unsealed`) append to that file as the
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

