/** A WIKI THAT HOLDS NO CANON STILL WAKES A MIND: the house skin carries the waking card and its weave. */
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { UNFOLD_RANKS, WAKING_CARD_URI, wakingCardCall } from "@lararium/mesh/spirit-unfold";
import { CARRIED_CANON } from "../plugin-build/carried-canon.js";
import { GLOBAL_IMPORT, bootTestWiki, houseCanon, skipNote, wikiSkip } from "./test-wiki.js";

const SHRINE = "lar:///ha.ka.ba/shrine/spirit/tern", STREAM = `${SHRINE}/tern.reads.water`;
const LIVE = [
  { title: SHRINE, text: "! tern", role: "reads the water" }, { title: `${SHRINE}#/intent`, text: "Hold the shore." },
  { title: STREAM, text: "Read the tide marks.", breath: "om", bearing: "tern.reads.water" },
  { title: `${STREAM}/ah/00000001`, text: "the mark stands dry", breath: "ah", bearing: "tern.reads.water", created: "20261225000000000" },
];
const wake = async (canon: Array<Record<string, string>>): Promise<string[]> => {
  const e = await bootTestWiki({ tiddlers: [...LIVE, ...canon] });
  return UNFOLD_RANKS.map((rank) => e.wiki.renderText("text/plain", "text/vnd.tiddlywiki", GLOBAL_IMPORT + wakingCardCall("tern", rank, null, { stream: { at: STREAM, words: "Read the tide marks." } } as never)!));
};

describe.skipIf(wikiSkip)(`carried canon${skipNote}`, () => {
  test("the card draws the same at every aperture with canon in the wiki and with none", async () => {
    const bare = await wake([]);
    expect(bare).toEqual(await wake(CARRIED_CANON.flatMap(houseCanon)));
    expect(bare.at(-1)).toContain("Read the tide marks.");
    // Every aperture, the narrowest too, hands a new mind the frame it works in.
    for (const card of bare) { expect(card).toContain("You arrive welcome and trusted"); expect(card).toContain("You breathe in the wikis"); }
    expect(bare.at(-1), "the weave's own words").toContain("The intent drives, never a stream");
  });

  test("a wiki that holds no canon still gathers the page's chrome by its tags", async () => {
    const e = await bootTestWiki({});
    const titles = (filter: string): string[] => e.wiki.filterTiddlers(filter);
    const GLASS = "lar:///ha.ka.ba/lararium/tw5/ui/glass";
    // THE FOLDER NAMES THE PACK: every file in `tiddlers-lararium/glass/` rides in the plugin under its own title, and nothing else does.
    const folder = new URL("../tiddlers-lararium/glass/", import.meta.url);
    const held = readdirSync(folder).map((file) => /^title: (.+)$/m.exec(readFileSync(new URL(file, folder), "utf8"))![1]!);
    expect(held).toContain(`${GLASS}/dock-styles`);
    expect(titles("[all[shadows]prefix[lar:///ha.ka.ba/lararium/tw5/ui/glass/]] [all[shadows]prefix[lar:///ha.ka.ba/lararium/tw5/palette/]] +[sort[]]")).toEqual(held.sort());
    // CONTROL: canon the plugin leaves in the herm stands nowhere here.
    expect(houseCanon("lar:///ha.ka.ba/lararium/tw5/ui/lar-hud").length, "the page stands in canon").toBeGreaterThan(0);
    expect(titles("[[lar:///ha.ka.ba/lararium/tw5/ui/lar-hud]is[shadow]]")).toEqual([]);
    const tagged = (tag: string): string[] => titles(`[all[shadows]tag[${tag}]prefix[lar:///ha.ka.ba/lararium/]sort[]]`);
    expect(tagged("$:/tags/PageControls")).toEqual([`${GLASS}/herm-button`]);
    expect(tagged("$:/tags/ViewToolbar")).toEqual(["lar:///ha.ka.ba/lararium/templates/frame/dial", `${GLASS}/kapae-button`]);
    expect(tagged("$:/tags/TiddlerInfo")).toEqual(["lar:///ha.ka.ba/lararium/templates/card-map/tab", `${GLASS}/layers`]);
    expect(tagged("$:/tags/ControlPanel/Appearance")).toEqual([`${GLASS}/layout-settings`]);
    expect(tagged("$:/tags/Stylesheet")).toContain(`${GLASS}/dock-styles`);
    expect(tagged("$:/tags/CommandPaletteCommand")).toEqual(["herm-window", "house-acts", "kukulu-preview", "layers", "note-this", "notes-tab", "spirit-graph", "switch-palette", "wiki-let-go", "wiki-pin", "wiki-skin"].map((name) => `${GLASS}/palette-${name}`));
    expect(tagged("$:/tags/Palette")).toEqual(["dark", "light"].map((shade) => `lar:///ha.ka.ba/lararium/tw5/palette/gruvbox-${shade}#/palette`));
    // The window lists its three tabs, and each stands: two carried here, the switcher the skin already held.
    for (const tab of titles(`[list[${GLASS}/herm-window]]`)) expect(titles(`[[${tab}]is[shadow]]`), tab).toEqual([tab]);
    expect(e.wiki.getTiddlerText("lar:///ha.ka.ba/lararium/tw5/palette/gruvbox-dark#/palette")).toContain("background: #282828");
  });

  test("the herm window names its tabs, says what it knows of the house, and both palettes colour a table's head", async () => {
    const GLASS = "lar:///ha.ka.ba/lararium/tw5/ui/glass";
    const bare = await bootTestWiki({});
    const html = (e: typeof bare, title: string): string => e.wiki.renderText("text/html", "text/vnd.tiddlywiki", `\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]] [all[shadows+tiddlers]tag[$:/tags/Global]!is[draft]]\n<$tiddler tiddler="${title}"><$transclude $tiddler="${title}" $mode="block"/></$tiddler>`);
    const tabs = [...html(bare, `${GLASS}/herm-window`).matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map((m) => m[1]!.trim());
    expect(tabs.slice(0, 3)).toEqual(["Vessel", "Wikis", "Waiting"]);
    // No standing said yet: each house fact reads unknown, never blank.
    const unknown = html(bare, `${GLASS}/herm-vessel`);
    expect(unknown).toContain("This house");
    expect(unknown.match(/unknown: this page has not said/g)?.length).toBe(2);
    // CONTROL: a page that said its standing reads it back.
    const said = await bootTestWiki({ tiddlers: [{ title: "$:/temp/lares/canon/standing", floor: "b4d6dfc2ea31e744", engine: "b53900224562aaaa", waiting: "" }] });
    const known = html(said, `${GLASS}/herm-vessel`);
    expect(known).toContain("b4d6dfc2ea31…"); expect(known).toContain("b53900224562…"); expect(known).not.toContain("unknown");
    for (const shade of ["dark", "light"]) {
      const palette = bare.wiki.getTiddlerDataCached(`lar:///ha.ka.ba/lararium/tw5/palette/gruvbox-${shade}#/palette`, {}) as Record<string, string>;
      for (const name of ["table-border", "table-header-background", "table-footer-background"]) expect(palette[name], `${shade} ${name}`).toMatch(/^#[0-9a-f]{6}$/);
      expect(palette["table-header-background"], shade).not.toBe(palette["foreground"]);
    }
  });

  test("the Vessel tab draws the way back while a left floor stands, says what the last go-back said, and boots again where a floor stands taken", async () => {
    const VESSEL = "lar:///ha.ka.ba/lararium/tw5/ui/glass/herm-vessel", STANDING = "$:/temp/lares/canon/standing";
    const LEFT = "a".repeat(64), TAKEN = "b".repeat(64), REFUSED = "The go-back stopped (canon-left-floor-absent): the floor this vessel left <b>rests nowhere</b> here";
    const e = await bootTestWiki({});
    const draw = (fields: Record<string, string>): { buttons: string[]; html: string } => {
      e.setTiddler({ title: STANDING, floor: TAKEN, engine: "c".repeat(64), waiting: "", ...fields });
      const html = e.wiki.renderText("text/html", "text/vnd.tiddlywiki", `<$tiddler tiddler="${VESSEL}"><$transclude $tiddler="${VESSEL}" $mode="block"/></$tiddler>`);
      return { html, buttons: [...html.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map((m) => m[1]!.trim()).filter((b) => /floor|Boot/.test(b)) };
    };
    const back = `Go back to floor ${"a".repeat(12)}… at the next boot`;
    // CONTROL: no left floor and nothing taken, so no press draws.
    expect(draw({ left: "", taken: "", "back-said": "" }).buttons).toEqual([]);
    expect(draw({ left: LEFT, taken: "", "back-said": "" }).buttons).toEqual([back]);
    const refused = draw({ left: LEFT, taken: "", "back-said": REFUSED });
    expect(refused.buttons, "a refusal leaves the press standing").toEqual([back]);
    // The words draw as words, never as markup.
    expect(refused.html).toContain(REFUSED.replace(/</g, "&lt;").replace(/>/g, "&gt;"));
    const gone = draw({ left: "", taken: LEFT, "back-said": "Going back." });
    expect(gone.buttons).toEqual(["Boot this page again now"]);
    expect(gone.html).toContain("At the next boot");
    expect(e.wiki.getTiddlerText(VESSEL)).toContain('message="tm-lares-canon-back"');
  });

  test("a layer's own card answers above the carried one", async () => {
    const e = await bootTestWiki({ tiddlers: [{ title: WAKING_CARD_URI, text: "my own card", type: "text/vnd.tiddlywiki" }] });
    expect(e.wiki.renderText("text/plain", "text/vnd.tiddlywiki", wakingCardCall("tern", "beat")!)).toBe("my own card");
  });
});

describe.skipIf(wikiSkip)(`the house's red ink and starting story${skipNote}`, () => {
  test("both palettes carry the fenced block and rubric colours; another palette keeps a fallback", async () => {
    const e = await bootTestWiki({});
    for (const shade of ["dark", "light"]) {
      const title = `lar:///ha.ka.ba/lararium/tw5/palette/gruvbox-${shade}#/palette`;
      const palette = e.wiki.getTiddlerDataCached(title, {}) as Record<string, string>;
      expect(palette["pre-background"]).toBe(palette["code-background"]);
      expect(palette["pre-border"]).toBe(palette["code-border"]);
      expect(palette["lar-rubric"]).toMatch(/^#[0-9a-f]{6}$/);
      expect(palette["lar-rubric"]).not.toBe(palette["toolbar-delete-button"]);
      e.setTiddler({ title: "$:/palette", text: title });
      expect(e.wiki.renderTiddler("text/plain", "$:/core/ui/PageStylesheet")).toContain(`color: ${palette["lar-rubric"]};`);
    }
    e.setTiddler({ title: "$:/palette", text: "$:/palettes/Vanilla" });
    const css = e.wiki.renderTiddler("text/plain", "$:/core/ui/PageStylesheet");
    expect(css).toMatch(/color: [^;]+;\s*color: ;/);
    expect(css).toContain("font-size: 0.9em");
  });

  test("the welcome precedes the seed's entry in a fresh story", async () => {
    const e = await bootTestWiki({});
    const filter = e.wiki.getTiddlerText("$:/DefaultTiddlers")!;
    const story = e.wiki.filterTiddlers(filter);
    expect(story[0]).toBe("lar:///ha.ka.ba/lares/docs/welcome");
    // This rig holds no seed, so the entry opens where it rests, in the herm; a wiki that holds it opens its own.
    expect(story[1]).toBe("lar://herm/ha.ka.ba/lares/api/noosphere-boot#/entry");
    e.setTiddler({ title: "lar:///ha.ka.ba/lares/api/noosphere-boot#/entry", text: "the entry, held here" });
    expect(e.wiki.filterTiddlers(filter)[1]).toBe("lar:///ha.ka.ba/lares/api/noosphere-boot#/entry");
  });

  test("a wiki that lacks the seed's entry opens it where it rests, in the herm", async () => {
    const house = await bootTestWiki({});
    const filter = house.wiki.getTiddlerText("$:/DefaultTiddlers")!;
    const bare = await bootTestWiki({ skins: "grammar" });
    expect(bare.wiki.tiddlerExists("lar:///ha.ka.ba/lares/api/noosphere-boot#/entry") || bare.wiki.isShadowTiddler("lar:///ha.ka.ba/lares/api/noosphere-boot#/entry")).toBe(false);
    const story = bare.wiki.filterTiddlers(filter);
    expect(story).toContain("lar://herm/ha.ka.ba/lares/api/noosphere-boot#/entry");
    expect(story).not.toContain("lar:///ha.ka.ba/lares/api/noosphere-boot#/entry");
  });
});
