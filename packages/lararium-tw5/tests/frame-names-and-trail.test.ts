/**
 * THE FRAME NAMES A PAGE AND DRAWS WHERE IT RESTS. The name falls down a gradient (a declared `lar-name`, an address's last segment, the
 * core's own two drawings), and a quiet line under it draws the address as a trail of presses. The core's own ViewTemplate draws
 * every page here, so its title cascade and its segment list do the choosing.
 */
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const NOTE = "lar:///ha.ka.ba/garden/notes/first-seed", SECTION = `${NOTE}#/entry`;
const LINE = "lar:///ha.ka.ba/lararium/templates/frame/nav-line";

describe.skipIf(wikiSkip)(`the frame's name and trail${skipNote}`, () => {
  let e: TW5Engine;
  const ask = (filter: string): string[] => e.wiki.filterTiddlers(filter) as string[];
  const draws = (title: string, inner: string, around: (body: string) => string = (body) => body): string => {
    e.setTiddler({ title: "$:/temp/test/draws", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]]\n${around(`<$tiddler tiddler="${title}">${inner}</$tiddler>`)}` });
    return e.wiki.renderTiddler("text/html", "$:/temp/test/draws");
  };
  const page = (title: string, around?: (body: string) => string): string => draws(title, `<$transclude $tiddler="$:/core/ui/ViewTemplate" $mode="block"/>`, around);
  const heading = (html: string): string => html.match(/<h2 class="tc-title"[^>]*>[\s\S]*?<\/h2>/)![0].trim();
  const plain = (html: string): string => html.replace(/<[^>]*>/g, "").trim();
  /** The line as a reader sees it: each crumb's list stands shut. */
  const line = (html: string): string | null => html.replace(/<div class="tc-drop-down lar-trail-popup[^>]*><\/div>/g, "").match(/<div class="lar-trail[ "][\s\S]*?<\/div>/)?.[0] ?? null;
  /** Its words with a space after the glyph, and no fold: a wide screen draws none. */
  const trail = (html: string): string => plain(line(html)!.replace(/<button[^>]*lar-trail-more[\s\S]*?<\/button>/, "").replace(/(<span class="lar-trail-rests"[^>]*>[^<]*)<\/span>/, "$1 </span>").replace(/<span[^>]*lar-trail-joint[^>]*>›<\/span>/g, " › ")).replace(/\s+/g, " ");
  /** The state each crumb's press opens, by the crumb's words. */
  const opened = (title: string, at: string, also: (state: string) => void = () => {}): string => {
    let state = "";
    const walk = (widget: { popup?: unknown; children?: unknown[]; getVariable(name: string): string }): void => {
      if (typeof widget.popup === "string" && widget.popup.endsWith(at)) state = widget.popup;
      for (const child of widget.children ?? []) walk(child as typeof widget);
    };
    page(title);
    const wiki = e.wiki as unknown as { makeWidget(parser: unknown, options?: object): Parameters<typeof walk>[0] & { render(parent: unknown, next: null): void }; parseTiddler(title: string): unknown };
    const drawn = wiki.makeWidget(wiki.parseTiddler("$:/temp/test/draws"), { document: (e.$tw as unknown as { fakeDocument: unknown }).fakeDocument, variables: { currentTiddler: "$:/temp/test/draws" } });
    drawn.render((e.$tw as unknown as { fakeDocument: { createElement(tag: string): unknown } }).fakeDocument.createElement("div"), null);
    walk(drawn);
    expect(state, `a press for ${at}`).not.toBe("");
    e.setTiddler({ title: state, text: "(0,0,10,10)" });
    also(state);
    const html = page(title);
    for (const held of [state, `$:/temp/lares/place/${state}`]) (e.wiki as unknown as { deleteTiddler(title: string): void }).deleteTiddler(held);
    return html;
  };
  /** Each thing a person can press in a crumb's list, in drawn order: a link by its words, a folder as `words ›`. */
  const listed = (html: string): string[] => [...html.matchAll(/<(?:div|span|button) class="[^"]*lar-place-item[^"]*"[^>]*>([\s\S]*?)<\/(?:a|button)>/g)].map((hit) => plain(hit[1]!).replace("›", " ›"));
  const count = (html: string): string | undefined => html.match(/<button class="[^"]*lar-place-count[^"]*"[^>]*>([^<]*)/)?.[1];
  /** The page with one crumb's list open, stepped to a level beneath it. */
  const stepped = (title: string, at: string, level: string, all = ""): string => opened(title, at, (state) => e.setTiddler({ title: `$:/temp/lares/place/${state}`, text: level, all }));

  beforeAll(async () => {
    e = await bootTestWiki();
    for (const title of [NOTE, SECTION, `${NOTE}#/close`, "lar:///ha.ka.ba/garden/notes/second", "lar:///ha.ka.ba/garden/notes", "lar:///ha.ka.ba/garden-wall/brick", "Room 4", "$:/garden/tools/rake"]) e.setTiddler({ title, text: "words" });
  });

  describe("the name", () => {
    test("a declared name leads, on any title; a blank one declares nothing", () => {
      for (const title of ["lar:///ha.ka.ba/declares", "declares plainly", "$:/declares"]) {
        e.setTiddler({ title, "lar-name": "The Rake & Hoe", caption: "a caption", text: "x" });
        expect(plain(heading(page(title)))).toBe("The Rake &amp; Hoe");
      }
      e.setTiddler({ title: "lar:///ha.ka.ba/hushed", "lar-name": "", caption: "a caption", text: "x" });
      expect(plain(heading(page("lar:///ha.ka.ba/hushed")))).toBe("hushed");
    });

    test("an address draws its last segment as written, and its fragment in a lighter stroke", () => {
      expect(plain(heading(page(NOTE)))).toBe("first-seed");
      expect(heading(page(NOTE))).toContain(`title="${NOTE}"`);
      expect(plain(heading(page(SECTION)))).toBe("first-seed#/entry");
      expect(heading(page(SECTION))).toContain(`<span class="lar-name-fragment">#/entry</span>`);
      expect(plain(heading(page("elyncia:lar://forge/ha.ka.ba/Big_Plan%20B")))).toBe("Big_Plan%20B");
      expect(plain(heading(page("lar:///ha.ka.ba")))).toBe("ha.ka.ba");
      expect(plain(heading(page("lar://herm/")))).toBe("herm");
    });

    test("a `$:/` title draws its last segment, the whole title on its hover, and the trail beneath carries the path", () => {
      expect(plain(heading(page("$:/garden/tools/rake")))).toBe("rake");
      expect(heading(page("$:/garden/tools/rake"))).toContain(`title="$:/garden/tools/rake"`);
      expect(plain(heading(page("$:/StoryList")))).toBe("StoryList");
      // A title that ends on its slash holds no last segment and draws whole.
      expect(plain(heading(page("$:/garden/")))).toBe("$:/garden/");
      expect(plain(heading(page("$:/")))).toBe("$:/");
    });

    test("a plain title draws exactly as the core draws it, and so does a word the address grammar refuses", () => {
      const core = (title: string, rung: string): string => heading(draws(title, `<$transclude $tiddler="$:/core/ui/ViewTemplate/title/${rung}"/>`));
      for (const title of ["Room 4", "a/plain/path", "lar:///broken//address", "lar:nothing"]) expect(heading(page(title))).toBe(core(title, "default"));
    });
  });

  describe("the trail", () => {
    test("an address with no wiki word reads the page's own wiki, and draws no glyph where the page rests here", () => {
      expect(trail(page(NOTE))).toBe("ha.ka.ba › garden › notes › first-seed");
      e.setTiddler({ title: "$:/temp/lares/wikis", here: "daemon" });
      expect(trail(page(NOTE))).toBe("daemon › ha.ka.ba › garden › notes › first-seed");
      expect(trail(page(NOTE, (body) => `<$let lar-wiki="herm">${body}</$let>`))).toBe("herm › ha.ka.ba › garden › notes › first-seed");
      (e.wiki as unknown as { deleteTiddler(title: string): void }).deleteTiddler("$:/temp/lares/wikis");
    });

    test("a wiki word and a fragment each take a crumb, the fragment in its own stroke, and the literal address rides the hover", () => {
      const html = page("lar://herm/ha.ka.ba/garden#/entry");
      expect(trail(html)).toBe("⇄ herm › ha.ka.ba › garden › #/entry");
      expect(line(html)).toContain(`title="lar://herm/ha.ka.ba/garden#/entry"`);
      expect(line(html)).toMatch(/<button[^>]*lar-trail-fragment[^>]*>#\/entry</);
    });

    test("a `$:/` title draws `$:` and each segment, a repeated one twice", () => {
      expect(trail(page("$:/garden/tools/rake"))).toBe("$: › garden › tools › rake");
      expect(trail(page("$:/a/b/a"))).toBe("$: › a › b › a");
      expect(trail(page("$:/core/ui/ViewTemplate"))).toBe("◇ $: › core › ui › ViewTemplate");
    });

    test("a plain title draws no line, and neither does a word the grammar refuses", () => {
      for (const title of ["Room 4", "a/plain/path", "lar:///broken//address"]) expect(line(page(title))).toBeNull();
    });

    test("the glyph reads the bag beneath the page", () => {
      const seat = e.wiki as unknown as { bagOf?: (title: string) => string | null };
      seat.bagOf = (title) => (title === NOTE ? "lar:///ha.ka.ba/bags/lararium" : "lar:///ha.ka.ba/wikis/daemon/working");
      const at = (title: string): string | undefined => line(page(title))!.match(/<span class="lar-trail-rests"[^>]*>[^<]*/)?.[0];
      expect(at(NOTE)).toBe(`<span class="lar-trail-rests" title="lar:///ha.ka.ba/bags/lararium">▤`);
      // A page resting in the wiki's own layers answers "here": no glyph draws, and its absence says home.
      expect(at(SECTION)).toBeUndefined();
      expect(line(page(SECTION))).not.toContain("⌂");
      delete seat.bagOf;
    });

    test("the line stands right after the title, above the subtitle", () => {
      const order = ask("[all[shadows+tiddlers]tag[$:/tags/ViewTemplate]!is[draft]]");
      expect(order.indexOf(LINE)).toBe(order.indexOf("$:/core/ui/ViewTemplate/title") + 1);
    });

    test("the date and the author join the trail's line, and the core's own subtitle line yields there", () => {
      e.setTiddler({ title: NOTE, text: "words", modified: "20261103120000000", modifier: "gecko" });
      const html = page(NOTE);
      const when = line(html)!.match(/<span class="lar-trail-when">[\s\S]*?<\/span>(?=<span class="lar-trail-|<button)/)?.[0] ?? "";
      expect(plain(when)).toContain("gecko");
      expect(plain(when)).toContain("2026");
      expect(html).not.toContain(`class="tc-subtitle`);
      expect(trail(html.replace(when, ""))).toBe("ha.ka.ba › garden › notes › first-seed");
      // A plain title draws no trail, and keeps the core's line.
      e.setTiddler({ title: "Room 4", text: "words", modified: "20261103120000000" });
      expect(page("Room 4")).toContain(`class="tc-subtitle`);
      e.setTiddler({ title: NOTE, text: "words" });
    });

    test("the line reads no clock: the date draws through the core's own subtitle segments", () => {
      const text = e.wiki.getTiddlerText(LINE)!;
      expect(text).toContain("$:/tags/ViewTemplate/Subtitle");
      expect(text).not.toMatch(/<<now|\[now|days\[/);
    });

    test("a long trail carries the … that unfolds it, a short one none", () => {
      expect(line(page(NOTE))).toContain("lar-trail-more");
      expect(line(page("lar:///ha.ka.ba/garden"))).not.toContain("lar-trail-more");
    });
  });

  describe("a press", () => {
    test("asks the store for titles alone, and only once it lands", () => {
      const all = e.wiki.eachShadowPlusTiddlers as unknown as { byPrefix: (prefix: string) => string[] }, own = all.byPrefix, asked: string[] = [];
      all.byPrefix = (prefix) => { asked.push(prefix); return own(prefix); };
      try {
        expect(listed(page(NOTE))).toEqual([]);
        expect(asked).toEqual([]);
        opened(NOTE, "lar:///ha.ka.ba/garden");
        expect([...new Set(asked)].sort()).toEqual(["lar:///ha.ka.ba/garden#", "lar:///ha.ka.ba/garden/"]);
      } finally { all.byPrefix = own; }
    });

    test("lists one level: a folder for each segment that holds deeper pages, and names other pages' sections nowhere", () => {
      expect(listed(opened(NOTE, "lar:///ha.ka.ba"))).toEqual(expect.arrayContaining(["garden ›", "garden-wall ›"]));
      expect(listed(opened(NOTE, "lar:///ha.ka.ba")).filter((words) => words.includes("/"))).toEqual([]);
      const html = opened(NOTE, "lar:///ha.ka.ba/garden");
      expect(listed(html)).toEqual(["notes"]);
      expect(html).toMatch(/<button[^>]*aria-label="into notes"[^>]*>›<\/button>/);
    });

    test("a step into a folder lists its pages by name, with the way back out; a level outside the crumb reads as the crumb", () => {
      const html = stepped(NOTE, "lar:///ha.ka.ba/garden", "lar:///ha.ka.ba/garden/notes");
      expect(listed(html)).toEqual(["notes", "first-seed", "second"]);
      expect(html).toContain("lar-place-up");
      expect(opened(NOTE, "lar:///ha.ka.ba/garden")).not.toContain("lar-place-up");
      expect(listed(stepped(NOTE, "lar:///ha.ka.ba/garden", "lar:///ha.ka.ba/elsewhere"))).toEqual(["notes"]);
    });

    test("the last segment lists the page and its own sections; a system segment lists its own level", () => {
      expect(listed(opened(SECTION, NOTE))).toEqual(["first-seed", "#/close", "#/entry"]);
      expect(listed(opened("$:/garden/tools/rake", "$:/garden"))).toEqual(["tools ›"]);
      expect(listed(stepped("$:/garden/tools/rake", "$:/garden", "$:/garden/tools"))).toEqual(["rake"]);
    });

    test("a long level stops at forty and says how many it holds; a press draws them all", () => {
      for (let n = 0; n < 60; n++) e.setTiddler({ title: `lar:///ha.ka.ba/many/leaf-${String(n).padStart(2, "0")}`, text: "x" });
      const html = opened("lar:///ha.ka.ba/many/leaf-00", "lar:///ha.ka.ba/many");
      expect(listed(html)).toHaveLength(40);
      expect(count(html)).toBe("40 of 60");
      const all = stepped("lar:///ha.ka.ba/many/leaf-00", "lar:///ha.ka.ba/many", "lar:///ha.ka.ba/many", "lar:///ha.ka.ba/many");
      expect(listed(all)).toHaveLength(60);
      expect(count(all)).toBeUndefined();
    });
  });
});
