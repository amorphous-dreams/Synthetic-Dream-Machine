/**
 * lar-bearing-functions — the compass reads from the title: `lar.bearing`, `lar.ha`, `lar.ka` and `lar.ba` stand as global
 * TiddlyWiki functions in the house's filters carrier, so no record stores a ha/ka/ba field and every filter the door runs
 * facets an act by its heading, angle or dynamic (operator, 2026-12-04, TRUED on lar:///ha.ka.ba/memory/work/affords-surface).
 *
 * Meme: lar:///ha.ka.ba/lares/api/filters
 */
import { describe, test, expect } from "vitest";
import { readFileSync } from "node:fs";
import { carrierFiles } from "../src/carrier-files.js";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { bagUri } from "@lararium/mesh/lar-uris";
import { FLOOR_BAG } from "@lararium/mesh/wiki-recipe";
import { readQualifiedLar } from "@lararium/mesh/realm-prefix";
import { wikiTitle } from "@lararium/mesh/wiki-title";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { makeWikiFilterReactor, type TiddlerVerbOptions } from "../src/tiddler-verbs.js";
import { HOUSE_FILTERS_TITLE, HOUSE_FILTERS_FLOOR, HOUSE_FUNCTION_NAMES, houseBlocksOf } from "../src/house-filters.js";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { bootTestWiki } from "./test-wiki.js";
import { ADDRESSES, PLAIN } from "../../lararium-mesh/tests/address-doors.js";

const DAEMON = bagUri("daemon");
const WORKING_POINTER = "lar:///ha.ka.ba/lararium/config/current-wiki-bag";
const COMPASS = ["lar.bearing", "lar.ha", "lar.ka", "lar.ba", "lar", "lar.form.rules", "lar.form", "lar.root.shape", "lar.address.at", "lar.address.rules", "lar.address"];

const repo = new URL("../../..", import.meta.url).pathname;
const listed = carrierFiles(repo).find((f) => f.endsWith("api/filters.mem"))!;
const CARRIER_TEXT = readFileSync(listed.startsWith("/") ? listed : `${repo}${listed}`, "utf8");

const ctx = (): VerbContext => ({ daemon: {} as CompositeStore, invocation: { requestId: "r1" } as VerbContext["invocation"], cap: async () => ({ ok: true }) });
const entry = (title: string): Record<string, string> => ({ title, type: "text/vnd.tiddlywiki", text: title, "$origin-bag": FLOOR_BAG });

async function rig() {
  const engine = await bootTestWiki({ tiddlers: [{ title: WORKING_POINTER, text: DAEMON }, entry("lar:///engine.record.reads"), entry("lar:///engine.law.indexes"), entry("lar:///face.draft.reads"), entry("lar:///ha.ka.ba/lares/api/pono/weave")] });
  const composite = new CompositeStore();
  const oracle = new MemoryTiddlerStore(FLOOR_BAG);
  await oracle.put({ tiddler: { title: HOUSE_FILTERS_TITLE, text: CARRIER_TEXT, type: "text/vnd.tiddlywiki" } }, { kind: "boot" } as never);
  composite.addLayer({ bagId: FLOOR_BAG, store: oracle, writable: false });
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

describe("the address prints and reads itself", () => {
  test("each word takes one form, and the parser agrees which words stand as addresses", async () => {
    const filter = await rig();
    for (const [word, form] of [
      ["lar:///ha.ka.ba/notes", "Local"], ["lar:///", "Local"], ["lar://forge/ha.ka.ba/x", "Wiki"], ["lar://forge/", "Wiki"], ["lar://kahu@forge/ha.ka.ba/x", "Wiki"],
      ["elyncia:lar:///ha.ka.ba/x", "Realm"], ["lar://forge/#Room%204", "Title"], ["lar://mara:operator@crossroads/operator.weighs.deps", "Session"],
      ["Room 4", "Plain"], ["$:/config/x", "Plain"], ["see lar://forge/x", "Plain"],
    ] as const) {
      expect(await filter(`[[${word}]lar.form[]]`), word).toEqual([form]);
      expect(readQualifiedLar(word).ok, word).toBe(form !== "Plain");
    }
  });

  test("a title spoken from another wiki reads as the house spells it, whatever the title holds; a blank wiki leaves it as it stands", async () => {
    const filter = await rig();
    for (const title of ["lar:///ha.ka.ba/notes", "lar:///ha.ka.ba/notes#/slot", "lar:///ha.ka.ba", "lar:///config/two-term", "lar:///ha.ka/x", "lar:///a.b.c.d", "lar:///Notes/x", "lar:///a--b/x", "lar:///..a/x", "lar:///a..b/x", "lar:///a.b..c/x", "lar:///a.b.c@sha256:00",
      "Room 4", "$:/config/x", "a/b?c", "50% `x` (it's) 🜂!*", "a#b", "lar://forge/ha.ka.ba/x", "elyncia:lar:///ha.ka.ba/x"]) {
      expect(await filter(`"${title}" +[lar.address[notes]]`), title).toEqual([wikiTitle("notes", title)]);
      expect(await filter(`"${title}" +[lar.address[]]`), title).toEqual([title]);
      // A wiki named by its whole address (it ends in `/`) answers alike, its realm leading where one stands.
      expect(await filter(`"${title}" +[lar.address[lar://notes/]]`), title).toEqual([wikiTitle("notes", title)]);
      expect(await filter(`"${title}" +[lar.address[elyncia:lar:///]]`), title).toEqual([wikiTitle("notes", title).replace("lar://notes/", "elyncia:lar:///")]);
    }
  });

  test("`lar` fills the blanks, each part leaving with its own mark, and the parser reads what it prints", async () => {
    const filter = await rig();
    for (const [call, word] of [
      ["", "lar:///"], [",,[forge]", "lar://forge/"], [",,,[ha.ka.ba],[notes]", "lar:///ha.ka.ba/notes"], ["[elyncia],,,[ha.ka.ba],[notes]", "elyncia:lar:///ha.ka.ba/notes"],
      ["[elyncia],[kahu],[forge],[breach.watch.fires],[a/b/c],[/slot]", "elyncia:lar://kahu@forge/breach.watch.fires/a/b/c#/slot"],
    ] as const) {
      expect(await filter(`[function[lar]${call === "" ? "" : `,${call.startsWith(",") ? `[]${call.replace(/,(?=,)/g, ",[]")}` : call.replace(/,(?=,)/g, ",[]")}`}]`), word).toEqual([word]);
      expect(readQualifiedLar(word).ok, word).toBe(true);
    }
  });
});

test("wikitext reads the shared address table: each word takes the form its place names, and a plain title takes none", async () => {
  const filter = await rig();
  for (const { word, place } of ADDRESSES) expect(await filter(`[[${word}]lar.form[]]`), word).toEqual([place.realm !== null ? "Realm" : place.who !== null || place.wiki !== null ? "Wiki" : "Local"]);
  for (const word of PLAIN) expect(await filter(`[[${word}]lar.form[]]`), word).toEqual(["Plain"]);
});
