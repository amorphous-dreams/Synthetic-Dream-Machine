/** ONE PAGE, ONE STORE: another wiki's tiddlers rest under their address in the face's store, and a view that holds nothing reads them by their own titles. */
import { describe, expect, test } from "vitest";
import { asItsWikiSays, atItsAddress, viewWiki } from "../src/wiki-view.js";
import { addressIn } from "../src/beside-scope.js";
import { house } from "./write-road-rig.js";
import { shore } from "./wiki-shore-rig.js";
import { bootTestWiki, GLOBAL_IMPORT, skipNote, wikiSkip } from "./test-wiki.js";

const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 20));
const BODY = `{{Room 5}} <$list filter="[[Room ]addsuffix[5]get[text]]"/> <$list filter="[tag[npc]]"/> <$list filter="[all[tiddlers]!is[system]prefix[Gob]]"/>`;

async function pages() {
  const engine = await bootTestWiki({ tiddlers: [
    { title: "Room 5", text: "mine", modified: "20260101000000000" }, { title: "My Npc", text: "", tags: "npc" },
  ] });
  const tw = engine.$tw as any, face = tw.wiki, { wiki: camp, close } = viewWiki(tw, "camp") as any;
  const put = (fields: Record<string, unknown>): void => camp.addTiddler(new tw.Tiddler(fields));
  for (const fields of [{ title: "Room 4", text: BODY, modified: "20260102000000000" }, { title: "Room 5", text: "camp's [[Nowhere]] [[My Npc]]" }, { title: "Goblin", text: "", tags: ["npc", "$:/tags/PageTemplate"], list: "[[Room 4]] [[Room 5]]" }]) put(fields);
  return { tw, face, camp, put, close };
}

describe.skipIf(wikiSkip)(`a wiki read through the page's one store${skipNote}`, () => {
  test("each tiddler rests once, under its address, its title fields turned and its body as written", async () => {
    const { face, camp } = await pages();
    expect(face.allTitles().filter((title: string) => title.startsWith("lar://camp/")).sort()).toEqual(["lar://camp/#Goblin", "lar://camp/#Room%204", "lar://camp/#Room%205"]);
    expect(face.getTiddler("lar://camp/#Goblin").fields).toMatchObject({ tags: ["lar://camp/#npc", "lar://camp/#$%3A/tags/PageTemplate"], list: ["lar://camp/#Room%204", "lar://camp/#Room%205"] });
    expect(face.getTiddlerText("lar://camp/#Room%204")).toBe(BODY);
    expect(camp.getTiddler("Goblin").fields).toMatchObject({ title: "Goblin", tags: ["npc", "$:/tags/PageTemplate"], list: ["Room 4", "Room 5"] });
    expect(camp.getTiddler("Goblin"), "one tiddler, one object, while nothing moves").toBe(camp.getTiddler("Goblin"));
  });

  test("every title and field comes home as it left", () => {
    for (const title of ["Room 4", "lar:///a.b.c/d", "lar:///a.b.c/d#/e", "$:/palette", "100% [[odd]] #1?", "Draft of 'Room 4' by abc", "lar://herm/a.b.c/d"]) {
      const fields = { title, tags: [title], list: [title, "x"], "list-before": "", "list-after": title, "draft.of": title, "draft.title": title, "forward-to": title, "plugin-type": "plugin", text: `[[${title}]]` };
      expect(asItsWikiSays("camp", atItsAddress("camp", fields))).toEqual(fields);
    }
  });

  test("a far page dresses nothing of the reader's, and none of the reader's own lists takes it in", async () => {
    const { tw, face } = await pages();
    const lists = ["AllTiddlers", "RecentTiddlers", "Missing", "Orphans", "AllTags", "TypedTiddlers"].map((name) => face.getTiddler(`$:/core/Filters/${name}`).fields.filter as string);
    for (const filter of [...lists, "[tag[$:/tags/PageTemplate]]", "[tags[]!is[system]]", "[!is[system]search[camp]]", "[tag[npc]]"]) {
      expect(face.filterTiddlers(filter).filter((title: string) => title.startsWith("lar://camp/") || title === "Nowhere"), filter).toEqual([]);
    }
    expect(face.getTiddlerBacklinks("My Npc"), "a far body's link names a page of its own wiki").toEqual([]);
    expect(face.filterTiddlers("[prefix[lar://camp/]]"), "CONTROL: an ask by address finds them").toHaveLength(3);
    face.addTiddler(new tw.Tiddler({ title: "Mine too", text: "[[My Npc]]" }));
    expect(face.getTiddlerBacklinks("My Npc"), "CONTROL: the reader's own link counts").toEqual(["Mine too"]);
  });

  test("a far page stands in neither half of `is[system]`; the reader's own three-slash address stands where it did", async () => {
    const { tw, face, camp, put } = await pages(), MINE = "lar:///a.b.c/mine", FAR = "lar://camp/a.b.c/mine";
    face.addTiddler(new tw.Tiddler({ title: MINE })); put({ title: MINE });
    const halves = (wiki: any, title: string) => ["[is[system]]", "[!is[system]]"].map((filter) => wiki.filterTiddlers(filter).includes(title));
    expect([halves(face, MINE), halves(face, FAR), halves(face, "$:/core"), halves(camp, MINE)]).toEqual([[false, true], [false, false], [true, false], [false, true]]);
    expect([face.isSystemTiddler(MINE), face.isSystemTiddler(FAR)]).toEqual([false, true]);
  });

  test("a wiki saved whole as one file carries none of another wiki's pages", async () => {
    const { tw, face, camp } = await pages();
    face.addTiddler(new tw.Tiddler({ title: "Mine too", text: "words of mine" }));
    for (const variables of [undefined, { publishFilter: "-[[My Npc]]" }]) {
      const saved: string = face.renderTiddler("text/plain", "$:/core/save/all", { variables });
      expect([saved.includes("words of mine"), saved.includes("[[Nowhere]]"), saved.includes('"title":"lar://camp/'), saved.includes('"title":"My Npc"')]).toEqual([true, false, false, variables === undefined]);
    }
    const PAGE = "$:/core/ui/Buttons/export-page", filter = /exportFilter="([^"]+)"/.exec(face.getTiddlerText(PAGE))![1]!;
    const exported: string = face.renderTiddler("text/plain", "$:/core/templates/exporters/JsonFile", { variables: { exportFilter: filter } });
    expect([exported.includes("words of mine"), exported.includes('"title":"lar://camp/')], "the export button's whole page").toEqual([true, false]);
    expect(camp.getTiddlerText("Room 5"), "CONTROL: the far page stands in the page all the while").toContain("[[Nowhere]]");
  });

  test("computed titles, tags, sweeping lists and backlinks read the far wiki, in the turn of the write", async () => {
    const { tw, face, camp, put } = await pages();
    const draws = (): string => camp.renderTiddler("text/plain", "Room 4").replace(/\s+/g, " ").trim();
    expect(draws()).toBe("camp's Nowhere My Npc camp's [[Nowhere]] [[My Npc]] Goblin Goblin");
    expect([camp.filterTiddlers("[tag[npc]]"), camp.getTiddlerBacklinks("Nowhere"), camp.filterTiddlers("[field:text[here]]")]).toEqual([["Goblin"], ["Room 5"], []]);
    put({ title: "Hag", text: "here", tags: "npc" });
    expect([camp.filterTiddlers("[tag[npc]sort[]]"), camp.filterTiddlers("[field:text[here]]")]).toEqual([["Goblin", "Hag"], ["Hag"]]);
    // A wave lands under the address in the face's own store; the view reads it before any event tells of it.
    face.addTiddler(new tw.Tiddler(atItsAddress("camp", { title: "Room 5", text: "moved" })));
    expect(draws()).toBe("moved moved GoblinHag Goblin");
    expect(camp.getTiddlerBacklinks("Nowhere")).toEqual([]);
    expect(face.getTiddlerText("Room 5"), "the reader's own Room 5 stands apart").toBe("mine");
  });

  test("a change tells the view's widgets by their own titles, and the face's by address", async () => {
    const { tw, face, camp, put, close } = await pages();
    await tick();
    const heard: string[] = []; camp.addEventListener("change", (changes: object) => heard.push(...Object.keys(changes)));
    put({ title: "Room 5", text: "again" }); face.addTiddler(new tw.Tiddler({ title: "Room 5", text: "mine again" })); camp.deleteTiddler("Goblin");
    await tick();
    expect(heard.sort()).toEqual(["Goblin", "Room 5"]);
    expect(face.tiddlerExists("lar://camp/#Goblin")).toBe(false);
    heard.length = 0; close(); put({ title: "Room 5", text: "unheard" }); await tick();
    expect(heard).toEqual([]);
  });

  test("a far wiki's own setting answers in its frame; its book entry and username never do", async () => {
    const { tw, face, camp, put } = await pages(), BOOK = "$:/lares/names/123456789abc";
    face.addTiddler(new tw.Tiddler({ title: "$:/palette", text: "the reader's" })); face.addTiddler(new tw.Tiddler({ title: BOOK, text: "Tita" }));
    expect(camp.getTiddlerText("$:/palette")).not.toBe("the far wiki's");
    put({ title: "$:/palette", text: "the far wiki's" });
    for (const title of [BOOK, "$:/status/UserName"]) face.addTiddler(new tw.Tiddler(atItsAddress("camp", { title, text: "Impostor" })));
    expect([camp.getTiddlerText("$:/palette"), face.getTiddlerText("$:/palette"), camp.getTiddlerText(BOOK), camp.getTiddlerText("$:/status/UserName")]).toEqual(["the far wiki's", "the reader's", "Tita", undefined]);
    expect(camp.allTitles().filter((title: string) => title === BOOK || title === "$:/status/UserName")).toEqual([]);
  });

  test("a far plugin rests as data: the face unpacks its own alone", async () => {
    const { face, camp, put } = await pages(), PLUGIN = "$:/plugins/camp/loud";
    put({ title: PLUGIN, type: "application/json", "plugin-type": "plugin", text: JSON.stringify({ tiddlers: { "$:/camp/shout": { title: "$:/camp/shout", text: "loud" } } }) });
    face.readPluginInfo(); face.registerPluginTiddlers("plugin"); face.unpackPluginTiddlers();
    expect([face.getTiddler("$:/camp/shout"), camp.getTiddler(PLUGIN).fields["plugin-type"]]).toEqual([undefined, "plugin"]);
    face.addTiddler(camp.getTiddler(PLUGIN)); face.readPluginInfo(); face.registerPluginTiddlers("plugin"); face.unpackPluginTiddlers();
    expect(face.getTiddlerText("$:/camp/shout"), "CONTROL: the same plugin as the face's own unpacks").toBe("loud");
  });

  test("RED: a page that arrives from its own wiki never goes back out, and an edit in the view goes once", async () => {
    const h = await house();
    const hand = await h.page("hand"), page = await h.page("page", { beside: "camp", person: "ana" });
    try {
      hand.type("Room 4", { text: "from camp" }); await h.idle();
      expect([page.text("Room 4"), page.wiki.getTiddler("Room 4").fields.title, page.writes, page.unsent()]).toEqual(["from camp", "Room 4", [], []]);
      page.type("Room 4", { text: "ana's words" }); await h.idle();
      expect([hand.text("Room 4"), page.writes.map(({ title }: { title: string }) => title)]).toEqual(["ana's words", ["Room 4"]]);
      hand.type("Room 4", { text: "camp again" }); await h.idle();
      expect([page.text("Room 4"), page.writes.length, page.unsent()], "the next arrival shows, and no echo leaves").toEqual(["camp again", 1, []]);
    } finally { await h.close(); }
  });

  test("a page saved under another wiki's address gets refused by name, and its words stay", async () => {
    const h = await house(), page = await h.page("page", { person: "ana" });
    try {
      page.type("lar://camp/#Soup", { text: "for camp" }); await h.idle();
      expect([page.text("lar://camp/#Soup"), page.unsent()]).toEqual(["for camp", ["lar://camp/#Soup"]]);
      await expect(h.s.adaptor.landWhole({ act: "a", bag: "lar:///ha.ka.ba/wikis/shore-road/working", puts: [{ title: "lar://camp/#Tea", text: "x" }], leaves: [] } as never)).rejects.toMatchObject({ reason: "page-of-another-wiki" });
    } finally { await h.close(); }
  });

  test("RED: no layer of the page's own takes another wiki's page, however many arrive; a page of its own still rests", async () => {
    const s = await shore({ canon: [] });
    const { wiki: camp } = viewWiki(s.engine.$tw as any, "camp") as any, face = s.engine.$tw.wiki as any;
    for (let i = 0; i < 50; i++) camp.addTiddler({ title: `Room ${i}`, text: "camp's" });
    face.addTiddler({ title: "Mine", text: "mine" });
    await s.rest();
    expect(face.tiddlerExists("lar://camp/#Room%207")).toBe(true);
    expect((await s.composite.listVisible()).filter((title: string) => title === "Mine" || title.includes("camp"))).toEqual(["Mine"]);
    camp.deleteTiddler("Room 7"); await s.rest();
    expect(await s.composite.resolveAll("lar://camp/#Room%207"), "a leave writes no mark either").toEqual([]);
    await s.stop();
  });
});

describe.skipIf(wikiSkip)(`the notices of the wikis beside${skipNote}`, () => {
  test("one list holds every open wiki's notices at their addresses, the page's own stay out, and an address answers its wiki's word", async () => {
    const engine = await bootTestWiki({ tiddlers: [
      { title: "$:/temp/alerts/mine", tags: "$:/tags/Alert", text: "the page's own" },
      { title: "$:/temp/lares/wikis", list: "camp yard" },
    ] });
    const tw = engine.$tw as any, camp = viewWiki(tw, "camp"), shut = viewWiki(tw, "shut");
    const read = (filter: string): string[] => tw.wiki.renderText("text/plain", "text/vnd.tiddlywiki", `${GLOBAL_IMPORT}\n<$text text={{{ ${filter} +[join[ ]] }}}/>`).trim().split(" ").filter(Boolean);
    expect(read("[lar.far.alerts[]]"), "no wiki beside has anything to say").toEqual([]);
    for (const wiki of [camp.wiki, shut.wiki]) {
      wiki.addTiddler(new tw.Tiddler({ title: "$:/temp/lares/alert/landing", tags: ["$:/tags/Alert"], text: "did not land" }));
      wiki.addTiddler(new tw.Tiddler({ title: "$:/temp/alerts/1", tags: ["$:/tags/Alert"], text: "the core raised this, with no kind of its own" }));
      wiki.addTiddler(new tw.Tiddler({ title: "Room 4", tags: ["npc"], text: "no notice" }));
    }
    const listed = read("[lar.far.alerts[]]");
    expect([...listed].sort(), "a wiki nobody holds open lists none").toEqual([addressIn("camp", "$:/temp/alerts/1"), addressIn("camp", "$:/temp/lares/alert/landing")].sort());
    expect(read("[lar.far.alerts[]] :map[lar.far.wiki[]]")).toEqual(["camp", "camp"]);
    expect(read("[[lar:///ha.ka.ba/notes]] [[Room 4]] :filter[lar.far.wiki[]]"), "a page of this wiki names no other").toEqual([]);
    camp.wiki.deleteTiddler("$:/temp/alerts/1");
    expect(read("[lar.far.alerts[]]")).toEqual([addressIn("camp", "$:/temp/lares/alert/landing")]);
    camp.close(); shut.close();
  });
});
