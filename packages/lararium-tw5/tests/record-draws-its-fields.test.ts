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

  test("a date field draws as a date, with the value as written on its hover", () => {
    e.setTiddler({ title: "$:/config/garden/frost", text: "x", created: "20261103120000000", modified: "20261103120000000", landed: "20261103120000000", witnessed: "20261227", serial: "2026110312000000099" });
    const html = page("$:/config/garden/frost"), drawn = new Map(lines(html));
    for (const name of ["created", "modified", "landed"]) {
      expect(drawn.get(name), name).toMatch(/November 2026/);
      expect(drawn.get(name), name).not.toContain("20261103120000000");
    }
    expect(html.match(/<span class="lar-record-date" title="20261103120000000">/g)).toHaveLength(3);
    // A value of another shape stands as written, whatever its field's name suggests.
    expect(drawn.get("witnessed")).toBe("20261227");
    expect(drawn.get("serial")).toBe("2026110312000000099");
    e.setTiddler({ title: "$:/config/garden/odd", text: "x", landed: "last spring" });
    expect(new Map(lines(page("$:/config/garden/odd"))).get("landed")).toBe("last spring");
  });

  test("the date reads the field alone: the template names no clock", () => {
    expect(e.wiki.getTiddlerText("lar:///ha.ka.ba/lararium/templates/frame/record-field")).not.toMatch(/<<now|\[now|days\[|relativedate/);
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
