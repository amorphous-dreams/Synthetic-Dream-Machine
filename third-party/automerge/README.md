# The vendored automerge engine

The workspace runs one automerge engine for node, browser and keyhive. The `overrides` entry in `pnpm-workspace.yaml`
points `@automerge/automerge` at the tarball here, so every package that names the engine installs these bytes.

## What it carries

The published `@automerge/automerge` package at the upstream tag `js/automerge-3.6.0`, rebuilt with three patches:
`0001-hexane-release-the-pre-split-capacity-when-splitting.patch`,
`0002-automerge-reserve-each-loaded-change-s-true-op-span-.patch` and
`0003-js-load-many-chunks-in-small-bites-when-changes-may-.patch`.

A loaded document's value column starts as one oversize slab. The engine splits that slab on each edit with
`split_off` + `truncate`, and `truncate` keeps the allocation, so every edit leaves a short slab still owning a
column-sized buffer. The patch adds `slab.data.shrink_to_fit()` after the split, plus a unit test.

- Upstream issue: https://github.com/automerge/automerge/issues/1738
- Upstream pull request: https://github.com/automerge/automerge/pull/1739

Measured on the house's lares canon document (a snapshot and 429 changes): wasm memory 45 -> 3,694 MB on the stock
engine, 54 MB on this build, with the same heads and the same content.

### 0002: each loaded change reserves its true op span

A document chunk stores each change's `max_op` and no op count; the load infers the count as `max_op - max(deps' max_op)`
(`change_graph.rs`). A change cut at an old base (`changeAt`, an isolated actor) starts at the global `max_op + 1`, so the
inferred count spans every op written after its base, and on wasm each change builder reserves that whole count up front
(`VecEncoder::try_new`, `CAN_OOM`). The patch reads the op and successor ids the op set holds before building and raises
each change's `start_op` to the least counter it owns, so each (still fallible) reserve covers the change's true ops.

Measured on the house's daemon working document (5,605 changes, 1,454 actors, 917,725 ops): its document-chunk load peaked
at 3,039 MiB of wasm memory and peaks at 154 MiB on this build. A sweep over the vessel replica's 93 documents read the
same heads, `save()` bytes, change bytes and view on both builds.

### 0003: a store's changes load in small bites

A store hands `load` every change of a document joined into one run, and the load holds each of them expanded until the last one
lands. Wasm memory never shrinks, so that peak stays for the life of the process. With `allowMissingChanges`, `load` now cuts the
run on chunk boundaries into pieces of about a megabyte. A signed stream, a strict load, and bytes that do not walk cleanly to
their end load whole, as upstream reads them.

Measured in a real house, restarted twice over one wiki of 916 canon files: 498 MB of engine memory over all its threads before, 177 after.
Measured on 12.3 MB of text changes (1,061 of them, two branches): 2,720 MB of wasm memory in one run, 341 in bites, with the same
heads and the same content. Changes that arrive before their parents still wait for them, so a run in reverse order saves nothing.
Words that arrive into a standing document (`loadIncremental`) still cost their old peak: 5.2 MB in one call read 1,949 MB even when cut
the same way, so that cost sits past the load, and nobody has named it. Devices here hand words over in waves of about 256 KB.
Two readings differ from upstream: `save()` may order the same changes differently, and one damaged change costs its own piece and
what hangs on it, where upstream hands back an empty document. Both name no error, so ask `getMissingDeps`.

The rebuilt package differs from the published one only in `load`, in the wasm bytes (and the base64 copies of them) and in the
`JS_GIT_HEAD` string the build stamps (`764c97856ff89743b36246068b3c3254ba7b38ab`, the third patch commit on top of the tag).
Every other JavaScript and type file reads the same. The published tarball also carries a stray `dist/mjs/index.d.ts` that a
clean build does not emit; the package's `types` entry names `dist/index.d.ts`, which both carry.

`tools/engine-retention-witness.sh` holds the pin: it checks the tarball against `SHA256SUMS`, reads the
resolved engine's wasm against `WASM_SHA256`, reads that a loaded
document's wasm memory holds steady across overwrites, reads that joined changes load with little climb, and reads that a fixed op sequence yields the stock engine's
change and save bytes, so swapping back to the published package changes no stored byte.

## Files

- `automerge-3.6.0-split-capacity.tgz` — the `npm pack` output of the rebuilt package (about 15 MB).
- `SHA256SUMS` — its sha256.
- `WASM_SHA256` — the sha256 of `package/dist/cjs/automerge_wasm_bg.wasm` inside the tarball.
- `0001-hexane-release-the-pre-split-capacity-when-splitting.patch` — the patch, in `git format-patch` form.
- `Cargo.lock` — the crate set the build resolved (the upstream tag carries no lock).

## Rebuild

Toolchain the tarball was built with: rustup `nightly-2026-11-23` (default toolchain directory name), carrying `rustc 1.102.0-nightly (137d1d494 2026-11-22)` with the `rust-src`
component and the `wasm32-unknown-unknown` target; `wasm-bindgen-cli 0.2.130` (it must match the `wasm-bindgen` crate in
`Cargo.lock`); node `v24.15.0` with npm. No `wasm-opt` step runs.

```sh
git clone https://github.com/automerge/automerge.git && cd automerge
git checkout -b split-capacity js/automerge-3.6.0
GIT_COMMITTER_DATE="Mon, 23 Nov 2026 04:37:04 -0800" git -c user.name=local -c user.email=local@localhost \
  am --committer-date-is-author-date <repo>/third-party/automerge/0001-hexane-release-the-pre-split-capacity-when-splitting.patch
GIT_COMMITTER_DATE="Thu, 17 Dec 2026 12:00:00 -0800" git -c user.name=local -c user.email=local@localhost \
  am --committer-date-is-author-date <repo>/third-party/automerge/0002-automerge-reserve-each-loaded-change-s-true-op-span-.patch
GIT_COMMITTER_DATE="Thu, 31 Dec 2026 12:00:00 -0800" git -c user.name=local -c user.email=local@localhost \
  am --committer-date-is-author-date <repo>/third-party/automerge/0003-js-load-many-chunks-in-small-bites-when-changes-may-.patch
cp <repo>/third-party/automerge/Cargo.lock rust/Cargo.lock
cd javascript && npm install
RUSTFLAGS="--remap-path-prefix=$CARGO_HOME=/cargo --remap-path-prefix=$RUSTUP_HOME=/rustup --remap-path-prefix=$PWD/..=/build" \
  WASM_TOOLCHAIN=nightly-2026-11-23 npm run build && npm pack
```

The fixed committer dates reproduce the patch commits `abfd91bf`, `8b27b76b` and `764c9785`, so the stamped `JS_GIT_HEAD` matches. A different
nightly can emit different wasm bytes; the witness's byte and retention readings say whether such a build still holds.

### Clean-runner rebuild

`rebuild/` holds a Dockerfile and `rebuild.sh` that run the recipe above in a fresh `debian:bookworm` container and
compare the packed tarball, its wasm and the `JS_GIT_HEAD` stamp against the pins (non-zero exit on any mismatch):

```sh
docker build -t kiln-automerge third-party/automerge/rebuild
mkdir -p /tmp/kiln-work
docker run --rm -v "$PWD/third-party/automerge:/vendor:ro" -v /tmp/kiln-work:/work kiln-automerge
```

Two details the recipe above leaves out. Upstream carries no `javascript/package-lock.json`, so the build runs
`npm install`, which resolves floating devDependency ranges: the 2026-11-23 run still matched byte for byte, and a
later run may drift in the JS files while the wasm holds. The wasm embeds
absolute toolchain, registry and build-directory paths in its panic locations. `rebuild.sh` passes
`RUSTFLAGS="--remap-path-prefix=$CARGO_HOME=/cargo --remap-path-prefix=$RUSTUP_HOME=/rustup --remap-path-prefix=<build dir>=/build"`
(`javascript/scripts/build.mjs` prepends `$RUSTFLAGS` to its own flags, so they reach the wasm build), and the Dockerfile
seats the toolchain at `/opt/rustup` and `/opt/cargo`. The bytes then carry no home path and match across runs and
across build homes that keep the same remaps; a build without the remaps yields a wasm of the same behavior and different bytes.

## Dropping it

Read the new release beside this one first: `node tools/engine-ab.mjs --dirty` (or a copy of a real document in place of
`--dirty`) runs vendored, published 3.5.0 and published 3.6.0, or whichever `name=<engine>` arms you give it.

When an upstream release carries the fix, set the override in `pnpm-workspace.yaml` back to that published version,
run `pnpm install`, delete this directory, and point the witness's pin reading at the published version (or retire the
pin reading and keep the retention and byte readings). `STOCK_BYTES_SHA256` pins the byte reading to 3.5.0 encoding;
re-baseline it against the new upstream release when that release changes the encoding.
