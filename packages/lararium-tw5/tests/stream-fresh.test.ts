/**
 * stream-fresh — the sibling entries one instance reads on its Spirit's stream: every entry another writer wrote, in chain order,
 * its own beats left out. No per-instance cursor stands: the presence record (and its `weave-heard` ledger) burned whole
 * (lar:///ha.ka.ba/memory/rulings/the-shrine-carries-the-lifecycle), so the reader takes the tail it asks for.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/weave#/hearing
 */
import { describe, expect, test } from "vitest";
import { STREAM_STAGE } from "../src/stream-entries.js";
import * as Hearing from "../src/stream-hearing.js";
import { freshOf, sessionWriterOf, heardEntryOf } from "../src/stream-hearing.js";
import * as Filters from "../src/filters/stream.js";

type Rec = { fields: Record<string, string> };
const E = (n: string) => `${STREAM_STAGE}weave-0000000${n}-beat-${n}`;

function stream(): Map<string, Rec> {
  const records = new Map<string, Rec>();
  const writers: Record<string, string> = { "1": "weave:s-a", "2": "weave:s-b", "3": "weave:s-a", "4": "weave:s-c" };
  let prev: string | null = null;
  for (const n of ["1", "2", "3", "4"]) {
    records.set(E(n), { fields: { stream: "weave", note: `beat ${n}`, writer: writers[n]!, ...(prev ? { prev } : {}) } });
    prev = E(n);
  }
  return records;
}

describe("the sibling entries", () => {
  test("fresh answers the entries another writer wrote, in chain order", () => {
    const all = [...stream()].map(([t, r]) => heardEntryOf(t, r.fields)).filter((e) => e !== null);
    expect(sessionWriterOf("weave", "s-a")).toBe("weave:s-a");
    expect(freshOf(all, "weave", "weave:s-a").map((e) => e.title)).toEqual([E("2"), E("4")]);
    expect(freshOf(all, "weave", null).map((e) => e.title)).toEqual([E("1"), E("2"), E("3"), E("4")]);
  });

  test("the per-instance ledger and its filter burn with the presence record", () => {
    const h = Hearing as unknown as Record<string, unknown>;
    for (const burned of ["WEAVE_HEARD_FIELD", "WEAVE_HEARD_CAP", "heardLedgerOf", "heardCursorOf", "heardLedgerMove", "movesForward"]) expect(h[burned]).toBeUndefined();
    expect((Filters as unknown as Record<string, unknown>)["lares.fresh"]).toBeUndefined();
  });
});
