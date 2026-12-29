/** WHAT A PERSON TYPES REACHES THE STORE: whole, once, in the layer that holds the page, or it stands owed and says why. */
import { afterEach, describe, expect, test } from "vitest";
import { buildEffectRecordTiddler, RETIRED_EVENT_ID } from "@lararium/mesh/effect-record";
import { wikiSkip, skipNote } from "./test-wiki.js";
import { afterDispatch, BAGS, canonBag, framed, personalBag, POINTER, remote, shore, stopShores, turns, workingBag } from "./wiki-shore-rig.js";

const X = "lar:///t/save/x", Y = "lar:///t/save/y";
const FOLDED = `$:/state/folded/${X}`;
const unsaved = (title: string): string => `unsaved/${title}`;
afterEach(stopShores);

describe.skipIf(wikiSkip)(`a save reaches its layer${skipNote}`, () => {
  test.each([
    ["a new page", {}, X, "working"],
    ["a page canon holds", { canon: [{ title: X, text: "old" }] }, X, "working"],
    ["a page the working layer holds", { working: [{ title: X, text: "old" }] }, X, "working"],
    ["a page the personal layer holds", { personal: [{ title: X, text: "old" }] }, X, "personal"],
    ["a plain title", {}, "Shopping List", "working"],
    ["view state", {}, FOLDED, "personal"],
    ["view state canon ships", { canon: [{ title: FOLDED, text: "show" }] }, FOLDED, "personal"],
    ["scratch", {}, "$:/temp/t/scratch", "temp"],
  ] as const)("%s lands once, and the page keeps showing it", async (_name, layers, title, layer) => {
    const s = await shore(layers);
    s.type(title, "typed");
    await s.rest();
    expect(s.sent()).toEqual([`${layer}: ${title}`]);
    expect(layer === "temp" ? (await s.temp.get(title))?.tiddler.text : s.held(layer, title)).toBe("typed");
    expect(s.says(title)).toBe("typed");
    expect(s.alerts()).toEqual([]);
    if ("canon" in layers) expect(s.held("canon", title)).toBe(layers.canon[0].text);
  });

  test("a page typed on while its write flies lands its last words, and the store never holds what the person took back", async () => {
    const s = await shore({ working: [{ title: X, text: "old", caption: "c" }] });
    let let_go!: () => void;
    s.failures.family = new Error("disk full");
    s.failures.gate = new Promise<void>((done) => { let_go = done; });
    s.type(X, "one"); await afterDispatch(); s.boundary.fire(); await turns(4);
    s.type(X, "two"); await afterDispatch(); s.boundary.fire(); await turns(4);
    s.failures.family = null; let_go();
    await s.rest();
    expect([s.held("working", X), s.says(X), s.alerts()]).toEqual(["two", "two", []]);
    for (const text of ["three", "four", "two"]) s.type(X, text);
    const mark = s.calls.length;
    await s.rest();
    expect(s.sent(mark), "a page put back as it stood owes nothing").toEqual([]);
  });

  test("a wave the store sends draws no write back, and neither does a page put back as it landed", async () => {
    const s = await shore({ canon: Array.from({ length: 40 }, (_, i) => ({ title: `${X}/${i}`, text: `${i}`, tags: "[[a b]] c", list: "x y", modified: "20260101000000000" })) });
    for (let i = 0; i < 40; i++) s.type(`${X}/${i}`, String(i));
    await s.seat("working", [{ title: X, text: "theirs" }]);
    await s.rest();
    expect(s.sent()).toEqual([]);
    s.type(`${X}/7`, "typed"); await s.rest();
    expect(s.sent(), "control: a changed page leaves").toEqual([`working: ${X}/7`]);
  });

  test("a page made and dropped before it left never reaches a store", async () => {
    const s = await shore();
    s.type(X, "typed"); s.wiki.deleteTiddler(X);
    await s.rest();
    expect([s.held("working", X), s.says(X), s.sent()]).toEqual([null, null, []]);
  });

  test("a whole meme typed as one text lands root and slots as one change, and its own wave draws no second", async () => {
    const s = await shore();
    const before = s.changes(workingBag);
    s.lay({ title: X, type: "text/memetic-wikitext+tiddlywiki", text: framed(X, "a", "b") });
    await s.rest(); await s.rest();
    expect(s.sent()).toEqual([`working: ${X} ${X}#/a ${X}#/b`]);
    expect(s.changes(workingBag) - before).toBe(1);
    expect(s.held("working", `${X}#/a`)).toContain("a typed");
    expect(s.says(X), "the root names its slots and holds no body of theirs").not.toContain("a typed");
    // A slot typed again owes its own write.
    s.type(`${X}#/a`, "again"); await s.rest();
    expect([s.held("working", `${X}#/a`), s.sent(1)]).toEqual(["again", [`working: ${X}#/a`]]);
  });
});

describe.skipIf(wikiSkip)(`a save the store will not take stays with the person${skipNote}`, () => {
  test("it stands owed and says why; the next save lands and clears the word", async () => {
    const s = await shore({ working: [{ title: X, text: "old" }] });
    s.failures.family = new Error("disk full");
    s.type(X, "one"); await s.rest();
    expect([s.held("working", X), s.says(X), s.alerts(), s.adaptor.holdsHand(X)]).toEqual(["old", "one", [unsaved(X)], true]);
    expect(String(s.fields(`$:/temp/lares/alert/${unsaved(X)}`)["text"])).toMatch(/disk full/);
    s.failures.family = null;
    s.type(X, "two"); await s.rest();
    expect([s.held("working", X), s.alerts(), s.adaptor.holdsHand(X)]).toEqual(["two", [], false]);
  });

  const retire = [buildEffectRecordTiddler({ eventId: RETIRED_EVENT_ID, archivalVerb: "disposition", actionVerb: "DROP", requestId: "r", bag: workingBag, actor: "did:test", timestamp: "0", disposition: "bag-retired" }).tiddler];
  test.each([
    ["a retired layer", X, {}, retire, unsaved(X), /stands retired/],
    ["no working layer", X, { noWorking: true }, [], `unrouted-save/${POINTER("bag")}`, /mounts no working layer/],
    ["a pointer that names canon", X, { pointers: { bag: canonBag }, canonWritable: true }, [], `unrouted-save/${POINTER("bag")}`, /, and it n/],
    ["a layer this wiki does not mount", FOLDED, { upperSlots: false }, [], `unrouted-save/${POINTER("personal")}`, new RegExp(`${personalBag}, a bag this wiki does not mount`)],
  ] as const)("%s refuses by name, writes nothing, and the page keeps the words", async (_name, title, options, records, alert, words) => {
    const s = await shore({ canon: [{ title: Y, text: "canon" }] }, options);
    if (records.length > 0) { await s.working.writeFamily([{ tiddler: records[0]! as never }], [], remote); await s.rest(); }
    s.type(title, "typed"); await s.rest();
    expect(s.says(title)).toBe("typed");
    expect((["canon", "working", "personal"] as const).map((layer) => s.held(layer, title))).toEqual([null, null, null]);
    expect(s.alerts()).toEqual([alert]);
    expect(String(s.fields(`$:/temp/lares/alert/${alert}`)["text"])).toMatch(words);
    expect(s.adaptor.holdsHand(title)).toBe(true);
    // A layer that does stand still takes its own; a draft waits with the layer its page would save in.
    s.type("$:/temp/t/x", "scratch"); s.lay({ title: `Draft of '${X}'`, "draft.of": X, "draft.title": X, text: "draft" }); await s.rest();
    expect([s.held("working", `Draft of '${X}'`), s.says(`Draft of '${X}'`)]).toEqual([title === FOLDED ? "draft" : null, "draft"]);
  });

  test("a save probe names the layer a save would take, null where none would, and writes nothing", async () => {
    const s = await shore({ canon: [{ title: X, text: "canon" }] }, { upperSlots: false });
    expect([s.adaptor.saveBagOf(X), s.adaptor.saveBagOf(FOLDED), s.sent(), s.alerts()]).toEqual([workingBag, null, [], []]);
  });
});

describe.skipIf(wikiSkip)(`a wiki that closes loses nothing typed${skipNote}`, () => {
  test("stop lands every write still owed: refused before, in flight, parked behind it, and one the page has not told yet", async () => {
    const s = await shore({ working: [{ title: X, text: "old" }, { title: Y, text: "old" }] });
    s.failures.family = new Error("disk full");
    s.type(X, "refused"); await s.rest();
    s.failures.family = null;
    const draft = `Draft of '${Y}'`;
    s.lay({ title: draft, "draft.of": Y, "draft.title": Y, text: "drafted" });
    s.type(Y, "last");
    await s.adaptor.awaitWikiDispatch();
    s.unbridge();
    await s.adaptor.stop();
    expect([s.held("working", X), s.held("working", Y), s.held("working", draft)]).toEqual(["refused", "last", "drafted"]);
  });

  test("a write in flight as the wiki closes is waited for, and the one typed behind it follows", async () => {
    const s = await shore();
    let open!: () => void;
    s.failures.hold = new Promise<void>((done) => { open = done; });
    const draft = `Draft of '${X}'`;
    s.lay({ title: draft, "draft.of": X, "draft.title": X, text: "one" }); await afterDispatch(); s.boundary.fire(); await turns(4);
    s.type(draft, "two"); await afterDispatch();
    let closed = false;
    const closing = s.adaptor.stop().then(() => { closed = true; });
    await turns(12);
    expect([closed, s.held("working", draft)]).toEqual([false, null]);
    s.failures.hold = null; open(); await closing;
    expect(s.held("working", draft)).toBe("two");
  });

  test("the probe reads a record the wiki does not hold yet by its own fields: a private page's new draft goes to the private layer", async () => {
    const s = await shore({ personal: [{ title: X, text: "mine" }] }, {});
    const title = `Draft of '${X}'`, slot = BAGS.personal;
    expect([s.adaptor.saveBagOf(title, { title, "draft.of": X, "draft.title": X }), s.adaptor.saveBagOf(title), s.sent()]).toEqual([slot, workingBag, []]);
  });

  test("a page's delete lands where the record rests: a draft that arrived and one laid here both leave working", async () => {
    const s = await shore({ canon: [{ title: X, text: "canon" }] }, {});
    const old = `Draft of '${X}'`, fields = { "draft.of": X, "draft.title": X, text: "typing" };
    await s.working.writeFamily([{ tiddler: { ...fields, title: old } as never }], [], remote); await s.rest();
    s.lay({ ...fields, title: "Draft 2" }); await s.rest();
    expect([s.held("working", old), s.held("working", "Draft 2")]).toEqual(["typing", "typing"]);
    expect([s.adaptor.deleteBagOf(old), s.adaptor.deleteBagOf("Draft 2"), s.adaptor.deleteBagOf(X), s.adaptor.deleteBagOf("Never stood")])
      .toEqual([workingBag, workingBag, workingBag, workingBag]);
  });
});
