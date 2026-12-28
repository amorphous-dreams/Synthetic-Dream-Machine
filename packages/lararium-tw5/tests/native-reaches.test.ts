import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, test } from "vitest";
import { viewOfReach, weighReach } from "../src/reader-view.js";
import type { TW5Engine } from "../src/tw5-vm.js";
import { bootTestWiki, wikiSkip, skipNote } from "./test-wiki.js";

describe.skipIf(wikiSkip)(`lar references through the wiki filter${skipNote}`, () => {
  let engine: TW5Engine;
  const source = "lar:///ha.ka.ba/memory/state/source";
  const target = "lar:///ha.ka.ba/memory/state/target";
  beforeAll(async () => {
    engine = await bootTestWiki({ tiddlers: [{ title: source, text: `[[${target}]] See ${target}#/slot, <<~ go to=\`${target}\`>>` }] });
  });
  test("out retains fragments, trims punctuation, and reads links and sigils", () => {
    expect(engine.wiki.filterTiddlers(`[[${source}]lar.refs:out[]]`)).toEqual([target, `${target}#/slot`]);
  });
  test("in finds a prose reference to a root", () => {
    expect(engine.wiki.filterTiddlers(`[[${target}]lar.refs:in[]]`)).toContain(source);
  });
  test("code examples do not create edges; punctuation preserves address contents", () => {
    const title = "lar:///x.y.z/examples";
    engine.wiki.addTiddler({ title, text: "`lar:///x.y.z/inline`\n```text\nlar:///x.y.z/fenced\n```\nSee lar:///x.y.z/a(b). and 'lar:///x.y.z/don't'" });
    expect(engine.wiki.filterTiddlers(`[[${title}]lar.refs:out[]]`)).toEqual(["lar:///x.y.z/a(b)", "lar:///x.y.z/don't"]);
  });
  test("an unknown part refuses, and shows the calls that work", () => {
    expect(() => engine.wiki.filterTiddlers(`[[${source}]lar.refs:unknown[]]`)).toThrow(/lar\.refs:in\[\]/);
  });
});

/**
 * `lar.refs` walks the pages itself. These pin where Relink's index and the tag index answer otherwise, so a cut onto either
 * one shows which answer it moves.
 */
describe.skipIf(wikiSkip)(`lar.refs beside Relink's index and the tag index${skipNote}`, () => {
  const relink = JSON.parse(readFileSync(new URL("../offerings/relink/relink-plugin.json", import.meta.url), "utf8")) as Record<string, unknown>;
  const target = "lar:///x.y.z/target";
  const far = "lar://other/x.y.z/target";
  type Indexed = TW5Engine["wiki"] & {
    getTiddlerRelinkBackreferences(title: string): Record<string, string[]>;
    getTiddlerRelinkReferences(title: string): Record<string, string[]>;
    getTiddlersWithTag(tag: string): string[];
  };
  let wiki: Indexed;
  const ask = (filter: string): string[] => wiki.filterTiddlers(filter);
  const sorted = (titles: string[]): string[] => [...titles].sort();
  beforeAll(async () => {
    const engine = await bootTestWiki({ extraPlugins: [relink], tiddlers: [
      { title: target, text: "" },
      { title: "link", text: `[[${target}]]` }, { title: "bare", text: `see ${target}.` },
      { title: "sigil", text: `<<~ go to=\`${target}\`>>` }, { title: "slot", text: `see ${target}#/slot` },
      { title: "comment", text: `<!-- ${target} -->` }, { title: "plain-type", type: "text/plain", text: target },
      { title: "json-type", type: "application/json", text: JSON.stringify({ at: target }) },
      { title: "realm", text: `elyncia:${target}` }, { title: "far", text: `see ${far}` },
      { title: "field", about: target, text: "" }, { title: "listed", list: target, text: "" },
      { title: "tagged", tags: target, text: "" },
      { title: "lar:///x.y.z/ordered", list: "second first", text: "" },
      { title: "first", tags: "lar:///x.y.z/ordered", text: "" }, { title: "second", tags: "lar:///x.y.z/ordered", text: "" },
      { title: "lar:///x.y.z/field-only", text: "" }, { title: "pointer", about: "lar:///x.y.z/field-only", text: "" },
    ] });
    wiki = engine.wiki as Indexed;
  });

  test("in: the text's addresses, where Relink reads some and fields besides", () => {
    const ours = ask(`[[${target}]lar.refs:in[]]`);
    const theirs = Object.keys(wiki.getTiddlerRelinkBackreferences(target));
    expect(sorted(ours)).toEqual(["bare", "comment", "json-type", "link", "plain-type", "realm", "sigil", "slot"]);
    expect(sorted(theirs)).toEqual(["bare", "field", "link", "listed", "sigil", "slot", "tagged"]);
  });

  test("out and in: an address of another wiki, which Relink never reports", () => {
    expect(ask("[[far]lar.refs:out[]]")).toEqual([far]);
    expect(Object.keys(wiki.getTiddlerRelinkReferences("far"))).toEqual([]);
    expect(ask(`[[${far}]lar.refs:in[]]`)).toEqual(["far"]);
    expect(Object.keys(wiki.getTiddlerRelinkBackreferences(far))).toEqual([]);
  });

  test("unreached: a page only a field names stands unreached to lar.refs, and reached to Relink", () => {
    expect(ask("[[lar:///x.y.z/field-only]lar.refs:unreached[]]")).toEqual(["lar:///x.y.z/field-only"]);
    expect(Object.keys(wiki.getTiddlerRelinkBackreferences("lar:///x.y.z/field-only"))).toEqual(["pointer"]);
  });

  test("tagged: the tag index holds the same pages, in the tag page's own order", () => {
    expect(ask("[[lar:///x.y.z/ordered]lar.refs:tagged[]]")).toEqual(["first", "second"]);
    expect(wiki.getTiddlersWithTag("lar:///x.y.z/ordered")).toEqual(["second", "first"]);
  });

  test("a reader's view names only the citers it shows", async () => {
    const reach = await weighReach(wiki, "home", async () => true, { layerIds: [], standsNow: () => null });
    const view = viewOfReach(wiki, { ...reach, key: "hides", visible: (title: string) => title !== "link" && title !== "tagged" }, null);
    expect(view.filterTiddlers(`[[${target}]lar.refs:in[]]`)).toContain("bare");
    expect(view.filterTiddlers(`[[${target}]lar.refs:in[]]`)).not.toContain("link");
    expect(view.filterTiddlers(`[[${target}]lar.refs:tagged[]]`)).toEqual([]);
  });
});
