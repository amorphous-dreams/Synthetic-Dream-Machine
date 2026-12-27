/**
 * A WINDOW PIECE DRAWS BARE: a house UI piece that declares `lar-frame: bare` shows no carrier marks and no tag pills, under the name
 * its `lar-name` declares. The core's own ViewTemplate draws every page here, so its cascades (title, tags, body) do the choosing.
 * An ordinary meme drawn the same way keeps its address's name, its pills and all five marks.
 */
import { beforeAll, describe, expect, test } from "vitest";
import { frameCarrier } from "@lararium/memetic-frame";
import { deserializeCarrier } from "../src/deserializer.js";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const HERM = "lar:///ha.ka.ba/lararium/tw5/ui/glass/herm-window", MEME = "lar:///test/an-ordinary-meme";
const MARKS = ["!DOCTYPE", "SOH", "STX", "ETX", "EOT"];

describe.skipIf(wikiSkip)(`a window piece draws bare${skipNote}`, () => {
  let e: TW5Engine;
  const page = (title: string): string => {
    e.setTiddler({ title: "lar:///test/draws", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]]\n<$tiddler tiddler="${title}"><$transclude $tiddler="$:/core/ui/ViewTemplate" $mode="block"/></$tiddler>` });
    return e.wiki.renderTiddler("text/html", "lar:///test/draws");
  };
  const heading = (html: string): string => html.match(/<h2 class="tc-title"[^>]*>([\s\S]*?)<\/h2>/)![1]!.replace(/<[^>]*>/g, "").trim();
  const words = (html: string): string => html.replace(/<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]*>/g, " ");
  const marks = (html: string): string[] => MARKS.filter((mark) => new RegExp(`(^|\\s)${mark}(\\s|$)`).test(words(html)));
  const pills = (html: string): number => (html.match(/tc-tag-list-item/g) ?? []).length;
  /** A framed meme's records, seated the way the page's store seats them. */
  const seat = (title: string, meta: string[] = []): void => {
    const body = ["```toml meta", `title = "${title}"`, 'type = "text/memetic-wikitext+tiddlywiki"', 'caption = "A caption"', 'tags = ["harbour"]', ...meta, "```", "", "Words on the page."].join("\n");
    for (const record of deserializeCarrier(frameCarrier({ head: { uri: title, namespace: "⊙" }, body }), { title }).records) e.setTiddler(record as Record<string, string>);
  };
  beforeAll(async () => { e = await bootTestWiki(); seat(MEME); });

  test("the herm window shows its declared name and its tabs, and none of a document's frame", () => {
    // The piece holds a head sigil, so the meme rule would choose it too.
    expect(e.wiki.filterTiddlers(`[[${HERM}]lar.sigil[head]]`)).toHaveLength(1);
    const html = page(HERM);
    expect(heading(html)).toBe("Herm");
    expect(marks(html)).toEqual([]);
    expect(pills(html)).toBe(0);
    for (const tab of ["Vessel", "Wikis", "Waiting"]) expect(html).toContain(tab);
    // Volantis finds a window by the tags its frame carries, and those stay.
    expect(html).toMatch(/data-tags="[^"]*\$:\/Volantis/);
    expect(html).toContain("tc-tiddler-controls");
  });

  test("CONTROL: an ordinary meme keeps its address's name, its pills and all five marks, caption or no", () => {
    const html = page(MEME);
    expect(heading(html)).toBe("an-ordinary-meme");
    expect(marks(html)).toEqual(MARKS);
    expect(pills(html)).toBe(1);
  });

  test("the declared field chooses, on any address; a bare piece that declares no name shows its title", () => {
    const BARE = "lar:///test/a-bare-meme";
    seat(BARE, ['lar-frame = "bare"', 'lar-name = "A declared name"']);
    const html = page(BARE);
    expect([heading(html), marks(html), pills(html)]).toEqual(["A declared name", [], 0]);
    expect(html).toContain("Words on the page.");
    e.setTiddler({ title: "plain piece", "lar-frame": "bare", text: "x" });
    expect(heading(page("plain piece"))).toBe("plain piece");
  });

  test("every glass piece that floats as a window declares itself bare", () => {
    const floats = e.wiki.filterTiddlers("[all[shadows+tiddlers]tag[$:/Volantis]prefix[lar:]] [all[shadows+tiddlers]tag[$:/MentatWindow]prefix[lar:]] +[unique[]]");
    expect(floats).toContain(HERM);
    expect(e.wiki.filterTiddlers(`[enlist[${floats.join(" ")}]!field:lar-frame[bare]]`)).toEqual([]);
  });
});
