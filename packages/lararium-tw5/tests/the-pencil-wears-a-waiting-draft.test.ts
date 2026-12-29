/**
 * A SECTION'S PENCIL WEARS A WAITING DRAFT. Where one or more drafts name the section's record, or its page, by `draft.of`, the
 * mark's pencil takes the palette's dirty colour and its words say how many wait.
 */
import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const PAGE = "lar:///ha.ka.ba/garden/notes/a-pencil";
const SECTION = `${PAGE}#/entry`;

describe.skipIf(wikiSkip)(`the section's pencil${skipNote}`, () => {
  let e: TW5Engine;
  const made: string[] = [];
  const draft = (title: string, of: string): void => { made.push(title); e.setTiddler({ title, "draft.of": of, "draft.title": of, text: "" }); };
  const draw = (): string => {
    e.setTiddler({ title: "$:/temp/test/pencil", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}<$transclude $variable="lar-mark-pencil" edits="${SECTION}"/>` });
    return e.wiki.renderTiddler("text/html", "$:/temp/test/pencil");
  };

  beforeAll(async () => { e = await bootTestWiki(); });
  beforeEach(() => { for (const title of made.splice(0)) e.wiki.deleteTiddler(title); });

  test("a section with no draft keeps its quiet pencil", () => {
    draft("Draft of another", `${PAGE}#/other`);
    expect(draw()).not.toContain("lar-mark-waiting");
  });

  test("a draft of the section colours it, and the words count one", () => {
    draft("Draft of the section", SECTION);
    const html = draw();
    expect(html).toContain("lar-mark-waiting");
    expect(html).toMatch(/1 draft waits/);
  });

  test("a draft of its page counts beside the section's own", () => {
    draft("Draft of the page", PAGE);
    expect(draw()).toMatch(/1 draft waits/);
    draft("Draft of the section", SECTION);
    expect(draw()).toMatch(/2 drafts wait/);
  });
});
