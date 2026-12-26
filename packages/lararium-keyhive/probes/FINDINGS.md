# D.1 Probe Findings — @keyhive/keyhive @ 0.0.0-alpha.56c

> Run: `pnpm exec tsx packages/lararium-keyhive/probes/operator-delegate-device.ts`
> Date: 2026-05-08
> Verdict: **WORKABLE**. Pre-alpha label is technically correct (no security audit, version 0.0.0-alpha.56c), but the API itself answered every Q1–Q5 question on the first or second iteration.

## Summary

The probe exercised: install + import → two `Keyhive` peers up via `Keyhive.init(signer, store, handler)` → contact-card exchange → operator generates a `Document` → operator `addMember(device, doc.toMembered(), Access.admin, [])` → returns a `SignedDelegation`. All paths landed clean.

## Q1 — Install + import

✅ **Clean.** `pnpm add @keyhive/keyhive@0.0.0-alpha.56c` resolved without conflicts. tsx imports the package via its `node` exports condition (`./pkg-node/keyhive_wasm.js`). Bundle size: 8.8 MB unpacked (WASM payload).

Cold-init timing under tsx:
- First `Keyhive.init()`: 10–13 ms
- Subsequent: 2–4 ms

## Q2 — Operator-key compatibility

✅ **`Signer.memorySignerFromBytes(seedBytes: Uint8Array)` accepts arbitrary 32-byte seeds.** Direct path for our `operator-key.ts` ed25519 key — D.3 just feeds the existing seed in.

Other Signer factories surfaced:
- `Signer.generate()` — async, fresh random
- `Signer.generateMemory()` — sync, fresh random
- `Signer.generateWebCrypto()` — browser-native via WebCrypto API
- `Signer.webCryptoSigner(keypair)` — adopt an existing WebCrypto keypair

## Q3 — Operator-delegate-device flow

✅ **End-to-end works.** Confirmed sequence:

```
1. Each peer: const kh = await Keyhive.init(signer, store, handler);
2. Each peer: const card = await kh.contactCard();
3. Both peers exchange cards:
     await operator.receiveContactCard(deviceCard);
     await device.receiveContactCard(operatorCard);
4. Operator mints a scope document:
     const cid = new ChangeId(new Uint8Array(32));   // ChangeId(bytes) is the constructor
     const doc = await operator.generateDocument([], cid, []);
5. Operator adds device as admin member:
     const deviceAgent = await operator.getAgent(deviceIndividual.id);
     const access = Access.tryFromString("admin");
     const signedDelegation = await operator.addMember(
       deviceAgent,
       doc.toMembered(),       // Document → Membered conversion
       access,
       [],
     );
6. signedDelegation is a `SignedDelegation` ready for transport.
```

**Mapping to our bag model:** each Lararium bag (Automerge doc URL) IS a Keyhive `Document`. Members of a bag-doc carry caps over that bag. `cap=admin` for own devices = `addMember(device, adminBag.toMembered(), "admin")`. `cap=promote` on a specific corpus bag = `addMember(peer, corpusBag.toMembered(), "admin"|"write")` — depends on what abilities Keyhive's `Access` enum offers (we tried only "admin"; need to enumerate).

**Pitfalls discovered:**
- `ChangeId` has a public `constructor(bytes: Uint8Array)`, NOT a static `fromBytes`. The probe's first iteration assumed `fromBytes` — failed silently.
- `Document` does NOT auto-convert to `Membered`. Must call `doc.toMembered()` explicitly. `addMember(...)` rejected the implicit cast with "expected instance of Membered".
- `Stats` returns a wasm-pointer object; need to read its getters via the `.d.ts`, not via `JSON.stringify`.

## Q4 — Event serialization for transport

✅ **`Archive` is the natural state-persistence shape.** `kh.toArchive()` → `Archive` → `archive.toBytes(): Uint8Array`. Reverse: `new Archive(bytes)` + `archive.tryToKeyhive(store, signer, handler)` → restored Keyhive.

Sizes from probe:
- Operator with no docs/members: 5,080 bytes
- Operator after generating doc + adding 1 member: 9,424 bytes

For incremental sync (peer-to-peer, not full state shipment), Keyhive exposes:
- `kh.eventsForAgent(agent)` → Map<hash, serializedEventBytes>
- `kh.ingestEventsBytes(bytesArray)` → Promise<results>
- `kh.eventHashesForAgent(agent)` → Array<hash>
- `kh.pendingEventHashes()` → Set<hash>

This is the shore for our admin-doc storage: persist the archive (or the event log) as tiddlers under `lar:///ha.ka.ba/lararium/@admin/cap/...`. **D.4 design recommendation:** store events one-per-tiddler keyed by hash; reconstruct via `ingestEventsBytes` on daemon boot. Avoids serializing/deserializing the whole archive on every change.

## Q5 — Bundle / startup time

- Cold `Keyhive.init`: ~12 ms (acceptable; happens once per daemon boot)
- Archive serialize 9 KB: ~4 ms
- WASM cold-load (one-time per process): not separately measured but folded into first init; subsequent peers init in ~3 ms which suggests negligible.

Bundle size: 8.8 MB unpacked. Acceptable for a Node daemon. Browser bundle will need code-splitting; the pre-bundler `pkg/keyhive_wasm.js` includes the WASM as a base64 blob which Vite can chunk separately.

## Q6 — Glaring panics, missing methods, surprises

✅ **No panics encountered** during the probe sequence. The pre-alpha label is conservative; the API is more solid than "DO NOT USE IN PRODUCTION" suggests.

**Surprises:**
- `Keyhive.init(...)` requires an `event_handler: Function`. Our probe passed an array-pushing closure; the handler fires for every internal event. We'll wire this into the dispatcher in D.5.
- `whoami` and `idString` are getter properties (synchronous), but `individual` is a promise.
- Many types have private constructors (Access, Agent, Capability, etc.) — they only come from method calls. Direct `new` is rare; mostly `tryFromString`, `getAgent`, factories.
- The probe surfaced `setPanicHook` as a top-level export — useful for production: install once at process start to get readable stack traces from Rust panics.

## What to NOT bet on

- **Wire format stability.** Brooklyn's team may rev the archive format or event encoding between alpha versions. We accept the version-bump-with-migration model the operator named; HANDOFF entries should pin our `@keyhive/keyhive` version explicitly and treat upgrades as planned breaking changes.
- **Security guarantees.** No audit. For a single operator + family RPG sessions: acceptable. NOT acceptable for any future deployment with adversarial peers.
- **API stability.** `addMember` may grow/shrink params, `Document.toMembered()` may rename. We isolate behind a `CapabilityProvider` interface (D.2) so the blast radius of upstream renames stays localized.

## Recommendation for D.2+

- **Adopt `@keyhive/keyhive` as our cap layer.** Pre-alpha is workable for our scale.
- **Bag = Keyhive Document.** Each Automerge bag URL becomes a Keyhive scope document.
- **Persist via incremental events, not full archive replays.** Store events as tiddlers under `lar:///ha.ka.ba/lararium/@admin/cap/<hash>`; reconstruct by `ingestEventsBytes` at boot.
- **Pin our version.** Treat upgrades as planned breaking changes per operator's stated migration policy.
- **Install `setPanicHook`** at every process boot (daemon + future browser).
- **D.2 `CapabilityProvider` interface** wraps roughly: `init(seed)`, `delegate(audienceContactCard, bagUrl, ability)`, `revoke(delegation)`, `verify(delegation, ability, bagUrl)`, `serializeEvents()`, `ingestEvents(bytes)`. Narrower than the 10-method UCAN-shape — Keyhive does more in fewer calls.

---

# D.1.5 — Access enumeration + Event capture (2026-05-08)

> Run: `pnpm exec tsx packages/lararium-keyhive/probes/access-enum-and-events.ts`

## A. Access values — only TWO

Brute-forced 27 plausible UCAN/role/filesystem-style strings. Keyhive's
`Access.tryFromString` accepts exactly **two**:

```
read  → "Read"
admin → "Admin"
```

Rejected: pull, sync, write, propose, promote, revoke, none, r, rw, rwx,
owner, viewer, editor, manager, member, guest, control, delegate, share,
execute, `*`, all, any, a, w.

**Implication for our `ABILITY_LADDER`.** Keyhive's binary read/admin
distinction is coarser than our 8-step ladder (pull/read/sync/write/
propose/promote/admin/revoke). Two paths:

1. **Collapse our ladder to {read, admin}.** Lose granularity at the
   application layer; Keyhive becomes the only policy site.
2. **Two-tier policy (recommended).** Keyhive provides the cryptographic
   gate (admin or read on a bag). Our application layer (e.g.
   promote-handler) keeps richer semantics via caveat-bearing tiddlers
   gated under Keyhive's admin proof. So:
   - "can this peer touch the bag at all?" → Keyhive Access.read|admin
   - "can this peer specifically *promote*?" → application caveat
     check, only checked once Keyhive admin proof is present

(2) keeps `ABILITY_LADDER` for our application semantics (what the
promote handler verifies) without bending Keyhive into a shape it
doesn't have.

## B. Event variants during a delegate ceremony

11 events fire when the operator generates a Document and addMembers
the device with Access.admin. Distribution:

```
PREKEY_ROTATED:  6  (~172 bytes each)
CGKA_OPERATION:  3  (244–684 bytes)
DELEGATED:       2  (249–257 bytes)
```

Per event: `event.variant: string` + `event.toBytes(): Uint8Array` +
`event.isDelegated`/`event.isRevoked` getters + type-narrowed
`tryIntoSignedDelegation()` / `tryIntoSignedRevocation()`.

**Implications for D.4 (cap state persistence):**
- Persist each event as one tiddler under `lar:///ha.ka.ba/lararium/@admin/cap/<eventHash>`.
- Tiddler `text` field carries base64 of `event.toBytes()`.
- Tiddler fields: `variant` (PREKEY_ROTATED|CGKA_OPERATION|DELEGATED|REVOKED|…), `bytes-len`, `is-delegated`, `is-revoked`.
- On daemon boot, walk these tiddlers, sort by causality (TBD how), call `keyhive.ingestEventsBytes([…])` to restore state.
- Average event size <300 bytes; an active operator with hundreds of bags accumulates kilobytes-to-low-megabytes of cap state. Cheap.

**Note on PREKEY_ROTATED frequency.** 6 prekey rotations during one
small ceremony = continuous BeeKEM key advancement. Production will
fire many of these. They're small (172 bytes each). Persistence
strategy must batch tiddler writes; otherwise we'd thrash the admin
doc on every key rotation.

## D.2 interface refinement (post-D.1.5)

```ts
export interface CapabilityProvider {
  // Lifecycle
  init(opts: { seed: Uint8Array; eventStore: EventStore }): Promise<void>;
  whoami(): Promise<string>;          // operator/device DID

  // Identity
  contactCard(): Promise<Uint8Array>;             // serialize for transport
  receiveContactCard(bytes: Uint8Array): Promise<{ id: string }>;

  // Bag-as-Document
  registerBag(bagUrl: string, coparents?: string[]): Promise<{ docId: string }>;
  delegate(args: {
    audience:  string;                            // peer DID
    bagUrl:    string;
    access:    "read" | "admin";                  // Keyhive's binary
  }): Promise<{ delegationId: string; bytes: Uint8Array }>;
  revoke(delegationId: string): Promise<{ bytes: Uint8Array }>;
  verify(args: {
    presenter: string;
    bagUrl:    string;
    access:    "read" | "admin";
  }): Promise<{ ok: boolean; reason?: string }>;
}

export interface EventStore {
  put(eventHash: string, variant: string, bytes: Uint8Array): Promise<void>;
  list(): Promise<{ hash: string; bytes: Uint8Array }[]>;
}
```

The application `ABILITY_LADDER` (promote/write/etc.) checks happen
at a layer ABOVE this interface — in the promote-handler, gated on
the Keyhive admin proof being present.

## cross-peer-decrypt — the sealed-box is REDUNDANT for Model B (running-code verdict)

Probe: `cross-peer-decrypt.ts` (keyhive 0.1.0-alpha.3, `forward_secrecy=false`).

A DISTINCT-identity device (its own seed — Model B) decrypted a group's `Encrypted` content
holding ONLY: (a) its own locally-generated prekey secret, and (b) the PUBLIC bytes keyhive routes
to it (`eventsForAgent` → serialized StaticEvent bytes) plus the content blob. `leafSecrets` (72B,
produced by the non-FS auto-rekey) was WITHHELD. `tryDecrypt` SUCCEEDED.

Conclusion: `addMember` seals the group secret to the joinee's OWN prekey (clean TreeKEM). `leafSecrets`
is the SAME-identity sibling path (a tab ↔ its SharedWorker), NOT needed by a per-device joinee. So the
cross-device crossing (flow 1: vessel → PersonaGroup) is a TRANSPORT problem, not a crypto one — no
libsodium sealed-box, no X25519. Ship public CGKA/membership ops + the `Encrypted` blob over our relay;
the joinee decrypts. The design note's "envelope key-handoff (sealed-box)" was provisional; retire it for flow 1.

API grains the probe pinned: `Encrypted.serialize()` (not `toBytes()`) pairs with `Encrypted.fromBytes`;
`DocumentId` must be rebuilt from bytes on the joinee (WASM objects do not cross instances);
`ingestEventsBytes` returns a result array (not an applied-count — read `reachableDocs()` for truth).

### CAVEAT — this verdict is alpha.3; the join API was reworked at alpha.4–6

A tarball `.d.ts` diff (alpha.2→.6) shows the crossing mechanism changed AFTER alpha.3:
- alpha.4 DROPPED the `Keyhive.init(..., forward_secrecy)` parameter.
- alpha.5 changed `addMember` return `AddMemberUpdate → SignedDelegation` and DELETED `AddMemberUpdate.leafSecrets`
  — so the "withhold leafSecrets" posture is not expressible on alpha.5/.6.
- alpha.6 ADDED `tryEncryptKeyed`/`tryDecryptKeyed`, `Encrypted.decryptWithKey(key)`, `symmetricEncrypt/Decrypt`.
- Unchanged: `eventsForAgent`, `ingestEventsBytes`, `tryEncrypt/tryDecrypt`, `Encrypted.serialize/fromBytes`, `Archive`, `CiphertextStore`.
No Beelay / JS doc-sync exposed in any alpha (still Rust-only `beelay-core`) → the transport stays ours to build.

BEFORE shipping transport: bump to alpha.6, migrate the init/addMember API, and RE-RUN this probe adapted to the
new `SignedDelegation` + `*Keyed` surface to re-establish the read-scope guarantee. Do not assume alpha.3's result holds.

### alpha.6 RE-VERIFY — the alpha.3 crossing does NOT hold as-is; read-scope reworked

Bumped to alpha.6, migrated the provider (init drops forward_secrecy; addMember→SignedDelegation), re-ran
the probe. Result: `tryDecrypt` → **"Key not found"**. The distinct-identity joinee, shipped the same public
events that worked on alpha.3, cannot decrypt. The rework (no leafSecrets, "secrecy of concurrent and future
chunks") changed what a newly-admitted member can read. Migration is SOUND (keyhive typecheck clean; node
boot-daemon-keyhive + admit-ceremony 6/6). The OPEN question is the alpha.6 cross-peer content pattern:
ship the `tryEncrypt` `update_op`? use `tryEncryptKeyed` + `Encrypted.decryptWithKey(key)`? is read now
forward-only (a new member reads future chunks, not pre-join content)? — UNRESOLVED, spirit dispatched.

### alpha.6 RESOLVED — add-before-encrypt; crossing stays transport-not-crypto (route A)

The "Key not found" was OUR ordering bug: the probe encrypted before adding the member. keyhive read is
FORWARD-ONLY — a member reads content encrypted AT OR AFTER its add (keyhive core tests
`test_cannot_decrypt_content_from_before_joining` asserts the failure, `test_encrypt_to_added_member` +
`test_dual_instance_with_added_member_decrypt` assert the fix). REORDER: addMember FIRST → tryEncrypt →
capture `eventsForAgent` AFTER the encrypt (it carries the PCS update op keying to the joinee's leaf).

Re-run on alpha.6: `tryDecrypt` SUCCEEDS from public bytes + the joinee's own prekey secret, exit 0. So the
crossing stays a TRANSPORT problem — no sealed channel — for content encrypted after the join.

Pre-existing content (a device joining a PersonaGroup with older docs) takes ROUTE A: the founder RE-ENCRYPTS
each existing chunk after the add (ships only public ops + ciphertext, still no secret in transit). ROUTE B
(the `*Keyed` shortcut: hand the joinee the 32-byte applicationSecret) DOES ship a secret and DOES need a
sealed channel — an opt-in escape hatch, not the default.

---

# Probe readings — @keyhive/keyhive 0.3.0-alpha.1 (2026-10-12)

> Run each: `pnpm exec tsx packages/lararium-keyhive/probes/<name>.ts`

## Access and events (`access-enum-and-events`)

`Access.tryFromString` accepts exactly four values: `relay → Relay`, `read → Read`, `edit → Edit`,
`admin → Admin`, ordered `relay < read < edit < admin` (`Access.atLeast`, `.level`). The D.1.5 candidate
list above never offered `relay` or `edit`, so its "exactly two" read the list, not the enum:
0.1.0-alpha.8 parses the same four. `pull` parses under neither.

The delegate ceremony emits 11 events: 6 `PREKEY_ROTATED`, 3 `CGKA_OPERATION`, 2 `DELEGATED`.
`Event` exposes `asSignedDelegation()` / `asSignedRevocation()`, with `variant`, `toBytes()`,
`isDelegated`, `isRevoked`. A revocation's subject reads at `SignedRevocation.delegation.subjectId`.

## Operator delegation (`operator-delegate-device`)

`receiveContactCard` returns an `IndividualId`; `generateDocument` returns a `DocumentId`. Membership
names an `Identifier` and a `MemberedId` (`IndividualId.toIdentifier()`, `MemberedId.document(docId)`);
`addMember` returns the `SignedDelegation`.

## Co-parent at birth (`tests/g1-scope.probe.test.ts`, DOOR 1)

`generateDocument([coparentIdentifier], …)` RESOLVES, and the co-parent rides the CGKA from the first
epoch beside the creator (`cgkaMembers()` lists both; `members()` shows both at Admin). The co-parent
arrives with no `addMember` and so no delegation event of its own.

## Cross-peer decrypt (`cross-peer-decrypt`)

The distinct-identity joinee decrypts the founder's ciphertext from public events and its own prekey
secret. The content path: `tryEncrypt(docId, …).encryptedContent().toBytes()` and
`tryDecrypt(docId, Encrypted.fromBytes(bytes))`.

## Prekey persistence and archive (`prekey-persist-reboot`)

- Reading 0, live joinee: decrypt succeeds.
- Reading 1, same-seed reboot without import: decrypt throws `Key not found`.
- Reading 2, reboot after importing the earlier prekey secrets: decrypt succeeds.
- Q3, a rebooted and imported identity: `getExistingContactCard()` and a fresh `contactCard()` both
  differ from the original card.
- Q1b, `toArchive()` then `Archive.tryToKeyhive()`: decryption restores; the restored identity does
  not re-expose the original contact card.

Every reading above matches what the same probe reads on 0.1.0-alpha.8, save the event count of the
admission (16 public events there, 15 here).

## Archive across versions

An Archive and an event carry no format tag: bytes `@keyhive/keyhive@0.1.0-alpha.8` wrote refuse under 0.3.0-alpha.1 (`new Archive(bytes)` answers `signature error: VerifyingKey must be 32 bytes in length`), so a version move re-founds every vessel that holds keyhive state, and a stand that meets such bytes refuses by name (`tests/archive-unreadable-refuses.test.ts`).

## An Archive against later acts (`tests/archive-trails-the-act.probe.test.ts`)

A creator restored from an Archive taken BEFORE it created a document, with the cap events replayed, opens and seals that document: 24 of 24 stands. The same replay with no Archive leaves the document known and its CGKA empty (`Cgka is not initialized`). A contact card minted between the Archive and the document changes the reading: with one `contactCard()` between, 12 of 24 stands refused `Key not found`; with four, 24 of 24 refused. `contactCard()` mints a prekey the earlier Archive never held, and a later document may key its creator to it. An Archive therefore serves every act up to the next card its holder mints; `KeyhiveProvider.holdsHand(bagUrl)` reads which side of that line a document fell on, and it answered false in every refusing stand.

---

# Probe readings — @keyhive/keyhive 0.11.0 (2026-12-20)

The four probes named in the 0.3.0-alpha.1 section run again on 0.11.0 and answer alike, with one move each way:

- `prekey-persist-reboot`, READING 1: the rebooted identity with no import now resolves no document at all, where
  0.3 resolved it and refused the key. Q3: after the import, `getExistingContactCard()` re-exposes the original card.
- `cross-peer-decrypt`: the order add-then-encrypt no longer decides the read. A newcomer opens what was sealed before
  its add, and a party seated again opens the span it missed (`tests/pre-seat-reach.test.ts`,
  `tests/seat-roll-substrate.probe.test.ts` PROBE 5).

What moved under the seats, each with its test: any admin revokes any seat (PROBE 1, 6); a founder's seat carries the
group, which falls with it (`tests/persona-group-substrate.test.ts` G3, G8); a sentinel Document's revocation rolls the
keys beneath it (PROBE 8).

A seal can roll a document's key, and the cap events carry no secret for the new one, so the sealer opens that seal again
only from an Archive taken after it. Measured through the provider, 30 lineages of 5 lights, each light carding, resting its
Archive and then sealing once:

| the document | 0.3.0-alpha.1 | 0.11.0 |
|---|---|---|
| its creator alone | 0 of 300 later reads lost | 74 of 300 lost; 47 of 150 seals rolled the key |
| a reader beside it, sealed once before the first Archive | 0 of 300 | 0 of 300 |
| a reader beside it, nothing sealed before the Archive | 120 of 120 lost, and 120 of 150 seals refused | 300 of 300 lost; every seal rolled the key |

No production caller keeps such a ciphertext as its only copy today: a lockbox rests its Archive after the wrap, and the
persona crossing hands its ciphertext straight to the joinee.
