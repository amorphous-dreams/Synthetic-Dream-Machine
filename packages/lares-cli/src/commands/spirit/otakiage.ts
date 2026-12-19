/** DAM: imports burn, shrine and door laws and injected spirit helpers; holds no state. */
import { type HandReading } from "@lararium/node";


import { slots } from "./slots.js";



import { door, faceAnswered } from "./door.js";




import { LINEAGE_FIELDS, SPIRIT_RECIPE, SpiritRefusal, carryParents, distillHold, landedOf, handRefusal, isCarry, residueFilter, residueOf, tiddlersOf, titlesOf, type SpiritRecord } from "@lararium/mesh/spirit-shrine";



import { ASH_READY, STREAM_STAGE } from "@lararium/tw5/msg-log";

import { entryClassOf } from "@lararium/tw5/memory-close-fold";
import { COMPACTION_DISPLAY } from "../../spirit-words.js";


import { emit } from "../../render.js";

import { otakiageScoped, shedLanded, type LandedRead } from "../spirit-otakiage.js";
import { landedLanesOf, landedOfData } from "../../landed-read.js";
import { wordOf } from "../door-call.js";


import type { ParsedArgs } from "../../parse-args.js";

const RECIPE = SPIRIT_RECIPE;
type Record_ = SpiritRecord;
export function otakiageOf<C extends { hand: () => HandReading; now: () => Date; facePool: (face: number | null) => Promise<string>; landed: LandedRead }>(deps: {
 petOf: (args: ParsedArgs, verb: string) => string;
 switchOf: (args: ParsedArgs, name: string) => boolean;
 resolveRecord: (args: ParsedArgs, label: string, pet: string, soft?: boolean) => Promise<Record_ | null>;
} & Pick<ReturnType<typeof slots>, "keyOf">) {
const { petOf, switchOf, resolveRecord, keyOf } = deps;
function releaseByHand(hand: () => HandReading, line: string): void {
  const read = hand();
  if ("refusal" in read) throw handRefusal(read.refusal, line);
}
/**
 * WORDS NO HOME HOLDS: a stream entry the class law reads as a ruling, a return, the operator's words or an open finding, and a
 * return record, burn only once a hum lifted them (the `ash-ready` mark); a distill mark alone never unlocks them.
 */
function unliftedWords(title: string, fields: Readonly<Record<string, string>>): string | null {
  if ((fields["tags"] ?? "").split(/\s+/).includes(ASH_READY)) return null;
  if (title.startsWith(STREAM_STAGE) && (fields["note"] ?? "").trim() !== "") {
    const cls = entryClassOf(fields);
    return cls === "plain" ? null : `it carries ${cls === "finding" ? "an open finding" : cls === "operator-words" ? "the operator's words" : `a ${cls}`}; hum lifts it first (\`lares spirit hum <pet>\`)`;
  }
  return /\/spirit\/[^/]+-return-[0-9a-f]{12}$/.test(title) ? "a return record holds words no home keeps yet; hum lifts it first" : null;
}

async function otakiage(args: ParsedArgs, ctx: C): Promise<number> {
  const scope = wordOf(args.options["scope"]);
  if (scope !== null) return await otakiageByScope(args, ctx, scope);
  const pet = petOf(args, "otakiage");
  releaseByHand(ctx.hand, `lares spirit otakiage ${pet}`);
  const rec = (await resolveRecord(args, "otakiage", pet))!;
  const key = await keyOf(args, "otakiage", rec);
  const keys = [...new Set([key, pet])];
  const listed = await door(args, "otakiage", "wiki-filter", { recipe: RECIPE, filter: residueFilter(keys), fields: [...LINEAGE_FIELDS] });
  const titles = residueOf(keys, tiddlersOf(listed).map((r) => r.title));
  // A carry a standing carry names as its parent holds the chain: the child burns first.
  const parents = carryParents(tiddlersOf(listed), titles);
  const stamp = ctx.now();
  const day = stamp.toISOString().slice(0, 10);
  // Hold what the last distill mark leaves uncovered, what a link still reaches, and every entry whose words no home holds yet.
  const burnable: string[] = [];
  const held: Array<{ title: string; why: string }> = [];
  for (const title of titles) {
    const got = await door(args, "otakiage", "tiddler-get", { recipe: RECIPE, title });
    const t = got["tiddler"] as { fields?: Record<string, string> } | null | undefined;
    const fields = t?.fields ?? {};
    const landed = landedOf(fields);
    const undistilled = distillHold(rec.distilled, landed);
    if (undistilled !== null) { held.push({ title, why: undistilled }); continue; }
    const wordsHeld = unliftedWords(title, fields);
    if (wordsHeld !== null) { held.push({ title, why: wordsHeld }); continue; }
    if (isCarry(title) && parents.has(title.slice(-12))) { held.push({ title, why: `a standing ${COMPACTION_DISPLAY} names it as its parent` }); continue; }
    const links = titlesOf(await door(args, "otakiage", "wiki-filter", { recipe: RECIPE, filter: `[[${title}]backlinks[]]` }));
    if (links.length > 0) { held.push({ title, why: `${links.length} link(s) still reach it (${links.slice(0, 3).join(", ")})` }); continue; }
    const mentions = titlesOf(await door(args, "otakiage", "wiki-filter", { recipe: RECIPE, filter: `[search[${title}]] -[[${title}]]` }));
    if (mentions.length > 0) { held.push({ title, why: `${mentions.length} record(s) still name it (${mentions.slice(0, 3).join(", ")})` }); continue; }
    burnable.push(title);
  }
  const distill = `lares spirit ah ${pet} distill=true`;
  // THE ASH IS THE GIT HISTORY: the scoped rite pins every entry whole (fields, text, note) in the face projection's git, drills the
  // restore from that commit, and only then deletes; an `ashed/<slug>` tag marks it complete; the wiki keeps no ledger.
  let burned: string[] = [];
  let ledger: string | null = null;
  if (burnable.length > 0) {
      const out = await otakiageScoped((verb, verbArgs) => door(args, "otakiage", verb, verbArgs), {
      scope: `pet:${pet}`, since: null, pool: wordOf(args.options["pool"]), day, dry: false, recipe: RECIPE, titles: burnable,
      facePool: async () => ctx.facePool(faceAnswered()),
    });
    burned = out.burned; ledger = out.ash === null ? null : `ash ${out.slug} at ${out.ash.slice(0, 12)}; restore one: ${out.restore}`;
    for (const h of out.held) held.push(h);
  }
  emit(args, {
    ok: true, data: { pet, uri: rec.uri, kept: rec.uri, burned, held, ledger, distill },
    human: () => {
      console.log(`lares spirit otakiage ${pet}: the card stays at ${rec.uri}`);
      if (burned.length === 0 && held.length === 0) console.log("  no residue stands under this spirit");
      for (const title of burned) console.log(`  burned ${title}`);
      for (const h of held) console.log(`  held ${h.title}: ${h.why}`);
      if (ledger) console.log(`  ashes: ${ledger}`);
      console.log(`  distill what the residue taught into a slot the card holds, then set the mark (a card of any shape takes it): ${distill}`);
    },
  });
  return 0;
}

/** `otakiage scope=…` — the rite by a named scope (`./spirit-otakiage.ts`): the wave runs it after a crest naps, or a hand does. */
async function otakiageByScope(args: ParsedArgs, ctx: C, scope: string): Promise<number> {
  // THE POOL DERIVES FROM THE WORN FACE: the face the burn's doors answered under.
  const facePool = async (): Promise<string> => ctx.facePool(faceAnswered());
  if (scope === "landed") return await shedByLanded(args, ctx, facePool);
  const out = await otakiageScoped((verb, verbArgs) => door(args, "otakiage", verb, verbArgs), {
    scope, since: wordOf(args.options["since"]), pool: wordOf(args.options["pool"]), day: wordOf(args.options["day"]), dry: switchOf(args, "dry"), recipe: RECIPE, facePool,
  });
  emit(args, {
    ok: true, data: { ...out },
    human: () => {
      console.log(`lares spirit otakiage scope=${out.scope}${out.dry ? " dry=true" : ""}: ${out.dry ? `would burn ${out.burnable.length}` : `burned ${out.burned.length}`} ash-ready tiddler(s); held ${out.held.length}; bytes ${out.bytes.before} -> ${out.bytes.after}`);
      if (out.lanes.length > 0) console.log(`  lanes: ${out.lanes.join(", ")}`);
      for (const title of out.dry ? out.burnable : out.burned) console.log(`  ${out.dry ? "would burn" : "burned"} ${title}`);
      for (const h of out.held) console.log(`  held ${h.title}: ${h.why}`);
      if (out.ash !== null) console.log(`  ash ${out.slug} at ${out.ash.slice(0, 12)}; restore one: ${out.restore}`);
    },
  });
  return 0;
}

/**
 * `otakiage scope=landed landed=<lane,…> [dry=true]` — every lane the host's git shows inside develop sheds its bookkeeping
 * (`./spirit-otakiage.ts` `shedLanded`). The landed set rides `landed=` as data from the host's hand (`tools/otakiage-landed.mjs`),
 * since the vessel holds no git; with none named, the seam's reader answers (a suite's, else the refusal naming that hand).
 */
async function shedByLanded(args: ParsedArgs, ctx: C, facePool: () => Promise<string>): Promise<number> {
  const named = wordOf(args.options["landed"]);
  const out = await shedLanded((verb, verbArgs) => door(args, "otakiage", verb, verbArgs), {
    recipe: RECIPE, pool: wordOf(args.options["pool"]), dry: switchOf(args, "dry"), facePool, landed: named === null ? ctx.landed : landedOfData(landedLanesOf(named)),
  });
  emit(args, {
    ok: true, data: { ...out },
    human: () => {
      console.log(`lares spirit otakiage scope=landed${out.dry ? " dry=true" : ""}: ${out.lanes.length} landed lane(s) ${out.dry ? "would shed" : "shed"}; ${out.skipped.length} skipped; ${out.staleness}`);
      for (const l of out.lanes) console.log(`  ${l.lane}: ${out.dry ? `would mark ${l.marks}` : `burned ${l.burned}`} tiddler(s), ${l.lifts} gem(s) lift${l.refused === null ? "" : `; refused: ${l.refused}`}`);
      for (const k of out.skipped) console.log(`  skipped ${k.lane}: ${k.why}`);
    },
  });
  return 0;
}

// ── found ──────────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * `lares spirit found work=<pet> lead=<words> [dry=true]` — a course item lands in the Spirit's shrine as the work that drives it,
 * in the vessel's own engine, as one change: the item leaves `state/course` and lands whole in the course stream `shrine/spirit/<pet>/course`
 * (`lane-found-verb.ts`), its numbered lines the open acts om reads. The CLI forwards the words and prints the answer; no host
 * script reads or writes either record.
 */
async function found(args: ParsedArgs): Promise<number> {
  const work = wordOf(args.options["work"]);
  const lead = wordOf(args.options["lead"]);
  if (work === null || lead === null) {
    throw new SpiritRefusal("spirit-found-unnamed", "spirit-found-unnamed: name the Spirit and the course item: `lares spirit found work=<pet> lead=<words>` (add `dry=true` to preview). Nothing moved.", 2);
  }
  const dry = switchOf(args, "dry");
  const out = await door(args, "found", "lane-found", { work, lead, ...(dry ? { dry: true } : {}) });
  emit(args, {
    ok: true, data: { ...out },
    human: () => {
      console.log(`${dry ? "would set" : "set"} the course item into ${String(out["work"])} (${String(out["entry"] ?? "").length} bytes, moved whole${out["created"] === true ? "; the slot founds" : ""})`);
      if (dry) console.log(`  found it: lares spirit found work=${work} lead='${lead}'`);
    },
  });
  return 0;
}

return { otakiage, found };
}
