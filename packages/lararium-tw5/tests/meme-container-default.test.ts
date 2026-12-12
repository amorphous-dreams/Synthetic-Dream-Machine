import { describe, expect, test } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { makeMemeGetReactor, makeMemeListReactor, makeMemeProjectReactor, type MemeVerbOptions } from "../src/meme-verbs.js";
import { makeTiddlerDeleteReactor, makeTiddlerPutReactor } from "../src/tiddler-verbs.js";
import { placeMeme, wikiMemeSink } from "../src/place-meme.js";
import type { VerbContext } from "../src/verb-dispatcher.js";

const URI = "lar:///t/container-default";
const CURRENT_WIKI_BAG = "lar:///ha.ka.ba/lararium/config/current-wiki-bag";
const WORKING = wikiSlotUri("daemon", "working");
const BODY = `<<^ code=\`&#x0001;\` from=\`?\` to=\`${URI}\`>>\n` +
  `<<^ code=\`&#x0002;\`>>\n\n\`\`\`toml meta\nuri-path = "t/container-default"\n\`\`\`\n\n` +
  `<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>`;
const ctx = (bags: string[]): VerbContext => ({
  daemon: {} as CompositeStore,
  invocation: { requestId: "container-default" } as VerbContext["invocation"],
  cap: async (_access, bag) => { bags.push(bag); return { ok: true }; },
});

function rig() {
  const fields = new Map<string, Record<string, unknown>>();
  const wiki = {
    allTitles: () => [...fields.keys()],
    getTiddler: (title: string) => fields.has(title) ? { fields: fields.get(title) } : undefined,
    getTiddlerText: (title: string, fallback = "") => String(fields.get(title)?.["text"] ?? fallback),
    addTiddler: (record: Record<string, unknown>) => fields.set(String(record["title"]), record),
    deleteTiddler: (title: string) => { fields.delete(title); },
  };
  const composite = new CompositeStore();
  composite.addLayer({ bagId: DAEMON_BAG_ID, store: new MemoryTiddlerStore(DAEMON_BAG_ID), writable: true });
  composite.addLayer({ bagId: WORKING, store: new MemoryTiddlerStore(WORKING), writable: true });
  fields.set(CURRENT_WIKI_BAG, { title: CURRENT_WIKI_BAG, text: WORKING });
  const opts: MemeVerbOptions = { composite, tw5: { $tw: { wiki } } as unknown as MemeVerbOptions["tw5"] };
  return { opts, fields, composite };
}

/** One call of each content reactor with the given container args; answers the refusals and the caps asked. */
async function refusalsOf(container: Record<string, unknown>): Promise<{ refusals: Array<{ name: string; reason: unknown; message: string }>; caps: string[]; fields: number }> {
  const r = rig();
  const caps: string[] = [];
  const before = r.fields.size;
  const calls: Array<[ReturnType<typeof makeTiddlerPutReactor>, Record<string, unknown>]> = [
    [makeTiddlerPutReactor(r.opts), { title: URI, text: BODY }],
    [makeMemeGetReactor(r.opts), { uri: URI }],
    [makeMemeListReactor(r.opts), {}],
    [makeTiddlerDeleteReactor(r.opts), { title: URI }],
    [makeMemeProjectReactor(r.opts), { uri: URI, to: "md" }],
  ];
  const refusals: Array<{ name: string; reason: unknown; message: string }> = [];
  for (const [reactor, args] of calls) {
    try { await reactor({ ...args, ...container }, ctx(caps)); refusals.push({ name: "", reason: null, message: "(no refusal)" }); }
    catch (error) { const e = error as Error & { reason?: unknown }; refusals.push({ name: e.name, reason: e.reason, message: e.message }); }
  }
  return { refusals, caps, fields: r.fields.size - before };
}

describe("the container law at the daemon door: naming neither reads the daemon wiki", () => {
  test("a content verb naming neither recipe nor bag answers what the explicit recipe default answers: the same caps, the same outcome, never no-container", async () => {
    const neither = await refusalsOf({});
    const explicit = await refusalsOf({ recipe: "default" });
    expect(neither.refusals.map((r) => r.reason)).not.toContain("no-container");
    expect(neither.refusals).toEqual(explicit.refusals);
    expect(neither.caps).toEqual(explicit.caps);
    expect(neither.fields).toBe(explicit.fields);
  });

  test("a bag named alone reads as a layer of the default wiki: the same answers, caps and writes as recipe=default beside it", async () => {
    for (const bag of [WORKING, "lar:///ha.ka.ba/bags/elsewhere"]) {
      const alone = await refusalsOf({ bag, because: "custody" });
      const beside = await refusalsOf({ recipe: "default", bag, because: "custody" });
      expect(alone.refusals).toEqual(beside.refusals);
      expect(alone.caps).toEqual(beside.caps);
      expect(alone.fields).toBe(beside.fields);
    }
    const unstacked = await refusalsOf({ bag: "lar:///ha.ka.ba/bags/elsewhere", because: "custody" });
    expect(unstacked.refusals.filter((r) => r.reason === "wiki-layer-unstacked").length).toBeGreaterThan(0);
  });

  test("a bag beside a recipe that does not stack it refuses wiki-layer-unstacked, names the wikis that stack it, and moves nothing", async () => {
    const r = rig();
    const caps: string[] = [];
    const opts: MemeVerbOptions = { ...r.opts, recipesStacking: async () => ["lares-docs", "daemon"] };
    const put = makeTiddlerPutReactor(opts)({ title: URI, text: BODY, recipe: "default", bag: "lar:///ha.ka.ba/bags/elsewhere" }, ctx(caps));
    await expect(put).rejects.toMatchObject({ reason: "wiki-layer-unstacked", message: expect.stringContaining("recipe=lares-docs") });
    await expect(makeTiddlerDeleteReactor(opts)({ title: URI, recipe: "default", bag: "lar:///ha.ka.ba/bags/elsewhere" }, ctx(caps))).rejects.toMatchObject({ reason: "wiki-layer-unstacked" });
    await expect(makeMemeGetReactor(opts)({ uri: URI, recipe: "default", bag: "lar:///ha.ka.ba/bags/elsewhere" }, ctx(caps))).rejects.toMatchObject({ reason: "wiki-layer-unstacked" });
    expect(caps).toEqual([]);
    expect(r.fields.size).toBe(1);
  });

  test("A LIT SIBLING'S OWN LANE stands proven: a put naming the lane's bag (the call fills recipe=default beside it) lands on the lane's own store though the mount's composite never stacks it; another bag still refuses wiki-layer-unstacked", async () => {
    const r = rig();
    const LANE = "lar:///ha.ka.ba/bags/daemon-sibling-rel";
    const lane = new MemoryTiddlerStore(LANE);
    const opts: MemeVerbOptions = { ...r.opts, faceLane: { bag: LANE, store: lane } };
    await makeTiddlerPutReactor(opts)({ title: URI, text: BODY, recipe: "default", bag: LANE, because: "sibling-lane" }, ctx([]));
    expect(await lane.get(URI)).not.toBeNull();
    expect(r.composite.storeForBag(LANE)).toBeFalsy();
    await expect(makeTiddlerPutReactor(opts)({ title: URI, text: BODY, recipe: "default", bag: "lar:///ha.ka.ba/bags/elsewhere", because: "sibling-lane" }, ctx([])))
      .rejects.toMatchObject({ reason: "wiki-layer-unstacked" });
  });

  test("a bag beside a recipe that stacks it picks that layer, never one-of-doubled", async () => {
    const r = rig();
    const bags: string[] = [];
    await makeTiddlerPutReactor(r.opts)({ title: URI, text: BODY, recipe: "default", bag: WORKING, because: "custody" }, ctx(bags));
    expect(await r.composite.storeForBag(WORKING)!.get(URI)).not.toBeNull();
  });

  test("CONTROL: the daemon's own wiki answers to its explicit name", async () => {
    const explicit = rig();
    const bags: string[] = [];
    await placeMeme({ uri: URI, text: BODY }, wikiMemeSink(explicit.opts.tw5.$tw.wiki as never));
    expect(explicit.fields.has(URI)).toBe(true);
    expect(await explicit.composite.storeForBag(DAEMON_BAG_ID)!.listVisible()).toEqual([]);
    const read = await makeMemeGetReactor(explicit.opts)({ recipe: "default", uri: URI }, ctx(bags));
    expect(bags).toEqual([WORKING]);
    expect((read["meme"] as { text?: string } | null)?.text).toContain("container-default");
  });

  test("CONTROL: an explicit bag beside its recipe goes through unchanged", async () => {
    const r = rig();
    const bags: string[] = [];
    const receipt = await makeTiddlerPutReactor(r.opts)({ recipe: "default", bag: WORKING, because: "sibling-lane", title: URI, text: BODY }, ctx(bags));
    expect(receipt).toMatchObject({ decision: "put", bag: WORKING, layer: "working" });
    expect(bags).toEqual([WORKING]);
    expect((await r.composite.storeForBag(WORKING)!.get(URI))?.tiddler.title).toBe(URI);
  });
});
