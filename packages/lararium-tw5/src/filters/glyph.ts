/*\
title: lar:///ha.ka.ba/lararium/tw5/filters/glyph
type: application/javascript
module-type: filteroperator
\*/
/**
 * Filter operators over glyphs (lar:///ha.ka.ba/course/glyphs-within-easy-reach). A glyph stands as a tiddler at a three-term address
 * (`lar:///game-icons.lorc.quill`, `lar:///house.season.discord`) and names itself in `glyph-name`; every tiddler carrying that field
 * counts as one, a saved recipe among them.
 *
 *   [lar.glyph[fire]]              the glyphs that word reaches: first the ones tagged with it, in the order the tag's own `list`
 *                                  keeps, then the ones named by it, then the ones whose name holds it
 *   [lar.glyph[fire sword]]        the glyphs every word reaches, in the first word's order
 *   [lar.glyph[⏿]]                 the glyph that stands for that character
 *   [lar.glyph[]]                  every glyph, by title
 *   [<digest>lar.glyph.cells[]]    the cells of the glyph a signer's digest grows, each as "x y" on a five by five field
 *   [<glyph>lar.glyph.svg<size>]   the inline drawing of a glyph whose body rests as an SVG picture, in the current text colour;
 *                                  nothing where the body has yet to arrive
 *
 * `lar.glyph` answers titles and never a drawing, so a mind can ask it for a thousand glyphs cheaply.
 *
 * WHERE A BODY RESTS. A light load carries each borrowed glyph as its fields and the hash of its picture (`textCid`). `lar.glyph.svg`
 * reads the picture off the glyph itself, else off the tiddler named by the picture's content address (`cidUri`), which a full load carries,
 * else off this engine's own copy. Where none stands, it asks for the body by that hash (`bodies-by-cid.ts`), and the glyph stays as laid.
 */
import { cidUri } from "@lararium/mesh/lar-uris";
import { askBody, BODY_PREFIX, bodyCid } from "../bodies-by-cid.js";
import type { TW5Tiddler, TW5Wiki } from "../types/tiddlywiki.js";

type Source = (callback: (tiddler: TW5Tiddler | undefined, title: string) => void) => void;
interface Operator { readonly operand: string }
type Wiki = TW5Wiki & {
  getGlobalCache<T>(name: string, init: () => T): T;
  getTiddlersWithTag(tag: string): string[];
  eachShadowPlusTiddlers(callback: (tiddler: TW5Tiddler, title: string) => void): void;
};
interface Options { readonly wiki: Wiki }

/** A word as names and tags spell it: lower case, its spaces as hyphens. */
const plain = (word: string): string => word.trim().toLowerCase().replace(/\s+/g, "-");

interface Glyph { readonly title: string; readonly name: string; readonly character: string }
interface Index { readonly glyphs: readonly Glyph[]; readonly held: ReadonlySet<string>; readonly tags: ReadonlyMap<string, readonly string[]> }

/** Every glyph this wiki holds, and each tag they carry by its plain spelling. The wiki drops the reading at its next change. */
function indexOf(wiki: Wiki): Index {
  return wiki.getGlobalCache<Index>("lar-glyph-index", () => {
    const glyphs: Glyph[] = [], tags = new Map<string, string[]>();
    wiki.eachShadowPlusTiddlers((tiddler, title) => {
      const { fields } = tiddler;
      if (fields["glyph-name"] === undefined || fields["draft.of"] !== undefined) return;
      glyphs.push({ title, name: plain(title.split(".").pop()!), character: String(fields["character"] ?? "") });
      for (const tag of (fields["tags"] ?? []) as readonly string[]) {
        const spelled = tags.get(plain(tag));
        if (spelled === undefined) tags.set(plain(tag), [tag]);
        else if (!spelled.includes(tag)) spelled.push(tag);
      }
    });
    glyphs.sort((a, b) => (a.title < b.title ? -1 : a.title > b.title ? 1 : 0));
    return { glyphs, held: new Set(glyphs.map(({ title }) => title)), tags };
  });
}

function reachedBy(wiki: Wiki, { glyphs, held, tags }: Index, word: string): string[] {
  const out = new Set<string>();
  for (const tag of tags.get(word) ?? []) for (const title of wiki.getTiddlersWithTag(tag)) if (held.has(title)) out.add(title);
  for (const { title, name, character } of glyphs) if (name === word || character === word) out.add(title);
  for (const { title, name } of glyphs) if (`-${name}-`.includes(`-${word}-`)) out.add(title);
  return [...out];
}

function glyph(_source: Source, operator: Operator, { wiki }: Options): string[] {
  const index = indexOf(wiki), words = operator.operand.split(/\s+/).filter(Boolean).map(plain);
  if (words.length === 0) return index.glyphs.map(({ title }) => title);
  const [first, ...rest] = words.map((word) => reachedBy(wiki, index, word));
  return rest.reduce((kept, reached) => { const also = new Set(reached); return kept.filter((title) => also.has(title)); }, first!);
}

/** The shapes a drawing may hold, and the attributes each keeps; everything else a picture's file carries stays behind. */
const SHAPE = /<(\/?)(g|path|circle|ellipse|rect|line|polyline|polygon)\b([^>]*?)(\/?)>/g;
const KEEPS = /^(d|points|transform|cx|cy|r|rx|ry|x|y|x1|x2|y1|y2|width|height|fill|stroke|fill-rule|clip-rule|opacity|(fill|stroke)-opacity|stroke-(width|linecap|linejoin|miterlimit|dasharray))$/;
const WHITE = /^(#fff|#ffffff|white)$/i;

/** A borrowed icon's black ground: the full square, or a badge's full disc, drawn first with no colour of its own. */
const standsAsGround = (tag: string, at: ReadonlyMap<string, string>): boolean => !at.has("fill") && !at.has("stroke")
  && (at.get("d") === "M0 0h512v512H0z" || (tag === "circle" && at.get("r") === "128" && at.get("cx") === "128" && at.get("cy") === "128"));

/**
 * One picture's file as an inline drawing in the current text colour. Where the file paints white over a black ground, the ground
 * leaves, its white takes the text's colour, and its black draws nothing. Any other file keeps the colours it names.
 */
export function inlineSvg(file: string, size: string): string | null {
  const box = /<svg\b[^>]*\bviewBox="([-\d.\s,]+)"/.exec(file)?.[1];
  if (box === undefined) return null;
  let drawn = "", grounded = false, first = true;
  for (const [, closes, tag, attributes, alone] of file.matchAll(SHAPE)) {
    if (closes) { drawn += `</${tag}>`; continue; }
    const at = new Map([...attributes!.matchAll(/([a-z][a-z0-9-]*)="([^"<>]*)"/g)].map(([, name, value]) => [name!, value!]));
    if (first && tag !== "g") { first = false; if ((grounded = standsAsGround(tag!, at))) continue; }
    if (grounded && tag !== "g") {
      if (!at.has("fill")) { if (!at.has("stroke")) continue; at.set("fill", "none"); }
      for (const paint of ["fill", "stroke"]) if (WHITE.test(at.get(paint) ?? "")) at.set(paint, "currentColor");
    }
    drawn += `<${tag}${[...at].filter(([name]) => KEEPS.test(name)).map(([name, value]) => ` ${name}="${value}"`).join("")}${alone ? "/" : ""}>`;
  }
  const length = size.replace(/[^\w.%]/g, "");
  return `<svg width="${length}" height="${length}" viewBox="${box}" fill="currentColor">${drawn}</svg>`;
}

function svg(source: Source, operator: Operator, { wiki }: Options): string[] {
  const out: string[] = [];
  source((_tiddler, title) => {
    const fields = wiki.getTiddler(title)?.fields, cid = fields ? bodyCid(fields) : null;
    const file = cid === null ? fields?.["text"] : (wiki.getTiddler(cidUri(cid)) ?? wiki.getTiddler(BODY_PREFIX + cid))?.fields["text"];
    if (cid !== null && file === undefined) askBody(wiki as never, cid, String(fields!["type"] ?? ""), title);
    const drawing = typeof file === "string" && file !== "" ? inlineSvg(file, operator.operand) : null;
    if (drawing !== null) out.push(drawing);
  });
  return out;
}

/** The field a grown glyph draws on, and the columns that repeat mirrored. */
const FIELD = 5, HALF = 3;
/** The cells one digest grows: a hash of its whole spelling picks from the left three columns, and the right two mirror them. */
function cells(source: Source): string[] {
  const out: string[] = [];
  source((_tiddler, digest) => {
    let hash = 0x811c9dc5;
    for (const mark of digest) hash = Math.imul(hash ^ mark.codePointAt(0)!, 0x01000193) >>> 0;
    // The low bits of the product carry the least mixing; folding the high half over them lets every mark reach every cell.
    hash ^= hash >>> 15;
    for (let cell = 0; cell < FIELD * HALF; cell++) {
      if (((hash >>> cell) & 1) === 0) continue;
      const x = cell % HALF, y = Math.floor(cell / HALF);
      out.push(`${x} ${y}`);
      if (x < FIELD - HALF) out.push(`${FIELD - 1 - x} ${y}`);
    }
  });
  return out;
}

export { glyph as "lar.glyph", svg as "lar.glyph.svg", cells as "lar.glyph.cells" };
