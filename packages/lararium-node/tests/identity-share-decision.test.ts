/**
 * identity-share-decision — the house gate over a real key gate: a document crosses only where both answer yes.
 *
 * `identityShareDecision` lays the federation gate (the OUTER ring) over a capability barrier (the INNER ring), deny by default.
 * The barrier here asks a real hive what the named device holds on the store.
 */
import { describe, test, expect } from "vitest";
import {
  interpretAsDocumentId, stringifyAutomergeUrl,
  type BinaryDocumentId, type DocumentId, type PeerId,
} from "@automerge/automerge-repo";
import { DeterministicFederationGate, identityShareDecision, type IdentityRing } from "@lararium/mesh/federation-gate";
import type { IdentitySlot } from "@lararium/mesh/identity-slot";
import type { Hive } from "@lararium/keyhive/hive";
import { deviceHive } from "../../lararium-keyhive/tests/hive-fixture.js";

const NX  = "abcdef0123456789";
const RELAY = "relay-peer" as PeerId;

/** The inner ring's barrier: `did` holds any seat to read a store, and `admin` to edit it. */
function barrierSlot(hive: Hive, did: string): IdentitySlot {
  return {
    did,
    verifyCapability: async (store, ability) => { const held = await hive.power(store, did); return ability === "edit" ? held === "admin" : held !== null; },
    delegateCapability: async () => null,
    verifyDelegation: async () => false,
  };
}

/** A stable AutomergeUrl + its DocumentId for the shared bag — the doc the relay asks for. */
function bagDoc(): { url: string; id: DocumentId } {
  const bytes = new Uint8Array(16);
  for (let i = 0; i < 16; i++) bytes[i] = (i * 37 + 11) & 0xff;   // fixed, not random — a stable board
  const url = stringifyAutomergeUrl({ documentId: bytes as BinaryDocumentId });
  return { url, id: interpretAsDocumentId(url as never) as DocumentId };
}

describe("identityShareDecision — the federation gate over a real hive's barrier", () => {
  test("a stranger to the store draws no, a seated device yes; and the outer gate still shuts a private document on a seated one", async () => {
    const owner = await deviceHive(7), store = await owner.storeBorn();
    const [seated, stranger] = [await owner.meet(await (await deviceHive(9)).card()), await owner.meet(await (await deviceHive(11)).card())];
    await owner.seat(store, seated, "read");
    const doc = bagDoc(), relayPeers = new Set<string>([RELAY]);
    const ringFor = (did: string): IdentityRing => ({ slot: barrierSlot(owner as never, did), bagUrlForDoc: (d) => (d === doc.id ? store : null) });
    // The outer gate federates this document, so the barrier decides.
    const open = new DeterministicFederationGate(NX, [doc.url as never]);
    expect(await identityShareDecision(relayPeers, open, ringFor(seated), RELAY, doc.id)).toBe(true);
    expect(await identityShareDecision(relayPeers, open, ringFor(stranger), RELAY, doc.id)).toBe(false);
    expect(await identityShareDecision(relayPeers, new DeterministicFederationGate(NX), ringFor(seated), RELAY, doc.id), "a private document never reaches the barrier").toBe(false);
  });

  test("a null inner ring degenerates EXACTLY to the fed gate (the socket stays inert)", async () => {
    const doc = bagDoc();
    const fedGate    = new DeterministicFederationGate(NX, [doc.url as never]);
    const relayPeers = new Set<string>([RELAY]);
    // Public board → fed gate allows; no inner ring → that verdict is the whole decision.
    expect(await identityShareDecision(relayPeers, fedGate, null, RELAY, doc.id)).toBe(true);
    // A private doc with no inner ring → fed gate denies.
    const priv = bagDoc();
    const fedGate2 = new DeterministicFederationGate(NX);
    expect(await identityShareDecision(relayPeers, fedGate2, null, RELAY, priv.id)).toBe(false);
  });
});
