/**
 * browser-island-stands-with-the-shelf-six — a browser wiki island boots with every shelf plugin present.
 *
 * THE FAULT (2026-12-25, a fresh Chromium profile): once every wiki mounted the shelf six, the herm island's boot threw
 * `inputAndMainHintWrapper.append is not a function` and the page never painted. The island had mounted a story camera, which
 * rendered TW5's page template into the worker's fake document for no reader; the command palette's input widget calls a real
 * DOM method there. The node test that let this through only resolved the boot set; this one boots an engine with the six
 * bodies the bake carries (`genesis/cas`, by the pins) and runs the island's boot hook.
 *
 * RED: the island's boot hook stands and tears down with the six present.
 * CONTROL: the story camera over the same engine throws the fault's own words, so the rig would catch a camera's return.
 * CENSUS: neither browser island entry names the story camera.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterEach, expect, test, vi } from "vitest";
import { browserWikiIslandOnBoot } from "../src/browser-island-boot.js";
import { mountProjection } from "../src/tw5-projection.js";
import type { IslandContext } from "../src/island-context.js";
import { bootTestWiki } from "./test-wiki.js";
import { CORE_FLOOR_PLUGINS } from "@lararium/mesh/wiki-recipe";

const at = (path: string): string => fileURLToPath(new URL(`../../../${path}`, import.meta.url));
const pins = JSON.parse(readFileSync(at("packages/lararium-node/scripts/shelf-plugin-pins.json"), "utf8")) as ReadonlyArray<{ id: string; sha256: string }>;
const shelfSix = (): Array<Record<string, unknown>> => pins.map((pin) => JSON.parse(readFileSync(at(`genesis/cas/${pin.sha256}`), "utf8")) as Record<string, unknown>);

/** The core's kin every wiki takes beside the six, as the tree packs them from the vendored TiddlyWiki5 (`build-tw5-themes.ts`). */
const coreKin = (): Array<Record<string, unknown>> => CORE_FLOOR_PLUGINS.map((id) => JSON.parse(readFileSync(at(`packages/lararium-tw5/plugins/tiddlywiki-${id.split("/").pop()}.json`), "utf8")) as Record<string, unknown>);

async function island() {
  const engine = await bootTestWiki({ extraPlugins: [...shelfSix(), ...coreKin()] });
  const posts: unknown[] = [];
  const ctx = { wikiUri: "lar:///test/browser-island-shelf-six", tw5: engine, post: (msg: unknown) => { posts.push(msg); } } as unknown as IslandContext;
  const wiki = (engine.$tw as unknown as { wiki: { getTiddler(title: string): { fields: Record<string, unknown> } | undefined } }).wiki;
  return { ctx, wiki, posts };
}

afterEach(() => { vi.useRealTimers(); });

test("the rig holds the six: every pinned shelf plugin stands as a plugin in the booted engine", async () => {
  const { wiki } = await island();
  expect(pins.map((pin) => pin.id)).toHaveLength(6);
  for (const pin of pins) expect(wiki.getTiddler(pin.id)?.fields["plugin-type"], pin.id).toBe("plugin");
});

test("the rig holds the core's kin: dynaview, dynannotate, text-slicer and sax each stand as a plugin beside the six", async () => {
  const { wiki } = await island();
  expect(CORE_FLOOR_PLUGINS).toHaveLength(4);
  for (const id of CORE_FLOOR_PLUGINS) expect(wiki.getTiddler(id)?.fields["plugin-type"], id).toBe("plugin");
  // A shadow of each resolves, so the plugin unpacked and did more than rest as a record.
  const stands = (engineWiki: unknown, title: string): boolean => (engineWiki as { isShadowTiddler(title: string): boolean }).isShadowTiddler(title);
  for (const title of ["$:/plugins/tiddlywiki/dynaview/readme", "$:/plugins/tiddlywiki/dynannotate/readme", "$:/plugins/tiddlywiki/text-slicer/docs", "$:/plugins/tiddlywiki/sax/readme"]) expect(stands(wiki, title), title).toBe(true);
});

test("RED: a browser wiki island's boot hook stands with the shelf six present, and tears down", async () => {
  const { ctx } = await island();
  const stop = browserWikiIslandOnBoot(ctx);
  expect(typeof stop).toBe("function");
  expect(() => stop()).not.toThrow();
});

test("CONTROL: the story camera over the same engine throws the fault's own words", async () => {
  const { ctx } = await island();
  expect(() => mountProjection(ctx)).toThrow(/append is not a function/);
});

test("CENSUS: neither browser island entry names the story camera", () => {
  for (const entry of ["packages/lararium-browser/src/browser-wiki-worker.ts", "packages/lararium-browser/src/daemon-island-start.ts"]) {
    expect(readFileSync(at(entry), "utf8"), entry).not.toMatch(/mountProjection\b/);
  }
});
