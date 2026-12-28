# THE VESSEL'S LOG OUTLIVES THE DOWN. A down removes the container, and its log leaves with it, so the down path reads the
# vessel's log first and, once the vessel stops, rests it as the tiddler `$:/status/lares/vessel-last` through the house's
# one outbox (`rest_through_outbox`): the house stands dark then, so the put queues and the next lares call pours it into the
# worn face's daemon wiki. No drawer of the shim's own rests under run/. Where the vessel folds its log into records
# (`vessel-log-sink`: one JSON line per event change in its tmpfs /lar/run/vessel-live.log), the words take the CLOSING
# SLICE: each event's last line, one per event, in the order each last changed. Where no live log reads, they take the last
# VESSEL_LOG_LINES raw lines (stdout and stderr). A log that cannot be read is named and never blocks the down.
VESSEL_LOG_LINES=20000
SV_FILE=""; SV_SAID=""
# The closing slice of a live log on stdin: each (boot, key)'s last line, ordered by where it last stood.
closing_slice() {
  awk '{ if (match($0, /"key":"[^"]*"/)) { k = substr($0, RSTART, RLENGTH); b = ""; if (match($0, /"boot":"[^"]*"/)) b = substr($0, RSTART, RLENGTH); last[b k] = $0; pos[b k] = NR } }
       END { for (k in last) printf "%d\t%s\n", pos[k], last[k] }' | sort -n | cut -f2-
}
# A scratch file of the operator's alone for the words the down carries to the outbox.
vessel_words_file() { [ -n "$SV_FILE" ] || SV_FILE=$(umask 077; mktemp "${TMPDIR:-/tmp}/lares-vessel-last.XXXXXX" 2>/dev/null) || SV_FILE=""; [ -n "$SV_FILE" ]; }
save_vessel_log() { # $1 = the running vessel's container id
  sv_id=$(printf '%s\n' "$1" | tr -d '\r' | sed -n '1p')
  if ! vessel_words_file; then printf '%s\n' "lares-container: the vessel's log could not be read (no scratch file answers); the down goes on" >&2; return 0; fi
  if sv_live=$(docker exec "$sv_id" cat /lar/run/vessel-live.log 2>/dev/null) && [ -n "$sv_live" ] \
     && printf '%s\n' "$sv_live" | closing_slice > "$SV_FILE" && [ -s "$SV_FILE" ]; then
    SV_SAID="the vessel's closing slice ($(wc -l < "$SV_FILE" | tr -d ' ') event(s), one line each)"
  elif docker logs --tail "$VESSEL_LOG_LINES" "$sv_id" > "$SV_FILE" 2>&1; then
    SV_SAID="the vessel's log (its last $VESSEL_LOG_LINES lines)"
  else
    : > "$SV_FILE"
    printf '%s\n' "lares-container: the vessel's log could not be read; the down goes on" >&2
  fi
}

# THE STOP'S OWN LINES JOIN THE VESSEL'S WORDS. The read above runs while the vessel still stands, so it ends before the
# stand-down speaks. Once the vessel stopped and before its container leaves, the lines from its last `graceful shutdown`
# line on (the flush spans, each `[sealed-rest]` stand-down line, `N save(s) leave unsealed`) join those words as the engine
# printed them, and one line names their count. A stop that printed none adds nothing and says nothing; a log that cannot be
# read never blocks the removal.
STAND_DOWN_LINES=2000
keep_stand_down() { # $1 = the stopped vessel's container id
  sd_id=$(printf '%s\n' "$1" | tr -d '\r' | sed -n '1p')
  [ -n "$sd_id" ] || return 0
  sd_said=$(docker logs --tail "$STAND_DOWN_LINES" "$sd_id" 2>&1 | awk '/graceful shutdown/ { n = 0; on = 1 } on { buf[++n] = $0 } END { for (i = 1; i <= n; i++) print buf[i] }') || return 0
  [ -n "$sd_said" ] || return 0
  vessel_words_file || return 0
  if printf '%s\n' "$sd_said" >> "$SV_FILE" 2>/dev/null; then
    [ -n "$SV_SAID" ] || SV_SAID="the vessel's stand-down lines"
    printf "lares-container: the stop's own lines (%s, from its graceful shutdown on) join the vessel's words\n" "$(printf '%s\n' "$sd_said" | wc -l | tr -d ' ')" >&2
  fi
  return 0
}
# The vessel's words rest through the outbox once it stands down, and the scratch file leaves.
rest_vessel_log() {
  [ -n "$SV_FILE" ] || return 0
  [ ! -s "$SV_FILE" ] || rest_through_outbox '$:/status/lares/vessel-last' "$SV_FILE" "$SV_SAID"
  rm -f -- "$SV_FILE"; SV_FILE=""; SV_SAID=""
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
    # UNDER THE RITE EVERY KEEP WAITS FOR ITS LANDING: a raise ends no disk, so the house stands first and the keep pushes after. The
    # down marks it owed (the mark outlives a raise that stops halfway), and the census below still names what a stop would drop.
    if [ -n "$R_KEEP_LATER" ] && { [ -e "$(keep_owed_mark)" ] || keep_named; }; then
      mkdir -p -- "$HOUSE/run" && : > "$(keep_owed_mark)"
      KEEP_SAID="owed; it runs after the rite lands its halves"
      printf '%s\n' "lares-container: the keep waits for the rite's landing; this down keeps nothing" >&2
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
  dv_rc=$?
  rest_vessel_log
  return "$dv_rc"
}

# THE VESSEL'S STOP ENDS EVERY EXEC IT HELD, so a standing report left in config/ then names a call that ended unread (a shim
# killed past its traps): its writer's fate decides, and the stop clears them.
drop_dead_reports() { [ -z "$HOUSE" ] || rm -f -- "$HOUSE"/config/standing-report.* 2>/dev/null; return 0; }

# THE OPERATOR'S DOWN NAMES WHAT STILL STANDS (kīnā down-leaves-the-house-by-halves): a lit pūlama keeps the forge up beside it, and
# the porch keeper runs on the host outside the project, so a `down` alone can leave three things burning. Its last line names each,
# and the acts that stop the rest: the porch keeper first, or it raises the house again. A raise's own down says nothing here. A read that fails names itself unknown, never absent.
name_what_stands() {
  ws_all=""; ws_acts=""
  for ws_svc in pulama pulama-b forge-node; do
    if ws_id=$(svc_running "$ws_svc"); then [ -n "$ws_id" ] || continue; ws_say=$ws_svc; else ws_say="$ws_svc (reads unknown: docker compose ps failed)"; fi
    ws_all="$ws_all${ws_all:+, }$ws_say"
    ws_acts='`lares pulama down`, then `lares down`'
  done
  ws_pid=""
  if [ -n "$HOUSE" ] && [ -f "$HERE/porch-keeper.mjs" ] && command -v node >/dev/null 2>&1; then ws_pid=$(LAR_ROOT="$HOUSE" node "$HERE/porch-keeper.mjs" standing </dev/null 2>/dev/null) || ws_pid=""; fi
  if [ -n "$ws_pid" ]; then ws_all="$ws_all${ws_all:+, }the porch keeper (host pid $ws_pid)"; ws_acts="\`kill $ws_pid\`${ws_acts:+, then }$ws_acts"; fi
  if [ -z "$ws_all" ]; then printf '%s\n' 'lares-container: the whole house stands down' >&2
  else printf 'lares-container: still standing after this down: %s; to stop the rest: %s\n' "$ws_all" "$ws_acts" >&2; fi
}
