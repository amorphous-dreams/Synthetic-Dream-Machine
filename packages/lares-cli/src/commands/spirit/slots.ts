/** DAM: imports the spirit shrine and stack laws and injected door reads; holds no state. */
import { CAS_ROUNDS, SPIRIT_RECIPE, SpiritRefusal, bytesOf, cardField, guardWords, shq, slotBody, slotDigest, slotMissing, slotWriteBody, spiritIdOf, writerField, type SideWrite, type SlotWrite, type SpiritRecord } from "@lararium/mesh/spirit-shrine";
import { STACK_SLOT, spiritOf, stackBody, stackOf, stackWrite } from "@lararium/mesh/spirit-stack";
import type { ParsedArgs } from "../../parse-args.js";
import { wakeStreamOf } from "@lararium/mesh/spirit-summons";
import { summonedStream, summonedWake } from "../../summoned-stream.js";

type Record_ = SpiritRecord;
const RECIPE = SPIRIT_RECIPE;
type Door = (args: ParsedArgs, label: string, verb: string, verbArgs: Record<string, unknown>) => Promise<Record<string, unknown>>;
type RecordRead = (args: ParsedArgs, label: string, title: string, recipe?: string) => Promise<{ fields: Record<string, string>; hash: string | null }>;

/**
 * Read the stream from this body's wake; never infer ownership from the pet alone. THE WAKE READS WHERE IT RESTS
 * (ah.finds.its-stream): the launch names the recipe that holds it (`LARES_SUMMONED=<pet>@<recipe>:<wake>`, a forge wake
 * `forge:`), and the read goes there alone; a bare wake title reads relative, under the shrine's own recipe.
 */
export async function streamFromWake(recordOf: RecordRead, args: ParsedArgs, pet: string, env: Readonly<Record<string, string | undefined>>): Promise<string> {
  const wake = summonedWake(env);
  if (wake === null || summonedStream(env) !== pet) throw new SpiritRefusal("spirit-stream-unidentified", "spirit-stream-unidentified: this write needs the matching summoned wake", 2);
  const { fields } = await recordOf(args, "ah", wake.title, wake.recipe ?? RECIPE);
  // THE WAKE SPEAKS ITS STREAM (wake.speaks.the-nouns): its `stream` names the tiddler the body writes; an `#/intent` wake writes
  // the stream its act names (the slot holds no words of a body's own). An older wake names its bearing alone.
  const named = fields["to"] === pet ? wakeStreamOf(fields) : null;
  const stream = named === null ? (fields["bearing"] ?? "") : named.name === "#/intent" ? (fields["act"] ?? "") : named.name;
  if (fields["to"] !== pet || !/^[a-z0-9][a-z0-9._-]*$/.test(stream)) throw new SpiritRefusal("spirit-stream-unidentified", "spirit-stream-unidentified: the wake does not name this pet and a stream of its shrine", 2);
  return stream;
}

/** Append plain words to the tiddler belonging to the explicitly named stream. */
export async function appendToStream(door: Door, args: ParsedArgs, shrine: string, stream: string, words: string): Promise<Record<string, unknown>> {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(stream)) throw new Error("stream must name one title segment");
  if (!words.trim()) throw new Error("a stream append takes non-empty words");
  const title = `${shrine}/${stream}`;
  const receipt = await door(args, "ah", "tiddler-put", { recipe: RECIPE, title, append: words, create: true });
  if (!["put", "noop"].includes(String(receipt["decision"] ?? ""))) {
    throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: the tiddler door refused the stream append to ${title}`, 4);
  }
  return receipt;
}

export function slots(door: Door, recordOf: RecordRead) {
const fieldsOf = async (args: ParsedArgs, label: string, title: string): Promise<Record<string, string>> => (await recordOf(args, label, title)).fields;
/**
 * A COMPARE-AND-SWAP ON THE RECORD'S FIELDS. Each round reads the fields and their live hash, asks `change` what to write over
 * them (null writes nothing), and puts under that hash as its base; a record that moved meanwhile answers `conflict`, and the
 * round reads again, bounded. Answers the fields the write landed over.
 */
async function casFields(args: ParsedArgs, label: string, uri: string, change: (fields: Record<string, string>) => SideWrite): Promise<Record<string, string>> {
  for (let round = 0; round < CAS_ROUNDS; round++) {
    const { fields, hash } = await recordOf(args, label, uri);
    const wants = change(fields);
    if (wants === null) return fields;
    const receipt = await door(args, label, "tiddler-put", {
      recipe: RECIPE, title: uri, ...(hash !== null ? { base: hash } : {}),
      ...(wants.patch && Object.keys(wants.patch).length > 0 ? { fields: wants.patch } : {}), ...(wants.unset && wants.unset.length > 0 ? { unset: [...wants.unset] } : {}),
    });
    const decision = String(receipt["decision"] ?? "");
    if (decision === "put" || decision === "noop") return fields;
    if (decision !== "conflict") throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: the tiddler door answered ${decision || "nothing"} for ${uri}'s fields; read it: \`lares get title=${shq(uri)} aperture=measure\``, 4);
  }
  throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: ${uri} kept moving under ${CAS_ROUNDS} reads, so its fields took nothing; run the act again once the record settles`, 4);
}

/** Patch the record's own fields (and unset some), under its live hash. */
async function writeFields(args: ParsedArgs, label: string, rec: Record_, patch: Record<string, string>, unset: readonly string[] = []): Promise<void> {
  await casFields(args, label, rec.uri, () => ({ patch, unset }));
}

/** Patch the card's sibling record (presence, epoch, crossing, distill mark, last writers), under its live hash; never the card. */
async function writeSide(args: ParsedArgs, label: string, rec: Record_, patch: Record<string, string>, unset: readonly string[] = []): Promise<void> {
  await casFields(args, label, rec.side, () => ({ patch, unset }));
}

/** The record's stable key: its `spirit-id`, minted once from its address and the base it first answered. */
async function keyOf(args: ParsedArgs, label: string, rec: Record_): Promise<string> {
  if (rec.id !== null) return rec.id;
  const id = spiritIdOf(rec.uri, rec.base);
  if (rec.uri === spiritOf(rec.pet) || rec.kind === "card") await writeFields(args, label, rec, { "spirit-id": id });
  return id;
}

/** One slot read: its framed text, its body, and the partial base that patches it. */
async function readSlot(args: ParsedArgs, label: string, rec: Record_, slot: string): Promise<{ text: string; body: string; base: string } | null> {
  if (slot === STACK_SLOT) {
    // THE STACK READS AS A SLOT: one cap per line off the record's live tags and fields, under the record hash a stack write names.
    const { fields, hash } = await recordOf(args, label, rec.uri);
    const body = stackBody(stackOf(fields));
    return { text: body, body, base: hash ?? "" };
  }
  if (rec.kind === "card") {
    // A card's slot reads its field, live, with the record hash a field write names; a field not yet standing reads empty.
    const field = cardField(slot);
    if (field === null) return null;
    const { fields, hash } = await recordOf(args, label, rec.uri);
    const body = fields[field] ?? "";
    return { text: body, body, base: hash ?? "" };
  }
  if (!rec.slots.some((s) => s.slot === slot)) return null;
  const out = await door(args, label, "tiddler-get", { recipe: RECIPE, title: rec.uri, meme: true, slot });
  const meme = out["meme"] as { slotText?: string; canonicalHash?: string } | undefined;
  if (typeof meme?.slotText !== "string") return null;
  return { text: meme.slotText, body: slotBody(meme.slotText), base: String(meme.canonicalHash ?? "") };
}

/**
 * One slot write under the base its read named, every kind through the tiddler door's `tiddler-put`: a shrine's as the text of the
 * slot's own title (`<uri>#/x`) under the partial base its slot read handed back, a card's as its field under the card's hash, the
 * stack as its tags and fields. Each answers in the put's own words: `put`, `noop` or `conflict`, and `canonicalHash` names the
 * base the next write hands back (the carrier's, where the put recomposed a family; else the record's).
 */
async function patchSlot(args: ParsedArgs, label: string, rec: Record_, slot: string, body: string, base: string): Promise<Record<string, unknown>> {
  if (slot === STACK_SLOT) {
    // THE STACK WRITES AS ITS TAGS AND FIELDS, one put under the hash the read named: a cap gained takes its tag and its field,
    // a cap dropped loses both, so a filter over the tag and a read of the field never disagree.
    const { fields, hash } = await recordOf(args, label, rec.uri);
    const write = stackWrite(fields, body);
    if (write === null) return { decision: "noop", canonicalHash: hash ?? "" };
    if ("code" in write) throw new SpiritRefusal(write.code, `${write.code}: ${write.why}; nothing landed. The stack as it stands: \`lares spirit hum ${rec.pet} fold='${STACK_SLOT}'\``, 4);
    const receipt = await door(args, label, "tiddler-put", {
      recipe: RECIPE, title: rec.uri, ...(base !== "" ? { base } : {}),
      ...(Object.keys(write.patch).length > 0 ? { fields: write.patch } : {}), ...(write.unset.length > 0 ? { unset: write.unset } : {}),
    });
    return baseNamed(receipt);
  }
  // A SHRINE'S SLOT READS AS A TIDDLER: its text put lands on `<uri>#/x` and recomposes the family in the root's turn (absence keeps).
  if (rec.kind !== "card") return baseNamed(await door(args, label, "tiddler-put", { recipe: RECIPE, title: `${rec.uri}${slot}`, text: body, ...(base !== "" ? { base } : {}) }));
  return baseNamed(await door(args, label, "tiddler-put", { recipe: RECIPE, title: rec.uri, ...(base !== "" ? { base } : {}), fields: { [cardField(slot)!]: body } }));
}

/** A put's answer with the base its next write names: the carrier's where the put recomposed a family, else the record's. */
const baseNamed = (receipt: Record<string, unknown>): Record<string, unknown> =>
  ({ ...receipt, canonicalHash: String(receipt["canonicalHash"] ?? receipt["hash"] ?? "") });

/**
 * A SIBLING'S WORDS SURVIVE. `add=` appends one line over the slot as it stands, re-reading past a conflict, so additions from
 * many instances commute. A whole-slot replace compares at SLOT grain: it names the digest of the slot it read (`base=`, as om or
 * the last ah handed it back); where the slot still reads that digest it writes, re-reading past a conflict elsewhere on the
 * card; where the slot moved since, both versions land in a conflict stanza naming this writer and the slot's last writer. A
 * stanza holds at most twice the slot's budget and the record's own. Only a record that keeps moving past the rounds refuses.
 */
async function mergeSlot(args: ParsedArgs, rec: Record_, slot: string, write: SlotWrite): Promise<Record<string, unknown>> {
  const first = await readSlot(args, "ah", rec, slot);
  if (first === null) throw slotMissing(rec, slot);
  let read = first;
  const seen = "words" in write ? (write.base ?? slotDigest(first.body)) : null;
  for (let round = 0; round < CAS_ROUNDS; round++) {
    const clash = seen !== null && slotDigest(read.body) !== seen;
    const last = clash ? (await fieldsOf(args, "ah", rec.side))[writerField(slot)] || `the words standing at ${slotDigest(read.body)}` : "";
    const body = slotWriteBody(slot, read.body, write, clash, last);
    guardWords(rec, slot, read.body, body);
    const receipt = await patchSlot(args, "ah", rec, slot, body, read.base);
    const decision = String(receipt["decision"] ?? "");
    if (decision === "put" || decision === "noop") return { ...receipt, bytes: bytesOf(body), was: bytesOf(first.body), digest: slotDigest(body), ...(clash ? { conflict: true } : {}) };
    if (decision !== "conflict") {
      const warnings = Array.isArray(receipt["warnings"]) ? (receipt["warnings"] as string[]) : [];
      throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: the tiddler door answered ${decision || "nothing"} for ${rec.uri}${slot}${warnings[0] ? ` (${warnings[0]})` : ""}; read the record (\`lares get title=${rec.uri} aperture=arc\`) before you true it again`, 4);
    }
    const again = await readSlot(args, "ah", rec, slot);
    if (again === null) throw slotMissing(rec, slot);
    read = again;
  }
  throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: ${rec.uri}${slot} kept moving under ${CAS_ROUNDS} reads, so nothing landed; run the act again once the record settles`, 4);
}


return { casFields, writeFields, writeSide, keyOf, readSlot, patchSlot, mergeSlot };
}
