/**
 * A DRAFT CARRIES THE DIAL. Editing follows the window's grain: at pulse a draft shows the name's line, at beat the one line a
 * page says of itself, and the text box, the tags, the type and the fields rest. The dial stands in the draft's own toolbar
 * beside delete, cancel and save, so the press that brings TiddlyWiki's whole editor back sits inside the frame that narrowed
 * it, even where the river holds that draft alone.
 */
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const PAGE = "lar:///ha.ka.ba/garden/notes/first-seed", DRAFT = `Draft of '${PAGE}'`, LENS = "$:/temp/lares/aperture/$:/StoryList";

describe.skipIf(wikiSkip).each(["grammar", "house"] as const)(`a draft's toolbar, on the %s plugin${skipNote}`, (skins) => {
  let e: TW5Engine;
  const frame = (): string => {
    e.setTiddler({ title: "$:/temp/test/draws", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]]\n<$tiddler tiddler="${DRAFT}"><$transclude $tiddler="$:/core/ui/EditTemplate" $mode="block"/></$tiddler>` });
    return e.wiki.renderTiddler("text/html", "$:/temp/test/draws");
  };
  const toolbar = (html: string): string => html.match(/<span class="tc-tiddler-controls tc-titlebar">[\s\S]*?<\/div>/)?.[0] ?? "";

  beforeAll(async () => {
    e = await bootTestWiki({ skins });
    e.setTiddler({ title: PAGE, text: "Seed words." });
    e.setTiddler({ title: DRAFT, "draft.of": PAGE, "draft.title": PAGE, text: "Seed words." });
  });

  test.each(["pulse", "beat", "measure", "arc", "theme"])("at %s the draft's toolbar holds the dial's five stops beside the core's three buttons", (grain) => {
    e.setTiddler({ title: LENS, text: grain });
    const bar = toolbar(frame());
    expect(bar.match(/data-lar-grain="(pulse|beat|measure|arc|theme)"[^>]*>\s*<span class="lar-dial-bar"/g) ?? []).toHaveLength(5);
    expect(bar).toMatch(new RegExp(`class="lar-dial"[^>]*data-lar-grain="${grain}"|data-lar-grain="${grain}"[^>]*class="lar-dial"`));
    for (const button of ["delete", "cancel", "save"]) expect(bar, button).toContain(`Buttons%2F${button}`);
  });

  test("a turn from pulse to arc brings the text box back", () => {
    e.setTiddler({ title: LENS, text: "pulse" });
    expect(frame()).not.toContain("<textarea");
    e.setTiddler({ title: LENS, text: "arc" });
    expect(frame()).toContain("<textarea");
  });
});
