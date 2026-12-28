# THE CENSUS BEFORE A STOP waits on its own exec: the census answers, its exec ends, and `wait` reads the status. No count of
# seconds stands over it. A vessel too wedged to answer holds `down` here until the person interrupts it (the shim's own
# interrupt ends the exec), and the stop-by-hand line (`refuse_unread_stop`) names the way past a vessel that never answers.
# THE WORD A REFUSAL HANDS BACK: `lares down`, or `lares rite down` where the rite walks. Every cure here runs as pasted.
DOWN_AGAIN="lares down"
compose_line() { # the compose call as a person pastes it
  if [ -f "$ENV_FILE" ]; then printf "docker compose --env-file '%s' -f '%s' %s" "$ENV_FILE" "$COMPOSE_FILE_PATH" "$*"; else printf "docker compose -f '%s' %s" "$COMPOSE_FILE_PATH" "$*"; fi
}
census_out=""; census_err=""; CENSUS_RESTARTED=""; CENSUS_FLUSHED=""
run_census() { # $1 = json=false (the default: the lines down prints) or json=true (the frame a mount read greps)
  census_fmt=${1:-json=false}
  census_dir=$(mktemp -d) || return 125
  (
    if [ -n "$ENV_ARGS" ]; then exec docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE_PATH" exec -T lares node "$CLI" vessel census "$census_fmt"
    else exec docker compose --env-file /dev/null -f "$COMPOSE_FILE_PATH" exec -T lares node "$CLI" vessel census "$census_fmt"; fi
  ) >"$census_dir/out" 2>"$census_dir/err" </dev/null &
  census_pid=$!
  if wait "$census_pid"; then census_rc=0; else census_rc=$?; fi
  census_out=$(cat "$census_dir/out")
  census_err=$(cat "$census_dir/err")
  rm -rf -- "$census_dir"
  return "$census_rc"
}

# THE WAY TO SETTLE READS THE VESSEL'S STATE: faces open and none worn (the census says so) wear one; a key the vessel holds
# under a worn face waits alone; a key it does not hold, or a census that never answered, dials the pūlama.
settle_way() {
  sw_face=$(last_worn_face)
  if printf '%s\n' "$census_err" | grep -q '^census: no face worn'; then
    printf '  - wear a face and let it settle (faces stand open and none worn): `lares wear %s`, then `%s` again' "${sw_face:-0}" "$DOWN_AGAIN"
  elif ! printf '%s\n' "$census_err" | grep -q '^census: vessel locked' && key_held; then
    printf '  - let it settle: give the vessel a moment, then `%s` again' "$DOWN_AGAIN"
  else
    printf '  - dial its pūlama and let it settle: `lares wear`, then `%s` again' "$DOWN_AGAIN"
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
    "  - read why it does not answer: \`lares logs\`, then \`$DOWN_AGAIN\` again" \
    "  - restart the vessel container on the same image (custody and image unchanged): \`$(compose_line restart lares)\`, then \`$DOWN_AGAIN\` again" \
    "  - a vessel that never answers stops by hand, outside the census (what its memory held reads unknown): \`$(compose_line stop lares)\`" >&2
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
    # AN UNASKED LINE (an unnamed document's sync states alone, no content) leaves with the stop: each line names it, never silent.
    printf '%s\n' "$census_err" | grep '^census: unasked' >&2 || true
    # A KEPT LINE (its content at rest under the vessel's key) stays with the house: each line names it, never silent.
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
  if printf '%s\n' "$census_err" | grep -q '^census: vessel locked'; then
    # A KEY THAT OPENED AND SHUT AGAIN (or a vessel too old to say): what its memory holds reads UNREAD, never assumed lost or clean.
    printf '%s\n' 'lares-container: what the locked vessel holds reads unread (its key opened in this life, or its image predates the locked census); a vessel locked since it booted stops with no ask' >&2
    cb_face=$(last_worn_face)
    die "down refuses: vessel locked: open it on the face it wears, \`lares wear${cb_face:+ $cb_face}\`, then run \`$DOWN_AGAIN\` again"
  fi
  # A VESSEL THAT ANSWERS NO CENSUS (a hung main thread, a census exec that ends in status 2) restarts on its own image where the
  # seat holds a lei: custody and image stay as they stand, the lei already licensed this down at its entry, and one retry of the
  # census follows. A hand takes the same restart by its own word (the line `refuse_unread_stop` offers). The restart runs once.
  # THE RITE'S OWN RESTAND WITH NO TERMINAL takes the same restart (vulcan.keeps.the-rite-whole): a seat with no terminal (the raise
  # hand on the host, whose chain reads `hand` once its keeper re-parents) can answer no offer, and the rite that called this
  # rebuild already spent the lei's return; refusing it answered exit 2 where an AI seat in the same place went on.
  if [ "$rc" -ne 3 ] && { [ "$HOST_CHAIN" = ai ] || { [ -n "$IN_REBUILD" ] && [ -z "$HAVE_TTY" ]; }; } && [ -z "$CENSUS_RESTARTED" ]; then
    CENSUS_RESTARTED=yes
    printf '%s\n' 'lares-container: down: the census could not answer; the lei licenses a restart of the vessel container on the same image (custody and image unchanged), then the census runs once more' >&2
    if compose restart lares && up_with_workspaces; then census_before_stop; return $?; fi
    printf '%s\n' 'lares-container: the vessel did not answer healthy after its restart' >&2
    refuse_unread_stop
  fi
  # A FAILED CARRIER ONE FLUSH CURES never refuses the stop: the down flushes every island's shore once (`lares shore flush`,
  # the teardown's own flush through the custody door), names what it wrote, and reads the census again. A flush that fails
  # names its cause, and the second census decides; the flush runs once per down.
  if [ "$rc" -eq 3 ] && [ -z "$CENSUS_FLUSHED" ] && printf '%s\n' "$census_out" | grep -q '^carrier  failed '; then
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
  if [ "$rc" -eq 3 ]; then
    printf '%s\n' 'lares-container: down refuses: the census names content that rests nowhere yet, and a stop now drops it:' >&2
    printf '%s\n' "$census_out" | sed -e '/^$/d' -e 's/^/  /' >&2
    # Each unasked line beside the items (sync states alone, no content): named, never hidden.
    printf '%s\n' "$census_err" | grep '^census: unasked' | sed -e 's/^/  /' >&2 || true
    held_only_line
    refuse_stop
  else
    why="the census exec ended with status $rc"
    printf 'lares-container: down refuses: the census could not answer (%s), so what a stop would drop reads unknown\n' "$why" >&2
    if [ "${LARES_DEBUG:-}" = 1 ]; then
      if [ -n "$census_out" ]; then printf '%s\n' "$census_out" | sed -e '/^$/d' -e 's/^/  /' >&2; fi
      if [ -n "$census_err" ]; then printf '%s\n' "$census_err" | sed -e '/^$/d' -e 's/^/  /' >&2; fi
    fi
    refuse_unread_stop
  fi
}

