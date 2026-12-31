/**
 * waking-card-index — EACH AH LANDS AS ITS OWN ENTRY, AND OM READS A SHRINE INDEX (ah.lands.as-its-own-entry; operator,
 * 2026-12-17). The canon card renders, in the wiki VM, what a pet holds in active memory grouped by kind, each kind read from
 * fields (a stream holds breath, an ah its parent bearing, a msg the one msg shape), each line carrying the read that opens it;
 * and a stream's entries `<stream>/ah/<h8>` render in the order they breathed, under their stream, never as streams of their own.
 *
 * Meme: lar:///ha.ka.ba/lares/templates/waking-card
 */
import { describe, test, expect, beforeAll } from "vitest";
import { wakingCardCall } from "@lararium/mesh/spirit-unfold";
import { TW5Engine } from "../src/tw5-vm.js";
import { bootTestWiki, houseCanon, GLOBAL_IMPORT, wikiSkip, skipNote } from "./test-wiki.js";

type Rec = Record<string, string | string[]>;
const PET = "index-fixture";
const SHRINE = `lar:///ha.ka.ba/shrine/spirit/${PET}`;
const STREAM = `${SHRINE}/card.reads.the-index`;
const QUIET = `${SHRINE}/stream.rests.quiet`;
const TWIN = `${SHRINE}/far.breathes.on-forge`;
const LONE = "lar:///ha.ka.ba/shrine/spirit/lone-fixture";
const ah = (stream: string, h8: string, created: string, text: string, breath = "ah"): Rec =>
  ({ title: `${stream}/ah/${h8}`, bearing: stream.split("/").pop()!, breath, writer: PET, created, text });

describe.skipIf(wikiSkip)(`the waking card reads a shrine index${skipNote}`, () => {
  let e: TW5Engine;
  beforeAll(async () => {
    e = await bootTestWiki({ tiddlers: [
      ...houseCanon("lar:///ha.ka.ba/lares/api/pono/weave"),
      { title: SHRINE, text: "" },
      { title: `${SHRINE}#/intent`, text: "! an intent ~ héllo" },
      { title: `${SHRINE}#/kulana`, text: "where it stands" },
      { title: STREAM, breath: "om", "msg-to": STREAM, "msg-from": "hand", text: "summoned by hand · claude-cli\ncarry it\n# ''Read the index.'' open" },
      // The h8 names no order: `created` does, so the second-born entry's title sorts first.
      ah(STREAM, "ffffffff", "20261217050000000", "first breath: the index reads kinds"),
      ah(STREAM, "00000000", "20261217050000001", "second breath: the card renders them in order"),
      ah(STREAM, "77777777", "20261217050000002", "third breath: the ewer pours each once", "hum"),
      // A bare ah with no summons lands at the shrine root's own ah group (ah.lands.everywhere): the familiar's breath beside its streams.
      ah(SHRINE, "12345678", "20261217050000003", "the familiar's bare breath"),
      ah(SHRINE, "9abcdef0", "20261217050000004", "a second bare breath"),
      { title: QUIET, breath: "hum", text: "a rested stream" },
      { title: `${SHRINE}/msg/hear/0f68a1c4e484d5`, "msg-to": SHRINE, "msg-from": "lar:///ha.ka.ba/shrine/spirit/luna", subscribable: "hear", text: "" },
      { title: `${SHRINE}/notes/2026-12-17`, text: "a note, never a stream" },
      // The home twin of a stream that crossed to the forge: no breath, its msg-to naming its own title there.
      { title: TWIN, "msg-to": `lar://forge/${TWIN.slice("lar:///".length)}`, text: "" },
      { title: `${SHRINE}/far.breathes.on-bench`, "msg-to": `lar://bench_18/${SHRINE.slice("lar:///".length)}/far.breathes.on-bench`, text: "" },
      { title: `${LONE}/notes/only`, text: "a lone note" },
    ] });
  });
  const render = (aperture: Parameters<typeof wakingCardCall>[1]): string => e.wiki.renderText("text/plain", "text/vnd.tiddlywiki", GLOBAL_IMPORT + wakingCardCall(PET, aperture)!);

  test("a trail never pours into the card: hundreds of marks add a count, the streams stay named, and one line reads them", () => {
    const before = render("measure");
    expect(before).toContain("The intent drives: read its streams, each breathing its one act by its bearing: lares get filter=");
    expect(before).not.toContain("second breath: the card renders them in order");
    expect(before).not.toMatch(/^card\.reads\.the-index\/ah\//m);
    expect(before).toContain("Sibling streams (each on its own bench; never take a sibling's): card.reads.the-index · far.breathes.on-bench · far.breathes.on-forge · stream.rests.quiet");
    const marks = Array.from({ length: 400 }, (_, n) => ah(QUIET, n.toString(16).padStart(8, "0"), "20261217060000000", "what landed and why ".repeat(40)));
    for (const mark of marks) e.setTiddler(mark as never);
    expect(render("measure").length - before.length, "400 marks, 320,000 characters").toBeLessThan(200);
    for (const mark of marks) e.wiki.deleteTiddler(mark["title"] as string);
  });

  test("RED: the shrine index groups by kind read from fields; a note reads under notes, never as a stream", () => {
    const card = render("measure");
    expect(card).toContain(`Your shrine index (${SHRINE}; kinds read from fields):`);
    expect(card).toContain(`Slots: #/intent 20 bytes · #/kulana 15 bytes · read one: lares get title='${SHRINE}' slot='#/<name>' aperture=arc`);
    expect(card).toContain("\n* hum: stream.rests.quiet (0 ah)\n");
    expect(card).toContain("\n* om: card.reads.the-index (3 ah)\n");
    expect(card.split(`Read one stream with its ahs: lares get filter='[[${SHRINE}/<bearing>]] [prefix[${SHRINE}/<bearing>/ah/]sort[created]]'`)).toHaveLength(2);
    expect(card).toContain(`Msgs landed: 1, newest first: msg/hear/0f68a1c4e484d5 from lar:///ha.ka.ba/shrine/spirit/luna · all: lares get filter=`);
    expect(card).toContain(`Notes and other: 1, among them: notes/2026-12-17 · read one: lares get title='${SHRINE}/<name>'`);
    // The circle names streams alone: no note, no msg, no entry.
    const circle = card.slice(card.indexOf("Your circle:"), card.indexOf("\n", card.indexOf("Your circle:")));
    expect(circle).not.toContain("notes/");
    expect(circle).not.toContain("msg/");
  });

  test("RED (ah.lands.everywhere): the shrine's own ah group reads in the index with its count and its read, never as a stream, a note or a msg", () => {
    const card = render("measure");
    expect(card).toContain(`The shrine's own breath (ahs landed with no stream, beside the streams): 2 ah lares get filter='[prefix[${SHRINE}/ah/]sort[created]]'`);
    expect(card).not.toMatch(/Notes and other:[^\n]*\bah\//);
    const circle = card.slice(card.indexOf("Your circle:"), card.indexOf("\n", card.indexOf("Your circle:")));
    expect(circle).not.toContain("ah/");
  });

  test("a crossed stream's line names the island it breathes on and the read road says how", () => {
    const card = render("measure");
    expect(card).toContain(`* crossed (breathes on another island): far.breathes.on-bench (breathes on bench_18) · far.breathes.on-forge (breathes on forge)\n`);
  });

  test("a shrine holding no msg says so on its own line", () => {
    const card = e.wiki.renderText("text/plain", "text/vnd.tiddlywiki", GLOBAL_IMPORT + wakingCardCall("lone-fixture", "measure")!);
    expect(card).toContain("Streams: none breathes here.\nMsgs landed: none.\nNotes and other: 1, among them: notes/only");
  });

  test("a shrine with many msgs counts them all and names the newest few, by the entry that caused each", () => {
    const many = "lar:///ha.ka.ba/shrine/spirit/many-fixture", day = (n: number): string => `202612${String(n).padStart(2, "0")}000000000`;
    // The titles sort against the days, so an order by title would name the oldest.
    for (let n = 1; n <= 20; n++) {
      e.wiki.addTiddler({ title: `lar:///ha.ka.ba/memory/stream/many-${n}`, created: day(n), text: `words of day ${n}` });
      e.wiki.addTiddler({ title: `${many}/msg/hear/${String(99 - n)}`, "msg-to": many, "msg-from": "a", "caused-by": `lar:///ha.ka.ba/memory/stream/many-${n}`, text: "" });
    }
    const card = e.wiki.renderText("text/plain", "text/vnd.tiddlywiki", GLOBAL_IMPORT + wakingCardCall("many-fixture", "measure")!);
    expect(card).toContain("Msgs landed: 20, newest first: msg/hear/79 from a · msg/hear/80 from a · msg/hear/81 from a · msg/hear/82 from a · msg/hear/83 from a · all: ");
    expect([20, 19, 18, 17, 16, 15].map((n) => card.includes(`words of day ${n}\n`) || card.includes(`words of day ${n}`))).toEqual([true, true, true, true, true, false]);
  });

  test("every read the index hands reaches the worn face, naming none", () => {
    const card = e.wiki.renderText("text/plain", "text/vnd.tiddlywiki", GLOBAL_IMPORT + wakingCardCall(PET, "measure")!);
    expect(card).toContain(`Notes and other: 1, among them: notes/2026-12-17 · read one: lares get title='${SHRINE}/<name>'`);
    expect(card).not.toContain("face=");
  });
});
