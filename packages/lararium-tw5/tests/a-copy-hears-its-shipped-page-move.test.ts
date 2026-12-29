/** WHEN CANON UPDATES UNDER A PAGE A PERSON EDITED, THE PAGE SAYS SO: what differs, keep the copy, or let it go for the shipped one. */
import { afterEach, describe, expect, test } from "vitest";
import { GLOBAL_IMPORT, skipNote, wikiSkip } from "./test-wiki.js";
import { BAGS, remote, shore, stopShores, storeText, type Shore } from "./wiki-shore-rig.js";
import { stand } from "../src/modules/draft-accept.js";
import { fresherOfLayers } from "../src/override-bases.js";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { FLOOR_BAG, HERM_WIKI_SLUG } from "@lararium/mesh/wiki-recipe";
import { MemoryTiddlerStore } from "../src/memory-store.js";

const LAW = "lar:///t/law", NOTE = "lar:///ha.ka.ba/lararium/templates/beneath-moved";
afterEach(stopShores);
const drawn = (s: Shore, page = LAW): string => (s.engine.$tw.wiki as unknown as { renderText(to: string, from: string, text: string, o: object): string }).renderText("text/plain", "text/vnd.tiddlywiki", `${GLOBAL_IMPORT}{{||${NOTE}}}`, { variables: { currentTiddler: page } }).replace(/\s+/g, " ").trim();
const canonSays = (s: Shore, text: string, title = LAW) => s.peer("canon", async (store) => { await store.put({ tiddler: { title, text } }, remote); });

describe.skipIf(wikiSkip)(`a person's copy over a shipped page${skipNote}`, () => {
  async function kitchen() {
    const s = await shore({ canon: [{ title: LAW, text: "one\ntwo\nthree" }, { title: "Other", text: "untouched" }] });
    let keep: (page: string, seen: string) => void = () => {};
    stand({ wiki: s.wiki as never, rootWidget: { addEventListener: (type, hear) => { if (type === "lar-keep-over") keep = (param, seen) => { hear({ param, paramObject: { seen } }); }; } } });
    s.type(LAW, { text: "one\nMINE\nthree" }); await s.rest();
    const seen = (): string => s.wiki.filterTiddlers(`[[${LAW}]lar.fresher[]jsonget[canonHash]]`)[0]!;
    return { s, keep: (at: string) => keep(LAW, at), seen };
  }

  test("nothing shows until the shipped page moves; then the note names it and shows both sides", async () => {
    const { s } = await kitchen();
    expect(drawn(s)).toBe("");
    const told: string[] = []; s.wiki.addEventListener("change", (changes) => { told.push(...Object.keys(changes as object)); });
    await canonSays(s, "one\ntwo\nthree\nfour"); await s.rest();
    expect(drawn(s)).toBe("⇅ the shipped page changed beneath your copy · see what differs · keep yours · use the shipped page");
    expect(told, "an open page redraws").toContain(`$:/temp/lares/beneath-moved/${LAW}`);
    s.wiki.addTiddler({ title: `$:/temp/lares/beneath-open/${LAW}`, text: "open" });
    expect(drawn(s)).toMatch(/MINE.*four/);
    expect([s.says(LAW), storeText(s, BAGS.working, LAW)], "nobody's words moved").toEqual(["one\nMINE\nthree", "one\nMINE\nthree"]);
    expect(drawn(s, "Other")).toBe("");
  });

  test("keep my copy: the note rests, the words stand, and the next move of the shipped page raises it again", async () => {
    const { s, keep, seen } = await kitchen();
    await canonSays(s, "shipped again"); await s.rest();
    const read = seen(); await canonSays(s, "and once more"); await s.rest();
    keep(read); await s.rest();
    expect(drawn(s), "a page that moved past what they read still waits").toContain("the shipped page changed");
    keep(seen()); await s.rest();
    expect([drawn(s), storeText(s, BAGS.working, LAW)]).toEqual(["", "one\nMINE\nthree"]);
    s.type(LAW, { text: "one\nMINE\nthree\nmore" }); await s.rest();
    expect(drawn(s), "a later edit of the copy keeps what they kept").toBe("");
    await canonSays(s, "a third time"); await s.rest();
    expect(drawn(s)).toContain("the shipped page changed");
  });

  test("use the shipped page asks the door for the road back: a plain delete here would hide the page", async () => {
    const { s } = await kitchen();
    await canonSays(s, "shipped again"); await s.rest();
    const text = String((s.engine.$tw.wiki as unknown as { getTiddlerText(title: string): string }).getTiddlerText(NOTE));
    expect(text).toContain('<$action-call $word="delete" title=<<page>> way="reveal"/>use the shipped page');
    expect(text).not.toContain("action-deletetiddler");
    s.wiki.deleteTiddler(LAW); await s.rest();
    expect([s.says(LAW), drawn(s)], "what the plain delete does").toEqual([null, ""]);
  });

  test("let this edit go: the shipped page still shows on the page's own engine, by the door's reveal", async () => {
    // The mark answers on a herm page alone, over canon's floor bag.
    const s = await shore({ canon: [{ title: LAW, text: "one\ntwo\nthree" }] }, { instanceId: HERM_WIKI_SLUG, canonId: FLOOR_BAG });
    s.type(LAW, { text: "one\nMINE\nthree" }); await s.rest();
    const tw = s.engine.$tw as any, asked: unknown[] = [];
    tw.wiki.callDoor = async (word: string, params: unknown) => { asked.push([word, params]); return {}; };
    const root = tw.wiki.makeWidget(tw.wiki.parseText("text/vnd.tiddlywiki", `${GLOBAL_IMPORT}{{||lar:///ha.ka.ba/lararium/tw5/ui/canon-mark}}`), { document: tw.fakeDocument, variables: { currentTiddler: LAW } });
    root.render(tw.fakeDocument.createElement("div"), null);
    const all = (widget: any): any[] => [widget, ...(widget.children ?? []).flatMap(all)];
    const button = all(root).find((widget) => widget.parseTreeNode?.type === "button" && widget.getAttribute?.("data-lar-undo") === "page");
    expect(button, "the edited page offers to let the edit go").toBeTruthy();
    button.invokeActions(button, {}); await s.rest();
    expect([s.says(LAW) === null, asked], "a plain delete would raise a kāpae and take the page off the wiki").toEqual([false, [["delete", { title: LAW, way: "reveal" }]]]);
  });

  test("a shipped page that left says so, and keeping the copy rests the note", async () => {
    const { s, keep } = await kitchen();
    await s.peer("canon", async (store) => { await store.writeFamily([], [], remote, { retracts: [LAW] } as never); }); await s.rest();
    expect(drawn(s)).toBe("⇅ the house has let go of the shipped page beneath your copy · keep yours");
    keep("none"); await s.rest();
    expect([drawn(s), s.says(LAW)]).toEqual(["", "one\nMINE\nthree"]);
  });
});

test("what lies beneath reads in whichever layer holds it: the herm lays many canon bags under one working layer", async () => {
  const layers = new CompositeStore(), FLOOR = "lar:///ha.ka.ba/bags/floor", WORK = "lar:///ha.ka.ba/wikis/herm/working", [floor, own, work] = [FLOOR, "lar:///ha.ka.ba/bags/lararium", WORK].map((bag) => new MemoryTiddlerStore(bag)) as [MemoryTiddlerStore, MemoryTiddlerStore, MemoryTiddlerStore];
  for (const [bagId, store] of [[FLOOR, floor], ["lar:///ha.ka.ba/bags/lararium", own], [WORK, work]] as const) layers.addLayer({ bagId, store, writable: true, defaultWritable: store === work });
  await floor.put({ tiddler: { title: LAW, text: "shipped" } }, remote);
  await layers.put({ tiddler: { title: LAW, text: "mine" } }, { kind: "tw-local", instanceId: "herm" }, { bag: WORK });
  expect(fresherOfLayers(layers)(LAW)).toBeUndefined();
  await floor.put({ tiddler: { title: LAW, text: "shipped anew" } }, remote);
  expect(fresherOfLayers(layers)(LAW)).toMatchObject({ state: "fresher", bag: FLOOR, working: WORK });
});
