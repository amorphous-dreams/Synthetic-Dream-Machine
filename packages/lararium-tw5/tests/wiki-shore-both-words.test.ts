/**
 * TWO HANDS AT ONCE KEEP BOTH WORDS: one stands on the page, the other as a draft beside it. Another device acts over the same page
 * while this page has not heard it, or after this page's own write left; whichever way they meet, no hand's words go.
 */
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, test, vi } from "vitest";
import { GLOBAL_IMPORT, wikiSkip, skipNote } from "./test-wiki.js";
import { afterDispatch, remote, shore, stopShores, turns, workingBag, type Shore } from "./wiki-shore-rig.js";

/** The badge as its source file says it. */
const source = (name: string): string => readFileSync(new URL(`../tiddlers-lararium/${name}.tid`, import.meta.url), "utf8").split("\n\n").slice(1).join("\n\n");
/** A page draws its templates under the global functions, the one that names a writer among them. */
const BADGE = GLOBAL_IMPORT + source("parallel-drafts-badge");
/** The sidebar's list, for a copy whose page left takes its badge along. */
const COPIES = source("kept-copies");
const X = "lar:///t/both/x", Y = "lar:///t/both/y";
const put = (text: string, more: Record<string, unknown> = {}, title = X) => async (store: Shore["working"]): Promise<void> => { await store.put({ tiddler: { title, ...more, text } }, remote); };
const theirDelete = async (store: Shore["working"]): Promise<void> => { await store.writeFamily([], [], remote, { retracts: [X] } as never); };
const theirKapae = async (store: Shore["working"]): Promise<void> => { await store.tombstone(X, remote); };
/** Every text that stands for X: live in the store's composition, or kept beside it. */
const standing = async (s: Shore): Promise<string[]> => [...new Set([...((await s.composite.getLive(X)) ? [String((await s.composite.getLive(X))!.tiddler.text)] : []), ...s.kept(X)])].sort();
afterEach(stopShores);

/** This page's hand, by the act that carries it. */
const HANDS: Record<string, (s: Shore) => Promise<() => void>> = {
  "an edit": async (s) => () => s.type(X, "mine"),
  "a draft's save": async (s) => { const draft = await s.draftOf(X, "mine"); return () => s.save(draft); },
  "a rename onto it": async (s) => { const draft = await s.draftOf(Y, "mine", X); return () => s.save(draft); },
};
/** The two hands' order: the other's change stands in the store unheard, or this page's write left first. */
async function meet(s: Shore, layer: "canon" | "working" | "personal", theirs: (store: Shore["working"]) => Promise<void>, mine: () => void, order: string): Promise<void> {
  if (order === "theirs stands unheard") {
    s.hold(); await s.peer(layer, theirs);
    mine(); await s.rest(); await s.release();
  } else await s.peer(layer, theirs, async () => { mine(); await s.rest(); });
  await s.rest();
}
/** The store refuses this page's hand, then canon moves under it. */
async function refused(s: Shore, mine: string, theirs: string): Promise<void> {
  s.failures.family = new Error("disk full"); s.failures.in = workingBag;
  s.type(X, mine); await s.rest();
  await s.peer("canon", put(theirs)); await s.rest();
  s.failures.family = null;
}
const ORDERS = ["theirs stands unheard", "mine left first"];

describe.skipIf(wikiSkip)(`two hands on one page${skipNote}`, () => {
  test.each(["working", "personal"] as const)("in the %s layer keep both texts, whatever act carried this one and whichever came first", async (layer) => {
    for (const [act, hand] of Object.entries(HANDS)) for (const order of ORDERS) {
      const s = await shore({ [layer]: [{ title: X, text: "old", caption: "c" }], working: [...(layer === "working" ? [{ title: X, text: "old", caption: "c" }] : []), { title: Y, text: "other page" }] });
      await meet(s, layer, put("theirs", { caption: "c" }), await hand(s), order);
      expect([act, order, await standing(s)]).toEqual([act, order, ["mine", "theirs"]]);
      expect(s.says(X), "the page shows what the store holds").toBe((await s.composite.getLive(X))!.tiddler.text);
      expect(s.alerts()).toEqual([]);
      await s.stop();
    }
  });

  test("on two fields of it merge, and nothing stands beside", async () => {
    for (const [act, hand] of Object.entries(HANDS)) for (const order of ORDERS) {
      const s = await shore({ working: [{ title: X, text: "old", caption: "c" }, { title: Y, text: "other page", caption: "c" }] });
      await meet(s, "working", put("old", { caption: "theirs" }), await hand(s), order);
      expect([act, order, s.says(X), s.fields(X)["caption"], s.kept(X)]).toEqual([act, order, "mine", "theirs", []]);
      expect((await s.composite.getLive(X))!.tiddler).toMatchObject({ text: "mine", caption: "theirs" });
      await s.stop();
    }
  });

  test("where one took a field away and the other wrote it keep the written field, and nothing stands beside: no words were lost", async () => {
    const s = await shore({ working: [{ title: X, text: "old", caption: "c" }] });
    await meet(s, "working", put("old", { caption: "theirs" }), () => { const { caption: _c, ...rest } = s.fields(X); s.lay(rest as never); }, "theirs stands unheard");
    expect([s.fields(X)["caption"], s.kept(X)]).toEqual(["theirs", []]);
  });

  test.each([
    ["the page's own layer dropped it", "working", theirDelete],
    ["another device set it aside", "working", theirKapae],
    ["canon moved under a first copy", "canon", put("theirs")],
    ["another device made the first copy", "working", put("theirs")],
  ] as const)("where %s keep this one's words", async (_name, layer, theirs) => {
    for (const [act, hand] of Object.entries(HANDS)) {
      const s = await shore({ [_name.includes("copy") ? "canon" : "working"]: [{ title: X, text: "old" }], personal: [{ title: Y, text: "other page" }] });
      await meet(s, layer, theirs, await hand(s), "theirs stands unheard");
      expect([act, [...await standing(s), s.beneath("working", X)].includes("mine")]).toEqual([act, true]);
      // Canon's newer words lie beneath the copy that covers them; two copies in one layer stand side by side.
      if (layer === "canon") expect([act, await standing(s), s.canon.readNow(X).record?.tiddler.text]).toEqual([act, ["mine"], "theirs"]);
      else if (theirs !== theirDelete && theirs !== theirKapae) expect([act, await standing(s)]).toEqual([act, ["mine", "theirs"]]);
      await s.stop();
    }
  });

  test("where this one deletes a page the other just wrote take it off the page and keep the other's words beneath the mark", async () => {
    for (const [layer, lives] of [["working", "working"], ["personal", "personal"], ["working", "canon"]] as const) {
      const s = await shore({ [lives]: [{ title: X, text: "old" }] });
      await meet(s, layer, put("theirs"), () => s.wiki.deleteTiddler(X), "theirs stands unheard");
      expect([lives, s.says(X), await s.composite.getLive(X), s.beneath(layer, X)]).toEqual([lives, null, null, "theirs"]);
      await s.stop();
    }
  });

  test("where both made the same change stand once", async () => {
    for (const layer of ["working", "canon"] as const) for (const order of ORDERS) {
      const s = await shore({ [layer]: [{ title: X, text: "old" }] });
      await meet(s, "working", put("mine"), () => s.type(X, "mine"), order);
      expect([layer, order, await standing(s), s.says(X)]).toEqual([layer, order, ["mine"], "mine"]);
      await s.stop();
    }
  });

  test("a draft opened over canon replaces another device's first copy that landed before its save", async () => {
    const s = await shore({ canon: [{ title: X, text: "old" }] });
    const draft = await s.draftOf(X, "mine");
    await s.peer("working", put("theirs")); await s.rest();
    expect(s.says(X)).toBe("theirs");
    s.save(draft); await s.rest();
    expect(await standing(s)).toEqual(["mine"]);
  });

  test("three times over, each refused by the store, keep each hand's words: a later draft takes no earlier one's place", async () => {
    const s = await shore({ canon: [{ title: X, text: "old" }] });
    for (const n of [1, 2]) await refused(s, `mine ${n}`, `theirs ${n}`);
    expect(await standing(s)).toEqual(["mine 1", "mine 2", "theirs 2"]);
  });

  test("on two hearths that stood apart keep each hearth's words when their drafts meet", async () => {
    const seed = await shore({ canon: [{ title: X, text: "old" }] });
    const docs = { canon: seed.export("canon"), working: seed.export("working"), personal: seed.export("personal") };
    const [home, studio] = [await shore({}, { docs, hearth: "home" }), await shore({}, { docs, hearth: "studio" })];
    for (const [name, s] of [["home", home], ["studio", studio]] as const) {
      await refused(s, `mine at ${name}`, "theirs");
    }
    studio.workingHandle.merge(home.workingHandle); studio.personalHandle.merge(home.personalHandle); await turns(12); await studio.rest();
    expect(studio.kept(X)).toEqual(["mine at home", "mine at studio"]);
    // The badge beside the page tells them apart by the same word, whoever typed; a draft with no hearth names its writer alone.
    const badge = (): string => studio.engine.$tw.wiki.renderText("text/plain", "text/vnd.tiddlywiki", BADGE, { variables: { currentTiddler: X } }).replace(/\s+/g, " ").trim();
    for (const title of studio.wiki.filterTiddlers(`[draft.of[${X}]]`)) studio.type(title, { modifier: "mara" });
    expect(badge()).toContain("waits, from ⋔mara at home, ⋔mara at studio. Open it");
    for (const title of studio.wiki.filterTiddlers(`[draft.of[${X}]]`)) studio.type(title, { "lar-conflict-hearth": undefined, modifier: undefined });
    expect(badge()).toMatch(/from ⋔.+ at home, ⋔.+ at studio\. Open it/);
    // A draft the house could not read as this page says why, right there.
    studio.type(studio.wiki.filterTiddlers(`[draft.of[${X}]]`)[0]!, { "lar-conflict-why": "the title inside names Another" });
    expect(badge()).toContain("(the house could not take it in: the title inside names Another)");
  });

  test("on two hearths of one face name each kept copy by that face's key, so its own drafts filter finds both", async () => {
    const KEY = "bf7c7adfb525", seed = await shore({ canon: [{ title: X, text: "old" }] });
    const docs = { canon: seed.export("canon"), working: seed.export("working"), personal: seed.export("personal") };
    const [home, studio] = [await shore({}, { docs, hearth: "home" }), await shore({}, { docs, hearth: "studio" })];
    for (const s of [home, studio]) { s.wiki.addTiddler({ title: "$:/status/UserName", text: KEY } as never); await refused(s, "the same words", "theirs"); }
    studio.workingHandle.merge(home.workingHandle); studio.personalHandle.merge(home.personalHandle); await turns(12); await studio.rest();
    const copies = studio.wiki.filterTiddlers(`[draft.of[${X}]]`);
    expect([copies.length, studio.wiki.filterTiddlers(`[draft.of[${X}]lar.draft.by[]]`), studio.wiki.filterTiddlers(`[draft.of[${X}]lar.draft.mine[]]`).length]).toEqual([2, [KEY, KEY], 2]);
  });

  test("where this one's saved edit meets a delete that never saw it keep the page gone and the words in one draft, on however many devices", async () => {
    const seed = await shore({ working: [{ title: X, text: "old" }] });
    seed.hold();
    const phone = { working: seed.export("working") };
    seed.type(X, "mine"); await seed.rest(); await seed.release();
    const docs = { working: seed.export("working") };
    const [a, b, late] = [await shore({}, { docs, hearth: "home" }), await shore({}, { docs, hearth: "studio" }), await shore({}, { docs, hearth: "attic" })];
    const gone = await shore({}, { docs: phone });
    await theirDelete(gone.working);
    for (const s of [a, b]) { s.workingHandle.merge(gone.workingHandle); await turns(12); await s.rest(); }
    expect([a.says(X), await a.composite.getLive(X), a.kept(X), a.alerts()]).toEqual([null, null, ["mine"], []]);
    const copies = (s: typeof a): string => s.engine.$tw.wiki.renderText("text/plain", "text/vnd.tiddlywiki", COPIES).replace(/\s+/g, " ").trim();
    expect([copies(a), copies(late)]).toEqual([`Kept copies⋔${X} (page deleted)`, ""]);
    b.workingHandle.merge(a.workingHandle); await turns(12); await b.rest();
    expect(b.kept(X)).toEqual(["mine"]);
    // The person closes the draft; a device that hears the delete last never stands it again.
    b.wiki.deleteTiddler(b.wiki.filterTiddlers(`[draft.of[${X}]]`)[0]!); await b.rest();
    late.workingHandle.merge(b.workingHandle); await turns(12); await late.rest();
    late.workingHandle.merge(gone.workingHandle); await turns(12); await late.rest();
    expect([late.says(X), late.kept(X)]).toEqual([null, []]);
  });

  test("a page made again with the same words and lost again comes back again, though the first draft was closed", async () => {
    const s = await shore({ working: [{ title: X, text: "todo" }] });
    for (const round of [1, 2]) {
      await s.peer("working", theirDelete, async () => { s.type(X, "done"); await s.rest(); });
      expect([round, s.says(X), s.kept(X)]).toEqual([round, null, ["done"]]);
      s.wiki.deleteTiddler(s.wiki.filterTiddlers(`[draft.of[${X}]]`)[0]!); await s.rest();
      s.lay({ title: X, text: "todo" }); await s.rest();
    }
  });

  test("where the store refuses this one, then another's lands, keep both: at its next answer, or in the layer that still answers", async () => {
    for (const answers of [true, false]) {
      const s = await shore({ working: [{ title: X, text: "old" }] });
      s.failures.family = new Error("disk full"); s.failures.in = workingBag;
      s.type(X, "mine"); await s.rest();
      if (answers) s.failures.family = null;
      await s.peer("working", put("theirs")); await s.rest();
      expect([answers, await standing(s), s.alerts().length]).toEqual([answers, ["mine", "theirs"], answers ? 0 : 1]);
      await s.stop();
    }
  });

  test("this page's next words build on its own last ones, never on what it has not heard", async () => {
    const s = await shore({ working: [{ title: X, text: "old", note: "n" }] });
    s.hold(); await s.peer("working", put("old", { note: "theirs" }));
    for (const text of ["one", "two"]) { s.type(X, text); await afterDispatch(); s.boundary.fire(); await turns(24); }
    await s.release();
    expect([s.says(X), s.fields(X)["note"], s.kept(X)]).toEqual(["two", "theirs", []]);
  });

  test("a draft opened on one device and saved on another replaces the page it finds there", async () => {
    for (const moved of [false, true]) {
      const a = await shore({ working: [{ title: X, text: "old" }] });
      const draft = await a.draftOf(X, "mine");
      if (moved) await a.peer("working", put("theirs"));
      const b = await shore({}, { instanceId: "device-b", docs: { working: a.export("working") } });
      b.save(draft); await b.rest();
      expect([moved, await standing(b), b.says(draft), b.held("working", draft)]).toEqual([moved, ["mine"], null, null]);
    }
  });

  test("a draft that still holds the page's older words, saved over a newer edit, replaces it on the page and in the store alike", async () => {
    for (const layer of ["canon", "working", "personal"] as const) {
      const s = await shore({ [layer]: [{ title: X, text: "old" }] });
      const draft = await s.draftOf(X, "old");
      s.type(X, "newer"); await s.rest();
      s.save(draft); await s.rest();
      expect([layer, s.says(X)]).toEqual([layer, (await s.composite.getLive(X))!.tiddler.text]);
      expect([layer, await standing(s)]).toEqual([layer, ["old"]]);
      await s.stop();
    }
  });

  test("one act over two pages that says of one only what it opened on: the words saved since stand, on the page and in its layer", async () => {
    const s = await shore({ working: [{ title: X, text: "old" }, { title: Y, text: "old" }] }), base = [...s.working.headsNow()!];
    s.type(X, "newer"); await s.rest();
    await s.adaptor.landWhole({ act: "save#1", bag: workingBag, base, puts: [{ title: X, text: "old" }, { title: Y, text: "mended" }], leaves: [] });
    await s.rest();
    expect([s.held("working", X), s.says(X), s.held("working", Y), s.says(Y)]).toEqual(["newer", "newer", "mended", "mended"]);
  });

  test.each([["still on their way", false], ["refused, and refused again", true]])("an act over a page whose typed words stand unsaved, %s: both stand, and a refusal still says so", async (_why, refused) => {
    const s = await shore({ working: [{ title: X, text: "base" }] }), base = [...s.working.headsNow()!];
    // The layer refuses these words alone, and takes the act's.
    if (refused) Object.assign(s.failures, { in: workingBag }), Object.defineProperty(s.failures, "family", { set: () => {}, get: () => s.says(X) === "waiting words" ? new Error("disk full") : null });
    s.type(X, "waiting words"); if (refused) await s.rest();
    await s.adaptor.landWhole({ act: "save#1", bag: workingBag, base, puts: [{ title: X, text: "from the page" }], leaves: [] });
    await s.rest();
    expect(await standing(s)).toEqual(["from the page", "waiting words"]);
    expect(s.alerts()).toEqual(refused ? [`unsaved/${X}`] : []);
  });

  test("words typed while a wave waits on the draft of a refused hand stand too: a wave takes only the words it settled", async () => {
    const s = await shore({ working: [{ title: X, text: "old" }] });
    s.failures.family = new Error("disk full"); s.failures.in = workingBag;
    s.type(X, "mine"); await s.rest();
    // The wave sets "mine" aside as a draft, and the draft's write waits.
    let kept = (): void => {};
    s.failures.hold = new Promise<void>((resolve) => { kept = resolve; });
    const theirs = s.peer("working", put("theirs"));
    await vi.waitFor(() => expect(s.sent().filter((write) => write.startsWith("working: Draft of"))).toHaveLength(1));
    s.type(X, "newest"); await afterDispatch();
    s.failures.hold = null; s.failures.family = null; kept();
    await theirs; await s.rest();
    expect(await standing(s)).toEqual(["mine", "newest", "theirs"]);
    expect(s.says(X)).toBe((await s.composite.getLive(X))!.tiddler.text);
  });

  test("words typed while a wave reads the stores, once an earlier hand had nothing to save, stand too", async () => {
    const s = await shore({ working: [{ title: X, text: "old" }] });
    // Another page's draft holds the one write in flight, so this page's hand waits its turn.
    let free = (): void => {};
    s.failures.hold = new Promise<void>((resolve) => { free = resolve; });
    s.lay({ title: "Draft of 'Z'", "draft.of": "Z", "draft.title": "Z", text: "z" });
    await vi.waitFor(() => expect(s.sent().filter((write) => write.startsWith("working: Draft of"))).toHaveLength(1));
    s.hold(); await s.peer("working", put("theirs"));
    s.type(X, "typed"); await afterDispatch(); s.type(X, "old"); await afterDispatch();
    // The wave reads the stores, lets the hand leave (it holds what the page began with), and reads again: words arrive there.
    const read = s.composite.resolveLayered.bind(s.composite);
    let reads = 0, typed = false;
    vi.spyOn(s.composite, "resolveLayered").mockImplementation(async (title) => {
      const answer = await read(title);
      if (title === X && ++reads > 2 && !typed) { typed = true; s.type(X, "newest"); }
      return answer;
    });
    const released = s.release();
    await vi.waitFor(() => expect(reads).toBeGreaterThan(1));
    s.failures.hold = null; free();
    await released; await s.rest();
    expect(typed).toBe(true);
    expect(await standing(s)).toEqual(["newest", "theirs"]);
  });
});
