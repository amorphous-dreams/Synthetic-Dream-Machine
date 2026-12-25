/**
 * PLUGIN UPDATES LOAD, THEN ARRIVE AS ALERTS, THE WAY AN ENGINE UPDATE DOES (operator ruling). The engine watch reads the
 * island's mounted plugins as `{id, sha256}` pairs beside the offering of the floor its recipe's entry names.
 * REDS:
 *   · a moved floor entry whose offering carries other bytes for a mounted plugin, a new plugin, or drops one raises one
 *     `$:/temp/lares/alert/plugin-waiting/<id>` alert each, tagged `$:/tags/Alert`, in the engine alert's own voice;
 *   · at boot, a plugin the recipe or the founding record names that the mount carries no more raises
 *     `plugin-left/<floor>/<id>`, once per plugin per floor: a reload on that floor says nothing more, a new floor speaks again.
 *   · a waiting floor that moves canon too raises no plugin alert: the canon offer's one alert speaks, and the watch rests the
 *     plugins that change as one untagged record for it to list.
 * CONTROLS: a mount equal to its floor stays quiet; a floor whose blobs rest short here raises nothing until they land;
 * a plugin only a recipe mounts stays quiet where no recipe names it; a repeat change puts once; a failed put retries.
 */
import { describe, test, expect, vi } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { BAG_IDS, LARES_LARARIUM_PLUGIN_URI, LARES_MEMETIC_WIKITEXT_PLUGIN_URI } from "@lararium/mesh/lar-uris";
import { ENGINE_CORE_ID, type LarBlobEntry, type LarDoc } from "@lararium/mesh/base-doc";
import { sha256HexBytesSync, utf8Bytes } from "@lararium/mesh/crypto";
import { FLOOR_MANIFEST_FORMAT, floorManifestBytes } from "@lararium/mesh/floor-manifest";
import { signFloorOffering } from "@lararium/mesh/floor-offering";
import { floorMountTitle } from "@lararium/mesh/floor-pin";
import { computeEngineCid } from "@lararium/mesh/genesis-doc";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import type { DocHandle } from "@lararium/mesh/automerge";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { startEngineWatch } from "../src/engine-watch.js";
import { PLUGIN_LEFT_ALERT_PREFIX, PLUGIN_WAITING_ALERT_PREFIX, PLUGINS_RIDING_CANON_PREFIX, mountedPluginsOf, pluginLeftAlertTitle, pluginLeftMarkTitle, pluginsLeft, pluginsWaiting } from "../src/plugin-watch.js";
import type { IslandContext } from "../src/island-context.js";

type Blob = LarBlobEntry & { bytes: Uint8Array };
const blob = (id: string, label: string, kind: string, mimeType = "application/json"): Blob => {
  const bytes = utf8Bytes(JSON.stringify({ label }));
  return { id, sha256: sha256HexBytesSync(bytes), mimeType, kind, bytes };
};
const CORE = blob(ENGINE_CORE_ID, "core", "engine", "application/javascript");
const GRAMMAR = blob(LARES_MEMETIC_WIKITEXT_PLUGIN_URI, "grammar-1", "grammar");
const HOUSE = blob(LARES_LARARIUM_PLUGIN_URI, "house-1", "lararium");
const HOUSE2 = blob(LARES_LARARIUM_PLUGIN_URI, "house-2", "lararium");
const BASE = blob("$:/plugins/lares/base", "base-1", "base");
const THEME = blob("$:/themes/tiddlywiki/vanilla", "theme-1", "plugin");
const GRAPH = blob("$:/plugins/flibbles/graph", "graph-1", "recipe-plugin");
const GRAPH2 = blob("$:/plugins/flibbles/graph", "graph-2", "recipe-plugin");
const RELINK = blob("$:/plugins/flibbles/relink", "relink-1", "recipe-plugin");

const provenance = { source: "https://example.test", commit: "0".repeat(40), path: "p.json", licence: "MIT" };
const SLUG = "test-wiki";
const TEMP_BAG = wikiSlotUri(SLUG, "temp"), WORKING_BAG = wikiSlotUri(SLUG, "working");

/** One floor: a signed offering over `entries` and the manifest that names it. */
async function floorOf(entries: readonly Blob[], canon = "b") {
  const offering = await signFloorOffering({ seed: new Uint8Array(32).fill(7), blobs: entries.map((b) => ({ id: b.id, sha256: b.sha256, provenance, ...(b.kind === "recipe-plugin" ? { kind: "recipe-plugin" as const } : {}) })) });
  const bytes = floorManifestBytes({ format: FLOOR_MANIFEST_FORMAT, engine: computeEngineCid(CORE.sha256), plugins: offering.cid, records: { lararium: canon.repeat(64) } });
  return { cid: sha256HexBytesSync(bytes), members: [{ cid: sha256HexBytesSync(bytes), bytes }, { cid: offering.cid, bytes: offering.bytes }, ...entries.map((b) => ({ cid: b.sha256, bytes: b.bytes }))] };
}

/** An island standing on `mount`: the founding record names `record`, the recipe's floor entry names `floor`. */
function island(args: { record: readonly Blob[]; floor: Awaited<ReturnType<typeof floorOf>>; mounted: readonly Blob[]; floorPlugins?: readonly string[]; working?: MemoryTiddlerStore }) {
  const store = new Map<string, Uint8Array>(args.floor.members.map((m) => [m.cid, m.bytes]));
  const tiddlers: Record<string, unknown> = {};
  const listeners = new Set<() => void>();
  const name = (cid: string) => { tiddlers[floorMountTitle(SLUG)] = storedLarRecord(floorMountTitle(SLUG), { text: "", cid }, "floor-mount"); };
  name(args.floor.cid);
  const handle = {
    doc: () => ({ blobs: Object.fromEntries([CORE, ...args.record].map((b) => [b.id, b])), tiddlers }),
    on: (_ev: string, fn: () => void) => { listeners.add(fn); },
    off: (_ev: string, fn: () => void) => { listeners.delete(fn); },
  } as unknown as DocHandle<LarDoc>;
  const composite = new CompositeStore();
  composite.addLayer({ bagId: TEMP_BAG, store: new MemoryTiddlerStore(TEMP_BAG), writable: true });
  // The working layer outlives a reload; the temp layer above starts empty each boot.
  composite.addLayer({ bagId: WORKING_BAG, store: args.working ?? new MemoryTiddlerStore(WORKING_BAG), writable: true });
  const ctx = {
    composite, handles: new Map([[BAG_IDS.floor, handle]]), engine: { sha256: CORE.sha256, version: "" },
    recipe: { wikiSlug: SLUG, ...(args.floorPlugins ? { floorPlugins: args.floorPlugins } : {}) },
    bootSet: { engineCid: CORE.sha256, pluginCids: args.mounted.map((b) => b.sha256) },
    resolveByCid: async (cid: string) => store.get(cid) ?? null,
  } as unknown as IslandContext;
  const change = () => { for (const fn of [...listeners]) fn(); };
  return {
    composite, ctx, store, change,
    /** The vessel moves this recipe's entry, as `publishFloorMounts` does; `rest` lands the floor's bytes first. */
    move: (floor: Awaited<ReturnType<typeof floorOf>>, rest = true) => { if (rest) for (const m of floor.members) store.set(m.cid, m.bytes); name(floor.cid); change(); },
    alerts: async (prefix: string) => (await composite.listVisible()).filter((t: string) => t.startsWith(prefix)).sort(),
  };
}

const quiet = () => new Promise((r) => setTimeout(r, 40));

describe("plugin-watch: the pure readings", () => {
  const pair = (b: Blob) => ({ id: b.id, sha256: b.sha256, ...(b.kind === "recipe-plugin" ? { optional: true } : {}) });
  test("mounted pairs name each CID by the first source carrying its bytes; a CID no source names drops out", () => {
    expect(mountedPluginsOf([HOUSE2.sha256, GRAPH.sha256, "f".repeat(64)], [pair(HOUSE2)], [pair(HOUSE), pair(GRAPH)]).map((p) => p.id)).toEqual([HOUSE.id, GRAPH.id]);
  });
  test("left: the recipe's names, then the record's boot set, absent from the mount; a record's recipe plugin no recipe names stays quiet", () => {
    expect(pluginsLeft({ mounted: [pair(HOUSE)], wanted: [GRAPH.id], record: [pair(HOUSE), pair(THEME), pair(RELINK)] }))
      .toEqual([{ id: GRAPH.id, namedBy: "recipe" }, { id: THEME.id, namedBy: "record" }]);
  });
  test("waiting: other bytes, new, leaving; an offered recipe plugin counts only where the recipe names it", () => {
    const got = pluginsWaiting({ mounted: [pair(HOUSE), pair(THEME), pair(GRAPH)], offered: [pair(HOUSE2), pair(BASE), pair(GRAPH2), pair(RELINK)], wanted: [GRAPH.id] });
    expect(got).toEqual([
      { id: HOUSE.id, sha256: HOUSE2.sha256, was: HOUSE.sha256 }, { id: BASE.id, sha256: BASE.sha256, was: null },
      { id: GRAPH.id, sha256: GRAPH2.sha256, was: GRAPH.sha256 }, { id: THEME.id, sha256: null, was: THEME.sha256 },
    ]);
  });
});

describe("plugin-watch: a plugin update loads, then arrives as an alert", () => {
  test("CONTROL: a mount equal to its floor stays quiet at boot and across change events", async () => {
    const set = [GRAMMAR, HOUSE, BASE, GRAPH];
    const i = island({ record: set, floor: await floorOf(set), mounted: set, floorPlugins: [GRAPH.id] });
    const stop = startEngineWatch(i.ctx);
    i.change();
    await quiet();
    expect(await i.alerts("$:/temp/lares/alert/")).toEqual([]);
    stop?.();
  });

  test("RED: a moved floor raises one plugin-waiting alert per changed, new and leaving plugin, tagged $:/tags/Alert", async () => {
    const set = [GRAMMAR, HOUSE, BASE, THEME, GRAPH];
    const i = island({ record: set, floor: await floorOf(set), mounted: set, floorPlugins: [GRAPH.id] });
    const stop = startEngineWatch(i.ctx);
    i.move(await floorOf([GRAMMAR, HOUSE2, BASE, GRAPH2, RELINK]));
    await vi.waitFor(async () => expect(await i.alerts(PLUGIN_WAITING_ALERT_PREFIX)).toEqual([GRAPH.id, HOUSE.id, THEME.id].map((id) => `${PLUGIN_WAITING_ALERT_PREFIX}${id}`).sort()));
    const house = (await i.composite.get(`${PLUGIN_WAITING_ALERT_PREFIX}${HOUSE.id}`))!.tiddler;
    expect(house["tags"]).toBe("$:/tags/Alert");
    expect(house["alert-kind"]).toBe("plugin-waiting");
    expect(house["waiting-sha256"]).toBe(HOUSE2.sha256);
    expect(house["mounted-sha256"]).toBe(HOUSE.sha256);
    expect(String(house["text"])).toBe(`A different ${HOUSE.id} waits: ${HOUSE2.sha256.slice(0, 12)} — reload to take it (running ${HOUSE.sha256.slice(0, 12)}).`);
    const theme = (await i.composite.get(`${PLUGIN_WAITING_ALERT_PREFIX}${THEME.id}`))!.tiddler;
    expect(String(theme["text"])).toMatch(/leaves at the next reload/);
    expect(String(theme["text"])).toMatch(/Everything written here stays/);
    // RELINK rides the waiting floor as a recipe plugin this wiki's recipe never names: no alert.
    expect(await i.composite.get(`${PLUGIN_WAITING_ALERT_PREFIX}${RELINK.id}`)).toBeNull();
    stop?.();
  });

  test("RED: a waiting floor that moves canon too raises no plugin alert; one untagged record lists the plugins that change", async () => {
    const set = [GRAMMAR, HOUSE, BASE, THEME];
    const i = island({ record: set, floor: await floorOf(set), mounted: set });
    const stop = startEngineWatch(i.ctx);
    const next = await floorOf([GRAMMAR, HOUSE2, BASE], "c");
    i.move(next);
    const riding = `${PLUGINS_RIDING_CANON_PREFIX}${next.cid}`;
    await vi.waitFor(async () => expect(await i.composite.get(riding)).not.toBeNull());
    const record = (await i.composite.get(riding))!.tiddler;
    expect(record["tags"]).toBeUndefined();
    expect(record["list"]).toBe(`${HOUSE.id} ${THEME.id}`);
    expect(String(record["text"])).toContain(`* A different ${HOUSE.id} waits`);
    expect(String(record["text"])).toContain(`* ${THEME.id} leaves at the next reload`);
    expect(await i.alerts(PLUGIN_WAITING_ALERT_PREFIX)).toEqual([]);
    stop?.();
  });

  test("RED: a plugin new on the waiting floor alerts as new; a repeat change puts nothing more", async () => {
    const set = [GRAMMAR, HOUSE, BASE];
    const i = island({ record: set, floor: await floorOf(set), mounted: set, floorPlugins: [GRAPH.id] });
    const stop = startEngineWatch(i.ctx);
    await vi.waitFor(async () => expect(await i.alerts(PLUGIN_LEFT_ALERT_PREFIX)).toHaveLength(1));
    const putSpy = vi.spyOn(i.composite, "put");
    i.move(await floorOf([...set, GRAPH]));
    await vi.waitFor(async () => expect(await i.composite.get(`${PLUGIN_WAITING_ALERT_PREFIX}${GRAPH.id}`)).not.toBeNull());
    expect(String((await i.composite.get(`${PLUGIN_WAITING_ALERT_PREFIX}${GRAPH.id}`))!.tiddler["text"])).toBe(`A new plugin waits: ${GRAPH.id} ${GRAPH.sha256.slice(0, 12)} — reload to take it.`);
    i.change(); i.change();
    await quiet();
    expect(putSpy.mock.calls.filter((call) => call[2]?.bag === TEMP_BAG)).toHaveLength(1);
    stop?.();
  });

  test("CONTROL: loaded, then offered: a floor whose blob rests short here raises nothing until its bytes land", async () => {
    const set = [GRAMMAR, HOUSE, BASE];
    const i = island({ record: set, floor: await floorOf(set), mounted: set });
    const stop = startEngineWatch(i.ctx);
    const next = await floorOf([GRAMMAR, HOUSE2, BASE]);
    for (const m of next.members) if (m.cid !== HOUSE2.sha256) i.store.set(m.cid, m.bytes);
    i.move(next, false);
    await quiet();
    expect(await i.alerts(PLUGIN_WAITING_ALERT_PREFIX)).toEqual([]);
    i.store.set(HOUSE2.sha256, HOUSE2.bytes);
    i.change();
    await vi.waitFor(async () => expect(await i.alerts(PLUGIN_WAITING_ALERT_PREFIX)).toEqual([`${PLUGIN_WAITING_ALERT_PREFIX}${HOUSE.id}`]));
    stop?.();
  });

  test("RED: at boot, a plugin the recipe or the founding record names that the mount carries no more raises plugin-left by name", async () => {
    const today = [GRAMMAR, HOUSE, BASE];
    const floor = await floorOf(today);
    const i = island({ record: [...today, THEME, GRAPH], floor, mounted: today, floorPlugins: [GRAPH.id] });
    const stop = startEngineWatch(i.ctx);
    await vi.waitFor(async () => expect(await i.alerts(PLUGIN_LEFT_ALERT_PREFIX)).toEqual([GRAPH.id, THEME.id].map((id) => pluginLeftAlertTitle(floor.cid, id)).sort()));
    const graph = (await i.composite.get(pluginLeftAlertTitle(floor.cid, GRAPH.id)))!.tiddler;
    expect(graph["tags"]).toBe("$:/tags/Alert");
    expect(graph["alert-kind"]).toBe("plugin-left");
    expect(String(graph["text"])).toContain(`This wiki loads without ${GRAPH.id}`);
    expect(String(graph["text"])).toContain("this wiki's recipe names it");
    expect(String((await i.composite.get(pluginLeftAlertTitle(floor.cid, THEME.id)))!.tiddler["text"])).toContain("the founding record names it");
    stop?.();
  });

  test("RED: plugin-left speaks once per plugin per floor: a reload on that floor raises nothing, and a new floor speaks again", async () => {
    const today = [GRAMMAR, HOUSE, BASE];
    const record = [...today, THEME], working = new MemoryTiddlerStore(WORKING_BAG);
    const floor = await floorOf(today);
    const first = island({ record, floor, mounted: today, working });
    const stopFirst = startEngineWatch(first.ctx);
    await vi.waitFor(async () => expect(await first.alerts(PLUGIN_LEFT_ALERT_PREFIX)).toEqual([pluginLeftAlertTitle(floor.cid, THEME.id)]));
    await vi.waitFor(async () => expect(await first.composite.get(pluginLeftMarkTitle(floor.cid, THEME.id))).not.toBeNull());
    stopFirst?.();
    // A reload: the temp layer starts empty (whatever a person deleted or left stays gone), the working layer carries on.
    const again = island({ record, floor, mounted: today, working });
    const stopAgain = startEngineWatch(again.ctx);
    again.change();
    await quiet();
    expect(await again.alerts(PLUGIN_LEFT_ALERT_PREFIX)).toEqual([]);
    stopAgain?.();
    // The house raises again and the theme stays out: another floor, so the page says it once more.
    const later = [GRAMMAR, HOUSE2, BASE];
    const next = await floorOf(later);
    const third = island({ record, floor: next, mounted: later, working });
    const stopThird = startEngineWatch(third.ctx);
    await vi.waitFor(async () => expect(await third.alerts(PLUGIN_LEFT_ALERT_PREFIX)).toEqual([pluginLeftAlertTitle(next.cid, THEME.id)]));
    stopThird?.();
  });

  test("a failed alert write rolls its guard back, warns, and the next change retries", async () => {
    const set = [GRAMMAR, HOUSE, BASE];
    const i = island({ record: set, floor: await floorOf(set), mounted: set });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const put = vi.spyOn(i.composite, "put").mockRejectedValueOnce(new Error("temp refused"));
    const stop = startEngineWatch(i.ctx);
    i.move(await floorOf([GRAMMAR, HOUSE2, BASE]));
    await vi.waitFor(() => expect(warn).toHaveBeenCalledTimes(1));
    expect(String(warn.mock.calls[0]?.[0])).toContain("FAILED to write the plugin-waiting alert");
    i.change();
    await vi.waitFor(async () => expect(await i.composite.get(`${PLUGIN_WAITING_ALERT_PREFIX}${HOUSE.id}`)).not.toBeNull());
    expect(put).toHaveBeenCalledTimes(2);
    warn.mockRestore();
    stop?.();
  });

  test("the cleanup ends the watch: a later move raises nothing", async () => {
    const set = [GRAMMAR, HOUSE, BASE];
    const i = island({ record: set, floor: await floorOf(set), mounted: set });
    const stop = startEngineWatch(i.ctx);
    await quiet();
    stop?.();
    i.move(await floorOf([GRAMMAR, HOUSE2, BASE]));
    await quiet();
    expect(await i.alerts(PLUGIN_WAITING_ALERT_PREFIX)).toEqual([]);
  });
});
