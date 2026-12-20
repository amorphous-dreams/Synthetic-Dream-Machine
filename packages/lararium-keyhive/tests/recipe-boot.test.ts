/**
 * recipe-boot — A NAMED WIKI'S ENGINE BOOTS WITH THE FLOOR PLUGINS ITS RECIPE NAMES (`bootForRecipe`,
 * lar:///ha.ka.ba/shrine/spirit/pueo/silent.pass.finds-its-voice): the daemon island's boot set holds the skins every wiki takes,
 * never the forge's passes, so the forge wiki's engine takes that plugin off the island's floor offer, and names it where it cannot.
 *
 *   B1  RED: the forge's engine registers talos and vulcan; a wiki naming no floor plugin boots on the island's set alone
 *   B2  RED: a plugin the floor offers nowhere, or whose bytes the CAS holds not, is named, and the engine still boots
 */
import { describe, expect, test } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { LARES_LARARIUM_FORGE_PLUGIN_URI } from "@lararium/mesh/lar-uris";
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
  const FORGE = { wikiSlug: "forge", floorPlugins: [LARES_LARARIUM_FORGE_PLUGIN_URI] };
  const from = (offer: readonly { id: string; sha256: string }[]) => {
    const { engineCid, pluginCids } = stand();
    return { bootSet: { engineCid, pluginCids }, resolveByCid: async (cid: string) => cas.get(cid) ?? null, recipePlugins: async () => offer };
  };

  test("B1 RED: the forge's engine registers talos and vulcan; another wiki's registers neither", async () => {
    const said: string[] = [];
    const deps = from([{ id: LARES_LARARIUM_FORGE_PLUGIN_URI, sha256: stand().forge }]);
    expect(await passesOf(bootForRecipe(deps, FORGE, (line) => said.push(line)))).toEqual(["talos", "vulcan"]);
    expect(await passesOf(bootForRecipe(deps, { wikiSlug: "notes" }, (line) => said.push(line)))).toEqual([]);
    expect(said).toEqual([]);
  }, 60_000);

  test("B2 RED: a plugin no floor offers, or no CAS holds, is named aloud, and the engine still boots", async () => {
    for (const [offer, cause] of [[[], "offers no such plugin"], [[{ id: LARES_LARARIUM_FORGE_PLUGIN_URI, sha256: "ab".repeat(32) }], "the CAS answers no blob"]] as const) {
      const said: string[] = [];
      expect(await passesOf(bootForRecipe(from(offer), FORGE, (line) => said.push(line)))).toEqual([]);
      expect(said).toHaveLength(1);
      expect(said[0]).toContain(LARES_LARARIUM_FORGE_PLUGIN_URI);
      expect(said[0]).toContain(cause);
    }
  }, 60_000);
});
