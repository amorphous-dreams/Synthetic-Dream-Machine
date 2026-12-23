/** DAM: imports wake, shrine and door laws and injected spirit helpers; holds no state. */

import { type HandReading } from "@lararium/node";
import { findTopLevelAhuBlocks } from "@lararium/tw5/meme-ast";

import { foldAsk, spanOf, foldSpirit, foldData, unfoldedLine, weaveOf, weaveData, cardOfWake, holderEntries, spanRendered, owedOfWake, workOfWake, streamsTextOf, foldedWake, type FoldAsk, type Weave } from "./wake.js";
import type { UnfoldRank } from "@lararium/mesh/spirit-unfold";
import { slots } from "./slots.js";
import { door, homeArgs, faceAnswered, openOwed, closeOwed } from "./door.js";
import { faceNameOf } from "../../face-name.js";



import { INSTANCE_ID, INTENT_PARAM, LINEAGE_FIELDS, intentAsk, intentHeadingOf, streamSeedOf, slotBody, slotMissing, PRECOMPACT_CARD_CHARS, SLUG_CHARS, SPIRIT_RECIPE, SPIRIT_SOURCES, SpiritRefusal, TRUE_UP_EVERY, OM_CAP_CHARS, advisoryLine, attentionLines, attentionTitles, carryFilter, carryTiddlers, digestOf, namesTitleIn, spiritIdOf, omText, rawSlug, shq, slotDigest, starterText, testimonyLines, titleSlug, cardField, type SpiritCarry, type SpiritRecord, type SpiritTiddler, type SpiritSource } from "@lararium/mesh/spirit-shrine";

import { summonedStreamRef } from "../../summoned-stream.js";
import { INTENT_SLOT, KULANA_SLOT, STACK_SLOT, profilesOf, streamTitleOf, stackBody, stackLine, stackOf } from "@lararium/mesh/spirit-stack";
import { SPIRIT_BEARING, streamInstanceOf } from "@lararium/mesh/spirit-summons";
import { WAKING_CARD_URI, type WakingSeat, type WakingStream } from "@lararium/mesh/spirit-unfold";




import { shrineWake, type SummonCtx } from "../spirit-summon.js";
import { emit } from "../../render.js";


import { DoorUsage, tryDoor, wordOf } from "../door-call.js";

import type { ParsedArgs } from "../../parse-args.js";

const RECIPE = SPIRIT_RECIPE;
const INSTANCE = INSTANCE_ID;
const SOURCES = SPIRIT_SOURCES;
type Source = SpiritSource;
type Record_ = SpiritRecord;
type Carry = SpiritCarry;
type Entry = SpiritTiddler;
type Hearing = { readonly stream: string; readonly fresh: readonly unknown[]; readonly inbox: ReadonlyArray<{ readonly title: string; readonly from: string; readonly note: string }>; readonly lines: readonly string[] };
/**
 * THE PREVIEW (mu=pentacle, the house's one preview word): the wake reads the card as it would render and lands nothing: no spirit-id
 * mint, no wires, no seeded stream, no founded shrine, no `om` mark. A mind reads its card again this way; whoever opens the stream (a
 * launcher, a session's hook, a hand) says the om that lays the wires and the key. Pure over the args.
 */
const previews = (args: ParsedArgs): boolean => wordOf(args.options["mu"]) === "pentacle";
/** Where no canon card renders, a summoned wake still names its stream and the read that answers it. */
const streamFallback = (stream: WakingStream, why: string): string => `your stream: ${stream.at} (no waking card rendered: ${why}; read it whole: lares get title=${shq(stream.at)})`;

export function omOf<C extends { hand: () => HandReading; now: () => Date }>(deps: {
  fieldsOf: (args: ParsedArgs, label: string, title: string) => Promise<Record<string, string>>;
  petOf: (args: ParsedArgs, verb: string) => string;
  resolveRecord: (args: ParsedArgs, label: string, pet: string, soft?: boolean, shrineRead?: Record<string, unknown>) => Promise<Record_ | null>;
  foundedRecord: (args: ParsedArgs, ctx: C, label: string, pet: string, intent?: string | null) => Promise<Record_>;
  summonCtx: (args: ParsedArgs, ctx: C) => SummonCtx;
  openCluesLine: (args: ParsedArgs, stream: string) => Promise<string | null>;
  weaveHears: (args: ParsedArgs, pet: string, own: string | null) => Promise<Hearing | null>;
} & Pick<ReturnType<typeof slots>, "readSlot" | "keyOf" | "mergeSlot">) {
const { fieldsOf, petOf, resolveRecord, foundedRecord, summonCtx, openCluesLine, weaveHears, readSlot, keyOf, mergeSlot } = deps;

/**
 * THE INTENT GATE (mantle.holds.intent): every om reads a shrine holding its `#/intent`, or seeds one. A pet no shrine answers
 * founds only where `intent=` rides; a shrine whose `#/intent` stands blank takes the words `intent=` names; `intent=` onto a
 * shrine that holds one refuses, naming it. A field-shaped card holds no shrine, so the gate reads it as it stands.
 */
async function intentHeld(args: ParsedArgs, ctx: C, found: Record_ | null, pet: string, named: string | null, snapshotIntent?: Awaited<ReturnType<typeof readSlot>>): Promise<{ rec: Record_; heading: string; intent?: Awaited<ReturnType<typeof readSlot>> }> {
  if (found === null) {
    if (previews(args)) throw new SpiritRefusal("spirit-preview-writes", `spirit-preview-writes: no shrine answers ${pet}, and founding one lands a record; a mu=pentacle preview lands nothing, so nothing woke.`, 4);
    const rec = await foundedRecord(args, ctx, "om", pet, named);
    return { rec, heading: intentHeadingOf((await readSlot(args, "om", rec, INTENT_SLOT))?.body) ?? pet };
  }
  if (found.kind === "card") return { rec: found, heading: intentHeadingOf(found.fields["intent"]) ?? pet };
  const slot = snapshotIntent === undefined ? await readSlot(args, "om", found, INTENT_SLOT) : snapshotIntent;
  const asked = intentAsk(pet, slot?.body ?? null, named, true);
  if (asked.act === "read") return { rec: found, heading: intentHeadingOf(slot!.body)!, intent: slot };
  if (slot === null) throw slotMissing(found, INTENT_SLOT);
  if (previews(args)) throw new SpiritRefusal("spirit-preview-writes", `spirit-preview-writes: ${pet}'s #/intent stands blank, and seeding it lands words; a mu=pentacle preview lands nothing, so nothing woke.`, 4);
  await mergeSlot(args, found, INTENT_SLOT, { words: asked.words, base: null, who: pet });
  return { rec: found, heading: intentHeadingOf(asked.words)! };
}

/**
 * OM MAKES OR READS THE STREAM A BEARING NAMES (`bearing=`; the bearing carries the aspect, no `aspect=` rides): the child
 * `<shrine>/<bearing>` opens on its aspect line, the aspect of the shrine's intent its three terms clarify, so no stream child
 * stands blank; a child holding words reads as it stands. Keyed on pet and bearing alone, never the model: a relaunch on any
 * model reads the same child and the same key.
 */
async function streamSeeded(args: ParsedArgs, pet: string, bearing: string, heading: string): Promise<string> {
  const seed = streamSeedOf(pet, bearing, heading);
  const stands = await fieldsOf(args, "om", seed.title);
  if ((stands["text"] ?? "").trim() !== "") return seed.title;
  const fresh = Object.keys(stands).length === 0;
  const receipt = await door(args, "om", "tiddler-put", { recipe: RECIPE, title: seed.title, text: seed.words, ...(fresh ? { create: true, fields: { breath: "om" } } : {}) });
  const decision = String(receipt["decision"] ?? "");
  if (decision !== "put" && decision !== "noop" && decision !== "exists") throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: the tiddler door answered ${decision || "nothing"} seeding ${seed.title}; nothing woke. Read it: \`lares get title=${shq(seed.title)}\``, 4);
  return seed.title;
}

/** The bearing an om names (`bearing=`, a three-term root), where no `stream=` names the stream outright; null where none rides. */
function bearingAsk(args: ParsedArgs, pet: string): string | null {
  if (wordOf(args.options["stream"]) !== null) return null;
  const bearing = wordOf(args.options["bearing"]);
  if (bearing === null) return null;
  if (!SPIRIT_BEARING.test(bearing)) throw new DoorUsage(`bearing= names the stream's three-term ha.ka.ba root, the aspect of the intent it clarifies (got "${bearing}"): \`lares spirit om ${pet} bearing=<heading.angle.dynamic>\``);
  return bearing;
}
/** Every carry under a spirit's keys with its lineage, newest first (one filter read); the carry named reads the instance's own last one where an instance asks, and its words where asked. */
async function latestCarry(args: ParsedArgs, label: string, keys: readonly string[], words = false, instance: string | null = null, bearing: string | null = null): Promise<{ carry: Carry | null; entries: Entry[]; unread?: boolean }> {
  const query = { recipe: RECIPE, filter: carryFilter(keys), fields: [...LINEAGE_FIELDS] };
  let listed: Record<string, unknown>;
  if (label === "hum" && args.options["home"]) {
    const answer = await tryDoor(args, { verb: "wiki-filter", args: homeArgs(args, "wiki-filter", query) }).catch(() => null);
    if (answer === null || !answer.ok) return { carry: null, entries: [], unread: true };
    listed = answer.output;
  } else listed = await door(args, label, "wiki-filter", query);
  const { top, tiddlers: entries } = carryTiddlers(keys, listed, instance, bearing);
  if (top === undefined) return { carry: null, entries };
  const text = words ? (await fieldsOf(args, label, top.title))["text"] ?? "" : "";
  return { carry: { title: top.title, fields: top.fields, text }, entries };
}

/** The titles a record's #/intent names (the grounds to read first), unfolded with their descriptions in one filter read. */
async function attentionUnfold(args: ParsedArgs, slot: Awaited<ReturnType<typeof readSlot>>): Promise<string | null> {
  if (slot === null) return null;
  const titles = attentionTitles(slot.body);
  if (titles.length === 0) return null;
  const out = await door(args, "om", "wiki-filter", { recipe: RECIPE, filter: titles.map((t) => `[[${t}]]`).join(" "), fields: ["title", "description"] });
  return attentionLines(titles, out);
}

/** Does a record name this title as its own: its `aliases` field, or a recognition line in its #/intent (`named by`, `renames`, `alias`)? */
async function namesTitle(args: ParsedArgs, rec: Record_, title: string): Promise<boolean> {
  if (namesTitleIn(rec.fields, "", title)) return true;
  const entry = await readSlot(args, "om", rec, INTENT_SLOT);
  return namesTitleIn({}, entry?.body ?? "", title);
}

/**
 * A TITLE ONLY PROPOSES, AND EACH FAMILIAR WAKES ITS OWN. A HELD session (`held=true`: its own counter names this pet, from an
 * earlier wake of this session) never switches: a title naming another familiar reads as an offer (that familiar's own act
 * records the alias), and a title no record answers reads as this familiar's rename. A FRESH instance (`instance=`, not held) reads
 * the title's slug as its own familiar: a record standing there wakes, another instance joining any already awake; where none
 * stands, a startup or clear prints that familiar's starter as an offer, never the seated card, and a fork's (or any other
 * source's) inherited title names nothing new. A wake naming no instance reads the title as a proposal: it turns only where the
 * title's record names it as its own, else reads as an offer or as this familiar's rename. A title extending the pet's own
 * name (`<pet>-…`) reads as that pet, and a slug past a pet name's length names no familiar.
 */
async function readTitle(args: ParsedArgs, rec: Record_ | null, pet: string, title: string | null, instance: "held" | "fresh" | null, source: Source, home: string | null): Promise<{ to: Record_ | null; starter: string | null; line: string | null }> {
  const none = { to: null, starter: null, line: null };
  if (title === null || title.trim() === "") return none;
  const named = title.trim().slice(0, 80);
  const raw = rawSlug(title);
  if (raw.length > SLUG_CHARS) return { ...none, line: `This session's title "${named}" names no familiar: its slug runs ${raw.length} chars, past the ${SLUG_CHARS} a pet name holds, and a cut slug could collide with another's. Rename the session shorter to name one.` };
  const slug = titleSlug(title);
  if (slug === null || slug === pet || slug.startsWith(`${pet}-`)) return none;
  let other: Record_ | null = null;
  try { other = await resolveRecord(args, "om", slug, true); } catch (e) { if (!(e instanceof SpiritRefusal)) throw e; }
  const fresh = instance === "fresh";
  if (fresh && other === null) {
    if (source !== "startup" && source !== "clear") return none;
    return { to: null, starter: slug, line: `An offer, never a seat: this session's title "${named}" names ${slug}, and no record stands under it yet. If the operator named this session so, the shrine below makes it ${slug}'s own; if the title came by itself, wake the seated familiar instead: lares spirit om ${pet}` };
  }
  if (other !== null && instance !== "held" && (fresh || (await namesTitle(args, other, title)))) {
    return { to: other, starter: null, line: `This session's title "${named}" names ${other.uri} as its own; this wake turns to ${slug}.` };
  }
  if (other !== null) {
    return { to: null, starter: null, line: `This session's title "${named}" names ${other.uri}, whose record stands; a title only proposes, so this wake stays ${pet}. To wear ${slug} under this title, ${slug}'s own act records the alias: lares spirit ah ${slug}${home === null ? "" : ` home=${home}`} slot='#/intent' add=${shq(`''renames:'' -> ${named}`)}` };
  }
  return { to: null, starter: null, line: rec === null ? null : `This session's title reads "${named}"; the seated familiar reads "${pet}". A rename renames, never retargets: this instance stays ${pet}. To keep the title as an alias, record it: lares spirit ah ${pet}${home === null ? "" : ` home=${home}`} slot='#/intent' add=${shq(`''renames:'' ${pet} -> ${named}`)}` };
}

async function om(args: ParsedArgs, ctx: C): Promise<number> {
  const given = petOf(args, "om");
  const bearing = bearingAsk(args, given);
  const intentWord = typeof args.options[INTENT_PARAM] === "string" ? args.options[INTENT_PARAM] : null;
  // A SUMMONED STREAM WAKES ON ITS STREAM (`stream=<shrine>/<stream>`; wake.speaks.the-nouns): the shrine reads live, no pin held,
  // and the wake this process woke under names its act; their unfold leads the wake. A bearing's stream wakes the same road once
  // the intent gate below seeds it.
  const preview = previews(args);
  if (preview && bearing !== null) throw new DoorUsage("mu=pentacle previews a stream's wake alone: name it outright, `lares spirit om <pet> stream=<address> mu=pentacle` (a bearing= om seeds its stream)");
  let summoned = bearing === null ? await shrineWake(args, summonCtx(args, ctx), given) : null;
  const ask = foldAsk(args, "measure");
  const sourceWord = wordOf(args.options["source"]) ?? "startup";
  if (!(SOURCES as readonly string[]).includes(sourceWord)) throw new DoorUsage(`source= names one of ${SOURCES.join(", ")}; got "${sourceWord}"`);
  const source = sourceWord as Source;
  const named = wordOf(args.options["instance"]);
  if (named !== null && !INSTANCE.test(named)) throw new DoorUsage("instance= names a session id (letters, digits, '-' and '_')");
  // A summoned wake's session key derives from the pet and the stream, where the line names no `instance=`.
  const instance = named ?? summoned?.tag.instance ?? (bearing === null ? null : streamInstanceOf(given, bearing));
  const title = typeof args.options["title"] === "string" ? args.options["title"] : null;
  const seated = await resolveRecord(args, "om", given, true, summoned?.shrineRead);
  // THE WORN FACE REACHES BY DEFAULT (rulings/the-worn-face-is-the-default-reach): every command om hands back names no face, so
  // each call lands in the wiki of whichever face the house wears when it runs; `lares wear` alone turns the reach.
  const bound: FoldAsk = ask;
  const faced = faceAnswered() === null ? {} : { face: faceAnswered() };
  const home = faced.face == null ? null : await faceNameOf(faced.face);
  if (faced.face != null && home === null) throw new SpiritRefusal("spirit-home-unresolved", `spirit-home-unresolved: face h${faced.face} answered the shrine, but its pet name did not read; the wake cannot name where its breath returns. Restore the face name and wake again.`, 4);
  // The session's own counter decides held (`held=true`); no record orders instances.
  const held = args.flags["held"] === true ? "held" : instance === null ? null : "fresh";
  const turn = source === "precompact" ? { to: null, starter: null, line: null } : await readTitle(args, seated, given, title, held, source, home);
  let found = turn.starter !== null ? null : turn.to ?? seated;
  const pet = turn.starter ?? turn.to?.pet ?? given;
  // NO PET WAKES WITHOUT ITS INTENT: a wake naming a pet outright (never a title's offer, never a precompact's read) reads the
  // shrine's #/intent, or seeds it from `intent=`, or refuses naming the act that seeds it; a bearing then makes or reads its stream.
  const meme = summoned?.shrineRead["meme"] as { text?: unknown; canonicalHash?: unknown; page?: unknown } | undefined;
  const whole = typeof meme?.text === "string" && !meme.page && summoned?.shrineRead["next"] == null && summoned?.shrineRead["withheld"] === undefined && summoned?.shrineRead["shape"] === undefined && turn.starter === null && (turn.to === null || turn.to.uri === summoned?.shrine.uri) ? meme.text : null;
  const snapshotSlot = (name: string) => {
    if (whole === null) return undefined;
    const block = findTopLevelAhuBlocks(whole).find((part) => part.slot === name);
    if (block === undefined) return undefined;
    const text = whole.slice(block.openStart, block.closeEnd);
    return { text, body: slotBody(text), base: String(meme?.canonicalHash ?? "") };
  };
  let heldIntent: Awaited<ReturnType<typeof readSlot>> | undefined;
  if (source !== "precompact" && turn.starter === null) {
    const held = await intentHeld(args, ctx, found, pet, intentWord, snapshotSlot(INTENT_SLOT));
    found = held.rec;
    heldIntent = held.intent;
    if (bearing !== null) {
      // A body a summons started on this stream (`LARES_SUMMONED`) reads it where the summons landed it, already opened on its aspect.
      const own = summonedStreamRef(process.env);
      const stream = own !== null && own.title === streamTitleOf(pet, bearing) ? own.address : await streamSeeded(args, pet, bearing, held.heading);
      summoned = await shrineWake({ ...args, options: { ...args.options, stream } }, summonCtx(args, ctx), pet);
    }
  }
  // THE SEAT READS FROM THE WAKE (wake.reads.the-familiar-seat): a summons or a bearing seats an ARM on its stream; no stream seats
  // THE FAMILIAR in the operator's own chat, never the model or the harness. The familiar's card renders at arc unless a hand names
  // the aperture, so it carries the shrine's #/intent and #/kulana whole with the course; a pulse card leaves the intent home.
  // A FAMILIAR'S SESSION NAMES ITS BEARING TOO (spirit-streams-hold-parity): its hook speaks the turn (`source=`) beside `bearing=`,
  // so its stream breathes as any does while the card stays the familiar's.
  const session = bearing !== null && wordOf(args.options["source"]) !== null && summonedStreamRef(process.env) === null;
  const seat: WakingSeat = summoned === null || session ? "familiar" : "arm";
  const cardRank: UnfoldRank = seat === "familiar" && !ask.named ? "arc" : ask.rank;
  if (found === null) {
    // No record and no gate: a title's offer prints the starter (it founds nothing), and a precompact hands back no shape.
    // THE SAME CARD A SEATED PET READS: the template renders for a pet with no record too, its empty states naming each next move;
    // only a wiki holding no template reads the weave alone.
    const startRead = source === "precompact" ? null : await cardOfWake(args, pet, pet, cardRank, null, summoned?.stream ?? null, seat);
    const startCard = startRead === null || startRead.absent !== undefined ? null : startRead;
    const weave: Weave | null = startCard !== null ? { rank: startCard.weave, text: startCard.text, folded: true } : source === "precompact" ? null : await weaveOf(args, bound.rank);
    const text = source === "precompact" ? "" : ([summoned !== null && startCard === null ? streamFallback(summoned.stream, startRead?.absent ?? "a precompact wake carries none") : null, turn.line, weave!.text, starterText(pet)].flatMap((l) => (l === null ? [] : [l])).join("\n\n"));
    emit(args, { ok: true, data: { pet, starter: true, ...(weave === null ? {} : weaveData(weave)), ...(startCard === null ? {} : { card: { uri: WAKING_CARD_URI, aperture: cardRank } }), ...(turn.starter !== null ? { offer: true } : {}), source, every: TRUE_UP_EVERY, chars: text.length, text }, human: () => console.log(text) });
    return 0;
  }
  const rec = found;
  openOwed();
  let key: string, owedStamps: string[];
  try {
    key = preview ? rec.id ?? spiritIdOf(rec.uri, rec.base) : await keyOf(args, "om", rec);
  } finally { owedStamps = closeOwed(); }
  const owedTestimony = owedStamps.map((line) => `This wake's own stamp waits unsealed (the card below reads whole): ${line}`);
  // THE STACK: what this spirit holds, cap by cap, and the profiles those caps sign (a seat address signs its own).
  const stack = stackOf(rec.fields);
  const data = { pet, uri: rec.uri, kind: rec.kind, profiles: profilesOf(stack), stack: stack.map((h) => ({ cap: h.cap, value: h.value, tagged: h.tagged })), base: rec.base, spiritId: key, every: rec.every, budgets: rec.budgets, source, ...faced, ...(home === null ? {} : { home }), ...(turn.to !== null ? { turnedFrom: given } : {}), ...(owedStamps.length > 0 ? { owed: owedStamps } : {}) };
  if (source === "resume") {
    const text = (`Lares spirit om · ${pet}: this instance resumes; the card reads ${digestOf(rec.base).slice(7, 19)} now, and an earlier wake may read stale: lares spirit om ${pet}`);
    emit(args, { ok: true, data: { ...data, chars: text.length, text }, human: () => console.log(text) });
    return 0;
  }
  if (source === "precompact") {
    // The card's #/kulana (where the spirit stands now), read to the outgoing instance; the carry ask stands fixed in the hook.
    const open = await readSlot(args, "om", rec, KULANA_SLOT);
    const { carry } = await latestCarry(args, "om", [key, pet], false, instance);
    const text = (open?.body ?? "").slice(0, PRECOMPACT_CARD_CHARS);
    emit(args, { ok: true, data: { ...data, inherits: carry === null ? null : carry.title.slice(-12), chars: text.length, text }, human: () => console.log(text) });
    return 0;
  }
  // The stream this wake serves, however the line named it; the shrine's own #/intent names none.
  const serves = bearing ?? (summoned !== null && SPIRIT_BEARING.test(summoned.tag.bearing) ? summoned.tag.bearing : null);
  const { carry, entries } = await latestCarry(args, "om", [key, pet], source === "compact", instance, serves);
  const parent = carry?.fields["parent"];
  const siblings = parent ? entries.filter((r) => r.fields["parent"] === parent).length : 0;
  const testimony = [...testimonyLines(rec, carry, siblings, carry === null ? entries[0] ?? null : null), ...owedTestimony];
  if (source === "compact" && carry !== null) {
    testimony.push(`This instance inherits ${carry.title} (hash ${carry.title.slice(-12)}): "${carry.text.replace(/\s+/g, " ").trim().slice(0, 120)}"`);
  }
  const lead = [
    turn.line,
    source === "fork"
      ? `You wake as a fork: another instance may still wear ${pet}, and both write the one card: additions merge, and a whole-slot clash lands both versions for hum to settle.`
      : null,
  ].flatMap((l) => (l === null ? [] : [l])).join("\n") || null;
  const [open, intent] = await Promise.all([
    snapshotSlot(KULANA_SLOT) === undefined ? readSlot(args, "om", rec, KULANA_SLOT) : Promise.resolve(snapshotSlot(KULANA_SLOT)!),
    heldIntent === undefined ? readSlot(args, "om", rec, INTENT_SLOT) : Promise.resolve(heldIntent),
  ]);
  const attention = await attentionUnfold(args, intent);
  // Each slot's digest, the view this instance woke on: a whole-slot write names its slot's as base=, so a sibling's write since reads.
  const digests: Record<string, string> = {};
  for (const s of rec.slots) {
    const field = rec.kind === "card" ? cardField(s.slot) : null;
    const read = field !== null ? { body: rec.fields[field] ?? "" } : s.slot === KULANA_SLOT ? open : s.slot === INTENT_SLOT ? intent : snapshotSlot(s.slot) ?? await readSlot(args, "om", rec, s.slot);
    if (read !== null) digests[s.slot] = slotDigest(read.body);
  }
  digests[STACK_SLOT] = slotDigest(stackBody(stack));
  // The whole stack rides one has line in the seed's own shape, past the carrier's release (the wake still parses as one carrier).
  const stackAt = testimony.length;
  testimony.push(`Slot digests (a whole-slot ah names its slot's as base=; add= needs none): ${Object.entries(digests).map(([k, v]) => `${k}=${v}`).join(" ")}`);
  const advisory = advisoryLine(rec);
  if (advisory !== null) testimony.push(advisory);
  // Every wake reads the Spirit's one stream, its pet: a summoned stream writes it as the Spirit; its bearing tells it apart.
  const stream = pet;
  const cluesRead = openCluesLine(args, pet);
  // THE WAKE READS THE SHRINE AS A FOLDED CARRIER, whole under the cap: the testimony and the doors ride past its release, so the
  // whole text parses as one canonical carrier. A hand naming its aperture reads past the cap.
  // The weave folds at the rank the wake asked, and its bytes come out of the room the card's fold may take.
  // THE CARD FIRST: where the canon template stands, one render carries the weave, identity, acts, comms, landing, floor, grant
  // and close, so the line-by-line reads below stay unread.
  // The familiar's course: the grounds its #/intent names, each read whole in the card at arc.
  const course = seat === "familiar" ? attentionTitles(intent?.body ?? "") : null;
  const streams = streamsTextOf(args, pet);
  const [cardRead, clues] = await Promise.all([
    cardOfWake(args, pet, stream, cardRank, holderEntries(stack), summoned?.stream ?? null, seat, course, streams, home),
    cluesRead,
  ]);
  const card = cardRead.absent === undefined ? cardRead : null;
  if (clues !== null) testimony.push(clues);
  // EVERY CARD LEADS: an arm's carries the stream's orders, its words and the breath it owes; the familiar's carries its seat, its
  // shrine whole and its course. It rides first, inside every hook's cut, ahead of the folded carrier.
  const leadText = [card?.text ?? (summoned === null ? null : streamFallback(summoned.stream, cardRead.absent ?? "")), lead].filter((l): l is string => l !== null).join("\n\n") || null;
  // The card speaks the cap and stack holders itself (its holders procedure); a wake with no card carries the stack as the has line.
  if (card === null) testimony.splice(stackAt, 0, `The stack (${STACK_SLOT}: \`lares spirit hum ${pet}${home === null ? "" : ` home=${home}`} fold='${STACK_SLOT}'\` lists it cap by cap): ${stackLine(pet, rec.fields)}`);
  // These fallback reads share no dependency; the card still decides whether they run.
  const [woven, work, owed]: [Weave, Awaited<ReturnType<typeof workOfWake>>, Awaited<ReturnType<typeof owedOfWake>>] = card !== null
    ? [{ rank: card.weave, text: "", folded: true }, null, null]
    : await Promise.all([weaveOf(args, bound.rank), workOfWake(args, pet, bound.rank, streams), owedOfWake(args, summoned === null ? pet : summoned.stream.at, bound.rank)]);
  const below = [work?.line, owed?.line].filter((l): l is string => typeof l === "string");
  const weave = below.length === 0 ? woven : { ...woven, text: [woven.text, ...below].join("\n\n") };
  const fixed = (leadText?.length ?? 0) + testimony.join("\n").length + weave.text.length + 600 + (faceAnswered() === null ? 0 : 240);
  const room = ask.named ? null : Math.max(0, OM_CAP_CHARS - fixed);
  // A nonempty carrier cannot fit zero room. The ordinary descent therefore reaches pulse regardless of its size;
  // ask that final rank once, preserving the original requested rank in the result. An absent card keeps the normal path.
  const fold = await foldSpirit(args, pet, bound, room, card !== null && room === 0 ? "pulse" : bound.rank);
  // The wake closes on the span it speaks at: the named span, else the aperture a hand names, else the rank the wake bound.
  // Unnamed, it echoes the grain the wake rendered: the narrowest of the shrine's fold and the weave's fold, never the rank only asked.
  // A familiar's card carries its shrine whole at its own rank, so the carrier's narrower fold never narrows the span it speaks at.
  const seatedCard = seat === "familiar" && card !== null;
  const span = spanOf(args, seatedCard ? cardRank : spanRendered(bound.rank, fold.carrier !== null ? fold.rank : null, woven.rank))!;
  const wakeText = `${(fold.carrier !== null
    ? foldedWake(pet, { ...fold, carrier: fold.carrier }, { lead: leadText, testimony, attention, weave: weave.text, home }, ask.named ? null : OM_CAP_CHARS)
    : omText(rec, { open: open?.text ?? null, testimony: [...testimony, unfoldedLine(fold, rec.uri), weave.text], attention, lead: leadText, home }))}`;
  // THE WEAVE SHOWS THE SIBLING AHS: the msgs pending and the newest ahs under the shrine (the waking stream's own left out) ride beside the wake.
  const hears = await weaveHears(args, pet, summoned === null ? null : summoned.stream.at);
  // The span line closes the wake, after the weave's hearing.
  const text = `${hears === null ? wakeText : `${wakeText}\n\n${hears.lines.join("\n")}`}\nspan: ${span}`;
  emit(args, {
    ok: true, data: { ...data, ...(summoned === null ? {} : { summons: { shrine: summoned.shrine.uri, bearing: summoned.tag.bearing, stream: summoned.stream.at, instance: summoned.tag.instance } }), ...foldData(fold), ...weaveData(weave), span, ...(card === null ? {} : { card: { uri: WAKING_CARD_URI, aperture: cardRank } }), ...(work === null ? {} : { work: { uri: work.uri, open: work.open } }), ...(owed === null ? {} : { owes: { reader: owed.reader, msgs: owed.owed } }), ...(hears === null ? {} : { hears: { stream: hears.stream, fresh: hears.fresh.length, inbox: hears.inbox.length } }), latest: carry?.title ?? null, digests, chars: text.length, cap: OM_CAP_CHARS, text },
    human: () => console.log(text),
  });
  return 0;
}

return { latestCarry, om };
}
