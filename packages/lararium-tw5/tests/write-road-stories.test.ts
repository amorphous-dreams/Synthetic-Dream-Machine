/**
 * THE WRITE ROAD'S STORIES. Every write reads as one whole tiddler into TiddlyWiki's own store, and the wiki's own shore rests it. Two devices
 * share none: each writes on its own island, and the CRDT merges what crosses; what cannot merge stands as a parallel draft. Real pages over
 * real Automerge (`write-road-rig.ts`). A save into another wiki crosses by a card, and its stories stand in `far-writes.test.ts`.
 *
 * Story 12 (a file edited on disk) stands where the disk capture lives: lararium-node/tests/write-road-disk.test.ts.
 */
import { afterEach, describe, expect, test } from "vitest";
import { skipNote, wikiSkip } from "./test-wiki.js";
import { stopShores, turns, workingBag } from "./wiki-shore-rig.js";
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
    d.a.type(X, { text: "edited" }); await d.two.s.composite.tombstoneInBag(workingBag, X, { kind: "lares-verb", requestId: "hide" });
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

});

describe.skipIf(!!wikiSkip)(`one person, one island${skipNote}`, () => {
  test("story 8: a tag renamed across forty tiddlers, the wiki closing right behind it: the new name once, the old never, every body whole", async () => {
    const titles = Array.from({ length: 40 }, (_, i) => `Note ${i}`);
    const h = await house({ working: [{ title: "Old", text: "the tag's own page" }, ...titles.map((title) => ({ title, tags: "Old keep", caption: "c", text: `body of ${title}` }))] });
    const p = h.p;
    p.wiki.renameTiddler("Old", "New");
    await h.restart();
    await h.idle();
    expect({ tags: titles.filter((title) => sorted(h.held(title, "tags")).join() !== "New,keep"), bodies: titles.filter((title) => h.held(title, "text") !== `body of ${title}`),
      old: h.held("Old", "text"), now: h.held("New", "text"), unsent: p.unsent(), drafts: Object.keys(p.drafts()), alerts: p.alerts() })
      .toEqual({ tags: [], bodies: [], old: undefined, now: "the tag's own page", unsent: [], drafts: [], alerts: [] });
    await h.close();
  });

  test("story 9: forty tiddlers imported in one tick all land", async () => {
    const h = await house(), { p } = h, titles = Array.from({ length: 40 }, (_, i) => `Import ${i}`);
    for (const title of titles) p.type(title, { text: title, tags: "import" });
    await h.idle();
    expect(titles.filter((title) => h.held(title, "text") !== title || p.text(title) !== title)).toEqual([]);
    expect([p.unsent(), p.alerts()]).toEqual([[], []]);
    await h.close();
  });

  test("story 16: an hour of one person's ordinary editing raises no draft and no alert, and the store holds what the page shows", async () => {
    const h = await house({ working: [standing] }), { p } = h, titles = [X, "Two", "Three", "Four", "Five"];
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
    const h = await house({ working: [standing, { title: "Points", text: "see", tags: X, list: X }] }), { p } = h, draft = `Draft of '${X}'`;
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
    const h = await house({ working: [{ title: "Old", text: "a long body", caption: "c" }, { title: "Points", text: "see", tags: "Old" }] }), { p } = h;
    if (how === "renamed") p.wiki.renameTiddler("Old", "New"); else p.wiki.addTiddler(new p.Tiddler(p.wiki.getTiddler("Old"), { title: "New" }));
    await h.idle();
    expect({ now: h.held("New", "text"), caption: h.held("New", "caption"), shown: p.text("New"), old: h.held("Old", "text"), tags: h.held("Points", "tags") })
      .toEqual({ now: "a long body", caption: "c", shown: "a long body", old: how === "renamed" ? undefined : "a long body", tags: how === "renamed" ? "New" : "Old" });
    expect([p.unsent(), p.drafts(), p.alerts()]).toEqual([[], {}, []]);
    await h.close();
  });

  test("a rename of a heavy tiddler lands whole under the new name before the old one leaves", async () => {
    const book = "kalo ".repeat(80_000), h = await house({ working: [{ title: X, text: book }] }), { p } = h;
    const mark = h.s.calls.length;
    p.wiki.renameTiddler(X, "Shelf"); await h.idle();
    expect([h.held("Shelf", "text")?.length, h.held(X, "text"), p.alerts(), p.unsent()]).toEqual([book.length, undefined, [], []]);
    expect(h.s.sent(mark)).toEqual(["working: Shelf", `working: x${X}`]);
    await h.close();
  });

  test("a draft saves a tag alone, and the body stands whole", async () => {
    const h = await house({ working: [{ ...standing, text: "a long body" }] }), { p } = h, draft = p.open(X);
    p.draftType(draft, { tags: ["a", "b", "c"] }); p.save(draft);
    await h.idle();
    expect([h.held(X, "text"), h.held(X, "tags"), p.drafts(), p.unsent(), p.alerts()]).toEqual(["a long body", "a b c", {}, [], []]);
    await h.close();
  });

  test.each([["the page took newer words while the draft stood", true], ["CONTROL: the page held still", false]])("a draft that follows its page to a new name: %s", async (_name, moved) => {
    const h = await house({ working: [{ title: "Soup", text: "two salts" }] }), { p } = h;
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
    const h = await house({ working: [{ title: "Soup", text: began }] }), { p } = h, draft = p.open("Soup");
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
    const h = await house({ working: [{ title: "Soup", text: "two salts" }] }), { p } = h, draft = p.open("Soup");
    p.draftType(draft, { text: "one salt" });
    await h.idle();
    await h.hand("Soup", { tags: "supper" });
    await h.hand("Broth", { text: "two salts", tags: "supper" });
    await h.hand("Soup", { text: "moved", "forward-to": "Broth" });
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
    const h = await house({ working: [{ title: "Soup", text: "two salts" }] }), { p } = h;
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
  /** A page with two sections; this tab then holds a whole-file draft of the page as it reads. */
  const opened = async () => {
    const h = await house({ working: [{ title: P, type: TYPE, text: "seed" }] }), a = h.p;
    const first = a.open(P);
    a.draftType(first, { text: `${ahu("#/a", "Old a.")}\n\n${ahu("#/b", "Old b.")}` }); a.save(first); await h.idle();
    expect([h.held(A, "text")?.trim(), h.held(B, "text")?.trim()], "CONTROL: the page stands cut in two").toEqual(["Old a.", "Old b."]);
    const draft = a.open(P);
    a.draftType(draft, { text: file("Old a.", "Old b.") }); await h.idle();
    return { h, a, draft };
  };
  const words = (...all: (string | undefined)[]): string[] => all.map((one) => String(one).trim()).sort();

  test("the draft changes one section after another hand saved the other: the save puts each section it holds whole, over that hand's words", async () => {
    const { h, a, draft } = await opened();
    await h.hand(B, { text: "the brother's b" });
    a.draftType(draft, { text: file("Mended a.", "Old b.") }); a.save(draft); await h.idle();
    expect([h.held(A, "text")?.trim(), h.held(B, "text")?.trim(), a.text(B)?.trim()]).toEqual(["Mended a.", "Old b.", "Old b."]);
    await h.close();
  });

  test("the draft changes the very section another hand saved: the save replaces it, and no draft rises", async () => {
    const { h, a, draft } = await opened();
    await h.hand(A, { text: "the brother's a" });
    a.draftType(draft, { text: file("Mended a.", "Old b.") }); a.save(draft); await h.idle();
    expect(words(h.held(A, "text"), ...Object.values(a.drafts()))).toEqual(["Mended a."]);
    await h.close();
  });

  test("the draft renames its own page after another hand saved a section: the new page takes the draft's words, and no draft rises", async () => {
    const { h, a, draft } = await opened(), Q = "lar:///ha.ka.ba/garden/typed/moved";
    await h.hand(B, { text: "the brother's b" });
    a.draftType(draft, { text: file("Mended a.", "Old b.").split(P).join(Q), "draft.title": Q }); a.save(draft); await h.idle();
    expect(words(h.held(`${Q}#/a`, "text"), ...Object.values(a.drafts()))).toEqual(["Mended a."]);
    await h.close();
  });

});
