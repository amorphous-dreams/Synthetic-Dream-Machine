// @heleuma:exempt — internal helper with no semantic boundary worth
// anchoring. The CLI's command grammar lives in bin/lares.ts (which IS
// anchored); this file is a dep-free token-walker beneath it.

/**
 * parse-args — the CLI's one token rule: `lares <door> [words...] [name=value...]`, and the call shape's split (`splitCall`:
 * `lares get title=… aperture=measure`).
 *
 * Stays dep-free on purpose. The CLI's whole grammar lives in this file plus the per-command handlers; no external parser
 * hides dispatch behavior.
 *
 * Conventions on a door line:
 *   bare tokens   → positional[]
 *   name=value    → a param, split at its FIRST `=` (the value may carry more `=`): `true` and `false` land in flags, every
 *                   other value (the empty one too) lands in options, so a handler reads `flags["dry-run"]` and
 *                   `options["note"]` where it always read them. A repeated name joins its values with a space.
 *   face=<N>      → refused by name (`face-refused`) on every door but FACE_DOORS: the worn face reaches by default
 *   --<name>      → refused (`ArgsError`, `dash-flag-refused`): params ride as name=value alone
 *   --            → end of params: every later token lands in positional[] whole, a `k=v` included
 *
 * A call head (`get`, `put`, `delete`, `rename`, `msg`, `watch`, `-`, a `lar:///` address) keeps its params in positional[]
 * as written: the call door splits them itself (`splitCall`). The terminal's own params (TERMINAL_PARAMS) lift out of a call
 * line into flags, since they shape this process and never the carrier.
 */
import { readSessionName } from "@lararium/tw5/breath-grammar";


/**
 * THE GLOBAL PARAMS: the names every door line reads beside its carriers' own takes, each a flag (`json=true`). `json` picks
 * the render (render.ts; `json=false` forces prose); `yes` passes the confirmation gate; `skip-build` rides the fresh-build
 * gate's re-exec; `keyhive-trace` asks for Keyhive's own tracing. `lares help <door>` asks a door's help.
 */
export const GLOBAL_PARAMS: readonly string[] = ["json", "yes", "skip-build", "keyhive-trace"];

/** The global params that shape this process alone: a call line lifts them into flags, and its carrier never reads them. */
export const TERMINAL_PARAMS: readonly string[] = ["json", "skip-build", "keyhive-trace"];

/** The refusal every dash flag answers: params ride as name=value, and the door's help names the ones it takes. */
export const dashBurned = (command: string | null): string =>
  `dash-flag-refused: dash flags refused; params ride as name=value (lares help${command === null || command.startsWith("-") ? "" : ` ${command}`})`;

/** The verb words the call door answers as commands of their own; an address (`lar:///…`) and `-` answer beside them. */
export const CALL_VERBS = ["get", "put", "delete", "rename", "msg", "watch"] as const;

/**
 * AN ADDRESS AS A LINE'S HEAD: `lar:///<t1.t2.t3>` reads here, `lar://<wiki>/<t1.t2.t3>` names the wiki the act runs in, and a realm
 * may lead (`<realm>:lar://<wiki>/…`). The vessel's one fold reads what the address means; this shape only tells a call from a command.
 */
const ADDRESS_HEAD = /^(?:[a-z0-9]+(?:-[a-z0-9]+)*:)?lar:\/\/[^/\s]*\//i;

/** True where a word reads as an address that heads a call. */
export const isAddressWord = (word: string | null | undefined): boolean => typeof word === "string" && ADDRESS_HEAD.test(word);

/** True where a command word heads a call line, whose params the call door splits itself. */
export const isCallWord = (command: string | null): boolean =>
  command !== null && ((CALL_VERBS as readonly string[]).includes(command) || command === "-" || isAddressWord(command));

/** A bare bearing: three dot-joined terms (`engine.record.reads`), each a word or a hyphen-joined compound. */
const BEARING = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*\.[a-z][a-z0-9]*(?:-[a-z0-9]+)*\.[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

/**
 * ROUTING BY BEARING (lar:///ha.ka.ba/lares/api/pono/affordance): `lares <t1.t2.t3> name=value…` calls the act whose
 * carrier title ends in that bearing. The line turns into the address call (`lar:///<t1.t2.t3>`) and the door resolves the
 * carrier, so the bearing reads off the carrier titles alone and this side keeps no list. Any other line passes unchanged.
 */
export function bearingArgv(argv: readonly string[]): readonly string[] {
  const head = argv[0] ?? "";
  return BEARING.test(head) ? [`lar:///${head}`, ...argv.slice(1)] : argv;
}

/**
 * THE WORN FACE REACHES (lar:///ha.ka.ba/memory/rulings/the-worn-face-is-the-default-reach): `lares wear N` turns the face
 * the house wears, and every other door acts as the worn one, reaching another wiki through `realm=`, `wiki=` or a
 * `<realm>:lar://<wiki>/` address. FACE_DOORS names the doors whose `face=` still reads; each other door's `face=` refuses
 * here, before any carrier binds or any vessel answers, so a line never lands silently as the worn face.
 */
export const FACE_DOORS: ReadonlySet<string> = new Set([
  "wear",
  // `found face=N name=P` mints a face, so no worn face can stand for it.
  "found",
  // `vault` acts on one face's custody (its key, its routes, its backup, its cards), a shut face's among them, which no wear
  // reaches; a restore names the index a face lands at.
  "vault",
  // `rite` and `lei` echo the face a vessel-minted record belongs to (a kūkulu half's tessera, a pūlama-signed lei, the keep's
  // one face) back across every lit face in one rite; each leaves as the vessel reads that face off the record itself.
  "rite", "lei",
  // `intent` awaits its keeper co-sign loop's shape decision.
  "intent",
]);

/** The refusal a `face=` answers on a door that takes none: the road to another face runs through `lares wear N`. */
export const faceRefused = (command: string): string =>
  `face-refused: lares ${command} takes no face=: it acts as the worn face; \`lares wear N\` wears face N first, and realm=, wiki= or a <realm>:lar://<wiki>/ address reach another wiki`;

/** A command line the grammar itself refuses (a dash flag, a word after a param); the dispatcher turns it into exit 2. */
export class ArgsError extends Error {
  constructor(message: string) { super(message); this.name = "ArgsError"; }
}

/**
 * THE CALL SHAPE'S ONE TOKEN RULE (comms-ux-enacts fork 8): a token matching `^[a-z][a-z0-9-]*=` names a param, split at its
 * FIRST `=`, so a title or a filter holding `=` stays a value and `with=--x` rides whole. The leading run of every other token
 * names the verb, a skin spelling or an address (`get`, `oracle cast`, `lar:///engine.record.reads`). A word after the first
 * param refuses by name, since nothing past the split reads position. A repeated param joins its values with a space, in the
 * order written, as TiddlyWiki writes a list (`tag-add=a tag-add=b` reads `a b`); the comma-list params (`unset`, `fields`) join with a comma, as their readers split. Everything past this split (routes, `#/takes`
 * binding, value conversion, the sigil parse) runs in the VM.
 */
export const PARAM_TOKEN = /^[a-z][a-z0-9-]*=/;

/** The params whose readers split on commas: a repeat joins with a comma, so each value survives the split. */
const COMMA_LISTS: ReadonlySet<string> = new Set(["unset", "fields"]);

/** One call line split by the token rule: the verb words and the params by name. */
export interface CallLine {
  readonly words:  readonly string[];
  readonly params: Readonly<Record<string, string>>;
}

export function splitCall(tokens: readonly string[]): CallLine {
  const words: string[] = [];
  const params: Record<string, string> = {};
  for (const tok of tokens) {
    if (PARAM_TOKEN.test(tok)) {
      const eq = tok.indexOf("=");
      const key = tok.slice(0, eq);
      const value = tok.slice(eq + 1);
      const held = params[key];
      params[key] = held === undefined || held === "" ? value : value === "" ? held : `${held}${COMMA_LISTS.has(key) ? "," : " "}${value}`;
      continue;
    }
    if (Object.keys(params).length > 0) throw new ArgsError(`${JSON.stringify(tok)} stands after a param: the verb words lead the line, and every later token names a param as name=value`);
    words.push(tok);
  }
  return { words, params };
}

export interface ParsedArgs {
  /** Subcommand name, or null when the user invoked `lares` with no command. */
  readonly command:    string | null;
  /** Positional args after the command (a call line's params among them, as written). */
  readonly positional: readonly string[];
  /** The params a door line names whose value reads as words (`face=2`, `note=`). */
  readonly options:    Readonly<Record<string, string>>;
  /** The params a door line names `true` or `false` (`dry-run=true`), and a call line's terminal params (`json=true`). */
  readonly flags:      Readonly<Record<string, boolean>>;
}

/**
 * A SPIRIT LINE TAKES THE NAME THE SESSION WEARS (lar:///ha.ka.ba/kina/the-wake-refuses-its-own-title): the pet and the bearing come
 * out of it here, ahead of every reader of the line. A `bearing=` beside it that names another stream refuses.
 */
function sessionNamed(args: ParsedArgs): ParsedArgs {
  const named = args.command === "spirit" ? readSessionName(args.positional[1] ?? "") : null;
  if (named === null) return args;
  const { pet, bearing } = named;
  const beside = args.options["bearing"];
  if (beside !== undefined && beside !== bearing) throw new ArgsError(`spirit-bearing-differs: the name says ${bearing} and bearing= says ${beside}; name one: lares spirit ${args.positional[0]} ${pet} bearing=${bearing}`);
  return { ...args, positional: [args.positional[0]!, pet, ...args.positional.slice(2)], options: { ...args.options, bearing } };
}

export function parseArgs(argv: readonly string[]): ParsedArgs {
  const tokens     = argv.slice();
  const command    = tokens.shift() ?? null;
  const positional: string[]                 = [];
  const options:    Record<string, string>   = {};
  const flags:      Record<string, boolean>  = {};
  const call = isCallWord(command);

  const end = tokens.indexOf("--");
  const head = end === -1 ? tokens : tokens.slice(0, end);
  if (command?.startsWith("--") === true || head.some((tok) => tok.startsWith("--"))) throw new ArgsError(dashBurned(command));

  for (const tok of head) {
    if (command !== null && PARAM_TOKEN.test(tok)) {
      const eq = tok.indexOf("=");
      const key = tok.slice(0, eq);
      const value = tok.slice(eq + 1);
      if (key === "face" && !FACE_DOORS.has(command)) throw new ArgsError(faceRefused(command));
      const switched = value === "true" || value === "false";
      if (call && !(switched && TERMINAL_PARAMS.includes(key))) { positional.push(tok); continue; }
      if (switched) { flags[key] = value === "true"; continue; }
      const held = options[key];
      options[key] = held === undefined || held === "" ? value : value === "" ? held : `${held}${COMMA_LISTS.has(key) ? "," : " "}${value}`;
      continue;
    }
    positional.push(tok);
  }
  if (end !== -1) positional.push(...tokens.slice(end + 1));

  return sessionNamed({ command, positional, options, flags });
}
