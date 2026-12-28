/**
 * A WAVE OF FILES ENTERS BY THE ONE ROAD: the INGEST verb decides its carriers over a held layer, and what they decide enters the wiki
 * once and leaves as one change of the layer's document. A real wiki, its real shore and real Automerge documents stand under each vector.
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { type Verb } from "@lararium/mesh/verb-tiddler";
import { makeActionReactorFor, makeTw5Deserializer } from "../src/action-handler.js";
import { heldWave, landsByStore } from "../src/layer-landing.js";
import { seatShore } from "../src/island-recipe.js";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { shore, stopShores, turns, workingBag, type Shore } from "./wiki-shore-rig.js";

afterEach(stopShores);

const page = (title: string, text: string, more = ""): string => `title: ${title}\n${more}\n${text}`;
async function pour(s: Shore, files: Readonly<Record<string, string>>, during?: () => void) {
  const invocation = { requestId: "wave", title: "ingest", action: "INGEST", args: {}, targets: [], batchMode: "best-effort", status: "pending", requestedBy: "test", requestedAt: "20261228000000000" } as unknown as Verb;
  const ctx = { daemon: s.composite, invocation, cap: async () => ({ ok: true }) } as unknown as VerbContext;
  const answer = makeActionReactorFor("INGEST", { tw5: makeTw5Deserializer(s.engine), composite: s.composite })({
    "source-uri": "file:///folder", "to-bag": workingBag, "change-id": "wave-change",
    carriers: Object.entries(files).map(([uri, text], i) => ({ uri, text, ext: ".tid", diskHash: `sha256:0${i}`, syncedHash: null })),
  }, ctx);
  during?.();
  const { carriers } = await answer as { carriers: Array<Record<string, unknown>> };
  await turns(4); await s.rest();
  return carriers;
}
async function house(layers: Parameters<typeof shore>[0] = {}) {
  const s = await shore(layers);
  seatShore(s.engine, s.adaptor);
  return s;
}
const five = Object.fromEntries([1, 2, 3, 4, 5].map((n) => [`Page ${n}`, page(`Page ${n}`, `words ${n}`, "tags: a [[b c]]\n")]));

describe("a wave of files", () => {
  test("five files make one change, one write and one notice, and each answers the heads that hold it", async () => {
    const s = await house();
    const heard: string[][] = [];
    s.wiki.addEventListener("change", (moved) => { const pages = Object.keys(moved as object).filter((title) => title.startsWith("Page ")); if (pages.length > 0) heard.push(pages); });
    const before = s.changes(workingBag), entries = await pour(s, five);
    expect(entries.map((entry) => entry["decision"])).toEqual(Array(5).fill("ingest"));
    // The pages' one change, and the act's own entry in the layer's ledger.
    expect(s.changes(workingBag) - before).toBe(2);
    expect(s.calls.filter((call) => call.bag === workingBag).map((call) => call.puts.length)).toEqual([5]);
    expect(heard[0]).toHaveLength(5);
    for (const entry of entries) expect(s.working.holdsHeads(entry["heads"] as string[])).toBe(true);
    const landed = await s.working.get("Page 3");
    expect(landed).toMatchObject({ tiddler: { text: "words 3" }, meta: { changeId: "wave-change" } });
    expect(s.wiki.getTiddler("Page 3")!.fields["tags"]).toEqual(["a", "b c"]);
  });

  test("the same wave again writes nothing", async () => {
    const s = await house();
    await pour(s, five);
    const before = s.changes(workingBag), entries = await pour(s, five);
    expect(entries.map((entry) => entry["decision"])).toEqual(Array(5).fill("noop"));
    expect(s.changes(workingBag)).toBe(before);
  });

  test("a hand that types while the wave decides keeps its words, on another page and in another field of a landed one", async () => {
    const s = await house({ working: [{ title: "Page 2", text: "stands", caption: "old" }, { title: "Own", text: "old" }] });
    await pour(s, { ...five, "Page 2": page("Page 2", "words 2", "caption: old\n") }, () => {
      s.wiki.addTiddler(new s.Tiddler({ title: "Own", text: "typed" }));
      s.wiki.addTiddler(new s.Tiddler({ title: "Page 2", text: "stands", caption: "typed" }));
    });
    expect((await s.working.get("Own"))!.tiddler["text"]).toBe("typed");
    expect(s.wiki.getTiddler("Page 2")!.fields).toMatchObject({ text: "words 2", caption: "typed" });
    expect((await s.working.get("Page 2"))!.tiddler).toMatchObject({ text: "words 2", caption: "typed" });
  });

  test("a page another layer covers lands beneath it, and the wiki keeps showing the cover", async () => {
    const s = await house({ personal: [{ title: "Page 4", text: "cover" }] });
    await pour(s, five);
    expect((await s.working.get("Page 4"))!.tiddler["text"]).toBe("words 4");
    expect((await s.personal.get("Page 4"))!.tiddler["text"]).toBe("cover");
    expect(s.wiki.getTiddler("Page 4")!.fields["text"]).toBe("cover");
    expect((await s.working.get("Page 5"))!.tiddler["text"]).toBe("words 5");
  });

  test("a wave whose change the layer refuses leaves the wiki and the layer as they stood", async () => {
    const s = await house();
    s.failures.family = new Error("the layer refuses"); s.failures.in = workingBag;
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await expect(pour(s, five)).rejects.toThrow(/the layer refuses/);
    s.failures.family = null;
    await turns(4); await s.rest();
    expect(s.wiki.getTiddler("Page 1")).toBeUndefined();
    expect(await s.working.get("Page 1")).toBeNull();
  });

  test("a wave that lands in two changes keeps what a hand typed between them, on a page still to land and on one that lands twice", async () => {
    const s = await house({ working: [{ title: "First", text: "old", caption: "old" }, { title: "Second", text: "old", caption: "old" }] });
    const origin = { kind: "lares-verb", requestId: "wave" } as const;
    const wave = heldWave(s.working, (change) => landsByStore(s.working, { bag: workingBag, ...change }, origin));
    const put = (title: string, text: string) => wave.store.put({ tiddler: { title, text, caption: "old" } }, origin);
    await put("First", "file one"); await wave.land();
    for (const title of ["First", "Second"]) await s.working.put({ tiddler: { ...(await s.working.get(title))!.tiddler, caption: "typed" } }, { kind: "lares-verb", requestId: "hand" });
    await put("First", "file two"); await put("Second", "file two"); await wave.land();
    for (const title of ["First", "Second"]) expect((await s.working.get(title))!.tiddler).toMatchObject({ text: "file two", caption: "typed" });
  });
});
