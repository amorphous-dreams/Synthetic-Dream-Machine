/**
 * A PAGE TAKES ITS SECTIONS ALONG, AND DRAWS THEM UNDER ANY TITLE. TiddlyWiki's export button names one tiddler, so a cut page left with
 * its calls and none of its sections' words (lar:///ha.ka.ba/kina/an-exported-page-leaves-its-sections). The button's own filter now
 * names the sections too. A page with a plain title keeps short calls, and a section inside a section draws there
 * (lar:///ha.ka.ba/kina/a-nested-section-hides-under-a-plain-title).
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const TYPE = "text/memetic-wikitext+tiddlywiki", BUTTON = "$:/core/ui/Buttons/export-tiddler";
const ahu = (slot: string, words: string): string => `<<~ ahu slot=\`${slot}\`>>\n\n${words}\n\n<<~/ahu>>`;
type Fields = Record<string, unknown>;

describe.skipIf(wikiSkip).each(["Plain Name", "lar:///ha.ka.ba/garden/notes/carried"])(`a page exports its sections, titled %s${skipNote}`, (page) => {
  let e: TW5Engine;
  const filterOf = (text: string): string => /exportFilter=`([^`]*)`/.exec(text)![1]!.replaceAll("$(currentTiddler)$", page);
  const said = (template: string, filter: string): string => (e.wiki as unknown as { renderTiddler(as: string, title: string, options: object): string }).renderTiddler("text/plain", template, { variables: { exportFilter: filter } });

  beforeAll(async () => {
    e = await bootTestWiki({ skins: "grammar" });
    const tw = e.$tw as unknown as { hooks: { invokeHook(name: string, next: unknown): unknown }; Tiddler: new (fields: Fields) => unknown };
    e.wiki.addTiddler(tw.hooks.invokeHook("th-importing-tiddler", new tw.Tiddler({ title: page, type: TYPE,
      text: `! Soup\n\n${ahu("#/salt", "Two salts.")}\n\n${ahu("#/pot", `A pot.\n\n${ahu("#/pot/lid", "Its lid.")}`)}` })) as Fields);
    e.setTiddler({ title: `${page} kin`, text: "Another page." });
  });

  test("the button's filter names the page and its sections, and no neighbour", () => {
    const filter = filterOf(e.wiki.getTiddlerText(BUTTON)!);
    expect(e.wiki.filterTiddlers(filter).filter((title) => !title.includes("/$"))).toEqual([page, `${page}#/pot`, `${page}#/pot/lid`, `${page}#/salt`]);
    const json = said("$:/core/templates/exporters/JsonFile", filter);
    for (const words of ["Two salts.", "A pot.", "Its lid."]) expect(json).toContain(words);
  });

  test("the .mem export writes the page once, every section inside it", () => {
    const mem = said("lar:///ha.ka.ba/lararium/exporters/memetic-wikitext", filterOf(e.wiki.getTiddlerText(BUTTON)!));
    for (const words of ["! Soup", "Two salts.", "A pot.", "Its lid."]) expect(mem.split(words).length - 1, words).toBe(1);
  });

  test("every section draws, one inside another too", () => {
    e.setTiddler({ title: "$:/temp/test/draws", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}\n<$tiddler tiddler="${page}"><$transclude $tiddler="$:/core/ui/ViewTemplate/body" $mode="block"/></$tiddler>` });
    const html = e.wiki.renderTiddler("text/html", "$:/temp/test/draws");
    for (const words of ["Two salts.", "A pot.", "Its lid."]) expect(html).toContain(words);
  });

  test("our button differs from TiddlyWiki's own in its filter alone", () => {
    const core = readFileSync(join(dirname(createRequire(import.meta.url).resolve("tiddlywiki-pristine/package.json")), "core/ui/ViewToolbar/export-tiddler.tid"), "utf8");
    const plain = (text: string): string => text.replace(/<!--[\s\S]*?-->\n/, "").replace(/exportFilter=`[^`]*`/, "").trim();
    expect(plain(readFileSync(join(import.meta.dirname, "../tiddlers/export-takes-sections.tid"), "utf8"))).toBe(plain(core));
  });
});
