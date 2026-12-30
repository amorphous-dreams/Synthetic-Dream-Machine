/**
 * A DRAFT COUNTS AS MINE ON ANY WIKI. Which drafts a reader may call their own asks nothing of a house: the draft's own title, and
 * the name the wiki holds in the core's `$:/status/UserName`. So `lar.draft.mine` and `lar.draft.by` rest in the grammar
 * (filters/lar-draft-owner), and a wiki on the grammar alone answers as a house does.
 *
 * THE LIMIT, NAMED. The rule hears a drafter only as a house's 12-character key. The core's own "Draft of 'X' by Mara" names
 * nobody the rule can hear, so on a raw wiki every such draft counts as the reader's own: fine for a file one person holds.
 *
 * Meme: lar:///ha.ka.ba/course/the-grammar-stands-on-a-raw-wiki
 */
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const ME = "0123456789ab", OTHER = "ba9876543210";
const UNNAMED = "Draft of 'Room 4'", MINE = `Draft of 'Room 4' by ${ME}`, THEIRS = `Draft of 'Room 4' by ${OTHER}`, CORE = "Draft of 'Room 4' by Mara", PAGE = "Room 4";
const seed = (e: TW5Engine): void => {
  e.setTiddler({ title: "$:/status/UserName", text: ME });
  e.setTiddler({ title: PAGE, text: "words" });
  for (const title of [UNNAMED, MINE, THEIRS, CORE]) e.setTiddler({ title, "draft.of": PAGE, "draft.title": PAGE, text: "words" });
};
type Wiki = TW5Engine["wiki"] & { getFilterOperators(): Record<string, unknown> };

describe.skipIf(wikiSkip)(`a draft counts as mine on any wiki${skipNote}`, () => {
  let raw: TW5Engine, house: TW5Engine;
  beforeAll(async () => { raw = await bootTestWiki({ skins: "grammar" }); house = await bootTestWiki(); seed(raw); seed(house); });

  test("a wiki on the grammar alone answers: a draft naming nobody and a draft naming the reader count, another's key does not", () => {
    expect(raw.wiki.filterTiddlers("[plugin-type[plugin]]")).not.toContain("lar:///ha.ka.ba/lararium/plugins/lares/lararium");
    expect(raw.wiki.filterTiddlers("[all[tiddlers]lar.draft.mine[]sort[]]")).toEqual([UNNAMED, CORE, MINE].sort());
    expect(raw.wiki.filterTiddlers(`[[${THEIRS}]lar.draft.by[]]`)).toEqual([OTHER]);
  });

  test("the limit: the core's own named draft reads as nobody's, so it counts as the reader's", () => {
    expect(raw.wiki.filterTiddlers(`[[${CORE}]lar.draft.by[]]`)).toEqual([]);
    expect(raw.wiki.filterTiddlers(`[[${CORE}]lar.draft.mine[]]`)).toEqual([CORE]);
  });

  test("a house gives the same answer, and one module alone declares each operator", () => {
    expect(house.wiki.filterTiddlers("[all[tiddlers]lar.draft.mine[]sort[]]")).toEqual([UNNAMED, CORE, MINE].sort());
    for (const operator of ["lar.draft.mine", "lar.draft.by"]) {
      expect(Object.keys((house.wiki as Wiki).getFilterOperators())).toContain(operator);
      const declares = house.wiki.filterTiddlers("[all[shadows]module-type[filteroperator]]").filter((title) => String(house.wiki.getTiddler(title)?.fields.text ?? "").includes(`"${operator}"`));
      expect(declares).toEqual(["lar:///ha.ka.ba/lararium/tw5/filters/lar-draft-owner"]);
    }
  });
});
