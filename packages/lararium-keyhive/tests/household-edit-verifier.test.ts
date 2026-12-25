/**
 * household-edit-verifier.test — THE VERIFIER READS THE HOUSEHOLD EDIT CAP (operator ruling 2026-12-03, work/edit-not-publish).
 *
 * Every door asks `admin` on a house canon bag before it writes, and `withKahuReach` read that ask as cabal admission, so a face
 * the vessel lit from its own hearth (h1: joined, never admitted) met `cap-denied` on its own checkout's canon. The household
 * realm holds edit: a presenter this vessel lit clears the admin ask on house canon, and the routed gate's act-named ask clears an
 * edit act for it and refuses a shape act by the Kahu predicate.
 *
 * A lit face reads house canon too, a contract-tier bag included: every face this vessel lit wears the one human's own hat.
 *
 * CONTROLS: a presenter this vessel never lit still meets the Kahu predicate; another human's face reads a contract-tier canon by its
 * contract's grant alone; a user bag reaches the inner verifier untouched.
 */
import { describe, test, expect, beforeAll, afterAll } from "vitest";
import { BAG_IDS, bagUri } from "@lararium/mesh/lar-uris";
import { type CapabilityVerifier } from "@lararium/mesh/capability";
import { seatHouseCanon } from "@lararium/mesh/kahu-canon-reach";
import { withKahuReach } from "../src/kahu-reach-source.js";
import { strangerHand } from "../../lararium-mesh/tests/kahu-reach-fixture.js";

const inner: CapabilityVerifier = { verify: async () => ({ ok: false, reason: "inner: no grant on the realm's document" }) };
const LIT = "did:key:lit-h1";
const lit = (presenter: string): boolean => presenter === LIT;

describe("the household edit cap stands in the verifier (work/edit-not-publish)", () => {
  test("RED: a lit face's admin on house canon clears as the household edit cap, past an inner verifier that grants none", async () => {
    const gate = withKahuReach(inner, await strangerHand("joined-without-admission"), { householdFace: lit });
    for (const bag of [BAG_IDS.lararium]) {
      expect(await gate.verify({ presenter: LIT, bagUrl: bag, access: "admin" })).toEqual({ ok: true, reason: "household-edit" });
    }
  });

  // THE ONE HUMAN'S HATS (the operator, 2026-12-12: "Local-faces belong to one human. Other humans contract-in with the first human,
  // face-to-face, or contract with a Handle"). A contract-tier canon (`elyncia-referee`) carries no floor snapshot, so a lit face's read
  // met the inner verifier's `bag not registered` while its edit already cleared. Every face this vessel lit reads house canon as the
  // household realm (road (a)); another human's face reads a contract-tier canon only by its contract's read grant (road (b)).
  const REFEREE = bagUri("elyncia-referee");
  beforeAll(() => { seatHouseCanon(["lararium", "elyncia-referee"]); });
  afterAll(() => { seatHouseCanon([]); });

  test("RED: a lit face reads every house canon bag, contract-tier included, as the household realm past an inner verifier that never registered it", async () => {
    const gate = withKahuReach(inner, await strangerHand("joined-without-admission"), { householdFace: lit });
    for (const bag of [REFEREE, BAG_IDS.lararium]) {
      expect(await gate.verify({ presenter: LIT, bagUrl: bag, access: "read" })).toEqual({ ok: true, reason: "household-read" });
    }
  });

  test("CONTROL: another human's face (a presenter this vessel never lit) reads elyncia-referee only by its grant on the inner verifier, and refuses without one", async () => {
    const gate = withKahuReach(inner, await strangerHand("joined-without-admission"), { householdFace: lit });
    expect(await gate.verify({ presenter: "did:key:another-human", bagUrl: REFEREE, access: "read" })).toMatchObject({ ok: false, reason: expect.stringContaining("inner") });
    const granted: CapabilityVerifier = { verify: async (a) => a.presenter === "did:key:contracted" && a.access === "read" ? { ok: true, reason: "inner-grant" } : { ok: false, reason: "inner: no grant" } };
    const contracted = withKahuReach(granted, undefined, { householdFace: lit });
    expect(await contracted.verify({ presenter: "did:key:contracted", bagUrl: REFEREE, access: "read" })).toEqual({ ok: true, reason: "inner-grant" });
  });

  test("CONTROL: a presenter never lit reads house canon only by the inner verifier's grant; a read asks no Kahu predicate", async () => {
    const gate = withKahuReach(inner, undefined, { householdFace: lit });
    expect(await gate.verify({ presenter: "did:key:far", bagUrl: BAG_IDS.lararium, access: "read" })).toMatchObject({ ok: false, reason: expect.stringContaining("inner") });
    expect(await gate.verify({ presenter: LIT, bagUrl: bagUri("garden"), access: "read" })).toMatchObject({ ok: false, reason: expect.stringContaining("inner") });
  });

  test("RED: the act-named ask clears an edit act for a lit face and refuses a shape act by kahu-reach", async () => {
    const gate = withKahuReach(inner, await strangerHand("joined-without-admission"), { householdFace: lit });
    await expect(gate.kahuReach!(REFEREE, "INGEST", LIT)).resolves.toBeUndefined();
    await expect(gate.kahuReach!(BAG_IDS.lararium, "INGEST", LIT)).rejects.toMatchObject({ reason: "canon-rests-in-git" });
    await expect(gate.kahuReach!(REFEREE, "MOVE", LIT)).resolves.toBeUndefined();
    await expect(gate.kahuReach!(BAG_IDS.lararium, "MOVE", LIT)).rejects.toMatchObject({ reason: "canon-rests-in-git" });
    await expect(gate.kahuReach!(BAG_IDS.lararium, "DROP", LIT)).rejects.toMatchObject({ reason: "kahu-reach" });
  });

  test("CONTROL: a presenter never lit meets the Kahu predicate; a user bag reaches the inner verifier", async () => {
    const gate = withKahuReach(inner, await strangerHand("joined-without-admission"), { householdFace: lit });
    expect(await gate.verify({ presenter: "did:key:far", bagUrl: BAG_IDS.lararium, access: "admin" })).toMatchObject({ ok: false, reason: expect.stringContaining("kahu-reach") });
    await expect(gate.kahuReach!(BAG_IDS.lararium, "INGEST", "did:key:far")).rejects.toMatchObject({ reason: "kahu-reach" });
    expect(await gate.verify({ presenter: LIT, bagUrl: bagUri("garden"), access: "admin" })).toMatchObject({ ok: false, reason: expect.stringContaining("inner") });
  });
});
