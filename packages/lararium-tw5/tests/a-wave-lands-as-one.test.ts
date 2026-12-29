/**
 * A WAVE OF FILES ENTERS BY THE ONE ROAD: the INGEST verb decides its carriers over a held layer, and what they decide enters the wiki
 * once and leaves as one change of the layer's document. A real wiki, its real shore and real Automerge documents stand under each vector.
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { carrierHash } from "@lararium/mesh/crypto";
import { type Verb } from "@lararium/mesh/verb-tiddler";
import { makeActionReactorFor, makeTw5Deserializer } from "../src/action-handler.js";
import { heldWave, landsByStore, landsInLayer } from "../src/layer-landing.js";
import { seatShore } from "../src/island-recipe.js";
import { COVERED_WORDS_ALERT_PREFIX, islandSays } from "../src/record-port-projection.js";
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

  test("a LOAD takes the same road: its words enter the wiki, a waiting hand's other field stays, and any fields a carrier brings land", async () => {
    const s = await house({ working: [{ title: "Page 2", text: "stands", caption: "old" }] });
    const ctx = { daemon: s.composite, invocation: { requestId: "load", title: "load", action: "LOAD", args: {}, targets: [], batchMode: "best-effort", status: "pending", requestedBy: "test", requestedAt: "20261228000000000" }, cap: async () => ({ ok: true }) } as unknown as VerbContext;
    s.wiki.addTiddler(new s.Tiddler({ title: "Page 2", text: "stands", caption: "typed" }));
    await makeActionReactorFor("LOAD", { tw5: makeTw5Deserializer(s.engine), composite: s.composite })({
      "source-uri": "file:///folder", "to-bag": workingBag, "change-id": "load-change",
      carriers: [{ title: "Page 2", text: page("Page 2", "words 2", "caption: typed\ncolour: red\n"), ext: ".tid" }, { title: "New", text: page("New", "fresh"), ext: ".tid" }],
    }, ctx);
    await turns(4); await s.rest();
    expect(s.wiki.getTiddler("Page 2")!.fields).toMatchObject({ text: "words 2", caption: "typed", colour: "red" });
    expect((await s.working.get("Page 2"))!.tiddler).toMatchObject({ text: "words 2", caption: "typed", colour: "red" });
    expect(s.calls.some((call) => call.bag === workingBag && call.puts.length === 2)).toBe(true);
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
    const wave = heldWave(s.working, (change) => landsByStore(s.working, { act: "INGEST#wave", bag: workingBag, ...change }, origin));
    const put = (title: string, text: string) => wave.store.put({ tiddler: { title, text, caption: "old" } }, origin);
    await put("First", "file one"); await wave.land();
    for (const title of ["First", "Second"]) await s.working.put({ tiddler: { ...(await s.working.get(title))!.tiddler, caption: "typed" } }, { kind: "lares-verb", requestId: "hand" });
    await put("First", "file two"); await put("Second", "file two"); await wave.land();
    for (const title of ["First", "Second"]) expect((await s.working.get(title))!.tiddler).toMatchObject({ text: "file two", caption: "typed" });
  });

  test("words that land under a copy above say so on the alert rail: one alert a layer, a page leaving its list once the copy goes", async () => {
    const s = await house({ personal: [{ title: "Page 4", text: "cover" }, { title: "Page 2", text: "words 2" }, { title: "Two words", text: "mine" }] });
    await pour(s, { ...five, "Two words": page("Two words", "shared") });
    const alerts = (): string[] => s.wiki.filterTiddlers("[all[tiddlers]tag[$:/tags/Alert]field:alert-kind[covered-words]]");
    expect(alerts()).toEqual([COVERED_WORDS_ALERT_PREFIX + workingBag]);
    expect(islandSays(alerts()[0]!)).toBe(true);
    const listed = (): string[] => s.wiki.filterTiddlers(`[list[${alerts()[0]!}]sort[]]`);
    expect(listed(), "Page 2's copy says the very words that landed").toEqual(["Page 4", "Two words"]);
    const drawn = (): string => (s.wiki as unknown as { renderTiddler(type: string, title: string, options: object): string }).renderTiddler("text/plain", alerts()[0]!, { variables: { currentTiddler: alerts()[0]! } });
    expect(drawn()).toMatch(/under pages this wiki shows from a copy above.*Page 4.*Two words/s);
    await pour(s, { "Page 4": page("Page 4", "words again") });
    expect(listed(), "a later wave adds to the same list").toEqual(["Page 4", "Two words"]);
    await s.personal.remove("Page 4", { kind: "lares-verb", requestId: "let-go" }); await turns(4);
    expect(drawn()).not.toContain("Page 4");
    expect(drawn()).toContain("Two words");
  });

  test("a page a layer above covers leaves by the shore in the wave's one change: the wiki keeps the page above, whose next save stays in its own layer", async () => {
    const s = await house({ personal: [{ title: "Page 2", text: "above" }] });
    const began = s.working.headsNow!()!;
    const invocation = { requestId: "count", title: "ingest", action: "INGEST", args: {}, targets: [], batchMode: "best-effort", status: "pending", requestedBy: "test", requestedAt: "20261228000000000" } as unknown as Verb;
    const answer = await makeActionReactorFor("INGEST", { tw5: makeTw5Deserializer(s.engine), composite: s.composite })({
      "source-uri": "file:///folder", "to-bag": workingBag, "change-id": "count-change", carriers: Object.entries(five).map(([uri, text], i) => ({ uri, text, ext: ".tid", diskHash: `sha256:0${i}`, syncedHash: null })),
    }, { daemon: s.composite, invocation, cap: async () => ({ ok: true }) } as unknown as VerbContext);
    expect(answer).toMatchObject({ roads: { changes: 1, wiki: 4, beneath: 1, store: 0 } });
    await turns(4); await s.rest();
    expect(s.wiki.getTiddler("Page 2")!.fields["text"]).toBe("above");
    const beneath = (await s.working.get("Page 2"))!.tiddler["text"];
    expect(beneath).toBeTruthy();
    s.wiki.addTiddler({ title: "Page 2", text: "above, edited" });
    await turns(4); await s.rest();
    expect((await s.personal.get("Page 2"))!.tiddler["text"], "the save lands where the page rests").toBe("above, edited");
    expect((await s.working.get("Page 2"))!.tiddler["text"]).toBe(beneath);
    await landsInLayer(s.engine, s.composite, { act: "unknown-base", bag: workingBag, base: ["0".repeat(64)], puts: [{ tiddler: { title: "Page 2", text: "from elsewhere" } }], leaves: [], retracts: [] });
    expect((await s.working.get("Page 2"))!.tiddler["text"], "a beginning this layer never held still lands").toBe("from elsewhere");
    await landsInLayer(s.engine, s.composite, { act: "leaves-beneath", bag: workingBag, base: began, puts: [], leaves: ["Page 2"], retracts: ["Page 2"] });
    await turns(4); await s.rest();
    expect(s.wiki.getTiddler("Page 2")!.fields["text"]).toBe("above, edited");
  });

  describe("a file and its page both moved since they agreed", () => {
    const meme = (one: string, two: string | null, uri = "lar:///t.both.moved/page"): string => `<<^ code=\`&#x0001;\` from=\`?\` to=\`${uri}\`>>\n<<^ code=\`&#x0002;\`>>\n\n\`\`\`toml meta\nuri-path = "${uri.slice(7)}"\n\`\`\`\n\nroot\n\n<<~ ahu slot=\`#/one\`>>\n\n${one}\n\n<<~/ahu>>${two === null ? "" : `\n\n<<~ ahu slot=\`#/two\`>>\n\n${two}\n\n<<~/ahu>>`}\n\n<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;
    const uri = "lar:///t.both.moved/page", text = async (s: Shore, title: string) => { const held = await s.working.get(title); return held === null || held.meta?.deleted ? null : held.tiddler["text"]; };
    const lands = async (s: Shore, title: string, ext: string, body: string, base?: { hash: string; heads?: readonly string[] }) => {
      const invocation = { requestId: "both", title: "ingest", action: "INGEST", args: {}, targets: [], batchMode: "best-effort", status: "pending", requestedBy: "test", requestedAt: "20261228000000000" } as unknown as Verb;
      const { carriers } = await makeActionReactorFor("INGEST", { tw5: makeTw5Deserializer(s.engine), composite: s.composite })({
        "source-uri": "file:///folder", "to-bag": workingBag, "change-id": "both-change",
        carriers: [{ uri: title, text: body, ext, diskHash: carrierHash(body), syncedHash: base?.hash ?? null, ...(base?.heads ? { syncedHeads: base.heads } : {}) }],
      }, { daemon: s.composite, invocation, cap: async () => ({ ok: true }) } as unknown as VerbContext) as { carriers: Array<Record<string, unknown>> };
      await turns(4); await s.rest();
      return carriers[0]!;
    };
    /** The file lands, the two agree there, and a hand then edits the page. */
    const agreed = async (title: string, ext: string, body: string, edit: Record<string, string>, layers: Parameters<typeof shore>[0] = {}) => {
      const s = await house(layers), first = await lands(s, title, ext, body), heads = [...s.working.headsNow()!], at = edit["title"]!;
      s.wiki.addTiddler(new s.Tiddler(s.wiki.getTiddler(at)!, edit)); await turns(4); await s.rest();
      return { s, base: { hash: first["canonicalHash"] as string, heads } };
    };

    test("the file's section and the hand's section both stand", async () => {
      const { s, base } = await agreed(uri, ".mem", meme("one", "two"), { title: `${uri}#/two`, text: "typed" });
      expect(await lands(s, uri, ".mem", meme("from the file", "two"), base)).toMatchObject({ decision: "ingest", merged: true });
      expect([await text(s, `${uri}#/one`), await text(s, `${uri}#/two`)]).toEqual(["from the file", "typed"]);
      expect(s.wiki.getTiddler(`${uri}#/one`)!.fields["text"]).toBe("from the file");
    });

    test("a plain page keeps the field each side moved", async () => {
      const { s, base } = await agreed("Plain", ".tid", page("Plain", "words", "caption: old\n"), { title: "Plain", caption: "typed" });
      expect(await lands(s, "Plain", ".tid", page("Plain", "from the file", "caption: old\n"), base)).toMatchObject({ decision: "ingest", merged: true });
      expect((await s.working.get("Plain"))!.tiddler).toMatchObject({ text: "from the file", caption: "typed" });
    });

    test("a section the file cut leaves, and words typed into it since stand as a draft", async () => {
      const { s, base } = await agreed(uri, ".mem", meme("one", "two"), { title: `${uri}#/two`, text: "typed" });
      expect(await lands(s, uri, ".mem", meme("one", null), base)).toMatchObject({ decision: "ingest", merged: true });
      expect(await text(s, `${uri}#/two`)).toBeNull();
      expect(s.wiki.allTitles().map((title) => s.wiki.getTiddler(title)?.fields).filter((fields) => fields?.["draft.of"] === `${uri}#/two`).map((fields) => fields!["text"])).toEqual(["typed"]);
    });

    test("a section a lower layer still holds leaves under a mark: the typed words rest beneath it, no draft rises, and the answer says so", async () => {
      const slot = `${uri}#/two`, { s, base } = await agreed(uri, ".mem", meme("one", "two"), { title: slot, text: "typed" }, { canon: [{ title: slot, text: "canon's" }] });
      const { warnings } = await lands(s, uri, ".mem", meme("one", null), base);
      expect(warnings).toEqual([expect.stringContaining(`${slot}: the file cut this section`)]);
      expect([(await s.working.get(slot))!.meta?.deleted, (await s.working.get(slot))!.tiddler["text"], s.wiki.getTiddler(slot)]).toEqual([true, "typed", undefined]);
      expect(s.wiki.allTitles().filter((title) => title.startsWith("Draft of"))).toEqual([]);
    });

    test("CONTROL: a base that names no heads still waits for a person", async () => {
      const { s, base } = await agreed(uri, ".mem", meme("one", "two"), { title: `${uri}#/two`, text: "typed" });
      expect(await lands(s, uri, ".mem", meme("from the file", "two"), { hash: base.hash })).toMatchObject({ decision: "conflict", reason: "both-moved" });
      expect(await text(s, `${uri}#/one`)).toBe("one");
    });
  });
});
