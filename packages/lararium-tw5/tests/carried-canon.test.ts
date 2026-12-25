/** A WIKI THAT HOLDS NO CANON STILL WAKES A MIND: the house skin carries the waking card and its weave. */
import { describe, expect, test } from "vitest";
import { UNFOLD_RANKS, wakingCardCall } from "@lararium/mesh/spirit-unfold";
import { CARRIED_CANON, CARRIED_CHROME } from "../plugin-build/carried-canon.js";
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
    for (const title of CARRIED_CHROME) expect(titles(`[[${title}]is[shadow]]`), title).toEqual([title]);
    // CONTROL: canon the plugin leaves in the herm stands nowhere here.
    expect(houseCanon("lar:///ha.ka.ba/lararium/tw5/ui/lar-hud").length, "the page stands in canon").toBeGreaterThan(0);
    expect(titles("[[lar:///ha.ka.ba/lararium/tw5/ui/lar-hud]is[shadow]]")).toEqual([]);
    const tagged = (tag: string): string[] => titles(`[all[shadows]tag[${tag}]prefix[lar:///ha.ka.ba/lararium/]sort[]]`);
    expect(tagged("$:/tags/PageControls")).toEqual([`${GLASS}/herm-button`]);
    expect(tagged("$:/tags/ViewToolbar")).toEqual([`${GLASS}/kapae-button`]);
    expect(tagged("$:/tags/TiddlerInfo")).toEqual([`${GLASS}/layers`]);
    expect(tagged("$:/tags/ControlPanel/Appearance")).toEqual([`${GLASS}/layout-settings`]);
    expect(tagged("$:/tags/Stylesheet")).toContain(`${GLASS}/dock-styles`);
    expect(tagged("$:/tags/CommandPaletteCommand")).toEqual(["herm-window", "house-acts", "kukulu-preview", "layers", "spirit-graph"].map((name) => `${GLASS}/palette-${name}`));
    expect(tagged("$:/tags/Palette")).toEqual(["dark", "light"].map((shade) => `lar:///ha.ka.ba/lararium/tw5/palette/gruvbox-${shade}#/palette`));
    // The window lists its three tabs, and each stands: two carried here, the switcher the skin already held.
    for (const tab of titles(`[list[${GLASS}/herm-window]]`)) expect(titles(`[[${tab}]is[shadow]]`), tab).toEqual([tab]);
    expect(e.wiki.getTiddlerText("lar:///ha.ka.ba/lararium/tw5/palette/gruvbox-dark#/palette")).toContain("background: #282828");
  });

  test("a layer's own card answers above the carried one", async () => {
    const e = await bootTestWiki({ tiddlers: [{ title: CARRIED_CANON[0]!, text: "my own card", type: "text/vnd.tiddlywiki" }] });
    expect(e.wiki.renderText("text/plain", "text/vnd.tiddlywiki", wakingCardCall("tern", "beat")!)).toBe("my own card");
  });
});
