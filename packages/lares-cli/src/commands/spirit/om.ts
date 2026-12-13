/** DAM: imports wake, shrine and door laws and injected spirit helpers; holds no state. */

import { pinLine } from "@lararium/mesh/spirit-summons";
import { type HandReading } from "@lararium/node";

import { foldAsk, spanOf, foldSpirit, foldData, unfoldedLine, weaveOf, weaveData, cardOfWake, holderEntries, CARD_RESERVE_CHARS, STARTER_RESERVE_CHARS, spanRendered, heardOfWake, workOfWake, foldedWake, type FoldAsk, type Weave } from "./wake.js";
import { slots } from "./slots.js";
import { door, faceAnswered, openOwed, closeOwed } from "./door.js";
import { summons } from "./summon.js";



import { INSTANCE_ID, LINEAGE_FIELDS, PRECOMPACT_CARD_CHARS, SLUG_CHARS, SPIRIT_RECIPE, SPIRIT_SOURCES, SpiritRefusal, TRUE_UP_EVERY, OM_CAP_CHARS, advisoryLine, attentionLines, attentionTitles, carryFilter, carryInstanceOf, carryTiddlers, digestOf, leaseClaim, namesTitleIn, omText, presenceJoin, presenceLine, presenceRead, presenceSeenLine, rawSlug, shq, slotDigest, starterText, testimonyLines, titleSlug, cardField, echoStands, mandateLines, type SpiritAwake, type SpiritCarry, type SpiritRecord, type SpiritTiddler, type SpiritSource } from "@lararium/mesh/spirit-shrine";

import { STACK_SLOT, profilesOf, spiritOf, stackBody, stackLine, stackOf } from "@lararium/mesh/spirit-stack";
import { WAKING_CARD_URI, faceBound } from "@lararium/mesh/spirit-unfold";

import { type HeardEntry } from "@lararium/tw5/stream-hearing";



import { shrineWake, type SummonCtx } from "../spirit-summon.js";
import { emit } from "../../render.js";


import { DoorUsage, wordOf } from "../door-call.js";
import { seatOf } from "../../wake-reads.js";

import type { ParsedArgs } from "../../parse-args.js";

const RECIPE = SPIRIT_RECIPE;
const INSTANCE = INSTANCE_ID;
const SOURCES = SPIRIT_SOURCES;
type Source = SpiritSource;
type Record_ = SpiritRecord;
type Carry = SpiritCarry;
type Entry = SpiritTiddler;
type Awake = SpiritAwake;
type Hearing = { readonly stream: string; readonly fresh: readonly HeardEntry[]; readonly inbox: ReadonlyArray<{ readonly title: string; readonly from: string; readonly note: string }>; readonly reached: string | null; readonly order: readonly string[]; readonly lines: readonly string[] };
export function omOf<C extends { hand: () => HandReading; now: () => Date }>(deps: {
  fieldsOf: (args: ParsedArgs, label: string, title: string) => Promise<Record<string, string>>;
  petOf: (args: ParsedArgs, verb: string) => string;
  resolveRecord: (args: ParsedArgs, label: string, pet: string, soft?: boolean) => Promise<Record_ | null>;
  foundedRecord: (args: ParsedArgs, ctx: C, label: string, pet: string) => Promise<Record_>;
  summonCtx: (args: ParsedArgs, ctx: C) => SummonCtx;
  openCluesLine: (args: ParsedArgs, stream: string) => Promise<string | null>;
  weaveHears: (args: ParsedArgs, rec: Record_, pet: string, instance: string | null) => Promise<Hearing | null>;
  weaveMove: (args: ParsedArgs, label: string, rec: Record_, instance: string, title: string, order: readonly string[]) => Promise<void>;
} & Pick<ReturnType<typeof slots>, "casFields" | "readSlot" | "keyOf"> & Pick<ReturnType<typeof summons<C>>, "offeringFor" | "markCrossing">) {
const { fieldsOf, petOf, resolveRecord, foundedRecord, summonCtx, openCluesLine, weaveHears, weaveMove, casFields, readSlot, keyOf, offeringFor, markCrossing } = deps;
/** Every carry under a spirit's keys with its lineage, newest first (one filter read); the carry named reads the instance's own last one where an instance asks, and its words where asked. */
async function latestCarry(args: ParsedArgs, label: string, keys: readonly string[], words = false, instance: string | null = null): Promise<{ carry: Carry | null; entries: Entry[] }> {
  const listed = await door(args, label, "wiki-filter", { recipe: RECIPE, filter: carryFilter(keys), fields: [...LINEAGE_FIELDS] });
  const { top, tiddlers: entries } = carryTiddlers(keys, listed, instance);
  if (top === undefined) return { carry: null, entries };
  const text = words ? (await fieldsOf(args, label, top.title))["text"] ?? "" : "";
  return { carry: { title: top.title, fields: top.fields, text }, entries };
}

/** The titles a record's #/attention names, unfolded with their descriptions in one filter read. */
async function attentionUnfold(args: ParsedArgs, rec: Record_): Promise<string | null> {
  const slot = await readSlot(args, "om", rec, "#/attention");
  if (slot === null) return null;
  const titles = attentionTitles(slot.body);
  if (titles.length === 0) return null;
  const out = await door(args, "om", "wiki-filter", { recipe: RECIPE, filter: titles.map((t) => `[[${t}]]`).join(" "), fields: ["title", "description"] });
  return attentionLines(titles, out);
}

/**
 * A waking instance joins the card's presence on its sibling record (CAS, re-read past a conflict): it refreshes its own entry, drops
 * and keeps at most `PRESENCE_CAP`. Presence refreshes at every write the instance names (a wake, ah, hum): the stamp annotates; the minted seq orders siblings
 * and no age drops one. Answers who stands awake, this instance first.
 */
async function joinPresence(args: ParsedArgs, rec: Record_, instance: string, ctx: C): Promise<Awake[]> {
  const now = ctx.now();
  let awake: Awake[] = [];
  await casFields(args, "om", rec.side, (fields) => {
    const joined = presenceJoin(fields, rec.pet, instance, now);
    awake = joined.awake;
    return joined.write;
  });
  return awake;
}

/**
 * Stamp the card's wake epoch for an instance (an ordering stamp, never a fence): the instance that holds it keeps its epoch; another instance raises it. The claim reads and writes
 * under the record's live hash, so two instances claiming at once never both take one epoch: the later one reads again and raises.
 */
async function claimLease(args: ParsedArgs, rec: Record_, instance: string, ctx: C): Promise<number> {
  let epoch = 0;
  await casFields(args, "om", rec.side, (fields) => {
    const claim = leaseClaim(fields, instance, ctx.now());
    epoch = claim.epoch;
    return claim.write;
  });
  return epoch;
}

/** Does a record name this title as its own: its `aliases` field, or a recognition line in its #/entry (`named by`, `renames`, `alias`)? */
async function namesTitle(args: ParsedArgs, rec: Record_, title: string): Promise<boolean> {
  if (namesTitleIn(rec.fields, "", title)) return true;
  const entry = await readSlot(args, "om", rec, "#/entry");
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
async function readTitle(args: ParsedArgs, rec: Record_ | null, pet: string, title: string | null, instance: "held" | "fresh" | null, source: Source): Promise<{ to: Record_ | null; starter: string | null; line: string | null }> {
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
    return { to: null, starter: null, line: `This session's title "${named}" names ${other.uri}, whose record stands; a title only proposes, so this wake stays ${pet}. To wear ${slug} under this title, ${slug}'s own act records the alias: lares spirit ah ${slug} slot='#/entry' add=${shq(`''renames:'' -> ${named}`)}` };
  }
  return { to: null, starter: null, line: rec === null ? null : `This session's title reads "${named}"; the seated familiar reads "${pet}". A rename renames, never retargets: this instance stays ${pet}. To keep the title as an alias, record it: lares spirit ah ${pet} slot='#/entry' add=${shq(`''renames:'' ${pet} -> ${named}`)}` };
}

async function om(args: ParsedArgs, ctx: C): Promise<number> {
  const given = petOf(args, "om");
  const ask = foldAsk(args, "measure");
  const sourceWord = wordOf(args.options["source"]) ?? "startup";
  if (!(SOURCES as readonly string[]).includes(sourceWord)) throw new DoorUsage(`source= names one of ${SOURCES.join(", ")}; got "${sourceWord}"`);
  const source = sourceWord as Source;
  const named = wordOf(args.options["instance"]);
  if (named !== null && !INSTANCE.test(named)) throw new DoorUsage("instance= names a session id (letters, digits, '-' and '_')");
  // A SUMMONED STREAM WAKES UNDER A PINNED SHRINE (`shrine=<uri>@<hash> bearing=<ha.ka.ba>`): the pin holds first (`shrine-moved`
  // stops the wake), then the stream's own `summoned` entry names the launch, and their unfold leads the wake. Its session key
  // derives from the pet and the bearing, where the line names no `instance=`.
  const summoned = await shrineWake(args, summonCtx(args, ctx), given);
  const instance = named ?? summoned?.tag.instance ?? null;
  const title = typeof args.options["title"] === "string" ? args.options["title"] : null;
  const seated = await resolveRecord(args, "om", given, true);
  // THE WAKE BINDS TO THE FACE THAT ANSWERED IT: the fold and every command om hands back name it (`face=N`), so after the
  // operator turns the mount this instance's next call still lands under the face it woke under (plan/companion-context #/4).
  const bind = (text: string): string => faceBound(text, faceAnswered());
  const bound: FoldAsk = { ...ask, face: ask.face ?? (faceAnswered() === null ? null : String(faceAnswered())) };
  const faced = faceAnswered() === null ? {} : { face: faceAnswered() };
  // The session's own counter decides held (`held=true`); the card's lease orders instances and decides nothing here.
  const held = args.flags["held"] === true ? "held" : instance === null ? null : "fresh";
  const turn = source === "precompact" ? { to: null, starter: null, line: null } : await readTitle(args, seated, given, title, held, source);
  const found = turn.starter !== null ? null : turn.to ?? seated;
  const pet = turn.starter ?? turn.to?.pet ?? given;
  if (found === null) {
    // A first wake: no record yet. The instance reads the skeleton and lands its own shrine; a precompact hands back no shape.
    // THE FIRST BREATH WRITES THE RECORD: a wake naming a pet outright (never a title's offer) founds the starter shrine, so the next ah and
    // hum answer from this wake. A title's offer stays an offer until an ah lands: a title that came by itself founds nothing.
    const foundedNow = source !== "precompact" && turn.starter === null;
    if (foundedNow) await foundedRecord(args, ctx, "om", pet);
    // THE SAME CARD A SEATED PET READS: the template renders for a pet with no record too, its empty states naming each next move;
    // only a wiki holding no template reads the weave alone.
    const startCard = source === "precompact" ? null : await cardOfWake(args, pet, pet, bound.rank, bound.face, ask.named ? null : OM_CAP_CHARS - CARD_RESERVE_CHARS - STARTER_RESERVE_CHARS);
    const weave: Weave | null = startCard !== null ? { rank: startCard.weave, text: startCard.text, folded: true } : source === "precompact" ? null : await weaveOf(args, bound.rank, bound.face);
    const foundedLine = foundedNow ? `Lares spirit om · ${pet}: this wake founded the starter shrine at ${spiritOf(pet)}; its slots hold their prompts, and \`lares spirit ah ${pet} slot=<slot> text=<words>\` answers each.` : null;
    const text = source === "precompact" ? "" : bind([summoned?.lead ?? null, turn.line, weave!.text, foundedLine, starterText(pet)].flatMap((l) => (l === null ? [] : [l])).join("\n\n"));
    emit(args, { ok: true, data: { pet, starter: true, ...(foundedNow ? { founded: true } : {}), ...(weave === null ? {} : weaveData(weave)), ...(startCard === null ? {} : { card: { uri: WAKING_CARD_URI, aperture: bound.rank } }), ...(turn.starter !== null ? { offer: true } : {}), source, every: TRUE_UP_EVERY, carryShape: null, chars: text.length, text }, human: () => console.log(text) });
    return 0;
  }
  const rec = found;
  openOwed();
  let key: string, epoch: number | null, awake: ReturnType<typeof presenceRead>, owedStamps: string[];
  try {
    key = await keyOf(args, "om", rec);
    epoch = instance !== null ? await claimLease(args, rec, instance, ctx) : rec.lease?.epoch ?? null;
    awake = instance !== null ? await joinPresence(args, rec, instance, ctx) : presenceRead(rec.sideFields);
  } finally { owedStamps = closeOwed(); }
  const owedTestimony = owedStamps.map((line) => `This wake's own stamp waits unsealed (the card below reads whole): ${line}`);
  const leaseLine = epoch === null ? null : `Lares spirit wake epoch ${epoch}: an ordering stamp; no write needs it, and no instance locks another out.`;
  const presence = instance !== null ? presenceLine(pet, awake) : presenceSeenLine(pet, awake);
  // THE STACK: what this spirit holds, cap by cap, and the profiles those caps sign (a seat address signs its own).
  const stack = stackOf(rec.fields);
  const data = { pet, uri: rec.uri, kind: rec.kind, profiles: profilesOf(stack), stack: stack.map((h) => ({ cap: h.cap, value: h.value, tagged: h.tagged })), base: rec.base, spiritId: key, epoch, every: rec.every, budgets: rec.budgets, source, ...faced, ...(turn.to !== null ? { turnedFrom: given } : {}), ...(owedStamps.length > 0 ? { owed: owedStamps } : {}) };
  // A resumed instance ends its own crossing too: it never reaches the wake's clear below, and no timer lifts a mark.
  if (source === "resume" && rec.crossing !== null && instance !== null) await markCrossing(args, rec, instance, ctx, false);
  if (source === "resume") {
    const text = bind(`Lares spirit om · ${pet}: this instance resumes; the card reads ${digestOf(rec.base).slice(7, 19)} now${epoch !== null ? ` (wake epoch ${epoch})` : ""}, and an earlier wake may read stale: lares spirit om ${pet}`);
    emit(args, { ok: true, data: { ...data, chars: text.length, text }, human: () => console.log(text) });
    return 0;
  }
  if (source === "precompact") {
    // The crossing: the card's #/open and #/kulana, read to the outgoing instance, and the mark that holds slot writes until an instance wakes.
    if (instance !== null) await markCrossing(args, rec, instance, ctx, true);
    const shape = await readSlot(args, "om", rec, "#/carry-shape");
    const open = await readSlot(args, "om", rec, "#/open");
    const kulana = await readSlot(args, "om", rec, "#/kulana");
    const { carry } = await latestCarry(args, "om", [key, pet], false, instance);
    const text = [open?.body, kulana?.body].filter(Boolean).join("\n\n").slice(0, PRECOMPACT_CARD_CHARS);
    emit(args, { ok: true, data: { ...data, carryShape: shape?.body ?? null, inherits: carry === null ? null : carry.title.slice(-12), chars: text.length, text }, human: () => console.log(text) });
    return 0;
  }
  // A waking instance ends its own crossing: the compaction it marked has turned; a sibling's mark stands.
  if (rec.crossing !== null && instance !== null) await markCrossing(args, rec, instance, ctx, false);
  const { carry, entries } = await latestCarry(args, "om", [key, pet], source === "compact", instance);
  const parent = carry?.fields["parent"];
  const siblings = parent ? entries.filter((r) => r.fields["parent"] === parent).length : 0;
  // Each live sibling's chain: its own last carry.
  const chains = awake.filter((a) => a.instance !== instance).flatMap((a) => {
    const tip = entries.find((r) => carryInstanceOf(r.fields) === a.instance);
    return tip === undefined ? [] : [`${pet}:${a.instance.slice(0, 8)}'s chain: ${tip.title} (depth ${tip.fields["depth"] ?? "?"})`];
  });
  const testimony = [...(presence === null ? [] : [presence]), ...testimonyLines(rec, carry, siblings), ...chains, ...(leaseLine === null ? [] : [leaseLine]), ...owedTestimony];
  if (source === "compact" && carry !== null) {
    testimony.push(`This instance inherits ${carry.title} (hash ${carry.title.slice(-12)}): "${carry.text.replace(/\s+/g, " ").trim().slice(0, 120)}"`);
  }
  const lead = [
    turn.line,
    source === "fork"
      ? `You wake as a fork: another instance may still wear ${pet}, and both write the one card${epoch !== null ? ` (wake epoch ${epoch})` : ""}: additions merge, and a whole-slot clash lands both versions for hum to settle.`
      : null,
  ].flatMap((l) => (l === null ? [] : [l])).join("\n") || null;
  // HOʻĀLA: where a hand offered, the wake hands the mandate and its hash ahead of the carrier, and the echo it asks. A wake under
  // a pinned shrine skips it: the pin already names the intent and its hash, so an offering line would only repeat it.
  const offering = summoned !== null ? null : await offeringFor(args, "om", pet);
  const echoed = offering !== null && !offering.damaged && instance !== null && echoStands(rec.sideFields, instance, offering.hash);
  const unechoedLine = offering === null || offering.damaged || echoed || instance === null ? null : `unechoed: ${pet}:${instance} has not read mandate ${offering.hash}`;
  const mandate = offering === null ? null : [mandateLines(pet, offering, instance, echoed), unechoedLine].filter((l): l is string => l !== null).join("\n");
  const worn = faceAnswered() === null ? null : `worn: h${faceAnswered()} · every command below names face=${faceAnswered()}, so a turn of the mount leaves this instance under the face it woke under`;
  const leadText = [worn, summoned?.lead ?? null, mandate, lead].filter((l): l is string => l !== null).join("\n\n") || null;
  const open = await readSlot(args, "om", rec, "#/open");
  const attention = await attentionUnfold(args, rec);
  // Each slot's digest, the view this instance woke on: a whole-slot write names its slot's as base=, so a sibling's write since reads.
  const digests: Record<string, string> = {};
  for (const s of rec.slots) {
    const field = rec.kind === "card" ? cardField(s.slot) : null;
    const read = field !== null ? { body: rec.fields[field] ?? "" } : s.slot === "#/open" ? open : await readSlot(args, "om", rec, s.slot);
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
  const clues = await openCluesLine(args, pet);
  if (clues !== null) testimony.push(clues);
  // THE WAKE READS THE SHRINE AS A FOLDED CARRIER, whole under the cap: the testimony and the doors ride past its release, so the
  // whole text parses as one canonical carrier. A hand naming its aperture reads past the cap.
  // The face each handed command carries rides inside the room the cap leaves.
  // The weave folds at the rank the wake asked, and its bytes come out of the room the card's fold may take.
  // THE CARD FIRST: where the canon template stands, one render carries the weave, identity, acts, comms, landing, floor, grant
  // and close, so the line-by-line reads below stay unread.
  const card = await cardOfWake(args, pet, stream, bound.rank, bound.face, ask.named ? null : OM_CAP_CHARS - CARD_RESERVE_CHARS, holderEntries(stack));
  // The card speaks the cap and stack holders itself (its holders procedure); a wake with no card carries the stack as the has line.
  if (card === null) testimony.splice(stackAt, 0, `The stack (${STACK_SLOT}: \`lares spirit hum ${pet} fold='${STACK_SLOT}'\` lists it cap by cap): ${stackLine(pet, rec.fields)}`);
  const woven: Weave = card !== null ? { rank: card.weave, text: card.text, folded: true } : await weaveOf(args, bound.rank, bound.face);
  // The work's open acts ride beneath the weave: the weave tells how streams move, the work names what they carry.
  const work = card !== null ? null : await workOfWake(args, pet, bound.rank);
  // And the stream's unread partner beats, its comms via TiddlyWiki: what the cloth said since the Spirit last heard.
  // The cursor keys on the pet alone (hearing's per-spirit cursor, the msg door's `heard=<pet>`), never a counter.
  const heard = card !== null ? null : await heardOfWake(args, pet, seatOf(stream), bound.rank);
  const below = [work?.line, heard?.line].filter((l): l is string => typeof l === "string");
  const weave = below.length === 0 ? woven : { ...woven, text: [woven.text, ...below].join("\n\n") };
  const fixed = (leadText?.length ?? 0) + testimony.join("\n").length + weave.text.length + 600 + (faceAnswered() === null ? 0 : 240);
  const fold = await foldSpirit(args, pet, bound, ask.named ? null : Math.max(0, OM_CAP_CHARS - fixed));
  // The wake closes on the span it speaks at: the named span, else the aperture a hand names, else the rank the wake bound.
  // Unnamed, it echoes the grain the wake rendered: the narrowest of the shrine's fold and the weave's fold, never the rank only asked.
  const span = spanOf(args, spanRendered(bound.rank, fold.carrier !== null ? fold.rank : null, woven.rank))!;
  const wakeText = `${bind(fold.carrier !== null
    ? foldedWake(pet, { ...fold, carrier: fold.carrier }, { lead: leadText, testimony, attention, weave: weave.text }, ask.named ? null : OM_CAP_CHARS)
    : omText(rec, { open: open?.text ?? null, testimony: [...testimony, unfoldedLine(fold, rec.uri), weave.text], attention, lead: leadText }))}`;
  // THE WEAVE SHOWS WHAT IS NEW: the msgs pending and the sibling beats since this instance's cursor ride beside the wake, and the
  // cursor moves to the stream's head, since a wake that showed them has heard them.
  const hears = await weaveHears(args, rec, pet, instance);
  if (hears !== null && instance !== null && hears.reached !== null) await weaveMove(args, "om", rec, instance, hears.reached, hears.order);
  // The span line closes the wake, after the weave's hearing.
  const text = `${hears === null ? wakeText : `${wakeText}\n\n${hears.lines.join("\n")}`}\nspan: ${span}`;
  const offered = offering === null ? {} : { mandate: { uri: offering.uri, hash: offering.hash, seq: offering.seq, lane: offering.lane, grant: offering.grant, offeredBy: offering.offeredBy, damaged: offering.damaged, echoed } };
  emit(args, {
    ok: true, data: { ...data, ...offered, ...(summoned === null ? {} : { summons: { shrine: pinLine(summoned.shrine), bearing: summoned.tag.bearing, address: summoned.launch?.address ?? null, offerer: summoned.launch?.offerer ?? null, launch: summoned.launch?.params ?? null } }), ...foldData(fold), ...weaveData(weave), span, ...(card === null ? {} : { card: { uri: WAKING_CARD_URI, aperture: bound.rank } }), ...(work === null ? {} : { work: { uri: work.uri, open: work.open } }), ...(heard === null ? {} : { heard: { stream: heard.stream, unread: heard.unread } }), ...(hears === null ? {} : { hears: { stream: hears.stream, fresh: hears.fresh.length, inbox: hears.inbox.length } }), latest: carry?.title ?? null, digests, chars: text.length, cap: OM_CAP_CHARS, text },
    human: () => console.log(text),
  });
  return 0;
}

return { latestCarry, joinPresence, om };
}
