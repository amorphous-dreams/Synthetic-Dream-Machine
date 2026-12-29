/**
 * MARGIN NOTES REST BESIDE THE TEXT (lar:///ha.ka.ba/course/notes-rest-beside-the-text). A note rides an `ah` or a `msg`; the
 * page answers where each one stands, and a note whose words left shows under its page with the words it once pointed at.
 */
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, test } from "vitest";
import { frameCarrier } from "@lararium/memetic-frame";
import { deserializeCarrier } from "../src/deserializer.js";
import type { TW5Engine } from "../src/tw5-vm.js";
import { viewWiki } from "../src/wiki-view.js";
import { followLandings } from "../src/modules/note-landing.js";
import { DAEMON, MEME, rig } from "./door-rig.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const PAGE = "lar:///test/noted", SECTION = `${PAGE}#/first`, LOST = "lar:///ha.ka.ba/lararium/templates/note/lost";
/** Notes on one person's trail, and the answers that landed on it. */
const TRAIL = "lar:///ha.ka.ba/shrine/daemon/trail", N1 = `${TRAIL}/ah/00000001`, N2 = `${TRAIL}/ah/00000002`, MSG = `${TRAIL}/msg/hear/0000000`;
const BODY = "! A page\n\nThe ''river'' runs [[here|Elsewhere]]. A bird sings. A bird sings.\n\n<<~ ahu slot=`#/first`>>\n\nThe section holds a stone.\n\n<<~/ahu>>\n\nWords after.";
const plugin = (name: string): Record<string, unknown> => JSON.parse(readFileSync(new URL(`../plugins/${name}.json`, import.meta.url), "utf8")) as Record<string, unknown>;

describe.skipIf(wikiSkip)(`a note beside the text${skipNote}`, () => {
  let e: TW5Engine;
  const ask = (filter: string): string[] => e.wiki.filterTiddlers(filter) as string[];
  const place = (note = N1): string => ask(`[[${note}]lar.note.place[]]`).join();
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
  const note = (of: string, cut: Record<string, string>, title = N1): void => e.setTiddler({ title, "note-of": of, "annotate-text": cut["text"]!, "annotate-prefix": cut["prefix"] ?? "", "annotate-suffix": cut["suffix"] ?? "", text: "a note's own words" });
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
    expect([place(), ask(`[[${PAGE}]lar.notes[]]`), ask(`[[${PAGE}]lar.notes:family[]]`)]).toEqual(["placed", [], [N1]]);
    e.wiki.deleteTiddler(SECTION);
    expect([place(), ask(`[[${PAGE}]lar.notes:family[lost]]`)]).toEqual(["lost", [N1]]);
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
    note(PAGE, first); note(PAGE, second, N2);
    expect([place(N1), place(N2)]).toEqual(["placed", "placed"]);
    edit(PAGE, "A bird sings. A bird sings.", "A bird sings.");
    expect(place(N2)).toBe("lost");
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
    for (const said of ["This note lost its place", "<q>river runs</q>", "a note's own words", ">Answer<"]) expect(html).toContain(said);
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

  test("a wiki that stands beside the face, holding the face's shadows alone, seats the margin and names itself", () => {
    const beside = viewWiki(e.$tw as never, "camp").wiki as unknown as typeof e.wiki, tw = e.$tw as unknown as { Tiddler: new (fields: Record<string, string>) => never };
    for (const title of [SECTION, "draws"]) beside.addTiddler(new tw.Tiddler({ title, text: title === "draws" ? `${GLOBAL_IMPORT}<$let currentTiddler="${SECTION}" storyTiddler="lar://camp/x" lar-wiki="camp"><$transclude $tiddler="lar:///ha.ka.ba/lararium/templates/ahu/html" $mode="block"/></$let>` : "The section holds a stone." }));
    beside.addTiddler(new tw.Tiddler({ title: N1, "note-of": SECTION, "annotate-text": "holds a stone", text: "camp's own note" }));
    const html = beside.renderTiddler("text/html", "draws") as string;
    expect(html).toContain('data-lar-note-wiki="camp"');
    expect(html).toContain("lar-note-badge");
  });

  test("an edit beside the noted words keeps the note placed by the words alone; CONTROL: words with no neighbour left beside them read lost", () => {
    note(PAGE, { text: "river runs", prefix: "The ", suffix: " here" });
    edit(PAGE, "runs [[here|Elsewhere]].", "runs [[there|Elsewhere]].");
    expect([place(N1), ask(`[[${N1}]lar.note.loose[]]`)]).toEqual(["placed", [N1]]);
    edit(PAGE, "A page", "A page\n\nA river runs too.");
    note(PAGE, { text: "river runs", prefix: "gone ", suffix: " here" });
    expect([place(), ask(`[[${N1}]lar.note.loose[]]`)], "the words stand twice now").toEqual(["lost", []]);
    // Two equal phrases tell apart by their neighbours alone: with one gone, the note of the other loses its place.
    const second = select(PAGE, "A pageA river runs too.The river runs there. A bird sings. ", "A bird sings.", "#/firstThe section holds a stone.Words after.")!;
    note(PAGE, second);
    expect(place()).toBe("placed");
    edit(PAGE, "A bird sings. A bird sings.", "A bird sings.");
    expect([place(), ask(`[[${N1}]lar.note.loose[]]`)]).toEqual(["lost", []]);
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
    e.setTiddler({ title: "Draft of 'note 9'", "draft.of": "note 9", "draft.title": "note 9", "lar-note-card": "yes", "note-of": SECTION, "annotate-text": "holds a stone", "annotate-prefix": "pre ", "annotate-suffix": " post", text: "half a thought" });
    const html = draw(AHU, SECTION);
    expect(html).toContain("lar-note-card");
    expect(html.match(/<textarea/g)).toHaveLength(1);
    expect(html).toContain("half a thought");
    for (const said of [">Save<", ">Let go<"]) expect(html).toContain(said);
    for (const hidden of ["annotate-", "note-of", "draft."]) expect(html.slice(html.indexOf("lar-note-card") - 100).split("</section>")[0]).not.toContain(hidden);
    e.wiki.deleteTiddler(SECTION);
    expect(draw(LOST, PAGE), "a card whose section left still shows, under its page").toContain("lar-note-card");
  });

  /** The margin's rail as the page draws it, without the body beside it. */
  const rail = (title = SECTION): string => /<div class="lar-note-rail"[\s\S]*$/.exec(draw("lar:///ha.ka.ba/lararium/templates/ahu/html", title))?.[0].split('<div class="lar-note-popup"')[0] ?? "";
  /** Unfold a note as a press on its badge does. */
  const unfold = (title: string, of = SECTION): void => { e.setTiddler({ title: "$:/temp/lares/note/open", text: `${/data-lar-note-at="([^"]+)"/.exec(draw("lar:///ha.ka.ba/lararium/templates/ahu/html", of))![1]!} ${title}` }); };
  const glyph = (rest: string): string => `lar:///house.${rest}`;

  test("a placed note rests as one badge in the margin, folded; unfolded, it shows its words", () => {
    expect(rail()).not.toContain("lar-note-badge");
    note(SECTION, { text: "holds a stone" });
    const folded = rail();
    expect(folded.match(/lar-note-badge/g)).toHaveLength(1);
    expect(folded).toContain('data-lar-note="' + N1 + '"');
    expect(folded).toContain('aria-expanded="false"');
    expect(folded).not.toContain("a note's own words");
    unfold(N1);
    const open = rail();
    expect(open).toContain('aria-expanded="true"');
    for (const said of ["lar-note-aside", "a note's own words", ">Answer<"]) expect(open).toContain(said);
    expect(open).not.toContain("<textarea");
  });

  test("a lost note draws a hollow badge in the lost block, and none in the margin", () => {
    note(SECTION, { text: "holds a stone" });
    expect(draw(LOST, PAGE)).not.toContain("lar-note-badge");
    edit(SECTION, "holds a stone", "held a stone");
    expect(rail()).not.toContain("lar-note-badge");
    expect(draw(LOST, PAGE)).toContain("lar-note-badge-hollow");
  });

  test("a badge draws a quill; a note naming its signer's digest draws a glyph grown from it, the same digest the same glyph", () => {
    note(SECTION, { text: "holds a stone" });
    expect(rail()).toContain("lar-glyph-quill");
    const signed = (digest: string): string => { e.setTiddler({ ...e.wiki.getTiddler(N1)!.getFieldStrings(), "signer-digest": digest } as never); return /<svg[\s\S]*?<\/svg>/.exec(rail())![0]; };
    const one = signed("9r3v6oNx7t4a");
    expect(one).toContain("lar-glyph-grown");
    expect(signed("9r3v6oNx7t4a")).toBe(one);
    expect(signed("0d83ceaf99a4")).not.toBe(one);
    expect(rail(), "the page never prints the digest").not.toContain("0d83ceaf99a4");
  });

  test("one replaced glyph tiddler changes the badge that draws it, and no other", () => {
    note(SECTION, { text: "holds a stone" });
    e.setTiddler({ title: glyph("mark.quill"), text: "<b>my own quill</b>" });
    expect(rail()).toContain("my own quill");
  });

  test("every house Persona holds one glyph tiddler, its initial in the rubric's circle", () => {
    const roles = ["gatekeeper", "lorekeeper", "scryer", "council", "muse", "artificer", "advocate", "diplomat", "pedagogue", "hierophant", "triage", "stranger", "liminal"];
    expect(ask(`[all[shadows+tiddlers]prefix[${glyph("persona.")}]removeprefix[${glyph("persona.")}]]`).sort()).toEqual([...roles].sort());
    const drawn = roles.map((role) => draw(glyph(`persona.${role}`), PAGE));
    for (const [i, role] of roles.entries()) expect(drawn[i]).toMatch(new RegExp(`lar-glyph-persona[\\s\\S]*<text[^>]*>${role[0]!.toUpperCase()}`));
    expect(new Set(drawn).size, "two Personas sharing an initial still read apart").toBe(roles.length);
  });

  test("inside an unfolded note each house Persona's line leads with its glyph; other lines, a stranger's name and a fence stay bare", () => {
    note(SECTION, { text: "holds a stone" });
    const says = (text: string): string => { e.setTiddler({ ...e.wiki.getTiddler(N1)!.getFieldStrings(), text } as never); unfold(N1); return rail(); };
    const two = says("A plain line.\n\nMap-Wisp (Scryer): the ''bridge'' shortens it.\nLares (Stranger): For whom?");
    expect(two.match(/lar-glyph-persona/g)).toHaveLength(2);
    expect(two).toMatch(/lar-glyph-persona[\s\S]*>S[a-z]?<[\s\S]*Map-Wisp \(Scryer\): the <strong>bridge<\/strong>/);
    expect(two.indexOf("A plain line")).toBeLessThan(two.indexOf("lar-glyph-persona"));
    for (const bare of ["Someone (Plumber): hello", "Note (aside): hello", "```\nMap-Wisp (Scryer): quoted\n```", "it says, Map-Wisp (Scryer): inside a line"]) expect(says(bare), bare).not.toContain("lar-glyph-persona");
  });

  type Answer = (word: string, params: Record<string, string>) => Record<string, unknown>;
  /** Press a drawn template's button as the core's click handler does; `door` stands for the house and answers each call. */
  const press = async (variables: Record<string, string>, template: string, named: string, door: Answer): Promise<void> => {
    type Drawn = { children: Drawn[]; getAttribute(name: string): string; invokeActionString(actions: string, widget: unknown, event: null): void; invokeActions(widget: unknown, event: null): void };
    const tw = e.$tw as unknown as { lares: { call: unknown }; wiki: { makeWidget(parser: unknown, options: unknown): Drawn & { render(at: unknown, next: null): void }; parseText(type: string, text: string): unknown }; fakeDocument: { createElement(tag: string): unknown } };
    tw.lares.call = async (word: string, params: Record<string, string>) => door(word, params);
    const root = tw.wiki.makeWidget(tw.wiki.parseText("text/vnd.tiddlywiki", `${GLOBAL_IMPORT}<$transclude $tiddler="lar:///ha.ka.ba/lararium/templates/note/${template}" $mode="block"/>`), { document: tw.fakeDocument, variables });
    root.render(tw.fakeDocument.createElement("div"), null);
    const find = (at: Drawn): Drawn | undefined => (at.getAttribute?.("class") ?? "").split(" ").includes(named) ? at : at.children.map(find).find(Boolean);
    const button = find(root);
    expect(button, named).toBeDefined();
    button!.invokeActions(button, null);
    if (button!.getAttribute("actions")) button!.invokeActionString(button!.getAttribute("actions"), button, null);
    await new Promise((resolve) => setImmediate(resolve));
  };
  const letGo = async (title: string, door: Answer): Promise<void> => press({ note: title, root: title }, "thread", "lar-note-release", door);
  const refuse = (reason: string) => (): never => { throw Object.assign(new Error("the door's own words"), { reason }); };
  const DRAFT = "Draft of 'note 9'";
  const drafted = (more: Record<string, string> = {}): void => e.setTiddler({ title: DRAFT, "draft.of": "note 9", "draft.title": "note 9", "lar-note-card": "yes", "note-of": SECTION, "annotate-text": "holds a stone", "annotate-prefix": "section ", "annotate-suffix": ".", text: "half a thought", ...more });

  test("Save calls the breath door and mints nothing; the draft waits until the landed note stands", async () => {
    followLandings(e.wiki as never);
    drafted();
    const calls: unknown[] = [];
    await press({ draft: DRAFT }, "card", "lar-note-save", (word, params) => { calls.push([word, params]); return { wrote: [N1], human: `stands: ${N1}` }; });
    expect(calls).toEqual([["lar:///face.spirit.breathes", { title: "lar:///ha.ka.ba/shrine/daemon", words: "half a thought", "note-of": SECTION, "annotate-text": "holds a stone", "annotate-prefix": "section ", "annotate-suffix": "." }]]);
    expect([ask("[[]lar.notes:every[]]"), e.wiki.tiddlerExists(DRAFT)], "the page mints no note").toEqual([[], true]);
    expect(rail()).toContain('data-code="landed"');
    note(SECTION, { text: "holds a stone" });
    await expect.poll(() => e.wiki.tiddlerExists(DRAFT)).toBe(false);
    expect(ask("[[]lar.notes:every,writing[]]")).toEqual([]);
    expect(rail()).toContain("lar-note-badge");
  });

  test("in a wiki beside the face, Save names that wiki, its landed address clears the draft, and Answer stands", async () => {
    followLandings(e.wiki as never);
    drafted();
    const calls: Array<Record<string, string>> = [];
    await press({ draft: DRAFT, "lar-wiki": "camp" }, "card", "lar-note-save", (_word, params) => { calls.push(params); return { wrote: [N1.replace("lar:///", "lar://camp/")] }; });
    expect(calls[0]!["title"]).toBe("lar://camp/ha.ka.ba/shrine/daemon");
    note(SECTION, { text: "holds a stone" });
    await expect.poll(() => e.wiki.tiddlerExists(DRAFT)).toBe(false);
    e.setTiddler({ title: "foot", text: `${GLOBAL_IMPORT}<$let note="${N1}" lar-wiki="camp"><$transclude $tiddler="lar:///ha.ka.ba/lararium/templates/note/thread" $mode="block"/></$let>` });
    const foot = e.wiki.renderTiddler("text/html", "foot") as string;
    expect(foot).toContain("lar-note-answer");
  });

  test("a landed address that names a realm clears the draft as one that names a wiki does", async () => {
    followLandings(e.wiki as never);
    drafted();
    await press({ draft: DRAFT, "lar-wiki": "camp" }, "card", "lar-note-save", () => ({ wrote: [`forge:${N1}`] }));
    note(SECTION, { text: "holds a stone" });
    await expect.poll(() => e.wiki.tiddlerExists(DRAFT)).toBe(false);
  });

  test("on the face's own wiki, which seats no carrier, a press knocks on the herm's door and spells its own wiki", async () => {
    drafted();
    e.setTiddler({ title: "$:/temp/lares/wikis", here: "daemon" });
    e.setTiddler({ title: "$:/temp/lares/wikis/herm", status: "open" });
    const calls: unknown[] = [], lares = (e.$tw as unknown as { lares: Record<string, unknown> }).lares;
    lares["wikis"] = { get: () => ({ wiki: { callDoor: async (word: string, params: Record<string, string>) => { calls.push([word, params["title"]]); return { wrote: [N1] }; } } }) };
    const never: Answer = () => { throw new Error("the page's own door stands empty"); };
    await press({ draft: DRAFT }, "card", "lar-note-save", never);
    note(SECTION, { text: "holds a stone" });
    e.wiki.addTiddler({ title: "$:/status/UserName", text: "trail" });
    await letGo(N1, never);
    expect(calls).toEqual([["lar:///face.spirit.breathes", "lar://daemon/ha.ka.ba/shrine/daemon"], ["lar:///engine.record.removes", N1.replace("lar:///", "lar://daemon/")]]);
  });

  test("a refusal reads by its code and keeps the words; a note that already stands says so", async () => {
    followLandings(e.wiki as never);
    drafted();
    await press({ draft: DRAFT }, "card", "lar-note-save", refuse("speaker-unknown"));
    expect(rail()).toMatch(/data-code="speaker-unknown">Wear a face to leave a note\. Your words stay here\./);
    await press({ draft: DRAFT }, "card", "lar-note-save", refuse("bag-shut"));
    expect(rail()).toMatch(/data-code="bag-shut">The house did not take it\. bag-shut: /);
    await press({ draft: DRAFT }, "card", "lar-note-save", () => ({ decision: "refused", refusal: "tiddler-sealed", why: "tiddler-sealed: the note rests sealed", has: "<<~ has name=x>>" }));
    expect(rail(), "a refusal inside an answer reads the same way").toMatch(/data-code="tiddler-sealed">The house did not take it\. tiddler-sealed: the note rests sealed Your words/);
    await press({ draft: DRAFT }, "card", "lar-note-save", () => ({ wrote: [], human: "stands" }));
    expect(rail()).toMatch(/data-code="note-stands">This same note already stands/);
    expect(rail()).toContain("half a thought");
    expect(e.wiki.getTiddlerText(DRAFT)).toBe("half a thought");
  });

  test("an answer asks who speaks, then rides the msg door with the passage and the note it answers", async () => {
    note(SECTION, { text: "holds a stone", prefix: "section ", suffix: "." });
    unfold(N1);
    const calls: Array<[string, Record<string, string>]> = [], door: Answer = (word, params) => { calls.push([word, params]); return word.includes("breathes") ? { wrote: [] } : { decision: "exists", title: `${MSG}1` }; };
    await press({ note: N1 }, "thread", "lar-note-answer", refuse("speaker-unknown"));
    expect(rail()).toContain('data-code="speaker-unknown"');
    expect(rail(), "no face, no Send").not.toContain("lar-note-send");
    e.wiki.deleteTiddler("$:/temp/lares/note/speaks");
    await press({ note: N1 }, "thread", "lar-note-answer", door);
    expect(calls.pop()).toEqual(["lar:///face.spirit.breathes", { title: "lar:///ha.ka.ba/shrine/daemon", words: "-", hear: "home" }]);
    const card = ask("[[]lar.notes:every,writing[]]")[0]!;
    expect(ask(`[[${SECTION}]lar.notes:writing[]]`), "an answer's card draws inside the note").toEqual([]);
    expect(rail().match(/<textarea/g)).toHaveLength(1);
    e.setTiddler({ ...e.wiki.getTiddler(card)!.getFieldStrings(), text: "because it sank" } as never);
    await press({ draft: card }, "card", "lar-note-send", door);
    expect(calls.pop()).toEqual(["lar:///engine.msg.lands", { stream: "daemon", to: TRAIL, note: "because it sank", "caused-by": N1, "note-of": SECTION, "annotate-text": "holds a stone", "annotate-prefix": "section ", "annotate-suffix": "." }]);
    expect(rail()).toContain('data-code="note-stands"');
    e.wiki.deleteTiddler(N1);
    expect(ask(`[[${SECTION}]lar.notes:writing[]]`), "a card whose note left stands on its own").toEqual([card]);
  });

  test("an answer goes to the trail its note stands on, by that trail's address in the note's wiki; a landing there clears the draft", async () => {
    followLandings(e.wiki as never);
    const stream = "lar:///ha.ka.ba/shrine/spirit/tern/river.runs.on";
    for (const [cause, to] of [[N1, TRAIL], [`${MSG}b`, TRAIL], [`${stream}/ah/00000001`, stream], [`${stream}/hum/00000001`, stream], ["lar:///ha.ka.ba/shrine/spirit/tern/ah/00000001", "lar:///ha.ka.ba/shrine/spirit/tern"], ["Room 4", "lar:///ha.ka.ba/shrine/daemon"]] as const) {
      drafted({ "caused-by": cause.includes(" ") ? `[[${cause}]]` : cause });
      e.setTiddler({ title: "$:/temp/lares/note/speaks", band: "answered" });
      const calls: Array<Record<string, string>> = [], landed = `${to}/msg/hear/0000000z`;
      await press({ draft: DRAFT, "lar-wiki": "camp" }, "card", "lar-note-send", (_word, params) => { calls.push(params); return { decision: "put", title: landed.replace("lar:///", "lar://camp/") }; });
      expect(calls.map((call) => call["to"]), cause).toEqual([to.replace("lar:///", "lar://camp/")]);
      e.setTiddler({ title: landed, text: "it landed" });
      await expect.poll(() => e.wiki.tiddlerExists(DRAFT)).toBe(false);
      e.wiki.deleteTiddler(landed);
    }
  });

  const answer = (title: string, cause: string, more: Record<string, string> = {}): void => e.setTiddler({ title, stream: "daemon-trail", "msg-from": TRAIL, note: `words of ${title.slice(-1)}`, "caused-by": cause, "note-of": SECTION, "annotate-text": "holds a stone", ...more });

  test("answers stack under the note they answer, by who answered whom, then by title, and never by a date; one badge stands for all", () => {
    note(SECTION, { text: "holds a stone" });
    answer(`${MSG}b`, N1, { created: "20280101000000000" });
    answer(`${MSG}c`, N1, { created: "20270101120000000" });
    answer(`${MSG}a`, `${MSG}b`, { created: "20250101000000000" });
    e.setTiddler({ title: `${MSG}d`, stream: "tern", note: "no passage", "caused-by": `${MSG}c` });
    expect(ask(`[[${N1}]lar.note.thread[]]`)).toEqual([`1 ${MSG}b`, `2 ${MSG}a`, `1 ${MSG}c`, `2 ${MSG}d`]);
    expect(ask(`[[${SECTION}]lar.notes[]]`)).toEqual([N1]);
    unfold(N1);
    const html = rail();
    expect(html.match(/<button[^>]*lar-note-badge/g)).toHaveLength(1);
    expect(["b", "a", "c", "no passage"].map((said) => html.indexOf(said.length > 1 ? said : `words of ${said}`))).toSatisfy((at: number[]) => at.every((n, i) => n > (at[i - 1] ?? 0)));
    expect(html).toContain("2027-01-01");
    expect(html, "a Spirit's answer names its writer").toContain(">tern<");
    expect(html, "a person's key stays out of view").not.toContain("daemon-trail<");
    e.wiki.deleteTiddler(N1);
    expect(ask(`[[${SECTION}]lar.notes[]]`).sort(), "answers whose note left stand on their own").toEqual([`${MSG}b`, `${MSG}c`]);
    answer(`${MSG}x`, `${MSG}y`); answer(`${MSG}y`, `${MSG}x`);
    expect(ask(`[[${SECTION}]lar.notes[]]`), "a ring still shows").toContain(`${MSG}x`);
  });

  test("letting go rides the doors: one's own note, one's own answer, and nothing an answer names", async () => {
    note(SECTION, { text: "holds a stone" });
    unfold(N1);
    const wears = (id: string | null): void => { if (id === null) e.wiki.deleteTiddler("$:/status/UserName"); else e.wiki.addTiddler({ title: "$:/status/UserName", text: id }); };
    for (const other of [null, "someone-else", "tra"]) {
      wears(other);
      expect([rail().includes("Only the face that wrote this note can let it go"), rail().includes(">Let this note go<")], `the wiki names ${other}`).toEqual([true, false]);
    }
    wears("trail");
    expect(rail()).toContain(">Let this note go<");
    const calls: unknown[] = [], door: Answer = (word, params) => { calls.push([word, params]); return { decision: "removed" }; };
    await letGo(N1, door);
    expect(calls.pop()).toEqual(["lar:///engine.record.removes", { title: N1, way: "reveal" }]);
    expect(e.wiki.tiddlerExists(N1), "the page deletes nothing itself").toBe(true);
    answer(`${MSG}b`, N1);
    unfold(N1);
    expect(rail()).toContain("An answer names this, so it stays");
    expect(rail()).not.toContain(">Let this note go<");
    await letGo(`${MSG}b`, door);
    expect(calls.pop()).toEqual(["lar:///engine.msg.lands", { stream: "daemon", mu: "00", title: `${MSG}b` }]);
    await press({ note: `${MSG}b`, root: `${MSG}b`, "lar-wiki": "camp" }, "thread", "lar-note-release", door);
    expect((calls.pop() as [string, Record<string, string>])[1]["title"], "an answer beside the face leaves by its address there").toBe(`${MSG}b`.replace("lar:///", "lar://camp/"));
    for (const [key, from] of [[null, TRAIL], ["trail", `${TRAIL}s`], ["trail", "camp:lar:///ha.ka.ba/shrine/spirit/tern/river.runs.on"], ["trail", "camp:lar:///ha.ka.ba/shrine/daemon/trail"]] as const) {
      wears(key); answer(`${MSG}b`, N1, { "msg-from": from });
      expect([rail().includes(">Let this answer go<"), ask(`[[${MSG}b]lar.note.mine[]]`)], `${key} reads an answer from ${from}`).toEqual([false, []]);
      expect(rail(), "the line on a note's own face speaks for notes alone").not.toContain("Only the face that wrote this note");
    }
    wears("trail"); answer(`${MSG}b`, N1);
    for (const [code, said] of [["msg-answered", "An answer stands under this one"], ["msg-not-yours", "only they can take it back"], ["bag-shut", "It stays. bag-shut: "]] as const) {
      await letGo(`${MSG}b`, refuse(code));
      expect(rail()).toContain(`data-code="${code}"`);
      expect(rail()).toContain(said);
    }
    await letGo(`${MSG}b`, () => ({ decision: "refused", refusal: "delete-mode-needed", why: "delete-mode-needed: name what happens", has: "<<~ has name=x>>" }));
    expect(rail()).toContain('data-code="delete-mode-needed">It stays. delete-mode-needed: name what happens');
  });

  test("placing a lost note again asks the put door for the note's own fields", async () => {
    note(SECTION, { text: "gone words" });
    const state = stateOf(SECTION);
    e.setTiddler({ title: `${state}/cut`, text: JSON.stringify({ text: "a stone", prefix: "holds ", suffix: "." }) });
    const calls: unknown[] = [], tw = e.$tw as unknown as { lares: { call: unknown }; rootWidget: { invokeActionString(actions: string): void } };
    tw.lares.call = async (...call: unknown[]) => { calls.push(call); return {}; };
    tw.rootWidget.invokeActionString(`\\import lar:///ha.ka.ba/lararium/templates/note/margin\n<$let lar-note-select="${state}" currentTiddler="${SECTION}" note="${N1}"><<lar-note-replace>></$let>`);
    expect(calls).toEqual([["lar:///engine.record.puts", { title: N1, fields: JSON.stringify({ "note-of": SECTION, "annotate-text": "a stone", "annotate-prefix": "holds ", "annotate-suffix": "." }) }]]);
    expect(place(), "the page moves nothing itself").toBe("lost");
  });

  test("the fields alone say which notes stand and which a hand still writes, wherever a note rests", () => {
    note(SECTION, { text: "holds a stone" });
    note(PAGE, { text: "gone words" }, "Room 4");
    drafted();
    expect(ask("[[]lar.notes:every[]]")).toEqual(["Room 4", N1]);
    expect(ask("[[]lar.notes:every[lost]]")).toEqual(["Room 4"]);
    expect(ask("[[]lar.notes:every,writing[]]")).toEqual([DRAFT]);
    expect([ask(`[[${SECTION}]lar.notes[]]`), ask(`[[${SECTION}]lar.notes:writing[]]`), ask(`[[${PAGE}]lar.notes:writing[]]`), ask(`[[${PAGE}]lar.notes:family,writing[]]`)]).toEqual([[N1], [DRAFT], [], [DRAFT]]);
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
    await r.seat(DAEMON, { title: N1, "note-of": of, "annotate-text": "a", text: "mine" });
    expect(await r.rename({ title: MEME, to: TO })).toMatchObject({ decision: "renamed" });
    return r.fields(N1)!["note-of"];
  };
  test("a note on a page follows the page's rename", async () => { expect(await noteOn(MEME)).toBe(TO); });
  test("a note on a section follows the whole page's rename", async () => { expect(await noteOn(`${MEME}#/a`)).toBe(`${TO}#/a`); });
});
