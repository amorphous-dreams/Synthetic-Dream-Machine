/**
 * THE EWER HEARS IN WIKITEXT (lar:///ha.ka.ba/course/the-ewer-pours-in-wikitext): `$:/lares/ewer/pour` runs as an action string in a
 * booted TiddlyWiki 5.4.1, its marks one data tiddler in the wiki. Each run stands a fresh widget, as each door call does, so a
 * seat that restarts between two runs holds nothing the wiki does not.
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { beforeAll, describe, expect, test } from "vitest";
import { EWER_ACT, EWER_MARKS } from "../src/tiddler-verbs.js";
import { shrineMsgTitle } from "../src/msg-wire.js";

const SHRINE = "lar:///ha.ka.ba/shrine/spirit/lamp";
const STREAM = `${SHRINE}/ewer.x`;
const AHI = "lar:///ha.ka.ba/shrine/spirit/ahi";
const MARKS = `${EWER_MARKS}lamp/ewer.x/home`;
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
});

const add = (fields: Record<string, string>) => tw.wiki.addTiddler(fields);
const msg = (n: string, text: string, more: Record<string, string> = {}) => add({ title: `${SHRINE}/msg/hear/${n}`, text, "msg-to": SHRINE, "msg-from": AHI, ...more });

/** What one listener last received, as its seat names it back. */
type Listener = { got: string };
const body: Listener = { got: "" };
/** One hearing, as one door call runs it: a fresh widget, the act live; what it answered (only where it offered words). */
function hear(said = "", who: Listener = body, reaches = true, room = ""): { heard: string | null; pending: number } {
  const OFFERED = `${MARKS}/offered`;
  const before = tw.wiki.getTiddler(OFFERED)?.fields;
  const widget = tw.wiki.makeWidget(tw.wiki.parseText("text/vnd.tiddlywiki", ""), { document: tw.fakeDocument });
  widget.render(tw.fakeDocument.createElement("div"), null);
  widget.invokeActionString(tw.wiki.getTiddlerText(EWER_ACT), widget, undefined, {
    "ewer-pins": `[[${STREAM}]] [prefix[${SHRINE}/]] [[${SHRINE}#/intent]] [[${SHRINE}#/kulana]] [field:msg-to[${SHRINE}]]`,
    "ewer-marks": MARKS, "ewer-shrine": SHRINE, "ewer-bearing": "ewer.x", "ewer-to": `[[${STREAM}]] [[${SHRINE}]]`, "ewer-self": `[[${STREAM}]]`, "ewer-said": said, "ewer-got": who.got, ...(room === "" ? {} : { "ewer-room": room }),
  });
  const after = tw.wiki.getTiddler(OFFERED)?.fields;
  if (after === undefined || after === before) return { heard: null, pending: 0 };
  if (reaches) who.got = after["offer"]!;
  return { heard: after["heard"] === "" ? null : after["heard"]!, pending: Number(after["pending"]) };
}

const LONG = `sibling breath ${"that runs long ".repeat(30)}to its end`;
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

  test("each move hands once: an append its new line, a msg its whole words with its cause, a sibling's ah whole", () => {
    add({ title: STREAM, text: "orders\na hand's new word\nand its second" });
    add({ title: "lar:///ha.ka.ba/memory/stream/cause-1", text: "the whole words\nacross two lines" });
    msg("1", "the note's one line", { "caused-by": "lar:///ha.ka.ba/memory/stream/cause-1" });
    add({ title: `${SHRINE}/sib.ling/ah/aa`, text: `${LONG}\nsecond line`, bearing: "sib.ling" });
    const { heard, pending } = hear("ls");
    expect(pending).toBe(3);
    expect(heard).toBe([
      `· your stream · ${STREAM} · a hand's new word\n    and its second`,
      `· sibling sib.ling · ${SHRINE}/sib.ling/ah/aa · ${LONG}\n    second line`,
      `· ${AHI} · ${SHRINE}/msg/hear/1 · the whole words\n    across two lines\n    (caused-by lar:///ha.ka.ba/memory/stream/cause-1)`,
    ].join("\n"));
    expect(hear()).toEqual({ heard: null, pending: 0 });
  });

  test("a local message retains the wire title and an acknowledged repeat never pours twice", () => {
    const source = "lar:///ha.ka.ba/memory/stream/ahi-12345678-one-word";
    const title = shrineMsgTitle(SHRINE, AHI, source);
    const fields = { title, stream: "ahi", note: "whole …", text: "whole\nsecond line", "msg-to": SHRINE, "msg-from": AHI };
    add(fields);
    expect(hear().heard).toContain(`· ${AHI} · ${title} · whole\n    second line`);
    add(fields);
    expect(hear()).toEqual({ heard: null, pending: 0 });
  });

  test("its own breath never echoes: its own ah the call said, its own msg; a hand's word in its stream still reads", () => {
    add({ title: `${STREAM}/ah/bb`, text: "my own ah words", bearing: "ewer.x" });
    add({ title: `${SHRINE}/msg/hear/2`, text: "my own msg", "msg-to": SHRINE, "msg-from": STREAM });
    expect(hear("lares spirit ah lamp <<'EOF'\nmy own ah words\nEOF")).toEqual({ heard: null, pending: 0 });
    add({ title: STREAM, text: "orders\na hand's new word\nand its second\nanother order" });
    expect(hear("lares spirit ah lamp <<'EOF'\nsomething else\nEOF")?.heard).toBe(`· your stream · ${STREAM} · another order`);
  });

  test("RED: a letter to a sibling's stream pours into that sibling alone; one to this stream pours here", () => {
    add({ title: `${SHRINE}/sib.ling/msg/hear/1`, text: "for the sibling", "msg-to": `${SHRINE}/sib.ling`, "msg-from": AHI });
    expect(hear()).toEqual({ heard: null, pending: 0 });
    add({ title: `${STREAM}/msg/hear/1`, text: "for this stream", "msg-to": STREAM, "msg-from": AHI });
    expect(hear()).toEqual({ heard: `· ${AHI} · ${STREAM}/msg/hear/1 · for this stream`, pending: 1 });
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

  test("RED: a word whose listener died pours again for the next one, and rests once an ask names its offer", () => {
    msg("4", "stop, the file reads wrong");
    const words = `· ${AHI} · ${SHRINE}/msg/hear/4 · stop, the file reads wrong`;
    expect(hear("", { got: "" }).heard).toBe(words);
    const next: Listener = { got: "" };
    expect(hear("", next).heard, "a new listener never got them").toBe(words);
    expect(hear("", next)).toEqual({ heard: null, pending: 0 });
    expect(tw.wiki.getTiddler(`${MARKS}/offered`), "a cleared offer leaves nothing behind").toBeUndefined();
    expect(hear("", { got: "" }), "and nobody hears them a third time").toEqual({ heard: null, pending: 0 });
  });

  test("RED: an answer that never arrived pours again beside what landed since; what the ask did name stays cleared", () => {
    const who: Listener = { got: "" };
    msg("5", "the first word"); expect(hear("", who).heard).toContain("the first word");
    msg("6", "the lost word"); expect(hear("", who, false).heard).toContain("the lost word");
    msg("7", "a later word");
    const { heard, pending } = hear("", who);
    expect(pending).toBe(2);
    expect(heard).toContain("the lost word"); expect(heard).toContain("a later word"); expect(heard).not.toContain("the first word");
    expect(hear("", who)).toEqual({ heard: null, pending: 0 });
  });

  test("RED: a full inbox pours what the cup holds, and the rest waits for the asks after; no word clears unpoured", () => {
    hear(); hear();
    const words = ["a", "b", "c", "d"].map((n) => `${n.repeat(300)} end-${n}`);
    words.forEach((w, i) => msg(`room-${i}`, w));
    const poured: string[] = [];
    let left = 4;
    for (let ask = 0; ask < 4 && left > 0; ask++) {
      const { heard, pending } = hear("", body, true, "900");
      expect(pending, "the count names every word that waits").toBe(left);
      expect(heard!.length).toBeLessThanOrEqual(900);
      const now = words.filter((w) => heard!.includes(w));
      expect(now.length).toBeGreaterThan(0);
      poured.push(...now); left -= now.length;
    }
    expect(poured).toEqual(words);
    expect(hear("", body, true, "900")).toEqual({ heard: null, pending: 0 });
  });

  test("one word past the whole cup pours its head, says it was cut, and names where the rest stands", () => {
    msg("huge", `${"x".repeat(5000)} the tail`);
    const { heard } = hear("", body, true, "900");
    expect(heard!.length).toBeLessThanOrEqual(900);
    expect(heard).toContain(`${SHRINE}/msg/hear/huge`);
    expect(heard).toContain("cut here; read it whole at its address");
    expect(hear("", body, true, "900")).toEqual({ heard: null, pending: 0 });
  });
});
