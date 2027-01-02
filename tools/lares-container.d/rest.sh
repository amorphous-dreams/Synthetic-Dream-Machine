# THE ONE WORD THAT RESTS THE HOUSE (`lares rite down`, the twin of `rite hoala`). Each step reads what stands, acts only where
# something does, and says one line. The order holds: the raise keeper first (it raises the house), the vessel while its keeper
# still stands (a vessel locks within seconds of losing it), the rest of this house's containers, the key keeper last. A step that
# fails stops the walk with the keeper standing, and the same word goes on from there. It turns no hat and asks no password. The
# house rests whatever still waits, and the last lines say what does (tools/what-waits.mjs).
REST_WORD="lares rite down"
REST_PROFILES="--profile pulama --profile herm --profile https --profile issuer"

rest_say() { printf 'lares-container: rite down: %s\n' "$*" >&2; }
# Every service of THIS house's project that stands (running, restarting or paused), one name a word. A failed read fails.
rest_services() {
  # shellcheck disable=SC2086
  rl_out=$(compose $REST_PROFILES ps --services --status running --status restarting --status paused) || return 1
  printf '%s' "$rl_out" | tr '\r\n' '  '
}
rest_has() { case " $1 " in *" $2 "*) return 0 ;; *) return 1 ;; esac; } # $1 = the list, $2 = a service
rest_porch() { LAR_ROOT="$HOUSE" node "$HERE/raise-keeper.mjs" standing </dev/null; }
rest_raise() { node "$HERE/rite-running.mjs" </dev/null; }
# A rest waits for no helper and ends none in silence: it names each one it cuts off, and the next wake lands that helper's last words.
rest_helpers() {
  rh_who=$(compose exec -T agathodaemon node /app/tools/agathodaemon-hand.mjs bodies </dev/null 2>/dev/null | tr -d '\r\n') || rh_who=""
  case "$rh_who" in
    "") rest_say "stopping the helper service (it did not say who works there)" ;;
    -) rest_say "stopping the helper service" ;;
    *) rest_say "stopping the helper service; it cuts off: $rh_who" ;;
  esac
}
# What still waits, one plain line each, ahead of the last word.
STOP_LINES=""
rest_waits() { # $1 = the file of the vessel's own stop lines, or nothing
  rw_said=$(node "$HERE/what-waits.mjs" "$HOUSE" ${1:+"$1"} </dev/null) || { rest_say "what still waits reads unknown (above)"; return 0; }
  [ -n "$rw_said" ] || return 0
  printf '%s\n' "$rw_said" | while IFS= read -r rw_line; do rest_say "$rw_line"; done
}
# THE HAT THE HOUSE SLEEPS IN: a turn at the glass never passes this shim, so the file it wakes by may name an older one.
rest_hat() {
  run_census json=true >/dev/null 2>&1 || true
  rh_worn=$(printf '%s' "$census_out" | tr -d ' \t\r\n' | sed -n 's/.*"worn":\([0-9][0-9]*\).*/\1/p')
  [ -z "$rh_worn" ] || remember_worn_face "face=$rh_worn"
}
# The closing line of a walk that stopped short: the one thing still up, why, and the same word.
rest_short() { rest_say "$1 still stands: $2; then run \`$REST_WORD\` again"; return 1; }

stop_keepers() { compose --profile pulama stop pulama pulama-b && compose --profile pulama rm -f pulama pulama-b; }

# `down` rests the vessel's road alone; where more of the house still burns, it names the one word that rests it.
point_at_rite() {
  pa_left=""
  if pa_svcs=$(rest_services); then pa_left=$pa_svcs; else pa_left="containers that read unknown (docker compose ps failed)"; fi
  if [ -n "$HOUSE" ] && command -v node >/dev/null 2>&1; then
    pa_pid=$(rest_porch 2>/dev/null) || pa_pid=""
    [ -z "$pa_pid" ] || pa_left="$pa_left the raise keeper"
  fi
  pa_left=$(printf '%s' "$pa_left" | tr -s ' ' | sed -e 's/^ //' -e 's/ $//')
  if [ -z "$pa_left" ]; then printf '%s\n' 'lares-container: the whole house stands down' >&2
  else printf 'lares-container: still standing after this down: %s; `%s` rests the whole house\n' "$pa_left" "$REST_WORD" >&2; fi
}

# THE VESSEL CLOSES by down's own road (keep, census, log), alone, in a subshell: a refusal there ends that shell and not the walk.
rest_vessel() {
  rv_note=$(mktemp) || return 1
  set +e
  ( set -e; DIE_NOTE=$rv_note; D_VESSEL_ONLY=yes; REST_WALK=yes; DOWN_AGAIN=$REST_WORD; down_vessel )
  rv_rc=$?
  set -e
  RV_WHY=$(cat "$rv_note"); rm -f -- "$rv_note"
  return "$rv_rc"
}

rite_down() {
  [ "$#" -eq 0 ] || die "rite down takes no argument: it reads what stands and rests it"
  command -v node >/dev/null 2>&1 || die "rite down reads the raise keeper and a running raise with the host's node, and none answers here; nothing stopped"
  # WHAT STANDS, read whole before anything moves.
  rd_raise=$(rest_raise) || die "rite down cannot read whether a raise runs; nothing stopped"
  if [ -n "$rd_raise" ]; then rest_short "a raise ($rd_raise)" "it must end first"; return 1; fi
  rd_up=$(rest_services) || die "rite down cannot read what stands (docker compose ps failed); nothing stopped"
  rd_porch=$(rest_porch) || die "rite down cannot read the raise keeper (above); nothing stopped"
  if [ -z "$(printf '%s' "$rd_up" | tr -d ' ')" ] && [ -z "$rd_porch" ]; then rest_waits; rest_say "the house already rests"; return 0; fi
  ai_restand_gate "$REST_WORD"

  # 1  THE RAISE KEEPER, so no raise starts under the rite.
  if [ -n "$rd_porch" ]; then
    rest_say "stopping the raise keeper (host pid $rd_porch)"
    LAR_ROOT="$HOUSE" node "$HERE/raise-keeper.mjs" stop </dev/null || { rest_short "the raise keeper" "it did not stop (above)"; return 1; }
    rd_raise=$(rest_raise) || die "rite down cannot read whether a raise runs; the raise keeper stopped and nothing else did"
    if [ -n "$rd_raise" ]; then rest_short "a raise ($rd_raise)" "it started before the raise keeper stopped and must end first"; return 1; fi
  fi

  # 2  THE VESSEL, while the key keeper still stands.
  if rest_has "$rd_up" lares; then
    rd_id=$(compose ps -q --status running lares) || { rest_short "the vessel" "docker compose ps failed, so what it holds reads unknown"; return 1; }
    if [ -z "$rd_id" ]; then
      rest_short "the vessel" "it reads paused or restarting, so no census can ask it; read \`lares logs\`, and unpause a paused one with \`$(compose_line unpause lares)\`"; return 1
    fi
    rest_say "closing the vessel"
    rest_hat
    STOP_LINES=$(mktemp) || STOP_LINES=""
    rest_vessel || { [ -z "$STOP_LINES" ] || rm -f -- "$STOP_LINES"; rest_short "the vessel" "${RV_WHY:-its stop failed (above)}"; return 1; }
  fi

  # 3  THE FORGE, the helper service, and any other container of this house beside it, each by name.
  rd_up=$(rest_services) || { rest_short "the key keeper" "docker compose ps failed after the vessel's step"; return 1; }
  if rest_has "$rd_up" lares; then rest_short "the vessel" "it stood again or never left"; return 1; fi
  for rd_svc in $rd_up; do
    case "$rd_svc" in pulama|pulama-b) continue ;; forge-node) rest_say "stopping the forge" ;; agathodaemon) rest_helpers ;; *) rest_say "stopping $rd_svc" ;; esac
    # shellcheck disable=SC2086
    compose $REST_PROFILES stop "$rd_svc" || { rest_short "$rd_svc" "its stop failed (above)"; return 1; }
  done

  # 4  THE KEY KEEPER, last.
  if rest_has "$rd_up" pulama || rest_has "$rd_up" pulama-b; then
    rest_say "stopping the key keeper"
    stop_keepers || { rest_short "the key keeper" "its stop failed (above)"; return 1; }
  fi

  # 5  ONE CLOSING LINE, read off what stands now.
  rd_up=$(rest_services) || { rest_short "the house" "docker compose ps failed, so what stands reads unknown"; return 1; }
  rd_porch=$(rest_porch) || { rest_short "the house" "the raise keeper reads unknown"; return 1; }
  rd_up=$(printf '%s' "$rd_up" | tr -s ' ' | sed -e 's/^ //' -e 's/ $//')
  if [ -n "$rd_up" ]; then rest_short "$rd_up" "it did not leave"; return 1; fi
  if [ -n "$rd_porch" ]; then rest_short "the raise keeper (host pid $rd_porch)" "a new one stood"; return 1; fi
  rest_waits "$STOP_LINES"
  [ -z "$STOP_LINES" ] || rm -f -- "$STOP_LINES"
  rest_say "the whole house rests; safe to shut down"
}
