> FOLDING (walk batch 10, 2026-12-11): faces-plan.md supersedes this note's §3; §1's keeper map and §2's conflicts landed with faces.lit; this note burns with faces-plan when faces-builder-4 hands back.

# faces-ready ~ faces.lit meets the keeper

faces-planner (Lares Spirit), 2026-12-10, read-only. Read: `road/multi-face.md`, `gems/design/lit-faces.tid`, faces.lit f0f468168
(three commits past base 0a1c783ce), pulama.founds 4638e0365 (11 commits past the same base). Paths relative to `packages/`.
Bearing: `lar:///faces.ready-to-light`.

## 1. What the keeper covered or superseded

faces.lit holds M1, M2, B1 only. All three stand in mesh and browser files the keeper never touched, so NONE is superseded.
The keeper moved the ground under B2-B4, not under the landed slices:

| Keeper commit | Effect on the plan |
|---|---|
| 54232ffda (face mount entries keyed by PersonaGroup; face doors route a face's custody id through the keeper mirror) | Supplies the per-face mount B1's ports and B4's remembered face read. Check `browser-joined-face-ports.ts` reads the mount through `readFaceMount`/`faceGroupDigest`, not an ordinal-only path. |
| 5af4e0719 (K4: `closing` frame, `onClosing` listeners, `pulama close/lock/status` on the page's hand, `face.closed` after every listener settles) | Covers B2's "K4's `closing` drives the close" wait and the keeper side of B4's lock. The vessel side stays owed: only the WORN face's lift listens (`open-browser-vessel.ts:2289`, `faceTreeIdOf(idbName, liftGroup) === fcid`). |
| 47530f184 (OPFS release), 3dac5d58a (K6 naming), 4638e0365 (CAS read storm) | No overlap. Testing ground only: K3-K6 ceremony-e2e green, so chromium witnesses run faster and steadier. |

Still owed after the keeper: sibling lifecycles (`faceLives`), the provider for a second face, spanning `litDevices`, manifest-mode
holder, any vessel-host wear. K4 gives the keeper's two-phase close; it gives the vessel no per-face actor.

## 2. Merge conflicts

`git merge-tree --write-tree --name-only HEAD bench/ahi-nalu/faces.lit` exits 0 with a tree and no conflict list. The two sides
share ZERO changed files since base (faces.lit: mesh face-lifecycle/face-turn/joined-face-auth/index/package.json, node face-light,
face-turn, open-node-vessel, uds-channel, three node tests, browser-joined-face-ports + test, two weight json; keeper: browser
keeper host/client/seat, open-browser-vessel, browser-custody, face-custody, vessel-identity, web main/keeper.worker, tests).
Only `open-browser-vessel.ts` is a later B2 seat, and faces.lit has not edited it.
Resolution: merge as is. After the merge, run the semantic gate: `pnpm build`; mesh `face-turn` + `joined-face-auth` tests;
node `face-lifecycle`, `face-light`, `pulama-*`, `wear-frame` unchanged-green; browser `browser-joined-face-ports` (chromium)
beside keeper `browser-keeper-worker` and `browser-persona-vault`; `tools/unit-weights.json` + `e2e-shard-weights.json` regenerate if
the build rewrites them (both sides carry a weights file; neither side's diff overlapped, so take the build's).

## 3. B2-B4 re-planned on the keeper's ground

Each slice commits alone, small, green; witness runs `LAR_BROWSER=1` chromium unless named.

**P0 (new, the canon edge, lands FIRST) ~ pins keyed by PersonaGroup.** The seven singleton pins a face landing writes into the
daemon document (persona-group/group-id, binding/signer-did, binding/persona-kel-prefix, delegation/self, mesh-cabal/doc-id,
hearth/daemon-url; list and witness shape in `lararium-keyhive/tests/floor-then-face-weld.test.ts`, FACE_PINS; writer:
`lararium-keyhive/src/ceremony-core.ts` foundTheFace) collide when two faces share one island. Cure: key each pin under its
PersonaGroup (readers resolve by the worn/lit group), not a second daemon document per face. Witness (keyhive, node project):
land face h0 then h1 into one daemon doc; both groups' pins read back intact, h0's unchanged; a reader naming h1 never sees h0's;
CONTROL: the singleton form reads red. No quorum forms across one human's faces: assert no cabal doc-id is shared across groups.
If the keyed form proves wider than one slice, fall back to one daemon document per later face (P0b), and say so in the commit.

**B2a ~ sibling lifecycle, no K4.** In `openBrowserVessel`, build B1's ports at the faced boot (per the multi-face B2 seat notes:
`overlays = social.faces`, `ownIsland` from the boot, `mounted` = worn ordinal), seat mesh `faceLives` (one actor per face),
route `faceProviders.lit/drop` through it (burn `face-edge-absent`), holder to `faces: "manifest"`. Witness `browser-lit-set.test.ts`:
two faces lit, both providers stand; a daemon restart re-lights both from the manifest with no replayed seed.

**B2b ~ per-face sealing.** `litDevices` spans worn plus lit siblings (node `open-node-vessel.ts:1286-1289`). Witness: h1's device
slot seals under h1's key, h0's under h0's.

**B2c ~ the vessel hears the keeper's close for every lit face.** Replace the worn-face-only `onClosing` listener
(`open-browser-vessel.ts:2289`) with `faceLife.close(face)` per fcid; the worn face keeps `lockThenDrop`. Witness: the hand's
`pulama close h1` reads closing then closed, h1 dark, h0 still serves; `pulama close h0` while h1 lit closes h0 only. Reuse KW7's shape.

**B3 ~ vessel-host serves any lit face's session** (unchanged from multi-face.md; `vessel-host.ts:129-133,341`). Witness
`vessel-face-sessions`: a tab wearing lit h1 places a port, its surface act refuses `face-not-worn`, a dark face refuses `face-dark`.

**B4 ~ browser wear.** Seat mesh `face-turn` in vessel-host; recompose = re-open on the overlay; `tellWorn` rides the keeper's
`face.worn`; the hello reads the remembered face from 54232ffda's mount entries. Witness `browser-wear.test.ts`: wear h1, no
ceremony ask fires; shore flush first; dark face refuses `face-dark` with the lit list; reload wears h1; recompose refusal rolls back to h0.

Order: merge, P0, B2a, B2b, B2c, B3, B4. B3 and B4 touch vessel-host only; B2a-c touch open-browser-vessel.

## 4. What waits on K5 (keeper-builder-8, pulama.founds, slice 1 in flight)

- The whole landing keeps its operator ruling (LAST, after the run proves the merged bench). Reason stands: without ADMIT, a new
  bundle the origin serves would receive N faces' keys on its hello. K5's bundle-closure digest gates exactly that.
- K5 edits `browser-keeper-host.ts` (`gate.admit`, hand `admit/unadmit`), the keeper worker, vite's bundle-closure, and the page's
  spawn path. B2c and B4 both reach the keeper host/client (`face.worn`, per-fcid close): build them AFTER K5 merges to avoid the
  hand-verb collision. P0, B2a, B2b, B3 touch none of K5's files and could run earlier on the merged tree, though each lands under the ruling.
- K5 slice 2 (floor pins in the roots, the invite seed) names its own per-Nexus pins; they do not join P0's per-face pins. Keep the
  two vocabularies apart.
- Gate for merge-ready: K5's `pulama admit` entry exists, so a lit set only opens on an admitted image; add one witness to B4:
  an unadmitted image lights no sibling.
