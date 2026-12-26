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
  const note = (of: string, cut: Record<string, string>, title = "Note 1"): void => e.setTiddler({ title, tags: "$:/tags/lares/Note", "note-of": of, "annotate-text": cut["text"]!, "annotate-prefix": cut["prefix"] ?? "", "annotate-suffix": cut["suffix"] ?? "", "annotate-twin": cut["twin"] ?? "", text: "a note's own words" });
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
    e.setTiddler({ title: "static-draws", text: `<$let tv-config-static="yes" currentTiddler="${SECTION}" storyTiddler="${SECTION}"><$transclude $tiddler="${AHU}" $mode="block"/></$let>` });
    const exported = e.wiki.renderTiddler("text/html", "static-draws") as string;
    expect(exported).toContain("holds a stone");
    for (const control of ["lar-margin", "<button", "<a "]) expect(exported).not.toContain(control);
    e = await bootTestWiki(); seat();
    const bare = draw(AHU, SECTION);
    expect(bare).toContain("holds a stone");
    expect(bare).not.toContain("lar-margin");
  });

  test("an edit beside the noted words keeps the note placed by the words alone; CONTROL: words that stood twice when noted read lost", () => {
    note(PAGE, { text: "river runs", prefix: "The ", suffix: " here" });
    edit(PAGE, "runs [[here|Elsewhere]].", "runs [[there|Elsewhere]].");
    expect([place("Note 1"), ask("[[Note 1]lar.note.loose[]]")]).toEqual(["placed", ["Note 1"]]);
    edit(PAGE, "A page", "A page\n\nA river runs too.");
    note(PAGE, { text: "river runs", prefix: "gone ", suffix: " here" });
    expect([place(), ask("[[Note 1]lar.note.loose[]]")], "the words stand twice now").toEqual(["lost", []]);
    const twin = select(PAGE, "A pageA river runs too.The river runs there. ", "A bird sings.", " A bird sings.")!;
    expect(twin["twin"]).toBe("yes");
    note(PAGE, { ...twin, prefix: "gone " });
    edit(PAGE, "A bird sings. A bird sings.", "A bird sings.");
    expect([place(), ask("[[Note 1]lar.note.loose[]]")]).toEqual(["lost", []]);
  });

  /** The popup state the margin of `title` names for itself. */
  const stateOf = (title: string): string => /data-lar-note-state="([^"]+)"/.exec(draw("lar:///ha.ka.ba/lararium/templates/ahu/html", title))![1]!.replace(/&amp;/g, "&");

  test("a selection across two sections reads its refusal code in the popup, and offers no note", () => {
    const state = stateOf(SECTION);
    e.setTiddler({ title: state, text: "(1,2,3,4)" });
    e.setTiddler({ title: `${state}/cut`, text: '{"refused":"two-sections"}' });
    const html = draw("lar:///ha.ka.ba/lararium/templates/ahu/html", SECTION);
    expect(html).toContain("A note rests in one section; select within one");
    expect(html).not.toContain("Note this");
    expect(html).not.toContain("cannot hold a note");
  });

  test("a note being written shows as a card beside its words: one box, Save, Let go, and none of the four fields", () => {
    const AHU = "lar:///ha.ka.ba/lararium/templates/ahu/html";
    expect(draw(AHU, SECTION)).not.toContain("lar-note-card");
    e.setTiddler({ title: "Draft of 'Note 9'", "draft.of": "Note 9", "draft.title": "Note 9", tags: "$:/tags/lares/Note", "lar-note-card": "yes", "lar-note-at": "(10,20,30,12)", "note-of": SECTION, "annotate-text": "holds a stone", "annotate-prefix": "pre ", "annotate-suffix": " post", text: "half a thought" });
    const html = draw(AHU, SECTION);
    expect(html).toContain("lar-note-card");
    expect(html).toContain("top:38px");
    expect(html.match(/<textarea/g)).toHaveLength(1);
    expect(html).toContain("half a thought");
    for (const said of [">Save<", ">Let go<"]) expect(html).toContain(said);
    for (const hidden of ["annotate-", "note-of", "draft."]) expect(html.slice(html.indexOf("lar-note-card") - 100).split("</section>")[0]).not.toContain(hidden);
    e.wiki.deleteTiddler(SECTION);
    expect(draw(LOST, PAGE), "a card whose section left still shows, under its page").toContain("lar-note-card");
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
  test("a note on a section follows the whole page's rename", async () => { expect(await noteOn(`${MEME}#/a`)).toBe(`${TO}#/a`); });
});
