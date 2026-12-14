# DAM: stands and reads the pūlama and reports its image closure beside the vessel.
# The pūlama stands before any vessel: up with --no-recreate leaves a lit one lit. Then the host reports the image digest
# the vessel will raise, since a vessel never vouches for its own face.
# The digest of the image a vessel stands from: what up reports to the pūlama.
image_digest() {
  image=$(value_of LARES_IMAGE); [ -n "$image" ] || image=lares-surface:local
  digest=$(docker image inspect --format '{{.Id}}' "$image") || die "cannot read the vessel image's digest ($image); nothing raised"
}
# A STOPPED KEEPER NEVER REVIVES (course founding-friction). `up -d --no-recreate` keeps a LIT keeper lit, but it also restarts a stopped
# container as it stood: its old image and its old mounts, which a layout since changed (a stopped Dec-9 keeper restarted on a bind
# Docker made as root, EACCES, `the pūlama refused the image report`). A stopped keeper holds no fire and no key (both live in memory
# alone; its records rest in the hearth bind), so the stand removes it and `up` creates it afresh from the compose file that stands now.
clear_stopped_keepers() {
  for csk_svc in pulama pulama-b; do
    csk_any=$(compose --profile pulama ps -aq "$csk_svc" 2>/dev/null) || csk_any=""
    [ -n "$csk_any" ] || continue
    [ -z "$(svc_running "$csk_svc")" ] || continue
    printf 'lares-container: the %s keeper stands stopped; removing it so the stand creates it from the current image and mounts\n' "$csk_svc" >&2
    compose --profile pulama rm -f "$csk_svc" >/dev/null || die "the stopped $csk_svc keeper did not leave; \`docker rm -f\` its container (docker ps -a names it), then run the stand again (nothing raised)"
  done
}
stand_pulama() {
  keeper_settle
  clear_stopped_keepers
  compose --profile pulama up -d --no-recreate "$(pulama_svc)" || die "the pūlama did not stand; nothing raised"
  image_digest
  # THE IMAGE OFFERS ITS SEED BESIDE ITS DIGEST. A one-shot of the image itself reads the seed it carries (no house
  # mounted: the pūlama compares nothing, and the founding record reads at boot, inside the vessel) and prints the whole
  # frame on one stdout line; rebuild chatter rides stderr. A read that prints no frame falls back to the bare digest,
  # so a seed read never blocks a stand.
  frame=$(docker run --rm -e LAR_ROOT=/lar "$image" node "$CLI" vessel floor seed genesis=/app/genesis image="$digest" 2>/dev/null | tail -n 1) || frame=""
  case "$frame" in '{'*) report=$frame ;; *) report=$digest ;; esac
  sp_svc=$(pulama_svc)
  compose --profile pulama exec -T "$sp_svc" node "$PULAMA_MAIN" image "$report" || die "the pūlama refused the image report for $digest; nothing raised"
  # THE KEEPER'S OWN CLOSURE, read off the container it runs (never the tag, which a build moved ahead of any restand).
  sp_id=$(compose --profile pulama ps -q --status running "$sp_svc" 2>/dev/null) || sp_id=""
  sp_closure=$(closure_label container "$sp_id")
  [ -z "$sp_closure" ] || compose --profile pulama exec -T "$sp_svc" node "$PULAMA_MAIN" closure "$sp_closure" </dev/null >/dev/null || printf '%s\n' 'lares-container: the pūlama refused its closure report, so no successor names what it hands from' >&2
}
# Does a pūlama run beside the vessel? It reads the container itself: running, absent, or
# unknown where the ps fails.
# THE FIRE'S SERVICE (the keeper tally): two keeper services stand in the compose file, `pulama` and `pulama-b`, so a successor can
# stand beside the lit keeper. Exactly one holds the fire: the vessel socket. `pulama_svc` names the keeper that holds it, read off
# each running keeper's own status (`"fire":true`); with one running it names that one, and with none it names `pulama` (the one
# `up` stands first). `other_svc` names the one a successor stands in.
svc_running() { compose --profile pulama ps -q --status running "$1" 2>/dev/null; }
svc_status() { compose --profile pulama exec -T "$1" node "$PULAMA_MAIN" status </dev/null 2>/dev/null | tr -d ' \t\r\n'; }
pulama_svc() {
  sv_a=$(svc_running pulama) || sv_a=""
  sv_b=$(svc_running pulama-b) || sv_b=""
  if [ -n "$sv_b" ] && [ -z "$sv_a" ]; then printf pulama-b; return 0; fi
  if [ -n "$sv_b" ] && [ -n "$sv_a" ]; then
    case "$(svc_status pulama-b)" in *'"fire":true'*) printf pulama-b; return 0 ;; esac
  fi
  printf pulama
}
other_svc() { if [ "$1" = pulama ]; then printf pulama-b; else printf pulama; fi; }
pulama_state() {
  p_id=$(compose --profile pulama ps -q --status running "$(pulama_svc)") || { printf unknown; return 0; }
  if [ -n "$p_id" ]; then printf running; else printf absent; fi
}

# THE PŪLAMA'S CODE AGAINST THE IMAGE THAT STANDS. `up` keeps a lit pūlama lit (--no-recreate), so after a `build` it runs
# the image it stood from. The pūlama runs the vessel's image, so the image id moves with every vessel build; what decides
# a re-stand is the pūlama's own code closure, the `lares.pulama.closure` label a build stamps. One reading serves the
# line `up` and `pulama status` print and the `rebuild` verb's choice:
#   absent         no pūlama runs
#   level          the pūlama runs the image that stands
#   closure-level  it runs an older image whose code closure matches the new one: it stays lit, no restand owed
#   moved          the closure moved, or either side carries none: `pulama restand`, then a light by hand
#   unread         a read failed: it names nothing and blocks nothing (rebuild refuses on it)
PULAMA_CLOSURE_FORMAT='{{ index .Config.Labels "lares.pulama.closure" }}'
closure_label() { # $1 = image|container, $2 = the reference; a label that reads no digest reads empty
  if [ "$1" = image ]; then c_out=$(docker image inspect --format "$PULAMA_CLOSURE_FORMAT" "$2" 2>/dev/null | tr -d '\r') || c_out=""
  else c_out=$(docker inspect --format "$PULAMA_CLOSURE_FORMAT" "$2" 2>/dev/null | tr -d '\r') || c_out=""; fi
  if printf '%s' "$c_out" | grep -Eq '^sha256:[0-9a-f]{64}$'; then printf '%s' "$c_out"; fi
}
pr_state=unread; pr_ran=""; pr_stands=""; pr_closure=""
pulama_reading() {
  pr_state=unread; pr_ran=""; pr_stands=""; pr_closure=""
  pr_id=$(compose --profile pulama ps -q --status running "$(pulama_svc)" 2>/dev/null) || return 0
  if [ -z "$pr_id" ]; then pr_state=absent; return 0; fi
  pr_ran=$(docker inspect --format '{{.Image}}' "$pr_id" 2>/dev/null) || pr_ran=""
  pr_stands=$(docker image inspect --format '{{.Id}}' "$IMAGE_REF" 2>/dev/null) || pr_stands=""
  pr_ran=$(printf '%s' "$pr_ran" | tr -d '\r'); pr_stands=$(printf '%s' "$pr_stands" | tr -d '\r')
  [ -n "$pr_ran" ] && [ -n "$pr_stands" ] || return 0
  if [ "$pr_ran" = "$pr_stands" ]; then pr_state=level; return 0; fi
  pr_closure=$(closure_label container "$pr_id")
  if [ -n "$pr_closure" ] && [ "$pr_closure" = "$(closure_label image "$IMAGE_REF")" ]; then pr_state=closure-level; else pr_state=moved; fi
}
# THE IMAGE LINE (road rank 4l, L6): wherever a pūlama runs, `up` and `pulama status` print one line naming its image
# beside the image the tag names and, where a vessel stands, the vessel's own.
vessel_clause() {
  v_id=$(compose ps -q --status running lares 2>/dev/null) || return 0
  [ -n "$v_id" ] || return 0
  v_img=$(docker inspect --format '{{.Image}}' "$v_id" 2>/dev/null) || return 0
  v_img=$(printf '%s' "$v_img" | tr -d '\r')
  [ -z "$v_img" ] || printf ' (the vessel runs %s)' "$v_img"
}
warn_pulama_skew() {
  pulama_reading
  case "$pr_state" in absent|unread) return 0 ;; esac
  pr_vessel=$(vessel_clause)
  case "$pr_state" in
    level) printf 'lares-container: the pūlama runs image %s, and %s stands at the same %s%s\n' "$pr_ran" "$IMAGE_REF" "$pr_stands" "$pr_vessel" >&2 ;;
    moved) printf 'lares-container: the pūlama runs image %s, and %s stands at %s%s; its code closure moved (or reads unlabeled), so it keeps the older code until `lares rite kukulu` re-stands it (`pulama restand`) and lights it on a terminal\n' "$pr_ran" "$IMAGE_REF" "$pr_stands" "$pr_vessel" >&2 ;;
    closure-level) printf 'lares-container: the pūlama runs image %s, and %s stands at %s%s; its code closure reads the same (%s), so it stands lit and owes no restand\n' "$pr_ran" "$IMAGE_REF" "$pr_stands" "$pr_vessel" "$(printf '%s' "$pr_closure" | cut -c1-19)" >&2 ;;
  esac
}
