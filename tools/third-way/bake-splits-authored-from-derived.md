# The bake splits authored from derived

`lar:///forge-hand.bake.splits-authored-from-derived` · 2026-12-18 · stream forge-hand/bake.splits-authored-from.derived

The familiar ruled (2026-12-19): split the bake. Authored canon keeps baking per landing; derived bodies leave git, rebuild from the commit, and a floor that pins one holds it per raise. This note reads the measurement behind that ruling again before cutting, and the re-read turns the first step. It builds on `genesis-rests-in-git.md` (iris) and `lar:///iris.canon-floor.rests-in-checkout-git` (49ba642747, merged here).

## 1 · The classes, by the hand that writes each body

`packages/lararium-node/src/genesis-body-class.ts` names them (`genesisBlobClass`, `classifyGenesisCas`); `tests/genesis-body-class.test.ts` pins them against the tree's own `genesis/`.

| class | members (at this head) | writer | git homes besides `genesis/cas` |
|---|---|---|---|
| `authored` | 5 `floor-<slug>.index` + 9,579 envelopes | release bake `cutGenesisFloor` over `bags/`; a develop bake carries them byte for byte | the `bags/` meme sources (different bytes) |
| `stamp` | `floor-manifest`, `floor-plugin-offering` | the bake (`carryGenesisFloor` re-stamps; `genesisFloorOffering` signs) | none |
| `built` | `…/plugins/lares/lararium` (1.40 MB), `…/plugins/lares/memetic-wikitext` (0.73 MB), `lararium-boot-shadows`, `$:/themes/tiddlywiki/{vanilla,snowwhite}` | `@lararium/tw5 build:plugin`, `build-tw5-themes.ts` | **`packages/lararium-tw5/plugins/<name>.json`, the same bytes** |
| `vendored` | `tiddlywikicore` (2.43 MB) | `build:tw5-vendor` from the TW5 submodule | none (`tw5-core/` stays untracked) |

The exact derived set the ruling names: the six `built` bodies plus the `vendored` core. The two `stamp` bodies come from the bake too, but each weighs under 3 KB and the floor pins them as its roots; they stay.

## 2 · The measurement, re-read

Measured over `origin/develop` with `git rev-list --objects -- <path> | git cat-file --batch-check` (`objectsize:disk` for the packed cost):

| what | objects | raw | packed |
|---|---:|---:|---:|
| all of `genesis/cas` history | 11,114 | 602 MB | 232 MB |
| of it, objects **shared** with `packages/lararium-tw5/plugins/*.json` (the built bodies) | 277 | 282 MB | **21 MB** |
| of it, `genesis/cas` alone | 10,837 | 319 MB | **211 MB** |
| · retired whole-bag floor bodies `floor-lares` (46 cuts) + `floor-lararium` (35 cuts), before the index split of 2026-12-09 (9275a0dae1) | 81 | 216 MB | **189 MB** |
| · everything since the index split (`.index` cuts, envelopes, engine, stamps) | | | ~14 MB |
| `packages/lararium-tw5/plugins/standalone/*.tid` (the skins again, as `.tid`) | 468 | 449 MB | 10 MB |
| `packages/lararium-tw5/src/plugin-tiddler.generated.ts` (the skins again, as a TS module) | 656 | 802 MB | 12 MB |

Three findings move the design:

1. **The 211 MB came from the retired whole-bag floor bodies, and that growth already stopped.** Each pre-index release cut wrote a 3 MB `floor-lares` that deltas badly. The index split (envelopes by CID) ended it on 2026-12-09; iris's canon-floor landing gives the authored floor one home in checkout git. No step here recovers those bytes, since history never rewrites.
2. **Git stores one object for one set of bytes.** Each built body in `genesis/cas/<sha>` shares its blob object with `packages/lararium-tw5/plugins/<name>.json`. If the bake stopped writing built bodies into `genesis/cas`, history would shrink by **zero bytes** as long as the plugin build output stays tracked.
3. **The skins carry three tracked encodings per landing**: `plugins/*.json` (shared with genesis), `standalone/*.tid`, and `plugin-tiddler.generated.ts`. Together they cost about 44 MB packed across about 280 bakes, or roughly **150 KB packed per landing**. That makes them the live growth. Everything authored costs a few KB per landing (a develop bake moves no authored byte; a release cut moves only the records that changed).

So the split that saves bytes has to remove the build outputs from git, and taking them out of `genesis/cas` only follows from that. Section 4 orders the steps that way.

## 3 · Who reads a derived body: one story per reader

Each story names the reader, the head it reads at, what breaks once derived bodies leave git, and what serves the body instead.

1. **A founding from a fresh clone at a non-raise head** (an operator, a peer, a spirit's worktree). It reads `genesis/seed.json` plus `genesis/cas/<sha>` through `genesis-resolve` (the build's shipped genesis) and `bulb`/`mirrorGenesisCasFs`. Under the split, `seed.json` still names the skin's sha, and no tracked file holds the bytes. What serves it: the clone builds before it runs, because `dist/` stays untracked and the daemon runs from `dist`. That build becomes `build:plugin` followed by a **derived-only bake** that writes the built and vendored bodies into an untracked `genesis/cas`. The bake's determinism invariant (two builds of one commit give identical seed/CAS bytes) makes the rebuilt sha match `seed.json`. A mismatch refuses by name at the bulb's integrity read, and nothing gets substituted.
2. **CI** (reads the pushed trunk head). It runs genesis parity (`tools/genesis-parity-witness.sh`: every seed blob stands at `genesis/cas/<sha>` and hashes to its name). Under the split, parity reds on every built body. What serves it: parity runs after the build step, as `talos-land` already orders it (bake, then parity). Its CAS read then counts a built body as present when the build at that commit makes it, and refuses only a missing authored body or stamp.
3. **Tests** (`genesis-envelopes-rest`, `genesis-bundle`, `genesis-pin-founding`, `pronaos-*`, `release-cut-checkout`, `held-git`, the TW5 boot harness). They read `<repo>/genesis` at the worktree's head. Under the split, a test that mirrors the whole manifest reds on a dist-less worktree. What serves it: `provision-worktree` already builds every package; it gains the derived-only bake. The tests read the same tree, unchanged.
4. **The floor cut and the census** (`cutCheckoutFloor`, the founding census over the seed). They read authored indexes and envelopes plus the stamps. Under the split nothing breaks: they read no built body except through the offering's `path: genesis/cas/<sha>`, which keeps naming a path the build fills.
5. **A held floor pin** (`held-git`: `checkoutBodies` reads `genesis/cas/<cid>` in each pinned checkout commit; iris's landing copies into realm git only what no checkout commit carries). Under the split, a floor pinned at commit X names a skin no checkout commit carries. What serves it: iris's own fallback. The raise copies the pinned skin into realm git under `refs/held/floor/<manifest>` **once per raise**, never per landing. The census re-derives it by rebuilding at X only where it cannot find the held copy.
6. **The image build** (`Dockerfile` `COPY genesis/`, then `pnpm --filter @lararium/node... build`; `lararium-container-boot.sh` copies `/app/genesis/cas`). Under the split, the image's genesis lacks the built bodies. What serves it: the image's build stage runs `build:genesis`, the same act a raise runs, and the shipped genesis carries every body. An image works as a raise artifact and holds its bodies whole.
7. **A peer reading the bulb or the Pronaos route `/genesis/cas/<cid>`** (a live vessel, any head it raised at). It reads the vessel's replica CAS, which never reads checkout git. Nothing breaks; the raise laid the bodies.
8. **The bake itself** (`carryGenesisFloor` + `genesisFloorOffering`: the offering's provenance `path` points at `genesis/cas/<sha>`). Under the split the path stays as it is, naming where the build lays the body. It never claims a git home.

## 4 · Steps, smallest first

- **Step 0 (this landing, loss-free):** name the classes in code (`genesis-body-class.ts`) and pin them against the tree, including the witness that each built body's bytes rest at a tracked build output, so the genesis copy adds no git byte. The bake's output and every reader stay unchanged, so a fresh-clone founding at any head stands exactly as before. The parity witness and the genesis tests read the same bytes.
- **Step 1:** stop tracking the two re-encodings that no reader needs from git: `plugin-tiddler.generated.ts` (tsc reads it after `build:plugin` writes it in the same `build`) and `standalone/*.tid`. Together they cost about 22 MB of history so far, about 2/3 of the live growth. `talos-land`'s `git add -u` then stops carrying them. It needs one check first: every typecheck and test road builds before it reads (`provision-worktree`, CI's build cell).
- **Step 2:** stop tracking `packages/lararium-tw5/plugins/{lares-*,tiddlywiki-*}.json` and gitignore the built members of `genesis/cas`. Teach `pruneGenesisCas` and genesis parity the class (a built body counts as present when it hashes to its name, laid by the build). Add the derived-only bake to `provision-worktree` and the image build stage. Stories 1, 2, 3 and 6 land here; prove the fresh-clone founding at a non-raise head in a scratch `LAR_ROOT`.
- **Step 3:** at raise, hold each pinned built body in realm git (`refs/held/floor/<manifest>`). That road exists from iris's landing; it gains only the class read.
- `lararium-boot-shadows.json` (769 B) stays tracked: a hand writes it, so it counts as a source file that the build happens to read.

## 5 · History rewrites: none

None. History never rewrites, and the 232 MB stays. Growth from here on:

| | today, per landing (packed) | after step 1 | after step 2 |
|---|---:|---:|---:|
| skin encodings (json + tid + generated.ts) | ~150 KB | ~75 KB | ~0 (seed.json's sha line only) |
| stamps + seed.json | ~1 KB | ~1 KB | ~1 KB |
| authored canon | ~0 on develop; a release moves only changed envelopes and indexes (~0.5 MB per cut packed) | same | same |
| engine core | ~0.45 MB per TW5 epoch act | same | 0 (rebuilt from the submodule) |

At the measured cadence (9 to 22 genesis bakes a day over 2026-12-14..18), the live growth runs near 2 to 3 MB/day, about 1 GB a year; after step 2 it falls to a few KB per landing.
