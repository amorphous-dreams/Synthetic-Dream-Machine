/**
 * THE SHELF PLUGINS RIDE THE CORE'S ROAD, OUTSIDE THE GENESIS IDENTITY. The tree pins each shelf plugin by `{id, repo, commit,
 * path, sha256}` (`scripts/shelf-plugin-pins.json`); the bake reads each body from the library realm's git, through the forge's
 * mirror of it, and names it a `recipe-plugin` blob beside the forge plugin's; a wiki whose recipe names the ids in
 * `floor-plugins` (the daemon wiki names all six where no record names any) mounts them by CID; the vendored TW5 core unpacks
 * them; and the genesis actor seed folds none of it, so a plugin update never moves a house's identity. A pinned body the
 * mirror cannot serve refuses the bake by the plugin's id.
 */
import { describe, test, expect, afterEach } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { DAEMON_PAGE_PLUGINS, DAEMON_WIKI_SLUG, recipeFromRecord, unnamedFloorPlugins, unnamedPagePlugins } from "../../lararium-mesh/src/wiki-recipe.js";
import { resolveRecipePluginCids } from "../../lararium-mesh/src/surface-recipe.js";
import { bootTestWiki, wikiSkip } from "../../lararium-tw5/tests/test-wiki.js";
import { deriveGenesisActorSeed } from "../src/genesis-actor-seed.js";
import { SHELF_PLUGIN_PINS, collectShelfPlugins, shelfMirrorOf, readShelfPluginPins, type ShelfPluginPin } from "../src/shelf-plugin-pins.js";

const made: string[] = [];
afterEach(() => { for (const d of made.splice(0)) rmSync(d, { recursive: true, force: true }); });

const REPO = "house/library";
const sh = (cwd: string, ...args: string[]): string => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

/**
 * A scratch realms home whose forge mirror of `house/library` carries one commit: six packed plugin tiddlers under the daemon's
 * six ids, each packing one shadow, at `shelves/plugins/plugin-<i>.json`.
 */
function shelf(): { pins: ShelfPluginPin[]; realms: string; bodies: Map<string, Uint8Array> } {
  const realms = mkdtempSync(join(tmpdir(), "shelf-realms-"));
  const work = mkdtempSync(join(tmpdir(), "shelf-work-"));
  made.push(realms, work);
  mkdirSync(join(work, "shelves", "plugins"), { recursive: true });
  const bodies = new Map<string, Uint8Array>();
  const drafts = DAEMON_PAGE_PLUGINS.map((id, i) => {
    const packed = { title: id, version: `0.0.${i}`, "plugin-type": "plugin", type: "application/json", text: JSON.stringify({ tiddlers: { [`${id}/readme`]: { title: `${id}/readme`, text: `shelf body ${i}` } } }) };
    const bytes = new TextEncoder().encode(JSON.stringify(packed));
    const sha256 = sha256HexBytesSync(bytes);
    bodies.set(sha256, bytes);
    writeFileSync(join(work, "shelves", "plugins", `plugin-${i}.json`), bytes);
    return { id, path: `shelves/plugins/plugin-${i}.json`, version: packed.version, sha256 };
  });
  sh(work, "init", "-q", "-b", "main");
  sh(work, "add", "-A");
  sh(work, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "-m", "shelf");
  const commit = sh(work, "rev-parse", "HEAD");
  const mirror = shelfMirrorOf(realms, REPO);
  mkdirSync(dirname(mirror), { recursive: true });
  sh(work, "clone", "-q", "--bare", work, mirror);
  return { pins: drafts.map((d) => ({ ...d, repo: REPO, commit })), realms, bodies };
}

describe("the shelf plugins ride the floor as recipe plugins", () => {
  test("the tracked pins name the six ids the daemon wiki's floor-plugins names, each by repo, commit, path and sha256", () => {
    const pins = readShelfPluginPins(SHELF_PLUGIN_PINS);
    expect(pins.map((p) => p.id).sort()).toEqual([...DAEMON_PAGE_PLUGINS].sort());
    for (const pin of pins) {
      expect(pin.sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(pin.commit).toMatch(/^[0-9a-f]{40}$/);
      expect(pin.repo).toMatch(/^[\w.-]+\/[\w.-]+$/);
      expect(pin.path).toMatch(/^shelves\/plugins\/[a-z0-9.-]+\.json$/);
    }
    // The bake's cache of the library realm's git rests under shelves/, never under repos/, which the forge walks for branches.
    expect(shelfMirrorOf("/r", "house/library")).toBe("/r/forge/shelves/house-library.git");
    // The six serve the page alone: the recipe names them in its own field, beside the plugins every engine of the wiki boots.
    expect(unnamedPagePlugins(DAEMON_WIKI_SLUG)).toEqual(DAEMON_PAGE_PLUGINS);
    expect(unnamedFloorPlugins(DAEMON_WIKI_SLUG)).toEqual([]);
    expect(unnamedPagePlugins("herm")).toEqual([]);
    const named = recipeFromRecord({ tiddler: { title: "r", "bag-stack": "", "page-plugins": "$:/plugins/a [[$:/plugins/b c]]" } } as never, "garden");
    expect(named.pagePlugins).toEqual(["$:/plugins/a", "$:/plugins/b c"]);
  });

  test("the bake's collection reads each pinned body from the mirror's git and names it a recipe-plugin blob by its cid", () => {
    const { pins, realms, bodies } = shelf();
    const entries = collectShelfPlugins(pins, () => realms);
    expect(entries.map((e) => e.sha256)).toEqual(pins.map((p) => p.sha256));
    expect(entries.every((e) => e.kind === "recipe-plugin" && e.mimeType === "application/json")).toBe(true);
    for (const e of entries) expect(e.blob).toEqual(bodies.get(e.sha256));
  });

  test("a body the committed genesis/cas holds under the pinned sha256 serves the bake with no mirror and no house root", () => {
    const { pins, bodies } = shelf();
    const cas = mkdtempSync(join(tmpdir(), "shelf-cas-"));
    made.push(cas);
    for (const [cid, bytes] of bodies) writeFileSync(join(cas, cid), bytes);
    const unnamed = (): string => { throw new Error("HouseRootUnnamed"); };
    expect(collectShelfPlugins(pins, unnamed, cas).map((e) => e.sha256)).toEqual(pins.map((p) => p.sha256));
    // A CAS member that hashes to another name serves nothing: the read falls to the mirror, and with none it refuses by id.
    writeFileSync(join(cas, pins[1]!.sha256), "altered");
    expect(() => collectShelfPlugins(pins, unnamed, cas)).toThrow(/shelf-plugin-unreachable: \$:\/plugins\/flibbles\/relink.*HouseRootUnnamed/);
    // A pin that moved past the tree reads from the mirror.
    const { pins: moved, realms } = shelf();
    const bare = mkdtempSync(join(tmpdir(), "shelf-cas-empty-"));
    made.push(bare);
    expect(collectShelfPlugins(moved, () => realms, bare).length).toBe(6);
  });

  test("a miss refuses by the plugin's id: another hash, no body at the path, a commit the mirror lacks", () => {
    const { pins, realms } = shelf();
    const relink = pins[1]!;
    expect(() => collectShelfPlugins([{ ...relink, sha256: "0".repeat(64) }], () => realms)).toThrow(/shelf-plugin-differs: \$:\/plugins\/flibbles\/relink/);
    expect(() => collectShelfPlugins([{ ...relink, path: "shelves/plugins/none.json" }], () => realms)).toThrow(/shelf-plugin-absent: \$:\/plugins\/flibbles\/relink/);
    // The mirror lacks the commit and the fetch reaches no remote (ssh refuses outright): the read refuses, it bakes nothing.
    const cut = process.env["GIT_SSH_COMMAND"];
    process.env["GIT_SSH_COMMAND"] = "false";
    try { expect(() => collectShelfPlugins([{ ...relink, commit: "1".repeat(40) }], () => realms)).toThrow(/shelf-plugin-commit-absent: \$:\/plugins\/flibbles\/relink/); }
    finally { if (cut === undefined) delete process.env["GIT_SSH_COMMAND"]; else process.env["GIT_SSH_COMMAND"] = cut; }
  });

  test("a recipe naming them as page plugins resolves all six apart from the island's boot list; a wiki naming none carries none", async () => {
    const { pins, realms, bodies } = shelf();
    const read = (cid: string) => bodies.get(cid) ?? null;
    const fixed = new TextEncoder().encode("[]");
    const islandBlobs = Object.fromEntries([
      ["fixed", { id: "fixed", sha256: sha256HexBytesSync(fixed), mimeType: "application/json" }],
      ...collectShelfPlugins(pins, () => realms).map((e) => [e.id, { id: e.id, sha256: e.sha256, mimeType: e.mimeType, kind: e.kind }] as const),
    ]);
    const inputs = { islandBlobs, lookup: () => undefined, readBytes: (cid: string) => read(cid), floorCid: null } as never;
    const daemon = await resolveRecipePluginCids({ wikiSlug: DAEMON_WIKI_SLUG, pagePlugins: unnamedPagePlugins(DAEMON_WIKI_SLUG) }, inputs);
    if (!daemon.ok) throw new Error(daemon.error);
    // The page's list carries all six by CID; the island's own list carries none of them, so no island engine boots one.
    expect([...daemon.pagePluginCids].sort()).toEqual(pins.map((p) => p.sha256).sort());
    for (const pin of pins) expect(daemon.pluginCids).not.toContain(pin.sha256);
    expect(daemon.missingFloorPlugins).toEqual([]);
    const herm = await resolveRecipePluginCids({ wikiSlug: "herm" }, inputs);
    if (!herm.ok) throw new Error(herm.error);
    expect(herm.pagePluginCids).toEqual([]);
    for (const pin of pins) expect(herm.pluginCids).not.toContain(pin.sha256);
    // CONTROL: the same id named in floor-plugins rides the island's own list.
    const both = await resolveRecipePluginCids({ wikiSlug: "garden", floorPlugins: [pins[0]!.id] }, inputs);
    if (!both.ok) throw new Error(both.error);
    expect(both.pluginCids).toContain(pins[0]!.sha256);
  });

  test.skipIf(wikiSkip)("the vendored TW5 core unpacks six packed plugins a recipe's boot set hands it", async () => {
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
