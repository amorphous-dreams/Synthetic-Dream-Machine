# glass-hands ~ hand acts at the terminal OR the glass, and durable custody on the user stack

> ✅ LANDED (familiar 2026-12-11): P2 built by glass-hands 1–2 (keeper hand.prove/spend/rekey, booked `tab` on a spent pass, every glass hand act from a tiddler's `lares-dispatch`, floor accept admits its pin; F7 green). Still owed from this scout, after the founding: durable storage + encrypted replica, cofound thaw. Burns with road/ at step 7.

glass-hands-scout (Lares Spirit), 2026-12-10, read-only scout of `/home/joshu/sdm-benches/pulama.founds` at 44b1ac20d.
Bearing: `lar:///hands.reach-the-glass`. Paths sit relative to that tree unless noted.
Rulings read: `held-leaves/gems/rulings/2026-12-10-hand-acts-at-terminal-or-glass.tid`, `held-leaves/gems/design/two-stacks.tid`.
Frame read: `docs/dreamnet-rhizome.mem` (#/the-ground, #/two-surfaces), `docs/federation.mem` (#/procedure),
`lararium/mesh/dreamnet-architecture.mem` (#/two-axis-topology, #/the-relay-floor, #/the-nexus-scales),
`api/pono/the-veil-ladder.mem` (#/the-base-model), `held-leaves/road/pulama-browser.md`.

## Verdict (read this first)

Most of the glass road already stands, under other names. The browser has a ceremony document (a clean window with no opener and a strict
policy) that takes a passphrase and sends it down a brokered port to the **keeper worker**. The keeper holds it behind a ticket
(`browser-keeper-host.ts` `route`), and every ward act (lei, fleet-join answer, walk ward, `ward.sign`) opens the face root there.
The reset passes a **confirm gate** (`ceremony/critical-gate.ts`) that proves the passphrase against the slot tree.
What the glass lacks: the **booked asker**. The one hand-code table (`HAND_ADMITS`, `lararium-mesh/src/hand-refusal.ts`) gates
promote, kapae, swarm lei, sense, shore, retire-wiki, share, floor-accept and render-out through `askerRefusal(ctx.asker)`. Nothing
on the browser books an asker: no path in `lararium-browser/src` or `lararium-web/src` names one. So the shared `openDaemonVmCore`
(`lararium-tw5/src/daemon-vm-core.ts:680-706`) reads `asker` as undefined, and each of those acts refuses `hand-unattested` on a
browser vessel. Its words tell the human to go to "a terminal whose processes the host can read", a terminal the user-stack human
does not have. The cure follows one shape: the glass earns a booking (`tab`) only through a ceremony that proved the human password
at the keeper, and the refusal sentence names both roads.

One seam needs truing on the node side too. `askerRefusal` admits `tab` today for every non-terminal act
(`hand-refusal.ts:56`), and `uds-channel/seat.ts:237-247` books `tab` for any frame that names it from a peer it reads as `hand`. The
node accepts a tab's own word with no password. Under the ruling ("gated by the human password"), `tab` must stand only where a
proof was spent. Burn the bare self-claim; don't copy it to the browser.

## 1. The hand-act inventory

Every act a person's hand alone runs, with where it refuses today and whether it applies to a browser home hearth (user stack, no node).
"Glass road" names what answers there.

### 1a. `HAND_ADMITS` (the one table, `lararium-mesh/src/hand-refusal.ts:80-110`), answered through `askerRefusal`

| Act (verb key) | What it does | Refuses at | Terminal-only (`terminal: true`)? | User stack |
|---|---|---|---|---|
| `promote-commit` `-drop` `-orphan` `-keep` `-orphan-drop` | settles the promote panel: a stage's commit, drop, orphan | store door (`store-door-verbs.ts:296` `PROMOTE_HAND_CODES`), daemon (`daemon-behavior.ts:468`), code `promote-needs-hand` | no (tab admits) | **yes**: a wiki's drafts settle on every hearth |
| `kapae-raise` `kapae-lower` | sets a device or edge aside (dyad shadow) and back | store door, `kapae-needs-hand` | no | **yes**: the user's own fleet (phone + laptop) needs kapae |
| `swarm-lei-kui` `-unstring` `-restring` | strings a lei (a rite's grant) | `swarm-door.ts:28`, `swarm-needs-hand`; the root signs at the ward (node: pūlama `lei`; browser: ward act) | no | **partly**: a lei grants rites. Kūkulu and keep leis need a host (no docker on a browser). A lei for a browser-side rite stays meaningful, so list each rite the browser runs before wiring |
| `promote` `retire` `un-retire` `purge` (sense) | moves what the sensorium keeps | `sensorium-lifecycle.ts:188`; CLI `sense-lifecycle.ts:38` reads its own branch; `verb-caps.ts:51` | **yes** (terminal) | **no today**: no sensorium runs in the browser (captured conversation memory stands as a node lane). The fork stays open until one does |
| `shore restore` `remove` `settle-removal` | answers a pending removal on the shore | `shore-verb.ts:384-406`, seat `:792`, `hand-act-only` | no | **yes**: the browser runs a shore (`browser-cid-shore.ts`, `shore-writes.e2e.test.ts`) |
| `retire-wiki` | unmints a face's wiki shell | `WIKI_HAND_CODES` `store-door-verbs.ts:311`, `wiki-mint-handlers.ts:276` (terminal), `retire-needs-hand` | **yes** at the mint handler | **yes**: a browser mints wikis. **Gap: terminal-only shuts the glass out.** The ruling puts the glass beside the terminal, so this flag must open to a password-proved tab |
| `share-set` `share-apply` | who reads and writes a bag | `WIKI_HAND_CODES`; CLI `share-cmd.ts:137`; keyhive `working-layer-realm.ts:386` (terminal) | **yes** in keyhive | **yes**: sharing to a cabal drives the user stack. The same terminal-only gap as above |
| `floor-accept` `floor-adopt-apply` | accepts a floor release (the vessel pin) | `FLOOR_HAND_CODES` `store-door-verbs.ts:302`, `floor-needs-hand` | no | **yes**: `browser-floor-pin.ts` already calls the same mesh accept seam. The pin per Nexus stands the user's ADMIT root (two-stacks) |
| `wiki-render-out` | derived bytes land in a bound workspace (disk write) | `DISK_WRITE_HAND_CODES` `:324` | no | **no**: a browser binds no workspace dir. Refuse by name (`needs-a-host-dir`) |

`tiddler-verbs.ts:2310,2466` also reads `askerRefusal(ctx.asker)` (no terminal flag) for an overwrite or delete of a held record.
That gate reaches the glass too.

### 1b. Branch-read acts (CLI `readOwnHand`, `hand-act-gate.ts:62-68`): each needs a host process

| Act | Where | User stack |
|---|---|---|
| `lares found force=true` | `found.ts:263` | **no**: the browser founds from the page's own founding door (veil-ladder #/the-base-model (5)) |
| `lares rite land abandon=true` | `rite.ts:213` | **no**: tessera rites ride kūkulu and keep on a host |
| `lares home undo` | `tunnel-door.ts:115` | **no**: operator homes |
| `lares wear` | `wear.ts:40` | glass twin exists: the ceremony unlock |
| `lares palace teardown confirm=true` | `palace-teardown.ts:186` | **no** (mempalace lives on the node) |
| spirit release | `spirit-shrine/refusal.ts:16`, `spirit.ts:1886` | **no today**: spirits run under a harness on a host |
| `lares <kind> share …` | `share-cmd.ts` | **yes**, through the share verbs in 1a |

### 1c. Socket-peer acts on the custody door and the pūlama's hand door (`readHand`, `proveRoute: true`)

| Act | Node road | Browser road today | User stack |
|---|---|---|---|
| light / unlock | `pulama light`, `lares wear` | ceremony unlock → keeper | **yes** (stands) |
| lock | `pulama lock [faces]` (two-phase close) | last tab leaves (`locks-by-leaving`) | **yes**. A per-face lock stays owed (pulama-browser.md §2) |
| rekey (one slot's passphrase) | `pulama rekey vessel\|N` | `rotate-place` refuses `hand-needed` at the console | **yes**: a user changes their password. **Owed at the glass** |
| bind / unbind / backup / restore (`vault`) | custody door frames | console refuses `hand-needed`. Bind-first runs through the ceremony | **yes**: backup and restore feed §2 |
| recard | `pulama recard N` + `vault recard` | none | **yes** once multi-face lands; low rank |
| admit / unadmit (image) | `pulama admit` | **none**: the page spawns whatever bundle the origin serves | **yes** as a form: the user's ADMIT root holds the bundle digest plus the floor pins. The act differs (§1d) |
| lei / publish / sign (ward) | pūlama `lei`, `publish`, `sign` | ward acts on the keeper (`browser-ward.ts`, `browser-fleet-root.ts:341`) | **yes** (stands) |
| keep-seat | pūlama `keep-seat` | none | **yes**: the replica in §2 rides it |
| name-successor, keeper-offer/vest/receive/land, take-fire, name-successor-lei, closure, image | pūlama keeper tally | — | **no**: keeper succession across a container gap. A browser keeper rebuilds from IDB, with no gap to cross |
| reset (burn the place) | `lares vessel reset` (operator: denied to seats) | ceremony `#reset=` under the confirm gate | **yes** (stands, already password-gated) |

### 1d. The user stack's own hand acts (none stand on the node list)

* **ADMIT the bundle**: accept a served bundle digest that differs from the one admitted before. It answers the pūlama's `admit`.
  Today no browser code checks it (pulama-browser.md §1).
* **Fleet-join answer** on a browser-founded house: the root holder stands in the browser. It runs as a ward act today, so it stands.
* **Climb or burn an overlay**: wear a Handle, join a cabal, burn either (`browser-handle-verbs.ts` holds a self-burn). A burn changes
  who holds authority (session-contract: "a seat never signs an act that changes who holds authority"), so it rides the hand table.

## 2. The one isomorphic shape

**The act names itself one way.** Every refusal comes from `handRefusalOf` with its `act` and `line`. Today the sentence ends
"Ask the operator to run `<line>` on their own terminal". It becomes: "…on their own terminal, or at their glass (the house
raises the ask; the human password confirms it)". `line` keeps the CLI argv. The glass names the same argv through the console door's
form (`lares("shore","remove",…)`), so one string names the act on both doors.

**Two answerers, one door behind them.**

```
terminal:  human types argv → CLI → (route read on a real TTY, no echo: pulama-verbs readRoute)
           → hand door / custody door → keeper (pūlama) proves the route against its attempt budget → act runs
glass:     human presses the act's control (or calls the console door) → vessel raises a ceremony ask {act, digest}
           → ceremony document takes the password → brokered port → keeper `route` → ticket
           → the keeper PROVES the ticket (the same `CustodyHolder.proves` read the pūlama's `admit` runs: it opens nothing,
             a miss spends an attempt) → it mints ONE hand pass for {act digest, session} → the vessel books `asker: "tab"`
             for that one requestId → the act runs through the same verb table and the same askerRefusal
```

Reuse, no browser-only copy:
* **The proof reuses** `critical-gate.ts` (its `held` class proves a passphrase by the unwrap alone) and the keeper's route tickets.
  Move the "prove a route, open nothing, spend an attempt" act to `keeper-serve`/`keeper-wire` as one frame op (`hand.prove`). The
  node's pūlama answers it over the UDS, the browser keeper over the MessagePort: the same codec (`keeper-wire.ts` "ONE CODEC, MANY
  CHANNELS").
* **The pass names one act.** It binds the act digest the ceremony painted (`CeremonyAsk.digest` already hashes `askId, kind, act`)
  and spends on that one requestId, the way `daemon-vm-core`'s `sessionAsks` booking spends one delegate. A second act asks again.
  No clock: an event ends it (spent, superseded, session closed), as in `act-license.ts`.
* **The verdict reads one way.** `askerRefusal` keeps its shape. `tab` admits only where a pass booked it. The `terminal: true` flag
  becomes "a person's hand at terminal or glass", and both `cli` and a pass-booked `tab` admit there. Nothing else changes per door.
* **Never a seat.** A seat (`ai` peer, seat mark) still refuses `hand-act-only` before any ask rises. The glass ask rises only
  from the page's own control under the browser's live activation (`act-license.ts` `userActivation.isActive` + the unspent act), so
  no script in a wiki (the mirror shares the page heap) raises a password ask on its own. Activation only keeps asks from rising
  unbidden. It approves nothing and claims no presence. The warrant is the password proved over the island path (§7, lamplighters
  #/reach).
* **Island reach, both doors.** The terminal's route crosses the pūlama's hand door (a socket mounted nowhere else). The glass's
  route crosses tab → ceremony → keeper over MessagePorts. Neither path carries remote transport (`tend/island`). A `hand.prove`
  that reaches a keeper over carriage refuses `hand-needs-island`.

## 3. What the browser keeper must expose

1. `hand.prove {ticket, act-digest}` → `{pass}` | refusal (`no-slot-opens` + attempts left, `keeper-locked`). It runs in
   `browser-keeper-host.ts` beside `route`/`act`/`ward.*`, under the same attempt budget that outlives a rebuilt vessel worker.
2. `hand.spend {pass, requestId}` from the vessel worker: one use. The vessel books the asker only after the spend answers.
3. `rekey {slot}` (the glass twin of `pulama rekey`): old route then new route twice (the ward's `bind`/`retype` pair).
4. `keep-seat` (the glass twin of the pūlama's): mint and rewrap the keep pair under the user's routes, for §2 of the storage section.
5. `admit {bundle digest}`: rest the admitted digest beside the floor pins. A boot reads it before the vessel worker spawns.
6. The mirror: an `ev` naming each pass minted and spent (ids alone), so the page paints "awaiting your password for <act>".

## 4. Canon to true

* `api/pono/session-contract.mem` (hitl-reads-a-hand, line 85): "an attended spirit … names the command for the person to run"
  becomes "names the act for the person's own terminal or glass, gated by the human password". Add the glass reading: a tab books a
  hand only on a pass the keeper minted from a password proof.
* The lares MCP's server instructions ("names the command for the operator to run on their own terminal"):
  `packages/lararium-sensorium/scripts/lares_mcp.py` and wherever the TS MCP words it. Add "or at their glass". Also swap
  "operator" for "person" (operator names an INFRA position, two-stacks).
* `lararium-mesh/src/hand-refusal.ts` header and `handRefusalOf`'s two sentences. `lararium-node/src/hand-act-gate.ts` header.
* `docs/pono/browser-vessel-lift.mem` #/the-console-door (`hand-needed` reads "the vessel raises its ask") and #/the-confirm-gate:
  the confirm gate grows from "critical procedures" to every hand act, as the pass-minting half.
* `docs/pono/seat-harness.mem` #/the-ward: name the glass ward ask as a hand act's road.
* `lararium-web/src/console-door.ts` `NOT_HELD`: `rotate-place` and `vault backup|restore` move from `hand-needed` to ceremony-held
  rows as they land.

## 5. Slices (each small, each with its own red)

1. **Mesh seam**: `handRefusalOf` names both roads. `askerRefusal(asker, {terminal, pass})`: `tab` admits only with a spent pass, and
   `terminal` admits `cli` or a pass-booked `tab`. Red: `tab` with no pass refuses `hand-unattested`, and a pass-booked tab admits
   `retire-wiki` and `share-set`. Vitest in `lararium-mesh` (pure).
2. **Node seam**: `uds-channel/seat.ts` stops booking `tab` on a frame's own word. Red: a hand-peer frame naming `hand: "tab"`
   refuses `promote-commit` until a pass rides. Vitest in `lararium-node` (seat suite).
3. **Keeper wire**: `hand.prove` / `hand.spend` ops in `keeper-wire` + `keeper-serve`. Red: a wrong route spends one attempt and
   mints nothing, and a pass spends once. Run in-memory over `keeperChannelPair`, one suite for both hosts.
4. **Browser keeper**: `browser-keeper-host` answers the two ops over a ticket. Red: no byte of the route crosses to the vessel
   thread, and a rebuilt vessel worker earns no fresh attempts. Extend `browser-keeper-worker.test.ts`.
5. **Vessel booking**: `open-browser-vessel`/`vessel-host` raise a ceremony ask for a `HAND_ADMITS` verb, spend the pass, and book
   `asker: "tab"` on that requestId into `openDaemonVmCore`. Red: `shore remove` from the console refuses `hand-unattested` before,
   and lands after a ceremony with the right password. Browser vitest + `vessel-host-keeper-route.test.ts`.
6. **Chromium**: `LAR_BROWSER=1` e2e: press a promote-commit control, type the password in the ceremony window, see the commit land.
   A wrong password leaves the stage standing. Extend `ceremony.e2e.test.ts`.
7. **Glass rekey**: the ceremony's rekey ask over the keeper's `rekey`. Red: the old password stops opening, the new one opens, and
   faces stand untouched.
8. **Canon true** (§4), with the console `NOT_HELD` rows moved as each slice lands.

## 6. Forks the rulings leave open

* **Default none.** Two named readings, each decided as written above, the operator may overrule:
  * The sense verbs stay node-only until a browser sensorium exists (no glass road owed now).
  * A `terminal: true` act (retire-wiki, share, the keyhive working-layer realm) opens to the glass. The ruling's "terminal OR glass"
    reads as covering it. The terminal-only flag existed to refuse a bare tab, and the pass now does that job.

## 7. The anon floor and the climb (the familiar's added scope, trued by the coordinator's corrections)

**The warrant reads by REACH, never by presence** (lamplighters #/reach). A glass hand act stands on the human password proved
at the keeper over an **island path**: the person's own tab → ceremony document → brokered port → their own keeper worker, with no
remote transport on that path (`tend/island`). The browser's `userActivation` and the act license only keep a wiki script from
raising an ask unbidden. They approve nothing and claim no body at the glass. A `hand.prove` frame that arrives over a relay or
any carriage refuses by name (`hand-needs-island`), so a remote peer never answers a hand act. On the node the terminal's TTY route
(the pūlama's hand door, a socket mounted nowhere else) plays the same island role.

**Hand acts at the anon floor.** An anon browser vessel holds no password until its first bind (veil-ladder (3): the veil key
rests in the open pre-bind window). The confirm gate already reads that state as `bare`, where the act's typed phrase confirms
over the same island path. That weakens no gate: nothing sealed stands to protect, and a seat still refuses before any ask rises.
The password gate starts at the first bind. Slice 1's `askerRefusal` takes the gate's class (`bare` | `held`) from the keeper.
**No URL selects a founding** (veil-ladder (5)): no query string, fragment or invite link raises a founding or a hand act. An invite
the human carries lands through the page's own door, as fleet-join files do.

**ADMIT reads as an open edge, apart from the ladder.** The veil ladder carries no warrant for "an anon vessel trusts the surface
origin until it climbs". The browser stands its place and asks nobody; the ladder speaks of keys and content, never of the code the
origin serves. In code, every browser vessel trusts the served bundle whatever rung it stands on: no browser path checks the bundle
against an admitted digest (pulama-browser.md §1, "Admits an image: none"), and the floor pins a fleet join carries
(`browser-gate-pins.ts`) gate which relay a vessel dials, never which code the page runs. **Open edge, named:** who admits a
browser's bundle, against what root (the floor pins per Nexus, a recorded digest), and whether the act stays a hand act (§3 item 5)
or the floor accept carries it. Two-stacks' "an anon vessel trusts the surface's origin until it climbs" should drop the clause
until the edge closes; ADMIT stays a separate road from the climb.

**Burn test, scoped to the gap.** The browser's burn fall back stands built (veil-ladder #/the-base-model "Built and owed"):
`packages/lararium-browser/tests/veil-floor-boot.test.ts` **VF5** clears a booted face's custody tree, reboots, and proves the
vessel wears no face, the floor record reads byte-equal, the other face's overlay stands, the burned face refuses `face-not-worn`,
and a replay falls no further. VF1-VF4 prove the floor stands first and an admit overlays it without replacing.
What VF5 leaves unasserted, and so what the test adds:
* **Key intact across each climb and burn.** VF5 compares the floor RECORD and never the place's key: assert the place AID, the
  veil public key and the `floor-rest` seed's derived key (`floorRestKey`) read the same bytes at floor → founded face → second
  face → burn → replay.
* **Floor content intact.** VF5 asserts the record's `daemonUrl` and never a floor document's content. Write records at the floor
  before any face, then read them after each step. **Gap to settle with it:** the Lift MOVES floor content into the first face's
  working layer (veil-ladder (2)), and VF5's burn clears that face's tree. So after burning the FIRST face, the floor may hold
  nothing of the human's pre-climb writes, against "its own content whole" (#/the-ground). The test names the reading: run the burn
  on the face the Lift fed, and check whether the floor reads the pre-climb records. A red here makes an owed edge for
  the-veil-ladder-record #/owed (a reverse Lift on that face's burn, or the floor keeping a copy). Neither cure gets chosen here.
* **Handle and cabal overlays.** VF5 burns a face (the PersonaGroup overlay). A Handle burn (`browser-handle-verbs.ts`, self-burn)
  and a cabal burn stand untested against the floor. B2: wear a Handle → burn → AID, veil key, floor content and face content
  unchanged, handle-card withdrawn. B3 (two in-process vessels): cabal join → shared read → burn → the past read stands, a later
  write never arrives. The browser has no live cabal crossing yet (dreamnet-rhizome #/what-holds-what-owes), so B3 waits on it, and
  its `LAR_BROWSER=1` chromium leg extends `golden-whole-road.e2e.test.ts` once it lands.
* Slices: **B1** extends VF5 with the key and floor-content asserts (pure browser vitest, `fake-indexeddb` as the suite already runs).
  **B2** adds the Handle burn to the same file. **B3** waits.

---

# Durable storage on the user stack

The browser is the user's **home hearth** (two-stacks), so custody at rest must outlive the tab and, where the browser evicts the
origin, re-found from the user's own keys.

## A. How durable storage is requested now

* `lararium-browser/src/secure-context-gate.ts:150-176` `readPersistence`: `persisted()`, then `persist()` on its first refusal, read
  as `persistent | best-effort | unknown`, plus `estimate()` for the ceiling. `main.ts:729-735` calls `requestDurableStorage()` once
  per boot **after** the vessel stands. It prints the storage line and, through `phone-seat.ts` (pure), the Home Screen install offer.
  The offer shows only where the context is secure, the page is not installed, the engine is WebKit, and the class reads best-effort.
* Gaps: (1) Chromium grants `persist()` mostly on engagement heuristics (an install, a bookmark, notifications), so a first visit
  usually reads best-effort and the house never asks again at a moment that counts. (2) Firefox prompts, and a prompt with no user
  activation behind it gets denied. (3) Nothing ties the request to the moment custody first seals.

## B. What a whole-tab close and reopen keeps

* Kept (IndexedDB, OPFS): the keystore's slot trees and sealed rows (place tree, each face tree, the ward trees), the floor registry
  and floor records, the `:replica` store (`open-browser-vessel.ts:858-867`), the OPFS CAS, the admit carriage (`admit-carriage.ts`,
  tab-local), and the floor accept record. Custody **at rest** survives a close. `rest-before-reload.e2e.test.ts` and
  `second-boot.e2e.test.ts` guard the reload road.
* Lost, by design: every unlock (the place and the faces lock when the last tab leaves), route tickets, hand passes, `transit` in
  memory. The reopen asks for the password again.
* Unproven: a **whole-browser** close (every tab and the process) followed by a reopen with **no** reload road in between. The e2e
  suite reloads one context, and it never closes the persistent context and relaunches. That leg must prove custody at rest survives.

## C. Eviction and the encrypted carriage replica (on the recovery keel)

**Eviction lands on the waking floor** (api/pono/waking-floor). An evicted profile never refuses to stand: the next visit stands a
fresh veil floor, says what it lost, and waits for a raise. Recovery is that raise.

**Recovery re-admits; it never escrows a secret at rest** (the-veil-ladder #/the-recovery, the G-recovery keel). No party restores a
human without the power to become them, so no relay, operator or peer holds a key or a quorum. The birth quorum stands
`{device, recorded code}`: the recorded code (the cold card, `place-card.ts`) forms the first non-device share. The quorum grows
`code → +2nd device → +Circle guardians → FROST/TSS`. A peer MAY hold one share and never a quorum. A second device joins by
hand-carried files or QR with no server between (federation #/procedure, `browser-fleet-join.ts`): it mints its own key and gets no
root bytes.

**What the replica carries, and what it never carries.** The carriage replica carries **sealed bytes only**: each face's working
layers and floor documents as they rest (ciphertext under their content and rest keys), the custody trees as they rest (wrapped under
the human's own slots), and nothing those bytes do not already seal. It holds no unwrapped key, no route, no share beyond what the
human's own slots wrap, and so it adds no escrow: a relay holding it reads nothing (`#has-NOT {read, decrypt}`) and can restore
no one. The node's keep bundle (`rite-keep.ts`, `keep-seat.ts`) gives the shape. **Gap:** it carries content **in clear** with only
the roster sealed, which suits a private git remote and breaks on a relay. The browser's cut copies the stores' resting bytes
(already sealed) and drops every clear projection.

**The recovery road, on the keel:**
1. **A surviving device stands** (the phone, the laptop): re-admit the new profile by fleet join, carried by hand. The new profile
   mints its own key, the root's edge seats it, and its content arrives by sync. No replica is needed.
2. **The lone citizen with only the recorded code:** the new profile stands a fresh veil floor (waking floor), the human types the
   recorded code at the founding door's restore control (an island path, never a URL), the code re-admits a new device key under
   the face's recovery path, and the replica's sealed bytes then pull by carriage and open under the re-admitted face's own keys.
   **Open edge:** the code path that lets a recorded code re-admit a device (re-key the persona KEL under the code share) needs
   reading in `recovery-keel-core.ts` and `persona-kel.ts`. `recovery-custody-scout.mem` notes "read, not run": no vector walks a
   rotation against live key material. Confirm that before building leg 2.
3. **No device and no code:** no road. The anon-floor price holds (veil-ladder #/the-price), and the replica opens for no one.
* **The anon floor:** no password and no recorded code stand, so its content stays one profile deep, the throwaway rung's price. The
  first bind offers the recorded code and the replica.

## D. Slices

1. **Ask at the right moment.** `requestDurableStorage()` runs on the first custody seal (bind-first, founding), inside that click's
   activation, and again on install. Red: a pure test over `readPersistence` with a fake `StorageHost` asked under activation.
   Chromium e2e: the class reads `persistent` after a founding in an installed-PWA context.
2. **Whole-browser close.** A `LAR_BROWSER=1` e2e: found, bind a password, write, close the persistent context, relaunch on the same
   user-data dir, unlock, and read the same place AID, face and records.
3. **Sealed-only replica cut (mesh).** A cut over the stores' resting bytes. Red: a cut holding any clear record or any unwrapped
   key refuses, and a relay-side reader with every relay secret opens nothing. A pure mesh vitest.
4. **Browser cut + carriage leg.** The vessel cuts from IDB and OPFS and puts the CID on the relay, and a head record the vessel key
   signs names it. Red: the relay's store holds only ciphertext (grep the relay's bytes for a known record title), and a head record
   signed by another key is ignored.
5. **Waking-floor eviction.** Clear site data, then boot: the vessel stands a fresh veil floor and names what it lost. It never
   refuses. Browser vitest, then `LAR_BROWSER=1` chromium.
6. **Re-admit by surviving device.** Two in-process browsers: a fleet join carried as files re-admits the cleared profile, and its
   content returns by sync. No replica is touched.
7. **Re-admit by recorded code** (after the open edge in C.2 reads green): cleared profile + recorded code → re-admitted device key →
   the replica pulls and opens. Red: without the code nothing opens, and with the relay's bytes alone nothing opens.
8. **Eviction report.** The storage row names the replica's last cut and the quorum's shares as they stand ("recorded code · 1
   device"), so the human sees what an eviction would cost. Event-ordered, never clock-aged.
