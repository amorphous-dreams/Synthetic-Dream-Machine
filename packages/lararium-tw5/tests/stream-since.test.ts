/**
 * stream-since — `[lares.since[<stream>]]` answers the entries of a stream newer than the reader's seat cursor: the `heard`
 * field on the seat record names the last entry the reader heard, and every entry its `prev` chain reaches counts as heard.
 * No count rides the read; no clock orders it.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/weave#/hearing
 */
import { describe, expect, test } from "vitest";
import { STREAM_STAGE } from "../src/stream-entries.js";
import { SEAT_STAGE, seatOfStream, sinceOf, heardEntryOf, streamOrderOf } from "../src/stream-hearing.js";
import { "lares.since" as since } from "../src/filters/stream.js";

type Rec = { fields: Record<string, string> };

/** A small wiki over a map, the shape the operators read (`each`, `getTiddler`). */
function wikiOf(records: Map<string, Rec>) {
  const wiki = { each: (f: (t: unknown, title: string) => void) => records.forEach((t, title) => f(t, title)), getTiddler: (title: string) => records.get(title) };
  const source = (f: (t: unknown, title: string) => void) => records.forEach((t, title) => f(t, title));
  return { wiki, source };
}

const E = (n: string) => `${STREAM_STAGE}weft-1-0000000${n}-beat-${n}`;

function stream(): Map<string, Rec> {
  const records = new Map<string, Rec>();
  records.set(`${STREAM_STAGE}weft-1`, { fields: { stream: "weft#1" } });
  let prev: string | null = null;
  for (const n of ["1", "2", "3", "4", "5"]) {
    records.set(E(n), { fields: { stream: "weft#1", note: `beat ${n}`, ...(prev ? { prev } : {}) } });
    prev = E(n);
  }
  records.set(`${STREAM_STAGE}warp-1-0000000a-elsewhere`, { fields: { stream: "warp#1", note: "another stream" } });
  return records;
}

describe("the seat cursor", () => {
  test("RED: a stream names its seat at the memory stage's seat class; a bare pet names the weave's first instance", () => {
    expect(seatOfStream("weft#1")).toBe(`${SEAT_STAGE}weft/1`);
    expect(seatOfStream("weft")).toBe(`${SEAT_STAGE}weft/1`);
    expect(seatOfStream("Not A Stream")).toBeNull();
  });

  test("RED: a stream orders by its prev chain, never by title or clock", () => {
    const records = stream();
    // a title sorting first that stands last in the chain
    records.set(`${STREAM_STAGE}weft-1-00000000-late`, { fields: { stream: "weft#1", note: "late", prev: E("5") } });
    const all = [...records].map(([t, r]) => heardEntryOf(t, r.fields)).filter((e) => e !== null);
    expect(streamOrderOf(all, "weft#1").map((e) => e.title)).toEqual([E("1"), E("2"), E("3"), E("4"), E("5"), `${STREAM_STAGE}weft-1-00000000-late`]);
  });

  test("RED: since answers the entries past the cursor, in chain order; no cursor answers the whole stream", () => {
    const all = [...stream()].map(([t, r]) => heardEntryOf(t, r.fields)).filter((e) => e !== null);
    expect(sinceOf(all, "weft#1", E("3")).map((e) => e.title)).toEqual([E("4"), E("5")]);
    expect(sinceOf(all, "weft#1", null).map((e) => e.title)).toEqual([E("1"), E("2"), E("3"), E("4"), E("5")]);
    expect(sinceOf(all, "weft#1", E("5"))).toEqual([]);
    // a cursor naming no entry of the stream hears nothing yet: the whole stream reads unread
    expect(sinceOf(all, "weft#1", "lar:///gone").map((e) => e.title)).toHaveLength(5);
  });

  test("RED: [lares.since[<stream>]] reads the cursor off the seat's heard field; a second operand names another seat", () => {
    const records = stream();
    records.set(`${SEAT_STAGE}weft/1`, { fields: { heard: E("2") } });
    records.set(`${SEAT_STAGE}reed/1`, { fields: { heard: E("4") } });
    const { wiki, source } = wikiOf(records);
    expect(since(source as never, { operand: "weft#1" } as never, { wiki: wiki as never })).toEqual([E("3"), E("4"), E("5")]);
    expect(since(source as never, { operand: "weft", operands: ["weft", "reed#1"] } as never, { wiki: wiki as never })).toEqual([E("5")]);
    expect(since(source as never, { operand: "weft#1", operands: ["weft#1", `${SEAT_STAGE}reed/1`] } as never, { wiki: wiki as never })).toEqual([E("5")]);
    expect(since(source as never, { operand: "" } as never, { wiki: wiki as never })).toEqual([]);
  });
});
