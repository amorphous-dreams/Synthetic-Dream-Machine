/**
 * keeper-protocol — THE KEEPER'S HELLO NAMES ITS PROTOCOL, AND THE NAME ADDRESSES A TABLE.
 *
 * The keeper wire outlives one build (a pūlama admits vessel images by digest), so the hello carries `protocol`: the content
 * address of the declared frame table (`KEEPER_PROTOCOL_TABLE`), as the vessel's hello carries `VESSEL_PROTOCOL`.
 *
 *   KP1 RED   the pinned `KEEPER_PROTOCOL` reads the table's own address. A moved table goes red here and prints the pin.
 *   KP2 RED   the address derives from the declared table alone: a removed field, one more field or one more law moves it.
 *             CONTROL: a copy and a key order move nothing.
 *   KP3 RED   a differing or absent name reads skew, naming both sides; CONTROL: this build's own name reads none.
 *   KP4       the name reads 64 hex digits: the house's one spelling of a content address, with no counter in it.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/the-worn-house#/the-pulama
 */
import { expect, test } from "vitest";
import { KEEPER_PROTOCOL, KEEPER_PROTOCOL_SKEW, KEEPER_PROTOCOL_TABLE, keeperProtocolAddressOf, keeperProtocolSkew } from "../src/keeper-wire.js";

type LooseTable = { vesselToKeeper: Record<string, Record<string, number>>; keeperToVessel: Record<string, Record<string, number>>; laws: string[] };
const moved = (change: (table: LooseTable) => void): unknown => {
  const copy = JSON.parse(JSON.stringify(KEEPER_PROTOCOL_TABLE)) as LooseTable;
  change(copy);
  return copy;
};

test("KP1 RED the pinned keeper protocol reads the declared table's own address", () => {
  const address = keeperProtocolAddressOf(KEEPER_PROTOCOL_TABLE);
  expect(KEEPER_PROTOCOL, `the frame table moved: pin KEEPER_PROTOCOL in src/keeper-wire.ts to "${address}"`).toBe(address);
});

test("KP2 RED the address derives from the declared table alone; CONTROL: a copy and a key order move nothing", () => {
  const here = keeperProtocolAddressOf(KEEPER_PROTOCOL_TABLE);
  const gone = keeperProtocolAddressOf(moved((t) => { delete t.vesselToKeeper["hello"]!["life"]; }));
  const more = keeperProtocolAddressOf(moved((t) => { t.keeperToVessel["session"]!["oneMore"] = 0; }));
  const law = keeperProtocolAddressOf(moved((t) => { t.laws.push("a meaning that changed under one shape"); }));
  expect(new Set([here, gone, more, law]).size).toBe(4);
  expect(keeperProtocolAddressOf(moved(() => undefined))).toBe(here);
  const reordered = Object.fromEntries(Object.entries(KEEPER_PROTOCOL_TABLE).reverse());
  expect(keeperProtocolAddressOf(reordered)).toBe(here);
});

test("KP3 RED a differing or absent name reads skew with both names; CONTROL: this build's own name reads none", () => {
  expect(keeperProtocolSkew(KEEPER_PROTOCOL)).toBeNull();
  const other = keeperProtocolSkew("f".repeat(64));
  expect(other?.reading).toBe(KEEPER_PROTOCOL_SKEW);
  expect(other?.why).toContain(KEEPER_PROTOCOL.slice(0, 12));
  expect(other?.why).toContain("ffffffffffff");
  expect(keeperProtocolSkew(undefined)?.why).toMatch(/names no protocol/);
});

test("KP4 the name reads 64 hex digits: a content address, no counter", () => {
  expect(KEEPER_PROTOCOL).toMatch(/^[0-9a-f]{64}$/);
});
