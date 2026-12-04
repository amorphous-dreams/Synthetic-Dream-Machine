import { describe, expect, test } from "vitest";
import { bootTestWiki, wikiSkip, skipNote, GLOBAL_IMPORT } from "./test-wiki.js";
const root = "lar:///ha.ka.ba/herm/churn";
describe.skipIf(!!wikiSkip)(`canon churn view${skipNote}`, () => {
  test("ranks current snapshot rows numerically and omits stale rows", async () => {
    const engine = await bootTestWiki({ tiddlers: [
      { title: `${root}/snapshot`, head: "abc", landings: "7" },
      { title: `${root}/a`, meme: "lar:///a", revisions: "2", head: "abc", landings: "7" },
      { title: `${root}/b`, meme: "lar:///b", revisions: "10", head: "abc", landings: "7" },
      { title: `${root}/c`, meme: "lar:///stale", revisions: "99", head: "old", landings: "7" },
    ] });
    engine.setTiddler({ title: "$:/test/churn", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}{{${root}}}` });
    const html = engine.wiki.renderTiddler("text/html", "$:/test/churn");
    expect(html).toContain("Most moved");
    expect(html.indexOf("lar:///b")).toBeLessThan(html.indexOf("lar:///a"));
    expect(html).not.toContain("lar:///stale");
  });
});
