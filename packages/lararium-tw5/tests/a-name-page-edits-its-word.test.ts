/** THE PENCIL ON A PAGE OF MY NAMES BOOK opens on the word, with the notes beneath; every other page opens as TiddlyWiki opens it. */
import { describe, expect, test } from "vitest";
import { bootTestWiki, GLOBAL_IMPORT, wikiSkip } from "./test-wiki.js";

describe.skipIf(wikiSkip)("the pencil on a page of my names book", () => {
  const drawn = async (title: string, fields: Record<string, string>): Promise<string> => {
    const engine = await bootTestWiki(), draft = `Draft of '${title}'`;
    engine.setTiddler({ title: draft, "draft.of": title, "draft.title": title, ...fields });
    engine.setTiddler({ title: "$:/temp/test/edit", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}<$tiddler tiddler="""${draft}"""><$transclude $tiddler="$:/core/ui/EditTemplate/body" $mode="block"/></$tiddler>` });
    return engine.wiki.renderTiddler("text/html", "$:/temp/test/edit");
  };
  test("the word stands in a field of its own, and the notes keep the core's editor", async () => {
    const html = await drawn("$:/lares/names/123456789abc", { caption: "Tita", text: "met at the market" });
    expect(html).toMatch(/<input[^>]*value="Tita"/u);
    expect(html).toContain("met at the market");
  });
  test("CONTROL: a page outside the book draws no such field", async () => {
    const html = await drawn("Soup", { caption: "Tita", text: "broth" });
    expect(html).not.toMatch(/<input[^>]*value="Tita"/u);
    expect(html).toContain("broth");
  });
});
