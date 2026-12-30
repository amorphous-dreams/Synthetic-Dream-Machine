/**
 * A SHARED PAGE SAVES PRIVATE, AND NOBODY HEARS (lar:///ha.ka.ba/kina/a-shared-page-saves-private-unheard). A face with no writer's seat
 * saves a page everyone shares: the copy rests in that face's private layer and shows there, as a recipe stacks, no draft stands, and one
 * alert names every page the person now covers. The put door's half stands in `wiki-engine.test.ts`.
 */
import { afterEach, describe, expect, test } from "vitest";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { coversShared } from "../src/own-copy.js";
import { skipNote, wikiSkip } from "./test-wiki.js";
import { afterDispatch, familyOf, personalBag, shore, stopShores } from "./wiki-shore-rig.js";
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

/**
 * A PERSON'S DELETE TAKES ONE COPY, AND THE PAGE BENEATH SHOWS (operator, 2026-12-25). TiddlyWiki names a press at `th-deleting-tiddler`; a
 * page house code drops keeps the page beneath hidden, as a section cut from a page must stay cut.
 */
describe.skipIf(!!wikiSkip)(`a person lets their own copy go${skipNote}`, () => {
  const MEME = "lar:///ha.ka.ba/t/meal", slot = (name: string): string => `${MEME}#/${name}`, part = (title: string, text: string) => ({ title, text, "type": "text/vnd.tiddlywiki" });
  const meal = (word: string, slots: readonly string[]) => [{ ...part(MEME, `${word}\n\n${slots.map((name) => `<<~ kahea ahu slot=\`${slot(name)}\`>>`).join("\n\n")}`) }, ...slots.map((name) => part(slot(name), `${word} ${name}`))];
  type Stood = Awaited<ReturnType<typeof shore>>;
  /** The toolbar's delete, as the navigator sends it. */
  const press = (s: Stood, title: string): void => { (s.engine.$tw as unknown as { hooks: { invokeHook(name: string, tiddler: unknown): void } }).hooks.invokeHook("th-deleting-tiddler", s.wiki.getTiddler(title)); s.wiki.deleteTiddler(title); };

  test("the shared page shows again, nothing hides it, and nothing gets said", async () => {
    const s = await shore(layers, { seatless: true });
    s.type(SOUP, "one salt"); await s.rest();
    press(s, SOUP); await s.rest();
    expect([s.says(SOUP), s.held("personal", SOUP), s.held("working", SOUP), s.alerts()]).toEqual(["two salts", null, "two salts", []]);
  });

  test("a copy that house code drops keeps the shared page hidden, and so does a press on a page with no copy to let go", async () => {
    const s = await shore(layers, { seatless: true });
    s.type(SOUP, "one salt"); await s.rest();
    s.wiki.deleteTiddler(SOUP); press(s, ROAD); await s.rest();
    expect([s.says(SOUP), s.held("personal", SOUP), s.says(ROAD), s.held("personal", ROAD)]).toEqual([null, "(kapae)", null, "(kapae)"]);
  });

  test("a press counts once: a copy written again and dropped by house code hides the page", async () => {
    const s = await shore(layers, { seatless: true });
    s.type(SOUP, "one salt"); await s.rest();
    press(s, SOUP); s.type(SOUP, "second thoughts"); await s.rest();
    s.wiki.deleteTiddler(SOUP); await s.rest();
    expect([s.says(SOUP), s.held("personal", SOUP)]).toEqual([null, "(kapae)"]);
  });

  test("a press on another wiki's page of one name, shown beside, says nothing of this one", async () => {
    const s = await shore(layers, { seatless: true });
    s.type(SOUP, "one salt"); await s.rest();
    (s.engine.$tw as unknown as { hooks: { invokeHook(name: string, tiddler: unknown): void } }).hooks.invokeHook("th-deleting-tiddler", new s.Tiddler({ title: SOUP, text: "camp's" }));
    s.wiki.deleteTiddler(SOUP); await s.rest();
    expect(s.held("personal", SOUP)).toBe("(kapae)");
  });

  test("a store that refuses leaves the press owed, and the next try still lets every copy go", async () => {
    const s = await shore({ canon: meal("shared", ["a"]) }, { seatless: true });
    for (const { title, text } of meal("mine", ["a"])) s.type(title, text); await s.rest();
    s.failures.tombstone = new Error("the disk stands full");
    press(s, MEME); await s.rest();
    expect([s.held("personal", MEME) === null, s.held("personal", slot("a"))]).toEqual([false, "mine a"]);
    s.failures.tombstone = null; await s.rest(); await s.rest();
    expect([s.says(MEME)?.startsWith("shared"), s.says(slot("a")), s.held("personal", MEME), s.held("personal", slot("a"))]).toEqual([true, "shared a", null, null]);
  });

  test("a press while the copy's own save still travels lets it go, whether or not an older copy rests", async () => {
    for (const older of [true, false]) {
      const s = await shore(layers, { seatless: true });
      if (older) { s.type(SOUP, "one salt"); await s.rest(); }
      s.type(SOUP, "no salt"); await afterDispatch(); press(s, SOUP); await s.rest(); await s.rest();
      expect([s.says(SOUP), s.held("personal", SOUP)], `an older copy: ${older}`).toEqual(["two salts", null]);
      await s.stop();
    }
  });

  test("words from the person's other device, unheard here, come back as a draft beside the shared page", async () => {
    const s = await shore(layers, { seatless: true });
    s.type(SOUP, "one salt"); await s.rest(); s.hold();
    await s.peer("personal", (store) => store.put({ tiddler: { title: SOUP, text: "one salt, from my phone" } }, { kind: "crdt-remote", edgeIsland: "phone" }));
    press(s, SOUP); await s.rest(); await s.release(); await s.rest(); await s.rest();
    const kept = s.wiki.filterTiddlers(`[all[tiddlers]field:draft.of[${SOUP}]]`);
    expect([s.says(SOUP), s.held("personal", SOUP), kept.map((title) => s.says(title))]).toEqual(["two salts", null, ["one salt, from my phone"]]);
  });

  test("a hidden page whose name only begins with the pressed one's stays hidden", async () => {
    const canon = [{ title: "C", text: "shared" }, { title: "C# notes", text: "shared notes" }];
    const yesterday = await shore({ canon }, { seatless: true });
    yesterday.type("C", "mine"); press(yesterday, "C# notes"); await yesterday.rest();
    const s = await shore({ canon }, { seatless: true, docs: { personal: yesterday.export("personal") } });
    expect([s.says("C# notes"), s.held("personal", "C# notes")]).toEqual([null, "(kapae)"]);
    press(s, "C"); await s.rest(); await s.rest();
    expect([s.says("C"), s.says("C# notes"), s.held("personal", "C# notes")]).toEqual(["shared", null, "(kapae)"]);
  });

  test("a section's copy leaves with the mark its cut left on the section inside it; a section still on its way leaves with its page", async () => {
    const R = "lar:///ha.ka.ba/t/fam", fam = familyOf(R);
    const cut = await shore({ canon: fam }, { seatless: true });
    cut.type(`${R}#/a`, "mine, nothing inside"); await cut.rest();
    expect(cut.held("personal", `${R}#/a/deep`)).toBe("(kapae)");
    press(cut, `${R}#/a`); await cut.rest(); await cut.rest();
    expect([cut.says(`${R}#/a/deep`), cut.held("personal", `${R}#/a/deep`)]).toEqual(["deep body", null]);
    for (const heard of [true, false]) {
      const s = await shore({ canon: fam }, { seatless: true });
      s.type(R, String(fam[0]!["text"]).replace("intro", "mine")); await s.rest();
      if (heard) s.hold();
      s.type(`${R}#/b`, "my b"); await (heard ? s.rest() : afterDispatch());
      press(s, R); await s.rest(); if (heard) await s.release(); await s.rest();
      expect([s.says(R)?.startsWith("intro"), s.says(`${R}#/b`), s.held("personal", `${R}#/b`)], `the section's save rested: ${heard}`).toEqual([true, "b body", null]);
    }
  });

  test("a whole page's copy leaves with the sections written beside it; every shared section shows again, and one only the copy held goes", async () => {
    const s = await shore({ canon: meal("shared", ["a", "b"]) }, { seatless: true });
    for (const { title, text } of meal("mine", ["a", "c"])) s.type(title, text); await s.rest();
    expect([s.held("personal", MEME) === null, s.held("personal", slot("a")), s.held("personal", slot("c"))]).toEqual([false, "mine a", "mine c"]);
    press(s, MEME); await s.rest(); await s.rest();
    expect([s.says(MEME)?.startsWith("shared"), s.says(slot("a")), s.says(slot("b")), s.says(slot("c"))]).toEqual([true, "shared a", "shared b", null]);
    expect([MEME, slot("a"), slot("b"), slot("c")].map((title) => s.held("personal", title))).toEqual([null, null, null, null]);
  });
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
  expect([p.text("Page 3"), h.s.held("personal", "Page 3"), p.alerts()], "the shared page shows, and no mark hides it").toEqual(["shared", null, []]);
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
