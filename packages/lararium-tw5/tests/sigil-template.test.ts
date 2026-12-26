import { afterEach, beforeAll, describe, expect, test } from "vitest";
import { TW5Engine } from "../src/tw5-vm.js";
import { bootTestWiki, renderWikitext, wikiSkip, skipNote } from "./test-wiki.js";

const KINDS = ["ahu", "aka", "kahea", "kanawai", "kau", "loulou", "pranala", "pranala-header"];
const shipped = (kind: string): string => `lar:///ha.ka.ba/lararium/templates/${kind}/html`;

describe.skipIf(wikiSkip)(`a sigil's template falls through a blank answer${skipNote}`, () => {
  let e: TW5Engine;
  beforeAll(async () => { e = await bootTestWiki(); });
  afterEach(() => { for (const t of ["entry", "mine"]) e.wiki.deleteTiddler(t); });
  const entry = (kind: string, text: string): void => e.wiki.addTiddler({ title: "entry", tags: `lar:///ha.ka.ba/tags/${kind}-template`, "list-before": "", text });
  const picked = (kind: string, uri = "lar:///t/page"): string => renderWikitext(e, `<$text text={{{ [[${uri}]lar.template[${kind}]] }}}/>`).replace(/<[^>]+>/g, "");

  test.each(KINDS)("%s: no answer, and a blank one, reach the shipped template", (kind) => {
    expect(picked(kind)).toBe(shipped(kind));
    entry(kind, "[[nobody]is[tiddler]]"); expect(picked(kind)).toBe(shipped(kind));
    entry(kind, "[[]]"); expect(picked(kind)).toBe(shipped(kind));
  });

  test("an entry reads the address it draws, and answers for that one alone", () => {
    entry("ahu", "[<currentTiddler>match[lar:///t/page#/a]then[mine]]");
    expect([picked("ahu", "lar:///t/page#/a"), picked("ahu", "lar:///t/page#/b")]).toEqual(["mine", shipped("ahu")]);
  });

  test("a template named in the call goes round the cascade", () => {
    e.wiki.addTiddler({ title: "mine", text: "my own drawing" });
    expect(renderWikitext(e, "<<~ aka uri=`lar:///t/page` template=`mine`>>")).toContain("my own drawing");
  });
});
