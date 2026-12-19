// vm-grammar-boundary: exempt — holds the page's sigils and the compile layer's OWN edge reader to one address, so it drives parseMemeText beside the render.
/**
 * relative-summons — A REFERENCE OPENING ON `#` NAMES A SLOT OF THE MEME IT STANDS IN.
 *
 * A slot rests as a tiddler of its own, titled `<meme>#/<slot>`, so `currentTiddler` inside one already carries a `#`. The base
 * of a relative reference holds no fragment (RFC 3986 §5.1): `#/b` inside `lar:///x.y.z/m#/a` names `lar:///x.y.z/m#/b`, and no
 * address carries two `#`. The sigils (the page) and the edge reader (the graph) answer one address for one reference.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/lar-uri#/relative
 */
import { beforeAll, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { parseMemeText } from "../src/meme-ast/index.js";
import { bootTestWiki, renderWikitext, skipNote, wikiSkip } from "./test-wiki.js";

const MEME = "lar:///x.y.z/m";
const SLOT = `${MEME}#/a`;

describe.skipIf(wikiSkip)(`a relative summons reads one address from the root and from a slot${skipNote}`, () => {
  let engine: TW5Engine;
  beforeAll(async () => { engine = await bootTestWiki(); }, 60_000);
  const from = (title: string, src: string): string => renderWikitext(engine, `<$tiddler tiddler="${title}">\n\n${src}\n\n</$tiddler>`);

  const SUMMONS = [
    ["kahea", "<<~ kahea uri=`#/b`>>"],
    ["aka", "<<~ aka uri=`#/b`>>"],
    ["kanawai", "<<~ kanawai uri=`#/b`>>"],
    ["loulou", "<<~ loulou uri=`#/b`>>"],
    ["pranala", "<<~ pranala from=`#/a` to=`#/b`>>"],
  ] as const;

  test.each(SUMMONS)("%s names the meme's slot from the root", (_name, src) => {
    expect(from(MEME, src)).toContain(`${MEME}#/b`);
  });

  test.each(SUMMONS)("%s names the same slot from inside a sibling slot, never a doubled #", (_name, src) => {
    const html = from(SLOT, src);
    expect(html).toContain(`${MEME}#/b`);
    expect(html).not.toMatch(/#[^"<>\s]*#/);
  });

  test("a plain title holding a # keeps it: the base drops a lar: address's fragment alone", () => {
    expect(from("Issue #5", "<<~ loulou uri=`#/b`>>")).toContain("Issue #5#/b");
  });

  test("CONTROL: an absolute address rides as written, its wiki word and realm kept", () => {
    expect(from(SLOT, "<<~ loulou uri=`lar://herm/ha.ka.ba/x`>>")).toContain('data-loulou-uri="lar://herm/ha.ka.ba/x"');
    expect(from(SLOT, "<<~ loulou uri=`kahu:lar://notes/ha.ka.ba/x`>>")).toContain('data-loulou-uri="kahu:lar://notes/ha.ka.ba/x"');
  });
});

describe("the edge reader answers the same address", () => {
  const ends = (src: string): string[] => parseMemeText(MEME, src).edges.map((edge) => edge.toSocket || edge.toUri);

  test("inside a slot, `#/b` resolves against the meme", () => {
    expect(ends("<<~ ahu slot=`#/a`>>\n\n<<~ loulou uri=`#/b`>>\n\n<<~/ahu>>\n")).toContain(`${MEME}#/b`);
  });

  test("an address naming another wiki keeps its wiki and its realm", () => {
    expect(ends("<<~ loulou uri=`lar://herm/ha.ka.ba/x`>>\n")).toContain("lar://herm/ha.ka.ba/x");
    expect(ends("<<~ aka uri=`kahu:lar://notes/ha.ka.ba/x`>>\n")).toContain("kahu:lar://notes/ha.ka.ba/x");
  });
});
