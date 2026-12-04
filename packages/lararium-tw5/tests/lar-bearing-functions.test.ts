/**
 * lar-bearing-functions — the compass reads from the title: `lar.bearing`, `lar.ha`, `lar.ka` and `lar.ba` stand as global
 * TiddlyWiki functions in the house's filters carrier, so no record stores a ha/ka/ba field and every filter the door runs
 * facets an act by its heading, angle or dynamic (operator, 2026-12-04, TRUED on lar:///ha.ka.ba/kahua/memory/work/affords-surface).
 *
 * Meme: lar:///ha.ka.ba/lares/api/filters
 */
import { describe, test, expect } from "vitest";
import { readFileSync } from "node:fs";
import { carrierFiles } from "../src/carrier-files.js";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { bagUri } from "@lararium/mesh/lar-uris";
import { ORACLE_BAG } from "@lararium/mesh/wiki-recipe";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { makeWikiFilterReactor, type TiddlerVerbOptions } from "../src/tiddler-verbs.js";
import { HOUSE_FILTERS_TITLE, HOUSE_FILTERS_FLOOR, HOUSE_FUNCTION_NAMES, houseBlocksOf } from "../src/house-filters.js";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { bootTestWiki } from "./test-wiki.js";

const DAEMON = bagUri("daemon");
const WORKING_POINTER = "lar:///ha.ka.ba/lararium/config/current-wiki-bag";
const COMPASS = ["lar.bearing", "lar.ha", "lar.ka", "lar.ba"];

const repo = new URL("../../..", import.meta.url).pathname;
const listed = carrierFiles(repo).find((f) => f.endsWith("api/filters.mem"))!;
const CARRIER_TEXT = readFileSync(listed.startsWith("/") ? listed : `${repo}${listed}`, "utf8");

const ctx = (): VerbContext => ({ daemon: {} as CompositeStore, invocation: { requestId: "r1" } as VerbContext["invocation"], cap: async () => ({ ok: true }) });
const row = (title: string): Record<string, string> => ({ title, type: "text/vnd.tiddlywiki", text: title, "$origin-bag": ORACLE_BAG });

async function rig() {
  const engine = await bootTestWiki({ tiddlers: [{ title: WORKING_POINTER, text: DAEMON }, row("lar:///engine.record.reads"), row("lar:///engine.law.indexes"), row("lar:///face.draft.reads"), row("lar:///ha.ka.ba/lares/api/pono/weave")] });
  const composite = new CompositeStore();
  const oracle = new MemoryTiddlerStore(ORACLE_BAG);
  await oracle.put({ tiddler: { title: HOUSE_FILTERS_TITLE, text: CARRIER_TEXT, type: "text/vnd.tiddlywiki" } }, { kind: "boot" } as never);
  composite.addLayer({ bagId: ORACLE_BAG, store: oracle, writable: false });
  composite.addLayer({ bagId: DAEMON, store: new MemoryTiddlerStore(DAEMON), writable: true });
  const opts: TiddlerVerbOptions = { composite, tw5: engine };
  return async (f: string): Promise<string[]> => (await makeWikiFilterReactor(opts)({ recipe: "default", filter: f }, ctx()))["titles"] as string[];
}

describe("the compass functions read the bearing from the title", () => {
  test("the carrier defines each compass function, welded to the floor, and wears $:/tags/Global", () => {
    const carrier = houseBlocksOf(CARRIER_TEXT);
    const floor = houseBlocksOf(HOUSE_FILTERS_FLOOR);
    for (const name of COMPASS) {
      expect(HOUSE_FUNCTION_NAMES).toContain(name);
      expect(carrier.get(name), `${name} parses from the carrier`).toBeDefined();
      expect(floor.get(name)).toBe(carrier.get(name));
    }
    expect(CARRIER_TEXT).toMatch(/^tags\s*=.*"\$:\/tags\/Global"/m);
  });

  test("a bare bearing, a home-bearing path and a slot each yield their three terms; a title outside lar: yields none", async () => {
    const filter = await rig();
    expect(await filter("[[lar:///engine.record.reads]lar.bearing[]]")).toEqual(["engine.record.reads"]);
    expect(await filter("[[lar:///engine.record.reads]lar.ha[]]")).toEqual(["engine"]);
    expect(await filter("[[lar:///engine.record.reads]lar.ka[]]")).toEqual(["record"]);
    expect(await filter("[[lar:///engine.record.reads]lar.ba[]]")).toEqual(["reads"]);
    expect(await filter("[[lar:///ha.ka.ba/lares/api/pono/weave]lar.bearing[]]")).toEqual(["ha.ka.ba"]);
    expect(await filter("[[lar:///engine.record.reads#/takes]lar.bearing[]]")).toEqual(["engine.record.reads"]);
    expect(await filter("[[$:/StoryList]lar.bearing[]]")).toEqual([]);
    expect(await filter("[[lar:///two.terms]lar.bearing[]]")).toEqual([]);
  });

  test("a facet filters titles by heading, angle or dynamic, one title at a time", async () => {
    const filter = await rig();
    expect(await filter("[prefix[lar:///]!prefix[lar:///ha.ka.ba/]sort[]] :filter[lar.ha[]match[engine]]")).toEqual(["lar:///engine.law.indexes", "lar:///engine.record.reads"]);
    expect(await filter("[prefix[lar:///]sort[]] :filter[lar.ba[]match[reads]]")).toEqual(["lar:///engine.record.reads", "lar:///face.draft.reads"]);
    expect(await filter("[prefix[lar:///]sort[]] :filter[lar.bearing[]match[face.draft.reads]]")).toEqual(["lar:///face.draft.reads"]);
  });
});
