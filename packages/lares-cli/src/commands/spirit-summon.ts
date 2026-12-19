/**
 * `lares msg to=<pet> shrine=<uri> bearing=<ha.ka.ba> [launch params]`, and the stream half of a returning hum — THE SUMMONS IS
 * THE STREAM (lar:///ha.ka.ba/memory/rulings/the-shrine-carries-the-lifecycle; wake.burns.into-the-stream): the house starts its own
 * arms under a shrine it reads live, and the whole lifecycle rides one stream tiddler.
 *
 *   the msg   reads the named Spirit's shrine whole and live through the meme door (`shrine-unknown`), normalizes the launch params
 *             once, and lands the summons as words in the stream it serves (`<pet's shrine>/<bearing>`) carrying the msg fields
 *             (one-msg-shape: `msg-to`, `msg-from`, `caused-by`, `listenable`, `subscribable` `om`, `place`) and the launch, in
 *             the forge wiki, the forge island's space the forge keeper hears (the stream crosses there; its address rides `lar://forge/…`).
 *             The launch seam asks the breath on that same stream (`breath=ask`); the forge answers there `om`, then `hum` when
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
import type { WakingStream } from "@lararium/mesh/spirit-unfold";
import { PET_NAME_LAW, SpiritRefusal, aspectLineOf, fieldsAndHashOf, intentAsk, intentHeadingOf, shq, slotBody, tiddlersOf, titlesOf } from "@lararium/mesh/spirit-shrine";
import {
  FORGE_CRAFT, LAUNCH_KEYS, SPIRIT_BEARING, SUMMONS_ISLAND, breathOf, canonicalHex, launchDoorsOnly, launchKind, launchHolds, launchModel, launchOf, launchStream,
  launchStreamAddress, paramOf, shrineRefOf, spaceOfIsland, streamAddressOf, streamInstanceOf, streamRefOf, streamTagOf, streamWaking, summonCall,
  summonsFields, wakeLine, type IslandBook, type ShrinePin, type StreamRef, type StreamTag, type SummonLaunch,
} from "@lararium/mesh/spirit-summons";
import { SHRINE_KIND_FIELDS, SPIRIT_PREFIX, findWorkAct, streamAhsFilterOf, streamWordsOf, streamsFilterAt, streamsViewText, workSlotActs } from "@lararium/mesh/spirit-stack";
import { AH_LANDED, ahPutOf } from "./spirit/slots.js";
import { NOTE_MAX, readStream } from "@lararium/tw5/breath-grammar";
import { noteLineOf } from "@lararium/tw5/msg-log";
import { WIRES_FIELD, wiresField, wiresOf } from "@lararium/tw5/kilo-pour";
import { summonedStream, summonedStreamRef } from "../summoned-stream.js";
import { islandBookAtDoor } from "../island-book-door.js";
import { emit } from "../render.js";
import { DoorUsage, wordOf, type DoorAnswer } from "./door-call.js";
import type { ParsedArgs } from "../parse-args.js";
import type { EdgeAsk, EdgeClosed } from "./spirit.js";
export type { StreamRef };

/** What a launch asks of the host: the cap, the one line, the model (no reach: a body launches with every tool admitted, custody at the doors), where the process stands, and where its stream lands (null: nowhere). */
export interface LaunchAsk { readonly cap: string; readonly prompt: string; readonly model: string | null; readonly cwd: string; readonly branch?: string | null; readonly log: string | null; /** The lanai launch: the body starts with the lares door alone. */ readonly doorsOnly?: boolean; /** The stream tiddler in the forge wiki the ask rides on: the summons itself. */ readonly on: string }
/**
 * What the launch seam answers. THE SHORE IS THE DOOR: the ask lands as a record in the forge wiki and the forge answers on that
 * record, so the seam answers `asked` (the record named, no pid yet) or the forge's answer where one already stands on it.
 */
export type LaunchAnswer = { readonly ok: true; readonly pid: number | null; /** The log holding the body's stream and exit code, where the forge keeps one in the bench. */ readonly log?: string; /** `asked`: the ask stands, the forge has not answered; `spawned`: the forge's child stands; `ended`: it exited. */ readonly state?: "asked" | "spawned" | "ended"; /** The bench the body stands in, where the forge cut one. */ readonly bench?: string; /** The branch that bench holds: the one asked, or the instance's own where another body held it. */ readonly branch?: string; /** The stream the ask rides on, in the forge wiki. */ readonly ask?: string; /** A refusal the forge answered the last round, which this call re-armed. */ readonly prior?: string } | { readonly ok: false; readonly code: string; readonly message: string };
/** The launch seam: the breath asked on the stream in the forge wiki by default; a suite names a stub, so no test starts a model. */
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
// file events on its projection): a summons lands as its stream tiddler there, the launch on it. Every one breathes (`breath`):
// the asker lands `ask`, the forge answers `om` (a body breathes) or `refused`, and a body's end hums (`hum`). The forge acts on
// `ask` alone, once per `asked` moment; an asker re-arms a refused or hummed stream by landing `ask` again at a new moment, never by
// a clock that expires it.

/** The forge wiki's recipe: the space's word names its recipe, so the island a summoned stream breathes on names it. */
export const FORGE_RECIPE: string = SUMMONS_ISLAND;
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
export function askFields(ask: Omit<LaunchAsk, "on">, asked: string): Record<string, string> {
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
 * Land one ask on its record and answer how it stands. A record that stands open or answered takes no second write (the forge
 * acts once per `asked` moment); one the forge refused, or whose body hummed, re-arms at a new moment, naming the refusal (`prior`).
 */
async function landAsk(door: Door, title: string, fields: (asked: string) => Record<string, string>): Promise<{ live: Record<string, string>; prior: string | null }> {
  const live = fieldsAndHashOf(await door("forge", "tiddler-get", { recipe: FORGE_RECIPE, title }));
  const stands = askStanding(live.fields);
  if (stands.state === "open" || stands.state === "answered") return { live: live.fields, prior: null };
  const prior = stands.state === "refused" ? `${live.fields["refused"] ?? ""}: ${live.fields["why"] ?? ""}`.trim() : null;
  const next = fields(new Date().toISOString());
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

/** THE LAUNCH SEAM: the ask lands on its stream in the forge wiki (`on`), and the forge answers there. */
export const askLaunch = (door: Door): Launch => async (ask) => {
  const { on: title, ...rest } = ask;
  const landed = await landAsk(door, title, (asked) => askFields(rest, asked));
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

/** The words of a shrine's streams view: every stream under it (`[prefix[<shrine>/]]`), its entries composed in, each after the last by title. */
const streamsAt = async (ctx: Pick<SummonCtx, "door">, label: string, shrine: string): Promise<string> =>
  streamsViewText(streamWordsOf(tiddlersOf(await ctx.door(label, "wiki-filter", { recipe: RECIPE, filter: streamsFilterAt(shrine), fields: [...SHRINE_KIND_FIELDS] }))));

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
 * THE SHRINE HOLDS ONE CLEAR INTENT (mantle.holds.intent): a summons reads the shrine's `#/intent` heading before anything lands,
 * and refuses `spirit-intent-unseeded` where it stands blank, naming the om that seeds it. Answers the heading.
 */
async function intentHeadingAt(ctx: Pick<SummonCtx, "door">, label: string, pet: string, uri: string): Promise<string> {
  const out = await ctx.door(label, "tiddler-get", { recipe: RECIPE, title: uri, meme: true, slot: "#/intent" });
  const text = (out["meme"] as { slotText?: unknown } | null | undefined)?.slotText;
  const body = typeof text === "string" ? slotBody(text) : null;
  intentAsk(pet, body, null, true);
  return intentHeadingOf(body)!;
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
 * It names who offered, the cap and the errand, so the stream reads what woke it. A stream that already reads its summons
 * (`standing`) takes no second line.
 */
export async function streamWords(ctx: SummonCtx, launch: SummonLaunch, summoner: string | null, standing: boolean, whole: string | null = null, aspect: string | null = null): Promise<StreamLanding> {
  const stream = launchStream(launch);
  if (standing) return { stream, title: stream, decision: "standing", re: [] };
  const note = paramOf(launch, "note"), about = paramOf(launch, "about"), act = paramOf(launch, "act"), model = launchModel(launch);
  const words = ([
    `summoned by ${launch.offerer} · ${launch.launchCap}${model === null ? "" : ` ${model}`}`,
    ...(act === null ? [] : [`act ${act}`]), ...(note === null ? [] : [`errand: ${note}`]), ...(about === null ? [] : [`about ${about}`]),
  ].join(" · ")).replace(/\s+/g, " ").trim();
  const fields = { ...summonsFields(launch), "offered-as": ctx.hand() ? "hand" : "seat" };
  // A MSG CARRIES WHOLE WORDS: where the errand's one line cut them, the whole words land just above the summons line, so every
  // line below that line stays the wake's own (hum core `wakeWords`): a body that landed nothing reads silent, never returned.
  const lead = whole === null || whole.trim() === (note ?? "") ? "" : `${whole.trim()}\n`;
  // An append carries no fields (the put door's append-alone law): the words land first, then the msg fields as their own patch.
  // A STREAM CHILD NEVER STANDS BLANK: one the summons founds opens on the aspect of the shrine's intent its bearing clarifies.
  const answer = await ctx.soft("tiddler-put", { recipe: FORGE_RECIPE, title: stream, append: `${aspect === null ? "" : `${aspect}\n`}${lead}${words}\n`, create: true });
  const decision = answer.ok ? String(answer.output["decision"] ?? "") : "";
  if (decision === "put" || decision === "noop") {
    await streamNotes(ctx, "summons", stream, fields);
    await crossingAtHome(ctx, launch);
    return { stream, title: stream, decision: "landed", re: summoner === null ? [] : [summoner] };
  }
  return { stream, title: null, decision: "refused", re: [], why: answer.ok ? `the tiddler door answered ${decision || "nothing"}` : answer.message };
}

/**
 * THE CARRIAGE ACT, SEEN FROM HOME (lar:///ha.ka.ba/memory/rulings/who-at-island): the stream crossed to the forge island, so the
 * shrine's own island keeps one field on the stream's title, `msg-to` its absolute address (`lar://forge/…`). The `#/streams` view
 * lists it there by that address, reading out of reach, and a kilo here leaves it for the island it names. Softly: a home that took
 * no field never stops a summons the forge already holds. KAIROS (every-yang-names-its-yin): the far stream's hum burns the twin
 * (`twinBurns`), since a rested stream needs no pointer from home while it breathes; a re-summons lays it again.
 */
async function crossingAtHome(ctx: Pick<SummonCtx, "soft">, launch: SummonLaunch): Promise<void> {
  await ctx.soft("tiddler-put", { recipe: RECIPE, title: launchStream(launch), fields: { "msg-to": launchStreamAddress(launch) } });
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
async function streamNotes(ctx: Pick<SummonCtx, "door">, label: string, uri: string, fields: Record<string, string>, recipe: string = FORGE_RECIPE): Promise<void> {
  const unset = residueUnset(fields);
  for (let round = 0; round < 8; round++) {
    const live = await fieldsAt(ctx, label, uri, recipe);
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

/**
 * THE BRIEF A STREAM HOLDS (fold.finds.its-shrine; 2026-12-16 a body woke on a bare `papalohe.flows.live`, its stream holding the
 * summons header alone, and hummed wordless): every line past the stream's title head (`[<bearing>]`) and the summons' own header
 * lines (`summoned by …`). Pure.
 */
export const briefLinesOf = (text: string, bearing: string): string[] =>
  text.split(/\r?\n/).map((line) => line.trim()).filter((line) => line !== "" && line !== `[${bearing}]` && !/^summoned by\s/.test(line));
/** Whether the errand hands its brief to the stream itself (it names the stream, its bearing, or "your stream"), carrying none of its own. Pure. */
export const errandDefers = (launch: SummonLaunch): boolean => {
  const note = paramOf(launch, "note");
  if (note === null || paramOf(launch, "act") !== null) return false;
  return note.includes(launchStream(launch)) || note.includes(launch.bearing) || /\byour stream\b/i.test(note);
};
/**
 * A STREAM CARRIES A BRIEF OR WAKES NO BODY: an errand that points the body at its own stream ("read your stream … and carry it")
 * refuses `summons-stream-bare` where that stream holds no line beyond its title and the summons headers, naming the cure (land the
 * brief, then summon again). Nothing lands and nothing starts.
 */
function briefHeld(launch: SummonLaunch, standing: Readonly<Record<string, string>>): void {
  if (!errandDefers(launch)) return;
  if (briefLinesOf(standing["text"] ?? "", launch.bearing).length > 0) return;
  const stream = launchStream(launch);
  throw new SpiritRefusal("summons-stream-bare", `summons-stream-bare: the errand hands ${launch.pet} its stream for a brief, and ${launchStreamAddress(launch)} holds none beyond its title and summons headers, so the body would wake to no task; nothing started. Land the brief first: \`lares put title=${shq(stream)} recipe=${FORGE_RECIPE} append=<the brief>\`, then summon again: \`${summonLine(launch)}\``, 4);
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
  // A MSG CARRIES WHOLE WORDS (msg-carries-whole-words): `note=` rides whole, multi-line and uncapped, as the msg; the launch's
  // errand-note keeps the one line a field holds (`noteLineOf`), and the whole words follow it in the stream.
  const whole = wholeOf(args.options["note"]);
  if (whole !== null) words["note"] = noteLineOf(whole);
  // THE SHRINE READS FIRST, LIVE: its read names the face that answers, which the launch then carries.
  const pin = await shrineLive(ctx, "summon", named);
  const heading = await intentHeadingAt(ctx, "summon", tag.pet, pin.uri);
  let launch = launchOf(tag, pin, words, summoner ?? "hand", ctx.face());
  const line = summonLine(launch);
  const malformed = launchHolds(launch);
  if (malformed !== null) throw malformed;
  // NO SPIRIT WORKS IN A SHARED CHECKOUT: the forge cuts each one its own bench, so a summons names no directory.
  if (paramOf(launch, "workdir") !== null) throw new SpiritRefusal("launch-workdir-refused", `launch-workdir-refused: every summoned Spirit works in its own bench, so a summons names no workdir; nothing started. Leave it out: \`${summonCall(launch, pin.uri)}\``, 4);
  await taskHeld(ctx, launch);
  const stream = launchStream(launch), address = launchStreamAddress(launch);
  const stands = await fieldsAt(ctx, "summon", stream, FORGE_RECIPE);
  const breath = breathOf(stands.fields);
  const prompt = wakeLine(launch);
  const read = `lares get title=${shq(stream)} recipe=${FORGE_RECIPE}`;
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
  // A STREAM THE ERRAND POINTS AT CARRIES A BRIEF, or nothing lands and nothing starts.
  briefHeld(launch, stands.fields);
  // A FORGE MUST WELCOME THE CRAFT before anything lands; the stream then rides the forge wiki, which every forge reads.
  await selectForge(ctx, launch);
  // A MSG TO A RESTING STREAM LANDS THE SAME RECORD AND WAKES THE STREAM WITH IT AS ERRAND: the record rides `about` where the
  // summons names none, and the whole words land just above the summons line in the stream.
  const msg = whole === null ? null : await landMsg(ctx, launch.pet, summoner, whole, address);
  if (msg !== null && paramOf(launch, "about") === null) launch = { ...launch, params: { ...launch.params, about: msg.delivers } };
  // THE WORDS AND THE MSG LAND AHEAD OF THE PROCESS: the stream the body serves already reads what woke it, and who asked.
  const blank = (stands.fields["text"] ?? "").trim() === "";
  const fork = await streamWords(ctx, launch, summoner, false, whole, blank ? aspectLineOf(pin.pet, launch.bearing, heading) : null);
  if (fork.decision !== "landed") throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: the summons landed no words on ${stream} in the forge wiki (${fork.why ?? "nothing landed"}); nothing started. Read it: \`${read}\``, 4);
  const log = paramOf(launch, "log");
  // ONE BENCH BINDS WORKER BODIES ONLY: a stream of thought (`kind=thought`) edits no tree, so it asks no bench and wakes in the forge's home.
  const branch = paramOf(launch, "branch") ?? (launchKind(launch) === "thought" ? null : `bench/${launch.pet}/${launch.bearing}`);
  // THE STREAM IS THE ASK: the launch rides the stream itself, in the forge wiki, and the forge answers its breath there (om, bench, pid).
  const started = await ctx.launch({ cap: launch.launchCap, prompt, model: launchModel(launch), cwd: FORGE_HOME, branch, log, ...(launchDoorsOnly(launch) ? { doorsOnly: true } : {}), on: stream });
  // A REFUSED LAUNCH CLOSES THE STREAM'S BREATH AS REFUSED, naming why; the same line re-arms it.
  if (!started.ok) {
    await streamNotes(ctx, "summon", stream, { breath: "refused", refused: started.code, why: started.message });
    throw new SpiritRefusal(started.code, `${started.message.startsWith(`${started.code}:`) ? started.message : `${started.code}: ${started.message}`} The stream ${address} reads refused, so the same line asks again: \`${line}\``, 4);
  }
  const asked = started.state === "asked";
  const cwd = started.bench ?? FORGE_HOME;
  const answered = started.state === "ended" ? "hum" : "om";
  // A seam that answered at once (no forge record) leaves its breath on the stream here; the forge writes its own answer.
  if (started.ask === undefined) await streamNotes(ctx, "summon", stream, { breath: answered, bench: cwd, ...(branch === null ? {} : { branch: started.branch ?? branch }), ...(log === null ? {} : { log }), ...(started.pid === null ? {} : { pid: String(started.pid) }) });
  const said = asked ? `asked: the forge answers the breath on the stream (read it: ${read})${started.prior === undefined ? "" : `; it refused the last ask: ${started.prior}`}` : `breath ${answered}: ${launch.launchCap}${launchModel(launch) === null ? "" : ` ${launchModel(launch)}`}${started.pid === null ? "" : ` (pid ${started.pid})`} in ${cwd}`;
  emit(args, {
    ok: true, data: { pet: launch.pet, bearing: launch.bearing, address: launch.address, shrine: pin.uri, stream, at: address, decision: asked ? "asked" : "launched", breath: asked ? "ask" : answered, ...(msg === null ? {} : { msg: msg.delivers }), pid: started.pid, ...(started.prior === undefined ? {} : { prior: started.prior }), prompt, offerer: launch.offerer, face: launch.face, cwd, branch, log, params: launch.params, summoner, fork },
    human: () => console.log(`woke: ${launch.address} under ${pin.uri}\n  ${said}\n  ${branch === null ? "a stream of thought: no bench" : `bench branch: ${started.branch ?? branch}`}\n  ${log === null ? "its log lands nowhere (wake with log=/absolute/file to keep one)" : `its log: ${log}`}\n  stream: ${address} reads the summons in its words${summoner === null ? "" : ` (offered by ${summoner})`}\n  it hums by: lares spirit hum ${launch.pet} bearing=${launch.bearing} <<'EOF' … EOF (its words on stdin)`),
  });
  return 0;
}

// ── the return: the hum appends to the stream ─────────────────────────────────────────────────────────────────────────

/**
 * WHICH STREAM A RETURN LANDS IN: the address the line names (`stream=`), else the stream the summons started this process under
 * (`LARES_SUMMONED`, where it names this pet), else the pet's stream on `bearing=` (in the forge wiki where a summons landed
 * it, else beside its shrine). Null where none reads.
 */
export async function returnStreamOf(ctx: Pick<SummonCtx, "door">, ask: EdgeAsk, env: Readonly<Record<string, string | undefined>> = process.env): Promise<(StreamRef & { readonly recipe: string }) | null> {
  const named = ask.stream === null ? null : streamRefOf(ask.stream);
  if (ask.stream !== null && (named === null || named.pet !== ask.pet)) throw new DoorUsage(`stream= names a stream of ${ask.pet}'s own shrine, absolute where it crosses: lar://[<island>]/ha.ka.ba/shrine/spirit/${ask.pet}/<stream> (got "${ask.stream}")`);
  if (named !== null) return { ...named, recipe: spaceOrRefuse(named.island, named.address, await islandBookAtDoor()) };
  const own = summonedStreamRef(env);
  if (own !== null && own.pet === ask.pet && (ask.bearing === null || own.name === ask.bearing)) return own;
  if (ask.bearing === null) return null;
  const title = `${SPIRIT_PREFIX}${ask.pet}/${ask.bearing}`;
  const forge = await fieldsAt(ctx, "hum", title, FORGE_RECIPE);
  if (forge.hash !== null) return { ...streamRefOf(streamAddressOf(title, SUMMONS_ISLAND))!, recipe: FORGE_RECIPE };
  return { ...streamRefOf(title)!, recipe: RECIPE };
}

/**
 * THE RETURN LANDS IN THE STREAM (lar:///ha.ka.ba/memory/rulings/the-shrine-carries-the-lifecycle; the return record leaves the
 * vocabulary): the words append to the stream the summons started, the stream takes `returned` (the moment), and the summoner's
 * own stream (the msg's `msg-from`, where it names a pet with a stream) takes one line naming the return, as words in THAT
 * spirit's stream. Null where no stream answers this pet.
 */
export async function closeEdge(ctx: SummonCtx, ask: EdgeAsk): Promise<EdgeClosed | null> {
  const at = await returnStreamOf(ctx, ask);
  if (at === null) return null;
  const was = await fieldsAt(ctx, "hum", at.title, at.recipe);
  const stamp = ctx.now().toISOString();
  // THE HUM LANDS AS THE STREAM'S LAST ENTRY (ah.lands.as-its-own-entry): its words at `<stream>/ah/<h8>` under breath `hum`, the
  // same create-only landing every ah takes, so the head keeps its brief and never grows.
  const answer = await ctx.soft("tiddler-put", ahPutOf(at, ask.words, { breath: "hum", now: ctx.now() }));
  const decision = answer.ok ? String(answer.output["decision"] ?? "") : "";
  const landed = AH_LANDED.includes(decision);
  // THE HUM UNLAYS THE EWER'S WIRES: the breath that laid them ends here, so the stream pours nothing more.
  if (landed) await streamNotes(ctx, "hum", at.title, { returned: stamp, ...(was.fields[WIRES_FIELD] ? { [WIRES_FIELD]: "" } : {}) }, at.recipe);
  if (!landed) throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: the tiddler door answered ${answer.ok ? decision || "nothing" : answer.message} for ${at.address}; nothing returned. Run the hum again once the stream settles.`, 4);
  // THE CROSSING'S TWIN BURNS AT THE HUM: the home island's pointer served while the body breathed.
  await twinBurns(ctx, at);
  const join = await joinSummoner(ctx, at, was.fields);
  return { edge: at.address, offerer: was.fields["msg-from"] ?? was.fields["offerer"] ?? "", decision: "put", join, act: was.fields["act"] || null, shrine: was.fields["shrine"] || at.shrine };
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
 * the act and the errand. The tag's `instance` names the session key the wake's presence takes. Null where the line names no
 * stream and no shrine.
 */
export async function shrineWake(args: ParsedArgs, ctx: Pick<SummonCtx, "door" | "face">, pet: string, env: Readonly<Record<string, string | undefined>> = process.env): Promise<{ tag: StreamTag; shrine: ShrinePin; launch: null; stream: WakingStream } | null> {
  const streamWord = wordOf(args.options["stream"]);
  if (streamWord !== null) return await streamWake(ctx, pet, streamWord, env);
  if (wordOf(args.options["shrine"]) === null) return null;
  const tag = streamTagOf(pet, wordOf(args.options["bearing"]));
  if (tag === null) throw new DoorUsage(`a wake names the stream it serves: \`lares spirit om ${pet} stream=${SPIRIT_PREFIX}${pet}/<stream>\``);
  shrineOf(args, `lares spirit om ${pet}`);
  const own = summonedStreamRef(env);
  const title = `${SPIRIT_PREFIX}${pet}/${tag.bearing}`;
  return await streamWake(ctx, pet, own !== null && own.title === title ? own.address : title, env);
}

/**
 * OM LAYS THE EWER'S WIRES (lar:///ha.ka.ba/memory/rulings/the-body-hears-by-aperture; kilo #/passes `wire`): the breathing
 * stream takes one field, `wires`, the listenable pins its breath hears (its own lines, its shrine's `#/intent` and `#/kulana`, each
 * sibling stream standing at om), each wired to its `pour`; the hum lays the field blank, so a wire lives one breath. Soft: a wire
 * the door refuses leaves the ewer dry, never the wake refused. Writes only what lacks.
 */
async function layWires(ctx: Pick<SummonCtx, "door">, stream: StreamRef, recipe: string, body: boolean = false): Promise<void> {
  try {
    // The siblings a breath hears: every child holding words (never an entry or a msg; the ewer composes each stream's entries in).
    const page = await ctx.door("om", "wiki-filter", { recipe, filter: streamsFilterAt(stream.shrine), fields: [...SHRINE_KIND_FIELDS] });
    const laid = wiresField(wiresOf(stream.title, stream.shrine, streamWordsOf(tiddlersOf(page)).map((w) => w.title)));
    const live = await fieldsAt(ctx, "om", stream.title, recipe);
    if (live.hash === null) return;
    const breath = body ? omLands(live.fields) : {};
    if (live.fields[WIRES_FIELD] === laid && Object.keys(breath).length === 0) return;
    await streamNotes(ctx, "om", stream.title, { [WIRES_FIELD]: laid, ...breath }, recipe);
  } catch (e) {
    if (!(e instanceof SpiritRefusal) && !(e instanceof DoorUsage)) throw e;
  }
}

/**
 * THE OM LANDS WHEN THE BODY STARTS (agathodaemon.folds.at-landing; seen on talos crest.rises.on-claude-ground, whose body ran
 * while its stream read `ask`): the keeper's `om` answer rides its own put after the spawn, and a put the door refuses waits on
 * the shore's next move. The body's own wake answers the moment instead: a wake from the process a summons started on THIS
 * stream (`LARES_SUMMONED`) finds it still asking and moves it to `om` in the same put that lays its wires; the keeper's later
 * answer adds the pid and bench. A hand's wake on an asking stream moves nothing, so the keeper still launches. Pure.
 */
export const omLands = (fields: Readonly<Record<string, string>>): Record<string, string> => (fields["breath"] === "ask" ? { breath: "om" } : {});

/**
 * THE WAKE ON A STREAM (`lares spirit om <pet> stream=<address>`, the one line every keeper speaks from the stream): the stream
 * names its own shrine, which reads LIVE, never held to a pin; the stream reads where its address says it rests and hands its act
 * and its errand. The session key derives from the pet and the stream's title.
 */
async function streamWake(ctx: Pick<SummonCtx, "door" | "face">, pet: string, word: string, env: Readonly<Record<string, string | undefined>> = process.env): Promise<{ tag: StreamTag; shrine: ShrinePin; launch: null; stream: WakingStream }> {
  const stream = streamRefOf(word);
  if (stream === null || stream.pet !== pet) throw new DoorUsage(`stream= names a stream of ${pet}'s own shrine, its #/intent slot or a stream tiddler, absolute where it crosses: \`lares spirit om ${pet} stream=lar://[<island>]/ha.ka.ba/shrine/spirit/${pet}/<stream>\` (got "${word}")`);
  const live = await shrineHashAt(ctx, "om", stream.shrine);
  if (live === null) throw new SpiritRefusal("shrine-unknown", `shrine-unknown: no whole carrier answers ${stream.shrine} under the face that answered; nothing woke. Read it: \`lares get title=${shq(stream.shrine)} aperture=measure\``, 4);
  const book = await islandBookAtDoor();
  const space = spaceOrRefuse(stream.island, stream.address, book);
  const head = stream.name === "#/intent" ? null : (await fieldsAt(ctx, "om", stream.title, space)).fields;
  // THE STREAM'S WORDS, READ WHOLE: its head's brief, then each entry `<stream>/ah/<h8>` in the order it breathed.
  const read = head === null || Object.keys(head).length === 0 ? head : { ...head, text: await streamWordsAt(ctx, stream.title, space, head["text"] ?? "") };
  // ONE KEY PER PET AND BEARING (streamInstanceOf): the summons tag, a summoned body's wake and an om naming `bearing=` read the
  // same key on any model, so a relaunch finds the stream it left.
  const tag: StreamTag = { pet, bearing: stream.name, instance: streamInstanceOf(pet, stream.name) };
  const body = summonedStreamRef(env)?.title === stream.title;
  if (read !== null && Object.keys(read).length > 0) await layWires(ctx, stream, space, body);
  return { tag, shrine: { uri: stream.shrine, hash: live, pet }, launch: null, stream: streamWaking(stream, read, stream.island) };
}
