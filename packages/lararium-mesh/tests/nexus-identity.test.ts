/**
 * nexus-identity — the scope a SHARED plane resolves under, and why it names no vessel.
 *
 * ── THE PROBLEM THIS SOLVES ─────────────────────────────────────────────────────────────────────
 * Three boards derive their address from one parameter spelled `nexusPubkey`, and every vessel passes
 * its OWN key. Their docs say the address is meant to be per-island — "every island member resolves
 * the one board with no mint-race" — so within one operator's fleet that holds, and across two
 * contracted operators it does not: each resolves a different board and the island splits in two.
 *
 * A Nexus has no key of its own, so any vessel's key is the wrong name for it: whichever operator's
 * key were chosen, the others would be reading someone's vessel rather than their shared island.
 *
 * ── THE GENESIS EPOCH IS THE ISLAND'S NAME ──────────────────────────────────────────────────────
 * The Nexus AID (the genesis epoch's `nexus-` address) content-addresses the founding key event, so every vessel holding
 * the charter derives the SAME value, it names no vessel, and it survives rotation because the
 * genesis sits at the head of the lineage rather than at its end.
 *
 * ── WHICH PLANES MAY USE IT, AND WHICH MUST NOT ─────────────────────────────────────────────────
 * A shared scope is safe exactly where sharing cannot widen a vessel's own authority:
 *   · WHO board       — no write-ACL, cards self-certifying; reading grants nothing.
 *   · antigen (DENY)  — quorum-signed against the charter roster; a foreign ban only TIGHTENS.
 *   · members (SHARED) — a stamp is a public contract into the Cabal, so the RECORD shares. What stays
 *                       this vessel's own is the DECISION to carry for a member, read over that record;
 *                       fusing record and decision is what would conscript it.
 * The asymmetry is the point: a deny may be shared, an allow wants a fresh consent.
 */
import { describe, it, expect } from "vitest";
import { nexusIdentity } from "../src/nexus-identity.js";

const OWN = "a".repeat(64);
const GENESIS = "nexus-" + "b".repeat(64);

describe("nexus-identity — a shared island names no vessel", () => {
  it("★ a seated charter names the island by its GENESIS epoch, not by any vessel ★", () => {
    const r = nexusIdentity({ genesisEpochCid: GENESIS, ownVesselKey: OWN });
    expect(r.scope).toBe(GENESIS);
    expect(r.shared).toBe(true);
    expect(r.scope).not.toContain(OWN);
  });

  it("★ two vessels holding ONE charter derive ONE scope ★", () => {
    const a = nexusIdentity({ genesisEpochCid: GENESIS, ownVesselKey: OWN });
    const b = nexusIdentity({ genesisEpochCid: GENESIS, ownVesselKey: "c".repeat(64) });
    expect(a.scope).toBe(b.scope);
  });

  it("★ no charter falls back to this vessel — it is its own island, and says so ★", () => {
    for (const absent of [null, undefined, ""]) {
      const r = nexusIdentity({ ...(absent === undefined ? {} : { genesisEpochCid: absent }), ownVesselKey: OWN });
      expect(r.scope).toBe(OWN);
      expect(r.shared).toBe(false);
      expect(r.reading).toMatch(/own island|no charter|alone/i);
    }
  });

  it("★ a malformed genesis is REFUSED — and REFUSED means NO SCOPE, never this vessel's own key ★", () => {
    // Addressing a board by garbage mints a fresh empty one that nobody else resolves, and the
    // vessel would read a quiet, private island as if it were the shared one.
    //
    // THE ASSERTION USED TO SAY `scope === OWN`, and that is the null-as-default inversion this
    // header's own word "REFUSED" already forbade: a vessel that WAS serving an island would descend
    // to its private board on an accident — believing it published while its peers watched it vanish.
    // "No charter" STATES a fact; "charter unreadable" LOSES one, so they answer under different names.
    for (const bad of ["nope", "nexus-", "b".repeat(12)]) {
      const r = nexusIdentity({ genesisEpochCid: bad, ownVesselKey: OWN });
      expect(r.kind).toBe("torn");
      expect(r.scope).toBeUndefined();
      expect(r.reading).toMatch(/unread|malform|not an epoch|torn|no island/i);
    }
  });

  it("★ the scope is case-stable, so one island never reads as two ★", () => {
    expect(nexusIdentity({ genesisEpochCid: GENESIS.toUpperCase(), ownVesselKey: OWN }).scope).toBe(GENESIS);
  });

  it("★ every reading names whose island it is ★", () => {
    for (const g of [GENESIS, null, "nope"]) {
      expect(nexusIdentity({ genesisEpochCid: g, ownVesselKey: OWN }).reading.length).toBeGreaterThan(40);
    }
  });
});

describe("nexus-identity — the whole fallback chain, one rule for node and leaf", () => {
  // ── THE SHAPE A BROWSER LEAF ALREADY RUNS ─────────────────────────────────────────────────────
  // A browser vessel is a leaf-node lararium — a herm carrying operator/user CRDT caps — and it
  // resolves `inviteNexusPubkey ?? admitted island ?? own DID`, documented as "the Nexus this
  // vessel crosses into". Composing a shared plane under a FOREIGN key is therefore a supported,
  // witnessed shape rather than a new one: "a node anchors its confederation, so its gate key IS the
  // Nexus key its leaves pass back".
  //
  // The node has only the last term, and the gap sits in the middle. An anchor names its confederation
  // by its gate key, and that works for a fleet. TWO SOVEREIGN OPERATORS contracting as peers have no
  // anchor between them — neither dials the other — so neither key names their island. The charter's
  // genesis AID does, and it belongs to neither.

  const ANCHOR = "d".repeat(64);

  it("★ an explicit island wins — a caller that knows its Nexus is never second-guessed ★", () => {
    const r = nexusIdentity({ explicitScope: GENESIS, anchorGateKey: ANCHOR, ownVesselKey: OWN });
    expect(r.scope).toBe(GENESIS);
    expect(r.shared).toBe(true);
  });

  it("★ a CONTRACTED PEER names the island by its charter, not by either operator ★", () => {
    // The case the anchor model cannot reach: no vessel here dials the other.
    const r = nexusIdentity({ genesisEpochCid: GENESIS, ownVesselKey: OWN });
    expect(r.scope).toBe(GENESIS);
    expect(r.scope).not.toBe(OWN);
    expect(r.reading).toMatch(/charter|genesis|belongs to no/i);
  });

  it("★ a LEAF with no charter joins the island it crosses into ★", () => {
    const r = nexusIdentity({ anchorGateKey: ANCHOR, ownVesselKey: OWN });
    expect(r.scope).toBe(ANCHOR);
    expect(r.shared).toBe(true);
    expect(r.reading).toMatch(/anchor|crosses into|dials/i);
  });

  it("★ a charter OUTRANKS the anchor — a contracted peer is not merely a leaf ★", () => {
    // A vessel may both dial an anchor and hold a charter. The charter names a relation it consented
    // to; the anchor names a relay it happens to reach.
    const r = nexusIdentity({ genesisEpochCid: GENESIS, anchorGateKey: ANCHOR, ownVesselKey: OWN });
    expect(r.scope).toBe(GENESIS);
  });

  it("★ a vessel with neither stands alone, and says so ★", () => {
    const r = nexusIdentity({ ownVesselKey: OWN });
    expect(r.scope).toBe(OWN);
    expect(r.shared).toBe(false);
  });

  it("★ a malformed anchor key is REFUSED like a malformed genesis — no scope, never the vessel's own ★", () => {
    const r = nexusIdentity({ anchorGateKey: "nope", ownVesselKey: OWN });
    expect(r.kind).toBe("torn");
    expect(r.scope).toBeUndefined();
  });

  it("★ a LEAF cannot outrank its anchor, because a leaf holds no charter to outrank it with ★", () => {
    // Structural, never a policy: seating a charter, contracting an operator, accepting carriage and
    // flipping a posture all reach the SEAL HOME on disk, and a leaf has none. So a leaf supplies an
    // anchor and no genesis, and the ordering never gets to decide against it.
    const r = nexusIdentity({ anchorGateKey: ANCHOR, ownVesselKey: OWN });
    expect(r.scope).toBe(ANCHOR);
    expect(r.reading).toMatch(/anchor|crosses into|dials/i);
  });
});
