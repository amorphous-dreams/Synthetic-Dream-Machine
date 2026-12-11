> LIVE (walk batch 10, 2026-12-11): faces-builder-4 works B2b, B4 from §2-§3 here; multi-face.md's custody and fork sections folded into memory/forge/design/lit-faces; this note and faces-ready burn at that hand-back, their residue folded into the held-out map.

# faces-plan ~ REFOUND 5c against the founding head

faces-reader (Lares Spirit), 2026-12-10, read-only. Bearing `lar:///faces.read-before-lighting`. Supersedes the slice
plans in `faces-ready.md` §3 and `multi-face.md` §6 (both read older heads). Ground: founding head 825e20a06
(bench/ahi-nalu/pulama.founds, 103 commits past base 0a1c783ce); faces.lit f0f468168 (M1 7e51a38de, M2 907859f68, B1
f0f468168, the same base); glass.hands d37021d5a1 + an uncommitted tree. Paths relative to `packages/`; line numbers
read at 825e20a06.

## 0. What the head changed under the plan

| Head landing | Effect |
|---|---|
| K4 (5af4e0719) `onClosing`, `pulama close/lock/status` | B2c's keeper half stands. The vessel still listens for the WORN face only (`open-browser-vessel.ts:2306-2311`). |
| K5 ADMIT (666376e5f, d65aa3c24, 74294f07d) | The "waits on K5" gate in faces-ready §4 clears: B2c and B4 no longer wait on it. B4 still owes one witness: an unadmitted image lights no sibling. |
| Pin step 6 (bf9822619, BEFORE base) | The seven singleton daemon-doc pins have burned already; each face mounts from its own anchors entry (`readFaceMount`, mesh `persona-vault.ts:261`; browser `open-browser-vessel.ts:1826`). `floor-then-face-weld.test.ts:32-53` W1 asserts no place or face writes one. faces-ready's P0 read stale code. |
| Wait board (`mesh/nalu/waits.ts`, `vessel end <wait>`) | vessel-host stands one board (`vessel-host.ts:116-121`). B4's re-open stands on it as a `wear` wait (the person ends a hung wear; no clock). |
| F4 glass through the crest, floor swap as one family | No overlap with the faces files. |
| Row burn (`refusedHoldRows` → `refusedHoldEntries`, etc.) | Causes the two merge conflicts (§1). faces.lit's moved files carry no "row" word, so `tools/row-blur-witness` should read unchanged. |

**glass-hands' tree touches** `browser-keeper-host.ts`, `keeper-seat.ts`, `browser-keeper-admit.ts`, `vessel-host.ts`,
`vessel-protocol.ts` (it rewrites `VESSEL_PROTOCOL`), `ceremony*`, `uds-channel/seat.ts`, `chore-face-not-mounted.test.ts`.
B2a, B2b, B3 stay out of those files. B2c, B3 and B4 touch some of them (§2); land those after glass-hands merges.

## 1. Merging faces.lit into the head

`git merge-tree --write-tree --name-only 825e20a06 bench/ahi-nalu/faces.lit` reports **2 conflicts**, both import lines:

- `lararium-node/src/open-node-vessel.ts:330-332`: faces.lit moved lines 330-331 to `@lararium/mesh/joined-face-auth` and
  `@lararium/mesh/face-lifecycle`, and the head renamed line 332's `refusedHoldRows` → `refusedHoldEntries`. Resolve: keep faces.lit's 330-331
  and the head's 332.
- `lararium-node/tests/face-light.test.ts:2-3`: the same shape. Keep faces.lit's line 2 (mesh import) and the head's line 3.

Auto-merged cleanly: mesh `index.ts`, `face-light.ts`, `uds-channel/seat.ts`, `uds-channel/shapes.ts`,
`chore-face-not-mounted.test.ts`, `tools/unit-weights.json`. The head never edited the moved files (node `face-lifecycle.ts`,
`joined-face-auth.ts`, `face-turn.ts`) or mesh `package.json`, so the renames carry over. B1's imports
(`readFaceIndexEntries`, `faceGroupDigest`, `requireBrowserFaceAtomSeed`, `readBrowserFaceAddressSecret`, `loadBrowserFaceAnchor`,
`admittedJoineeIsland`, `personaKelChainForPrefix`) all still export at the head.
**Before the merge:** faces.lit's worktree holds 37 build-rewritten files (`bags/lararium/…/mesh/*.mem`, tw5 plugins,
`plugin-tiddler.generated.ts`). Restore them; never stage them.
**Semantic gate after the merge:** `pnpm build`; mesh `face-turn`, `joined-face-auth`; node `face-lifecycle`, `face-light`,
`pulama-face-lights`, `pulama-standby-lit-set`, `wear-frame`, `chore-face-not-mounted` unchanged-green; browser
`browser-joined-face-ports` (chromium); `tools/row-blur-witness.sh`; take the weights files as the build regenerates them.
Later merging glass-hands over this adds two more overlaps (`seat.ts`, `chore-face-not-mounted.test.ts`). faces.lit
changes only their import lines and glass-hands changes their bodies, so expect an auto-merge.

## 2. Slices (each commits alone and stays green; chromium = `LAR_BROWSER=1`)

**P0 ~ pins by PersonaGroup: CODE COVERED. What remains: one witness and one canon truing.**
- Covered: step 6 burned the singleton pins, and `foundTheFace` (`keyhive/src/ceremony-core.ts:457`) writes nothing into the daemon
  doc. Its only daemon-handle use reads the secret home (`:459,469`).
- Remains, witness (keyhive, node project, beside `floor-then-face-weld.test.ts`): `foundThePlace` once, then `foundTheFace`
  h0 and h1 over the same `daemonHandle`. The daemon doc holds none of FACE_PINS, each face's anchor/mount entry reads back
  intact and h0's stays unchanged, and **the two faces' mesh-cabal doc ids differ**. The open risk: the sentinel URI keys on the
  hearth true name alone (`meshCabalSentinelUriFor(input.hearthTrueName)`, `ceremony-core.ts:528`; each face's own `veilKeyhive` may still mint distinct ids), so two faces of one
  hearth could reach one cabal doc. That would form a quorum across one human's faces, which `cabal-realm.mem:183` forbids. If it reads shared, key the
  sentinel by group as well and name the change in the commit. CONTROL: the same test over one face reads one cabal.
- Remains, canon: `bags/lares/ha.ka.ba/lares/api/pono/the-veil-ladder.mem:66` still says "a face's landing writes seven pins
  under singleton titles… One island for many faces waits on pins keyed by PersonaGroup". True it to step 6: each face
  mounts from its own anchors entry, and no singleton pin stands. If the witness confirms that later faces share the floor's daemon doc,
  burn "every later face founds one beside it" too.

**B2a ~ sibling lifecycle in `openBrowserVessel`.** Head: none of it. `faceProviders.lit` refuses every face but the booted
one (`open-browser-vessel.ts:2864-2871`, `face-edge-absent`). `holdDaemonVm` runs in the default replay mode (`:2351-2353`).
The stale fork comment still stands (`:1834-1838`). Build: at the faced boot (`:1826-1850`) build B1's
`browserJoinedFacePorts` with `overlays = social.faces` (`:1413`), `ownIsland` = the boot's own island
(`nexusIdentity(nexusStandsAt)`, not `nexusPubkey` when the worn face joined a charter), and `mounted` = the worn ordinal. Seat mesh
`faceLives` (one actor per face, the node's shape in `open-node-vessel.ts:1281-1290`; effects light = prove +
`daemon.lightFace`, drop = `daemon.dropFace`). Route `faceProviders.lit/drop` through it. Holder `faces: "manifest"`
(`tw5/src/daemon-vm-holder.ts:38,147`), with `faceEntries` held in memory. Burn `face-edge-absent` and the fork comment. Witness
chromium `lararium-browser/tests/browser-lit-set.test.ts`: two faces founded, both lit, so both providers stand. A daemon restart
re-lights both from the manifest, and no seed gets replayed (CONTROL: replay mode records the seed).

**B2b ~ per-face sealing.** Head: `litDevices` = a set of one (`open-browser-vessel.ts:843-851`; `lockThenDrop` nulls it
`:2296`). Build: the node's list (`open-node-vessel.ts:1291-1304`), the worn face plus each lit sibling from B2a's actors.
`fateOf` (`:879`) and `docsOf` (`:860`) then span every lit face. Witness, in `browser-lit-set`: h1's device slot seals under h1's
key and h0's under h0's. Locking h1 holds h1's slot and leaves h0's sealing.

**B3 ~ vessel-host serves any lit face's session.** Head: `wearsLitFace` = session face equals the one lit face
(`lararium-web/src/workers/vessel-host.ts:153-154`). `litFaceVessel` gates every surface act and `port:place`
(`:374-378`, `:497-515`). The provider door forwards to `litVessel.faceProviders` (`:279-280`). Build: a session whose face
stands in the lit set reaches provider and ports, and surface acts (`set-surface`, control, mirror) stay with the worn face. A dark face
refuses `face-dark`. Witness: extend `lararium-browser/tests/vessel-face-sessions.test.ts`. A tab wearing lit h1 places a port,
and its surface act refuses `face-not-worn`. A tab naming a dark face refuses `face-dark`. CONFLICT: glass-hands edits
vessel-host (+44 lines, keeper route), so land after it, or keep this hunk to `wearsLitFace` and `port:place`.

**B2c ~ the vessel hears the keeper's close for every lit face.** Head: one listener, worn face only
(`open-browser-vessel.ts:2306-2311`, `faceTreeIdOf(idbName, liftGroup) === fcid`). Build: each lit face's actor registers its own
`onClosing` (fcid → `faceLife.close(face)`), and the worn face keeps `lockThenDrop`. `keeper-seat.ts:86` stays as is (no
signature change). Witness: chromium, KW7's shape in `browser-keeper-worker.test.ts`. The hand's `pulama close h1` reads closing
then closed, h1 goes dark and h0 serves on. `pulama close h0` while h1 stands lit closes h0 alone. Needs B2a. If B2c changes
nothing in keeper-seat, it does not conflict with glass-hands.

**B4 ~ browser wear.** Head: mesh `faceTurnLadder` (faces.lit M2) has no browser seat. The keeper serves `face.worn`
(`mesh/keeper-serve.ts:34,185,548`), but no browser keeper client sends it (no `worn` in `browser-keeper-client.ts` or
`keeper-seat.ts`). Build: seat the ladder in vessel-host. recompose = re-open `openBrowserVessel` under the named overlay,
standing as a `wear` wait on the board (`vessel-host.ts:116`), so `vessel end wear` rolls back to the prior face. `tellWorn` = a new
`face.worn` sender on the keeper seat. The hello reads the remembered face (node's model: `pulama-seat.ts:134`). The page's hand
door takes `wear N`. Witness: chromium `lararium-web/tests/browser-wear.test.ts`. Wear h1, and the vessel stands on h1 with **no
ceremony ask**. The shore flush runs first. A dark face refuses `face-dark` with the lit list. A reload wears h1. A recompose refusal
rolls back to h0. An unadmitted image lights no sibling (K5). Also the rotation-order test lit-faces.tid owes (h0→h2→h1 over {0,1,2}),
in the browser too. CONFLICT: B4 touches `vessel-host.ts`, `vessel-protocol.ts` (the `VESSEL_PROTOCOL` digest line will collide
for certain; regenerate it after the rebase) and `keeper-seat.ts`, all three in glass-hands' tree. Land it after glass-hands merges.

## 3. Order

1. Merge faces.lit (resolve §1's two import conflicts) and run the gate.
2. P0: the witness, then the canon truing. Keyhive alone, so it can run beside step 3.
3. B2a, then B2b (both in `open-browser-vessel.ts` alone; no glass-hands file).
4. B2c (open-browser-vessel; it reads keeper-seat but leaves it unchanged).
5. glass-hands merges into the founding bench.
6. B3, then B4 (vessel-host, vessel-protocol, keeper-seat, on top of glass-hands).
7. The whole landing keeps the operator ruling: LAST, after the run proves the merged bench.

Burns that land along the way: `face-edge-absent`, the single-face `faceProviders`, the set-of-one `litDevices`, replay mode in
the browser holder, the "whole-social-plane fork" comment, and the stale pin sentence in the-veil-ladder.
