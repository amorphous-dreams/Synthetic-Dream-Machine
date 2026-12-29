/**
 * A SHARED PAGE SAVES PRIVATE, AND NOBODY HEARS (lar:///ha.ka.ba/kina/a-shared-page-saves-private-unheard). A face with no writer's seat
 * saves a page everyone shares: the words stand as a TiddlyWiki draft of that page, an alert names the page and what it waits for, and
 * the shared words stay in sight. A title nobody shared still saves in private. The put door's half stands in `wiki-engine.test.ts`.
 */
import { afterEach, describe, expect, test } from "vitest";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { savesPrivate } from "../src/closed-layer.js";
import { skipNote, wikiSkip } from "./test-wiki.js";
import { afterDispatch, personalBag, shore, stopShores, workingBag } from "./wiki-shore-rig.js";
import { house } from "./write-road-rig.js";

const SOUP = "Soup", ROAD = "Road";
const layers = { canon: [{ title: ROAD, text: "the road" }], working: [{ title: SOUP, text: "two salts", caption: "ours" }] };
afterEach(stopShores);

describe.skipIf(!!wikiSkip)(`a hand on the island, with no writer's seat${skipNote}`, () => {
  const seatless = (more: Parameters<typeof shore>[0] = {}) => shore({ ...layers, ...more }, { seatless: true });
  const waiting = (s: Awaited<ReturnType<typeof seatless>>, of: string) => (s.wiki.filterTiddlers("[all[tiddlers]has[draft.of]]")).filter((t) => s.fields(t)["draft.of"] === of);

  test.each([[SOUP, "two salts"], [ROAD, "the road"]])("%s, which the shared layers hold, waits as a draft and the shared words stay in sight", async (page, shared) => {
    const s = await seatless();
    s.type(page, "one salt");
    await s.rest();
    const [draft, ...more] = waiting(s, page);
    expect(more).toEqual([]);
    expect(s.fields(draft!)).toMatchObject({ text: "one salt", "draft.of": page, "draft.title": page });
    expect([s.says(page), s.held("draft", draft!), s.held("personal", page)]).toEqual([shared, "one salt", null]);
    const [alert] = s.wiki.filterTiddlers("[tag[$:/tags/Alert]]");
    expect(s.fields(alert!)).toMatchObject({ page, draft, "waits-for": workingBag });
    expect(s.held(page === SOUP ? "working" : "canon", page)).toBe(shared);
  });

  test("a title nobody shared saves in private, and so does a private copy that stands already", async () => {
    const s = await seatless({ personal: [{ title: SOUP, text: "my own copy" }] });
    s.type("Mine", "new"); s.type(SOUP, "my own copy, moved");
    await s.rest();
    expect([s.held("personal", "Mine"), s.held("personal", SOUP), s.alerts(), waiting(s, SOUP)]).toEqual(["new", "my own copy, moved", [], []]);
  });

  test("a person's own view of the wiki stays private by the routing's own rule", async () => {
    const s = await seatless({ canon: [{ title: "$:/state/folded/x", text: "show" }] });
    s.type("$:/state/folded/x", "hide");
    await s.rest();
    expect([s.alerts(), waiting(s, "$:/state/folded/x")]).toEqual([[], []]);
  });

  test("a save made twice leaves one draft with the newer words, and one alert", async () => {
    const s = await seatless();
    for (const words of ["one salt", "one salt", "no salt"]) { s.type(SOUP, words); await s.rest(); }
    expect([waiting(s, SOUP).map((t) => [s.says(t), s.held("draft", t)]), s.alerts()]).toEqual([[["no salt", "no salt"]], [`waiting-draft/${SOUP}`]]);
  });

  test("a small edit of the page after a waiting save keeps the words that wait, and takes away only what the hand took away", async () => {
    const s = await seatless(), fields = (t: string) => s.wiki.getTiddler(t)!.fields as Record<string, unknown>;
    s.type(SOUP, "a whole paragraph"); await s.rest();
    s.wiki.addTiddler(new s.Tiddler(s.wiki.getTiddler(SOUP)!.fields, { tags: ["seen"] })); await s.rest();
    const [draft] = waiting(s, SOUP);
    expect([waiting(s, SOUP).length, s.says(draft!), fields(draft!)["tags"], fields(draft!)["caption"]]).toEqual([1, "a whole paragraph", ["seen"], "ours"]);
    s.wiki.addTiddler(new s.Tiddler(s.wiki.getTiddler(SOUP)!.fields, { caption: undefined })); await s.rest();
    expect([s.says(draft!), fields(draft!)["tags"], fields(draft!)["caption"], s.says(SOUP)]).toEqual(["a whole paragraph", ["seen"], undefined, "two salts"]);
  });

  test("a waiting draft a person wrote on in stays theirs, and a later save stands beside it under the one alert", async () => {
    const s = await seatless();
    s.type(SOUP, "one salt"); await s.rest();
    s.type(waiting(s, SOUP)[0]!, "one salt and pep"); await s.rest();
    s.type(SOUP, "no salt"); await s.rest();
    expect([waiting(s, SOUP).map((t) => s.held("draft", t)).sort(), s.alerts()]).toEqual([["no salt", "one salt and pep"], [`waiting-draft/${SOUP}`]]);
  });

  test("a shore that stops over a waiting save keeps its words in the draft layer", async () => {
    const s = await seatless();
    s.type(SOUP, "typed at the door");
    // The drain closes in the very turn it takes the mark, so nothing the save marks afterwards would leave.
    const closing = afterDispatch().then(() => s.adaptor.stop());
    await closing;
    expect(Object.values(s.doc(s.draft.bagId!).tiddlers).map((held) => held.tiddler.text)).toEqual(["typed at the door"]);
  });

  test("a draft the store refuses leaves the hand owed on the page as typed, and the next try stands it", async () => {
    const s = await seatless();
    s.failures.family = new Error("disk full");
    s.type(SOUP, "one salt");
    await s.rest();
    expect([s.says(SOUP), waiting(s, SOUP), s.adaptor.pendingTitles(), s.alerts()]).toEqual(["one salt", [], [SOUP], [`unsaved/${SOUP}`]]);
    s.failures.family = null;
    await s.rest();
    expect([s.says(SOUP), waiting(s, SOUP).map((t) => s.held("draft", t)), s.adaptor.pendingTitles()]).toEqual(["two salts", ["one salt"], []]);
  });

  test("a face that holds its seat saves to the shared layer as ever", async () => {
    const s = await shore(layers);
    s.type(SOUP, "one salt");
    await s.rest();
    expect([s.held("working", SOUP), s.alerts(), waiting(s, SOUP)]).toEqual(["one salt", [], []]);
  });
});

describe.skipIf(!!wikiSkip)(`a page of the wiki, with no writer's seat${skipNote}`, () => {
  test("the tick button keeps the person's own draft, shows the shared page, and says what it waits for", async () => {
    const h = await house(layers, undefined, { seatless: true }), p = await h.page("p");
    const draft = p.open(SOUP);
    p.draftType(draft, { text: "one salt" });
    await h.idle();
    p.save(draft);
    await h.idle();
    expect([p.text(SOUP), p.drafts(SOUP)]).toEqual(["two salts", { [draft]: "one salt" }]);
    expect([h.s.held("personal", SOUP), h.s.held("draft", draft), h.held(SOUP, "text"), p.unsent()]).toEqual([null, "one salt", "two salts", []]);
    const [alert] = p.alerts();
    expect([p.field(alert!, "page"), p.field(alert!, "draft"), p.field(alert!, "waits-for")]).toEqual([SOUP, draft, workingBag]);
    await h.close();
  });

  test("a box ticked on the page after the tick button leaves the paragraph waiting", async () => {
    const h = await house(layers, undefined, { seatless: true }), p = await h.page("p");
    const draft = p.open(SOUP);
    p.draftType(draft, { text: "a whole paragraph" });
    await h.idle();
    p.save(draft);
    await h.idle();
    p.type(SOUP, { caption: "ticked" });
    await h.idle();
    expect([p.drafts(SOUP), p.field(draft, "caption"), p.text(SOUP)]).toEqual([{ [draft]: "a whole paragraph" }, "ticked", "two salts"]);
    await h.close();
  });

  test("the draft remembers the shared page it was opened over, so a later save meets the brother's words", async () => {
    const h = await house(layers, undefined, { seatless: true }), p = await h.page("p");
    const at = h.s.working.headsNow()!;
    const draft = p.open(SOUP);
    p.draftType(draft, { text: "one salt" });
    await h.idle();
    await h.s.peer("working", (store) => store.put({ tiddler: { title: SOUP, text: "three salts", caption: "ours" } }, { kind: "crdt-remote", edgeIsland: "brother" }));
    p.save(draft);
    await h.idle();
    expect([p.text(SOUP), p.drafts(SOUP)]).toEqual(["three salts", { [draft]: "one salt" }]);
    expect(h.s.draft.readNow(draft).record!.tiddler).toMatchObject({ "lar-draft-base-bag": workingBag, "lar-draft-base-heads": at.join(" ") });
    await h.close();
  });

  test("a direct edit waits as a new draft, and a new page saves in private", async () => {
    const h = await house(layers, undefined, { seatless: true }), p = await h.page("p");
    p.type(SOUP, { text: "one salt" }); p.type("Mine", { text: "new" });
    await h.idle();
    expect([p.text(SOUP), Object.values(p.drafts(SOUP)), p.text("Mine"), h.s.held("personal", "Mine")]).toEqual(["two salts", ["one salt"], "new", "new"]);
    p.type(SOUP, { text: "no salt" });
    await h.idle();
    expect([Object.values(p.drafts(SOUP)), p.alerts().length], "made again: one draft, one alert").toEqual([["no salt"], 1]);
    expect(h.s.composite.defaultWritableBagId()).toBe(personalBag);
    await h.close();
  });

  test("a draft layer that refuses keeps the words on the page, unsent and said so", async () => {
    const h = await house(layers, undefined, { seatless: true }), p = await h.page("p");
    h.s.failures.family = new Error("disk full");
    p.type(SOUP, { text: "one salt" });
    await h.idle();
    expect([p.text(SOUP), p.unsent()]).toEqual(["one salt", [SOUP]]);
    h.s.failures.family = null;
    await h.close();
  });
});

test("RED: a face's daemon wiki that saves in private waits for nobody", () => {
  const saves = (slug: string, kind: "working" | "personal") => savesPrivate({ defaultWritableBagId: () => wikiSlotUri(slug, kind) });
  expect([saves("kitchen", "personal"), saves("kitchen", "working"), saves("daemon", "personal"), saves("daemon", "working")]).toEqual([true, false, false, false]);
});
