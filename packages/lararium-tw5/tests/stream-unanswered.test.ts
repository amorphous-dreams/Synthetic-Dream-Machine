/**
 * stream-unanswered — a stream's close answers its partners first (lar:///ha.ka.ba/lares/api/pono/weave#/close): a partner's
 * finding (a note opening `finding:`) since the closer's cursor stands unanswered until an entry the closer writes names it in
 * `re` or quotes its id (the eight hex of its title) or its title. `[lares.unanswered[<stream>]]` answers those findings.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/weave#/close
 */
import { describe, expect, test } from "vitest";
import { STREAM_STAGE } from "../src/stream-entries.js";
import { SEAT_STAGE, entryIdOf, heardEntryOf, isFinding, unansweredOf, type HeardEntry } from "../src/stream-hearing.js";
import { "lares.unanswered" as unanswered } from "../src/filters/stream.js";

type Rec = { fields: Record<string, string> };
const T = (h8: string, slug: string) => `${STREAM_STAGE}weft-1-${h8}-${slug}`;
const F1 = T("aaaaaaa1", "finding-one");
const F2 = T("aaaaaaa2", "finding-two");
const F3 = T("aaaaaaa3", "finding-three");
const MINE = T("bbbbbbb1", "finding-of-my-own");

function streamOf(rows: ReadonlyArray<[title: string, writer: string, note: string, re?: string]>): Map<string, Rec> {
  const records = new Map<string, Rec>();
  rows.forEach(([title, writer, note, re], i) => records.set(title, { fields: { stream: "weft#1", note, writer, ...(re ? { re } : {}), ...(i > 0 ? { prev: rows[i - 1]![0] } : {}) } }));
  return records;
}
const entries = (records: Map<string, Rec>): HeardEntry[] => [...records].map(([t, r]) => heardEntryOf(t, r.fields)).filter((e): e is HeardEntry => e !== null);

describe("a close answers its partners' findings first", () => {
  test("RED: a finding opens its note with finding:; its id reads the eight hex its title carries", () => {
    expect(isFinding("finding: the test never runs")).toBe(true);
    expect(isFinding("  Finding: case reads alike")).toBe(true);
    expect(isFinding("a finding: buried mid-note")).toBe(false);
    expect(entryIdOf(F1)).toBe("aaaaaaa1");
    expect(entryIdOf("lar:///elsewhere")).toBeNull();
  });

  test("RED: a partner finding since the cursor stands until the closer names it in re or quotes its id or title; the closer's own findings never bind it", () => {
    const records = streamOf([
      [T("00000001", "start"), "me", "claims: the work"],
      [F1, "luna", "finding: one"],
      [F2, "luna", "finding: two"],
      [F3, "luna", "finding: three"],
      [MINE, "me", "finding: a note of my own"],
      [T("00000002", "answer-one"), "me", "answer: holds", F1],
      [T("00000003", "answer-two"), "me", "aaaaaaa2 answered: cured in the next commit"],
      [T("00000004", "partner-quotes"), "luna", `re ${F3}: a partner naming it answers nothing for the closer`],
    ]);
    expect(unansweredOf(entries(records), "weft#1", null, "me").map((e) => e.title)).toEqual([F3]);
    // a quote of the whole title answers too
    records.set(T("00000005", "answer-three"), { fields: { stream: "weft#1", writer: "me", note: `closed over ${F3}: moot`, prev: T("00000004", "partner-quotes") } });
    expect(unansweredOf(entries(records), "weft#1", null, "me")).toEqual([]);
  });

  test("RED: a finding stays owed after any beat moves the shared cursor past it; [lares.unanswered[<stream>]] reads the closer as the seat's holder", () => {
    const records = streamOf([
      [F1, "luna", "finding: before the cursor"],
      [T("00000001", "beat"), "me", "a beat that moved the cursor and answered nothing"],
      [F2, "luna", "finding: after the cursor"],
    ]);
    records.set(`${SEAT_STAGE}weft/1`, { fields: { holder: "me", heard: T("00000001", "beat") } });
    const wiki = { each: (f: (t: unknown, title: string) => void) => records.forEach((t, title) => f(t, title)), getTiddler: (title: string) => records.get(title) };
    const source = (f: (t: unknown, title: string) => void) => records.forEach((t, title) => f(t, title));
    expect(unanswered(source as never, { operand: "weft" } as never, { wiki: wiki as never })).toEqual([F1, F2]);
    expect(unanswered(source as never, { operand: "weft#1", operands: ["weft#1", "nobody#1"] } as never, { wiki: wiki as never })).toEqual([F1, F2]);
  });

  test("RED: a third operand names the closing stream, so a reader sharing the seat never owes its own findings and owes the writer's", () => {
    const records = streamOf([
      [F1, "luna", "finding: the reader's own"],
      [MINE, "me", "finding: the writer's, owed by the reader"],
    ]);
    records.set(`${SEAT_STAGE}weft/1`, { fields: { holder: "me" } });
    const wiki = { each: (f: (t: unknown, title: string) => void) => records.forEach((t, title) => f(t, title)), getTiddler: (title: string) => records.get(title) };
    const source = (f: (t: unknown, title: string) => void) => records.forEach((t, title) => f(t, title));
    expect(unanswered(source as never, { operand: "weft#1", operands: ["weft#1", `${SEAT_STAGE}weft/1`, "luna"] } as never, { wiki: wiki as never })).toEqual([MINE]);
    expect(unanswered(source as never, { operand: "weft#1", operands: ["weft#1", `${SEAT_STAGE}weft/1`] } as never, { wiki: wiki as never })).toEqual([F1]);
  });
});
