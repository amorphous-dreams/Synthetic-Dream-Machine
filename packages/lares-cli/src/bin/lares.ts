#!/usr/bin/env node
/**
 * `lares` — operator CLI entry point.
 *
 * Dispatches subcommands. Adding a new command means: add a handler under
 * src/commands/, add an entry to COMMANDS below, and (if the command needs help
 * text) add a description.
 *
 * Architecture notes:
 *   - The CLI dispatches and nothing more. Every command's logic lives in a
 *     library function (typically in @lararium/node), so the same operations
 *     can also run from inside the TW5 vm via the verb-tiddler protocol.
 *   - No HTTP/RPC surface here. CLI ↔ live-node coordination rides a
 *     capability-bearing verb-summons over the daemon's Unix socket, whose
 *     outcome lands as a durable CRDT receipt — web2-free.
 *   - One surface, two actors (operator-peer #actor-parity): the same commands
 *     serve a HUMAN at a TTY and an AI AGENT acting programmatically. Output
 *     renders by audience — prose on a TTY, a deterministic structured payload
 *     under `json=true` / off-TTY (see ../render.ts). Authority rides WITH the
 *     intent (capability-bearing verb-summons), never a session or login.
 */

import { PROMPT_STOPPED_EXIT, PromptStopped } from "../prompt-secret.js";
import { speakFacesFromShelf } from "@lararium/node/door";
import { fileURLToPath } from "node:url";
import { realpathSync }  from "node:fs";
import { stdout }         from "node:process";
import { bindLine } from "../line-bind.js";
import { parseArgs, ArgsError, GLOBAL_PARAMS, bearingArgv, isCallWord, type ParsedArgs } from "../parse-args.js";
import { bridge, commandScope, crashReading, houseRootUnnamed, shimHelpLines, HOUSE_ABSENT_EXIT } from "../host-bridge.js";
import { releaseRelays } from "../vessel-dial.js";
import { reportStanding } from "../standing-report.js";
import { KeywordUsage, isKeywordLine, readKeywords, type KeywordLine } from "../keywords.js";
// THE DOORS' VERB TABLES: each entry below carries its door's own table as `verbs`.
import {
  FLOOR_VERBS, MEMPALACE_OWN_VERBS, SPIRIT_VERBS, BAG_VERBS, CABAL_VERBS, CIRCLE_VERBS,
  EDGE_VERBS, FLEET_VERBS, HANDLE_VERBS, HERM_VERBS, HOOKS_VERBS, HOST_VERBS,
  INTENT_VERBS, INTENT_RELAY_VERBS, LEI_VERBS, LIBRARY_VERBS,
  MCP_VERBS, MEME_VERBS, NEXUS_VERBS, CAST_DOOR_VERBS, PERSONA_VERBS, KAPAE_VERBS,
  TRUST_VERBS, REALM_VERBS, RITE_VERBS, SENSE_VERBS, SENSORIUM_VERBS, SHORE_ACTS,
  SURFACE_VERBS, TUNNEL_VERBS, VAULT_VERBS, VESSEL_SUBS, WALK_VERBS, WIKI_VERBS,
} from "../door-verbs.js";
import { BARE_ADDRESS, POOL_COMMITS, seatHostDoor, statusHostDoor, surfaceCommitHostDoor } from "../host-doors.js";
import { HOUSE_ANSWERS, houseAnswersHostDoor } from "../commands/house-answers.js";
import { flattenVerbs, verbDepth, type VerbTable } from "../verb-table.js";
import { bearingAddress, renderCommandHelp, renderActsIndex } from "../command-help.js";
import { emit, exitFor } from "../render.js";
import { freshBuildGate, needsFreshBuild } from "../build-freshness.js";
import { VERB_SURFACE, projectOntoSurface } from "@lararium/tw5/verb-surface";
import { exitAfterStreams, guardClosedStreams } from "../closed-stream.js";

type Handler = (args: ParsedArgs) => Promise<number>;

export interface Command {
  readonly name:        string;
  /** The one-line spelling the top-level list prints (aim <= 72 chars); absent, the summary stands there. The long
   *  `summary` rides the verb's own help (`lares help <door>`), so no fact leaves the CLI when the list shortens. */
  readonly brief?:      string | undefined;
  readonly summary:     string;
  readonly handler:     Handler;
  /**
   * The sub-verbs this door answers: the table its own dispatcher reads, a tree where a sub-verb names its own (`meme offer`).
   * `null` declares the door takes arguments, never sub-verbs (`lares wear 2`): every entry says which, so no door escapes. `tests/laws/harness.ts#verbTables` reads every law's
   * door tables from here.
   */
  readonly verbs:       VerbTable | null;
  /**
   * An argument that may stand BEFORE the verb, named by what it holds (`sense` takes `<sensorium>`: `lares sense memory pour
   * all=true`). The dispatcher resolves it against live state; a reader of the table reads a word outside it as this argument
   * only where the next word is a verb the table answers.
   */
  readonly leads?:      string;
  /**
   * A verb of this command that hands the line to a program with its own grammar (`mempalace <verb>`
   * passes through to the vendored CLI). The vendored parser refuses its own unknowns, so the gate stands
   * aside for exactly the verbs this names.
   */
  readonly passesThrough?: (args: ParsedArgs) => boolean;
  /**
   * Which projections MAY expose this command — named from the SHARED `VERB_SURFACE` vocabulary the daemon
   * verb-plane also reads, so the two tables can never drift apart on what a surface is CALLED.
   *
   * The tables stay separate on purpose: a CLI command runs in-process at a terminal, a daemon verb routes
   * through the VM into a vessel, and collapsing them would conflate two planes. Only the VOCABULARY unifies.
   *
   * Absent → `[VERB_SURFACE.cli]`, and that default carries a rule rather than a convenience: nothing
   * reaches an AGENT surface until a hand declares it. Growing the agent face stays a deliberate act per verb.
   */
  readonly surfaces?:   readonly string[];
  /**
   * TRUE when running this command HOLDS A KEY — it mints, signs, seals, or stakes. Carries the SAME
   * meaning as `VerbSpec.signs` on the daemon plane, deliberately worded once and referenced here.
   *
   * An agent surface may render such a command and compose its arguments; it MUST NEVER execute one. The
   * signing hand stays the human's, which is why `lares surface executable=true` drops these even from a
   * surface that declared them.
   */
  readonly signs?:      boolean;
  /**
   * Where only SOME of a signing command's sub-verbs hold a key: those sub-verbs, by name. The command still carries
   * `signs` (an agent surface drops it whole); the top-level list names these beside the entry's brief so the mark never
   * vows more than the doors do.
   */
  readonly signsOnly?:  readonly string[];
}

/** The params every door line reads beside its carriers' own (`../parse-args.ts`), each a flag. */
export { GLOBAL_PARAMS };

/**
 * The environment name that asks for Keyhive's trace (`@lararium/keyhive`, `KEYHIVE_TRACE_ENV`; the CLI
 * holds no dependency on that package, so `tests/keyhive-trace-flag.test.ts` welds the two spellings).
 */
export const KEYHIVE_TRACE_ENV = "LAR_KEYHIVE_TRACE";

/**
 * KEYHIVE'S TRACE STAYS OFF UNLESS A PERSON ASKS BY NAME. Keyhive's tracing prints every step of its own
 * work (document ids, digests) and buries the answer a person asked for, so no process turns it on by
 * default. `keyhive-trace=true` asks: it sets the toggle in THIS process's environment before any command
 * runs, so an act in this process traces, and a vessel this command stands inherits the ask. The
 * environment toggle alone asks the same, for a daemon a person starts another way.
 */
export function askKeyhiveTrace(flags: Readonly<Record<string, unknown>>, env: Record<string, string | undefined> = process.env): boolean {
  if (flags["keyhive-trace"] !== true) return false;
  env[KEYHIVE_TRACE_ENV] = "1";
  return true;
}

/** What a projection hands back — the shape any surface renders from. */
export interface SurfaceEntry {
  readonly name:      string;
  readonly summary:   string;
  readonly signs:     boolean;
  /** The door's sub-verb table, or null where the door takes arguments; another face reads the doors from here. */
  readonly verbs:     VerbTable | null;
}

/**
 * PROJECT the command table onto one surface.
 *
 * One table, many faces. A surface that kept its own catalogue would drift from the plane it claims to
 * expose, and that drift never announces itself — it shows up as a verb an agent can reach and a human
 * cannot, or the reverse. So the declaration lives beside the handler, once.
 */
export function projectCommands(surface: string, executableOnly = false): readonly SurfaceEntry[] {
  return projectOntoSurface(COMMANDS, (c) => c, surface, executableOnly)
    .map((c) => ({ name: c.name, summary: c.summary, signs: c.signs === true, verbs: c.verbs }));
}

/** The one call door every call verb, and a bare address, runs through. */
const callDoor: Handler = async (a) => (await import("../commands/call.js")).cmdCall(a);
/** A door whose card runs in the house: the whole line crosses as one call, bound there, so no bind asks ahead of it. */
const cardDoor: Handler = async (a) => (await import("../commands/call.js")).cmdCard(a);

export const COMMANDS: readonly Command[] = [
  { name: "intent", summary: "", handler: async (a) => (await import("../commands/intent.js")).cmdIntent(a), verbs: INTENT_VERBS, signs: true },
  { name: "trust", summary: "", handler: async (a) => (await import("../commands/promote.js")).cmdPromote(a), verbs: TRUST_VERBS, signs: true },
  { name: "kapae", summary: "", handler: async (a) => (await import("../commands/kapae.js")).cmdKapae(a), verbs: KAPAE_VERBS, signs: true },
  { name: "lei", summary: "", handler: async (a) => (await import("../commands/lei.js")).cmdLei(a), verbs: LEI_VERBS, signs: true, signsOnly: ["kui", "unstring", "restring"] },
  { name: "rite", summary: "", handler: async (a) => (await import("../commands/rite.js")).cmdRite(a), verbs: RITE_VERBS },
  { name: "intent-relay", summary: "", handler: async (a) => (await import("../commands/intent-relay.js")).cmdIntentRelay(a), verbs: INTENT_RELAY_VERBS, signs: true },
  // THE FOUNDING STANDS AT THE ROOT: one spelling at the shim (`lares found`) and at the keeper's exec inside it.
  { name: "found",         summary: "", handler: async (a) => (await import("../commands/found.js")).cmdFound(a), verbs: null, signs: true /* mints the vessel key, every face and persona root under the one human route */ },
  { name: "vessel",        summary: "", handler: async (a) => (await import("../commands/vessel.js")).cmdVessel(a), verbs: VESSEL_SUBS, signs: true /* lay writes founding material; rotate moves the place key */ },
  { name: "herm", summary: "", handler: async (a) => (await import("../commands/herm.js")).cmdHerm(a), verbs: HERM_VERBS },
  { name: "floor", summary: "", handler: async (a) => (await import("../commands/work-floor.js")).cmdWorkFloor(a), verbs: FLOOR_VERBS, passesThrough: (a) => a.positional[0] === "run" },
  { name: "host",          summary: "", handler: async (a) => (await import("../commands/host-cmd.js")).cmdHost(a), verbs: HOST_VERBS, signs: true },
  { name: "walk",          summary: "", handler: async (a) => (await import("../commands/walk-cmd.js")).cmdWalk(a), verbs: WALK_VERBS },
  { name: "ingest",        summary: "", handler: async (a) => (await import("../commands/ingest.js")).cmdIngest(a), verbs: null },
  { name: "shore",         summary: "", handler: async (a) => (await import("../commands/shore.js")).cmdShore(a), verbs: SHORE_ACTS },
  { name: "surface",       summary: "", handler: async (a) => (await import("../commands/surface.js")).cmdSurface(a), verbs: SURFACE_VERBS },
  { name: "meme", summary: "", handler: async (a) => (await import("../commands/meme.js")).cmdMeme(a), verbs: MEME_VERBS },
  { name: "bag",           summary: "", handler: async (a) => (await import("../commands/bag.js")).cmdBag(a), verbs: BAG_VERBS },
  { name: "events",        summary: "", handler: cardDoor, verbs: null },
  { name: "realm",         summary: "", handler: async (a) => (await import("../commands/realm.js")).cmdRealm(a), verbs: REALM_VERBS },
  { name: "wiki",          summary: "", handler: async (a) => (await import("../commands/wiki.js")).cmdWiki(a), verbs: WIKI_VERBS },
  { name: "oracle",        summary: "", handler: async (a) => (await import("../commands/oracle-cmd.js")).cmdOracle(a), verbs: CAST_DOOR_VERBS },
  // THE CALL SHAPE (comms-ux-enacts landing 8): each verb word takes `name=value` params alone, read by one token rule and bound in
  // the VM against the carrier's live `#/takes`; no flag table and no sub-verb (an address and `lares -` answer beside them). A verb
  // one carrier skins draws its words from the pack; `get` skins two (by title, by filter), and the pack gathers both under its door.
  { name: "get", summary: "", handler: callDoor, verbs: null },
  { name: "put", summary: "", handler: callDoor, verbs: null },
  { name: "delete", summary: "", handler: callDoor, verbs: null },
  { name: "rename", summary: "", handler: callDoor, verbs: null },
  { name: "msg", summary: "", handler: callDoor, verbs: null },
  // THE LONG LINE (landing 16): `watch` holds its calls in a loop, one has line per change (`commands/watch-line.ts`).
  { name: "watch", summary: "", handler: callDoor, verbs: null },
  { name: "repo",          summary: "", handler: async (a) => (await import("../commands/tunnel-door.js")).cmdRepo(a), verbs: TUNNEL_VERBS },
  { name: "home",          summary: "", handler: async (a) => (await import("../commands/tunnel-door.js")).cmdHome(a), verbs: TUNNEL_VERBS },
  { name: "sense",         summary: "", handler: async (a) => (await import("../commands/sense.js")).cmdSense(a), verbs: SENSE_VERBS, leads: "<sensorium>" },
  { name: "flow",          summary: "", handler: async (a) => (await import("../commands/flow-run.js")).cmdFlowRun(a), verbs: null },
  { name: "ddate",         summary: "", handler: async (a) => (await import("../commands/ddate-cmd.js")).cmdDdate(a), verbs: null },
  { name: "mempalace",     summary: "", handler: async (a) => (await import("../commands/mempalace.js")).cmdMempalace(a), passesThrough: (a) => a.positional[0] !== undefined && !(MEMPALACE_OWN_VERBS as readonly string[]).includes(a.positional[0]), verbs: MEMPALACE_OWN_VERBS },
  { name: "spirit",        summary: "", handler: async (a) => (await import("../commands/spirit.js")).cmdSpirit(a), verbs: SPIRIT_VERBS },
  { name: "hooks",         summary: "", handler: async (a) => (await import("../commands/hooks.js")).cmdHooks(a), verbs: HOOKS_VERBS },
  { name: "mcp",           summary: "", handler: async (a) => (await import("../commands/mcp.js")).cmdMcp(a), verbs: MCP_VERBS, passesThrough: () => true },
  { name: "sensorium",     summary: "", handler: async (a) => (await import("../commands/sensorium.js")).cmdSensorium(a), verbs: SENSORIUM_VERBS },
  { name: "vault",         summary: "", handler: async (a) => (await import("../commands/vault.js")).cmdVault(a), verbs: VAULT_VERBS, signs: true /* holds and rotates persona key material */ },
  { name: "wear",          summary: "", handler: async (a) => (await import("../commands/wear.js")).cmdWear(a), verbs: null },
  { name: "library",       summary: "", handler: async (a) => (await import("../commands/library.js")).cmdLibrary(a), verbs: LIBRARY_VERBS },
  { name: "persona",       summary: "", handler: async (a) => (await import("../commands/persona.js")).cmdPersona(a), verbs: PERSONA_VERBS, signs: true /* mints persona roots */ },
  { name: "circle",        summary: "", handler: async (a) => (await import("../commands/circle.js")).cmdCircle(a), verbs: CIRCLE_VERBS },
  { name: "cabal",         summary: "", handler: async (a) => (await import("../commands/cabal.js")).cmdCabal(a), verbs: CABAL_VERBS, signs: true /* a vouch STAKES the voucher's own standing */ },
  { name: "edge",          summary: "", handler: async (a) => (await import("../commands/edge.js")).cmdEdge(a), verbs: EDGE_VERBS, signs: true /* a kapae act signs over a relationship */ },
  { name: "nexus",         summary: "", handler: async (a) => (await import("../commands/nexus.js")).cmdNexus(a), verbs: NEXUS_VERBS, signs: true /* quorum-signs admits, kapae and charter acts */ },
  { name: "fleet",         summary: "", handler: async (a) => (await import("../commands/fleet.js")).cmdFleet(a), verbs: FLEET_VERBS, signs: true /* signs a device edge, certificates, grants and the answer */ },
  { name: "handle",        summary: "", handler: async (a) => (await import("../commands/handle.js")).cmdHandle(a), verbs: HANDLE_VERBS, signs: true /* mints + signs a HandleCard */ },
];

/**
 * Every top-level `lares` command name — the source the isomorphism fixture (cli-verbs.json) mirrors
 * and YIN's three-way parity test reads (CLI command-table ↔ MCP tool-set ↔ VERB_SEATS). Kept in sync
 * with COMMANDS by derivation, so a new verb here surfaces in the fixture the moment it regenerates.
 */
export const COMMAND_NAMES: readonly string[] = COMMANDS.map((c) => c.name);

/**
 * The global help IS the surface projection — a face reading the one table, never a second catalogue.
 *
 * `lares help surface=<name>` reads another face's projection; `executable=true` drops the key-holding acts
 * an agent surface may compose and must never run; `json=true` emits the shape another face consumes. Folding
 * these here rather than into a verb of their own keeps the CLI from spending a command on describing
 * commands.
 */
async function printHelp(surface: string = VERB_SURFACE.cli, executableOnly = false): Promise<void> {
  const shown = projectCommands(surface, executableOnly);
  // An entry whose key rests on SOME sub-verbs alone names them beside its brief, so the ✍ mark never vows more than the doors do.
  // A brief that already lists the verbs (a packed door names them where its roles overrun the line) marks each signing
  // verb in place, so the one line still fits; any other brief names them after it.
  const brief = (name: string, summary: string): string => {
    const entry = COMMANDS.find((c) => c.name === name);
    // A DOOR'S ONE LINE IS ITS VERB TABLE: the verbs the entry answers (behaviour, never a copy of a carrier's words).
    const table = entry?.verbs ? (flattenVerbs(name, entry.verbs).find((t) => t.door === name)?.verbs ?? []).filter((v) => v !== "help") : [];
    const text = entry?.brief ?? (table.length > 0 ? table.join(" · ") : summary);
    const only = entry?.signsOnly;
    if (!only) return text;
    const verbs = text.split(" · ");
    if (only.every((v) => verbs.includes(v))) return verbs.map((v) => (only.includes(v) ? `✍ ${v}` : v)).join(" · ");
    return `${text} (✍ ${only.join(", ")} alone)`;
  };
  // THE FIRST RUNG OF PROGRESSIVE DISPLAY: one line per door, its carrier's one line beside it; depth unfolds per door
  // (`lares help <door>`, a slot, the whole), so the list caps no terminal width (the role law caps each line at its carrier).
  console.log("lares — operator CLI for the Lares lararium stack");
  console.log("Usage:  lares <command> [args...] [name=value...]    (lares help <command>: examples, then the full account)\n");
  if (surface !== VERB_SURFACE.cli || executableOnly) {
    console.log(`Surface: ${surface}${executableOnly ? " (executable — key-holding acts withheld)" : ""}`);
  }
  if (shown.length === 0) {
    console.log(`\nNo verbs project onto "${surface}" — a surface exposes what asked to be exposed.\n`);
    return;
  }
  // THE ACTS COME FROM THE API SURFACE: every carrier wearing lar:///ha.ka.ba/lares/api, faceted by the compass the API root
  // renders. The terminal's own surface reads them here; another face's projection lists the doors it exposes alone.
  if (surface === VERB_SURFACE.cli && !executableOnly) {
    console.log("Acts (the herm renders each carrier: lares help <bearing> reads one card; lares <bearing> name=value… runs it):");
    await renderActsIndex();
    console.log("");
  }
  const groups: [string, string][] = [["host", "Lifecycle and door verbs (host)"], ["vessel", "Lifecycle and door verbs (vessel, answers from the house)"], ["mixed", "Lifecycle and door verbs (mixed, some of each)"]];
  // A blank parts two groups; the footer follows the last one.
  const listed = groups.map(([scope, title]) => [title, shown.filter((c) => commandScope(c.name) === scope)] as const).filter(([, entries]) => entries.length > 0);
  listed.forEach(([title, entries], at) => {
    console.log(`${title}:`);
    for (const c of entries) console.log(`  ${c.signs ? "✍ " : "  "}${c.name.padEnd(13)} ${brief(c.name, c.summary)}`);
    if (at < listed.length - 1) console.log("");
  });
  // The house and the path spelling share one footer line.
  console.log("  The house: LAR_ROOT's, else ~/.lares/lares-surface.env's; a path crosses as /lar/<class>.");
  if (shown.some((c) => c.signs)) {
    console.log("  ✍ = holds a key. An agent surface may compose these and MUST NOT execute them.");
  }
  // The usage line already names `lares help <command>`; the TTY rule rides the params' own header, one line spared.
  console.log("Global params (prose on a TTY, JSON off-TTY or under json=true); every param rides as name=value:");
  console.log(`  ${"json=true".padEnd(19)} Emit a deterministic JSON result (ok|error + requestId); status reads need it.`);
  console.log(`  ${"json=false".padEnd(19)} Force human prose even when stdout is not a TTY.`);
  console.log(`  ${"yes=true".padEnd(19)} Skip confirmation prompts (required for non-interactive runs).`);
  console.log(`  ${"keyhive-trace=true".padEnd(19)} Print Keyhive's DEBUG/TRACE lines (${KEYHIVE_TRACE_ENV}=1 too).`);
}

/** The door table as the keyword reader takes it: each door's name. */
const KEYWORD_DOORS = { names: COMMANDS.map((c) => c.name) };

/**
 * ONE DOOR, KEYWORD PARAMS (the keyword head, `../keywords.ts`): a keyword line, whose first token names a keyword
 * (`lares rite=kukulu mu=_0`, `lares get=<title> aperture=arc`), reads to the line it runs: a call through the call door in
 * the call shape (`get title=…`), or a door the command table runs by position with its dials folded into its own params. The
 * set panel's own keywords (stance · mode · mood · note) echo on stderr as the set line the call rode. A keyword line the reader refuses answers its teaching
 * refusal and exits 2. Null where the line names no keyword.
 */
export function keywordArgv(argv: readonly string[]): { readonly line: KeywordLine; readonly argv: readonly string[] } | { readonly refused: string } | null {
  if (!isKeywordLine(argv)) return null;
  let line: KeywordLine;
  try { line = readKeywords(argv, KEYWORD_DOORS); }
  catch (err) { if (err instanceof KeywordUsage) return { refused: err.message }; throw err; }
  if (line.kind === "call") return { line, argv: [line.verb, ...Object.entries(line.params).map(([k, v]) => `${k}=${v}`)] };
  if (line.kind === "door") return { line, argv: line.argv };
  return { line, argv: [BARE_ADDRESS, ...Object.entries(line.params).map(([k, v]) => `${k}=${v}`)] };
}

/**
 * THE BARE DOOR (`commands/bare.ts`): bare `lares` reads `lares mu=00 aperture=beat`, the terminal spelling of
 * lar:///lares.lararium.status. It runs here, at the terminal, whether or not the house answers: a dark house reads as a
 * report. Its views run other doors through this dispatcher; `aperture=theme` adds the full door list `lares help` prints.
 */
async function bareDoor(params: Readonly<Record<string, string>>, args?: ParsedArgs): Promise<number> {
  const { cmdBare, liveReaders } = await import("../commands/bare.js");
  return await cmdBare(params, liveReaders((argv) => dispatch(argv)), COMMAND_NAMES, async () => { await printHelp(); return 0; }, args);
}

// STATUS, ONE CALL ROAD: a call reaching the status address (`lares -` with <<~ lares>>, a sigil's act=) runs the bare door at
// the terminal, as the bare line does; the bare line keeps its own road, which answers while the house stands dark.
seatHostDoor(BARE_ADDRESS, statusHostDoor(bareDoor));
// THE POOL COMMIT, ONE CALL ROAD: the address runs `lares surface commit` through this dispatcher.
seatHostDoor(POOL_COMMITS, surfaceCommitHostDoor((argv) => dispatch(argv)));
// THE CONTACT WALK, ONE CALL ROAD: the address walks each door once as a child of this CLI (lar:///engine.house.answers).
seatHostDoor(HOUSE_ANSWERS, houseAnswersHostDoor());

/** The set line a keyword call rode, echoed on stderr where it names any of the panel's own keywords. */
function echoSet(line: KeywordLine): void {
  const keys = Object.entries(line.set);
  if (keys.length > 0) console.error(`<<~ set ${keys.map(([k, v]) => `${k}=\`${v}\``).join(" ")}>>`);
  if (line.kind === "door") for (const note of line.notes) console.error(`lares: ${note}`);
}

/**
 * `lares help <door> [<verb>…]`: the herm renders every carrier whose cli spelling starts with those words (`lares help vessel
 * stand` narrows to one); a bearing renders its own card (`lares help lar:///carriage.bag.moves`); a shim verb
 * (`up|down|reset|found|logs|build|rebuild`) reads its entry on this machine. The carrier's `Law:` lines name the memes behind it,
 * which `lares get title=<uri> aperture=arc` reads.
 */
async function helpFor(words: readonly string[]): Promise<number> {
  const [door] = words as [string, ...string[]];
  const shim = COMMANDS.some((c) => c.name === door) ? null : shimHelpLines(door);
  if (shim !== null) { for (const line of shim) console.log(line); return 0; }
  // A NAME NO DOOR ANSWERS refuses from the dispatcher's own table, house standing or not: only a door, a call word or a
  // bearing reaches the wiki's render.
  if (!COMMAND_NAMES.includes(door) && !isCallWord(door) && bearingAddress(door) === undefined) {
    console.error(`lares: unknown command "${door}".  Run \`lares help\` for the list.`);
    return 2;
  }
  if (await renderCommandHelp(words)) return 0;
  console.error(`lares: no carrier in the herm spells "lares ${words.join(" ")}".  Run \`lares help\` for the list.`);
  return 2;
}

export async function dispatch(rawArgv: readonly string[]): Promise<number> {
  const keyed = keywordArgv(rawArgv);
  if (keyed !== null) {
    if ("refused" in keyed) { console.error(`lares: ${keyed.refused}`); return 2; }
    echoSet(keyed.line);
    return await dispatch(keyed.argv);
  }
  const argv = rawArgv;
  let args: ParsedArgs;
  try { args = parseArgs(argv); }
  catch (err) {
    if (!(err instanceof ArgsError)) throw err;
    console.error(`lares: ${err.message}`);
    return 2;
  }
  // Keyhive's trace, asked by name: set before any command stands a provider or a vessel.
  askKeyhiveTrace(args.flags);
  // BARE `lares` SPEAKS THE HOUSE (the keyword head): the status line, the layered pins, the keys; the full door list stands
  // behind `lares help`.
  const bareFlags = [...Object.keys(args.options), ...Object.keys(args.flags)];
  if (args.command === null && bareFlags.length === 0) return await bareDoor({});
  // The bare door's address, as the bridge forwards a bare line or a keyword line naming no act keyword into the vessel's host.
  if (args.command === BARE_ADDRESS) {
    const params: Record<string, string> = {};
    for (const token of args.positional) { const eq = token.indexOf("="); if (eq > 0) params[token.slice(0, eq)] = token.slice(eq + 1); }
    return await bareDoor(params);
  }
  // ONE HELP SPELLING: `lares help` lists every door (`surface=`, `executable=true`, `json=true` shape the list), and
  // `lares help <door> [<verb>…]` reads that door's carriers, never running the handler.
  const asked = args.command === "help" ? args.positional.find((t) => !t.includes("=")) : undefined;
  if (args.command === null || (args.command === "help" && asked === undefined)) {
    const surface = args.options["surface"] ?? VERB_SURFACE.cli;
    const execOnly = args.flags["executable"] === true;
    if (args.flags["json"] === true) {
      // The shape another face consumes — `signs` rides even in the executable view (where it always reads
      // false), so a reader never infers the flag's absence from a filter it did not run.
      console.log(JSON.stringify({ ok: true, data: { surface, executable: execOnly, entries: projectCommands(surface, execOnly) } }));
      return 0;
    }
    await printHelp(surface, execOnly);
    return args.command === null ? 1 : 0;
  }
  if (args.command === "help") return helpFor(args.positional.filter((t) => !t.includes("=")));
  // AN ADDRESS NAMES ITS OWN VERB (comms-ux-enacts landing 8): `lares lar:///<address> name=value…` and `lares -` (one call
  // sigil on stdin) ride the call door, which takes params alone; the verb words (`get`, `put`, …) ride it through their entries.
  if (isCallWord(args.command) && !COMMAND_NAMES.includes(args.command ?? "")) return await callDoor(args);
  const cmd = COMMANDS.find((c) => c.name === args.command);
  if (!cmd) {
    console.error(`lares: unknown command "${args.command}".  Run \`lares help\` for the list.`);
    return 2;
  }
  // A bare noun, or `help` alone after any door, opens the same account the herm renders for `lares help <door>`: a person who
  // asks a door for help never writes a record named help. A door that hands its whole line to another tool keeps the word.
  const asksHelp = argv.length === 2 && args.positional[0] === "help";
  if (cmd.verbs !== null ? argv.length === 1 || asksHelp : asksHelp && cmd.passesThrough?.(args) !== true) return helpFor([cmd.name]);
  // The same holds behind a verb: `lares vault lock help` renders that verb's card, and locks nothing.
  const under = args.positional.slice(0, -1), parent = [cmd.name, ...under.slice(0, -1)].join(" ");
  if (args.positional.at(-1) === "help" && argv.length === args.positional.length + 1 && cmd.verbs !== null && cmd.passesThrough?.(args) !== true
    && flattenVerbs(cmd.name, cmd.verbs).some((table) => table.door === parent && table.verbs.includes(under.at(-1) ?? ""))) return helpFor([cmd.name, ...under]);
  // A PARAM BINDS WHERE THE CARRIER LIVES (`line-bind.ts`): a line carrying params, or words past its verb, asks the vessel's `call` to bind it
  // alone, and a word no seat holds, an unknown param or a word its kind refuses stops here by name with the vessel's cure, before anything runs.
  if (cmd.passesThrough?.(args) !== true) {
    const params: Record<string, unknown> = { ...args.flags, ...args.options };
    for (const name of [...GLOBAL_PARAMS, "face"]) delete params[name];
    // A CLOSING HUM RESTS BEFORE THE BIND ASKS (outbox.ts): a body ended while the house answers nothing keeps its words.
    const hum = args.command === "spirit" ? await (await import("../commands/spirit.js")).restClosingHum(args) : null;
    const refused = await bindLine([cmd.name, ...args.positional], params, args.positional.length > verbDepth(cmd.verbs, args.positional));
    if (refused !== null) {
      if (hum !== null) (await import("../outbox.js")).settle(hum.id, "burn");
      console.error(`lares: ${refused.message}`);
      return 2;
    }
  }
  // Fresh-Build Invariant — a daemon-lifecycle verb (found/boot/mutate-identity) never runs
  // from stale dist: build the workspace, then re-exec this command in a fresh process.
  if (needsFreshBuild(args)) {
    const gate = await freshBuildGate(argv, args);
    if (gate !== null) return gate;
  }
  (await import("../face-route-prompt.js")).seatNewFaceRoute();
  // An act this process runs itself with no ward route asks the person at this terminal, once per act (seat-harness#/the-ward).
  (await import("../ward-door.js")).seatTtyWardGatherer();
  try {
    return await cmd.handler(args);
  } catch (err) {
    const { CustodyLocked, CustodyRecordUnavailable, SealedActRefused } = await import("@lararium/node");
    // A sealed record that stayed shut names itself on one line: the key was not opened, or an entry does not open.
    if (err instanceof CustodyLocked || err instanceof CustodyRecordUnavailable) {
      console.error(`lares ${cmd.name}: ${err.message}`);
      return 1;
    }
    // A sealed act the vessel refused names itself on one line under its reason, whichever command let it travel.
    if (err instanceof SealedActRefused) {
      emit(args, { ok: false, error: { code: err.reason, message: err.message }, human: () => console.error(`lares ${cmd.name}: ${err.message}`) });
      return exitFor(err.reason);
    }
    // A failure that came through the store door names itself wherever no command caught it: a refusal travels
    // as one parseable object under its own code, never as a stack trace.
    const failure = (await import("../store-door.js")).storeFailure(err, "");
    if (failure.code !== "") {
      emit(args, { ok: false, error: failure, human: () => console.error(`lares ${cmd.name}: ${failure.message}`) });
      return exitFor(failure.code);
    }
    throw err;
  }
}

// Run dispatch when this file IS the entry point (not when imported).
const invokedAsScript = (() => {
  const arg1 = process.argv[1];
  if (!arg1) return false;
  try {
    return realpathSync(arg1) === fileURLToPath(import.meta.url);
  } catch {
    return false;
  }
})();

/**
 * Entry for the committed bin shim (bin/lares.mjs) — same path as direct invocation.
 *
 * SET THE CODE, NEVER CALL EXIT. `process.stdout` is asynchronous on a PIPE and synchronous on a
 * file, so `process.exit()` discards whatever has not drained — and `json=true` exists "for
 * agents/pipes", which is exactly the sink that loses bytes. Measured: a 165,256-byte result
 * arrived whole in a file and truncated to 146,176 through a pipe, mid-string, exit code 0.
 * Setting `exitCode` lets the loop drain and exit on its own with the same status.
 *
 * A caller that must stop the process NOW still may — this only governs the ordinary return.
 */
/**
 * Let writes already queued on stdout reach a pipe before publishing the process result.
 *
 * `exitCode` preserves the stream's natural drain, but the completion callback itself can run while a
 * pipe still owns the answer. Waiting on one ordered zero-byte write makes that boundary explicit: the
 * command's verdict and its bytes leave the island together. No wall clock or retry window participates.
 */
async function drainStdout(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    stdout.write("", (error?: Error | null) => error ? reject(error) : resolve());
  });
}

/**
 * THE ENTRY: the argv rides whole to the verb, and the call holds until the vessel answers, its socket closes, or the person
 * interrupts; no budget word bounds it. THE STANDING RIDES NO WORD AND NO EXIT CODE: a verb that succeeded
 * under a shim's exec tag REPORTS the standing verdict into the house's config bind as it leaves (`reportStanding`), and
 * the exit code stays the verb's own, so one process serves one call and no caller reads a changed code.
 */
export function runCli(): void {
  speakFacesFromShelf();
  const argv = [...bearingArgv(process.argv.slice(2))];
  // A KEYWORD LINE ROUTES AS THE LINE IT READS: the host reads it once (its set line echoed here), and the line it runs crosses the
  // bridge, so `lares rite=kukulu` stands where `lares rite kukulu` stands and `lares get=<title>` forwards into the vessel.
  const keyed = keywordArgv(argv);
  if (keyed !== null && !("refused" in keyed)) echoSet(keyed.line);
  // A BARE LINE ROUTES AS THE BARE DOOR'S ADDRESS, so a container house answers it from the vessel's own host.
  const routed = keyed !== null && !("refused" in keyed) ? [...keyed.argv] : argv.length === 0 ? [BARE_ADDRESS] : argv;
  // A READER THAT LEFT ENDS NOTHING BY CRASH: an EPIPE on stdout or stderr names itself once and the exit reads 141 (`closed-stream`).
  const pipes = guardClosedStreams([{ name: "stdout", stream: process.stdout }, { name: "stderr", stream: process.stderr }]);
  // A call the bridge seated on the vessel's socket (house-door.ts) runs here with the argv it stamped, its entry asks taken again.
  bridge(routed, COMMAND_NAMES).then((forwarded) => forwarded === null ? dispatch(routed)
    : typeof forwarded === "number" ? forwarded : dispatch([...forwarded.dispatch])).then(
    async (code) => {
      releaseRelays();
      try { await drainStdout(); }
      catch (err) { if (pipes.closed() === null) console.error(err); process.exitCode = exitAfterStreams(pipes, 1); return; }
      process.exitCode = exitAfterStreams(pipes, code);
      // A forwarded call reports nothing here (the shim's exec ran the verb, and that process reports).
      await reportStanding(code);
    },
    (err)  => { releaseRelays(); if (err instanceof PromptStopped) { console.error("Stopped."); process.exitCode = PROMPT_STOPPED_EXIT; return; } console.error(crashReading(err)); process.exitCode = houseRootUnnamed(err) ? HOUSE_ABSENT_EXIT : 1; },
  );
}

if (invokedAsScript) {
  runCli();
}
