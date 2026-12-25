/**
 * THE SHELF PLUGINS RIDE THE CORE'S ROAD, OUTSIDE THE GENESIS IDENTITY. The tree pins each shelf plugin by `{id, sha256}`
 * (`scripts/shelf-plugin-pins.json`); the bake reads each body by that cid from the library realm and names it a
 * `recipe-plugin` blob beside the forge plugin's; a wiki whose recipe names the ids in `floor-plugins` (the daemon wiki names
 * all six where no record names any) mounts them by CID; the vendored TW5 core unpacks them; and the genesis actor seed folds
 * none of it, so a plugin update never moves a house's identity.
 */
import { describe, test, expect, afterEach } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { DAEMON_FLOOR_PLUGINS, DAEMON_WIKI_SLUG, unnamedFloorPlugins } from "../../lararium-mesh/src/wiki-recipe.js";
import { resolveRecipePluginCids } from "../../lararium-mesh/src/surface-recipe.js";
import { bootTestWiki, wikiSkip } from "../../lararium-tw5/tests/test-wiki.js";
import { deriveGenesisActorSeed } from "../src/genesis-actor-seed.js";
import { SHELF_PLUGIN_PINS, collectShelfPlugins, readShelfPluginPins, type ShelfPluginPin } from "../src/shelf-plugin-pins.js";

const made: string[] = [];
afterEach(() => { for (const d of made.splice(0)) rmSync(d, { recursive: true, force: true }); });

/** Six packed plugin tiddlers under the pinned ids, each packing one shadow: stand-ins for the shelf bodies no test tree holds. */
function shelf(): { pins: ShelfPluginPin[]; read: (cid: string) => Uint8Array | null; bodies: Map<string, Uint8Array> } {
  const bodies = new Map<string, Uint8Array>();
  const pins = DAEMON_FLOOR_PLUGINS.map((id, i) => {
    const packed = { title: id, version: `0.0.${i}`, "plugin-type": "plugin", type: "application/json", text: JSON.stringify({ tiddlers: { [`${id}/readme`]: { title: `${id}/readme`, text: `shelf body ${i}` } } }) };
    const bytes = new TextEncoder().encode(JSON.stringify(packed));
    const sha256 = sha256HexBytesSync(bytes);
    bodies.set(sha256, bytes);
    return { id, version: packed.version, sha256 };
  });
  return { pins, read: (cid) => bodies.get(cid) ?? null, bodies };
}

describe("the shelf plugins ride the floor as recipe plugins", () => {
  test("the tracked pins name the six ids the daemon wiki's floor-plugins names", () => {
    const pins = readShelfPluginPins(SHELF_PLUGIN_PINS);
    expect(pins.map((p) => p.id).sort()).toEqual([...DAEMON_FLOOR_PLUGINS].sort());
    for (const pin of pins) expect(pin.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(unnamedFloorPlugins(DAEMON_WIKI_SLUG)).toEqual(DAEMON_FLOOR_PLUGINS);
    expect(unnamedFloorPlugins("herm")).toEqual([]);
  });

  test("the bake's collection names each pinned body a recipe-plugin blob by its cid, and names a body the shelf lacks", () => {
    const { pins, read } = shelf();
    const entries = collectShelfPlugins(pins, read);
    expect(entries.map((e) => e.sha256)).toEqual(pins.map((p) => p.sha256));
    expect(entries.every((e) => e.kind === "recipe-plugin" && e.mimeType === "application/json")).toBe(true);
    const absent: string[] = [];
    expect(collectShelfPlugins(pins, () => null, (pin) => absent.push(pin.id))).toEqual([]);
    expect(absent).toEqual(pins.map((p) => p.id));
  });

  test("a boot set built from a recipe naming them carries all six by CID; a wiki naming none carries none", async () => {
    const { pins, read } = shelf();
    const fixed = new TextEncoder().encode("[]");
    const islandBlobs = Object.fromEntries([
      ["fixed", { id: "fixed", sha256: sha256HexBytesSync(fixed), mimeType: "application/json" }],
      ...collectShelfPlugins(pins, read).map((e) => [e.id, { id: e.id, sha256: e.sha256, mimeType: e.mimeType, kind: e.kind }] as const),
    ]);
    const inputs = { islandBlobs, lookup: () => undefined, readBytes: (cid: string) => read(cid), floorCid: null } as never;
    const daemon = await resolveRecipePluginCids({ wikiSlug: DAEMON_WIKI_SLUG, floorPlugins: unnamedFloorPlugins(DAEMON_WIKI_SLUG) }, inputs);
    if (!daemon.ok) throw new Error(daemon.error);
    for (const pin of pins) expect(daemon.pluginCids).toContain(pin.sha256);
    expect(daemon.missingFloorPlugins).toEqual([]);
    const herm = await resolveRecipePluginCids({ wikiSlug: "herm" }, inputs);
    if (!herm.ok) throw new Error(herm.error);
    for (const pin of pins) expect(herm.pluginCids).not.toContain(pin.sha256);
  });

  test.skipIf(wikiSkip)("the vendored TW5 core unpacks all six", async () => {
    const { pins, bodies } = shelf();
    const engine = await bootTestWiki({ extraPlugins: pins.map((p) => JSON.parse(new TextDecoder().decode(bodies.get(p.sha256)!)) as Record<string, unknown>) });
    for (const pin of pins) expect(engine.$tw.wiki.isShadowTiddler(`${pin.id}/readme`)).toBe(true);
  });

  test("the genesis actor seed reads byte-identical with the pins and without them", () => {
    const root = mkdtempSync(join(tmpdir(), "shelf-pins-"));
    made.push(root);
    mkdirSync(join(root, "tw5-core"), { recursive: true });
    mkdirSync(join(root, "plugins"), { recursive: true });
    mkdirSync(join(root, "scripts"), { recursive: true });
    writeFileSync(join(root, "tw5-core", "core.js"), "/* core */\n");
    writeFileSync(join(root, "plugins", "grammar.json"), "{\"title\":\"g\"}\n");
    const inputs = { root, corePath: join(root, "tw5-core", "core.js"), pluginsRoot: join(root, "plugins"), attestationPaths: [] };
    const without = deriveGenesisActorSeed(inputs);
    writeFileSync(join(root, "scripts", "shelf-plugin-pins.json"), JSON.stringify(shelf().pins));
    expect(deriveGenesisActorSeed(inputs)).toBe(without);
    writeFileSync(join(root, "scripts", "shelf-plugin-pins.json"), JSON.stringify(shelf().pins.slice(0, 1)));
    expect(deriveGenesisActorSeed(inputs)).toBe(without);
  });
});
