#!/bin/sh
# house-agent: one login agent for the house, at one fixed place (<house>/run/ssh/agent.sock), so a restart finds it again.
#   ensure  start it where none stands; keep a standing one; replace a dead socket; refuse one that never answers
#   env     ensure, then print the line a shell evaluates
#   status  say how its key stands, and change nothing
# It loads no key: a person runs ssh-add.
set -u

usage() { printf '%s\n' 'house-agent: use ensure|env|status house=<absolute directory>' >&2; exit 2; }
die() { printf 'house-agent: %s\n' "$*" >&2; exit 2; }
[ "$#" -ge 1 ] || usage
action=$1; shift
house=
for arg do case "$arg" in house=*) house=${arg#house=} ;; *) usage ;; esac; done
[ -n "$house" ] || die 'house= is required'
case "$house" in /*) ;; *) die 'house= must name an absolute directory' ;; esac
sock=$house/run/ssh/agent.sock
[ "$(printf '%s' "$sock" | wc -c | tr -d ' ')" -le 100 ] || die 'socket path exceeds 100 bytes'
if [ "$action" != env ] && [ "$action" != status ] && [ "$action" != ensure ]; then usage; fi

lock=$house/run/ssh/.agent.lock

probe() {
  SSH_AUTH_SOCK=$sock timeout 5 ssh-add -l >/dev/null 2>&1
}
ensure_agent() {
  mkdir -p -- "$(dirname -- "$sock")" || die 'cannot create socket directory'
  exec 9>"$lock" || die 'cannot open lock'
  flock -x 9 || die 'cannot lock socket directory'
  if probe; then return 0; else rc=$?; fi
  [ "$rc" -eq 1 ] && return 0
  [ "$rc" -eq 124 ] && die 'agent does not answer; left socket and files untouched'
  if [ -e "$sock" ] && [ ! -S "$sock" ]; then die 'socket path holds a non-socket; left untouched'; fi
  rm -f -- "$sock" || die 'cannot remove stale socket'
  ssh-agent -a "$sock" 9>&- >/dev/null || die 'ssh-agent refused to start'
  probe && return 0
  rc=$?
  [ "$rc" -eq 1 ] && return 0
  die 'agent does not answer; left socket and files untouched'
}

case "$action" in
  ensure) ensure_agent ;;
  env) ensure_agent || exit $?; printf "export SSH_AUTH_SOCK='%s'\n" "$sock" ;;
  status)
    if probe; then printf '%s\n' 'key stands'
    elif [ $? -eq 124 ]; then printf '%s\n' "the login agent at $sock does not answer: pushes and landings wait"
    else printf '%s\n' "no login key yet: fetch and benches go on, pushes and landings wait; on the host run SSH_AUTH_SOCK=$sock ssh-add"
    fi ;;
esac
