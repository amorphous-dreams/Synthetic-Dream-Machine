# pulama-browser ~ does the browser's keeper need unblurring?

> ✅ LANDED (familiar 2026-12-11): §J built (keeper.worker K1–K6, K4 face closes live, K5 ADMIT slice 1); the multi-face lit set rides faces-plan.md. Burns with road/ at step 7.

pulama-scout (Lares Spirit), 2026-12-10, read-only scout of `/home/joshu/sdm-benches/pulama.founds` at 9a0923d2c.
Bearing: `lar:///keeper.stands.apart`. Paths below sit relative to that tree unless noted.

## Verdict (read this first)

**Yes, unblur it, but the blur sits one layer below where the question puts it.** The browser's daemon face island
does NOT carry the keeper role. It carries the same face-side custody the node's daemon island carries: the worn atom
seed, the sealed-store content-key holder and the veil archive rest. Those match by intent already. The keeper
(house custody: the keystore's place tree, every face's custody tree, the lift and session signer, lock, the ward acts)
lives inside the **vessel worker**, fused with the vessel's own store, Repo and island pool. That mirrors the node's
*no-pūlama* mode (an in-process custody holder), never its pūlama mode. So the browser counts as a vessel no keeper
keeps. The isomorphic move pulls the keeper out of the vessel worker into a keeper worker of its own, which speaks
the pūlama's frames. The daemon face island stays as it stands.

## 1. The keeper role on each vessel kind

| Role | Node host (no pūlama) | Container, no `pulama` profile | Container + `pulama` profile | Browser |
|---|---|---|---|---|
| Holds sealed custody | the vessel process's in-process `makeCustodyHolder` (`lararium-node/src/main.ts:414-415`, `pulama-seat.ts:5-7`) | same as host: `LAR_PULAMA_SOCKET` defaults empty (`docker-compose.surface.yml:231`) | the `pulama` process, a service of its own (`docker-compose.surface.yml:400-441`, `pulama-server.ts:1-7`). The vessel keeps no key and seats a `PulamaHolder` over the UDS (`main.ts:31-32,414`) | the **vessel worker** thread: "every key, store and ceremony stays on this thread" (`lararium-web/src/workers/vessel-host.ts:2-4`). The keystore place tree and face trees sit in `browser-custody.ts:4-20`, the lift in `open-browser-vessel.ts:2198-2275` |
| Face-side custody (atom seed, content keys, veil archive) | daemon island (`open-node-vessel.ts:4532`, `node-daemon-island.ts:96-103`, `sealed-store-island.ts:1-19`) | same | same: the island receives the atom seed for each lit face (`joined-face-auth.ts:85`) | daemon island (`open-browser-vessel.ts:2083`, `daemon-island-start.ts:28-58`): **isomorphic** |
| Lights a face | `lares wear` hands the key in on the custody door (`main.ts:438-443`) | same | `pulama light [faces…]` on the hand door (`pulama-main.ts:5-7`). The founding lights all it founds (`held-leaves/gems/design/lit-faces.tid`) | the ceremony document's unlock, which the first admitted session runs (`vessel-host.ts:11-16`). The lit set holds **one** face (`open-browser-vessel.ts:826-831`). Another face refuses `face-edge-absent` (`:2812-2815`) |
| Locks or darkens | custody door lock, process exit | same | `pulama lock [faces…]`: a two-phase `closing` then `face.closed` (`pulama-server.ts:50-63`) | the last admitted session closing (pagehide, lost port) runs `lockThenDrop` (`vessel-host.ts:16-17`, `open-browser-vessel.ts:2253-2275`, `browser-custody.ts:209,233`). No per-face lock exists, and no keeper-initiated darkening while live |
| Admits an image | none (no image) | none: "whether the no-pūlama `up` should refuse" stays owed (`lit-faces.tid`, Owed) | `pulama admit` / `light admit=true` / kūkulu lei / hoʻāla (`pulama-main.ts:8-12`, `pulama-admit.ts`, `pulama-keeper.ts:1-40`) | **none**: the page spawns whatever bundle the origin serves (`lararium-web/src/main.ts:517`). No integrity or closure check turned up in `main.ts` or `workers/` |
| Answers the hello / `pending` | no hello (in-process) | no hello | unlit, the pūlama answers `pending` and holds the hello (`pulama-server.ts:9-14`). The vessel composes the floor on it (`pulama-seat.ts:15-24`) | analog only: requests wait on session admission, and a vessel at its floor answers `signer-unavailable` / `session-unadmitted` (`vessel-host.ts:13-16`, `daemon-island-start.ts:16-18`) |
| Remembers the worn face | config home | config home | pūlama memory, `face.worn` (`pulama-server.ts:30-34`), plus `config/last-worn-face` | the session hello names it. "Active surface stays vessel-wide" stays owed (`vessel-host.ts:21-26`) |
| Pulama-Sprite's records | design only: the herm wiki, under the sprites' writing law (`bags/lares/ha.ka.ba/lares/docs/pono/the-forge.mem:138,144-147`, `spirit-circle.mem:166`). **No code names Pulama-Sprite** (grep: two `.mem` files alone) | same | same | the browser stands a herm wiki too (`open-browser-vessel.ts:164,2782`, where `proposeRestand` already writes there). So the records' home exists, and no writer does |

Two other kinds the tree names: the **forge** container holds no custody and reaches the house through the door alone
(`the-forge.mem:37`). A **herm** recipe (`--recipe herm`) builds the in-process holder and stands faceless.

## 2. Is the browser blurred?

**The daemon face island: not blurred.** It holds what the node's daemon island holds and nothing more. Session
signing crosses to the vessel (`islandSessionDoor`), dyads cross to the vessel, and the content-key holder rests
under the island's own grant on both vessels. `island-isomorphism.mem:40` ("the thing that boots and restarts the admin
island MUST NOT depend on the admin island living") holds too, because custody stands outside the island.

**The vessel worker: blurred.** It owns the store lock, the Repo and the island pool, and it is the keeper too. What breaks
or stays impossible because of that:

- **Rebuild without re-unlock: impossible.** The pūlama exists so that custody survives the vessel's rebuild
  (`pulama-main.ts:2`). In the browser, a vessel worker restart (a new bundle, a crash, a teardown refusal) drops
  every key, and the person unlocks again.
- **A vessel worker crash takes custody down.** A daemon VM crash does not (`restartDaemonIsland` re-sends the manifest
  from the vessel). The keeper should outlive the vessel worker the way the pūlama outlives the vessel container.
- **Lock darkening live.** The only lock is "the last session left". No keeper can tell the vessel `closing`, and
  no per-face darkening exists. The node's two-phase close (`pulama-server.ts:50-63`) has no browser twin.
- **Multi-face lit sets.** These stay a set of one. **Split the cause:** half comes from the store shape ("one bootstrap
  names one face", `open-browser-vessel.ts:2812-2815`), not from where the keeper sits. A keeper split makes the lit set
  readable and lockable per face, but a second face lights only once its own bootstrap rests under its tree. That course
  stays separate.
- **Wear rotating among faces.** A session for another face refuses `face-not-worn` (`vessel-host.ts:24-25`). Rotation
  needs a re-light, so it rides the lit-set course above.
- **Custody verbs reachable by a face's wiki code.** No more than on node. The daemon island gets the worn atom seed in
  its manifest on both vessels, and no custody-holder verb. Inside the vessel worker, though, the keystore doors share a
  thread with the Repo and every island port. A bug in the port and record plumbing sits one call from the place key. The
  pūlama's session surface (hot rows, lit-face rows, `needs-the-human` for cold and warded rows,
  `pulama-server.ts:16-48`) names exactly what a vessel may ask. The browser has no such surface.
- **The live floor swap.** Keeper placement does not cause it. Wiki islands now swap live (`open-browser-vessel.ts:2788-2800`,
  543cbb8d5). The daemon island's swap neither waits on nor gains from the split. What the split does buy: a daemon or vessel
  restart for a floor that moved code costs no key, so the herm's "restand when near" proposal gets cheap.

## 3. The isomorphic-by-intent shape

**The browser's keeper is a dedicated `keeper.worker`, a sibling of the vessel worker spawned by the page, never nested in
it.** It neither grows out of `ward.worker` nor reuses `custody-proof.worker`. Both stay per-act, terminated after one
answer, and that is their law (`ward.worker.ts:1-12`): a ward key opens fresh from one route and dies with the act. The
keeper *spawns* ward workers, as the vessel worker does today.

- **It owns:** the IndexedDB `keystore` and its custody locks (`lares:custody-act:*`, `lares:custody:*`), the place
  key, every face custody tree, the lift or session signer, the attempt budget, the lit set, the worn ordinal and the
  admission records. The ceremony door's custody and ward asks route to the keeper (the passphrase reaches the keeper
  from the ceremony's clean document, never from the page or the vessel worker).
- **What crosses** keeper ↔ vessel worker over a MessagePort is the node's own frames (`pulama-wire.ts`): `hello{offer,
  life}` → `pending` (unlit) or `session{scope, lit set, standing}`. Then hot and lit-face row ops, the scoped derivations,
  `face.worn`, `closing{fcid, opening}` → `face.closed`, `rite.land`, and refusals by reading (`outside-the-lei`,
  `needs-the-human`, `pulama-locked`). `life` names the vessel worker's store-lock life. The vessel worker seats the
  same `PulamaHolder` the node seats, over a port channel in place of the UDS. The page's hand verbs (`light`, `lock`,
  `status`, `admit`) are the hand door: page → keeper, over the ceremony for every route.
- **Burns in the browser:** custody on the vessel thread (`vessel-host.ts:2-4` reads false after), "the face's last session
  locks the vessel" (the keeper's lock or a lit-set change drives it now), and `faceProviders.lit`'s hard refusal (it reads
  the lit set). The `signer-unavailable` floor answer stands as the `pending` analog and needs no new word.
- **Burns on node:** nothing, if the frames and the session server hoist into mesh behind a holder port. Node-only types
  (`CustodyHome` in `pulama-wire.ts:28`) generalize to a home name, and lit-faces already sits in mesh.
  Collapse: one session server and one holder client, two channels (UDS, MessagePort).
- **Stays browser-specific by substrate:** IndexedDB and Web Locks in place of fs and a store claim. A Worker in place
  of a container. The keeper's life ends with the page, with no restart-surviving keeper. A hoʻāla lei has no device volume
  to rest in, so it stays out of scope. **ADMIT means the vessel's code closure**: no Docker image exists, so the keeper
  admits the digest of the vessel-worker bundle bytes the page fetched, together with the genesis floor CID. The page
  spawns the vessel worker from those verified bytes, and an unadmitted closure answers `pulama-image-unadmitted` exactly as
  on node. The first founding light admits (`light admit=true`). Without this, a new bundle served by the origin gets keys
  on the next hello. With it, a bundle update becomes a browser kūkulu.

## 4. Slice plan (one builder, each slice commits alone)

1. **K-hoist (mesh + node, pure move).** `pulama-wire` frames and the session-serving core (`pulama-server.ts` over an
   abstract holder port) move to `@lararium/mesh/keeper-wire` and `keeper-serve`. `PulamaHolder` takes a channel
   port. Node imports them back, and the node pūlama tests stay green unchanged. Nothing burns yet.
2. **K-holder (browser, in-process).** `browser-keeper-holder.ts`: the holder port over `browser-custody.ts` and
   `browser-face-custody.ts` row doors and the lift. The vessel worker builds it in-process, so the browser names
   itself "a vessel no keeper keeps", like node host mode. Witness: run the pūlama session suite against both holders.
3. **K-worker (web).** `keeper.worker.ts` spawned by the page. The vessel worker dials it (hello, pending, session). The
   ceremony's custody and ward asks route to the keeper, and the keeper spawns ward workers. Burn the vessel-thread custody.
   e2e: a vessel worker restart keeps the lit face with no second unlock.
4. **K-lit (light, lock, live).** The page's `light`, `lock` and `status` go to the keeper. Lock darkens live through
   `closing` → the vessel's per-face `lockThenDrop` → `face.closed`. `faceProviders.lit` reads the lit set. The
   one-bootstrap limit stays named as its own course row.
5. **K-admit.** Admit the vessel-bundle closure digest plus the floor CID, with `unadmit`, and spawn from the verified bytes.
6. **K-sprite (optional, both vessels).** Pulama-Sprite writes keeper state into the herm wiki under the sprites'
   writing law (pet name and state alone, `giver`, propose and never act), from the one hoisted server, so both vessels
   gain it at once.

**Collisions.**
- **collapse-builder, U1** (every island pulls its floor pin from a synced document): it touches `vesselFloorCid` and
  `floorArgsFor`, island manifests and `browser-floor-pin.ts` in `open-browser-vessel.ts`. Slices 3 and 4 touch the
  lift and lock region of the same file (around `:2195-2280`) and `vessel-host.ts`. **Land U1 first. Slices 1 and 2 may
  run in parallel** (node pūlama files plus one new browser file). The cure-progress plan also says "L3: merge
  bench/ahi-nalu/pulama.founds.once first", so this road builds on that bench.
- **clocks.fable:** since the common base it touches `pulama-worn-ordinal.test.ts`, `wear-dials-the-pulama.test.ts`,
  `daemon-island-reopen.e2e.test.ts` and `main.ts`'s shutdown hold. Slice 1 touches the pūlama sources' imports. Low
  conflict, but rebase slice 1 after fable lands.
- **clocks.sol:** no file overlap with the browser or pūlama since the common base (0376783a2). Clear.
- **spirits.burn:** it sits behind this bench (f1e09d4d3) and owns seat, relay and forge-launch tools. No overlap.

No operator fork: the keeper as a dedicated worker per page (not a SharedWorker or service worker) and ADMIT read as
the bundle closure are both decided above, because each follows the node keeper's law in browser substrate.
