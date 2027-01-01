#!/usr/bin/env bash
# Rebuild the walk from our public fork and compare it with the bytes kept here. Needs Rust with the wasm32 target, and wasm-bindgen 0.2.121.
#   third-party/onomancy-place/rebuild/rebuild.sh <an empty scratch folder>
set -euo pipefail
here=$(cd "$(dirname "$0")/.." && pwd); work=$1; pin=16e21c2b34cd524c108fe98eed745ae93da43a85
git clone -q https://github.com/amorphous-dreams/onomancy.git "$work/onomancy"; cd "$work/onomancy"; git checkout -q "$pin"
cargo_home=${CARGO_HOME:-$HOME/.cargo}; rustup_home=${RUSTUP_HOME:-$HOME/.rustup}
# The remaps keep this machine's own paths out of the bytes.
RUSTUP_TOOLCHAIN=stable RUSTFLAGS="--cfg getrandom_backend=\"wasm_js\" --remap-path-prefix=$cargo_home=/cargo --remap-path-prefix=$rustup_home=/rustup --remap-path-prefix=$PWD=/build" \
  CARGO_PROFILE_RELEASE_LTO=fat CARGO_PROFILE_RELEASE_CODEGEN_UNITS=1 CARGO_PROFILE_RELEASE_OPT_LEVEL=s CARGO_PROFILE_RELEASE_PANIC=abort \
  CARGO_PROFILE_RELEASE_STRIP=symbols cargo build --locked -p onomancy_place --release --target wasm32-unknown-unknown --target-dir "$work/target"
wasm-bindgen --target web --out-dir "$work/out" "$work/target/wasm32-unknown-unknown/release/onomancy_place.wasm"
cd "$work/out"; sha256sum -c "$here/SHA256SUMS"
