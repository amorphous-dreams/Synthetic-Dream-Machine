#!/bin/sh
# lararium-container-boot — found THIS container's OWN Lararium, then serve. Per the per-vessel
# identity model, each vessel mints its own identity (separate from the operator identity), so a
# containerized Lararium founds its own (own vessel key + operator + binding edge) into its own
# volume — an independent sovereign hearth. The product image carries the engine island and the
# compiled CLI; this root gets its own genesis copy so `lares found` can read the CID.
set -e
: "${LAR_ROOT:?LAR_ROOT must be set}"
. tools/test-container-route.sh

mkdir -p "$LAR_ROOT/genesis"
cp /app/genesis/seed.json "$LAR_ROOT/genesis/" 2>/dev/null || true
cp -r /app/genesis/cas  "$LAR_ROOT/genesis/" 2>/dev/null || true   # the CAS substrate (engine/plugin blobs by CID — re-genesis)
# The genesis seed carries the ISLAND ALONE. The social bootstrap — one vessel's address book — lives
# in that vessel's own store (<lares>/vessel), so no copy of a seed can hand a container someone
# else's identity. Each container founds its own below.
#
# THE STORE SITES BY CLASS. Under LAR_ROOT each first-level directory names one class — hearth, library,
# projections, config, cache, run — and the spirits' substrate stands at `<root>/hearth/vessel`.
# A probe reading one segment short finds nothing and re-founds a container that already stands.

# THE CARD OF A STAGED HEARTH. On a staged root the founding's read-back stands in, and its JSON answer carries the
# seed card's code; a quorum this boot grows reveals it to roll the charter. Test roots alone: a live card never
# rests anywhere but on its paper, and an attached founding prints it on the terminal for a person to keep.
_card=""
_json_line() { node -e 'let s="";process.stdin.on("data",(d)=>{s+=d}).on("end",()=>{const l=s.split("\n").filter((x)=>x.startsWith("{")).pop();process.stdout.write(l??"")})'; }
_card_of() { node -e 'let s="";process.stdin.on("data",(d)=>{s+=d}).on("end",()=>{try{process.stdout.write(String(JSON.parse(s).data.cards[0].code??""))}catch{}})'; }

_bootstrap="$LAR_ROOT/hearth/vessel/social-bootstrap.json"
# A HEARTH WHOSE FOUNDING STOPPED RESUMES. A place that stands with no face lit, under LAR_STAND_FACE, runs the
# Stable founding act again: the act skips what stands (the place, a seed charter it already seated) and completes.
_resume=""
if [ -f "$_bootstrap" ] && [ -n "${LAR_STAND_FACE:-}" ] && ! grep -q 'bags/persona/membership/' "$_bootstrap"; then _resume=yes; fi

if [ ! -f "$_bootstrap" ] || [ -n "$_resume" ]; then
  echo "[boot] founding this container's own Lararium (own vessel identity)…"
  # skip-build=true uses the CLI and daemon already compiled into the product image.
  #
  # THE HUMAN ROUTE. A founding seals custody from birth and gathers its route (a passphrase or a paper pin) from a
  # TTY ALONE: no flag and no env var carries one. Two shapes reach this line.
  #   · ATTACHED (`docker compose run --rm -it <service>`): the CLI prompts on the terminal, and a hearth's card
  #     prints there and reads back there.
  #   · A DISPOSABLE TEST HARNESS (the mesh scenarios, the rehearsal): the compose file declares the root scratch with
  #     LAR_STAGE_DIR, and the existing test door founds the custody under a fixed test passphrase first. The door
  #     refuses any root without the staging marker (`.lar-test-scratch`), which this boot writes only under LAR_STAGE_DIR.
  # Neither shape standing, the founding below refuses BY NAME (CredentialTtyRefusal) and says how to run it attached.
  if [ -n "${LAR_STAGE_DIR:-}" ] && [ -z "$_resume" ]; then
    node tools/test-scratch-marker.mjs "$LAR_ROOT"
    node tools/seed-test-custody.mjs "$LAR_ROOT"
  fi
  # A HEARTH FOUNDS BY THE STABLE FOUNDING ACT. `LAR_STAND_FACE` names persona zero: the act stands the place, the
  # face's root, its one-seat PRIVATE seed charter (the seat's own key, its next key on a card read back) and the
  # face that binds the charter's AID, in one act. A Herm container leaves it unset on purpose: a place with no face
  # IS its standing (Lares Viales). The face lifts peerless: every doc it mints lives on local disk, and the
  # staged peers below seat only after the founding.
  if [ -n "${LAR_STAND_FACE:-}" ]; then
    echo "[boot] founding the hearth '${LAR_STAND_FACE}' by the Stable founding act…"
    # THE KAHU'S FACES FOUND IN THIS SAME ACT (`faces=`): a face after the founding founds only at the pūlama, and the vessel's
    # `persona new` names and seats a face that already stands. Persona zero takes the first chair; each later one its own face.
    _kahu_faces="$(printf '%s\n' "${LAR_STAND_KAHU:-}" | tr ',' '\n' | grep -c . || true)"
    _faces_arg=""
    if [ "${_kahu_faces:-0}" -gt 1 ]; then
      _faces_arg="faces=$(seq 1 $((_kahu_faces - 1)) | sed 's/^/kahu-/' | paste -sd, -)"
    fi
    if [ -n "${LAR_STAGE_DIR:-}" ]; then
      # A staged root: the read-back stands in, and the JSON answer carries the card's code for the roll below.
      _out="$(test_container_route node packages/lares-cli/dist/src/bin/lares.js found hearth=true name="$LAR_STAND_FACE" $_faces_arg skip-build=true json=true)" \
        || { echo "$_out"; echo "[boot] the hearth did NOT found (see above) — serving as a place, at the waking floor"; }
      _card="$(printf '%s\n' "$_out" | _json_line | _card_of)"
    else
      # A live root: the card prints on this terminal and reads back there, and no answer carries its code.
      test_container_route node packages/lares-cli/dist/src/bin/lares.js found hearth=true name="$LAR_STAND_FACE" $_faces_arg skip-build=true \
        || echo "[boot] the hearth did NOT found (see above) — serving as a place, at the waking floor"
    fi
  else
    test_container_route node packages/lares-cli/dist/src/bin/lares.js found skip-build=true
  fi

  # THE CHAIRS SEAT ON THE STANDING VESSEL (`seat_kahu`, below): the card this founding printed waits for the unlock, since
  # no client process opens the vessel's key once it rests sealed.
  _kahu_card="$_card"
  # A staged hearth whose card no roll took prints it for the harness that may roll it later (test roots alone).
  if [ -n "${LAR_STAGE_DIR:-}" ] && [ -n "$_card" ] && [ -z "${LAR_STAND_KAHU:-}" ]; then
    echo "[boot] staged seed card: $_card"
  fi
  _card=""
fi

# A VESSEL STANDS HOLDING NO KEY, and only a TTY opens one. A DISPOSABLE TEST HARNESS (LAR_STAGE_DIR: the mesh
# scenarios, the rehearsal) has no TTY, so its staged root unlocks through the test door, which refuses any root
# without the staging marker this boot wrote above. The door waits in the background on the daemon's own name: it answers
# rc 3 while no daemon answers at the rendezvous name (`/tmp/lares-<uid>/<digest>.sock`), and asks again only when that
# directory changes (tools/await-event.mjs), then sends the unlock frame once. No count of tries decides. An unstaged
# container stays at the floor until a person runs `lares wear`.
# A HEARTH THAT CARRIES IS NOT YET A HEARTH THAT TENDS. `LAR_STAND_KAHU` names the chairs' Handles, comma-separated:
# persona zero takes the first (its seed chair stays its own), each later one stands on the face the founding act founded
# for it (`faces=kahu-1,…`, h1, h2, …), and the seed card reveals so `seal rotate` rolls the seed charter to every chair
# that stands, under a majority rule. The AID the founding minted stays the hearth's name: a roll moves the seats and never
# the Nexus. It runs ONCE, on the standing vessel the founding's unlock opened (only the vessel's key session opens the
# sealed records a seat writes); a later boot holds no card and seats nothing.
seat_kahu() {
  [ -n "${LAR_STAND_KAHU:-}" ] || return 0
  # A boot that founded nothing holds no card and asks no chair.
  [ -n "${_kahu_card+x}" ] || return 0
  if [ -z "${_kahu_card:-}" ]; then
    echo "[boot] ⚠ LAR_STAND_KAHU asks for chairs, and no seed card stands in this boot's hand (an attached founding"
    echo "[boot] ⚠ keeps its card on paper, and a later boot holds none): roll the charter by hand, \`lares nexus seal rotate\`, with the card."
    return 0
  fi
  echo "[boot] growing the seed charter to the founding kahu: ${LAR_STAND_KAHU}"
  _i=0
  # `printf '%s'` ENDS WITHOUT A NEWLINE, and `while read` returns false on a final unterminated line after
  # assigning it — so the last chair silently never stood. Each line ends here.
  printf '%s\n' "$LAR_STAND_KAHU" | tr ',' '\n' | while IFS= read -r _handle; do
    [ -z "$_handle" ] && continue
    _label="kahu-$_i"; [ "$_i" -eq 0 ] && _label="$LAR_STAND_FACE"
    test_container_route node packages/lares-cli/dist/src/bin/lares.js persona new "$_i" \
      name="$_label" handle="$_handle" seat=true \
      || echo "[boot] kahu $_i ('$_handle') did NOT stand — the roster will read short"
    _i=$((_i + 1))
  done
  _chairs=$(printf '%s\n' "$LAR_STAND_KAHU" | tr ',' '\n' | grep -c .)
  # THE ROLL RIDES THE WORN FACE: every chair's face stands open now, and a command acts as the face the vessel wears
  # (rulings/the-worn-face-is-the-default-reach). The founding face, persona zero, wears from the first stand and holds the
  # seed chair the card arms, so it acts the roll and its realm edge anchors.
  test_container_route node packages/lares-cli/dist/src/bin/lares.js nexus seal rotate cold-key="$_kahu_card" threshold=$(( _chairs / 2 + 1 )) \
    || echo "[boot] the seed charter did NOT roll (see above) — this hearth tends under its one seed seat"
}

if [ -n "${LAR_STAGE_DIR:-}" ]; then
  (
    # THE CODE IS READ, NEVER OBEYED. This script runs under `set -e`, and a bare failing command ends the subshell at
    # its first non-zero exit; the `&&`/`||` list keeps the exit code as a value this line reads.
    # Any code but 3 settles it (0 opened, 1 the daemon said otherwise, 2 unmarked).
    node tools/await-event.mjs retry=3 watch="/tmp/lares-$(id -u)" under=/tmp -- node tools/unlock-test-custody.mjs "$LAR_ROOT" >/dev/null 2>&1 && _rc=0 || _rc=$?
    # The chairs seat before the door's line prints, so a harness that waits on that line reads a hearth whose roster stood.
    if [ "$_rc" -eq 0 ]; then seat_kahu; fi
    echo "[boot] staged custody unlock: door rc $_rc"
  ) &
fi

# A STAGED ROOT'S SETTINGS. A house's settings rest in its config home as tiddlers a person edits; a mesh scenario has no
# person, so its compose names two of them and this boot writes them there. A blank one stands at the shipped default.
if [ -n "${LAR_STAGE_DIR:-}" ]; then
  mkdir -p "$LAR_ROOT/config"
  printf 'title: $:/config/lares/mesh/peers\n\n%s\n' "${LAR_STAGE_PEERS:-}" > "$LAR_ROOT/config/config-mesh-peers.tid"
  printf 'title: $:/config/lares/mesh/dial-label\n\n%s\n' "${LAR_STAGE_DIAL_LABEL:-}" > "$LAR_ROOT/config/config-mesh-dial-label.tid"
fi

echo "[boot] serving…"
exec node packages/lararium-node/dist/src/main.js
