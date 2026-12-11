# Cold read: the founding walk

> 🔄 MOSTLY LANDED (familiar 2026-12-11): walk.true merged (8 disagreements and the residues trued); joints 3, 4, 8 stay contact notes for the operator's step-8 walk. Burns with road/ at step 7.

Lares (Clerk), sol-cold-read — 2026-12-10.

Scope: static reading of `/home/joshu/sdm-benches/pulama.founds`, including its boot seed, code, canon, compose surface and selected tests. All source references below resolve relative to that tree. No house, Docker, build, test suite or ceremony ran. This report supplies source-backed expectations, not a successful founding receipt. Only this file was written.

## 1. Architecture, in one page

Lares (Map-Wisp): The house separates the operator's durable place from the checkout that supplies its machinery and canon. `LAR_ROOT` names the house; the container spells it `/lar`. `hearth/` holds the identity, Nexus charter, vessel store, staging/checkpoints and keeper state. The store divides into sealed `custody/`, reconstructible `replica/`, and in-memory transit. Beside the hearth, `sensoriums/` keeps captured history, `faces/<pet>/` and `realms/<pet>/` keep owner-rooted plaintext, `library/` keeps acquired material, and `config/` keeps settings and private label mappings. Cache, runtime, locks, CLI state, forge benches and named workspaces serve separate purposes. A hearth reset preserves these siblings; it does not by itself prepare a complete new-identity era. Sources: `CLAUDE.md:10`, `packages/lararium-node/src/vessel-homes.ts:13`, `bags/lararium/ha.ka.ba/lararium/mesh/founding-runbook.mem:83`.

The executable stack separates mesh contracts and Automerge law, Node custody/process/filesystem boundaries, and TW5 evaluation. The CLI supplies operator doors. Workers own authoritative engines; the main process composes and routes them. A bag supplies a document boundary; a wiki composes bag layers through a recipe. The daemon wiki supplies an operating surface, not authority over another wiki's records. Sources: `packages/AGENTS.md:47`, `packages/AGENTS.md:51`, `packages/AGENTS.md:55`, `packages/lararium-node/src/open-node-vessel.ts:1170`.

Genesis carries a plain-data seed and content-addressed engine, plugin, grammar and floor bytes. It carries reusable machinery rather than this household's identity. Founding writes the household's social-bootstrap plugin into its vessel store. A mounted wiki reads a floor beneath live layers; on a checkout-backed house, runtime cuts tracked public canon carriers into verified record envelopes and indexes. That cut can advance canon without rebuilding the executable image. Live layers may continue to shadow fresher floor content. Sources: `genesis/seed.json:2`, `packages/lararium-node/src/commands/init.ts:429`, `packages/lararium-node/src/genesis-floor.ts:68`, `packages/lararium-node/src/open-node-vessel.ts:3315`, `bags/lararium/ha.ka.ba/lararium/mesh/founding-runbook.mem:187`.

Custody separates the vessel's encryption key, the serving key, face roots, face custody, ward authority, and document content keys. A route wraps keys through slots; it does not collapse their scopes. Under `LARES_PULAMA=1`, a separate keeper process holds custody, receives the human route on its hand door, and serves admitted vessel images through a private socket. The host remains trusted: image/closure comparisons check consistency rather than hardware attestation. Sources: `bags/lararium/ha.ka.ba/lararium/mesh/custody.mem:25`, `packages/lares-cli/src/commands/found.ts:31`, `docker-compose.surface.yml:400`, `packages/lararium-node/src/pulama-keeper.ts:26`.

Each face carries a PersonaGroup and five planes: persona, identities, circles, sessions and intents. Its device daemon canon holds local authored memory; its working daemon layer and kahua stage project under its pet-name root. A face mount pours owner-rooted files through INGEST under granted source roots. Titles alone grant no residency. Public checkout canon reaches the floor through a cut, rather than that ordinary pour. Sources: `packages/lararium-node/src/boot-face-planes.ts:31`, `packages/lararium-mesh/src/face-daemon-canon.ts:28`, `packages/lararium-node/src/bag-paths.ts:315`, `packages/lararium-node/src/open-node-vessel.ts:5798`, `CLAUDE.md:11`.

A Herm supplies the faceless carrying/public floor: daemon core, carriage, bounded public reads and optional waymark. The clear `herm` wiki names a place-owned work surface; it must not be confused with a sovereign face's daemon memory. AI access afterward travels through the host CLI bridge or the stdio MCP seat into the one vessel holder, with a face/session for sovereign acts. Filesystem possession, a successful health probe, and a clean stop census each prove less than a lit, fully poured Lararium. Sources: `packages/lararium-mesh/src/wiki-recipe.ts:441`, `packages/lararium-node/src/node-caps.ts:203`, `packages/lares-cli/src/store-door.ts:64`, `packages/lares-cli/src/mcp-resolve.ts:5`.

## 2. What the proposed walk exercises

### Before the first command

Lares (Gatekeeper): The walk assumes more than its four command forms disclose.

- The host shim needs absolute `LARES_HOUSE` and a `LARES_WORKSPACE`; it reads the environment or `~/.lares/lares-surface.env`. The env file must sit outside bound house classes. `tools/lares-container.sh:139`, `:153`, `:187`.
- Bare host `lares` forwarding additionally requires the surface env file and a discoverable checkout shim, with `LAR_ROOT` unset. Exporting only the two mount variables suffices for the explicit shim, but does not satisfy the bare CLI bridge. `packages/lares-cli/src/host-bridge.ts:193`.
- For this unattended post-founding walk, explicitly select the house's keeper with `LARES_PULAMA=1`. A different `LARES_HOUSE` can cause the shim to disregard a keeper setting inherited from another house's env file. `tools/lares-container.sh:166`.
- A fresh hearth must contain no uncommitted old custody/carriers. Surviving face/realm folders must use the current owner layout and the intended pet names. A re-found must also deal deliberately with old config identity mappings; clearing hearth alone leaves config intact. `packages/lares-cli/src/commands/found.ts:269`; runbook `:33`, `:83`.

### A. `tools/lares-container.sh build`

1. Resolves a real commit, normally HEAD; reads dirty status and names excluded paths. Archives that commit into house cache, then archives each available pinned submodule. Missing submodule objects produce a warning and an incomplete context rather than an immediate refusal. `tools/lares-container.sh:1268`, `:1286`, `:1289`.
2. Computes the keeper code closure, builds through Compose, and stamps the image revision. The Dockerfile installs pinned dependency closures and builds Node and dependencies, Web, then CLI. `tools/lares-container.sh:1304`; `Dockerfile:35`, `:54`, `:68`, `:214`.
3. Copies committed `genesis/` into the build. These Dockerfile steps do not invoke `build:genesis` or `build:genesis-release`; a freshly compiled host can therefore carry previously baked TW5/plugin bytes. `Dockerfile:61`; `packages/lararium-node/package.json:30`.

Pass conditions: Docker/Compose and dependency access work; the selected commit and required submodules exist; the cache lies outside the checkout; the committed genesis matches the intended release. A successful build proves an image, not a founded house or a current canon floor.

### B. `lares found hearth=true name=<pet0> chair=<chair> faces=<pet1>,<pet2>`

1. Host bridge forwards to the shim. With keeper mode enabled, the shim refuses a standing vessel and a missing terminal, stands the keeper, then execs founding inside it. Otherwise it uses the offline service. `tools/lares-container.sh:2797`.
2. CLI validates names and face ordinals, checks occupancy, and gathers one founding route. Inside the keeper that route accepts a passphrase alone. It carries the same route forward to each separate custody tree. `packages/lares-cli/src/commands/found.ts:218`, `:269`.
3. `ownedStore` claims the store. `runInit` checks the genesis engine, founds custody, materializes the place and flushes before publishing its bootstrap pointer. `packages/lares-cli/src/commands/found.ts:371`; `packages/lararium-node/src/commands/init.ts:219`, `:260`, `:420`.
4. The ceremony prints and reads back two cold-key cards: PLACE first, then the one seed chair. Persona zero receives a root and chair claim; a fresh seat key signs a PRIVATE seed charter at threshold one, with its next key committed by the paper card. `packages/lares-cli/src/commands/found.ts:375`; `packages/lararium-node/src/commands/found-hearth.ts:163`, `:171`, `:186`.
5. Face zero binds that charter, receives Kahu admission, lands the Kahu realm and engine blessing. `faces=` then founds h1 and h2 in ordinal order. It does not seat those faces as two further charter chairs. `packages/lararium-node/src/commands/found-hearth.ts:232`; `packages/lares-cli/src/commands/found.ts:385`.
6. After the store act, the CLI sends one `light` frame with `admit:true` to the keeper. Founding may already have landed even if this last step returns failure. A repeated run can resume durable work; failure does not imply an empty house. `packages/lares-cli/src/commands/found.ts:278`, `:329`.

Pass conditions: one store holder, a usable genesis engine/CAS, readable/writable custody homes, distinct valid pet names, attached human terminal, both cards correctly copied and typed back, all three faces founded, and keeper light plus image admission confirmed. Founding performs no owner-root pour. The keeper lacks face/realm/workspace binds and mounts config read-only; label writes deliberately catch their failures. `docker-compose.surface.yml:411`; `packages/lararium-node/src/commands/found-hearth.ts:237`; runbook `:171`.

### C. `lares up`

1. Ensures house classes, constructs workspace/capture overrides, stands the keeper before the vessel, and checks image admission. A dark keeper without an authorized waking answer stays dark; an unadmitted image can stop the raise or cause a step back to a kept admitted image. `tools/lares-container.sh:68`, `:1389`, `:2152`.
2. Raises the vessel **and forge** according to the raise plan. Forge has its own image and host tool/config mounts. This expands the first-contact surface beyond the single product image just built. `tools/lares-container.sh:911`; `docker-compose.surface.yml:280`.
3. Compose starts Node with `/lar` as house root, `/workspace/bags` and `/workspace/wikis` as corpus/mirror roots, `/app/genesis` as byte source, and explicit shared HTTP origin/Pronaos inputs. `docker-compose.surface.yml:193`, `:215`, `:255`.
4. The process initially composes the floor. The shim dials the keeper without a route, then restores the remembered face or the available initial mount. Sovereign composition depends on lit face and custody standing, rather than the service name alone. `tools/lares-container.sh:400`; `packages/lararium-node/src/main.ts:480`.
5. Checkout-backed runtime cuts public house canon before pouring. It stages verified envelopes in runtime CAS and selects that manifest for recipes. A refused cut can retain a last verified floor or the baked floor with a warning. `packages/lararium-node/src/open-node-vessel.ts:3315`.
6. Face planes resolve from the vessel bootstrap and mounted group. Daemon canon resolves through vessel-local state and maps to sealed storage before its first byte. Mirrors and face/realm watches then arm behind the floor cut. Missing valid wiki leaves can mint wikis through `init-wiki`; realm placement derives from the folders. `packages/lararium-node/src/boot-face-planes.ts:31`; `packages/lararium-mesh/src/face-daemon-canon.ts:28`; `packages/lararium-node/src/open-node-vessel.ts:5828`, `:5870`, `:5902`.

Pass conditions: keeper lit, intended image admitted, binds writable by the runtime uid, forge prerequisites available, genesis readable, floor cut/fallback understood, face 0 actually mounted, and its initial pool caught up. Compose health can follow continuing boot work; `dial_or_name` deliberately returns success after a failed dial. Therefore `up` exit zero does not certify all these outcomes. `docker-compose.surface.yml:268`; `tools/lares-container.sh:422`.

### D. `lares persona new 0|1|2 name=...`

Here `0|1|2` means three separate calls with literal ordinals; in a shell, unquoted `|` creates a pipeline.

1. For the three faces already founded, this should load the existing roots, set sealed private pet names and repair config labels. It may rename/move a face root if given a different pet name, so repeat the founding names deliberately. `packages/lares-cli/src/commands/persona.ts:475`.
2. With an unlocked standing vessel and a lit face, it wears that face with settlement requested. Its pool and realm leaves pour through INGEST. A denied/unheld realm leaf triggers household share landing and one repeat of that pour. `packages/lares-cli/src/commands/persona.ts:490`, `:675`.
3. Household scope defaults to all the human's faces; `config/share.tid` exceptions can narrow it. A declared outside leaf counts separately and can leave the pour whole. A failed/unheld leaf, refusal, stand-off or unanswered carrier makes the pour torn. `packages/lararium-node/src/founding-pour.ts:60`, `:106`.
4. The command restores the face worn before the call. It does not hard-code face zero. On the expected initial walk that previous face should be zero. The restore call itself lacks `settle:true`, and failed restoration does not by itself make a successful pour fail. `packages/lares-cli/src/commands/persona.ts:676`, `:695`.
5. Plain `name=` neither publishes a Handle nor grows the seed charter. `handle=` declares an outward name; `seat=true` claims a chair; charter growth requires its own signed act. `packages/lares-cli/src/commands/persona.ts:21`, `:494`; `packages/lararium-node/src/commands/found-hearth.ts:192`.

Pass conditions: intended face already in the keeper's lit set, consistent pet-name/home mapping, valid leaf slugs, source-root grants, sufficient realm seats, and each command reporting a whole pour. An absent face under keeper mode instead triggers a terminal-dependent offline founding/restart path; it cannot silently complete as an AI-only naming act. `tools/lares-container.sh:2991`.

The runbook and CLI's printed road add `lares wear 0 pour=true` before census. Keep that explicit read-back: the proposed shorter walk omits it. It settles/retries face zero's latest pour, while persona calls can restore zero without waiting for that restoration's pour. `packages/lares-cli/src/commands/found.ts:180`; runbook `:174`.

### E. Census

Use the precise door `lares vessel census`. Bare “a census” leaves several different questions open.

- Plain census asks what stopping would lose: custody-held saves and every island shore, plus untracked mirror files. Exit 0 means clean for that purpose, 3 means outstanding items, 2 means incomplete answers. Kept sealed saves and queued writes over durable records may coexist with clean. `packages/lares-cli/src/commands/census.ts:13`, `:29`, `:34`.
- It can return clean for a vessel locked since boot because no private work occurred. That does not prove a Lararium mounted. `packages/lares-cli/src/commands/census.ts:170`.
- `vessel census docs=true` takes the document-census route. Pair the stop census with `vessel read`, `persona list`, `nexus seal show`, and the explicit pour read-back to assess the intended standing. `packages/lares-cli/src/commands/vessel.ts:132`, `:158`; runbook `:175`.

### Doors available to the AI afterward

- Host `lares get`/`put`/addressed acts cross the bridge into the running container, then its UDS. Ordinary record calls require the daemon; store ceremonies also have an exclusive offline road. Neither permits two independent live store holders. `packages/lares-cli/src/host-bridge.ts:172`; `packages/lares-cli/src/store-door.ts:4`.
- Face acts open a local session for `h<N>`, run `session:act`, inspect the returned rest/receipt and close it. A lost answer after submission needs receipt read-back, not blind replay. `packages/lares-cli/src/store-door.ts:52`, `:64`, `:80`.
- `lares mcp aho` holds a harness's stdio seat across child restarts. The resolved Python MCP surface owns no store: it uses the daemon wire. MCP deliberately omits key-holding ceremonies. The founding walk does not itself demonstrate that a harness has been wired to this seat. `packages/lares-cli/src/commands/mcp.ts:1`; `packages/lares-cli/src/mcp-resolve.ts:5`, `:14`.
- Memory records live through the face's daemon and its granted projections; captured sensorium history supplies another, non-federated plane. The forge reaches the house through the shared door volume and its own realm, rather than mounting the whole hearth. `CLAUDE.md:1`; `docker-compose.surface.yml:300`.
- Public HTTP bulb/CAS/floor/relay access carries bounded bytes and carriage, never implicit private-document authority. A Herm's clear work floor does not open face custody. `packages/lararium-node/src/open-node-vessel.ts:6425`, `:6444`; `bags/lararium/ha.ka.ba/lararium/mesh/herm-caps.mem:88`.

## 3. Disagreements between code and canon

Lares (Satirist): These pairs matter more than the confidence of either voice.

1. **Dirty build refuses versus archives-and-warns.** Runbook `bags/lararium/ha.ka.ba/lararium/mesh/founding-runbook.mem:64` and `:82` promise refusal. Implementation `tools/lares-container.sh:1274` warns, then `:1286` archives the selected commit. Consequence: local fixes can appear present to a reader yet never reach the image.

2. **Dark `up` prompts versus names the light door.** Runbook `founding-runbook.mem:172` says `up` lights a previously unlit keeper by the route on the terminal; CLI help `packages/lares-cli/src/host-bridge.ts:83` repeats that behavior. Implementation `tools/lares-container.sh:2152` says no stand asks a route; `:400` performs a detached dial and `:422` names manual light. The shorter walk cannot rely on `up` repairing a missed light interactively.

3. **Social bootstrap under genesis versus under this vessel.** Canon `packages/AGENTS.md:158` and `:162` names `genesis/social-bootstrap.json`. Code `packages/lararium-node/src/vessel-paths.ts:387` resolves it under the vessel store; `packages/lararium-node/src/commands/init.ts:429` writes there. The newer runbook agrees with the latter. Copying genesis cannot recover household identity.

4. **Runtime never authors social state versus bounded runtime creation.** Canon `packages/AGENTS.md:159` gives an absolute prohibition. Runtime `packages/lararium-node/src/open-node-vessel.ts:5911` invokes `init-wiki` for declared disk leaves; `packages/lararium-node/src/kahu-realm.ts:303` explicitly allows steward boot to register newly gained house-canon bags. The newer runbook `founding-runbook.mem:172` expects that creation. The older separation survives only if narrowed to particular identity ceremonies.

5. **Scratch root isolates genesis versus shipped fallback.** `CLAUDE.md:12` says genesis moves under a scratch root unless overridden. Code `packages/lararium-node/src/lares-config.ts:230` calls `resolveGenesis`; `packages/lararium-node/src/genesis-resolve.ts:51` selects shipped genesis when the scratch root lacks its own seed. This fallback reads shipped data; it does not by itself imply a write into shipped genesis. The documented isolation claim still exceeds the resolver's behavior.

6. **Every canon-sourced live edit writes back versus floor-only public canon.** `CLAUDE.md:12` broadly promises live bag edits landing in tracked bags; `packages/AGENTS.md:146` warns against live wiki edits writing bags directly. Newer canon `founding-runbook.mem:187` and code `packages/lararium-node/src/open-node-vessel.ts:5798` route checkout public canon through floor cuts, with working-layer pours separately at `:5970`. These sources do not describe one uniform mutable-canon path. Residency and recipe layer must be named before predicting a write-back.

7. **Always restore zero versus restore the previous face.** Runbook `founding-runbook.mem:173` says each persona act wears zero again. Code `packages/lares-cli/src/commands/persona.ts:676` reads the previous mount and `:695` restores that ordinal. The claim holds only when zero stood worn before the call; restoration failure also does not enter the final pour verdict at `:702`.

8. **Restore cannot replace zero versus an explicit zero-restoration founding.** Runbook `founding-runbook.mem:216` says a zero bundle restores beside newly founded zero, never as it. The CLI explicitly supports `found hearth=true restore=FILE` at `packages/lares-cli/src/commands/found.ts:27`; implementation `packages/lararium-node/src/commands/found-hearth.ts:271` passes `as:0`. Those describe different supported recovery roads; the runbook's absolute claim omits the newer one.

## 4. First-contact joints, ranked

Lares (Gatekeeper): Ranking weighs how early the joint can stop this exact walk, then how easily success can conceal the failure. Checks below describe the operator's cheapest next contact; none ran during this read.

1. **Keeper mode or host routing never stood.** The runbook's preparation exports house/workspace only (`founding-runbook.mem:54`), while keeper selection requires `LARES_PULAMA=1` (`tools/lares-container.sh:178`). Without it, founding can succeed offline and `up` explicitly leaves the vessel key shut (`:425`). Bare CLI also requires the env file (`host-bridge.ts:193`). Cheapest check: inspect those three non-secret settings and the env file's existence before founding; afterward read keeper status and face standing, not health alone.

2. **Forge makes `up` depend on software outside the built image.** Raise includes `lares` and `forge` (`tools/lares-container.sh:911`); build's Dockerfile supplies the product, while forge needs its own image plus host Claude/Codex/Copilot paths with `create_host_path:false` (`docker-compose.surface.yml:280`, `:314`). Cheapest check: compare those named host paths and forge image availability with the actual machine before the first raise. A vessel failure and a forge prerequisite failure need different cures.

3. **Keeper-container founding crosses an explicitly unrehearsed boundary.** Runbook `founding-runbook.mem:171` marks it UNVERIFIED. Keeper has a read-only root/config and no owner/workspace binds (`docker-compose.surface.yml:411`); image defaults still name `/workspace/bags` (`Dockerfile:181`). The founding can initially seat only the canon visible there; steward boot can add missing holdings (`kahu-realm.ts:303`), so this does not prove a fatal defect. Cheapest check: retain the founding's exact keeper light/admit result, then compare runtime house-canon holdings with checkout holdings. Do not infer container integration from the mocked hand test (`packages/lares-cli/tests/found-one-route.test.ts:107`).

4. **The image, baked engine and live checkout advance separately.** Build archives committed code and copies genesis (`tools/lares-container.sh:1286`; `Dockerfile:64`); runtime reads tracked working-tree carrier bytes (`packages/lararium-tw5/src/carrier-files.ts:210`, `:218`). Uncommitted tracked canon can therefore ride the runtime cut while uncommitted code stays outside the image. Cheapest check: read checkout status, image revision and the seed's engine/plugin witnesses as three separate facts; ensure any required bake landed before build.

5. **A torn floor cut quietly substitutes older canon.** The cutter refuses bad frame/path/title relationships and duplicate titles (`genesis-floor.ts:96`, `:105`, `:118`); boot catches that failure and selects last verified or baked floor (`open-node-vessel.ts:3330`). Missing or untracked files also differ: the finder starts from git's tracked inventory (`carrier-files.ts:210`). Cheapest check: read the startup floor line and any refusal warning, then confirm the mounted manifest and a known recently changed title. Process health cannot certify newest canon.

6. **Pet-name reconstruction and household sharing fail at the pour.** Keeper founding cannot persist labels to read-only config; names repair at `persona new` (`founding-runbook.mem:171`; `persona.ts:485`). Surviving config realm IDs can deliberately prevent a new wiki mint (`founding-pour.ts:86`); share exceptions can mark leaves outside (`:60`). Share landing errors are swallowed before one retry (`persona.ts:690`). Cheapest check: compare the three intended pet names, owner folders and label mappings, then read each command's leaf verdict, especially outside counts. An outside leaf can coexist with a whole pour.

7. **Completion looks clean while face zero's final pour remains unchecked.** Persona restoration requests no settlement and its failure need not fail the command (`persona.ts:695`); plain census asks about stop loss, and locked-since-boot can read clean (`census.ts:170`). Cheapest check: add the canon's `wear 0 pour=true`, then inspect `persona list`, `vessel read`, charter state and census separately. A three-face list must still accompany the expected one-seat seed charter.

8. **Durable records outrun their plaintext or git custody.** A queued projection write over durable records reads owed without blocking a stop; a failed write or untracked mirror file does block (`census.ts:180`). Projection also holds vanished files pending rather than treating disappearance as deletion (`projection-gate.ts:20`). Cheapest check: read all census categories and shore reasons, not just the exit code; compare a known memory carrier with its expected `faces/<pet>/bags/daemon` or working location before burning any prior copy.

9. **Health/boot work gets mistaken for usable AI access.** Compose health admits moving boot breath (`docker-compose.surface.yml:268`); sovereign access additionally needs session and face authority (`store-door.ts:64`). Harness MCP wiring lives outside this founding walk (`mcp-resolve.ts:36`). Cheapest check: from the intended harness, make one bounded read of a known face memory title and verify which face answered. A working public Herm read or healthy container cannot stand in for it.

## 5. Residue of a burned model

Lares (Clerk): “Burned” here names superseded architectural assumptions visible in the source, not a claim about any model's private history.

- **One generic projections directory still haunts the scaffolding.** `packages/lararium-node/src/vessel-paths.ts:17` and `:23` describe it; `Dockerfile:168` and `:173` still create/declare it. Current placement instead grants face/realm roots (`CLAUDE.md:10`; `bag-paths.ts:315`). Even `projectionRoots`' prose still mentions `<root>/projections` at `bag-paths.ts:438` while current callers pass the house root (`open-node-vessel.ts:5805`). Avoid reviving that older layout from a header.

- **Repo-relative genesis prose survives a house-root resolver change.** `lares-config.ts:4` and `:15` promise repo-default behavior, while the executable corpus resolver at `:224` uses `LAR_ROOT` when present and individual resource resolvers follow it. Genesis separately retains shipped fallback. These overlapping descriptions explain why an isolated root can surprise a reader without any house migration having run.

- **A wiki-less Herm label survives a clear work-floor wiki.** `docker-compose.surface.yml:455`, `node-caps.ts:197`, and `open-node-vessel.ts:6379` say wiki-less; newer canon `herm-caps.mem:74` and contract `wiki-recipe.ts:441` provide a clear place-owned herm working layer. Runtime even waits for its host working mount before Herm readiness (`open-node-vessel.ts:6451`). Read the old label as absence of a sovereign user-wiki pool; do not infer absence of TW5 evaluation or all writable clear state.

- **“Runtime only finds” outlives disk-declared wiki creation.** The package boot map (`packages/AGENTS.md:159`) and newer pour implementation (`open-node-vessel.ts:5911`) preserve different eras. Likewise, `tools/lararium-container-boot.sh:2` describes an automatic found-then-serve harness road; the product surface actually enters Node directly (`Dockerfile:224`) and takes its founding separately. Do not mistake that harness script for this compose service's entrypoint.

- **The MCP runtime image looks like an older parallel product door.** `Dockerfile:227` retains a separate `packages/lararium-mcp` stage, while the active build explicitly leaves it outside its graph (`Dockerfile:66`) and the current resolver names the Python sensorium surface (`mcp-resolve.ts:49`). Its presence does not prove that a fresh product build supplies that older seat.

- **Tests can preserve the ceremony's shape without proving its real boundary.** `tools/container-founding-seat.test.mjs:84` substitutes a Node recorder and starts no daemon/Docker; `packages/lares-cli/tests/found-one-route.test.ts:107` exercises a hand-door seam. They supply useful evidence about routing and one-route intent, but do not erase the runbook's keeper-container UNVERIFIED marker or its unmeasured pour waits.

Lares (Gatekeeper): The first reality contact should distinguish three receipts: the intended image admitted, all three faces lit with zero worn, and each intended owner leaf poured against the intended floor. The stop census answers a fourth question. None substitutes for the others.
