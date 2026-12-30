/**
 * A SHARED PAGE SAVES PRIVATE, AND NOBODY HEARS (lar:///ha.ka.ba/kina/a-shared-page-saves-private-unheard). A face with no writer's seat
 * saves a page everyone shares: the copy rests in that face's private layer and shows there, as a recipe stacks, no draft stands, and one
 * alert names every page the person now covers. The put door's half stands in `wiki-engine.test.ts`.
 */
import { afterEach, describe, expect, test } from "vitest";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { coversShared } from "../src/own-copy.js";
import { skipNote, wikiSkip } from "./test-wiki.js";
import { personalBag, shore, stopShores } from "./wiki-shore-rig.js";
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

test.skipIf(!!wikiSkip)(`a page's saved draft closes, its words show, and one alert says so${skipNote}`, async () => {
  const h = await house(layers, undefined, { seatless: true }), { p } = h, draft = p.open(SOUP);
  p.draftType(draft, { text: "one salt" }); await h.idle();
  p.save(draft); await h.idle();
  expect([p.text(SOUP), p.drafts(SOUP), h.s.held("personal", SOUP), h.s.held("working", SOUP), p.unsent()]).toEqual(["one salt", {}, "one salt", "two salts", []]);
  expect(p.alerts()).toHaveLength(1);
  expect(p.field(p.alerts()[0]!, "list")).toBe(SOUP);
  await h.close();
});

/*
 * AN OPEN FAULT, HELD BY NAME. A plain delete takes the copy, and the page beneath shows (operator, 2026-12-25). The delete card does so; the
 * wiki's own shore raises a hiding mark in the private layer instead (`IslandAdaptor._leavesAs`), so "Use the shared page" hides that page.
 * `test.fails` turns red the day the shore learns it: drop the mark, and let the tests of the notice below ask for the shared words again.
 */
(wikiSkip ? test.skip : test.fails)(`RED: a delete of one's own copy shows the shared page again, and says nothing${skipNote}`, async () => {
  const s = await shore(layers, { seatless: true });
  s.type(SOUP, "one salt"); await s.rest();
  s.wiki.deleteTiddler(SOUP); await s.rest();
  expect([s.says(SOUP), s.held("personal", SOUP), s.alerts()]).toEqual(["two salts", null, []]);
});

test.skipIf(!!wikiSkip)(`a delete by a face that may write takes the shared page and says nothing${skipNote}`, async () => {
  const h = await house(layers), { p } = h;
  p.wiki.deleteTiddler(SOUP); await h.idle();
  expect([p.text(SOUP), p.alerts()]).toEqual([undefined, []]);
  await h.close();
});

test.skipIf(!!wikiSkip)(`a person hands copies back from the notice: one by its own button, every other in one press${skipNote}`, async () => {
  const pages = Array.from({ length: 30 }, (_, i) => `Page ${i}`), h = await house({ working: pages.map((title) => ({ title, text: "shared" })) }, undefined, { seatless: true }), { p } = h;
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
  const mine = () => pages.filter((title) => h.s.held("personal", title) === "mine");
  expect(await press(/^Use the shared page$/)).toBe("Your copy leaves, with what you wrote in it, and the shared page shows: Page 29");
  expect(mine()).toHaveLength(29);
  expect(await press(/^Use the shared page for all 29$/)).toMatch(/^29 copies of yours leave, with what you wrote in them, and the shared pages show: (?:Page \d+, ){11}Page \d+ …$/);
  expect([mine(), p.text("Mine"), h.s.held("working", "Page 3")]).toEqual([[], "only mine", "shared"]);
  await h.close();
});

test.skipIf(!!wikiSkip)(`a copy that joins while the question waits stays, for nobody agreed to it${skipNote}`, async () => {
  const pages = ["Soup", "Bread", "Tea", "Salt"], h = await house({ working: pages.map((title) => ({ title, text: "shared" })) }, undefined, { seatless: true }), { p } = h;
  const copies = () => pages.map((title) => { const held = h.s.held("personal", title); return held === "(kapae)" ? null : held; });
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
  expect(copies(), "the question asks anew, naming the pages as they stand").toEqual(["mine", null, "mine", "mine too"]);
  const [anew] = p.wiki.getTiddlersWithTag("$:/tags/Confirmation") as [string];
  expect(p.wiki.getTiddlerText(anew)).toMatch(/show: (?=.*Salt)(?=.*Soup)(?=.*Tea)(?!.*Bread)/);
  p.utils.answerConfirmation(p.wiki, anew, true); await h.idle();
  expect(copies()).toEqual([null, null, null, null]);
  await h.close();
});

test.skipIf(!!wikiSkip)(`the last of many copies goes home by its own button, though another joins while the question waits${skipNote}`, async () => {
  const pages = Array.from({ length: 14 }, (_, i) => `Page ${i}`), h = await house({ working: pages.map((title) => ({ title, text: "shared" })) }, undefined, { seatless: true }), { p } = h;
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
  expect([h.s.held("personal", title) === "mine", p.text("Page 13")]).toEqual([false, "mine too"]);
  await h.close();
});

test("a private copy covers in any shared wiki; the daemon wiki and the shared layers get no word", async () => {
  const layers = (bag: string) => ({ layerIds: ["beneath/working", bag], storeForBag: () => ({ get: async () => ({ tiddler: { title: SOUP } }) }) }) as unknown as Parameters<typeof coversShared>[0];
  const asks = (slug: string, kind: "working" | "personal") => coversShared(layers(wikiSlotUri(slug, kind)), SOUP, wikiSlotUri(slug, kind));
  expect([await asks("kitchen", "personal"), await asks("kitchen", "working"), await asks("daemon", "personal")]).toEqual([true, false, false]);
});
