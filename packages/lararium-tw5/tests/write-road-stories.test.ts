/**
 * THE WRITE ROAD'S STORIES. Every write reads as one whole tiddler into TiddlyWiki's own store. A page and its island share one now, so the
 * later write stands, as in any TiddlyWiki. Two devices share none: each writes on its own island, and the CRDT merges what crosses; what
 * cannot merge stands as a parallel draft. Real pages, real ports, islands over real Automerge (`write-road-rig.ts`).
 *
 * Story 12 (a file edited on disk) stands where the disk capture lives: lararium-node/tests/write-road-disk.test.ts.
 */
import { afterEach, describe, expect, test } from "vitest";
import { skipNote, wikiSkip } from "./test-wiki.js";
import { remote, stopShores, turns, workingBag } from "./wiki-shore-rig.js";
import { house, twoHouses } from "./write-road-rig.js";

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

  test("story 7: a tag typed while the road stood shut goes again and meets the other device's tag; all tags stand", async () => {
    const d = await twoHouses({ working: [standing] });
    d.a.road.shut = true;
    d.a.type(X, { tags: "a b c" }); d.b.type(X, { tags: "a b d" });
    await d.idle();
    expect([d.one.held(X, "tags"), d.a.unsent()], "the write waits, and shows so").toEqual(["a b", [X]]);
    d.a.road.shut = false; await d.idle();
    await d.sync();
    expect(both(d, (h, p) => ({ tags: sorted(h.held(X, "tags")), shown: sorted(p.field(X, "tags")), drafts: p.drafts(), alerts: p.alerts() })))
      .toEqual({ tags: ["a", "b", "c", "d"], shown: ["a", "b", "c", "d"], drafts: {}, alerts: [] });
    await d.close();
  });
});

describe.skipIf(!!wikiSkip)(`one person, one island${skipNote}`, () => {
  test("story 6: a save whose answer got lost goes again and lands once", async () => {
    const h = await house({ working: [standing] }), p = await h.page("p");
    p.road.lose = true;
    p.type(X, { tags: "a b c", text: "mine" });
    await h.idle();
    const changes = h.s.changes(workingBag);
    p.road.lose = false; p.reopen();
    await h.idle();
    expect({ text: h.held(X, "text"), tags: sorted(h.held(X, "tags")), more: h.s.changes(workingBag) - changes, page: p.text(X), unsent: p.unsent(), drafts: p.drafts(), alerts: p.alerts() })
      .toEqual({ text: "mine", tags: ["a", "b", "c"], more: 0, page: "mine", unsent: [], drafts: {}, alerts: [] });
    await h.close();
  });

  test.each(["alone", "while a peer rewrites that body"])("story 10: the caption of a tiddler whose body never loaded changes, %s, and the body stands whole", async (how) => {
    const h = await house({ working: [{ ...standing, text: "a long body" }] }), p = await h.page("p", { width: "skinny" });
    expect(p.field(X, "_is_skinny"), "the body never came").not.toBe("");
    const crossed = how !== "alone";
    if (crossed) { p.road.deaf = true; await h.s.peer("working", (store) => store.put({ tiddler: { ...store.readNow(X).record!.tiddler, text: "a peer's body" } as never }, remote)); }
    p.type(X, { caption: "mine" });
    await turns(20); p.hear(); await h.idle();
    expect({ text: h.held(X, "text"), caption: h.held(X, "caption"), drafts: p.drafts(), alerts: p.alerts() }).toEqual({ text: crossed ? "a peer's body" : "a long body", caption: "mine", drafts: {}, alerts: [] });
    await h.close();
  });

  test("story 14: two tabs cross on one tiddler; the later whole write stands on both, with no draft and no alert", async () => {
    const h = await house({ working: [standing] }), a = await h.page("a", { person: "ana" }), b = await h.page("b", { person: "ana" });
    b.road.deaf = true;
    a.type(X, { tags: "a b c" }); await h.idle();
    b.type(X, { text: "second tab" }); await turns(20); b.hear(); await h.idle();
    for (const p of [a, b]) expect([p.text(X), p.field(X, "tags"), p.drafts(), p.alerts(), p.unsent()]).toEqual(["second tab", "a b", {}, [], []]);
    expect([h.held(X, "text"), h.held(X, "tags")]).toEqual(["second tab", "a b"]);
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
      const { "$origin-bag": _bag, modified: _stamp, ...shown } = (p.wiki.getTiddler(title)?.getFieldStrings() ?? {}) as Record<string, string>, held = Object.fromEntries(Object.keys(shown).map((name) => [name, h.held(title, name)]));
      expect([title, h.s.held("working", title) !== null, held]).toEqual([title, p.wiki.tiddlerExists(title), shown]);
    }
    await h.close();
  }, 60_000);

  test("story 17: a cancelled edit, words typed back, and a rename behave as stock", async () => {
    const h = await house({ working: [standing, { title: "Points", text: "see", tags: X, list: X }] }), p = await h.page("p"), draft = `Draft of '${X}'`;
    p.wiki.addTiddler(new p.Tiddler(p.wiki.getTiddler(X), { title: draft, "draft.of": X, "draft.title": X, text: "never saved" }));
    await h.idle();
    p.wiki.deleteTiddler(draft);
    await h.idle();
    expect([h.held(X, "text"), p.text(X), p.drafts(), h.s.held("draft", draft)], "cancel").toEqual(["base", "base", {}, null]);
    p.type(X, { text: "typed" }); await turns(2); p.type(X, { text: "base" });
    await h.idle();
    expect([h.held(X, "text"), p.text(X)], "typed back").toEqual(["base", "base"]);
    p.wiki.renameTiddler(X, "Renamed");
    await h.idle();
    expect([h.held(X, "text"), p.text(X), h.held("Renamed", "text"), p.text("Renamed"), h.held("Points", "tags"), h.held("Points", "list")], "rename").toEqual([undefined, undefined, "base", "base", "Renamed", "Renamed"]);
    expect([p.unsent(), p.drafts(), p.alerts()]).toEqual([[], {}, []]);
    await h.close();
  });
});
