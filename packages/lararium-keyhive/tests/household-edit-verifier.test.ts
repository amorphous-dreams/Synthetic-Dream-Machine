/**
 * household-edit-verifier.test — THE VERIFIER READS THE HOUSEHOLD EDIT CAP (operator ruling 2026-12-03, work/edit-not-publish).
 *
 * Every door asks `admin` on a house canon bag before it writes, and `withKahuReach` read that ask as cabal admission, so a face
 * the vessel lit from its own hearth (h1: joined, never admitted) met `cap-denied` on its own checkout's canon. The household
 * realm holds edit: a presenter this vessel lit clears the admin ask on house canon, and the routed gate's act-named ask clears an
 * edit act for it and refuses a shape act by the Kahu predicate.
 *
 * CONTROLS: a presenter this vessel never lit still meets the Kahu predicate; a user bag reaches the inner verifier untouched.
 */
import { describe, test, expect } from "vitest";
import { BAG_IDS, bagUri } from "@lararium/mesh/lar-uris";
import { type CapabilityVerifier } from "@lararium/mesh/capability";
import { withKahuReach } from "../src/kahu-reach-source.js";
import { strangerHand } from "../../lararium-mesh/tests/kahu-reach-fixture.js";

const inner: CapabilityVerifier = { verify: async () => ({ ok: false, reason: "inner: no grant on the realm's document" }) };
const LIT = "did:key:lit-h1";
const lit = (presenter: string): boolean => presenter === LIT;

describe("the household edit cap stands in the verifier (work/edit-not-publish)", () => {
  test("RED: a lit face's admin on house canon clears as the household edit cap, past an inner verifier that grants none", async () => {
    const gate = withKahuReach(inner, await strangerHand("joined-without-admission"), { householdFace: lit });
    for (const bag of [BAG_IDS.lares, BAG_IDS.lararium]) {
      expect(await gate.verify({ presenter: LIT, bagUrl: bag, access: "admin" })).toEqual({ ok: true, reason: "household-edit" });
    }
  });

  test("RED: the act-named ask clears an edit act for a lit face and refuses a shape act by kahu-reach", async () => {
    const gate = withKahuReach(inner, await strangerHand("joined-without-admission"), { householdFace: lit });
    await expect(gate.kahuReach!(BAG_IDS.lares, "INGEST", LIT)).resolves.toBeUndefined();
    await expect(gate.kahuReach!(BAG_IDS.lares, "MOVE", LIT)).resolves.toBeUndefined();
    await expect(gate.kahuReach!(BAG_IDS.lares, "DROP", LIT)).rejects.toMatchObject({ reason: "kahu-reach" });
  });

  test("CONTROL: a presenter never lit meets the Kahu predicate; a user bag reaches the inner verifier", async () => {
    const gate = withKahuReach(inner, await strangerHand("joined-without-admission"), { householdFace: lit });
    expect(await gate.verify({ presenter: "did:key:far", bagUrl: BAG_IDS.lares, access: "admin" })).toMatchObject({ ok: false, reason: expect.stringContaining("kahu-reach") });
    await expect(gate.kahuReach!(BAG_IDS.lares, "INGEST", "did:key:far")).rejects.toMatchObject({ reason: "kahu-reach" });
    expect(await gate.verify({ presenter: LIT, bagUrl: bagUri("garden"), access: "admin" })).toMatchObject({ ok: false, reason: expect.stringContaining("inner") });
  });
});
