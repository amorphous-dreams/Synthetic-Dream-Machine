import FORGE from "../plugins/lares-lararium-forge.json" with { type: "json" };
/**
 * plugin-skins — the grammar and the house ride two plugins, and the cut runs one way.
 *
 * The packed grammar (`plugins/lares-memetic-wikitext.json`) holds no house module and no grammar module of it requires one;
 * the packed house (`plugins/lares-lararium.json`) holds every house module and names the grammar as the plugin it depends on;
 * every packed module rides a skin the membership table classes (`plugin-build/skins.ts`), so a new module never drifts in
 * unsorted. A wiki booted with both skins resolves a route and the oracle widget; a wiki booted with the grammar alone still
 * parses a meme and holds no route.
 *
 * Meme: lar:///ha.ka.ba/memory/wave/three-skins-two-roads
 */

import { describe, test, expect, afterEach } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { LARES_DOC_URI, LARARIUM_DOC_URI, LARES_LARARIUM_PLUGIN_URI, LARES_MEMETIC_WIKITEXT_PLUGIN_URI } from "@lararium/mesh/lar-uris";
import { sha256HexSync } from "@lararium/mesh/crypto";
import { rootMetaFields } from "../src/root-meta.js";
import { HEARTH_WIKI_SLUG, recipeFloorStack } from "@lararium/mesh/wiki-recipe";
import { GRAMMAR_MODULES, LARARIUM_MODULES, grammarRequiresHouse } from "../plugin-build/skins.js";
import type { TW5Engine } from "../src/tw5-vm.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

type Packed = Record<string, Record<string, string>>;
const pluginAt = (stem: string): string => fileURLToPath(new URL(`../plugins/${stem}.json`, import.meta.url));
const envelopeOf = (stem: string): Record<string, string> => JSON.parse(readFileSync(pluginAt(stem), "utf8")) as Record<string, string>;
const packedOf = (stem: string): Packed => (JSON.parse(envelopeOf(stem)["text"]!) as { tiddlers: Packed }).tiddlers;
const modulesOf = (packed: Packed): string[] => Object.keys(packed).filter((t) => packed[t]!["type"] === "application/javascript" && !t.startsWith("$:/core/"));

const ROUTE = "lar:///ha.ka.ba/lararium/tw5/routes/get-meme";
const CAST_WIDGET = "lar:///ha.ka.ba/lararium/tw5/widgets/action-oracle-cast";

describe("two skins: the grammar and the house", () => {
  test("S1: the packed grammar holds no house module, and none of its modules requires one", () => {
    const packed = packedOf("lares-memetic-wikitext");
    const house = modulesOf(packed).filter((t) => LARARIUM_MODULES.includes(t));
    expect(house, "house modules still riding the grammar plugin").toEqual([]);
    const bundles = modulesOf(packed).map((title) => ({ title, text: packed[title]!["text"] ?? "" }));
    expect(grammarRequiresHouse(bundles), "a grammar module requires a house module").toEqual([]);
  });

  test("S2: the packed house holds every house module and depends on the grammar", () => {
    expect(existsSync(pluginAt("lares-lararium")), "plugins/lares-lararium.json stands — run: pnpm --filter @lararium/tw5 build:plugin").toBe(true);
    const envelope = envelopeOf("lares-lararium");
    expect(envelope["title"]).toBe(LARES_LARARIUM_PLUGIN_URI);
    expect(String(envelope["dependents"] ?? "").split(/\s+/), "the house names the grammar it depends on").toContain(LARES_MEMETIC_WIKITEXT_PLUGIN_URI);
    expect(Number(envelope["plugin-priority"]), "the house shadows load over the grammar's").toBeGreaterThan(Number(envelopeOf("lares-memetic-wikitext")["plugin-priority"]));
    const held = modulesOf(packedOf("lares-lararium")).sort();
    expect(held).toEqual([...LARARIUM_MODULES].sort());
    expect(envelope["lares-module-count"]).toBe(String(LARARIUM_MODULES.length));
  });

  test("S3: every packed module rides one classed skin", () => {
    const grammar = modulesOf(packedOf("lares-memetic-wikitext"));
    const house = existsSync(pluginAt("lares-lararium")) ? modulesOf(packedOf("lares-lararium")) : [];
    const unclassed = [...grammar, ...house].filter((t) => !GRAMMAR_MODULES.includes(t) && !LARARIUM_MODULES.includes(t));
    expect(unclassed, "modules no skin classes (plugin-build/skins.ts)").toEqual([]);
    expect(grammar.filter((t) => !GRAMMAR_MODULES.includes(t)), "grammar plugin holds a module classed elsewhere").toEqual([]);
    expect(house.filter((t) => !LARARIUM_MODULES.includes(t)), "house plugin holds a module classed elsewhere").toEqual([]);
  });
});

describe("a skin packs modules, and the carriers that window them rest in canon", () => {
  const CARRIER = "text/memetic-wikitext+tiddlywiki";
  const metaOf = (text: string, key: string): string => rootMetaFields(text)[key] as string;
  const canonAt = (rel: string): string => fileURLToPath(new URL(`../../../bags/lares/ha.ka.ba/lararium/tw5/${rel}`, import.meta.url));

  test("S4: no skin packs a heleuma carrier (a .tid structure or a .mem carrier, never mixed)", () => {
    for (const stem of ["lares-memetic-wikitext", "lares-lararium"]) {
      const carriers = Object.entries(packedOf(stem)).filter(([, t]) => t["type"] === CARRIER && ["ha", "ka", "ba"].includes(metaOf(t["text"] ?? "", "heleuma")));
      expect(carriers.map(([title]) => title), `${stem}: heleuma carriers packed in the skin`).toEqual([]);
    }
  });

  test("S4: each canon carrier windowing a house-skin module names that module's packed bytes", () => {
    const packed = packedOf("lares-lararium");
    for (const name of ["heleuma/relink", "heleuma/meme-fold"]) {
      const text = readFileSync(canonAt(`${name}.mem`), "utf8");
      const ref = metaOf(text, "module-ref");
      expect(metaOf(text, "uri-path"), `${name}: uri-path names its canon home`).toBe(`ha.ka.ba/lararium/tw5/${name}`);
      expect(packed[ref]?.["type"], `${name}: module-ref ${ref} names a module the house skin packs`).toBe("application/javascript");
      expect(text, `${name}: #/source windows the module by title`).toContain(`<$transclude $tiddler="${ref}"/>`);
      expect(metaOf(text, "source-sha256"), `${name}: source-sha256 names the packed module's bytes (cure: pnpm --filter @lararium/tw5 build:heleuma:commit)`).toBe(`sha256:${sha256HexSync(packed[ref]!["text"]!)}`);
    }
  });

  test("a plain recipe reads both skin carriers from lares; the herm also reads lararium", () => {
    const plain = recipeFloorStack({ wikiSlug: "plain" });
    const herm = recipeFloorStack({ wikiSlug: HEARTH_WIKI_SLUG });
    expect(plain).toContain(LARES_DOC_URI);
    expect(plain).not.toContain(LARARIUM_DOC_URI);
    expect(herm).toEqual(expect.arrayContaining([LARES_DOC_URI, LARARIUM_DOC_URI]));
    for (const name of ["heleuma/relink", "heleuma/meme-fold"]) {
      const text = readFileSync(canonAt(`${name}.mem`), "utf8");
      expect(metaOf(text, "title")).toBe(`lar:///ha.ka.ba/lararium/tw5/${name}`);
      expect(existsSync(fileURLToPath(new URL(`../../../bags/lararium/ha.ka.ba/lararium/tw5/${name}.mem`, import.meta.url)))).toBe(false);
    }
  });
});

describe.skipIf(wikiSkip)(`a wiki boots with the skins it loads${skipNote}`, () => {
  let engine: TW5Engine | undefined;
  afterEach(() => { engine?.dispose(); engine = undefined; });
  const modules = (e: TW5Engine) => (e.$tw as unknown as { modules: { titles: Record<string, unknown>; types: Record<string, Record<string, unknown>> } }).modules;

  test("S4: grammar and house booted together resolve a route and the oracle widget", async () => {
    engine = await bootTestWiki();
    const mods = modules(engine);
    expect(mods.titles[ROUTE], "the get-meme route module loads").toBeDefined();
    expect(Object.keys(mods.types["route"] ?? {}), "the route registers").toContain(ROUTE);
    expect(mods.titles[CAST_WIDGET], "the oracle widget module loads").toBeDefined();
    expect(Object.keys(mods.types["widget"] ?? {}).some((t) => t === CAST_WIDGET), "the oracle widget registers").toBe(true);
    expect(engine.wiki.isShadowTiddler(LARES_LARARIUM_PLUGIN_URI) || Boolean(engine.wiki.getTiddler(LARES_LARARIUM_PLUGIN_URI))).toBe(true);
  }, 120_000);

  test("S5: the grammar alone parses a meme and holds no route", async () => {
    engine = await bootTestWiki({ skins: "grammar" });
    const mods = modules(engine);
    expect(mods.titles["lar:///ha.ka.ba/lararium/tw5/parsers/memetic-parser"], "the parser loads").toBeDefined();
    expect(mods.titles[ROUTE], "no route loads without the house").toBeUndefined();
    expect(mods.titles[CAST_WIDGET], "no oracle widget loads without the house").toBeUndefined();
  }, 120_000);

  test("a plain wiki runs the module the lares floor's meme-fold carrier windows, through its house skin", async () => {
    const record = "lar:///test/plugin-skins/folded";
    engine = await bootTestWiki({ tiddlers: [{ title: record, type: "text/vnd.tiddlywiki", text: "a short record rides whole" }] });
    expect(modules(engine).titles["lar:///ha.ka.ba/lararium/tw5/filters/meme-fold"], "the skin defines the windowed module").toBeDefined();
    const folded = engine.wiki.filterTiddlers(`[[${record}]meme-fold[]]`).join("\n");
    expect(folded, "the operator answers a plain record as a carrier").toContain(record);
    expect(folded).toContain("a short record rides whole");
  });
});


describe.skipIf(wikiSkip)(`forge pass isolation${skipNote}`, () => {
  test("only the forge plugin registers talos and vulcan", async () => {
    for (const [extraPlugins, expected] of [[[], false], [[FORGE], true]] as const) {
      const engine = await bootTestWiki({ extraPlugins: [...extraPlugins] });
      const passes = (engine.$tw as unknown as { lares?: { kiloPasses?: Array<{name: string}> } }).lares?.kiloPasses ?? [];
      expect(passes.some(p => p.name === "talos")).toBe(expected);
      expect(passes.some(p => p.name === "vulcan")).toBe(expected);
    }
  }, 60000);
});
