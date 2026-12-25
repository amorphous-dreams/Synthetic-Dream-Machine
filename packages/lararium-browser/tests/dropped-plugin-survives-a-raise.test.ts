/**
 * A DROPPED PLUGIN SURVIVES A RAISE. A browser whose founding record (or accepted floor) names a plugin returns to a house whose
 * floor offers that plugin no more: the floor a person takes from the seeding peer's offer (`browser-seed-follow`) mounts a set
 * without it. The seed alone mounts nothing; the take does, at the next boot.
 *
 * The road, without a browser: yesterday's floor offers a graph plugin the wiki's recipe names and a theme the founding record's
 * boot set names; today's floor drops both. The store holds both floors whole; a person wrote one record that leans on the graph.
 * REDS:
 *   · the page says in words which plugin left: one `$:/tags/Alert` tiddler per plugin, by its id, under the floor it mounts.
 * CONTROLS: the mount resolves (the page starts) on today's set, and names the recipe's missing plugin; the record a person
 * wrote stands unmoved; an accepted floor still decides over the newer seed, mounts both plugins, and raises no alert.
 */
import { describe, expect, test, vi } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { ENGINE_CORE_ID, type LarBlobEntry, type LarDoc } from "@lararium/mesh/base-doc";
import { sha256HexBytesSync, utf8Bytes } from "@lararium/mesh/crypto";
import { cutFloor, floorCutMembers, GENESIS_FLOOR_TIDDLER } from "@lararium/mesh/floor-manifest";
import { signFloorOffering } from "@lararium/mesh/floor-offering";
import { floorMountOf, recordFloorMount } from "@lararium/mesh/floor-pin";
import { computeEngineCid } from "@lararium/mesh/genesis-doc";
import { BAG_IDS, LARES_LARARIUM_PLUGIN_URI, LARES_MEMETIC_WIKITEXT_PLUGIN_URI } from "@lararium/mesh/lar-uris";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { resolveRecipePluginCids } from "@lararium/mesh/surface-recipe-door";
import { SHELF_FLOOR_PLUGINS, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import type { DocHandle } from "@lararium/mesh/automerge";
import { MemoryTiddlerStore, type IslandContext } from "@lararium/tw5";
import { startEngineWatch } from "../../lararium-tw5/src/engine-watch.js";
import { PLUGIN_LEFT_ALERT_PREFIX, pluginLeftAlertTitle } from "../../lararium-tw5/src/plugin-watch.js";
import { browserSeedFollow } from "../src/browser-seed-follow.js";

type Blob = LarBlobEntry & { bytes: Uint8Array };
const blob = (id: string, label: string, kind: string, mimeType = "application/json"): Blob => {
  const bytes = utf8Bytes(JSON.stringify({ label }));
  return { id, sha256: sha256HexBytesSync(bytes), mimeType, kind, bytes };
};
const CORE = blob(ENGINE_CORE_ID, "core", "engine", "application/javascript");
const GRAMMAR = blob(LARES_MEMETIC_WIKITEXT_PLUGIN_URI, "grammar", "grammar");
const HOUSE = blob(LARES_LARARIUM_PLUGIN_URI, "house", "lararium");
const BASE = blob("$:/plugins/lares/base", "base", "base");
const THEME = blob("$:/themes/tiddlywiki/vanilla", "theme", "plugin");
const GRAPH = blob("$:/plugins/flibbles/graph", "graph", "recipe-plugin");
const YESTERDAY = [GRAMMAR, HOUSE, BASE, THEME, GRAPH], TODAY = [GRAMMAR, HOUSE, BASE];

const SLUG = "user";
const TEMP = wikiSlotUri(SLUG, "temp"), WORKING = wikiSlotUri(SLUG, "working");
const WRITTEN = "My graph of the house";
const provenance = { source: "https://example.test", commit: "0".repeat(40), path: "p.json", licence: "MIT" };

/** One day's floor: its plugins as a signed offering, one house record beneath. */
async function floorOf(day: string, plugins: readonly Blob[]) {
  const offering = await signFloorOffering({ seed: new Uint8Array(32).fill(7), blobs: plugins.map((b) => ({ id: b.id, sha256: b.sha256, provenance, ...(b.kind === "recipe-plugin" ? { kind: "recipe-plugin" as const } : {}) })) });
  const cut = cutFloor({ engine: computeEngineCid(CORE.sha256), plugins: offering.cid, bags: { lararium: { "lar:///t/notes": { tiddler: { title: "lar:///t/notes", text: `notes ${day}` } } } } } as unknown as Parameters<typeof cutFloor>[0]);
  const { mount, envelopes } = floorCutMembers(cut);
  return { cid: cut.manifestCid, members: [...mount, ...envelopes, { cid: offering.cid, bytes: offering.bytes }], seed: { tiddlers: { [GENESIS_FLOOR_TIDDLER]: { tiddler: { cid: cut.manifestCid } } } } };
}

/** A page founded yesterday returns after the raise: both floors rest whole, and the founding record still names yesterday's set. */
async function returnVisit() {
  const yesterday = await floorOf("yesterday", YESTERDAY), today = await floorOf("today", TODAY);
  const store = new Map<string, Uint8Array>([CORE, ...YESTERDAY].map((b) => [b.sha256, b.bytes]));
  for (const m of [...yesterday.members, ...today.members]) store.set(m.cid, m.bytes);
  // The founding record: yesterday's blobs and yesterday's floor witness. It never moves.
  const record = { blobs: Object.fromEntries([CORE, ...YESTERDAY].map((b) => [b.id, b])), tiddlers: { [GENESIS_FLOOR_TIDDLER]: storedLarRecord(GENESIS_FLOOR_TIDDLER, { cid: yesterday.cid }, "test") } } as unknown as LarDoc;
  const listeners = new Set<() => void>();
  const handle = {
    doc: () => record, change: (fn: (draft: LarDoc) => void) => { fn(record); for (const l of [...listeners]) l(); },
    on: (_ev: string, fn: () => void) => { listeners.add(fn); }, off: (_ev: string, fn: () => void) => { listeners.delete(fn); },
  };
  const recipe = { wikiSlug: SLUG, floorPlugins: [GRAPH.id] };
  /** The vessel's mount of one floor: the entry it writes, the plugin set it resolves, then the island's watch over that set. */
  const mount = async (floorCid: string) => {
    await recordFloorMount(handle, SLUG, floorCid);
    const verdict = await resolveRecipePluginCids(recipe, { islandBlobs: record.blobs, lookup: () => undefined, readBytes: (cid) => store.get(cid) ?? null, floorCid });
    if (!verdict.ok) throw new Error(verdict.error);
    const composite = new CompositeStore();
    composite.addLayer({ bagId: TEMP, store: new MemoryTiddlerStore(TEMP), writable: true });
    composite.addLayer({ bagId: WORKING, store: new MemoryTiddlerStore(WORKING), writable: true });
    await composite.put({ tiddler: { title: WRITTEN, text: "<$graph/> every room I walked" } }, { kind: "lares-verb", requestId: "a-person-wrote" }, { bag: WORKING });
    const ctx = {
      composite, handles: new Map([[BAG_IDS.floor, handle as unknown as DocHandle<LarDoc>]]), engine: { sha256: CORE.sha256, version: "" }, recipe,
      bootSet: { engineCid: CORE.sha256, pluginCids: verdict.pluginCids }, resolveByCid: async (cid: string) => store.get(cid) ?? null,
    } as unknown as IslandContext;
    const stop = startEngineWatch(ctx);
    const left = async () => (await composite.listVisible()).filter((t) => t.startsWith(PLUGIN_LEFT_ALERT_PREFIX)).sort();
    return { verdict, composite, left, stop };
  };
  /** The boot after a person took today's floor from the offer: the follow reads that take, and `over` mounts it. */
  const tookToday = () => {
    const follow = browserSeedFollow(today.seed, () => {});
    follow.took({ floor: today.cid, core: null, engine: null, left: yesterday.cid, prior: null });
    follow.stands(yesterday.cid);
    return follow;
  };
  return { yesterday, today, record, mount, tookToday };
}

describe("a dropped plugin survives a raise", () => {
  test("CONTROL: the boot after a take mounts today's floor and resolves without the dropped plugins, naming the one its recipe asks for", async () => {
    const v = await returnVisit();
    const follow = v.tookToday();
    const page = await v.mount(follow.over(null) ?? v.yesterday.cid);
    expect(floorMountOf(v.record, SLUG)).toBe(v.today.cid);
    expect(page.verdict.floor).toEqual({ source: "floor", manifest: v.today.cid });
    expect([...page.verdict.pluginCids].sort()).toEqual(TODAY.map((b) => b.sha256).sort());
    // The recipe's graph and the shelf set every wiki takes: today's floor offers none of them, and the verdict names each.
    expect([...page.verdict.missingFloorPlugins].sort()).toEqual([...new Set([GRAPH.id, ...SHELF_FLOOR_PLUGINS])].sort());
    page.stop?.();
  });

  test("RED: the page says in words which plugin left, one $:/tags/Alert tiddler per plugin, and what a person wrote stays", async () => {
    const v = await returnVisit();
    const follow = v.tookToday();
    const page = await v.mount(follow.over(null) ?? v.yesterday.cid);
    await vi.waitFor(async () => expect(await page.left()).toEqual([GRAPH.id, THEME.id].map((id) => pluginLeftAlertTitle(v.today.cid, id)).sort()));
    for (const b of [GRAPH, THEME]) {
      const alert = (await page.composite.get(pluginLeftAlertTitle(v.today.cid, b.id)))!.tiddler;
      expect(alert["tags"]).toBe("$:/tags/Alert");
      expect(String(alert["text"])).toContain(`This wiki loads without ${b.id}`);
      expect(String(alert["text"])).toContain("Everything written here stays");
    }
    expect((await page.composite.get(WRITTEN))?.tiddler.text).toBe("<$graph/> every room I walked");
    page.stop?.();
  });

  test("CONTROL: an accepted floor still decides over the newer seed: it mounts both plugins and the page raises no alert", async () => {
    const v = await returnVisit();
    const follow = browserSeedFollow(v.today.seed, () => {});
    follow.stands(v.yesterday.cid);
    const accepted = v.yesterday.cid;
    expect(follow.over(accepted)).toBe(accepted);
    const page = await v.mount(follow.over(accepted)!);
    expect(page.verdict.floor).toEqual({ source: "floor", manifest: accepted });
    expect(page.verdict.pluginCids).toEqual(expect.arrayContaining([GRAPH.sha256, THEME.sha256]));
    // The accepted floor offers the graph; the rest of the shelf set this fixture's floor never offered stays named.
    expect(page.verdict.missingFloorPlugins).toEqual(SHELF_FLOOR_PLUGINS.filter((id) => id !== GRAPH.id));
    await new Promise((r) => setTimeout(r, 40));
    expect(await page.left()).toEqual([]);
    expect((await page.composite.get(WRITTEN))?.tiddler.text).toBe("<$graph/> every room I walked");
    page.stop?.();
  });
});
