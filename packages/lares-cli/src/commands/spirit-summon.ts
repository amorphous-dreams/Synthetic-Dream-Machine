/**
 * THE STREAM HALF OF A WAKE AND A RETURN (lar:///ha.ka.ba/memory/rulings/the-shrine-carries-the-lifecycle): the whole lifecycle
 * rides one stream tiddler. A msg naming a cap wakes it (lar:///engine.msg.wakes, a card in the wiki); this door keeps the rest.
 *
 *   the om    reads the stream where its address says it rests, lays its wires and lands its breath.
 *   the hum   a stream's return lands by one ask of the breath card (lar:///face.spirit.breathes; never a return record), in the
 *             wiki of the stream the wake started this process under (`LARES_SUMMONED`), the one a line names
 *             (`stream=<address>`), or the pet's stream on `bearing=`. The card rests the stream and writes its summoner; this
 *             door finds the wiki and burns a crossing's home twin.
 *
 * The pure core (a stream's naming) stands in `@lararium/mesh/spirit-summons`; the host process gate in `tools/summon-launch.mjs`.
 */
import type { WakingStream } from "@lararium/mesh/spirit-unfold";
import { SpiritRefusal, redactedText, fieldsAndHashOf, shq, tiddlersOf } from "@lararium/mesh/spirit-shrine";
import {
  breathOf, canonicalHex, spaceOfIsland, streamAddressOf, streamInstanceOf, streamRefOf, streamWaking, type IslandBook, type StreamRef, type StreamTag,
} from "@lararium/mesh/spirit-summons";
import { SHRINE_KIND_FIELDS, SPIRIT_PREFIX, streamAhsFilterOf, streamWordsOf, streamsFilterAt } from "@lararium/mesh/spirit-stack";
import { AH_LANDED, ahPutOf } from "./spirit/slots.js";
import { landedEcho } from "./spirit/words.js";
import { LEFT_AT_HOME, OwedHome } from "./spirit/door.js";
import { WIRES_FIELD, wiresField, wiresOf } from "@lararium/tw5/kilo-pour";
import { HERM_WIKI_SLUG } from "@lararium/mesh/lar-uris";
import { summonedStream, summonedStreamRef } from "../summoned-stream.js";
import { islandBookAtDoor } from "../island-book-door.js";
import { DoorUsage, wordOf, type DoorAnswer } from "./door-call.js";
import type { ParsedArgs } from "../parse-args.js";
import type { EdgeAsk, EdgeClosed } from "./spirit.js";
export type { StreamRef };

/** What this door borrows from the spirit door: its door call (refusals printed, the answering face kept), the hand read, the clock. */
export interface SummonCtx {
  /** A named home can receive a queued put even when its reads cannot open. */
  readonly home?: string | null;
  readonly door: (label: string, verb: string, verbArgs: Record<string, unknown>) => Promise<Record<string, unknown>>;
  readonly face: () => number | null;
  readonly hand: () => boolean;
  readonly now: () => Date;
  /** One door call whose refusal comes back as an answer, never printed: the stream writes, which stop no summons. */
  readonly soft: (verb: string, verbArgs: Record<string, unknown>) => Promise<DoorAnswer>;
  /** The stream this session writes as, where a summons started it (`LARES_SUMMONED`); null otherwise. A suite names its own. */
  readonly summoned: () => string | null;
}

const RECIPE = "default";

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

// ── the stream: what an answer leaves on it, and what a return appends ──────────────────────

export { summonedStream };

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

/** The one card that lands a breath: an ah, or the hum that rests its stream and holds while a partner's finding waits. */
export const BREATHES = "lar:///face.spirit.breathes";

/** ONE RETURN, ONE ASK, in the wiki the stream's address names: the answer the card drew where it landed, else the findings that hold it. */
async function returnsAt(ctx: SummonCtx, stream: string, ask: EdgeAsk): Promise<{ readonly said: string | null; readonly waits: readonly string[] }> {
  const answer = await ctx.soft("call", { verb: BREATHES, surface: "cli", params: { title: stream, words: ask.words, breath: "hum", ...(ask.landed ? { landed: ask.landed } : {}) } });
  if (!answer.ok) throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: the breath card answered ${answer.message} for ${stream}; nothing returned. Run the hum again once the stream settles.`, 4);
  const human = String(answer.output["human"] ?? "").trimEnd();
  if (Array.isArray(answer.output["wrote"]) && answer.output["wrote"].length > 0) return { said: human, waits: [] };
  return { said: null, waits: human.split("\n").filter((line) => line.trim() !== "") };
}

/**
 * THE RETURN LANDS IN THE STREAM (lar:///ha.ka.ba/memory/rulings/the-shrine-carries-the-lifecycle): the breath card lands the words
 * as the stream's last entry, rests the stream in the same run, writes the summoner its msg fields name, and draws the answer. A
 * bearing's stream may rest in another wiki: where home holds none, the terminal looks for it and asks there, and a crossing's
 * home twin burns once the far stream hums. Null where the line names no stream.
 */
export async function closeEdge(ctx: SummonCtx, ask: EdgeAsk): Promise<EdgeClosed | null> {
  if (ctx.home) return await closeAtFace(ctx, ask);
  const said = streamSaid(ask);
  if (said === null) return null;
  const home = said.address === said.title;
  let at = home ? { ...said, recipe: RECIPE } : (await returnStreamOf(ctx, ask))!;
  let done = await returnsAt(ctx, at.address, ask);
  if (home && done.said === null && done.waits.length === 0) {
    const far = await returnStreamOf(ctx, { ...ask, stream: null, bearing: said.name });
    if (far !== null && far.recipe !== RECIPE) { at = far; done = await returnsAt(ctx, at.address, ask); }
  }
  if (done.waits.length > 0) throw returnUnanswered(ask.pet, at.title, done.waits);
  if (done.said === null) throw new SpiritRefusal("spirit-stream-unopened", `spirit-stream-unopened: no stream stands at ${at.address}, so nothing landed; open it, then return again: \`lares spirit om ${ask.pet} bearing=<heading.angle.dynamic>\``, 4);
  await twinBurns(ctx, at);
  return { edge: at.address, said: done.said };
}

/** A RETURN INTO ANOTHER FACE'S HOME (`home=`) runs no card for a visitor: the bare puts, owed while that face stays locked, and this hand's own msg to the summoner. */
async function closeAtFace(ctx: SummonCtx, ask: EdgeAsk): Promise<EdgeClosed | null> {
  const at = await returnStreamOf(ctx, ask);
  if (at === null) return null;
  const now = ctx.now(), stamp = now.toISOString(), head = ask.landed ?? null, words = redactedText(ask.words).replace(/\s+$/, "");
  let answer: DoorAnswer;
  try { answer = await ctx.soft("tiddler-put", ahPutOf(at, words, { breath: "hum", now })); } catch (e) {
    if (e instanceof OwedHome) throw await queueMark(ctx, at, e, stamp, head);
    throw e;
  }
  const decision = answer.ok ? String(answer.output["decision"] ?? "") : "";
  if (!AH_LANDED.includes(decision)) throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: the tiddler door answered ${answer.ok ? decision || "nothing" : answer.message} for ${at.address}; nothing returned. Run the hum again once the stream settles.`, 4);
  const was = (await fieldsAt(ctx, "hum", at.title, at.recipe)).fields, from = was["msg-from"] ?? "";
  await streamNotes(ctx, "hum", at.title, { breath: "hum", returned: stamp, ...(head === null ? {} : { landed: head }), ...(was[WIRES_FIELD] ? { [WIRES_FIELD]: "" } : {}) }, at.recipe);
  const [, join] = await Promise.all([twinBurns(ctx, at), from === "" || from === "hand" ? null : ctx.soft("call", { verb: "lar:///engine.msg.lands", surface: "cli", params: { stream: streamRefOf(from)?.pet ?? from, to: from, about: at.address, slug: "return", note: `return from ${at.pet}: its words landed in ${at.address}` } })]);
  const joined = join === null ? [] : [join.ok && typeof join.output["title"] === "string" ? `  msg: ${join.output["title"]} on ${from}` : `  no line joined the summoner's stream: ${join.ok ? String(join.output["decision"] ?? "nothing") : join.message}`];
  return { edge: at.address, said: [`returned: ${at.address}`, `  ${landedEcho(words)}`, ...(head === null ? [] : [`  landed: ${at.address} reads landed ${head}`]), ...joined].join("\n") };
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
    return new SpiritRefusal(LEFT_AT_HOME, `owed: the home face stands locked, and the hum waits there unlanded. ${own}, and the stream's end mark (breath hum, returned) under ${e.id}; both cross when that face lights.`, 6);
  }
}

/** THE WAKE ON A STREAM (`lares spirit om <pet> stream=<address>`), or null where the line names none. `mu=pentacle` lands nothing. */
export async function shrineWake(args: ParsedArgs, ctx: Pick<SummonCtx, "door" | "face">, pet: string, env: Readonly<Record<string, string | undefined>> = process.env): Promise<Awaited<ReturnType<typeof streamWake>> | null> {
  const stream = wordOf(args.options["stream"]);
  return stream === null ? null : await streamWake(ctx, pet, stream, env, wordOf(args.options["mu"]) === "pentacle", wordOf(args.options["bench"]));
}

/**
 * OM LAYS THE EWER'S WIRES (lar:///ha.ka.ba/memory/rulings/the-body-hears-by-aperture; kilo #/passes `wire`): the breathing
 * stream takes one field, `wires`, the listenable pins its breath hears (its own lines, its shrine's `#/intent` and `#/kulana`, each
 * sibling stream standing at om), each wired to its `pour`; the hum lays the field blank, so a wire lives one breath. Soft: a wire
 * the door refuses leaves the ewer dry, never the wake refused. Writes only what lacks.
 */
async function layWires(ctx: Pick<SummonCtx, "door">, stream: StreamRef, recipe: string, body: boolean = false, initial?: Awaited<ReturnType<typeof fieldsAt>>, siblings?: Record<string, unknown>, bench: string | null = null): Promise<void> {
  try {
    // The siblings a breath hears: every child holding words (never an entry or a msg; the ewer composes each stream's entries in).
    const page = siblings ?? await ctx.door("om", "wiki-filter", { recipe, filter: streamsFilterAt(stream.shrine), fields: [...SHRINE_KIND_FIELDS] });
    const laid = wiresField(wiresOf(stream.title, stream.shrine, streamWordsOf(tiddlersOf(page)).map((w) => w.title)));
    const live = initial ?? await fieldsAt(ctx, "om", stream.title, recipe);
    if (live.hash === null) return;
    const reopens = live.fields["breath"] === "hum";
    const breath = body || reopens ? omLands(live.fields) : {};
    // THE BENCH THE STREAM WORKS IN (`bench=<dir>`): the forge's reaper keeps it while this stream breathes (tools/forge-reap.mjs).
    const works = bench === null || live.fields["bench"] === bench ? {} : { bench };
    if (live.fields[WIRES_FIELD] === laid && Object.keys(breath).length === 0 && Object.keys(works).length === 0) return;
    await streamNotes(ctx, "om", stream.title, { [WIRES_FIELD]: laid, ...breath, ...works }, recipe, live, reopens ? endMarksOn(live.fields).unset : []);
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
 * names its own shrine, which reads live; the stream reads where its address says it rests and hands its
 * model and its words. The session key derives from the pet and the stream's title.
 */
async function streamWake(ctx: Pick<SummonCtx, "door" | "face">, pet: string, word: string, env: Readonly<Record<string, string | undefined>> = process.env, preview = false, bench: string | null = null): Promise<{ tag: StreamTag; shrine: string; stream: WakingStream; shrineRead: Record<string, unknown> }> {
  const stream = streamRefOf(word);
  if (stream === null || stream.pet !== pet) throw new DoorUsage(`stream= names a stream of ${pet}'s own shrine, its #/intent slot or a stream tiddler, absolute where it crosses: \`lares spirit om ${pet} stream=lar://[<island>]/ha.ka.ba/shrine/spirit/${pet}/<stream>\` (got "${word}")`);
  const shrineRead = await ctx.door("om", "tiddler-get", { recipe: RECIPE, title: stream.shrine, meme: true, aperture: "arc" });
  const hash = (shrineRead["meme"] as { canonicalHash?: unknown } | null | undefined)?.canonicalHash;
  if (typeof hash !== "string" || canonicalHex(hash) === "") throw new SpiritRefusal("shrine-unknown", `shrine-unknown: no whole carrier answers ${stream.shrine} under the face that answered; nothing woke. Read it: \`lares get title=${shq(stream.shrine)} aperture=measure\``, 4);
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
  if (!preview && read !== null && Object.keys(read).length > 0) await layWires(ctx, stream, space, body, snapshot ?? undefined, siblings, bench);
  return { tag, shrine: stream.shrine, stream: streamWaking(stream, read, stream.island), shrineRead };
}
