/**
 * A SHARED PAGE SAVES PRIVATE, AND NOBODY HEARS (lar:///ha.ka.ba/kina/a-shared-page-saves-private-unheard). A face with no writer's seat
 * saves a page everyone shares: the copy rests in that face's private layer and shows there, as a recipe stacks, no draft stands, and one
 * alert names every page the person now covers. The put door's half stands in `wiki-engine.test.ts`.
 */
import { afterEach, describe, expect, test } from "vitest";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { seatLayerAnswers } from "../src/bag-of.js";
import { coversShared } from "../src/own-copy.js";
import { skipNote, wikiSkip } from "./test-wiki.js";
import { canonBag, personalBag, shore, stopShores } from "./wiki-shore-rig.js";
import { house } from "./write-road-rig.js";

const SOUP = "Soup", ROAD = "Road", SAID = `own-copy/${personalBag}`;
const layers = { canon: [{ title: ROAD, text: "the road" }], working: [{ title: SOUP, text: "two salts", caption: "ours" }] };
afterEach(stopShores);

describe.skipIf(!!wikiSkip)(`a hand on the island, with no writer's seat${skipNote}`, () => {
  const seatless = (more: Parameters<typeof shore>[0] = {}) => shore({ ...layers, ...more }, { seatless: true });
  const listed = (s: Awaited<ReturnType<typeof seatless>>) => s.wiki.filterTiddlers(`[list[$:/temp/lares/alert/${SAID}]]`);
  const drafts = (s: Awaited<ReturnType<typeof seatless>>) => s.wiki.filterTiddlers("[all[tiddlers]has[draft.of]]");

  test("a save over a shared page rests in private, shows at once, leaves the shared words alone, and says which pages it covers", async () => {
    const s = await seatless();
    s.type(SOUP, "one salt"); await s.rest();
    s.type(ROAD, "my road"); await s.rest();
    s.type(SOUP, "no salt"); await s.rest();
    expect([s.says(SOUP), s.held("personal", SOUP), s.held("working", SOUP), s.held("canon", ROAD), drafts(s)]).toEqual(["no salt", "no salt", "two salts", "the road", []]);
    expect([s.alerts(), listed(s).sort()]).toEqual([[SAID], [ROAD, SOUP]]);
  });

  test("somebody else changes the shared page afterwards: the person's copy still shows, and the alert still names the page", async () => {
    const s = await seatless();
    s.type(SOUP, "one salt"); await s.rest();
    await s.peer("working", (store) => store.put({ tiddler: { title: SOUP, text: "three salts" } }, { kind: "crdt-remote", edgeIsland: "brother" })); await s.rest();
    expect([s.says(SOUP), s.held("working", SOUP), listed(s)]).toEqual(["one salt", "three salts", [SOUP]]);
  });

  test("a page nobody shared, and a person's own view of the wiki, save in private with nothing said", async () => {
    const s = await seatless({ canon: [{ title: "$:/state/folded/x", text: "show" }] });
    s.type("Mine", "new"); s.type("$:/state/folded/x", "hide"); await s.rest();
    expect([s.held("personal", "Mine"), s.alerts()]).toEqual(["new", []]);
  });

  test("somebody deletes the shared page, by either form: the copy stands alone, so the line lets it go and offers no way to lose it", async () => {
    for (const kapae of [false, true]) {
      const s = await seatless();
      s.type(SOUP, "one salt"); s.type(ROAD, "my road"); await s.rest();
      await s.peer("working", (store) => kapae ? store.tombstone(SOUP, { kind: "crdt-remote", edgeIsland: "brother" }) : store.remove(SOUP, { kind: "crdt-remote", edgeIsland: "brother" })); await s.rest();
      expect([s.says(SOUP), listed(s)]).toEqual(["one salt", [ROAD]]);
      await s.stop();
    }
  });

  test("one copy of two leaves: the alert stays for the other", async () => {
    const s = await seatless();
    s.type(SOUP, "one salt"); s.type(ROAD, "my road"); await s.rest();
    await s.composite.removeInBag(personalBag, SOUP, { kind: "lares-verb", requestId: "take-one" }); await s.rest();
    expect(s.alerts()).toEqual([SAID]);
  });

  test("many copies landing together leave one alert that names them all", async () => {
    const titles = Array.from({ length: 30 }, (_, i) => `Page ${i}`), s = await seatless({ working: titles.map((title) => ({ title, text: "shared" })) });
    for (const title of titles) s.type(title, "mine");
    await s.rest();
    expect([s.alerts(), listed(s).length]).toEqual([[SAID], 30]);
  });

  test("a copy that stood before the wiki woke gets named at once, one nobody shares stays quiet, and the list lets a page go with its copy", async () => {
    const s = await seatless({ personal: [{ title: SOUP, text: "my own copy" }, { title: "Mine", text: "only mine" }, { title: "$:/state/x", text: "view" }] });
    await s.rest();
    expect([s.held("personal", SOUP), s.held("working", SOUP), listed(s)]).toEqual(["my own copy", "two salts", [SOUP]]);
    const covers = () => s.wiki.filterTiddlers(`[list[$:/temp/lares/alert/${SAID}]] :filter[lar.bag[]match[${personalBag}]]`);
    expect(covers()).toEqual([SOUP]);
    await s.composite.removeInBag(personalBag, SOUP, { kind: "lares-verb", requestId: "take-my-copy" }); await s.rest();
    expect([s.says(SOUP), covers()]).toEqual(["two salts", []]);
    expect(s.alerts(), "the alert leaves with the last page it names").toEqual([]);
  });

  test("a wiki waking over no copies of its own says nothing", async () => {
    const s = await seatless(); await s.rest();
    expect(s.alerts()).toEqual([]);
  });

  test("a face that holds its seat saves to the shared layer, and nothing gets said", async () => {
    const s = await shore(layers);
    s.type(SOUP, "one salt"); await s.rest();
    expect([s.held("working", SOUP), s.alerts(), drafts(s)]).toEqual(["one salt", [], []]);
  });
});

test.skipIf(!!wikiSkip)(`a page's saved draft closes, its words show, and the alert crosses; the copy's delete shows the shared page again${skipNote}`, async () => {
  const h = await house(layers, undefined, { seatless: true }), p = await h.page("p"), draft = p.open(SOUP);
  p.draftType(draft, { text: "one salt" }); await h.idle();
  p.save(draft); await h.idle();
  expect([p.text(SOUP), p.drafts(SOUP), h.s.held("personal", SOUP), h.s.held("working", SOUP), p.unsent()]).toEqual(["one salt", {}, "one salt", "two salts", []]);
  expect(p.alerts()).toHaveLength(1);
  expect(p.field(p.alerts()[0]!, "list")).toBe(SOUP);
  p.wiki.deleteTiddler(SOUP); await h.idle();
  expect([p.text(SOUP), h.s.held("working", SOUP)]).toEqual(["two salts", "two salts"]);
  await h.close();
});

describe.skipIf(!!wikiSkip)(`a page nobody lent this face leaves for nobody${skipNote}`, () => {
  const STANDS = `$:/temp/lares/alert/still-stands/${wikiSlotUri("shore-road", "working")}`;
  const named = (p: Awaited<ReturnType<Awaited<ReturnType<typeof house>>["page"]>>) => p.wiki.filterTiddlers(`[list[${STANDS}]]`);

  test("a delete moves nothing and says the page still stands; hiding it takes it off this person's view alone, and the line leaves", async () => {
    const h = await house(layers, undefined, { seatless: true }), p = await h.page("p");
    p.wiki.deleteTiddler(SOUP); await h.idle();
    expect([p.text(SOUP), p.alerts(), named(p), p.unsent()]).toEqual(["two salts", [STANDS], [SOUP], []]);
    seatLayerAnswers(p.wiki, p.adaptor);   // as a page seats them (`wikis-beside.ts`)
    const drawn = p.wiki.renderText("text/html", "text/vnd.tiddlywiki", `<$tiddler tiddler="${STANDS}"><$transclude/></$tiddler>`);
    expect(drawn).toContain("they still stand"); expect(drawn).toMatch(/<a[^>]*>Soup<\/a> <button[^>]*>Hide it from my view<\/button>/);
    void p.adaptor.raiseKapae(SOUP); await h.idle();
    expect([p.text(SOUP), h.s.held("personal", SOUP), h.s.held("working", SOUP), p.alerts()]).toEqual([undefined, "(kapae)", "two salts", []]);
    await h.close();
  });

  test("a rename leaves the shared page at its first name, and says so", async () => {
    const h = await house(layers, undefined, { seatless: true }), p = await h.page("p"), draft = p.open(SOUP);
    p.draftType(draft, { "draft.title": "Stew" }); await h.idle(); p.save(draft); await h.idle();
    expect([p.text("Stew"), h.s.held("working", "Stew"), p.text(SOUP), named(p)]).toEqual(["two salts", null, "two salts", [SOUP]]);
    await h.close();
  });

  test("a face that may write deletes a page canon ships: the page stands, one line says so, and offers no hide everybody would feel", async () => {
    const h = await house(layers), p = await h.page("p"), LINE = `$:/temp/lares/alert/still-stands/${canonBag}`;
    p.wiki.deleteTiddler(ROAD); await h.idle();
    expect([p.text(ROAD), p.alerts(), h.s.held("working", ROAD)]).toEqual(["the road", [LINE], null]);
    seatLayerAnswers(p.wiki, p.adaptor);
    const drawn = p.wiki.renderText("text/html", "text/vnd.tiddlywiki", `<$tiddler tiddler="${LINE}"><$transclude/></$tiddler>`);
    expect(drawn).toMatch(/comes with this wiki[^]*<a[^>]*>Road<\/a>/); expect(drawn).not.toContain("<button");
    p.type(ROAD, { text: "our road" }); await h.idle();
    expect(p.alerts(), "the wiki's own copy covers it, and the line leaves").toEqual([]);
    p.wiki.deleteTiddler(ROAD); await h.idle();
    expect([p.text(ROAD), p.alerts()], "letting the wiki's own copy go says nothing").toEqual(["the road", []]);
    await h.close();
  });

  test("a delete of one's own copy, of a view's own tiddler, and by a face that may write, says nothing", async () => {
    const h = await house({ ...layers, canon: [...layers.canon, { title: "$:/state/x", text: "show" }] }, undefined, { seatless: true }), p = await h.page("p");
    p.type(SOUP, { text: "one salt" }); await h.idle(); expect(h.s.held("personal", SOUP)).toBe("one salt");
    p.wiki.deleteTiddler(SOUP); p.wiki.deleteTiddler("$:/state/x"); await h.idle();
    expect([p.text(SOUP), p.alerts()]).toEqual(["two salts", []]);
    await h.close();
    const seated = await house(layers), q = await seated.page("q");
    q.wiki.deleteTiddler(SOUP); await seated.idle();
    expect([q.text(SOUP), q.alerts()]).toEqual([undefined, []]);
    await seated.close();
  });
});

test.skipIf(!!wikiSkip)(`a person hands copies back from the notice: one by its own button, every other in one press and one write${skipNote}`, async () => {
  const pages = Array.from({ length: 30 }, (_, i) => `Page ${i}`), h = await house({ working: pages.map((title) => ({ title, text: "shared" })) }, undefined, { seatless: true }), p = await h.page("p");
  seatLayerAnswers(p.wiki, p.adaptor);
  for (const title of pages) p.type(title, { text: "mine" });
  p.type("Mine", { text: "only mine" }); await h.idle();
  const [line] = p.alerts() as [string];
  const press = async (label: RegExp): Promise<string> => {
    let asked = "";
    const widget = p.wiki.makeWidget(p.wiki.parseText("text/vnd.tiddlywiki", `<$tiddler tiddler="${line}"><$transclude/></$tiddler>`), { document: p.document });
    widget.render(p.document.createElement("div"), null);
    const buttons = (at: any): any[] => [...(at.parseTreeNode?.type === "button" ? [at] : []), ...(at.children ?? []).flatMap(buttons)];
    const button = buttons(widget).find((one) => label.test(one.domNodes[0].textContent));
    expect(button, String(label)).toBeDefined();
    for (const action of (function acts(at: any): any[] { return (at.children ?? []).flatMap((one: any) => one.parseTreeNode?.type === "action-confirm" ? [one] : acts(one)); })(button)) { asked = action.getAttribute("$message"); for (const inner of action.children) inner.invokeAction(button, {}); }
    await h.idle();
    return asked;
  };
  const mine = () => pages.filter((title) => p.text(title) === "mine");
  expect(await press(/^Use the shared page$/)).toBe("Your copy leaves, with what you wrote in it, and the shared page shows: Page 0");
  expect(mine()).toHaveLength(29);
  const posts = p.posts();
  expect(await press(/^Use the shared page for all 29$/)).toMatch(/^29 copies of yours leave, with what you wrote in them, and the shared pages show: (?:Page \d+, ){11}Page \d+ …$/);
  expect([mine(), p.text("Mine"), p.posts() - posts, p.alerts(), h.s.held("working", "Page 3")]).toEqual([[], "only mine", 1, [], "shared"]);
  await h.close();
});

test.skipIf(!!wikiSkip)(`a copy that joins while the question waits stays, for nobody agreed to it${skipNote}`, async () => {
  const pages = ["Soup", "Bread", "Tea", "Salt"], h = await house({ working: pages.map((title) => ({ title, text: "shared" })) }, undefined, { seatless: true }), p = await h.page("p");
  seatLayerAnswers(p.wiki, p.adaptor);
  p.type("Soup", { text: "mine" }); p.type("Bread", { text: "mine" }); p.type("Tea", { text: "mine" }); await h.idle();
  const root = p.wiki.makeWidget(p.wiki.parseText("text/vnd.tiddlywiki", `<$tiddler tiddler="${p.alerts()[0]}"><$transclude/></$tiddler>`), { document: p.document });
  root.render(p.document.createElement("div"), null);
  p.wiki.addEventListener("change", (changes: unknown) => root.refresh(changes));
  const find = (at: any): any => at.parseTreeNode?.type === "button" && /for all/.test(at.domNodes[0].textContent) ? at : (at.children ?? []).map(find).find(Boolean);
  const button = find(root);
  button.invokeActions(button, {}); await h.idle();
  const [question] = p.wiki.getTiddlersWithTag("$:/tags/Confirmation") as [string];
  expect(p.wiki.getTiddlerText(question)).toContain("3 copies of yours leave");
  // One copy goes and another joins, so the count reads as it did.
  p.wiki.deleteTiddler("Bread"); p.type("Salt", { text: "mine too" }); await h.idle();
  p.utils.answerConfirmation(p.wiki, question, true); await h.idle();
  expect(pages.map((title) => p.text(title)), "the question asks anew, naming the pages as they stand").toEqual(["mine", "shared", "mine", "mine too"]);
  const [anew] = p.wiki.getTiddlersWithTag("$:/tags/Confirmation") as [string];
  expect(p.wiki.getTiddlerText(anew)).toMatch(/show: Salt, Soup, Tea$/);
  p.utils.answerConfirmation(p.wiki, anew, true); await h.idle();
  expect(pages.map((title) => p.text(title))).toEqual(["shared", "shared", "shared", "shared"]);
  await h.close();
});

test.skipIf(!!wikiSkip)(`the last of many copies goes home by its own button, though another joins while the question waits${skipNote}`, async () => {
  const pages = Array.from({ length: 14 }, (_, i) => `Page ${i}`), h = await house({ working: pages.map((title) => ({ title, text: "shared" })) }, undefined, { seatless: true }), p = await h.page("p");
  seatLayerAnswers(p.wiki, p.adaptor);
  for (const title of pages.slice(0, 12)) p.type(title, { text: "mine" });
  await h.idle();
  const root = p.wiki.makeWidget(p.wiki.parseText("text/vnd.tiddlywiki", `<$tiddler tiddler="${p.alerts()[0]}"><$transclude/></$tiddler>`), { document: p.document });
  root.render(p.document.createElement("div"), null);
  p.wiki.addEventListener("change", (changes: unknown) => root.refresh(changes));
  const buttons = (at: any): any[] => [...(at.parseTreeNode?.type === "button" && at.domNodes[0].textContent === "Use the shared page" ? [at] : []), ...(at.children ?? []).flatMap(buttons)];
  const last = buttons(root).at(-1), title = last.getVariable("currentTiddler");
  last.invokeActions(last, {}); await h.idle();
  const [question] = p.wiki.getTiddlersWithTag("$:/tags/Confirmation") as [string];
  p.type("Page 13", { text: "mine too" }); await h.idle();
  p.utils.answerConfirmation(p.wiki, question, true); await h.idle();
  expect([p.text(title), p.text("Page 13")]).toEqual(["shared", "mine too"]);
  await h.close();
});

test.skipIf(!!wikiSkip)(`somebody who may take a shared page away does: the line that said it stands leaves with it${skipNote}`, async () => {
  const h = await house(layers, undefined, { seatless: true }), p = await h.page("p");
  p.wiki.deleteTiddler(SOUP); await h.idle();
  expect(p.alerts()).toHaveLength(1);
  await h.s.peer("working", (store) => store.remove(SOUP, { kind: "crdt-remote", edgeIsland: "brother" })); await h.idle();
  expect([p.text(SOUP), p.alerts()]).toEqual([undefined, []]);
  await h.close();
});

test("a private copy covers in any shared wiki; the daemon wiki and the shared layers get no word", async () => {
  const layers = (bag: string) => ({ layerIds: ["beneath/working", bag], storeForBag: () => ({ get: async () => ({ tiddler: { title: SOUP } }) }) }) as unknown as Parameters<typeof coversShared>[0];
  const asks = (slug: string, kind: "working" | "personal") => coversShared(layers(wikiSlotUri(slug, kind)), SOUP, wikiSlotUri(slug, kind));
  expect([await asks("kitchen", "personal"), await asks("kitchen", "working"), await asks("daemon", "personal")]).toEqual([true, false, false]);
});
