/**
 * affordance-read — one affordance carrier read through a wiki's own records: the slot tiddlers a skin template asks for, each
 * enriched with what its surface spells (an arg's flag, an example's runnable line, a refusal's cure), the usage spine, the
 * skin's spelling, the slot's prose and digest, and the read that opens the next depth.
 *
 * It reads RECORDS, never carrier text: the engine's own deserializer already split the carrier into its root and `#/slot`
 * children (`uri#/takes`, `uri#/skins/cli`), so this adds no parser beyond the `has` line reader. A slot that calls a shared slot
 * by `kahea` (`#/takes/container` in the affordance law) reads that slot's lines in place, never a copy.
 *
 * WHICH CARRIER ANSWERS AN ADDRESS: THE STACK DECIDES (`carrierOf`, lar:///ha.ka.ba/lares/api/pono/affordance#/residency). Canon
 * rests each carrier at its bearing (`lar:///<address terms>`, a file at its bag's top). The record titled with the bare root
 * answers, and TiddlyWiki's own shadow cascade picks the topmost layer for that title, so a carrier a spirit or an operator
 * seats above canon answers in canon's place, and a reveal returns canon.
 * Every view here resolves the title it takes through `carrierOf` first, then reads the records that hang under the carrier
 * that answered.
 *
 * The `afford` filter operator (`filters/afford.ts`) hands these views to the skin templates; the terminal's help, the seat's
 * tool words and the console face all ask through that operator, so one reading serves every render.
 *
 * ROUTES READ THE LIVE STACK (`routesOf`): spelling to address, per surface, from the skins of the carrier that answers each
 * address. Every reader asks a standing wiki; no copy of the routes stands beside it.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/affordance
 */
import { namesWholeWiki } from "@lararium/mesh/realm-prefix";
import {
  type NeutralCall, AFFORD_SURFACES, type AffordSurface, type HasLine, addressMatcher, addressOfTitle, bareAddressOf, bodyOf, digestOf, edgesOf, exampleCall, kaheaTitles, neutralCallOf,
  parseHasLines, proseOf, renderCall, seatOf, seatsOf, skinOmits, skinLine, spellArg, switchOf, unfoldRead, usageOf,
} from "./affordance-lines.js";

/** How this module reads one record's text: `undefined` where the wiki holds no such record. */
export type TextOf = (title: string) => string | undefined;

/** What `carrierOf` reads of a wiki: whether a title answers (over the reader's view, so a record the caller may not read answers nothing). */
export interface CarrierView {
  has(title: string): boolean;
}

/** A carrier view over a text lookup: a title answers where the lookup holds a record for it. */
export const carrierViewOfText = (textOf: TextOf): CarrierView => ({ has: (title) => textOf(title) !== undefined });

/**
 * THE CARRIER THAT ANSWERS AN ADDRESS. The address rides any
 * spelling: `lar:///library.oracle.speaks` or `library.oracle.speaks`. The record titled with the bare root answers; the view
 * already answers that title from its topmost layer. Null where nothing answers, or where the spelling carries no address.
 */
export function carrierOf(view: CarrierView, address: string): string | null {
  const own = addressOfTitle(address) ?? addressOfTitle(`lar:///${address.replace(/^lar:\/\/\//, "")}`);
  return own !== null && view.has(own) ? own : null;
}

/** The text of one slot record and of every shared slot it calls by `kahea`, joined in order. */
function slotText(textOf: TextOf, address: string, slot: string): string {
  const own = textOf(`${address}${slot}`) ?? "";
  const called = kaheaTitles(own).map((t) => textOf(t) ?? "");
  return [own, ...called].join("\n");
}

/**
 * The arg lines of a carrier's `#/takes`, the shared slots it calls by `kahea` read in place: what a call binds against. `entity`
 * names another line kind the slot tables (`cell`: the depths a `mu` param reaches, landing 6).
 */
export function takesLines(textOf: TextOf, address: string, entity: "arg" | "cell" = "arg"): HasLine[] {
  return parseHasLines(slotText(textOf, address, "#/takes")).filter((r) => r.entity === entity);
}

/**
 * THE CARRIER'S SEAT HINTS (landing 7; the model's "seat hints answered on every call"): the `gate` lines its `#/gate` tables (who
 * may ask, the ocap the door checks: testimony, never a grant) and any `signs` line it tables in any slot (nature, reversible,
 * crossing, hand). A dry call answers them beside its preview, so a caller reads what the real call would ask of it.
 */
export function seatHintLines(textOf: TextOf, address: string): HasLine[] {
  const gate = parseHasLines(slotText(textOf, address, "#/gate"), "gate");
  const signs = ["", "#/head", "#/takes", "#/gate", "#/skins"].flatMap((slot) => parseHasLines(textOf(`${address}${slot}`) ?? "", "signs"));
  return [...gate, ...signs];
}

/** Every skin line the carrier holds: `#/skins` itself and each nested `#/skins/<surface>` slot. */
export function skinLines(textOf: TextOf, address: string): HasLine[] {
  const texts = [textOf(`${address}#/skins`) ?? "", ...AFFORD_SURFACES.map((s) => textOf(`${address}#/skins/${s}`) ?? "")];
  const seen = new Set<string>();
  return texts.flatMap((t) => parseHasLines(t, "skin")).filter((r) => (seen.has(r.name) ? false : (seen.add(r.name), true)));
}

/** One surface's spelling of the affordance (`lares oracle cast`), or null where the carrier skins no such surface. */
export function spellsOf(textOf: TextOf, address: string, surface: AffordSurface): string | null {
  const line = skinLine(skinLines(textOf, address), surface);
  const spells = line?.params["spells"]?.trim();
  return spells ? spells : line ? line.name : null;
}

/** The further spellings one surface's skin line names beside its own (`also/[[lares floor ledger,lares floor stop]]`, comma-joined). */
export function alsoOf(textOf: TextOf, address: string, surface: AffordSurface): string[] {
  const line = skinLine(skinLines(textOf, address), surface);
  return (line?.params["also"] ?? "").split(",").map((a) => a.trim()).filter(Boolean);
}

/**
 * Whether an arg reaches one surface: a `skins/mcp,tw5` param names the surfaces it rides (absent, every surface), and the
 * surface's skin line may still omit it (`omits/fresh,seed`).
 */
export function argOnSurface(line: HasLine, surface: AffordSurface, omitted: ReadonlySet<string> = new Set()): boolean {
  if (omitted.has(line.name)) return false;
  const only = line.params["skins"];
  return only === undefined || only.split(",").map((s) => s.trim()).includes(surface);
}

/** Whether the call binds an arg its caller never speaks: the wiki an address folds to (`rides/inside`), or the card's one wiki (`rides/home`). */
export const boundInside = (line: HasLine): boolean => line.params["rides"] === "inside" || line.params["rides"] === "home";

/**
 * Whether a card speaks an arg on one surface. `rides/inside` marks a param the address fold sets (a read's `recipe`): the call
 * binds it and no card, usage line or refusal offers it. `rides/fold` marks the other half (a filter's `title`): a caller speaks
 * it, the fold takes it, and the bind never meets it. `rides/home` marks the wiki of a card that works in one wiki alone (its
 * `default/`): the call binds that wiki, and no caller speaks it.
 */
export function argSpokenOn(line: HasLine, surface: AffordSurface, omitted: ReadonlySet<string> = new Set()): boolean {
  return !boundInside(line) && argOnSurface(line, surface, omitted);
}

/**
 * Whether a card answers a wiki named whole (`title=lar://<wiki>/`) with the words a call carries. Its `title` line says so:
 * `whole/alone` with nothing beside it, `whole/text` beside the args it lists.
 */
export function answersWhole(takes: readonly HasLine[], said: Readonly<Record<string, unknown>>): boolean {
  const beside = takes.find((r) => r.entity === "arg" && r.name === "title")?.params["whole"];
  if (beside === undefined) return false;
  return beside === "alone" || beside.split(",").some((n) => said[n.trim()] !== undefined && said[n.trim()] !== "");
}

/** One slot's lines on one surface, each a plain object carrying what that surface spells. */
export function linesOf(textOf: TextOf, address: string, slot: string, surface: AffordSurface): Array<Record<string, unknown>> {
  const skin = skinLine(skinLines(textOf, address), surface);
  const spells = spellsOf(textOf, address, surface) ?? "";
  const omitted = skinOmits(skin);
  const own = addressOfTitle(address) ?? address;
  // AN ARG THE SKIN NEVER TAKES RIDES THE WIRE ALONE (`at/` on the cli, which reads the time itself): a call binding one runs
  // on no door of this skin, so the skin renders no line for it (an example drops; a refusal keeps its words, without a cure).
  const offSurface = new Set(parseHasLines(slotText(textOf, address, "#/takes"))
    .filter((r) => r.entity === "arg" && !argOnSurface(r, surface, omitted)).map((r) => r.name));
  const runsHere = (call: NeutralCall): boolean => call.args.every(([k]) => !offSurface.has(k));
  // A DEPTH CELL (landing 6) rides where its surface takes `mu`: a skin that binds no `mu` renders no depth line.
  const takesMu = parseHasLines(slotText(textOf, address, "#/takes")).some((r) => r.entity === "arg" && r.name === "mu" && argOnSurface(r, surface, omitted));
  const lines = (slot === "#/skins" ? skinLines(textOf, address) : parseHasLines(slotText(textOf, address, slot)))
    .filter((line) => !(line.entity === "arg" && !argSpokenOn(line, surface, omitted)))
    .filter((line) => !(line.entity === "cell" && !takesMu))
    .filter((line) => !(line.entity === "example" && !runsHere(exampleCall(line, own))));
  // A call naming another affordance (a cure that reads `tiddler.get.reads`) renders under that address, marked foreign: this
  // carrier knows no spelling of another door, and witness W4 parses only the calls that name this one.
  const seats = surface === "cli" ? seatsOf(parseHasLines(slotText(textOf, address, "#/takes")).filter((r) => argOnSurface(r, surface, omitted))) : undefined;
  const callOn = (call: NeutralCall): { line: string; foreign: boolean } =>
    call.address === own
      ? { line: renderCall(surface, spells, call, skin, seats), foreign: false }
      : { line: renderCall(surface, bareAddressOf(call.address) ?? call.address, call), foreign: true };
  // THE SAME CALL AS A SIGIL (landing 5): one runnable line every surface reads alike, beside the skin's own spelling, so a glass
  // button, a seat and a terminal hand `call` the same bytes. Its word is the console spelling where this carrier skins one.
  const word = spellsOf(textOf, address, "console");
  // An own call whose arg the carrier's `#/takes` never declares rides the nested form, its door named by address.
  const declared = new Set(parseHasLines(slotText(textOf, address, "#/takes")).filter((r) => r.entity === "arg").map((r) => r.name));
  const sigilOf = (call: NeutralCall): string =>
    call.address === own
      ? renderCall("sigil", word !== null && word !== "console" ? word : bareAddressOf(call.address) ?? call.address, call, undefined, undefined, declared)
      : renderCall("sigil", bareAddressOf(call.address) ?? call.address, call);
  return lines.map((line) => {
    const out: Record<string, unknown> = { entity: line.entity, name: line.name, role: line.role, params: line.params, bare: line.bare };
    if (line.entity === "arg") {
      const seat = surface === "cli" ? seatOf(line) : null;
      out["spell"] = seat !== null ? seat.as : spellArg(surface, line.name, skin);
      if (seat !== null) out["positional"] = true;
      else if (switchOf(line)) out["kind"] = "switch";
      else if (line.params["takes"]) out["value"] = line.params["takes"];
    }
    if (line.entity === "example") {
      const { line: callLine, foreign } = callOn(exampleCall(line, own));
      out["call"] = callLine;
      out["sigil"] = sigilOf(exampleCall(line, own));
      if (foreign) out["foreign"] = true;
    }
    if (line.entity === "refusal" && line.params["cure"] && runsHere(neutralCallOf(line.params["cure"], own))) {
      const { line: callLine, foreign } = callOn(neutralCallOf(line.params["cure"], own));
      out["cure"] = callLine;
      out["sigil"] = sigilOf(neutralCallOf(line.params["cure"], own));
      if (foreign) out["foreign"] = true;
    }
    // A cell spells the depth it answers as its surface writes the `mu` param, in words (a shell's nomatch refuses a bare `?`).
    if (line.entity === "cell") out["spell"] = `${spellArg(surface, "mu", skin)}=${line.params["mu"] ?? line.name}`;
    if (line.entity === "band" && line.params["exit"]) out["exit"] = line.params["exit"];
    if (line.entity === "skin") out["spells"] = line.params["spells"] ?? line.name;
    return out;
  });
}

/** Two carriers that skin one spelling on one surface: the address that claimed it first (sorted order) and the one after. */
export interface RouteClaim {
  readonly surface: AffordSurface;
  readonly spelling: string;
  readonly addresses: readonly [string, string];
}

/** What `routesOf` derives from the carriers a view holds. */
export interface AffordRoutes {
  /** Per surface: the skin's spelling to the address it reaches (cli `oracle cast`, mcp `oracle_cast`, console the bare address). */
  readonly routes: Record<AffordSurface, Record<string, string>>;
  /** Per address: the carrier title that answered it (`carrierOf`), the one whose skins the routes read. */
  readonly carriers: Record<string, string>;
  /** Per address: its own cli spelling (the skin line's `spells/`), apart from the `also/` spellings routed beside it. */
  readonly own: Record<string, string>;
  /** The cli spellings whose skin line reads `door/part`: one verb of a door whose other verbs keep the door's own table. */
  readonly part: readonly string[];
  /** Every spelling two addresses claim; the first claim keeps the route, and the bake refuses on any. */
  readonly twice: readonly RouteClaim[];
  /**
   * Per surface: the spellings several addresses share, each skin line naming the param that selects it (`by/title`,
   * `by/filter`: one verb word, `get`, skinning `engine.record.reads` and `engine.filter.pages`), several comma-joined. The selection rests in
   * carrier records, so a layer above may move it; `routeOfCall` picks the address whose `by` param a call names, and where the
   * call names none, the one line reading `default/true` (a bare `get meme=true` lists the families through the read).
   */
  readonly chosen: Record<AffordSurface, Record<string, ReadonlyArray<{ readonly address: string; readonly by: string; readonly default?: true }>>>;
  /** Per surface: the address a shared word reaches where its title names a PLACE whole (`of/place`: a realm or a wiki), ahead of every other choice. */
  readonly placed: Record<AffordSurface, Record<string, string>>;
}

/**
 * The carrier roots a list of titles names: every title that carries an address (the bare root) where the
 * list holds the root itself or one of its `#/skins` slots. A bare-root carrier a layer seats with no type tag joins by its
 * skins alone, so a spirit's carrier routes without the tag.
 */
export function carrierRootsIn(titles: Iterable<string>): string[] {
  const roots = new Set<string>();
  for (const title of titles) {
    const cut = title.indexOf("#/");
    const root = cut < 0 ? title : title.slice(0, cut);
    if (addressOfTitle(root) === null) continue;
    if (cut < 0 || title.startsWith(`${root}#/skins`)) roots.add(root);
  }
  return [...roots].sort();
}

/**
 * THE ROUTES THE LIVE STACK SPELLS (comms-ux-enacts landing 3). Spelling to address, per surface, derived from the `#/skins`
 * of the carrier that answers each address over the caller's view (`carrierOf`): a working-layer carrier at the
 * bare root moves the routes its address takes, and a reveal returns canon's. `titles` lists what the view holds (the roots
 * and slots of every candidate carrier); `carriers` answers which title stands (default: the text lookup). The baked pack
 * runs this same derivation over canon, so the floor a sleeping vessel answers from and the live stack read by one rule.
 * Addresses claim in sorted order; a spelling two addresses claim keeps its first claim and lands in `twice`. A carrier that
 * skins no surface routes nothing, not even its console key.
 */
export function routesOf(textOf: TextOf, titles: Iterable<string>, carriers: CarrierView = carrierViewOfText(textOf)): AffordRoutes {
  const routes = Object.fromEntries(AFFORD_SURFACES.map((s) => [s, {} as Record<string, string>])) as Record<AffordSurface, Record<string, string>>;
  const answered: Record<string, string> = {};
  const own: Record<string, string> = {};
  const part: string[] = [];
  const twice: RouteClaim[] = [];
  type Choice = { address: string; by: string; default?: true };
  const chosen = Object.fromEntries(AFFORD_SURFACES.map((s) => [s, {} as Record<string, Choice[]>])) as Record<AffordSurface, Record<string, Choice[]>>;
  const placed = Object.fromEntries(AFFORD_SURFACES.map((s) => [s, {} as Record<string, string>])) as Record<AffordSurface, Record<string, string>>;
  const claim = (surface: AffordSurface, spelling: string, address: string, seats: Record<AffordSurface, Record<string, string>> = routes): void => {
    const held = seats[surface][spelling];
    if (held !== undefined && held !== address) { twice.push({ surface, spelling, addresses: [held, address] }); return; }
    seats[surface][spelling] = address;
  };
  const addresses = [...new Set(carrierRootsIn(titles).map((root) => addressOfTitle(root)!))].sort();
  for (const address of addresses) {
    const title = carrierOf(carriers, address);
    if (title === null) continue;
    answered[address] = title;
    // A RECORD WITH NO SKIN ROUTES NOTHING: a record with no skins answers its address and no door reaches it.
    const skins = skinLines(textOf, title);
    if (skins.length === 0) continue;
    for (const line of skins) {
      const surface = line.name as AffordSurface;
      if (!(AFFORD_SURFACES as readonly string[]).includes(surface)) continue;
      const spells = (line.params["spells"] ?? line.name).trim();
      const spelling = surface === "cli" ? spells.replace(/^lares\s+/, "") : spells;
      // A WORD THAT WORKS A PAGE WORKS A PLACE BY ITS OWN CARD (`of/place`): the title's shape picks it, so the page's card keeps its refusals.
      if (line.params["of"] === "place") { claim(surface, spelling, address, placed); continue; }
      // A SPELLING CHOSEN BY A PARAM (`by/title`) joins the shared word's choices and claims no route of its own.
      const by = line.params["by"]?.trim();
      if (by) { (chosen[surface][spelling] ??= []).push({ address, by, ...(line.params["default"] === "true" ? { default: true as const } : {}) }); continue; }
      claim(surface, spelling, address);
      if (surface === "cli") {
        own[address] = spelling;
        if (line.params["door"] === "part") part.push(spelling);
      }
      // A skin line may name further spellings the one door answers (`also/[[lares <door> <alias>]]`, comma-joined).
      for (const alias of (line.params["also"] ?? "").split(",").map((a) => a.trim().replace(/^lares\s+/, "")).filter(Boolean)) claim(surface, alias, address);
    }
    claim("console", bareAddressOf(address)!, address);
  }
  return { routes, carriers: answered, own, part: part.sort(), twice, chosen, placed };
}

/** What a call's leading word reaches: the address, or the choices a shared word offers where no param of the call selects one. */
export type CallRoute =
  | { readonly address: string }
  | { readonly address: null; readonly choices: ReadonlyArray<{ readonly address: string; readonly by: string; readonly default?: true }> };

/**
 * THE ADDRESS A CALL'S LEADING WORD REACHES (comms-ux-enacts landing 4): an address in either spelling (`lar:///engine.record.reads`,
 * `engine.record.reads`) stands for itself; else a verb word or a skin spelling routes on the first surface that spells it
 * (console, cli, mcp, tw5), a shared word choosing by the `by/` param the call names. Null where nothing spells the word.
 */
export function routeOfCall(routes: AffordRoutes, word: string, params: Readonly<Record<string, unknown>>): CallRoute | null {
  const address = addressOfTitle(word) ?? addressOfTitle(`lar:///${word.replace(/^lar:\/\/\//, "")}`);
  if (address !== null) return { address };
  const spelled = word.trim().replace(/^lares\s+/, ""), aPlace = namesWholeWiki(params["title"]);
  for (const surface of ["console", "cli", "mcp", "tw5"] as const) {
    const place = aPlace ? routes.placed[surface][spelled] : undefined;
    if (place !== undefined) return { address: place };
    const routed = routes.routes[surface][spelled];
    if (routed !== undefined) return { address: routed };
    const choices = routes.chosen[surface][spelled];
    if (choices === undefined) continue;
    const named = choices.filter((c) => c.by.split(",").some((param) => params[param] !== undefined));
    if (named.length === 1) return { address: named[0]!.address };
    // A CALL NAMING NO CHOICE takes the one line that reads `default/true`; several, or none, leave the word ambiguous.
    const fallback = choices.filter((c) => c.default === true);
    return named.length === 0 && fallback.length === 1 ? { address: fallback[0]!.address } : { address: null, choices };
  }
  return null;
}

/** The usage spine on one surface, from `#/takes` and its shared slots. */
export function usageLine(textOf: TextOf, address: string, surface: AffordSurface): string {
  const skin = skinLine(skinLines(textOf, address), surface);
  const spells = spellsOf(textOf, address, surface) ?? bareAddressOf(addressOfTitle(address) ?? address) ?? address;
  const omitted = skinOmits(skin);
  return usageOf(surface, spells, parseHasLines(slotText(textOf, address, "#/takes")).filter((r) => r.entity !== "arg" || argSpokenOn(r, surface, omitted)), skin);
}

/** The views the `afford` operator answers, by name. A view the operator does not name throws: an empty answer would read as an empty carrier. */
export const AFFORD_VIEWS = ["lines", "usage", "spells", "also", "prose", "body", "digest", "read", "surfaces", "edges", "address", "match"] as const;
export type AffordView = (typeof AFFORD_VIEWS)[number];

/**
 * Answer one view for one carrier address. `arg` carries the slot (tiddlers · prose · body · digest · read) or the pattern (match).
 * The title it takes resolves through `carrierOf` first (over `carriers`, else over `textOf`), so a bare root reads the carrier
 * the stack seats, and a seat title reads a bare-root carrier standing above it. `match` answers the carrier that answers, so
 * a filter over every tagged carrier names each address once.
 */
export function affordView(textOf: TextOf, title: string, view: string, surface: AffordSurface, arg: string, carriers?: CarrierView): string[] {
  const address = carrierOf(carriers ?? carrierViewOfText(textOf), title) ?? title;
  switch (view as AffordView) {
    case "lines": return linesOf(textOf, address, arg, surface).map((r) => JSON.stringify(r));
    case "usage": return [usageLine(textOf, address, surface)];
    case "spells": { const s = spellsOf(textOf, address, surface); return s === null ? [] : [s]; }
    // The skin line's further spellings, each a line the one door answers beside its own (`lares floor ledger`).
    case "also": return alsoOf(textOf, address, surface);
    case "prose": return proseOf(textOf(`${address}${arg}`) ?? "");
    // The prose without the head's tagline: the role restated, which a surface naming the role on its own line leaves out.
    case "body": return bodyOf(textOf(`${address}${arg}`) ?? "");
    case "digest": { const d = digestOf(textOf(`${address}${arg}`) ?? ""); return d ? [d] : []; }
    case "read": return [unfoldRead(surface, address, arg || undefined)];
    case "edges": return edgesOf(textOf(`${address}#/edges`) ?? "");
    case "surfaces": return skinLines(textOf, address).map((r) => r.name);
    case "address": { const a = addressOfTitle(address); return a === null ? [] : [bareAddressOf(a)!]; }
    // One pattern, or several named apart by spaces (a door whose addresses share no two leading terms lists them one by one).
    case "match": { const a = addressOfTitle(address); return a !== null && (arg === "" || arg.split(/\s+/).some((p) => addressMatcher(p)(a))) ? [address] : []; }
    default: throw new Error(`afford-view-unknown: "${view}"; the afford operator answers ${AFFORD_VIEWS.join(" · ")}`);
  }
}

/** A surface word, checked: an unknown surface throws by name rather than rendering nothing. */
export function surfaceOf(word: string | undefined): AffordSurface {
  const s = (word ?? "").trim() || "cli";
  if ((AFFORD_SURFACES as readonly string[]).includes(s)) return s as AffordSurface;
  throw new Error(`afford-surface-unknown: "${s}"; a carrier skins ${AFFORD_SURFACES.join(" · ")}`);
}
