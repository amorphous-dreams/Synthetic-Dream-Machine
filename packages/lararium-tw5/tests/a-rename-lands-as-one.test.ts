/**
 * A rename lands as one change: the moved record or family, every record whose links it rewrites and the forwarder at the old title
 * land together or not at all. A rename stopped before its change leaves the wiki as it stood, and the same ask sent again, over the
 * bytes that stop left, lands it whole and once.
 */
import { describe, expect, test, vi } from "vitest";
import { seatShore } from "../src/island-recipe.js";
import { makeTiddlerRenameReactor } from "../src/tiddler-verbs.js";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { landWhole, ManualBoundary, shoreRig, workingBag, type Rig, type RigOptions } from "./wiki-shore-rig.js";

const ROOT = "lar:///t/one/from", TO = "lar:///t/one/to";
const ctx = (): VerbContext => ({ daemon: {}, invocation: { requestId: "r1" }, cap: async () => ({ ok: true }) } as unknown as VerbContext);
const rename = (r: Rig, args: Record<string, unknown>) => makeTiddlerRenameReactor({ composite: r.composite, tw5: r.engine })({ recipe: "default", ...args }, ctx()) as Promise<Record<string, unknown>>;
const stand = async (docs?: RigOptions["docs"]) => {
  const boundary = new ManualBoundary();
  const r = await shoreRig({ boundary, ...(docs ? { docs } : {}) });
  seatShore(r.engine, r.adaptor);
  if (docs) { landWhole(r.adaptor, r.working); await r.adaptor.landingIdle(); }
  return { r, boundary };
};
const save = async (r: Rig, boundary: ManualBoundary, records: ReadonlyArray<Record<string, unknown>>): Promise<void> => {
  for (const record of records) r.wiki.addTiddler(new r.Tiddler(record));
  await r.adaptor.awaitWikiDispatch();
  await boundary.settle();
  await r.adaptor.landingIdle();
};
const FAMILY = [
  { title: ROOT, type: "text/memetic-wikitext+tiddlywiki", text: "words\n\n<<~ kahea ahu slot=`#/a`>>" },
  { title: `${ROOT}#/a`, type: "text/memetic-wikitext+tiddlywiki", text: "the slot" },
  { title: "One referrer", tags: `[[${ROOT}]]`, text: "tagged" },
  { title: "Another referrer", list: `[[${ROOT}]] Other`, text: "listed" },
];
const inStore = (r: Rig, title: string) => { const held = r.doc(workingBag).tiddlers[title]; return held === undefined || held.meta?.deleted ? undefined : held.tiddler as Record<string, unknown>; };
const whole = (r: Rig): void => {
  expect(inStore(r, ROOT), "the forwarder").toMatchObject({ "forward-to": TO });
  for (const title of [ROOT, TO, "One referrer"]) expect(inStore(r, title)?.["modified"], `${title} wears the date it moved`).toBeDefined();
  expect(inStore(r, `${TO}#/a`)?.["modified"], "a section carried along takes no date").toBeUndefined();
  expect(inStore(r, `${ROOT}#/a`), "the slot left its old title").toBeUndefined();
  expect(inStore(r, TO)?.["text"]).toContain("words");
  expect(inStore(r, `${TO}#/a`)).toMatchObject({ text: "the slot" });
  expect(String(inStore(r, "One referrer")?.["tags"])).toContain(TO);
  expect(String(inStore(r, "Another referrer")?.["list"])).toContain(TO);
};

describe("a rename lands as one change", () => {
  test("stopped before its change nothing moved; the same ask over what that stop left lands whole, as one change; asked once more it writes nothing", async () => {
    const one = await stand();
    await save(one.r, one.boundary, FAMILY);
    const before = one.r.doc(workingBag);
    one.r.failures.family = new Error("the process stopped here");
    await expect(rename(one.r, { title: ROOT, to: TO })).rejects.toThrow("the process stopped here");
    expect(one.r.doc(workingBag), "the store stands as it stood").toEqual(before);
    expect(one.r.wiki.getTiddler(TO), "the wiki too").toBeUndefined();
    expect(one.r.wiki.getTiddler(ROOT)?.fields["forward-to"]).toBeUndefined();
    const left = one.r.saved();
    await one.r.stop();

    const two = await stand(left);
    const changes = two.r.changes(workingBag);
    const out = await rename(two.r, { title: ROOT, to: TO });
    expect(out).toMatchObject({ decision: "renamed", forwarder: ROOT });
    expect([...(out["relinked"] as string[])].sort()).toEqual(["Another referrer", "One referrer"]);
    expect(two.r.changes(workingBag) - changes, "one change holds the whole move").toBe(1);
    whole(two.r);
    expect(two.r.wiki.getTiddler(`${TO}#/a`)?.fields["text"], "the next read sees it").toBe("the slot");
    expect(two.r.wiki.getTiddler(ROOT)?.fields["forward-to"]).toBe(TO);
    await two.boundary.settle();
    expect(two.r.changes(workingBag) - changes, "the shore sends nothing after it").toBe(1);
    const landed = two.r.saved();
    await two.r.stop();

    // THE PROCESS STOPS AFTER THE CHANGE, before any answer left: the same ask reads the landed rename and writes nothing.
    const three = await stand(landed);
    const settled = three.r.changes(workingBag);
    expect(await rename(three.r, { title: ROOT, to: TO })).toMatchObject({ decision: "renamed", forwarder: ROOT, already: true });
    expect(three.r.changes(workingBag)).toBe(settled);
    whole(three.r);
    await three.r.stop();
  });

  test("a rename another face left in a wiki others may share names nobody, and its votum sent again moves nothing, whatever the holder did since", async () => {
    const { r, boundary } = await stand();
    await save(r, boundary, [{ title: "Old name", text: "first" }]);
    const left = { title: "Old name", to: "New name", leftBy: "steward", leftKey: "123456789abc", leftId: "v1" };
    expect(await rename(r, left)).toMatchObject({ decision: "renamed" });
    expect(inStore(r, "Old name")).toMatchObject({ "forward-to": "New name" });
    expect(inStore(r, "Old name"), "no key joins the two faces").not.toHaveProperty("modifier");
    // The holder takes the old title back and lets the new one go.
    await save(r, boundary, [{ title: "Old name", text: "the holder's own words" }]);
    r.wiki.deleteTiddler("New name");
    await r.adaptor.awaitWikiDispatch();
    await boundary.settle();
    const settled = r.changes(workingBag);
    expect(await rename(r, left)).toMatchObject({ decision: "renamed", already: "votum:v1" });
    expect(r.changes(workingBag)).toBe(settled);
    expect(inStore(r, "Old name")).toMatchObject({ text: "the holder's own words" });
    expect(await rename(r, { ...left, leftId: "v2" }), "another votum moves it").toMatchObject({ decision: "renamed" });
    expect(inStore(r, "New name")).toMatchObject({ text: "the holder's own words" });
    await r.stop();
  });

  test("a hand still waiting on its save moves with the record, and no older save lands over the forwarder", async () => {
    const { r, boundary } = await stand();
    await save(r, boundary, [{ title: "Old name", text: "saved words" }]);
    r.wiki.addTiddler(new r.Tiddler({ ...r.wiki.getTiddler("Old name")!.fields, text: "the newest words" }));
    expect(await rename(r, { title: "Old name", to: "New name" })).toMatchObject({ decision: "renamed" });
    await boundary.settle();
    await r.adaptor.landingIdle();
    for (const read of [(t: string) => inStore(r, t), (t: string) => r.wiki.getTiddler(t)?.fields]) {
      expect(read("New name")).toMatchObject({ text: "the newest words" });
      expect(read("Old name")).toMatchObject({ "forward-to": "New name" });
    }
    await r.stop();
  });

  test("a hand that writes a referrer between the plan and its landing keeps its words, and the new link stands beside them", async () => {
    const { r, boundary } = await stand();
    await save(r, boundary, FAMILY);
    const resolveAll = r.composite.resolveAll.bind(r.composite);
    let wrote = false;
    vi.spyOn(r.composite, "resolveAll").mockImplementation(async (title) => {
      if (!wrote && title === `${ROOT}#/a`) { wrote = true; r.wiki.addTiddler(new r.Tiddler({ ...r.wiki.getTiddler("One referrer")!.fields, text: "a hand's newer words" })); }
      return resolveAll(title);
    });
    expect(await rename(r, { title: ROOT, to: TO })).toMatchObject({ decision: "renamed" });
    expect(wrote).toBe(true);
    whole(r);
    expect(inStore(r, "One referrer")?.["text"]).toBe("a hand's newer words");
    await r.stop();
  });

  test("another vessel's edit that lands while the rename crosses merges beside it, in the same record", async () => {
    const { r, boundary } = await stand();
    await save(r, boundary, FAMILY);
    const resolveAll = r.composite.resolveAll.bind(r.composite);
    let landed = false;
    vi.spyOn(r.composite, "resolveAll").mockImplementation(async (title) => {
      if (!landed) {
        landed = true;
        const { ...held } = inStore(r, "One referrer")!;
        await r.composite.storeForBag(workingBag)!.put({ tiddler: { ...held, text: "the laptop's newer words" } } as never, { kind: "crdt-remote", edgeIsland: "laptop" });
      }
      return resolveAll(title);
    });
    expect(await rename(r, { title: ROOT, to: TO })).toMatchObject({ decision: "renamed" });
    expect(landed).toBe(true);
    whole(r);
    expect(inStore(r, "One referrer")?.["text"]).toBe("the laptop's newer words");
    await boundary.settle();
    await r.adaptor.landingIdle();
    expect(r.wiki.getTiddler("One referrer")?.fields["text"], "the wiki too").toBe("the laptop's newer words");
    whole(r);
    await r.stop();
  });

  test("a dry rename lands nothing, and the rename that follows lands what it answered", async () => {
    const { r, boundary } = await stand();
    await save(r, boundary, FAMILY);
    const settled = r.changes(workingBag);
    // The preview and the move after it wear one date here, so their hashes compare.
    vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2026, 0, 5) });
    const dry = await rename(r, { title: ROOT, to: TO, dry: true });
    expect(dry).toMatchObject({ decision: "renamed", moves: { [ROOT]: TO, [`${ROOT}#/a`]: `${TO}#/a` } });
    expect(r.changes(workingBag)).toBe(settled);
    const live = await rename(r, { title: ROOT, to: TO });
    expect(live["relinked"]).toEqual(dry["relinked"]);
    expect(live["hash"]).toBe(dry["hash"]);
    vi.useRealTimers();
    await r.stop();
  });
});
