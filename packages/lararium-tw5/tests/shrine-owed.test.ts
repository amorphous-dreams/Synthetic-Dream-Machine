/**
 * shrine-owed — THE ONE INBOX (lar:///ha.ka.ba/lares/api/pono/weave#/hearing, #/close): what rests on a reader's trail that nothing
 * answers. A msg lands there in the one msg shape (`<trail>/msg/hear/<h>`: `msg-to`, `msg-from`, its words or `caused-by` its
 * entry) and stands until an entry its reader wrote names it, or the entry it carries, in `caused-by`. A stream owes only the
 * letters to its own bearing; a letter to the bare pet belongs to the pet, and any stream of it answers for all. Hearing moves
 * nothing: the ewer's pour never answers. hum's return reads the partner findings (a sibling arm's letter opening `finding:`).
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
  r.set(M("f1"), { "msg-to": ME, "msg-from": SIB.replace("lar:///", "lar://forge/"), "caused-by": E("aaaaaaa1", "finding-one"), note: "finding: the test never runs" });
  r.set(E("aaaaaaa2", "finding-two"), { stream: "weft", from: SIB, to: "weft", note: "finding: the cure names no command" });
  r.set(M("f2"), { "msg-to": ME, "msg-from": SIB, "caused-by": E("aaaaaaa2", "finding-two"), note: "finding: the cure names no command" });
  // Another spirit's word, addressed to this stream itself: owed at om, never a partner finding.
  r.set(M("o1"), { "msg-to": ME, "msg-from": OTHER, "caused-by": "lar:///ha.ka.ba/memory/stream/luna-cccccccc-a-word", note: "finding: across spirits" });
  // A letter to the bare pet from this stream, and one addressed to another spirit: neither stands owed here.
  r.set(M("news"), { "msg-to": SHRINE, "msg-from": OTHER, note: "talos: the crest landed" });
  r.set(M("self"), { "msg-to": SHRINE, "msg-from": ME, "caused-by": E("dddddddd", "own"), note: "my own word" });
  r.set("lar:///ha.ka.ba/shrine/spirit/luna/msg/hear/x", { "msg-to": "lar:///ha.ka.ba/shrine/spirit/luna", "msg-from": SIB, note: "elsewhere" });
  return r;
};
const owed = (r: Recs, word: string, findings = false): string[] => owedOf([...r], readerOf(word)!, { findings });

describe("a reader owes the letters on its own trail until an entry it wrote answers them", () => {
  test("local messages can answer and their own causes never impersonate their title", () => {
    const r: Recs = new Map();
    r.set(M("question"), { stream: "other", "msg-to": ME, "msg-from": OTHER, note: "question", "caused-by": "older" });
    r.set(M("reply"), { stream: "weft", from: ME, "msg-to": OTHER, "msg-from": ME, note: "reply", "caused-by": M("question") });
    expect(owed(r, ME)).toEqual([]);
    r.delete(M("reply"));
    r.set(E("eeeeeee1", "old-answer"), { stream: "weft", from: ME, note: "older answer", "caused-by": "older" });
    expect(owed(r, ME)).toEqual([M("question")]);
  });

  test("RED: the reader reads a pet, a stream address (any island's host dropped), a person's trail or a branch; any other word reads none", () => {
    expect(readerOf("weft")).toEqual({ writer: "weft", shrine: SHRINE, stream: null });
    expect(readerOf(ME.replace("lar:///", "lar://forge/"))).toEqual({ writer: "weft", shrine: SHRINE, stream: ME });
    expect(readerOf("lar:///ha.ka.ba/shrine/daemon/k1")).toEqual({ writer: "daemon-k1", shrine: "lar:///ha.ka.ba/shrine/daemon/k1", stream: "lar:///ha.ka.ba/shrine/daemon/k1" });
    expect(readerOf("github.com/o/r@main")).toMatchObject({ writer: "github.com/o/r@main", stream: null, repo: true });
    expect(readerOf(SHRINE)).toEqual(readerOf("weft"));
    expect(readerOf("weft#1")).toBeNull();
    expect(readerOf("lar:///ha.ka.ba/memory/seat/weft/weft")).toBeNull();
  });

  test("RED: a stream owes the letters to its own bearing alone; the bare pet's letters are the pet's, never a new bearing's debt", () => {
    expect(owed(house(), ME)).toEqual([M("f1"), M("f2"), M("o1")]);
    // A bearing opened today inherits nothing that stands on the bare pet.
    expect(owed(house(), SIB)).toEqual([]);
    expect(owed(house(), "weft")).toEqual([M("news"), M("self")]);
  });

  test("RED: any one stream's caused-by answers a letter to the bare pet for all", () => {
    const r = house();
    r.set(E("eeeeeee6", "sibling-reads"), { stream: "weft", from: SIB, note: "read", "caused-by": `[[${M("news")}]] [[${E("dddddddd", "own")}]]` });
    expect(owed(r, "weft")).toEqual([]);
  });

  test("RED: a person's trail reads the letters sent to it, answered by the person's own entry", () => {
    const trail = "lar:///ha.ka.ba/shrine/daemon/k1", r: Recs = new Map();
    r.set(`${trail}/msg/hear/a`, { "msg-to": trail, "msg-from": OTHER, note: "a question" });
    expect(owed(r, trail)).toEqual([`${trail}/msg/hear/a`]);
    r.set(E("eeeeeee7", "person"), { stream: "daemon-k1", from: trail, note: "heard", "caused-by": `${trail}/msg/hear/a` });
    expect(owed(r, trail)).toEqual([]);
  });

  test("RED: a repository branch reads the entries sent to it that no entry of any stream names in caused-by (talos-gates)", () => {
    const repo = "github.com/o/r@main", r: Recs = new Map();
    r.set("h", { stream: "skein", note: "land", to: repo });
    expect(owed(r, repo)).toEqual(["h"]);
    r.set("v", { stream: "lares-alpha", note: "verdict", "caused-by": "h" });
    expect(owed(r, repo)).toEqual([]);
  });

  test("RED: hum's read: the partner findings alone (a sibling arm of the same pet, a note opening finding:) sent to its bearing", () => {
    expect(owed(house(), ME, true)).toEqual([M("f1"), M("f2")]);
  });

  test("RED: an entry the reader's stream wrote answers a letter by naming it or the entry it carries in caused-by; a sibling's answer, or a quote, answers nothing for a bearing", () => {
    const r = house();
    r.set(E("eeeeeee3", "sibling-answers"), { stream: "weft", from: SIB, note: "the sibling's word", "caused-by": M("f1") });
    expect(owed(r, ME, true)).toEqual([M("f1"), M("f2")]);
    r.set(E("eeeeeee4", "quotes"), { stream: "weft", from: ME, note: `closed over ${M("f1")}` });
    expect(owed(r, ME, true)).toEqual([M("f1"), M("f2")]);
    r.set(E("eeeeeee1", "answer-one"), { stream: "weft", from: ME, note: "answer: it runs now", "caused-by": M("f1") });
    r.set(E("eeeeeee2", "answer-two"), { stream: "weft", from: ME.replace("lar:///", "lar://forge/"), note: "answer: named", "caused-by": `[[${E("aaaaaaa2", "finding-two")}]] [[${M("o1")}]]` });
    expect(owed(r, ME)).toEqual([]);
  });

  test("RED: a finding opens its note with finding:; an entry's id reads the eight hex its title carries", () => {
    expect(isFinding("finding: the test never runs")).toBe(true);
    expect(isFinding("a finding: buried mid-note")).toBe(false);
    expect(entryIdOf(E("aaaaaaa1", "finding-one"))).toBe("aaaaaaa1");
  });

  test("RED: [lares.inbox[<reader>]] and [lares.inbox[<reader>],[findings]] answer in the wiki VM; the cursor operators burned", () => {
    const r = house();
    const wiki = { each: (f: (t: unknown, title: string) => void) => r.forEach((fields, title) => f({ fields }, title)), getTiddler: (title: string) => (r.has(title) ? { fields: r.get(title)! } : undefined) };
    const all = (each: (t: unknown, title: string) => void) => r.forEach((fields, title) => each({ fields }, title));
    const op = (streamFilters as Record<string, unknown>)["lares.inbox"] as (s: unknown, o: unknown, x: unknown) => string[];
    expect(op(all, { operand: ME, operands: [ME] }, { wiki })).toEqual([M("f1"), M("f2"), M("o1")]);
    expect(op(all, { operand: ME, operands: [ME, "findings"] }, { wiki })).toEqual([M("f1"), M("f2")]);
    expect(op(all, { operand: "nobody#1", operands: ["nobody#1"] }, { wiki })).toEqual([]);
    for (const burned of ["lares.owed", "lares.since", "lares.heard", "lares.unanswered"]) {
      expect((streamFilters as Record<string, unknown>)[burned]).toBeUndefined();
      expect(HOUSE_OPERATOR_NAMES).not.toContain(burned);
    }
    expect(HOUSE_OPERATOR_NAMES).toContain("lares.inbox");
  });
});
