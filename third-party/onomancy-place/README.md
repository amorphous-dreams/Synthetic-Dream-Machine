# The name walk from our fork of Onomancy

Every vessel walks names through this one small engine: a node, a browser page, a worker and a TiddlyWiki module alike. It decides how a
walk goes from book to book and why it stops. It reads no document, no network and no clock; the host answers what each book says.

- Source: the `onomancy_place` crate of https://github.com/amorphous-dreams/onomancy at `16e21c2b34cd524c108fe98eed745ae93da43a85`, our fork
  of Ink & Switch's Onomancy (https://github.com/inkandswitch/onomancy). MIT OR Apache-2.0; both texts stand here.
- `onomancy_place_bg.wasm` and `onomancy_place.js`: what `cargo` and `wasm-bindgen --target web` build, held by `SHA256SUMS`.
- `pack.mjs` turns both into `packages/lararium-mesh/src/onomancy-walk.generated.ts`, with the bytes as text and nothing started at import.
  `thing-at.test.ts` fails where that module and these files part.
- `rebuild/rebuild.sh` builds the walk again from the public fork and compares the sums.

To move to another commit: change the pin in `rebuild.sh` and here, build, replace the two files and `SHA256SUMS`, then run `node pack.mjs`.
