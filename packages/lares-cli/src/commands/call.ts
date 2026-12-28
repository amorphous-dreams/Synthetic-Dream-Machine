/**
 * `lares get · put · delete · rename · msg · watch name=value…`, `lares lar:///<address> name=value…` and `lares -` — THE CLI
 * SPEAKS THE CALL SHAPE.
 *
 * ONE SPLIT, AND EVERYTHING ELSE IN THE VM. The line splits by one token rule (`splitCall`: a token matching
 * `^[a-z][a-z0-9-]*=` names a param; the leading run of other tokens names the verb, a skin spelling or an address), and the
 * door sends `{verb, params, surface: "cli"}` to the vessel's daemon verb `call`. The route, the `#/takes` binding (needs,
 * defaults, the container default `recipe=default`), the string conversion a terminal's values need (a `takes/json` param
 * parsed, a `takes/count` counted, a `takes/names` split, a bare flag read as true or false) and both dials (`mu` the lens,
 * `aperture` the range) all run there.
 * `lares -` reads ONE bracketed call sigil from stdin and sends it whole as `sigil`, parsed by TiddlyWiki's own macro-call
 * parser in the VM; params beside the `-` fill what the sigil leaves out.
 *
 * WHAT CROSSES ON THIS SIDE, AND NOTHING ELSE: the bytes a terminal holds. `file=<path|->` names a host file (or stdin) whose
 * words become the put's `text`, a pointer kind staging its bytes into the content tier first (the blob law); `text=-`
 * reads the words from stdin. The call rides the worn face, and `recipe`, `realm` or a
 * `lar://<island>/…` title reach another wiki. The answer prints by the carrier that shaped it: a record on its gradient, a page of entries, a receipt; any other answer prints its has
 * line and its data.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/affordance
 */

import { faceWho } from "@lararium/mesh/face-who";
import { MSG_HEADS, writerWord } from "../summoned-stream.js";
import type { HostDoor } from "../host-doors.js";
import { missSaid, wikiTitle } from "@lararium/mesh/wiki-title";
import { fstatSync, readFileSync } from "node:fs";
import { extname } from "node:path";
import { stdin, stdout } from "node:process";
import { emit, exitFor } from "../render.js";
import { DoorUsage, guardDoor, runDoor, type DoorAnswer, type DoorPlan } from "./door-call.js";
import { readFault } from "../house-reading.js";
import { isApertureFault, isMuFault, reachesWhole, readAperture, readCarrierShape, readMu, wordRuns } from "@lararium/tw5/dials";
import { mediaTypeFromExt, ridesAsPointer } from "@lararium/mesh/content-handle";
import { niUriSha256FromHex } from "@lararium/mesh/crypto";
import { answerHouseDown } from "../house-down-get.js";
import { ArgsError, CALL_VERBS, TERMINAL_PARAMS, parseArgs, splitCall, type CallLine, type ParsedArgs } from "../parse-args.js";
import { cmdWatchLine } from "./watch-line.js";
import { callPourAnswer, POURING_ENV, rest, settle, withdraw, type OutboxEntry, type OutboxIntent } from "../outbox.js";
import type { WorkPorts } from "../work-door.js";

export { CALL_VERBS };

/** The line a parsed command names as a call: its head and every later token, split by the call shape's token rule. */
export function callLineOf(args: ParsedArgs): CallLine {
  try { return splitCall([args.command ?? "", ...args.positional]); }
  catch (error) { if (error instanceof ArgsError) throw new DoorUsage(error.message); throw error; }
}

/** The host's crossings: a file's bytes and stdin. A test seats its own. */
export interface CallSources {
  readonly read: (path: string) => Buffer;
  readonly stdin: () => Promise<Buffer>;
  /** True where a file with bytes stands on stdin (`< words.txt`). A pipe never answers: asking it would take its bytes. */
  readonly stdinHoldsFile?: () => boolean;
  /** Who writes a msg (`writerWord`, `<pet>@<stream address>`), handed to the vessel whole; absent or null: none. A test seats its own. */
  readonly summoned?: () => string | null;
  /** The work read's ports (`get work=`); absent: the live host ports. A test seats its own. */
  readonly work?: WorkPorts;
}

const LIVE_SOURCES: CallSources = {
  summoned: () => writerWord(process.env),
  read: (path) => readFileSync(path),
  stdinHoldsFile: () => { try { const at = fstatSync(0); return at.isFile() && at.size > 0; } catch { return false; } },
  stdin: async () => {
    const chunks: Buffer[] = [];
    for await (const chunk of stdin) chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
    return Buffer.concat(chunks);
  },
};

/** A put's pointer: the fields that name staged bytes by their hash, and the `text` the record sheds for them. */
interface FilePointer { readonly fields: Record<string, string>; readonly unset: readonly string[] }

/**
 * A FILE WHOSE KIND RIDES AS A POINTER LANDS AS ONE (THE BLOB LAW). Three readings elect it, and nothing else: the call declares a
 * pointer-kind `type` in `fields` (an image, audio, video, a font, a PDF); the call marks `_lar_cas: yes` there (the one override,
 * a utf8 body sent to the content tier on purpose, `text/plain` where no type stands); or the bytes fail the utf8 round-trip (a
 * binary read as words would land mangled), where the type reads from the extension through TiddlyWiki's own registry and a kind
 * the registry lacks rides `application/octet-stream`. The raw bytes stage into the content tier under their SHA-256, and the put
 * carries `_canonical_uri` and `_integrity` naming that digest; the door seats the pointer and verifies the staged bytes.
 */
async function filePointer(raw: Buffer, source: string, declared: Record<string, unknown>): Promise<FilePointer | null> {
  const binary = !Buffer.from(raw.toString("utf8"), "utf8").equals(raw);
  const flagged = declared["_lar_cas"] === "yes";
  const named = typeof declared["type"] === "string" ? declared["type"] : null;
  const type = named ?? (binary ? mediaTypeFromExt(source === "-" ? "" : extname(source), true) : flagged ? "text/plain" : null);
  if (type === null || !(ridesAsPointer(type) || binary || flagged)) return null;
  // The stager decodes a `binary` carrier from base64 before it hashes, so the CID names the file's own bytes.
  // The content tier's stager loads only for a pointer's bytes.
  const { stageBodyToCas } = await import("../cas-stage.js");
  const staged = stageBodyToCas(raw.toString("base64"), { type: ridesAsPointer(type) ? type : "application/octet-stream", binary: true });
  const address = niUriSha256FromHex(staged.cid);
  return { fields: { type, _canonical_uri: address, _integrity: address, size: String(staged.size) }, unset: ["text"] };
}

/** The fields a call's `fields` JSON declares, where it parses; the VM refuses a malformed one by name. */
function declaredFields(fields: string | undefined): Record<string, unknown> {
  if (fields === undefined) return {};
  try {
    const parsed: unknown = JSON.parse(fields);
    return typeof parsed === "object" && parsed !== null ? parsed as Record<string, unknown> : {};
  } catch { return {}; }
}

/** A call's host crossings read and folded into its params: `file=` into `text` (or a pointer's fields), `text=-` from stdin. */
export async function crossHost(params: Readonly<Record<string, string>>, sources: CallSources = LIVE_SOURCES): Promise<Record<string, string>> {
  const { file, ...rest } = params;
  const out: Record<string, string> = { ...rest };
  if (out["text"] === "-" && file === "-") throw new DoorUsage("stdin carries one source: name text=- or file=-, never both");
  if (out["text"] === "-") out["text"] = (await sources.stdin()).toString("utf8");
  if (file === undefined) return out;
  if (file === "") throw new DoorUsage("file= names no host file (an empty value); name a path, or - for stdin");
  if (out["text"] !== undefined) throw new DoorUsage("name one text source: text=<words> or file=<path>, never both");
  let raw: Buffer;
  try { raw = file === "-" ? await sources.stdin() : sources.read(file); }
  catch { throw new DoorUsage(`cannot read file=${file}`); }
  const declared = declaredFields(out["fields"]);
  const pointer = await filePointer(raw, file, declared);
  if (pointer === null) return { ...out, text: raw.toString("utf8") };
  const unset = [...(out["unset"] ?? "").split(",").map((s) => s.trim()).filter(Boolean), ...pointer.unset];
  return { ...out, fields: JSON.stringify({ ...declared, ...pointer.fields }), unset: unset.join(",") };
}

/** The one plan a call line sends: `call` with the verb words joined, or the stdin sigil whole. */
export async function callPlan(args: ParsedArgs, sources: CallSources = LIVE_SOURCES): Promise<{ readonly plan: DoorPlan }> {
  const line = callLineOf(args);
  const given = line.params;
  if (line.words[0] === "-") {
    if (line.words.length > 1) throw new DoorUsage("`lares -` reads one bracketed call sigil from stdin and takes no other word; params beside it fill what the sigil leaves out");
    const sigil = (await sources.stdin()).toString("utf8").trim();
    if (sigil === "") throw new DoorUsage("`lares -` read no call sigil on stdin (e.g. printf '<<~ lares get=`Room 4`>>' | lares -)");
    const params = await crossHost(given, sources);
    return { plan: { verb: "call", args: { sigil, params, surface: "cli" } } };
  }
  const verb = line.words.join(" ").trim();
  if (verb === "") throw new DoorUsage("name a verb word, a skin spelling or an address before the params (e.g. `lares get title='Room 4'`)");
  // THE SUMMONS RIDES WHOLE (msg-papalohe-one-model, one rule in the vessel): a msg hands the raw `LARES_SUMMONED` word on as
  // `summoned`, and the vessel fills its stream and `from` off it; the terminal defaults no key itself.
  const word = MSG_HEADS.has(verb) && given["summoned"] === undefined ? sources.summoned?.() ?? null : null;
  const named = word === null ? { ...given } : { ...given, summoned: word };
  // THE ADDRESS RESOLVES IN THE VESSEL (shores-speak-the-address): an absolute `title=lar://<wiki>/…` rides as spoken, and the call
  // verb folds it through the island book the vessel's wiki holds (`foldAddressParams`), so the CLI and the MCP seat share one fold.
  const crossed = await crossHost(named as Record<string, string>, sources);
  // A MSG SPEAKS IN ITS NOTE: a file's words fill it, as they fill a put's text.
  if (MSG_HEADS.has(verb) && given["file"] !== undefined) {
    if (crossed["note"] !== undefined) throw new DoorUsage("name one source for a msg's words: note=<words> or file=<path|->, never both");
    crossed["note"] = crossed["text"] ?? "";
    delete crossed["text"];
  }
  // A LONG FILE'S PATH RIDES BESIDE ITS WORDS: a refusal that hands the call back names the file again, since words past one shell
  // word's reach would print as a line no terminal can run.
  const file = given["file"], words = crossed["text"];
  const long = file !== undefined && file !== "-" && words !== undefined && !wordRuns("text", words) ? { file } : {};
  return { plan: { verb: "call", args: { verb, ...(line.words.length > 1 ? { words: line.words } : {}), params: crossed, surface: "cli", ...long } } };
}

/** The face a receipt names, as the answer prints it where no address in it says whose wiki it wrote. */
const landedFace = (receipt: Record<string, unknown>): string => (typeof receipt["face"] === "number" && typeof receipt["stands"] !== "string" ? ` (${faceWho(receipt["face"])})` : "");

/** The params a plan sent, by name. */
const paramsOf = (plan: DoorPlan): Record<string, unknown> => (plan.args["params"] as Record<string, unknown> | undefined) ?? {};

/** The bare address of the carrier that shaped an answer (`engine.record.reads`), or null. */
function answeredBy(output: Record<string, unknown>): string | null {
  const receipt = output["carrier"] as { carrier?: unknown } | undefined;
  const title = typeof receipt?.carrier === "string" ? receipt.carrier : "";
  const m = /\/afford\/([^/#]+)$/.exec(title) ?? /^lar:\/\/\/([^/#]+)$/.exec(title);
  return m?.[1] ?? null;
}

/**
 * THE ADDRESS AN ANSWER NAMES ITS RECORD BY, as this terminal stands: the vessel spells it (`answer-address.ts`), hostless for the
 * worn face's daemon wiki and `lar://<wiki>/…` for another, so a line copied back reaches the same record. `at` names a second
 * record's (a rename's `toAddress`); an answer that spells none falls to its title.
 */
const addressIn = (output: Record<string, unknown>, title: string, at = "address"): string =>
  typeof output[at] === "string" && output[at] !== "" ? output[at] : title;

/** The full place a write names (`stands`), which says whose wiki took it; else the address it answered under. */
const placeIn = (receipt: Record<string, unknown>, title: string): string => addressIn(receipt, addressIn(receipt, title), "stands");

/** The call that reads one answered record, as a cure spells it: the address it answered under, else the address the caller spoke, else its title in the wiki the call named; and the layer the call named. */
const recallOf = (output: Record<string, unknown>, params: Record<string, unknown>, title: string): string => {
  const spoken = typeof params["title"] === "string" && /lar:\/\/[^/]/.test(params["title"]) ? params["title"] : null;
  const named = typeof output["address"] === "string" && output["address"] !== "" ? output["address"]
    : spoken ?? wikiTitle(typeof params["recipe"] === "string" ? params["recipe"] : null, title);
  return `${titleWord(named)}${typeof params["bag"] === "string" ? ` bag=${params["bag"]}` : ""}`;
};

/** True where a call's `mu` reads the Sword alone (`!0`, `!`, `sword`): the terminal prints the machine answer. */
export function swordAlone(params: Record<string, unknown>): boolean {
  if (typeof params["mu"] !== "string") return false;
  const read = readMu(params["mu"]);
  return !isMuFault(read) && read.carry === "!0";
}

/** True where a call's `aperture` reaches the whole record or past it (arc, theme): the carrier answers in prose. */
export function reachesWholeRange(params: Record<string, unknown>): boolean {
  if (typeof params["aperture"] !== "string") return false;
  const read = readAperture(params["aperture"]);
  return !isApertureFault(read) && reachesWhole(read.rank);
}

/** A title as a call writes it, quoted where it holds a space. */
const titleWord = (title: string): string => (/[\s'"]/.test(title) ? `title='${title.replace(/'/g, "'\\''")}'` : `title=${title}`);

/** The house sleeps: no vessel answers this line. */
function houseStandsSilent(error: unknown): boolean {
  return readFault(error) === "asleep";
}

/**
 * A DOOR WHOSE CARD RUNS IN THE HOUSE: the line crosses as one call, its words and its params whole, and the vessel seats, binds, runs
 * and draws it. The terminal keeps no code of the door's own.
 */
export async function cmdCard(args: ParsedArgs): Promise<number> {
  const switches = Object.entries(args.flags).filter(([name]) => !TERMINAL_PARAMS.includes(name));
  return await cmdCall({ ...args, positional: [...args.positional, ...[...Object.entries(args.options), ...switches].map(([name, value]) => `${name}=${value}`)] });
}

/**
 * A PUT NAMES THE WORDS IT LEFT: a file stands on stdin and the line names no `text=` or `file=`, so the put lands its fields alone. It
 * lands all the same, since a shell loop hands its own list to every command inside it.
 */
export function unreadWords(given: ParsedArgs, sources: CallSources = LIVE_SOURCES): string | null {
  let line: CallLine;
  try { line = callLineOf(given); } catch { return null; }
  const head = line.words.join(" ").trim();
  if (head !== "put" && head !== "lar:///engine.record.puts") return null;
  if (line.params["text"] !== undefined || line.params["file"] !== undefined || sources.stdinHoldsFile?.() !== true) return null;
  return "lares put: a file stands on stdin and this put never read it; file=- takes its words as the text";
}

export async function cmdCall(given: ParsedArgs, sources: CallSources = LIVE_SOURCES): Promise<number> {
  // THE WORK READ RIDES GET: `get work=<pushed branch>` reads a writer's pushed branch through the forge mirror on the host,
  // where git lives; the vessel's `call` never sees the line (commands/work.ts).
  const head = given.command === "get" ? (() => { try { return callLineOf(given); } catch { return null; } })() : null;
  if (head !== null && head.words.length === 1 && head.params["work"] !== undefined) return await (await import("./work.js")).cmdWorkRead(given, head.params, sources.work);
  // THE CALLER WITHDRAWS ITS OWN HELD CALL (iris#/outbox): `act=<id> mu=arcana` burns that entry on the body's disk, no door dialed.
  const withdrawn = withdrawCall(given);
  if (withdrawn !== null) return withdrawn;
  return guardDoor(given, "call", async () => {
    const left = unreadWords(given, sources);
    if (left !== null) console.error(left);
    // stdin reads once: a write rests in the outbox with the same bytes the call sends.
    const once = stdinOnce(sources);
    // A PUT OR MSG RESTS BEFORE IT IS SENT (outbox.ts): a call its caller ends while the house restarts leaves its word behind.
    const rested = await restFirst(given, once);
    // THE KAIROS (outbox.ts): a call reaching the door pours what rests in the outbox first, oldest first. A `get` stands in no
    // such line: a write the house holds long would hold every read behind it, so the read answers now and names what still waits.
    if (head === null) await pourOutbox(rested?.entry.intent ?? await intentOf(given, once)); else await nameWhatRests();
    // A HOUSE THAT STANDS DOWN ANSWERS A `get` FROM ITS PROJECTION: no daemon holds the socket, so the bare file path (or the
    // await naming the command to run once the house stands) answers in the vessel's place (`house-down-get.ts`). The parser
    // lifts `json=true` off the line into a flag, so the line hands it back here: a caller that asked the envelope parses one.
    const down = (): number | null => answerHouseDown(["get", ...given.positional, ...(given.flags["json"] === true ? ["json=true"] : [])], houseRootNamed());
    try { return rested === null ? await cmdCallLive(given, once) : await sendRested(given, once, rested); }
    catch (error) {
      if (given.command === "get" && houseStandsSilent(error)) { const said = down(); if (said !== null) return said; }
      if (houseStandsSilent(error)) { const queued = await queueCall(given, once, error, rested?.fresh); if (queued !== null) return queued; }
      throw error;
    }
  });
}

/** The lens words that unask a question (the seed's Arcana, `00`): beside `act=<id>` they withdraw that held call. */
const UNASK: ReadonlySet<string> = new Set(["arcana", "00", "rest"]);

/**
 * WITHDRAW A HELD CALL (iris#/outbox): a line naming `act=<id>` and `mu=arcana` (or `00`) burns that outbox entry where its head
 * matches this line's head (`put` withdraws a put), never another's. Null where the line names no withdrawal: it stays a call.
 */
export function withdrawCall(given: ParsedArgs): number | null {
  let line: CallLine;
  try { line = callLineOf(given); } catch { return null; }
  return withdrawHeld(given, line.params["act"], line.params["mu"], line.words[0] ?? given.command ?? "");
}

/** The withdrawal a line's `act=` and `mu=` name under its head, answered; null where they name none. */
export function withdrawHeld(given: ParsedArgs, act: unknown, mu: unknown, head: string): number | null {
  if (typeof act !== "string" || typeof mu !== "string" || !UNASK.has(mu.toLowerCase())) return null;
  const said = withdraw(act, head);
  if (said.state === "withdrawn") {
    emit(given, { ok: true, data: { band: "answered", act, withdrawn: true, head: said.head }, human: () => console.log(`withdrew act/${act} (${said.head}) from the outbox: it never pours`) });
    return 0;
  }
  const code = said.state === "absent" ? "not-found" : "cap-denied";
  const message = said.state === "absent"
    ? `no held call act/${act} rests in the outbox (it poured, or another hand withdrew it): \`lares shore\` names what rests`
    : `act/${act} rests as a ${said.head}, not a ${head}: a caller withdraws its own held call alone, by the head it sent`;
  emit(given, { ok: false, error: { code, message }, human: () => console.error(`lares ${head}: ${message}`) });
  return exitFor(code);
}

/** The heads that name a write: the record writes and the msg door, by word or address. A write the door could not take queues. */
const WRITE_HEADS: ReadonlySet<string> = new Set(["put", "delete", "rename", "msg", "lar:///engine.record.puts", "lar:///engine.record.removes", "lar:///engine.record.renames", "lar:///engine.msg.lands"]);

/** The heads whose words rest in the outbox before they are sent. A delete or a rename rests only where no door answers: a
 *  replay of a delete long after its caller left could take a page written since. */
const REST_FIRST_HEADS: ReadonlySet<string> = new Set(["put", "lar:///engine.record.puts", ...MSG_HEADS]);

/** A preview, or a msg's inbox: it lands nothing, so nothing of it rests. */
const readsOnly = async (plan: DoorPlan): Promise<boolean> =>
  (await import("../outbox-pour.js")).landsNothing(String(plan.args["verb"]), plan.args["params"] as Record<string, unknown> | undefined);

interface Rested { readonly entry: OutboxEntry; readonly path: string; readonly fresh: boolean; readonly plan: DoorPlan }

/** Rest a put's or msg's plan in the outbox, marked in flight; null where the line rests nothing (another head, a line that
 *  plans no call, a replayed line, or a process that names no outbox). */
async function restFirst(given: ParsedArgs, sources: CallSources): Promise<Rested | null> {
  if (process.env[POURING_ENV] === "1") return null;
  let line: CallLine;
  try { line = callLineOf(given); } catch { return null; }
  if (!REST_FIRST_HEADS.has(line.words.join(" ").trim())) return null;
  let plan: DoorPlan;
  // A line that plans no call refuses by name where the call itself runs.
  try { plan = (await callPlan(given, sources)).plan; } catch { return null; }
  if (await readsOnly(plan)) return null;
  // A disk that takes no entry never stops a send: the call runs as it would with no outbox, and says so.
  try {
    const rested = rest({ kind: "call", verb: plan.verb, args: plan.args }, { hand: "cli" });
    return rested === null ? null : { ...rested, plan };
  } catch (error) {
    console.error(`outbox: the write could not rest (${error instanceof Error ? error.message : String(error)}); sending it unrested`);
    return null;
  }
}

/**
 * SEND A RESTED WRITE under its entry's request id, and settle the entry by what the house said: it burns where the write
 * landed and sealed (or already stood), or where this caller heard it refused; `owed`, an unknown outcome, a silent door and an
 * answer naming no decision keep it for the next pour.
 */
async function sendRested(given: ParsedArgs, sources: CallSources, rested: Rested): Promise<number> {
  const { entry, path } = rested;
  const head = String(rested.plan.args["verb"]);
  const kept = (why: string): void => console.error(`outbox: kept ${entry.id} at ${path} (${why}); it pours at the next write to its wiki, or with a seat or a raise`);
  let keep: string | null = "the send ended with no answer";
  let told = false;
  let landed = false;
  try {
    return await cmdCallLive(given, sources, {
      plan: rested.plan, requestId: entry.requestId,
      heard: (answer) => {
        told = true;
        if (!answer.ok && answer.owed !== undefined) { keep = answer.message; return; }
        // A refusal reaches this caller, who holds the words, save where the house judged nothing; an answer is read by its own decision.
        const read = callPourAnswer(answer.ok ? { ok: true, output: answer.output } : { ok: false, error: answer.message, named: answer.named }, head);
        keep = read.state === "owed" || read.state === "waiting" ? read.message : null;
        landed = read.state === "landed" || read.state === "void";
      },
    });
  } catch (error) {
    // A silent house queues the call below, which says so itself; any other fault leaves the outcome unknown.
    if (!told) { keep = error instanceof Error ? error.message : String(error); if (!houseStandsSilent(error)) kept(keep); }
    throw error;
  } finally {
    settle(entry.id, keep !== null ? { keep } : landed ? "landed" : "burn");
    if (told && keep !== null) kept(keep);
  }
}

/** Sources whose stdin reads once and answers the same bytes after. */
function stdinOnce(sources: CallSources): CallSources {
  let read: Promise<Buffer> | null = null;
  return { ...sources, stdin: () => (read ??= sources.stdin()) };
}

/** Name on stderr the writes that wait to pour, so a read says what it may not show yet; nothing waiting says nothing. */
async function nameWhatRests(): Promise<void> {
  const { listOutbox } = await import("../outbox.js");
  const waiting = listOutbox().filter((entry) => entry.held === undefined).length;
  if (waiting > 0) console.error(`outbox: ${waiting} write(s) still wait for the house; this read may not show them yet`);
}

/** The write a line plans, or a bare act where it plans none (the call itself names its refusal). */
async function intentOf(given: ParsedArgs, sources: CallSources): Promise<OutboxIntent> {
  try { const { plan } = await callPlan(given, sources); return { kind: "call", verb: plan.verb, args: plan.args }; }
  catch { return { kind: "call", verb: "call", args: {} }; }
}

/** Pour the line of the wiki `before` writes to; its report rides stderr, so a call's own stdout stays its answer. */
export async function pourOutbox(before: OutboxIntent): Promise<void> {
  const { pourBeforeCall } = await import("../outbox-live.js");
  const { pourLine } = await import("../outbox.js");
  const { wikiOf } = await import("../outbox-pour.js");
  const report = await pourBeforeCall(undefined, undefined, wikiOf(before));
  const line = report === null ? null : pourLine(report);
  if (line !== null) console.error(line);
}

/**
 * A WRITE THE DOOR COULD NOT TAKE RESTS IN THE OUTBOX (iris.keeps.an-outbox): its plan, whole, as the door would have sent it,
 * and the call answers `queued` (exit 6, owed's kin) naming where it rests. Null where the line names no write.
 */
export async function queueCall(given: ParsedArgs, sources: CallSources, error: unknown, restedFresh?: boolean): Promise<number | null> {
  let planned: Awaited<ReturnType<typeof callPlan>>;
  try { planned = await callPlan(given, sources); } catch { return null; }
  const head = typeof planned.plan.args["verb"] === "string" ? planned.plan.args["verb"] : null;
  if (head === null || !WRITE_HEADS.has(head) || await readsOnly(planned.plan)) return null;
  const { enqueue, owedBand, owedParams, queuedWords, OutboxUnseated } = await import("../outbox.js");
  const why = error instanceof Error ? error.message : String(error);
  let queued: ReturnType<typeof enqueue>;
  try {
    queued = enqueue({ kind: "call", verb: planned.plan.verb, args: planned.plan.args }, { hand: "cli", why });
  } catch (e) {
    if (e instanceof OutboxUnseated) return null;
    throw e;
  }
  // The entry this call rested before sending is new to the hand, though it already stands on disk.
  const words = queuedWords(queued.path, restedFresh ?? queued.fresh);
  emit(given, {
    ok: false, requestId: queued.entry.requestId,
    data: { ...owedBand(queued.entry), queued: queued.entry.id, path: queued.path, requestId: queued.entry.requestId, why },
    error: { code: "queued", message: `${owedParams(queued.entry)} · queued: the door answered nothing (${why}); the ${head} ${words}` },
    human: () => console.error(`lares ${head}: queued: the door answered nothing (${why}); the write ${words}`),
  });
  return exitFor("queued");
}

/**
 * A RECORD CALL THE HOST'S DOOR COULD NOT OPEN FOR: a withdrawal burns its held call, a write rests in the outbox (exit 6). Null
 * where the line names neither (a read, a wake, a malformed line), so the door's own refusal stands.
 */
export async function restDark(argv: readonly string[], why: string): Promise<number | null> {
  let given: ParsedArgs;
  try { given = parseArgs(argv); } catch { return null; }
  return withdrawCall(given) ?? await queueCall(given, LIVE_SOURCES, new Error(why));
}

/** The house root this process names: `LAR_ROOT` (the vessel's, or a scratch house), else the host's `LARES_HOUSE`; null where neither
 *  names one (an await then names the cure). No home or XDG fallback stands. */
function houseRootNamed(): string | null {
  for (const name of ["LAR_ROOT", "LARES_HOUSE"]) { const word = (process.env[name] ?? "").trim(); if (word !== "") return word; }
  return null;
}

async function cmdCallLive(given: ParsedArgs, sources: CallSources, sent?: { readonly plan: DoorPlan; readonly requestId: string; readonly heard: (answer: DoorAnswer) => void }): Promise<number> {
  {
    const plan = sent?.plan ?? (await callPlan(given, sources)).plan;
    const args: ParsedArgs = given;
    // THE LONG LINE (landing 16): a watch holds its calls in a loop, one has line per change (`commands/watch-line.ts`).
    if (plan.args["verb"] === "watch") return await cmdWatchLine(args, plan);
    const params = paramsOf(plan);
    // THE SWORD ALONE ASKS THE MACHINE ANSWER (`mu=!0` reads as `json=true`): the
    // envelope verbatim, on a terminal or a pipe.
    const prose = swordAlone(params) ? { ...args, flags: { ...args.flags, json: true } }
      : args;
    const ran = await runDoor(prose, typeof plan.args["verb"] === "string" ? plan.args["verb"] : "-", plan, sent === undefined ? {} : { requestId: sent.requestId, heard: sent.heard });
    if (!ran.ok) return ran.exit;
    // A DOOR THE TERMINAL RUNS (landing 9): the vessel bound the act by its address and answered `handler/host` with the bound
    // params; the terminal's own door runs them (a residency act reads host files and asks y/N; the draft pull), a `_` carry
    // reaching it only where the carrier's entry names `dry/walks`.
    // WHETHER A DOOR PREVIEWS IS A FACT OF ITS CODE: a `_` carry reaches only a door whose code walks a dry path (`HostDoor.dry`),
    // and refuses `mu-cell-empty` before anything runs at any other, whatever the carrier's entry claims.
    if (ran.output["handler"] === "host") {
      const address = String(ran.output["address"] ?? "");
      const { actHostDoor } = await import("./act.js");
      // THE ONE SEAM (jalan.ts): the vessel named a door this terminal runs, so the dispatcher loads and seats its doors.
      const bin = await import("../bin/lares.js");
      const door = actHostDoor(address) ?? askedDoor(ran.output["asks"], address) ?? lineDoor(ran.output["line"], address, bin.dispatch);
      const mu = ran.output["mu"] as { carry?: unknown } | undefined;
      const carry = typeof mu?.carry === "string" ? mu.carry : null;
      if (door !== null && carry !== null && carry.includes("_") && !door.dry) {
        const message = `${address} walks no dry path at the terminal, so a ${carry} call lands nothing; the plain call (no mu) lands the act`;
        emit(args, { ok: false, requestId: ran.requestId, error: { code: "mu-cell-empty", message }, human: () => console.error(`lares ${address}: mu-cell-empty: ${message}`) });
        return exitFor("usage");
      }
      if (door !== null) return await door.run(args, (ran.output["params"] as Record<string, unknown> | undefined) ?? {}, carry);
      // NO TERMINAL DOOR RUNS THIS ADDRESS: the vessel bound it as a host door and the terminal seats none, so the call says it
      // ran nothing (a silent exit 0 would read as done).
      const message = `${address} binds as a host door, and this terminal seats none for it, so the call ran nothing; run the door's own line (lares help ${address} names it)`;
      emit(args, { ok: false, requestId: ran.requestId, error: { code: "host-door-unseated", message }, human: () => console.error(`lares ${address}: host-door-unseated: ${message}`) });
      return exitFor("not-found");
    }
    switch (answeredBy(ran.output)) {
      case "engine.record.reads": return await printRead(prose, plan, ran);
      case "engine.filter.pages": return await printPage(prose, plan, ran);
      case "engine.record.puts": return printPut(prose, params, ran);
      case "engine.record.removes": return printDelete(prose, params, ran);
      case "engine.record.renames": return printRename(prose, params, ran);
      default: return printAnswer(prose, ran);
    }
  }
}

/** The addresses whose line runs now: a line that comes back to its own address refuses there, so no card calls itself round. */
const RUNNING = new Set<string>();

/**
 * ONE RUNNER SERVES EVERY READING CARD (`runs/line`): the vessel hands over the words the card spells, and this terminal runs them as the
 * typed line does, `json=true` beside them where the caller asked it.
 */
function lineDoor(line: unknown, address: string, dispatch: (argv: readonly string[]) => Promise<number>): HostDoor | null {
  if (!Array.isArray(line) || line.length === 0 || !line.every((word) => typeof word === "string") || RUNNING.has(address)) return null;
  return {
    dry: false,
    run: async (args) => {
      RUNNING.add(address);
      try { return await dispatch([...line, ...(args.flags["json"] === true ? ["json=true"] : [])]); }
      finally { RUNNING.delete(address); }
    },
  };
}

/**
 * ONE RUNNER SERVES EVERY CARD THAT NAMES ITS VERB (`asks/<verb>`): it sends that verb with the bound params and prints the answer.
 * Where the card names a key the answer must hold true (`wants/<key>`), any other word there refuses under the answer's own cause.
 * It walks no dry path, so a `_` carry refuses before anything leaves.
 */
function askedDoor(asks: unknown, address: string): HostDoor | null {
  const { verb, wants } = (asks ?? {}) as { verb?: unknown; wants?: unknown };
  if (typeof verb !== "string") return null;
  return {
    dry: false,
    run: async (args, params) => {
      const { mu: _mu, aperture: _aperture, ...sent } = params;
      const ran = await runDoor(args, address, { verb, args: sent });
      if (!ran.ok) return ran.exit;
      if (typeof wants !== "string" || ran.output[wants] === true) return printAnswer(args, ran);
      const code = String(ran.output["cause"] ?? "verb-error"), message = String(ran.output["detail"] ?? `the answer holds no ${wants}`);
      emit(args, { ok: false, requestId: ran.requestId, data: ran.output, error: { code, message }, human: () => console.error(`lares ${address}: ${code}: ${message}`) });
      return UNMET;
    },
  };
}

/** The exit of an act the house answered and did not land: the code `lares wiki hold` has always given a full budget. */
const UNMET = 5;

type Ran = { readonly requestId: string; readonly output: Record<string, unknown> };

/**
 * Any other answer: its human line first (Iris-Sprite's answer template rendered it in the VM; the has line where no template
 * rendered), then its data, one key per line, with no speaker header; `json=true` carries it verbatim.
 */
function printAnswer(args: ParsedArgs, ran: Ran): number {
  emit(args, {
    ok: true, requestId: ran.requestId, data: ran.output,
    human: () => {
      const { has, human, ...rest } = ran.output;
      if (typeof human === "string" && human !== "") console.log(human);
      // A card's own page says the whole answer; `json=true` carries the rest.
      if (typeof rest["page"] === "string") { if (rest["truncated"] === true) console.error("the page runs longer than one answer carries; ask it for fewer (limit=)"); return; }
      else if (typeof has === "string") console.log(has);
      for (const [key, value] of Object.entries(rest)) console.log(`${key}: ${typeof value === "string" ? value : wordsOf(value) ?? JSON.stringify(value)}`);
    },
  });
  return 0;
}

/** The words a part of an answer says of itself (`movedTo`, `mentions`, `covered`), or null. */
const wordsOf = (part: unknown): string | null => { const said = (part as { words?: unknown } | null | undefined)?.words; return typeof said === "string" ? said : null; };

interface GotTiddler { fields: Record<string, string>; hash: string; base?: string; textHash: string | null; bag: string | null; position: string; family?: string; omitted?: string[] }
interface GotMeme { uri: string; text?: string; slotText?: string; canonicalHash: string; base?: string; bytes: number; slots: Array<{ slot: string; bytes: number; first: string | null }>; slot?: string; page?: { page: number; pages: number } }
interface GotAperture { asked: string | null; applied: string; why: string }
interface GotNext { aperture: string; after?: string }

/** The note a floor read carries: the bag's floor snapshot answered, since this face holds no read on the live house canon document. */
const FLOOR_NOTE = "read from the floor snapshot: this face holds no read on the live house canon document (the Kahu steward's face reads it live)";

/**
 * A GET BY TITLE ANSWERS ON A GRADIENT. Every answer leads with its `<<~ has …>>` line (stderr, where stdout carries a body;
 * stdout, where the has-stack is the answer) and names the range it applied and why. The record reaches stdout as a `.tid` reads
 * (one `name: value` line per field, a blank line, the text). A meme read whole (`aperture=arc`) follows the carrier's pages (each
 * cut on a slot boundary) to the end and joins them, so `lares get title=<uri> aperture=arc > file` carries the whole meme.
 * `form=text` answers the TEXT ALONE on stdout, a terminal or a pipe alike; the has line and base ride stderr, and an answer
 * that carries no text refuses `text-unread`.
 */
async function printRead(args: ParsedArgs, plan: DoorPlan, first: Ran): Promise<number> {
  const params = paramsOf(plan);
  const alone = params["form"] === "text";
  const parts: string[] = [];
  let ran = first;
  const whole = (first.output["aperture"] as GotAperture | undefined)?.applied === "arc";
  for (;;) {
    const meme = ran.output["meme"] as GotMeme | undefined;
    if (typeof meme?.text === "string") parts.push(meme.text);
    else if (typeof meme?.slotText === "string") parts.push(meme.slotText);
    const after = (ran.output["next"] as GotNext | null | undefined)?.after ?? null;
    if (!whole || !meme || !after) break;
    const step = await runDoor(args, "get", { verb: plan.verb, args: { ...plan.args, params: { ...params, after } } });
    if (!step.ok) return step.exit;
    if ((step.output["next"] as GotNext | null | undefined)?.after === after) {
      const message = `the carrier's cursor stood still at ${after}`;
      emit(args, { ok: false, requestId: step.requestId, error: { code: "verb-error", message }, human: () => console.error(`lares get: ${message}`) });
      return 4;
    }
    ran = step;
  }
  const output = ran.output;
  const title = addressIn(output, String(output["title"] ?? params["title"] ?? ""));
  const tiddler = output["tiddler"] as GotTiddler | null | undefined;
  const meme = output["meme"] as GotMeme | undefined;
  // The family listing (a get with meme and no title) answers its roots.
  if (!meme && !tiddler && Array.isArray(output["roots"])) return printAnswer(args, ran);
  if (!meme && !tiddler) {
    const message = missSaid(output, title);
    // A MISS READS AS A MISS: the data carries no `title`, `address`, `stands` or `tiddler` field, which a check script would read as a hit.
    const { title: _missed, address: _at, stands: _place, tiddler: _none, ...rest } = output;
    emit(args, { ok: false, requestId: ran.requestId, data: rest, error: { code: "not-found", message }, human: () => console.error(`lares get: ${message}`) });
    return exitFor("not-found");
  }
  const has = String(output["has"] ?? "");
  const range = output["aperture"] as GotAperture | undefined;
  const followed = whole && parts.length > 1;
  const note = typeof output["note"] === "string" ? output["note"] : null;
  // A JOINED READ ECHOES THE JOIN, never the first page's `page 1 of N`.
  const joinedRange = followed && range ? { ...range, why: `the whole carrier, ${parts.length} pages joined on slot boundaries` } : range;
  const data0 = followed && meme
    ? { ...first.output, has: output["has"], meme: (({ page: _page, ...rest }) => ({ ...rest, text: parts.join("") }))(meme), aperture: joinedRange, next: null }
    : output;
  // THE COMPOSITION READING: a carrier joined from pages reads its shape here (one page answers `shape` from the door). REPORT,
  // NEVER REFUSE: the faults ride the machine channel and stderr, never stdout, and the exit carries the reading.
  const joined = followed ? readCarrierShape(parts.join("")) : null;
  const shape = joined ? { check: joined.marks.check, faults: joined.faults } : (output["shape"] as { check: string; faults: string[] } | undefined) ?? null;
  const faulted = shape !== null && shape.faults.length > 0;
  const data = joined && faulted ? { ...data0, shape } : data0;
  const recordText: string | undefined = tiddler?.fields["text"];
  const meant = meme && (typeof meme.text === "string" || typeof meme.slotText === "string") ? parts.join("")
    : !meme && typeof recordText === "string" ? recordText : null;
  if (alone && meant === null) {
    const pointer = output["pointer"] as { owes?: string; cure?: string } | undefined;
    const again = `\`lares get ${recallOf(output, params, title)} form=text\``;
    const why = pointer?.owes
      ? `the pointer's body rode no text (${pointer.owes}); ${pointer.cure ?? "`lares bag cas` surveys the content tier the body resolves from"}`
      : meme
        ? `the carrier answered its has-stack; \`lares get ${recallOf(output, params, title)} aperture=arc form=text\` reads the whole carrier, its pages joined`
        : `the answer left the text home (${range?.why ?? "no text field"}); ${again} asks the whole`;
    const message = `text-unread: ${title} answered no text alone: ${why}`;
    emit(args, { ok: false, requestId: ran.requestId, data, error: { code: "text-unread", message }, human: () => console.error(`lares get: ${message}`) });
    return exitFor("text-unread");
  }
  emit(args, {
    ok: true, requestId: ran.requestId, data,
    human: () => {
      if (meme) {
        if (typeof meme.text === "string" || typeof meme.slotText === "string") {
          stdout.write(parts.join(""));
          console.error(has.split("\n")[0]);
        } else {
          stdout.write(`${has}\n`);
        }
        console.error(`base: ${meme.base ?? meme.canonicalHash}`);
        console.error(`size: ${meme.bytes} bytes`);
        if (joinedRange) console.error(`aperture: ${joinedRange.applied} (${joinedRange.why})`);
        if (typeof meme.text !== "string" && typeof meme.slotText !== "string") console.error("the carrier runs past one page: stdout carries its has-stack; aperture=arc reads the whole carrier, paged on slot boundaries");
        else if (meme.page && !followed) {
          const after = (output["next"] as GotNext | null | undefined)?.after;
          if (after) console.error(`page ${meme.page.page} of ${meme.page.pages}: read the next with after=${after} (or aperture=arc for the whole carrier)`);
        }
        if (note) console.error(note);
        if (output["floor"] === true) console.error(FLOOR_NOTE);
        if (faulted) {
          console.error(`\n⚠ the composed carrier stands below its full floor (check ${shape!.check}):`);
          for (const fault of shape!.faults) console.error(`  ⚠ ${fault}`);
          console.error("  the bytes above are what the island composed — read the fault before you carry them anywhere.");
        }
        return;
      }
      const record = tiddler!;
      const { text, ...rest } = record.fields;
      const moved = wordsOf(output["movedTo"]);
      if (moved !== null) console.error(`lares get: ${moved}`);
      if (alone) stdout.write(meant!);
      else {
        for (const [name, value] of Object.entries(rest)) stdout.write(`${name}: ${value}\n`);
        if (typeof text === "string") stdout.write(`\n${text}${text.endsWith("\n") ? "" : "\n"}`);
      }
      if (has) console.error(has);
      console.error(`base: ${record.base ?? record.hash}`);
      if (record.bag) console.error(`bag: ${record.bag}`);
      if (record.position !== "plain") console.error(`position: ${record.position} of ${record.family ?? title}`);
      if (record.omitted?.length) console.error(`omitted: ${record.omitted.join(", ")}`);
      if (range && range.applied !== "arc") console.error(`aperture: ${range.applied} (${range.why})`);
      if (note) console.error(note);
      if (output["floor"] === true) console.error(FLOOR_NOTE);
    },
  });
  return faulted ? 1 : 0;
}

interface FilterEntryOut { title: string; address?: string; fields: Record<string, string>; has?: string; omitted?: string[]; bytes?: number; slots?: Array<{ slot: string; bytes: number; first: string | null }>; lines?: Array<{ n: number; text: string; cut?: true }>; matches?: number }

/**
 * A GET BY FILTER ANSWERS IN PAGES. One call prints one page and names the cursor of the next on stderr (`after=` continues it);
 * `all=true` follows the cursor to the end and prints every title. A cursor that fails to advance refuses by name, and a wiki
 * that moved mid-walk answers the verb's own `filter-cursor-stale`.
 */
async function printPage(args: ParsedArgs, plan: DoorPlan, first: Ran): Promise<number> {
  const params = paramsOf(plan);
  const follow = params["all"] === "true";
  const titles: string[] = [];
  const addresses: string[] = [];
  const entries: FilterEntryOut[] = [];
  let last: Record<string, unknown> = {};
  let requestId = "";
  let pages = 0;
  let ran: Ran = first;
  // The first page alone says what another wiki finds by the same words.
  const said = typeof ran.output["note"] === "string" ? ran.output["note"] : null;
  for (let after: string | null = null; ;) {
    requestId = ran.requestId;
    last = ran.output;
    pages++;
    if (Array.isArray(last["entries"])) entries.push(...(last["entries"] as FilterEntryOut[]));
    else if (Array.isArray(last["titles"])) {
      titles.push(...(last["titles"] as string[]));
      // A page from another wiki spells each title's address beside it, position for position.
      if (Array.isArray(last["addresses"])) addresses.push(...(last["addresses"] as string[]));
    }
    const next = last["next"];
    if (!follow || typeof next !== "string" || next === "") break;
    if (next === after) {
      const message = `the filter's cursor stood still at ${next}`;
      emit(args, { ok: false, requestId, error: { code: "verb-error", message }, human: () => console.error(`lares get: ${message}`) });
      return 4;
    }
    after = next;
    const step = await runDoor(args, "get", { verb: plan.verb, args: { ...plan.args, params: { ...params, after } } });
    if (!step.ok) return step.exit;
    ran = step;
  }
  // One page rides as the verb answered it; `all=true` rides the pages joined, `next` null and the page count beside them.
  const data = pages === 1 ? last : { ...last, ...(entries.length > 0 || Array.isArray(last["entries"]) ? { entries } : { titles, ...(addresses.length > 0 ? { addresses } : {}) }), next: last["next"] ?? null, pages };
  emit(args, {
    ok: true, requestId, data,
    human: () => {
      // One title per line; named fields follow their title, tab-joined, so a shell cuts them.
      // Each line prints the address this terminal hands back: another wiki's titles carry its name.
      const found = foundLine(last["visited"]);
      if (found !== null) console.error(found);
      for (const title of addresses.length === titles.length ? addresses : titles) console.log(title);
      for (const entry of entries) {
        if (typeof entry.has === "string") { console.log(entry.has); continue; }
        console.log([entry.address ?? entry.title, ...(entry.bytes === undefined ? [] : [`bytes=${entry.bytes}`]), ...(entry.matches === undefined ? [] : [`matches=${entry.matches}`]), ...Object.entries(entry.fields).map(([name, value]) => `${name}=${value}`)].join("\t"));
        for (const slot of entry.slots ?? []) console.log(`  ${slot.slot}\tbytes=${slot.bytes}\t${slot.first ?? ""}`);
        // The lines lens, grep-shaped: the line number, then the line's own words (a cut line ends on `…`), under the full title.
        for (const line of entry.lines ?? []) console.log(`  ${line.n}:\t${line.text}${line.cut ? "…" : ""}`);
      }
      const shown = titles.length + entries.length;
      if (typeof last["next"] === "string" && last["next"] !== "") console.error(`${shown} of ${last["total"]} · next: after=${last["next"]}`);
      else console.error(`${shown} of ${last["total"]}`);
      if (said) console.error(said);
      if (typeof last["withheld"] === "number") console.error(`${last["withheld"]} withheld (titles that stay home, or records this face holds no read on)`);
      if (Array.isArray(last["unsearched"])) console.error(`unsearched: the ${last["unsearched"].join(", ")} layers, which a visit never opens`);
      for (const line of visitedLines(last["visited"])) console.error(line);
    },
  });
  return 0;
}

/** How many records each wiki answered, in the order its answers page; null where no wiki answered any. */
export function foundLine(visited: unknown): string | null {
  const found = (visited as { found?: { wiki: string; total: number }[] } | null | undefined)?.found ?? [];
  return found.length === 0 ? null : `found ${found.map(({ wiki, total }) => `${total} in ${wiki}`).join(" · ")}`;
}

/** What an ask of many wikis reached, in words: how many it asked, each that failed, the locked faces, and what went unsearched. */
export function visitedLines(visited: unknown): string[] {
  if (typeof visited !== "object" || visited === null) return [];
  const { asked, failed = [], locked = [], unsearched = [] } = visited as { asked?: number; failed?: { wiki: string; reason: string }[]; locked?: string[]; unsearched?: string[] };
  return [
    `asked ${asked} wiki${asked === 1 ? "" : "s"} · unsearched: the ${unsearched.join(", ")} layers`,
    ...failed.map(({ wiki, reason }) => `failed ${wiki} · ${reason}`),
    ...(locked.length > 0 ? [`locked, so unread: ${locked.join(", ")}`] : []),
  ];
}

/** A dry answer (the Pentacle's band: mu=_0, _?, _!) prints whole: nothing landed, and every key reads beside the real decision. */
function printDry(args: ParsedArgs, ran: Ran): number | null {
  if (ran.output["dry"] === undefined || ran.output["dry"] === false) return null;
  return printAnswer(args, ran);
}

function printPut(args: ParsedArgs, params: Record<string, unknown>, ran: Ran): number {
  const dry = printDry(args, ran);
  if (dry !== null) return dry;
  const receipt = ran.output;
  const title = placeIn(receipt, String(receipt["title"] ?? params["title"] ?? ""));
  const decision = String(receipt["decision"] ?? "");
  const changed = Array.isArray(receipt["changed"]) ? (receipt["changed"] as string[]) : [];
  const ok = decision === "put" || decision === "noop";
  const code = ok ? "ok" : decision === "conflict" || decision === "exists" ? "conflict" : "verb-error";
  const message = decision === "conflict" ? `conflict: ${title} kept moving while this put composed over it, so nothing landed; put it again`
                : decision === "exists" ? `exists: a tiddler already stands at ${title} (create=true lands only where none does); drop create and pass base=<hash> from \`lares get ${recallOf(receipt, params, title)} aperture=measure\` to replace it`
                : `${decision}: ${title}`;
  emit(args, {
    ok, requestId: ran.requestId, data: receipt,
    ...(ok ? {} : { error: { code, message } }),
    human: () => {
      if (!ok) { console.error(`lares put: ${message}`); return; }
      if (typeof receipt["has"] === "string") console.log(receipt["has"]);
      console.log(`${decision}: ${title}`);
      if (decision === "put") console.log(`  ${receipt["created"] === true ? "created" : "changed"} ${changed.join(", ")}`);
      const replaced = receipt["replaced"] as { span?: number; with?: number } | undefined;
      if (decision === "put" && replaced) console.log(`  replaced one span (${replaced.span ?? 0} bytes) with ${replaced.with ?? 0} bytes`);
      // A FAMILY'S ANSWER COUNTS ITS MEMBERS: the records the recompose landed, the slots absence kept, the slots a cut tombstoned.
      const counted = (key: string): number | null => Array.isArray(receipt[key]) ? (receipt[key] as unknown[]).length : null;
      const landed = counted("landed"), kept = counted("kept"), tombstoned = counted("tombstoned");
      if (landed !== null || kept !== null || tombstoned !== null) console.log(`  landed ${landed ?? 0} · kept ${kept ?? 0} · tombstoned ${tombstoned ?? 0}`);
      // THE ANSWER NAMES THE LAYER: a face that holds no writer's seat in the wiki's working layer lands in its own personal layer.
      if (typeof receipt["bag"] === "string" && decision === "put") console.log(receipt["layer"] === "personal"
        ? `  in ${receipt["bag"]}${landedFace(receipt)} (your personal layer: this face holds no writer's seat in the wiki's working layer; \`lares meme offer\` carries a record from here)`
        : `  in ${receipt["bag"]}${landedFace(receipt)}`);
      // THE ANSWER NAMES ITS REST: `rested` once the vessel's store holds the put on disk; otherwise the vessel's reason.
      if (decision === "put" && receipt["rested"] === true) {
        // "ON DISK" COMES FROM WHAT THE PROJECTOR DID: a file stands (`filed`), or the answer names the title that got none and why.
        const noFile = Array.isArray(receipt["noFile"]) ? receipt["noFile"] as Array<{ title?: string; why?: string }> : [];
        if (receipt["filed"] === true) console.log("  rested: on disk");
        else if (noFile.length > 0) for (const gone of noFile) console.log(`  rested in the store; no file: ${gone.title ?? "a title"}: ${gone.why ?? "the projector named no reason"}`);
        else console.log("  rested in the store (no disk projector answered for a file)");
      }
      if (decision === "put" && receipt["rested"] === false) console.log(`  ! not rested: ${String(receipt["restWhy"] ?? "the vessel named no reason")} (the edit stands in memory; a stop may drop it)`);
      if (decision === "noop" && typeof receipt["reason"] === "string") console.log(`  ${receipt["reason"]}`);
      if (typeof receipt["note"] === "string") console.log(`  ! ${receipt["note"]}`);
      const crossed = wordsOf(receipt["covered"]);
      if (crossed !== null) console.log(`  ! ${crossed}`);
      for (const w of Array.isArray(receipt["warnings"]) ? (receipt["warnings"] as string[]) : []) console.log(`  ! ${w}`);
      // THE BASE NAMES THIS MOMENT: a later put of the page, or of any section of it, starts from here.
      const base = receipt["base"] ?? receipt["hash"];
      if (base) console.log(`  base: ${String(base)}`);
    },
  });
  return exitFor(code);
}

function printDelete(args: ParsedArgs, params: Record<string, unknown>, ran: Ran): number {
  const dry = printDry(args, ran);
  if (dry !== null) return dry;
  const receipt = ran.output;
  const title = placeIn(receipt, String(receipt["title"] ?? params["title"] ?? ""));
  const decision = String(receipt["decision"] ?? "");
  const code = decision === "removed" ? "ok" : decision === "absent" ? "not-found" : "verb-error";
  // A refusal the family law answers rides the receipt with the consequence it read: the code leads the message.
  const refusal = decision === "refused" && typeof receipt["refusal"] === "string" ? receipt["refusal"] : null;
  const message = decision === "absent" ? missSaid(receipt, title)
                : refusal ? String(receipt["why"] ?? `${refusal}: ${title}`) : `${decision}: ${title}`;
  const read = receipt["consequence"] as { acts?: Array<{ title: string; address?: string; act: string; bag?: string | null; shadowed?: string[]; reveals?: string | null }>; leaves?: Array<{ title: string; address?: string; why: string }> } | undefined;
  /** One act as a line: the layer it writes and what the wiki reads afterward. */
  const actLine = (entry: NonNullable<NonNullable<typeof read>["acts"]>[number]): string =>
    entry.act === "retract" ? `${entry.reveals ? "retract" : "delete"} ${entry.address ?? entry.title} from ${entry.bag ?? "?"} → ${entry.reveals ? `reveals ${entry.reveals}` : "reads absent"}`
    : entry.act === "tombstone" ? `kapae ${entry.address ?? entry.title} in ${entry.bag ?? "?"}${entry.shadowed?.length ? ` (shadows ${entry.shadowed.join(", ")})` : ""}`
    : `${entry.act} ${entry.address ?? entry.title}`;
  emit(args, {
    ok: code === "ok", requestId: ran.requestId, data: receipt,
    ...(code === "ok" ? {} : { error: { code, message, ...(refusal ? { hint: `refusal: ${refusal}` } : {}) } }),
    human: () => {
      if (code !== "ok") {
        console.error(`lares delete: ${message}`);
        if (refusal) for (const entry of read?.acts ?? []) console.error(`  would ${actLine(entry)}`);
        return;
      }
      console.log(`removed: ${title}`);
      for (const entry of read?.acts ?? []) console.log(`  ${actLine(entry)}`);
      for (const entry of read?.leaves ?? []) console.log(`  leaves ${entry.address ?? entry.title} (${entry.why})`);
      // A family's removal counts what left: tombstoned where a lower layer would surface, retracted where none would.
      const tombstoned = Array.isArray(receipt["tombstoned"]) ? (receipt["tombstoned"] as unknown[]).length : null;
      const retracted = Array.isArray(receipt["retracted"]) ? (receipt["retracted"] as unknown[]).length : null;
      if (tombstoned !== null || retracted !== null) console.log(`  tombstoned ${tombstoned ?? 0}${retracted ? ` · retracted ${retracted}` : ""}`);
      const covered = wordsOf(receipt["covered"]);
      if (covered !== null) console.log(`  ${covered}`);
      const mentions = wordsOf(receipt["mentions"]);
      if (mentions !== null) console.log(`  ${mentions}`);
      if (typeof receipt["note"] === "string") console.log(`  ! ${receipt["note"]}`);
      if (typeof receipt["bag"] === "string") console.log(`  in ${receipt["bag"]}${landedFace(receipt)}`);
      if (receipt["hash"]) console.log(`  base: ${receipt["hash"]}`);
      if (receipt["canonicalHash"]) console.log(`  base: ${receipt["canonicalHash"]} (carrier)`);
    },
  });
  return exitFor(code);
}

function printRename(args: ParsedArgs, params: Record<string, unknown>, ran: Ran): number {
  const dry = printDry(args, ran);
  if (dry !== null) return dry;
  const receipt = ran.output;
  const title = placeIn(receipt, String(receipt["title"] ?? params["title"] ?? ""));
  const decision = String(receipt["decision"] ?? "");
  const code = decision === "renamed" ? "ok" : decision === "conflict" ? "conflict" : decision === "absent" ? "not-found" : "verb-error";
  const refusal = decision === "refused" && typeof receipt["refusal"] === "string" ? receipt["refusal"] : null;
  const message = decision === "conflict" ? `conflict: the record moved past ${params["base"] ?? "the base"}; it reads ${receipt["hash"] ?? "absent"} now`
                : decision === "absent" ? missSaid(receipt, title)
                : refusal ? String(receipt["why"] ?? `${refusal}: ${title}`) : `${decision}: ${title}`;
  const relinked = (receipt["relinkedAddresses"] ?? receipt["relinked"] ?? []) as string[];
  emit(args, {
    ok: code === "ok", requestId: ran.requestId, data: receipt,
    ...(code === "ok" ? {} : { error: { code, message, ...(refusal ? { hint: `refusal: ${refusal}` } : {}) } }),
    human: () => {
      if (code !== "ok") { console.error(`lares rename: ${message}`); return; }
      console.log(`renamed: ${title} -> ${addressIn(receipt, addressIn(receipt, String(receipt["to"] ?? params["to"] ?? ""), "toAddress"), "toStands")}`);
      console.log(`  forwarder stands at ${title}`);
      for (const name of relinked) console.log(`  relinked ${name}`);
      const mentions = wordsOf(receipt["mentions"]);
      if (mentions !== null) console.log(`  ${mentions}`);
      if (typeof receipt["note"] === "string") console.log(`  ! ${receipt["note"]}`);
      if (typeof receipt["skipped"] === "number") console.log(`  skipped ${receipt["skipped"]} stay-home referrer(s): each keeps its fields`);
      if (typeof receipt["withheld"] === "number") console.log(`  withheld ${receipt["withheld"]} record(s) this face may not read: counted, never named`);
      if (receipt["hash"]) console.log(`  base: ${receipt["hash"]}`);
    },
  });
  return exitFor(code);
}
