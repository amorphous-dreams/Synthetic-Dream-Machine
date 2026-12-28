/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/call
type: application/javascript
module-type: startup
\*/
/**
 * call — THE ONE CALL SHAPE: a verb and named params, resolved,
 * bound and dispatched by one rule on every surface. It publishes `$tw.lares.call(verb, params)`; the daemon verb `call`
 * (`makeCallReactor` in `verb-dispatcher.ts`) runs the same plan host-side.
 *
 *   resolve  the leading word reaches an address: an address in either spelling, a verb word (`get`), or any skin's spelling
 *            (`oracle cast`, `tiddler_get`), through `routesOf` over the live stack; a shared word (`get`) chooses by the
 *            `by/` param its skin lines name (`by/title`, `by/filter`), so the choice rests in carrier records a layer may move.
 *   bind     the params meet the live `#/takes` lines of the carrier the stack seats (`carrierOf`): `needs/required`,
 *            `needs/one-of`, `needs/all-of`, `default/` (the container default, fork 5, rides the shared
 *            `#/takes/container` line like any other); an unknown param refuses by name with the nearest name and a cure.
 *   dispatch the address meets one address-to-reactor registry (`VerbTable.answer` in `verb-dispatcher.ts`); a carrier whose
 *            door the host runs (`handler/host` on a skin line) answers its bound params for the host to run; an address with
 *            neither refuses `affordance-unhandled` with a cure.
 *   stamp    every answer names the carrier that shaped it: `carrier/<title> bag/<address> base/<hash>` on the has line, and
 *            `carrier: {carrier, bag, base}` beside it (fork 4); a page a plugin packs says `plugin/<title>` in the bag's place.
 *
 * MUTABILITY AT THE ROOT: every line the plan reads (`#/skins`, `#/takes` with its defaults) resolves through the caller's
 * whole stack, working layers included; no fence guards a carrier. A CARRIER DESCRIBES; IT NEVER GRANTS (DAM law 1): the
 * reactor's own door checks the ocap, the base and the hand. `base` stands as the one guard name.
 *
 * A SIGIL GOES IN, A SIGIL COMES OUT (landing 5): a whole call sigil (``<<~ lares get=`Room 4`>>``) reads through TiddlyWiki's own
 * macro-call parser in the VM (`callOfSigil`), and every cure renders as a call sigil a reader runs as written (`cureCall`), the
 * triple quote carrying any value that holds a substitution mark (`sigilQuote` in `affordance-lines`).
 *
 * TWO DIALS (landing 6, re-cut by the keyword head to the boot seed's own values): `mu` names the LENS (`modules/mu.ts`: a
 * tool-carry, `?0` `*!` `00`, a lone glyph or the seed's word reading pono), meets the cells the carrier's `#/takes` tables,
 * and rides the plan as its canonical carry for the seat to turn into its reactor's args; Rest (`00`) needs no cell. A
 * conflict carry answers its first tool and names the second as the next call (`mu.then`); a carry outside the table refuses
 * `mu-cell-empty` with the nearest cell as a cure sigil. `aperture` names the RANGE (`modules/aperture.ts`: `N/rank`, the
 * rank or the number) and rides the plan as its rank: the card at `measure`, the whole at `arc`. A carrier's `default/` lines
 * seat each dial's default (reads `00`, writes `?0`; the bare door `beat`); every answer echoes the carry and the `N/rank` it
 * read, a defaulted Rest left silent.
 *
 * DRY PREVIEWS EVERY WRITE AND ACT (landing 7): a carry holding `_` reaches a seat that walks its door's law to the last step
 * and lands nothing (`CallSeat.dry`), and the answer carries the carrier's seat hints (`hints`: its `#/gate` lines and any
 * `signs` line). A registry seat that walks no dry path refuses the dry carry `mu-cell-empty` and names the plain call
 * (`dryUnwalked`); a host or seat door takes the carry only where its line names `dry/walks`, and the door's own code decides
 * past that (the terminal's `HostDoor.dry`, the seat's `SEAT_DRY`), refusing `mu-cell-empty` where it walks none. So a preview
 * never lands as a write, whatever a layer above tables.
 *
 * THE STACK ANSWERS; A FLOOR RUNG STANDS ONLY WHERE A RIG SEATS ONE (`floorReaderOf`): a vessel, node or browser, reads every
 * record off its live stack. A rig that seats a floor gets its records beneath the stack's cascade, the stack's carrier still
 * winning, and an answer that floor shaped names the pack by its `base/<hash>` alone.
 *
 * In the VM the call dispatches through `$tw.lares.callDoor`, the host's seat of the registry; where no host seats one, the
 * call answers its plan (`handler/host`, the bound params), so a reader sees what would run.
 *
 * WHO RUNS THE DOOR (landings 9 and 11): a skin line's `handler/` names it per surface. `handler/host` (a terminal's door, which
 * reads host files or asks y/N) and `handler/seat` (an act whose handler rests in the MCP seat's own process) answer the bound
 * params for that host or seat to run; a line naming neither reaches the registry. The call's own surface line decides, and a
 * surface with no line of its own takes `handler/host` where any line names it. A host door that walks a dry path says so on its
 * line (`dry/walks`), and only then does the plan carry a `_` to it; the line is testimony, never the gate. Whether a host or seat
 * door previews is a fact of its own code: the terminal's door (`HostDoor.dry`) and the seat (`SEAT_DRY`) refuse a `_` carry
 * `mu-cell-empty` at any door whose code walks none, as `runPlan` reads `CallSeat.dry` for the registry.
 *
 * THE MACHINA'S VOICE (landing 21): every answer's human line and every call refusal render through Iris-Sprite's templates
 * (`lar:///ha.ka.ba/shrine/sprite/iris`, `#/answer/template` and `#/refusal/template`), read through the caller's stack
 * like any record, so a layer above canon re-shapes the voice by seating a slot; the baked pack carries canon's templates as the
 * floor. No answer prints her name.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/affordance
 */
import { readQualifiedLar } from "@lararium/mesh/realm-prefix";
import { VerbRefusal, isVerbRefusal } from "@lararium/mesh/verb-refusal";
import { isDoorBand, type DoorBand } from "@lararium/mesh/door-band";
import { canonicalJsonBytes, sha256HexBytesSync } from "@lararium/mesh/crypto";
import type { LaresCallDoor, LaresTw5Extension } from "../types/lares-globals.js";
import type { TW5Instance } from "../types/tiddlywiki.js";
import { AFFORDANCE_TAG, AFFORD_SURFACES, type AffordSurface, type HasLine, addressOfTitle, bareAddressOf, kaheaTitles, renderCall, shellValue, sigilQuote, spellArg, unquoted, wordRuns, seatsOf, skinOmits, skinLine } from "../affordance-lines.js";
import { baseWikiOf, heedChanges } from "../wiki-changes.js";
import { argOnSurface, answersWhole, boundInside, carrierOf, carrierRootsIn, routeOfCall, routesOf, seatHintLines, skinLines, takesLines, type AffordRoutes, type CarrierView, type TextOf } from "../affordance-read.js";
import { hasLine, param } from "../has-line.js";
import { restsIn, type BagOf } from "../bag-of.js";
import { HOUSE_FILTERS_FLOOR, HOUSE_FILTERS_TITLE, filtersTextOfWiki, houseBlocksOf } from "../house-filters.js";
import { isDryCarry, isMuFault, lookupMu, muCellsOf, muWordsOf, readMu, type MuFault, type MuReading } from "./mu.js";
import { apertureWords, isApertureFault, readAperture, type Aperture } from "./aperture.js";

export const name        = "lararium-call";
export const after       = ["startup"];
export const synchronous = true;

declare const $tw: (Partial<TW5Instance> & LaresTw5Extension) | undefined;

/** What a call reads of a wiki: each record's text, the titles that may hold carriers, which title stands, and a record's receipt. */
export interface CallReader {
  readonly textOf: TextOf;
  /** The titles the routes read: every carrier root and `#/skins` slot the view holds (a superset reads the same). */
  titles(): Iterable<string>;
  /** The routes over this view, held while the wiki's change count and the view's reach stand still; absent, `resolveCall` derives them. */
  routes?(): AffordRoutes;
  readonly carriers: CarrierView;
  /** The receipt one carrier record hands: its bag (the layer that answered) and its base (the record hash a writer names). */
  receiptOf(title: string): CallReceipt;
  /**
   * THE SURFACE AS THE DOOR: the titles the API surface lists at one address's bearing,
   * `[tag[lar:///ha.ka.ba/lares/api]] :filter[lar.bearing[]match<bearing>]`. Absent where the reader holds no engine to run the
   * compass in; the call then resolves by the stack alone.
   */
  listed?(address: string): readonly string[];
}

/** Where a call's carrier rested. `silent` names the wiki that did not answer, where the pack it last handed spoke for it. */
export interface CallReceipt extends RestingPlace { readonly carrier: string; readonly base: string; readonly silent?: string }

/** Where a carrier rests: its bag by `lar:` address, or the plugin that packs it; neither where nobody can say. The has line says
 *  whose place it names, since the record an answer speaks of rests elsewhere. */
export interface RestingPlace { readonly bag?: string; readonly plugin?: string }
export const placeParams = (at: RestingPlace): string[] => [...(at.bag === undefined ? [] : [param("carrier-bag", at.bag)]), ...(at.plugin === undefined ? [] : [param("carrier-plugin", at.plugin)])];

function restingPlace(wiki: ReaderWiki, title: string): RestingPlace {
  const bag = restsIn(wiki, title);
  if (bag) return { bag };
  const plugin = wiki.getShadowSource?.(title);
  return plugin ? { plugin } : {};
}

/** A call resolved and bound: the address, the carrier the stack seats, the surface, and the params in neutral names. */
export interface CallPlan {
  readonly address: string;
  readonly carrier: string;
  readonly surface: AffordSurface;
  readonly params: Readonly<Record<string, unknown>>;
  /** The params as the caller would speak them, the words a cure past the bind repeats; absent where a rig hands a plan by hand. */
  readonly said?: Readonly<Record<string, unknown>> | undefined;
  /** True where a skin line names `handler/host` or `handler/seat`: the host (the CLI) or the seat runs the door, never the registry. */
  readonly host: boolean;
  /** True where the call's own surface line names `handler/seat`: the MCP seat's own process runs the act (fork 10). */
  readonly seat?: boolean | undefined;
  /** True where the host or seat door names `dry/walks`: a `_` carry reaches it, and it lands nothing. */
  readonly dryWalks?: boolean | undefined;
  /** The house verb a host line names (`asks/<verb>`), with the answer key that must read true where one stands (`wants/<key>`). */
  readonly asks?: { readonly verb: string; readonly wants?: string } | undefined;
  /** The words the terminal runs where a host line reads `runs/line`: the card's own spelling, its bound params in their seats. */
  readonly line?: readonly string[] | undefined;
  /** The lens a `mu` param asked and the cell that answers it (landing 6); absent where the call names no `mu`. */
  readonly mu?: MuCall | undefined;
  /** The range an `aperture` param asked, read to its band (the keyword head); absent where the call names none. */
  readonly aperture?: Aperture | undefined;
  /** True where the `mu` came from a carrier's `default/` line rather than the call. */
  readonly muDefaulted?: boolean | undefined;
  /** The action tiddler a skin line names (`acts/<title>`, landing 13), its words as the card's own wiki holds them; no `text` where none stands. */
  readonly act?: { readonly title: string; readonly text?: string } | undefined;
  /** The page a skin line names (`reads/<title>`), its template as the card's own wiki holds it: the wiki the call names draws it. */
  readonly page?: { readonly title: string; readonly text: string } | undefined;
  /** The template that refuses before the page draws (`checks/<title>`). */
  readonly checks?: { readonly title: string; readonly text: string };
}

/** One seat hint a carrier tables: a `gate` line (who may ask, the ocap the door checks) or a `signs` line. */
export interface SeatHint { readonly entity: string; readonly name: string; readonly params: Readonly<Record<string, string>>; readonly role: string }

/** A plan's depth: the cell's reading, the next call a conflict names (a call sigil), and a dry carry's seat hints. */
export interface MuCall extends MuReading {
  readonly next: string | null;
  /** The carrier's seat hints, read where the carry holds the dry tool (landing 7); absent otherwise. */
  readonly hints?: readonly SeatHint[] | undefined;
}

/** A refusal the call itself answers (before any reactor): its code leads the message, and `cure` renders a runnable call. */
export class CallRefusal extends VerbRefusal {
  /** What stands in the way, one line, apart from the code and the cure. */
  readonly detail: string;
  /** Every refusal answers on the void band (Iris #/bands): a named refusal with its runnable cure. */
  readonly band: DoorBand = "void";
  /** `line` stands for the whole message where a voice rendered it (landing 21); absent, the code, the detail and the cure join. */
  constructor(reason: string, message: string, readonly cure?: string, line?: string) {
    super(reason, line ?? (cure ? `${reason}: ${message}; cure: ${cure}` : `${reason}: ${message}`));
    this.detail = message;
  }

  /**
   * THE REFUSAL'S HAS LINE (Iris #/refusal): the address asked, `band/void refused/<code>`, what stands in the way as its tagline.
   * The cure rides beside it as a call sigil (`cure`), never folded into the line.
   */
  hasOf(asked: string): string {
    return refusalHas(asked, this.reason, this.detail);
  }
}

/** A refusal's has line: `<<~ has name=`<asked>` params=`band/void refused/<code> ~ <detail>`>>`. */
export function refusalHas(asked: string, reason: string, detail: string): string {
  return hasLine(asked.trim() === "" ? "call" : asked.trim(), [param("band", "void"), param("refused", reason)], detail);
}

const bare = (address: string): string => bareAddressOf(address) ?? address.replace(/^lar:\/\/\//, "");

/** The edit distance between two names, for the nearest-name cure. */
function distance(a: string, b: string): number {
  const line = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = line[0]!;
    line[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const held = line[j]!;
      line[j] = Math.min(line[j]! + 1, line[j - 1]! + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = held;
    }
  }
  return line[b.length]!;
}

/** The nearest of `names` to `word`, or null where none stands. */
export function nearestName(word: string, names: Iterable<string>): string | null {
  let best: string | null = null;
  let score = Infinity;
  for (const n of [...names].sort()) {
    const d = distance(word, n);
    if (d < score) { best = n; score = d; }
  }
  return best;
}

/** A param's value as the sigil writes it: a switch stays `true`, a list or a map rides as its JSON, anything else as its string. */
const sigilArg = (v: unknown): string | true => (v === true ? true : typeof v === "object" && v !== null ? JSON.stringify(v) : String(v));

/**
 * HOW A CURE SPELLS A CALL'S PARAMS: the params the caller gave, with another wiki named in the title's address and no default the
 * caller never wrote (`spokenParams` at a door that holds the island book). A wiki VM reads no other wiki, so it says them as given.
 */
export interface CallSpeech {
  (params: Readonly<Record<string, unknown>>): Readonly<Record<string, unknown>>;
  /** The call's own word as its caller spoke it, where the act's address named the wiki (`lar://herm/carriage.bag.copies`). */
  word?(word: string): string;
}
const asGiven: CallSpeech = (params) => params;

/** A neutral call rendered as a call sigil (landing 5): the cure a reader runs as written, on any surface, `call` reading it back. */
export function cureCall(word: string, params: Readonly<Record<string, unknown>>): string {
  return renderCall("sigil", word, { address: "", args: Object.entries(params).map(([k, v]) => [k, sigilArg(v)] as const) });
}

/** A cure in its caller's own speech: the word and the params, each as the caller spells them. */
const cureSaid = (speak: CallSpeech, word: string, params: Readonly<Record<string, unknown>>): string => cureCall(speak.word?.(word) ?? word, speak(params));

/** One attribute of a macro call as TiddlyWiki's parser hands it (`parseMacroParameterAsAttribute`). */
export interface MacroCallAttribute {
  readonly name: string;
  readonly type: string;
  readonly value?: unknown;
  readonly rawValue?: string;
  readonly isPositional?: boolean;
  readonly assignmentOperator?: string;
  /** A `((name))` value: TiddlyWiki types it `macro` too, and it carries no door call. */
  readonly isMVV?: boolean;
  readonly start?: number;
  readonly end?: number;
}

/** A macro call as TiddlyWiki's parser hands it (`parseMacroInvocationAsTransclusion`): a transclusion node. */
export interface MacroCallNode {
  readonly end: number;
  readonly attributes: Readonly<Record<string, MacroCallAttribute>>;
  readonly orderedAttributes: readonly MacroCallAttribute[];
}

/** TiddlyWiki's own macro-call parser, `$tw.utils.parseMacroInvocationAsTransclusion`: the one reader a call sigil meets. */
export type MacroCallParse = (source: string, pos: number) => MacroCallNode | null;

/**
 * THE EVALUATOR SEAM (course/sigil-calls-nest, the superset ruling): memetic-wikitext serves as a superset of TiddlyWiki
 * wikitext, so any TiddlyWiki call may nest and any value TiddlyWiki types for a render evaluates as TiddlyWiki evaluates it.
 * `value` reads one parsed attribute as `Widget.prototype.computeAttribute` does (a filter's first result, a text reference's
 * text, a macro call's value, an MVV's first value, a substituted string's substitution); `defines` tells a bare inner call
 * that names a defined TiddlyWiki variable (a macro or procedure) from a bare door address. The caller supplies its own wiki:
 * where none rides, `callOfSigil` keeps its refusal, naming the evaluator as missing.
 */
export interface CallEvaluator {
  value(attr: MacroCallAttribute): string | undefined;
  defines?(name: string): boolean;
}

/** The slice of a TiddlyWiki wiki an evaluator reads through. */
export interface EvaluatorWiki { makeWidget(parser: unknown, options?: unknown): unknown }

type EvalWidget = {
  computeAttribute(attr: MacroCallAttribute, options?: { asList?: boolean }): unknown;
  getVariable(name: string, options?: { defaultValue?: string }): string | undefined;
  render?(parent: unknown, next: unknown): void;
  children?: EvalWidget[];
};

/**
 * `wiki`'s own evaluator: a root widget over that wiki, its global macros imported (`$:/tags/Macro`, as a page render imports
 * them), built on first use. Render-time evaluation: it reads the wiki's tiddlers, filters and global variables, and fires no
 * action; no `currentTiddler` or other widget-scoped variable stands (a call carries no render tree).
 */
export function evaluatorOf(wiki: EvaluatorWiki, document?: { createElement(tag: string): unknown }): CallEvaluator {
  let scope: EvalWidget | undefined;
  const widget = (): EvalWidget => {
    if (scope !== undefined) return scope;
    const tree = [{ type: "importvariables", attributes: { filter: { name: "filter", type: "string", value: "[[$:/core/ui/PageMacros]] [all[shadows+tiddlers]tag[$:/tags/Macro]!has[draft.of]]" } }, children: [{ type: "text", text: "" }] }];
    // HEADLESS: render into `$tw.fakeDocument`, never a real DOM (the caller hands the fake document its VM holds).
    const root = wiki.makeWidget({ tree }, document === undefined ? undefined : { document }) as EvalWidget;
    root.render?.(document?.createElement("div"), null);
    let leaf: EvalWidget = root;
    while (leaf.children !== undefined && leaf.children.length > 0) leaf = leaf.children[leaf.children.length - 1]!;
    return (scope = leaf);
  };
  return {
    value: (attr) => {
      const out = widget().computeAttribute(attr, attr.isMVV === true ? { asList: true } : {});
      const first = Array.isArray(out) ? out[0] : out;
      return first === undefined || first === null ? undefined : String(first);
    },
    defines: (name) => widget().getVariable(name, { defaultValue: "\u0000" }) !== "\u0000",
  };
}

/** The one spelling a nested act takes: the cure every refusal of an inner call names. */
export const NESTED_ACT_CURE = "<<~ lares act=<<~ lar <door> …>> >>";

/** One level's key: a positional reads as its own word (a switch), a named param as its name. */
const keyOf = (a: MacroCallAttribute): string => (a.isPositional ? String(a.value ?? "") : a.name);

/** The value one attribute carries as written: a switch `true`, a string its value, a ticked one its `rawValue` (a call substitutes nothing). */
const valueOf = (a: MacroCallAttribute): unknown => (a.isPositional ? true : a.type === "substituted" ? a.rawValue ?? "" : String(a.value ?? ""));

/** The key one level names twice, or undefined. */
const twiceIn = (attrs: readonly MacroCallAttribute[]): string | undefined => attrs.map(keyOf).find((key, i, keys) => keys.indexOf(key) !== i);

/**
 * THE SCHEME REJOINED: TiddlyWiki's `name:value` rule reads `lar://x.y.z` and `lar:///x.y.z` as a param `lar` holding
 * `//x.y.z` or `///x.y.z`; the reader joins either back into the local form, `lar:///x.y.z`.
 */
const larStitched = (value: string): string => (value.startsWith("///") ? `lar:${value}` : `lar:/${value}`);

/** One attribute evaluated as TiddlyWiki evaluates it; the evaluator's own fault refuses `sigil-malformed`, never escapes bare. */
function evalAttr(evaluator: CallEvaluator, attr: MacroCallAttribute, source: string): string {
  try { return evaluator.value(attr) ?? ""; } catch (fault) {
    throw new CallRefusal("sigil-malformed", `${source} carries a value TiddlyWiki's evaluation refuses (${attr.name || "positional"}, ${attr.type}): ${fault instanceof Error ? fault.message : String(fault)}`);
  }
}

/**
 * A CALL HOLDS A CALL (course/sigil-calls-nest): the door call an `act=` value carries, read off TiddlyWiki's own parse of it.
 * Canonical ``<<~ lar <door> …>>``: the sigil `~`, positional `lar` (the scheme spoken), then the door's address, then the
 * door's own params in their own keyspace. ``<<~lar <door> …>>`` reads alike. The colon form (``<<~ lar://<door> …>>``,
 * ``<<~ lar:///<door> …>>``) reads as TiddlyWiki's `name:value` param `lar`, rejoined into `lar:///<door>` only where it leads. A
 * bare TiddlyWiki call (``<<<door> …>>``) names its door as its variable. Any other inner sigil refuses `sigil-malformed`,
 * naming the canonical form as its cure.
 */
function nestedDoorOf(at: MacroCallAttribute, source: string, evaluator?: CallEvaluator): { word: string; attrs: MacroCallAttribute[] } {
  const node = at.value as MacroCallNode;
  const head = String(node.attributes["$variable"]?.value ?? "");
  const attrs = node.orderedAttributes.filter((a) => a.name !== "$variable");
  const refuse = (why: string): never => { throw new CallRefusal("sigil-malformed", `${source} carries ${why} in act=; a nested act rides <<~ lar <door> …>>, and no evaluator stands here to run another call as TiddlyWiki does`, NESTED_ACT_CURE); };
  // ANY OTHER CALL EVALUATES as TiddlyWiki evaluates a macro-valued attribute; its result text names the door (empty: missing).
  const evaluated = (why: string): { word: string; attrs: MacroCallAttribute[] } => {
    if (evaluator === undefined) return refuse(why);
    return { word: evalAttr(evaluator, at, source).trim(), attrs: [] };
  };
  const addressed = (): string => {
    const door = attrs.shift();
    if (door === undefined || !door.isPositional || door.type !== "string" || String(door.value ?? "") === "") return refuse(`a ~lar call naming no door`);
    return String(door.value);
  };
  if (head === "~" || head === "~lar") {
    if (head === "~") {
      const lead = attrs[0];
      if (lead !== undefined && !lead.isPositional && lead.name === "lar" && lead.assignmentOperator === ":" && String(lead.value ?? "").startsWith("//")) {
        attrs.shift();
        return { word: larStitched(String(lead.value)), attrs };
      }
      if (lead === undefined || !lead.isPositional || lead.type !== "string" || String(lead.value ?? "") !== "lar") {
        return evaluated(`the sigil <<~ ${lead === undefined ? "" : keyOf(lead)} …>>`);
      }
      attrs.shift();
    }
    return { word: addressed(), attrs };
  }
  if (head.startsWith("~lar:")) return { word: larStitched(head.slice("~lar:".length)), attrs };
  if (head.startsWith("~")) return evaluated(`the sigil <<${head} …>>`);
  if (head === "") return refuse("a call naming no door");
  if (evaluator?.defines?.(head) === true) return evaluated(`the TiddlyWiki call <<${head} …>>`);
  return { word: head, attrs };
}

/** One call carries ordered attributes; dispatch ignores their order, while rendering preserves it. */
export interface CallNode {
  readonly name: string;
  readonly attrs: readonly (readonly [string, string | CallNode])[];
}

function treeOfLevels(name: string, outer: Record<string, unknown>, inner?: { word: string; params: Record<string, unknown> }): CallNode {
  return { name, attrs: Object.entries(outer).map(([key, value]) => [key, key === "act" && inner !== undefined
    ? { name: "lar", attrs: [["lar", inner.word], ...Object.entries(inner.params).map(([k, v]) => [k, String(v)] as const)] }
    : String(value)] as const) };
}

/** Read a call tree through TiddlyWiki's parser. */
export function callTreeFromSigil(sigil: string, parse: MacroCallParse | undefined, evaluator?: CallEvaluator): CallNode {
  const source = sigil.trim();
  if (parse === undefined) throw new CallRefusal("sigil-malformed", `no TiddlyWiki engine stands here to read ${source}`);
  const node = parse(source, 0);
  if (node === null || node.end !== source.length) throw new CallRefusal("sigil-malformed", `TiddlyWiki's parser cannot read one call in ${source}`);
  const head = String(node.attributes["$variable"]?.value ?? "");
  const rest = node.orderedAttributes.filter((a) => a.name !== "$variable");
  let name = head.startsWith("~") ? head.slice(1) : head;
  if (name === "") name = String(rest.shift()?.value ?? "");
  let door: string | undefined;
  if (name === "lar") {
    const lead = rest.shift();
    door = lead?.assignmentOperator === ":" && lead.name === "lar" ? larStitched(String(lead.value)) : String(lead?.value ?? "");
  }
  const nestedAt = name === "lares" ? rest.find((a) => a.name === "act" && !a.isPositional && a.type === "macro" && a.isMVV !== true) : undefined;
  const nested = nestedAt === undefined ? undefined : nestedDoorOf(nestedAt, source, evaluator);
  const outer = readLevel(rest, source, nestedAt, evaluator);
  const inner = nested === undefined ? undefined : readLevel(nested.attrs, source, undefined, evaluator);
  if (outer.typed.length || inner?.typed.length) throw new CallRefusal("sigil-malformed", `${source} carries a value needing an evaluator`);
  const attrs: Array<readonly [string, string | CallNode]> = [];
  if (door !== undefined) attrs.push(["lar", door]);
  for (const a of rest) {
    if (a === nestedAt && nested !== undefined && inner !== undefined) attrs.push(["act", treeOfLevels("lar", { lar: nested.word, ...inner.params })]);
    else if (keyOf(a) in outer.params) attrs.push([keyOf(a), String(outer.params[keyOf(a)])]);
  }
  return { name, attrs };
}

/** Render each node with its own attributes. */
export function callTreeToSigil(tree: CallNode): string {
  const attrs = [...tree.attrs];
  const door = tree.name === "lar" ? attrs.shift()?.[1] : undefined;
  const lead = door === undefined ? "" : ` ${JSON.stringify(String(door))}`;
  return `<<~ ${tree.name}${lead}${attrs.map(([key, value]) => ` ${key}=${typeof value === "string" ? sigilQuote(value) : callTreeToSigil(value)}`).join("")}>>`;
}

export type CallJsonValue = string | { readonly [key: string]: CallJsonValue };
/** Carry a call's name as the tool and its attributes as arguments. */
export function callTreeToJson(tree: CallNode): { name: string; args: Record<string, CallJsonValue> } {
  const args: Record<string, CallJsonValue> = {};
  for (const [key, value] of tree.attrs) {
    if (typeof value === "string") args[key] = value;
    else {
      const nested = callTreeToJson(value);
      args[key] = value.name === "lar" ? nested.args : { [nested.name]: "", ...nested.args };
    }
  }
  return { name: tree.name, args };
}

/** Read a tool and its argument map into a call tree. */
export function callTreeFromJson(name: string, args: Readonly<Record<string, CallJsonValue>>): CallNode {
  return { name, attrs: Object.entries(args).map(([key, value]) => {
    if (typeof value === "string") return [key, value] as const;
    const entries = Object.entries(value);
    const nestedName = entries[0]?.[0] ?? "";
    return [key, nestedName === "lar" ? callTreeFromJson("lar", value) : callTreeFromJson(nestedName, Object.fromEntries(entries.slice(1)))] as const;
  }) };
}

/** Render argv after the executable; nested calls occupy one sigil argument. */
export function callTreeToArgv(tree: CallNode): string[] {
  if (tree.attrs.some(([, value]) => typeof value !== "string")) return [callTreeToSigil(tree)];
  return tree.attrs.map(([key, value], index) => tree.name === "lar" && index === 0 && key === "lar" ? String(value) : `${key}=${String(value)}`);
}

/** Read argv after the executable, using the wiki parser for a nested sigil. */
export function callTreeFromArgv(argv: readonly string[], parse?: MacroCallParse): CallNode {
  if (argv.length === 1 && argv[0]!.trimStart().startsWith("<<~")) return callTreeFromSigil(argv[0]!, parse);
  const lar = argv[0]?.startsWith("lar:///") === true;
  const attrs: Array<readonly [string, string]> = [];
  for (const [index, arg] of argv.entries()) {
    if (lar && index === 0) { attrs.push(["lar", arg]); continue; }
    const at = arg.indexOf("=");
    attrs.push(at < 0 ? [arg, "true"] : [arg.slice(0, at), arg.slice(at + 1)]);
  }
  return { name: lar ? "lar" : "lares", attrs };
}

/**
 * A SIGIL GOES IN (comms-ux-enacts landing 5): ``<<~ lares get=`Room 4`>>`` read by TiddlyWiki's own macro-call parser inside the
 * VM, never a second parser beside it. ONE HEAD CALLS: `~lares` (`<<~ lares …>>` and `<<~lares …>>` read alike), its act key
 * naming the verb (`laresActOf`); the seven verb heads (`<<~ get …>>` and kin, an address or a spelling as the head) retired
 * with comms-ux 12, so any other head refuses `sigil-malformed`, its cure the same call under `~lares`. Each named param keeps
 * the value the parser hands, a ticked one its `rawValue` as written (a call substitutes nothing), the triple tick and every
 * string literal included; a bare word past the head reads as a switch.
 *
 * A CALL HOLDS A CALL (course/sigil-calls-nest): `act=` may carry the door's call itself, ``<<~ lares act=<<~ lar
 * engine.filter.watches filter=`[tag[memory]]`>> >>``, read structurally (`nestedDoorOf`): the inner call names the word, and its
 * params ride in their own keyspace (`act`, `filter`, any name), so a door arg that shares a key with the sigil has a home. Each
 * level names each key once; a key named at both levels refuses, as does any other act key beside a nested act.
 *
 * THE SUPERSET RULING: where an `evaluator` rides, any other inner call in `act=` (another sigil, any TiddlyWiki macro or
 * procedure) and every value the parser types for a render (filtered, indirect, macro, MVV, substituted) evaluate as TiddlyWiki
 * evaluates them (`Widget.prototype.computeAttribute`), a result of nothing reading as missing. Where none rides (a rig that passes
 * only `parse`), such a value refuses `sigil-malformed`, naming the evaluator as missing, its cure the same call with that value
 * written as text; a source the parser reads no call in, or reads past before its end, refuses in the parser's own measure.
 */
export function callOfSigil(sigil: string, parse: MacroCallParse | undefined, evaluator?: CallEvaluator): { word: string; params: Record<string, unknown> } {
  const source = sigil.trim();
  if (parse === undefined) throw new CallRefusal("sigil-malformed", `no TiddlyWiki engine stands here to read ${source}; a call sigil parses in the VM alone`);
  const node = parse(source, 0);
  if (node === null) throw new CallRefusal("sigil-malformed", `TiddlyWiki's macro-call parser (parseMacroInvocationAsTransclusion) reads no call in ${source}`);
  if (node.end !== source.length) {
    throw new CallRefusal("sigil-malformed", `TiddlyWiki's macro-call parser reads one call ending at offset ${node.end}; ${JSON.stringify(source.slice(node.end))} stays unread`);
  }
  const head = String(node.attributes["$variable"]?.value ?? "");
  const rest = node.orderedAttributes.filter((a) => a.name !== "$variable");
  let word = head.startsWith("~") ? head.slice(1) : head;
  if (word === "") {
    const lead = rest.shift();
    // A SCHEME IS NO PARAM: an unquoted `lar:///x.y.z` reads to the parser as a param `lar` (the colon caveat); the head rejoins it.
    if (lead !== undefined && !lead.isPositional && lead.assignmentOperator === ":" && String(lead.value ?? "").startsWith("//")) word = `${lead.name}:${String(lead.value)}`;
    else if (lead !== undefined && lead.isPositional && lead.type === "string") word = String(lead.value ?? "");
    else throw new CallRefusal("sigil-malformed", `${source} names no verb: the head reads \`${head}\`, and no word follows it`, "<<~ lares get=`<title>`>>");
  }
  // THE NESTED ACT: `act=` carrying a whole call, read before any other value, so a malformed inner call refuses by its own name.
  const nestedAt = word === "lares" ? rest.find((a) => a.name === "act" && !a.isPositional && a.type === "macro" && a.isMVV !== true) : undefined;
  const nested = nestedAt !== undefined ? nestedDoorOf(nestedAt, source, evaluator) : undefined;
  // ONE KEY, ONE VALUE: a key the call names twice refuses by name, never the last value silently overwriting the first. Where
  // the twice-named key is `act`, the cure nests the second value inside the first: the door's own `act` arg has a home there.
  const twice = twiceIn(rest);
  if (twice !== undefined) {
    const kept: Record<string, unknown> = {};
    for (const a of rest) if (!(keyOf(a) in kept)) kept[keyOf(a)] = a === nestedAt ? nested!.word : valueOf(a);
    if (twice === "act" && word === "lares") {
      const second = rest.filter((a) => keyOf(a) === "act")[1]!;
      const { act: first, ...others } = kept;
      throw new CallRefusal("sigil-malformed", `${source} names act= twice; the door's own act rides inside a nested call`, cureCall(String(first), { ...others, act: valueOf(second) }));
    }
    const lead = word === "lares" ? (() => { try { return laresActOf(kept, source); } catch { return { word, params: kept }; } })() : { word, params: kept };
    throw new CallRefusal("sigil-malformed", `${source} names ${twice}= twice; one call names each key once`, cureCall(lead.word, lead.params));
  }
  const read = readLevel(rest, source, nestedAt, evaluator);
  // An act evaluating to nothing names no door: the key stays out, so the status door opens, as TiddlyWiki reads a missing value.
  if (nested !== undefined && nested.word !== "") read.params["act"] = nested.word;
  const inner = nested !== undefined ? readLevel(nested.attrs, source, undefined, evaluator) : undefined;
  const typed = [...read.typed, ...(inner?.typed ?? [])];
  if (typed.length > 0) {
    const cure = word === "lares" ? laresActOf(read.params, source) : { word, params: read.params };
    throw new CallRefusal("sigil-malformed", `${source} carries a value the parser types for a render: ${typed.join(", ")}; no evaluator stands here to evaluate it as TiddlyWiki does, so a call reads its values as written`, cureCall(cure.word, { ...cure.params, ...(inner?.params ?? {}) }));
  }
  if (word !== "lares") {
    throw new CallRefusal("sigil-malformed", `${source} heads its call with \`${word}\`; every act rides the one act sigil ~lares`, cureCall(word, read.params));
  }
  const tree = callTreeFromSigil(source, parse, evaluator);
  const outer = laresActOf(nested?.word === "" ? read.params : tree, source);
  for (const key of Object.keys(outer.params)) {
    if (read.params[key] === true) outer.params[key] = true;
  }
  if (inner === undefined) return outer;
  const innerTwice = twiceIn(nested!.attrs);
  if (innerTwice !== undefined) {
    throw new CallRefusal("sigil-malformed", `${source} names ${innerTwice}= twice inside its nested act; one call names each key once`, cureCall(outer.word, { ...outer.params, ...inner.params }));
  }
  const both = Object.keys(inner.params).find((key) => key in outer.params);
  if (both !== undefined) {
    throw new CallRefusal("sigil-malformed", `${source} names ${both}= both beside act= and inside it; one call names each key once, the door's params inside`, cureCall(outer.word, { ...outer.params, ...inner.params }));
  }
  return { word: outer.word, params: { ...outer.params, ...inner.params } };
}

/**
 * One level's params, and the values the parser typed for a render (`skip`, the nested act, read apart). With an evaluator, each
 * such value evaluates as TiddlyWiki evaluates it (filtered: first result; indirect: the reference's text; macro: the call's
 * value; MVV: the first value; a substituted string holding `$(v)$` or `${ }$`: its substitution), and one evaluating to nothing
 * reads as missing. Without, a typed value stays listed in `typed` for the refusal.
 */
function readLevel(attrs: readonly MacroCallAttribute[], source: string, skip?: MacroCallAttribute, evaluator?: CallEvaluator): { params: Record<string, unknown>; typed: string[] } {
  const params: Record<string, unknown> = {};
  const typed: string[] = [];
  for (const a of attrs) {
    if (a === skip) continue;
    const substitutes = a.type === "substituted" && /\$\(|\$\{[\s\S]*\}\$/.test(a.rawValue ?? "");
    if (evaluator !== undefined && (a.type === "filtered" || a.type === "indirect" || a.type === "macro" || substitutes)) {
      const text = evalAttr(evaluator, a, source);
      if (text === "") continue;
      if (a.isPositional) params[text] = true; else params[a.name] = text;
      continue;
    }
    if (a.isPositional || a.type === "string" || a.type === "substituted") { params[keyOf(a)] = valueOf(a); continue; }
    // A VALUE TYPED FOR A RENDER, no evaluator to run it: the cure writes its source text as the value.
    const raw = a.start !== undefined && a.end !== undefined ? source.slice(a.start, a.end).trim() : "";
    params[a.name] = raw.slice(raw.indexOf("=") + 1).trim();
    typed.push(`${a.name} (${a.type})`);
  }
  return { params, typed };
}

/** The act keys `~lares` carries (comms-ux 12): one per call. */
export const LARES_ACT_KEYS = ["get", "put", "delete", "rename", "filter", "act"] as const;
/** The door a keyless `~lares` opens: the house's status. */
export const LARES_STATUS_DOOR = "lar:///lares.lararium.status";

/**
 * `<<~ lares get=`Room 4`>>` read as the call it carries, the same fold the `~lares` procedure's button makes (sigil-lares.tid):
 * get, put, delete and rename name the verb and their value the title (unless `title=` names it); `filter=` rides the get door
 * as its filter; `act=` names the verb word, spelling or address itself. `emote=` narrates and rides no param. No act key opens
 * the status door; two refuse `sigil-malformed`. Beside `get=` or `act=`, `filter=` rides as a plain arg (a get's filter, or a
 * carrier's own `filter` arg: ``<<~ lares act=`watch` filter=`[tag[x]]`>>``); the reserved keys (`SIGIL_RESERVED_KEYS`) never do.
 */
export function laresActOf(given: Readonly<Record<string, unknown>> | CallNode, source = "<<~ lares …>>"): { word: string; params: Record<string, unknown> } {
  const tree = "name" in given && "attrs" in given && Array.isArray(given.attrs) ? given as CallNode : undefined;
  const params: Record<string, unknown> = tree === undefined ? { ...given } : Object.fromEntries(tree.attrs.map(([key, value]) => [key, typeof value === "string" ? value : value.attrs.find(([k]) => k === "lar")?.[1] ?? ""]));
  delete params["emote"];
  const named = (key: string): boolean => typeof params[key] === "string" && params[key] !== "";
  // `filter=` beside `get=` shapes that get, and beside `act=` rides the named word as its arg; alone it names the act.
  const keys = LARES_ACT_KEYS.filter((key) => named(key) && !(key === "filter" && (named("get") || named("act"))));
  if (keys.length > 1) {
    // The cure keeps the first act key and every shaping key, the others dropped.
    const first: Record<string, unknown> = { ...params };
    for (const other of keys.slice(1)) delete first[other];
    const cure = laresActOf(first, source);
    throw new CallRefusal("sigil-malformed", `${source} carries ${keys.length} act keys (${keys.join(", ")}); one call carries one`, cureCall(cure.word, cure.params));
  }
  if (keys.length === 0) return { word: LARES_STATUS_DOOR, params };
  const key = keys[0]!;
  const value = String(params[key]);
  delete params[key];
  if (key === "act") return { word: value, params };
  if (key === "filter") return { word: "get", params: { ...params, filter: value } };
  return { word: key, params: { title: value, ...params } };
}

/** The members a `needs/<kind>:a,b` param names on one line, or null. */
function groupOf(line: HasLine, kind: "one-of" | "all-of"): string[] | null {
  const needs = line.params["needs"] ?? "";
  return needs.startsWith(`${kind}:`) ? needs.slice(kind.length + 1).split(",").map((s) => s.trim()).filter(Boolean) : null;
}

/**
 * RESOLVE: the address and the carrier a call's leading word reaches over the live stack. A shared word whose params select
 * no address refuses `call-ambiguous` naming each choice as a call; a word nothing spells refuses `call-unrouted` with the
 * nearest spelling.
 */
export function resolveCall(reader: CallReader, word: string, params: Readonly<Record<string, unknown>>, routes: AffordRoutes = reader.routes?.() ?? routesOf(reader.textOf, reader.titles(), reader.carriers), speak: CallSpeech = asGiven): { address: string; carrier: string } {
  const route = routeOfCall(routes, word, params);
  if (route === null) {
    const spellings = AFFORD_SURFACES.flatMap((s) => [...Object.keys(routes.routes[s]), ...Object.keys(routes.chosen[s])]);
    // A spelling the caller already wrote as a param never cures the word: the cure names a spelling the call never wrote.
    const near = nearestName(word, spellings.filter((n) => params[n] === undefined));
    throw new CallRefusal("call-unrouted", `no carrier on this stack spells "${word}"${near ? `; the nearest spelling: ${near}` : ""}`, near ? cureSaid(speak, near, params) : undefined);
  }
  if (route.address === null) {
    throw new CallRefusal("call-ambiguous", `"${word}" reaches ${route.choices.map((c) => `${bare(c.address)} by ${c.by}`).join(" · ")}; name exactly one of ${route.choices.map((c) => c.by).join(", ")}`,
      route.choices.map((c) => cureSaid(speak, word, { ...params, [c.by.split(",")[0]!]: `<${c.by.split(",")[0]}>` })).join(" · "));
  }
  // THE LEAP: what the API surface lists equals what the door does.
  const listed = reader.listed?.(route.address);
  if (listed !== undefined && listed.length === 0) {
    throw new CallRefusal("act-unlisted", `${route.address} lists on no API surface: no carrier this stack seats at that bearing wears ${AFFORDANCE_TAG}`, cureCall("get", { filter: `[tag[${AFFORDANCE_TAG}]]` }));
  }
  const carrier = carrierOf(reader.carriers, route.address);
  if (carrier === null) {
    throw new CallRefusal("affordance-unseated", `no carrier on this stack answers ${route.address}`, cureCall("get", { filter: `[tag[${AFFORDANCE_TAG}]]` }));
  }
  return { address: route.address, carrier };
}

/**
 * A TERMINAL'S VALUES ARRIVE AS WORDS (landing 8): on the cli surface each string value turns by its line's stated kind before the
 * bind reads it. A line stating `kind/switch` (`create`, `family`, `tree`) reads `true` or `false` alone, and a word there refuses
 * with the cure `name=true`. A value line turns by its `takes/` shape: `takes/json` parses to the value it spells, `takes/count`
 * to a whole number, `takes/names` splits on commas, and every other shape rides as written. The kind rides the line as stated
 * carrier law, never inferred from a missing `takes/`. A value its kind refuses answers `param-malformed` with the call's cure.
 * The conversion runs here, in the VM, so a layer that re-tables a line's kind moves what a terminal's word means.
 */
export function cliValuesOf(address: string, word: string, params: Readonly<Record<string, unknown>>, lines: readonly HasLine[], speak: CallSpeech = asGiven): Record<string, unknown> {
  const kinds = new Map<string, { readonly switch: boolean; readonly shape: string }>();
  for (const line of lines) if (!kinds.has(line.name)) kinds.set(line.name, { switch: line.params["kind"] === "switch", shape: line.params["takes"] ?? "" });
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(params)) {
    const kind = kinds.get(key);
    if (typeof value !== "string" || kind === undefined) { out[key] = value; continue; }
    const malformed = (why: string, cure: string = `<${key}>`): never => {
      const { [key]: _drop, ...rest } = params;
      throw new CallRefusal("param-malformed", `${bare(address)} reads ${key} as ${why} (got ${JSON.stringify(value)})`, cureSaid(speak, word, { ...rest, [key]: cure }));
    };
    if (kind.switch) {
      if (value !== "true" && value !== "false") malformed("a switch, true or false", "true");
      out[key] = value === "true";
    } else if (kind.shape === "json") {
      try { out[key] = JSON.parse(value); } catch { malformed("JSON (e.g. {\"status\":\"done\"})"); }
    } else if (kind.shape === "count") {
      if (!/^[0-9]+$/.test(value.trim())) malformed("a whole count");
      out[key] = Number(value.trim());
    } else if (kind.shape === "names") {
      out[key] = value.split(",").map((s) => s.trim()).filter((s) => s !== "");
    } else out[key] = value;
  }
  return out;
}

/** The params each MCP seat tool names itself; every other param of its call rides inside `params`. */
const SEAT_READ_ARGS: ReadonlySet<string> = new Set(["title", "filter", "mu", "aperture", "meme", "collapse", "bag", "slot", "after"]);
const SEAT_WRITE_ARGS: Readonly<Record<string, ReadonlySet<string>>> = {
  "lar:///engine.record.puts": new Set(["title", "text", "fields", "base", "create", "mu", "bag"]),
  "lar:///engine.record.removes": new Set(["title", "way", "family", "base", "mu", "bag"]),
  "lar:///engine.record.renames": new Set(["title", "to", "base", "mu"]),
};

/** A param as the seat's caller writes it, its type kept: a string quoted even where it reads as a number, an object as JSON. */
const seatValue = (v: unknown): string => (v === true ? "True" : v === false ? "False" : JSON.stringify(v));

/**
 * The refused call as a terminal runs it. Words past one shell word's reach (`SHELL_WORD_MAX`) never start a command, so they ride
 * the file the caller read them from, where the terminal named one, else a pipe into `text=-`, which holds any length.
 */
function terminalLine(spells: string, params: ReadonlyArray<readonly [string, string]>, file: string): string {
  const long = params.find(([k, v]) => k === "text" && file === "" && !wordRuns(k, v));
  const words = params.map(([k, v]) => (k === "text" && file !== "" ? `file=${shellValue(file)}` : long?.[0] === k ? `${k}=-` : `${k}=${shellValue(v)}`));
  const line = [spells, ...words].join(" ");
  return long === undefined ? line : `printf %s ${shellValue(long[1])} | ${line}`;
}

/**
 * The refused call as a sigil, or the console's own call where no literal holds one of its values whole: a caller's words come
 * back entire or on another road, never cut at a quote.
 */
function wholeCall(word: string, said: Readonly<Record<string, unknown>>): string {
  const held = Object.values(said).every((v) => { const text = String(sigilArg(v)); return unquoted(sigilQuote(text)) === text; });
  return held ? cureCall(word, said) : `$tw.lares.call(${JSON.stringify(word)}, ${JSON.stringify(said)})`;
}

/** Where a card that works in one wiki works, and, where the caller named another, that the call never goes there. */
const homeWords = (home: string, named: string): string =>
  home === "default"
    ? `it works in the caller's own wiki, and what it records lands there${named === home || named === "" ? "" : `, never in ${named}; nothing landed, and the same call without the word lands at home`}`
    : `it reads the wiki ${home} alone${named === home || named === "" ? "" : `, never ${named}; nothing ran, and the same call without the word reads ${home}`}`;

/** The door a word opens and the lines it takes; null where the stack routes none. */
function takesOf(reader: CallReader, word: string, params: Readonly<Record<string, unknown>>): { readonly address: string; readonly carrier: string; readonly takes: readonly HasLine[] } | null {
  // A title beside a filter names the wiki alone, so the filter picks the door.
  const { title: _title, ...untitled } = params;
  try {
    const door = resolveCall(reader, word, params["filter"] === undefined ? params : untitled);
    return { ...door, takes: takesLines(reader.textOf, door.carrier) };
  } catch { return null; }
}

/** Whether the card a word opens answers a wiki named whole with the words this call carries (`whole/` on its `title` line). */
export function wholeAnswered(reader: CallReader, word: string, params: Readonly<Record<string, unknown>>): boolean {
  const door = takesOf(reader, word, params);
  return door !== null && answersWhole(door.takes, params);
}

/** Whether the card a word opens takes its wiki from the address alone (`rides/inside` on its `recipe` line), and none stands there yet. */
export function wikiRidesInside(reader: CallReader, word: string, params: Readonly<Record<string, unknown>>): boolean {
  if (params["recipe"] !== undefined && params["recipe"] !== "") return false;
  return takesOf(reader, word, params)?.takes.some((r) => r.entity === "arg" && r.name === "recipe" && r.params["rides"] === "inside") ?? false;
}

/** Whether a spoken title leaves its wiki blank: a plain title, a hostless address, or no title at all. */
export function speaksBlankWiki(title: string): boolean {
  const read = readQualifiedLar(title);
  return !read.ok || (read.lar.owner === null && read.lar.who === null && read.lar.slug === null);
}

/**
 * THE ADDRESS NAMES THE WIKI, AND A DOOR WHOSE CARD SAYS SO TAKES NO WORD BESIDE IT: where the carrier's `recipe` line reads
 * `rides/inside`, the fold alone sets that param, so a caller who spoke it gets one line back, the same call with the wiki in its
 * title, spelled as the caller's own surface runs it. Asked before the fold runs; null where the door still takes the word.
 *
 * AN ARG THAT TOOK A NEW WORD HEARS ITS OLD ONE THE SAME WAY: `was/uri` on an arg line names the word it left behind, and
 * `was/seat-1 with/output` a first seat it left where `output` rides. `seated` holds a terminal line's positionals past the door's
 * words, so the line handed back keeps the title a caller wrote bare.
 */
export function recipeUnspoken(reader: CallReader, word: string, params: Readonly<Record<string, unknown>>, surface: AffordSurface, addressed: CallSpeech, sigil = false, file = "", seated: readonly string[] = []): CallRefusal | null {
  const door = takesOf(reader, word, params);
  if (door === null) return null;
  const args = door.takes.filter((r) => r.entity === "arg");
  const left = args.find((r) => {
    const was = r.params["was"] ?? "", beside = r.params["with"];
    if (was === "" || params[r.name] !== undefined || (beside !== undefined && params[beside] === undefined)) return false;
    return was === "seat-1" ? seated[0] !== undefined : params[was] !== undefined && !args.some((o) => o.name === was);
  });
  const wiki = params["recipe"] === undefined ? undefined : args.find((r) => r.name === "recipe" && boundInside(r));
  if (wiki === undefined && left === undefined) return null;
  const said: Record<string, unknown> = { ...params };
  let moved = "";
  if (left !== undefined) {
    const was = left.params["was"]!;
    if (was !== "seat-1") { said[left.name] = said[was]; delete said[was]; }
    moved = was === "seat-1" ? `reads ${left.name}= by its own word` : `takes no param "${was}"; the word reads ${left.name}=`;
  }
  const placed = new Set<string>();
  for (const [at, value] of seated.entries()) {
    const seat = at === 0 && left?.params["was"] === "seat-1" ? left : args.find((r) => r.params["seat"] === String(at + 1));
    if (seat === undefined || said[seat.name] !== undefined) continue;
    said[seat.name] = value;
    if (seat.name !== "title" && seat !== left) placed.add(seat.name);
  }
  // A CARD THAT WORKS IN ONE WIKI takes no address for it: the word leaves the call, and one that named another wiki hears so.
  const home = wiki?.params["rides"] === "home" ? wiki.params["default"] ?? "default" : null;
  const { recipe, ...bareOfWiki } = said;
  const titled = args.find((r) => r.name === "title");
  // A title that names a host file keeps its path: the address the file declares picks its wiki.
  const aFile = titled?.params["takes"] === "address-or-file" && typeof said["title"] === "string" && !said["title"].includes("lar:");
  let call = wiki === undefined ? said : home !== null || aFile ? bareOfWiki : addressed(said);
  if (wiki !== undefined && home === null && titled?.params["whole"] === "alone" && call["title"] === undefined) call = { title: "lar:///", ...call };
  const own = skinLine(skinLines(reader.textOf, door.carrier), surface);
  const spells = own?.params["spells"] ?? bare(door.address);
  let line: string;
  if (sigil || (surface !== "cli" && surface !== "mcp")) line = wholeCall(word, call);
  else if (surface === "cli") line = terminalLine([spells, ...[...placed].map((n) => shellValue(String(call[n])))].join(" "), Object.entries(call).filter(([k]) => !placed.has(k)).map(([k, v]) => [spellArg("cli", k, own), String(sigilArg(v))] as const), file);
  else if (spells.startsWith("act ")) line = `act(address=${JSON.stringify(door.address)}${Object.keys(call).length === 0 ? "" : `, args=${JSON.stringify(call)}`})`;
  else {
    const names = SEAT_WRITE_ARGS[door.address] ?? SEAT_READ_ARGS;
    const named = Object.entries(call).filter(([k]) => names.has(k)).map(([k, v]) => `${spellArg("mcp", k, own)}=${seatValue(v)}`);
    const more = Object.fromEntries(Object.entries(call).filter(([k]) => !names.has(k)));
    line = `${spells}(${[...named, ...(Object.keys(more).length === 0 ? [] : [`params=${JSON.stringify(more)}`])].join(", ")})`;
  }
  if (wiki === undefined) return new CallRefusal("param-unknown", `${spells} ${moved}`, line);
  const also = moved === "" ? "" : `, and it ${moved}`;
  if (home !== null) return new CallRefusal("recipe-unspoken", `${spells} takes no recipe; ${homeWords(home, String(recipe).trim())}${also}`, line);
  if (aFile) return new CallRefusal("recipe-unspoken", `${spells} takes no recipe; a file reads at the address it declares, and that address in title= names any other wiki${also}`, line);
  const kept = file === "" ? "" : `; keep file=${file} as it stands and change only title=`;
  return new CallRefusal("recipe-unspoken", `${spells} takes no recipe; the address in title= names the wiki${also}${kept}`, line);
}

/** A param longer than a line reads in a cure as `<the same text>`: the words the caller holds never bury what the refusal says. */
const shortWords = (params: Readonly<Record<string, unknown>>): Record<string, unknown> =>
  Object.fromEntries(Object.entries(params).map(([k, v]) => [k, typeof v === "string" && v.includes("\n") ? `<the same ${k}>` : v]));

/** The param a caller likely slipped on, at a door that also takes `fields`: a typo keeps its first letter (`feilds`), a short word
 *  opens a longer name (`tag` for `tag-add`). Null reads the word as a field's own name: `tags` never becomes `bag`. */
function slipOf(key: string, open: readonly string[]): string | null {
  return nearestName(key, open.filter((n) => n[0] === key[0] && distance(key, n) <= 2)) ?? open.find((n) => n.startsWith(`${key}-`)) ?? null;
}

/** A page's field named as a param of its own: the refusal gathers every such word into the one `fields` param and says so. */
function fieldsRefusal(address: string, word: string, params: Readonly<Record<string, unknown>>, strange: readonly string[], speak: CallSpeech): CallRefusal {
  let held: unknown = params["fields"] ?? {};
  if (typeof held === "string") try { held = JSON.parse(held); } catch { held = null; }
  const gathered = Object.fromEntries(strange.map((k) => [k, String(params[k])]));
  const rest = Object.fromEntries(Object.entries(params).filter(([k]) => !strange.includes(k) && k !== "fields"));
  const said = strange.map((k) => `param "${k}"`).join(" and no ");
  return new CallRefusal("param-unknown", `${bare(address)} takes no ${said}; a page's own fields ride inside fields=`,
    typeof held === "object" && held !== null ? cureSaid(speak, word, shortWords({ ...rest, fields: { ...held, ...gathered } })) : undefined);
}

/**
 * BIND: the params against the live `#/takes` lines of the carrier, on one surface (an arg whose `skins/` leaves the surface out,
 * or that its skin line `omits/`, takes no value there). Defaults fill first (a `one-of` member's default only where no member
 * rides); then `needs/` holds. Answers the params in neutral names, defaults filled.
 *
 * A CURE PRINTS WHAT THE CALLER SAID PLUS THE CHANGE: it reads the params as given, never the defaults the bind fills, through the
 * door's own speech (`CallSpeech`).
 */
export function bindCall(reader: CallReader, address: string, carrier: string, word: string, params: Readonly<Record<string, unknown>>, surface: AffordSurface = "console", now?: () => string, speak: CallSpeech = asGiven): Record<string, unknown> {
  const omitted = skinOmits(skinLine(skinLines(reader.textOf, carrier), surface));
  const all = takesLines(reader.textOf, carrier);
  // `rides/fold` names an arg the address fold already took, so it binds nowhere; `rides/inside` binds and no refusal offers it.
  const lines = all.filter((r) => argOnSurface(r, surface, omitted) && r.params["rides"] !== "fold");
  const names = new Set(lines.map((r) => r.name));
  const spoken = lines.filter((r) => !boundInside(r)).map((r) => r.name);
  for (const key of Object.keys(params)) {
    if (names.has(key)) continue;
    // THE CURE NAMES A PARAM THE CALLER NEVER WROTE: a name already riding the call stays out of the candidates, so the cure
    // never moves the unknown param's value over a param the caller set (`mu=pentacle` never rewrites `to=`).
    // A name further than a typo's reach (two edits) offers no cure: a far guess reads as a value swap.
    const open = spoken.filter((n) => params[n] === undefined);
    if (spoken.includes("fields")) {
      const strange = Object.keys(params).filter((k) => !names.has(k) && slipOf(k, open) === null);
      if (strange.includes(key)) throw fieldsRefusal(address, word, params, strange, speak);
    }
    const guess = nearestName(key, open);
    const near = spoken.includes("fields") ? slipOf(key, open) : guess !== null && distance(key, guess) <= 2 ? guess : null;
    const { [key]: _drop, ...rest } = params;
    throw new CallRefusal("param-unknown", `${bare(address)} takes no param "${key}"${near ? `; the nearest: ${near}` : ""} (its takes: ${spoken.join(" · ")})`,
      near ? cureSaid(speak, word, shortWords({ ...rest, [near]: params[key] })) : undefined);
  }
  const bound: Record<string, unknown> = surface === "cli" ? cliValuesOf(address, word, params, lines, speak) : { ...params };
  const present = (n: string): boolean => bound[n] !== undefined;
  for (const line of lines) {
    const fallback = line.params["default"];
    if (fallback === undefined || present(line.name)) continue;
    const choice = groupOf(line, "one-of");
    if (choice !== null && choice.some((m) => present(m) || params[m] !== undefined)) continue;
    bound[line.name] = fallback;
  }
  // A TITLE'S ADDRESS NAMED ANOTHER WIKI than the one this card works in: the call refuses, never landing at home under that name.
  for (const line of lines) {
    if (line.params["rides"] !== "home" || bound[line.name] === (line.params["default"] ?? "default")) continue;
    throw new CallRefusal("recipe-unspoken", `${bare(address)} reads title= in one wiki; ${homeWords(line.params["default"] ?? "default", String(bound[line.name]))}`);
  }
  // THE TIME OF THE ACT (the call host's clock seam): a `takes/time needs/always` arg the caller leaves unnamed reads the
  // host's `now` once, on any surface, as testimony of when the act happened; the core reads no clock and the time decides nothing.
  if (now !== undefined) {
    for (const line of all) {
      if (line.params["takes"] === "time" && line.params["needs"] === "always" && !present(line.name) && params[line.name] === undefined) bound[line.name] = now();
    }
  }
  const seen = new Set<string>();
  for (const line of lines) {
    if (seen.has(line.name)) continue;
    const choice = groupOf(line, "one-of");
    if (choice !== null) {
      for (const m of choice) seen.add(m);
      const riding = choice.filter(present);
      if (riding.length > 1) {
        throw new CallRefusal("one-of-doubled", `${bare(address)} takes exactly one of ${choice.join(", ")}; the call names ${riding.join(" and ")}`,
          cureSaid(speak, word, Object.fromEntries(Object.entries(params).filter(([k]) => !riding.slice(1).includes(k)))));
      }
      if (riding.length === 0) {
        throw new CallRefusal("param-needed", `${bare(address)} needs one of ${choice.join(", ")}`, cureSaid(speak, word, { ...params, [choice[0]!]: `<${choice[0]}>` }));
      }
      continue;
    }
    const together = groupOf(line, "all-of");
    if (together !== null) {
      for (const m of together) seen.add(m);
      const riding = together.filter(present);
      if (riding.length > 0 && riding.length < together.length) {
        const missing = together.filter((m) => !present(m));
        throw new CallRefusal("all-of-partial", `${bare(address)} takes ${together.join(", ")} together or not at all; the call leaves out ${missing.join(", ")}`,
          cureSaid(speak, word, { ...params, ...Object.fromEntries(missing.map((m) => [m, `<${m}>`])) }));
      }
      continue;
    }
    seen.add(line.name);
    const needs = line.params["needs"];
    if ((needs === "required" || needs === "always") && !present(line.name)) {
      throw new CallRefusal("param-needed", `${bare(address)} needs ${line.name}`, cureSaid(speak, word, { ...params, [line.name]: `<${line.name}>` }));
    }
  }
  return bound;
}

/**
 * THE ACT A CARRIER BRINGS (landing 13): the action tiddler a skin line of the carrier names (`acts/<title>`), the tw5 line's
 * first, else any line's; null where none names one. The words come from the wiki that holds the card, and the registry's
 * `carrier-act` runs them live on the wiki the call names, so that wiki holds no copy of the card.
 */
export function carrierActOf(reader: CallReader, carrier: string): { readonly title: string; readonly text?: string } | null {
  const lines = skinLines(reader.textOf, carrier).filter((r) => (r.params["acts"] ?? "").trim() !== "");
  const line = lines.find((r) => r.name === "tw5") ?? lines[0];
  if (line === undefined) return null;
  const title = (line.params["acts"] ?? "").trim(), text = reader.textOf(title);
  return { title, ...(text === undefined ? {} : { text }) };
}

/**
 * THE PAGE A CARRIER BRINGS (`reads/<title>`, the twin of `acts/`): the tw5 line's first, else any line's; the template its first
 * fenced block holds, else its whole text. The words come from the wiki that holds the card and the wiki the call names draws them,
 * so a card answers with a filter and a template and no reactor of its own. Null where no line names a page that stands.
 */
export function carrierPageOf(reader: CallReader, carrier: string): { readonly title: string; readonly text: string } | null {
  const lines = skinLines(reader.textOf, carrier).filter((r) => (r.params["reads"] ?? "").trim() !== "");
  const title = ((lines.find((r) => r.name === "tw5") ?? lines[0])?.params["reads"] ?? "").trim();
  const held = title === "" ? undefined : reader.textOf(title);
  return held === undefined ? null : { title, text: templateOf(held) ?? held };
}

/**
 * THE REFUSALS A CARRIER'S PAGE BRINGS (`checks/<title>`): a template the call's wiki draws before the page, over the same params.
 * A blank draw passes; words refuse, the first line the refusal's code and the rest its reason. So a card whose act only reads
 * answers each fault under its own code with no act, no write grant and no reactor of its own.
 */
export function carrierChecksOf(reader: CallReader, carrier: string): { readonly title: string; readonly text: string } | null {
  const lines = skinLines(reader.textOf, carrier).filter((r) => (r.params["checks"] ?? "").trim() !== "");
  const title = ((lines.find((r) => r.name === "tw5") ?? lines[0])?.params["checks"] ?? "").trim();
  const held = title === "" ? undefined : reader.textOf(title);
  return held === undefined ? null : { title, text: templateOf(held) ?? held };
}

/**
 * A LINE OF WORDS SEATS ITSELF: the longest run of leading words a carrier spells names the call, and each word past it takes the
 * arg whose line names its place (`seat/1`, `seat/2` …). Words no spelling reaches, or no seat holds, ride back joined, so the
 * plan refuses them by name.
 */
export function seatWords(reader: CallReader, words: readonly string[], params: Readonly<Record<string, unknown>>): { readonly word: string; readonly params: Record<string, unknown> } {
  for (let n = words.length; n > 0; n--) {
    const word = words.slice(0, n).join(" ");
    let carrier: string;
    try { carrier = resolveCall(reader, word, params).carrier; }
    catch (fault) { if (fault instanceof CallRefusal && fault.reason === "call-unrouted") continue; throw fault; }
    const args = takesLines(reader.textOf, carrier, "arg"), seated: Record<string, unknown> = { ...params };
    const placed = words.slice(n).every((value, i) => {
      const name = args.find((r) => r.params["seat"] === String(i + 1))?.name;
      if (name === undefined || seated[name] !== undefined) return false;
      seated[name] = value;
      return true;
    });
    if (placed) return { word, params: seated };
    break;
  }
  return { word: words.join(" "), params: { ...params } };
}

/** True where a skin line of the carrier names `handler/host`: the host runs the door, outside the registry. */
export function hostHandled(reader: CallReader, carrier: string): boolean {
  return skinLines(reader.textOf, carrier).some((r) => r.params["handler"] === "host");
}

/**
 * WHO RUNS A CARRIER'S DOOR ON ONE SURFACE: the surface's own skin line names it (`handler/host`, `handler/seat`, or
 * `handler/registry` for the call itself); a line naming none, or no line at all, takes `host` where any line of the carrier names
 * `handler/host`, else the registry (null).
 */
export function handlerOf(reader: CallReader, carrier: string, surface: AffordSurface): "host" | "seat" | null {
  const lines = skinLines(reader.textOf, carrier);
  const named = lines.find((r) => r.name === surface)?.params["handler"];
  if (named === "host" || named === "seat") return named;
  if (named === "registry") return null;
  return lines.some((r) => r.params["handler"] === "host") ? "host" : null;
}

/**
 * THE HOUSE VERB A HOST LINE ASKS (`asks/<verb>`): the terminal sends that verb with the bound params, so the card seats no
 * function of its own there. `wants/<key>` names the answer key that must read true for the act to stand. Null where none stands.
 */
export function asksOf(reader: CallReader, carrier: string, surface: AffordSurface): { readonly verb: string; readonly wants?: string } | null {
  const lines = skinLines(reader.textOf, carrier).filter((r) => r.params["handler"] === "host");
  const line = lines.find((r) => r.name === surface) ?? lines[0];
  const verb = (line?.params["asks"] ?? "").trim(), wants = (line?.params["wants"] ?? "").trim();
  return verb === "" ? null : { verb, ...(wants === "" ? {} : { wants }) };
}

/**
 * THE LINE A READING CARD RUNS (`runs/line`): the words its terminal line spells, then each param the caller named, a seated one by its
 * place and every other as `name=value`. The card says it once and seats no function. An act keeps its own typed line, so a card carries
 * the mark only where its door reads. Null where the card's terminal line carries none.
 */
export function lineOf(reader: CallReader, carrier: string, bound: Readonly<Record<string, unknown>>, named: ReadonlySet<string>): readonly string[] | null {
  const own = skinLine(skinLines(reader.textOf, carrier), "cli");
  const spells = (own?.params["spells"] ?? "").trim().split(/\s+/).filter(Boolean);
  if (own?.params["handler"] !== "host" || own.params["runs"] !== "line" || spells.length === 0) return null;
  const seats = seatsOf(takesLines(reader.textOf, carrier));
  const args = Object.entries(bound).filter(([name, value]) => named.has(name) && value !== undefined && value !== null && value !== false);
  const seated = args.filter(([name]) => seats.has(name)).sort(([a], [b]) => seats.get(a)!.seat - seats.get(b)!.seat).map(([name, value]) => `${seats.get(name)!.lead}${String(sigilArg(value))}`);
  return [...(spells[0] === "lares" ? spells.slice(1) : spells), ...seated, ...args.filter(([name]) => !seats.has(name)).map(([name, value]) => `${spellArg("cli", name, own)}=${String(sigilArg(value))}`)];
}

/** True where the door that runs the carrier on this surface says it walks a dry path (`dry/walks` on its skin line). */
export function walksDry(reader: CallReader, carrier: string, surface: AffordSurface): boolean {
  const lines = skinLines(reader.textOf, carrier);
  const own = lines.find((r) => r.name === surface);
  const door = own?.params["handler"] === "host" || own?.params["handler"] === "seat" ? own : lines.find((r) => r.params["handler"] === "host");
  return door?.params["dry"] === "walks";
}

/**
 * THE DEPTH A CALL ASKS (landing 6): the bound `mu` read to a carry and looked up against the cells the carrier's `#/takes`
 * tables (`cell` lines, the shared slots it calls by `kahea` read in place). A fault refuses with its cure as a call sigil: the
 * nearest cell's words in `mu`, or the plain call with no `mu` (the read gradient), over the params the caller gave (`said`).
 */
export function muOfCall(reader: CallReader, carrier: string, word: string, bound: Readonly<Record<string, unknown>>, said: Readonly<Record<string, unknown>> = bound, speak: CallSpeech = asGiven): MuCall {
  const refuse = (fault: MuFault): never => {
    const { mu: _drop, ...plain } = said;
    throw new CallRefusal(fault.reason, fault.message, cureSaid(speak, word, fault.cure === null ? plain : { ...plain, mu: fault.cure }));
  };
  const asked = String(bound["mu"]);
  const read = readMu(bound["mu"]);
  if (isMuFault(read)) return refuse(read);
  const reading = lookupMu(asked, read, muCellsOf(takesCells(reader, carrier)));
  if (isMuFault(reading)) return refuse(reading);
  const next = reading.then === null ? null : cureSaid(speak, word, { ...said, mu: muWordsOf(reading.then) });
  if (!isDryCarry(reading.carry)) return { ...reading, next };
  const hints = seatHintLines(reader.textOf, carrier).map(({ entity, name, params, role }): SeatHint => ({ entity, name, params, role }));
  return { ...reading, next, hints };
}

/** The `cell` lines of a carrier's `#/takes`, the shared slots it calls by `kahea` read in place. */
function takesCells(reader: CallReader, carrier: string): HasLine[] {
  return takesLines(reader.textOf, carrier, "cell");
}

/**
 * RESOLVE AND BIND: the whole plan, read over the live stack; a `mu` param meets the carrier's cells.
 *
 * THE WIKI AN ADDRESS NAMED NEEDS NO LINE ON A CARD THAT RUNS ITS OWN ACT: `folded` marks a `recipe` the address fold set, never
 * the caller's hand. The registry runs the act in that wiki and hands the act no `recipe`, so the plan carries it past the bind. A
 * `recipe` the caller typed binds as any param and refuses where no line takes it.
 */
export function planCall(reader: CallReader, word: string, params: Readonly<Record<string, unknown>> = {}, surface: AffordSurface = "console", now?: () => string, speak: CallSpeech = asGiven, folded = false): CallPlan {
  const { address, carrier } = resolveCall(reader, word, params, undefined, speak);
  const act = carrierActOf(reader, carrier), page = carrierPageOf(reader, carrier), checks = carrierChecksOf(reader, carrier);
  const { recipe: at, ...said } = params;
  const past = folded && at !== undefined && act !== null && !takesLines(reader.textOf, carrier).some((r) => r.name === "recipe");
  const bound = bindCall(reader, address, carrier, word, past ? said : params, surface, now, speak);
  if (past) bound["recipe"] = at;
  const mu = bound["mu"] === undefined ? undefined : muOfCall(reader, carrier, word, bound, params, speak);
  const aperture = bound["aperture"] === undefined ? undefined : apertureOfCall(word, bound, params, speak);
  const handler = handlerOf(reader, carrier, surface);
  const asks = handler === "host" ? asksOf(reader, carrier, surface) : null;
  const shaped: Record<string, unknown> = { ...bound };
  // REST IS THE GROUND: a `00` carry leaves the bound params, so no seat or host door ever reads a lens it never asked. A door
  // that tables its own `00` cell (the msg door's retract, the watch's unask: the seed's Arcana, unask-the-question) answers an
  // asked Rest itself, so there the carry rides on.
  const ownRest = mu !== undefined && mu.carry === "00" && params["mu"] !== undefined && muCellsOf(takesCells(reader, carrier)).some((c) => c.carry === "00");
  if (mu !== undefined && (mu.carry !== "00" || ownRest)) shaped["mu"] = mu.carry;
  else delete shaped["mu"];
  // THE RANGE RIDES AS ASKED: a caller who named its number keeps it (`16/arc`, the seed's N/rank: a msg's panel lands it whole);
  // a lone rank word rides as the rank. A door that reads a band takes the rank after the slash.
  if (aperture !== undefined) shaped["aperture"] = /\d/.test(aperture.asked) ? `${aperture.n}/${aperture.rank}` : aperture.rank;
  const line = handler === "host" && surface === "cli" ? lineOf(reader, carrier, shaped, new Set(Object.keys(params))) : null;
  return {
    address, carrier, surface, params: shaped, said: speak(params),
    host: handler !== null, seat: handler === "seat", dryWalks: handler !== null && walksDry(reader, carrier, surface),
    ...(mu !== undefined ? { mu, muDefaulted: params["mu"] === undefined } : {}),
    ...(aperture !== undefined ? { aperture } : {}),
    ...(asks !== null ? { asks } : {}),
    ...(line !== null ? { line } : {}),
    ...(act !== null ? { act } : {}),
    ...(page !== null ? { page } : {}),
    ...(checks !== null ? { checks } : {}),
  };
}

/** THE RANGE A CALL ASKS (the keyword head): the bound `aperture` read to its band; a fault refuses with the call's cure. */
export function apertureOfCall(word: string, bound: Readonly<Record<string, unknown>>, said: Readonly<Record<string, unknown>> = bound, speak: CallSpeech = asGiven): Aperture {
  const read = readAperture(bound["aperture"]);
  if (!isApertureFault(read)) return read;
  const { aperture: _drop, ...plain } = said;
  throw new CallRefusal(read.reason, read.message, cureSaid(speak, word, read.cure === null ? plain : { ...plain, aperture: read.cure }));
}

/**
 * An answer beside the dials that shaped it: `mu: {asked, carry, words, axis, next?}` (a conflict's second tool named as the next
 * call) and `aperture: {asked, n, rank, words}`, joined onto the reactor's own range echo (a read's `applied` and `why`). A Rest the
 * carrier's default seated stays silent: the ground needs no echo.
 */
export function muAnswer(answer: Record<string, unknown>, plan: CallPlan): Record<string, unknown> {
  let out = answer;
  if (plan.mu !== undefined && !(plan.muDefaulted === true && plan.mu.carry === "00")) {
    const { asked, carry, axis, next, hints } = plan.mu;
    out = { ...out, mu: { asked, carry, words: muWordsOf(carry), axis, ...(next !== null ? { next } : {}) }, ...(hints !== undefined ? { hints } : {}) };
  }
  if (plan.aperture !== undefined) {
    const { asked, n, rank } = plan.aperture;
    out = { ...out, aperture: { ...(out["aperture"] as Record<string, unknown> | undefined), asked, n, rank, words: apertureWords(plan.aperture) } };
  }
  return out;
}

/** The camelCase a reactor reads for a neutral param (`max-bytes` → `maxBytes`). */
export const reactorArgOf = (name: string): string => name.replace(/-([a-z0-9])/g, (_m, c: string) => c.toUpperCase());

/**
 * One address's seat in the registry: the daemon verb that answers it, the params whose reactor spelling breaks the camelCase
 * rule (`tag-add` → `tagsAdd`), and an optional fold for a param that names a value of another (`form=text` → `aperture: "arc"`).
 */
export interface CallSeat {
  readonly verb: string;
  readonly args?: Readonly<Record<string, string>>;
  readonly fold?: (args: Record<string, unknown>) => Record<string, unknown>;
  /** A door whose record rests where another param's address names: the bound params with that wiki named, read through the caller's reach. */
  readonly rests?: (params: Readonly<Record<string, unknown>>, reach: import("@lararium/mesh/address-fold").AddressReach) => Readonly<Record<string, unknown>>;
  /** A seat that chooses its verb by the call's args (a get with `meme` and no title lists the families, `meme-list`). */
  readonly verbOf?: (args: Readonly<Record<string, unknown>>) => string;
  /** True where the seat walks a dry path (landing 7): its fold turns a `_` carry into its reactor's `dry` arg. */
  readonly dry?: boolean;
  /** What the door asks other wikis around this verb: it runs here, where every wiki answers, never inside the island the verb crosses to. */
  readonly around?: (run: SeatedVerb, doors: (verb: string) => SeatedVerb | undefined) => SeatedVerb;
}
type SeatedVerb = import("../verb-dispatcher.js").VerbReactor;

/** True where a plan's carry holds the dry tool. */
export const isDryPlan = (plan: CallPlan): boolean => plan.mu !== undefined && isDryCarry(plan.mu.carry);

/**
 * THE DRY CARRY A DOOR CANNOT WALK (landing 7): a seat with no dry path, or a door the host runs, refuses `mu-cell-empty` and
 * names the plain call with no `mu`, so a preview never lands as a write.
 */
export function dryUnwalked(plan: CallPlan): CallRefusal {
  const { mu: _drop, ...plain } = plan.said ?? plan.params;
  const carry = plan.mu?.carry ?? "_0";
  return new CallRefusal("mu-cell-empty", `${bare(plan.address)} walks no dry path, so a ${carry} (${muWordsOf(carry)}) call lands nothing; the plain call lands the act`, cureCall(plan.address, plain));
}

/** The daemon verb a seat answers with for one call's reactor args: its `verbOf` choice, else its one verb. */
export const seatVerbOf = (seat: CallSeat, args: Readonly<Record<string, unknown>>): string => seat.verbOf?.(args) ?? seat.verb;

/** The reactor's args for a bound plan, by its seat's spellings. */
export function reactorArgs(params: Readonly<Record<string, unknown>>, seat: CallSeat): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(params)) out[seat.args?.[k] ?? reactorArgOf(k)] = v;
  return seat.fold ? seat.fold(out) : out;
}

/** Params joined onto a has line's own, before its tagline: the line still leads with every param the door wrote. */
function joinParams(has: string, tokens: readonly string[]): string {
  if (tokens.length === 0) return has;
  return has.replace(/params=(`{1,3})([\s\S]*?)\1>>$/, (_m, q: string, body: string) => {
    const cut = body.indexOf(" ~ ");
    const lead = body.startsWith("~ ") ? 0 : cut;
    const head = lead < 0 ? body : body.slice(0, lead);
    const tail = lead < 0 ? "" : body.slice(lead === 0 ? 0 : lead);
    return `params=${q}${[head.trim(), ...tokens].filter(Boolean).join(" ")}${tail ? (tail.startsWith(" ") ? tail : ` ${tail}`) : ""}${q}>>`;
  });
}

/** True where a has line's params (before the tagline) already name `<key>/…`. */
const hasParam = (has: string, key: string): boolean => {
  const m = /params=(`{1,3})([\s\S]*?)\1>>$/.exec(has);
  if (m === null) return false;
  const body = m[2]!;
  const cut = body.startsWith("~ ") ? 0 : body.indexOf(" ~ ");
  return new RegExp(`(^|\\s)${key}\\/\\S`).test(cut < 0 ? body : body.slice(0, cut));
};
/** True where a has line's params (before the tagline) already name a band. */
const hasBand = (has: string): boolean => hasParam(has, "band");

/**
 * THE BAND AN ANSWER RIDES (Iris #/bands, `@lararium/mesh` door-band): the band a door names on its answer (`band`), else
 * `answered`, since an answer that came back inline carries its outcome. No clock decides it, and absence never reads as a value.
 */
export function bandOf(answer: Readonly<Record<string, unknown>>): DoorBand {
  return isDoorBand(answer["band"]) ? answer["band"] : "answered";
}

/** Which seat ran the door: the registry inside the VM (unstamped), the host, or a seat's own handler (`seat/<seat>`). */
export type VoiceSeat = "registry" | "host" | "seat";

/**
 * STAMP: the carrier that shaped the answer rides the has line (`carrier/ carrier-bag/ base/`) and the answer's `carrier`, the band
 * rides it as `band/<band>` (Iris #/bands), and a door run past the registry names its seat there as `seat/<seat>`. The stamp
 * says only what is new: the has line's name already names the door, and its carrier the shape, so no envelope repeats them.
 * A has line already standing takes the params before its tagline; an answer with none gains one naming the address.
 */
export function stampAnswer(answer: Record<string, unknown>, address: string, receipt: CallReceipt, seat: VoiceSeat = "registry"): Record<string, unknown> {
  // AN ANSWER THAT ALREADY NAMES ITS CARRIER (the cast names the `#/record` slot that shaped it) keeps its own, the finer receipt;
  // its has line still takes the band.
  const named = typeof answer["carrier"] === "object" && answer["carrier"] !== null;
  const band = bandOf(answer);
  const stamps = named ? [] : [param("carrier", receipt.carrier), ...placeParams(receipt), param("base", receipt.base), ...(receipt.silent === undefined ? [] : [param("silent", receipt.silent)])];
  const has = typeof answer["has"] === "string" ? answer["has"] : null;
  const seated = seat === "registry" || (has !== null && hasParam(has, "seat")) ? [] : [param("seat", seat)];
  const tokens = has !== null && hasBand(has) ? [...stamps, ...seated] : [...stamps, param("band", band), ...seated];
  const stamped = has === null
    ? `<<~ has name=\`${address}\` params=\`${tokens.join(" ")}\`>>`
    : joinParams(has, tokens);
  return { ...answer, has: stamped, ...(named ? {} : { carrier: receipt }) };
}

/** The answer a host-run (or seat-run) door gives: the plan itself, so that host runs the door with the bound params. */
export function hostAnswer(plan: CallPlan, receipt: CallReceipt): Record<string, unknown> {
  // THE HOST RUNS ITS DOOR WITH THE BOUND PARAMS: a dry carry reaches only a door whose line names `dry/walks`, and refuses here
  // otherwise, before the host sees a plan.
  if (isDryPlan(plan) && plan.dryWalks !== true) throw dryUnwalked(plan);
  const seat: VoiceSeat = plan.seat === true ? "seat" : "host";
  return muAnswer(stampAnswer({ handler: seat, address: plan.address, params: plan.params, ...(plan.asks === undefined ? {} : { asks: plan.asks }), ...(plan.line === undefined ? {} : { line: plan.line }) }, plan.address, receipt, seat), plan);
}

/** Iris-Sprite's shrine: the machina's deterministic voice, its templates read through the caller's stack (landing 21). */
export const IRIS_SHRINE = "lar:///ha.ka.ba/shrine/sprite/iris";

/** The two lines her templates shape: an answer's human line and a call refusal. */
export type VoiceSlot = "answer" | "refusal";
export const VOICE_SLOTS: readonly VoiceSlot[] = ["answer", "refusal"];

/** The slot that carries one template. */
export const voiceTitle = (slot: VoiceSlot): string => `${IRIS_SHRINE}#/${slot}/template`;

/** The template a slot carries: the body of its first fenced block whose info string names `template`, or null. */
export function templateOf(text: string | undefined): string | null {
  if (text === undefined) return null;
  const m = /^(`{3,})[^\n`]*\btemplate\b[^\n]*\n([\s\S]*?)\n\1[ \t]*$/m.exec(text);
  return m === null ? null : m[2]!;
}

/** Renders one wikitext template to plain text with its variables (`wiki.renderText("text/plain", …)` in the VM). */
export type VoiceRender = (template: string, variables: Readonly<Record<string, string>>) => string;

/** Where the voice reads: the engine's renderer, and a floor of templates where a rig seats one (a vessel reads its stack). */
export interface CallVoice {
  readonly render: VoiceRender;
  readonly floor?: (() => Promise<Partial<Record<VoiceSlot, string>>>) | undefined;
}

/**
 * ONE LINE IN HER VOICE: the template the caller's stack seats for the slot (else the floor's), rendered with the variables;
 * null where neither stands or the render throws, so the plain words stand.
 */
export async function voiceLine(reader: CallReader, voice: CallVoice | undefined, slot: VoiceSlot, variables: Readonly<Record<string, string>>): Promise<string | null> {
  if (voice === undefined) return null;
  let template = templateOf(reader.textOf(voiceTitle(slot)));
  if (template === null && voice.floor !== undefined) {
    try { template = (await voice.floor())[slot] ?? null; } catch { template = null; }
  }
  if (template === null) return null;
  try { return voice.render(template, variables).trim(); } catch { return null; }
}

/** The answer with its human line in her voice (`human`), where her template renders one. */
export async function voicedAnswer(answer: Record<string, unknown>, reader: CallReader, voice: CallVoice | undefined): Promise<Record<string, unknown>> {
  // A PAGE SPEAKS FOR ITSELF: an answer that already carries its drawn words keeps them.
  if (typeof answer["human"] === "string") return answer;
  const has = typeof answer["has"] === "string" ? answer["has"] : "";
  const line = await voiceLine(reader, voice, "answer", { has });
  return line === null || line === "" ? answer : { ...answer, human: line };
}

/**
 * A refusal in her voice, on the void band: its has line (the address asked, `band/void refused/<code>`, what stands in the
 * way), the cure as a call sigil, and the line her template renders from them. A door's own refusal (a `VerbRefusal` some
 * reactor threw) rides the same shape: where the door names no cure, the cure reads the carrier that refused, so a refusal
 * never strands its reader and never fabricates a fix (Iris #/refusal). Any other fault passes untouched.
 */
export async function voicedRefusal(fault: unknown, reader: CallReader, voice: CallVoice | undefined, asked = "", carrier?: string): Promise<unknown> {
  let refusal: CallRefusal;
  if (fault instanceof CallRefusal) refusal = fault;
  else if (isVerbRefusal(fault)) {
    const prefix = `${fault.reason}: `;
    const detail = fault.message.startsWith(prefix) ? fault.message.slice(prefix.length) : fault.message;
    const cure = carrier === undefined ? undefined : cureCall("get", { title: carrier, mu: "cup" });
    refusal = Object.assign(new CallRefusal(fault.reason, detail, cure, fault.message), carryOwn(fault));
  } else return fault;
  const has = refusal.hasOf(asked);
  const line = await voiceLine(reader, voice, "refusal", { has, reason: refusal.reason, detail: refusal.detail, cure: refusal.cure ?? "" });
  const out = line === null || line === "" ? refusal : Object.assign(new CallRefusal(refusal.reason, refusal.detail, refusal.cure, line), carryOwn(refusal));
  return Object.assign(out, { has });
}

/** A refusal's own fields past the ones a `CallRefusal` sets, so a door's extra facts ride the voiced refusal too. */
function carryOwn(fault: object): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fault)) if (!["name", "reason", "detail", "cure", "band", "message", "stack"].includes(k)) out[k] = v;
  return out;
}

/** The refusal an address with no reactor and no host door answers. */
export function unhandled(plan: CallPlan): CallRefusal {
  return new CallRefusal("affordance-unhandled", `no reactor answers ${plan.address} and no skin line of ${plan.carrier} names handler/host, an acts/ tiddler or a reads/ page`,
    cureCall("get", { title: `${plan.carrier}#/skins` }));
}

/** The record base a writer names: the digest of every field the record carries, its residency stamp left out. */
export function recordBase(fields: Readonly<Record<string, string>>): string {
  const own = { ...fields };
  return `sha256-${sha256HexBytesSync(canonicalJsonBytes(own))}`;
}

type ReaderWiki = Pick<TW5Instance["wiki"], "getTiddler" | "filterTiddlers"> & { bagOf?: BagOf; getShadowSource?(title: string): string | null };

/** The compass the API surface's filter calls, read from the house's filters carrier as the wiki seats it, the floor beneath. */
const COMPASS_NAMES = ["lar.bearing", "lar.ha", "lar.ka", "lar.ba"] as const;

interface CompassWidget { children?: CompassWidget[]; document?: { createElement(tag: string): unknown }; render(parent: unknown, next: null): void; makeFakeWidgetWithVariables(vars: Record<string, unknown>): unknown }
interface CompassWiki { parseText?(type: string, text: string): unknown; makeWidget?(parser: unknown, options: Record<string, unknown>): CompassWidget }

/**
 * A widget whose variables hold the compass functions, so a filter run under it reaches `lar.bearing`: each function's block
 * from the carrier the wiki seats (`filtersTextOfWiki`, a layer above canon re-seats it), else the floor's. Null where the wiki
 * renders no widget (a reader over bare records).
 */
function compassWidgetOf(wiki: ReaderWiki): unknown {
  const w = wiki as unknown as CompassWiki;
  if (typeof w.makeWidget !== "function" || typeof w.parseText !== "function") return null;
  const held = houseBlocksOf(filtersTextOfWiki(wiki as never));
  const floor = houseBlocksOf(HOUSE_FILTERS_FLOOR);
  const pragmas = COMPASS_NAMES.map((name) => held.get(name) ?? floor.get(name)!).join("\n\n");
  const root = w.makeWidget(w.parseText("text/vnd.tiddlywiki", `${pragmas}\n\n.`), {});
  if (root.document === undefined) return null;
  root.render(root.document.createElement("div"), null);
  let deepest = root;
  while (deepest.children && deepest.children.length > 0) deepest = deepest.children[0]!;
  return deepest.makeFakeWidgetWithVariables({});
}

/**
 * What one wiki's reads derive across calls (lar:///door.stops.rewalking): the title list, the routes, the compass widget, each
 * bearing's listing and the pack, held for each view's reach apart. They stand until a change moves a record that shapes a call
 * (`shapesCalls`), so a page saved, a draft or a state mark drops none of them.
 */
interface CallDerived { pack?: CallPack; titles?: string[]; routes?: AffordRoutes; compass?: { widget: unknown }; listed: Map<string, readonly string[]>; readonly read: Set<string> }
const DERIVED = new WeakMap<object, Map<string, CallDerived>>();
/** The most reaches one wiki holds derivations for; the oldest leaves first. */
const REACHES = 8;

/** Whether a record shapes a call: a carrier or a slot of one, a record wearing the API tag, the house's filters, or one a derivation read. */
function shapesCalls(wiki: ReaderWiki, held: Map<string, CallDerived>, title: string): boolean {
  const cut = title.indexOf("#/");
  if (addressOfTitle(cut < 0 ? title : title.slice(0, cut)) !== null || title === HOUSE_FILTERS_TITLE) return true;
  if ([...held.values()].some((d) => d.read.has(title))) return true;
  const tags = wiki.getTiddler(title)?.fields?.["tags"];
  return Array.isArray(tags) && tags.includes(AFFORDANCE_TAG);
}

function derivedOf(wiki: ReaderWiki): CallDerived {
  const base = baseWikiOf(wiki) as ReaderWiki;
  let held = DERIVED.get(base);
  if (held === undefined) {
    const reaches = held = new Map<string, CallDerived>();
    DERIVED.set(base, reaches);
    heedChanges(base, (title) => { if (reaches.size > 0 && (title === null || shapesCalls(base, reaches, title))) reaches.clear(); });
  }
  const reach = (wiki as { laresViewKey?: string }).laresViewKey ?? "";
  const standing = held.get(reach);
  if (standing !== undefined) return standing;
  if (held.size >= REACHES) held.delete(held.keys().next().value!);
  const fresh: CallDerived = { listed: new Map(), read: new Set() };
  held.set(reach, fresh);
  return fresh;
}

/** A reader over one wiki's live records: the topmost layer answers each title, a shadow included. */
export function callReaderOf(wiki: ReaderWiki): CallReader {
  const fieldsOf = (title: string): Record<string, string> | undefined => {
    const t = wiki.getTiddler(title) as { getFieldStrings?: () => Record<string, string>; fields?: Record<string, unknown> } | undefined;
    if (t === undefined) return undefined;
    return t.getFieldStrings ? t.getFieldStrings() : Object.fromEntries(Object.entries(t.fields ?? {}).map(([k, v]) => [k, String(v)]));
  };
  const textOf = (title: string): string | undefined => { const f = fieldsOf(title); return f === undefined ? undefined : f["text"] ?? ""; };
  const carriers = { has: (title: string) => wiki.getTiddler(title) !== undefined };
  const titles = (): string[] => {
    const d = derivedOf(wiki);
    return d.titles ??= wiki.filterTiddlers("[all[shadows+tiddlers]prefix[lar:///]!is[draft]]");
  };
  return {
    textOf,
    titles,
    routes: () => {
      const d = derivedOf(wiki);
      return d.routes ??= routesOf((title) => { d.read.add(title); return textOf(title); }, titles(), carriers);
    },
    carriers,
    receiptOf: (title) => {
      const f = fieldsOf(title) ?? {};
      return { carrier: title, ...restingPlace(wiki, title), base: recordBase(f) };
    },
    listed: (address) => {
      const bearing = bareAddressOf(addressOfTitle(address) ?? address);
      if (bearing === null) return [];
      const d = derivedOf(wiki);
      const known = d.listed.get(bearing);
      if (known !== undefined) return known;
      d.compass ??= { widget: compassWidgetOf(wiki) };
      const compass = d.compass.widget;
      const found = compass === null
        ? [...wiki.filterTiddlers(`[all[shadows+tiddlers]tag[${AFFORDANCE_TAG}]!is[draft]]`)].filter((t) => t === `lar:///${bearing}`)
        : (wiki.filterTiddlers as (f: string, w?: unknown) => string[])(`[all[shadows+tiddlers]tag[${AFFORDANCE_TAG}]!is[draft]] :filter[lar.bearing[]match[${bearing}]] +[sort[]]`, compass);
      d.listed.set(bearing, found);
      for (const title of found) d.read.add(title);
      return found;
    },
  };
}

/** WHAT A CALL READS OF A WIKI, AS PLAIN DATA: each carrier family's records, the carriers' receipts and what each bearing lists. `as` hashes the rest. */
export interface CallPack {
  readonly as: string;
  readonly records: Readonly<Record<string, string>>;
  readonly receipts: Readonly<Record<string, CallReceipt>>;
  readonly listed: Readonly<Record<string, readonly string[]>>;
}

/** The pack of one wiki's reader view, held while the wiki and the view stand still. A wiki's own island hands it to the door that plans the call. */
export function callPackOf(wiki: ReaderWiki): CallPack {
  const d = derivedOf(wiki);
  if (d.pack !== undefined) return d.pack;
  const reader = callReaderOf(wiki), records: Record<string, string> = {}, receipts: Record<string, CallReceipt> = {}, listed: Record<string, string[]> = {};
  const take = (title: string): string => { d.read.add(title); const text = reader.textOf(title); if (text !== undefined) records[title] = text; return text ?? ""; };
  const tagged = wiki.filterTiddlers(`[all[shadows+tiddlers]tag[${AFFORDANCE_TAG}]!is[draft]]`);
  const titles = [...reader.titles()];
  // A record that skins no surface and wears no tag shapes no call, so a page's words stay home.
  for (const title of tagged) d.read.add(title);
  const roots = new Set([...carrierRootsIn(titles.filter((title) => title.includes("#/skins"))), ...carrierRootsIn(tagged)]);
  for (const title of titles) {
    const cut = title.indexOf("#/");
    if (roots.has(cut < 0 ? title : title.slice(0, cut))) for (const shared of kaheaTitles(take(title))) take(shared);
  }
  for (const root of roots) if (records[root] !== undefined) receipts[root] = reader.receiptOf(root);
  // One pass over the surface answers every bearing at once, each title beside its own.
  const compass = (d.compass ??= { widget: compassWidgetOf(wiki) }).widget;
  const bearings = compass === null ? tagged.map((title) => title.replace("lar:///", "")) : (wiki.filterTiddlers as (f: string, w: unknown) => string[])(`[all[shadows+tiddlers]tag[${AFFORDANCE_TAG}]!is[draft]] :map:flat[lar.bearing[]]`, compass);
  tagged.forEach((title, i) => { const at = bearings[i]; if (at) (listed[at] ??= []).push(title); });
  for (const titles of Object.values(listed)) titles.sort();
  for (const slot of VOICE_SLOTS) take(voiceTitle(slot));
  const body = { records, receipts, listed };
  return d.pack = { as: sha256HexBytesSync(canonicalJsonBytes(body)), ...body };
}

/** A reader over a pack another island handed. */
export function callReaderOfPack(pack: CallPack): CallReader {
  const held = (title: string): boolean => Object.hasOwn(pack.records, title);
  const textOf = (title: string): string | undefined => (held(title) ? pack.records[title] : undefined);
  const carriers = { has: held }, titles = Object.keys(pack.records);
  let routes: AffordRoutes | undefined;
  return {
    textOf, carriers,
    titles: () => titles,
    routes: () => (routes ??= routesOf(textOf, titles, carriers)),
    receiptOf: (title) => pack.receipts[title] ?? { carrier: title, base: recordBase({}) },
    listed: (address) => pack.listed[bareAddressOf(addressOfTitle(address) ?? address) ?? ""] ?? [],
  };
}

/** The baked floor a call reads where the live stack stands silent: each baked carrier record's text by title, and the pack's hash. */
export interface CallFloor {
  readonly records: Readonly<Record<string, string>>;
  readonly hash: string;
}

/**
 * THE FLOOR RUNG: a reader over the live stack with the baked pack beneath it. Each title the plan reads answers from the stack
 * where the stack holds it, else from the pack's record (`floor.records`), so the pack stands as the lowest layer of the same
 * cascade: a carrier any layer seats (at the bare root or the stable seat) wins, and a slot the stack leaves out reads canon's
 * as baked. A carrier record the floor answered hands `base/<pack hash>` and no bag. No floor, or an empty one, reads the stack alone.
 */
export function floorReaderOf(stack: CallReader, floor: CallFloor | null | undefined): CallReader {
  if (floor === null || floor === undefined) return stack;
  const records = floor.records;
  const held = (title: string): boolean => Object.prototype.hasOwnProperty.call(records, title);
  if (Object.keys(records).length === 0) return stack;
  const roots = Object.keys(records).filter((title) => !title.includes("#/"));
  const floored: CallReader = {
    textOf: (title) => stack.textOf(title) ?? (held(title) ? records[title] : undefined),
    titles: () => new Set([...stack.titles(), ...Object.keys(records)]),
    // The routes over the stack with the pack beneath, held for as long as the stack's own routes stand (the same object).
    ...(stack.routes ? { routes: (): AffordRoutes => {
      const under = stack.routes!();
      const kept = FLOOR_ROUTES.get(floor);
      if (kept !== undefined && kept.under === under) return kept.routes;
      const routes = routesOf(floored.textOf, floored.titles(), floored.carriers);
      FLOOR_ROUTES.set(floor, { under, routes });
      return routes;
    } } : {}),
    carriers: {
      has: (title) => stack.carriers.has(title) || held(title),
    },
    receiptOf: (title) => (!stack.carriers.has(title) && held(title) ? { carrier: title, base: floor.hash } : stack.receiptOf(title)),
    // The pack bakes only carriers wearing the API tag, so each baked root at a bearing lists beneath the stack's own listing.
    ...(stack.listed ? { listed: (address: string) => [...new Set([...stack.listed!(address), ...roots.filter((title) => bareAddressOf(title) !== null && addressOfTitle(title) === addressOfTitle(address))])].sort() } : {}),
  };
  return floored;
}

/** The routes over a stack with a floor beneath it, by floor, held while the stack's routes stand. */
const FLOOR_ROUTES = new WeakMap<CallFloor, { under: AffordRoutes; routes: AffordRoutes }>();

/** The joined routes, by the named wiki's own routes, held while both wikis' routes stand. */

/** A leading word that opens a bracketed call: the call reads it as a sigil. */
export const isCallSigil = (word: string): boolean => word.trimStart().startsWith("<<");

/**
 * The face `$tw.lares.call` publishes over one wiki, dispatching through `door` where the host seats one. The leading word may
 * stand as a whole call sigil (``$tw.lares.call("<<~ lares get=`Room 4`>>")``), read through `parse`, the engine's own parser;
 * params given beside it fill what the sigil leaves out.
 */
export function callFaceOf(wiki: ReaderWiki, door: () => LaresCallDoor | undefined, parse?: MacroCallParse, evaluator?: CallEvaluator): (word: string, params?: Record<string, unknown>) => Promise<Record<string, unknown>> {
  return async (given, more = {}) => {
    let word = given;
    let params: Record<string, unknown> = more;
    if (isCallSigil(given)) {
      const read = callOfSigil(given, parse, evaluator);
      word = read.word;
      params = { ...more, ...read.params };
    }
    const reader = callReaderOf(wiki);
    const plan = planCall(reader, word, params);
    const receipt = reader.receiptOf(plan.carrier);
    if (plan.host) return hostAnswer(plan, receipt);
    const seated = door();
    if (seated === undefined) return { ...hostAnswer(plan, receipt), note: "no host seats $tw.lares.callDoor in this wiki; the plan answers, bound" };
    return muAnswer(stampAnswer(await seated(plan), plan.address, receipt, "host"), plan);
  };
}

export function startup(): void {
  if (!$tw?.wiki) return;
  $tw.lares ??= {};
  const lares = $tw.lares;
  const utils = ($tw as unknown as { utils?: { parseMacroInvocationAsTransclusion?: MacroCallParse } }).utils;
  // SCOPE: the evaluator reads this VM's own `$tw.wiki` (its tiddlers, filters, global macros), under a root widget: no
  // `currentTiddler`, no widget-scoped variable (an action-call widget's own scope does not reach `$tw.lares.call`), no action fires.
  lares.call = callFaceOf($tw.wiki as unknown as ReaderWiki, () => lares.callDoor, utils?.parseMacroInvocationAsTransclusion?.bind(utils), evaluatorOf($tw.wiki as unknown as EvaluatorWiki, ($tw as unknown as { fakeDocument?: { createElement(tag: string): unknown } }).fakeDocument));
}

