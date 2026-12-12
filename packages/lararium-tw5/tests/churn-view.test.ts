import { describe, expect, test } from "vitest";
import { bootTestWiki, wikiSkip, skipNote, GLOBAL_IMPORT } from "./test-wiki.js";
const root = "lar:///ha.ka.ba/herm/churn";
describe.skipIf(!!wikiSkip)(`canon churn view${skipNote}`, () => {
  test("reads the landed JSON map and shows its current window", async () => {
    const engine = await bootTestWiki({ tiddlers: [
      { title: root, type: "application/json", text: JSON.stringify({ head: "abc", landings: 7, entries: { "lar:///a": 2, "lar:///b": 10, "lar:///stale": 99 } }) },
    ] });
    engine.setTiddler({ title: "$:/test/churn", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}{{${root}-view}}` });
    const html = engine.wiki.renderTiddler("text/html", "$:/test/churn");
    expect(html).toContain("Most moved");
    expect(html).toContain("7 first-parent landings");
    expect(html).toContain("abc");
  });
});
