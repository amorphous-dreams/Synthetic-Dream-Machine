/**
 * A TIDDLER OF A WIKI BESIDE THE FACE, DRAWN UNDER ITS ADDRESS. The face's story holds an entry titled by a full address
 * (`lar://herm/#Room%204`); the page draws it in the herm's own store, and an edit follows the address: the draft opens and
 * saves in that store, out through that wiki's port, and the face's wiki takes nothing. Clone lands a copy in the face.
 */
import { describe, expect, test } from "vitest";
import { makeGlassPortAdaptor } from "../src/glass-port-adaptor.js";
import { placeOfAddress, standWikisBeside } from "../src/wikis-beside.js";
import { bootTestWiki, GLOBAL_IMPORT, skipNote, wikiSkip } from "./test-wiki.js";

type Wire = { title: string; fields: Record<string, string>; tombstone?: boolean; mode?: string };
const turn = async (): Promise<void> => { for (let i = 0; i < 6; i++) await new Promise((resolve) => setTimeout(resolve, 0)); };

function road(portId: string) {
  const sent: Array<Record<string, any>> = [];
  const listeners = new Set<(message: any) => void>();
  let next = 0;
  const calls: Wire[] = [];
  const hear = (message: Record<string, unknown>): void => { for (const listener of [...listeners]) listener({ portId, ...message }); };
  return {
    transport: {
      send(message: Record<string, any>) {
        sent.push(message);
        if (message["type"] === "port:write") queueMicrotask(() => hear({ type: "port:written", records: message["records"].map((record: any) => record.tombstone ? { title: record.title, fields: {}, deleted: true } : { title: record.title, fields: record.fields }) }));
      },
      onMessage(listener: (message: any) => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    },
    asks: (): Array<{ kind: string; subject: string; args: Record<string, string> }> => sent.filter((message) => message["type"] === "port:ask").map(({ kind, subject, args }) => ({ kind, subject, args })),
    calls,
    writes: (): Wire[] => [...sent.filter((message) => message["type"] === "port:write").flatMap((message) => message["records"] as Wire[]), ...calls],
    snapshot(records: Array<{ title: string; fields: Record<string, string>; canon?: "held" | "edited" }>) {
      hear({ type: "port:snapshot", snapshotId: `s-${++next}`, i: 1, n: 1, records: records.map((record, seq) => ({ ...record, seq: seq + 1 })) });
    },
  };
}

const HERM = [
  { title: "Room 4", fields: { text: "the herm's hall: [[Room 5]]", tags: "place" } },
  { title: "Room 5", fields: { text: "the herm's fifth room" } },
  { title: "lar:///ha.ka.ba/herm/notes", fields: { text: "the herm's notes" } },
  { title: "$:/config/Witness/Value", fields: { text: "HERM" } },
];
const ROOM4 = "lar://herm/#Room%204";

async function page() {
  const engine = await bootTestWiki({ tiddlers: [{ title: "Home", text: "the face's home: [[Room 4]]" }] });
  const tw = engine.$tw as any;
  (tw.lares ??= {}).here = "daemon";
  tw.utils.confirm = () => true;
  const roads = new Map<string, ReturnType<typeof road>>();
  const face = road("port-daemon");
  makeGlassPortAdaptor({ wiki: tw.wiki, Tiddler: tw.Tiddler, transport: face.transport as never, portId: "port-daemon", wikiUri: "daemon", actor: "me", width: "full" });
  face.snapshot([]);
  await turn();
  const wikis = standWikisBeside(tw, { here: "daemon", port(word) {
    const made = road(`port-${word}`); roads.set(word, made);
    return { transport: made.transport as never, portId: `port-${word}`, wikiUri: word, actor: "me", width: "full" };
  }, door: async (word, params) => {
    const place = placeOfAddress(params["title"]!)!;
    roads.get(place.word)!.calls.push(word === "delete" ? { title: place.title, fields: {}, tombstone: true }
      : { title: place.title, fields: { ...JSON.parse(params["fields"]!), ...(params["text"] === undefined ? {} : { text: params["text"] }) } });
    return { status: "answered", answer: { decision: word === "delete" ? "removed" : "put" } };
  } });
  const herm = wikis.open("herm", "beneath")!;
  await turn();
  roads.get("herm")!.snapshot(HERM);
  await turn();
  /** The face's own story river, under a face navigator, as the page template paints it. */
  const container = tw.fakeDocument.createElement("div");
  const root = tw.wiki.makeWidget(tw.wiki.parseText("text/vnd.tiddlywiki", `${GLOBAL_IMPORT}<$navigator story="$:/StoryList" history="$:/HistoryList">\n\n<$list filter="[list[$:/StoryList]]" history="$:/HistoryList" template="$:/core/ui/StoryTiddlerTemplate" storyview="classic"/>\n\n</$navigator>`), { document: tw.fakeDocument });
  root.render(container, null);
  tw.wiki.addEventListener("change", (changes: unknown) => root.refresh(changes));
  const html = (): string => String(container.innerHTML);
  const find = (widget: any, test: (widget: any) => boolean): any => {
    if (test(widget)) return widget;
    for (const child of widget.children ?? []) { const found = find(child, test); if (found) return found; }
    return null;
  };
  const story = (wiki: any = tw.wiki): string[] => wiki.getTiddlerList("$:/StoryList");
  const show = async (...titles: string[]): Promise<void> => { tw.wiki.addTiddler(new tw.Tiddler({ title: "$:/StoryList", text: "", list: titles })); await turn(); };
  /** A widget inside the tiddler drawn under `address`: the place a button there would send its message from. */
  const inside = (address: string): any => find(find(root, (widget) => widget.larScope !== undefined && widget.getAttribute?.("drawn") === address), (widget) => widget.parseTreeNode?.type === "navigator").children[0];
  const link = (to: string): any => find(root, (widget) => widget.parseTreeNode?.type === "link" && widget.to === to);
  const click = async (to: string): Promise<void> => { const from = link(to); from.dispatchEvent({ type: "tm-navigate", navigateTo: to, navigateFromNode: from, navigateFromTitle: from.getVariable("storyTiddler") }); await turn(); };
  const own = (): string[] => tw.wiki.filterTiddlers("[all[tiddlers]!is[system]!has[plugin-type]]").sort();
  return { tw, wikis, herm, roads, face, html, find, root, story, show, inside, link, click, own };
}

describe.skipIf(wikiSkip)(`a tiddler of a wiki beside the face draws under its address${skipNote}`, () => {
  test("three forms name one herm tiddler, and the operators read them through the page's door", async () => {
    const { tw } = await page();
    for (const form of ["lar://herm/#Room%204", "herm:lar://herm/#Room%204", "herm:lar:///#Room%204"]) expect(placeOfAddress(form), form).toEqual({ word: "herm", title: "Room 4" });
    for (const form of ["lar://herm/ha.ka.ba/herm/notes", "herm:lar://herm/ha.ka.ba/herm/notes", "herm:lar:///ha.ka.ba/herm/notes"]) expect(placeOfAddress(form), form).toEqual({ word: "herm", title: "lar:///ha.ka.ba/herm/notes" });
    // Another realm's address stays with the vessel's road.
    expect(placeOfAddress("elyncia:lar://forge/#Room%204")).toBeNull();
    const run = (filter: string): string[] => tw.wiki.filterTiddlers(filter);
    expect(run("[[herm:lar:///#Room%204]lar.place[title]]")).toEqual(["Room 4"]);
    expect(run("[[lar://herm/#Room%204]lar.place[wiki]]")).toEqual(["herm"]);
    expect(run("[[lar://herm/]] [[Room 4]] [[lar:///ha.ka.ba/herm/notes]] [[lar://daemon/#Home]] +[lar.place[title]]")).toEqual([]);
    expect(run("[[Room 4]lar.beside[]]")).toEqual([ROOM4]);
    expect(run("[[lar:///ha.ka.ba/herm/notes]lar.beside[herm]]")).toEqual(["lar://herm/ha.ka.ba/herm/notes"]);
    expect(run("[[Nowhere]] [[Home]] [[$:/core/ui/ViewTemplate]] +[lar.beside[]]")).toEqual([]);
  });

  test("the story entry draws the herm's tiddler in the herm's store, and its links carry the herm's address", async () => {
    const { herm, html, show, link, click, story, own } = await page();
    await show(ROOM4);
    expect(html()).toContain(`data-lar-address="${ROOM4}"`);
    expect(html()).toContain("the herm's hall");
    expect(html()).toContain("tc-tiddler-frame");
    expect(link("Room 5").wiki).toBe(herm.wiki);
    await click("Room 5");
    expect(story()).toEqual([ROOM4, "lar://herm/#Room%205"]);
    expect(html()).toContain("the herm's fifth room");
    // Neither store took a page of the other, and the herm's own river stays as it stood.
    expect(own()).toEqual(["Home"]);
    expect(story(herm.wiki)).toEqual([]);
  });

  test("all three forms open the same tiddler, and an edit from any of them saves in the herm's store through the herm's port", async () => {
    for (const form of [ROOM4, "herm:lar://herm/#Room%204", "herm:lar:///#Room%204"]) {
      const { tw, herm, roads, face, html, show, click, inside, story, own } = await page();
      tw.wiki.addTiddler(new tw.Tiddler({ title: "Home", text: `[[the hall|${form}]]` }));
      await show("Home");
      const before = face.writes().length;
      await click(form);
      // Whatever form the link spelled, the story holds the form the page draws.
      expect(story(), form).toEqual(["Home", ROOM4]);
      expect(html()).toContain("the herm's hall");
      inside(ROOM4).dispatchEvent({ type: "tm-edit-tiddler", param: "Room 4", tiddlerTitle: "Room 4" });
      await turn();
      const draft = "Draft of 'Room 4'";
      expect(herm.wiki.getTiddler(draft)!.fields["draft.of"]).toBe("Room 4");
      expect(tw.wiki.getTiddler(draft)).toBeUndefined();
      expect(html()).toContain("tc-tiddler-edit-frame");
      // Before a word gets typed, the draft says whose tiddler this edits.
      expect(html()).toContain("You edit herm's own tiddler: every face here sees it.");
      herm.wiki.addTiddler(new tw.Tiddler(herm.wiki.getTiddler(draft), { text: "the hall, rewritten", "lar-conflict-actor": "disk", "lar-conflict-why": "a reason" }));
      await turn();
      inside(ROOM4).dispatchEvent({ type: "tm-save-tiddler", param: draft, tiddlerTitle: draft });
      await turn();
      expect(herm.wiki.getTiddlerText("Room 4")).toBe("the hall, rewritten");
      // What the house wrote on the draft about the two versions leaves with the draft.
      expect(Object.keys(herm.wiki.getTiddler("Room 4")!.fields).filter((name) => name.startsWith("lar-conflict-"))).toEqual([]);
      expect(herm.wiki.tiddlerExists(draft)).toBe(false);
      expect(roads.get("herm")!.writes().find((record) => record.title === "Room 4" && !record.tombstone)!.fields).toMatchObject({ text: "the hall, rewritten", tags: "place" });
      expect(html()).toContain("the hall, rewritten");
      expect(html()).not.toContain("tc-tiddler-edit-frame");
      // The face's wiki took no override and its port carried nothing of the herm's.
      expect(face.writes().slice(before).map((record) => record.title)).toEqual([]);
      expect(own()).toEqual(["Home"]);
    }
  });

  test("cancel, rename, close and delete behave as the core's, in the herm's store, and the face's story follows", async () => {
    const { tw, herm, roads, html, show, inside, story } = await page();
    await show(ROOM4, "Home");
    const draft = "Draft of 'Room 4'";
    // A person rewords the note in the wiki it speaks for.
    herm.wiki.addTiddler(new tw.Tiddler({ title: "lar:///ha.ka.ba/lararium/tw5/ui/edit-note-beside/words", text: "This page belongs to the whole house." }));
    inside(ROOM4).dispatchEvent({ type: "tm-edit-tiddler", param: "Room 4", tiddlerTitle: "Room 4" });
    await turn();
    expect(html()).toContain("This page belongs to the whole house.");
    inside(ROOM4).dispatchEvent({ type: "tm-cancel-tiddler", param: draft, tiddlerTitle: draft });
    await turn();
    expect(herm.wiki.tiddlerExists(draft)).toBe(false);
    expect(herm.wiki.getTiddlerText("Room 4")).toBe("the herm's hall: [[Room 5]]");
    expect(html()).toContain("the herm's hall");
    // A save under a new title moves the address, and the story follows it.
    inside(ROOM4).dispatchEvent({ type: "tm-edit-tiddler", param: "Room 4", tiddlerTitle: "Room 4" });
    await turn();
    herm.wiki.addTiddler(new tw.Tiddler(herm.wiki.getTiddler(draft), { "draft.title": "Great Hall" }));
    await turn();
    inside(ROOM4).dispatchEvent({ type: "tm-save-tiddler", param: draft, tiddlerTitle: draft });
    await turn();
    const HALL = "lar://herm/#Great%20Hall";
    expect(herm.wiki.tiddlerExists("Room 4")).toBe(false);
    expect(story()).toEqual([HALL, "Home"]);
    expect(html()).toContain(`data-lar-address="${HALL}"`);
    // Close leaves the face's story and touches no record.
    inside(HALL).dispatchEvent({ type: "tm-close-tiddler", param: "Great Hall", tiddlerTitle: "Great Hall" });
    await turn();
    expect(story()).toEqual(["Home"]);
    expect(herm.wiki.tiddlerExists("Great Hall")).toBe(true);
    // Delete takes the herm's record away through the herm's port, and the entry leaves the story.
    await show("lar://herm/#Room%205", "Home");
    inside("lar://herm/#Room%205").dispatchEvent({ type: "tm-delete-tiddler", param: "Room 5", tiddlerTitle: "Room 5" });
    await turn();
    expect(herm.wiki.tiddlerExists("Room 5")).toBe(false);
    expect(roads.get("herm")!.writes().some((record) => record.title === "Room 5" && record.tombstone === true)).toBe(true);
    expect(story()).toEqual(["Home"]);
  });

  test("a rename with the relink box ticked leaves a forwarder in the herm's store, and the face's story follows the page", async () => {
    const { tw, herm, show, inside, story } = await page();
    herm.wiki.addTiddler(new tw.Tiddler({ title: "$:/config/RelinkOnRename", text: "yes" }));
    await show(ROOM4, "Home");
    const draft = "Draft of 'Room 4'";
    inside(ROOM4).dispatchEvent({ type: "tm-edit-tiddler", param: "Room 4", tiddlerTitle: "Room 4" });
    await turn();
    herm.wiki.addTiddler(new tw.Tiddler(herm.wiki.getTiddler(draft), { "draft.title": "Great Hall" }));
    await turn();
    inside(ROOM4).dispatchEvent({ type: "tm-save-tiddler", param: draft, tiddlerTitle: draft });
    await turn();
    expect((herm.wiki.getTiddler("Room 4") as any)?.fields["forward-to"]).toBe("Great Hall");
    expect(tw.wiki.tiddlerExists("Room 4")).toBe(false);
    expect(story()).toEqual(["lar://herm/#Great%20Hall", "Home"]);
  });

  test("clone lands a copy in the face's wiki under the title the person gives", async () => {
    const { tw, herm, roads, face, find, root, show, inside, story } = await page();
    await show(ROOM4);
    const hermBefore = roads.get("herm")!.writes().length;
    // The core's clone button sends `tm-new-tiddler` with the tiddler's own title as its template.
    inside(ROOM4).dispatchEvent({ type: "tm-new-tiddler", param: "Room 4" });
    await turn();
    const draft = tw.wiki.filterTiddlers("[has[draft.of]]")[0];
    expect(tw.wiki.getTiddler(draft).fields).toMatchObject({ text: "the herm's hall: [[Room 5]]", "draft.title": "Room 4" });
    expect(story()).toContain(draft);
    expect(herm.wiki.filterTiddlers("[has[draft.of]]")).toEqual([]);
    tw.wiki.addTiddler(new tw.Tiddler(tw.wiki.getTiddler(draft), { "draft.title": "My Hall" }));
    await turn();
    find(root, (widget: any) => widget.parseTreeNode?.type === "list").dispatchEvent({ type: "tm-save-tiddler", param: draft, tiddlerTitle: draft });
    await turn();
    expect(tw.wiki.getTiddler("My Hall").fields).toMatchObject({ text: "the herm's hall: [[Room 5]]" });
    expect(face.writes().some((record) => record.title === "My Hall" && !record.tombstone)).toBe(true);
    expect(roads.get("herm")!.writes().length).toBe(hermBefore);
    expect(herm.wiki.tiddlerExists("My Hall")).toBe(false);
  });

  test("a read that misses in the face and hits in the herm offers the herm's address; a shadow the herm supplies says so", async () => {
    const { tw, herm, html, show, click, story } = await page();
    const temp = (): string[] => tw.wiki.filterTiddlers("[all[tiddlers]prefix[$:/temp/lares/]] [all[tiddlers]prefix[$:/state/]]").sort();
    const before = temp();
    await show("Room 5", "Nowhere");
    expect(html()).toContain("herm holds a tiddler of this title");
    expect(html().split("lar-missing-offer").length - 1).toBe(1);
    // The offer speaks alone: the core's hint draws only for a title no wiki holds.
    expect(html().split("Missing tiddler").length - 1).toBe(1);
    // The offer asked the herm's live store and left nothing behind in the face.
    expect(temp()).toEqual(before);
    await click("lar://herm/#Room%205");
    expect(story()).toContain("lar://herm/#Room%205");
    // The herm lets the title go: the next paint offers nothing.
    herm.wiki.deleteTiddler("Room 5");
    await show("Room 5");
    expect(html()).not.toContain("lar-missing-offer");
    // A setting the herm's bundle supplies reads in the face as a shadow, and names where the herm's own takes an edit.
    await show("$:/config/Witness/Value");
    expect(html()).toContain("herm supplies this tiddler");
    expect(html()).toContain("lar://herm/#$%3A/config/Witness/Value");
    expect(placeOfAddress("lar://herm/#$%3A/config/Witness/Value")).toEqual({ word: "herm", title: "$:/config/Witness/Value" });
  });

  test("an edited herm page offers to let each edit go, by the engine's own delete on the herm's copy", async () => {
    const MEME = "lar:///ha.ka.ba/herm/notes", AT = "lar://herm/ha.ka.ba/herm/notes";
    const stand = async () => {
      const made = await page();
      made.roads.get("herm")!.snapshot([
        { title: MEME, fields: { text: "the person's notes" }, canon: "edited" },
        { title: `${MEME}#/first`, fields: { text: "the person's first part" }, canon: "edited" },
        { title: `${MEME}#/second`, fields: { text: "canon's second part" }, canon: "held" },
        { title: "Room 5", fields: { text: "canon's fifth room" }, canon: "held" },
        { title: `${MEME}#/third`, fields: {}, deleted: true, canon: "edited" } as never,
        { title: "Room 4", fields: { text: "no canon holds this" } },
      ]);
      await turn();
      const undo = (name: string): any => made.find(made.root, (widget) => widget.parseTreeNode?.type === "button" && widget.getAttribute?.("data-lar-undo") === name);
      const press = async (name: string): Promise<void> => { const button = undo(name); button.invokeActions(button, {}); await turn(); };
      const left = (): Array<{ title: string; mode: string | undefined }> => made.roads.get("herm")!.writes().filter((record) => record.tombstone).map(({ title, mode }) => ({ title, mode }));
      return { ...made, undo, press, left };
    };
    const one = await stand();
    // A page canon holds as written, and a page canon never held, offer nothing.
    await one.show("lar://herm/#Room%205", ROOM4);
    expect(one.html()).toContain(`data-lar-canon="held"`);
    expect(one.html()).not.toContain("lar-canon-undo");
    // The edited page offers one button for the page whole and one for the section whose own copy reads edited.
    await one.show(AT);
    expect(one.html()).toContain(`data-lar-canon="edited"`);
    expect(one.undo("page")).not.toBeNull();
    expect(one.html()).toContain("Let this edit go");
    expect(one.undo(`${MEME}#/first`)).not.toBeNull();
    expect(one.undo(`${MEME}#/second`)).toBeNull();
    // The section's button lets that copy alone go, as a plain delete on the herm's port.
    await one.press(`${MEME}#/first`);
    expect(one.left()).toEqual([{ title: `${MEME}#/first`, mode: undefined }]);
    expect(one.herm.wiki.tiddlerExists(MEME)).toBe(true);
    // The page's button lets every edited copy go and leaves the section canon holds; the face's port carries none of it.
    const two = await stand();
    await two.show(AT);
    await two.press("page");
    expect(two.left().sort((a, b) => a.title.localeCompare(b.title))).toEqual([{ title: MEME, mode: undefined }, { title: `${MEME}#/first`, mode: undefined }]);
    expect(two.herm.wiki.tiddlerExists(`${MEME}#/second`)).toBe(true);
    expect(two.face.writes().filter((record) => record.tombstone)).toEqual([]);
    // A section canon holds and the herm hid draws its own button: the press calls the delete door with `way=reveal`, on the herm's port.
    const three = await stand();
    await three.show(AT);
    expect(three.html()).toContain("Show canon's third again");
    const shows = three.find(three.root, (widget) => widget.parseTreeNode?.type === "button" && widget.getAttribute?.("data-lar-show") === `${MEME}#/third`);
    shows.invokeActions(shows, {});
    await turn();
    expect(three.roads.get("herm")!.asks()).toEqual([{ kind: "call", subject: "delete", args: { title: `${MEME}#/third`, way: "reveal" } }]);
    expect(three.face.asks()).toEqual([]);
  });

  test("a missing section's press in a draft drawn under its address opens that section's draft in the herm, once", async () => {
    const PAGE = "lar:///ha.ka.ba/herm/notes", AT = "lar://herm/ha.ka.ba/herm/notes", SECTION = `${PAGE}#/costs`, CARRIER = "text/memetic-wikitext+tiddlywiki";
    const { tw, herm, face, html, show, find, root, story, own } = await page();
    tw.wiki.addTiddler(new tw.Tiddler({ title: "$:/state/showeditpreview", text: "yes" }));
    herm.wiki.addTiddler(new tw.Tiddler({ title: "$:/state/showeditpreview", text: "yes" }));
    herm.wiki.addTiddler(new tw.Tiddler({ title: `Draft of '${PAGE}'`, type: CARRIER, "draft.of": PAGE, "draft.title": PAGE, text: `<<~ kahea ahu slot=\`${SECTION}\`>>` }));
    await show(AT);
    expect(html()).toContain("Create #/costs");
    const before = face.writes().length;
    for (let presses = 0; presses < 2; presses++) {
      const button = find(root, (widget) => widget.parseTreeNode?.type === "button" && /lar-ahu-create/.test(widget.getAttribute?.("class") ?? ""));
      button.getBoundingClientRect = () => undefined;  // the fake document measures nothing
      button.invokeActionString(button.getAttribute("actions"), button, null);
      await turn();
      expect(herm.wiki.filterTiddlers(`[all[tiddlers]field:draft.of[${SECTION}]]`)).toEqual([`Draft of '${SECTION}'`]);
    }
    expect(herm.wiki.getTiddler(`Draft of '${SECTION}'`)!.fields).toMatchObject({ "draft.title": SECTION, type: CARRIER });
    expect(story()).toEqual([AT, `${AT}#/costs`]);
    expect([own(), face.writes().slice(before)]).toEqual([["Home"], []]);
  });
});
