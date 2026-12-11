/**
 * memory-witness — the stage's structural witness (working-memory-stage#/doors, the Witness entry; wave memory-stage-profile-roots):
 * a faulted profile, an inventory gap, an invalid or contested kind, unclassified records and a forked stream each answer one entry
 * naming its cure; a whole structure answers nothing. RED-FIRST: written before the fold, by memory-stage#6.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/working-memory-stage
 */
import { describe, expect, test, beforeAll } from "vitest";
import { MEMORY_SCHEMA } from "../src/memory-profile.js";
import { bootTestWiki, wikiSkip, skipNote } from "./test-wiki.js";
import type { TW5Engine } from "../src/tw5-vm.js";

const M = "lar:///ha.ka.ba/memory/";
const PROFILE = "lar:///test/memory-stage/profile";
const FIELDS: Record<string, string> = {
  "memory-profile": "test", version: "1", wiki: "test", kinds: "holding working log", "log-home": "wiki", "fold-events": "lane-landing",
  "scent-mode": "off", "ash-home": "projection-git", "retention-root": "projections/test", "frontier-policy": "retain",
};
const LINES = [`REACH ${M}`, `ROOT course [[${M}state/course]]`, `KINDOF working [prefix[${M}state/]] [prefix[${M}work/]]`, `KINDOF log [prefix[${M}stream/]]`];

describe.skipIf(wikiSkip)(`the structural witness in a booted house wiki${skipNote}`, () => {
  let e: TW5Engine;
  const witness = (): string[] => e.wiki.filterTiddlers(`[lares.memory.witness[${PROFILE}]]`);
  const profile = (extra: string[] = [], fields: Record<string, string> = {}): void => { e.setTiddler({ title: PROFILE, ...FIELDS, ...fields, text: [...LINES, ...extra].join("\n") }); };
  beforeAll(async () => {
    e = await bootTestWiki({ tiddlers: [
      { title: `${M}state/course`, text: `the course names ${M}work/lane-a` },
      { title: `${M}work/lane-a`, text: "a plan" },
      { title: `${M}stream/skein-1-aaaaaaaa-one`, stream: "skein#1", note: "one" },
      { title: `${M}stream/skein-1-bbbbbbbb-two`, stream: "skein#1", note: "two", prev: `${M}stream/skein-1-aaaaaaaa-one` },
    ] });
  }, 60_000);

  test("RED 1: a whole structure answers nothing", () => {
    expect(e.wiki.getTiddler(MEMORY_SCHEMA)).toBeDefined();
    profile();
    expect(witness()).toEqual([]);
  });

  test("RED 2: a faulted or unbound profile answers its faults alone, each with its cure", () => {
    profile([], { "log-home": "" });
    expect(witness()).toEqual([expect.stringMatching(/^FAULT field-missing · .* carries no log-home · cure: lares put title=/)]);
    expect(e.wiki.filterTiddlers("[lares.memory.witness[]]")).toEqual([expect.stringMatching(/^FAULT profile-unbound /)]);
  });

  test("RED 3: a missing pointer, an invalid kind, a contested kind, an unclassified record and a fork each answer an entry", () => {
    profile([`KINDOF holding [prefix[${M}work/lane-b]]`]);
    e.setTiddler({ title: `${M}work/lane-a`, text: `a plan naming ${M}work/gone` });
    e.setTiddler({ title: `${M}work/lane-b`, text: "" });
    e.setTiddler({ title: `${M}misc/odd`, text: "" });
    e.setTiddler({ title: `${M}work/lane-c`, "memory-kind": "dream", text: "" });
    e.setTiddler({ title: `${M}stream/skein-1-cccccccc-three`, stream: "skein#1", note: "three", prev: `${M}stream/skein-1-aaaaaaaa-one` });
    const entries = witness();
    expect(entries).toContain(`GAP reach-missing · ${M}work/gone named by ${M}work/lane-a, no record · cure: lares get title=${M}work/lane-a (true the pointer, or restore ${M}work/gone from the projection git)`);
    expect(entries).toContainEqual(expect.stringMatching(new RegExp(`^KIND ${M}work/lane-c declares memory-kind="dream", no schema KIND · cure: lares put`)));
    expect(entries).toContainEqual(expect.stringMatching(new RegExp(`^KIND ${M}work/lane-b claimed by working and holding · cure:`)));
    expect(entries).toContainEqual(expect.stringMatching(new RegExp(`^UNCLASSIFIED 1 under ${M} \\(first: ${M}misc/odd\\) · cure:`)));
    expect(entries).toContainEqual(expect.stringMatching(/^FORK skein#1 stands with 2 heads .* · cure: lares msg stream=skein#1 mend=true order=/));
  });
});
