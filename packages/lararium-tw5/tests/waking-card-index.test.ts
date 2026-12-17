/**
 * waking-card-index — EACH AH LANDS AS ITS OWN ENTRY, AND OM READS A SHRINE INDEX (ah.lands.as-its-own-entry; operator,
 * 2026-12-17). The canon card renders, in the wiki VM, what a pet holds in active memory grouped by kind, each kind read from
 * fields (a stream holds breath, an ah its parent bearing, a msg the one msg shape), each line carrying the read that opens it;
 * and a stream's entries `<stream>/ah/<h8>` render in the order they breathed, under their stream, never as streams of their own.
 *
 * Meme: lar:///ha.ka.ba/lares/templates/waking-card
 */
import { describe, test, expect, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import { WAKING_CARD_URI, wakingCardCall } from "@lararium/mesh/spirit-unfold";
import { memeticWikitextDeserializer } from "../src/deserializer.js";
import { TW5Engine } from "../src/tw5-vm.js";
import { bootTestWiki, GLOBAL_IMPORT, REPO, wikiSkip, skipNote } from "./test-wiki.js";

type Rec = Record<string, string | string[]>;
const PET = "index-fixture";
const SHRINE = `lar:///ha.ka.ba/shrine/spirit/${PET}`;
const STREAM = `${SHRINE}/card.reads.the-index`;
const QUIET = `${SHRINE}/stream.rests.quiet`;
const TWIN = `${SHRINE}/far.breathes.on-forge`;
const LONE = "lar:///ha.ka.ba/shrine/spirit/lone-fixture";
const canon = (path: string, title: string): Rec[] => memeticWikitextDeserializer(readFileSync(`${REPO}bags/lares/${path}`, "utf8"), { title }) as Rec[];
const ah = (stream: string, h8: string, created: string, text: string, breath = "ah"): Rec =>
  ({ title: `${stream}/ah/${h8}`, bearing: stream.split("/").pop()!, breath, writer: PET, created, text });

describe.skipIf(wikiSkip)(`the waking card reads a shrine index${skipNote}`, () => {
  let e: TW5Engine;
  beforeAll(async () => {
    e = await bootTestWiki({ tiddlers: [
      ...canon("ha.ka.ba/lares/templates/waking-card.mem", WAKING_CARD_URI),
      ...canon("ha.ka.ba/lares/api/pono/weave.mem", "lar:///ha.ka.ba/lares/api/pono/weave"),
      { title: SHRINE, text: "" },
      { title: `${SHRINE}#/intent`, text: "! an intent ~ héllo" },
      { title: `${SHRINE}#/kulana`, text: "where it stands" },
      { title: STREAM, breath: "om", "msg-to": STREAM, "msg-from": "hand", text: "summoned by hand · errand: carry it\n# ''Read the index.'' open" },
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
      { title: `${LONE}/notes/only`, text: "a lone note" },
    ] });
  }, 60_000);
  const render = (aperture: Parameters<typeof wakingCardCall>[1]): string => e.wiki.renderText("text/plain", "text/vnd.tiddlywiki", GLOBAL_IMPORT + wakingCardCall(PET, aperture)!);

  const esc = (t: string): string => t.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");

  test("RED: one body's three ahs read as three entries under their stream, rendered in the order they breathed", () => {
    const card = render("measure");
    const at = card.indexOf("card.reads.the-index:\n");
    expect(at).toBeGreaterThan(-1);
    const block = card.slice(at, card.indexOf("\n\n", at));
    expect(block).toBe("card.reads.the-index:\nsummoned by hand · errand: carry it\n# Read the index. open\nfirst breath: the index reads kinds\nsecond breath: the card renders them in order\nthird breath: the ewer pours each once");
    // No entry reads as a stream of its own, in the work slot or the circle.
    expect(card).not.toMatch(/^card\.reads\.the-index\/ah\//m);
    expect(card).toContain("Sibling streams (each on its own bench; never take a sibling's): card.reads.the-index · far.breathes.on-forge · stream.rests.quiet");
  });

  test("RED: the shrine index groups by kind read from fields; a note reads under notes, never as a stream", () => {
    const card = render("measure");
    expect(card).toContain(`Your shrine index (${SHRINE}; kinds read from fields):`);
    expect(card).toContain(`Slots: #/intent 20 bytes · #/kulana 15 bytes · read one: lares get title='${SHRINE}' recipe=default slot='#/<name>' aperture=arc`);
    expect(card).toMatch(new RegExp(`^\\* hum: stream\\.rests\\.quiet \\(0 ah\\) lares get filter='\\[\\[${esc(QUIET)}\\]\\] \\[prefix\\[${esc(QUIET)}/ah/\\]sort\\[created\\]\\]' recipe=default$`, "m"));
    expect(card).toMatch(new RegExp(`^\\* om: card\\.reads\\.the-index \\(3 ah\\) lares get filter=`, "m"));
    expect(card).toContain(`Msgs pending (1): msg/hear/0f68a1c4e484d5 from lar:///ha.ka.ba/shrine/spirit/luna lares get title='${SHRINE}/msg/hear/0f68a1c4e484d5' recipe=default`);
    expect(card).toContain(`Notes and other: notes/2026-12-17 lares get title='${SHRINE}/notes/2026-12-17' recipe=default`);
    // The circle names streams alone: no note, no msg, no entry.
    const circle = card.slice(card.indexOf("Your circle:"), card.indexOf("\n", card.indexOf("Your circle:")));
    expect(circle).not.toContain("notes/");
    expect(circle).not.toContain("msg/");
  });

  test("RED (ah.lands.everywhere): the shrine's own ah group reads in the index with its count and its read, never as a stream, a note or a msg", () => {
    const card = render("measure");
    expect(card).toContain(`The shrine's own breath (ahs landed with no stream, beside the streams): 2 ah lares get filter='[prefix[${SHRINE}/ah/]sort[created]]' recipe=default`);
    expect(card).not.toMatch(/Notes and other:[^\n]*\bah\//);
    const circle = card.slice(card.indexOf("Your circle:"), card.indexOf("\n", card.indexOf("Your circle:")));
    expect(circle).not.toContain("ah/");
  });

  test("a crossed stream's line names the island it breathes on and reads there", () => {
    const card = render("measure");
    expect(card).toContain(`* crossed (breathes on another island): far.breathes.on-forge (breathes on forge) lares get filter='[[${TWIN}]] [prefix[${TWIN}/ah/]sort[created]]' recipe=forge`);
  });

  test("a shrine holding no msg says so on its own line", () => {
    const card = e.wiki.renderText("text/plain", "text/vnd.tiddlywiki", GLOBAL_IMPORT + wakingCardCall("lone-fixture", "measure")!);
    expect(card).toContain("Streams: none breathes here.\nMsgs pending: none.\nNotes and other: notes/only");
  });

  test("every read the index hands reaches the worn face, naming none", () => {
    const card = e.wiki.renderText("text/plain", "text/vnd.tiddlywiki", GLOBAL_IMPORT + wakingCardCall(PET, "measure")!);
    expect(card).toContain(`Notes and other: notes/2026-12-17 lares get title='${SHRINE}/notes/2026-12-17' recipe=default`);
    expect(card).not.toContain("face=");
  });
});
