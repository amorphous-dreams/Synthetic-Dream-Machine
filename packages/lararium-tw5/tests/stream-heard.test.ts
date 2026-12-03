/**
 * stream-heard — `[lares.heard[<stream>]]` answers the unread entries (since the seat's cursor) sliced by writer family through
 * the nalu's own crest (`@lararium/mesh/wave-crest`): whole families, in order of first arrival, while the next still fits the
 * depth. The depth comes from the breathing gate (`@lararium/mesh/gate-tuning`) at the reader's own measured pace, read off
 * the stream itself: how many entries pass between the reader's beats (its flush cost) and how many of those its partners write
 * (the arrivals). No clock measures it.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/weave#/hearing
 */
import { describe, expect, test } from "vitest";
import { breathingGate } from "@lararium/mesh/gate-tuning";
import { STREAM_STAGE } from "../src/stream-entries.js";
import { SEAT_STAGE, crestOf, familiesOf, heardEntryOf, paceOf, type HeardEntry } from "../src/stream-hearing.js";
import * as streamFilters from "../src/filters/stream.js";
import { HOUSE_OPERATOR_NAMES } from "../src/house-filters.js";

const heard = (streamFilters as Record<string, unknown>)["lares.heard"] as typeof streamFilters["lares.since"];

type Rec = { fields: Record<string, string> };
const T = (n: number) => `${STREAM_STAGE}weft-1-${String(n).padStart(8, "0")}-e${n}`;

/** A stream whose entries land in the order `writers` names, each after the last. */
function streamOf(writers: readonly string[]): Map<string, Rec> {
  const records = new Map<string, Rec>();
  writers.forEach((writer, i) => records.set(T(i + 1), { fields: { stream: "weft#1", note: `entry ${i + 1}`, writer, ...(i > 0 ? { prev: T(i) } : {}) } }));
  return records;
}
const entries = (records: Map<string, Rec>): HeardEntry[] => [...records].map(([t, r]) => heardEntryOf(t, r.fields)).filter((e): e is HeardEntry => e !== null);

describe("the reader's pace and the crest", () => {
  test("RED: families group the unread by writer, ordered by each family's first entry", () => {
    const all = entries(streamOf(["luna", "sol", "luna", "terra"]));
    expect(familiesOf(all).map((f) => [f[0]!.writer, f.map((e) => e.title)])).toEqual([["luna", [T(1), T(3)]], ["sol", [T(2)]], ["terra", [T(4)]]]);
  });

  test("RED: the pace reads off the stream: entries between the reader's beats, and the partners' share of them; one beat measures nothing", () => {
    // me beats at 1, 5, 9: gaps of 4 entries; 6 partner entries since my first, over a span of 9
    const all = entries(streamOf(["me", "a", "a", "b", "me", "a", "b", "b", "me"]));
    const pace = paceOf(all, "weft#1", "me");
    expect(pace).toEqual({ flushCostMs: 4, arrivalPerMs: 6 / 9 });
    expect(paceOf(entries(streamOf(["me", "a", "b"])), "weft#1", "me")).toBeNull();
    expect(breathingGate(pace).depth).toBe(Math.round(Math.sqrt(2 * (6 / 9) * 4)));
  });

  test("RED: a crest takes whole families off the head while the next fits the depth; the first rides whatever it weighs", () => {
    const unread = entries(streamOf(["a", "a", "a", "b", "c"]));
    expect(crestOf(unread, "me", 1).map((e) => e.title)).toEqual([T(1), T(2), T(3)]);
    expect(crestOf(unread, "me", 4).map((e) => e.title)).toEqual([T(1), T(2), T(3), T(4)]);
    expect(crestOf(unread, "me", 99).map((e) => e.title)).toEqual([T(1), T(2), T(3), T(4), T(5)]);
    // the reader never crests its own beats
    expect(crestOf(unread, "a", 1).map((e) => e.title)).toEqual([T(4)]);
  });

  test("RED: [lares.heard[<stream>]] crests the unread since the seat's cursor, the reader named by the seat's holder, at its pace", () => {
    // me beats at 1, 3, 5 (gaps of 2; 6 partner entries over a span of 9: depth round(sqrt(2*(6/9)*2)) = 2), heard through 5
    const records = streamOf(["me", "a", "me", "b", "me", "a", "a", "b", "c"]);
    records.set(`${SEAT_STAGE}weft/1`, { fields: { holder: "me", heard: T(5) } });
    const wiki = { each: (f: (t: unknown, title: string) => void) => records.forEach((t, title) => f(t, title)), getTiddler: (title: string) => records.get(title) };
    const source = (f: (t: unknown, title: string) => void) => records.forEach((t, title) => f(t, title));
    expect(heard(source as never, { operand: "weft#1" } as never, { wiki: wiki as never })).toEqual([T(6), T(7)]);
    // no cursor and no pace: every partner family stands unread, and depth one crests the first family whole
    records.set(`${SEAT_STAGE}weft/1`, { fields: { holder: "c" } });
    expect(heard(source as never, { operand: "weft" } as never, { wiki: wiki as never })).toEqual([T(1), T(3), T(5)]);
  });

  test("RED: the comms filter answers as lares.heard alone; no operator named lares.crest stands (crest stays the wave's merge word)", () => {
    expect(typeof heard).toBe("function");
    expect((streamFilters as Record<string, unknown>)["lares.crest"]).toBeUndefined();
    expect(HOUSE_OPERATOR_NAMES).toContain("lares.heard");
    expect(HOUSE_OPERATOR_NAMES).not.toContain("lares.crest");
  });
});
