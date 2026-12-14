/**
 * living-lanes — a landed lane's stream stops being a root (lar:///ha.ka.ba/memory/work/residue-pass). RED-FIRST: written
 * before the operator. A stream head stays a root while its lane lives (an open seat, or no landed `lane-head/<lane>` fact) and
 * leaves the root once the lane-head reads landed and its seat stands closed.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/working-memory-stage
 */
import { describe, expect, test, beforeAll } from "vitest";
import { laneHeadsNamed, laneLanded, laneLives, livingLanesOf } from "../src/living-lanes.js";
import { FACE_PROFILE } from "../src/memory-profile.js";
import { bootTestWiki, wikiSkip, skipNote } from "./test-wiki.js";
import type { TW5Engine } from "../src/tw5-vm.js";

const M = "lar:///ha.ka.ba/memory/";
const SHA = "0123456789abcdef0123456789abcdef01234567";
const head = (lane: string, ancestry = "in-develop") => ({ title: `${M}lane-head/${lane}`, about: `spirit/${lane}@${SHA}`, ancestry });
const seat = (lane: string, n: number, status: string) => ({ title: `${M}seat/${lane}/${n}`, tags: "seat", stream: lane, status });
/** An entry on the lane's one stream (`stream/<lane>-<h8>-<slug>`): a stream names its Spirit's pet, never `#<n>`. */
const entry = (lane: string, slug: string, extra: Record<string, string> = {}) => ({ title: `${M}stream/${lane}-aaaaaaaa-${slug}`, stream: lane, note: slug, text: "", ...extra });

describe("the pure law", () => {
  const records = (list: Array<Record<string, string>>) => (title: string) => list.find((r) => r["title"] === title);
  const titles = (list: Array<Record<string, string>>) => (prefix: string) => list.map((r) => r["title"]!).filter((t) => t.startsWith(prefix));
  const world = (list: Array<Record<string, string>>) => ({ get: records(list), titles: titles(list) });

  test("RED 1: no lane-head fact keeps the lane living; an ahead head too", () => {
    expect(laneLives(world([seat("a", 1, "revoked")]), "a")).toBe(true);
    expect(laneLives(world([head("a", "ahead"), seat("a", 1, "revoked")]), "a")).toBe(true);
  });
  test("an arm's bench crest reads landed for its own lane alone, and its arms ride beside the about", () => {
    const crest = { ancestry: "in-develop", about: `bench/a/a.crosses.east@${SHA}`, arms: `bench/a/a.crosses.east@${SHA} bench/a/a.holds.west@${SHA.replace("0", "f")}` };
    expect(laneLanded(crest, "a")).toBe(true);
    expect(laneLanded(crest, "b")).toBe(false);
    expect(laneLanded({ ...crest, ancestry: "ahead" }, "a")).toBe(false);
    expect(laneLanded({ ...crest, about: `bench/a@${SHA}` }, "a")).toBe(false);
    expect(laneHeadsNamed(crest)).toHaveLength(3);
    expect(laneHeadsNamed(undefined)).toEqual([]);
  });
  test("RED 2: a landed head with an open seat keeps the lane living", () => {
    expect(laneLives(world([head("a"), seat("a", 1, "revoked"), seat("a", 2, "live")]), "a")).toBe(true);
  });
  test("RED 3: a landed head, every seat revoked, ends the lane", () => {
    expect(laneLives(world([head("a"), seat("a", 1, "revoked"), seat("a", 2, "revoked")]), "a")).toBe(false);
  });
  test("RED 4: a landed head with no seat mirror at all reads ended (a lane seated before the card wrote mirrors)", () => {
    expect(laneLives(world([head("a")]), "a")).toBe(false);
  });
  test("RED 4b: a head stated from develop's landing record (develop@sha) reads landed", () => {
    expect(laneLives(world([{ ...head("a"), about: `develop@${SHA}` }, seat("a", 1, "revoked")]), "a")).toBe(false);
    expect(laneLives(world([{ ...head("a"), about: `develop@${SHA}` }, seat("a", 1, "live")]), "a")).toBe(true);
  });
  test("RED 5: a head naming another lane's branch or a malformed sha never reads landed", () => {
    expect(laneLives(world([{ ...head("a"), about: `spirit/b@${SHA}` }, seat("a", 1, "revoked")]), "a")).toBe(true);
  });
  test("RED 6: livingLanesOf keeps each title whose stream's lane lives; a title with no stream stays", () => {
    const w = world([head("a"), seat("a", 1, "revoked"), seat("b", 1, "live")]);
    const fields: Record<string, Record<string, string>> = { x: { stream: "a" }, y: { stream: "b" }, z: { stream: "c" }, q: {} };
    expect(livingLanesOf(["x", "y", "z", "q"], (t) => fields[t], w)).toEqual(["y", "z", "q"]);
  });
});

describe.skipIf(wikiSkip)(`[lares.living-lanes[]] in a booted house wiki${skipNote}`, () => {
  let e: TW5Engine;
  beforeAll(async () => {
    e = await bootTestWiki({ tiddlers: [
      head("landed"), seat("landed", 1, "revoked"), entry("landed", "first"),
      head("open-seat"), seat("open-seat", 1, "live"), entry("open-seat", "first"),
      seat("unlanded", 1, "revoked"), entry("unlanded", "first"),
      entry("lares-alpha", "first"),
    ] });
  }, 60_000);
  test("RED 7: the operator keeps the streams of living lanes and drops a landed, closed lane's", () => {
    const got = e.wiki.filterTiddlers(`[prefix[${M}stream/]lares.living-lanes[]]`);
    expect(got.sort()).toEqual([
      `${M}stream/lares-alpha-aaaaaaaa-first`, `${M}stream/open-seat-aaaaaaaa-first`, `${M}stream/unlanded-aaaaaaaa-first`,
    ].sort());
  });
  test("RED 8: composed under heads, a landed lane's head leaves the root and the others stay", () => {
    const got = e.wiki.filterTiddlers(`[prefix[${M}stream/]lares.living-lanes[]lares.heads[]]`);
    expect(got).not.toContain(`${M}stream/landed-aaaaaaaa-first`);
    expect(got).toContain(`${M}stream/open-seat-aaaaaaaa-first`);
  });
  test("RED 9: `!` answers the dropped input", () => {
    expect(e.wiki.filterTiddlers(`[prefix[${M}stream/]!lares.living-lanes[]]`)).toEqual([`${M}stream/landed-aaaaaaaa-first`]);
  });
});

describe.skipIf(wikiSkip)(`the face profile's stream ROOT reads it${skipNote}`, () => {
  test("RED 10: pins before a lane lands hold its stream head; once landed and closed the head and root leave the pins, the others stay", async () => {
    const e = await bootTestWiki({ tiddlers: [entry("lane", "first"), { title: `${M}stream/lane`, stream: "lane", text: "" }, seat("lane", 1, "revoked"), entry("other", "first")] });
    const pins = (): string[] => e.wiki.filterTiddlers(`[lares.pins[all],[${FACE_PROFILE}]]`);
    expect(pins()).toContain(`${M}stream/lane-aaaaaaaa-first`);
    expect(pins()).toContain(`${M}stream/lane`);
    e.setTiddler(head("lane"));
    const after = pins();
    expect(after).not.toContain(`${M}stream/lane-aaaaaaaa-first`);
    expect(after).not.toContain(`${M}stream/lane`);
    expect(after).toContain(`${M}stream/other-aaaaaaaa-first`);
  }, 60_000);
});
