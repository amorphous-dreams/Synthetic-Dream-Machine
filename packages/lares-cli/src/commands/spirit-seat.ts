/**
 * `lares spirit seat work=<slug> body=<codex|claude-cli|agent> [bench=<dir>]` — ONE CAST SEATS A LANE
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
import { execFile } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { repoRoot } from "@lararium/mesh/node";
import { PET_NAME, SHRINE_SLOTS, SpiritRefusal, fieldsAndHashOf, shq } from "@lararium/mesh/spirit-shrine";
import { spiritOf } from "@lararium/mesh/spirit-stack";
import { refLine, type MandateField } from "@lararium/mesh/spirit-summons";
import { streamRootOf } from "@lararium/tw5/stream-entries";
import { emit } from "../render.js";
import { DoorUsage, wordOf } from "./door-call.js";
import { forkStream, mandateAt, writeMandate, type SummonCtx } from "./spirit-summon.js";
import { SEAT_BODIES, cardPathOf, cardText, findSeat, revokeCard, seatMirrorOf, seatStamp, wakeBundle, workOf, writeCard, type SeatBody, type SeatCard } from "../seat-card.js";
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
  /**
   * HUM AT LANDING, THE AFTERMATH WAVE'S SEAM: once the lane lands, the Aftermath lifts the instance's lessons into the shrine and
   * folds the spent lines (`spirit hum`). The hand-back calls it and records what it answers on the mirror; until that wave
   * fills it, it answers `owed`, and nothing folds at the exit.
   */
  readonly landingHum?: (card: SeatCard, record: string) => Promise<"owed" | "folded">;
}

/** The seam's default until the Aftermath wave lands: the hum stays owed at landing. */
const humOwed = async (): Promise<"owed"> => "owed";

/** The seat a hand-back returns from: its card, its bench, and its strand (the exit from inside, the pipe where a summoner relays). */
export interface SeatReturn { readonly card: SeatCard; readonly bench: string; readonly strand: "exit" | "pipe" }

/**
 * WHICH SEAT HANDS BACK: `bench=` names it (a summoner relaying the body's last report reads as the pipe), else the walk from
 * the working directory (the instance itself, the exit). A walk that finds no seat answers nobody, and why.
 */
export function seatReturnOf(args: ParsedArgs, seams: SeatSeams = {}): SeatReturn | { readonly nobody: string } {
  const named = wordOf(args.options["bench"]);
  const from = named === null ? (seams.cwd ?? (() => process.cwd()))() : resolve(named);
  const found = findSeat(from);
  if (found === null || found.kind !== "seat" || (named !== null && found.bench !== from)) {
    const stamp = seatStamp(found !== null && found.kind === "seat" && named !== null && found.bench !== from ? null : found, from);
    return { nobody: "nobody" in stamp ? stamp.nobody : `no seat card stands at ${from}` };
  }
  return { card: found.card, bench: found.bench, strand: named === null ? "exit" : "pipe" };
}

/** Revoke the seat: the card leaves its bench, the mirror records the hand-back, its strand and the hum the landing owes. */
export async function revokeSeat(ctx: Pick<SummonCtx, "door" | "now">, seat: SeatReturn, record: string, seams: SeatSeams = {}): Promise<{ revoked: true; strand: "exit" | "pipe"; hum: "owed" | "folded" }> {
  const hum = await (seams.landingHum ?? humOwed)(seat.card, record);
  revokeCard(seat.bench);
  await ctx.door("handback", "tiddler-put", { recipe: RECIPE, title: seat.card.mirror, fields: { status: "revoked", "revoked-at": ctx.now().toISOString(), handback: record, strand: seat.strand, hum } });
  return { revoked: true, strand: seat.strand, hum };
}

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
  const mirror = fieldsAndHashOf(await ctx.door("seat", "tiddler-get", { recipe: RECIPE, title: seatMirrorOf(pet, n) }));
  if (mirror.hash !== null) return true;
  const page = await ctx.door("seat", "wiki-filter", { recipe: RECIPE, filter: `[prefix[${streamRootOf(`${pet}#${n}`)}]limit[1]]` });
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

/** `lares spirit seat work=<slug> body=<body> [bench=<dir>]`: mint, seat and mirror one lane. */
export async function seatLane(args: ParsedArgs, ctx: SeatCtx, seams: SeatSeams = {}): Promise<number> {
  const pet = wordOf(args.options["work"]);
  if (pet === null || !PET_NAME.test(pet)) throw new DoorUsage(`work= names the work doc's slug (lower-case letters, digits, hyphens; got "${pet ?? ""}"): \`lares spirit seat work=<slug> body=${SEAT_BODIES.join("|")}\``);
  const body = wordOf(args.options["body"]);
  if (body === null || !(SEAT_BODIES as readonly string[]).includes(body)) throw new DoorUsage(`body= names the body the seat wakes in: ${SEAT_BODIES.join(", ")} (got "${body ?? ""}")`);
  const { bench, skipped } = await pickBench(args, seams);
  const branch = await (seams.benchBranch ?? liveBranch)(bench);
  const n = await nextInstance(ctx, pet);
  const tag = `${pet}#${n}`;
  const work = workOf(pet);
  const at = ctx.now().toISOString();
  // THE MANDATE, keyed by its own hash: who wakes, in which bench, on which work, and the cap its body launches by.
  const covered: Partial<Record<MandateField, string>> = {
    pet, instance: n, offerer: ctx.summoned() ?? "hand", "launch-cap": CAP_OF[body as SeatBody], workdir: bench, work, branch: branch === "(detached)" ? "" : branch,
    "handback-shape": "the seat card's hand-back: lares spirit handback file=- from inside the bench",
  };
  const minted = await writeMandate(ctx, covered, `Seat ${tag} carries ${work} on the bench ${bench} (body ${body}). Read the work doc whole; every lares call inside the bench stamps as ${tag}; hand back through lares spirit handback.`);
  const mandate = await mandateAt(ctx, "seat", minted.uri, minted.hash);
  const shrine = await ctx.landShrine(pet, starterWords(pet, work, at));
  const fork = await forkStream(ctx, mandate, ctx.summoned(), null);
  const card: SeatCard = {
    instance: tag, pet, n, work, body: body as SeatBody, bench, branch, stream: tag, holder: tag,
    mandate: refLine(minted.uri, minted.hash), shrine: spiritOf(pet), mirror: seatMirrorOf(pet, n), seated: at,
  };
  // THE CARD LANDS LAST ON THE HOST: a bench another cast seated between the read above and now refuses by name.
  try { writeCard(card); }
  catch {
    const held = seatedBy(bench);
    throw new SpiritRefusal("seat-standing", `seat-standing: ${bench} took the seat ${held ?? "of another cast"} while this cast minted ${tag}; the mandate ${card.mandate} stands unseated. Name another bench: bench=<dir>`, 4);
  }
  await ctx.door("seat", "tiddler-put", { recipe: RECIPE, title: card.mirror, text: cardText(card), fields: { ...card, tags: "seat", status: "seated", description: `seat ${tag}: ${work} on ${bench}` } });
  // WAKE IS ONE BUNDLE: the launcher hands it to its body as it stands; the familiar writes no brief.
  const wake = wakeBundle(card, (seams.seed ?? liveSeed)());
  emit(args, {
    ok: true, data: { ...card, skipped, shrineLanded: shrine === "put", stream: fork.stream ?? tag, forked: fork.title, wake },
    human: () => console.log([
      `seated: ${tag} (${body}) on ${bench}${branch ? ` @ ${branch}` : ""}`,
      ...skipped.map((s) => `  skipped ${s.bench}: ${s.why}`),
      `  mandate: ${card.mandate}`,
      `  card: ${cardPathOf(bench)} · mirror: ${card.mirror}`,
      `  shrine: ${card.shrine}${shrine === "put" ? " (a starter landed)" : ""}`,
      `  stream: ${tag}${fork.title === null ? ` (no fork: ${fork.why ?? "nothing landed"})` : ` forks at ${fork.title}`}`,
      `  every lares call inside the bench stamps as ${tag}; the seat ends by: lares spirit handback file=- (from inside the bench)`,
      `  wake (${body}${wake.argv === null ? ", the prompt below carries the seed ahead of it" : ", the seed rides the launch"}):`,
      ...wake.text.split("\n").map((l) => `    ${l}`),
    ].join("\n")),
  });
  return 0;
}
