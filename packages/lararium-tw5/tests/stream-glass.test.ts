/**
 * stream-glass — the frontier and the stream as the house engine renders them (comms-ux-enacts landing 18): the frontier lists
 * every head, a forked stream's two included; the stream view walks each head back along `prev`, so the order reads the edges
 * and a shuffled `modified` moves nothing. `chainOf` walks flat and stops at a cycle.
 *
 * Meme: lar:///ha.ka.ba/lares/afford/engine.msg.lands
 */
import { describe, test, expect, beforeAll } from "vitest";
import { bootTestWiki, wikiSkip, skipNote } from "./test-wiki.js";
import type { TW5Engine } from "../src/tw5-vm.js";
import { STREAM_STAGE, chainOf } from "../src/stream-entries.js";

const ROOT = `${STREAM_STAGE}skein-1`;
const A = `${STREAM_STAGE}skein-1-0a0a0a0a-first`;
const B = `${STREAM_STAGE}skein-1-0b0b0b0b-second`;
const C = `${STREAM_STAGE}skein-1-0c0c0c0c-forked`;
const OTHER = `${STREAM_STAGE}braid-2-0d0d0d0d-elsewhere`;

/** A forked stream (b and c both name a as prev), its `modified` shuffled against the edges, and a second stream. */
const FIXTURE: Array<Record<string, string>> = [
  { title: ROOT, stream: "skein#1", seat: "claude-code" },
  { title: A, stream: "skein#1", note: "the first entry", modified: "20261128120000000", text: "Ink-Clerk (Lorekeeper): a span stays inline" },
  { title: B, stream: "skein#1", note: "the second entry", prev: A, re: OTHER, about: "lar:///ha.ka.ba/kahua/memory/state/course", aperture: "6/beat", "drift-ward": "a clue", modified: "20261128100000000" },
  { title: C, stream: "skein#1", note: "the forked entry", prev: A, modified: "20261128110000000" },
  { title: OTHER, stream: "braid#2", note: "an entry elsewhere", to: "skein#1" },
];

describe("chainOf walks a head back along prev", () => {
  test("flat, to the first entry; a cycle stops at the first repeat", () => {
    const prev: Record<string, string> = { c: "b", b: "a" };
    expect(chainOf("c", (t) => prev[t] ?? null)).toEqual(["c", "b", "a"]);
    const loop: Record<string, string> = { a: "b", b: "a" };
    expect(chainOf("a", (t) => loop[t] ?? null)).toEqual(["a", "b"]);
  });
});

describe.skipIf(wikiSkip)(`the frontier and the stream render in the house engine${skipNote}`, () => {
  let e: TW5Engine;
  const render = (title: string, current?: string): string =>
    e.wiki.renderTiddler("text/html", title, current === undefined ? undefined : { variables: { currentTiddler: current } });
  beforeAll(async () => { e = await bootTestWiki({ tiddlers: FIXTURE }); }, 60_000);

  test("RED: the frontier lists each head, both heads of a forked stream, each opening its stream's root", () => {
    const html = render("lar:///ha.ka.ba/lararium/tw5/stream/frontier");
    for (const note of ["the second entry", "the forked entry", "an entry elsewhere"]) expect(html).toContain(note);
    expect(html).not.toContain("the first entry");   // a has a successor: no head
    expect(html).toContain("lar-stream-head fork");
    expect(html).toContain("skein#1");
    expect(html).toContain("braid#2");
  });

  test("RED: the stream view orders by prev, never by modified, and shows note, about, re, panel and text", () => {
    const html = render("lar:///ha.ka.ba/lararium/tw5/stream/view", ROOT);
    const at = (s: string): number => html.indexOf(s);
    expect(at("the second entry")).toBeGreaterThan(-1);
    expect(at("the second entry")).toBeLessThan(at("the first entry"));   // b's modified reads earliest; prev still puts it first
    expect(at("the forked entry")).toBeGreaterThan(at("the second entry"));
    expect(html).toContain("fork: another head");
    expect(html).toContain("lar-stream-about");
    expect(html).toContain("lar-stream-re");
    expect(html).toContain("aperture=`6/beat`");
    expect(html).toContain("a span stays inline");
    expect(html).not.toContain("an entry elsewhere");   // another stream's entry stays out
  });

  test("CONTROL: the stream view renders nothing on a record that stands as no stream root", () => {
    expect(render("lar:///ha.ka.ba/lararium/tw5/stream/view", A).trim()).toBe("");
  });
});
