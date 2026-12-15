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
  else KEEP_SAID="the keep did not complete"; mkdir -p -- "$HOUSE/run" && : > "$(keep_owed_mark)"; printf '%s\n' 'lares-container: the keep did not complete (above, and in $HOUSE/run/keep-last.log); down goes on, and `lares rite keep` keeps by hand' >&2; fi
}

