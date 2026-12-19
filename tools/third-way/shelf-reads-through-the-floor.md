# The shelf reads through the floor

`lar:///iris.the-shelf.reads-through-the-floor` · 2026-12-18 · stream iris/the-shelf.reads-through-the-floor

The operator asked (2026-12-18): "Why are we removing static content from CAS and putting it in CRDT bags dirs? That doesn't read pono."

The operator reads it right. The CRDT road for shelf readings came from a one-day gap in the roads a realm root had, and the twins outlived that gap within the same day. §1 traces the reason. §2 tests whether a realm can cut a floor pinned to its own git commit. §3 lays out the smallest change set and its costs. §4 lists what burns once the floor serves, which waits for the operator's word. This note changes no code.

## 1 · Why the 12-17 stream routed the readings through ingest

**Before 12-17** the e-jing and doa readings rested in the checkout's `bags/lares/ha.ka.ba/lares/library/oracles/…` and reached every wiki through the checkout floor cut. `dd1ed72716` (2026-12-17 11:47) deletes them from `bags/lares`; `3cd27d4fbb` (11:47) makes the floor law refuse any shelf in a checkout bag.

**The floor cut reads the checkout and nothing else:**

- `genesisFloorSlugs(repoRoot)` keys slugs only off `<repoRoot>/bags/` (`packages/lararium-node/src/genesis-floor.ts:30-38`).
- `readCheckoutCanon` requires each carrier's declared title to match its path under `bags/<slug>/` (`genesis-floor.ts:98-103`).
- `cutCheckoutFloor` reads only `opts.repoRoot` (`packages/lararium-node/src/checkout-floor.ts:98-106`). The vessel calls it with the checkout alone: `repoRoot: dirname(resolvePath(daemonBagsDir()))` (`packages/lararium-node/src/open-node-vessel.ts:3412`).
- A realm root has exactly one road into a wiki: the **bag-leaf pour**. `bagLeavesOf` (`packages/lararium-node/src/wiki-leaves.ts:83-97`) feeds the workspace ingest watch (`open-node-vessel.ts:6177-6180`, `6248-6266`, `armWorkspace … { bag: wikiBagUri(slug) }` at `:6262`).

**At 11:47 the cast read every reading by title** through `recipe=library` (`dd1ed72716`: "the oracle cast reads each shelf's index and every reading through the library wiki"). A reading had to exist as a tiddler in that wiki. The shelf body sat in git, and no road turned a git body into a wiki record except ingest. Realm commit `3e5251e` (11:50) therefore copied 130 readings byte for byte from `shelves/<kind>/` into `bags/library/…/oracles/<kind>/`, so the bag-leaf pour would ingest them into `lar:///ha.ka.ba/bags/library`.

**By 23:16 the same day the answer no longer needed them.** `241fe10dfc` and `eb03c2521d` pin each index line to a realm commit and serve the body from git. `4a0f0df7b8` ("one-road-every-cast") routes the standing cast through `resolveByCid`, which reaches `libraryBlobReader`, then `servePinned`, then `readGitBlobAt` (`packages/lararium-node/src/library-store.ts:140,169-193`). The verb says so itself: "the wiki's own reading records stand as the render view, never the source of the answer" (`packages/lararium-tw5/src/oracle-cast-verb.ts:57-61`). The read itself sits at `:309-318`: the index line, the bytes by cid, a re-hash, then deserialization. The twins now carry exactly one job: they let the cast record's transclusions `{{…/hexagram-NN#/reading}}` (`packages/lararium-mesh/src/oracle-cast.ts:301`) render inside the library wiki. The shelf index reads through the wiki too (`oracle-cast-verb.ts:229,303`).

Byte check (read-only, `~/.lares/realms/library` @ `a164919`): all 130 `bags/…/oracles/{doa,e-jing}/hexagram-*.mem` match their `shelves/<kind>/` body under `cmp`. Only the two `oracles/<kind>/index.mem` method carriers differ, and they have no shelf twin. The realm's own log shows the CRDT road's churn: `f6b24a8` (a workspace lock) deleted the twins and `b2594bc` restored them ("the readings the capture took return").

**The stale indexes come from layering, not from the bag.** `lares get title=lar:///ha.ka.ba/lares/library/discordia recipe=library` answers `layer/lar:///ha.ka.ba/wikis/library/working`. A working-layer copy sits above the canon bag and hides the newer one. Any road that lays canon beneath the working layer, a floor included, still hides under that copy (see §3, cost 4).

## 2 · Can a realm's static root cut a floor? Yes, with three seams opened

The floor machinery can take any source; only its callers fix it to the checkout. `cutFloor({ bags, engine, plugins })` takes a plain `slug → title → record` map (`checkout-floor.ts:109`). Its members rest by CID, get staged and held (`holdStagedFloors`, `open-node-vessel.ts:3412`), and survive a pointer move whole. A realm cut needs only a different *reader* in front of it:

```
readRealmCanonAt(realmRoot, commit = HEAD of the realm's git):
  for each carrier in `git ls-tree -r <commit> bags/library/`        # index carriers + oracles/<kind>/index.mem
      read it at <commit> (readGitBlobAt, git-tree-reader.ts:203); frame verdict; deserializeCarrier
  for each index carrier, for each Rests cell `library@<sha>:shelves/<kind>/<name>`
      bytes = readGitBlobAt(realm, <sha>, path); refuse unless sha256(bytes) == the line's anchor
      keep it only where the bytes declare a carrier frame (the 130 readings do; kumulipo, discordia, the .txt/.html/.exe do not)
      its record title comes from the body's own meta (`lar:///ha.ka.ba/lares/library/oracles/<kind>/hexagram-NN`)
  → { library: { title → record } }
```

The checkout rule "title matches path under `bags/<slug>/`" (`genesis-floor.ts:98-103`) gets replaced for the realm by "the index line pins this body and its anchor verifies". That proof is stronger: it names a commit, and git holds that commit. An uncommitted shelf never reaches the floor, and the realm commits at each acquire and tend (`3f945ae7f2`). The floor then reads at a sha, never at a working tree.

**Seam A: a place gate.** `floorBagsFor` gates only the system canon by place. Every other floor slug rides *every* wiki's floor (`packages/lararium-mesh/src/floor-manifest.ts:463-466`). A `library` slug would then spread into every wiki, against the 2026-12-17 ruling (`packages/lararium-mesh/src/wiki-recipe.ts:89-92`). The cure: extend the filter so a realm-floored slug answers `floorAdmits` too, and give `CANON_FLOOR`/`floorEntryOf` a `library` entry that admits `LIBRARY_BAG` for slug `library` alone (`wiki-recipe.ts:367-395`).

**Seam B: the public law.** "THE FLOOR CARRIES PUBLIC BAGS ALONE … a faceless browser at the veil among its readers" (`floor-manifest.ts:29-35`). Floor members read by public CID. The bodies' licences read public domain and KopyLeft, but e-jing also carries "quoted third-party snippets under fair use". Putting the realm bag on the floor means declaring it `cap-tier = "public"` (a `meta.mem` in `realms/library/bags/library/`). **That call belongs to the operator.**

**Seam C: the hint.** The checkout re-cuts on disk hints (`checkoutFloorPorts`, `checkout-floor.ts:154-206`). A realm commit (acquire, tend, index) has to request a pass the same way: call `catchUp()` after the realm commit lands. No timer decides.

## 3 · The smallest change set

| # | change | where | size |
|---|---|---|---|
| 1 | `readRealmCanonAt(realm, commit)`: the reader in §2 | new `packages/lararium-node/src/realm-floor.ts` | ~90 lines |
| 2 | `cutCheckoutFloor` takes `realms?: () => Record<slug, Items>` and merges them before `cutFloor` (the duplicate-title refusal already guards against collisions); the second look also checks that the realm HEAD stayed put | `checkout-floor.ts:98-128` | ~15 lines |
| 3 | Gate realm slugs by place: `CANON_FLOOR` gains `library`; `floorBagsFor` checks `floorAdmits` for realm-floored slugs | `wiki-recipe.ts:367-395`, `floor-manifest.ts:463-466` | ~10 lines |
| 4 | The bag-leaf pour skips a slug the floor carries from its realm, the same branch the checkout already takes ("its canon rests in the checkout, which the floor carries") | `open-node-vessel.ts:6256` | ~3 lines |
| 5 | A realm commit hints the floor pass | the library tend/acquire commit sites plus the vessel's `checkoutFloorPorts` handle | ~10 lines |
| 6 | Docs follow: the "pour into the library wiki's canon bag" words | `oracle-cast.ts:50-54`, `oracle-cast-verb.ts:15-18`, `wiki-recipe.ts:89-92`, `library-tier.ts:23-25` | words only |
| 7 | Tests: a scratch library realm with one pinned reading; the library wiki reads it from `bags/floor`; another wiki reads none; a moved realm HEAD re-cuts; a body that fails its anchor refuses the cut by line | `packages/lararium-node/tests/` | ~1 file |

The cast verb itself changes nothing. It still reads `recipe=library`, and the floor now answers that read instead of the CRDT bag. `resolveByCid` stays as it stands. The genesis release cut (`cutGenesisFloor`, `genesis-floor.ts:157`) reads the checkout alone and stays house-blind: the realm slug rides only the house's own floor in `cache/floor`, never a release.

**Costs**

1. **The public law opens** (Seam B): the operator's word, or the library stays off the floor.
2. **Each realm commit re-cuts the house manifest.** A cut over unmoved canon writes zero members (`checkout-floor.ts:116`), so only the moved library index and its envelopes get written. The house floor CID now moves on library acquisitions as well as checkout edits.
3. **The floor adds derived envelopes** (130 readings + 7 carriers, about 0.6 MB). They rest in the floor cache and `refs/held/floor/<manifest>`, which any commit of the realm re-derives. Git still holds every body once (`shelves/`). Bytes stop resting twice as source; the floor cache holds only what it can re-derive.
4. **The floor does not clear stale working copies by itself.** The `wikis/library/working` copies of `discordia`, `kumulipo` and `mark-twain` would shadow the floor just as they shadow the bag. Dropping them is a delete, so it waits (see §4).
5. **Non-carrier bodies stay off the floor** (mark-twain `.txt`, `DOA.exe`, `*.html`, the kumulipo and discordia `.mem` that declare no frame). They serve only by cid (`library:<kind>/<cid>`), as they do today.
6. **The CRDT history already written stays in the doc.** Removing the bag records stops future churn. The old history clears only with a compaction or a re-founding.

**The fallback (no floor):** the answer already reads from git, so dropping the twins costs only the render view (the transclusions in a cast record would read empty in the library wiki). That road is cheaper but loses what people see, so it ranks second.

## 4 · What burns once the floor serves (waits for the operator's word; nothing done)

1. `~/.lares/realms/library/bags/library/ha.ka.ba/lares/library/oracles/{doa,e-jing}/hexagram-*.mem`: the 130 byte twins (a realm commit; `shelves/` keeps every body).
2. The library wiki's canon-bag records for those 130 titles and their `#/reading` slot records in `lar:///ha.ka.ba/bags/library`, plus the canon-bag copies of the 5 index carriers and 2 `oracles/<kind>/index` carriers once the floor carries them.
3. The stale `lar:///ha.ka.ba/wikis/library/working` copies of `lar:///ha.ka.ba/lares/library/{discordia,kumulipo,mark-twain}` (check that none holds a human edit first; each one reads as a capture twin of an older canon).
4. After that, the library wiki's CRDT layer holds only what people write there: notes and annotations under their own titles.

## Proof (read-only)

```sh
cd ~/.lares/realms/library
for k in e-jing doa; do for f in bags/library/ha.ka.ba/lares/library/oracles/$k/*.mem; do
  cmp -s "$f" "shelves/$k/$(basename "$f")" || echo "DIFF $k/$(basename "$f")"; done; done   # only the two index.mem
git log --oneline 3e5251e~1..HEAD                                                            # 3e5251e, f6b24a8, b2594bc, a164919
lares get title='lar:///ha.ka.ba/lares/library/discordia' recipe=library fields=title,layer    # layer/…/wikis/library/working
git -C <checkout> log -1 --format=%ad dd1ed72716 4a0f0df7b8                                   # 11:47 vs 23:16, 2026-12-17
```
