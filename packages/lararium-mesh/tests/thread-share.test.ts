/** thread-share: each job's share of a thread, read off a clock the test turns by hand. */
import { afterEach, expect, test } from "vitest";
import { holding, makeThreadShare, nameWikiWork, seatThreadShare } from "../src/thread-share.js";

let unseat = (): void => {};
afterEach(() => unseat());

function seated(strideMs: number, holdMs = 1e9) {
  let at = 0;
  const lines: string[] = [];
  unseat = seatThreadShare(makeThreadShare({ log: (l) => lines.push(l), strideMs, holdMs, gapMs: 1e9, clock: () => at, worked: () => at }));
  return { lines, work: (ms: number) => { at += ms; } };
}

test("a reading bills the outermost job whole, each name its own time, and unwrapped work before the call that followed", () => {
  const { lines, work } = seated(10_000);
  work(3_000);
  holding("ask", () => { work(2_000); holding("read", () => work(5_000)); });
  expect(lines).toEqual([
    "this thread worked 10s. Jobs: 7.0s in 1 by ask ; 3.0s in 1 by before ask",
    "the same 10s by each name's own time: 5.0s in 1 by read ; 3.0s in 1 by before ask ; 2.0s in 1 by ask",
  ]);
});

test("one long hold names itself at once, and a job that throws still gets its bill", () => {
  const { lines, work } = seated(1e9, 2_000);
  expect(() => holding("breaks", () => { work(2_500); throw new Error("kept"); })).toThrow("kept");
  expect(lines).toEqual(["one job held this thread 2.5s: breaks"]);
});

test("a wiki's hearers and filters name themselves, and a view over it keeps its own `this`", () => {
  const { lines, work } = seated(1e9, 1_000);
  const wiki = { tag: "whole", eventListeners: { change: [() => work(1_000)] },
    dispatchEvent(_type: string, ..._args: unknown[]) { /* the stock loop, replaced */ },
    filterTiddlers(this: { tag: string }, filter: string) { work(1_500); return [this.tag, filter]; } };
  nameWikiWork(wiki);
  wiki.dispatchEvent("change", {});
  expect(Object.assign(Object.create(wiki) as typeof wiki, { tag: "view" }).filterTiddlers("[tag[x]]")).toEqual(["view", "[tag[x]]"]);
  expect(lines).toHaveLength(2);
  expect(lines[0]).toMatch(/1\.0s: wiki \d+ hears change: \(\) => work\(1/);
  expect(lines[1]).toMatch(/1\.5s: wiki \d+ filter \[tag\[x\]\]$/);
});

test("work no seam wrapped takes the name of the call that came next, and of who called it", () => {
  let at = 0;
  const lines: string[] = [];
  unseat = seatThreadShare(makeThreadShare({ log: (l) => lines.push(l), strideMs: 9_000, clock: () => at, worked: () => at }));
  function sweepsUnseen(): void { at += 9_000; holding("read", () => { at += 10; }); }
  sweepsUnseen();
  expect(lines[0]).toMatch(/^unnamed work held this thread 9\.0s, before read < sweepsUnseen /);
  expect(lines[1]).toMatch(/^this thread worked 9s\. Jobs: 9\.0s in 1 by before read < sweepsUnseen /);
});

test("a named walk still offers the engine's index lookups, so a filter never walks every page for a tag", () => {
  seated(1e9);
  const byTag = (tag: string): string[] => [`tagged ${tag}`];
  const wiki = { dispatchEvent: () => {}, filterTiddlers: () => [], each: Object.assign(() => {}, { byTag }) };
  nameWikiWork(wiki);
  expect(wiki.each.byTag("x")).toEqual(["tagged x"]);
});
