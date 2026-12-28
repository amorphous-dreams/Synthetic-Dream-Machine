/**
 * A RENAME BY THE CHECK MARK TAKES THE SECTIONS ALONG. TiddlyWiki's navigator writes the new page, relinks while the old one still
 * stands (or never, where the box stays unticked), then deletes the old one. Every section goes with its root on both roads.
 */
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const OLD = "lar:///a.b.c/old", NEW = "lar:///a.b.c/new", DRAFT = `Draft of '${OLD}'`;
const type = "text/memetic-wikitext+tiddlywiki";
const RELINK = JSON.parse(readFileSync(new URL("../offerings/relink/relink-plugin.json", import.meta.url), "utf8")) as Record<string, unknown>;
const call = (page: string, slot: string): string => `<<~ kahea ahu slot=\`${page}${slot}\`>>`;

async function page(draftTitle = NEW, more: Array<Record<string, string>> = []) {
  const { $tw } = await bootTestWiki({ extraPlugins: [RELINK], tiddlers: [
    { title: OLD, type, text: `Root. ${call(OLD, "#/one")}` },
    { title: `${OLD}#/one`, type, text: `One. ${call(OLD, "#/one/deep")}` },
    { title: `${OLD}#/one/deep`, type, text: "Deep." },
    { title: `${OLD}er#/one`, type, text: "Another page's." },
    { title: DRAFT, type, text: `Root, edited. ${call(OLD, "#/one")}`, "draft.of": OLD, "draft.title": draftTitle },
    { title: "Reader", text: `[[root|${OLD}]] [[one|${OLD}#/one]]` },
    ...more,
  ] });
  const tw = $tw as any;
  tw.utils.confirm = () => true;
  const save = (relink: "yes" | "no", wiki = tw.wiki): void => {
    const root = wiki.makeWidget(wiki.parseText("text/vnd.tiddlywiki", `<$navigator story="$:/StoryList" history="$:/HistoryList" relinkOnRename="${relink}"/>`));
    root.render(tw.fakeDocument.createElement("div"), null);
    const find = (widget: any): any => widget.handleSaveTiddlerEvent ? widget : (widget.children ?? []).map(find).find(Boolean);
    find(root).handleSaveTiddlerEvent({ param: DRAFT, paramObject: { suppressNavigation: "yes" } });
  };
  return { tw, wiki: tw.wiki, save, text: (title: string, wiki = tw.wiki): string | undefined => wiki.getTiddler(title)?.fields.text };
}

describe.skipIf(wikiSkip)(`the check mark renames a page and its sections together${skipNote}`, () => {
  test.each(["yes", "no"] as const)("the relink box reads %s", async (relink) => {
    const { wiki, save, text } = await page();
    save(relink);
    expect(wiki.filterTiddlers(`[prefix[${OLD}#]] [[${OLD}]is[tiddler]]`)).toEqual([]);
    expect([text(NEW), text(`${NEW}#/one`), text(`${NEW}#/one/deep`)]).toEqual([`Root, edited. ${call(NEW, "#/one")}`, `One. ${call(NEW, "#/one/deep")}`, "Deep."]);
    expect(text(`${OLD}er#/one`)).toBe("Another page's.");
    // The box decides for the readers, and for a section's readers as for the root's.
    const at = relink === "yes" ? NEW : OLD;
    expect(text("Reader")).toBe(`[[root|${at}]] [[one|${at}#/one]]`);
  });

  test("a save under the same name moves nothing", async () => {
    const { save, text } = await page(OLD);
    save("yes");
    expect([text(OLD), text(`${OLD}#/one`), text("Reader")]).toEqual([`Root, edited. ${call(OLD, "#/one")}`, `One. ${call(OLD, "#/one/deep")}`, `[[root|${OLD}]] [[one|${OLD}#/one]]`]);
  });

  test.each(["yes", "no"] as const)("a section the other page already holds keeps its words, and ours waits beside it whole (relink %s)", async (relink) => {
    const { wiki, save, text } = await page(NEW, [{ title: NEW, type, text: "Theirs." }, { title: `${NEW}#/one`, type, text: "Their one." }]);
    save(relink);
    expect([text(`${NEW}#/one`), text(`${OLD}#/one`), text(`${NEW}#/one/deep`)]).toEqual(["Their one.", undefined, "Deep."]);
    const waits = wiki.filterTiddlers(`[draft.of[${NEW}#/one]has[lar-conflict-actor]]`);
    expect(waits.map((title: string) => wiki.getTiddler(title).fields).map((f: any) => [f.text, f["draft.title"], f["lar-conflict-actor"]]))
      .toEqual([[`One. ${call(NEW, "#/one/deep")}`, `${NEW}#/one`, OLD]]);
  });

  test("the question before an overwrite names the sections the standing page holds, and stays the stock one where it holds none", async () => {
    const asked = async (more: Array<Record<string, string>>): Promise<string> => {
      const { tw, save } = await page(NEW, [{ title: NEW, type, text: "Theirs." }, { title: `${NEW}er#/far`, type, text: "Another page's." }, ...more]);
      let question = "";
      tw.utils.confirm = (words: string) => { question = words; return false; };
      save("no");
      return question.trim();
    };
    const stock = `Do you wish to overwrite the tiddler "${NEW}"?`;
    expect(await asked([])).toBe(stock);
    expect(await asked([{ title: `${NEW}#/two`, type, text: "Two." }, { title: `${NEW}#/one`, type, text: "One." }]))
      .toBe(`${stock} Its sections stay (/one, /two), and the page draws those your words call. Yours join them; where both hold a section of one name, theirs stands and yours waits beside it.`);
  });

  test("a draft waiting on a section, or on the page, follows it; its own title stays, and a draft titled elsewhere keeps that title", async () => {
    const half = { type, text: "Half typed." };
    const { wiki, save } = await page(NEW, [
      { title: "Draft of one", ...half, "draft.of": `${OLD}#/one`, "draft.title": `${OLD}#/one` },
      { title: "Draft of deep", ...half, "draft.of": `${OLD}#/one/deep`, "draft.title": "Elsewhere" },
      { title: "Draft of the page, by disk", ...half, "draft.of": OLD, "draft.title": OLD },
      { title: "Draft of another", ...half, "draft.of": `${OLD}er#/one`, "draft.title": `${OLD}er#/one` },
    ]);
    save("no");
    const at = (title: string): unknown[] => { const f = wiki.getTiddler(title).fields; return [f["draft.of"], f["draft.title"], f.text]; };
    expect(at("Draft of one")).toEqual([`${NEW}#/one`, `${NEW}#/one`, "Half typed."]);
    expect(at("Draft of deep")).toEqual([`${NEW}#/one/deep`, "Elsewhere", "Half typed."]);
    expect(at("Draft of the page, by disk")).toEqual([NEW, NEW, "Half typed."]);
    expect(at("Draft of another")).toEqual([`${OLD}er#/one`, `${OLD}er#/one`, "Half typed."]);
  });

  test("a new name reads the pages that hold the old one, and none besides", async () => {
    const { wiki, save, text } = await page();
    const index = wiki.getIndexer("RelinkIndexer");
    index.lookup(OLD);
    // A link written after the index stood counts too.
    wiki.addTiddler({ title: "A late reader", type: "text/vnd.tiddlywiki", text: `[[${OLD}#/one]]` });
    let walks = 0;
    const every = wiki.getRelinkableTitles;
    wiki.getRelinkableTitles = function (this: unknown) { walks++; return every.call(this); };
    save("yes");
    expect([walks, text("A late reader")]).toEqual([0, `[[${NEW}#/one]]`]);
  });

  test("a draft in a wiki beside the page moves sections there", async () => {
    const { tw, wiki, save, text } = await page();
    const beside = new tw.Wiki();
    for (const title of [OLD, `${OLD}#/one`, `${OLD}#/one/deep`, DRAFT]) beside.addTiddler(wiki.getTiddler(title).fields);
    wiki.deleteTiddler(DRAFT);
    ((tw.lares ??= {}).wikis = { list: () => [{ wiki: beside }] });
    save("no", beside);
    expect([text(`${NEW}#/one`, beside) !== undefined, text(`${OLD}#/one`, beside), text(`${OLD}#/one`) !== undefined]).toEqual([true, undefined, true]);
  });
});
