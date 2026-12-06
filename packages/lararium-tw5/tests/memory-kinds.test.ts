/**
 * memory-kinds — each record carries its tense (working-memory-stage#/kinds, wave memory-stage-profile-roots): a `memory-kind`
 * declaration wins; else the profile's KINDOF stage claim; an invalid declaration, two claims or none reads as unknown, and the
 * genre field `kind` never stands in for the tense. RED-FIRST: written before the fold, by memory-stage#6.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/working-memory-stage
 */
import { describe, expect, test, beforeAll } from "vitest";
import { FACE_PROFILE, MEMORY_SCHEMA, profileOf, schemaOf } from "../src/memory-profile.js";
import { KIND_FIELD, kindCure, kindIndex, kindOf } from "../src/memory-kinds.js";
import { bootTestWiki, wikiSkip, skipNote } from "./test-wiki.js";
import type { TW5Engine } from "../src/tw5-vm.js";

const STAGE = "lar:///ha.ka.ba/memory/";
const schema = schemaOf("KIND holding present\nKIND working progressive\nKIND log past\nFIELD memory-profile required\n");
const profile = profileOf("p", { "memory-profile": "p", text: `REACH ${STAGE}\nROOT course [[x]]\nKINDOF working [prefix[${STAGE}forge/]]\nKINDOF log [prefix[${STAGE}stream/]]\nKINDOF holding [prefix[${STAGE}forge/shared]]\n` }, schema);

/** A stand-in filter: each `[prefix[…]]` run the KINDOF lines carry, over a fixed title set. */
const TITLES = [`${STAGE}forge/a`, `${STAGE}forge/a#/plan`, `${STAGE}stream/s-1`, `${STAGE}forge/shared-x`, `${STAGE}misc/y`];
const filter = (expr: string): string[] => {
  const prefix = /\[prefix\[([^\]]*)\]\]/.exec(expr)![1]!;
  return TITLES.filter((t) => t.startsWith(prefix));
};

describe("the kind fold", () => {
  test("RED 1: the stage claim names the kind; slots follow their stage; an unclaimed record reads unclassified", () => {
    expect(profile.faults).toEqual([]);
    const index = kindIndex(profile, filter);
    expect(kindOf(`${STAGE}forge/a`, {}, schema, index)).toEqual({ kind: "working", source: "stage" });
    expect(kindOf(`${STAGE}forge/a#/plan`, {}, schema, index)).toEqual({ kind: "working", source: "stage" });
    expect(kindOf(`${STAGE}stream/s-1`, {}, schema, index)).toEqual({ kind: "log", source: "stage" });
    expect(kindOf(`${STAGE}misc/y`, {}, schema, index)).toEqual({ kind: null, source: "unclassified" });
  });

  test("RED 2: a declaration wins over the stage; an invalid one, or two claims, reads as no kind; `kind` stays a genre", () => {
    const index = kindIndex(profile, filter);
    expect(kindOf(`${STAGE}forge/a`, { [KIND_FIELD]: "holding" }, schema, index)).toEqual({ kind: "holding", source: "declared" });
    expect(kindOf(`${STAGE}forge/a`, { [KIND_FIELD]: "dream" }, schema, index)).toEqual({ kind: null, source: "declared-invalid" });
    expect(kindOf(`${STAGE}forge/shared-x`, {}, schema, index)).toEqual({ kind: null, source: "ambiguous" });
    expect(kindOf(`${STAGE}misc/y`, { kind: "design" }, schema, index).kind).toBeNull();
    expect(kindCure(`${STAGE}misc/y`, schema)).toBe(`lares put title=${STAGE}misc/y fields='{"memory-kind":"<holding|working|log>"}'`);
  });
});

describe.skipIf(wikiSkip)(`the kind reads in a booted house wiki${skipNote}`, () => {
  let e: TW5Engine;
  beforeAll(async () => {
    e = await bootTestWiki({ tiddlers: [
      { title: `${STAGE}forge/lane-a`, text: "a plan" },
      { title: `${STAGE}reference/practices`, text: "what holds" },
      { title: `${STAGE}stream/skein-1`, stream: "skein#1" },
      { title: `${STAGE}misc/odd`, text: "no stage claims it" },
      { title: `${STAGE}misc/declared`, [KIND_FIELD]: "log" },
    ] });
  }, 60_000);
  const kinds = (word: string): string[] => e.wiki.filterTiddlers(`[prefix[${STAGE}]lares.kind[${word}],[${FACE_PROFILE}]]`);

  test("RED 3: the shipped face profile kinds the stage; an unclaimed record reads unknown; a stray word throws", () => {
    expect(e.wiki.getTiddler(MEMORY_SCHEMA)).toBeDefined();
    expect(kinds("working")).toEqual([`${STAGE}forge/lane-a`]);
    expect(kinds("holding")).toEqual([`${STAGE}reference/practices`]);
    expect(kinds("log").sort()).toEqual([`${STAGE}misc/declared`, `${STAGE}stream/skein-1`]);
    expect(kinds("unknown")).toEqual([`${STAGE}misc/odd`]);
    expect(() => kinds("dream")).toThrow(/unknown kind/);
  });
});
