/**
 * household-edits-canon.test — EDIT PARTS FROM PUBLISH (operator ruling 2026-12-03, work/edit-not-publish).
 *
 * The household realm (the local operator's one human and many faces, each a member by founding) holds the edit cap on every
 * house canon bag, noosphere-boot's included; the Kahu keeps shape (a new bag, a removed bag) and the publish cut. So the one
 * write gate (`requireKahuReach`) clears an edit act for a household face standing outside the cabal, on a household seat and a
 * shared tier alike, and still refuses that face a shape act by the Kahu predicate.
 *
 * CONTROLS: a stranger (no household mark) still refuses an edit; a Kahu hand still clears a shape act.
 */
import { describe, test, expect } from "vitest";
import { bagUri } from "../src/lar-uris.js";
import { editsCanon, houseCanonSlugsSeated, requireKahuReach, seatHouseCanon } from "../src/kahu-canon-reach.js";
import { householdHand, kahuHand, strangerHand } from "./kahu-reach-fixture.js";

const LARES = bagUri("lares");
const EDITS = ["INGEST", "MOVE", "ADD", "COPY", "CLEAR", "tiddler put", "tiddler delete", "draft", "port write"];
const SHAPES = ["CREATE", "DROP"];

describe("the household realm edits canon; the Kahu shapes it (work/edit-not-publish)", () => {
  const seated = houseCanonSlugsSeated();

  test("RED: edit acts name themselves apart from shape acts", () => {
    for (const act of EDITS) expect(editsCanon(act), act).toBe(true);
    for (const act of SHAPES) expect(editsCanon(act), act).toBe(false);
    expect(editsCanon("drop")).toBe(false);
    // Publication cuts what leaves the household, so an offer's promotion reads as publish, never edit.
    for (const act of ["PUBLISH", "FLOOR CUT", "CAS CUT", "CID SIGN", "DREAMNET RELAY", "offer promote"]) expect(editsCanon(act), act).toBe(false);
  });

  test.each([true, false])("RED: a household face outside the cabal edits house canon (household seat %s)", async (household) => {
    try {
      seatHouseCanon([...seated, "lares", "sdm"], { household });
      const hand = await householdHand();
      for (const act of EDITS) await expect(requireKahuReach(LARES, hand, act), act).resolves.toBeUndefined();
      await expect(requireKahuReach(bagUri("sdm"), hand, "INGEST")).resolves.toBeUndefined();
    } finally { seatHouseCanon(seated); }
  });

  test("RED: a household face still refuses a shape act by the Kahu predicate", async () => {
    const hand = await householdHand();
    for (const act of SHAPES) await expect(requireKahuReach(LARES, hand, act), act).rejects.toMatchObject({ reason: "kahu-reach" });
  });

  test("CONTROL: a stranger refuses an edit; a Kahu hand clears a shape act", async () => {
    await expect(requireKahuReach(LARES, await strangerHand("joined-without-admission"), "tiddler put")).rejects.toMatchObject({ reason: "kahu-reach" });
    await expect(requireKahuReach(LARES, await kahuHand(), "DROP")).resolves.toBeUndefined();
  });

  test("RED: canon-flows' bridge burns: a stranger's INGEST on a household seat refuses by kahu-reach; the household cap carries the wave", async () => {
    try {
      seatHouseCanon([...seated, "lares"], { household: true });
      await expect(requireKahuReach(LARES, await strangerHand("joined-without-admission"), "INGEST")).rejects.toMatchObject({ reason: "kahu-reach" });
      await expect(requireKahuReach(LARES, undefined, "INGEST")).rejects.toMatchObject({ reason: "kahu-reach" });
      await expect(requireKahuReach(LARES, await householdHand(), "INGEST")).resolves.toBeUndefined();
    } finally { seatHouseCanon(seated); }
  });

  test("a seat wearing a household face edits canon and never publishes or shapes it", async () => {
    // SEAT EDITS ALL THE WAY (operator ruling 2026-12-03): the household's cap carries a seat's put, delete, INGEST and draft;
    // the floor cut, the CID signing, the DreamNet relay and a new or removed bag stay the Kahu's.
    const hand = await householdHand();
    for (const act of ["tiddler put", "tiddler delete", "INGEST", "draft", "lay"]) await expect(requireKahuReach(LARES, hand, act, "seat"), act).resolves.toBeUndefined();
    for (const act of ["PUBLISH", "FLOOR CUT", "CAS CUT", "CID SIGN", "DREAMNET RELAY", "offer promote", "CREATE", "DROP"]) {
      await expect(requireKahuReach(LARES, hand, act, "seat"), act).rejects.toMatchObject({ reason: "seat-canon-reach", message: expect.stringContaining("the AI seat never publishes house canon") });
    }
  });

  test("CONTROL: a seat on a hand that names no household refuses a put into canon", async () => {
    await expect(requireKahuReach(LARES, await strangerHand("joined-without-admission"), "tiddler put", "seat")).rejects.toMatchObject({ reason: "seat-canon-reach" });
  });
});
