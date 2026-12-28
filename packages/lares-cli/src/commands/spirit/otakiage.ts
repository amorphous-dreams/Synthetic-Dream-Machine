/** DAM: imports burn, shrine and door laws and injected spirit helpers; holds no state. */
import { type HandReading } from "@lararium/node";
import { slots } from "./slots.js";
import { door } from "./door.js";
import { LINEAGE_FIELDS, SPIRIT_RECIPE, carryParents, distillHold, landedOf, handRefusal, isCarry, residueFilter, residueOf, tiddlersOf, titlesOf, type SpiritRecord } from "@lararium/mesh/spirit-shrine";
import { parseTitleList } from "@lararium/mesh/field-form";
import { STAGE_ROOT } from "@lararium/mesh/stage-roots";
import { ASH_READY, STREAM_STAGE } from "@lararium/tw5/msg-log";
import { entryClassOf } from "@lararium/tw5/memory-close-fold";
import { COMPACTION_DISPLAY } from "../../spirit-words.js";
import { emit } from "../../render.js";
import { burnWhole, landedHeadOf } from "../spirit-otakiage.js";
import type { ParsedArgs } from "../../parse-args.js";

const RECIPE = SPIRIT_RECIPE;
type Record_ = SpiritRecord;

/**
 * `lares spirit otakiage <pet>` — THE HAND SENDS A SPIRIT HOME (lar:///ha.ka.ba/lares/api/pono/otakiage#/hand). A person's hand
 * burns the spirit's residue (its carries, returns, stream entries and lane stubs) through the delete door, under the
 * base each read names; the card stays. A residue holds while the last distill mark leaves it uncovered, while its words wait for
 * a hum to lift them, while a standing carry names it as parent, and while a link or a record still reaches it. The receipt names
 * the lane-head's landed git head where one stands (Talos's road), and git holds the ashes.
 */
export function otakiageOf<C extends { hand: () => HandReading; now: () => Date }>(deps: {
  petOf: (args: ParsedArgs, verb: string) => string;
  resolveRecord: (args: ParsedArgs, label: string, pet: string, soft?: boolean) => Promise<Record_ | null>;
} & Pick<ReturnType<typeof slots>, "keyOf">) {
const { petOf, resolveRecord, keyOf } = deps;
function releaseByHand(hand: () => HandReading, line: string): void {
  const read = hand();
  if ("refusal" in read) throw handRefusal(read.refusal, line);
}
/**
 * WORDS NO HOME HOLDS: a stream entry the class law reads as a ruling, a return, the operator's words or an open finding, and a
 * return record, burn only once a hum lifted them (the `ash-ready` mark); a distill mark alone never unlocks them.
 */
function unliftedWords(title: string, fields: Readonly<Record<string, string>>): string | null {
  if ((parseTitleList(fields["tags"] ?? "") ?? []).includes(ASH_READY)) return null;
  if (title.startsWith(STREAM_STAGE) && (fields["note"] ?? "").trim() !== "") {
    const cls = entryClassOf(fields);
    return cls === "plain" ? null : `it carries ${cls === "finding" ? "an open finding" : cls === "operator-words" ? "the operator's words" : `a ${cls}`}; hum lifts it first (\`lares spirit hum <pet>\`)`;
  }
  return /\/spirit\/[^/]+-return-[0-9a-f]{12}$/.test(title) ? "a return record holds words no home keeps yet; hum lifts it first" : null;
}

async function otakiage(args: ParsedArgs, ctx: C): Promise<number> {
  const pet = petOf(args, "otakiage");
  releaseByHand(ctx.hand, `lares spirit otakiage ${pet}`);
  const rec = (await resolveRecord(args, "otakiage", pet))!;
  const key = await keyOf(args, "otakiage", rec);
  const keys = [...new Set([key, pet])];
  const listed = await door(args, "otakiage", "wiki-filter", { recipe: RECIPE, filter: residueFilter(keys), fields: [...LINEAGE_FIELDS] });
  const titles = residueOf(keys, tiddlersOf(listed).map((r) => r.title));
  // A carry a standing carry names as its parent holds the chain: the child burns first.
  const parents = carryParents(tiddlersOf(listed), titles);
  const burned: string[] = [];
  const held: Array<{ title: string; why: string }> = [];
  for (const title of titles) {
    const got = await door(args, "otakiage", "tiddler-get", { recipe: RECIPE, title });
    const fields = (got["tiddler"] as { fields?: Record<string, string> } | null | undefined)?.fields ?? {};
    const undistilled = distillHold(rec.distilled, landedOf(fields));
    if (undistilled !== null) { held.push({ title, why: undistilled }); continue; }
    const wordsHeld = unliftedWords(title, fields);
    if (wordsHeld !== null) { held.push({ title, why: wordsHeld }); continue; }
    if (isCarry(title) && parents.has(title.slice(-12))) { held.push({ title, why: `a standing ${COMPACTION_DISPLAY} names it as its parent` }); continue; }
    const links = titlesOf(await door(args, "otakiage", "wiki-filter", { recipe: RECIPE, filter: `[[${title}]backlinks[]]` }));
    if (links.length > 0) { held.push({ title, why: `${links.length} link(s) still reach it (${links.slice(0, 3).join(", ")})` }); continue; }
    const mentions = titlesOf(await door(args, "otakiage", "wiki-filter", { recipe: RECIPE, filter: `[search[${title}]] -[[${title}]]` }));
    if (mentions.length > 0) { held.push({ title, why: `${mentions.length} record(s) still name it (${mentions.slice(0, 3).join(", ")})` }); continue; }
    if (await burnWhole((verb, verbArgs) => door(args, "otakiage", verb, verbArgs), RECIPE, title)) burned.push(title);
    else held.push({ title, why: "it moved since the read; the door kept it" });
  }
  const fact = await door(args, "otakiage", "tiddler-get", { recipe: RECIPE, title: `${STAGE_ROOT}lane-head/${pet}` });
  const receipt = landedHeadOf((fact["tiddler"] as { fields?: Record<string, string> } | null | undefined)?.fields);
  const distill = `lares spirit ah ${pet} distill=true`;
  emit(args, {
    ok: true, data: { pet, uri: rec.uri, kept: rec.uri, burned, held, receipt, distill },
    human: () => {
      console.log(`lares spirit otakiage ${pet}: the card stays at ${rec.uri}`);
      if (burned.length === 0 && held.length === 0) console.log("  no residue stands under this spirit");
      for (const title of burned) console.log(`  burned ${title}`);
      for (const h of held) console.log(`  held ${h.title}: ${h.why}`);
      if (burned.length > 0) console.log(`  receipt: ${receipt ?? "no landed head names this lane"}; git holds the ashes`);
      console.log(`  distill what the residue taught into a slot the card holds, then set the mark (a card of any shape takes it): ${distill}`);
    },
  });
  return 0;
}

return { otakiage };
}
