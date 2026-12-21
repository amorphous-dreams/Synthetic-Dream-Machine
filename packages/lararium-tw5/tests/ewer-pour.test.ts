/**
 * THE EWER HEARS IN WIKITEXT (lar:///ha.ka.ba/course/the-ear-hears-in-wikitext): `$:/lares/ewer/pour` runs as an action string in a
 * booted TiddlyWiki 5.4.1, its marks one data tiddler in the wiki. Each run stands a fresh widget, as each door call does, so a
 * seat that restarts between two runs holds nothing the wiki does not.
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { beforeAll, describe, expect, test } from "vitest";
import { EWER_ACT, EWER_MARKS } from "../src/tiddler-verbs.js";

const SHRINE = "lar:///ha.ka.ba/shrine/spirit/lamp";
const STREAM = `${SHRINE}/ear.x`;
const AHI = "lar:///ha.ka.ba/shrine/spirit/ahi";
const MARKS = `${EWER_MARKS}lamp/ear.x/home`;
type Tw = { wiki: Wiki; fakeDocument: { createElement(tag: string): unknown } };
type Wiki = {
  addTiddler(fields: Record<string, string>): void; deleteTiddler(title: string): void; getTiddler(title: string): { fields: Record<string, string> } | undefined;
  getTiddlerText(title: string): string; parseText(type: string, text: string): unknown;
  makeWidget(parser: unknown, opts: Record<string, unknown>): { render(parent: unknown, next: unknown): void; invokeActionString(a: string, w: unknown, e: unknown, v: Record<string, string>): void };
};

let tw: Tw;
beforeAll(() => {
  tw = createRequire(import.meta.url)("tiddlywiki").TiddlyWiki();
  (tw as unknown as { boot: { argv: string[]; boot(): void } }).boot.argv = ["--version"];
  (tw as unknown as { boot: { boot(): void } }).boot.boot();
  const tid = readFileSync(new URL("../tiddlers/ewer-pour.tid", import.meta.url), "utf8");
  const at = tid.indexOf("\n\n");
  const fields = Object.fromEntries(tid.slice(0, at).split("\n").map((l) => [l.slice(0, l.indexOf(":")), l.slice(l.indexOf(":") + 1).trim()]));
  tw.wiki.addTiddler({ ...fields, text: tid.slice(at + 2) });
}, 60_000);

const add = (fields: Record<string, string>) => tw.wiki.addTiddler(fields);
const msg = (n: string, text: string, more: Record<string, string> = {}) => add({ title: `${SHRINE}/msg/hear/${n}`, text, "msg-to": SHRINE, "msg-from": AHI, ...more });

/** One hearing, as one door call runs it: a fresh widget, the act live; what it answered (only where it wrote the marks). */
function hear(said = ""): { heard: string | null; pending: number } {
  const before = tw.wiki.getTiddler(MARKS)?.fields;
  const widget = tw.wiki.makeWidget(tw.wiki.parseText("text/vnd.tiddlywiki", ""), { document: tw.fakeDocument });
  widget.render(tw.fakeDocument.createElement("div"), null);
  widget.invokeActionString(tw.wiki.getTiddlerText(EWER_ACT), widget, undefined, {
    "ewer-pins": `[[${STREAM}]] [prefix[${SHRINE}/]] [[${SHRINE}#/intent]] [[${SHRINE}#/kulana]] [field:msg-to[${SHRINE}]]`,
    "ewer-marks": MARKS, "ewer-shrine": SHRINE, "ewer-bearing": "ear.x", "ewer-self": `[[${STREAM}]]`, "ewer-said": said,
  });
  const after = tw.wiki.getTiddler(MARKS)?.fields;
  if (after === undefined || after === before) return { heard: null, pending: 0 };
  return { heard: after["heard"] === "" ? null : after["heard"]!, pending: Number(after["pending"]) };
}

describe("the ewer's act", () => {
  test("the first hearing lays the marks silently; a quiet ask writes nothing", () => {
    add({ title: STREAM, text: "orders" });
    add({ title: `${SHRINE}#/intent`, text: "intent" });
    add({ title: `${SHRINE}/sib.ling`, text: "sib head" });
    msg("0", "an old word");
    expect(hear()).toEqual({ heard: null, pending: 0 });
    expect(Object.keys(JSON.parse(tw.wiki.getTiddler(MARKS)!.fields["text"]!))).toEqual([STREAM, `${SHRINE}/sib.ling`, `${SHRINE}#/intent`, `${SHRINE}/msg/hear/0`]);
    expect(tw.wiki.getTiddler(MARKS)!.fields["type"]).toBe("application/json");
    expect(hear()).toEqual({ heard: null, pending: 0 });
  });

  test("each move hands once: an append its new line, a msg its whole words with its cause, a sibling's entry its first line", () => {
    add({ title: STREAM, text: "orders\na hand's new word" });
    add({ title: "lar:///ha.ka.ba/memory/stream/cause-1", text: "the whole words\nacross two lines" });
    msg("1", "the note's one line", { "caused-by": "lar:///ha.ka.ba/memory/stream/cause-1" });
    add({ title: `${SHRINE}/sib.ling/ah/aa`, text: "sibling breath\nsecond line", bearing: "sib.ling" });
    const { heard, pending } = hear("ls");
    expect(pending).toBe(3);
    expect(heard).toBe([
      `· your stream · ${STREAM} · a hand's new word`,
      `· sibling sib.ling · ${SHRINE}/sib.ling/ah/aa · sibling breath`,
      `· ${AHI} · ${SHRINE}/msg/hear/1 · the whole words\n    across two lines\n    (caused-by lar:///ha.ka.ba/memory/stream/cause-1)`,
    ].join("\n"));
    expect(hear()).toEqual({ heard: null, pending: 0 });
  });

  test("its own breath never echoes: its own ah the call said, its own msg; a hand's word in its stream still reads", () => {
    add({ title: `${STREAM}/ah/bb`, text: "my own ah words", bearing: "ear.x" });
    add({ title: `${SHRINE}/msg/hear/2`, text: "my own msg", "msg-to": SHRINE, "msg-from": STREAM });
    expect(hear("lares spirit ah lamp <<'EOF'\nmy own ah words\nEOF")).toEqual({ heard: null, pending: 0 });
    add({ title: STREAM, text: "orders\na hand's new word\nanother order" });
    expect(hear("lares spirit ah lamp <<'EOF'\nsomething else\nEOF")?.heard).toBe(`· your stream · ${STREAM} · another order`);
  });

  test("a rewrite hands its first line; an absent slot pins nothing", () => {
    add({ title: `${SHRINE}#/intent`, text: "rewritten intent\nmore" });
    expect(hear()).toEqual({ heard: `· your shrine · ${SHRINE}#/intent · rewritten intent`, pending: 1 });
    expect(JSON.parse(tw.wiki.getTiddler(MARKS)!.fields["text"]!)).not.toHaveProperty([`${SHRINE}#/kulana`]);
  });

  test("a seat restart between a msg landing and the next ask still hands that msg once, and the ask after hands nothing", () => {
    // The marks rest in the wiki: no hearing runs while the seat stands down, and the next one, from a new caller, reads them.
    msg("3", "landed while no seat stood");
    expect(hear()).toEqual({ heard: `· ${AHI} · ${SHRINE}/msg/hear/3 · landed while no seat stood`, pending: 1 });
    expect(hear()).toEqual({ heard: null, pending: 0 });
  });

  test("marks never lost: a pin that leaves keeps its mark, so its return as it stood hands nothing", () => {
    const sib = tw.wiki.getTiddler(`${SHRINE}/sib.ling`)!.fields;
    tw.wiki.deleteTiddler(`${SHRINE}/sib.ling`);
    expect(hear()).toEqual({ heard: null, pending: 0 });
    add({ ...sib });
    expect(hear()).toEqual({ heard: null, pending: 0 });
  });
});
