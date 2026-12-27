/** DAM: imports the spirit shrine and stack laws and injected door reads; holds no state. */
import { SPIRIT_RECIPE, SpiritRefusal, bytesOf, cardField, guardWords, shq, slotBody, slotMissing, spiritIdOf, type SpiritRecord } from "@lararium/mesh/spirit-shrine";
import { STACK_SLOT, ahBirthLine, ahTitleOf, bearingOfStream, spiritOf, stackBody, stackOf, stackWrite, type EntryBreath } from "@lararium/mesh/spirit-stack";
import { sha256HexSync } from "@lararium/mesh/crypto";
import { stringifyDate } from "@lararium/mesh/field-form";
import type { ParsedArgs } from "../../parse-args.js";
import { summonedStream, summonedStreamRef } from "../../summoned-stream.js";

type Record_ = SpiritRecord;
const RECIPE = SPIRIT_RECIPE;
type Door = (args: ParsedArgs, label: string, verb: string, verbArgs: Record<string, unknown>) => Promise<Record<string, unknown>>;
type RecordRead = (args: ParsedArgs, label: string, title: string, recipe?: string) => Promise<{ fields: Record<string, string>; hash: string | null }>;

/**
 * THE STREAM THIS BODY SERVES, read off the address its launch carries (wake.burns.into-the-stream:
 * `LARES_SUMMONED=<pet>@<stream address>`), never inferred from the pet alone and never read off a wake record: its title and the
 * recipe of the wiki it rests in. An `#/intent` address names no tiddler a body writes, so it refuses.
 */
export function summonedStreamOf(pet: string, env: Readonly<Record<string, string | undefined>>): { readonly title: string; readonly recipe: string; readonly address: string } {
  const ref = summonedStreamRef(env);
  if (ref === null || summonedStream(env) !== pet) throw new SpiritRefusal("spirit-stream-unidentified", "spirit-stream-unidentified: this write needs the stream a summons started this process under (LARES_SUMMONED=<pet>@<stream address>), naming this pet", 2);
  if (ref.name === "#/intent") throw new SpiritRefusal("spirit-stream-unidentified", "spirit-stream-unidentified: the summons names the #/intent slot, which holds no words of a body's own; land them with a slot write", 2);
  return { title: ref.title, recipe: ref.recipe, address: ref.address };
}

/**
 * WHERE AN AH LANDS (ah.lands.everywhere): the stream a summons started this process under, where its mark names this pet and a
 * stream; else the shrine root's own ah group (`<shrine>/ah/<h8>`), the familiar's breath beside its streams. Every ah lands as its
 * own tiddler under the shrine, a bare one included; no ah rides the msg log. Pure over the env.
 */
export function ahHomeOf(pet: string, env: Readonly<Record<string, string | undefined>>): { readonly title: string; readonly recipe: string; readonly address: string; readonly root: boolean } {
  const ref = summonedStream(env) === pet ? summonedStreamRef(env) : null;
  if (ref !== null && ref.name !== "#/intent") return { title: ref.title, recipe: ref.recipe, address: ref.address, root: false };
  const shrine = spiritOf(pet);
  return { title: shrine, recipe: RECIPE, address: shrine, root: true };
}

/** What one breath lands: the breath it answers (`ah`, or `hum` for the stream's last entry), its birth instant; the stream names who breathed. */
export interface AhBirth { readonly breath: EntryBreath; readonly now: Date }

/**
 * LAND ONE BREATH AS ITS OWN ENTRY (ah.lands.as-its-own-entry): the words land once at `<stream>/ah/<h8>`, in the wiki the
 * stream's address resolves to (the recipe that reaches it; a realm's name never stands as one), create-only, so no put ever
 * rewrites an entry and the stream's head stops growing. `h8` reads the stream, breath and words (`ahBirthLine`), never
 * the instant: a retried breath lands on the title it already holds and answers `exists`, its first `created` standing.
 */
export async function landAh(door: Door, args: ParsedArgs, at: { readonly title: string; readonly recipe: string }, words: string, birth: AhBirth): Promise<Record<string, unknown>> {
  const put = ahPutOf(at, words, birth);
  const receipt = await door(args, birth.breath, "tiddler-put", put);
  if (!AH_LANDED.includes(String(receipt["decision"] ?? ""))) {
    throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: the tiddler door refused the ${birth.breath} entry ${put.title} (recipe ${at.recipe})`, 4);
  }
  return { ...receipt, title: put.title, stream: at.title };
}

/** The decisions an entry's put answers when it stands: landed now, or already standing under the same birth. */
export const AH_LANDED: readonly string[] = ["put", "exists"];

/** The create-only put one entry rides (the `tiddler-put` verb's args): its title off its birth, its words, its fields. Pure. */
export function ahPutOf(at: { readonly title: string; readonly recipe: string }, words: string, birth: AhBirth): { recipe: string; title: string; create: true; text: string; fields: Record<string, string> } {
  const text = words.replace(/\s+$/, "");
  if (text.trim() === "") throw new Error("a breath lands non-empty words");
  const created = stringifyDate(birth.now);
  const h8 = sha256HexSync(ahBirthLine({ stream: at.title, breath: birth.breath, words: text })).slice(0, 8);
  return {
    recipe: at.recipe, title: ahTitleOf(at.title, h8), create: true, text,
    fields: { bearing: bearingOfStream(at.title), breath: birth.breath, created },
  };
}

/** The decisions a write on the record answers when its words stand. */
const SLOT_LANDED: readonly string[] = ["put", "noop"];
function refused(uri: string, what: string, receipt: Record<string, unknown>): SpiritRefusal {
  const why = Array.isArray(receipt["warnings"]) ? (receipt["warnings"] as string[])[0] : undefined;
  return new SpiritRefusal("spirit-write-refused", `spirit-write-refused: the tiddler door answered ${String(receipt["decision"] ?? "nothing")} for ${uri}${what}${why ? ` (${why})` : ""}; read the record (\`lares get title=${shq(uri)} aperture=arc\`) before you true it again`, 4);
}

/** A slot write: one line at the slot's end, or the slot's whole words under the base their writer read. */
export type SlotWrite = { add: string } | { words: string; base: string | null };

export function slots(door: Door, recordOf: RecordRead) {
/** Patch the record's own fields (and unset some) under the heads they were read at; the store merges a sibling's from there. */
async function writeFields(args: ParsedArgs, label: string, rec: Pick<Record_, "uri">, patch: Record<string, string>, read?: { hash: string | null }): Promise<void> {
  const { hash } = read ?? await recordOf(args, label, rec.uri);
  const receipt = await door(args, label, "tiddler-put", { recipe: RECIPE, title: rec.uri, ...(hash !== null ? { base: hash } : {}), fields: patch });
  if (!SLOT_LANDED.includes(String(receipt["decision"] ?? ""))) throw refused(rec.uri, "'s fields", receipt);
}

/** The record's stable key: its `spirit-id`, minted once from its address and the base it first answered. */
async function keyOf(args: ParsedArgs, label: string, rec: Record_): Promise<string> {
  if (rec.id !== null) return rec.id;
  const id = spiritIdOf(rec.uri, rec.base);
  if (rec.uri === spiritOf(rec.pet) || rec.kind === "card") {
    const snapshot = (rec as Record_ & { rootSnapshot?: { fields: Record<string, string>; hash: string | null } }).rootSnapshot;
    await writeFields(args, label, rec, { "spirit-id": id }, snapshot);
  }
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
  const meme = out["meme"] as { slotText?: string; base?: string } | undefined;
  if (typeof meme?.slotText !== "string") return null;
  return { text: meme.slotText, body: slotBody(meme.slotText), base: meme.base ?? "" };
}

/**
 * One slot write under the base its read named, every kind through the tiddler door's `tiddler-put`: a shrine's as the text of the
 * slot's own title (`<uri>#/x`) under the partial base its slot read handed back, a card's as its field under the card's hash, the
 * stack as its tags and fields. Each answers in the put's own words: `put` or `noop`, and `base` names
 * what the next write hands back.
 */
async function patchSlot(args: ParsedArgs, label: string, rec: Record_, slot: string, body: string, base: string): Promise<Record<string, unknown>> {
  if (slot === STACK_SLOT) {
    // THE STACK WRITES AS ITS TAGS AND FIELDS, one put under the hash the read named: a cap gained takes its tag and its field,
    // a cap dropped loses both, so a filter over the tag and a read of the field never disagree.
    const { fields, hash } = await recordOf(args, label, rec.uri);
    const write = stackWrite(fields, body);
    if (write === null) return { decision: "noop", base: hash ?? "" };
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

/** A put's answer with the base its next write names: the heads it landed at, else the record's hash. */
const baseNamed = (receipt: Record<string, unknown>): Record<string, unknown> =>
  ({ ...receipt, base: String(receipt["base"] ?? receipt["hash"] ?? "") });

/**
 * ONE SLOT WRITE, MERGED BY THE STORE. `add=` lays one line under the slot as it stands; a whole write lands its words under the
 * base their writer read (`base=`, as om, a listing or the last ah handed it back), else under this read's. Where a sibling wrote
 * the slot since, both hands' words stand, one as a draft, and the put's `covered` names it. Nothing here compares them.
 */
async function writeSlot(args: ParsedArgs, rec: Record_, slot: string, write: SlotWrite): Promise<Record<string, unknown>> {
  const read = await readSlot(args, "ah", rec, slot);
  if (read === null) throw slotMissing(rec, slot);
  const body = ("add" in write ? `${read.body}\n${write.add}` : write.words).replace(/^\n+/, "").replace(/\s+$/, "");
  guardWords(rec, slot, read.body, body);
  const receipt = await patchSlot(args, "ah", rec, slot, body, ("words" in write ? write.base : null) ?? read.base);
  if (!SLOT_LANDED.includes(String(receipt["decision"] ?? ""))) throw refused(rec.uri, slot, receipt);
  return { ...receipt, bytes: bytesOf(body), was: bytesOf(read.body) };
}

return { writeFields, keyOf, readSlot, writeSlot };
}
