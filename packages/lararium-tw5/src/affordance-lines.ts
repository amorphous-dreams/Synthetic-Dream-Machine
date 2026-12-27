/**
 * affordance-lines — the pure reading an affordance carrier's slots take before any skin renders them.
 *
 * An affordance carrier (lar:///ha.ka.ba/lares/api/pono/affordance) answers its bare address (`lar:///library.oracle.speaks`)
 * from the title the bag stack seats it at (the bare root, where canon rests it; `carrierOf` in
 * `affordance-read` decides) and keeps a closed slot set, in loop order: `#/head · #/shows · #/takes · #/gate · #/refuses · #/answers · #/skins · #/edges`.
 * Each slot leads with a digest line (`!! takes ~ recipe · asking · fresh`) and carries its lines as `has` lines with key/value
 * params, the `~` tail holding the line's one line:
 *
 *   <<has entity=`arg` name=`asking` params=`takes/words needs/seat ~ the query, named before the throw`>>
 *
 * This module reads those lines and derives what every skin spells by RULE (Loom #/slots): cli `kebab-case=value`, mcp `snake_case`,
 * tw5 a widget attribute, console an object key. A skin line names only the exceptions (`maps/asking:query`). An example and a
 * cure ride as NEUTRAL CALLS (an address and bound args) and each skin renders its own runnable line from one line.
 *
 * WHERE THE RENDER RUNS. The skin templates in the house skin (`tiddlers-lararium/afford-skin-*.tid`) compose the lines; the
 * `afford` filter operator hands them these lines, and each reader (the terminal's help, the seat's tool words) asks its wiki to
 * render them over the live stack. This module holds no words of any affordance: it reads carriers.
 *
 * A CARRIER DESCRIBES; IT NEVER GRANTS (DAM law 1). Nothing here feeds an admission check: the `gate` lines read as testimony.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/affordance
 */
import { byteLength } from "./has-line.js";
import { readSigilAttrs } from "./sigil-attrs.js";

/** The tag every affordance carrier wears (`lar-uris`): the floor's mount reads it too, so the mesh holds it. */
export { AFFORDANCE_TAG } from "@lararium/mesh/lar-uris";

/** The surfaces a carrier may skin. `tw5` names the wiki skin (an action widget); `mcp` names the seat's tool. */
export const AFFORD_SURFACES = ["cli", "mcp", "tw5", "console"] as const;
export type AffordSurface = (typeof AFFORD_SURFACES)[number];

/** The read depths, in the read door's own words: the has-stack line, one slot, the whole. */
export const AFFORD_DEPTHS = ["line", "slot", "whole"] as const;
export type AffordDepth = (typeof AFFORD_DEPTHS)[number];

/** The closed slot set, in loop order (observe · orient · decide · act · hoʻoko), so a paged whole-read stops at a phase edge. */
export const AFFORD_SLOTS = ["#/head", "#/shows", "#/takes", "#/gate", "#/refuses", "#/answers", "#/record", "#/skins", "#/edges"] as const;
export type AffordSlot = (typeof AFFORD_SLOTS)[number];

/** One `has` line: its entity, its name, its key/value params, its bare tokens, and the `~` line. */
export interface HasLine {
  readonly entity: string;
  readonly name: string;
  readonly params: Readonly<Record<string, string>>;
  /** Tokens with no `/` (a bare param reads as a boolean switch: an example's `fresh`). */
  readonly bare: readonly string[];
  readonly role: string;
}

/** A neutral call: an address and its bound args, in authored order; `true` marks a bare switch. */
export interface NeutralCall {
  readonly address: string;
  readonly args: ReadonlyArray<readonly [string, string | true]>;
}

/** One `has` call whose body holds named values alone; `sigil-attrs` reads each one. A value holding its own delimiter matches nothing. */
const HAS_LINE = /<<~?\s*has((?:\s+[\w-]+=(?:```[\s\S]*?```|`[^`]*`))+)\s*>>/g;
const KAHEA_REF = /<<~\s*kahea\s+ahu\s+slot=`([^`]+)`\s+to=`([^`]+)`\s*>>/g;
const KAHEA_URI = /<<~\s*kahea\s+uri=`([^`]+)`\s*>>/g;

/** Where the `[[` at `at` closes: the `]]` that balances it, so a filter with spaces rides whole; else the first `]]`, or -1. */
function closeOf(text: string, at: number): number {
  for (let i = at + 2, depth = 0; i < text.length; i++) {
    if (text[i] === "[") depth++;
    else if (text[i] === "]" && depth-- === 0) { if (text[i + 1] === "]") return i; break; }
  }
  return text.indexOf("]]", at + 2);
}

/** Split a params string into tokens, honouring `[[…]]` around a value with spaces (`asking/[[which road first]]`). */
export function tokenize(text: string): string[] {
  const out: string[] = [];
  let i = 0;
  while (i < text.length) {
    while (i < text.length && /\s/.test(text[i]!)) i++;
    if (i >= text.length) break;
    let token = "";
    while (i < text.length && !/\s/.test(text[i]!)) {
      if (text.startsWith("[[", i)) {
        const end = closeOf(text, i);
        if (end === -1) { token += text.slice(i); i = text.length; break; }
        token += text.slice(i + 2, end);
        i = end + 2;
      } else {
        token += text[i]!;
        i++;
      }
    }
    out.push(token);
  }
  return out;
}

/** Read one line's params: `key/value` tokens, bare tokens, and the line after ` ~ ` (or a leading `~ `). */
export function parseParams(text: string): { params: Record<string, string>; bare: string[]; role: string } {
  const cut = text.startsWith("~ ") ? 0 : text.indexOf(" ~ ");
  const head = cut === -1 ? text : text.slice(0, cut);
  const role = cut === -1 ? "" : text.slice(cut + (cut === 0 ? 2 : 3)).trim();
  const params: Record<string, string> = {};
  const bare: string[] = [];
  for (const token of tokenize(head)) {
    const slash = token.indexOf("/");
    if (slash <= 0) bare.push(token);
    else params[token.slice(0, slash)] = token.slice(slash + 1);
  }
  return { params, bare, role };
}

/** Every `has` line a slot's text carries, in authored order; `entity` narrows to one kind. */
export function parseHasLines(text: string, entity?: string): HasLine[] {
  const lines: HasLine[] = [];
  for (const m of text.matchAll(HAS_LINE)) {
    const said = new Map(readSigilAttrs(m[1]!).map((attr) => [attr.name, attr.value]));
    const kind = said.get("entity"), name = said.get("name");
    if (kind === undefined || name === undefined || (entity !== undefined && kind !== entity)) continue;
    lines.push({ entity: kind, name, ...parseParams(said.get("params") ?? "") });
  }
  return lines;
}

/** The shared-slot references a slot calls by `kahea` (``<<~ kahea uri=`…affordance#/takes/container`>>``, or the
 *  `ahu slot=… to=…` spelling): each a title to read, in authored order. */
export function kaheaTitles(text: string): string[] {
  const refs: Array<[number, string]> = [
    ...[...text.matchAll(KAHEA_REF)].map((m) => [m.index ?? 0, `${m[2]!}${m[1]!}`] as [number, string]),
    ...[...text.matchAll(KAHEA_URI)].map((m) => [m.index ?? 0, m[1]!] as [number, string]),
  ];
  return refs.sort((a, b) => a[0] - b[0]).map(([, t]) => t);
}

const LOULOU_EDGE = /<<~\s*loulou\s+uri=`([^`]+)`[^>]*>>/g;

/** The canon a carrier's `#/edges` slot links (`<<~ loulou uri=`…`>>`), in authored order. */
export function edgesOf(text: string): string[] {
  return [...text.matchAll(LOULOU_EDGE)].map((m) => m[1]!);
}

/** A slot's digest line: its first `!` heading, the marks dropped (`takes ~ recipe · asking`). */
export function digestOf(text: string): string {
  const line = text.split("\n").find((l) => /^!+\s/.test(l));
  return line ? line.replace(/^!+\s*/, "").trim() : "";
}

/** A slot's prose: every line that is no heading, no line and no sigil, paragraphs folded to one line each. */
export function proseOf(text: string): string[] {
  // A head's `! <address> ~ <tagline>` heading reads its tagline as the first paragraph; a digest line (`!!`) reads as none.
  const head = /^!\s+[^~\n]*~\s*(.+)$/m.exec(text.split("\n").find((l) => /^!\s/.test(l)) ?? "");
  const paragraphs = bodyOf(text);
  return head ? [head[1]!.trim(), ...paragraphs] : paragraphs;
}

/**
 * A slot's body: its prose with the head's tagline left out. The tagline restates the carrier's role, so a surface that
 * names the role on its own line (the mcp whole) reads the body and names the role once.
 */
export function bodyOf(text: string): string[] {
  const kept = text.split("\n").filter((l) => !/^!+\s/.test(l) && !/^\s*<<[~^]?\s*\w/.test(l) && !/^```/.test(l));
  const paragraphs: string[] = [];
  let open: string[] = [];
  for (const l of kept) {
    if (l.trim() === "") { if (open.length) paragraphs.push(open.join(" ")); open = []; continue; }
    open.push(l.trim());
  }
  if (open.length) paragraphs.push(open.join(" "));
  return paragraphs;
}

const kebab = (name: string): string => name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").replace(/_/g, "-").toLowerCase();
const snake = (name: string): string => kebab(name).replace(/-/g, "_");

/** The `maps/a:b,c:d` exceptions a skin line names, as a lookup from the neutral name to the skin's own. */
export function skinMaps(skin: HasLine | undefined): Map<string, string> {
  const out = new Map<string, string>();
  for (const pair of (skin?.params["maps"] ?? "").split(",")) {
    const [from, to] = pair.split(":");
    if (from && to) out.set(from.trim(), to.trim());
  }
  return out;
}

/** The args a skin line says its door does not take (`omits/fresh,seed`: a seat's tool holds no hand-only switch). */
export function skinOmits(skin: HasLine | undefined): Set<string> {
  return new Set((skin?.params["omits"] ?? "").split(",").map((s) => s.trim()).filter(Boolean));
}

/** An argument's spelling on one surface: the skin's exception where it names one, the rule otherwise. */
/**
 * A CLI SKIN LINE READING `grammar/call` speaks the call shape (comms-ux-enacts landing 8): its params ride `name=value`, a switch
 * `name=true`, and no position. Every other cli line speaks the same params beside the positional words its seats lead with.
 */
export const callGrammar = (skin?: HasLine): boolean => skin?.params["grammar"] === "call";

export function spellArg(surface: AffordSurface, name: string, skin?: HasLine): string {
  const own = skinMaps(skin).get(name) ?? name;
  switch (surface) {
    case "cli": return kebab(own);
    case "mcp": return snake(own);
    case "tw5": return kebab(own);
    case "console": return own;
  }
}

/** The skin line for one surface among the lines of `#/skins` and its nested slots; absent, the carrier holds no such skin. */
export function skinLine(lines: readonly HasLine[], surface: AffordSurface): HasLine | undefined {
  return lines.find((r) => r.entity === "skin" && r.name === surface);
}

/** Read a neutral call off a cure or example value: `library.oracle.speaks asking/<words>` (the address leads; args follow). */
export function neutralCallOf(value: string, fallbackAddress: string): NeutralCall {
  const tokens = tokenize(value);
  const lead = tokens[0] ?? "";
  const address = /^[a-z0-9-]+\.[a-z0-9-]+\.[a-z0-9-]+$/.test(lead) ? lead : null;
  const rest = address === null ? tokens : tokens.slice(1);
  const args: Array<readonly [string, string | true]> = [];
  for (const token of rest) {
    const slash = token.indexOf("/");
    const value = token.slice(slash + 1);
    args.push(slash <= 0 ? [token, true] : [token.slice(0, slash), value === "true" ? true : value]);
  }
  return { address: address === null ? fallbackAddress : `lar:///${address}`, args };
}

/** An example line as a neutral call: its params are the bound args (the `then/` param names the next read, never an arg). */
export function exampleCall(line: HasLine, address: string): NeutralCall {
  const args: Array<readonly [string, string | true]> = [];
  for (const [k, v] of Object.entries(line.params)) if (k !== "then") args.push([k, v === "true" ? true : v]);
  for (const b of line.bare) args.push([b, true]);
  return { address, args };
}

/**
 * A cli value as a shell word: a `<placeholder>` and a plain word stand bare;
 * anything else rides single-quoted.
 */
const shellWord = (v: string): string =>
  /^<[^\s<>]+>$/.test(v) || /^[A-Za-z0-9_./:,=@+-]+$/.test(v) ? v : `'${v.replace(/'/g, "'\\''")}'`;
/** A caller's own value as a shell word: bare only where every mark reads as itself, so `<b>` never turns into a redirect. */
export const shellValue = (v: string): string => (v.startsWith("<") ? `'${v.replace(/'/g, "'\\''")}'` : shellWord(v));
/** The bytes one shell word may carry into a command on Linux (`MAX_ARG_STRLEN`, its closing NUL left out); a longer word never starts. */
export const SHELL_WORD_MAX = 131071;
/** True where `name=value` runs as one word of a command line. */
export const wordRuns = (name: string, value: string): boolean => byteLength(name) + 1 + byteLength(value) <= SHELL_WORD_MAX;
/** A `name=value` word quotes its value alone (`asking='which road first?'`), so the name stays readable as the key. */
const shellQuote = (v: string): string => {
  const m = /^([a-z][a-z0-9-]*)=([\s\S]*)$/.exec(v);
  return m ? `${m[1]}=${shellWord(m[2]!)}` : shellWord(v);
};

/**
 * A positional arg's seat on the cli: the door reads its word by place, never by flag (`lares ddate
 * [+FORMAT] [day month year]`). An arg line names it with `seat/N` (N from 1); `as/<spelling>` names how the cli writes it
 * in a usage spine and `lead/<prefix>` the characters its word carries glued to it (`+` before a ddate format). Other
 * surfaces spell the arg by name as ever.
 */
export interface Seat { readonly seat: number; readonly as: string; readonly lead: string }

/** The seat an arg line names, or null where it rides a flag. */
export function seatOf(line: HasLine): Seat | null {
  const n = Number(line.params["seat"]);
  return line.entity === "arg" && Number.isInteger(n) && n > 0 ? { seat: n, as: line.params["as"] ?? `<${line.name}>`, lead: line.params["lead"] ?? "" } : null;
}

/** True where an arg line states `kind/switch` (it takes `true` or `false` alone); every other arg takes a value. */
export const switchOf = (line: HasLine): boolean => line.entity === "arg" && line.params["kind"] === "switch";

/** The seats of every positional arg among a slot's lines, by neutral name. */
export function seatsOf(lines: readonly HasLine[]): Map<string, Seat> {
  const out = new Map<string, Seat>();
  for (const line of lines) { const s = seatOf(line); if (s !== null) out.set(line.name, s); }
  return out;
}

/** A value as a literal on the code surfaces: a whole number stands bare, anything else rides as a JSON string. */
const literal = (v: string): string => (/^-?\d+$/.test(v) ? v : JSON.stringify(v));

/**
 * The surfaces a neutral call renders on: every skin's own, and the `sigil` (comms-ux-enacts landing 5), the bracketed call every
 * surface reads alike (``<<~ lares get=`Room 4`>>``). The sigil skins no door and routes no spelling: it renders the call in the
 * house's one value grammar, and `call` reads it back through TiddlyWiki's own macro-call parser in the VM.
 */
export type RenderSurface = AffordSurface | "sigil";

/** TiddlyWiki's own substitution marks (`$(name)$`; the filtered `${ filter }$`), read by the expressions the engine substitutes with. */
const SUBSTITUTES = [/\$\(([^\)\$]+)\)\$/, /\$\{([\S\s]+?)\}\$/] as const;

/** The first string literal whose delimiter a value lacks (`"""…"""`, `"…"`, `'…'`, `[[…]]`), each a plain string to the parser; null where none holds it. */
function stringLiteralOf(value: string): string | null {
  if (!value.includes('"""') && !value.endsWith('"')) return `"""${value}"""`;
  if (!value.includes('"')) return `"${value}"`;
  if (!value.includes("'")) return `'${value}'`;
  if (!value.includes("]]") && !value.endsWith("]")) return `[[${value}]]`;
  return null;
}

/**
 * A door's address as the positional of a nested call: bare where TiddlyWiki reads it as one word (no space, quote, tick, `=`,
 * `:` or `/`), else a string literal, since a positional takes no tick and a colon there reads as a `name:value` param.
 */
export function positionalQuote(value: string): string {
  if (/^[^\s>"'`=:/]+$/.test(value)) return value;
  if (!value.includes('"')) return `"${value}"`;
  return stringLiteralOf(value) ?? `"${value}"`;
}

/**
 * THE TRIPLE-QUOTE SUBSTITUTION LAW. A value rides the house's one spelling, the tick (`` `…` ``; the triple tick where it holds a
 * tick and neither leads nor trails with one). But TiddlyWiki SUBSTITUTES a ticked value where it runs it (a glass button's
 * `$(name)$` and `${ filter }$` turn into their values), so a value holding either mark rides the triple quote (`"""…"""`), a
 * string literal no engine substitutes: a glass button and the CLI then write the same bytes. A value the triple quote cannot
 * hold falls to the next literal whose delimiter it lacks. The seed's `${copula}` mock holds no closing `}$`, so it rides the tick.
 */
export function sigilQuote(value: string): string {
  if (SUBSTITUTES.some((re) => re.test(value))) {
    const quoted = stringLiteralOf(value);
    if (quoted !== null) return quoted;
  }
  if (!value.includes("`")) return `\`${value}\``;
  if (!value.includes("```") && !value.startsWith("`") && !value.endsWith("`")) return `\`\`\`${value}\`\`\``;
  return stringLiteralOf(value) ?? `\`\`\`${value}\`\`\``;
}

/** The value a literal of `sigilQuote`'s reads back as: the first close of its own delimiter ends it, as TiddlyWiki's parser reads. */
export function unquoted(literal: string): string {
  for (const [open, close] of [["```", "```"], ["`", "`"], ['"""', '"""'], ['"', '"'], ["'", "'"], ["[[", "]]"]] as const) {
    if (!literal.startsWith(open)) continue;
    const end = literal.indexOf(close, open.length);
    return end < 0 ? "" : literal.slice(open.length, end);
  }
  return literal;
}

/**
 * ONE KEYSPACE (the sigil-key law): the keys the one act sigil spends on its own fold. `act=` names the word, get, put, delete
 * and rename name the act with their title, and `emote=` narrates; any of them beside a flat `act=` reads as a second act key or
 * a stage direction, never as a param. A carrier arg named by one of them rides the NESTED form (course/sigil-calls-nest):
 * ``<<~ lares act=<<~ lar engine.floor.pins act=`status`>> >>``, the door's params in the inner call's own keyspace, so
 * `renderCall` writes that form wherever an arg collides. `filter` stays free: beside a flat `act=` it rides as a plain arg.
 */
export const SIGIL_RESERVED_KEYS: readonly string[] = Object.freeze(["act", "emote", "get", "put", "delete", "rename"]);

/** The act keys whose value names the title (`<<~ lares get=`Room 4`>>`). */
const TITLED_ACTS: ReadonlySet<string> = new Set(["get", "put", "delete", "rename"]);

/** One neutral call rendered runnable on one surface, given that surface's spelling (`lares oracle cast`, `oracle_cast`, …). */
export function renderCall(surface: RenderSurface, spells: string, call: NeutralCall, skin?: HasLine, seats?: ReadonlyMap<string, Seat>, declared?: ReadonlySet<string>): string {
  switch (surface) {
    case "sigil": {
      // A CALL HOLDS A CALL (course/sigil-calls-nest): where an arg shares a key the sigil spends (`SIGIL_RESERVED_KEYS`), or
      // rides undeclared by the carrier's `#/takes` (`declared`, where the caller knows them), the door's call rides INSIDE
      // `act=`: ``<<~ lares act=<<~ lar <door> …>> >>``, its params in their own keyspace. The door names the bare address
      // where the call carries one, else the word.
      if (call.args.some(([k]) => SIGIL_RESERVED_KEYS.includes(k) || (declared !== undefined && !declared.has(k)))) {
        const door = bareAddressOf(call.address) ?? bareAddressOf(spells.trim()) ?? (spells.trim() || call.address);
        const inner = call.args.map(([k, v]) => (v === true ? ` ${k}` : ` ${k}=${sigilQuote(v)}`)).join("");
        return `<<~ lares act=<<~ lar ${positionalQuote(door)}${inner}>> >>`;
      }
      // THE ONE CALL AS A SIGIL rides the one act sigil, `~lares` (comms-ux 12): get, put, delete and rename carry their title as
      // the act key's value; a get with a filter and no title rides `filter=`; every other word (a spelling, an address) rides
      // `act=`. Each other param keeps its neutral name in the house's value grammar; a bare switch rides as a bare word.
      const word = spells.trim() || call.address;
      const titled = TITLED_ACTS.has(word) ? call.args.find(([k, v]) => k === "title" && v !== true && v !== "") : undefined;
      const filtered = word === "get" && titled === undefined ? call.args.find(([k, v]) => k === "filter" && v !== true && v !== "") : undefined;
      const lead = titled ?? filtered;
      const head = titled !== undefined ? `${word}=${sigilQuote(String(titled[1]))}` : filtered !== undefined ? `filter=${sigilQuote(String(filtered[1]))}` : `act=${sigilQuote(word)}`;
      const args = call.args.filter((a) => a !== lead).map(([k, v]) => (v === true ? ` ${k}` : ` ${k}=${sigilQuote(v)}`)).join("");
      return `<<~ lares ${head}${args}>>`;
    }
    case "cli": {
      if (callGrammar(skin)) return [spells, ...call.args.map(([k, v]) => shellQuote(`${spellArg(surface, k, skin)}=${v === true ? "true" : v}`))].join(" ");
      const seated = call.args
        .filter(([k]) => seats?.has(k))
        .sort((a, b) => seats!.get(a[0])!.seat - seats!.get(b[0])!.seat)
        .map(([k, v]) => shellQuote(`${seats!.get(k)!.lead}${v === true ? "" : v}`));
      const params = call.args.filter(([k]) => !seats?.has(k)).map(([k, v]) => shellQuote(`${spellArg(surface, k, skin)}=${v === true ? "true" : v}`));
      return [spells, ...seated, ...params].join(" ");
    }
    case "mcp": {
      const named = call.args.map(([k, v]) => [spellArg(surface, k, skin), v] as const);
      return `${spells}(${named.map(([k, v]) => `${k}=${v === true ? "True" : literal(v)}`).join(", ")})`;
    }
    case "tw5": {
      const named = call.args.map(([k, v]) => [spellArg(surface, k, skin), v] as const);
      return `<$${spells}${named.map(([k, v]) => ` ${k}${v === true ? `="yes"` : `=${JSON.stringify(v)}`}`).join("")}/>`;
    }
    case "console": {
      const named = call.args.map(([k, v]) => [spellArg(surface, k, skin), v] as const);
      // THE ONE CALL (landing 4): the console spelling where the carrier skins one (a verb word, `get`), the bare address otherwise.
      const word = spells.trim() || call.address.replace(/^lar:\/\/\//, "");
      return `$tw.lares.call(${JSON.stringify(word)}, {${named.map(([k, v]) => `${JSON.stringify(k)}: ${v === true ? "true" : literal(v)}`).join(", ")}})`;
    }
  }
}

/** The members a `needs/<kind>:a,b,c` param names, or null where the arg names no such group. */
const groupOf = (line: HasLine, kind: "one-of" | "all-of"): string[] | null => {
  const needs = line.params["needs"] ?? "";
  return needs.startsWith(`${kind}:`) ? needs.slice(kind.length + 1).split(",").map((s) => s.trim()).filter(Boolean) : null;
};
/** One side of a `needs/one-of:a,b` choice: exactly one member rides. */
const oneOf = (line: HasLine): string[] | null => groupOf(line, "one-of");
/** One member of a `needs/all-of:a,b,c` group: the members ride together or not at all (ddate's day, month and year). */
const allOf = (line: HasLine): string[] | null => groupOf(line, "all-of");

/**
 * The usage spine on one surface, derived from `#/takes` (the cli spine reads `usage: <spells> …`; positionals lead it).
 * `needs/required` or `needs/always` stands bare; `needs/one-of:a,b` reads `(a | b)`; `needs/all-of:a,b,c` reads one
 * bracket `[a b c]` (the members ride together or not at all); any other arg rides `[a]`.
 */
export function usageOf(surface: AffordSurface, spells: string, takes: readonly HasLine[], skin?: HasLine): string {
  const parts: string[] = [];
  const grouped = new Set<string>();
  const called = surface === "cli" && callGrammar(skin);
  const seated = surface === "cli" && !called ? takes.filter((r) => seatOf(r) !== null).sort((a, b) => seatOf(a)!.seat - seatOf(b)!.seat) : [];
  const ordered = [...seated, ...takes.filter((r) => !seated.includes(r))];
  for (const line of ordered) {
    if (line.entity !== "arg" || grouped.has(line.name)) continue;
    const spell = (r: HasLine): string => {
      const own = surface === "cli" && !called ? seatOf(r) : null;
      if (own !== null) return own.as;
      const flag = spellArg(surface, r.name, skin);
      // THE LINE STATES ITS KIND: a switch spells `<true>` on the cli and stands bare elsewhere; a value spells its `takes/` shape.
      if (switchOf(r)) return surface === "cli" ? `${flag}=<true>` : flag;
      return `${flag}=<${r.params["takes"] ?? "value"}>`;
    };
    const choice = oneOf(line);
    if (choice !== null) {
      const members = takes.filter((r) => r.entity === "arg" && choice.includes(r.name));
      for (const m of members) grouped.add(m.name);
      parts.push(`(${members.map(spell).join(" | ")})`);
      continue;
    }
    // A group that rides together or not at all reads as ONE optional bracket, its members in spine order (seat order on the cli).
    const together = allOf(line);
    if (together !== null) {
      const members = ordered.filter((r) => r.entity === "arg" && together.includes(r.name));
      for (const m of members) grouped.add(m.name);
      parts.push(`[${members.map(spell).join(surface === "cli" ? " " : ", ")}]`);
      continue;
    }
    parts.push(line.params["needs"] === "required" || line.params["needs"] === "always" ? spell(line) : `[${spell(line)}]`);
  }
  return surface === "cli" ? `usage: ${[spells, ...parts].join(" ")}` : `${spells}(${parts.join(", ")})`;
}

/** The carrier's address spelled in the herm's realm, which carries the released canon on every vessel. */
const inHerm = (address: string): string => address.replace(/^lar:\/\/\//, "herm:lar:///");

/** The read that opens the next depth on one surface: the read door's own words, never a new unfold verb. */
export function unfoldRead(surface: AffordSurface, address: string, slot?: string): string {
  const title = slot ? `${address}${slot}` : address;
  switch (surface) {
    case "cli": return `lares get title=${inHerm(title)}${slot ? " aperture=arc" : " aperture=measure"}`;
    case "mcp": return `get(title=${JSON.stringify(inHerm(address))}, aperture=${slot ? `"arc", slot=${JSON.stringify(slot)}` : `"measure"`})`;
    case "tw5": return `[[${title}]]`;
    case "console": return slot ? `$tw.lares.afford.slot(${JSON.stringify(address.replace(/^lar:\/\/\//, ""))}, ${JSON.stringify(slot)})` : `$tw.lares.afford.whole(${JSON.stringify(address.replace(/^lar:\/\/\//, ""))})`;
  }
}

/** The bare address an affordance title carries (`lar:///library.oracle.speaks` → `library.oracle.speaks`), or null where it holds none. */
export function bareAddressOf(title: string): string | null {
  const m = /^lar:\/\/\/([a-z0-9-]+\.[a-z0-9-]+\.[a-z0-9-]+)$/.exec(title);
  return m ? m[1]! : null;
}

/** The address a carrier's title carries: the bare root itself (`lar:///library.oracle.speaks`, where canon rests every carrier). Null for any other title. */
export function addressOfTitle(title: string): string | null {
  const m = /^lar:\/\/\/([a-z0-9-]+\.[a-z0-9-]+\.[a-z0-9-]+)$/.exec(title);
  return m ? `lar:///${m[1]!}` : null;
}

/** A wildcard over addresses (t2/t3 only: `oracle.*`, `custody.hand.*`); a t1 wildcard refuses by name (DAM law 2). */
export function addressMatcher(pattern: string): (address: string) => boolean {
  const bare = pattern.replace(/^lar:\/\/\//, "");
  const terms = bare.split(".");
  if (terms[0] === "*" || terms[0] === "") throw new Error(`afford-wildcard-heading: "${pattern}" wildcards the heading; a filter names t1 and wildcards t2 or t3 alone`);
  return (address: string): boolean => {
    const have = address.replace(/^lar:\/\/\//, "").split(".");
    for (let i = 0; i < terms.length; i++) {
      if (terms[i] === "*") return i === terms.length - 1 || have[i] !== undefined;
      if (have[i] !== terms[i]) return false;
    }
    return have.length === terms.length;
  };
}
