/**
 * `lares msg to=<pet> shrine=<uri>@<hash> bearing=<ha.ka.ba> [launch params]`, and the wake half of a returning hum — A WAKE CROSSES AS
 * MSG: THE HOUSE STARTS ITS OWN ARMS UNDER A PINNED SHRINE (charter collapse, operator 2026-12-06; om never launches, 2026-12-08).
 *
 *   the wake  reads the offering Spirit's shrine whole through the meme door and holds its canonical hash to the pin
 *             (`shrine-unknown`, `shrine-moved`), normalizes the launch params once (`cap`, `model`,
 *             `workdir`, `branch`, `log`, `repo`, `for`, `body`, `current`, `depth`, `bench`, `kind`), lands the wake msg
 *             `memory/wake/<id16>` named by the launch hash, lands a `summoned` entry on the Spirit's one stream (its pet, `bearing`
 *             the stream's own) carrying the pin and every param, then asks the breath on the wake itself (`breath=ask`), in the
 *             forge wiki, where the forge reads it off its shore and answers `om`, then `hum` when the body ends.
 *             A wake whose body breathes or hummed answers `standing` and starts nothing; a launch that started nothing
 *             closes the wake as `refused` (naming why) and leaves the entry standing, so the same line re-arms it with no second entry.
 *   the hum   a stream's return lands through the hum door in `./spirit.ts` (the record lands or reads first); `closeEdge` here
 *             names the record on the stream's open wake (`returned`) and joins the offerer's stream with one `return` msg, once per
 *             wake (`joined`). A stream write the msg door refuses never stops the wake or the return: the answer names why.
 *
 * The pure core (pin, launch envelope, refusals) stands in `@lararium/mesh/spirit-summons`; the host process gate stands in
 * `tools/summon-launch.mjs`. This door keeps the door calls and the launch seam.
 */
import { PET_NAME_LAW, SpiritRefusal, fieldsAndHashOf, shq, tiddlersOf, titlesOf } from "@lararium/mesh/spirit-shrine";
import {
  FORGE_CRAFT, LAUNCH_KEYS, SPIRIT_BEARING, WAKE_TAG, canonicalHex, wakeRead, wakeWrite, launchDoorsOnly, launchFields, launchKind, launchHolds, launchModel, launchOf, launchRead,
  omLine, paramOf, refLine, pinLine, shrineHolds, shrinePinOf, shrineWakeLines, streamInstanceOf, streamPartsOf, streamTagOf, streamWakeLines, summonCall, wakeLine, wakeStreamOf,
  type ServedAct, type ShrinePin, type StreamTag, type SummonLaunch,
} from "@lararium/mesh/spirit-summons";
import { findWorkAct, streamsFilterAt, streamsViewText, workSlotActs } from "@lararium/mesh/spirit-stack";
import { NOTE_MAX, readStream } from "@lararium/tw5/stream-entries";
import { summonedBreath, summonedStream } from "../summoned-stream.js";
import { emit } from "../render.js";
import { DoorUsage, wordOf, type DoorAnswer } from "./door-call.js";
import type { ParsedArgs } from "../parse-args.js";
import type { EdgeAsk, EdgeClosed } from "./spirit.js";

/** What a launch asks of the host: the cap, the one line, the model (no reach: a body launches with every tool admitted, custody at the doors), where the process stands, and where its stream lands (null: nowhere). */
export interface LaunchAsk { readonly cap: string; readonly prompt: string; readonly model: string | null; readonly cwd: string; readonly branch?: string | null; readonly log: string | null; /** The lanai launch: the body starts with the lares door alone. */ readonly doorsOnly?: boolean; /** The record in the forge wiki the ask rides on: the summons' wake record. */ readonly on: string }
/**
 * What the launch seam answers. THE SHORE IS THE DOOR: the ask lands as a record in the forge wiki and the forge answers on that
 * record, so the seam answers `asked` (the record named, no pid yet) or the forge's answer where one already stands on it.
 */
export type LaunchAnswer = { readonly ok: true; readonly pid: number | null; /** The log holding the body's stream and exit code, where the forge keeps one in the bench. */ readonly log?: string; /** `asked`: the ask stands, the forge has not answered; `spawned`: the forge's child stands; `ended`: it exited. */ readonly state?: "asked" | "spawned" | "ended"; /** The bench the body stands in, where the forge cut one. */ readonly bench?: string; /** The branch that bench holds: the one asked, or the instance's own where another body held it. */ readonly branch?: string; /** The ask record in the forge wiki. */ readonly ask?: string; /** A refusal the forge answered the last round, which this call re-armed. */ readonly prior?: string } | { readonly ok: false; readonly code: string; readonly message: string };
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
// file events on its projection): a wake msg carries its launch itself. Every one breathes (`breath`): the asker lands `ask`, the
// forge answers `om` (a body breathes) or `refused`, and a body's end hums (`hum`). The forge acts on `ask` alone, once per `asked` moment; an asker re-arms a refused or
// hummed record by landing `ask` again at a new moment, never by a clock that expires it.

/** The forge wiki: every record the forge answers, the wake msgs among them. */
export const FORGE_RECIPE = "forge";
/** The tag the forge reads a body's wake by. */
export const WAKE_ASK_TAG = WAKE_TAG;
type Door = SummonCtx["door"];

const tagged = (tags: string | undefined, tag: string): string => (tags ?? "").split(/\s+/).includes(tag) ? (tags ?? "").trim() : `${(tags ?? "").trim()} ${tag}`.trim();

/** The fields a body's wake carries for the forge to read off its shore: the breath, the moment asked, then the launch. Pure. */
export function askFields(ask: Omit<LaunchAsk, "on">, asked: string): Record<string, string> {
  return {
    // No prompt rides the record: the forge speaks the one line from the wake's nouns (to, stream, face; wake.speaks.the-nouns).
    breath: "ask", asked, cap: ask.cap, cwd: ask.cwd,
    ...(ask.model === null ? {} : { model: ask.model }),
    ...(ask.log === null ? {} : { log: ask.log }), ...(ask.branch == null ? {} : { branch: ask.branch }),
    ...(ask.doorsOnly === true ? { "doors-only": "true" } : {}),
  };
}

/** How a record breathes: none (nothing asked), open (`ask`), answered (`om`), ended (`hum`), refused. Pure. */
export function askStanding(fields: Readonly<Record<string, string>>): { readonly state: "none" | "open" | "answered" | "ended" | "refused" } {
  switch (fields["breath"]) {
    case "ask": return { state: "open" };
    case "om": return { state: "answered" };
    case "hum": return { state: "ended" };
    case "refused": return { state: "refused" };
    default: return { state: "none" };
  }
}

/**
 * Land one ask on its record and answer how it stands. A record that stands open or answered takes no second write (the forge
 * acts once per `asked` moment); one the forge refused, or whose body hummed, re-arms at a new moment, naming the refusal (`prior`).
 */
async function landAsk(door: Door, title: string, tag: string, fields: (asked: string) => Record<string, string>): Promise<{ live: Record<string, string>; prior: string | null }> {
  const live = fieldsAndHashOf(await door("forge", "tiddler-get", { recipe: FORGE_RECIPE, title }));
  const stands = askStanding(live.fields);
  if (stands.state === "open" || stands.state === "answered") return { live: live.fields, prior: null };
  const prior = stands.state === "refused" ? `${live.fields["refused"] ?? ""}: ${live.fields["why"] ?? ""}`.trim() : null;
  const next = { ...fields(new Date().toISOString()), tags: tagged(live.fields["tags"], tag) };
  const receipt = await door("forge", "tiddler-put", { recipe: FORGE_RECIPE, title, ...(live.hash !== null ? { base: live.hash } : {}), fields: next });
  const decision = String(receipt["decision"] ?? "");
  if (decision !== "put" && decision !== "noop") throw new SpiritRefusal("forge-ask-unlanded", `forge-ask-unlanded: the forge wiki answered ${decision || "nothing"} for ${title}; nothing asked. Read it, then run the same line again: \`lares get title=${shq(title)} recipe=${FORGE_RECIPE}\``, 4);
  return { live: { ...live.fields, ...next }, prior };
}

/** The forge's answer read off an ask record, as the launch seam answers it. Pure. */
export function launchAnswerOf(title: string, fields: Readonly<Record<string, string>>, prior: string | null = null): LaunchAnswer {
  const stands = askStanding(fields);
  if (stands.state === "refused") return { ok: false, code: fields["refused"] || "launch-cap-failed", message: fields["why"] || `the forge refused ${title}` };
  if (stands.state !== "answered" && stands.state !== "ended") return { ok: true, pid: null, state: "asked", ask: title, ...(prior === null ? {} : { prior }) };
  const pid = Number(fields["pid"]);
  const state = stands.state === "ended" ? "ended" : "spawned";
  return { ok: true, pid: Number.isInteger(pid) && fields["pid"] !== undefined ? pid : null, state, ask: title, ...(fields["bench"] ? { bench: fields["bench"] } : {}), ...(fields["branch"] ? { branch: fields["branch"] } : {}), ...(fields["log"] ? { log: fields["log"] } : {}) };
}

/** THE LAUNCH SEAM: the ask lands on its wake record in the forge wiki (`on`), and the forge answers there. */
export const askLaunch = (door: Door): Launch => async (ask) => {
  const { on: title, ...rest } = ask;
  const landed = await landAsk(door, title, WAKE_ASK_TAG, (asked) => askFields(rest, asked));
  return launchAnswerOf(title, landed.live, landed.prior);
};

/**
 * THE STREAM A SUMMONS NAMES: its Spirit's pet (the pet-name grammar, PET_NAME), and the bearing it takes
 * (`bearing=<t1.t2.t3>`), which tells two streams of one Spirit apart.
 */
function tagOf(args: ParsedArgs): StreamTag {
  const word = wordOf(args.options["to"]) ?? "";
  const bearing = wordOf(args.options["bearing"]);
  const cure = "lares msg to=<pet> shrine=<uri>@<hash> bearing=<ha.ka.ba>";
  if (bearing === null || !SPIRIT_BEARING.test(bearing)) throw new DoorUsage(`a summons names the bearing its stream takes, a three-term ha.ka.ba root (got "${bearing ?? ""}"): \`${cure}\``);
  const tag = streamTagOf(word, bearing);
  if (tag === null) throw new DoorUsage(`a summons names a pet: ${PET_NAME_LAW} (got "${word}"): \`${cure}\``);
  return tag;
}

const fieldsAt = async (ctx: Pick<SummonCtx, "door">, label: string, title: string, recipe: string = RECIPE): Promise<{ fields: Record<string, string>; hash: string | null }> =>
  fieldsAndHashOf(await ctx.door(label, "tiddler-get", { recipe, title }));

/** The words of a shrine's streams view: every stream tiddler under it (`[prefix[<shrine>/]]`), each after the last by title. */
const streamsAt = async (ctx: Pick<SummonCtx, "door">, label: string, shrine: string): Promise<string> =>
  streamsViewText(tiddlersOf(await ctx.door(label, "wiki-filter", { recipe: RECIPE, filter: streamsFilterAt(shrine), fields: ["title", "text"] })).map((t) => ({ title: t.title, text: String(t.fields["text"] ?? "") })));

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

// ── the log graph: summon forks a stream, a return joins it (comms-ux-enacts landing 17) ─────────────────────────

/** A note cut to the msg door's one line. */
const noteOf = (words: string): string => [...words.replace(/\s+/g, " ").trim()].slice(0, NOTE_MAX).join("").trim();

export { summonedStream };

/**
 * THE SUMMONER'S STREAM: `stream=` (a malformed one refuses), else the summoning session's own (`LARES_SUMMONED`, the stream a
 * summons started it under). Null for a hand that names none: the fork lands with no `re`, offered by `hand`.
 */
function summonerOf(args: ParsedArgs, ctx: Pick<SummonCtx, "summoned">): string | null {
  const named = wordOf(args.options["stream"]);
  if (named !== null) {
    if (readStream(named) === null) throw new DoorUsage(`stream= names the summoner's stream as its Spirit's pet: ${PET_NAME_LAW} (got "${named}")`);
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
 * on the entry itself, so the wake and the return read the launch the summons started. Its note names the launch hash, so
 * another param lands another entry. Lands once per wake (its `entry`).
 */
export async function forkStream(ctx: SummonCtx, launch: SummonLaunch, launchHash: string, summoner: string | null, entry: string | null): Promise<StreamLanding> {
  // The fork lands on the Spirit's one stream, its pet: every stream of a Spirit writes as the Spirit.
  const stream = launch.pet;
  if (readStream(stream) === null) {
    return { stream: null, title: null, decision: "skipped", re: [], why: `${stream} reads no stream name (a pet, lowercase and hyphen-joined), so no stream forks` };
  }
  if (entry !== null) return { stream, title: entry, decision: "standing", re: [] };
  const heads = summoner === null ? [] : await headsIn(ctx, summoner);
  if (!Array.isArray(heads)) return { stream, title: null, decision: "refused", re: [], why: heads.why };
  const model = launchModel(launch);
  return await landMsg(ctx, stream, heads, {
    stream, bearing: launch.bearing, breath: wakeWrite(launch).uri, slug: "summoned", about: pinLine(launch.shrine), launch: launchFields(launch), seat: launch.launchCap, ...(model === null ? {} : { model }),
    note: noteOf(`summoned by ${launch.offerer} under ${launch.shrine.hash.slice(0, 12)}, launch ${launchHash.slice(0, 12)}`),
  });
}

/** A put the door landed (`put`, `noop`), or `spirit-write-refused` naming what it answered and the cure that follows. */
const putLanded = (receipt: Record<string, unknown>, uri: string, cure: string): void => {
  const decision = String(receipt["decision"] ?? "");
  if (decision !== "put" && decision !== "noop") throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: the tiddler door answered ${decision || "nothing"} for ${uri}${cure.startsWith(";") ? "" : ", "}${cure}`, 4);
};

const wakeNotesOn = (ctx: Pick<SummonCtx, "door">, uri: string, fields: Record<string, string>): Promise<void> => wakeNotes(ctx as SummonCtx, "summon", uri, fields);

/** A base-checked field patch on the wake record (it rests in the forge wiki); a conflict re-reads, a count of rounds, never a wait. */
async function wakeNotes(ctx: SummonCtx, label: string, uri: string, fields: Record<string, string>): Promise<void> {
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

/**
 * A BODY WAKES TO A TASK OR NOT AT ALL (summons-door-trues; founding night, two bodies woke, found no task naming their bearing and
 * hummed): the summons carries an errand (`note=` or `about=`, which ride into the body's om), or the shrine's streams hold an open
 * act beyond a heading. Neither refuses `summons-no-task`, naming `lares spirit found` as the cure.
 */
async function taskHeld(ctx: SummonCtx, launch: SummonLaunch): Promise<void> {
  const named = paramOf(launch, "act");
  const text = await streamsAt(ctx, "summon", launch.shrine.uri);
  const where = `${launch.shrine.uri}'s streams`;
  // THE WAKE NAMES ITS ACT (the-wake.names.its-act): an act the summons names must stand open in a stream, or nothing starts.
  if (named !== null) {
    const act = findWorkAct(text, named);
    if (act === null) {
      const heads = workSlotActs(text).filter((a) => !a.landed).map((a) => a.slug);
      throw new SpiritRefusal("summons-act-unknown", `summons-act-unknown: ${where} name no act "${named}"; nothing started. ${heads.length === 0 ? "No act stands open there" : `Open acts: ${heads.join(", ")}`}; summon again naming one: \`${summonLine(launch).replace(` act=${shq(named)}`, "")} act=<heading-slug>\``, 4);
    }
    if (act.landed) throw new SpiritRefusal("summons-act-landed", `summons-act-landed: the act "${act.heading}" reads landed in ${where}, so ${launch.pet} would wake to finished work; nothing started. Name an open act, or found a new one: \`lares spirit found work=${launch.pet} lead=<words>\``, 4);
    return;
  }
  if (paramOf(launch, "note") !== null || paramOf(launch, "about") !== null) return;
  const acts = text.split("\n").filter((line) => line.trim() !== "" && !/^\s*!/.test(line));
  if (acts.length > 0) return;
  throw new SpiritRefusal("summons-no-task", `summons-no-task: ${launch.shrine.uri} holds no open act in its streams and the summons carries no note= or about=, so ${launch.pet} would wake to no task; nothing started. Set the task into the shrine: \`lares spirit found work=${launch.pet} lead=<words>\` and summon again, or ride the errand on the line: \`${summonLine(launch)} note=<one line>\``, 4);
}

/** The line that summons this launch again, as a cure names it. */
const summonLine = (launch: SummonLaunch): string => summonCall(launch, pinLine(launch.shrine), launch.params);

/**
 * THE BEARING HOLDS ONE OPEN EDGE: each other wake on the pet's bearing that no refusal, return or supersession closed takes
 * `superseded=<this wake>`. A body of the earlier wake still running ends by its record; its hum finds this edge, never three.
 */
export async function supersedeOpen(ctx: Pick<SummonCtx, "door">, launch: Pick<SummonLaunch, "pet" | "bearing">, current: string): Promise<string[]> {
  const open = titlesOf(await ctx.door("summon", "wiki-filter", { recipe: FORGE_RECIPE, filter: `[tag[${WAKE_TAG}]field:to[${launch.pet}]field:bearing[${launch.bearing}]!field:breath[refused]!has[superseded]!has[returned]]` }));
  const prior = open.filter((title) => title !== current);
  for (const title of prior) await wakeNotesOn(ctx, title, { superseded: current });
  return prior;
}

/** `lares msg to=<pet> shrine=<uri>@<hash> bearing=<ha.ka.ba> …`: read and hold the pin, land the edge and the entry, start the stream. */
export async function summonInstance(args: ParsedArgs, ctx: SummonCtx): Promise<number> {
  const tag = tagOf(args);
  const pin = pinOf(args, `lares msg to=${tag.pet} bearing=${tag.bearing}`);
  // THE SUMMONER'S STREAM READS BEFORE ANYTHING LANDS, so a malformed `stream=` leaves no edge.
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
  await taskHeld(ctx, launch);
  const wake = wakeWrite(launch);
  const stands = await fieldsAt(ctx, "summon", wake.uri, FORGE_RECIPE);
  const standing = wakeRead(wake.uri, stands.fields);
  const prompt = wakeLine(launch);
  // A RETRY FINDS THE WAKE BREATHING: a record whose body breathes (om) or hummed starts no second stream.
  if (standing !== null && (standing.breath === "om" || standing.breath === "hum")) {
    emit(args, {
      ok: true, data: { pet: launch.pet, bearing: launch.bearing, address: launch.address, shrine: pinLine(pin), wake: wake.uri, decision: "standing", breath: standing.breath, returned: standing.returned },
      human: () => console.log(`wake stands: ${wake.uri} (${launch.address}, breath ${standing.breath}${standing.returned === null ? "" : `, returned ${standing.returned}`}); nothing started`),
    });
    return 0;
  }
  // A FORGE MUST WELCOME THE CRAFT before anything lands; the wake then rides the forge wiki, which every forge reads.
  await selectForge(ctx, launch);
  // THE WAKE MSG LANDS AHEAD OF THE LAUNCH, so a process never stands that the house holds no record of.
  if (standing === null) {
    putLanded(await ctx.door("summon", "tiddler-put", { recipe: FORGE_RECIPE, title: wake.uri, fields: { ...wake.fields, "offered-as": ctx.hand() ? "hand" : "seat" } }), wake.uri, `so nothing started; read it: \`lares get title=${shq(wake.uri)} recipe=${FORGE_RECIPE}\``);
  }
  // THE ENTRY CARRIES THE LAUNCH AHEAD OF THE PROCESS: the stream wakes onto its pet's record already holding what woke it.
  const fork = await forkStream(ctx, launch, wake.hash, summoner, stands.fields["entry"] || null);
  if (fork.decision === "landed") await wakeNotes(ctx, "summon", wake.uri, { entry: fork.title! });
  const log = paramOf(launch, "log");
  // ONE BENCH BINDS WORKER BODIES ONLY: a stream of thought (`kind=thought`) edits no tree, so it asks no bench and wakes in the forge's home.
  const branch = paramOf(launch, "branch") ?? (launchKind(launch) === "thought" ? null : `bench/${launch.pet}/${launch.bearing}`);
  // THE WAKE IS THE ASK: the launch rides the wake record itself, in the forge wiki, and the forge answers its breath there (om, bench, pid).
  const started = await ctx.launch({ cap: launch.launchCap, prompt, model: launchModel(launch), cwd: FORGE_HOME, branch, log, ...(launchDoorsOnly(launch) ? { doorsOnly: true } : {}), on: wake.uri });
  // A REFUSED LAUNCH CLOSES ITS WAKE AS REFUSED, naming why, so no hum ever reads it as an open edge; the same line re-arms it.
  if (!started.ok) {
    await wakeNotes(ctx, "summon", wake.uri, { breath: "refused", refused: started.code, why: started.message });
    throw new SpiritRefusal(started.code, `${started.message.startsWith(`${started.code}:`) ? started.message : `${started.code}: ${started.message}`} The wake ${wake.uri} reads refused, so the same line asks again: \`${line}\``, 4);
  }
  // A RE-SUMMONS SUPERSEDES (the-wake.names.its-act): once the launch stood, every earlier open wake on this pet's bearing closes as superseded by this one, so the hum names one edge.
  const superseded = await supersedeOpen(ctx, launch, wake.uri);
  const asked = started.state === "asked";
  const cwd = started.bench ?? FORGE_HOME;
  const breath = started.state === "ended" ? "hum" : "om";
  // A seam that answered at once (no forge record) leaves its breath on the wake here; the forge writes its own answer.
  if (started.ask === undefined) await wakeNotes(ctx, "summon", wake.uri, { breath, bench: cwd, ...(branch === null ? {} : { branch: started.branch ?? branch }), ...(log === null ? {} : { log }), ...(started.pid === null ? {} : { pid: String(started.pid) }) });
  const read = `lares get title=${shq(wake.uri)} recipe=${FORGE_RECIPE}`;
  const said = asked ? `asked: the forge answers the breath on the wake (read it: ${read})${started.prior === undefined ? "" : `; it refused the last ask: ${started.prior}`}` : `breath ${breath}: ${launch.launchCap}${launchModel(launch) === null ? "" : ` ${launchModel(launch)}`}${started.pid === null ? "" : ` (pid ${started.pid})`} in ${cwd}`;
  emit(args, {
    ok: true, data: { pet: launch.pet, bearing: launch.bearing, address: launch.address, shrine: pinLine(pin), wake: wake.uri, decision: asked ? "asked" : "launched", breath: asked ? "ask" : breath, pid: started.pid, ...(started.prior === undefined ? {} : { prior: started.prior }), prompt, offerer: launch.offerer, face: launch.face, cwd, branch, log, params: launch.params, stream: fork.stream, summoner, fork, superseded },
    human: () => console.log(`woke: ${launch.address} under ${pinLine(pin)}\n  ${said}\n  ${branch === null ? "a stream of thought: no bench" : `bench branch: ${started.branch ?? branch}`}\n  ${log === null ? "its log lands nowhere (wake with log=/absolute/file to keep one)" : `its log: ${log}`}\n  ${streamLine(fork, summoner)}\n  wake: ${wake.uri}\n  it hums by: lares spirit hum ${launch.pet} bearing=${launch.bearing} file=-`),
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
 * THE RETURN JOINS THE SUMMONER'S STREAM: one entry on it, `to` the summoner, `re` the pinned shrine and the instance's last
 * entry (its stream's heads), `about` the return record at its hash. Lands once per edge (`joined`). A summons that named no
 * summoner's stream joins none.
 */
async function joinStream(ctx: SummonCtx, wakeUri: string, wake: Readonly<Record<string, string>>, ask: EdgeAsk, returned: string): Promise<StreamLanding> {
  const joined = wake["joined"] || null;
  // The summoner reads off the msg's own offerer: a pet's stream, never `hand`.
  const offerer = wake["offerer"] ?? "";
  const summoner = offerer !== "hand" && readStream(offerer) !== null ? offerer : null;
  if (summoner === null) return { stream: null, title: null, decision: "skipped", re: [], why: "the summons named no summoner's stream, so the return joins none" };
  if (joined !== null) return { stream: summoner, title: joined, decision: "standing", re: [] };
  // The stream writes its Spirit's one stream, its pet.
  const own = ask.pet;
  const heads = readStream(own) === null ? [] : await headsIn(ctx, own);
  if (!Array.isArray(heads)) return { stream: summoner, title: null, decision: "refused", re: [], why: heads.why };
  const re = [...(wake["shrine"] ? [wake["shrine"]] : []), ...heads];
  return await landMsg(ctx, summoner, re, { stream: summoner, to: summoner, breath: wakeUri, about: returned, slug: "return", note: noteOf(`return from ${wake["address"] || ask.pet}`) });
}

/**
 * THE EDGE HALF OF A RETURNING HUM (`lares spirit hum <pet> [bearing=<ha.ka.ba>] file=-|text=|record=`, in `./spirit.ts`): the
 * record already stands; here the stream's wake edge names it as `returned=<uri>@<hash>`. WHICH EDGE: the pet's one edge (on the
 * bearing, where the line names one) with no return yet, else its one edge; null where none names the pet (the return stands on its own).
 * Several open edges refuse `summons-ambiguous`, naming the bearings that tell them apart.
 */
export async function closeEdge(ctx: SummonCtx, ask: EdgeAsk): Promise<EdgeClosed | null> {
  const who = ask.bearing === null ? ask.pet : `${ask.pet} bearing=${ask.bearing}`;
  const again = `lares spirit hum ${who} record=${shq(ask.record)}`;
  // A refused wake started no body, and a superseded one a later summons on its bearing replaced, so neither names an edge a return closes.
  const names = `[tag[${WAKE_TAG}]field:to[${ask.pet}]${ask.bearing === null ? "" : `field:bearing[${ask.bearing}]`}!field:breath[refused]!has[superseded]`;
  const all = titlesOf(await ctx.door("hum", "wiki-filter", { recipe: FORGE_RECIPE, filter: `${names}]` }));
  if (all.length === 0) return null;
  const open = all.length === 1 ? all : titlesOf(await ctx.door("hum", "wiki-filter", { recipe: FORGE_RECIPE, filter: `${names}!has[returned]]` }));
  if (open.length > 1) {
    const bearings = [...new Set(await Promise.all(open.map(async (t) => (await fieldsAt(ctx, "hum", t, FORGE_RECIPE)).fields["bearing"] ?? "?")))];
    throw new SpiritRefusal("summons-ambiguous", `summons-ambiguous: ${open.length} open summonses name ${who} (bearings ${bearings.slice(0, 4).join(", ")}); the return itself stands at ${ask.record}, and no edge names it yet. Name the stream's bearing: \`lares spirit hum ${ask.pet} bearing=${bearings[0] ?? "<ha.ka.ba>"} record=${shq(ask.record)}\``, 4);
  }
  const uri = open[0] ?? all[0]!;
  const edge = await fieldsAt(ctx, "hum", uri, FORGE_RECIPE);
  const standing = wakeRead(uri, edge.fields);
  if (standing === null || standing.pet !== ask.pet || (ask.bearing !== null && standing.bearing !== ask.bearing)) return null;
  const back = await fieldsAt(ctx, "hum", ask.record);
  if (back.hash === null) throw new SpiritRefusal("return-unknown", `return-unknown: no record stands at ${ask.record} under the face that answered; the edge ${uri} names nothing. Hum the report itself: \`lares spirit hum ${who} file=<path|->\``, 4);
  const returned = `${ask.record}@${back.hash}`;
  if (standing.returned !== returned) {
    putLanded(await ctx.door("hum", "tiddler-put", { recipe: FORGE_RECIPE, title: uri, ...(edge.hash !== null ? { base: edge.hash } : {}), fields: { returned, "returned-at": ctx.now().toISOString() } }), uri, `; the return itself stands at ${ask.record}. Run the line again once the edge settles: \`${again}\``);
  }
  // THE RETURN RIDES AS A MSG on the summoner's stream, after the edge names the record; the edge records the entry.
  const join = await joinStream(ctx, uri, edge.fields, ask, returned);
  if (join.decision === "landed") await wakeNotes(ctx, "hum", uri, { joined: join.title! });
  return { edge: uri, offerer: standing.offerer, decision: standing.returned === returned ? "standing" : "put", join, act: edge.fields["act"] || null, shrine: standing.shrine };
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
export async function shrineWake(args: ParsedArgs, ctx: Pick<SummonCtx, "door" | "face">, pet: string, env: Readonly<Record<string, string | undefined>> = process.env): Promise<{ tag: StreamTag; shrine: ShrinePin; launch: SummonLaunch | null; lead: string } | null> {
  const streamWord = wordOf(args.options["stream"]);
  if (streamWord !== null && wordOf(args.options["shrine"]) === null) return await streamWake(ctx, pet, streamWord, env);
  if (wordOf(args.options["shrine"]) === null) return null;
  const tag = streamTagOf(pet, wordOf(args.options["bearing"]));
  if (tag === null) throw new DoorUsage(`a wake under a shrine names the bearing its stream takes, a three-term ha.ka.ba root: \`lares spirit om ${pet} shrine=<uri>@<hash> bearing=<ha.ka.ba>\``);
  const pin = pinOf(args, `lares spirit om ${pet}`);
  await shrineVerified(ctx, "om", pin.uri, pin, omLine(tag, pinLine(pin)));
  const launch = await summonedEntry(ctx, tag, pin);
  return { tag, shrine: pin, launch, lead: shrineWakeLines(tag, pin, launch, ctx.face(), await servedActOf(ctx, pin, launch)) };
}

/** The act a wake's summons names, as the shrine's streams read it now; null where it names none or no stream answers it. */
async function servedActOf(ctx: Pick<SummonCtx, "door">, pin: ShrinePin, launch: SummonLaunch | null): Promise<ServedAct | null> {
  const named = launch === null ? null : paramOf(launch, "act");
  if (named === null) return null;
  const act = findWorkAct(await streamsAt(ctx, "om", pin.uri), named);
  return act === null ? null : { slug: act.slug, heading: act.heading, text: act.text, landed: act.landed };
}

/**
 * THE WAKE ON A STREAM (wake.speaks.the-nouns: `lares spirit om <pet> stream=<shrine>/<stream>`, the one line every keeper speaks
 * from a wake record's nouns): the stream names its own shrine, which reads LIVE, never held to a pin; the wake record this
 * process woke under (`LARES_SUMMONED`), where it names this pet and this stream, hands its act and its errand. The session key
 * derives from the pet and the stream's title.
 */
async function streamWake(ctx: Pick<SummonCtx, "door" | "face">, pet: string, word: string, env: Readonly<Record<string, string | undefined>>): Promise<{ tag: StreamTag; shrine: ShrinePin; launch: null; lead: string }> {
  const stream = streamPartsOf(word);
  if (stream === null || stream.pet !== pet) throw new DoorUsage(`stream= names a stream of ${pet}'s own shrine, its #/intent slot or a stream tiddler: \`lares spirit om ${pet} stream=lar:///ha.ka.ba/shrine/spirit/${pet}/<stream>\` (got "${word}")`);
  const live = await shrineHashAt(ctx, "om", stream.shrine);
  if (live === null) throw new SpiritRefusal("shrine-unknown", `shrine-unknown: no whole carrier answers ${stream.shrine} under the face that answered; nothing woke. Read it: \`lares get title=${shq(stream.shrine)} aperture=measure\``, 4);
  const breath = summonedStream(env) === pet ? summonedBreath(env) : null;
  const read = breath === null ? null : (await fieldsAt(ctx, "om", breath, FORGE_RECIPE)).fields;
  const wake = read !== null && wakeStreamOf(read)?.title === stream.title ? read : null;
  const tag: StreamTag = { pet, bearing: stream.name, instance: streamInstanceOf(pet, stream.title) };
  return { tag, shrine: { uri: stream.shrine, hash: live, pet }, launch: null, lead: streamWakeLines(stream, ctx.face(), wake) };
}
