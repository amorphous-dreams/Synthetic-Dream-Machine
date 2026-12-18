/** DAM: imports the spirit door, slot writes, shrine laws and source intake; holds no state. */
import { CARRIER_TYPE } from "@lararium/mesh/carrier-type";
import { normalizeMemeSource } from "@lararium/tw5/meme-normalize";
import { stampCarrier } from "@lararium/memetic-frame";
import { SPIRIT_RECIPE, SpiritRefusal, intentHeadingOf, intentUnseeded, secretCount, shq, shrineSource, type SpiritRecord } from "@lararium/mesh/spirit-shrine";
import { spiritOf } from "@lararium/mesh/spirit-stack";
import type { HandReading } from "@lararium/node";
import { DoorUsage, wordOf } from "../door-call.js";
import { emit } from "../../render.js";
import type { ParsedArgs } from "../../parse-args.js";
import { sourceText } from "./words.js";
const RECIPE = SPIRIT_RECIPE;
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
}) {
const { door, recordOf, resolveRecord } = deps;
/** Does the hand gate read a person's hand behind this command (its /proc peer walk, never the harness mark alone)? */
function handHolds(ctx: C): boolean {
  const read = ctx.hand();
  return "admit" in read && read.admit === "hand";
}

// ── the starter shrine ─────────────────────────────────────────────────────────────────────────────────────────────

async function newShrine(args: ParsedArgs, pet: string): Promise<number> {
  const file = wordOf(args.options["file"]);
  const text = typeof args.options["text"] === "string" ? args.options["text"] : null;
  if (Number(file !== null) + Number(text !== null) !== 1 || args.options["slot"] !== undefined || args.options["add"] !== undefined) {
    throw new DoorUsage(`new=true lands a whole shrine from one source: file=<path|-> or text=<words> (no slot=, no add=); or found it in one line with its intent: \`lares spirit om ${pet} intent='<what this spirit wants>'\``);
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
  // NO PET FOUNDS WITHOUT ITS INTENT: a whole shrine whose `#/intent` holds no words lands nothing.
  if (intentHeadingOf(/<<~ ahu slot=`#\/intent`>>([\s\S]*?)<<~\/ahu>>/.exec(words)?.[1] ?? null) === null) throw intentUnseeded(pet, false);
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


return { handHolds, newShrine };
}
