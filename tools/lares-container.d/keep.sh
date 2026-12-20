# THE HOUSE KEEPS ITSELF: where a keep workspace stands named, down runs the host's `rite keep if-due=true` while the vessel
# still stands (it keeps only a house that moved); a keep that refuses never blocks the down. LARES_HOST_CLI names the
# host's lares door, else the checkout's own bin under the host's node. A keep that refuses leaves the house's
# `run/keep-owed` mark, which outlives this invocation (a Ctrl+C, a later run), and a keep that keeps clears it.
KEEP_SAID=""
keep_owed_mark() { printf '%s' "$HOUSE/run/keep-owed"; }
# THE HOST'S LARES DOOR: LARES_HOST_CLI names it whole, else the checkout's own bin under the host's node. HC_CMD and HC_BIN
# carry it (HC_BIN empty where LARES_HOST_CLI names it); no host node answers: false.
host_cli_set() {
  HC_CMD=$(value_of LARES_HOST_CLI); HC_BIN=""
  [ -z "$HC_CMD" ] || return 0
  command -v node >/dev/null 2>&1 || return 1
  HC_CMD=node; HC_BIN="$HOUSE/cli/current/packages/lares-cli/bin/lares.mjs"; [ -f "$HC_BIN" ] || HC_BIN="$ROOT/packages/lares-cli/bin/lares.mjs"
}
# A WRITE THE SHIM OWES RESTS THROUGH THE ONE OUTBOX (iris#/outbox, tools/third-way/run-holds-only-the-dark.md): the shim keeps
# no drawer of its own under run/. The words ride the host's `lares put` onto their tiddler in the worn face's daemon wiki; a
# house standing dark answers `queued` (exit 6) and the write rests whole in the house's run/outbox until the next lares call
# pours it. $1 the title, $2 the file holding the words, $3 what they name. A put that fails never blocks the down.
rest_through_outbox() {
  if ! host_cli_set; then printf 'lares-container: no host node answers, so %s rests nowhere\n' "$3" >&2; return 0; fi
  ro_rc=0; LARES_HOUSE="$HOUSE" "$HC_CMD" ${HC_BIN:+"$HC_BIN"} put "title=$1" file=- recipe=default < "$2" >/dev/null 2>&1 || ro_rc=$?
  case "$ro_rc" in
    0) printf 'lares-container: %s landed at %s\n' "$3" "$1" >&2 ;;
    6) printf "lares-container: %s rests in the house's outbox as %s; it pours at the next lares call\n" "$3" "$1" >&2 ;;
    *) printf 'lares-container: %s could not rest (put exit %s); the down goes on\n' "$3" "$ro_rc" >&2 ;;
  esac
  return 0
}
# THE KEEP'S WORDS OUTLIVE THE PASTE: the keep's stderr (its refusal text included) streams to the terminal and lands as the
# tiddler `$:/status/lares/keep-last` (each keep's words over the last), through the outbox where the house stands dark. The
# tee's fifo rests in a scratch dir of the operator's alone, never under run/, and leaves with the keep.
keep_run() {
  kr_dir=$(umask 077; mktemp -d "${TMPDIR:-/tmp}/lares-keep.XXXXXX" 2>/dev/null) || kr_dir=""
  if [ -n "$kr_dir" ] && mkfifo -m 600 "$kr_dir/fifo" 2>/dev/null; then
    ( umask 077; exec tee -- "$kr_dir/words" < "$kr_dir/fifo" >&2 ) &
    kr_tee=$!
    kr_rc=0; "$@" rite keep if-due=true json=true 2>"$kr_dir/fifo" || kr_rc=$?
    wait "$kr_tee" 2>/dev/null
    [ ! -s "$kr_dir/words" ] || rest_through_outbox '$:/status/lares/keep-last' "$kr_dir/words" "the keep's words"
    rm -rf -- "$kr_dir"
    return "$kr_rc"
  fi
  [ -z "$kr_dir" ] || rm -rf -- "$kr_dir"
  "$@" rite keep if-due=true json=true
}
# Whether the house names a workspace a keep could carry.
keep_named() { [ -n "$(value_of LARES_KEEP_WORKSPACE)$(value_of LARES_WORKSPACES)" ]; }
keep_before_down() {
  KEEP_SAID="no keep workspace named"
  keep_named || return 0
  if host_cli_set; then set -- "$HC_CMD" ${HC_BIN:+"$HC_BIN"}
  else KEEP_SAID="no host node answered, so nothing kept"; printf '%s\n' 'lares-container: no host node answers, so down keeps nothing; `lares rite keep` keeps by hand' >&2; return 0; fi
  # A LOCKED VESSEL KEEPS NOTHING, AND SAYS SO: the keep flushes the house and strings its lei through the vessel's key, so over a shut key it would
  # only refuse (`vessel-locked`, `flush-unavailable`). The down names the skip in one line and goes on to its census, which reads
  # what a stop would drop; the next keep (`rite keep if-due=true`, at the next down or by hand) keeps a house that moved.
  if key_shut; then
    KEEP_SAID="skipped: the vessel stands locked, and a locked vessel keeps nothing"
    printf '%s\n' 'lares-container: the keep skips a locked vessel (it flushes the house through the vessel'"'"'s key); the census below names what a stop would drop, and `lares rite keep` keeps a house that moved once it stands unlocked' >&2
    return 0
  fi
  # SAID UP FRONT: a house that moved pushes its trees inside the stop, which can take minutes.
  printf '%s\n' 'lares-container: keeping first (rite keep if-due=true): a house that moved pushes its trees before the stop' >&2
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
  else KEEP_SAID="the keep did not complete"; mkdir -p -- "$HOUSE/run" && : > "$(keep_owed_mark)"; printf '%s\n' 'lares-container: the keep did not complete (above, and in the tiddler $:/status/lares/keep-last); down goes on, and `lares rite keep` keeps by hand' >&2; fi
}

