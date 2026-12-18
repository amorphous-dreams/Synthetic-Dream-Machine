#!/usr/bin/env bash
# kiln-build2 — builds the vendored engine with 0001 + 0002 (third-party/automerge) in the kiln-automerge image, then runs
# the JS suite and the automerge crate's tests. Notes (idle-rust, 2026-12-17):
#   docker run --rm --entrypoint /kiln/build2.sh -v <repo>/third-party/automerge:/vendor:ro \
#     -v <dir holding this file as build2.sh>:/kiln:ro -v <scratch>:/work kiln-automerge
#   0002's commit reproduces as 088bb541a194ca2b0110686cdec13c85d9b42d7e (fixed author + committer date), the JS_GIT_HEAD stamp.
#   out: tgz sha256 528ddf83f27bd7c208a932060e527e7f85ff9e0b5b856dc0afe2918a5a7c8466
#        wasm (dist/cjs/automerge_wasm_bg.wasm) sha256 d7326f93918e48f8688093a40ebbd9ccc7d24fa326a66ec5a138411035a67a3c
#   committed as third-party/automerge/automerge-3.5.0-split-capacity-true-span.tgz (beside the pinned tgz, not over it).
#   JS suite: 357 passing, 1 pending. cargo test -p automerge --release: every result ok (486 passed, 8 ignored).
# rebuild.sh's recipe plus 0002, then the JS suite and the automerge crate's tests (native).
set -euo pipefail
V=/vendor; W=/work
rm -rf "$W/automerge" "$W/out"; mkdir -p "$W/out"
git clone -q https://github.com/automerge/automerge.git "$W/automerge"
cd "$W/automerge"
git checkout -q -b split-capacity js/automerge-3.5.0
GIT_COMMITTER_DATE="Mon, 23 Nov 2026 04:37:04 -0800" git -c user.name=local -c user.email=local@localhost \
  am --committer-date-is-author-date "$V/0001-hexane-release-the-pre-split-capacity-when-splitting.patch"
GIT_COMMITTER_DATE="Thu, 17 Dec 2026 12:00:00 -0800" git -c user.name=local -c user.email=local@localhost \
  am --committer-date-is-author-date "$V"/0002-*.patch
git rev-parse HEAD
cp "$V/Cargo.lock" rust/Cargo.lock
cd javascript
npm install --no-audit --no-fund >/dev/null
RUSTFLAGS="--remap-path-prefix=$CARGO_HOME=/cargo --remap-path-prefix=$RUSTUP_HOME=/rustup --remap-path-prefix=$W/automerge=/build" \
  WASM_TOOLCHAIN=nightly-2026-11-23 npm run build >/dev/null
npm pack --pack-destination "$W/out"
echo "=== JS TEST"; npm test 2>&1 | tail -15 || echo "JS TEST FAILED"
echo "=== CARGO TEST"; cd ../rust && cargo +nightly-2026-11-23 test -p automerge --release 2>&1 | grep -E "^test result|FAILED|panicked|error" | head -40 || true
echo BUILD2-DONE
