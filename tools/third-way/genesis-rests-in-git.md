# Genesis rests in git

`lar:///iris.genesis.rests-in-git` · 2026-12-18 · stream iris/genesis.rests-in-git

The operator asked (2026-12-18): "read the code that the engine/plugin 'genesis cas' produces, and see if we can't align that to the new git-cas model (that might be where those old blobs came from)".

This note answers in three parts. §1 lists what `genesis/cas` carries and which build step writes each class. §2 traces the 74 orphan bodies in the old `~/.lares/hearth/vessel/cas` back to their sources. §3 tests whether genesis bodies can resolve straight from the checkout's own git, and what that costs. §4 ranks the build plan. Step 1 landed with this note.

## 1 · What `genesis/cas` carries

At `f1d762471a` (develop), `genesis/seed.json` names 13 blobs, and the floor indexes name 9,579 envelopes. Those make up all 9,592 files, with no strays and none missing. The census script appears under "Proof" below.

| class | files | bytes | written by | moves when |
|---|---:|---:|---|---|
| engine core (`tiddlywikicore`) | 1 | 2.43 MB | `@lararium/tw5 build:tw5-vendor` (TW5 submodule → `packages/lararium-tw5/tw5-core/`); the bake copies it | the TW5 submodule moves (an epoch act) |
| house skin (`…/plugins/lares/lararium`) | 1 | 1.40 MB | `@lararium/tw5 build:plugin` (packed + attested in `packages/lararium-tw5/plugins/`) | any skin source edit, so almost every landing |
| grammar (`…/plugins/lares/memetic-wikitext`) | 1 | 0.73 MB | `build:plugin` | a grammar edit |
| stock themes (vanilla, snowwhite) | 2 | 0.11 MB | `build-tw5-themes.ts` | the core's revision |
| base seed (`lararium-boot-shadows`) | 1 | <0.01 MB | tracked `packages/lararium-tw5/plugins/lararium-boot-shadows.json` | by hand |
| floor manifest + plugins offering | 2 | <0.01 MB | the bake (`genesisFloorOffering`; `carryGenesisFloor` re-stamps the manifest's code fields) | every bake that moves code |
| floor record indexes (lares, lararium, elyncia, sdm, workshop) | 5 | 4.08 MB | the release bake (`cutGenesisFloor` over `bags/`); a develop bake carries them byte for byte | a release bake only |
| floor envelopes (one per public canon record) | 9,579 | 16.43 MB | release bake, same cut | a release bake only |

The bake lives in `packages/lararium-node/scripts/build-genesis-island.ts`; `build:genesis` runs it through the floor door, at each landing (`tools/talos-land.mjs:284`). It writes `seed.json` and `genesis/cas/<cid>`, then prunes every `cas/` member the new seed stops naming (`pruneGenesisCas`). The pruned bodies stay in git history.

History cost: 308 commits touched `genesis/cas` (82 since 2026-12-11). Across them, git holds 11,078 distinct genesis blobs: 587 MB raw and **226 MB in the pack**, against a 635 MB total pack, so about 36% of the repository. Most of it comes from re-cuts of the 1.4 MB skin and the 3 MB lares index.

The vessel side has two paths:

- `mirrorGenesisCasFs` (`node-cas.ts`; boot log "mirrored N blob(s) by CID from genesis/cas") copies every seed-named blob and every envelope an index names into `hearth/vessel/replica/cas`.
- The stand's census (`held-git.ts holdNamed`, `open-node-vessel.ts` ~3523) walks the founding record's members and each held floor's closure. It writes every body that sits under no held ref into `refs/held/<class>/<key>` in the library realm's git.

## 2 · Where the 74 orphans came from

Method: the classifier reads each body from `~/.lares/hearth/vessel/cas/<cid>` (read-only), sorts it by shape, and checks two things. First, whether `genesis/cas/<cid>` appears anywhere in `git log --all -m --no-renames` (an earlier run without `--no-renames` missed members that git folded into renames). Second, whether git's object store holds the body's blob oid at all. Then `carrierRecordCid(text, title)` re-derives each orphan envelope over every historical version of its carrier `bags/<slug>/<path>.mem`, and `cutFloor(readCheckoutCanon(tree))` re-cuts each lararium/lares index on detached checkouts at the 29 commits the envelope matches named.

| source | count | what | proof |
|---|---:|---|---|
| **genesis/cas history** (superseded by a later bake's prune) | **10** | 5 house-skin/grammar plugin builds, 4 plugins offerings, 1 floor manifest | each path appears in `git log --all -m -- genesis/cas/<cid>` (added by a bake, removed by the next: e.g. `81b874f5…` removed in `0c12b1f869`, `c142ac28…` added in `0822c013f5` and removed in `4661b3eadf`). All 10 resolve through `genesisGitBodies` (§4 step 1) |
| **checkout-floor cuts staged into the vessel CAS** (before `409c442497`, `stage:` wrote every cut member with `writeCasEntriesFs(members, cidDir)`) | **64** | 45 envelopes, 10 record indexes (4 lararium, 6 lares), 9 floor manifests | **45/45 envelopes re-derive exactly** from a committed carrier version (dates 2026-12-14 → 12-18; e.g. `073a8f46…` = `bags/lares/engine.msg.lands.mem` `#/takes` at `9ab0b702f6`). **2/4 lararium indexes re-cut exactly** from a committed tree (`5f51b6ca…` at `0b69f4ef7b`, `5ff42ebc7d`, `704c810f7c`, `91039b9934`, `e8657cecf9`; `1e8df728…` at `1fba58f530`, `21070f0194`, `9ab0b702f6`). 0/6 lares indexes match any of the 29 commits, which reads as cuts of a dirty working tree (the lares bag carries the stream edits). Every manifest names only orphan or genesis indexes, and every orphan envelope sits in some orphan index: one closed graph. 8 of the 9 manifests carry engine `44f47872…`, the engine CID of core `4da77b10…` that 187 historical seeds carry |
| dist-plugin builds never baked | 0 | | every plugin-shaped orphan sits in genesis history |
| corpus stages | 0 | | no orphan reads as a corpus body |
| nowhere | 0 | | |

So the operator's guess holds for 10 of the 74: old bakes the next bake pruned. The other 64 came from the boot's checkout-floor cut, which the old code wrote into the same flat dir. That cut has a git source too (the `bags/` carriers at a commit), but it carries a derived source: re-deriving a body means running the cut over the carriers, and a cut of uncommitted edits has no commit to re-derive from.

The library realm today shows the same doubling: `refs/held/founding/421fb722…` carries 9,592 bodies, and **all 9,592 sit in genesis/cas history** in the checkout's git. The nine `refs/held/floor/*` refs share a union of 10,562 bodies, and only 964 of those (checkout-cut envelopes, indexes and manifests) lie outside genesis history. Git stores each shared body once: the realm pack weighs 11.74 MiB for 106,087 ref entries, so the parallel copy costs one pack of genesis bodies, never one per ref.

## 3 · The alignment

**Question:** can genesis bodies resolve straight from the checkout's git, with the founding record pinning a repo commit instead of copying bodies into `refs/held`, and with `genesis/cas` staying the one tracked source?

**Verdict: yes for genesis-class bodies, on a checkout with full history. No for the image and for dirty checkout cuts, so those keep the copy.**

Each `genesis/cas/<cid>` file rests as a plain git blob. A commit plus the path re-derives the CID's exact bytes, and sha-256 checks them on read. A superseded engine re-derives from the commit that carried it. Develop never rewrites, so the commits that carried each seed stay reachable for good. Measured on this checkout:

| read | cost |
|---|---|
| `git ls-tree -r HEAD -- genesis/cas` (cid → oid for the current seed) | 0.02 s |
| `cat-file --batch` over all 9,592 current bodies (25.7 MB) | 0.42 s |
| full-history index (`log --all -m --no-renames --diff-filter=AD --raw -- genesis/cas`, 11,109 cids) | 1.4 s, only on a census miss |

The flat mirror copies about 25 MB per fresh replica. A git read costs about the same as reading the flat dir, but the bytes rest in one place.

**Costs and limits:**

1. **The image ships no `.git`.** `Dockerfile.dockerignore` drops `.git`, and `Dockerfile:64,135` copies `genesis/` flat into `/app/genesis`. In the image, the flat `genesis/` stays the shipped source, and the realm's `refs/held/founding` copy stays the only thing that outlives the next image. Here alone the copy earns its keep. The container's checkout workspace (`/lar/workspaces/<name>`, road rank 4j) does carry git, so a house raised over a workspace can read genesis from it.
2. **Shallow clones** answer only the history they fetched. A founding older than the depth misses, and the census must fall back to the held copy.
3. **Bench branches** (`--all`) reach bodies that develop may not. Resolution stays safe (every read hashes back to the cid). A plan that *stops copying* must count only commits reachable from develop or `origin/develop`, not from benches a burn may delete.
4. **Workers read by path.** Island workers open `replica/cas/<cid>` directly (`readCasBlobFromFs`, process-shared, no IPC). Dropping the mirror entirely means either a lazy lay-down (census lays what the cache lacks, as `holdNamed` already does) or a git-backed `resolveByCid`. The lazy lay-down costs nothing new.
5. **Cross-repo links don't exist.** A realm ref cannot name a checkout blob by oid unless the realm git takes the checkout's object dir as an alternate. Alternates break on paths that differ between host and container (`~/.lares/realms` vs `/lar/realms`, the checkout vs `/lar/workspaces/<name>`), and the checkout's gc never sees the realm's refs. **Ruled out**: a pin names a commit, never a cross-repo oid.
6. **Checkout-floor cuts** (the 964 non-genesis bodies) re-derive only by running the cut code over carriers at a clean commit, and only while the envelope function holds still. A dirty-tree cut (all 6 lares orphan indexes) has no commit, so `refs/held/floor/<manifest>` stays its right home.

**The smallest change**, landed as step 1: the census gets a fourth home, the checkout that tracks the genesis dir (`HeldHomes.genesisGit`, set by `genesisGitOf(genesisDir)`; null in the image). It reads a body every nearer home misses out of that checkout's full genesis history. The change adds and loses nothing: it turns a would-be refusal ("a live record names CAS member(s) no home holds") into a recovery, and it never drops a copy. All 10 genesis-class orphans resolve through it.

## 4 · Ranked build plan

1. **Landed: the genesis-git home.** `held-git.ts`: `genesisGitOf`, `genesisGitBodies`, plus the census's last-resort `fromGenesisGit`, wired in at `open-node-vessel.ts` `heldHomes`. Tests in `held-git.test.ts` cover: a pruned founding engine resolves, and refuses without the checkout; a body only a merge brought in still reads; a forged path never counts.
2. **Landed (`3b6949c9ea`, `851ea3b738`): the founding record pins a commit.** The founding writes `genesisCommit` (the checkout `HEAD` whose `genesis/seed.json` it founded on; absent in the image) beside its member cids. The census resolves founding members from `<commit>:genesis/cas/<cid>` first, and **skips the realm write** for a member that commit carries, provided `git merge-base --is-ancestor <commit> develop|origin/develop` holds. Otherwise (image, shallow, bench-only) it holds as today. Cost: one founding field, one ancestry check per boot; it saves ~25 MB per founding ref.
3. **Landed (`079d4f06fe`): no genesis mirror at boot.** As built, the mirror moves after the census and lays only the image seed's members the census never reached; the census lays through an unflushed replica write (`layReplicaEntriesFs`), since a flushed write per body cost a fresh replica ~30 s (now 1.6 s from the checkout, 3.3 s from an image). Replace `mirrorGenesisCasFs`'s eager copy with the census's lay-down, which already writes each named body the cache lacks. The replica then holds only what the islands' named roots reach. Cost: the first island open waits on the census, which already runs before any worker.
4. **Dropped (reverted by the next commit after `079d4f06fe`): floor holds skip genesis members.** Measured live 2026-12-18: the library realm's held refs list 106,087 entries over 10,563 unique blobs, and the whole pack weighs 11.74 MiB. Git's content addressing already stores each body shared across floor refs once, so skipping buys only tree bytes, and it would cost a floor ref its self-containment (a peer fetching `refs/held/floor/<x>` would miss the genesis bodies). Every crossing carries whole, so floors keep their whole closure. The durable rule applies to the founding class alone.
5. **Clean checkout cuts pin a commit too.** Where `checkoutCanonStands` and `git status --porcelain bags/` read clean at the cut, the floor record names `(commit, code version)` and holds nothing; a dirty cut holds as today. This waits on the envelope function's stability, so it ranks last.
6. **Shrink the history cost (separate act, operator's call).** The 226 MB genesis history in the pack comes from re-cutting the skin and indexes at each bake. Options: bake the skin only on a release, or keep `genesis/cas` out of the tracked tree and derive it at build from the source commit (the KUPONO law already makes the bake deterministic per commit). The second option trades the image's flat source for a build step, and the founding pin (step 2) then names the *source* commit.

## Proof (scripts, read-only on `~/.lares`)

Kept in the stream's scratchpad, not tracked:

- `classify.py`: shape plus genesis-history plus object-store check per orphan.
- `_iris-orphan-probe.ts`: per-envelope `carrierRecordCid` over every committed carrier version.
- `_iris-recut-probe.ts`: `cutFloor(readCheckoutCanon(<detached tree>))` index CIDs.

Each one re-runs in a minute against the orphan list.
