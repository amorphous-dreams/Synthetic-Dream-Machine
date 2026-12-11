# Heartwood: the formats the founding bakes for good

> ✅ LANDED (familiar 2026-12-11): all nine must-fix cured on heartwood.true (21ba17e37..a0205efef) and merged; genesis re-baked over the merged tree (c4f9d32ab). The rotation offer rides every rekey. Burns with road/ at step 7.

heartwood-reader (Lares Spirit), 2026-12-10. I read the bench `/home/joshu/sdm-benches/pulama.founds`
(branch `bench/ahi-nalu/pulama.founds.once`, HEAD acbcf1d1b4) and changed nothing in it. Each path below
starts at that bench root. Heartwood: bytes another peer, another build or a backup reads after the founding.
Sapwood: bytes one build both writes and reads.

Rank: **MUST** means fix it before the founding, because the cost only grows once peers hold the bytes.
**KNOT** means the founding can grow around it.

## 1. Genesis seed: `genesis/seed.json`, built by `packages/lararium-mesh/src/genesis-doc.ts` (heartwood)

The seed's bytes fold into the seed CID that the release record binds.

- **MUST: the engine witness note says something false.** `genesis-doc.ts:767` writes `"engine content-CID (TW5 core + version) — the hearth true-name"`. But `computeEngineCid` (`:500`) leaves the version out on purpose. And "hearth true-name" already names the hearth AID (`lararium-node/src/hearth-aid.ts:27`, `deviceEdge.hearthTrueName`). So the note collides with that name and states the wrong preimage, and it sits inside the seed's bytes.
- **MUST: a version label and a counter ride the seed.** `genesis-doc.ts:331` refuses any blob without a `version`. The seed then carries `"version":"unknown"` (boot-shadows), `"0.1.0"`, `"5.5.0-prerelease"`, and `"1"` on every floor blob (`seed.json:59-105`) and on every descriptor record. The CIDs leave the versions out, but the seed CID does not. A relabel therefore mints a new seed. Fix: make `version` optional and drop the floor's `"1"`.
- **MUST: the plugin descriptor test checks a prefix that never occurs.** `genesis-doc.ts:725` tests `blobId.startsWith("lar:///plugins/")`, but house plugin ids start `lar:///ha.ka.ba/lararium/plugins/…`. Neither house plugin's descriptor gets `plugin-descriptor` or `pluginInstallable` in the baked seed (both read `tags: blob-descriptor`).
- **MUST: the grammar CID hangs on after the floor dropped it.** The seed still bakes `genesis-cid-grammar` (note "kāhuli's fast ratchet", `genesis-doc.ts:775`). `tools/release-manifest.mjs:16-19,135` keeps a `grammar` field "until the joint R2 sweep". But the floor manifest refuses `grammar` (`floor-manifest.ts:141`). An R2 sweep after a perennial founding cannot take a field out of published release records. Retire it now, together with `cofound.ts readManifest`.
- KNOT: descriptor titles mangle the `lar:` URI into a second spelling, `…/blobs/lar_///ha.ka.ba/…` (`base-doc.ts:110`).
- KNOT: the seed mixes two field casings: `readPolicy`, `writePolicy`, `mimeType`, `pluginInstallable` beside `bag-stack`, `writable-bag`, `$origin-bag` (`seed.json:117-170`).
- KNOT: the bag labels read `"ha — runtime system island"`, `"ka — corpus discovery"`, `"ba — persona & doctrine"`. That reads ha/ka/ba as bag ranks, which collides with the seed law's heading.angle.dynamic.
- KNOT: the descriptor's `source: "https://tiddlywiki.com"` puts a web2 URL in provenance. `actorSeed` (`seed.json:3`, `genesis-doc.ts:290`) pins one Automerge actor in a general seed; that choice is deliberate.

## 2. Release manifest: `tools/release-manifest.mjs` (heartwood, published beside the image)

- MUST: the `grammar` field (see §1).
- KNOT: the image digest is spelled `sha256:<hex>` (`:68`), while every other address in the record is bare hex (`:33-35`). The OCI convention outside the house sets that spelling.

## 3. Floor manifest, index and envelope (heartwood: every peer accepts a floor by CID)

Files: `packages/lararium-mesh/src/floor-manifest.ts`, `floor-bag.ts`, `floor-envelope.ts`, `wire-names.ts`.

- **MUST: two canonical encodings within one family.** The manifest encodes its keys in a fixed order, format, engine, plugins, records (`floor-manifest.ts:115`, `JSON.stringify`), which is not sorted. Indexes and envelopes use sorted-key `canonText` (`floor-envelope.ts:32`, `floor-manifest.ts:186`). Any outside reader has to implement both. Fix: move the manifest onto `canonText` before the CID freezes.
- **MUST: two names for one shape.** The manifest's format reads `lararium-floor` (`wire-names.ts:19`), but its mime reads `application/vnd.lararium.floor-manifest+json` and its blob id `floor-manifest` (`seed.json:60-64`). Pick one word.
- KNOT: the `boot` mark (`floor-bag.ts:44-55`). The name stays general (the `wires` cure landed), but the cut still derives it from the `papalohe` sigil (`:32`), and `floorBootRequired` (`:65`) encodes TW5's boot set (`$:/`, `plugin-type`, `module-type`). The index reads as a TW5-tiddler index; grow around it.
- KNOT: format prefixes disagree. `lar-arrival` (`wire-names.ts:17`) stands apart from `lararium-genesis-seed`, `lararium-floor`, `lararium-floor-index` and `lararium-release-manifest`.
- KNOT: manifest `records` maps slug to an index CID (`floor-manifest.ts:63`), so the word "records" names the indexes, not the records.
- KNOT: six fields spell a content address: `cid`, `sha256` (descriptors), `$floor-cid` (`floor-bag.ts:24`), `textCid` (`:78`), `coreHash` (island manifest), `fcid` (§6, which holds no content address at all).

## 4. Protocol digests and frames

- `VESSEL_PROTOCOL` (`packages/lararium-web/src/vessel-protocol.ts:291`) is sapwood (page to worker, one build). KNOT: it spells its digest `sha256-<hex>` (`:282`), a third spelling beside bare hex and `sha256:`. It also keeps its own `canonical()` (`:271`), a copy of `canonText`. Its witness file is named `vessel-protocol-version.test.ts`, using the word "version". It sends `ownerEpoch` and `sessionId` (`:168`).
- The island protocol (`packages/lararium-mesh/src/island-protocol/manifest.ts`) is sapwood (in process, GP-1 carries no counter). KNOTS for ring two: `coreHash` keeps a `null = pre-CAS trust-on-delivery` back-compat arm (`:23`, `:53`), which the evergreen-burn ruling says should burn. Also `meshCabalDocIdHex` (an encoding baked into a name), `diskMirrors.scope "kahua"` (`:118`), and `daemonAuth` (web2 authn/z wording).
- The ceremony protocol (`packages/lararium-web/src/ceremony-protocol.ts`) is sapwood, but its cross-tab names outlive a single build in one origin: `RESET_CHANNEL "lares:reset"` (`:32`), `OPFS_HOLD_LOCK` (`:39`), and `/ceremony.html` (`:118`, a path used as identity). KNOT: `tabSession` (`:103`).
- **The keeper wire (`packages/lararium-mesh/src/keeper-wire.ts`) is heartwood.** The pūlama admits vessel images by digest, so it outlives image builds.
  - **MUST:** `hello` (`lararium-node/src/pulama-holder.ts:223`) carries no protocol address. The vessel's own hello does (`vessel-port.ts:170`), so skew between the keeper and a vessel reads as nothing. Pin one, the way `VESSEL_PROTOCOL` does.
  - KNOT: a refusal crosses by its JS class `name` (`keeper-wire.ts:92-119`), which couples the language to the wire.
  - KNOT: the `session` frame (`keeper-serve.ts:707`) uses the web2 word.
  - KNOT: bytes ride as `$b` base64, while every other format uses hex.
- KNOT: the domain-tag registry (`packages/lararium-mesh/src/domains.ts`) runs clean in form: names only, no `/vN`, every tag used. The words that read unpono at the perennial aperture: `content-key-version` (`:353`; the id it names is an HKDF digest, not a counter, so only the word fails), `session-*` and `place-session-*` (`:480-494`), `leaf-session` (`:431`), `hosting-token` (`:184`), and `kahua-act` (`:262`, which sits uneasily with the ruling that kahua names a layer). Renaming any tag re-keys every signature under it, so rename before the founding or never.

## 5. Identity's first documents (heartwood: backups and every later unlock read them)

- Face index: `packages/lararium-node/src/face-index.ts`, written as `face-index.json` at `:24`.
  - **MUST: `fcid` names a random 16-byte id (`:30`, 32 hex) in the CID suffix the house keeps for content addresses (64 hex).** The name reaches face directory names, the `face-owner` D carrier ("immutable owner in every D carrier context", `:6`), and the keeper frames `locked{fcid}` and `closing{fcid}`. Renaming it later means rewriting custody.
  - KNOT: the doc calls it "THE FLOOR INDEX OF FACES" (`:2`). "Floor" also names the canon floor, the custody class `custody: "floor"` (`vault-carriers.ts:337`) and the anon/waking floor. That sense of "floor" (custody before any face opens) stays legit, but readers will confuse it with the canon floor.
  - KNOT: the index carries no `format` field, unlike every floor format. Its fields `group`, `ask` and `tombstone` read clean.
- Slot trees: `packages/lararium-mesh/src/keyslot.ts`, stored as `s-slots.bin` and `sk-slots.bin` (`vault-carriers.ts:124,129`) and as `fk-slots.bin` and `ward-slots.bin` (`face-index.ts:26-28`).
  - Good: "plain JSON with no version, counter or clock" (`keyslot.ts:34`), and a scrypt cost change becomes a change of pin kind (`:55`), never a stored parameter.
  - KNOT: the `.bin` extension sits on JSON. The `t` field names the threshold in a single letter.
- PersonaGroup anchors: `packages/lararium-mesh/src/anchor-store.ts:23-38`, stored as `anchors-h<N>.json` (`identity-anchors.ts:25`).
  - KNOT: `meshCabalDocIdHex` puts the encoding in the name and uses the "MeshCabal" era word.
  - KNOT: `signerDid` stands as "provenance only". No gate reads it (`island-protocol/manifest.ts:142`), so it is a field no reader decides on.
  - KNOT: `!("veilTag" in parsed)` (`anchor-store.ts:64`) detects an old pattern; the evergreen-burn ruling says such detectors burn.
- Bootstrap pointer: `social-bootstrap.json` (`lararium-node/src/vessel-paths.ts:388`), written in `commands/init.ts:114-129`.
  - **MUST: the same catch as `wires`.** The vessel's address book bakes in a TW5 plugin envelope: `"plugin-type":"plugin"` with the tiddlers JSON stringified inside `text`, and the tag `lar:///ha.ka.ba/tags/lararium-bootstrap`. Every reader double-parses it (`commands/cabal-join.ts:73-75`). Give it a plain format of its own.
  - KNOT: Automerge URLs serve as document identity (`VesselBootstrap`, `open-vessel-core.ts:51-71`). The field `sessionsUrl` uses the web2 word. The writers emit both compact and pretty bytes (`init.ts:313` vs `:774`).

## 6. Rekey slots: `pulama rekey vessel|N`

Tests witness both slot kinds:
- `packages/lararium-node/tests/pulama-rekey.test.ts` K1–K6 cover the vessel slot, face h1, refusals, the exit code, no route showing up in any line, and the companion trees (serving beside node, ward beside face).
- The browser counterpart is KW13 (`packages/lararium-browser/tests/browser-keeper-worker.test.ts:459`).

Designed but not witnessed:
- A rekey of the founding face h0 (h0 only appears as the untouched face).
- The companion's `tree-absent` and `route-opens-none` arms (`slot-rekey.ts:25`).
- Any route other than a passphrase: the door takes a passphrase alone (`pulama-verbs.ts:218`).
- **The keep seat's own slot tree (`keep-seat.ts:6`).** It wraps under "the human's existing routes" and rides remotes, but no rekey moves it. A remote keep bundle keeps opening under the old passphrase.
- Rekey leaves the tree key in place (`pulama-hand.ts:549`, no rotation). Per `keyslot.ts:23`, any copy of a tree taken before the rekey still opens under the old route. Rank: MUST, either witness or name it. The keep seat is heartwood that peers carry.

## Ranked must-fix list

1. The keeper `hello` carries no protocol address.
2. The social bootstrap rides a TW5 plugin envelope.
3. The floor manifest and index use two canonical encodings, and the floor format has two names.
4. Grammar CID: the release `grammar` field and `genesis-cid-grammar` retire together now.
5. The engine witness note is false and collides with "hearth true-name".
6. The seed bakes `version` labels, including the floor's counter `"1"`.
7. The plugin-descriptor test checks a dead prefix.
8. `fcid` uses the CID suffix for a random id.
9. Rekey leaves the keep seat and old tree copies unmoved: witness the behaviour or name it.

Everything else above: KNOT.
