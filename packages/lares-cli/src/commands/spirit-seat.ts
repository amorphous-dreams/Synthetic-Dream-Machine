/**
 * `lares spirit seat work=<slug> body=<codex|claude-cli|agent> [current=<family>/<model>] [depth=<n>] [bench=<dir>]` — ONE CAST SEATS A LANE
 * (lar:///ha.ka.ba/kahua/memory/work/seat-by-intent#/the-bench-carries-the-seat).
 *
 * The cast picks a bench (the one `bench=` names, else the first clean, provisioned host bench the selection seam answers,
 * naming each it skipped and why), names the next free instance `<work>#<n>`, mints the mandate (keyed by its own hash, its
 * workdir the bench and its work the work doc), lands a starter shrine where none answers the pet (so a first `spirit ah`
 * never refuses `spirit-unknown`), forks the instance's stream, writes the seat card into the bench (`.lares/seat`, bound to
 * the bench path) and mirrors it on the memory stage (`seat/<pet>/<n>`). The card carries om: every later `lares` call inside
 * the bench reads it and stamps as the seat. One bench holds one seat: a bench whose card already stands refuses
 * `seat-standing` before anything mints.
 *
 * The host benches stay behind one selection seam (`tools/seat-bench.mjs`) until forge-managed benches land; this door reads
 * that seam and hands it the git and provisioning reads, each of which a suite seams.
 */
import { execFile, spawn } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { repoRoot } from "@lararium/mesh/node";
import { sharedClaim, touchesOf } from "@lararium/mesh/wave-crest";
import { PET_NAME, SHRINE_SLOTS, SpiritRefusal, fieldsAndHashOf, shq } from "@lararium/mesh/spirit-shrine";
import { spiritOf } from "@lararium/mesh/spirit-stack";
import { refLine, type MandateField } from "@lararium/mesh/spirit-summons";
import { dialTitle, dialsOf, settleDials } from "@lararium/tw5/flowstate-dials";
import { appendCurrent, currentLine, launchOfCurrent, qualifyCurrent, wakeLineOf } from "@lararium/tw5/seat-wake";
import { oldStreamRootOf, streamRootOf } from "@lararium/tw5/stream-entries";
import { stagePathOf, stagePrefixFilter, stageTitleOf, stageTitlesOf, startsWithStage } from "@lararium/mesh/stage-roots";
import { workStanding } from "../wake-reads.js";
import { emit } from "../render.js";
import { IN_CONTAINER_ENV, envValue, surfaceEnvPath } from "../surface-env.js";
import { DoorUsage, wordOf } from "./door-call.js";
import { hostBench, type CutBench } from "./spirit-summon.js";
import { forkStream, mandateAt, writeMandate, type SummonCtx } from "./spirit-summon.js";
import { BEARING, CURRENT_FAMILIES, DEFAULT_GESTURE, GESTURES, defaultBearing, holderOf, sessionOf, DEPTH_CEILING, SEAT_BODIES, cardPathOf, cardText, findSeat, bearingOfWord, revokeCard, revokeStreamCard, SEAT_CARD_ENV, seatHere, streamCardOf, streamCardPathOf, writeStreamCard, type SeatFound, rewriteCard, seatMirrorOf, steerCard, type Steer, seatNamed, seatStamp, wakeBundle, writeCard, type SeatBody, type SeatCard } from "../seat-card.js";
import type { ParsedArgs } from "../parse-args.js";

const exec = promisify(execFile);
const RECIPE = "default";
/** The most instances one work counts up through before the cast refuses (a runaway loop reads as a fault, never a seat). */
const INSTANCE_CEILING = 999;

/** The host reads a seat cast takes; a suite names its own, so no test touches a real checkout. */
export interface SeatSeams {
  /** The bench's tracked changes (`git status --short --untracked-files=no`); empty reads clean. */
  readonly benchStatus?: (bench: string) => Promise<string>;
  /** The branch the bench stands on. */
  readonly benchBranch?: (bench: string) => Promise<string>;
  /** The host benches the selection seam walks, in order. */
  readonly benches?: () => Promise<string[]>;
  /** Ready a bench, or throw naming why it cannot stand ready. */
  readonly provision?: (bench: string) => Promise<void>;
  /** The boot seed's bytes the wake bundle carries whole. */
  readonly seed?: () => string;
  /** The working directory a hand-back walks up from. */
  readonly cwd?: () => string;
  /** The env a hand-back or close reads its card name from (LARES_SEAT_CARD); absent reads the process's own. */
  readonly env?: NodeJS.ProcessEnv;
  /**
   * HUM AT LANDING: once the lane lands, the Aftermath lifts the instance's lessons into the shrine and folds the spent lines
   * (`spirit hum`). The hand-back calls it and records what it answers on the mirror. The default reads the lane's own
   * Aftermath review (`landingHum`): `folded` where that review leaves nothing owed, `owed` otherwise.
   */
  readonly landingHum?: (card: SeatCard, record: string) => Promise<"owed" | "folded">;
  /**
   * THE HOST BRIDGE (seat-by-intent): the host half forwards the bridged half of a cast or hand-back to the vessel through this
   * seam. Present, the door stands on the host side; absent, the host side stands where no house root is named and no
   * container flag stands (the host's own shell), and the vessel's own run reads neither.
   */
  readonly bridge?: SeatBridge;
  /** THE FORGE CUTS THE BENCH: ask the forge for one bench of a branch from the library mirror; a suite names a stub. */
  readonly cutBench?: CutBench;
  /** The host path of a bench the forge cut (the forge's `/forge/benches` binds the house's `forge/benches`); the live read needs `LARES_HOUSE`. */
  readonly hostPath?: (forgePath: string) => string;
}

/** The forge's bench root as the forge sees it, and the host place it binds (`$LARES_HOUSE/forge/benches`). */
export const FORGE_BENCHES = "/forge/benches";
/** Where a Spirit seats with no worktree: the working directory its current launches in (the forge's own home). */
export const FORGE_HOME = "/home/forge";
const PLACELESS_ROOT = "/place";

/**
 * WHERE THE CARD SEATS (the ruling): `place=bench:<name>` (a forge bench cuts a worktree) · `herm` (metabolism) · `hearth` (survey, scout, read) ·
 * `lanai` (talk story, wayfinding) · `shrine:<pet>` (one Spirit's own memory). Only the bench cuts a worktree; the rest seat with none.
 */
export type Place = { readonly kind: "bench"; readonly name: string } | { readonly kind: "herm" | "hearth" | "lanai" } | { readonly kind: "shrine"; readonly pet: string };

export function placeOf(word: string): Place | null {
  if (word === "herm" || word === "hearth" || word === "lanai") return { kind: word };
  const m = /^(bench|shrine):(.+)$/.exec(word);
  if (m === null) return null;
  if (m[1] === "bench") return /^[a-z0-9][a-z0-9-]*$/.test(m[2]!) ? { kind: "bench", name: m[2]! } : null;
  return PET_NAME.test(m[2]!) ? { kind: "shrine", pet: m[2]! } : null;
}

/** The bench path a placeless seat carries on its card (it names no directory; its current launches in the forge's home). */
export const placelessBench = (place: Place): string => `${PLACELESS_ROOT}/${place.kind === "shrine" ? `shrine-${place.pet}` : place.kind}`;
export const isPlaceless = (bench: string): boolean => bench.startsWith(`${PLACELESS_ROOT}/`);

/** The surface env file's text (`~/.lares/lares-surface.env`, the file the shim reads); null where none stands. */
function surfaceEnvText(env: NodeJS.ProcessEnv): string | null {
  const file = surfaceEnvPath(env);
  try { return file ? readFileSync(file, "utf8") : null; } catch { return null; }
}

/** The host house the forge binds: LARES_HOUSE from the environment, else from the surface env file; none named refuses with its cure. */
export function forgeHouseOf(env: NodeJS.ProcessEnv = process.env, envText: string | null = surfaceEnvText(env), forgePath = "a bench"): string {
  const house = envValue("LARES_HOUSE", env, envText);
  if (house === "") throw new SpiritRefusal("seat-forge-unplaced", `seat-forge-unplaced: the forge cuts ${forgePath} this host cannot find; name the house the forge binds: export LARES_HOUSE=<host house root>, or set it in ~/.lares/lares-surface.env (its forge/benches holds the forge's /forge/benches)`, 4);
  return house;
}

/** The host path of a forge bench: its `/forge/benches` root swaps for the house's `forge/benches`; no house named refuses with its cure. */
export function hostBenchOf(forgePath: string, env: NodeJS.ProcessEnv = process.env, envText: string | null = surfaceEnvText(env)): string {
  if (!forgePath.startsWith(`${FORGE_BENCHES}/`)) return forgePath;
  return join(forgeHouseOf(env, envText, forgePath), "forge", "benches", forgePath.slice(FORGE_BENCHES.length + 1));
}

/** One forwarded call: its exit code and its stdout where `capture` was asked (a hand-back lets the vessel's words pass through). */
export type SeatBridge = (argv: readonly string[], capture: boolean) => Promise<{ code: number; out: string }>;

/** True where this process stands on the host: a bridge seam, or no house root and no container flag in the environment. */
export function hostSideOf(args: ParsedArgs, seams: SeatSeams, env: NodeJS.ProcessEnv = process.env): boolean {
  if (args.options["bridged"] !== undefined) return false;
  if (seams.bridge !== undefined) return true;
  return (env["LAR_ROOT"] ?? "").trim() === "" && (env[IN_CONTAINER_ENV] ?? "").trim() === "";
}

const pack = (value: unknown): string => Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
const unpack = <T>(word: string): T => JSON.parse(Buffer.from(word, "base64url").toString("utf8")) as T;

/** The default bridge: this same CLI re-run with the bridged option, which the host router forwards into the vessel. */
const liveBridge: SeatBridge = (argv, capture) => new Promise((done) => {
  const child = spawn(process.execPath, [process.argv[1] ?? "lares", ...argv], { stdio: ["inherit", capture ? "pipe" : "inherit", "inherit"] });
  let out = "";
  child.stdout?.on("data", (d: Buffer) => { out += d.toString(); });
  child.on("error", () => done({ code: 127, out }));
  child.on("exit", (code) => done({ code: code ?? 1, out }));
});

/** The argv a parsed call rides as: the verb, its positionals, then each option and flag as a `name=value` word. */
function argvOf(args: ParsedArgs, over: Readonly<Record<string, string>>, forceJson: boolean): string[] {
  const options = { ...args.options, ...over };
  return [args.command ?? "spirit", ...args.positional, ...Object.entries(options).map(([k, v]) => `${k}=${v}`), ...Object.entries(args.flags).filter(([k]) => !forceJson || k !== "json").map(([k, v]) => `${k}=${v}`), ...(forceJson ? ["json=true"] : [])];
}


/** The slice of the Aftermath's exported preview this hum reads. */
interface HumPreview { readonly rows?: ReadonlyArray<{ readonly decision: string }>; readonly stops?: readonly unknown[]; readonly offers?: readonly unknown[] }

/**
 * HUM AT LANDING: the lane's own Aftermath review answers it. The hum reads the landing's invitation and the lane's review request
 * (`aftermath/<lane>`), reads the Aftermath's exported preview through the wiki filter, and, where the preview leaves offers or
 * stops standing, calls the review hand once (`review`, the host's `memory-ash review`, idempotent) so each offer registers
 * and each stop reaches its resolver. It answers `folded` only where the review leaves nothing owed: no row awaiting a yes
 * or a burn, no open stop, no offer pending review. Every other state answers `owed`, and a read or hand that fails answers
 * `owed` too, since a lesson never folds on a guess.
 */
export async function landingHum(ctx: Pick<SummonCtx, "door">, card: SeatCard, review?: (lane: string, request: string, stream: string) => Promise<void>): Promise<"owed" | "folded"> {
  const lane = card.pet;
  // BOTH ROOTS read: the record stands under the new root or under the prior era's.
  const standingAt = async (path: string): Promise<{ title: string; read: ReturnType<typeof fieldsAndHashOf> }> => {
    let last = { title: stageTitleOf(path), read: fieldsAndHashOf({}) };
    for (const title of stageTitlesOf(path)) { last = { title, read: fieldsAndHashOf(await ctx.door("hum", "tiddler-get", { recipe: RECIPE, title })) }; if (last.read.hash !== null) return last; }
    return last;
  };
  try {
    const asked = await standingAt(`aftermath/${lane}`);
    const request = asked.title;
    const invitation = (await standingAt(`aftermath-invitation/${lane}`)).read;
    if (invitation.hash === null || invitation.fields["aftermath-status"] !== "landed") return "owed";
    if (asked.read.hash === null) return "owed";
    const read = async (): Promise<HumPreview | null> => {
      const page = await ctx.door("hum", "wiki-filter", { recipe: RECIPE, filter: `[[${request}]] +[lares.aftermath[preview]]` });
      const rows = (page as { titles?: unknown }).titles;
      return Array.isArray(rows) && rows.length === 1 && typeof rows[0] === "string" ? JSON.parse(rows[0]) as HumPreview : null;
    };
    let plan = await read();
    if (plan === null) return "owed";
    if (((plan.offers?.length ?? 0) > 0 || (plan.stops?.length ?? 0) > 0) && review !== undefined) {
      await review(lane, request, card.instance);
      plan = await read();
      if (plan === null) return "owed";
    }
    const standing = (plan.rows ?? []).some((r) => r.decision !== "retain") || (plan.stops?.length ?? 0) > 0 || (plan.offers?.length ?? 0) > 0;
    return standing ? "owed" : "folded";
  } catch {
    return "owed";
  }
}

/** The review hand's default: the host tool, run once for the lane (`node tools/memory-ash.mjs review`). */
const reviewByTool = async (_lane: string, request: string, stream: string): Promise<void> => {
  await exec(process.execPath, [join(repoRoot, "tools", "memory-ash.mjs"), "review", `request=${request}`, `stream=${stream}`]);
};

/** The seat a hand-back returns from: its card, its bench, and its strand (the exit from inside, the pipe where a summoner relays). */
export interface SeatReturn { readonly card: SeatCard; readonly bench: string; readonly strand: "exit" | "pipe"; /** Read off the host half's word: the vessel holds no card file to find or revoke. */ readonly bridged?: true; /** The closing stream's holder the host half read (its card stays on the host); absent where the card's own speaks. */ readonly holder?: string; /** The card file the call read: the seat card, or a stream's card beside it. */ readonly at?: string }

/**
 * WHICH SEAT HANDS BACK: `bench=` names it (a summoner relaying the body's last report reads as the pipe), else the walk from
 * the working directory (the instance itself, the exit). A walk that finds no seat answers nobody, and why.
 */
export function seatReturnOf(args: ParsedArgs, seams: SeatSeams = {}): SeatReturn | { readonly nobody: string } {
  const carried = wordOf(args.options["bridged"]);
  if (carried !== null) return { ...unpack<SeatReturn>(carried), bridged: true };
  const named = wordOf(args.options["bench"]);
  const from = named === null ? (seams.cwd ?? (() => process.cwd()))() : resolve(named);
  // THE BODY'S OWN CARD: from inside, LARES_SEAT_CARD decides before the walk, so a stream's card names the stream that closes.
  const env = seams.env ?? process.env;
  let found: SeatFound | null;
  try { found = named === null ? seatHere(from, env) : findSeat(from); }
  catch (e) { return { nobody: (e as Error).message }; }
  if (found === null || found.kind !== "seat" || (named !== null && found.bench !== from)) {
    const stamp = seatStamp(found !== null && found.kind === "seat" && named !== null && found.bench !== from ? null : found, from);
    return { nobody: "nobody" in stamp ? stamp.nobody : `no seat card stands at ${from}` };
  }
  const card = (env[SEAT_CARD_ENV] ?? "").trim();
  return { card: found.card, bench: found.bench, strand: named === null ? "exit" : "pipe", at: named === null && card !== "" ? resolve(card) : cardPathOf(found.bench) };
}

/** Revoke the seat: the card leaves its bench, the mirror records the hand-back, its strand and the hum the landing owes. */
export async function revokeSeat(ctx: Pick<SummonCtx, "door" | "now">, seat: SeatReturn, record: string, seams: SeatSeams = {}): Promise<{ revoked: true; strand: "exit" | "pipe"; hum: "owed" | "folded" }> {
  const hum = await (seams.landingHum ?? ((card) => landingHum(ctx, card, reviewByTool)))(seat.card, record);
  if (seat.bridged !== true) { revokeCard(seat.bench); if (seat.at !== undefined) revokeStreamCard(seat.at); }
  await ctx.door("handback", "tiddler-put", { recipe: RECIPE, title: seat.card.mirror, fields: { status: "revoked", "revoked-at": ctx.now().toISOString(), handback: record, strand: seat.strand, hum } });
  return { revoked: true, strand: seat.strand, hum };
}

/**
 * HOW STREAMS COUNT ON A CARD (lar:///ha.ka.ba/kahua/memory/work/last-close): each stream reads as a holder, `<pet>:<gesture>`.
 * The card's own holder stands one stream from the mint; each `started` line of the mirror's `currents` stands one more for its
 * gesture (the mint's own line folds into the card's one); the closer always stands at least one, so a body summoned by hand
 * still closes. Each `closed` line of the mirror ends one stream of its holder. Answers what still stands open once `closer`
 * closes, in first-seen order, or null where the closer's streams all stand closed already.
 */
export function openStreamsOf(card: Pick<SeatCard, "pet" | "holder">, mirror: Readonly<Record<string, unknown>>, closer: string): string[] | null {
  const counts = new Map<string, number>([[card.holder, 1]]);
  const started = new Map<string, number>();
  for (const line of String(mirror["currents"] ?? "").split("\n")) {
    const m = /^\S+ (\S+) \S+ started\b/.exec(line.trim());
    if (m) { const h = `${card.pet}:${m[1]}`; started.set(h, (started.get(h) ?? 0) + 1); }
  }
  for (const [h, n] of started) counts.set(h, Math.max(counts.get(h) ?? 0, n));
  counts.set(closer, Math.max(counts.get(closer) ?? 0, 1));
  const closed = new Map<string, number>();
  for (const line of String(mirror["closed"] ?? "").split("\n")) {
    const m = /^\S+ (\S+) closed$/.exec(line.trim());
    if (m) closed.set(m[1]!, (closed.get(m[1]!) ?? 0) + 1);
  }
  if ((closed.get(closer) ?? 0) >= counts.get(closer)!) return null;
  closed.set(closer, (closed.get(closer) ?? 0) + 1);
  return [...counts].filter(([h, n]) => n - (closed.get(h) ?? 0) > 0).map(([h]) => h);
}

/** The mirror's `closed` field with one more line: `<time> <holder> closed`. */
export const closedLine = (prior: unknown, at: string, holder: string): string => appendCurrent(String(prior ?? ""), `${at} ${holder} closed`);

/** What the cast borrows from the spirit door beside the summons context: the starter shrine's landing. */
export interface SeatCtx extends SummonCtx {
  /** Land the starter shrine for a pet no record answers; answers whether it landed or already stood. */
  readonly landShrine: (pet: string, words: string) => Promise<"put" | "standing">;
}

/** The launch cap a body's mandate names: an in-process Agent arm runs on the Claude body, so its mandate reads `claude-cli`. */
const CAP_OF: Readonly<Record<SeatBody, string>> = { codex: "codex-cli", "claude-cli": "claude-cli", agent: "claude-cli" };

const SCRATCH = (): string => join(homedir(), ".lares-scratch");

/** The selection seam, read from the checkout's tools (the forge's benches swap in behind it). */
async function selectionSeam(): Promise<{ hostBenches: (scratch: string) => Promise<string[]>; selectBench: (benches: string[], deps: { status: (b: string) => Promise<string>; provision: (b: string) => Promise<void>; skip: (b: string, why: string) => void }) => Promise<string> }> {
  return await import(pathToFileURL(join(repoRoot, "tools", "seat-bench.mjs")).href) as never;
}

/** The boot seed's bytes, read whole from the checkout this CLI runs from (the summon launcher reads the same file). */
const liveSeed = (): string => readFileSync(join(repoRoot, "bags", "lares", "ha.ka.ba", "lares", "api", "noosphere-boot.mem"), "utf8");

const liveStatus = async (bench: string): Promise<string> => (await exec("git", ["-C", bench, "status", "--short", "--untracked-files=no"])).stdout;
const liveBranch = async (bench: string): Promise<string> => (await exec("git", ["-C", bench, "branch", "--show-current"])).stdout.trim() || "(detached)";
/** A bench reads provisioned where its install stands; the cure provisions it through the floor, never inside this cast. */
const liveProvision = async (bench: string): Promise<void> => {
  if (!existsSync(join(bench, "node_modules"))) throw new Error(`no install stands; provision it through the floor: lares floor run -- node tools/provision-worktree.mjs --existing ${bench}`);
};

/** The seat a bench already holds, by its instance; null where none stands. */
function seatedBy(bench: string): string | null {
  const found = findSeat(bench);
  return found !== null && found.kind === "seat" && found.bench === resolve(bench) ? found.card.instance : null;
}

/** The starter shrine's words: the slot skeleton, its entry naming the seat that founded it. */
function starterWords(pet: string, work: string, at: string): string {
  return SHRINE_SLOTS.map(([slot, prompt]) => {
    const body = slot === "#/entry" ? `! ${pet} ~ a seated spirit's record\n\nFounded by \`lares spirit seat\` on ${at} for the work ${work}; each instance reads it at om, speaks at ah, folds at hum.` : prompt;
    return `<<~ ahu slot=\`${slot}\`>>\n\n${body}\n\n<<~/ahu>>`;
  }).join("\n\n");
}

/** True where the stage already holds the instance: its seat mirror, or any entry of its stream. */
async function instanceTaken(ctx: SeatCtx, pet: string, n: string): Promise<boolean> {
  // BOTH ROOTS read: an instance standing under the prior era's root stays taken.
  for (const title of stageTitlesOf(`seat/${pet}/${n}`)) if (fieldsAndHashOf(await ctx.door("seat", "tiddler-get", { recipe: RECIPE, title })).hash !== null) return true;
  const page = await ctx.door("seat", "wiki-filter", { recipe: RECIPE, filter: `[prefix[${streamRootOf(`${pet}#${n}`)}]limit[1]] [prefix[${oldStreamRootOf(`${pet}#${n}`)}]limit[1]]` });
  return Array.isArray(page["titles"]) && page["titles"].length > 0;
}

async function nextInstance(ctx: SeatCtx, pet: string): Promise<string> {
  for (let n = 1; n <= INSTANCE_CEILING; n++) if (!(await instanceTaken(ctx, pet, String(n)))) return String(n);
  throw new SpiritRefusal("seat-instances-full", `seat-instances-full: ${pet} holds ${INSTANCE_CEILING} instances on the stage; fold the spent ones (\`lares spirit hum ${pet}\`) before seating another`, 4);
}

/** The bench a cast seats on: the one named (clean and unseated, or a refusal by name), else the selection seam's pick. */
async function pickBench(args: ParsedArgs, seams: SeatSeams): Promise<{ bench: string; skipped: Array<{ bench: string; why: string }> }> {
  const status = seams.benchStatus ?? liveStatus;
  const provision = seams.provision ?? liveProvision;
  const named = wordOf(args.options["bench"]);
  if (named !== null) {
    const bench = resolve(named);
    if (!existsSync(bench) || !statSync(bench).isDirectory()) throw new DoorUsage(`bench= names no directory on this host (got "${named}")`);
    const held = seatedBy(bench);
    if (held !== null) throw new SpiritRefusal("seat-standing", `seat-standing: ${bench} already holds the seat ${held} (${cardPathOf(bench)}); one bench holds one seat. Hand it back first (\`lares spirit handback bench=${shq(bench)} file=-\`), or name another bench`, 4);
    if ((await status(bench)).trim() !== "") throw new SpiritRefusal("seat-bench-dirty", `seat-bench-dirty: ${bench} carries tracked changes; nothing minted. Commit or set them aside, or name another bench`, 4);
    return { bench, skipped: [] };
  }
  const seam = await selectionSeam();
  const all = seams.benches ? await seams.benches() : await seam.hostBenches(SCRATCH());
  const skipped: Array<{ bench: string; why: string }> = [];
  const open = all.filter((bench) => {
    const held = seatedBy(bench);
    if (held !== null) skipped.push({ bench, why: `holds seat ${held}` });
    return held === null;
  });
  try {
    const bench = await seam.selectBench(open, { status, provision, skip: (bench, why) => skipped.push({ bench, why }) });
    return { bench: resolve(bench), skipped };
  } catch {
    throw new SpiritRefusal("seat-bench-none", `seat-bench-none: no clean, provisioned, unseated bench stands (${skipped.map((s) => `${s.bench}: ${s.why}`).join("; ") || "none found"}); nothing minted. Name one: bench=<dir>`, 4);
  }
}

/** What the host half reads before the vessel mints: the bench's branch and the boot seed (the vessel holds neither). */
interface HostReads { readonly branch: string; readonly seed: string; readonly skipped: Array<{ bench: string; why: string }>; /** The branch the forge cuts a bench for (the vessel half asks it); absent where a host bench stands. */ readonly forge?: string; /** The place a seat takes with no worktree; absent otherwise. */ readonly placeless?: string }

/** The cast's two checked words: the work slug and the body. */
function castWords(args: ParsedArgs): { overlap: boolean; pet: string; body: SeatBody; model: string; depth: string | null; current: string; bearing: string; gesture: string; place: Place | null } {
  const pet = wordOf(args.options["work"]);
  if (pet === null || !PET_NAME.test(pet)) throw new DoorUsage(`work= names the work doc's slug (lower-case letters, digits, hyphens; got "${pet ?? ""}"): \`lares spirit seat work=<slug> body=${SEAT_BODIES.join("|")}\``);
  // `body=` keeps working alone; `current=<family>/<model>` names the default current (its family names the body where `body=` stands out).
  const asked = wordOf(args.options["current"]);
  const current = asked === null ? "auto" : asked === HAND_CURRENT ? HAND_CURRENT : qualifyCurrent(asked) ?? asked;
  const family = current === "auto" || current === HAND_CURRENT ? null : current.split("/")[0]!;
  if (family !== null && (CURRENT_FAMILIES[family] === undefined || !/^[a-z0-9]+\/[A-Za-z0-9._-]+$/.test(current))) throw new DoorUsage(`current= names a family and model as <family>/<model> (families: ${Object.keys(CURRENT_FAMILIES).join(", ")}), or auto (got "${current}")`);
  const body = wordOf(args.options["body"]) ?? (family === null ? (current === HAND_CURRENT ? "agent" : null) : CURRENT_FAMILIES[family]!);
  if (body === null || !(SEAT_BODIES as readonly string[]).includes(body)) throw new DoorUsage(`body= names the body the seat wakes in: ${SEAT_BODIES.join(", ")}, or current=<family>/<model> names it by its family (got "${body ?? ""}")`);
  const depth = wordOf(args.options["depth"]);
  if (depth !== null && !/^[1-9]\d?$/.test(depth) || Number(depth) > DEPTH_CEILING) throw new DoorUsage(`depth= names how many agents the arm admits at once, a whole number from 1 to ${DEPTH_CEILING} (got "${depth}")`);
  const bearing = wordOf(args.options["bearing"]) ?? defaultBearing(pet);
  if (!BEARING.test(bearing)) throw new DoorUsage(`bearing= names three dot-joined terms, heading.angle.dynamic (lower-case words or hyphen compounds; got "${bearing}")`);
  const gesture = wordOf(args.options["gesture"]) ?? DEFAULT_GESTURE;
  if (!(GESTURES as readonly string[]).includes(gesture)) throw new DoorUsage(`gesture= names the grant: ${GESTURES.join(", ")} (got "${gesture}")`);
  const placed = wordOf(args.options["place"]);
  const place = placed === null ? null : placeOf(placed);
  if (placed !== null && place === null) throw new DoorUsage(`place= names where the card seats: bench:<name>, herm, hearth, lanai or shrine:<pet> (got "${placed}")`);
  if (place !== null && wordOf(args.options["bench"]) !== null) throw new DoorUsage("place= and bench= name two seats; a host bench is bench=<dir>, a forge bench is place=bench:<name>");
  const askedModel = wordOf(args.options["model"]);
  // An agent body reports its model through `model=`; a forge body's model rides its `current=<family>/<model>`; a body that reports none reads `unreported`.
  const model = askedModel ?? (current === "auto" ? "unreported" : current);
  return { pet, overlap: wordOf(args.options["overlap"]) === "accept", body: body as SeatBody, depth, current, bearing, gesture, place, model };
}

/** What a cast answers, whole: the card, the skipped benches, the shrine's landing, the stream's fork and the wake. */
interface SeatAnswer { readonly card: SeatCard; /** The paths this work claims, the seats standing with theirs, and the overlaps `overlap=accept` seated past. */ readonly claims?: Claims; readonly skipped: Array<{ bench: string; why: string }>; readonly shrineLanded: boolean; readonly stream: string; readonly forked: string | null; readonly forkWhy: string | null; readonly wake: ReturnType<typeof wakeBundle>; /** What the forge answered the summons of the cast's current; absent where no launch ran. */ readonly launch?: SummonReceipt }

/** One current summoned into a seat: which, and what the forge launcher answered. */
export interface SummonReceipt { readonly gesture: string; readonly current: string; readonly cap: string; readonly model: string | null; readonly ok: boolean; readonly pid?: number | null; readonly log?: string; readonly code?: string; readonly message?: string }

/** What the host half asks of the vessel after it places a card (or finds one standing): launch this current in that seat. */
interface LaunchWord { readonly card: SeatCard; readonly gesture: string; readonly current: string }

/** Where a doors-only lanai seat's card stands in the forge's home: one dir per instance, so each card binds to the bench holding it. */
const LANAI_CARDS = `${FORGE_HOME}/.lares-places`;

/**
 * THE LANAI LAUNCH: a reader or surveyor seated at `place=lanai` starts doors-only (the lares door, no shell, no file tool). It
 * carries its card as text with the path the launch lands it at, so LARES_SEAT_CARD names a card that stands; any other cast adds nothing.
 */
export function doorsOnlyOf(card: SeatCard, gesture: string): { doorsOnly: true; seatCard: string; seatCardText: string } | Record<string, never> {
  if (card.bench !== placelessBench({ kind: "lanai" }) || (gesture !== "reader" && gesture !== "surveyor")) return {};
  const bench = `${LANAI_CARDS}/${card.instance.replace("#", "-")}`;
  return { doorsOnly: true, seatCard: cardPathOf(bench), seatCardText: Buffer.from(cardText({ ...streamCardOf(card, gesture), bench }), "utf8").toString("base64url") };
}

/** The current a hand starts: no launch, the mirror's line alone (`<time> <gesture> hand started`). */
export const HAND_CURRENT = "hand";

/** A joined stream on a host bench launches under its own stream card, so LARES_SEAT_CARD names the stream it closes as. */
export function streamLaunchOf(card: SeatCard, gesture: string): { seatCard: string } | Record<string, never> {
  return gesture === card.gesture || isPlaceless(card.bench) ? {} : { seatCard: streamCardPathOf(card, gesture) };
}

/**
 * THE CARD SUMMONS THE BODY: ask the forge launcher to start one current in the seat's bench, under the one wake line, and record
 * the receipt on the seat mirror's `currents` (each current the seat ever summoned, in order). A refused or lost launch leaves the
 * seat standing and says so on the record; the body stands unstarted, never assumed.
 */
export async function summonCurrent(ctx: Pick<SummonCtx, "door" | "now" | "launch">, card: SeatCard, gesture: string, current: string): Promise<SummonReceipt> {
  // A HAND CURRENT launches nothing: the body stands already, started by a hand, and its line alone holds its stream open.
  const { cap, model } = current === HAND_CURRENT ? { cap: HAND_CURRENT, model: null } : launchOfCurrent(current, CAP_OF[card.body]);
  const answer = current === HAND_CURRENT ? { ok: true as const, pid: null }
    : await ctx.launch({ cap, prompt: wakeLineOf(card), model, allowedTools: null, cwd: isPlaceless(card.bench) ? FORGE_HOME : card.bench, log: null, ...streamLaunchOf(card, gesture), ...doorsOnlyOf(card, gesture) });
  const prior = fieldsAndHashOf(await ctx.door("seat", "tiddler-get", { recipe: RECIPE, title: card.mirror })).fields["currents"] ?? "";
  await ctx.door("seat", "tiddler-put", { recipe: RECIPE, title: card.mirror, fields: { currents: appendCurrent(prior, currentLine(ctx.now().toISOString(), gesture, current, answer)), launch: answer.ok ? "started" : "refused" } });
  return answer.ok ? { gesture, current, cap, model, ok: true, pid: answer.pid, ...("log" in answer && answer.log !== undefined ? { log: answer.log } : {}) } : { gesture, current, cap, model, ok: false, code: answer.code, message: answer.message };
}

/** Where a cast seats: a host bench, a bench the forge cuts, or a place with no worktree. */
type Target =
  | { readonly kind: "host"; readonly bench: string; readonly skipped: Array<{ bench: string; why: string }> }
  | { readonly kind: "forge"; readonly branch: string }
  | { readonly kind: "placeless"; readonly bench: string };

/**
 * THE PLACE CHOOSES THE SEAT: `place=bench:<name>` asks the forge for a bench, any other place seats with no worktree, and a cast
 * naming neither picks a host bench; where no host bench stands (and `bench=` named none) the forge cuts one for `spirit/<work>`.
 */
async function targetOf(args: ParsedArgs, pet: string, place: Place | null, seams: SeatSeams): Promise<Target> {
  if (place?.kind === "bench") return { kind: "forge", branch: `spirit/${place.name}` };
  if (place !== null && place !== undefined) return { kind: "placeless", bench: placelessBench(place) };
  try { return { kind: "host", ...(await pickBench(args, seams)) }; }
  catch (e) {
    if (e instanceof SpiritRefusal && e.code === "seat-bench-none" && wordOf(args.options["bench"]) === null) return { kind: "forge", branch: `spirit/${pet}` };
    throw e;
  }
}

/** Ask the forge for one bench of a branch; a refusal reads as the cast's own, naming the forge's cure. */
async function cutFor(branch: string, seams: SeatSeams): Promise<string> {
  const cut = await (seams.cutBench ?? hostBench)(branch);
  if (!cut.ok) throw new SpiritRefusal("seat-forge-refused", `seat-forge-refused: ${cut.message}`, 4);
  return cut.bench;
}

/** The card lands in the forge's bench through the host path the forge binds; the card's own `bench` keeps the path the forge sees. */
function placeForgeCard(card: SeatCard, seams: SeatSeams): void {
  try { writeCard(card, (seams.hostPath ?? ((p) => hostBenchOf(p)))(card.bench)); }
  catch (e) {
    if (e instanceof SpiritRefusal) throw e;
    throw new SpiritRefusal("seat-standing", `seat-standing: the forge bench ${card.bench} already holds a seat or cannot take the card; the mandate ${card.mandate} stands unseated`, 4);
  }
}

/** The seats standing beside this cast, each with the paths its work record claims, and the claims this cast shares with them. */
interface Claims { readonly touches: string[]; readonly seats: Array<{ instance: string; touches: string[] }>; readonly overlaps: Array<{ instance: string; mine: string; theirs: string }> }

/**
 * CLAIMS NAME THEIR FILES (lar:///ha.ka.ba/kahua/memory/work/claims-name-files): the work record's `touches` field names the paths
 * or globs its lane changes. A seat reads every other pet's seated mirror, reads that seat's own work record, and where the two
 * claims share a path it refuses `seat-overlap` naming the other seat and the path, unless `overlap=accept`. A work naming no
 * touches claims nothing and refuses nothing; a revoked seat holds no claim; another instance of the same pet shares its work.
 */
async function claimsOf(ctx: SeatCtx, pet: string, accept: boolean): Promise<Claims> {
  const stands = async (title: string): Promise<boolean> => fieldsAndHashOf(await ctx.door("seat", "tiddler-get", { recipe: RECIPE, title })).hash !== null;
  const mine = touchesOf(String(fieldsAndHashOf(await ctx.door("seat", "tiddler-get", { recipe: RECIPE, title: await workStanding(pet, stands) })).fields["touches"] ?? ""));
  const seats: Claims["seats"] = [];
  const overlaps: Claims["overlaps"] = [];
  const page = await ctx.door("seat", "wiki-filter", { recipe: RECIPE, filter: stagePrefixFilter("seat/") });
  for (const title of Array.isArray(page["titles"]) ? (page["titles"] as string[]) : []) {
    const m = /^([^/]+)\/(\d+)$/.exec(startsWithStage(title, "seat/") ? (stagePathOf(title) ?? "").slice("seat/".length) : "");
    if (m === null || m[1] === pet) continue;
    const mirror = fieldsAndHashOf(await ctx.door("seat", "tiddler-get", { recipe: RECIPE, title })).fields;
    if (mirror["status"] !== "seated") continue;
    const theirs = touchesOf(String(fieldsAndHashOf(await ctx.door("seat", "tiddler-get", { recipe: RECIPE, title: await workStanding(m[1]!, stands) })).fields["touches"] ?? ""));
    if (theirs.length === 0) continue;
    const instance = String(mirror["instance"] ?? `${m[1]}#${m[2]}`);
    seats.push({ instance, touches: theirs });
    const shared = sharedClaim(mine, theirs);
    if (shared !== null) overlaps.push({ instance, ...shared });
  }
  if (overlaps.length > 0 && !accept) {
    const o = overlaps[0]!;
    throw new SpiritRefusal("seat-overlap", `seat-overlap: ${o.instance}'s work touches ${o.theirs}, which this work's ${o.mine} shares; nothing seated. Narrow a record's touches, wait for that seat to close, or seat past it knowingly: lares spirit seat work=${pet} overlap=accept`, 4);
  }
  return { touches: mine, seats, overlaps };
}

/**
 * MINT ONE SEAT on the house's side of the wall: the instance, the mandate, the starter shrine, the stream's fork, the card (its
 * placing handed to `place`, which a host cast writes into the bench and a bridged cast leaves to the host half) and the mirror.
 */
async function mintSeat(ctx: SeatCtx, pet: string, words: { overlap?: boolean; body: SeatBody; depth: string | null; current: string; model?: string; bearing: string; gesture: string; place?: Place | null }, bench: string, reads: HostReads, place: (card: SeatCard) => void): Promise<SeatAnswer> {
  const { body, current, bearing, gesture } = words;
  const claims = await claimsOf(ctx, pet, words.overlap === true);
  // DEPTH: the cast's own word, else the depth dial's row in the daemon-face wiki (`auto`, or no row, reads 1).
  const depthRow = fieldsAndHashOf(await ctx.door("seat", "tiddler-get", { recipe: RECIPE, title: dialTitle("depth") })).fields;
  const dialed = dialsOf({ get: (t) => (t === dialTitle("depth") ? { value: String(depthRow["value"] ?? "") } : undefined) }).depth;
  const depth = words.depth ?? String(settleDials({ reach: "auto", depth: dialed, pace: "auto" }, {}).depth);
  const n = await nextInstance(ctx, pet);
  const tag = `${pet}#${n}`;
  const work = await workStanding(pet, async (title) => fieldsAndHashOf(await ctx.door("seat", "tiddler-get", { recipe: RECIPE, title })).hash !== null);
  const at = ctx.now().toISOString();
  const { branch } = reads;
  // THE MANDATE, keyed by its own hash: who wakes, in which bench, on which work, and the cap its body launches by.
  const covered: Partial<Record<MandateField, string>> = {
    pet, instance: n, offerer: ctx.summoned() ?? "hand", "launch-cap": CAP_OF[body], workdir: bench, work, branch: branch === "(detached)" ? "" : branch,
    "handback-shape": "the seat card's hand-back: lares spirit handback file=- from inside the bench",
  };
  const minted = await writeMandate(ctx, covered, `Seat ${tag} carries ${work} on the bench ${bench} (body ${body}). Read the work doc whole; every lares call inside the bench stamps as ${tag}; hand back through lares spirit handback.`);
  const mandate = await mandateAt(ctx, "seat", minted.uri, minted.hash);
  const shrine = await ctx.landShrine(pet, starterWords(pet, work, at));
  const fork = await forkStream(ctx, mandate, ctx.summoned(), null);
  const card: SeatCard = {
    instance: tag, pet, n, work, body, model: words.model ?? (current === "auto" ? "unreported" : current), bench, branch, stream: tag, holder: holderOf(pet, gesture),
    mandate: refLine(minted.uri, minted.hash), shrine: spiritOf(pet), mirror: seatMirrorOf(pet, n), seated: at, depth, current, bearing, gesture, session: sessionOf(pet, bench, bearing),
  };
  place(card);
  await ctx.door("seat", "tiddler-put", { recipe: RECIPE, title: card.mirror, text: cardText(card), fields: { ...card, tags: "seat", status: "seated", description: `seat ${tag}: ${work} on ${bench}`, ...(claims.touches.length > 0 ? { touches: claims.touches.join(" ") } : {}) } });
  // WAKE IS ONE BUNDLE: the launcher hands it to its body as it stands; the familiar writes no brief.
  return { card, claims, skipped: reads.skipped, shrineLanded: shrine === "put", stream: fork.stream ?? tag, forked: fork.title, forkWhy: fork.why ?? null, wake: wakeBundle(card, reads.seed) };
}

/** The cast's answer, in the words a terminal reads. */
function printSeat(args: ParsedArgs, a: SeatAnswer): void {
  const { card, skipped, wake } = a;
  emit(args, {
    ok: true, data: { ...card, ...(a.claims === undefined ? {} : { touches: a.claims.touches, seats: a.claims.seats, overlaps: a.claims.overlaps }), skipped, shrineLanded: a.shrineLanded, stream: a.stream, forked: a.forked, wake, ...(a.launch === undefined ? {} : { launch: a.launch }) },
    human: () => console.log([
      `seated: ${card.session} (${card.body}; trace ${card.instance}) on ${card.bench}${card.branch ? ` @ ${card.branch}` : ""}`,
      ...skipped.map((s) => `  skipped ${s.bench}: ${s.why}`),
      `  mandate: ${card.mandate}`,
      `  card: ${cardPathOf(card.bench)} · mirror: ${card.mirror}`,
      `  shrine: ${card.shrine}${a.shrineLanded ? " (a starter landed)" : ""}`,
      ...(a.claims === undefined || a.claims.touches.length === 0 ? [] : [`  touches: ${a.claims.touches.join(" ")}`]),
      ...(a.claims?.seats ?? []).map((t) => `  beside ${t.instance}: ${t.touches.join(" ")}`),
      ...(a.claims?.overlaps ?? []).map((o) => `  overlap accepted: ${o.instance} holds ${o.theirs}, shared with ${o.mine}`),
      `  stream: ${card.instance}${a.forked === null ? ` (no fork: ${a.forkWhy ?? "nothing landed"})` : ` forks at ${a.forked}`}`,
      ...(a.launch === undefined ? [] : [a.launch.ok ? `  summoned: ${a.launch.gesture} ${a.launch.current} (${a.launch.cap}${a.launch.model === null ? "" : ` ${a.launch.model}`}) pid ${a.launch.pid ?? "unknown"}${a.launch.log === undefined ? "" : `; its stream and exit code hold at ${a.launch.log}`}` : `  summon refused: ${a.launch.code}: ${a.launch.message ?? ""}`]),
      `  every lares call inside the bench stamps as ${card.instance}; the seat ends by: lares spirit handback file=- (from inside the bench)`,
      `  wake (${card.body}${wake.argv === null ? ", the prompt below carries the seed ahead of it" : ", the seed rides the launch"}):`,
      ...wake.text.split("\n").map((l) => `    ${l}`),
    ].join("\n")),
  });
}

/** THE CARD LANDS LAST ON THE HOST: a bench another cast seated between the read and now refuses by name. */
function placeCard(card: SeatCard): void {
  try { writeCard(card); }
  catch {
    const held = seatedBy(card.bench);
    throw new SpiritRefusal("seat-standing", `seat-standing: ${card.bench} took the seat ${held ?? "of another cast"} while this cast minted ${card.instance}; the mandate ${card.mandate} stands unseated. Name another bench: bench=<dir>`, 4);
  }
}

/**
 * A READER JOINS A STANDING SEAT: a cast of `gesture=reader` for a work whose seat already stands (the bench `bench=` names, else
 * the one the walk from the working directory finds) adds a second current to that seat and its stream; nothing new mints.
 * Any other cast reads null and seats as it always has.
 */
export function joinOf(args: ParsedArgs, pet: string, gesture: string, seams: SeatSeams): { card: SeatCard } | null {
  if (gesture !== "reader") return null;
  const named = wordOf(args.options["bench"]);
  const from = named === null ? (seams.cwd ?? (() => process.cwd()))() : resolve(named);
  const found = findSeat(from);
  if (found === null || found.kind !== "seat" || found.card.pet !== pet || (named !== null && found.bench !== from)) return null;
  return { card: found.card };
}

/** What the host half of a launch carries to the vessel, beside the bench reads of a cast. */
interface Bridged extends Partial<HostReads> { readonly launch?: LaunchWord }

/** `lares spirit seat work=<slug> body=<body> [bench=<dir>]` where the house root stands: mint, seat and mirror one lane, then summon its current. */
export async function seatLane(args: ParsedArgs, ctx: SeatCtx, seams: SeatSeams = {}): Promise<number> {
  const { pet, ...words } = castWords(args);
  // THE BRIDGED HALF (the vessel's): the host half read the bench, its branch and the seed, and writes the card after this answers.
  const carried = wordOf(args.options["bridged"]);
  if (carried !== null) {
    const word = unpack<Bridged>(carried);
    if (word.launch !== undefined) {
      const launch = await summonCurrent(ctx, word.launch.card, word.launch.gesture, word.launch.current);
      emit(args, { ok: true, data: { launch } as unknown as Record<string, unknown>, human: () => {} });
      return 0;
    }
    const reads = word as HostReads;
    const bench = reads.forge !== undefined ? await cutFor(reads.forge, seams) : reads.placeless ?? wordOf(args.options["bench"]);
    if (bench === null) throw new DoorUsage("a bridged cast names the bench the host half chose: bench=<dir>");
    const answer = await mintSeat(ctx, pet, words, bench, reads, () => {});
    emit(args, { ok: true, data: answer as unknown as Record<string, unknown>, human: () => {} });
    return 0;
  }
  const joined = joinOf(args, pet, words.gesture, seams);
  if (joined !== null) {
    const at = writeStreamCard(joined.card, words.gesture);
    const launch = await summonCurrent(ctx, joined.card, words.gesture, words.current);
    printSeat(args, { card: joined.card, skipped: [], shrineLanded: false, stream: joined.card.stream, forked: null, forkWhy: "a joined current shares the seat's stream", wake: wakeBundle({ ...joined.card, depth: String(Math.max(Number(joined.card.depth), 2)) }, (seams.seed ?? liveSeed)(), 2, at), launch });
    return 0;
  }
  const target = await targetOf(args, pet, words.place, seams);
  const seed = (seams.seed ?? liveSeed)();
  const [bench, reads, placeIt]: [string, HostReads, (card: SeatCard) => void] =
    target.kind === "host" ? [target.bench, { branch: await (seams.benchBranch ?? liveBranch)(target.bench), seed, skipped: target.skipped }, placeCard]
    : target.kind === "forge" ? [await cutFor(target.branch, seams), { branch: target.branch, seed, skipped: [] }, (card) => placeForgeCard(card, seams)]
    : [target.bench, { branch: "", seed, skipped: [] }, () => {}];
  const answer = await mintSeat(ctx, pet, words, bench, reads, placeIt);
  printSeat(args, { ...answer, launch: await summonCurrent(ctx, answer.card, words.gesture, words.current) });
  return 0;
}

/** One bridged call whose last stdout line parses as the vessel's answer; a refusal prints and answers its exit code. */
async function bridgeSaid<T>(args: ParsedArgs, over: Readonly<Record<string, string>>, seams: SeatSeams, say = true): Promise<{ data: T } | { exit: number }> {
  const answer = await (seams.bridge ?? liveBridge)(argvOf(args, over, true), true);
  type Said = { ok?: boolean; data?: T; error?: { code?: string; message?: string } };
  const said = ((): Said | null => { try { return JSON.parse(answer.out.trim().split("\n").filter(Boolean).pop() ?? "") as Said; } catch { return null; } })();
  if (answer.code !== 0 || said?.ok !== true || said.data === undefined) {
    const message = said?.error?.message ?? (answer.out.trim() || `the vessel answered exit ${answer.code} and no reading`);
    if (say) emit(args, { ok: false, error: { code: said?.error?.code ?? "seat-bridge-refused", message }, human: () => console.error(`lares spirit seat: ${message}`) });
    return { exit: answer.code !== 0 ? answer.code : 1 };
  }
  return { data: said.data };
}

/**
 * THE HOST HALF OF A CAST (seat-by-intent, the first live cast): the verb forwards into the vessel, where a host bench path
 * names no directory. So the bench choice, the branch and seed reads, and the `.lares/seat` card stay here on the host; the
 * mandate, instance, shrine and mirror ride the door through the bridged half, which answers the card and the card lands in the bench.
 * THE CARD THEN SUMMONS ITS BODY: a second bridged call asks the forge to start the cast's current in the placed bench and records
 * the receipt on the mirror. A reader's cast onto a standing seat skips the mint and makes that second call alone.
 */
export async function seatOnHost(args: ParsedArgs, seams: SeatSeams = {}): Promise<number> {
  const { pet, ...words } = castWords(args);
  const joined = joinOf(args, pet, words.gesture, seams);
  if (joined !== null) {
    // The stream's card lands on the host before the launch, so the body's LARES_SEAT_CARD names a card that stands.
    const at = writeStreamCard(joined.card, words.gesture);
    const said = await bridgeSaid<{ launch: SummonReceipt }>(args, { bridged: pack({ launch: { card: joined.card, gesture: words.gesture, current: words.current } }) }, seams);
    if ("exit" in said) return said.exit;
    printSeat(args, { card: joined.card, skipped: [], shrineLanded: false, stream: joined.card.stream, forked: null, forkWhy: "a joined current shares the seat's stream", wake: wakeBundle({ ...joined.card, depth: String(Math.max(Number(joined.card.depth), 2)) }, (seams.seed ?? liveSeed)(), 2, at), launch: said.data.launch });
    return 0;
  }
  const target = await targetOf(args, pet, words.place, seams);
  // The card lands through the house the forge binds: a host that cannot name it refuses before the forge cuts or anything mints.
  if (target.kind === "forge" && seams.hostPath === undefined) forgeHouseOf();
  const seed = (seams.seed ?? liveSeed)();
  // THE VESSEL HALF ASKS THE FORGE where a forge bench is wanted: the host reaches no compose network, and the forge answers the path it sees.
  const reads: HostReads = target.kind === "host" ? { branch: await (seams.benchBranch ?? liveBranch)(target.bench), seed, skipped: target.skipped }
    : target.kind === "forge" ? { branch: target.branch, seed, skipped: [], forge: target.branch }
    : { branch: "", seed, skipped: [], placeless: target.bench };
  const hostBenchOpt = target.kind === "host" ? { bench: target.bench } : {};
  const minted = await bridgeSaid<SeatAnswer>(args, { ...hostBenchOpt, bridged: pack(reads) }, seams);
  if ("exit" in minted) return minted.exit;
  if (target.kind === "host") placeCard(minted.data.card);
  else if (target.kind === "forge") placeForgeCard(minted.data.card, seams);
  const summoned = await bridgeSaid<{ launch: SummonReceipt }>(args, { ...hostBenchOpt, bridged: pack({ launch: { card: minted.data.card, gesture: words.gesture, current: words.current } }) }, seams, false);
  printSeat(args, { ...minted.data, ...("exit" in summoned ? {} : { launch: summoned.data.launch }) });
  return 0;
}

/**
 * THE HOST HALF OF A HAND-BACK: the walk-up to the card and the card's revoking stay on the host; the record, the edge, the shrine's
 * ah and the mirror ride the door through the bridged half. A hand-back naming a pet whose bench holds no card forwards bare.
 * The card leaves its bench only after the vessel answers zero.
 */
export async function handbackOnHost(args: ParsedArgs, seams: SeatSeams = {}): Promise<number> {
  const back = seatReturnOf(args, seams);
  const returner = args.positional[1];
  if (returner === undefined && "nobody" in back) throw new DoorUsage(`a hand-back names who returns: \`lares spirit handback <pet> file=-\`, or runs inside a seated bench (${back.nobody})`);
  const seat = "nobody" in back ? null : returner === undefined || seatNamed(back.card, returner) ? back : null;
  const over = seat === null ? {} : { bridged: pack({ card: seat.card, bench: seat.bench, strand: seat.strand }) };
  const answer = await (seams.bridge ?? liveBridge)(argvOf(args, over, false), false);
  if (answer.out !== "") process.stdout.write(answer.out);
  if (answer.code === 0 && seat !== null) revokeCard(seat.bench);
  return answer.code;
}

/**
 * THE HOST HALF OF A CLOSE (`lares spirit ah close=true`): the card, read here, rides to the vessel with the closing beat as words (a host file
 * path names nothing there); the vessel lands the beat on the shrine and revokes the mirror, and the card leaves its bench only after it answers zero.
 */
export async function closeOnHost(args: ParsedArgs, back: SeatReturn, beat: string, holder: string, seams: SeatSeams = {}): Promise<number> {
  const { file: _file, ...options } = args.options;
  const said = await bridgeSaid<CloseAnswer>({ ...args, options: { ...options, text: beat } }, { bridged: pack({ card: back.card, bench: back.bench, strand: back.strand, holder }) }, seams);
  if ("exit" in said) return said.exit;
  // THE LAST CLOSE ALONE TAKES THE CARD: while another stream of the Spirit stands open on it, the card stays in its bench.
  if (said.data.seat.revoked) revokeCard(back.bench);
  if (back.at !== undefined) revokeStreamCard(back.at);
  emit(args, { ok: true, data: said.data as unknown as Record<string, unknown>, human: () => console.log(closeHuman(said.data, back.bench)) });
  return 0;
}

/** What a close answers: the stream it ended, and the seat, revoked or standing with the streams still open. */
export interface CloseAnswer {
  readonly pet: string; readonly instance: string; readonly holder: string; readonly uri: string; readonly closed: true; readonly ah: string;
  readonly seat: { readonly revoked: true; readonly strand: "exit" | "pipe"; readonly hum: "owed" | "folded" } | { readonly revoked: false; readonly open: readonly string[] };
}

/** The human line a close speaks, naming the streams still open where the card stands. */
export function closeHuman(a: CloseAnswer, bench: string): string {
  return a.seat.revoked
    ? `closed: ${a.holder} spoke the last ah of ${a.instance} on ${a.uri}#/instances; seat revoked (${bench}); hum at landing: ${a.seat.hum}`
    : `closed: ${a.holder}'s stream of ${a.instance} spoke its ah on ${a.uri}#/instances; the card stands (${bench}), still open: ${a.seat.open.join(", ")}`;
}

/**
 * `lares spirit steer to=<bearing|address> [bench=<dir>]` ~ STEER THE SEAT'S BEARING. The seat's identity reads pet, place and the
 * bearing's Ha term: the same Ha turns the bearing in place and logs the steer on the mirror as a trace line; a new Ha refuses
 * `steer-resummon` naming the new address (a new reach), the card unchanged. Crashes and restarts stay trace events inside one reach.
 * The host half reads the card and rewrites it after the vessel answers; the vessel half writes the mirror.
 */
export async function steerSeat(args: ParsedArgs, ctx: Pick<SummonCtx, "door" | "now">, seams: SeatSeams = {}): Promise<number> {
  const carried = wordOf(args.options["bridged"]);
  const found = carried !== null ? { card: unpack<{ card: SeatCard }>(carried).card, bench: unpack<{ card: SeatCard }>(carried).card.bench } : (() => { const r = seatReturnOf(args, seams); if ("nobody" in r) throw new DoorUsage(`a steer runs inside a seated bench (${r.nobody})`); return r; })();
  const word = wordOf(args.options["to"]);
  const bearing = word === null ? null : bearingOfWord(word);
  if (bearing === null) throw new DoorUsage(`to= names the new bearing, three terms heading.angle.dynamic, or a session address (got "${word ?? ""}")`);
  const steer: Steer = steerCard(found.card, bearing);
  if (steer.kind === "resummon") throw new SpiritRefusal("steer-resummon", `steer-resummon: ${bearing} faces a new heading (${found.card.bearing.split(".")[0]} -> ${bearing.split(".")[0]}), a new reach; summon ${steer.address} (hand this seat back first: \`lares spirit handback file=-\`)`, 4);
  if (steer.kind === "turned") {
    const at = ctx.now().toISOString();
    const prior = fieldsAndHashOf(await ctx.door("steer", "tiddler-get", { recipe: RECIPE, title: found.card.mirror })).fields["steers"] ?? "";
    await ctx.door("steer", "tiddler-put", { recipe: RECIPE, title: found.card.mirror, fields: { bearing: steer.card.bearing, session: steer.card.session, steers: `${prior}${prior === "" ? "" : "\n"}${at} ${steer.was} -> ${steer.card.bearing}` } });
    if (carried === null) rewriteCard(steer.card);
  }
  emit(args, { ok: true, data: { session: steer.kind === "same" ? steer.card.session : steer.card.session, bearing, steer: steer.kind }, human: () => console.log(`steer ${steer.kind}: ${steer.card.session}`) });
  return 0;
}

/** The host half of a steer: the card read here, the mirror written through the vessel, the card rewritten after it answers. */
export async function steerOnHost(args: ParsedArgs, seams: SeatSeams = {}): Promise<number> {
  const back = seatReturnOf(args, seams);
  if ("nobody" in back) throw new DoorUsage(`a steer runs inside a seated bench (${back.nobody})`);
  const word = wordOf(args.options["to"]);
  const bearing = word === null ? null : bearingOfWord(word);
  if (bearing === null) throw new DoorUsage(`to= names the new bearing, three terms heading.angle.dynamic, or a session address (got "${word ?? ""}")`);
  const steer = steerCard(back.card, bearing);
  if (steer.kind === "resummon") throw new SpiritRefusal("steer-resummon", `steer-resummon: ${bearing} faces a new heading (${back.card.bearing.split(".")[0]} -> ${bearing.split(".")[0]}), a new reach; summon ${steer.address} (hand this seat back first: \`lares spirit handback file=-\`)`, 4);
  const answer = await (seams.bridge ?? liveBridge)(argvOf(args, { bridged: pack({ card: back.card }) }, false), false);
  if (answer.out !== "") process.stdout.write(answer.out);
  if (answer.code === 0 && steer.kind === "turned") rewriteCard(steer.card);
  return answer.code;
}
