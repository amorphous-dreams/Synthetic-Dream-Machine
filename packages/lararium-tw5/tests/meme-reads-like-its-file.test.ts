/**
 * A MEME IN THE STORY RIVER READS LIKE ITS FILE (lar:///ha.ka.ba/memory/rulings/a-meme-reads-like-its-file).
 *
 * The page draws a meme whole and in file order, each carrier boundary a quiet mark whose hover holds the literal sigil the file
 * holds there. The proof compares the drawn marks against the file the same records recompose to (`recomposeMeme`): every hover
 * text stands in that file, and the hovers follow the file's own order. The page spells no sigil, so a mark the writer never
 * minted fails here.
 */
import { describe, test, expect, beforeAll } from "vitest";
import { frameCarrier, markSigil, sealSigil, CARRIER_DECLARATION } from "@lararium/memetic-frame";
import { TW5Engine } from "../src/tw5-vm.js";
import { deserializeCarrier } from "../src/deserializer.js";
import { recomposeMeme } from "../src/meme-project.js";
import { bootTestWiki, GLOBAL_IMPORT, wikiSkip, skipNote } from "./test-wiki.js";

const ROOT = "lar:///test/reads-like-its-file";
const BODY = [
  "```toml meta", `title = "${ROOT}"`, 'type = "text/memetic-wikitext+tiddlywiki"', 'role = "a page for the marks"', "```", "",
  "! A page", "",
  "<<~ ahu slot=`#/first`>>", "", "The first section.", "", "<<~/ahu>>", "",
  "Words between.", "",
  "<<fragment slot=`#/second`>>", "", "The second section, in the older spelling.", "", "<</fragment>>",
].join("\n");
const FILE = frameCarrier({ head: { uri: ROOT, namespace: "⊙" }, body: BODY });

/** Text TiddlyWiki wrote into HTML, read back. */
const plain = (html: string): string => html.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#96;/g, "`").replace(/&amp;/g, "&");
/** The text of every hover tip in a render, in drawn order. */
const tips = (html: string): string[] => [...html.matchAll(/<span class="lar-mark-sigil">([\s\S]*?)<\/span>/g)].map((m) => plain(m[1]!));

/** The file a second wiki-free pass yields: the records of `text` recomposed through a plain reader. */
function rereadFile(text: string): string | null {
  const records = new Map(deserializeCarrier(text, { title: ROOT }).records.map((record) => [String((record as Record<string, unknown>)["title"]), record as Record<string, string>]));
  return recomposeMeme({ getTiddler: (title: string) => (records.has(title) ? { fields: records.get(title)! } : undefined) } as never, ROOT);
}

describe.skipIf(wikiSkip)(`a meme in the river reads like its file${skipNote}`, () => {
  let e: TW5Engine, file: string;
  const draw = (title: string, template: string): string => {
    e.setTiddler({ title: "lar:///test/draws", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}<$tiddler tiddler="${title}"><$transclude $tiddler="${template}" $mode="block"/></$tiddler>` });
    return e.wiki.renderTiddler("text/html", "lar:///test/draws");
  };
  const body = (title: string): string => {
    const picked = e.wiki.filterTiddlers(`[[${title}]] :cascade[all[shadows+tiddlers]tag[$:/tags/ViewTemplateBodyFilter]!is[draft]get[text]]`)[0]!;
    return draw(title, picked);
  };
  beforeAll(async () => {
    e = await bootTestWiki();
    for (const record of deserializeCarrier(FILE, { title: ROOT }).records) e.setTiddler(record as Record<string, string>);
    file = recomposeMeme(e.wiki, ROOT)!;
  });

  test("the records recompose to a framed file, the page's measure, and that file reads back to itself", () => {
    expect(file.startsWith(CARRIER_DECLARATION)).toBe(true);
    const again = rereadFile(file);
    expect(again).toBe(file);
  });

  test("the root draws its file's marks in file order, each hover the literal sigil the file holds", () => {
    const html = body(ROOT), drawn = tips(html);
    // The page draws the closing mark bare; the file's own carries the check over its framed span.
    const sealed = file.match(/^<<\^ code=`&#x0003;` bcc=`[^`]+`>>$/m)![0];
    expect(sealSigil(sealed.match(/bcc=`([^`]+)`/)![1]!)).toBe(sealed);
    const measure = file.replace(sealed, markSigil("ETX"));
    let at = 0;
    for (const tip of drawn) {
      const found = measure.indexOf(tip, at);
      expect(found, `the file holds ${JSON.stringify(tip)} after offset ${at}`).toBeGreaterThanOrEqual(0);
      at = found + tip.length;
    }
    expect(drawn[0]).toBe(CARRIER_DECLARATION);
    expect(drawn).toHaveLength(9);
    expect(drawn.slice(3, 7)).toEqual(["<<~ ahu slot=`#/first`>>", "<<~/ahu>>", "<<fragment slot=`#/second`>>", "<</fragment>>"]);
    // The words stand between their marks, in the file's order.
    const order = ["A page", "The first section.", "Words between.", "The second section"].map((words) => html.indexOf(words));
    expect(order.every((offset, i) => offset > 0 && (i === 0 || offset > order[i - 1]!))).toBe(true);
  });

  test("the root's meta fence rests folded, in the file's own words", () => {
    const fold = body(ROOT).match(/<details class="lar-meme-meta"><summary[^>]*>meta<\/summary><pre>([\s\S]*?)<\/pre><\/details>/)![1]!;
    expect(file).toContain(plain(fold));
    expect(plain(fold).startsWith("```toml meta\n")).toBe(true);
  });

  test("an edges section in a meme body draws once", () => {
    const title = "lar:///test/one-edges";
    const source = frameCarrier({ head: { uri: title, namespace: "⊙" }, body: `! Root\n\n<<~ ahu slot=\`#/edges\`>>\n\nOne edge witness.\n\n<<~/ahu>>` });
    for (const record of deserializeCarrier(source, { title }).records) e.setTiddler(record as Record<string, string>);
    const html = body(title);
    expect(html.match(/One edge witness\./g)).toHaveLength(1);
    expect(html.match(/data-uri="lar:\/\/\/test\/one-edges#\/edges"/g)).toHaveLength(1);
  });

  test("a section drawn alone wears the same frame and marks", () => {
    const html = body(`${ROOT}#/first`);
    expect(tips(html)).toEqual(["<<~ ahu slot=`#/first`>>", "<<~/ahu>>"]);
    expect(html).toContain(">#/first</a>");
  });

  test("the edit template draws the same mark above its box; CONTROL: a plain note draws none", () => {
    const EDIT = "lar:///ha.ka.ba/lararium/templates/meme/edit-mark";
    e.setTiddler({ title: "Draft of the section", "draft.of": `${ROOT}#/second`, "draft.title": `${ROOT}#/second`, text: "x" });
    e.setTiddler({ title: "Draft of the root", "draft.of": ROOT, "draft.title": ROOT, text: "x" });
    e.setTiddler({ title: "A plain note", text: "x" });
    e.setTiddler({ title: "Draft of a note", "draft.of": "A plain note", "draft.title": "A plain note", text: "x" });
    expect(tips(draw("Draft of the section", EDIT))).toEqual(["<<fragment slot=`#/second`>>"]);
    expect(tips(draw("Draft of the root", EDIT))).toEqual(tips(body(ROOT)).slice(0, 3));
    expect(draw("Draft of a note", EDIT)).not.toContain("lar-mark");
    expect(body("A plain note")).not.toContain("lar-mark");
  });

  test("lar.sigil refuses a mark outside its list", () => {
    expect(() => e.wiki.filterTiddlers(`[[${ROOT}]lar.sigil[nonsense]]`)).toThrow(/unknown mark/);
  });
});
