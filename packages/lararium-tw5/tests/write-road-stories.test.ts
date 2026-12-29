/**
 * THE WRITE ROAD'S STORIES. Every write reads as one whole tiddler into TiddlyWiki's own store. A page and its island share one now, so the
 * later write stands, as in any TiddlyWiki. Two devices share none: each writes on its own island, and the CRDT merges what crosses; what
 * cannot merge stands as a parallel draft. Real pages, real ports, islands over real Automerge (`write-road-rig.ts`).
 *
 * Story 12 (a file edited on disk) stands where the disk capture lives: lararium-node/tests/write-road-disk.test.ts.
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { skipNote, wikiSkip } from "./test-wiki.js";
import { stopShores, turns, workingBag } from "./wiki-shore-rig.js";
import { house, twoHouses } from "./write-road-rig.js";
import { SAVING_PREFIX, type GlassJournal, type KeptWrite } from "../src/glass-port-adaptor.js";

const X = "Page";
const sorted = (list: string | undefined): string[] => (list ?? "").split(" ").filter(Boolean).sort();
const standing = { title: X, text: "base", caption: "base", tags: "a b" };
afterEach(stopShores);

describe.skipIf(!!wikiSkip)(`two people, two devices${skipNote}`, () => {
  type Two = Awaited<ReturnType<typeof twoHouses>>;
  const both = <T,>(d: Two, read: (h: Two["one"], p: Two["a"]) => T): T => { const [one, two] = [read(d.one, d.a), read(d.two, d.b)]; expect(two, "both devices read alike").toEqual(one); return one; };

  test("story 1: one changes a tag, the other the text; both land everywhere, with no draft and no alert", async () => {
    const d = await twoHouses({ working: [standing] });
    d.a.type(X, { tags: "a b c" }); d.b.type(X, { text: "theirs" });
    await d.sync();
    expect(both(d, (h, p) => ({ tags: sorted(h.held(X, "tags")), text: p.text(X), shown: sorted(p.field(X, "tags")), drafts: p.drafts(), alerts: p.alerts() })))
      .toEqual({ tags: ["a", "b", "c"], text: "theirs", shown: ["a", "b", "c"], drafts: {}, alerts: [] });
    await d.close();
  });

  test("story 2: both add a tag, and all tags stand once each", async () => {
    const d = await twoHouses({ working: [standing] });
    d.a.type(X, { tags: "a b c" }); d.b.type(X, { tags: "a b d" });
    await d.sync();
    expect(both(d, (_h, p) => ({ tags: sorted(p.field(X, "tags")), drafts: p.drafts() }))).toEqual({ tags: ["a", "b", "c", "d"], drafts: {} });
    await d.close();
  });

  test("story 3: both rewrite the text; one shows everywhere, and the other rests as its own draft", async () => {
    const d = await twoHouses({ working: [standing] });
    d.a.type(X, { text: "by a" }); d.b.type(X, { text: "by b" });
    await d.sync();
    const read = both(d, (_h, p) => ({ text: p.text(X)!, drafts: p.drafts(X) }));
    expect([read.text, ...Object.values(read.drafts)].sort()).toEqual(["by a", "by b"]);
    expect(Object.keys(read.drafts)).not.toContain(X);
    await d.close();
  });

  test("story 4: one deletes what the other just edited; it goes, and the edit rises as a draft", async () => {
    const d = await twoHouses({ working: [standing] });
    d.a.type(X, { text: "just edited" }); d.b.wiki.deleteTiddler(X);
    await d.sync();
    expect(both(d, (h, p) => ({ held: h.held(X, "text"), text: p.text(X), drafts: Object.values(p.drafts(X)) }))).toEqual({ held: undefined, text: undefined, drafts: ["just edited"] });
    await d.close();
  });

  test("story 5: one hides a canon page while the other edits their copy; the hide wins and the words stay beneath", async () => {
    const d = await twoHouses({ canon: [{ title: X, text: "canon" }], working: [{ title: X, text: "copy" }] });
    d.a.type(X, { text: "edited" }); void d.b.adaptor.raiseKapae(X);
    await d.sync();
    expect(both(d, (h, p) => ({ held: h.s.held("working", X), beneath: h.s.beneath("working", X), text: p.text(X) }))).toEqual({ held: "(kapae)", beneath: "edited", text: undefined });
    await d.close();
  });

  test("one renames what the other just edited; the new title stands everywhere, and the edit rises as a draft of the old", async () => {
    const d = await twoHouses({ working: [standing] });
    d.a.type(X, { text: "just edited" }); d.b.wiki.renameTiddler(X, "Renamed");
    await d.sync();
    expect(both(d, (h, p) => ({ now: h.held("Renamed", "text"), shown: p.text("Renamed"), old: p.text(X), drafts: Object.values(p.drafts(X)) })))
      .toEqual({ now: "base", shown: "base", old: undefined, drafts: ["just edited"] });
    await d.close();
  });

  test("story 7: a tag typed while the road stood shut goes again and meets the other device's tag; all tags stand", async () => {
    const d = await twoHouses({ working: [standing] });
    d.a.road.shut = true;
    d.a.type(X, { tags: "a b c" }); d.b.type(X, { tags: "a b d" });
    await d.idle();
    expect([d.one.held(X, "tags"), d.a.unsent(), d.a.alerts()], "the write waits, and shows so").toEqual(["a b", [X], ["$:/temp/lares/alert/page/port"]]);
    d.a.reopen(); await d.idle();
    await d.sync();
    expect(both(d, (h, p) => ({ tags: sorted(h.held(X, "tags")), shown: sorted(p.field(X, "tags")), drafts: p.drafts(), alerts: p.alerts() })))
      .toEqual({ tags: ["a", "b", "c", "d"], shown: ["a", "b", "c", "d"], drafts: {}, alerts: [] });
    await d.close();
  });

  test("story 7, the other order: the other device's tag reached this island while the page's write still waited", async () => {
    const d = await twoHouses({ working: [standing] });
    d.a.road.shut = true;
    d.a.type(X, { tags: "a b c" }); d.b.type(X, { tags: "a b d" });
    await d.sync();
    expect(d.one.held(X, "tags")).toBe("a b d");
    d.a.reopen(); await d.idle();
    await d.sync();
    // The page's write names what it had heard, so it merges with the tag that reached the island first.
    expect(both(d, (h, p) => ({ tags: sorted(h.held(X, "tags")), shown: sorted(p.field(X, "tags")), drafts: p.drafts(), alerts: p.alerts() })))
      .toEqual({ tags: ["a", "b", "c", "d"], shown: ["a", "b", "c", "d"], drafts: {}, alerts: [] });
    await d.close();
  });
});

describe.skipIf(!!wikiSkip)(`one person, one island${skipNote}`, () => {
  test("words typed before the page heard its wiki open as a draft beside what stands there; a new page and equal words go as they stand", async () => {
    const h = await house({ working: [standing, { title: "Same", text: "one" }] });
    const p = await h.page("p", { early: [{ title: X, text: "typed blind" }, { title: "Same", text: "one" }, { title: "New", text: "first words" }] });
    await h.idle();
    expect({ stands: h.held(X, "text"), page: p.text(X), tags: sorted(h.held(X, "tags")), drafts: Object.values(p.drafts(X)), all: Object.keys(p.drafts()).length, fresh: h.held("New", "text"), unsent: p.unsent() })
      .toEqual({ stands: standing.text, page: standing.text, tags: sorted(standing.tags), drafts: ["typed blind"], all: 1, fresh: "first words", unsent: [] });
    await h.close();
  });

  test("story 6: a save whose answer got lost goes again and lands once", async () => {
    const h = await house({ working: [standing] }), p = await h.page("p");
    p.road.lose = true;
    p.type(X, { tags: "a b c", text: "mine" });
    await h.idle();
    const changes = h.s.changes(workingBag);
    p.reopen();
    await h.idle();
    expect({ text: h.held(X, "text"), tags: sorted(h.held(X, "tags")), more: h.s.changes(workingBag) - changes, page: p.text(X), unsent: p.unsent(), drafts: p.drafts(), alerts: p.alerts() })
      .toEqual({ text: "mine", tags: ["a", "b", "c"], more: 0, page: "mine", unsent: [], drafts: {}, alerts: [] });
    await h.close();
  });

  test("story 8: a tag renamed across forty tiddlers, the port dropping mid-way onto a restarted island: the new name once, the old never, every body whole", async () => {
    const titles = Array.from({ length: 40 }, (_, i) => `Note ${i}`);
    const h = await house({ working: [{ title: "Old", text: "the tag's own page" }, ...titles.map((title) => ({ title, tags: "Old keep", caption: "c", text: `body of ${title}` }))] });
    const p = await h.page("p");
    p.road.shutAfter = 8;
    p.wiki.renameTiddler("Old", "New");
    await h.idle();
    await h.restart(async () => { p.road.shut = false; });
    await h.idle();
    expect({ tags: titles.filter((title) => sorted(h.held(title, "tags")).join() !== "New,keep"), bodies: titles.filter((title) => h.held(title, "text") !== `body of ${title}`),
      old: h.held("Old", "text"), now: h.held("New", "text"), unsent: p.unsent(), drafts: Object.keys(p.drafts()), alerts: p.alerts() })
      .toEqual({ tags: [], bodies: [], old: undefined, now: "the tag's own page", unsent: [], drafts: [], alerts: [] });
    await h.close();
  });

  test("story 9: forty tiddlers imported in one tick all land", async () => {
    const h = await house(), p = await h.page("p"), titles = Array.from({ length: 40 }, (_, i) => `Import ${i}`);
    for (const title of titles) p.type(title, { text: title, tags: "import" });
    await h.idle();
    expect(titles.filter((title) => h.held(title, "text") !== title || p.text(title) !== title)).toEqual([]);
    expect([p.unsent(), p.alerts()]).toEqual([[], []]);
    await h.close();
  });

  test.each(["a grant", "a field count"])("story 13: %s refuses a save, and what the person typed stays on screen, marked unsent", async (why) => {
    const h = await house({ working: [standing] }), p = await h.page("p");
    const typed = "typed", wide = why === "a field count" ? Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`f${i}`, "x"])) : {};
    if (why === "a grant") h.grant.edits = false;
    p.type(X, { ...wide, text: typed, tags: "a b typed" });
    await h.idle();
    expect({ stays: p.text(X) === typed, tags: p.field(X, "tags"), unsent: p.unsent().includes(X), alerts: p.alerts().length, held: h.held(X, "text") }).toEqual({ stays: true, tags: "a b typed", unsent: true, alerts: 1, held: "base" });
    await h.close();
  });

  test("story 7: a save goes again over an island another tab wrote meanwhile; both tabs' tags stand", async () => {
    const h = await house({ working: [standing] }), a = await h.page("a"), b = await h.page("b");
    a.road.shut = true; a.type(X, { tags: "a b c" }); b.type(X, { tags: "a b d" });
    await h.idle();
    expect(a.unsent()).toEqual([X]);
    a.reopen(); await h.idle();
    for (const p of [a, b]) expect([sorted(p.field(X, "tags")), p.drafts(), p.alerts(), p.unsent()]).toEqual([["a", "b", "c", "d"], {}, [], []]);
    expect(sorted(h.held(X, "tags"))).toEqual(["a", "b", "c", "d"]);
    await h.close();
  });

  /**
   * A PINNED READING. The island took "one" and its worker died before it answered; a second tab wrote since. The first page still owes "one"
   * and sends it once more. No clock ranks the two tabs' words: "one" arrives later, and TiddlyWiki gives the later save.
   */
  test("story 7: a save whose worker died before it answered goes again after a second tab wrote; the save that arrives later stands on both", async () => {
    const h = await house({ working: [standing] }), a = await h.page("a"), b = await h.page("b");
    a.road.lose = true; a.type(X, { text: "one" }); await h.idle();
    b.type(X, { text: "the second tab's, later" }); await h.idle();
    expect(h.held(X, "text")).toBe("the second tab's, later");
    await h.restart(async () => { a.road.lose = false; });
    for (const p of [a, b]) expect([p.text(X), p.unsent(), p.alerts()]).toEqual(["one", [], []]);
    expect([h.held(X, "text"), a.writes.length]).toEqual(["one", 2]);
    await h.close();
  });

  test("words typed on before the island answers never step back: each tick leaves at once, and the answer to the first shows over none", async () => {
    const h = await house({ working: [standing] }), p = await h.page("p"), b = await h.page("b"), seen: string[] = [];
    p.wiki.addEventListener("change", () => seen.push(p.text(X)!));
    p.road.holdsPosts = true;
    for (const text of ["a", "ab", "abc"]) { p.type(X, { text }); await turns(6); }
    expect(p.writes.map((w: any) => w.fields.text), "no write waits for the one before").toEqual(["a", "ab", "abc"]);
    await h.idle();
    b.type(X, { caption: "a second tab's" }); await h.idle();
    p.hear(); await h.idle();
    expect([[...new Set(seen)], p.text(X), p.field(X, "caption"), h.held(X, "text"), p.unsent()]).toEqual([["a", "ab", "abc"], "abc", "a second tab's", "abc", []]);
    await h.close();
  });

  test("words typed in the very tick another tab's land stay, and go out", async () => {
    const h = await house({ working: [standing] }), a = await h.page("a"), b = await h.page("b");
    a.road.holdsPosts = true; b.type(X, { text: "the second tab's" }); await turns(40);
    a.type(X, { text: "typed now" }); a.hear();   // TiddlyWiki has told nobody of the typing yet
    expect(a.text(X)).toBe("typed now");
    await h.idle();
    for (const p of [a, b]) expect([p.text(X), p.unsent()]).toEqual(["typed now", []]);
    await h.close();
  });

  test("story 18: two tabs delete the one copy both show; the second takes no copy from the layer beneath; CONTROL: a delete made after reading that copy takes it", async () => {
    const h = await house({ personal: [{ title: X, text: "on top" }], working: [{ title: X, text: "beneath" }] }), a = await h.page("a"), b = await h.page("b");
    expect([a.text(X), b.text(X)]).toEqual(["on top", "on top"]);
    // The waking wiki named the copy; the notice leaves with it.
    a.wiki.deleteTiddler(X); b.wiki.deleteTiddler(X);
    await h.idle();
    for (const p of [a, b]) expect([p.text(X), p.unsent(), p.alerts()]).toEqual(["beneath", [], []]);
    expect(h.held(X, "text")).toBe("beneath");
    b.wiki.deleteTiddler(X); await h.idle();
    expect([h.held(X, "text"), a.text(X), b.text(X)]).toEqual([undefined, undefined, undefined]);
    await h.close();
  });

  test("a road that stays shut says so once and asks once; `try again` asks, the next edit asks, and the alert goes when the wiki opens", async () => {
    const h = await house({ working: [standing] }), p = await h.page("p"), alert = "$:/temp/lares/alert/page/port";
    p.road.shut = true; p.type(X, { text: "one" }); await h.idle();
    expect([p.alerts(), p.opens(), p.unsent()]).toEqual([[alert], 1, [X]]);
    expect(p.wiki.renderText("text/html", "text/vnd.tiddlywiki", `{{${alert}}}`)).toContain("Try again");
    const press = () => p.wiki.addTiddler(new p.Tiddler(p.wiki.getTiddler(alert), { again: "yes" }));
    press(); await h.idle();
    expect([p.alerts(), p.opens()], "a second no says so again").toEqual([[alert], 2]);
    p.type(X, { text: "two" }); await h.idle();
    expect([p.alerts(), p.opens(), h.held(X, "text")]).toEqual([[alert], 3, "base"]);
    p.road.shut = false; press(); await h.idle();
    expect([p.alerts(), p.opens(), h.held(X, "text"), p.unsent(), p.writes.map((w: any) => w.fields.text)]).toEqual([[], 4, "two", [], ["two"]]);
    await h.close();
  });

  test("an island that dies under forty waiting edits gets one open and one write of them all, as they read now", async () => {
    const h = await house(), p = await h.page("p"), titles = Array.from({ length: 40 }, (_, i) => `Note ${i}`);
    p.road.mute = true;
    for (const title of titles) p.type(title, { text: "first" });
    await h.idle(); const before = p.opens();
    for (const title of titles) p.type(title, { text: "then" });
    await turns(6);
    await h.restart(async () => { p.road.mute = false; });
    expect([p.opens() - before, p.posts(), p.unsent(), titles.filter((title) => h.held(title, "text") !== "then")]).toEqual([1, 1, [], []]);
    await h.close();
  });

  test("one save refused after a reopen holds back what left beside it: the alert names each title and the foot line, and a press on the line sends them all together", async () => {
    const h = await house({ working: [standing, { title: "Old Name", text: "words" }] }), p = await h.page("p");
    p.road.shut = true;
    p.wiki.deleteTiddler(X); await turns(6);
    p.type("New Name", { text: "words" }); p.wiki.deleteTiddler("Old Name"); await h.idle();
    const routes = vi.spyOn(h.s.adaptor, "saveBagOf").mockReturnValue(null as never);
    p.reopen(); await h.idle();
    expect([p.text(X), p.text("Old Name"), p.text("New Name"), p.unsent(), p.posts()]).toEqual(["base", "words", "words", ["New Name"], 1]);
    const [alert, ...more] = p.alerts();
    expect([p.wiki.getTiddler(alert).fields["refused-title"], more]).toEqual(["New Name", []]);
    const shown = p.wiki.renderText("text/plain", "text/vnd.tiddlywiki", `<$tiddler tiddler="${alert}">{{!!text}}</$tiddler>`);
    for (const words of ["New Name", X, "Old Name", "foot of this page"]) expect(shown).toContain(words);
    const press = () => p.wiki.addTiddler(new p.Tiddler(p.wiki.getTiddler(`${SAVING_PREFIX}New Name`), { ask: "again" }));
    press(); await h.idle();
    expect([p.alerts(), p.text(X), p.text("Old Name"), p.posts()], "a second no holds them all back again").toEqual([[alert], "base", "words", 2]);
    routes.mockRestore(); press(); await h.idle();
    expect([p.alerts(), p.unsent(), p.posts(), ...[X, "Old Name", "New Name"].map((title) => h.held(title, "text"))]).toEqual([[], [], 3, undefined, undefined, "words"]);
    await h.close();
  });

  test("a save no port can read names the delete that waits behind it", async () => {
    const h = await house({ working: [standing] }), p = await h.page("p");
    p.type("Tome", Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`f${i}`, "x"]))); p.wiki.deleteTiddler(X); await h.idle();
    expect(p.alerts().map((alert: string) => [p.wiki.getTiddler(alert).fields["refused-title"], p.wiki.getTiddlerList(alert, "behind")])).toEqual([["Tome", [X]]]);
    expect([p.text(X), h.held(X, "text")]).toEqual(["base", "base"]);
    await h.close();
  });

  test("a rename made while the road stands shut waits whole, and nothing gets erased", async () => {
    const h = await house({ working: [{ title: "Old", text: "a long body" }] }), p = await h.page("p");
    p.road.shut = true; p.wiki.renameTiddler("Old", "New"); await h.idle();
    expect([h.held("Old", "text"), h.held("New", "text"), p.unsent()]).toEqual(["a long body", undefined, ["New", "Old"]]);
    p.reopen(); await h.idle();
    expect([h.held("Old", "text"), h.held("New", "text"), p.unsent()]).toEqual([undefined, "a long body", []]);
    await h.close();
  });

  test("a grant refuses a delete: the tiddler stands back beside an alert that says why", async () => {
    const h = await house({ working: [standing] }), p = await h.page("p");
    h.grant.edits = false; p.wiki.deleteTiddler(X); await h.idle();
    expect([p.text(X), h.held(X, "text"), p.unsent()]).toEqual(["base", "base", []]);
    expect(p.wiki.getTiddler(p.alerts()[0])?.fields).toMatchObject({ component: "Not deleted", reason: "edits-not-granted", "refused-title": X });
    await h.close();
  });

  test("story 14: two tabs cross on two fields of one tiddler; both edits stand on both, with no draft and no alert", async () => {
    const h = await house({ working: [standing] }), a = await h.page("a", { person: "ana" }), b = await h.page("b", { person: "ana" });
    b.road.holdsPosts = true;
    a.type(X, { tags: "a b c" }); await h.idle();
    b.type(X, { text: "second tab" }); await turns(20); b.hear(); await h.idle();
    for (const p of [a, b]) expect([p.text(X), p.field(X, "tags"), p.drafts(), p.alerts(), p.unsent()]).toEqual(["second tab", "a b c", {}, [], []]);
    expect([h.held(X, "text"), h.held(X, "tags")]).toEqual(["second tab", "a b c"]);
    await h.close();
  });

  test("story 14, the same field: two tabs cross on one text; one shows on both, and the other waits as a draft", async () => {
    const h = await house({ working: [standing] }), a = await h.page("a", { person: "ana" }), b = await h.page("b", { person: "ana" });
    b.road.holdsPosts = true;
    a.type(X, { text: "first tab" }); await h.idle();
    b.type(X, { text: "second tab" }); await turns(20); b.hear(); await h.idle();
    for (const p of [a, b]) expect([p.text(X), ...Object.values(p.drafts())].sort()).toEqual(["first tab", "second tab"]);
    expect(a.text(X)).toBe(b.text(X));
    await h.close();
  });

  test("a page types over its own words before any answer comes, and leaves no draft of itself", async () => {
    const h = await house({ working: [standing] }), a = await h.page("a"), b = await h.page("b");
    a.road.holdsPosts = true;
    for (const text of ["one", "one two", "one", "one two three"]) { a.type(X, { text }); await turns(6); }
    b.type(X, { caption: "beside" }); await turns(40);
    a.type(X, { text: "one two three four" }); await turns(20); a.hear(); await h.idle();
    for (const p of [a, b]) expect([p.text(X), p.field(X, "caption"), p.drafts()]).toEqual(["one two three four", "beside", {}]);
    await h.close();
  });

  test("a draft opened over a page whose newer words the tab never heard: both stand once it saves", async () => {
    const h = await house({ working: [standing] }), a = await h.page("a"), b = await h.page("b"), draft = `Draft of '${X}'`;
    a.road.holdsPosts = true;
    b.type(X, { text: "newer words" }); await turns(40);
    a.wiki.addTiddler(new a.Tiddler(a.wiki.getTiddler(X), { title: draft, "draft.of": X, "draft.title": X }, a.stamp())); await turns(40);
    a.wiki.addTiddler(new a.Tiddler(a.wiki.getTiddler(draft), { text: "the draft's words" }, a.stamp())); await turns(40);
    a.wiki.addTiddler(new a.Tiddler(a.wiki.getTiddler(draft), { title: X, "draft.of": undefined, "draft.title": undefined }, a.stamp()));
    a.wiki.deleteTiddler(draft); await turns(20);
    a.hear(); await h.idle();
    expect([b.text(X), ...Object.values(b.drafts())].sort()).toEqual(["newer words", "the draft's words"]);
    await h.close();
  });

  test("a draft opened while the road stood shut and saved after the newer words reached the tab: the save replaces them", async () => {
    const h = await house({ working: [standing] }), a = await h.page("a"), b = await h.page("b"), draft = `Draft of '${X}'`;
    a.road.shut = true; a.road.lose = true;
    a.wiki.addTiddler(new a.Tiddler(a.wiki.getTiddler(X), { title: draft, "draft.of": X, "draft.title": X }, a.stamp())); await turns(40);
    b.type(X, { text: "newer words" }); await h.idle();
    a.reopen(); await h.idle();
    a.wiki.addTiddler(new a.Tiddler(a.wiki.getTiddler(draft), { text: "the draft's words" }, a.stamp())); await turns(40);
    a.wiki.addTiddler(new a.Tiddler(a.wiki.getTiddler(draft), { title: X, "draft.of": undefined, "draft.title": undefined }, a.stamp()));
    a.wiki.deleteTiddler(draft); await h.idle();
    expect([b.text(X), ...Object.values(b.drafts())]).toEqual(["the draft's words"]);
    await h.close();
  });

  test("a draft a dead tab left: the next page's save puts the page whole, over words another hand saved since", async () => {
    const h = await house({ working: [standing] }), draft = `Draft of '${X}'`, kept = new Map<string, KeptWrite>();
    const journal: GlassJournal = { read: () => [...kept.values()], keep: (record) => { kept.set(record.title, record); }, drop: (title) => { kept.delete(title); } };
    const a = await h.page("a", { journal }), b = await h.page("b");
    a.road.shut = true; a.road.lose = true;
    a.wiki.addTiddler(new a.Tiddler(a.wiki.getTiddler(X), { title: draft, "draft.of": X, "draft.title": X, text: "the draft's words" }, a.stamp())); await turns(40);
    expect(kept.get(draft)?.fields["text"], "CONTROL: the journal holds the draft's words").toBe("the draft's words");
    a.close();
    b.type(X, { text: "newer words" }); await h.idle();
    const next = await h.page("a2", { journal });
    expect(next.writes.filter((record: any) => record.fields["draft.of"] === X).map((record: any) => record.fields.text), "the next page sends the draft again").toEqual(["the draft's words"]);
    next.wiki.addTiddler(new next.Tiddler(next.wiki.getTiddler(draft), { title: X, "draft.of": undefined, "draft.title": undefined }, next.stamp()));
    next.wiki.deleteTiddler(draft); await h.idle();
    expect([b.text(X), ...Object.values(b.drafts())]).toEqual(["the draft's words"]);
    await h.close();
  });

  test("a tab deletes a tiddler whose newer words it never heard: the words wait as a draft", async () => {
    const h = await house({ working: [standing] }), a = await h.page("a"), b = await h.page("b");
    a.road.holdsPosts = true;
    b.type(X, { text: "newer words" }); await turns(40);
    a.wiki.deleteTiddler(X); await turns(20); a.hear(); await h.idle();
    expect([h.held(X, "text"), ...Object.values(b.drafts())].filter((words) => words === "newer words")).toEqual(["newer words"]);
    await h.close();
  });

  test.each(["after the write left", "before it left"])("story 15: a page frozen mid-save, %s, lands it once on thaw", async (when) => {
    const h = await house({ working: [standing] }), p = await h.page("p");
    p.road.lose = true;
    if (when === "before it left") p.road.mute = true;
    p.type(X, { text: "mine", tags: "a b c" });
    await h.idle();
    await h.restart(async () => { p.road.lose = false; p.road.mute = false; });
    expect({ text: h.held(X, "text"), tags: sorted(h.held(X, "tags")), page: p.text(X), unsent: p.unsent(), drafts: p.drafts(), alerts: p.alerts() })
      .toEqual({ text: "mine", tags: ["a", "b", "c"], page: "mine", unsent: [], drafts: {}, alerts: [] });
    await h.close();
  });

  test("story 16: an hour of one person's ordinary editing raises no draft and no alert, and the worker holds what the page shows", async () => {
    const h = await house({ working: [standing] }), p = await h.page("p"), titles = [X, "Two", "Three", "Four", "Five"];
    let seed = 20261224;
    const roll = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); };
    const bad: string[] = [];
    for (let step = 0; step < 150; step++) {
      const title = titles[roll(titles.length)]!, act = roll(6), draft = `Draft of '${title}'`;
      if (act === 0) p.type(title, { tags: ["a", "b", "c", "d"].filter(() => roll(2)).join(" ") });
      else if (act === 1) p.type(title, { text: `words ${step}` });
      else if (act === 2) p.wiki.deleteTiddler(title);
      else if (act === 3) p.type(title, { [`f${roll(3)}`]: roll(3) ? `v${step}` : undefined });
      else {
        // TiddlyWiki's own edit: the draft opens, takes a few keystrokes, and the save writes the page and takes the draft in one dispatch.
        p.wiki.addTiddler(new p.Tiddler(p.wiki.getTiddler(title), { title: draft, "draft.of": title, "draft.title": title }, p.stamp()));
        for (let key = 0, keys = 1 + roll(4); key < keys; key++) { p.wiki.addTiddler(new p.Tiddler(p.wiki.getTiddler(draft), { text: `typed ${step}.${key}` }, p.stamp())); await turns(roll(3)); }
        if (act === 4) p.wiki.addTiddler(new p.Tiddler(p.wiki.getTiddler(draft), { title, "draft.of": undefined, "draft.title": undefined }, p.stamp()));
        p.wiki.deleteTiddler(draft);
      }
      if (roll(3) === 0) await turns(1 + roll(8));
      if (roll(12) === 0) await h.idle();
      if (p.alerts().length) { bad.push(`step ${step} act ${act}: ${p.alerts().join()} ${p.wiki.getTiddler(p.alerts()[0]!)?.fields["reason"]}`); break; }
    }
    await h.idle();
    expect({ bad, alerts: p.alerts(), drafts: p.drafts(), kept: titles.flatMap((title) => h.s.kept(title)) }).toEqual({ bad: [], alerts: [], drafts: {}, kept: [] });
    for (const title of titles) {
      const { modified: _stamp, ...shown } = (p.wiki.getTiddler(title)?.getFieldStrings() ?? {}) as Record<string, string>, held = Object.fromEntries(Object.keys(shown).map((name) => [name, h.held(title, name)]));
      expect([title, h.s.held("working", title) !== null, held]).toEqual([title, p.wiki.tiddlerExists(title), shown]);
    }
    await h.close();
  });

  test("story 17: a cancelled edit, words typed back, and a rename behave as stock", async () => {
    const h = await house({ working: [standing, { title: "Points", text: "see", tags: X, list: X }] }), p = await h.page("p"), draft = `Draft of '${X}'`;
    p.wiki.addTiddler(new p.Tiddler(p.wiki.getTiddler(X), { title: draft, "draft.of": X, "draft.title": X, text: "never saved" }));
    await h.idle();
    p.wiki.deleteTiddler(draft);
    await h.idle();
    expect([h.held(X, "text"), p.text(X), p.drafts(), h.s.held("working", draft)], "cancel").toEqual(["base", "base", {}, null]);
    p.type(X, { text: "typed" }); await turns(2); p.type(X, { text: "base" });
    await h.idle();
    expect([h.held(X, "text"), p.text(X)], "typed back").toEqual(["base", "base"]);
    p.wiki.renameTiddler(X, "Renamed");
    await h.idle();
    expect([h.held(X, "text"), p.text(X), h.held("Renamed", "text"), p.text("Renamed"), h.held("Points", "tags"), h.held("Points", "list")], "rename").toEqual([undefined, undefined, "base", "base", "Renamed", "Renamed"]);
    expect([p.unsent(), p.drafts(), p.alerts()]).toEqual([[], {}, []]);
    await h.close();
  });

  test.each(["renamed", "cloned"])("a tiddler gets %s, and the body goes along whole", async (how) => {
    const h = await house({ working: [{ title: "Old", text: "a long body", caption: "c" }, { title: "Points", text: "see", tags: "Old" }] }), p = await h.page("p");
    if (how === "renamed") p.wiki.renameTiddler("Old", "New"); else p.wiki.addTiddler(new p.Tiddler(p.wiki.getTiddler("Old"), { title: "New" }));
    await h.idle();
    expect({ now: h.held("New", "text"), caption: h.held("New", "caption"), shown: p.text("New"), old: h.held("Old", "text"), tags: h.held("Points", "tags") })
      .toEqual({ now: "a long body", caption: "c", shown: "a long body", old: how === "renamed" ? undefined : "a long body", tags: how === "renamed" ? "New" : "Old" });
    expect([p.unsent(), p.drafts(), p.alerts()]).toEqual([[], {}, []]);
    await h.close();
  });

  test.each(["renamed", "renamed right behind an edit", "saved from a draft"])("a tiddler %s to a title no house reads keeps its old title everywhere, and the new one waits on screen", async (how) => {
    const h = await house({ working: [standing] }), p = await h.page("p"), long = "T".repeat(1100);
    let words = "base";
    if (how === "saved from a draft") {
      const draft = p.open(X); words = "typed in the draft";
      p.draftType(draft, { text: words, "draft.title": long }); await h.idle(); p.save(draft);
    } else {
      if (how !== "renamed") { p.type(X, { text: words = "just typed" }); await turns(2); }
      p.wiki.renameTiddler(X, long);
    }
    await h.idle();
    expect([p.text(long), p.unsent()]).toEqual([words, [long]]);
    expect(p.wiki.getTiddler(p.alerts()[0])?.fields).toMatchObject({ reason: "title-too-long", "refused-title": long });
    expect(p.alerts()).toHaveLength(1);
    const old = how === "renamed right behind an edit" ? "just typed" : "base";
    expect([h.held(X, "text"), p.text(X)], "the old title stands on both sides").toEqual([old, old]);
    if (how === "saved from a draft") expect(Object.values(p.drafts(X)), "and the draft beside it").toEqual([words]);
    await h.close();
  });

  test("a rename of a tiddler larger than several saves may weigh together lands in one write", async () => {
    const book = "kalo ".repeat(80_000), h = await house({ working: [{ title: X, text: book }] }), p = await h.page("p");
    p.wiki.renameTiddler(X, "Shelf"); await h.idle();
    expect([h.held("Shelf", "text")?.length, h.held(X, "text"), p.alerts(), p.unsent()]).toEqual([book.length, undefined, [], []]);
    expect(p.writes.map((w: any) => w.title)).toEqual(["Shelf", X]);
    await h.close();
  });

  // Words the page never heard before it let the old name go stay beside it. Words it had heard and shown leave with the page the draft replaces.
  test.each([
    "renamed while the road stood shut",
    "opened and renamed while the road stood shut",
    "renamed after the road dropped and opened again",
  ])("a draft that follows its page to a new name, %s: words the page never heard stand, and words it showed get replaced", async (order) => {
    const h = await house({ working: [{ title: "Soup", text: "two salts" }] }), p = await h.page("p");
    const shut = () => { p.road.shut = true; p.road.lose = true; };
    if (order === "opened and renamed while the road stood shut") shut();
    const draft = p.open("Soup");
    p.draftType(draft, { text: "one salt" });
    await h.idle();
    if (order === "renamed while the road stood shut") shut();
    await h.s.peer("working", (store) => store.put({ tiddler: { title: "Soup", text: "three salts" } }, { kind: "crdt-remote", edgeIsland: "brother" }));
    await h.idle();
    if (order === "renamed after the road dropped and opened again") { shut(); p.reopen(); await h.idle(); }
    p.type("Broth", { text: p.text("Soup") });
    p.draftType(draft, { "draft.of": "Broth", "draft.title": "Broth" });
    p.wiki.deleteTiddler("Soup");
    await turns(40);
    if (p.road.shut) p.reopen();
    await h.idle();
    p.save(draft);
    await h.idle();
    const stands = [p.text("Broth"), p.text("Soup"), ...Object.values(p.drafts())];
    expect(["three salts", "one salt"].filter((words) => stands.includes(words)), JSON.stringify(stands)).toEqual(order === "renamed after the road dropped and opened again" ? ["one salt"] : ["three salts", "one salt"]);
    await h.close();
  });

  test("a draft saves a tag alone, and the body stands whole", async () => {
    const h = await house({ working: [{ ...standing, text: "a long body" }] }), p = await h.page("p"), draft = p.open(X);
    p.draftType(draft, { tags: ["a", "b", "c"] }); p.save(draft);
    await h.idle();
    expect([h.held(X, "text"), h.held(X, "tags"), p.drafts(), p.unsent(), p.alerts()]).toEqual(["a long body", "a b c", {}, [], []]);
    await h.close();
  });

  test.each([["the page took newer words while the draft stood", true], ["CONTROL: the page held still", false]])("a draft that follows its page to a new name: %s", async (_name, moved) => {
    const h = await house({ working: [{ title: "Soup", text: "two salts" }] }), p = await h.page("p");
    const draft = p.open("Soup");
    p.draftType(draft, { text: "one salt" });
    await h.idle();
    if (moved) { await h.s.peer("working", (store) => store.put({ tiddler: { title: "Soup", text: "three salts" } }, { kind: "crdt-remote", edgeIsland: "brother" })); await h.idle(); }
    // The rename as one tick of the page: the new name written, the draft following it, the former name gone.
    p.type("Broth", { text: p.text("Soup") });
    p.draftType(draft, { "draft.of": "Broth", "draft.title": "Broth" });
    p.wiki.deleteTiddler("Soup");
    await h.idle();
    p.save(draft);
    await h.idle();
    const stands = [p.text("Broth"), ...Object.values(p.drafts("Broth"))].sort();
    expect(stands).toEqual(["one salt"]);
    await h.close();
  });

  test.each([
    ["another line moved", "two salts\nwater", "one salt\nwater", "two salts\nwater and pepper", "one salt\nwater"],
    ["the page names itself, and the draft follows with its links", "two salts\nsee [[Soup]]", "one salt\nsee [[Broth]]", "two salts\nsee [[Broth]]", "one salt\nsee [[Broth]]"],
    ["the page names itself, and the draft holds the old name", "two salts\nsee [[Soup]]", "one salt\nsee [[Soup]]", "two salts\nsee [[Broth]]", "one salt\nsee [[Soup]]"],
  ])("a draft that follows a renamed page saves its own words whole: %s", async (_name, began, typed, renamed, reads) => {
    const h = await house({ working: [{ title: "Soup", text: began }] }), p = await h.page("p"), draft = p.open("Soup");
    p.draftType(draft, { text: typed });
    await h.idle();
    p.type("Broth", { text: renamed });
    p.type("Soup", { text: "moved", "forward-to": "Broth" });
    await h.idle();
    p.draftType(draft, { "draft.of": "Broth", "draft.title": "Broth" });
    await h.idle();
    p.save(draft);
    await h.idle();
    expect([p.text("Broth"), Object.values(p.drafts("Broth"))]).toEqual([reads, []]);
    await h.close();
  });

  test("a draft that followed its page replaces it whole, a tag another hand put there included", async () => {
    const h = await house({ working: [{ title: "Soup", text: "two salts" }] }), p = await h.page("p"), q = await h.page("q"), draft = p.open("Soup");
    p.draftType(draft, { text: "one salt" });
    await h.idle();
    q.type("Soup", { text: "two salts", tags: "supper" });
    await h.idle();
    q.type("Broth", { text: "two salts", tags: "supper" });
    q.type("Soup", { text: "moved", "forward-to": "Broth" });
    await h.idle();
    p.draftType(draft, { "draft.of": "Broth", "draft.title": "Broth" });
    await h.idle();
    p.save(draft);
    await h.idle();
    expect([p.text("Broth"), p.wiki.getTiddler("Broth").fields.tags, Object.values(p.drafts("Broth"))]).toEqual(["one salt", undefined, []]);
    await h.close();
  });

  // A forwarder stands at the former name, as a ticked rename leaves one; the drafter follows it later, by hand.
  test.each([
    ["words typed in the rename itself leave for the draft's", "two salts and pepper", "one tick", ["one salt"]],
    ["CONTROL: a bare rename", "two salts", "one tick", ["one salt"]],
    ["a later follow replaces words the new page took", "two salts and pepper", "later", ["one salt"]],
    ["CONTROL: a later follow onto the same words", "two salts", "later", ["one salt"]],
  ])("a draft follows a renamed page: %s", async (_name, renamed, when, stands) => {
    const h = await house({ working: [{ title: "Soup", text: "two salts" }] }), p = await h.page("p");
    const draft = p.open("Soup"), follow = () => p.draftType(draft, { "draft.of": "Broth", "draft.title": "Broth" });
    p.draftType(draft, { text: "one salt" });
    await h.idle();
    p.type("Broth", { text: renamed });
    if (when === "one tick") follow();
    p.type("Soup", { text: "moved", "forward-to": "Broth" });
    await h.idle();
    if (when === "later") { follow(); await h.idle(); }
    p.save(draft);
    await h.idle();
    expect([p.text("Broth"), ...Object.values(p.drafts("Broth"))].sort()).toEqual(stands);
    await h.close();
  });
});

describe.skipIf(!!wikiSkip)(`a whole-file draft and another hand's section${skipNote}`, () => {
  const TYPE = "text/memetic-wikitext+tiddlywiki", P = "lar:///ha.ka.ba/garden/typed/held", A = `${P}#/a`, B = `${P}#/b`;
  const ahu = (slot: string, words: string): string => `<<~ ahu slot=\`${slot}\`>>\n\n${words}\n\n<<~/ahu>>`;
  /** A file's own text, as a raw draft holds it: both sections inline, under the page's frame. */
  const file = (a: string, b: string): string =>
    "<<!DOCTYPE type=`memetic-wikitext+tiddlywiki` spec=`lar:///ha.ka.ba/lares/api/pono/memetic-wikitext`>>\n\n"
    + `<<^ code=\`&#x0001;\` namespace=\`x\` from=\`?\` to=\`${P}\`>>\n<<^ code=\`&#x0002;\`>>\n\n`
    + `\`\`\`toml meta\ntitle = "${P}"\ntype = "${TYPE}"\n\`\`\`\n\n${ahu("#/a", a)}\n\n${ahu("#/b", b)}\n\n`
    + "<<^ code=`&#x0003;` bcc=`ni:///sha-256;50Z-w7sZ7A-Jilaq1LLXJNXx7hrTMzcSyhC4mdMxnx0`>>\n\n<<^ code=`&#x0004;` to=`?`>>\n";
  /** A page with two sections, and a second tab; the first tab then holds a whole-file draft of the page as it reads. */
  const opened = async (journal?: GlassJournal) => {
    const h = await house({ working: [{ title: P, type: TYPE, text: "seed" }] }), a = await h.page("a", journal ? { journal } : {}), b = await h.page("b");
    const first = a.open(P);
    a.draftType(first, { text: `${ahu("#/a", "Old a.")}\n\n${ahu("#/b", "Old b.")}` }); a.save(first); await h.idle();
    expect([h.held(A, "text")?.trim(), h.held(B, "text")?.trim()], "CONTROL: the page stands cut in two").toEqual(["Old a.", "Old b."]);
    const draft = a.open(P);
    a.draftType(draft, { text: file("Old a.", "Old b.") }); await h.idle();
    return { h, a, b, draft };
  };
  const words = (...all: (string | undefined)[]): string[] => all.map((one) => String(one).trim()).sort();

  test("the draft changes one section after another hand saved the other: the save puts each section it holds whole, over that hand's words", async () => {
    const { h, a, b, draft } = await opened();
    b.type(B, { text: "the brother's b" }); await h.idle();
    a.draftType(draft, { text: file("Mended a.", "Old b.") }); a.save(draft); await h.idle();
    expect([h.held(A, "text")?.trim(), h.held(B, "text")?.trim(), a.text(B)?.trim()]).toEqual(["Mended a.", "Old b.", "Old b."]);
    await h.close();
  });

  test("the draft changes the very section another hand saved: the save replaces it, and no draft rises", async () => {
    const { h, a, b, draft } = await opened();
    b.type(A, { text: "the brother's a" }); await h.idle();
    a.draftType(draft, { text: file("Mended a.", "Old b.") }); a.save(draft); await h.idle();
    expect(words(h.held(A, "text"), ...Object.values(b.drafts()))).toEqual(["Mended a."]);
    await h.close();
  });

  test("the draft renames its own page after another hand saved a section: the new page takes the draft's words, and no draft rises", async () => {
    const { h, a, b, draft } = await opened(), Q = "lar:///ha.ka.ba/garden/typed/moved";
    b.type(B, { text: "the brother's b" }); await h.idle();
    a.draftType(draft, { text: file("Mended a.", "Old b.").split(P).join(Q), "draft.title": Q }); a.save(draft); await h.idle();
    expect(words(h.held(`${Q}#/a`, "text"), ...Object.values(b.drafts()))).toEqual(["Mended a."]);
    await h.close();
  });

  test("the draft saves while the road stands shut: the other hand's words stand once it opens", async () => {
    const { h, a, b, draft } = await opened();
    a.road.shut = true; a.road.lose = true;
    b.type(B, { text: "the brother's b" }); await h.idle();
    a.draftType(draft, { text: file("Mended a.", "Old b.") }); a.save(draft); await turns(40);
    a.reopen(); await h.idle();
    expect([h.held(A, "text")?.trim(), h.held(B, "text")?.trim()]).toEqual(["Mended a.", "the brother's b"]);
    await h.close();
  });

  test("the save lands and its answer gets lost: the page sends it again, and the draft's sections stand as saved", async () => {
    const { h, a, b, draft } = await opened();
    b.type(B, { text: "the brother's b" }); await h.idle();
    a.road.lose = true; a.draftType(draft, { text: file("Mended a.", "Old b.") }); a.save(draft); await h.idle();
    a.reopen(); await h.idle();
    expect(h.held(B, "text")?.trim()).toBe("Old b.");
    await h.close();
  });

  test("a turned-down save let go: the page takes the house's copy with its reading, so the next edit takes out a line the other hand wrote", async () => {
    const h = await house({ working: [{ title: X, text: "one\ntwo\nthree" }] }), a = await h.page("a"), b = await h.page("b");
    h.grant.edits = false;
    a.type(X, { text: "one\nmine\nthree" }); await h.idle();
    h.grant.edits = true;
    b.type(X, { text: "one\ntwo\nthree\nfour" }); await h.idle();
    const line = (a.wiki.filterTiddlers(`[prefix[${SAVING_PREFIX}]field:state[refused]]`) as string[])[0]!;
    a.wiki.addTiddler(new a.Tiddler(a.wiki.getTiddler(line), { ask: "let-go" })); await h.idle();
    expect([a.text(X), a.unsent()]).toEqual(["one\ntwo\nthree\nfour", []]);
    a.type(X, { text: "one\ntwo\nthree" }); await h.idle();
    expect([h.held(X, "text"), b.text(X)]).toEqual(Array(2).fill("one\ntwo\nthree"));
    await h.close();
  });

  test.each(["before the save", "after the refusal"])("a turned-down save goes again at a press: the other hand saved a section %s", async (when) => {
    const { h, a, b, draft } = await opened();
    const brother = async (): Promise<void> => { b.type(B, { text: "the brother's b" }); await h.idle(); };
    if (when === "before the save") await brother();
    const routes = vi.spyOn(h.s.adaptor, "saveBagOf").mockReturnValue(null as never);
    a.draftType(draft, { text: file("Mended a.", "Old b.") }); a.save(draft); await h.idle();
    routes.mockRestore();
    if (when === "after the refusal") await brother();
    const refused = (): string[] => a.wiki.filterTiddlers(`[prefix[${SAVING_PREFIX}]field:state[refused]]`) as string[];
    expect(refused(), "CONTROL: the island turned the save down").not.toEqual([]);
    for (let presses = 0; presses < 3 && refused().length; presses++) { a.wiki.addTiddler(new a.Tiddler(a.wiki.getTiddler(refused()[0]!), { ask: "again" })); await h.idle(); }
    expect([refused(), h.held(A, "text")?.trim(), h.held(B, "text")?.trim()]).toEqual([[], "Mended a.", when === "before the save" ? "Old b." : "the brother's b"]);
    await h.close();
  });

  test("the save lands, its answer gets lost and the tab dies: the next page sends each section again, as the journal kept its words", async () => {
    const kept = new Map<string, KeptWrite>();
    const journal: GlassJournal = { read: () => [...kept.values()], keep: (record) => { kept.set(record.title, record); }, drop: (title) => { kept.delete(title); } };
    const { h, a, b, draft } = await opened(journal);
    b.type(B, { text: "the brother's b" }); await h.idle();
    a.road.lose = true; a.draftType(draft, { text: file("Mended a.", "Old b.") }); a.save(draft); await h.idle();
    expect(kept.get(B)?.fields["text"]?.trim()).toBe("Old b.");
    a.close();
    await h.page("a2", { journal }); await h.idle();
    expect([h.held(A, "text")?.trim(), h.held(B, "text")?.trim(), [...kept.keys()]]).toEqual(["Mended a.", "Old b.", []]);
    await h.close();
  });

  test("the draft saves on a shut road and the tab dies: the next page sends each section, over words the page had heard", async () => {
    const kept = new Map<string, KeptWrite>();
    const journal: GlassJournal = { read: () => [...kept.values()], keep: (record) => { kept.set(record.title, record); }, drop: (title) => { kept.delete(title); } };
    const { h, a, b, draft } = await opened(journal);
    a.road.shut = true;   // the page still hears, so it shows the other hand's words before the save
    b.type(B, { text: "the brother's b" }); await h.idle();
    a.draftType(draft, { text: file("Mended a.", "Old b.") }); a.save(draft); await turns(40);
    a.close();
    await h.page("a2", { journal }); await h.idle();
    expect([h.held(A, "text")?.trim(), h.held(B, "text")?.trim()]).toEqual(["Mended a.", "Old b."]);
    await h.close();
  });
});
