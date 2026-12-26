/**
 * sibling-share.test — the sibling share verdict: a device standing as a sibling reaches the public boards and nothing else
 * (`federationShareDecision` with its `siblings`).
 *
 *   RED: a sibling's every doc denies until the sibling gate stands, and a peer the ring never proved a sibling reads as a
 *   house member exactly as before.
 */
import { describe, test, expect } from "vitest";
import { interpretAsDocumentId, type AutomergeUrl, type DocumentId } from "@automerge/automerge-repo";
import { DeterministicFederationGate, federationShareDecision, type SiblingShare } from "../src/federation-gate.js";
import { personaKelBoardDocUrl } from "../src/deterministic-doc.js";

const NEXUS = "4e".repeat(32);

describe("a sibling's share verdict", () => {
  test("the verdict alone: a sibling denies until its gate stands; the public board crosses; a house peer shares as before", async () => {
    const someDoc = "2PrivateDocIdXXXXXXXXXXXXXXX" as DocumentId;
    const board = interpretAsDocumentId(personaKelBoardDocUrl(NEXUS) as AutomergeUrl);
    let gate: DeterministicFederationGate | null = null;
    const siblings: SiblingShare = { isSibling: (p) => p === "sib", gate: () => gate };
    expect(await federationShareDecision(new Set(), null, "sib", someDoc, siblings)).toBe(false);
    expect(await federationShareDecision(new Set(), null, "sib", board, siblings)).toBe(false);
    gate = new DeterministicFederationGate(NEXUS);
    expect(await federationShareDecision(new Set(), null, "sib", board, siblings)).toBe(true);
    expect(await federationShareDecision(new Set(), null, "sib", someDoc, siblings)).toBe(false);
    expect(await federationShareDecision(new Set(), null, "sib", undefined, siblings)).toBe(false);
    // CONTROL: an in-process house peer still shares freely, siblings wired or not.
    expect(await federationShareDecision(new Set(), null, "island", someDoc, siblings)).toBe(true);
  });
});
