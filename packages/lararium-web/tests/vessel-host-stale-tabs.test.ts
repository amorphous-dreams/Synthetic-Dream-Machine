/**
 * vessel-host-stale-tabs — A TAB WHOSE FACE LEFT THE WORN SEAT HEARS SO (lar:///ha.ka.ba/lares/api/pono/session-contract#/rulings).
 *
 *   SB0 RED the protocol's table carries `unworn` on a status, as an optional field.
 *
 * The vessel the host lights stands in for the real one: each vessel it opens lights its own sibling set, one provider at a time.
 */
import { describe, expect, test } from "vitest";
import { VESSEL_PROTOCOL_TABLE } from "../src/vessel-protocol.js";

describe("the status says a tab's face stands unworn", () => {
  test("SB0 RED the table carries the optional field", () => {
    expect((VESSEL_PROTOCOL_TABLE.records.VesselStatus as Record<string, number>)["unworn"]).toBe(0);
  });
});
