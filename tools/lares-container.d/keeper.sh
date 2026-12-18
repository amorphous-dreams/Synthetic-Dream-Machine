# STAND THE SUCCESSOR (`keeper-stand`, the rite's step before its offer): one JSON line on stdout, {"to","closure","svc"}.
keeper_stand() {
  ks_old=$(pulama_svc); ks_new=$(other_svc "$ks_old")
  ks_fail() { compose --profile pulama stop "$ks_new" >/dev/null 2>&1 || true; die "keeper-stand: $1; the successor stopped and the old fire burns on: \`lares rite kukulu\` on a terminal relights struck"; }
  ensure_house
  compose --profile pulama up -d --force-recreate "$ks_new" >&2 || ks_fail "the successor keeper ($ks_new) did not stand"
  ks_id=$(svc_running "$ks_new") || ks_id=""
  ks_closure=$(closure_label container "$ks_id")
  [ -n "$ks_closure" ] || ks_fail "the successor's container carries no pūlama closure label"
  ks_digest=$(image_id) || ks_digest=""
  [ -n "$ks_digest" ] || ks_fail "the image the successor serves reads no digest"
  compose --profile pulama exec -T "$ks_new" node "$PULAMA_MAIN" image "$ks_digest" </dev/null >/dev/null || ks_fail "the successor refused the image report"
  compose --profile pulama exec -T "$ks_new" node "$PULAMA_MAIN" closure "$ks_closure" </dev/null >/dev/null || ks_fail "the successor refused its closure report"
  ks_offer=$(compose --profile pulama exec -T "$ks_new" node "$PULAMA_MAIN" keeper-offer </dev/null) || ks_fail "the successor offered no key ($(keeper_reading "$ks_offer"))"
  ks_to=$(printf '%s' "$ks_offer" | tr -d ' \t\r\n' | sed -n 's/.*"to":"\([0-9a-f]\{64\}\)".*/\1/p')
  [ -n "$ks_to" ] || ks_fail "the successor's offer named no key"
  printf '{"op":"keeper-stand","to":"%s","closure":"%s","svc":"%s"}\n' "$ks_to" "$ks_closure" "$ks_new"
}
keeper_vest() {
  KV_OLD=$(pulama_svc); KV_NEW=$(other_svc "$KV_OLD")
  command -v node >/dev/null 2>&1 || die "the keeper handoff reads the vest's answer with the host's node, and none answers here; nothing moved: \`lares rite kukulu\` on a terminal relights struck"
  kv_fail() {
    compose --profile pulama stop "$KV_NEW" >/dev/null 2>&1 || true
    die "$1; the successor stopped and the old fire still burns, the vessel as it stood. The cure that runs from here: \`lares rite kukulu\` on a terminal (the struck fire: one keeper relit by passphrase)"
  }
  printf 'lares-container: rebuild: a successor names this closure and the rite carries the move, so the living fire passes to the successor (%s) with no route\n' "$KV_NEW" >&2
  kv_id=$(svc_running "$KV_NEW") || kv_id=""
  [ -n "$kv_id" ] || kv_fail "no successor stands in $KV_NEW (the rite stands one before its offer)"
  kv_closure=$(closure_label container "$kv_id")
  [ -n "$kv_closure" ] || kv_fail "the successor's container carries no pūlama closure label"
  kv_file="$HOUSE/config/kukulu-offer.json"
  [ -f "$kv_file" ] || kv_fail "no kūkulu offer rests ($kv_file), so no live rite carries the vest"
  kv_frame=$(KV_TO="$R_KEEPER_TO" KV_CLOSURE="$kv_closure" node -e 'const fs=require("fs");process.stdout.write(JSON.stringify({to:process.env.KV_TO,closure:process.env.KV_CLOSURE,offer:JSON.parse(fs.readFileSync(process.argv[1],"utf8"))}))' "$kv_file") || kv_fail "the kūkulu offer reads as no JSON"
  kv_vest=$(compose --profile pulama exec -T "$KV_OLD" node "$PULAMA_MAIN" keeper-vest "$kv_frame" </dev/null) || kv_fail "the lit keeper refused the vest ($(keeper_reading "$kv_vest"))"
  kv_slot=$(printf '%s' "$kv_vest" | node -e 'let s="";process.stdin.on("data",(d)=>s+=d).on("end",()=>{const a=JSON.parse(s);if(!a.slot)process.exit(1);process.stdout.write(JSON.stringify({slot:a.slot}))})') || kv_fail "the vest's answer carried no slot"
  kv_land=$(compose --profile pulama exec -T "$KV_NEW" node "$PULAMA_MAIN" keeper-receive "$kv_slot" </dev/null) || kv_fail "the successor read the keeper pair red ($(keeper_reading "$kv_land")) and locked; the old keeper passes the fire and writes nothing"
  # EVERY VESTED HANDOFF SAYS THE LINKS LEFT before the struck fire (the successor's answer names it).
  kv_remain=$(printf '%s' "$kv_land" | node -e 'let s="";process.stdin.on("data",(d)=>s+=d).on("end",()=>{try{const a=JSON.parse(s);if(typeof a.line==="string")process.stdout.write(a.line)}catch{}})') || kv_remain=""
  printf 'lares-container: rebuild: the keeper pair reads par; the successor (%s) stands lit by vest, and asked no route%s\n' "$KV_NEW" "${kv_remain:+; $kv_remain}" >&2
}
# After the down (the fire-holder still served the vessel's keep and census): the fire-holder locks and stops, then the successor
# claims the vessel socket. Two keepers never both hold it: the claim refuses while the fire-holder still answers.
keeper_take_fire() {
  compose --profile pulama exec -T "$KV_OLD" node "$PULAMA_MAIN" lock </dev/null >/dev/null || die "the old keeper ($KV_OLD) refused its lock; the successor stands lit beside it: \`lares rite kukulu\` again finishes the handoff"
  compose --profile pulama stop "$KV_OLD" >/dev/null || die "the old keeper ($KV_OLD) did not stop; \`lares rite kukulu\` again finishes the handoff"
  compose --profile pulama exec -T "$KV_NEW" node "$PULAMA_MAIN" take-fire </dev/null >/dev/null || die "the successor ($KV_NEW) could not take the vessel socket; \`lares rite kukulu\` again takes it once the old keeper lets go"
  printf 'lares-container: rebuild: the living fire passed to %s; it holds the vessel socket\n' "$KV_NEW" >&2
}
# THE HANDOFF SETTLES ON EVERY RUN: two keepers standing (a handoff a crash or a Ctrl+C cut short) finish where the successor
# stands lit and the fire-holder passes it (lock and stop the fire-holder, the successor takes the fire), and unwind otherwise (the
# successor stops), unless this run carries the move the rite stood the successor for. One keeper lit and holding no socket (the
# old one stopped, the take never ran) takes the fire. So no state leaves the house with no keeper holding the fire.
keeper_settle() {
  se_a=$(svc_running pulama) || se_a=""
  se_b=$(svc_running pulama-b) || se_b=""
  if [ -n "$se_a" ] && [ -n "$se_b" ]; then
    se_fa=$(svc_status pulama); se_fb=$(svc_status pulama-b)
    case "$se_fb" in *'"fire":true'*) se_hold=pulama-b; se_hs=$se_fb; se_other=pulama; se_os=$se_fa ;; *) se_hold=pulama; se_hs=$se_fa; se_other=pulama-b; se_os=$se_fb ;; esac
    se_olit=""; se_pass=""
    case "$se_os" in *'"lit":true'*) se_olit=yes ;; esac
    case "$se_hs" in *'"passing":true'*) se_pass=yes ;; esac
    # THE LIT, PAR-LANDED SUCCESSOR WINS (blind read F5): a fire-holder that restarted stands unlit and lost its passing with it, so a
    # successor standing lit whose landing reads par takes the fire rather than stopping for the unlit keeper.
    se_hlit=""; case "$se_hs" in *'"lit":true'*) se_hlit=yes ;; esac
    se_opar=""; case "$se_os" in *'"last":"par"'*) se_opar=yes ;; esac
    if [ -n "$se_olit" ] && [ -z "$se_hlit" ] && [ -n "$se_opar" ]; then
      printf 'lares-container: two keepers stand, the fire-holder (%s) stands unlit, and %s stands lit and landed par; %s takes the fire\n' "$se_hold" "$se_other" "$se_other" >&2
      KV_OLD=$se_hold; KV_NEW=$se_other; keeper_take_fire
      return 0
    fi
    if [ -n "$se_olit" ] && [ -n "$se_pass" ]; then
      printf 'lares-container: two keepers stand and the handoff was cut short after the vest; it finishes: %s takes the fire from %s\n' "$se_other" "$se_hold" >&2
      KV_OLD=$se_hold; KV_NEW=$se_other; keeper_take_fire
      return 0
    fi
    # A SUCCESSOR THE RITE STOOD FOR THIS RUN'S MOVE waits unlit for its vest; any other second keeper stops.
    if [ -z "$se_olit" ] && [ -n "$R_KEEPER_TO" ]; then return 0; fi
    printf 'lares-container: two keepers stand and no vest passed the fire; the successor (%s) stops and %s keeps it\n' "$se_other" "$se_hold" >&2
    compose --profile pulama stop "$se_other" >/dev/null || die "the successor keeper ($se_other) did not stop; \`lares pulama down\`, then \`lares rite kukulu\` on a terminal"
    return 0
  fi
  se_one=""; [ -n "$se_a" ] && se_one=pulama; [ -n "$se_b" ] && se_one=pulama-b
  [ -n "$se_one" ] || return 0
  se_st=$(svc_status "$se_one")
  case "$se_st" in
    *'"lit":true'*'"fire":false'*|*'"fire":false'*'"lit":true'*)
      printf 'lares-container: %s stands lit and holds no vessel socket (a handoff stopped before the take); it takes the fire\n' "$se_one" >&2
      compose --profile pulama exec -T "$se_one" node "$PULAMA_MAIN" take-fire </dev/null >/dev/null || die "the keeper ($se_one) could not take the vessel socket; \`lares pulama status\` names who holds it" ;;
  esac
}
# THE HOʻĀLA LEI SPENDS ONE RETURN (`pulama-hoala`): the keeper that stands unlit after a restart opens the slot the hand's
# stringing left at rest, under the device key its own volume holds, and stands lit with no route and no terminal. The host
# reports the keeper's closure first (the lei licenses the keeper code it was strung under, and a keeper whose code moved takes
# the hand's light). It answers 0 lit; else KL_WHY names why the lei lit nothing. No clock rides it: the lei counts returns.
KL_BY=""; KL_WHY=""; KL_LEFT=""
HOALA_LEI_STRING='lares lei kui rite=kukulu returns=<n> all=true'
# THE KUKULU LEI'S KEEPER HALF (one lei, operator ruling 2026-12-03 late; one proof, 2026-12-04): a kui strings the keeper's sealed
# restart slot with the same returns IN THE SAME pūlama exec as the vessel half, under the ONE route that exec reads (`lei kui
# '<terms>' keeper=<returns>`); an unstring destroys it with no route. A restring leaves the keeper half standing.
# `kukulu_keeper_half kui <returns> [yes=true]` readies the keeper half before the route reads: it checks the count, reports the
# keeper's closure, names the custody the half moves, and sets KH_ARGS (the words the one pūlama exec carries).
KH_ARGS=""
kukulu_keeper_half() {
  case "$1" in
    kui)
      kh_returns=${2:-6}
      printf '%s' "$kh_returns" | grep -Eq '^[1-9][0-9]{0,3}$' || die "the kukulu lei keeper half names its returns, a count of at least one: $HOALA_LEI_STRING (nothing strung)"
      kh_id=$(svc_running "$(pulama_svc)") || kh_id=""
      kh_closure=$(closure_label container "$kh_id")
      [ -z "$kh_closure" ] || compose --profile pulama exec -T "$(pulama_svc)" node "$PULAMA_MAIN" closure "$kh_closure" </dev/null >/dev/null 2>&1 || true
      # THE CUSTODY IT MOVES, said before the route reads: what rests, where, and who could use it.
      printf '%s\n' 'lares-container: the kukulu lei'"'"'s keeper half rests the keys this keeper holds on THIS machine, sealed, in two halves: the slot in the house (hearth/pulama), its key in the keeper'"'"'s own Docker volume. Whoever reads BOTH (Docker as you plus the house directory, or the raw disk) wakes the keeper and admits a raise with no route while a return stands. `lares lei unstring rite=kukulu` destroys both at once.' >&2
      KH_ARGS="keeper=$kh_returns${3:+ $3}" ;;
    unstring) compose --profile pulama exec -T "$(pulama_svc)" node "$PULAMA_MAIN" hoala-unstring </dev/null ;;
    *) return 0 ;;
  esac
}
keeper_wake_by_lei() {
  kb_svc=$(pulama_svc)
  kb_id=$(svc_running "$kb_svc") || kb_id=""
  [ -n "$kb_id" ] || { KL_WHY="no keeper runs"; return 1; }
  kb_closure=$(closure_label container "$kb_id")
  [ -z "$kb_closure" ] || compose --profile pulama exec -T "$kb_svc" node "$PULAMA_MAIN" closure "$kb_closure" </dev/null >/dev/null 2>&1 || true
  kb_out=$(compose --profile pulama exec -T "$kb_svc" node "$PULAMA_MAIN" hoala </dev/null 2>/dev/null) || true
  kb_flat=$(printf '%s' "$kb_out" | tr -d ' \t\r\n')
  kb_reading=$(printf '%s' "$kb_flat" | sed -n 's/.*"reading":"\([a-z-]*\)".*/\1/p')
  case "$kb_reading" in
    woke)
      KL_BY=lei
      KL_LEFT=$(printf '%s' "$kb_flat" | sed -n 's/.*"left":\([0-9][0-9]*\).*/\1/p'); KL_LEFT=${KL_LEFT:-0}
      printf 'lares-container: the keeper stands lit again by the kukulu lei keeper half: one return spent, %s left; it asked no route and left one receipt (`lares pulama tessera`)\n' "$KL_LEFT" >&2
      [ "$KL_LEFT" != 0 ] || printf 'lares-container: the returns of the kukulu lei keeper half lie spent, so the next restart stops at the locked floor; string another on a terminal: %s\n' "$HOALA_LEI_STRING" >&2
      return 0 ;;
    keeper-lit) return 0 ;;
    ''|hoala-lei-absent|hoala-unavailable) KL_WHY="no kukulu lei keeper half stands" ;;
    hoala-returns-spent) KL_WHY="the returns of the kukulu lei keeper half lie spent" ;;
    hoala-lei-unstrung) KL_WHY="the kukulu lei keeper half stands unstrung" ;;
    hoala-keeper-lived) KL_WHY="a hand locked this keeper, and the kukulu lei keeper half wakes a restarted keeper alone" ;;
    closure-unreported) KL_WHY="the keeper's image carries no closure label, so the kukulu lei keeper half reads no keeper to license" ;;
    *) KL_WHY="the kukulu lei keeper half refused ($kb_reading) and what rested stands destroyed" ;;
  esac
  return 1
}
# THE LEI WAKES ACROSS A CODE MOVE, AND THE PRIOR CLOSURE STAYS THE ROLLBACK (operator ruling, 2026-11-26: "the leis + rollbacks
# handles that case too"). A keeper whose code closure moved since the hoʻāla lei was strung wakes under the lei as a level one
# does, and the line names the rollback target. Where the NEW keeper code fails its own waking (the keeper locks and keeps what
# rests), this steps the keeper back: the kept image whose closure label reads the lei's own closure (`<repo>:rev-…`) stands as
# the keeper again and wakes by the same lei; the vessel's tag steps back to its admitted image beside it. No route gets asked.
# It answers 0 lit (KL_PRIOR names a closure kept as the rollback; KL_ROLLED the image the keeper stepped back to), else 1 with KL_WHY.
KL_PRIOR=""; KL_ROLLED=""
keeper_wake_or_rollback() {
  KL_PRIOR=""; KL_ROLLED=""
  kw_svc=$(pulama_svc)
  kw_lei=$(svc_status "$kw_svc" | sed -n 's/.*"hoala":{[^}]*"closure":"\(sha256:[0-9a-f]\{64\}\)".*/\1/p')
  kw_id=$(svc_running "$kw_svc") || kw_id=""
  kw_now=$(closure_label container "$kw_id")
  kw_moved=""; if [ -n "$kw_lei" ] && [ -n "$kw_now" ] && [ "$kw_lei" != "$kw_now" ]; then kw_moved=yes; fi
  if keeper_wake_by_lei; then
    if [ -n "$kw_moved" ] && [ "$KL_BY" = lei ]; then
      KL_PRIOR=$kw_lei
      printf 'lares-container: the keeper woke under its NEW code closure %s by the lei; the prior closure %s stays the rollback (its image keeps its revision tag: `lares rite kukulu rollback=true`)\n' "$(printf '%s' "$kw_now" | cut -c1-19)" "$(printf '%s' "$kw_lei" | cut -c1-19)" >&2
    fi
    return 0
  fi
  [ -n "$kw_moved" ] || return 1
  # ONLY A CHECK THE NEW CODE FAILED steps back: a lei that stands not (absent, spent, unstrung), or a keeper a hand locked, names itself.
  case "$kb_reading" in ''|hoala-lei-absent|hoala-unavailable|hoala-returns-spent|hoala-lei-unstrung|hoala-keeper-lived|closure-unreported) return 1 ;; esac
  kw_failed=$kb_reading
  kw_tags=$(docker image ls --format '{{.Tag}}' "$IMAGE_REPO" 2>/dev/null | tr -d '\r') || kw_tags=""
  for kw_t in $kw_tags; do
    case "$kw_t" in rev-*) ;; *) continue ;; esac
    [ "$(closure_label image "$IMAGE_REPO:$kw_t")" = "$kw_lei" ] || continue
    printf 'lares-container: the new keeper code failed its waking (%s) and locked, keeping what rests; the keeper steps back to the prior closure %s on %s\n' "$kw_failed" "$(printf '%s' "$kw_lei" | cut -c1-19)" "$IMAGE_REPO:$kw_t" >&2
    # The prior image stands as the keeper for this recreate alone: the environment names it over the env file's image.
    ( LARES_IMAGE="$IMAGE_REPO:$kw_t"; export LARES_IMAGE; compose --profile pulama up -d --force-recreate "$kw_svc" ) >&2 || { KL_WHY="the new keeper code failed its waking ($kw_failed), and the prior keeper image $IMAGE_REPO:$kw_t did not stand; stand it by hand: LARES_IMAGE=$IMAGE_REPO:$kw_t lares pulama restand, then \`lares rite hoala\`"; return 1; }
    if keeper_wake_by_lei; then
      KL_ROLLED="$IMAGE_REPO:$kw_t"; KL_PRIOR=$kw_lei
      # THE VESSEL'S TAG STEPS BACK BESIDE ITS KEEPER where the image it names stands unadmitted (never under the lei: this build's code just failed).
      admitted_image_or_name step-only || true
      return 0
    fi
    KL_WHY="the new keeper code failed its waking ($kw_failed), and the prior keeper on $IMAGE_REPO:$kw_t woke nothing either ($KL_WHY)"
    return 1
  done
  KL_WHY="the new keeper code failed its waking ($kw_failed), and no kept image carries the prior keeper closure $(printf '%s' "$kw_lei" | cut -c1-19) to step back to"
  return 1
}
# THE KEEPER LIGHTS BY THE CHEAPEST LIVING ANSWER (boot order, step 2). It stands lit: nothing. A lit successor took the fire
# already (`keeper_settle`, inside `stand_pulama`). Else the hoʻāla lei, with no route. Else it stays dark and KL_WHY names the one
# door a route lights by, `lares pulama light admit=true`: no stand asks a route of its own. It answers 0 lit, else 1 with KL_WHY.
# THE HAND'S LIGHT LANDS ITS OWN LINK (`keeper_after_light`, run by the light door): the keeper rests the link the struck fire lit,
# so the handed count starts over. A red pair stops loudly and locks nothing.
keeper_land_struck() {
  kl_out=$(compose --profile pulama exec -T "$(pulama_svc)" node "$PULAMA_MAIN" keeper-land </dev/null 2>/dev/null) || {
    kl_why=$(printf '%s' "$kl_out" | tr -d ' \t\r\n' | sed -n 's/.*"red":"\([a-z-]*\)".*/\1/p')
    die "the keeper pair reads red (${kl_why:-unread}) after the hand's light: the keeper stands lit and nothing locked; read it with \`lares pulama status\`, then \`lares rite kukulu\` picks up from here"
  }
}
keeper_light() {
  KL_BY=""; KL_WHY=""; KL_LEFT=""
  case "$(svc_status "$(pulama_svc)")" in
    *'"lit":true'*) return 0 ;;
    *'"lit":false'*) ;;
    *) KL_WHY="the keeper answers no status (read it with \`lares pulama status\`)"; return 1 ;;
  esac
  if keeper_wake_or_rollback; then return 0; fi
  KL_WHY="$KL_WHY, and the keeper lights by your route at one door: \`lares pulama light admit=true\` on a terminal or glass, gated by your password (then, so the next restart asks nothing: $HOALA_LEI_STRING)"
  return 1
}
# AFTER THE HAND'S LIGHT (the light door): a due run lands the struck fire whatever stands pending, and a live successor lands struck
# only on its own closure (blind read F7); a plain relight on another closure leaves the commit standing for its own rite.
keeper_after_light() {
  pulama_status_read "$(image_id)"
  [ "$ps_lit" = yes ] || return 0
  if [ -z "$ps_struck" ] && [ -n "$ps_successor" ] && [ "$ps_closure" != "$ps_successor" ]; then
    if [ -n "$ps_stale" ]; then printf 'lares-container: a successor pūlama stands pending, naming %s, and reads stale (%s; a self-successor moves nothing); the next kukulu lei successor supersedes it\n' "$ps_successor" "$ps_stale" >&2
    else printf 'lares-container: a successor pūlama stands pending, naming %s, and this keeper runs %s; it stays for its own rite\n' "$ps_successor" "${ps_closure:-no reported closure}" >&2; fi
  fi
  if [ -n "$ps_struck" ] || { [ -n "$ps_successor" ] && [ "$ps_closure" = "$ps_successor" ]; }; then keeper_land_struck; fi
}
# THE IMAGE THE TAG NAMES STANDS ADMITTED, OR THE STAND NAMES IT (boot order, step 3). Under a lit keeper, before a vessel
# starts: the image the tag holds stands in the keeper's admitted set, or a kūkulu offer carries it; else the tag STEPS BACK to
# an admitted image kept here (`<repo>:rev-…`, newest first), and the build it held keeps its own revision tag, so
# `lares rite kukulu` raises it through its gate with no second build. With no admitted image kept, it answers 1 and IA_WHY
# names the image and the two acts that admit one. A dark keeper lists no admission: the light comes first, and this reads nothing.
#
# THE LEI'S CAPS LICENSE THE ADMIT (operator ruling, 2026-11-26: "standing lei caps grant the operator provided authz until the lei
# expires by spends"). Before any step back and before any hand: where a hoʻāla lei stands with a return left for this keeper's
# closure, the keeper admits the image the tag names under the lei, spends ONE return and rests its receipt, with no route and no
# terminal (`keeper_admit_by_lei`). The hand's admit stays the path only where no standing lei covers it: none strung, its
# returns spent, or unstrung (a moved keeper code stops nothing: the lei spends across it). `step-only` ($1) holds the lei out: a build whose gate just
# REFUSED never admits under a lei, it only steps back.
IA_STEPPED=""; IA_WHY=""; IA_BY=""; IA_LEFT=""; IA_LEI_WHY=""
keeper_admit_by_lei() {
  ka_out=$(compose --profile pulama exec -T "$(pulama_svc)" node "$PULAMA_MAIN" hoala-admit </dev/null 2>/dev/null) || true
  ka_flat=$(printf '%s' "$ka_out" | tr -d ' \t\r\n')
  ka_reading=$(printf '%s' "$ka_flat" | sed -n 's/.*"reading":"\([a-z-]*\)".*/\1/p')
  case "$ka_reading" in
    admitted)
      IA_BY=lei
      IA_LEFT=$(printf '%s' "$ka_flat" | sed -n 's/.*"left":\([0-9][0-9]*\).*/\1/p'); IA_LEFT=${IA_LEFT:-0}
      printf 'lares-container: the pūlama admitted %s under the kukulu lei keeper half: one return spent, %s left; it asked no route and left one receipt (`lares pulama tessera`)\n' "$1" "$IA_LEFT" >&2
      [ "$IA_LEFT" != 0 ] || printf 'lares-container: the returns of the kukulu lei keeper half lie spent; string another on a terminal: %s\n' "$HOALA_LEI_STRING" >&2
      return 0 ;;
    already-admitted) return 0 ;;
    ''|hoala-lei-absent|hoala-unavailable) IA_LEI_WHY="no kukulu lei keeper half stands" ;;
    hoala-returns-spent) IA_LEI_WHY="the returns of the kukulu lei keeper half lie spent" ;;
    hoala-lei-unstrung) IA_LEI_WHY="the kukulu lei keeper half stands unstrung" ;;
    closure-unreported) IA_LEI_WHY="the keeper's image carries no closure label, so the kukulu lei keeper half reads no keeper to license" ;;
    *) IA_LEI_WHY="the kukulu lei keeper half refused ($ka_reading)" ;;
  esac
  return 1
}
admitted_image_or_name() { # $1 = `step-only` to hold the lei's admit out, or nothing
  IA_STEPPED=""; IA_WHY=""; IA_BY=""; IA_LEFT=""; IA_LEI_WHY=""
  ia_digest=$(image_id) || ia_digest=""
  [ -n "$ia_digest" ] || return 0
  pulama_status_read "$ia_digest"
  [ "$ps_lit" = yes ] || return 0
  [ "$ps_admitted" != yes ] || return 0
  if offer_carries "$ia_digest"; then return 0; fi
  if [ "${1:-}" != step-only ] && keeper_admit_by_lei "$ia_digest"; then return 0; fi
  # A HELD DIGEST NEVER STEPS BACK (vulcan.roots.the-digest-split): the begun halves bind it, so the tag stays and the admit the
  # stand owes names itself (the lei's, or the hand's on a terminal), never a vessel risen on another image.
  if [ -n "$R_DIGEST" ] && [ "$ia_digest" = "$R_DIGEST" ]; then
    printf 'lares-container: %s holds %s, the staged image the begun halves bind; the tag steps back nowhere\n' "$IMAGE_REF" "$ia_digest" >&2
    return 0
  fi
  # THE STATUS READ AGAIN: the lei's spend ran no admit, and the admitted set reads as it stood for the step back below.
  pulama_status_read "$ia_digest"
  ia_tags=$(docker image ls --format '{{.Tag}}' "$IMAGE_REPO" 2>/dev/null | tr -d '\r') || ia_tags=""
  for ia_t in $ia_tags; do
    case "$ia_t" in rev-*) ;; *) continue ;; esac
    ia_id=$(docker image inspect --format '{{.Id}}' "$IMAGE_REPO:$ia_t" 2>/dev/null | tr -d '\r') || continue
    [ -n "$ia_id" ] && [ "$ia_id" != "$ia_digest" ] || continue
    case "$ps_list" in *"\"$ia_id\""*) ;; *) continue ;; esac
    case "$ps_ended" in *"\"$ia_id\""*) continue ;; esac
    tag_outgoing
    docker tag "$IMAGE_REPO:$ia_t" "$IMAGE_REF" || die "the admitted image $IMAGE_REPO:$ia_t could not take the tag $IMAGE_REF; nothing started: tag it by hand (docker tag $IMAGE_REPO:$ia_t $IMAGE_REF), then run this again"
    IA_STEPPED=$ia_t
    printf 'lares-container: %s held %s, an image the pūlama never admitted (a build no gate passed, and no hand admitted); the tag steps back to the admitted image %s (%s), and the unadmitted build keeps its revision tag: `lares rite kukulu` raises it through its gate\n' "$IMAGE_REF" "$ia_digest" "$IMAGE_REPO:$ia_t" "$ia_id" >&2
    return 0
  done
  IA_WHY="$IMAGE_REF holds $ia_digest, an image the pūlama never admitted and no kūkulu offer carries, and no admitted image stands kept here; admit it by hand on a terminal (\`lares pulama admit\`), or raise it through its gate (\`lares rite kukulu\`)"
  [ -z "$IA_LEI_WHY" ] || IA_WHY="$IA_WHY; no standing lei covers the admit ($IA_LEI_WHY: $HOALA_LEI_STRING)"
  return 1
}
