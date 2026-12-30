/**
 * command-help — the words behind `lares help <command>` and every door's usage refusal: THE TERMINAL ASKS THE HERM.
 *
 * A door's words live in its affordance carriers, canon the herm wiki holds, and the herm renders them natively: the house skin's
 * templates (`afford/skin/cli` over `afford/skin/text`, `afford/index`) and its `afford` filter operator read each carrier there. `lares help <door> [<verb>…]` renders, through `lares wiki render`
 * (lar:///engine.wiki.renders), every API carrier whose cli spelling starts with those words; a bearing renders its own carrier.
 *
 * The render asks this process's one door to its house (`house-door.ts`): the vessel's socket inside the vessel, the record
 * road's relay on the host, the same door a line's bind rides. WHERE NO HOUSE ANSWERS, the seed this copy ships renders the same
 * span (`help-from-seed.ts`), so whoever founds their first house reads the founding page first. A house that stands and refuses
 * keeps its own refusal.
 *
 * A REFUSAL STAYS LOCAL. A command module that refuses on a bad sub-verb prints `helpLines`: its usage line and the help line
 * that renders the rest, never a copy of the carrier's words.
 */
import { houseAsk } from "./house-door.js";
import { readVerbOutcome } from "./verb-result.js";

/** The API tag every affordance carrier wears (lar:///ha.ka.ba/lares/api/pono/affordance). */
const API_TAG = "lar:///ha.ka.ba/lares/api";
const SKIN_CLI = "lar:///ha.ka.ba/lararium/tw5/afford/skin/cli";
const INDEX = "lar:///ha.ka.ba/lararium/tw5/afford/index";

/** A door's refusal lines: its usage, then the help line that renders its carriers through the wiki. */
export function helpLines(door: string): string[] {
  return [`usage: lares ${door} …`, `  lares help ${door}  renders its carriers through the herm`];
}

/** A wikitext attribute value, quoted for a span: TiddlyWiki's triple-quote form carries any `"` the value holds. */
const attr = (value: string): string => (value.includes('"') ? `"""${value}"""` : `"${value}"`);

/**
 * THE SPAN ONE DOOR'S HELP RENDERS: each API carrier whose cli spelling reads `lares <words>` or continues it by a word, through
 * the cli skin, one blank line between carriers. The match rides TiddlyWiki's own `regexp` over the `afford` operator's
 * `spells` and `also` views (a skin line's further spellings, `lares floor ledger` beside `lares floor run`).
 */
export function doorHelpSpan(words: readonly string[]): string {
  const spelled = `lares ${words.join(" ")}`.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return [
    `<$let re=${attr(`^${spelled}( |$)`)} spellings="[<currentTiddler>afford:cli[spells]] [<currentTiddler>afford:cli[also]] +[regexp<re>]">`,
    `<$list filter="[all[shadows+tiddlers]tag[${API_TAG}]!is[draft]] :filter[subfilter<spellings>] +[sort[]]" join="&#10;&#10;">`,
    `<$transclude $tiddler="${SKIN_CLI}"/>`,
    `</$list>`,
    `</$let>`,
  ].join("");
}

/** THE SPAN ONE BEARING'S CARD RENDERS: that carrier through the cli skin. */
export function bearingHelpSpan(address: string): string {
  return `<$tiddler tiddler=${attr(address)}><$transclude $tiddler="${SKIN_CLI}"/></$tiddler>`;
}

/** THE SPAN THE ACTS INDEX RENDERS: one line per API carrier, its cli spelling (else its bearing) and its role. */
export const INDEX_SPAN = `<$let surface="cli"><$transclude $tiddler="${INDEX}"/></$let>`;

/** What one render answered: the text, or the reason none rendered. */
export type Rendered = { readonly ok: true; readonly text: string } | { readonly ok: false; readonly reason: string };

/** Render one span in the herm, where canon rests (`wiki-render`, lar:///engine.wiki.renders) on this process's door. */
export async function renderSpan(span: string): Promise<Rendered> {
  try {
    const ask = await houseAsk();
    if (ask === null) return await (await import("./help-from-seed.js")).renderFromSeed(span) ?? { ok: false, reason: "no house answers" };
    const result = await ask("wiki-render", { recipe: "herm", text: span });
    const outcome = readVerbOutcome(result);
    if (!outcome.ok) return { ok: false, reason: outcome.error ?? "the render refused" };
    return { ok: true, text: String((outcome.output as { text?: unknown } | undefined)?.text ?? "") };
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : String(err) };
  }
}

/** What renders a span: the house by default; a caller (a test, another face) seats its own wiki. */
export type SpanRenderer = (span: string) => Rendered | Promise<Rendered>;
let seated: SpanRenderer = renderSpan;

/** Seat the renderer help asks; answers the one it replaced. */
export function seatHelpRenderer(render: SpanRenderer): SpanRenderer {
  const was = seated;
  seated = render;
  return was;
}

/** The line a render that came back empty or refused prints: the house reads the carriers, so a dark house names its door. */
function unrendered(what: string, why: string): string[] {
  return [`lares help ${what}: the herm rendered nothing (${why})`, "  a standing house renders them: `lares vessel stand`"];
}

/**
 * Render one door's help, or one bearing's card, through the herm to stdout. Answers whether anything rendered: a door no
 * carrier spells answers false, and the caller names it unknown.
 */
export async function renderCommandHelp(words: readonly string[], render: SpanRenderer = seated): Promise<boolean> {
  const what = words.join(" ");
  const address = bearingAddress(words[0] ?? "");
  const rendered = await render(address !== undefined && words.length === 1 ? bearingHelpSpan(address) : doorHelpSpan(words));
  if (!rendered.ok) { for (const line of unrendered(what, rendered.reason)) console.error(line); return true; }
  const text = rendered.text.replace(/\s+$/, "");
  if (text === "") return false;
  console.log(text);
  return true;
}

/** The acts index through the herm, one line per carrier; a dark house names its door. */
export async function renderActsIndex(render: SpanRenderer = seated): Promise<void> {
  const rendered = await render(INDEX_SPAN);
  if (!rendered.ok) { for (const line of unrendered("", rendered.reason)) console.error(line); return; }
  console.log(rendered.text.replace(/\s+$/, ""));
}

/** The address a help word names as an act: a full `lar:///<t1.t2.t3>` or a bare three-term bearing; undefined otherwise. */
export function bearingAddress(word: string): string | undefined {
  const bare = word.startsWith("lar:///") ? word.slice("lar:///".length) : word;
  return /^[a-z0-9-]+\.[a-z0-9-]+\.[a-z0-9-]+$/.test(bare) ? `lar:///${bare}` : undefined;
}
