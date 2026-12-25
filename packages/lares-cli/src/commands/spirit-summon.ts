/**
 * `lares msg to=<pet> shrine=<uri> bearing=<ha.ka.ba> [launch params]`, and the stream half of a returning hum — THE SUMMONS IS
 * THE STREAM (lar:///ha.ka.ba/memory/rulings/the-shrine-carries-the-lifecycle; wake.burns.into-the-stream): the house starts its own
 * arms under a shrine it reads live, and the whole lifecycle rides one stream tiddler.
 *
 *   the msg   reads the named Spirit's shrine whole and live through the meme door (`shrine-unknown`), normalizes the launch params
 *             once, and lands the summons as words in the stream it serves (`<pet's shrine>/<bearing>`) carrying the msg fields
 *             (one-msg-shape: `msg-to`, `msg-from`, `caused-by`, `listenable`, `subscribable` `om`, `place`) and the launch, in
 *             the wiki its place hears (the stream crosses there: `lar://herm/…` for a doors-only body, `lar://forge/…` for one with a bench).
 *             The launch seam asks the breath on that same stream (`breath=ask`); the keeper answers there `om`, then `hum` when
 *             the body ends. A stream whose body breathes answers `standing` and starts nothing; a launch that started nothing
 *             closes the stream's breath as `refused` (naming why), so the same line re-arms it with no second words. No
 *             `memory/wake/<hex>` record, no sidecar.
 *   the hum   a stream's return lands as words appended TO THE STREAM (`streamReturn` here; never a return record): the stream
 *             the summons started this process under (`LARES_SUMMONED`), the one a line names (`stream=<address>`), or the pet's
 *             stream on `bearing=`. The stream takes `returned`, and the summoner's own stream (its `msg-from`, where it names a
 *             stream) takes one line naming the return.
 *
 * The pure core (the shrine's naming, launch envelope, refusals) stands in `@lararium/mesh/spirit-summons`; the host process gate
 * stands in `tools/summon-launch.mjs`. This door keeps the door calls and the launch seam.
 */
import { wikiTitle } from "@lararium/mesh/wiki-title";
import type { WakingStream } from "@lararium/mesh/spirit-unfold";
import { PET_NAME_LAW, SpiritRefusal, aspectLineOf, fieldsAndHashOf, intentAsk, intentHeadingOf, shq, slotBody, tiddlersOf, titlesOf } from "@lararium/mesh/spirit-shrine";
import {
  FORGE_CRAFT, LAUNCH_KEYS, SPIRIT_BEARING, breathOf, canonicalHex, launchKind, launchHolds, launchModel, launchOf, launchStream,
  launchStreamAddress, paramOf, summonsSeatOf, shrineRefOf, spaceOfIsland, streamAddressOf, streamInstanceOf, streamRefOf, streamTagOf, streamWaking, summonCall, summonsNeeds,
  summonsFields, wakeLine, type IslandBook, type ShrinePin, type StreamRef, type StreamTag, type SummonLaunch, type SummonsSeat,
} from "@lararium/mesh/spirit-summons";
import { SHRINE_KIND_FIELDS, SPIRIT_PREFIX, streamAhsFilterOf, streamWordsOf, streamsFilterAt } from "@lararium/mesh/spirit-stack";
import { AH_LANDED, ahPutOf } from "./spirit/slots.js";
import { OwedHome } from "./spirit/door.js";
import { NOTE_MAX, readStream } from "@lararium/tw5/breath-grammar";
import { WIRES_FIELD, wiresField, wiresOf } from "@lararium/tw5/kilo-pour";
import { HERM_WIKI_SLUG } from "@lararium/mesh/lar-uris";
import { summonedStream, summonedStreamRef } from "../summoned-stream.js";
import { islandBookAtDoor } from "../island-book-door.js";
import { emit } from "../render.js";
import { DoorUsage, wordOf, type DoorAnswer } from "./door-call.js";
import type { ParsedArgs } from "../parse-args.js";
import type { EdgeAsk, EdgeClosed } from "./spirit.js";
export type { StreamRef };

/** What a launch asks of the host: the cap, the one line, the model (no reach: a body launches with every tool admitted, custody at the doors), where the process stands, and where its stream lands (null: nowhere). */
export interface LaunchAsk { readonly cap: string; readonly prompt: string; readonly model: string | null; readonly cwd: string; readonly branch?: string | null; readonly log: string | null; /** The lanai launch: the body starts with the lares door alone. */ readonly doorsOnly?: boolean; /** The stream tiddler the ask rides on: the summons itself. */ readonly on: string; /** The wiki that stream breathes in, the one its keeper hears. */ readonly wiki: string }
/**
 * What the launch seam answers. THE SHORE IS THE DOOR: the ask lands on the stream in the wiki its keeper hears, and the keeper answers on that
 * record, so the seam answers `asked` (the record named, no pid yet) or the forge's answer where one already stands on it.
 */
export type LaunchAnswer = { readonly ok: true; readonly pid: number | null; /** The log holding the body's stream and exit code, where the forge keeps one in the bench. */ readonly log?: string; /** `asked`: the ask stands, the forge has not answered; `spawned`: the forge's child stands; `ended`: it exited. */ readonly state?: "asked" | "spawned" | "ended"; /** The bench the body stands in, where the forge cut one. */ readonly bench?: string; /** The branch that bench holds: the one asked, or the instance's own where another body held it. */ readonly branch?: string; /** The stream the ask rides on, in the forge wiki. */ readonly ask?: string; /** A refusal the forge answered the last round, which this call re-armed. */ readonly prior?: string } | { readonly ok: false; readonly code: string; readonly message: string };
/** The launch seam: the breath asked on the stream by default; a suite names a stub, so no test starts a model. */
export type Launch = (ask: LaunchAsk) => Promise<LaunchAnswer>;

/** What this door borrows from the spirit door: its door call (refusals printed, the answering face kept), the hand read, the clock, the launch. */
export interface SummonCtx {
  /** A named home can receive a queued put even when its reads cannot open. */
  readonly home?: string | null;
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
// file events on its projection): a summons lands as its stream tiddler there, the launch on it. Every one breathes (`breath`):
// the asker lands `ask`, the forge answers `om` (a body breathes) or `refused`, and a body's end hums (`hum`). The forge acts on
// `ask` alone, once per `asked` moment; an asker re-arms a refused or hummed stream by landing `ask` again at a new moment, never by
// a clock that expires it.

/**
 * The space a stream's island reads under, or the refusal naming it out of reach. THE ISLAND BOOK ALONE (who-at-island: realms
 * keep custody and leave the address): the word reads through the island book whose labels rest as records (`island-book-door.ts`
 * reads them through the door), the one resolver the CLI's absolute titles and the papalohe crossing share; a word it binds no
 * space to refuses `island-out-of-reach`.
 */
export function spaceOrRefuse(island: string | null, address: string, book: IslandBook): string {
  const space = spaceOfIsland(island, "default", book);
  if (space === null) throw new SpiritRefusal("island-out-of-reach", `island-out-of-reach: ${address} names the island ${island}, and no space on this vessel answers that petname or key; nothing read. Name a stream here (lar:///…) or on an island this vessel reaches (${book.petnames().join(", ")}).`, 4);
  return space;
}
type Door = SummonCtx["door"];

/** The fields a stream carries for the forge to read off its shore: the breath, the moment asked, then the launch. Pure. */
export function askFields(ask: Omit<LaunchAsk, "on" | "wiki">, asked: string): Record<string, string> {
  return {
    // No prompt rides the record: the forge speaks the one line from the stream itself (its title, its island, its face).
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
 * THE LAST STREAM'S END MARKS (lar:///ha.ka.ba/memory/rulings/streams-on-one-intent): a bearing outlasts its streams, so the ask or the
 * wake that opens a new breath lifts what the last one's end laid. Left standing, `returned` reads a body in use as ended to the
 * reaper, and a body that died as one that handed its words back. The keeper's `om` lifts neither: a quick body may have hummed first.
 */
export const END_MARKS = ["returned", "exit"] as const;
const endMarksOn = (fields: Readonly<Record<string, string>>): { unset?: string[] } => {
  const unset = END_MARKS.filter((key) => Object.hasOwn(fields, key));
  return unset.length > 0 ? { unset } : {};
};

/**
 * Land one ask on its record and answer how it stands. A record that stands open or answered takes no second write (the forge
 * acts once per `asked` moment); one the forge refused, or whose body hummed, re-arms at a new moment, naming the refusal (`prior`).
 */
async function landAsk(door: Door, wiki: string, title: string, fields: (asked: string) => Record<string, string>): Promise<{ live: Record<string, string>; prior: string | null }> {
  const live = fieldsAndHashOf(await door("summon", "tiddler-get", { recipe: wiki, title }));
  const stands = askStanding(live.fields);
  if (stands.state === "open" || stands.state === "answered") return { live: live.fields, prior: null };
  const prior = stands.state === "refused" ? `${live.fields["refused"] ?? ""}: ${live.fields["why"] ?? ""}`.trim() : null;
  const next = fields(new Date().toISOString());
  const receipt = await door("summon", "tiddler-put", { recipe: wiki, title, ...(live.hash !== null ? { base: live.hash } : {}), fields: next, ...endMarksOn(live.fields) });
  const decision = String(receipt["decision"] ?? "");
  if (decision !== "put" && decision !== "noop") throw new SpiritRefusal("forge-ask-unlanded", `forge-ask-unlanded: the ${wiki} wiki answered ${decision || "nothing"} for ${title}; nothing asked. Read it, then run the same line again: \`lares get title=${shq(wikiTitle(wiki, title))}\``, 4);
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

/** THE LAUNCH SEAM: the ask lands on its stream (`on`) in the wiki its keeper hears, and the keeper answers there. */
export const askLaunch = (door: Door): Launch => async (ask) => {
  const { on: title, wiki, ...rest } = ask;
  const landed = await landAsk(door, wiki, title, (asked) => askFields(rest, asked));
  return launchAnswerOf(title, landed.live, landed.prior);
};

/**
 * THE STREAM A SUMMONS NAMES: its Spirit's pet (the pet-name grammar, PET_NAME), and the bearing it takes
 * (`bearing=<t1.t2.t3>`), which tells two streams of one Spirit apart.
 */
function tagOf(args: ParsedArgs): StreamTag {
  const word = wordOf(args.options["to"]) ?? "";
  const bearing = wordOf(args.options["bearing"]);
  const cure = "lares msg to=<pet> shrine=<uri> bearing=<ha.ka.ba>";
  if (bearing === null || !SPIRIT_BEARING.test(bearing)) throw new DoorUsage(`a summons names the bearing its stream takes, a three-term ha.ka.ba root (got "${bearing ?? ""}"): \`${cure}\``);
  const tag = streamTagOf(word, bearing);
  if (tag === null) throw new DoorUsage(`a summons names a pet: ${PET_NAME_LAW} (got "${word}"): \`${cure}\``);
  return tag;
}

const fieldsAt = async (ctx: Pick<SummonCtx, "door">, label: string, title: string, recipe: string = RECIPE): Promise<{ fields: Record<string, string>; hash: string | null }> =>
  fieldsAndHashOf(await ctx.door(label, "tiddler-get", { recipe, title }));

/** One stream's words in the recipe it rests in: its head's brief and its entries in breath order; the head's own text where the read refuses. */
async function streamWordsAt(ctx: Pick<SummonCtx, "door">, title: string, recipe: string, fallback: string): Promise<string> {
  try {
    const page = await ctx.door("om", "wiki-filter", { recipe, filter: `[[${title}]] ${streamAhsFilterOf(title)}`, fields: [...SHRINE_KIND_FIELDS] });
    return streamWordsOf(tiddlersOf(page)).find((w) => w.title === title)?.text ?? fallback;
  } catch (e) {
    if (e instanceof SpiritRefusal || e instanceof DoorUsage) return fallback;
    throw e;
  }
}

/**
 * THE SHRINE HOLDS ONE CLEAR INTENT (mantle.holds.intent): a summons reads the shrine's `#/intent` before anything lands, and
 * refuses `spirit-intent-unseeded` where it stands blank, naming the om that seeds it. Answers its heading and its whole body.
 */
async function intentAt(ctx: Pick<SummonCtx, "door">, label: string, pet: string, uri: string): Promise<{ heading: string; body: string }> {
  const out = await ctx.door(label, "tiddler-get", { recipe: RECIPE, title: uri, meme: true, slot: "#/intent" });
  const text = (out["meme"] as { slotText?: unknown } | null | undefined)?.slotText;
  const body = typeof text === "string" ? slotBody(text) : null;
  intentAsk(pet, body, null, true);
  return { heading: intentHeadingOf(body)!, body: body ?? "" };
}

/** The `shrine=<uri>` a line names (a hash it still carries rides ignored: the shrine reads live), or the usage it owes. */
function shrineOf(args: ParsedArgs, line: string): ShrinePin {
  const word = wordOf(args.options["shrine"]);
  const shrine = shrineRefOf(word);
  if (shrine === null) throw new DoorUsage(`${line} names the Spirit's shrine it reads: shrine=lar:///ha.ka.ba/shrine/spirit/<pet> (got "${word ?? ""}")`);
  return shrine;
}

/** The canonical hash the whole-meme door answers for a shrine's address; null where no carrier answers it. */
async function shrineHashAt(ctx: Pick<SummonCtx, "door">, label: string, uri: string): Promise<string | null> {
  const out = await ctx.door(label, "tiddler-get", { recipe: RECIPE, title: uri, meme: true, aperture: "arc" });
  const meme = out["meme"] as { canonicalHash?: unknown } | null | undefined;
  const hex = typeof meme?.canonicalHash === "string" ? canonicalHex(meme.canonicalHash) : "";
  return hex === "" ? null : hex;
}

/** THE SHRINE STANDS, OR NOTHING ACTS: read whole and live (no pin holds it; wake.speaks.the-nouns); `shrine-unknown` where no carrier answers. */
export async function shrineLive(ctx: Pick<SummonCtx, "door">, label: string, shrine: ShrinePin): Promise<ShrinePin> {
  const live = await shrineHashAt(ctx, label, shrine.uri);
  if (live === null) throw new SpiritRefusal("shrine-unknown", `shrine-unknown: no whole carrier answers ${shrine.uri} under the face that answered; nothing started. Read it: \`lares get title=${shq(shrine.uri)} aperture=measure\``, 4);
  return { ...shrine, hash: live };
}

// ── the stream: the summons lands its words and its msg fields there, and a return appends to it ──────────────────────

/** A note cut to one line. */
const noteOf = (words: string): string => [...words.replace(/\s+/g, " ").trim()].slice(0, NOTE_MAX).join("").trim();

export { summonedStream };

/**
 * THE SUMMONER'S STREAM: `stream=` (a malformed one refuses), else the summoning session's own (`LARES_SUMMONED`, the stream a
 * summons started it under). Null for a hand that names none: the msg names `hand` as its sender.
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

/** Where a msg landed: the sender's entry (its whole words in its text) and the record the wire pass delivers to the addressee. */
export interface MsgLanded { readonly entry: string; readonly delivers: string }

/**
 * A MSG CARRIES WHOLE WORDS (lar:///ha.ka.ba/memory/rulings/msg-carries-whole-words): the words ride the msg door whole, multi-line
 * and uncapped, as one entry `to=<pet>` on the sender's stream (the summoner's, else the addressee's own for a hand); the wire pass
 * lands the one msg shape at the addressee's shrine (`<shrine>/msg/hear/<hash>`), which the ewer pours into a breathing body and the
 * card reads at the next om. `about` names the stream the msg is for, where it names one. Refuses `msg-refused` where nothing landed.
 */
async function landMsg(ctx: Pick<SummonCtx, "soft">, pet: string, summoner: string | null, words: string, about: string | null): Promise<MsgLanded> {
  const own = summonedStreamRef(process.env);
  const from = summoner !== null && own !== null && own.pet === summoner ? own.address : null;
  const answer = await ctx.soft("msg", { recipe: RECIPE, stream: summoner ?? pet, to: pet, note: words, ...(about === null ? {} : { about }), ...(from === null ? {} : { from }) });
  const entry = answer.ok ? answer.output["title"] : null;
  const delivers = answer.ok ? answer.output["delivers"] : null;
  if (typeof entry !== "string" || entry === "" || typeof delivers !== "string" || delivers === "") {
    throw new SpiritRefusal("msg-refused", `msg-refused: the msg door landed no msg for ${pet} (${answer.ok ? `it answered ${String(answer.output["decision"] ?? "nothing")}` : answer.message}); nothing started.`, 4);
  }
  return { entry, delivers };
}

/**
 * THE SUMMONS LANDS AS WORDS IN THE STREAM IT SERVES, AND THE STREAM IS THE MSG (wake.burns.into-the-stream): one plain line
 * appended to `<pet's shrine>/<bearing>` in the forge wiki, the msg fields and the launch laid on the same tiddler in one put.
 * It names who offered and the cap, so the stream reads what woke it (its title names the work); the words a `note=` msg
 * carries land whole just above it. A stream that already reads its summons (`standing`) takes no second line.
 */
export async function streamWords(ctx: SummonCtx, launch: SummonLaunch, seat: SummonsSeat, summoner: string | null, standing: boolean, whole: string | null = null, aspect: string | null = null): Promise<StreamLanding> {
  const stream = launchStream(launch);
  if (standing) return { stream, title: stream, decision: "standing", re: [] };
  const model = launchModel(launch);
  const words = `summoned by ${launch.offerer} · ${launch.launchCap}${model === null ? "" : ` ${model}`}`.replace(/\s+/g, " ").trim();
  const fields = { ...summonsFields(launch, seat), "offered-as": ctx.hand() ? "hand" : "seat" };
  // A MSG CARRIES WHOLE WORDS: the words a `note=` msg carries land whole just above the summons line, so every line below that
  // line stays the wake's own (hum core `wakeWords`): a body that landed nothing reads silent, never returned.
  const lead = whole === null ? "" : `${whole.trim()}
`;
  // An append carries no fields (the put door's append-alone law): the words land first, then the msg fields as their own patch.
  // A STREAM CHILD NEVER STANDS BLANK: one the summons founds opens on the aspect of the shrine's intent its bearing clarifies.
  const answer = await ctx.soft("tiddler-put", { recipe: seat.wiki, title: stream, append: `${aspect === null ? "" : `${aspect}\n`}${lead}${words}\n`, create: true });
  const decision = answer.ok ? String(answer.output["decision"] ?? "") : "";
  if (decision === "put" || decision === "noop") {
    await streamNotes(ctx, "summons", stream, fields, seat.wiki);
    await crossingAtHome(ctx, launch, seat);
    return { stream, title: stream, decision: "landed", re: summoner === null ? [] : [summoner] };
  }
  return { stream, title: null, decision: "refused", re: [], why: answer.ok ? `the tiddler door answered ${decision || "nothing"}` : answer.message };
}

/**
 * THE CARRIAGE ACT, SEEN FROM HOME (lar:///ha.ka.ba/memory/rulings/who-at-island): the stream crossed to the island its place hears, so the
 * shrine's own island keeps one field on the stream's title, `msg-to` its absolute address (`lar://herm/…`). The `#/streams` view
 * lists it there by that address, reading out of reach, and a kilo here leaves it for the island it names. Softly: a home that took
 * no field never stops a summons already landed. KAIROS (every-yang-names-its-yin): the far stream's hum burns the twin
 * (`twinBurns`), since a rested stream needs no pointer from home while it breathes; a re-summons lays it again.
 */
async function crossingAtHome(ctx: Pick<SummonCtx, "soft">, launch: SummonLaunch, seat: SummonsSeat): Promise<void> {
  await ctx.soft("tiddler-put", { recipe: RECIPE, title: launchStream(launch), fields: { "msg-to": launchStreamAddress(launch, seat) } });
}

/**
 * A REFUSAL'S RESIDUE BURNS AT THE NEXT ANSWER (lar:///ha.ka.ba/memory/rulings/every-yang-names-its-yin; tools/forge-launch.mjs
 * `residueUnset` holds the same law for the forge's and the porch's answers): a refused breath lays `refused` and `why`; the next
 * answer moving the stream on (`om`, `hum`) unsets them in the same put, unless it names its own. Pure.
 */
export const BREATH_RESIDUE = ["refused", "why"] as const;
export const residueUnset = (fields: Readonly<Record<string, string>>): string[] =>
  fields["breath"] === "om" || fields["breath"] === "hum" ? BREATH_RESIDUE.filter((key) => !Object.hasOwn(fields, key)) : [];

/** The fields a home twin may carry beside its `msg-to`: the record's own envelope, which the door stamps. */
const TWIN_ENVELOPE: ReadonlySet<string> = new Set(["title", "text", "created", "modified", "creator", "modifier", "revision", "bag", "type"]);
/** Whether a home record reads as the twin a crossing laid and nothing more: no words, `msg-to` naming `address`, no other field. Pure. */
export function twinOnly(fields: Readonly<Record<string, string>>, address: string): boolean {
  if (fields["msg-to"] !== address || (fields["text"] ?? "").trim() !== "") return false;
  return Object.keys(fields).every((key) => key === "msg-to" || TWIN_ENVELOPE.has(key));
}
/**
 * THE TWIN BURNS AT THE FAR HUM: where the stream that hums crossed to another island, its home title (in the shrine's own
 * recipe) burns when it reads twin-only. A home record that took words or fields of its own stays: it holds more than the crossing
 * laid. Softly: a refused burn never stops the hum. Answers whether it burned.
 */
async function twinBurns(ctx: Pick<SummonCtx, "door" | "soft">, at: StreamRef & { readonly recipe: string }): Promise<boolean> {
  if (at.recipe === RECIPE) return false;
  const home = await fieldsAt(ctx, "hum", at.title, RECIPE);
  if (home.hash === null || !twinOnly(home.fields, at.address)) return false;
  const gone = await ctx.soft("tiddler-delete", { recipe: RECIPE, title: at.title, base: home.hash });
  return gone.ok && String(gone.output["decision"] ?? "") === "removed";
}

/** A base-checked field patch on a stream in the recipe it rests in; a conflict re-reads, a count of rounds, never a wait. A breath answer burns the refusal's residue in the same put. */
async function streamNotes(ctx: Pick<SummonCtx, "door">, label: string, uri: string, fields: Record<string, string>, recipe: string, initial?: Awaited<ReturnType<typeof fieldsAt>>, lifts: readonly string[] = []): Promise<void> {
  const unset = [...residueUnset(fields), ...lifts];
  for (let round = 0; round < 8; round++) {
    const live = round === 0 && initial !== undefined ? initial : await fieldsAt(ctx, label, uri, recipe);
    const receipt = await ctx.door(label, "tiddler-put", { recipe, title: uri, ...(live.hash !== null ? { base: live.hash } : {}), fields, ...(unset.length > 0 ? { unset } : {}) });
    if (String(receipt["decision"] ?? "") !== "conflict") return;
  }
}

const FORGE_PREFIX = "$:/config/lares/forge/";
/** The forge registry entries: the `kind` each carries names it a forge, so a (forge, repo) entry or a forge setting never stands as one. */
const FORGE_REGISTRY = `[all[shadows+tiddlers]prefix[${FORGE_PREFIX}]field:kind[forge]]`;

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

/** Kilo's place reader, loaded by the acts that seat or close a summons: a breath (`om`, `ah`, `hum`) stays light. */
const kiloPlace = (): Promise<typeof import("@lararium/tw5/kilo-place")> => import("@lararium/tw5/kilo-place");

/** The place records the herm holds, by slug: each place declares what its bodies hold and the wiki its keeper hears. */
async function placesAt(ctx: Pick<SummonCtx, "door">, label: string): Promise<Map<string, Record<string, string>>> {
  const { PLACE, PLACE_FIELDS } = await kiloPlace();
  const places = new Map<string, Record<string, string>>(), filter = `[all[shadows+tiddlers]prefix[${PLACE}]]`;
  for (let after: string | undefined, more = true; more;) {
    const page = await ctx.door(label, "wiki-filter", { recipe: HERM_WIKI_SLUG, filter, fields: PLACE_FIELDS, ...(after === undefined ? {} : { after }) });
    for (const { title, fields } of tiddlersOf(page)) places.set(title.slice(PLACE.length), fields);
    const next = page["next"];
    more = typeof next === "string" && next !== "" && next !== after;
    if (more) after = next as string;
  }
  return places;
}

/** THE ONE CHOOSER SEATS A SUMMONS: kilo's `placeOwed` over the place records, or a refusal naming the clause no place met. */
async function seatAt(launch: SummonLaunch, places: ReadonlyMap<string, Record<string, string>>): Promise<SummonsSeat> {
  const { PLACE, placeOwed } = await kiloPlace();
  const found = placeOwed(summonsNeeds(launch), places);
  const seat = found.placed === null ? null : summonsSeatOf(launch, found.placed, found.place);
  if (seat !== null) return seat;
  const why = found.placed === null ? found.clause : `place ${found.placed}: its record names no realm`;
  throw new SpiritRefusal("place-unmatched", `place-unmatched: ${why}; nothing started. Standing places: ${[...places.keys()].sort().join(", ") || "none"}. Read one: \`lares get title=${shq(wikiTitle(HERM_WIKI_SLUG, `${PLACE}<place>`))}\``, 4);
}

/** Find the first forge that offers the launch's craft and cap and whose terms filter includes the pinned shrine. */
async function selectForge(ctx: SummonCtx, launch: SummonLaunch): Promise<string> {
  const craft = FORGE_CRAFT;
  const titles = (await filterTitles(ctx, FORGE_REGISTRY)).sort();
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
 * THE BRIEF A STREAM HOLDS (fold.finds.its-shrine; 2026-12-16 a body woke on a bare `papalohe.flows.live`, its stream holding the
 * summons header alone, and hummed wordless): every line past the stream's title head (`[<bearing>]`), the aspect line a stream
 * opens on (`''Aspect.'' …`) and the summons' own header lines (`summoned by …`). Pure.
 */
export const briefLinesOf = (text: string, bearing: string): string[] =>
  text.split(/\r?\n/).map((line) => line.trim()).filter((line) => line !== "" && line !== `[${bearing}]` && !/^''Aspect\.''\s/.test(line) && !/^summoned by\s/.test(line));

/**
 * A BODY WAKES TO A TASK OR NOT AT ALL (summons-door-trues; founding night, two bodies woke, found no task naming their bearing and
 * hummed). THE SHRINE CARRIES THE WORK (mantle.holds.intent): the task rests in the shrine's `#/intent`, which the founding om
 * seeds (`lares spirit om <pet> intent='…'`), or in the stream's own words. A summons wakes where the intent names the bearing
 * it takes, or where the stream it serves already holds a brief of its own (an owed stream's words name its work). A `note=`
 * rides as a msg the body hears, never as the task. Else it refuses `summons-no-task`, naming the founding om and the slot
 * truing as its cure. Pure.
 */
function taskHeld(launch: SummonLaunch, address: string, intent: string, stream: Readonly<Record<string, string>>): void {
  if (intent.includes(launch.bearing)) return;
  if (briefLinesOf(stream["text"] ?? "", launch.bearing).length > 0) return;
  throw new SpiritRefusal("summons-no-task", `summons-no-task: ${launch.shrine.uri}#/intent names no work for the bearing ${launch.bearing}, and ${address} holds no words of its own, so ${launch.pet} would wake to no task; nothing started. Name the bearing's work in the intent: the founding om seeds it (\`lares spirit om ${launch.pet} intent='<the intent, naming ${launch.bearing} and its work>'\`), and a founded shrine trues it (\`lares spirit ah ${launch.pet} slot='#/intent' add='${launch.bearing}: <its work>'\`); then summon again: \`${summonLine(launch)}\``, 4);
}

/** The line that summons this launch again, as a cure names it. */
const summonLine = (launch: SummonLaunch): string => summonCall(launch, launch.shrine.uri, launch.params);

/** The words `note=` carries whole (trimmed, multi-line kept), or null where it names none. */
const wholeOf = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);

/**
 * `lares msg to=<pet> shrine=<uri> note=<words>` (no bearing) — SPIRIT TO SPIRIT: the shrine reads live, the msg lands at the
 * root's msg (`<shrine>/msg/hear/<hash>`), and the spirit's next om reads it on its card; every breathing body of the pet hears it
 * through the ewer. Nothing wakes.
 */
async function rootMsg(args: ParsedArgs, ctx: SummonCtx): Promise<number> {
  const pet = wordOf(args.options["to"]) ?? "";
  if (readStream(pet) === null) throw new DoorUsage(`a msg names a pet: ${PET_NAME_LAW} (got "${pet}"): \`lares msg to=<pet> shrine=<uri> note=<words>\``);
  const named = shrineOf(args, `lares msg to=${pet}`);
  const whole = wholeOf(args.options["note"]);
  if (whole === null) throw new DoorUsage(`a msg to a shrine's root carries words, and a wake names a bearing: \`lares msg to=${pet} shrine=${named.uri} note=<words>\` or \`lares msg to=${pet} shrine=${named.uri} bearing=<ha.ka.ba>\``);
  const summoner = summonerOf(args, ctx);
  const pin = await shrineLive(ctx, "msg", named);
  const msg = await landMsg(ctx, pet, summoner, whole, null);
  emit(args, {
    ok: true, data: { pet, shrine: pin.uri, decision: "landed", title: msg.delivers, entry: msg.entry },
    human: () => console.log(`landed: ${msg.delivers}\n  ${pet}'s next om reads it, and its breathing bodies hear it through the ewer. Read it: lares get title=${shq(msg.delivers)}`),
  });
  return 0;
}

/** `lares msg to=<pet> shrine=<uri> bearing=<ha.ka.ba> …`: read the shrine live, land the summons on its stream, start the stream. */
export async function summonInstance(args: ParsedArgs, ctx: SummonCtx): Promise<number> {
  // SPIRIT TO SPIRIT: a msg to a shrine's root (no bearing) lands at the root's msg, and the spirit's next om reads it.
  if (wordOf(args.options["bearing"]) === null) return rootMsg(args, ctx);
  const tag = tagOf(args);
  const named = shrineOf(args, `lares msg to=${tag.pet} bearing=${tag.bearing}`);
  // THE SUMMONER'S STREAM READS BEFORE ANYTHING LANDS, so a malformed `stream=` leaves no msg.
  const summoner = summonerOf(args, ctx);
  const words = Object.fromEntries(LAUNCH_KEYS.map((key) => [key, wordOf(args.options[key])]));
  // A MSG CARRIES WHOLE WORDS (msg-carries-whole-words): `note=` rides whole, multi-line and uncapped, as the msg, never as the task.
  const whole = wholeOf(args.options["note"]);
  // THE SHRINE READS FIRST, LIVE: its read names the face that answers, which the launch then carries.
  const pin = await shrineLive(ctx, "summon", named);
  const intent = await intentAt(ctx, "summon", tag.pet, pin.uri);
  const launch = launchOf(tag, pin, words, summoner ?? "hand", ctx.face());
  const line = summonLine(launch);
  const malformed = launchHolds(launch);
  if (malformed !== null) throw malformed;
  // NO SPIRIT WORKS IN A SHARED CHECKOUT: the forge cuts each one its own bench, so a summons names no directory.
  if (paramOf(launch, "workdir") !== null) throw new SpiritRefusal("launch-workdir-refused", `launch-workdir-refused: every summoned Spirit works in its own bench, so a summons names no workdir; nothing started. Leave it out: \`${summonCall(launch, pin.uri)}\``, 4);
  const places = await placesAt(ctx, "summon"), seat = await seatAt(launch, places);
  const stream = launchStream(launch), address = launchStreamAddress(launch, seat), { wiki } = seat;
  const stands = await fieldsAt(ctx, "summon", stream, wiki);
  const breath = breathOf(stands.fields);
  const prompt = wakeLine(launch, seat);
  const read = `lares get title=${shq(wikiTitle(wiki, stream))}`;
  // A MSG TO A BREATHING STREAM LANDS AND IS HEARD: the body breathing there (or the one the ask wakes) hears it through the ewer at
  // its next tool call; no second body starts. The answer names the record (`heard-pending`).
  if ((breath === "om" || breath === "ask") && whole !== null) {
    const msg = await landMsg(ctx, launch.pet, summoner, whole, address);
    emit(args, {
      ok: true, data: { pet: launch.pet, bearing: launch.bearing, address: launch.address, shrine: pin.uri, stream, at: address, decision: "heard-pending", breath, title: msg.delivers, entry: msg.entry },
      human: () => console.log(`heard-pending: ${msg.delivers}\n  ${address} breathes (${breath}); its body hears the msg through the ewer at its next tool call. Read it: lares get title=${shq(msg.delivers)}`),
    });
    return 0;
  }
  // A RETRY FINDS THE STREAM BREATHING: a stream whose body breathes (om), or whose ask stands unanswered, starts no second body.
  if (breath === "om" || breath === "ask") {
    emit(args, {
      ok: true, data: { pet: launch.pet, bearing: launch.bearing, address: launch.address, shrine: pin.uri, stream, at: address, decision: "standing", breath, returned: stands.fields["returned"] || null },
      human: () => console.log(`stream stands: ${address} (${launch.address}, breath ${breath}); nothing started. Read it: ${read}`),
    });
    return 0;
  }
  // THE SHRINE'S INTENT OR THE STREAM'S OWN WORDS NAME THE TASK, or nothing lands and nothing starts.
  taskHeld(launch, address, intent.body, stands.fields);
  // A FORGE MUST WELCOME THE BODY before a stream lands in its wiki; a place that edits no tree asks no forge.
  if (seat.edits) await selectForge(ctx, launch);
  // A MSG TO A RESTING STREAM LANDS ITS RECORD BESIDE THE WAKE: the body hears it, and the whole words land above the summons line.
  const msg = whole === null ? null : await landMsg(ctx, launch.pet, summoner, whole, address);
  // THE WORDS AND THE MSG LAND AHEAD OF THE PROCESS: the stream the body serves already reads what woke it, and who asked.
  const blank = (stands.fields["text"] ?? "").trim() === "";
  const fork = await streamWords(ctx, launch, seat, summoner, false, whole, blank ? aspectLineOf(pin.pet, launch.bearing, intent.heading) : null);
  if (fork.decision !== "landed") throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: the summons landed no words on ${address} (${fork.why ?? "nothing landed"}); nothing started. Read it: \`${read}\``, 4);
  const log = paramOf(launch, "log");
  // ONE BENCH BINDS WORKER BODIES ONLY: a stream of thought (`kind=thought`) or a body on the lanai edits no tree, so it asks no bench and wakes in the forge's home.
  const branch = paramOf(launch, "branch") ?? (launchKind(launch) === "thought" || seat.doorsOnly ? null : `bench/${launch.pet}/${launch.bearing}`);
  // THE STREAM IS THE ASK: the launch rides the stream itself, and the keeper that hears its wiki answers its breath there (om, bench, pid).
  const started = await ctx.launch({ cap: launch.launchCap, prompt, model: launchModel(launch), cwd: FORGE_HOME, branch, log, ...(seat.doorsOnly ? { doorsOnly: true } : {}), on: stream, wiki });
  // A REFUSED LAUNCH CLOSES THE STREAM'S BREATH AS REFUSED, naming why; the same line re-arms it.
  if (!started.ok) {
    await streamNotes(ctx, "summon", stream, { breath: "refused", refused: started.code, why: started.message }, wiki);
    throw new SpiritRefusal(started.code, `${started.message.startsWith(`${started.code}:`) ? started.message : `${started.code}: ${started.message}`} The stream ${address} reads refused, so the same line asks again: \`${line}\``, 4);
  }
  const asked = started.state === "asked";
  const benches = [...places].filter(([, place]) => place["edit"] === "yes").map(([slug]) => slug).sort();
  const cwd = started.bench ?? FORGE_HOME;
  const answered = started.state === "ended" ? "hum" : "om";
  // A seam that answered at once (no forge record) leaves its breath on the stream here; the forge writes its own answer.
  if (started.ask === undefined) await streamNotes(ctx, "summon", stream, { breath: answered, bench: cwd, ...(branch === null ? {} : { branch: started.branch ?? branch }), ...(log === null ? {} : { log }), ...(started.pid === null ? {} : { pid: String(started.pid) }) }, wiki);
  const said = asked ? `asked: the forge answers the breath on the stream (read it: ${read})${started.prior === undefined ? "" : `; it refused the last ask: ${started.prior}`}` : `breath ${answered}: ${launch.launchCap}${launchModel(launch) === null ? "" : ` ${launchModel(launch)}`}${started.pid === null ? "" : ` (pid ${started.pid})`} in ${cwd}`;
  emit(args, {
    ok: true, data: { pet: launch.pet, bearing: launch.bearing, address: launch.address, shrine: pin.uri, stream, at: address, decision: asked ? "asked" : "launched", breath: asked ? "ask" : answered, ...(msg === null ? {} : { msg: msg.delivers }), pid: started.pid, ...(started.prior === undefined ? {} : { prior: started.prior }), prompt, offerer: launch.offerer, face: launch.face, cwd, branch, log, params: launch.params, summoner, fork },
    human: () => console.log(`woke: ${launch.address} under ${pin.uri}\n  ${said}\n  ${branch === null ? `seated: ${seat.place}, no bench${!seat.edits && benches.length > 0 ? `; for a bench name ${benches.map((slug) => `place=${slug}`).join(" or ")}` : ""}` : `bench branch: ${started.branch ?? branch}`}\n  ${log === null ? "its log lands nowhere (wake with log=/absolute/file to keep one)" : `its log: ${log}`}\n  stream: ${address} reads the summons in its words${summoner === null ? "" : ` (offered by ${summoner})`}\n  it hums by: lares spirit hum ${launch.pet} bearing=${launch.bearing} <<'EOF' … EOF (its words on stdin)`),
  });
  return 0;
}

// ── the return: the hum appends to the stream ─────────────────────────────────────────────────────────────────────────

/** THE STREAM A LINE NAMES, READ WITH NO ASK: its address (`stream=`), else the summoned one, else the pet's on `bearing=` as home spells it. A `recipe` rides where the summons names the wiki. */
export function streamSaid(ask: Pick<EdgeAsk, "pet" | "bearing" | "stream">, env: Readonly<Record<string, string | undefined>> = process.env): (StreamRef & { readonly recipe?: string }) | null {
  if (ask.stream !== null) {
    const named = streamRefOf(ask.stream);
    if (named === null || named.pet !== ask.pet) throw new DoorUsage(`stream= names a stream of ${ask.pet}'s own shrine, absolute where it crosses: lar://[<island>]/ha.ka.ba/shrine/spirit/${ask.pet}/<stream> (got "${ask.stream}")`);
    return named;
  }
  const own = summonedStreamRef(env);
  if (own !== null && own.pet === ask.pet && (ask.bearing === null || own.name === ask.bearing)) return own;
  return ask.bearing === null ? null : streamRefOf(`${SPIRIT_PREFIX}${ask.pet}/${ask.bearing}`);
}

/**
 * WHICH STREAM A RETURN LANDS IN: the address the line names (`stream=`), else the stream the summons started this process under
 * (`LARES_SUMMONED`, where it names this pet), else the pet's stream on `bearing=` (in the wiki where a summons landed
 * it, else beside its shrine). Null where none reads.
 */
export async function returnStreamOf(ctx: Pick<SummonCtx, "door">, ask: EdgeAsk, env: Readonly<Record<string, string | undefined>> = process.env): Promise<(StreamRef & { readonly recipe: string }) | null> {
  const said = streamSaid(ask, env);
  if (said === null || said.recipe !== undefined) return said === null ? null : { ...said, recipe: said.recipe! };
  if (ask.stream !== null) return { ...said, recipe: spaceOrRefuse(said.island, said.address, await islandBookAtDoor()) };
  const { title } = said;
  // A bearing outlasts its streams, so it may rest in more than one summons wiki: the one that breathes answers, else the first that stands.
  const rests: Array<{ readonly wiki: string; readonly breathes: boolean }> = [];
  for (const wiki of new Set([...(await placesAt(ctx, "hum")).values()].map((place) => place["realm"] ?? "").filter((realm) => realm !== ""))) {
    const { fields, hash } = await fieldsAt(ctx, "hum", title, wiki);
    if (hash !== null) rests.push({ wiki, breathes: ["om", "ask"].includes(String(breathOf(fields))) });
  }
  const at = rests.find((rest) => rest.breathes) ?? rests[0];
  if (at !== undefined) return { ...streamRefOf(streamAddressOf(title, at.wiki))!, recipe: at.wiki };
  return { ...streamRefOf(title)!, recipe: RECIPE };
}

/** The refusal a return meets while partner findings wait: each line names one, `<title> (<who>: <note>)`. */
export const returnUnanswered = (pet: string, reader: string, waits: readonly string[]): SpiritRefusal => {
  const one = waits.length === 1;
  return new SpiritRefusal("return-unanswered", `return-unanswered: ${waits.length} partner finding${one ? "" : "s"} for ${reader} stand${one ? "s" : ""} unanswered, so nothing landed: ${waits.join("; ")}. Answer each with a msg from this stream, then return again: \`lares msg stream=${pet} caused-by=${waits[0]!.split(" ")[0]} note='<answer>'\``, 4);
};

/** The card that lands a stream's last words, lays its end marks and holds a return while a partner's finding waits. */
const RETURNS = "lar:///face.spirit.returns";

/** ONE RETURN, ONE ASK, in the wiki the stream's address names: whether it landed, and the findings that hold it. */
async function returnsAt(ctx: SummonCtx, at: StreamRef, ask: EdgeAsk, now: Date): Promise<{ readonly landed: boolean; readonly waits: readonly string[] }> {
  const page = ahPutOf({ title: at.title, recipe: RECIPE }, ask.words, { breath: "hum", now });
  const answer = await ctx.soft("call", { verb: RETURNS, surface: "cli", params: {
    title: `${at.address}${page.title.slice(at.title.length)}`, words: page.text, created: page.fields["created"], returned: now.toISOString(), ...(ask.landed ? { landed: ask.landed } : {}),
  } });
  if (!answer.ok) throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: the return card answered ${answer.message} for ${at.address}; nothing returned. Run the hum again once the stream settles.`, 4);
  if (Array.isArray(answer.output["wrote"]) && answer.output["wrote"].length > 0) return { landed: true, waits: [] };
  return { landed: false, waits: String(answer.output["human"] ?? "").split("\n").filter((line) => line.trim() !== "") };
}

/**
 * THE RETURN LANDS IN THE STREAM (lar:///ha.ka.ba/memory/rulings/the-shrine-carries-the-lifecycle): the return card lands the words
 * as the stream's last entry and rests the stream in the same run, `breath: hum` beside `returned`, its brief untouched and its
 * ewer wires lifted; `landed` stays where the return names the head that reached develop. The stream's record reads beside it, for
 * the summoner its msg fields name, and that stream takes one line naming the return. A bearing's stream may rest in another wiki:
 * where home holds none, the terminal looks for it and asks there. Null where the line names no stream.
 */
export async function closeEdge(ctx: SummonCtx, ask: EdgeAsk): Promise<EdgeClosed | null> {
  if (ctx.home) return await closeAtFace(ctx, ask);
  const said = streamSaid(ask);
  if (said === null) return null;
  const now = ctx.now();
  const close = async (at: StreamRef & { readonly recipe: string }) => {
    const [done, was] = await Promise.all([returnsAt(ctx, at, ask, now), fieldsAt(ctx, "hum", at.title, at.recipe)]);
    return { at, done, was };
  };
  const home = said.address === said.title;
  let { at, done, was } = await close(home ? { ...said, recipe: RECIPE } : (await returnStreamOf(ctx, ask))!);
  if (home && !done.landed && done.waits.length === 0) {
    const far = await returnStreamOf(ctx, { ...ask, stream: null, bearing: said.name });
    if (far !== null && far.recipe !== RECIPE) ({ at, done, was } = await close(far));
  }
  if (done.waits.length > 0) throw returnUnanswered(ask.pet, at.title, done.waits);
  if (!done.landed) throw new SpiritRefusal("spirit-stream-unopened", `spirit-stream-unopened: no stream stands at ${at.address}, so nothing landed; open it, then return again: \`lares spirit om ${ask.pet} bearing=<heading.angle.dynamic>\``, 4);
  return await closed(ctx, at, was.fields, ask.landed ?? null);
}

/** What follows a landed return: a crossing's twin burns, and the summoner's stream hears of it. */
async function closed(ctx: SummonCtx, at: StreamRef & { readonly recipe: string }, was: Readonly<Record<string, string>>, landed: string | null): Promise<EdgeClosed> {
  // THE CROSSING'S TWIN BURNS AT THE HUM: the home island's pointer served while the body breathed.
  const [, join] = await Promise.all([twinBurns(ctx, at), joinSummoner(ctx, at, was)]);
  return { edge: at.address, offerer: was["msg-from"] ?? was["offerer"] ?? "", decision: "put", join, landed, shrine: was["shrine"] || at.shrine };
}

/** A RETURN INTO ANOTHER FACE'S HOME (`home=`) runs no card for a visitor: the bare puts, owed while that face stays locked. */
async function closeAtFace(ctx: SummonCtx, ask: EdgeAsk): Promise<EdgeClosed | null> {
  const at = await returnStreamOf(ctx, ask);
  if (at === null) return null;
  const now = ctx.now(), stamp = now.toISOString(), head = ask.landed ?? null;
  let answer: DoorAnswer;
  try { answer = await ctx.soft("tiddler-put", ahPutOf(at, ask.words, { breath: "hum", now })); } catch (e) {
    if (e instanceof OwedHome) throw await queueMark(ctx, at, e, stamp, head);
    throw e;
  }
  const decision = answer.ok ? String(answer.output["decision"] ?? "") : "";
  if (!AH_LANDED.includes(decision)) throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: the tiddler door answered ${answer.ok ? decision || "nothing" : answer.message} for ${at.address}; nothing returned. Run the hum again once the stream settles.`, 4);
  const was = (await fieldsAt(ctx, "hum", at.title, at.recipe)).fields;
  await streamNotes(ctx, "hum", at.title, { breath: "hum", returned: stamp, ...(head === null ? {} : { landed: head }), ...(was[WIRES_FIELD] ? { [WIRES_FIELD]: "" } : {}) }, at.recipe);
  return await closed(ctx, at, was, head);
}

/**
 * A LOCKED HOME QUEUES THE END MARK BESIDE THE WORDS: the words' put answered owed, so the face cannot be read for a base. The
 * mark rides as a field patch with no base (a put of fields alone takes none), carrying only values the hum itself holds: its
 * breath, its stamp and the head it names. Answers the one owed refusal naming both ids, never a landing claim.
 */
async function queueMark(ctx: Pick<SummonCtx, "soft">, at: StreamRef & { readonly recipe: string }, words: OwedHome, stamp: string, head: string | null): Promise<SpiritRefusal> {
  const fields: Record<string, string> = { breath: "hum", returned: stamp, ...(head === null ? {} : { landed: head }) };
  const unset = [...residueUnset(fields), WIRES_FIELD];
  const own = `the hum's words wait under ${words.id}`;
  try {
    const mark = await ctx.soft("tiddler-put", { recipe: at.recipe, title: at.title, fields, unset });
    if (!mark.ok) return new SpiritRefusal("owed", `owed: the home face stands locked. ${own}, and the stream's end mark (breath hum, returned) went unqueued (${mark.message}); the stream reads om after the words cross. Run the hum again once the face lights.`, 6);
    return new SpiritRefusal("owed", `owed: the home face answered the end mark's put with ${String(mark.output["decision"] ?? "an answer")}; ${own}, and the stream's end mark may already stand.`, 6);
  } catch (e) {
    if (!(e instanceof OwedHome)) throw e;
    return new SpiritRefusal("owed", `owed: the home face stands locked, and the hum waits there unlanded. ${own}, and the stream's end mark (breath hum, returned) under ${e.id}; both cross when that face lights.`, 6);
  }
}

/** One line naming the return on the summoner's stream (its pet's stream, the msg's `msg-from`), softly: the line landed, or why not. */
async function joinSummoner(ctx: SummonCtx, at: StreamRef, fields: Readonly<Record<string, string>>): Promise<StreamLanding> {
  const from = fields["msg-from"] ?? "";
  if (from === "" || from === "hand" || readStream(from) === null) return { stream: null, title: null, decision: "skipped", re: [], why: "the summons named no summoner's stream, so the return joins none" };
  const answer = await ctx.soft("msg", { recipe: RECIPE, stream: from, to: from, about: at.address, slug: "return", note: noteOf(`return from ${at.pet}: its words landed in ${at.address}`) });
  const title = answer.ok ? answer.output["title"] : null;
  if (typeof title === "string" && title !== "") return { stream: from, title, decision: "landed", re: [] };
  return { stream: from, title: null, decision: "refused", re: [], why: answer.ok ? `the msg door answered no entry (${String(answer.output["decision"] ?? "nothing")})` : answer.message };
}

/**
 * THE WAKE UNDER A SHRINE (`lares spirit om <pet> stream=<address>`, or the older `shrine=<uri> bearing=<ha.ka.ba>` line, which
 * names the pet's own stream on that bearing): the stream reads live on the island it breathes on (the space this vessel runs for it), and its own fields hand
 * the model and its words. The tag's `instance` names the session key the wake's presence takes. Null where the line names no
 * stream and no shrine.
 */
export async function shrineWake(args: ParsedArgs, ctx: Pick<SummonCtx, "door" | "face">, pet: string, env: Readonly<Record<string, string | undefined>> = process.env): Promise<{ tag: StreamTag; shrine: ShrinePin; launch: null; stream: WakingStream; shrineRead: Record<string, unknown> } | null> {
  const streamWord = wordOf(args.options["stream"]);
  const preview = wordOf(args.options["mu"]) === "pentacle";
  if (streamWord !== null) return await streamWake(ctx, pet, streamWord, env, preview);
  if (wordOf(args.options["shrine"]) === null) return null;
  const tag = streamTagOf(pet, wordOf(args.options["bearing"]));
  if (tag === null) throw new DoorUsage(`a wake names the stream it serves: \`lares spirit om ${pet} stream=${SPIRIT_PREFIX}${pet}/<stream>\``);
  shrineOf(args, `lares spirit om ${pet}`);
  const own = summonedStreamRef(env);
  const title = `${SPIRIT_PREFIX}${pet}/${tag.bearing}`;
  return await streamWake(ctx, pet, own !== null && own.title === title ? own.address : title, env, preview);
}

/**
 * OM LAYS THE EWER'S WIRES (lar:///ha.ka.ba/memory/rulings/the-body-hears-by-aperture; kilo #/passes `wire`): the breathing
 * stream takes one field, `wires`, the listenable pins its breath hears (its own lines, its shrine's `#/intent` and `#/kulana`, each
 * sibling stream standing at om), each wired to its `pour`; the hum lays the field blank, so a wire lives one breath. Soft: a wire
 * the door refuses leaves the ewer dry, never the wake refused. Writes only what lacks.
 */
async function layWires(ctx: Pick<SummonCtx, "door">, stream: StreamRef, recipe: string, body: boolean = false, initial?: Awaited<ReturnType<typeof fieldsAt>>, siblings?: Record<string, unknown>): Promise<void> {
  try {
    // The siblings a breath hears: every child holding words (never an entry or a msg; the ewer composes each stream's entries in).
    const page = siblings ?? await ctx.door("om", "wiki-filter", { recipe, filter: streamsFilterAt(stream.shrine), fields: [...SHRINE_KIND_FIELDS] });
    const laid = wiresField(wiresOf(stream.title, stream.shrine, streamWordsOf(tiddlersOf(page)).map((w) => w.title)));
    const live = initial ?? await fieldsAt(ctx, "om", stream.title, recipe);
    if (live.hash === null) return;
    const reopens = live.fields["breath"] === "hum";
    const breath = body || reopens ? omLands(live.fields) : {};
    if (live.fields[WIRES_FIELD] === laid && Object.keys(breath).length === 0) return;
    await streamNotes(ctx, "om", stream.title, { [WIRES_FIELD]: laid, ...breath }, recipe, live, reopens ? endMarksOn(live.fields).unset : []);
  } catch (e) {
    if (!(e instanceof SpiritRefusal) && !(e instanceof DoorUsage)) throw e;
  }
}

/**
 * THE OM LANDS WHEN THE BODY STARTS (agathodaemon.folds.at-landing; seen on talos crest.rises.on-claude-ground, whose body ran
 * while its stream read `ask`): the keeper's `om` answer rides its own put after the spawn, and a put the door refuses waits on
 * the shore's next move. The body's own wake answers the moment instead: a wake from the process a summons started on THIS
 * stream (`LARES_SUMMONED`) finds it still asking and moves it to `om` in the same put that lays its wires; the keeper's later
 * answer adds the pid and bench. A hand's wake on an asking stream, and the launcher's own om ahead of the spawn, move nothing, so
 * the ask stands until a body does. A RESTED BEARING OPENS A NEW BREATH: any wake on a stream that hummed, a hand's or a body's,
 * moves it to `om` and lifts the last stream's end marks (`END_MARKS`); its earlier words stay. Pure.
 */
export const omLands = (fields: Readonly<Record<string, string>>): Record<string, string> => (fields["breath"] === "ask" || fields["breath"] === "owed" || fields["breath"] === "hum" ? { breath: "om" } : {});

/**
 * THE WAKE ON A STREAM (`lares spirit om <pet> stream=<address>`, the one line every keeper speaks from the stream): the stream
 * names its own shrine, which reads LIVE, never held to a pin; the stream reads where its address says it rests and hands its
 * model and its words. The session key derives from the pet and the stream's title.
 */
async function streamWake(ctx: Pick<SummonCtx, "door" | "face">, pet: string, word: string, env: Readonly<Record<string, string | undefined>> = process.env, preview = false): Promise<{ tag: StreamTag; shrine: ShrinePin; launch: null; stream: WakingStream; shrineRead: Record<string, unknown> }> {
  const stream = streamRefOf(word);
  if (stream === null || stream.pet !== pet) throw new DoorUsage(`stream= names a stream of ${pet}'s own shrine, its #/intent slot or a stream tiddler, absolute where it crosses: \`lares spirit om ${pet} stream=lar://[<island>]/ha.ka.ba/shrine/spirit/${pet}/<stream>\` (got "${word}")`);
  const shrineRead = await ctx.door("om", "tiddler-get", { recipe: RECIPE, title: stream.shrine, meme: true, aperture: "arc" });
  const hash = (shrineRead["meme"] as { canonicalHash?: unknown } | null | undefined)?.canonicalHash;
  const live = typeof hash === "string" ? canonicalHex(hash) || null : null;
  if (live === null) throw new SpiritRefusal("shrine-unknown", `shrine-unknown: no whole carrier answers ${stream.shrine} under the face that answered; nothing woke. Read it: \`lares get title=${shq(stream.shrine)} aperture=measure\``, 4);
  const book = await islandBookAtDoor();
  const space = spaceOrRefuse(stream.island, stream.address, book);
  const snapshot = stream.name === "#/intent" ? null : await fieldsAt(ctx, "om", stream.title, space);
  const head = snapshot?.fields ?? null;
  // THE STREAM'S WORDS, READ WHOLE: its head's brief, then each entry `<stream>/ah/<h8>` in the order it breathed.
  let siblings: Record<string, unknown> | undefined;
  if (head !== null && Object.keys(head).length > 0) {
    try { siblings = await ctx.door("om", "wiki-filter", { recipe: space, filter: streamsFilterAt(stream.shrine), fields: [...SHRINE_KIND_FIELDS] }); }
    catch (e) { if (!(e instanceof SpiritRefusal) && !(e instanceof DoorUsage)) throw e; }
  }
  const read = head === null || Object.keys(head).length === 0 ? head : { ...head, text: siblings === undefined || siblings["next"] != null ? await streamWordsAt(ctx, stream.title, space, head["text"] ?? "") : streamWordsOf(tiddlersOf(siblings)).find((w) => w.title === stream.title)?.text ?? head["text"] ?? "" };
  // ONE KEY PER PET AND BEARING (streamInstanceOf): the summons tag, a summoned body's wake and an om naming `bearing=` read the
  // same key on any model, so a relaunch finds the stream it left.
  const tag: StreamTag = { pet, bearing: stream.name, instance: streamInstanceOf(pet, stream.name) };
  const body = summonedStreamRef(env)?.title === stream.title;
  // A mu=pentacle preview lands nothing: no wires, no om mark (a mind's re-read; the opener's om lays them).
  if (!preview && read !== null && Object.keys(read).length > 0) await layWires(ctx, stream, space, body, snapshot ?? undefined, siblings);
  return { tag, shrine: { uri: stream.shrine, hash: live, pet }, launch: null, stream: streamWaking(stream, read, stream.island), shrineRead };
}
