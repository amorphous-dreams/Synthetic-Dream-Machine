/**
 * shrine-owed — WHAT A STREAM OWES, READ OFF THE SHRINE (lar:///ha.ka.ba/lares/api/pono/weave#/hearing, #/close). A msg lands in
 * the addressee's shrine (`<shrine>/msg/hear/<h>`: `msg-to`, `msg-from`, `caused-by` its entry, its note) and the ewer pours it;
 * it stands owed to a reader until an entry the reader's stream wrote (its `from`) names it, or the entry it carries, in
 * `caused-by`. Hearing it moves nothing: the ewer's pour never answers. om reads every msg owed; hum's return reads the partner
 * findings owed (a msg from a sibling arm of the same pet whose note opens `finding:`). No writer, no seat cursor.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/weave
 */
import { describe, expect, test } from "vitest";
import { STREAM_STAGE } from "../src/msg-log.js";
import { entryIdOf, isFinding, owedOf, readerOf } from "../src/shrine-hearing.js";
import * as streamFilters from "../src/filters/stream.js";
import { HOUSE_OPERATOR_NAMES } from "../src/house-filters.js";

const SHRINE = "lar:///ha.ka.ba/shrine/spirit/weft";
const ME = `${SHRINE}/clerk.reads.record`;
const SIB = `${SHRINE}/wisp.maps.path`;
const OTHER = "lar:///ha.ka.ba/shrine/spirit/luna/ferry.crosses.bank";
const E = (h8: string, slug: string) => `${STREAM_STAGE}weft-${h8}-${slug}`;
const M = (n: string) => `${SHRINE}/msg/hear/${n}`;

type Recs = Map<string, Record<string, string>>;
const house = (): Recs => {
  const r: Recs = new Map();
  // A sibling's finding: its entry, and the msg the wire landed in the shrine (on the forge island, so its address carries the host).
  r.set(E("aaaaaaa1", "finding-one"), { stream: "weft", from: SIB, to: "weft", note: "finding: the test never runs" });
  r.set(M("f1"), { "msg-to": SHRINE, "msg-from": SIB.replace("lar:///", "lar://forge/"), "caused-by": E("aaaaaaa1", "finding-one"), note: "finding: the test never runs" });
  r.set(E("aaaaaaa2", "finding-two"), { stream: "weft", from: SIB, to: "weft", note: "finding: the cure names no command" });
  r.set(M("f2"), { "msg-to": SHRINE, "msg-from": SIB, "caused-by": E("aaaaaaa2", "finding-two"), note: "finding: the cure names no command" });
  // Another spirit's word, addressed to this stream itself: owed at om, never a partner finding.
  r.set(M("o1"), { "msg-to": ME, "msg-from": OTHER, "caused-by": "lar:///ha.ka.ba/memory/stream/luna-cccccccc-a-word", note: "finding: across spirits" });
  // A msg this stream sent itself, and one addressed to another spirit: neither stands owed here.
  r.set(M("self"), { "msg-to": SHRINE, "msg-from": ME, "caused-by": E("dddddddd", "own"), note: "my own word" });
  r.set("lar:///ha.ka.ba/shrine/spirit/luna/msg/hear/x", { "msg-to": "lar:///ha.ka.ba/shrine/spirit/luna", "msg-from": SIB, note: "elsewhere" });
  return r;
};
const owed = (r: Recs, word: string, findings = false): string[] => owedOf([...r], readerOf(word)!, { findings });

describe("a stream owes the msgs its shrine holds until an entry it wrote answers them", () => {
  test("local messages can answer and their own causes never impersonate their title", () => {
    const r: Recs = new Map();
    r.set(M("question"), { stream: "other", "msg-to": SHRINE, "msg-from": OTHER, note: "question", "caused-by": "older" });
    r.set(M("reply"), { stream: "weft", from: ME, "msg-to": OTHER, "msg-from": ME, note: "reply", "caused-by": M("question") });
    expect(owed(r, ME)).toEqual([]);
    r.delete(M("reply"));
    r.set(E("eeeeeee1", "old-answer"), { stream: "weft", from: ME, note: "older answer", "caused-by": "older" });
    expect(owed(r, ME)).toEqual([M("question")]);
  });
  test("RED: the reader reads a pet or a stream address (any island's host dropped); any other word reads none", () => {
    expect(readerOf("weft")).toEqual({ pet: "weft", shrine: SHRINE, stream: null });
    expect(readerOf(ME.replace("lar:///", "lar://forge/"))).toEqual({ pet: "weft", shrine: SHRINE, stream: ME });
    expect(readerOf("weft#1")).toBeNull();
    expect(readerOf("lar:///ha.ka.ba/memory/seat/weft/weft")).toBeNull();
  });

  test("RED: om's read: every msg addressed to the stream or its shrine from anyone but the stream itself, title order", () => {
    expect(owed(house(), ME)).toEqual([M("f1"), M("f2"), M("o1")]);
    // A familiar reads as the pet: its shrine's msgs, the stream address of an arm never its own.
    expect(owed(house(), "weft")).toEqual([M("f1"), M("f2"), M("self")]);
  });

  test("RED: hum's read: the partner findings alone (a sibling arm of the same pet, a note opening finding:)", () => {
    expect(owed(house(), ME, true)).toEqual([M("f1"), M("f2")]);
  });

  test("RED: an entry the reader's stream wrote answers a msg by naming it or the entry it carries in caused-by; a sibling's answer, or a quote, answers nothing", () => {
    const r = house();
    r.set(E("eeeeeee1", "answer-one"), { stream: "weft", from: ME, note: "answer: it runs now", "caused-by": M("f1") });
    r.set(E("eeeeeee2", "answer-two"), { stream: "weft", from: ME.replace("lar:///", "lar://forge/"), note: "answer: named", "caused-by": `[[${E("aaaaaaa2", "finding-two")}]] [[${M("o1")}]]` });
    r.set(E("eeeeeee3", "sibling-answers"), { stream: "weft", from: SIB, note: "the sibling's word", "caused-by": M("f1") });
    expect(owed(r, ME, true)).toEqual([]);
    expect(owed(r, ME)).toEqual([]);
    // The sibling's own read: the msg the clerk's stream left in the shrine stands owed to it; a quote of its title answers nothing.
    r.set(E("eeeeeee4", "quotes"), { stream: "weft", from: SIB, note: `closed over ${M("self")}` });
    expect(owed(r, SIB)).toEqual([M("self")]);
    r.set(E("eeeeeee5", "answers-self"), { stream: "weft", from: SIB, note: "heard", "caused-by": E("dddddddd", "own") });
    expect(owed(r, SIB)).toEqual([]);
  });

  test("RED: a finding opens its note with finding:; an entry's id reads the eight hex its title carries", () => {
    expect(isFinding("finding: the test never runs")).toBe(true);
    expect(isFinding("a finding: buried mid-note")).toBe(false);
    expect(entryIdOf(E("aaaaaaa1", "finding-one"))).toBe("aaaaaaa1");
  });

  test("RED: [lares.owed[<reader>]] and [lares.owed[<reader>],[findings]] answer in the wiki VM; the cursor operators burned", () => {
    const r = house();
    const wiki = { each: (f: (t: unknown, title: string) => void) => r.forEach((fields, title) => f({ fields }, title)), getTiddler: (title: string) => (r.has(title) ? { fields: r.get(title)! } : undefined) };
    const all = (each: (t: unknown, title: string) => void) => r.forEach((fields, title) => each({ fields }, title));
    const op = (streamFilters as Record<string, unknown>)["lares.owed"] as (s: unknown, o: unknown, x: unknown) => string[];
    expect(op(all, { operand: ME, operands: [ME] }, { wiki })).toEqual([M("f1"), M("f2"), M("o1")]);
    expect(op(all, { operand: ME, operands: [ME, "findings"] }, { wiki })).toEqual([M("f1"), M("f2")]);
    expect(op(all, { operand: "nobody#1", operands: ["nobody#1"] }, { wiki })).toEqual([]);
    for (const burned of ["lares.since", "lares.heard", "lares.unanswered"]) {
      expect((streamFilters as Record<string, unknown>)[burned]).toBeUndefined();
      expect(HOUSE_OPERATOR_NAMES).not.toContain(burned);
    }
    expect(HOUSE_OPERATOR_NAMES).toContain("lares.owed");
  });
});
