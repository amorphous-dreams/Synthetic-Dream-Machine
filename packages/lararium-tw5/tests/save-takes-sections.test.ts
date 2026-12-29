/**
 * A RENAME BY THE CHECK MARK TAKES THE SECTIONS ALONG. TiddlyWiki's navigator writes the new page, relinks while the old one still
 * stands (or never, where the box stays unticked), then deletes the old one. Every section goes with its root on both roads.
 */
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { forwarderText, relinkCaught } from "../src/relink-caught.js";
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
    expect(wiki.filterTiddlers(`[prefix[${OLD}#]]`)).toEqual([]);
    expect([text(NEW), text(`${NEW}#/one`), text(`${NEW}#/one/deep`)]).toEqual([`Root, edited. ${call(NEW, "#/one")}`, `One. ${call(NEW, "#/one/deep")}`, "Deep."]);
    expect(text(`${OLD}er#/one`)).toBe("Another page's.");
    // The box decides for the readers, and for a section's readers as for the root's.
    const at = relink === "yes" ? NEW : OLD;
    expect(text("Reader")).toBe(`[[root|${at}]] [[one|${at}#/one]]`);
  });

  test("ticked, the box follows every reference the door's own pass follows", async () => {
    const readers = [
      { title: "Tagged", tags: `[[${OLD}]] other`, list: `[[${OLD}#/one]] [[${OLD}]]`, text: "" },
      { title: "Pointed", about: OLD, "caused-by": `${OLD}#/one`, "forward-to": OLD, text: forwarderText(OLD) },
      { title: "Drawn", text: `{{${OLD}}} <$link to="${OLD}#/one">x</$link> <$list filter="[[${OLD}]tagging[]]"/>` },
      { title: "Sigil", type, text: `${call(OLD, "#/one")} <<~ loulou uri=\`${OLD}\`>>` },
    ];
    const box = await page(NEW, readers), door = await page(NEW, readers);
    const caught = relinkCaught(door.wiki, [OLD, `${OLD}#/one`, `${OLD}#/one/deep`].map((title) => [title, NEW + title.slice(OLD.length)] as const));
    box.save("yes");
    for (const { title } of readers) {
      const { modified: _at, modifier: _by, ...now } = box.wiki.getTiddler(title).getFieldStrings();
      const { modified: _then, modifier: _who, ...due } = caught.get(title)!.getFieldStrings();
      expect(now).toEqual(due);
      expect(JSON.stringify(now)).not.toContain(OLD);
    }
  });

  test("ticked, the old address keeps the forwarder the door lays; unticked, it leaves", async () => {
    const ticked = await page(), plain = await page();
    ticked.save("yes");
    plain.save("no");
    expect(ticked.wiki.getTiddler(OLD)?.fields).toMatchObject({ type: "text/vnd.tiddlywiki", text: forwarderText(NEW), "forward-to": NEW });
    expect(plain.wiki.getTiddler(OLD)).toBeUndefined();
  });

  test("ticked, a second new name carries the first forwarder along", async () => {
    const { wiki, save } = await page();
    save("yes");
    const last = "lar:///a.b.c/last";
    wiki.addTiddler({ ...wiki.getTiddler(NEW).fields, title: DRAFT, "draft.of": NEW, "draft.title": last });
    save("yes");
    // Relink writes a followed title in the shortest quotes it fits.
    for (const left of [OLD, NEW]) expect(wiki.getTiddler(left).fields).toMatchObject({ text: expect.stringMatching(/^<\$transclude \$tiddler=`+lar:\/\/\/a\.b\.c\/last`+ mode="block"\/>$/), "forward-to": last });
  });

  test("ticked, no forwarder stands for a declined overwrite, a page that never stood, a section, a system title or a shadow", async () => {
    const declined = await page(NEW, [{ title: NEW, type, text: "Theirs." }]);
    declined.tw.utils.confirm = () => false;
    declined.save("yes");
    expect(declined.text(OLD)).toContain("Root.");
    const { tw, wiki, save } = await page();
    const renamed = (from: string, to: string): unknown => {
      wiki.addTiddler({ title: DRAFT, text: "Words.", "draft.of": from, "draft.title": to });
      save("yes");
      expect(wiki.getTiddler(to).fields.text).toBe("Words.");
      return wiki.getTiddler(from)?.fields["forward-to"];
    };
    expect(renamed("Never stood", "Stands now")).toBeUndefined();
    expect(renamed(`${OLD}#/one/deep`, `${OLD}#/one/far`)).toBeUndefined();
    wiki.addTiddler({ title: "$:/config/mine", text: "Words." });
    expect(renamed("$:/config/mine", "$:/config/yours")).toBeUndefined();
    const shadow = wiki.filterTiddlers("[all[shadows]prefix[lar:]!is[tiddler]!has[draft.of]limit[1]]")[0];
    wiki.addTiddler(new tw.Tiddler(wiki.getTiddler(shadow), { text: "Mine over the plugin's." }));
    expect([renamed(shadow, "Off the shadow"), wiki.tiddlerExists(shadow), wiki.isShadowTiddler(shadow)]).toEqual([undefined, false, true]);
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

  test("ticked, a draft waiting on a section, or on the page, follows it as any reader does; a draft titled elsewhere keeps that title", async () => {
    const half = { type, text: "Half typed." };
    const { wiki, save } = await page(NEW, [
      { title: "Draft of one", ...half, "draft.of": `${OLD}#/one`, "draft.title": `${OLD}#/one` },
      { title: "Draft of deep", ...half, "draft.of": `${OLD}#/one/deep`, "draft.title": "Elsewhere" },
      { title: "Draft of the page, by disk", ...half, "draft.of": OLD, "draft.title": OLD },
      { title: "Draft of another", ...half, "draft.of": `${OLD}er#/one`, "draft.title": `${OLD}er#/one` },
    ]);
    save("yes");
    const at = (title: string): unknown[] => { const f = wiki.getTiddler(title).fields; return [f["draft.of"], f["draft.title"], f.text]; };
    expect(at("Draft of one")).toEqual([`${NEW}#/one`, `${NEW}#/one`, "Half typed."]);
    expect(at("Draft of deep")).toEqual([`${NEW}#/one/deep`, "Elsewhere", "Half typed."]);
    expect(at("Draft of the page, by disk")).toEqual([NEW, NEW, "Half typed."]);
    expect(at("Draft of another")).toEqual([`${OLD}er#/one`, `${OLD}er#/one`, "Half typed."]);
  });

  test("the engine's own rename carries a waiting draft by the same setting; unticked, a draft stays where it stood, its words whole", async () => {
    const waits = { title: "Draft by disk", type, text: "Half typed.", "draft.of": OLD, "draft.title": OLD }, own = await page(NEW, [waits]), left = await page(NEW, [waits]);
    own.wiki.renameTiddler(OLD, NEW);
    left.save("no");
    const at = ({ wiki }: typeof own): unknown[] => { const f = wiki.getTiddler("Draft by disk").fields; return [f["draft.of"], f["draft.title"], f.text]; };
    expect(at(own)).toEqual([NEW, NEW, "Half typed."]);
    expect(at(left)).toEqual([OLD, OLD, "Half typed."]);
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
