/** DAM: imports the spirit door, slot writes, shrine laws and source intake; holds no state. */
import { CARRIER_TYPE } from "@lararium/mesh/carrier-type";
import { normalizeMemeSource } from "@lararium/tw5/meme-normalize";
import { stampCarrier } from "@lararium/memetic-frame";
import { ALANA_DISPLAY, CAS_ROUNDS, INSTANCE_ID, MANDATE_HASH, SPIRIT_RECIPE, SpiritRefusal, crossingRefusal, crossingWrite, echoJoin, echoReceipt, echoTurned, offerHeld, offererOf, offeringDamaged, offeringOf, offeringRead, offeringWrite, secretCount, shq, shrineSource, type SpiritOffering, type SpiritRecord, type SpiritAwake, type SideWrite } from "@lararium/mesh/spirit-shrine";
import { capHolder, sealedOf, spiritOf } from "@lararium/mesh/spirit-stack";
import type { HandReading } from "@lararium/node";
import { DoorUsage, wordOf } from "../door-call.js";
import { emit } from "../../render.js";
import type { ParsedArgs } from "../../parse-args.js";
import { sourceText } from "./words.js";
const RECIPE = SPIRIT_RECIPE;
const INSTANCE = INSTANCE_ID;
type Record_ = SpiritRecord;

/** A shrine's carrier at the one address (`shrine/spirit/<pet>`): a whole carrier given, or the slot blocks wrapped in the house frame; resealed. */
export function shrineCarrier(pet: string, words: string): string {
  // The house normalize, then the block check minted over the body it follows (as `lares meme normalize` writes it).
  return stampCarrier(normalizeMemeSource(shrineSource(pet, words, CARRIER_TYPE)).text);
}


export function summons<C extends { hand: () => HandReading; now: () => Date }>(deps: {
  door: (args: ParsedArgs, label: string, verb: string, verbArgs: Record<string, unknown>) => Promise<Record<string, unknown>>;
  recordOf: (args: ParsedArgs, label: string, title: string) => Promise<{ fields: Record<string, string>; hash: string | null }>;
  resolveRecord: (args: ParsedArgs, label: string, pet: string, soft?: boolean) => Promise<Record_ | null>;
  foundedRecord: (args: ParsedArgs, ctx: C, label: string, pet: string) => Promise<Record_>;
  casFields: (args: ParsedArgs, label: string, uri: string, change: (fields: Record<string, string>) => SideWrite) => Promise<Record<string, string>>;
  joinPresence: (args: ParsedArgs, rec: Record_, instance: string, ctx: C) => Promise<SpiritAwake[]>;
  face: () => number | null;
}) {
const { door, recordOf, resolveRecord, foundedRecord, casFields, joinPresence, face } = deps;
/** The offering the spirit's shelf holds, or null where no summon offered one. */
async function offeringFor(args: ParsedArgs, label: string, pet: string): Promise<SpiritOffering | null> {
  return offeringRead(pet, (await recordOf(args, label, offeringOf(pet))).fields);
}

/** Does the hand gate read a person's hand behind this command (its /proc peer walk, never the harness mark alone)? */
function handHolds(ctx: C): boolean {
  const read = ctx.hand();
  return "admit" in read && read.admit === "hand";
}

/**
 * WHO STRINGS A CAP. Any instance: a cap names what the spirit holds and grants nothing, so a seat strings a profile's cap, the
 * familiar's included (it asks for the operator's attention; operator, 2026-11-25). The mandate's cap alone lands by the door's
 * own act, so the hash on the stack always names an offering the shelf holds.
 */
function capHolds(pet: string, cap: string): void {
  if (capHolder(cap) === "door") throw new SpiritRefusal("spirit-cap-held", `spirit-cap-held: ${cap} lands by the door's own act and never by a slot verb; nothing landed. A summon offers the mandate: \`lares spirit ah ${pet} offer=true file=<mandate>\``, 4);
}

/** The echo receipt a slot write carries (see `echoReceipt`): a damaged shelf throws its refusal; an unechoed write answers its notice. */
async function echoHolds(args: ParsedArgs, label: string, rec: Record_, instance: string | null, ctx: C): Promise<string | null> {
  const turned = echoTurned(rec.pet, rec.sideFields, instance, face(), label);
  if (turned !== null) throw turned;
  const receipt = echoReceipt(rec.pet, await offeringFor(args, label, rec.pet), rec.sideFields, instance, handHolds(ctx));
  if (receipt === null) return null;
  if ("refusal" in receipt) throw receipt.refusal;
  return receipt.notice;
}

/**
 * ʻĀLANA: A SUMMON OFFERS FIRST. The mandate (the words given, else the card's own `lane`), its sha256, the lane's memory pointer
 * (`lane=`, else the record itself) and the grant's slice (`grant=`) land on the shelf under its live hash, each offering
 * minting the next seq; no instance wakes here, and no presence moves. The words pass the strict secret-shape guard first.
 */
async function summon(args: ParsedArgs, ctx: C, pet: string): Promise<number> {
  const strayOffer = ([["slot", args.options["slot"]], ["add", args.options["add"]], ["base", args.options["base"]], ["echo", args.options["echo"]]] as const).find(([, v]) => v !== undefined);
  if (strayOffer !== undefined) throw new DoorUsage(`offer=true lands an ${ALANA_DISPLAY} alone: the mandate (file=<path|-> or text=<words>; neither offers the card's own lane), lane=<memory uri>, grant=<slice>; no --${strayOffer[0]}`);
  const file = wordOf(args.options["file"]);
  const text = typeof args.options["text"] === "string" ? args.options["text"] : null;
  if (file !== null && text !== null) throw new DoorUsage("offer=true names one mandate: file=<path|-> or text=<words>");
  // WHO OFFERS: a hand, or a seat by the instance it names; an offering carries no authority beyond a nudge, so its offerer rides it.
  const instance = wordOf(args.options["instance"]);
  if (instance !== null && !INSTANCE.test(instance)) throw new DoorUsage("instance= names a session id (letters, digits, '-' and '_')");
  const offeredBy = offererOf(handHolds(ctx), instance);
  if (offeredBy === null) throw new DoorUsage(`a seat's offer=true names its own instance, so the shelf records who offered: \`lares spirit ah ${pet} offer=true file=<mandate> instance=<id>\``);
  const rec = await foundedRecord(args, ctx, "ah", pet);
  // A SEALED LANE STAYS HOME: the bare offer's fallback copies the card's lane onto the shelf, and om hands the shelf's words
  // to every instance it wakes, so a lane the card seals never rides that fallback; the summoner names the words.
  if (file === null && text === null && sealedOf(rec.fields).has("lane")) {
    throw new SpiritRefusal("spirit-lane-sealed", `spirit-lane-sealed: ${rec.uri} seals its lane, so a bare offer=true never copies it onto the shelf; nothing landed. Name the mandate: \`lares spirit ah ${pet} offer=true file=<mandate>\` (or text=<words>)`, 4);
  }
  const words = file !== null ? await sourceText("file", file) : text ?? rec.fields["lane"] ?? "";
  if (words.trim() === "") throw new DoorUsage(`offer=true names the mandate: file=<path|-> or text=<words> (${rec.uri} holds no lane field to offer)`);
  const lane = wordOf(args.options["lane"]) ?? rec.uri;
  const grant = typeof args.options["grant"] === "string" ? args.options["grant"].trim() : "";
  const shapes = secretCount(`${words}\n${lane}\n${grant}`);
  if (shapes > 0) throw new SpiritRefusal("spirit-secret-shaped", `spirit-secret-shaped: the ${ALANA_DISPLAY} holds ${shapes} secret-shaped string(s), so nothing landed; clear them, then offer again: \`lares spirit ah ${pet} offer=true file=<scrubbed path>\``, 4);
  const uri = offeringOf(pet);
  for (let round = 0; round < CAS_ROUNDS; round++) {
    const { fields, hash } = await recordOf(args, "ah", uri);
    const held = offerHeld(pet, offeringRead(pet, fields), offeredBy);
    if (held !== null) throw held;
    const w = offeringWrite(fields, pet, words, lane, grant, offeredBy);
    const receipt = await door(args, "ah", "tiddler-put", { recipe: RECIPE, title: uri, text: w.text, fields: w.fields, ...(hash !== null ? { base: hash } : {}) });
    const decision = String(receipt["decision"] ?? "");
    if (decision === "conflict") continue;
    if (decision !== "put" && decision !== "noop") throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: the tiddler door answered ${decision || "nothing"} for ${uri}; read the shelf: \`lares get title=${shq(uri)}\``, 4);
    const wake = `lares spirit om ${pet} instance=<id>`;
    emit(args, {
      ok: true, data: { pet, uri, record: rec.uri, mandate: w.hash, seq: w.seq, lane, grant, offeredBy, decision, wake },
      human: () => console.log(`${ALANA_DISPLAY} offered: ${uri} (seq ${w.seq})\n  mandate: ${w.hash}\n  an instance wakes by: ${wake}, then echoes the hash: lares spirit ah ${pet} echo=${w.hash} instance=<id>`),
    });
    return 0;
  }
  throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: ${uri} kept moving under ${CAS_ROUNDS} reads, so no ${ALANA_DISPLAY} landed; offer again once the shelf settles`, 4);
}

/**
 * HOʻĀLA: THE INSTANCE ECHOES. An instance names the mandate's hash its om handed it; where it names the standing mandate, the echo lands
 * on the sibling record (`<session> <hash> <seq>`, the seq door-minted) and the instance joins the presence.
 */
async function echo(args: ParsedArgs, ctx: C, pet: string, hash: string): Promise<number> {
  const instance = wordOf(args.options["instance"]);
  if (instance === null || !INSTANCE.test(instance)) throw new DoorUsage(`echo= rides beside instance=<id>: the instance that echoes names itself (\`lares spirit ah ${pet} echo=<hash> instance=<id>\`)`);
  if (!MANDATE_HASH.test(hash)) throw new DoorUsage(`echo= names the mandate's hash as om handed it (64 hex): \`lares spirit om ${pet} instance=${instance}\``);
  const strayEcho = ([["slot", args.options["slot"]], ["add", args.options["add"]], ["text", args.options["text"]], ["file", args.options["file"]], ["base", args.options["base"]]] as const).find(([, v]) => v !== undefined);
  if (strayEcho !== undefined) throw new DoorUsage(`echo= lands alone; no --${strayEcho[0]}`);
  const rec = await foundedRecord(args, ctx, "ah", pet);
  // An instance re-echoes under the face it woke under alone: an echo under a turned mount would re-home it.
  const turned = echoTurned(pet, rec.sideFields, instance, face(), "ah");
  if (turned !== null) throw turned;
  const offering = await offeringFor(args, "ah", pet);
  if (offering === null) throw new SpiritRefusal("spirit-unoffered", `spirit-unoffered: no ${ALANA_DISPLAY} stands on ${offeringOf(pet)}, so the echo answers no mandate; nothing landed. A summon offers first: \`lares spirit ah ${pet} offer=true file=<mandate>\``, 4);
  if (offering.damaged) throw offeringDamaged(pet, offering);
  if (hash !== offering.hash) {
    throw new SpiritRefusal("spirit-echo-mismatch", `spirit-echo-mismatch: the echo ${hash.slice(0, 12)} names no mandate standing on ${offering.uri} (seq ${offering.seq} reads ${offering.hash.slice(0, 12)}); nothing landed. Read the mandate again: \`lares spirit om ${pet} instance=${instance}\``, 4);
  }
  let seq = 0;
  await casFields(args, "ah", rec.side, (fields) => { const joined = echoJoin(fields, pet, instance, hash, face()); seq = joined.seq; return joined.write; });
  await joinPresence(args, rec, instance, ctx);
  emit(args, {
    ok: true, data: { pet, uri: rec.uri, instance: `${pet}:${instance}`, echo: hash, seq, offering: offering.uri, offerSeq: offering.seq, face: face() },
    human: () => console.log(`echoed: ${pet}:${instance} answers the ${ALANA_DISPLAY} (seq ${offering.seq}, mandate ${hash.slice(0, 12)}); its slot writes land`),
  });
  return 0;
}

/**
 * THE CROSSING RUNS PER INSTANCE, AND STAYS ADVISORY. Only the PreCompact hook marks it (`om source=precompact instance=<id>`), and
 * between that mark and the same instance's next wake (the one event that lifts it) a write naming that instance (`instance=`) refuses; a sibling,
 * or a write naming no instance, writes freely. It guards an instance from writing over its own folding, never a card from its siblings.
 */
function crossingHolds(rec: Record_, instance: string | null): void {
  if (instance === null) return;
  if (!INSTANCE.test(instance)) throw new DoorUsage("instance= names a session id (letters, digits, '-' and '_')");
  const refused = crossingRefusal(rec, instance);
  if (refused !== null) throw refused;
}

/** Mark (or clear) the crossing one instance holds on the sibling record, keeping each mark a sibling holds; CAS, re-read past a conflict. */
async function markCrossing(args: ParsedArgs, rec: Record_, instance: string, ctx: C, mark: boolean): Promise<void> {
  const now = ctx.now();
  await casFields(args, "om", rec.side, (fields) => crossingWrite(fields, instance, now, mark));
}

// ── the starter shrine ─────────────────────────────────────────────────────────────────────────────────────────────

async function newShrine(args: ParsedArgs, pet: string): Promise<number> {
  const file = wordOf(args.options["file"]);
  const text = typeof args.options["text"] === "string" ? args.options["text"] : null;
  if (Number(file !== null) + Number(text !== null) !== 1 || args.options["slot"] !== undefined || args.options["add"] !== undefined) {
    throw new DoorUsage(`new=true lands a whole shrine from one source: file=<path|-> or text=<words> (no slot=, no add=); \`lares spirit om ${pet}\` prints the skeleton`);
  }
  const standing = await resolveRecord(args, "ah", pet, true);
  if (standing !== null) {
    throw new SpiritRefusal("spirit-exists", `spirit-exists: a record already answers "${pet}" at ${standing.uri}, so new=true lands nothing; true its slots instead: \`lares spirit ah ${pet} slot='#/<name>' file=<path>\``, 4);
  }
  // NO SHRINE LANDS OVER ANOTHER RECORD: a plain record at the one address that names another pet (or none) answers no spirit,
  // and a meme put there would bury it.
  const one = spiritOf(pet);
  const at = (await recordOf(args, "ah", one)).fields;
  if (Object.keys(at).length > 0) {
    throw new SpiritRefusal("spirit-exists", `spirit-exists: a record already stands at ${one}${at["pet"] ? `, naming the pet "${at["pet"]}"` : ", naming no pet"}, so new=true lands nothing over it. Read it: \`lares get title=${shq(one)}\`, then rename it away (\`lares rename title=${shq(one)} to=<new title>\`) or choose another pet name`, 4);
  }
  const words = file !== null ? await sourceText("file", file) : text!;
  const shapes = secretCount(words);
  if (shapes > 0) throw new SpiritRefusal("spirit-secret-shaped", `spirit-secret-shaped: the shrine holds ${shapes} secret-shaped string(s), so nothing landed; clear them, then land it again: \`lares spirit ah ${pet} new=true file=<scrubbed path>\``, 4);
  const carrier = shrineCarrier(pet, words);
  const uri = spiritOf(pet);
  // A WHOLE SHRINE RIDES AS THE ROOT'S TEXT: the put lands the family through the three-way gate, only where none stands.
  const receipt = await door(args, "ah", "tiddler-put", { recipe: RECIPE, title: uri, text: carrier, create: true });
  const decision = String(receipt["decision"] ?? "");
  if (decision !== "put" && decision !== "noop") {
    const warnings = Array.isArray(receipt["warnings"]) ? (receipt["warnings"] as string[]) : [];
    throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: the tiddler door answered ${decision || "nothing"} for ${uri}${warnings[0] ? ` (${warnings[0]})` : ""}; read the shrine you sent against the skeleton (\`lares spirit om ${pet}\`) and land it again`, 4);
  }
  emit(args, { ok: true, data: { pet, uri, created: true, ...receipt }, human: () => console.log(`landed the shrine: ${uri}\n  wake it: lares spirit om ${pet}`) });
  return 0;
}


return { offeringFor, handHolds, capHolds, echoHolds, summon, echo, crossingHolds, markCrossing, newShrine };
}
