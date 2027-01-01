/**
 * WIKIS BESIDE THE FACE, on one page. The engine belongs to the face's wiki (`daemon` here); `camp` and `yard` open beside it, each
 * over a record port of its own. These tests drive the vendored TW5 core's navigator inside a `<$lar-wiki>` scope the way the page's buttons do
 * (`tm-navigate`, `tm-edit-tiddler`, `tm-save-tiddler`, `tm-delete-tiddler`, `tm-new-tiddler`) and read what each port carried.
 */
import { bookOf, idOf } from "../../lararium-mesh/tests/support/names.js";
import { describe, expect, test } from "vitest";
import { makeGlassPortAdaptor, SAVING_PREFIX } from "../src/glass-port-adaptor.js";
import { pinTitle, placeOfAddress, standWikisBeside, wikiStateTitle } from "../src/wikis-beside.js";
import { addressIn, isFarPage, namesPlace, WIKIS_OPEN_TITLE } from "../src/beside-scope.js";
import { makeSwitcherStateReactor } from "../src/daemon-ui-tiddlers.js";
import { viewWiki } from "../src/wiki-view.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

type Wire = { title: string; fields: Record<string, string>; tombstone?: boolean; mode?: string; renamedTo?: string };
const turn = async (): Promise<void> => { for (let i = 0; i < 6; i++) await new Promise((resolve) => setTimeout(resolve, 0)); };

/** A road that records what a port sends, with the island's end in the test's hand. */
function road(portId: string) {
  const sent: Array<Record<string, any>> = [];
  /** The saves the house's door carried to this wiki, as the title and fields each said. */
  const calls: Wire[] = [];
  const listeners = new Set<(message: any) => void>();
  const hear = (message: Record<string, unknown>): void => { for (const listener of [...listeners]) listener({ portId, ...message }); };
  return {
    sent, hear, calls,
    transport: {
      send(message: Record<string, any>) {
        sent.push(message);
      },
      onMessage(listener: (message: any) => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    },
    writes: (): Wire[] => [...calls],
    types: (): string[] => sent.map((message) => String(message["type"])),
    snapshot(records: Array<{ title: string; fields: Record<string, string> }>) {
      hear({ type: "port:snapshot", i: 1, n: 1, records });
    },
  };
}
type Road = ReturnType<typeof road>;

const CAMP = [
  { title: "$:/DefaultTiddlers", fields: { text: "[[Room 4]]" } },
  { title: "Room 4", fields: { text: "the hall: [[Room 5]] and <$list filter=\"[tag[npc]]\"><<currentTiddler>>;</$list>" } },
  { title: "Room 5", fields: { text: "CAMP room five" } },
  { title: "Goblin", fields: { text: "a camp npc", tags: "npc" } },
];

/** The house's door over the recorded roads: each call rests on the road of the wiki its address names, and lands. */
const doorOver = (roads: Map<string, Road>) => async (word: string, params: Readonly<Record<string, string>>) => {
  const place = placeOfAddress(params["title"]!)!;
  if (word === "rename") {
    roads.get(place.word)!.calls.push({ title: place.title, fields: {}, renamedTo: placeOfAddress(params["to"]!)!.title });
    return { status: "answered" as const, answer: { decision: "renamed" } };
  }
  roads.get(place.word)!.calls.push(word === "delete" ? { title: place.title, fields: {}, tombstone: true }
    : { title: place.title, fields: { ...JSON.parse(params["fields"]!), ...(params["text"] === undefined ? {} : { text: params["text"] }) } });
  return { status: "answered" as const, answer: { decision: word === "delete" ? "removed" : "put" } };
};
async function page(wake?: (word: string) => Promise<string | null>, rested: Array<Record<string, string>> = []) {
  const engine = await bootTestWiki({ tiddlers: [...rested, { title: "Room 5", text: "FACE room five" }, { title: "Home", text: "the face's home" }] });
  const tw = engine.$tw as any;
  (tw.lares ??= {}).here = "daemon";
  /** The reader's own names book, which this page holds: `words` as `bookOf` takes them. */
  const keeps = (...words: string[]): void => { const mine = bookOf(...words); for (const title of mine.titles()) tw.wiki.addTiddler(new tw.Tiddler(mine.page(title))); };
  const roads = new Map<string, Road>();
  const face = road("port-daemon");
  const faceAdaptor = makeGlassPortAdaptor({ wiki: tw.wiki, Tiddler: tw.Tiddler, transport: face.transport as never, portId: "port-daemon", wikiUri: "daemon", actor: "me", width: "full" });
  face.snapshot([]);
  await turn();
  const released: string[] = [], heard = new Map<string, (event: { param?: string }) => unknown>(), root = tw.rootWidget;
  tw.rootWidget = { addEventListener: (type: string, handler: (event: { param?: string }) => unknown) => { heard.set(type, handler); root?.addEventListener(type, handler); } };
  const wikis = standWikisBeside(tw, {
    here: "daemon",
    door: doorOver(roads),
    port(word) {
      const made = road(`port-${word}`);
      roads.set(word, made);
      return { transport: made.transport as never, portId: `port-${word}`, wikiUri: word, actor: "me", width: "full" };
    },
    released: (word) => { released.push(word); },
    ...(wake ? { wake } : {}),
  });
  tw.rootWidget = root;
  /** Press a button of the page that sends the wikis' door one message. */
  const press = (type: string, param: string): void => { heard.get(type)!({ param }); };
  /** Render wikitext in the face's store, under a face navigator, into a fake DOM node. */
  const paint = (wikitext: string) => {
    const container = tw.fakeDocument.createElement("div");
    const root = tw.wiki.makeWidget(tw.wiki.parseText("text/vnd.tiddlywiki", `<$navigator story="$:/StoryList" history="$:/HistoryList">\n\n${wikitext}\n\n</$navigator>`), { document: tw.fakeDocument });
    root.render(container, null);
    return { root, html: (): string => String(container.innerHTML) };
  };
  const find = (widget: any, test: (widget: any) => boolean): any => {
    if (test(widget)) return widget;
    for (const child of widget.children ?? []) { const found = find(child, test); if (found) return found; }
    return null;
  };
  const story = (wiki: any): string[] => wiki.getTiddlerList("$:/StoryList");
  const openCamp = async () => {
    const camp = wikis.pin("camp")!;
    await turn();
    roads.get("camp")!.snapshot(CAMP);
    await turn();
    return camp;
  };
  return { tw, wikis, roads, face, faceAdaptor, released, paint, find, story, openCamp, keeps, press };
}

describe.skipIf(wikiSkip)(`wikis stand beside the face, each over its own port${skipNote}`, () => {
  test("an address names its wiki and the title inside it", () => {
    expect(placeOfAddress("lar://camp/")).toEqual({ word: "camp", title: "" });
    expect(placeOfAddress("camp")).toEqual({ word: "camp", title: "" });
    expect(placeOfAddress("lar://camp/#Room%204")).toEqual({ word: "camp", title: "Room 4" });
    expect(placeOfAddress("lar://camp/ha.ka.ba/notes/a")).toEqual({ word: "camp", title: "lar:///ha.ka.ba/notes/a" });
    expect(placeOfAddress(addressIn("camp", "$:/config/x"))).toEqual({ word: "camp", title: "$:/config/x" });
    // A blank wiki reads here, and a realm or a speaker names a place this door leaves to the vessel.
    expect(placeOfAddress("lar:///ha.ka.ba/notes")).toBeNull();
    expect(placeOfAddress("elyncia:lar://crossroads/")).toBeNull();
    // The herm realm, which every face holds natively: a blank wiki falls to the realm's own.
    expect(placeOfAddress("herm:lar:///")).toEqual({ word: "herm", title: "" });
    expect(placeOfAddress("herm:lar://crossroads/")).toEqual({ word: "crossroads", title: "" });
    expect(placeOfAddress("Room 4")).toBeNull();
  });

  test("a wiki beside asks before it deletes: the page draws its question once, and the answer reaches that wiki alone", async () => {
    const { tw, paint, find, roads, openCamp } = await page();
    const camp = await openCamp();
    // Two places draw the wiki, and the page's own parts hang on the page-template tag, beside the root's own list of questions.
    const { root, html } = paint(`<$lar-wiki address="lar://camp/">{{Room 4}}</$lar-wiki> <$lar-wiki address="lar://camp/">{{Goblin}}</$lar-wiki>\n\n<$list filter="[all[shadows+tiddlers]tag[$:/tags/PageTemplate]prefix[lar:///ha.ka.ba/lararium/tw5/ui/far-questions]]"><$transclude mode="inline"/></$list>\n\n{{$:/core/ui/Confirmations}}`);
    root.parentWidget = tw.rootWidget;   // as a page hangs beneath it, where TiddlyWiki hears `tm-confirm`
    const asked = () => html().split('class="tc-confirm-message"').length - 1;
    const from = find(root, (widget) => widget.parseTreeNode?.type === "link" && widget.wiki === camp.wiki);
    const answer = async (word: string): Promise<void> => {
      const button = find(root, (widget) => widget.parseTreeNode?.type === "button" && String(widget.domNodes?.[0]?.getAttribute?.("class") ?? "").includes(word));
      expect(button, word).toBeTruthy();
      button.invokeActionString(button.actions, button, {}, {}); await turn();
    };
    const ask = async (): Promise<void> => { from.dispatchEvent({ type: "tm-delete-tiddler", param: "Room 5", tiddlerTitle: "Room 5", widget: from }); await turn(); };
    await ask();
    expect([asked(), camp.wiki.tiddlerExists("Room 5")]).toEqual([1, true]);
    expect(html(), "the dialog names the wiki that asks").toMatch(/class="lar-far-question" style="--lar-asks:(?:"|&quot;)camp/);
    await answer("tc-confirm-decline");
    expect([asked(), camp.wiki.tiddlerExists("Room 5")]).toEqual([0, true]);
    await ask();
    expect(roads.get("camp")!.writes(), "a question travels to no wiki").toEqual([]);
    await answer("tc-confirm-accept");
    expect([asked(), camp.wiki.tiddlerExists("Room 5"), tw.wiki.getTiddlerText("Room 5"), roads.get("camp")!.writes().map(({ title, mode }) => [title, mode])]).toEqual([0, false, "FACE room five", [["Room 5", undefined]]]);
  });

  test("a wiki opens on demand over its own port, and the page lists it as a wiki", async () => {
    const { tw, wikis, roads, openCamp } = await page();
    expect(wikis.list()).toEqual([]);
    const camp = await openCamp();
    expect(roads.get("camp")!.sent[0]).toMatchObject({ type: "port:open", wikiUri: "camp", portId: "port-camp" });
    expect(camp.status).toBe("open");
    expect(camp.wiki.getTiddlerText("Room 5")).toBe("CAMP room five");
    expect(tw.wiki.getTiddlerText("Room 5")).toBe("FACE room five");
    expect(tw.wiki.getTiddler(wikiStateTitle("camp")).fields).toMatchObject({ wiki: "camp", address: "lar://camp/", rank: "pinned", status: "open" });
    // Several stand at once; asking again opens no second port.
    wikis.open("yard"); wikis.open("camp");
    await turn();
    expect([...roads.keys()]).toEqual(["camp", "yard"]);
    expect(tw.wiki.getTiddlerList(WIKIS_OPEN_TITLE)).toEqual(["camp", "yard"]);
    expect(wikis.get("yard")!.rank).toBe("loaded");
    // The face's own word, and a word outside the grammar, open nothing.
    expect(wikis.open("daemon")).toBeNull();
    expect(wikis.open("Not A Word")).toBeNull();
  });

  test("a save goes by its wiki: whole tiddlers through the house's door, nothing on that wiki's port or the face's", async () => {
    const { tw, roads, face, openCamp } = await page();
    const camp = await openCamp();
    const before = face.sent.length;
    const asked = roads.get("camp")!.sent.length;
    camp.wiki.addTiddler(new tw.Tiddler({ title: "Room 6", text: "a new room", tags: "npc [[two words]]" }));
    await turn();
    expect(roads.get("camp")!.writes()).toEqual([{ title: "Room 6", fields: { text: "a new room", tags: "npc [[two words]]" } }]);
    expect(face.sent.slice(before)).toEqual([]);
    // The face's own save leaves by the face's own shore, so no port carries it and no other wiki hears it.
    tw.wiki.addTiddler(new tw.Tiddler({ title: "Home", text: "the face's home, edited" }));
    await turn();
    expect([face.sent.slice(before), roads.get("camp")!.sent.slice(asked), roads.get("camp")!.writes().length]).toEqual([[], [], 1]);
  });

  test("RED: a reader signs each wiki beside by the id it holds there, in a save and in a draft; no id from home crosses", async () => {
    const { tw, wikis, roads, find } = await page(), HOME = "aaaaaaaaaaaa", ids: Record<string, string> = { camp: "bbbbbbbbbbbb", yard: "cccccccccccc" };
    const word = (more: Record<string, string>): void => { tw.wiki.addTiddler(new tw.Tiddler({ title: "$:/temp/lares/switcher", ...Object.fromEntries(Object.entries(more).map(([slug, id]) => [`user-id-${slug}`, id])) })); };
    tw.wiki.addTiddler(new tw.Tiddler({ title: "$:/status/UserName", text: HOME }));
    word({ daemon: HOME, ...ids });
    /** Found a page as the person's own buttons do, and leave a second one open in its draft. */
    const hand = async (wiki: any, name: string): Promise<string> => {
      const root = wiki.makeWidget(wiki.parseText("text/vnd.tiddlywiki", `<$navigator story="$:/StoryList" history="$:/HistoryList"><$button message="tm-new-tiddler">x</$button></$navigator>`), { document: tw.fakeDocument });
      root.render(tw.fakeDocument.createElement("div"), null);
      const button = find(root, (widget) => widget.parseTreeNode?.type === "button");
      const press = async (event: Record<string, unknown>): Promise<void> => { button.dispatchEvent({ widget: button, ...event }); await turn(); };
      const draft = (): string => wiki.filterTiddlers("[all[tiddlers]has[draft.of]field:draft.title<name>]", { getVariable: () => name })[0]!;
      await press({ type: "tm-new-tiddler", paramObject: { title: name, text: "words" } });
      await press({ type: "tm-save-tiddler", param: draft(), tiddlerTitle: draft() });
      await press({ type: "tm-edit-tiddler", param: name, tiddlerTitle: name });
      return draft();
    };
    for (const at of ["camp", "yard", "herm"]) { wikis.pin(at); await turn(); roads.get(at)!.snapshot([]); await turn(); }
    const drafts: Record<string, string> = {};
    for (const at of ["camp", "yard", "herm"]) drafts[at] = await hand(wikis.get(at)!.wiki, "Shelf");
    /** The hands a new page names, as this page shows it and as it crossed. */
    const signs = (at: string) => [wikis.get(at)!.wiki.getTiddler("Shelf")!.fields, ...roads.get(at)!.writes().filter(({ title }) => title === "Shelf").map(({ fields }) => fields)].map((fields) => [fields["creator"], fields["modifier"]]);
    for (const at of ["camp", "yard"]) {
      expect(signs(at), at).toEqual([[ids[at], ids[at]], [undefined, undefined]]);
      expect(drafts[at], at).toBe(`Draft of 'Shelf' by ${ids[at]}`);
    }
    // A place's pages name no writer, while the reader's own notes there stand on their trail from home.
    expect([signs("herm"), drafts["herm"]]).toEqual([[[undefined, undefined], [undefined, undefined]], "Draft of 'Shelf'"]);
    const mine = (at: string, id: string): string[] => wikis.get(at)!.wiki.filterTiddlers(`[[lar:///ha.ka.ba/shrine/daemon/${id}/ah/00000001]lar.note.mine[]]`);
    expect([mine("herm", HOME), mine("camp", HOME), mine("camp", ids["camp"]!), mine("yard", ids["camp"]!)].map((held) => held.length)).toEqual([1, 0, 1, 0]);
    /** Each record a wiki beside holds, by title and field, whichever layer keeps it. */
    const holds = (at: string): string => { const { wiki } = wikis.get(at)!; return JSON.stringify(wiki.filterTiddlers("[all[tiddlers]]").map((title: string) => wiki.getTiddler(title)?.fields)); };
    for (const at of ["camp", "yard", "herm"]) expect(holds(at), at).not.toContain(HOME);
    // A page of camp's saved in the face's own river names nobody, and the vessel signs it over there.
    await hand(tw.wiki, "lar://camp/#Bench");
    expect(roads.get("camp")!.writes().filter(({ title }) => title === "Bench").map(({ fields }) => [fields["creator"], fields["modifier"]])).toEqual([[undefined, undefined]]);
    for (const at of ["camp", "yard", "herm"]) expect(JSON.stringify([roads.get(at)!.writes(), roads.get(at)!.sent]), at).not.toContain(HOME);
    // Where the vessel names nobody the wiki signs nobody, and the views hear it move.
    const heard: string[] = [];
    wikis.get("yard")!.wiki.addEventListener("change", (changes: Record<string, unknown>) => heard.push(...Object.keys(changes)));
    word({ daemon: HOME, camp: ids["camp"]! });
    await turn();
    expect([heard, wikis.get("yard")!.wiki.getTiddlerText("$:/status/UserName", ""), wikis.get("camp")!.wiki.getTiddlerText("$:/status/UserName")]).toEqual([["$:/status/UserName"], "", ids["camp"]]);
    expect(await hand(wikis.get("yard")!.wiki, "Log")).toBe("Draft of 'Log'");
    expect(holds("yard")).not.toContain(HOME);
    tw.wiki.addTiddler(new tw.Tiddler({ title: "lar://yard/#Late", text: "from home", creator: HOME, modifier: HOME }));
    await turn();
    expect(roads.get("yard")!.writes().filter(({ title }) => title === "Late")).toEqual([{ title: "Late", fields: { text: "from home" } }]);
  });

  test("the line's own words: a tiddler too large to cross", async () => {
    const { tw, paint } = await page();
    const stand = (fields: Record<string, string>): void => { tw.wiki.addTiddler(new tw.Tiddler({ title: SAVING_PREFIX + fields["saving-title"], ...fields })); };
    const said = (): string => paint(`{{lar:///ha.ka.ba/lararium/tw5/ui/glass/saving-line}}`).html().replace(/<[^>]*>/g, " ").replace(/&#32;|\s+/g, " ");
    stand({ "saving-title": "Shelf", state: "here" });
    expect(said()).toMatch(/Shelf ?: saved here; too large to reach your other devices yet/);
    // No clock holds the words back.
    expect(tw.wiki.getTiddlerText("lar:///ha.ka.ba/lararium/tw5/ui/glass/saving-styles")).not.toMatch(/animation|transition|visibility/);
  });

  test("a passage under <$lar-wiki> reads that wiki, and repaints when that wiki's record moves", async () => {
    const { tw, paint, openCamp } = await page();
    const camp = await openCamp();
    const shown = paint(`<$lar-wiki address="lar://camp/">{{Room 5}} | <$list filter="[tag[npc]]"><<currentTiddler>>;</$list> | <<lar-wiki>></$lar-wiki> / {{Room 5}}`);
    expect(shown.html()).toContain("CAMP room five | Goblin; | camp");
    expect(shown.html()).toContain("/ FACE room five");
    camp.wiki.addTiddler(new tw.Tiddler({ title: "Room 5", text: "CAMP room five, edited" }));
    await turn();
    expect(shown.html()).toContain("CAMP room five, edited | Goblin; | camp");
    // An address no wiki answers to says so, and the face's own word reads the face.
    expect(paint(`<$lar-wiki address="Not A Word">x</$lar-wiki>`).html()).toContain("No wiki answers to Not A Word.");
    expect(paint(`<$lar-wiki address="lar://daemon/">{{Room 5}}</$lar-wiki>`).html()).toContain("FACE room five");
  });

  /** Paint, and carry each change of the face's store into the tree, as the page's own refresh cycle does. */
  const standing = (tw: any, paint: (wikitext: string) => { root: any; html(): string }, wikitext: string) => {
    const shown = paint(wikitext);
    tw.wiki.addEventListener("change", (changes: Record<string, unknown>) => { shown.root.refresh(changes); });
    return shown;
  };

  test("a link and the switcher open the one wiki an address means, by name, by id and by realm", async () => {
    const { tw, wikis, paint, story, keeps } = await page(), RUNS = idOf("realm kitchen");
    keeps("kitchen:");
    tw.wiki.addTiddler(new tw.Tiddler({ title: "$:/temp/lares/switcher", list: `daemon ${RUNS}` }));
    const ask = (address: string): string => { let said = ""; tw.lares.serviceDoor.ask("route", { action: "open", address }, (status: string) => { said = status; }); return said; };
    for (const address of ["lar://kitchen/#Room%205", `lar://${RUNS}/#Room%205`, "kitchen:lar:///#Room%205"]) expect(ask(address), address).toBe("ok");
    expect(story(tw.wiki).filter((title) => title.includes("Room%205"))).toEqual([`lar://${RUNS}/#Room%205`]);
    expect(wikis.wordOf("lar://kitchen/")).toBe(RUNS);
    expect(wikis.wordOf("kitchen")).toBe(RUNS);
    paint(`<$lar-wiki address="kitchen:lar:///"/>`);
    expect(wikis.list().map((one: { word: string }) => one.word)).toEqual([RUNS]);
  });

  test("one page embedded by name, by id and by realm draws three times from one store", async () => {
    const { tw, roads, wikis, paint, keeps } = await page(), RUNS = idOf("realm kitchen");
    keeps("kitchen:");
    const says = (fields: Record<string, string>): void => { tw.wiki.addTiddler(new tw.Tiddler({ title: "$:/temp/lares/switcher", ...fields })); };
    const body = `{{lar://kitchen/#Room%205}} / {{lar://${RUNS}/#Room%205}} / {{kitchen:lar:///#Room%205}}`;
    says({ list: `daemon ${RUNS}` });
    const shown = paint(body);
    await turn();
    roads.get(RUNS)!.snapshot(CAMP);
    await turn();
    shown.root.refresh({ [wikiStateTitle(RUNS)]: { modified: true } });
    expect(shown.html().split("CAMP room five").length - 1).toBe(3);
    expect(wikis.list().map((one: { word: string }) => one.word)).toEqual([RUNS]);
    expect(paint(`{{Kitchen:lar:///#Room%205}} {{kitchen:lar://kitchen/#Room%205}} {{lar://KITCHEN/#Room%205}}`).html().split("CAMP room five").length - 1).toBe(3);
    expect(paint(`{{garden:lar:///#Room%205}}`).html()).toContain("No wiki answers to garden:lar:///#Room%205.");
  });

  test("a title names a place by its realm, its speaker or its wiki word; plain words and a blank address read here", () => {
    for (const far of ["lar://camp/#Room%204", "herm:lar:///ha.ka.ba/x", "elyncia:lar://camp/ha.ka.ba/x", "lar://mara@camp/ha.ka.ba/x", "lar://No.Such/x"]) expect(namesPlace(far), far).toBe(true);
    for (const here of ["camp", "Room 4", "lar:///ha.ka.ba/x", "lar:///ha.ka.ba/x#/slot", "on lar://camp/ and more", "$:/config/x", ""]) expect(namesPlace(here), here).toBe(false);
  });

  test("a transclusion by full address draws that wiki's page, in each form, and repaints with it", async () => {
    const { tw, paint, find, openCamp } = await page();
    const camp = await openCamp();
    camp.wiki.addTiddler(new tw.Tiddler({ title: "lar:///ha.ka.ba/notes", caption: "camp notes", text: "I speak from <<lar-wiki>> as <$text text=<<currentTiddler>>/>: {{!!caption}}, {{Room 5}}" }));
    await turn();
    const shown = standing(tw, paint, `{{lar://camp/#Room%205}} / {{Room 5}}`);
    expect(shown.html()).toContain("CAMP room five / FACE room five");
    camp.wiki.addTiddler(new tw.Tiddler({ title: "Room 5", text: "CAMP room five, edited" }));
    await turn();
    expect(shown.html()).toContain("CAMP room five, edited / FACE room five");
    expect(paint(`{{lar://camp/ha.ka.ba/notes}}`).html()).toContain("I speak from camp as lar:///ha.ka.ba/notes: camp notes, CAMP room five, edited");
    expect(paint(`{{lar://camp/ha.ka.ba/notes!!caption}}`).html()).toContain("camp notes");
    for (const form of [`<$transclude $tiddler="lar://camp/#Room%205"/>`, `<$transclude tiddler="lar://camp/#Room%205"/>`, `<$transclude $tiddler="lar://camp/#Room%205" $mode="inline"/>`, `<$transclude $tiddler="lar://camp/#Room%205" $output="text/plain"/>`]) expect(paint(form).html(), form).toContain("CAMP room five, edited");
    // A link in the far page keeps speaking from its own wiki.
    expect(find(paint(`{{lar://camp/#Room%204}}`).root, (widget: any) => widget.larScope?.word === "camp")).not.toBeNull();
  });

  test("an address of the wiki the page stands in reads as its plain title, from the face and from inside a scope", async () => {
    const { tw, paint, find, openCamp } = await page();
    const camp = await openCamp();
    const own = standing(tw, paint, `{{lar://daemon/#Room%205}}`);
    expect(own.html()).toContain("FACE room five");
    expect(find(own.root, (widget: any) => widget.larScope !== undefined)).toBeNull();
    tw.wiki.addTiddler(new tw.Tiddler({ title: "Room 5", text: "FACE room five, edited" }));
    await turn();
    expect(own.html()).toContain("FACE room five, edited");
    // From inside camp: its own word reads camp, and the face's word reads back to the face.
    camp.wiki.addTiddler(new tw.Tiddler({ title: "Crossing", text: "{{lar://camp/#Room%205}} / {{lar://daemon/#Room%205}}" }));
    const crossing = paint(`{{lar://camp/#Crossing}}`);
    expect(crossing.html()).toContain("CAMP room five / FACE room five, edited");
    tw.wiki.addTiddler(new tw.Tiddler({ title: "Room 5", text: "FACE room five, twice" }));
    await turn();
    expect(crossing.html()).toContain("CAMP room five / FACE room five, twice");
  });

  test("a far page says in one line why it waits, and draws once its wiki's records land", async () => {
    let woke: (refused: string | null) => void = () => {};
    const { tw, roads, wikis, paint, openCamp } = await page((word) => word === "yard" ? Promise.resolve("the vessel sleeps.") : word === "camp" ? Promise.resolve(null) : new Promise((resolve) => { woke = resolve; }));
    const line = (says: string): string => `<span class="lar-wiki-shut">${says}</span>`;
    const well = standing(tw, paint, `{{lar://well/#Bucket}}`);
    expect(well.html()).toContain(line("The wiki well opens now; this page draws once its records land."));
    // A page of camp quoting the same wiki waits on it too.
    const camp = await openCamp();
    camp.wiki.addTiddler(new tw.Tiddler({ title: "Quote", text: "{{lar://well/#Bucket}}" }));
    const nested = standing(tw, paint, `{{lar://camp/#Quote}}`);
    expect(nested.html()).toContain("The wiki well opens now");
    woke(null);
    await turn();
    roads.get("well")!.snapshot([{ title: "Bucket", fields: { text: "cold water" } }]);
    await turn();
    for (const shown of [well, nested]) { expect(shown.html()).toContain("cold water"); expect(shown.html()).not.toContain("lar-wiki-shut"); }
    const yard = standing(tw, paint, `{{lar://yard/#Gate}}`);
    await turn();
    expect(yard.html()).toContain(line("The wiki yard stays shut: the vessel sleeps."));
    // Letting a wiki go opens it again nowhere.
    wikis.unpin("yard");
    await turn();
    expect(wikis.get("yard")).toBeNull();
    expect(paint(`{{elyncia:lar://camp/ha.ka.ba/x}}`).html()).toContain(line("No wiki answers to elyncia:lar://camp/ha.ka.ba/x."));
    expect(paint(`{{lar://camp/}}`).html()).toContain(line("lar://camp/ names a whole wiki; a transclusion draws one page of it."));
  });

  test("RED a wiki whose words travel says so by the reader's word, and opens by itself once the vessel runs it", async () => {
    const yard = { id: idOf("yard") };
    let asks = 0, here = false;
    const { tw, roads, wikis, paint, keeps, press } = await page((word) => {
      if (word !== yard.id) return Promise.resolve(null);
      asks++;
      return Promise.resolve(here ? null : `not-here-yet: no device linked to this one now holds the working layer of ${yard.id}; the wiki opens here once that changes`);
    });
    keeps("yard");
    const paints = makeSwitcherStateReactor({ setTiddler: (fields: Record<string, unknown>) => { tw.wiki.addTiddler(new tw.Tiddler(fields)); } } as never);
    const says = (active: string): void => { void paints({ wikis: `camp ${yard.id}`, active }, undefined as never); };
    says("camp");
    const gate = standing(tw, paint, `{{lar://yard/#Gate}}`);
    await turn(); await turn();
    expect(gate.html()).toContain(`<span class="lar-wiki-shut">The wiki yard has not reached this device yet: no device linked to this one now holds the working layer of yard; the wiki opens here once that changes.</span>`);
    says("camp well"); await turn();
    expect(asks, "another wiki coming up asks nothing of this one").toBe(1);
    // A person's press asks again, and hears the same while nothing came.
    press("tm-lar-wiki-open", yard.id); await turn();
    expect([asks, wikis.get(yard.id)!.status]).toEqual([2, "shut"]);
    here = true; says(`camp well ${yard.id}`); await turn(); await turn();
    expect(asks).toBe(3);
    roads.get(yard.id)!.snapshot([{ title: "Gate", fields: { text: "green gate" } }]); await turn();
    expect(wikis.get(yard.id)!.status).toBe("open");
    expect(gate.html()).toContain("green gate");
    says(`camp ${yard.id}`); await turn();
    expect(asks, "an open wiki gets asked for no more").toBe(3);
  });

  test("a title an open wiki lacks keeps the core's missing behaviour, and drawing a list of addresses opens no wiki", async () => {
    const { tw, wikis, paint, openCamp } = await page();
    await openCamp();
    expect(paint(`<$transclude $tiddler="lar://camp/#Nowhere">nothing here</$transclude>`).html()).toContain("nothing here");
    const bare = paint(`{{lar://camp/#Nowhere}}`).html();
    expect(bare).not.toContain("lar-wiki-shut");
    expect(paint(`<$tiddler tiddler="lar://yard/#Gate"><$transclude field="caption"><$view field="title"/></$transclude></$tiddler>`).html()).toContain("lar://yard/#Gate");
    expect(wikis.get("yard")).toBeNull();
    // A bare word that also names a wiki stays an ordinary title.
    tw.wiki.addTiddler(new tw.Tiddler({ title: "camp", text: "a plain page called camp" }));
    expect(paint(`{{camp}}`).html()).toContain("a plain page called camp");
  });

  test("two wikis quoting each other end in the core's recursion line", async () => {
    const { tw, paint, openCamp } = await page();
    const camp = await openCamp();
    tw.wiki.addTiddler(new tw.Tiddler({ title: "Mirror", text: "{{lar://camp/#Mirror}}" }));
    camp.wiki.addTiddler(new tw.Tiddler({ title: "Mirror", text: "{{lar://daemon/#Mirror}}" }));
    expect(paint(`{{Mirror}}`).html()).toContain("Recursive transclusion error");
  });

  test("the river carries the vendored TW5 core's acts: open, edit, draft, save with tags, rename, new, delete, each to that wiki", async () => {
    const { tw, roads, face, paint, find, story, openCamp } = await page();
    const camp = await openCamp();
    const before = face.sent.length;
    const shown = paint(`<$lar-wiki address="lar://camp/"/>`);
    expect(story(camp.wiki)).toEqual(["Room 4"]);
    expect(shown.html()).toContain("lar-wiki-river");
    expect(shown.html()).toContain("tc-tiddler-frame");
    expect(shown.html()).toContain("Goblin;");
    const scope = find(shown.root, (widget) => widget.larScope !== undefined);
    const link = find(scope, (widget) => widget.parseTreeNode?.type === "link" && widget.to === "Room 5");
    expect(link.wiki).toBe(camp.wiki);
    // A link opens in that wiki's story, never the face's.
    link.dispatchEvent({ type: "tm-navigate", navigateTo: "Room 5", navigateFromNode: link, navigateFromTitle: "Room 4" });
    await turn();
    expect(story(camp.wiki)).toEqual(["Room 4", "Room 5"]);
    expect(story(tw.wiki)).toEqual([]);
    expect(shown.html()).toContain("CAMP room five");
    // Edit makes a draft there; the draft crosses as its own tiddler.
    link.dispatchEvent({ type: "tm-edit-tiddler", param: "Room 5", tiddlerTitle: "Room 5" });
    await turn();
    const draft = "Draft of 'Room 5'";
    expect(camp.wiki.getTiddler(draft)!.fields["draft.of"]).toBe("Room 5");
    expect(story(camp.wiki)).toEqual(["Room 4", draft]);
    expect(shown.html()).toContain("tc-tiddler-edit-frame");
    // Save with new words, a tag and a new title: the words cross under the first name, then the wiki renames its own page.
    camp.wiki.addTiddler(new tw.Tiddler(camp.wiki.getTiddler(draft), { text: "the fifth room, rewritten", tags: ["npc", "two words"], "draft.title": "Room Five" }));
    await turn();
    link.dispatchEvent({ type: "tm-save-tiddler", param: draft, tiddlerTitle: draft });
    await turn();
    expect(camp.wiki.getTiddlerText("Room Five")).toBe("the fifth room, rewritten");
    expect(camp.wiki.tiddlerExists("Room 5")).toBe(false);
    expect(camp.wiki.tiddlerExists(draft)).toBe(false);
    expect(story(camp.wiki)).toEqual(["Room 4", "Room Five"]);
    const wire = roads.get("camp")!.writes();
    const saved = wire.find((record) => record.title === "Room 5" && record.fields["text"] !== undefined)!;
    expect(saved.fields).toMatchObject({ text: "the fifth room, rewritten", tags: "npc [[two words]]" });
    expect(wire.filter((record) => record.renamedTo !== undefined).map((record) => [record.title, record.renamedTo])).toEqual([["Room 5", "Room Five"]]);
    expect(wire.filter((record) => record.tombstone).map((record) => `${record.title}:${record.mode}`)).toEqual([`${draft}:undefined`]);
    // New makes a draft in that wiki; delete takes the page away there.
    link.dispatchEvent({ type: "tm-new-tiddler" });
    await turn();
    expect(camp.wiki.filterTiddlers("[has[draft.of]]").length).toBe(1);
    // The core asks before a delete (`$tw.utils.confirm`); no window stands here to answer, so the test says yes.
    tw.utils.confirm = () => true;
    link.dispatchEvent({ type: "tm-delete-tiddler", param: "Goblin", tiddlerTitle: "Goblin" });
    await turn();
    expect(camp.wiki.tiddlerExists("Goblin")).toBe(false);
    expect(roads.get("camp")!.writes().some((record) => record.title === "Goblin" && record.tombstone === true)).toBe(true);
    // Through all of it the face's port carried nothing, and the face's store took no page of camp.
    expect(face.sent.slice(before)).toEqual([]);
    expect(tw.wiki.filterTiddlers("[all[tiddlers]!is[system]!has[plugin-type]]").sort()).toEqual(["Home", "Room 5"]);
  });

  test("a link by full address crosses wikis: to another wiki beside, back to the face, and from the face into a wiki", async () => {
    const { tw, wikis, roads, paint, find, story, openCamp } = await page();
    const camp = await openCamp();
    camp.wiki.addTiddler(new tw.Tiddler({ title: "Gate", text: "[[the shed|lar://yard/#Shed]] [[home|lar://daemon/#Home]] [[here|lar://camp/#Room%205]]" }));
    camp.wiki.addTiddler(new tw.Tiddler({ title: "$:/StoryList", text: "", list: "Gate" }));
    await turn();
    const shown = paint(`<$lar-wiki address="lar://camp/"/>\n\n<$link to="lar://camp/#Room%204">into camp</$link>`);
    const scope = find(shown.root, (widget) => widget.larScope !== undefined);
    const linkTo = (to: string) => find(shown.root, (widget) => widget.parseTreeNode?.type === "link" && widget.to === to);
    const click = (to: string): void => { const link = linkTo(to); link.dispatchEvent({ type: "tm-navigate", navigateTo: to, navigateFromNode: link, navigateFromTitle: link.getVariable("storyTiddler") }); };
    // Its own wiki's address reads as a local title.
    click("lar://camp/#Room%205");
    await turn();
    expect(story(camp.wiki)).toEqual(["Gate", "Room 5"]);
    // Another wiki opens beside (loaded, on its own port), and the face's story shows the tiddler under its full address.
    click("lar://yard/#Shed");
    await turn();
    expect(wikis.get("yard")).toMatchObject({ word: "yard", rank: "loaded" });
    expect(roads.get("yard")!.sent[0]).toMatchObject({ type: "port:open", wikiUri: "yard" });
    expect(story(wikis.get("yard")!.wiki)).toEqual([]);
    expect(story(tw.wiki)).toEqual(["lar://yard/#Shed"]);
    expect(story(camp.wiki)).toEqual(["Gate", "Room 5"]);
    // The face's own address, from a wiki beside it, opens in the face's story.
    click("lar://daemon/#Home");
    await turn();
    expect(story(tw.wiki)).toContain("Home");
    // From the face, an address into camp opens in the face's story under that address; camp's own river stays as it stood.
    expect(linkTo("lar://camp/#Room%204").wiki).toBe(tw.wiki);
    click("lar://camp/#Room%204");
    await turn();
    expect(story(tw.wiki)).toContain("lar://camp/#Room%204");
    expect(story(camp.wiki)).toEqual(["Gate", "Room 5"]);
    expect(scope.larScope.word).toBe("camp");
    // The tiddler titled by a wiki's whole address paints that wiki's river, by the vendored TW5 core's body cascade.
    const river = paint(`<$tiddler tiddler="lar://camp/"><$transclude $tiddler="$:/core/ui/ViewTemplate/body" $mode="block"/></$tiddler>`);
    expect(river.html()).toContain(`data-lar-wiki="camp"`);
    // A link inside a passage (no river of its own) opens in the face's story, under that wiki's address.
    const passage = paint(`<$lar-wiki address="lar://yard/">[[Well]]</$lar-wiki>`);
    const well = find(passage.root, (widget) => widget.parseTreeNode?.type === "link" && widget.to === "Well");
    well.dispatchEvent({ type: "tm-navigate", navigateTo: "Well", navigateFromNode: well });
    await turn();
    expect(story(tw.wiki)).toContain("lar://yard/#Well");
  });

  test("the switcher lists wikis by word, and its buttons pin and let go", async () => {
    const { tw, wikis, paint, find, openCamp } = await page();
    const sent = new Map<string, (event: { param?: string }) => unknown>();
    // The page's root widget hears the switcher's messages; this rig stands one in.
    tw.rootWidget = { addEventListener: (type: string, handler: (event: { param?: string }) => unknown) => { sent.set(type, handler); } };
    const again = standWikisBeside(tw, { here: "daemon", port: () => { throw new Error("no port in this test"); }, wake: async () => "the vessel sleeps" });
    expect([...sent.keys()].sort()).toEqual(["tm-lar-wiki-open", "tm-lar-wiki-pin", "tm-lar-wiki-unpin"]);
    again.offer(["yard", "camp", "daemon", "Not A Word", "yard"]);
    expect(tw.wiki.getTiddlerList("$:/temp/lares/wikis-offered")).toEqual(["camp", "yard"]);
    const shown = paint(`{{lar:///ha.ka.ba/lararium/tw5/ui/wiki-switcher}}`);
    expect(shown.html()).toContain(`data-lar-wiki="camp"`);
    expect(shown.html()).toContain(`data-lar-wiki="yard"`);
    const asked: Array<string | undefined> = [];
    shown.root.addEventListener("tm-lar-wiki-pin", (event: { param?: string }) => { asked.push(event.param); return false; });
    const yard = find(shown.root, (widget: any) => widget.parseTreeNode?.type === "element" && widget.getAttribute?.("data-lar-wiki") === "yard");
    find(yard, (widget: any) => widget.parseTreeNode?.type === "button" && String(widget.getAttribute("class")).includes("lar-wiki-pin")).invokeActions({}, {});
    expect(asked).toEqual(["yard"]);
    // A wiki the page holds open shows the skin switch, bound to a tiddler of the face's own wiki.
    await openCamp();
    const open = paint(`{{lar:///ha.ka.ba/lararium/tw5/ui/wiki-switcher}}`);
    const skin = find(open.root, (widget: any) => widget.parseTreeNode?.type === "checkbox");
    expect(skin.getValue()).toBe(true);
    skin.invokeActionString(skin.getAttribute("actions"), skin, {});
    expect(tw.wiki.getTiddlerText("$:/config/lares/wikis/camp/skin")).toBe("no");
    expect(skin.getValue()).toBe(false);
    expect(open.html()).toContain("wear its skin");
    // Two doors never stand on one page: the first one closes before the second takes the pin.
    wikis.close();
    sent.get("tm-lar-wiki-pin")!({ param: "yard" });
    await turn();
    expect(again.get("yard")).toMatchObject({ rank: "pinned", status: "shut" });
    expect(tw.wiki.getTiddler(wikiStateTitle("yard")).fields.text).toBe("the vessel sleeps");
    sent.get("tm-lar-wiki-unpin")!({ param: "lar://yard/" });
    expect(again.get("yard")).toBeNull();
    // The list holds wiki words and no other field of anyone.
    expect(Object.keys(tw.wiki.getTiddler("$:/temp/lares/wikis-offered").fields).sort()).toEqual(["list", "text", "title"]);
  });

  test("the list of the house's acts names this wiki's own, then the ones the herm alone holds, and a link opens the herm's", async () => {
    const { tw, wikis, roads, paint, find, story } = await page();
    const ACTS = "{{lar:///ha.ka.ba/lararium/tw5/ui/glass/house-acts}}", tags = "lar:///ha.ka.ba/lares/api";
    tw.wiki.addTiddler(new tw.Tiddler({ title: "lar:///camp.fire.lights", role: "lights the fire here", tags }));
    const shown = paint(ACTS);
    // CONTROL: before the herm's records land, the list names this wiki's own act alone.
    expect(shown.html()).toContain("lights the fire here");
    expect(shown.html()).not.toContain("stands the vessel");
    await turn();
    expect(wikis.get("herm")).not.toBeNull();
    roads.get("herm")!.snapshot([
      { title: "lar:///camp.fire.lights", fields: { role: "the herm's own word for it", tags } },
      { title: "lar:///vessel.house.stands", fields: { role: "stands the vessel", tags } },
      { title: "lar:///ha.ka.ba/notes", fields: { role: "no act at all" } },
    ]);
    await turn();
    const html = shown.html();
    expect(html).toContain("stands the vessel");
    expect(html).toContain("lights the fire here");
    expect(html).not.toContain("the herm's own word for it");
    expect(html).not.toContain("no act at all");
    const link = find(shown.root, (widget) => widget.parseTreeNode?.type === "link" && widget.to === "lar:///vessel.house.stands");
    link.dispatchEvent({ type: "tm-navigate", navigateTo: link.to, navigateFromNode: link });
    await turn();
    expect(story(tw.wiki)).toEqual(["lar://herm/vessel.house.stands"]);
  });

  test("the wiki beneath stays beneath: a link, a pin and an unpin leave it there, and the switcher offers no way to close it", async () => {
    const { wikis, roads, paint } = await page();
    // A story entry may draw the herm before the page stands it beneath; the page's own open settles it there.
    expect(wikis.open("herm")!.rank).toBe("loaded");
    expect(wikis.open("herm", "beneath")!.rank).toBe("beneath");
    await turn();
    roads.get("herm")!.snapshot([{ title: "Hearth", fields: { text: "the herm's hearth" } }]);
    await turn();
    expect(wikis.open("herm")!.rank).toBe("beneath");
    expect(wikis.pin("herm")!.rank).toBe("beneath");
    expect(wikis.unpin("herm")).toBe(false);
    expect(wikis.get("herm")).toMatchObject({ rank: "beneath", status: "open" });
    expect(paint(`{{lar:///ha.ka.ba/lararium/tw5/ui/wiki-switcher}}`).html()).not.toContain("let go");
    // CONTROL: a wiki a link opened still rises to pinned, and an unpin closes it.
    expect(wikis.open("yard")!.rank).toBe("loaded");
    expect(wikis.pin("yard")!.rank).toBe("pinned");
    expect(wikis.unpin("yard")).toBe(true);
  });

  test("words typed into a wiki the vessel still wakes count as unsaved, and leave for it once it stands", async () => {
    let woke: (refused: string | null) => void = () => {};
    const { tw, wikis, roads } = await page(() => new Promise((resolve) => { woke = resolve; }));
    const camp = wikis.pin("camp")!;
    await turn();
    expect(camp.status).toBe("opening");
    camp.wiki.addTiddler(new tw.Tiddler({ title: "Early", text: "typed before the wiki stood" }));
    camp.wiki.addTiddler(new tw.Tiddler({ title: "$:/state/early", text: "stays in the page" }));
    await turn();
    expect(wikis.unkept()).toEqual(["lar://camp/#Early"]);
    woke(null);
    await turn();
    roads.get("camp")!.snapshot(CAMP);
    await turn();
    expect(roads.get("camp")!.writes().map(({ title, fields }) => [title, fields["text"]])).toEqual([["Early", "typed before the wiki stood"]]);
    expect(wikis.unkept()).toEqual([]);
  });

  test("an unpin closes the wiki's port and clears what the page showed of it", async () => {
    const { tw, wikis, roads, released, paint, openCamp } = await page();
    await openCamp();
    const shown = paint(`<$lar-wiki address="lar://camp/">{{Room 5}}</$lar-wiki>`);
    expect(shown.html()).toContain("CAMP room five");
    expect(wikis.unpin("camp")).toBe(true);
    await turn();
    expect(roads.get("camp")!.types().at(-1)).toBe("port:close");
    expect(released).toEqual(["camp"]);
    expect(wikis.list()).toEqual([]);
    expect(tw.wiki.tiddlerExists(wikiStateTitle("camp"))).toBe(false);
    expect(tw.wiki.getTiddlerList(WIKIS_OPEN_TITLE)).toEqual([]);
  });

  test("RED: a pin rests in the face's own wiki, as the skin does, so the next page stands that wiki beside again; a let-go takes it away", async () => {
    const first = await page();
    await first.openCamp();
    first.wikis.open("yard");
    await turn();
    // The pin rests as a plain tiddler of the face's own; a wiki a link merely opened leaves none.
    expect(first.tw.wiki.filterTiddlers("[prefix[$:/config/lares/wikis/]]")).toEqual([pinTitle("camp")]);
    expect(first.tw.wiki.getTiddler(pinTitle("camp")).getFieldStrings()).toEqual({ title: pinTitle("camp"), text: "yes" });
    const rested = [{ title: pinTitle("camp"), text: "yes" }, { title: pinTitle("daemon"), text: "yes" }, { title: pinTitle("moor"), text: "no" }];
    const second = await page(undefined, rested);
    await turn();
    expect(second.wikis.list().map(({ word, rank }) => [word, rank])).toEqual([["camp", "pinned"]]);
    expect(second.roads.get("camp")!.sent[0]).toMatchObject({ type: "port:open", wikiUri: "camp" });
    // Standing it again writes nothing, and the page's own close leaves the pin for the next page.
    expect(second.tw.wiki.getChangeCount(pinTitle("camp"))).toBe(second.tw.wiki.getChangeCount(pinTitle("moor")));
    second.wikis.close();
    await turn();
    expect(second.tw.wiki.tiddlerExists(pinTitle("camp"))).toBe(true);
    // CONTROL: a let-go takes the pin with it, and the page after opens nothing.
    expect(first.wikis.unpin("camp")).toBe(true);
    await turn();
    expect(first.tw.wiki.tiddlerExists(pinTitle("camp"))).toBe(false);
    expect((await page()).wikis.list()).toEqual([]);
  });

  test("a pin set or let go on another device of the same face moves this page too; a wiki a link opened stays where it stands", async () => {
    const { wikis, face } = await page();
    wikis.open("yard");
    face.hear({ type: "port:changes", entries: [{ title: pinTitle("camp"), fields: { text: "yes" } }, { title: pinTitle("yard"), fields: { text: "no" } }] });
    await turn();
    expect(wikis.list().map(({ word, rank }) => [word, rank])).toEqual([["yard", "loaded"], ["camp", "pinned"]]);
    face.hear({ type: "port:changes", entries: [{ title: pinTitle("camp"), fields: {}, deleted: true }] });
    await turn();
    expect(wikis.list().map(({ word }) => word)).toEqual(["yard"]);
  });

  test("the wiki beneath takes no pin: a pin asked of it rests nothing", async () => {
    const { tw, wikis } = await page();
    wikis.open("herm", "beneath");
    wikis.pin("herm");
    expect(wikis.pin("Not A Word")).toBeNull();
    await turn();
    expect(tw.wiki.filterTiddlers("[prefix[$:/config/lares/wikis/]]")).toEqual([]);
  });

  test("RED: the command palette pins a wiki by the word a person types, turns its skin and lets it go, through the switcher's own acts", async () => {
    const { tw, wikis, roads, story } = await page();
    const COMMANDS = "[all[shadows]tag[$:/tags/CommandPaletteCommand]]";
    /** Choose the command as the shelf plugin does: it asks for a word, then runs the text with `commandpaletteinput` in scope. */
    const command = (name: string, typed: string): void => {
      const [title] = tw.wiki.filterTiddlers(`${COMMANDS} :filter[get[command-palette-name]prefix[${name}]]`);
      expect(title, name).toBeDefined();
      expect(tw.wiki.getTiddler(title).fields).toMatchObject({ "command-palette-type": "actionString", "command-palette-user-input": "true" });
      const nav = tw.wiki.makeWidget(tw.wiki.parseText("text/vnd.tiddlywiki", `<$navigator story="$:/StoryList" history="$:/HistoryList"><$list filter="x" variable="-"/></$navigator>`), { document: tw.fakeDocument, parentWidget: tw.rootWidget });
      nav.render(tw.fakeDocument.createElement("div"), null);
      let at = nav; while (at.children?.length) at = at.children[0];
      at.invokeActionString(tw.wiki.getTiddlerText(title), at, {}, { commandpaletteinput: typed });
    };
    const SKIN = "$:/config/lares/wikis/camp/skin", SAID = "$:/temp/lares/alert/palette/wiki";
    const said = (): string => tw.wiki.tiddlerExists(SAID) ? tw.wiki.renderTiddler("text/plain", "$:/core/ui/AlertTemplate", { variables: { currentTiddler: SAID } }) : "";
    command("Wiki: pin", " Camp ");
    await turn();
    expect(wikis.get("camp")).toMatchObject({ rank: "pinned" });
    expect(tw.wiki.getTiddlerText(pinTitle("camp"))).toBe("yes");
    expect(story(tw.wiki)).toEqual(["lar:///ha.ka.ba/lararium/tw5/ui/wiki-switcher"]);
    roads.get("camp")!.snapshot(CAMP);
    await turn();
    command("Wiki: wear its skin", "lar://camp/");
    expect(tw.wiki.getTiddlerText(SKIN)).toBe("no");
    command("Wiki: wear its skin", "camp");
    expect(tw.wiki.getTiddlerText(SKIN)).toBe("yes");
    command("Wiki: let one go", "camp");
    await turn();
    expect(wikis.get("camp")).toBeNull();
    expect(tw.wiki.tiddlerExists(pinTitle("camp"))).toBe(false);
    expect(said()).toBe("");
    // A word that reaches no wiki moves nothing and says so.
    wikis.open("herm", "beneath");
    for (const [name, typed, words] of [["Wiki: pin", "Not A Word", "Not A Word"], ["Wiki: pin", "daemon", "daemon"], ["Wiki: let one go", "camp", "No wiki named camp"],
      ["Wiki: let one go", "herm", "stands beneath this page"], ["Wiki: wear its skin", "moor", "No wiki named moor"]] as const) {
      command(name, typed);
      await turn();
      expect(said(), `${name} ${typed}`).toContain(words);
      expect(tw.wiki.getTiddler(SAID).fields.tags).toEqual(["$:/tags/Alert"]);
    }
    expect(wikis.list().map(({ word }) => word)).toEqual(["herm"]);
    expect(tw.wiki.filterTiddlers("[prefix[$:/config/lares/wikis/]]")).toEqual([SKIN]);
  });
});

describe.skipIf(wikiSkip)(`the face's own port beside another wiki's pages${skipNote}`, () => {
  test("a far page never lands on the face's own port, and no page leaves on it", async () => {
    const engine = await bootTestWiki();
    const tw = engine.$tw as any, face = road("port-face");
    const { wiki: camp, close } = viewWiki(tw, "camp") as any;
    const adaptor = makeGlassPortAdaptor({ wiki: tw.wiki, Tiddler: tw.Tiddler, transport: face.transport as never, portId: "port-face", wikiUri: "daemon", actor: "me", width: "full" });
    face.hear({ type: "port:reset", reason: "port-gone" });   // the road opens again
    camp.addTiddler(new tw.Tiddler({ title: "Room 4", text: "camp's" }));
    await turn();
    const before = face.sent.length;
    face.snapshot([{ title: "lar://camp/#Room%209", fields: { text: "from the face's own island" } }, { title: "lar:///ha.ka.ba/mine", fields: { text: "mine" } }]);
    await turn();
    expect([tw.wiki.tiddlerExists("lar://camp/#Room%209"), tw.wiki.tiddlerExists("lar:///ha.ka.ba/mine")]).toEqual([false, true]);
    camp.addTiddler(new tw.Tiddler({ title: "Room 4", text: "camp's, edited" }));
    tw.wiki.addTiddler(new tw.Tiddler({ title: "Home", text: "the face's" }));
    await turn();
    expect(face.sent.slice(before)).toEqual([]);
    adaptor.close(); close();
  });
});

describe.skipIf(wikiSkip)(`a wiki beside rests in the page's one store only while it stands${skipNote}`, () => {
  const far = (tw: any): string[] => tw.wiki.filterTiddlers("[prefix[lar://camp/]]");

  test("a segment read out of the face's own plugin by `$subtiddler` draws inside a wiki beside, so a far draft keeps its title box", async () => {
    const { tw, paint, openCamp } = await page();
    const camp = await openCamp();
    const SEGMENT = "$:/core/ui/EditTemplate/title";
    expect(tw.wiki.getSubTiddler("$:/core", SEGMENT), "CONTROL: the face reads the segment out of the core plugin").toBeTruthy();
    expect((camp.wiki as any).getSubTiddler("$:/core", SEGMENT)?.fields.text).toBe(tw.wiki.getSubTiddler("$:/core", SEGMENT).fields.text);
    camp.wiki.addTiddler(new tw.Tiddler({ title: "Draft of 'Room 4'", "draft.of": "Room 4", "draft.title": "Room 4", text: "" }));
    const drawn = paint(`<$lar-wiki address="lar://camp/"><$tiddler tiddler="Draft of 'Room 4'"><$transclude $tiddler="$:/core" $subtiddler="${SEGMENT}" $mode="block"/></$tiddler></$lar-wiki>`);
    expect(drawn.html()).toContain("tc-titlebar");
  });

  test("an unpin closes the port first, then clears every record at that address; pin, unpin, pin answers nothing stale", async () => {
    const { tw, wikis, roads, openCamp } = await page();
    const count = (): number => tw.wiki.allTitles().length;
    const before = count();
    const camp = await openCamp();
    expect(far(tw).length).toBeGreaterThanOrEqual(CAMP.length);
    const road = roads.get("camp")!;
    wikis.unpin("camp");
    await turn();
    expect(road.types().at(-1)).toBe("port:close");
    expect([far(tw), road.writes()], "nothing of the clearing leaves for camp").toEqual([[], []]);
    expect(camp.wiki.getTiddler("Room 4")).toBeUndefined();
    expect(count(), "the store's count returns to its first number").toBe(before);
    const again = wikis.pin("camp")!;
    await turn();
    expect(again.wiki.getTiddler("Room 4"), "nothing answers before the port does").toBeUndefined();
    roads.get("camp")!.snapshot([{ title: "Room 9", fields: { text: "camp as it stands" } }]);
    await turn();
    expect([again.wiki.getTiddler("Room 4"), again.wiki.getTiddlerText("Room 9")]).toEqual([undefined, "camp as it stands"]);
  });

  test("after an unpin, a late page lands nowhere and nothing opens again", async () => {
    const { tw, wikis, roads, openCamp } = await page();
    await openCamp();
    const road = roads.get("camp")!;
    wikis.unpin("camp");
    road.hear({ type: "port:changes", entries: [{ title: "Late", fields: { text: "late" } }] });
    road.snapshot(CAMP);
    await turn();
    expect([far(tw), wikis.get("camp")]).toEqual([[], null]);
  });

  test("a page written at the address of a shut wiki opens it and leaves for it, and waits counted until it can", async () => {
    let woke: (refused: string | null) => void = () => {};
    const { tw, wikis, roads } = await page(() => new Promise((resolve) => { woke = resolve; }));
    tw.wiki.addTiddler(new tw.Tiddler({ title: "lar://yard/#Gate", text: "a new gate" }));
    await turn();
    expect(wikis.get("yard")?.status).toBe("opening");
    expect(wikis.unkept()).toContain("lar://yard/#Gate");
    woke(null);
    await turn();
    roads.get("yard")!.snapshot([]);
    await turn();
    expect(roads.get("yard")!.writes().map(({ title }) => title)).toEqual(["Gate"]);
    expect(wikis.unkept()).toEqual([]);
  });
});

describe.skipIf(wikiSkip)(`the search lists another wiki's hits apart${skipNote}`, () => {
  test("a hit of a wiki beside stands under 'in other wikis', never among the reader's own, and its system pages stay out", async () => {
    const { tw, paint, wikis, openCamp } = await page();
    const camp = await openCamp();
    camp.wiki.addTiddler(new tw.Tiddler({ title: "$:/config/goblin", text: "goblin" }));
    tw.wiki.addTiddler(new tw.Tiddler({ title: "Goblin notes", text: "mine" }));
    const hits = (words: string): string => paint(`<$let userInput="${words}" configTiddler="$:/core/ui/DefaultSearchResultList" searchListState="$:/state/x">\n\n{{$:/core/ui/DefaultSearchResultList}}\n\n</$let>`).html();
    const [own, far = ""] = hits("goblin").split("In other wikis");
    expect(own).toContain("Goblin notes");
    expect(own).not.toContain("lar://camp/");
    expect(far).toContain(`data-lar-address="lar://camp/#Goblin"`);
    expect(far).not.toContain("lar://camp/#$");
    wikis.unpin("camp");
    await turn();
    expect(hits("goblin")).not.toContain("In other wikis");
  });
});

describe.skipIf(wikiSkip)(`the break cases at the seat${skipNote}`, () => {
  test("a port's records answer in the view's indexes, stay out of the reader's, refresh its widgets, and keep the reader's book first", async () => {
    const { tw, roads, paint, openCamp } = await page();
    const BOOK = "$:/lares/names/123456789abc";
    tw.wiki.addTiddler(new tw.Tiddler({ title: BOOK, caption: "Tita" }));
    const camp = await openCamp(), road = roads.get("camp")!;
    // Indexers read the same turn as the landing.
    road.hear({ type: "port:changes", entries: [{ title: "Hag", fields: { text: "[[Room 5]]", tags: "npc", kind: "crone" } }] });
    expect(camp.wiki.filterTiddlers("[tag[npc]sort[]]")).toEqual(["Goblin", "Hag"]);
    expect(camp.wiki.filterTiddlers("[field:kind[crone]]")).toEqual(["Hag"]);
    expect((camp.wiki as any).getTiddlerBacklinks("Room 5").sort()).toEqual(["Hag", "Room 4"]);
    // A far body's link enters no backlinks of the reader's own Room 5.
    expect(tw.wiki.getTiddlerBacklinks("Room 5")).toEqual([]);
    // A change at an address refreshes a widget under the view, which compares plain titles.
    const shown = paint(`<$lar-wiki address="lar://camp/"><$list filter="[tag[npc]sort[]]"><<currentTiddler>>;</$list></$lar-wiki>`);
    expect(shown.html()).toContain("Goblin;Hag;");
    road.hear({ type: "port:changes", entries: [{ title: "Hag", fields: {}, deleted: true }] });
    await turn();
    expect(shown.html()).toContain("Goblin;");
    expect(shown.html()).not.toContain("Hag;");
    // The reader's book, then the wiki's own record, then the face's shadows; a far plugin rests as data.
    road.hear({ type: "port:changes", entries: [
      { title: BOOK, fields: { caption: "Impostor" } }, { title: "$:/palette", fields: { text: "camp's palette" } },
      { title: "$:/plugins/camp/loud", fields: { type: "application/json", "plugin-type": "plugin", text: JSON.stringify({ tiddlers: { "$:/camp/shout": { title: "$:/camp/shout", text: "loud" } } }) } },
    ] });
    await turn();
    expect([camp.wiki.getTiddler(BOOK)?.fields.caption, camp.wiki.getTiddlerText("$:/palette")]).toEqual(["Tita", "camp's palette"]);
    // The record itself rests as data; what of a far plugin the face wears goes through that wiki's bundle alone (`shadow-bundle.ts`).
    expect(tw.wiki.getTiddler("lar://camp/#$%3A/plugins/camp/loud")!.fields["plugin-type"]).toBeUndefined();
  });
});

describe("every title of a wiki beside has an address that reads back to it", () => {
  const TITLES = ["Room 4", "$:/config/x", "lar:///ha.ka.ba/notes", "lar:///ha.ka.ba/a#/slot",
    "lar:///ha.ka.ba/bags/floor/blobs/lar_///ha.ka.ba/lararium/plugins/lares/lararium"];

  test("the address parses to the same wiki and title, whatever the title spells", () => {
    for (const title of TITLES) {
      expect(isFarPage(addressIn("herm", title)), title).toBe(true);
      expect(placeOfAddress(addressIn("herm", title)), title).toEqual({ word: "herm", title });
    }
  });
});
