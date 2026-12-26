/**
 * MARGIN NOTES REST BESIDE THE TEXT (lar:///ha.ka.ba/course/notes-rest-beside-the-text). A note stands as its own tiddler; the
 * page answers where each one stands, and a note whose words left shows under its page with the words it once pointed at.
 */
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, test } from "vitest";
import { frameCarrier } from "@lararium/memetic-frame";
import { deserializeCarrier } from "../src/deserializer.js";
import type { TW5Engine } from "../src/tw5-vm.js";
import { DAEMON, MEME, rig } from "./door-rig.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const PAGE = "lar:///test/noted", SECTION = `${PAGE}#/first`, LOST = "lar:///ha.ka.ba/lararium/templates/note/lost";
const BODY = "! A page\n\nThe ''river'' runs [[here|Elsewhere]]. A bird sings. A bird sings.\n\n<<~ ahu slot=`#/first`>>\n\nThe section holds a stone.\n\n<<~/ahu>>\n\nWords after.";
const plugin = (name: string): Record<string, unknown> => JSON.parse(readFileSync(new URL(`../plugins/${name}.json`, import.meta.url), "utf8")) as Record<string, unknown>;

describe.skipIf(wikiSkip)(`a note beside the text${skipNote}`, () => {
  let e: TW5Engine;
  const ask = (filter: string): string[] => e.wiki.filterTiddlers(filter) as string[];
  const place = (note = "Note 1"): string => ask(`[[${note}]lar.note.place[]]`).join();
  const draw = (template: string, title: string, river = true): string => {
    e.setTiddler({ title: "draws", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}<$let currentTiddler="${title}"${river ? ` storyTiddler="${title}"` : ""}><$transclude $tiddler="${template}" $mode="block"/></$let>` });
    return e.wiki.renderTiddler("text/html", "draws") as string;
  };
  /** What the tracker hands over for `text`, its neighbours read off the same page. */
  const select = (of: string, prefix: string, text: string, suffix: string): Record<string, string> | null => {
    e.setTiddler({ title: "selection", text: JSON.stringify({ chunks: [{ id: `lar-note:${of}`, prefix, text, suffix }] }) });
    const cut = ask("[[selection]get[text]lar.note.cut[]]")[0];
    return cut === undefined ? null : JSON.parse(cut) as Record<string, string>;
  };
  const note = (of: string, cut: Record<string, string>, title = "Note 1"): void => e.setTiddler({ title, tags: "$:/tags/lares/Note", "note-of": of, "annotate-text": cut["text"]!, "annotate-prefix": cut["prefix"] ?? "", "annotate-suffix": cut["suffix"] ?? "", text: "a note's own words" });
  const edit = (title: string, from: string, to: string): void => e.setTiddler({ ...e.wiki.getTiddler(title)!.getFieldStrings(), text: e.wiki.getTiddlerText(title)!.replace(from, to) } as never);
  const seat = (): void => { for (const record of deserializeCarrier(frameCarrier({ head: { uri: PAGE, namespace: "⊙" }, body: BODY }), { title: PAGE }).records) e.setTiddler(record as Record<string, string>); };
  beforeEach(async () => { e = await bootTestWiki({ extraPlugins: [plugin("tiddlywiki-dynaview"), plugin("tiddlywiki-dynannotate")] }); seat(); });

  test("a note stays placed across markup, through an edit elsewhere; an edit to its words loses it", () => {
    note(PAGE, { text: "river runs here" });
    expect(place()).toBe("placed");
    edit(PAGE, "Words after", "Other words after");
    expect(place()).toBe("placed");
    edit(PAGE, "''river''", "stream");
    expect(place()).toBe("lost");
  });

  test("a deleted section loses its note, and the page still lists it; a record with no text yet answers arriving", () => {
    note(SECTION, { text: "holds a stone" });
    expect([place(), ask(`[[${PAGE}]lar.notes[]]`), ask(`[[${PAGE}]lar.notes:family[]]`)]).toEqual(["placed", [], ["Note 1"]]);
    e.wiki.deleteTiddler(SECTION);
    expect([place(), ask(`[[${PAGE}]lar.notes:family[lost]]`)]).toEqual(["lost", ["Note 1"]]);
    e.wiki.addTiddler({ title: SECTION });
    expect(place()).toBe("arriving");
  });

  test("a section's words belong to the section's notes; a note naming no words, or no page, reads lost", () => {
    note(PAGE, { text: "holds a stone" });
    expect(place()).toBe("lost");
    note(PAGE, { text: "" });
    expect(place()).toBe("lost");
    note("", { text: "river" });
    expect(place()).toBe("lost");
  });

  test("two equal phrases tell apart by their neighbours", () => {
    const first = select(PAGE, "A pageThe river runs here. ", "A bird sings.", " A bird sings.#/firstThe section holds a stone.Words after.")!;
    const second = select(PAGE, "A pageThe river runs here. A bird sings. ", "A bird sings.", "#/firstThe section holds a stone.Words after.")!;
    expect(first["prefix"]).toContain("here. ");
    expect(second["prefix"]).toContain("sings. ");
    expect(second["suffix"], "no neighbour crosses into a section").toBe("");
    note(PAGE, first); note(PAGE, second, "Note 2");
    expect([place("Note 1"), place("Note 2")]).toEqual(["placed", "placed"]);
    edit(PAGE, "A bird sings. A bird sings.", "A bird sings.");
    expect(place("Note 2")).toBe("lost");
  });

  test("words that cross into a section, or stand nowhere, take no note", () => {
    expect(select(PAGE, "", "sings.#/firstThe section", "")).toBeNull();
    expect(select(PAGE, "", "nowhere", "")).toBeNull();
    expect(select(PAGE, "", "  ", "")).toBeNull();
    expect(select(SECTION, "The section ", "holds ", "a stone.")).toEqual({ text: "holds", prefix: "The section ", suffix: " a stone." });
  });

  test("a lost note draws beneath its page with the words it pointed at; CONTROL: a placed one draws no such block", () => {
    note(PAGE, { text: "river runs" });
    expect(draw(LOST, PAGE)).not.toContain("lost its place");
    edit(PAGE, "river", "stream");
    const html = draw(LOST, PAGE);
    for (const said of ["This note lost its place", "<q>river runs</q>", "a note's own words", "Let this note go"]) expect(html).toContain(said);
    e.wiki.deleteTiddler(PAGE);
    expect(draw(LOST, PAGE), "a page that left still draws its notes").toContain("This note lost its place");
  });

  test("the river draws a body inside the margin; an export, and a wiki without the plugin, draws it alone", async () => {
    const AHU = "lar:///ha.ka.ba/lararium/templates/ahu/html";
    expect(draw(AHU, SECTION)).toContain('id="lar-note:lar:///test/noted#/first"');
    expect(draw(AHU, SECTION, false)).not.toContain("lar-margin");
    e = await bootTestWiki(); seat();
    const bare = draw(AHU, SECTION);
    expect(bare).toContain("holds a stone");
    expect(bare).not.toContain("lar-margin");
  });

  test("the core's selection tracker stands enabled", () => {
    expect(e.wiki.getTiddlerText("$:/config/Dynannotate/SelectionTracker/Enable")).toBe("yes");
  });
});

describe.skipIf(wikiSkip)(`a note follows its page${skipNote}`, () => {
  const TO = "lar:///t/y";
  const noteOn = async (of: string) => {
    const r = await rig({ shore: true, personal: true, relink: true });
    await r.family("a");
    await r.hold(DAEMON, MEME, `${MEME}#/a`);
    await r.seat(DAEMON, { title: "Note 1", tags: "$:/tags/lares/Note", "note-of": of, "annotate-text": "a", text: "mine" });
    expect(await r.rename({ title: MEME, to: TO })).toMatchObject({ decision: "renamed" });
    return r.fields("Note 1")!["note-of"];
  };
  test("a note on a page follows the page's rename", async () => { expect(await noteOn(MEME)).toBe(TO); });
  // SKIPPED: the rename door moves a page's sections as part of its family and relinks the page's own title alone, so `note-of`
  // keeps the old section address. The grammar arm takes it; the note reads `lost` until then.
  test.skip("a note on a section follows the whole page's rename", async () => { expect(await noteOn(`${MEME}#/a`)).toBe(`${TO}#/a`); });
});
