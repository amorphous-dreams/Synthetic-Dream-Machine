/**
 * a-panel-waits-for-its-press — the slot above the story draws no panel until a person asks for one, holds the panel they asked for,
 * and closes on the panel's own button. A person who just arrived reads the welcome first.
 */
import { afterEach, describe, expect, test } from "vitest";
import { DAEMON_UI_TIDDLERS, LARES_SURFACE_STATE, SWITCHER_STATE_TITLE } from "../src/index.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";
import { recordSurface, type RecordedSurface } from "./recorded-surface.js";

type Spec = Record<string, string>;
const specs = DAEMON_UI_TIDDLERS as readonly Spec[];
const slot = specs.find((t) => t["tags"] === "$:/tags/AboveStory")!, panel = specs.find((t) => t["caption"] === "daemon")!;

describe.skipIf(wikiSkip)(`the slot above the story${skipNote}`, () => {
  let surface: RecordedSurface | undefined;
  afterEach(() => { surface?.stop(); surface = undefined; });
  const words = (html: string): string => html.replace(/<[^>]*>/g, "").replace(/&nbsp;|\s+/g, " ").trim();
  const wiki = async () => { const e = await bootTestWiki(); for (const t of specs) e.setTiddler(t); return e; };

  test("nothing draws until a person names a panel; then that panel draws", async () => {
    const e = await wiki();
    expect(words(e.wiki.renderTiddler("text/html", slot["title"]!))).toBe("");
    e.setTiddler({ title: LARES_SURFACE_STATE, text: panel["title"]! });
    expect(e.wiki.renderTiddler("text/html", slot["title"]!)).toContain('data-lares-surface="working"');
    expect(e.wiki.renderTiddler("text/html", slot["title"]!)).toContain("lares-surface-close");
  });

  test("the panel's own button closes it", async () => {
    surface = await recordSurface(`<$transclude $tiddler="${slot["title"]}" $mode="block"/>`, [...specs.map((t) => ({ ...t })), { title: LARES_SURFACE_STATE, text: panel["title"]! }]);
    expect(surface.click("lares-surface-close")).toBe(true);
    await surface.flush();
    const { $tw } = surface.engine as unknown as { $tw: { wiki: { tiddlerExists(title: string): boolean } } };
    expect($tw.wiki.tiddlerExists(LARES_SURFACE_STATE)).toBe(false);
  });

  test("words on the panel keep a space between them", async () => {
    const e = await wiki();
    e.setTiddler({ title: SWITCHER_STATE_TITLE, list: "herm", awake: "herm", surface: "herm", recipeSlug: "herm", recipe: "lar:///b/one", availableBags: "lar:///b/two" });
    const said = words(e.wiki.renderTiddler("text/html", panel["title"]!));
    for (const run of ["herm awake ◀", "Recipe — herm", "lar:///b/one remove", "lar:///b/two add"]) expect(said).toContain(run);
  });
});
