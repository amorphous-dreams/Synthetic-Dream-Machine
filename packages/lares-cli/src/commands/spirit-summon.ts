/**
 * `lares spirit summon <pet> shrine=<uri>@<hash> bearing=<ha.ka.ba> [launch params]`, and the edge half of `handback` — THE HOUSE STARTS ITS
 * OWN ARMS UNDER A PINNED SHRINE (charter collapse, operator 2026-12-06).
 *
 *   summon    reads the offering Spirit's shrine whole through the meme door and holds its canonical hash to the pin
 *             (`shrine-unknown`, `shrine-moved`), normalizes the launch params once (`launch-cap`, `model`, `allowed-tools`,
 *             `workdir`, `branch`, `log`, `repo`, `for`, `body`, `current`, `depth`, `bench`, `kind`), lands the edge
 *             `summons/<id16>` keyed by the launch hash, lands a `summoned` entry on the Spirit's one stream (its pet, `bearing`
 *             the stream's own) carrying the pin and every param, then lands the launch on the edge itself, in the forge wiki, where the forge reads it off its shore and answers.
 *             A summons whose edge already names a launch answers `standing` and starts nothing; a launch that started nothing
 *             leaves the edge and the entry standing, so the same line retries with no second fork.
 *   handback  the one return door stands in `./spirit.ts` (the record lands or reads first); `closeEdge` here names the record
 *             on the instance's open edge and joins the summoner's stream with one `hand-back` entry, once per edge (`joined`).
 *             A stream write the msg door refuses never stops the summons or the hand-back: the answer names why.
 *
 * The pure core (pin, launch envelope, refusals) stands in `@lararium/mesh/spirit-summons`; the host process gate stands in
 * `tools/summon-launch.mjs`. This door keeps the door calls and the launch seam.
 */
import { createHash } from "node:crypto";
import { SpiritRefusal, fieldsAndHashOf, shq, titlesOf } from "@lararium/mesh/spirit-shrine";
import {
  FORGE_CRAFT, LAUNCH_KEYS, SPIRIT_BEARING, SUMMONS_TAG, canonicalHex, edgeRead, edgeWrite, launchFields, launchKind, launchHolds, launchModel, launchOf, launchRead,
  launchReach, omLine, paramOf, refLine, pinLine, shrineHolds, shrinePinOf, shrineWakeLines, streamTagOf, summonCall, wakeLine,
  type ShrinePin, type StreamTag, type SummonLaunch,
} from "@lararium/mesh/spirit-summons";
import { NOTE_MAX, readStream } from "@lararium/tw5/stream-entries";
import { summonedStream } from "../summoned-stream.js";
import { emit } from "../render.js";
import { DoorUsage, wordOf, type DoorAnswer } from "./door-call.js";
import type { ParsedArgs } from "../parse-args.js";
import type { EdgeAsk, EdgeClosed } from "./spirit.js";

/** What a launch asks of the host: the cap, the one line, the model, the reach the instance holds (the guest's, or as its summons shaped it; null: no permission flag), where the process stands, and where its stream lands (null: nowhere). */
export interface LaunchAsk { readonly cap: string; readonly prompt: string; readonly model: string | null; readonly allowedTools: string | null; readonly cwd: string; readonly branch?: string | null; readonly log: string | null; /** The lanai launch: the body starts with the lares door alone, its card named by `seatCard` and landed from `seatCardText`. */ readonly doorsOnly?: boolean; readonly seatCard?: string; readonly seatCardText?: string; /** The record in the forge wiki the ask rides on (a summons edge); absent: an ask record of its own. */ readonly on?: string }
/**
 * What the launch seam answers. THE SHORE IS THE DOOR: the ask lands as a record in the forge wiki and the forge answers on that
 * record, so the seam answers `asked` (the record named, no pid yet) or the forge's answer where one already stands on it.
 */
export type LaunchAnswer = { readonly ok: true; readonly pid: number | null; /** The log holding the body's stream and exit code, where the forge keeps one beside the seat. */ readonly log?: string; /** `asked`: the ask stands, the forge has not answered; `spawned`: the forge's child stands; `ended`: it exited. */ readonly state?: "asked" | "spawned" | "ended"; /** The bench the body stands in, where the forge cut one. */ readonly bench?: string; /** The branch that bench holds: the one asked, or the instance's own where another body held it. */ readonly branch?: string; /** The ask record in the forge wiki. */ readonly ask?: string; /** A refusal the forge answered the last round, which this call re-armed. */ readonly prior?: string } | { readonly ok: false; readonly code: string; readonly message: string };
/** The launch seam: an ask record in the forge wiki by default; a suite names a stub, so no test starts a model. */
export type Launch = (ask: LaunchAsk) => Promise<LaunchAnswer>;

/** What this door borrows from the spirit door: its door call (refusals printed, the answering face kept), the hand read, the clock, the launch. */
export interface SummonCtx {
  readonly door: (label: string, verb: string, verbArgs: Record<string, unknown>) => Promise<Record<string, unknown>>;
  readonly face: () => number | null;
  readonly hand: () => boolean;
  readonly now: () => Date;
  readonly launch: Launch;
  /** One door call whose refusal comes back as an answer, never printed: the stream writes, which stop no summons. */
  readonly soft: (verb: string, verbArgs: Record<string, unknown>) => Promise<DoorAnswer>;
  /** The stream this session writes as, where a summons started it (`LARES_SUMMONED`); null otherwise. A suite names its own. */
  readonly summoned: () => string | null;
}

/** What a stream write answers: the stream, the entry that landed (null: none), its `re`, and why where nothing landed. */
export interface StreamLanding {
  readonly stream: string | null;
  readonly title: string | null;
  readonly decision: "landed" | "standing" | "skipped" | "refused";
  readonly re: readonly string[];
  readonly why?: string;
}

const RECIPE = "default";
/** Where a Spirit stands with no worktree: the working directory its current launches in (the forge's own home). */
export const FORGE_HOME = "/home/forge";

// ── THE SHORE IS THE DOOR (lar:///ha.ka.ba/memory/forge/forge-reads-one-shore-amended) ──────────────────────────────────────
// The forge opens no port. Every ask it answers lands as a record in the forge wiki, the one wiki the forge reads (by the kernel's
// file events on its projection): a summons edge carries its launch ask itself, a seat's launch and a bench cut land records of
// their own. The forge answers by a field patch on the same record. The ask's round keys it: the same round never acts twice, and
// an asker re-arms a refused ask by moving the round, never by a clock.

/** The forge wiki: every ask the forge answers, the summons edges among them. */
export const FORGE_RECIPE = "forge";
/** The tag the forge reads an ask by. */
export const ASK_TAG = "launch";
const LAUNCH_ASKS = "lar:///ha.ka.ba/forge/launch/";
const BENCH_ASKS = "lar:///ha.ka.ba/forge/bench/";
type Door = SummonCtx["door"];

const id16 = (words: string): string => createHash("sha256").update(words).digest("hex").slice(0, 16);
const tagged = (tags: string | undefined, tag: string): string => (tags ?? "").split(/\s+/).includes(tag) ? (tags ?? "").trim() : `${(tags ?? "").trim()} ${tag}`.trim();

/** The fields a launch ask carries for the forge to read off its shore. Pure. */
export function askFields(ask: LaunchAsk, round: string): Record<string, string> {
  return {
    "ask-kind": "launch", "ask-round": round, "ask-cap": ask.cap, "ask-prompt": ask.prompt, "ask-cwd": ask.cwd,
    ...(ask.model === null ? {} : { "ask-model": ask.model }), ...(ask.allowedTools === null ? {} : { "ask-allowed-tools": ask.allowedTools }),
    ...(ask.log === null ? {} : { "ask-log": ask.log }), ...(ask.branch == null ? {} : { "ask-branch": ask.branch }),
    ...(ask.doorsOnly === true ? { "ask-doors-only": "true" } : {}), ...(ask.seatCard === undefined ? {} : { "ask-seat-card": ask.seatCard }),
    ...(ask.seatCardText === undefined ? {} : { "ask-seat-card-text": ask.seatCardText }),
  };
}

/** How an ask record stands: open (the round unanswered), answered, or refused (its refusal names the answered round). Pure. */
export function askStanding(fields: Readonly<Record<string, string>>): { readonly round: string; readonly state: "none" | "open" | "answered" | "refused" } {
  const round = fields["ask-round"] || "1";
  if (fields["ask-kind"] === undefined) return { round: "0", state: "none" };
  if (fields["answered-round"] !== round) return { round, state: "open" };
  return { round, state: fields["refused-round"] === round ? "refused" : "answered" };
}

/**
 * Land one ask on its record and answer how it stands. A record whose round stands open or answered takes no second write (the
 * forge acts once per round); one the forge refused re-arms on the next round, naming the refusal it answered (`prior`).
 */
async function landAsk(door: Door, title: string, fields: (round: string) => Record<string, string>): Promise<{ live: Record<string, string>; prior: string | null }> {
  const live = fieldsAndHashOf(await door("forge", "tiddler-get", { recipe: FORGE_RECIPE, title }));
  const stands = askStanding(live.fields);
  // A launch whose body ended re-arms: the same ask, asked again, starts it again.
  if (stands.state === "open" || (stands.state === "answered" && live.fields["launched-state"] !== "ended")) return { live: live.fields, prior: null };
  const round = String(Number(stands.round) + 1);
  const prior = stands.state === "refused" ? `${live.fields["refused"]}: ${live.fields["refused-why"] ?? ""}`.trim() : null;
  const next = { ...fields(round), tags: tagged(live.fields["tags"], ASK_TAG) };
  const receipt = await door("forge", "tiddler-put", { recipe: FORGE_RECIPE, title, ...(live.hash !== null ? { base: live.hash } : {}), fields: next });
  const decision = String(receipt["decision"] ?? "");
  if (decision !== "put" && decision !== "noop") throw new SpiritRefusal("forge-ask-unlanded", `forge-ask-unlanded: the forge wiki answered ${decision || "nothing"} for ${title}; nothing asked. Read it, then run the same line again: \`lares get title=${shq(title)} recipe=${FORGE_RECIPE}\``, 4);
  return { live: { ...live.fields, ...next }, prior };
}

/** The forge's answer read off an ask record, as the launch seam answers it. Pure. */
export function launchAnswerOf(title: string, fields: Readonly<Record<string, string>>, prior: string | null = null): LaunchAnswer {
  const stands = askStanding(fields);
  if (stands.state === "refused") return { ok: false, code: fields["refused"] || "launch-cap-failed", message: fields["refused-why"] || `the forge refused ${title}` };
  if (stands.state !== "answered") return { ok: true, pid: null, state: "asked", ask: title, ...(prior === null ? {} : { prior }) };
  const pid = Number(fields["launched-pid"]);
  const state = fields["launched-state"] === "ended" ? "ended" : "spawned";
  return { ok: true, pid: Number.isInteger(pid) && fields["launched-pid"] !== undefined ? pid : null, state, ask: title, ...(fields["launched-in"] ? { bench: fields["launched-in"] } : {}), ...(fields["launched-branch"] ? { branch: fields["launched-branch"] } : {}), ...(fields["launched-log"] ? { log: fields["launched-log"] } : {}) };
}

/** THE LAUNCH SEAM: the ask lands on its record in the forge wiki (`on`, or a record of its own keyed by the ask), and the forge answers there. */
export const askLaunch = (door: Door): Launch => async (ask) => {
  const { on, ...rest } = ask;
  const title = on ?? `${LAUNCH_ASKS}${id16(JSON.stringify(rest))}`;
  const landed = await landAsk(door, title, (round) => askFields(rest, round));
  return launchAnswerOf(title, landed.live, landed.prior);
};

/** The forge's answer to a bench cut: the bench's path as the forge sees it, or why none stands (`forge-bench-asked`: not yet). */
export type BenchCut = { readonly ok: true; readonly bench: string } | { readonly ok: false; readonly code: string; readonly message: string };
/** The bench seam: ask the forge to cut one bench for a branch from the library mirror; a suite names a stub. */
export type CutBench = (branch: string) => Promise<BenchCut>;
/** A bench cut rides one ask record per branch: the forge answers `bench` on it, and the same seat line, run again, reads it. */
export const askBench = (door: Door): CutBench => async (branch) => {
  const title = `${BENCH_ASKS}${id16(branch)}`;
  const { live, prior } = await landAsk(door, title, (round) => ({ "ask-kind": "bench", "ask-round": round, "ask-branch": branch }));
  const stands = askStanding(live);
  if (stands.state === "refused") return { ok: false, code: live["refused"] || "launch-bench-refused", message: live["refused-why"] || `the forge refused the bench for ${branch}` };
  if (stands.state === "answered" && live["bench"]) return { ok: true, bench: live["bench"] };
  return { ok: false, code: "forge-bench-asked", message: `forge-bench-asked: the forge holds the ask for ${branch} at ${title}${prior === null ? "" : ` (it refused the last round: ${prior})`} and answers there once the bench stands; nothing seated. Run the same line again once it answers: \`lares get title=${shq(title)} recipe=${FORGE_RECIPE}\`` };
};

/**
 * THE STREAM A SUMMONS NAMES: its Spirit's pet, never `#<n>` (lar:///ha.ka.ba/memory/rulings/one-meaning-per-symbol), and the
 * bearing it takes (`bearing=<t1.t2.t3>`), which tells two streams of one Spirit apart. `craft=` folded into `kind=`.
 */
function tagOf(args: ParsedArgs, verb: string): StreamTag {
  const word = args.positional[1] ?? "";
  const bearing = wordOf(args.options["bearing"]);
  const cure = `lares spirit ${verb} <pet> shrine=<uri>@<hash> bearing=<ha.ka.ba>`;
  if (word.includes("#")) throw new DoorUsage(`a summons names its Spirit's pet alone, never #<n> (got "${word}"); a bearing tells two streams apart: \`${cure.replace("<pet>", word.slice(0, word.indexOf("#")) || "<pet>")}\``);
  if (wordOf(args.options["craft"]) !== null) throw new DoorUsage(`craft= folded into kind= (one intent, one key): a summons names its stream's kind (kind=worker or kind=thought), and every forge it reaches offers ${FORGE_CRAFT}: \`${cure} kind=worker\``);
  if (bearing === null || !SPIRIT_BEARING.test(bearing)) throw new DoorUsage(`a summons names the bearing its stream takes, a three-term ha.ka.ba root (got "${bearing ?? ""}"): \`${cure}\``);
  const tag = streamTagOf(word, bearing);
  if (tag === null) throw new DoorUsage(`a summons names a pet (lowercase letters, digits and hyphens; got "${word}"): \`${cure}\``);
  return tag;
}

const fieldsAt = async (ctx: Pick<SummonCtx, "door">, label: string, title: string, recipe: string = RECIPE): Promise<{ fields: Record<string, string>; hash: string | null }> =>
  fieldsAndHashOf(await ctx.door(label, "tiddler-get", { recipe, title }));

/** The `shrine=<uri>@<hash>` a line names, or the usage it owes. */
function pinOf(args: ParsedArgs, line: string): ShrinePin {
  const word = wordOf(args.options["shrine"]);
  const pin = shrinePinOf(word);
  if (pin === null) throw new DoorUsage(`${line} names the offering Spirit's shrine pinned by its hash: shrine=lar:///ha.ka.ba/shrine/spirit/<pet>@<64 hex> (got "${word ?? ""}"; \`lares get title=<shrine> aperture=measure\` names its hash)`);
  return pin;
}

/** The canonical hash the whole-meme door answers for a shrine's address; null where no carrier answers it. */
async function shrineHashAt(ctx: Pick<SummonCtx, "door">, label: string, uri: string): Promise<string | null> {
  const out = await ctx.door(label, "tiddler-get", { recipe: RECIPE, title: uri, meme: true, aperture: "arc" });
  const meme = out["meme"] as { canonicalHash?: unknown } | null | undefined;
  const hex = typeof meme?.canonicalHash === "string" ? canonicalHex(meme.canonicalHash) : "";
  return hex === "" ? null : hex;
}

/** THE PIN HOLDS, OR NOTHING ACTS: the shrine read whole and its canonical hash held to the pin (`pin` null: pin what it holds now). */
export async function shrineVerified(ctx: Pick<SummonCtx, "door">, label: string, uri: string, pin: ShrinePin | null, line: string): Promise<ShrinePin> {
  const live = await shrineHashAt(ctx, label, uri);
  const held = pin ?? shrinePinOf(refLine(uri, live ?? ""));
  const refused = shrineHolds(held ?? { uri, hash: "", pet: "" }, live, line);
  if (refused !== null) throw refused;
  return held!;
}

// ── the log graph: summon forks a stream, a hand-back joins it (comms-ux-enacts landing 17) ─────────────────────────

/** A note cut to the msg door's one line. */
const noteOf = (words: string): string => [...words.replace(/\s+/g, " ").trim()].slice(0, NOTE_MAX).join("").trim();

export { summonedStream };

/**
 * THE SUMMONER'S STREAM: `--stream` (a malformed one refuses), else the summoning session's own (`LARES_SUMMONED`, the stream a
 * summons started it under). Null for a hand that names none: the fork lands with no `re`, offered by `hand`.
 */
function summonerOf(args: ParsedArgs, ctx: Pick<SummonCtx, "summoned">): string | null {
  const named = wordOf(args.options["stream"]);
  if (named !== null) {
    if (readStream(named) === null) throw new DoorUsage(`stream= names the summoner's stream as its Spirit's pet, lowercase and hyphen-joined, never #<n> (got "${named}")`);
    return named;
  }
  const own = ctx.summoned();
  return own !== null && readStream(own) !== null ? own : null;
}

/** A stream's heads through the filter door (`[lares.heads[<pet>]]`, the reader's view), or the refusal's words. */
async function headsIn(ctx: Pick<SummonCtx, "soft">, stream: string): Promise<string[] | { why: string }> {
  const answer = await ctx.soft("wiki-filter", { recipe: RECIPE, filter: `[lares.heads[${stream}]]` });
  return answer.ok ? titlesOf(answer.output) : { why: answer.message };
}

/** One msg on `stream` through the door, softly: the entry landed, or why nothing did. */
async function landMsg(ctx: Pick<SummonCtx, "soft">, stream: string, re: string[], msgArgs: Record<string, unknown>): Promise<StreamLanding> {
  const answer = await ctx.soft("msg", { recipe: RECIPE, ...msgArgs, re });
  const title = answer.ok ? answer.output["title"] : null;
  if (typeof title === "string" && title !== "") return { stream, title, decision: "landed", re };
  return { stream, title: null, decision: "refused", re, why: answer.ok ? `the msg door answered no entry (${String(answer.output["decision"] ?? "nothing")})` : answer.message };
}

/**
 * THE INSTANCE'S STREAM'S FIRST ENTRY: `re` the summoner's head, `about` the pinned shrine, and the whole launch (`launchFields`)
 * on the entry itself, so the wake and the hand-back read the launch the summons started. Its note names the launch hash, so
 * another param lands another entry. Lands once per edge.
 */
export async function forkStream(ctx: SummonCtx, launch: SummonLaunch, launchHash: string, summoner: string | null, forked: string | null): Promise<StreamLanding> {
  // The fork lands on the Spirit's one stream, its pet: every stream of a Spirit writes as the Spirit (never `#<n>`).
  const stream = launch.pet;
  if (readStream(stream) === null) {
    return { stream: null, title: null, decision: "skipped", re: [], why: `${stream} reads no stream name (a pet, lowercase and hyphen-joined), so no stream forks` };
  }
  if (forked !== null) return { stream, title: forked, decision: "standing", re: [] };
  const heads = summoner === null ? [] : await headsIn(ctx, summoner);
  if (!Array.isArray(heads)) return { stream, title: null, decision: "refused", re: [], why: heads.why };
  const model = launchModel(launch);
  return await landMsg(ctx, stream, heads, {
    stream, bearing: launch.bearing, slug: "summoned", about: pinLine(launch.shrine), launch: launchFields(launch), seat: launch.launchCap, ...(model === null ? {} : { model }),
    note: noteOf(`summoned by ${launch.offerer} under ${launch.shrine.hash.slice(0, 12)}, launch ${launchHash.slice(0, 12)}`),
  });
}

/** A put the door landed (`put`, `noop`), or `spirit-write-refused` naming what it answered and the cure that follows. */
const putLanded = (receipt: Record<string, unknown>, uri: string, cure: string): void => {
  const decision = String(receipt["decision"] ?? "");
  if (decision !== "put" && decision !== "noop") throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: the tiddler door answered ${decision || "nothing"} for ${uri}${cure.startsWith(";") ? "" : ", "}${cure}`, 4);
};

/** A base-checked field patch on the edge (it rests in the forge wiki); a conflict re-reads, a count of rounds, never a wait. */
async function edgeNotes(ctx: SummonCtx, label: string, uri: string, fields: Record<string, string>): Promise<void> {
  for (let round = 0; round < 8; round++) {
    const live = await fieldsAt(ctx, label, uri, FORGE_RECIPE);
    const receipt = await ctx.door(label, "tiddler-put", { recipe: FORGE_RECIPE, title: uri, ...(live.hash !== null ? { base: live.hash } : {}), fields });
    if (String(receipt["decision"] ?? "") !== "conflict") return;
  }
}

const FORGE_PREFIX = "$:/config/lares/forge/";

/** Walk every bounded filter page; a stalled cursor must never masquerade as a complete registry. */
async function filterTitles(ctx: SummonCtx, filter: string): Promise<string[]> {
  const titles: string[] = [];
  const seen = new Set<string>();
  let after: string | undefined;
  for (;;) {
    const page = await ctx.door("summon", "wiki-filter", { recipe: RECIPE, filter, ...(after ? { after } : {}) });
    titles.push(...titlesOf(page));
    const next = page["next"];
    if (typeof next !== "string" || !next) return titles;
    if (seen.has(next)) throw new SpiritRefusal("forge-filter-stalled", "forge-filter-stalled: the registry or terms cursor repeated; retry after the wiki settles.", 4);
    seen.add(next);
    after = next;
  }
}

/** Find the first forge that offers the launch's craft and cap and whose terms filter includes the pinned shrine. */
async function selectForge(ctx: SummonCtx, launch: SummonLaunch): Promise<string> {
  const craft = FORGE_CRAFT;
  const titles = (await filterTitles(ctx, `[all[shadows+tiddlers]prefix[${FORGE_PREFIX}]]`)).sort();
  for (const title of titles) {
    const { fields } = await fieldsAt(ctx, "summon", title);
    const words = (value: string | undefined): string[] => (value ?? "").split(/\s+/).filter(Boolean);
    if (!words(fields["capabilities"]).includes(craft) || !words(fields["launch-caps"]).includes(launch.launchCap)) continue;
    const terms = fields["terms"]?.trim();
    if (!terms) continue;
    if ((await filterTitles(ctx, terms)).includes(launch.shrine.uri)) return title;
  }
  throw new SpiritRefusal("forge-craft-unmatched", `forge-craft-unmatched: no forge welcomes craft ${craft} and launch cap ${launch.launchCap} for ${launch.shrine.uri}; standing forges: ${titles.length ? titles.join(", ") : "none"}. Read their capabilities and terms, then summon with a craft one offers.`, 4);
}

/** The line that summons this launch again, as a cure names it. */
const summonLine = (launch: SummonLaunch): string => summonCall(launch, pinLine(launch.shrine), launch.params);

/** `lares spirit summon <pet> shrine=<uri>@<hash> bearing=<ha.ka.ba> …`: read and hold the pin, land the edge and the entry, start the stream. */
export async function summonInstance(args: ParsedArgs, ctx: SummonCtx): Promise<number> {
  const tag = tagOf(args, "summon");
  const pin = pinOf(args, `lares spirit summon ${tag.pet} bearing=${tag.bearing}`);
  // THE SUMMONER'S STREAM READS BEFORE ANYTHING LANDS, so a malformed `--stream` leaves no edge.
  const summoner = summonerOf(args, ctx);
  const words = Object.fromEntries(LAUNCH_KEYS.map((key) => [key, wordOf(args.options[key])]));
  // THE PIN HOLDS FIRST: its read names the face that answers, which the launch then carries.
  await shrineVerified(ctx, "summon", pin.uri, pin, summonCall(tag, pinLine(pin)));
  const launch = launchOf(tag, pin, words, summoner ?? "hand", ctx.face());
  const line = summonLine(launch);
  const malformed = launchHolds(launch);
  if (malformed !== null) throw malformed;
  // NO SPIRIT WORKS IN A SHARED CHECKOUT: the forge cuts each one its own bench, so a summons names no directory.
  if (paramOf(launch, "workdir") !== null) throw new SpiritRefusal("launch-workdir-refused", `launch-workdir-refused: every summoned Spirit works in its own bench, so a summons names no workdir; nothing started. Leave it out: \`${summonCall(launch, pinLine(pin))}\``, 4);
  const edge = edgeWrite(launch);
  const stands = await fieldsAt(ctx, "summon", edge.uri, FORGE_RECIPE);
  const standing = edgeRead(edge.uri, stands.fields);
  const prompt = wakeLine(launch);
  // A RETRY FINDS THE SUMMONS STANDING: an edge that names its launch starts no second instance.
  if (standing !== null && standing.launched !== null) {
    emit(args, {
      ok: true, data: { pet: launch.pet, bearing: launch.bearing, address: launch.address, shrine: pinLine(pin), edge: edge.uri, decision: "standing", launched: standing.launched, handback: standing.handback },
      human: () => console.log(`summons stands: ${edge.uri} (${launch.address}, launched ${standing.launched}${standing.handback === null ? "" : `, handed back ${standing.handback}`}); nothing started`),
    });
    return 0;
  }
  // A FORGE MUST WELCOME THE CRAFT before anything lands; the ask then rides the forge wiki, which every forge reads.
  await selectForge(ctx, launch);
  // THE EDGE LANDS AHEAD OF THE LAUNCH, so a process never stands that the house holds no record of.
  if (standing === null) {
    putLanded(await ctx.door("summon", "tiddler-put", { recipe: FORGE_RECIPE, title: edge.uri, fields: { ...edge.fields, "offered-as": ctx.hand() ? "hand" : "seat" } }), edge.uri, `so nothing started; read it: \`lares get title=${shq(edge.uri)} recipe=${FORGE_RECIPE}\``);
  }
  // THE ENTRY CARRIES THE LAUNCH AHEAD OF THE PROCESS: the instance wakes into a stream already holding what started it.
  const fork = await forkStream(ctx, launch, edge.hash, summoner, stands.fields["forked"] || null);
  if (fork.decision === "landed") {
    await edgeNotes(ctx, "summon", edge.uri, { stream: fork.stream!, forked: fork.title!, ...(summoner === null ? {} : { "summoner-stream": summoner }) });
  }
  const log = paramOf(launch, "log");
  // ONE BENCH BINDS WORKER BODIES ONLY: a stream of thought (`kind=thought`) edits no tree, so it asks no bench and wakes in the forge's home.
  const branch = paramOf(launch, "branch") ?? (launchKind(launch) === "thought" ? null : `spirit/${launch.pet}`);
  // THE GUEST'S REACH, or the summons's shaping of it; the edge records what the instance launched holding (a receipt, never a gate).
  const reach = launchReach(launch);
  // THE SUMMONS IS THE ASK: the launch rides the edge itself, in the forge wiki, and the forge answers on it (launched, launched-in, launched-pid).
  const started = await ctx.launch({ cap: launch.launchCap, prompt, model: launchModel(launch), allowedTools: reach, cwd: FORGE_HOME, branch, log, on: edge.uri });
  if (!started.ok) {
    throw new SpiritRefusal(started.code, `${started.message.startsWith(`${started.code}:`) ? started.message : `${started.code}: ${started.message}`} The edge ${edge.uri} stands with no launch named, so the same line asks again: \`${line}\``, 4);
  }
  const asked = started.state === "asked";
  const cwd = started.bench ?? FORGE_HOME;
  const launched = `${launch.launchCap}${launchModel(launch) === null ? "" : ` ${launchModel(launch)}`}`;
  // A seam that answered at once (no forge ask record) leaves its receipt on the edge here; the forge writes its own answer.
  if (started.ask === undefined) await edgeNotes(ctx, "summon", edge.uri, { launched, "launched-in": cwd, ...(branch === null ? {} : { "launched-branch": started.branch ?? branch }), "launched-reach": reach, ...(log === null ? {} : { "launched-log": log }), ...(started.pid === null ? {} : { "launched-pid": String(started.pid) }), ...(started.state === undefined ? {} : { "launched-state": started.state }) });
  else await edgeNotes(ctx, "summon", edge.uri, { "launched-reach": reach });
  const read = `lares get title=${shq(edge.uri)} recipe=${FORGE_RECIPE}`;
  const said = asked ? `asked: the forge answers on the edge (read it: ${read})${started.prior === undefined ? "" : `; it refused the last round: ${started.prior}`}` : `launched: ${launched}${started.pid === null ? "" : ` (pid ${started.pid})`}${started.state === undefined ? "" : `, ${started.state}`} in ${cwd}`;
  emit(args, {
    ok: true, data: { pet: launch.pet, bearing: launch.bearing, address: launch.address, shrine: pinLine(pin), edge: edge.uri, decision: asked ? "asked" : "launched", launched, pid: started.pid, ...(started.state === undefined ? {} : { state: started.state }), ...(started.prior === undefined ? {} : { prior: started.prior }), prompt, offerer: launch.offerer, face: launch.face, reach, cwd, branch, log, params: launch.params, stream: fork.stream, summoner, fork },
    human: () => console.log(`summoned: ${launch.address} under ${pinLine(pin)}\n  ${said}\n  ${branch === null ? "a stream of thought: no bench" : `bench branch: ${started.branch ?? branch}`}\n  reach: ${reach.split(",").join(" ")}\n  ${log === null ? "its log lands nowhere (summon with log=/absolute/file to keep one)" : `its log: ${log}`}\n  ${streamLine(fork, summoner)}\n  edge: ${edge.uri}\n  it hands back by: lares spirit handback ${launch.pet} bearing=${launch.bearing} record=<uri>`),
  });
  return 0;
}

/** The fork as one line a person reads. */
function streamLine(fork: StreamLanding, summoner: string | null): string {
  if (fork.title === null) return `no stream forked: ${fork.why ?? "nothing landed"}`;
  const off = fork.re.length === 0 ? (summoner === null ? "no summoner's stream named (stream=<pet>)" : `${summoner} holds no entry yet`) : `re ${fork.re.join(", ")}`;
  return `stream: ${fork.stream} ${fork.decision === "standing" ? "stands" : "forks"} at ${fork.title} (${off}); its msgs default to it`;
}

/**
 * THE HAND-BACK JOINS THE SUMMONER'S STREAM: one entry on it, `to` the summoner, `re` the pinned shrine and the instance's last
 * entry (its stream's heads), `about` the hand-back record at its hash. Lands once per edge (`joined`). A summons that named no
 * summoner's stream joins none.
 */
async function joinStream(ctx: SummonCtx, edge: Readonly<Record<string, string>>, ask: EdgeAsk, handback: string): Promise<StreamLanding> {
  const joined = edge["joined"] || null;
  const summoner = edge["summoner-stream"] || null;
  if (summoner === null) return { stream: null, title: null, decision: "skipped", re: [], why: "the summons named no summoner's stream, so the hand-back joins none" };
  if (joined !== null) return { stream: summoner, title: joined, decision: "standing", re: [] };
  // The stream writes its Spirit's one stream, its pet.
  const own = ask.pet;
  const heads = readStream(own) === null ? [] : await headsIn(ctx, own);
  if (!Array.isArray(heads)) return { stream: summoner, title: null, decision: "refused", re: [], why: heads.why };
  const re = [...(edge["shrine"] ? [edge["shrine"]] : []), ...heads];
  return await landMsg(ctx, summoner, re, { stream: summoner, to: summoner, about: handback, slug: "hand-back", note: noteOf(`hand-back from ${edge["address"] || ask.pet}`) });
}

/**
 * THE EDGE HALF OF THE ONE RETURN DOOR (`lares spirit handback <pet> [bearing=<ha.ka.ba>] …`, in `./spirit.ts`): the record
 * already stands; here the stream's summons edge names it as `<uri>@<hash>`. WHICH EDGE: the pet's one edge (on the bearing, where
 * the line names one) with no hand-back yet, else its one edge; null where none names the pet (the hand-back stands on its own).
 * Several open edges refuse `summons-ambiguous`, naming the bearings that tell them apart.
 */
export async function closeEdge(ctx: SummonCtx, ask: EdgeAsk): Promise<EdgeClosed | null> {
  const who = ask.bearing === null ? ask.pet : `${ask.pet} bearing=${ask.bearing}`;
  const again = `lares spirit handback ${who} record=${shq(ask.record)}`;
  const names = `[tag[${SUMMONS_TAG}]field:pet[${ask.pet}]${ask.bearing === null ? "" : `field:bearing[${ask.bearing}]`}`;
  const all = titlesOf(await ctx.door("handback", "wiki-filter", { recipe: FORGE_RECIPE, filter: `${names}]` }));
  if (all.length === 0) return null;
  const open = all.length === 1 ? all : titlesOf(await ctx.door("handback", "wiki-filter", { recipe: FORGE_RECIPE, filter: `${names}!has[handback]]` }));
  if (open.length > 1) {
    const bearings = [...new Set(await Promise.all(open.map(async (t) => (await fieldsAt(ctx, "handback", t, FORGE_RECIPE)).fields["bearing"] ?? "?")))];
    throw new SpiritRefusal("summons-ambiguous", `summons-ambiguous: ${open.length} open summonses name ${who} (bearings ${bearings.slice(0, 4).join(", ")}); the hand-back itself stands at ${ask.record}, and no edge names it yet. Name the stream's bearing: \`lares spirit handback ${ask.pet} bearing=${bearings[0] ?? "<ha.ka.ba>"} record=${shq(ask.record)}\``, 4);
  }
  const uri = open[0] ?? all[0]!;
  const edge = await fieldsAt(ctx, "handback", uri, FORGE_RECIPE);
  const standing = edgeRead(uri, edge.fields);
  if (standing === null || standing.pet !== ask.pet || (ask.bearing !== null && standing.bearing !== ask.bearing)) return null;
  const back = await fieldsAt(ctx, "handback", ask.record);
  if (back.hash === null) throw new SpiritRefusal("handback-unknown", `handback-unknown: no record stands at ${ask.record} under the face that answered; the edge ${uri} names nothing. Hand the report itself back: \`lares spirit handback ${who} file=<path|->\``, 4);
  const handback = `${ask.record}@${back.hash}`;
  if (standing.handback !== handback) {
    putLanded(await ctx.door("handback", "tiddler-put", { recipe: FORGE_RECIPE, title: uri, ...(edge.hash !== null ? { base: edge.hash } : {}), fields: { handback, "handback-at": ctx.now().toISOString() } }), uri, `; the hand-back itself stands at ${ask.record}. Run the line again once the edge settles: \`${again}\``);
  }
  // THE HAND-BACK RIDES AS A MSG on the summoner's stream, after the edge names the record; the edge records the entry.
  const join = await joinStream(ctx, edge.fields, ask, handback);
  if (join.decision === "landed") await edgeNotes(ctx, "handback", uri, { joined: join.title! });
  return { edge: uri, offerer: standing.offerer, decision: standing.handback === handback ? "standing" : "put", join };
}

/**
 * The `summoned` entry the Spirit's stream (its pet) holds for one pin on one bearing; null where none stands (a hand's own om
 * names a pin no summons landed). Two summonses of one pet under one pin read apart by the bearing each stream takes.
 */
async function summonedEntry(ctx: Pick<SummonCtx, "door">, tag: StreamTag, pin: ShrinePin): Promise<SummonLaunch | null> {
  const titles = titlesOf(await ctx.door("om", "wiki-filter", { recipe: RECIPE, filter: `[field:stream[${tag.pet}]field:bearing[${tag.bearing}]field:shrine[${pinLine(pin)}]]` }));
  for (const title of titles.sort()) {
    const launch = launchRead(tag, (await fieldsAt(ctx, "om", title)).fields);
    if (launch !== null) return launch;
  }
  return null;
}

/**
 * THE WAKE UNDER A PINNED SHRINE (`lares spirit om <pet> shrine=<uri>@<hash> bearing=<ha.ka.ba>`): the shrine read whole and
 * held to its pin a second time, then the stream's own `summoned` entry (its pet, its bearing) read for the launch, and the lines
 * the wake leads with. The tag's `instance` names the session key the wake's presence takes. Null where the line names no shrine.
 */
export async function shrineWake(args: ParsedArgs, ctx: Pick<SummonCtx, "door" | "face">, pet: string): Promise<{ tag: StreamTag; shrine: ShrinePin; launch: SummonLaunch | null; lead: string } | null> {
  if (wordOf(args.options["shrine"]) === null) return null;
  const tag = streamTagOf(pet, wordOf(args.options["bearing"]));
  if (tag === null) throw new DoorUsage(`a wake under a shrine names the bearing its stream takes, a three-term ha.ka.ba root: \`lares spirit om ${pet} shrine=<uri>@<hash> bearing=<ha.ka.ba>\``);
  const pin = pinOf(args, `lares spirit om ${pet}`);
  await shrineVerified(ctx, "om", pin.uri, pin, omLine(tag, pinLine(pin)));
  const launch = await summonedEntry(ctx, tag, pin);
  return { tag, shrine: pin, launch, lead: shrineWakeLines(tag, pin, launch, ctx.face()) };
}
