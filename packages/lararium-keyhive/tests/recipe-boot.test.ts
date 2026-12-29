/**
 * recipe-boot — A NAMED WIKI'S ENGINE BOOTS ON THE SET THE VESSEL'S RESOLVER ANSWERS FOR ITS RECIPE (`bootForRecipe`), the set a
 * mount of that wiki loads, and on nothing the daemon island holds for itself.
 *
 *   B1  RED: each engine registers the passes its own set carries (the forge: kairos, talos, vulcan), and the daemon's own set reaches neither
 *   B2  RED: a recipe whose plugins refuse is named aloud, and its engine boots on the set its name alone earns
 */
import { describe, expect, test, vi } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import type { RecipePlugins } from "@lararium/mesh/capability-record";
import { bootForRecipe } from "../src/face-engine-source.js";
import { CORE_PATH } from "../../lararium-tw5/tests/test-wiki.js";

const plugin = (stem: string): Uint8Array => new Uint8Array(readFileSync(fileURLToPath(new URL(`../../lararium-tw5/plugins/${stem}.json`, import.meta.url))));

describe.skipIf(!existsSync(CORE_PATH))("a recipe's own floor plugins join the engine composed for it", () => {
  const cas = new Map<string, Uint8Array>();
  const lay = (bytes: Uint8Array): string => { const cid = sha256HexBytesSync(bytes); cas.set(cid, bytes); return cid; };
  const stand = () => {
    const engineCid = lay(new Uint8Array(readFileSync(CORE_PATH)));
    const pluginCids = [lay(plugin("lares-memetic-wikitext")), lay(plugin("lares-lararium"))];
    return { engineCid, pluginCids, forge: lay(plugin("lares-lararium-forge")) };
  };
  const passesOf = async (boot: ReturnType<typeof bootForRecipe>): Promise<string[]> => {
    const engine = await boot(async () => []);
    const $tw = engine.$tw as unknown as { lares?: { kiloPasses?: Array<{ name: string }> } };
    return ($tw.lares?.kiloPasses ?? []).map((p) => p.name).sort();
  };
  const FORGE = { wikiSlug: "forge", pluginOfferings: ["ab".repeat(32)] };

  test("B1 RED: the forge's engine registers kairos, talos and vulcan; another wiki's registers neither, though the daemon's own set holds them", async () => {
    const { engineCid, pluginCids, forge } = stand();
    const from = { bootSet: { engineCid, pluginCids: [...pluginCids, forge] }, resolveByCid: async (cid: string) => cas.get(cid) ?? null };
    const plugins: RecipePlugins = async (recipe) => ({ ok: true, pluginCids: recipe.wikiSlug === "forge" ? [...pluginCids, forge] : pluginCids });
    expect(await passesOf(bootForRecipe(from, plugins, FORGE))).toEqual(["kairos", "sections", "talos", "vulcan"]);
    expect(await passesOf(bootForRecipe(from, plugins, { wikiSlug: "notes" }))).toEqual(["sections"]);
  });

  test("B2 RED: a recipe whose plugins refuse is named, and the engine still boots; a set that refuses twice boots nothing", async () => {
    const { engineCid, pluginCids } = stand();
    const from = { bootSet: { engineCid, pluginCids }, resolveByCid: async (cid: string) => cas.get(cid) ?? null };
    const warned = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const refusing: RecipePlugins = async (recipe) => recipe.pluginOfferings ? { ok: false, error: "offering unannounced" } : { ok: true, pluginCids };
      expect(await passesOf(bootForRecipe(from, refusing, FORGE))).toEqual(["sections"]);
      expect(warned.mock.calls.map(([line]) => String(line)).filter((line) => line.includes("forge") && line.includes("offering unannounced"))).toHaveLength(1);
      await expect(bootForRecipe(from, undefined, FORGE)(async () => [])).rejects.toThrow(/face-engine-unbootable/);
    } finally { warned.mockRestore(); }
  });
});
