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
const EDIT = "lar:///ha.ka.ba/lararium/templates/meme/edit-mark";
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
    // The page template imports the core's macros beside the globals; the info panel draws its tabs through one.
    e.setTiddler({ title: "lar:///test/draws", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]]\n<$tiddler tiddler="${title}"><$transclude $tiddler="${template}" $mode="block"/></$tiddler>` });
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

  test("the meta fence belongs to the file: the page and the edit template draw none of it", () => {
    expect(file).toContain("```toml meta\n");
    e.setTiddler({ title: "Draft for the fence", "draft.of": ROOT, "draft.title": ROOT, text: "x" });
    for (const html of [body(ROOT), draw("Draft for the fence", EDIT)]) {
      expect(html).toContain(">SOH</a>");
      expect(html).not.toContain("toml meta");
      expect(html).not.toMatch(/lar-meme-meta|>meta</);
    }
    expect(() => e.wiki.filterTiddlers(`[[${ROOT}]lar.sigil[meta]]`)).toThrow(/unknown mark/);
  });

  test("a mark's state unfolds that tiddler's info panel beneath the mark, with the core's tabs; CONTROL: every other panel stays folded", () => {
    const FIRST = `${ROOT}#/first`, state = (title: string): string => `$:/state/lares/info/${title}`;
    const panels = (html: string): string[] => [...html.matchAll(/data-lar-info="([^"]*)"/g)].map((m) => m[1]!);
    expect(panels(body(ROOT))).toEqual([]);
    const tabs = e.wiki.filterTiddlers("[all[shadows+tiddlers]tag[$:/tags/TiddlerInfo]!has[draft.of]]");
    expect(tabs).toContain("$:/core/ui/TiddlerInfo/Fields");
    for (const title of [FIRST, ROOT]) {
      e.setTiddler({ title: state(title), text: "open" });
      const html = body(ROOT);
      expect(panels(html)).toEqual([title]);
      // The panel stands after the line of marks that opens it and before the words those marks open.
      const at = html.indexOf("data-lar-info="), opened = title === FIRST ? ">#/first</a>" : ">STX</a>", words = title === FIRST ? "The first section." : "A page";
      expect(html.indexOf(opened)).toBeLessThan(at);
      expect(html.indexOf(words, at)).toBeGreaterThan(at);
      const buttons = html.slice(at).match(/<div class="tc-tab-buttons[^"]*"[^>]*>([\s\S]*?)<\/div>/)![1]!;
      expect(buttons.match(/<button/g)).toHaveLength(tabs.length);
      // The core's close button writes a blank, and a blank reads folded.
      e.setTiddler({ title: state(title), text: "" });
      expect(panels(body(ROOT))).toEqual([]);
    }
    e.setTiddler({ title: state(FIRST), text: "open" });
    expect(panels(draw("Draft of the section", EDIT)), "a draft of another section").toEqual([]);
    e.setTiddler({ title: "Draft of the first", "draft.of": FIRST, "draft.title": FIRST, text: "x" });
    expect(panels(draw("Draft of the first", EDIT))).toEqual([FIRST]);
    expect(panels(draw(FIRST, "lar:///ha.ka.ba/lararium/templates/ahu/preview"))).toEqual([FIRST]);
    e.setTiddler({ title: state(FIRST), text: "" });
  });

  test("a press writes the fold state and a second press lets it go", () => {
    const FIRST = `${ROOT}#/first`, state = `$:/state/lares/info/${FIRST}`;
    e.setTiddler({ title: state, text: "" });
    const press = (): void => {
      const root = (e.wiki as any).makeWidget((e.wiki as any).parseText("text/vnd.tiddlywiki", GLOBAL_IMPORT), { variables: { unfolds: FIRST } });
      root.render((e as any).$tw.fakeDocument.createElement("div"), null);
      let at = root;
      while (at.children.length > 0) at = at.children[at.children.length - 1];
      at.invokeActionString("<<lar-mark-press>>", at, null, {});
    };
    press(); expect(e.wiki.getTiddlerText(state)).toBe("open");
    press(); expect(e.wiki.getTiddlerText(state)).toBeUndefined();
  });

  test("each section keeps one pencil to its own draft, or its draft's editor; the page's own marks carry none", () => {
    for (const html of [body(ROOT), draw(`${ROOT}#/first`, "lar:///ha.ka.ba/lararium/templates/ahu/preview")]) {
      const sections = html.match(/<header class="lar-marks lar-ahu-slot">/g)!.length;
      // A section whose draft waits draws its editor in place and no pencil (a-section-edits-in-place); an earlier test left one.
      const editing = html.match(/<section class="[^"]*lar-ahu-editing/g)?.length ?? 0;
      expect((html.match(/<button[^>]*lar-mark-pencil/g) ?? []).length + editing).toBe(sections);
    }
    const line = body(ROOT).match(/<div class="lar-marks lar-meme-open lar-band lar-band-head">[\s\S]*?<\/div>/)![0];
    expect(line).not.toContain("lar-mark-pencil");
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
    e.setTiddler({ title: "Draft of the section", "draft.of": `${ROOT}#/second`, "draft.title": `${ROOT}#/second`, text: "x" });
    e.setTiddler({ title: "Draft of the root", "draft.of": ROOT, "draft.title": ROOT, text: "x" });
    e.setTiddler({ title: "A plain note", text: "x" });
    e.setTiddler({ title: "Draft of a note", "draft.of": "A plain note", "draft.title": "A plain note", text: "x" });
    expect(tips(draw("Draft of the section", EDIT))).toEqual(["<<fragment slot=`#/second`>>"]);
    expect(tips(draw("Draft of the root", EDIT))).toEqual(tips(body(ROOT)).slice(0, 3));
    expect(draw("Draft of a note", EDIT)).not.toContain("lar-mark");
    expect(body("A plain note")).not.toContain("lar-mark");
  });

  test("the opening marks rest on a head band and the closing marks on a foot band; section marks and a draft's marks take no band", () => {
    const html = body(ROOT), bands = [...html.matchAll(/<div class="lar-marks (lar-meme-\w+) lar-band (lar-band-\w+)">/g)].map((m) => `${m[1]} ${m[2]}`);
    expect(bands).toEqual(["lar-meme-open lar-band-head", "lar-meme-close lar-band-foot"]);
    expect(html.match(/lar-band(?![\w-])/g)).toHaveLength(2);
    e.setTiddler({ title: "Draft of the root", "draft.of": ROOT, "draft.title": ROOT, text: "x" });
    for (const other of [body(`${ROOT}#/first`), draw("Draft of the root", EDIT)]) expect(other).not.toContain("lar-band");
  });

  test("the style sheet wraps every mark's word in angle glyphs, rests the bands faint and wakes them under a hand, in the palette's rubric names", () => {
    const names = { "rubric-foreground": "#010203", "rubric-background": "#040506", "rubric-rule": "#070809" };
    e.setTiddler({ title: "lar:///test/rubric-palette", type: "application/x-tiddler-dictionary", text: Object.entries(names).map(([name, value]) => `${name}: ${value}`).join("\n") });
    e.setTiddler({ title: "$:/palette", text: "lar:///test/rubric-palette" });
    e.setTiddler({ title: "lar:///test/draws", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]]\n<$transclude $tiddler="lar:///ha.ka.ba/lararium/tw5/styles/memetic-gradient" $mode="block"/>` });
    const css = e.wiki.renderTiddler("text/plain", "lar:///test/draws");
    e.wiki.deleteTiddler("$:/palette");
    // Generated content carries the glyphs, so a copy takes the word alone.
    expect(css).toMatch(/\.lar-mark-word::before\s*\{[^}]*content:\s*"⟪"/);
    expect(css).toMatch(/\.lar-mark-word::after\s*\{[^}]*content:\s*"⟫"/);
    expect(css).toMatch(/\.tc-tiddler-frame:hover \.lar-band,\s*\.tc-tiddler-frame:focus-within \.lar-band/);
    expect(css).toMatch(/@media \(hover: none\)\s*\{\s*\.lar-band/);
    for (const value of Object.values(names)) expect(css).toContain(value);
  });

  test("lar.sigil refuses a mark outside its list", () => {
    expect(() => e.wiki.filterTiddlers(`[[${ROOT}]lar.sigil[nonsense]]`)).toThrow(/unknown mark/);
  });
});
