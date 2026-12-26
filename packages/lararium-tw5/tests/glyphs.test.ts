/**
 * GLYPHS WITHIN EASY REACH (lar:///ha.ka.ba/course/glyphs-within-easy-reach). A glyph stands at a three-term address and draws in the
 * current text colour; one road draws a glyph, a character or a recipe; a tag that names a glyph wears it; one filter finds them.
 */
import { createHash } from "node:crypto";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { cidUri } from "@lararium/mesh/lar-uris";
import { installLazyResolver } from "../src/lazy-resolver.js";
import type { TW5Engine } from "../src/tw5-vm.js";
import { bootTestWiki, renderWikitext, skipNote, wikiSkip } from "./test-wiki.js";

const GROUND = '<path d="M0 0h512v512H0z"/>', INK = "M9 9h400v400z";
const FILE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${GROUND}<path fill="#fff" d="${INK}"/></svg>`;
const CID = createHash("sha256").update(FILE).digest("hex");
const FLAME = "lar:///game-icons.lorc.flame", WAND = "lar:///house.tool.wand";
const pointer = (title: string, tags = "fire"): Record<string, string> => ({ title, type: "image/svg+xml", _is_skinny: "yes", textCid: CID, "glyph-name": "Flame", artist: "lorc", licence: "CC-BY-3.0", tags });

describe.skipIf(wikiSkip)(`glyphs${skipNote}`, () => {
  let e: TW5Engine;
  const ask = (filter: string): string[] => e.wiki.filterTiddlers(filter) as string[];
  const draw = (text: string): string => renderWikitext(e, text, "draws");
  beforeEach(async () => { e = await bootTestWiki({ skins: "grammar" }); });

  describe("the drawing", () => {
    test("an address draws inline in the text's colour, at the size asked, and the hover names its artist and licence", () => {
      const html = draw(`<<glyph of:"${WAND}" size:"3em">>`);
      expect(html).toMatch(/<svg[^>]*width="3em"/);
      expect(html).toContain("currentColor");
      expect(html).toMatch(/title="Wand ~ by the house, FTLS/);
    });

    test("a character draws as itself; a thing's `glyph` field takes either; nothing asked draws nothing", () => {
      expect(draw('<<glyph of:"⏿">>')).toMatch(/lar-glyph-character[^>]*>⏿</);
      e.setTiddler({ title: "Card", glyph: WAND });
      expect(draw("<$transclude $variable='glyph' of={{Card!!glyph}}/>")).toContain("<svg");
      expect(draw('<<glyph of:"">>')).not.toContain("lar-glyph");
    });

    test("another wiki's address draws this wiki's own copy", () => {
      for (const lead of ["lar://herm/", "elyncia:lar://herm/", "elyncia:lar:///"]) expect(draw(`<<glyph of:"${WAND.replace("lar:///", lead)}">>`), lead).toContain("<svg");
    });

    test("a glyph this wiki lacks shows its name, and the hover says so", () => {
      const html = draw('<<glyph of:"lar://herm/game-icons.lorc.quill">>');
      expect(html).toContain(">quill<");
      expect(html).toContain("this wiki holds no such glyph");
    });

    test("colours, shape and frame ride as parameters over the caller's glyph", () => {
      const html = draw(`<<glyph of:"${WAND}" fg:"rgb(1, 2, 3)" bg:"gold" shape:"shield" frame:"crimson">>`);
      expect(html).toMatch(/style="color:\s?rgb\(1, 2, 3\)/);
      expect(html).toMatch(/<path d="M256 14L462[^>]*fill="gold"[^>]*stroke="crimson"/);
      expect(html.match(/<svg/g)).toHaveLength(2);
      expect(draw('<<glyph of:"⏿" shape:"circle">>')).toMatch(/<text[^>]*>⏿<\/text>/);
    });

    test("a shape with neither ground nor frame outlines itself in the text's colour; a ground alone draws no outline", () => {
      expect(draw(`<<glyph of:"${WAND}" shape:"shield">>`)).toMatch(/<path[^>]*stroke="currentColor"/);
      expect(draw(`<<glyph of:"${WAND}" bg:"gold" shape:"shield">>`)).toMatch(/<path[^>]*stroke="none"/);
    });

    test("a recipe draws through the same road, and the caller's own colour wins", () => {
      e.setTiddler({ title: "lar:///mine.recipes.ember", icon: WAND, fg: "white", bg: "maroon", shape: "hex", "glyph-name": "Ember" });
      const html = draw('<<glyph of:"lar:///mine.recipes.ember">>');
      for (const said of ['fill="maroon"', "M256 14L466", "Ember"]) expect(html).toContain(said);
      expect(draw('<<glyph of:"lar:///mine.recipes.ember" bg:"navy">>')).toContain('fill="navy"');
      expect(draw('<<glyph of:"lar:///mine.recipes.ember" bg:"var(--tpc-primary)">>'), "a palette's colour, by the core's own custom property").toContain('fill="var(--tpc-primary)"');
    });

    test("a ground with no shape takes a square; a shape the table lacks shows dashed, its name on the hover", () => {
      expect(draw(`<<glyph of:"${WAND}" bg:"gold">>`)).toMatch(/<path d="M24 24h464v464H24z" fill="gold"/);
      const html = draw(`<<glyph of:"${WAND}" shape:"blob">>`);
      expect(html).toContain('stroke-dasharray="40 24"');
      expect(html).toContain("no shape stands under the name blob");
    });
  });

  describe("a borrowed glyph's body", () => {
    const flame = (): string => draw(`<<glyph of:"${FLAME}">>`);

    test("a pointer shows its name and asks for its body; the body landed, it draws with no ground and in the text's colour", () => {
      const asked: string[] = [];
      (e.wiki as unknown as { addEventListener(name: string, heard: (title: string) => void): void }).addEventListener("lazyLoad", (title) => asked.push(title));
      e.setTiddler(pointer(FLAME));
      expect(flame()).toContain(">Flame<");
      expect(flame()).toContain("its drawing has yet to arrive");
      expect(asked).toContain(FLAME);
      const { _is_skinny: _landed, ...held } = pointer(FLAME);
      e.setTiddler({ ...held, text: FILE });
      expect(flame()).toContain(`<path d="${INK}" fill="currentColor"`);
      expect(flame()).not.toContain("M0 0h512");
      expect(flame()).not.toContain("<img");
      expect(flame()).toContain('title="Flame ~ by lorc, CC-BY-3.0"');
    });

    test("a light load's pointer, laid by a plugin, fetches its body by content address on the first drawing and keeps it", async () => {
      const { title, ...fields } = pointer(FLAME);
      e = await bootTestWiki({ skins: "grammar", extraPlugins: [{ title: "lar:///t/index", "plugin-type": "plugin", type: "application/json", text: JSON.stringify({ tiddlers: { [title!]: fields } }) }] });
      // The wiki's shore queue, stood in by its one effect here: the record lands.
      Object.assign(e.$tw as object, { lares: { enqueueNalu: ({ record }: { record: { tiddler: Record<string, string> } }) => e.setTiddler(record.tiddler) } });
      const fetched: string[] = [];
      const rest = installLazyResolver(e, async (cid) => { fetched.push(cid); return new TextEncoder().encode(FILE); });
      expect(flame()).toContain(">Flame<");
      await vi.waitFor(() => expect(flame()).toContain(INK));
      expect(flame()).toContain('title="Flame ~ by lorc, CC-BY-3.0"');
      expect(fetched).toEqual([CID]);
      rest();
    });

    test("a full load's body, named by its content address, draws the pointer and asks for nothing", () => {
      const asked: string[] = [];
      (e.wiki as unknown as { addEventListener(name: string, heard: (title: string) => void): void }).addEventListener("lazyLoad", (title) => asked.push(title));
      e.setTiddler(pointer(FLAME));
      e.setTiddler({ title: cidUri(CID), type: "image/svg+xml", text: FILE });
      expect(flame()).toContain(INK);
      expect(draw(`<<glyph of:"${FLAME}" bg:"gold" shape:"circle">>`)).toContain(INK);
      expect(asked).toEqual([]);
    });

    test("a badge's disc leaves and its ring stays; a file with no black ground keeps its colours; a script in a file never draws", () => {
      const body = (file: string): string => { e.setTiddler({ ...pointer("lar:///a.b.c"), _is_skinny: undefined as never, textCid: "none", text: file }); return draw('<<glyph of:"lar:///a.b.c">>'); };
      const badge = body('<svg viewBox="0 0 256 256"><circle cx="128" cy="128" r="128"/><circle stroke="#fff" stroke-width="18" cx="128" cy="128" r="101"/><path fill="#fff" d="M1 1z" /></svg>');
      expect(badge.match(/<circle/g)).toHaveLength(1);
      expect(badge).toMatch(/<circle[^>]*fill="none"[^>]*stroke="currentColor"/);
      const own = body('<svg viewBox="0 0 9 9"><path fill="teal" d="M1 1z" onclick="x()"/><script>alert(1)</script><path d="M2 2z"/></svg>');
      for (const said of ['fill="teal"', 'd="M2 2z"']) expect(own).toContain(said);
      for (const never of ["onclick", "script", "alert"]) expect(own).not.toContain(never);
    });
  });

  describe("the house marks", () => {
    const kinds = { season: 5, tool: 5, stance: 5, persona: 13 };

    test("each kind stands whole at `lar:///house.<kind>.<name>`, says its meaning, names its law, and draws", () => {
      for (const [kind, count] of Object.entries(kinds)) {
        const marks = ask(`[all[shadows]prefix[lar:///house.${kind}.]]`);
        expect(marks, kind).toHaveLength(count);
        for (const mark of marks) {
          const { fields } = e.wiki.getTiddler(mark)!;
          expect(String(fields["meaning"] ?? ""), mark).not.toBe("");
          expect(String(fields["law"]), mark).toMatch(/^lar:\/\/\/ha\.ka\.ba\/lares\/api\/noosphere-boot#\//);
          expect(fields["character"] === undefined, mark).toBe(kind === "persona");
          expect(draw(`<<glyph of:"${mark}">>`), mark).toContain("<svg");
        }
      }
    });
  });

  describe("a glyph as a tag", () => {
    const pill = (tag: string): string => draw(`<$importvariables filter="$:/core/macros/tag $:/core/macros/contrast-colour"><$macrocall $name="tag-pill" tag="${tag}"/></$importvariables>`);

    test("the pill of a glyph's address wears the glyph; a borrowed one draws inline, never as a picture on its black ground", () => {
      expect(pill(WAND)).toContain("<svg");
      e.setTiddler(pointer(FLAME)); e.setTiddler({ title: cidUri(CID), type: "image/svg+xml", text: FILE });
      expect(pill(FLAME)).toContain(INK);
      expect(pill(FLAME)).not.toContain("<img");
    });

    test("a plain tag wears what its `glyph` field names, a recipe wears its colours, and a stock `icon` stays the core's", () => {
      e.setTiddler({ title: "danger", glyph: "☠" });
      expect(pill("danger")).toContain("☠");
      e.setTiddler({ title: "ember", icon: WAND, bg: "maroon", shape: "hex" });
      expect(pill("ember"), "a recipe under a plain title").toContain('fill="maroon"');
      e.setTiddler({ title: "stock", icon: "$:/core/images/tag-button" });
      expect(pill("stock")).toContain("tc-image-tag-button");
      expect(pill("bare")).not.toContain("lar-glyph");
    });
  });

  describe("[lar.glyph[<word>]]", () => {
    beforeEach(() => {
      e.setTiddler(pointer(FLAME)); e.setTiddler(pointer("lar:///game-icons.delapouite.fire")); e.setTiddler(pointer("lar:///game-icons.skoll.fire-ring", "ring"));
      e.setTiddler({ title: "Untitled fire", tags: "fire" });
    });

    test("a meaning tag's own list leads, then the glyph named by the word, then names that hold it; never a thing that merely wears the tag", () => {
      e.setTiddler({ title: "fire", list: `${FLAME} ${WAND}` });
      expect(ask("[lar.glyph[fire]]")).toEqual([FLAME, WAND, "lar:///game-icons.delapouite.fire", "lar:///game-icons.skoll.fire-ring"]);
      e.setTiddler({ title: "fire", list: WAND });
      expect(ask("[lar.glyph[fire]first[]]")).toEqual([WAND]);
    });

    test("a character finds its mark, two words meet, case and spaces read plainly, an unknown word finds none, and no word lists all", () => {
      expect(ask("[lar.glyph[⏿]]")).toEqual(["lar:///house.season.discord"]);
      expect(ask("[lar.glyph[fire ring]]")).toEqual(["lar:///game-icons.skoll.fire-ring"]);
      expect(ask("[lar.glyph[Scryer]]")).toEqual(["lar:///house.persona.scryer"]);
      expect(ask("[lar.glyph[nowhere]]")).toEqual([]);
      expect(ask("[lar.glyph[]]").length).toBeGreaterThan(30);
    });
  });
});
