/**
 * A RECORD DRAWS ITS FIELDS. A page of the record kind (`lar.kind`: a declared `lar-kind: record`, a `$:/config/` or `$:/state/`
 * title, a temporary title) holds a value more than prose, so its body draws as the core's own field table: the text first,
 * then every other field by name. The tag pills stand down, since the table lists the tags. A document and a tool keep their
 * own bodies.
 */
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const RECORD = "$:/config/garden/depth", DECLARED = "lar:///ha.ka.ba/garden/ledger/first-frost";

describe.skipIf(wikiSkip)(`a record's body${skipNote}`, () => {
  let e: TW5Engine;
  const page = (title: string): string => {
    e.setTiddler({ title: "$:/temp/test/draws", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]]\n<$tiddler tiddler="${title}"><$transclude $tiddler="$:/core/ui/ViewTemplate" $mode="block"/></$tiddler>` });
    return e.wiki.renderTiddler("text/html", "$:/temp/test/draws");
  };
  const plain = (html: string): string => html.replace(/<[^>]*>/g, "").trim();
  /** Each line of the table as `[name, value]`, in drawn order. */
  const lines = (html: string): Array<[string, string]> => {
    const table = html.match(/<table class="tc-view-field-table lar-record">[\s\S]*?<\/table>/)?.[0] ?? "";
    return [...table.matchAll(/<td class="tc-view-field-name">([\s\S]*?)<\/td><td class="tc-view-field-value">([\s\S]*?)<\/td>/g)].map((hit) => [plain(hit[1]!), plain(hit[2]!)]);
  };

  beforeAll(async () => {
    e = await bootTestWiki();
    e.setTiddler({ title: RECORD, text: "3", caption: "How deep the beds run", tags: "garden [[two words]]" });
    e.setTiddler({ title: DECLARED, "lar-kind": "record", text: "''bold'' {{!!title}}", witnessed: "20261227" });
    e.setTiddler({ title: "$:/state/garden/gate", text: "" });
    e.setTiddler({ title: "lar:///ha.ka.ba/garden/notes/first-seed", text: "Seed words.", tags: "garden" });
  });

  test("the text leads the table, then every other field by name, and the title stays in the headline alone", () => {
    expect(lines(page(RECORD))).toEqual([["text", "3"], ["caption", "How deep the beds run"], ["tags", "garden [[two words]]"]]);
  });

  test("a value draws as written: no wikitext runs inside the table", () => {
    const drawn = lines(page(DECLARED));
    expect(drawn[0]).toEqual(["text", "''bold'' {{!!title}}"]);
    expect(drawn.map(([name]) => name)).toEqual(["text", "lar-kind", "witnessed"]);
  });

  test("a record with no text draws no text line, and a record with no field beyond its title says so in one line", () => {
    const html = page("$:/state/garden/gate");
    expect(lines(html)).toEqual([]);
    expect(html).toContain(`<div class="lar-record-bare">`);
    expect(html).not.toContain(`<table class="tc-view-field-table lar-record">`);
  });

  test("a record title that holds no page keeps the core's own body", () => {
    const html = page("$:/state/garden/never-made");
    expect(html).not.toContain("lar-record");
  });

  test("a record wears no tag pills; a document keeps its pills and its own body", () => {
    expect(page(RECORD)).not.toContain("tc-tag-label");
    const document = page("lar:///ha.ka.ba/garden/notes/first-seed");
    expect(document).toContain("tc-tag-label");
    expect(document).not.toContain("lar-record");
    expect(document).toContain("Seed words.");
  });
});
