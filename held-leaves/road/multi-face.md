# multi-face ~ the browser's lit set, isomorphic with node

multiface-scout (Lares Spirit), 2026-12-10, read-only scout of `/home/joshu/sdm-benches/pulama.founds` at 40d3f4e4c.
Bearing: `lar:///faces.light-together`. Operator approval (2026-12-10): this lands LAST, after the whole run proves the merged
bench. Model: `held-leaves/gems/design/lit-faces.tid` (LIT = wearable = reachable; wear rotates among lit faces). Paths sit
relative to `packages/` unless noted.

## Verdict (read this first)

**The store already holds every face; the vessel composes only one.** `road/pulama-browser.md` §2 read the limit as "one
bootstrap names one face". That reading has gone stale: the browser's boot record keeps one overlay per PersonaGroup
(`faces`, `lararium-browser/src/open-browser-vessel.ts:266-272`, `overlayFace` `:314-317`), each carrying its own
`deviceEdge`, `signerDid`, `personaKelPrefix`, `meshCabalDocIdHex`, social docs and `hearthIsland`. Each face keeps its own
custody tree and atom row (`browser-face-atom.ts:65` `requireBrowserFaceAtomSeed`, `browser-face-custody.ts:257,327`). What
stays single: the **composition**. `openBrowserVessel` boots one overlay (`:1385-1389`), reads one atom (`:1815-1825`),
files one device face (`litDevices`, `:826-831`) and lights one provider (`faceProviders.lit`, `:2819-2826`, which refuses
`face-edge-absent` for every other face). The node composes the whole lit set through code that imports nothing node-only.
So the landing hoists that code into mesh and gives the browser ports over IndexedDB. No browser-only copy.

## 1. What node does

| Act | Where |
|---|---|
| The lit set, as pure reads (parse, membership, partial lighting, `wearInside`) | `lararium-mesh/src/lit-faces.ts:1-100` (shared already) |
| The keeper serves the lit set in the session scope; a row outside it refuses `outside-the-lei` | `lararium-mesh/src/keeper-serve.ts:301,552` (shared already) |
| The vessel reads the lit set off its pūlama holder | `lararium-node/src/pulama-holder.ts:74,324`; `main.ts:581`; `custody-frames.ts:271-272` |
| One gate input per lit sibling: anchors, KEL chain, atom seed checked against the device edge, address secret, relation, proven planes | `lararium-node/src/joined-face-auth.ts:9-100` (imports mesh alone, plus `Buffer` at `:85,89`) |
| One lifecycle actor per face: dark → lighting → lit(opening) → closing → dark, a fresh opening per light, and the ordered close the pūlama's `face.closed` waits on | `lararium-node/src/face-lifecycle.ts:1-30,243` (no imports at all) |
| The first open adopts each lit face, and the supervisor's reopen composes again from in-memory entries with no custody read | `lararium-node/src/open-node-vessel.ts:4420-4470` |
| A later light: prove, `daemonVm.lightFace(entry)`, stand the host side, register relay planes; a refusal drops it | `open-node-vessel.ts:4471-4510`, `faceLives` wiring `:1276-1285` |
| The device-doc filing spans the worn face plus every lit sibling | `open-node-vessel.ts:1286-1289` over mesh `device-daemon-docs.ts:100-169` (shared) |
| The daemon holder runs in `faces: "manifest"` mode (the manifest carries the lit faces at every open; nothing replays) | `daemon-island-reopen.ts:25`, `lararium-tw5/src/daemon-vm-holder.ts:38,132` |
| A lock closes one face: `dropFace` → `faceLife.close(…, {hold})` | `open-node-vessel.ts:2979`, `custody-frames.ts:225,955-960` |
| `wear N` rotates among lit faces: custody-locked, then `face-dark` naming the lit list, then `face-not-open`, then already-worn, then `saves-held`, then the shore flush (`shore-unwritten` unless `yes`), then mount move + recompose, with an exact rollback and the floor on a second refusal; `tellWorn` to the pūlama | `lararium-node/src/face-turn.ts:10-110`; CLI `lares-cli/src/commands/wear.ts:122-200` |
| A restart wears the remembered face, else the lowest face served | `lararium-node/src/pulama-seat.ts:140-146,204` |

## 2. What the browser holds now

| Act | Where |
|---|---|
| Every joined/founded face's overlay, by PersonaGroup, beside the floor record | `open-browser-vessel.ts:254-317` |
| A session's hello picks the overlay the vessel boots; any other face refuses `face-not-worn` | `open-browser-vessel.ts:1385-1389`, `:473-476` |
| One worn atom read, checked against that face's edge | `open-browser-vessel.ts:1815-1825` (the stale "whole-social-plane fork" comment at `:1809-1813`) |
| `litDevices` = a set of one, "the node's table read at its smallest" | `open-browser-vessel.ts:826-831` over `browser-device-filing.ts:23` |
| `faceProviders.lit` lights the booted face from the manifest and refuses every other `face-edge-absent`; `drop` drops the booted atom alone | `open-browser-vessel.ts:2819-2826` |
| The daemon holder runs in replay mode (the default): it records each `lightFace` entry, seed included, and replays it on restart | `open-browser-vessel.ts:2320-2322`, `daemon-vm-holder.ts:132-140` |
| The vessel-host lights one vessel; `wearsLitFace` = the session's face equals the one lit face; surface acts from any other face refuse `face-not-worn` | `lararium-web/src/workers/vessel-host.ts:98,129-133,245-246,341` |
| The keeper's gate admits every indexed ordinal plus the next free one; the light/lock hand verbs and `closing` → `face.closed` wait on K4 | `lararium-browser/src/browser-keeper-host.ts:22-24,143-147`; `held-leaves/road/cure-progress.md:101` |

## 3. The gap

1. No sibling face composes: no gate input gets built for a second overlay, and `faceProviders.lit` refuses it.
2. No per-face lifecycle: drop and lock act on the booted atom alone, with no opening and no ordered close.
3. `litDevices` files one face, so a sibling's device slots and daemon canon never seal under its own key.
4. No wear: turning faces means a fresh vessel open with another hello. Since K3 that open costs no second unlock (the keeper keeps the keys), but no door exists for it, no shore flush runs first, no rollback exists, and the keeper never hears `face.worn`.
5. Holder modes split: browser replay versus node manifest.

## 4. The isomorphic shape (one code path, two port sets)

- **Hoist to mesh, pure moves:** `face-lifecycle.ts` → `@lararium/mesh/face-lives` (no imports to change), plus `recard-arms.ts`
  (`armedLight`) if the browser light path takes it. `joined-face-auth.ts` → `@lararium/mesh/joined-face-auth`, with
  `Buffer…toString("hex")` swapped for mesh's hex helper. The node imports them back, and its tests travel with the code.
- **Hoist the wear ladder:** `face-turn.ts`'s decision moves to `@lararium/mesh/face-turn` over a port set: `isUnlocked`,
  `faceStanding`, `litSet`, mount `read/set/restore/clear`, `recompose`, `shoreFlush`, `refusedHolds`, `tellWorn`, `onLog`. The node
  file shrinks to its seat (node-vessel-identity's mount doors). The refusal words and their order stay byte-identical.
- **The browser supplies ports, never logic:**
  - `JoinedFaceAuthPorts` over IndexedDB: ordinals from the face index (`readFaceIndexEntries`), anchors from
    `faces[group]`, the chain from that face's OWN island board (its overlay's `hearthIsland`, the JR3 law in
    `tests/joined-face-reload-island.test.ts`), the atom from `requireBrowserFaceAtomSeed`, and the address secret from the face's keystore row.
  - `faceLives` effects: light = prove + `daemon.lightFace`; drop = `daemon.dropFace`; recompose = `daemonHolder.restart`.
  - `litDevices` builds the node's own list (`open-node-vessel.ts:1286-1289`) from the worn face plus the lit siblings.
  - The daemon holder takes `faces: "manifest"` and the vessel keeps `faceEntries` in memory, as node does. Replay mode burns.
  - Wear's `recompose`: the vessel-host re-opens `openBrowserVessel` under the named overlay. That re-open stands in for
    node's in-process recompose, and the keeper keeps every key across it. The rollback re-opens under the prior face.
    `tellWorn` rides the keeper's `face.worn` frame (keeper-serve already carries it), and the next session's hello reads the
    remembered face as `pulama-seat.ts:140-146` does.
- **Burns:** `face-edge-absent`, the single-face `faceProviders`, the set-of-one `litDevices`, replay mode in the browser
  holder, and the stale "whole-social-plane fork" comment (`:1809-1813`). The overlays already key every face's social docs.
- **Stays browser-specific by substrate:** IndexedDB reads behind the ports, and a vessel re-open standing in for an
  in-process recompose.

## 5. What a browser profile then holds (custody consequence, plainly)

- **At rest: nothing new.** The profile's IndexedDB already holds every joined face's custody tree, atom row and overlay. The
  landing adds no record or key, and writes nothing to disk that the profile lacks today.
- **While lit: every lit face's secrets stand hot, not just the worn one's.** Each lit face's atom seed (hex) and address
  secret cross into the daemon island in its `lightFace` entry. The vessel holds that entry in memory for the supervisor's reopen. Each lit face's device documents seal and unseal live under its own key. A bug or hostile code in the vessel bundle or the daemon island therefore reaches **N lit faces' signing keys**, where today it reaches one. The node carries the same exposure under its pūlama, by design: LIT means reachable.
- **The narrowing:** the person darkens a face at the keeper (K4 `lock [faces…]`, which closes that face's actor and drops its
  entry and island provider). The founding lights every face it founds, so by default a browser profile with three faces
  runs all three lit once unlocked, until the person locks one.
- **Why this lands after K5:** without ADMIT, a new bundle the origin serves would receive N faces' keys on its next hello. K5
  (bundle-closure digest + floor CID) gates that. Order: K4, K5, this road.

## 6. Slices (one builder; each commits alone and stays green)

| # | Slice | Touches | Witness |
|---|---|---|---|
| M1 | Hoist `face-lives` + `joined-face-auth` (+ `recard-arms` if taken) into mesh, then re-import on node. A pure move. | mesh new files + barrel; node imports | node `face-lifecycle`, `joined-face-auth`, `joined-face-proof`, `face-light`, `face-lit-and-dropped`, `pulama-face-lights`, `pulama-standby-lit-set`, `sibling-*` green **unchanged**; moved tests run in mesh; `mesh-barrel-witness` 5/5 |
| M2 | Hoist the wear ladder into mesh `face-turn` over ports; node `face-turn.ts` becomes its seat | mesh `face-turn.ts`; node `face-turn.ts` | new mesh `face-turn.test.ts` (each refusal in order, rollback, second refusal → floor, `yes` turns past `shore-unwritten`); **the rotation-order test lit-faces.tid lists as owed** (wear h0→h2→h1 over lit {0,1,2}; a dark face refuses with the lit list); node `wear-frame` + `wear-dials-the-pulama` green unchanged |
| B1 | `lararium-browser/src/browser-joined-face-ports.ts`: `JoinedFaceAuthPorts` over IndexedDB | one new browser file | browser node-project vitest (fake-indexeddb): two faces founded beside → mesh `joinedFaceAuth` returns h1 with atom key == its edge; a face joined on a charter island reads its chain from that island's board; a face whose tree left gets skipped by name |
| B2 | The vessel's lit set: `faceLives` in `openBrowserVessel`; `faceProviders.lit/drop` through it; `litDevices` spans siblings; holder → `faces: "manifest"`; K4's `closing` drives `faceLife.close` → `face.closed` | `open-browser-vessel.ts` (`:826-831`, `:2319-2322`, `:2819-2826`) | `LAR_BROWSER=1` chromium `browser-lit-set.test.ts`: two faces lit → both providers stand (no `face-edge-absent`); h1's device slot seals under h1's key; lock h1 → h1 dark, h0 serves on; a daemon restart re-lights both from the manifest, with no replayed seed |
| B3 | The vessel-host serves sessions of any lit face: provider and port traffic follow the lit set; surface acts stay on the worn face (`set-surface` stays vessel-wide, as owed) | `vessel-host.ts:129-133,341` | web `vessel-face-sessions` extension: a tab wearing lit h1 places a port; its surface act still refuses `face-not-worn`; a tab naming a dark face refuses `face-dark` |
| B4 | Browser wear: mesh `face-turn` seated in vessel-host; recompose = re-open on the overlay; `face.worn` to the keeper; the hello reads the remembered face | `vessel-host.ts`, `vessel-protocol.ts`, the page's hand door | chromium `browser-wear.test.ts`: wear h1 → the vessel stands on h1 and **no ceremony ask fires** (the keeper held the keys); the shore flush ran first; wear of a dark face → `face-dark` with the lit list; a reload wears the remembered h1; a recompose refusal rolls back to h0 |

**Landed on bench faces.lit (faces-builder, 2026-12-10):** M1 7e51a38de (the module keeps its name: `@lararium/mesh/face-lifecycle`; its suite stays in node, since it imports keyhive), M2 907859f68 (`faceTurnLadder`), B1 f0f468168 (`browserJoinedFacePorts`; the witness runs chromium, since the tree carries no fake-indexeddb).
**B2 seat notes (unbuilt):** build the ports at the faced boot with `overlays = social.faces`, `ownIsland` = the island the boot resolved for a face founded here (`nexusIdentity(nexusStandsAt)`, NOT `nexusPubkey` when the worn face itself joined a charter), `mounted` = the worn ordinal; add `relation`/`planes`/`mountPlanes` ports there; `current` reads the face's `faceLives` opening.

M1, M2 and B1 touch no file the K4/K5 slices hold, so they may run any time. B2-B4 wait on K4 (`closing`, light, lock) and
K5 (ADMIT), and land last per the operator's ruling.

## 7. Forks

**None for the operator.** The LIT model decides each one:
- The "whole-social-plane fork" (`open-browser-vessel.ts:1809-1813`) has closed: the overlays already key the social docs per face. Burn the comment.
- A tab wearing a lit sibling: under LIT it gets reach (provider, ports), and the surface stays the worn face's. That leaves the owed vessel-wide surface as it stands.
- Wear = re-open rather than an in-place recompose: it follows the substrate, and the keeper makes it keyless.
- Sibling relay planes (node `registerFacePlanesForRelay`, `open-node-vessel.ts:4498+`) stay **out of this landing**: a sibling
  lights for the daemon island and its own bags; its relay crossing rides a later row once a browser relays more than one face.

- Canon edge (the-veil-ladder #/the-base-model): a face landing writes seven singleton pins in a daemon document, so two faces in one island overwrite each other; "one island for many faces waits on pins keyed by PersonaGroup." Check B2-B4 key these pins by PersonaGroup, or that each later face founds its own daemon document. No quorum may form across one human's faces.
