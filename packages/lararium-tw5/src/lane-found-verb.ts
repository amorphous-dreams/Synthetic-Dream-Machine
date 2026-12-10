/**
 * lane-found-verb — the `lane-found` engine verb and its ground over the working bag's store.
 *
 * `lane-found { work, lead, dry? }` sets the course item the lead words name into the shrine's work slot,
 * `shrine/spirit/<work>#/work-drives` (`lane-founding.ts`). The course and every shrine rest in the working bag, whose store keeps
 * one Automerge document, so the ground's `change` places the shrine's new text against an overlay of the store (the one meme
 * placement every door rides, its records held back rather than landed) and lands those records with the course through one
 * `writeFamily`, its guard checking the course and every family record the placement read at the final synchronous step. The
 * write gate the bag's other doors walk (the Kahu predicate, then the admin cap) stands before the read.
 *
 */
import { stageTitleOf } from "@lararium/mesh/stage-roots";
import { canonicalJsonBytes, sha256HexBytesSync } from "@lararium/mesh/crypto";
import type { ChangeOrigin, LarTiddlerRecord, LarTiddlerStore } from "@lararium/mesh/tiddler-store";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { provingDry } from "./dry-proof.js";
import { stringArg } from "./handler-args.js";
import type { TiddlerFields } from "./deserializer.js";
import { foundLane, type FoundingGround, type FoundingRecord } from "./lane-founding.js";
import { writeBagStore, type MemeVerbOptions } from "./meme-verbs.js";
import { placeMeme, readMeme, type MemeSink } from "./place-meme.js";
import type { TiddlerVerbOptions } from "./tiddler-verbs.js";
import { wornOrigin, type VerbReactor } from "./verb-dispatcher.js";

/** The bag the course and the shrines rest in. */
export const WORKING_BAG = "lar:///ha.ka.ba/wikis/daemon/working";

/** A store the founding act can ride: an atomic, guarded family write and a synchronous read. */
export type FoundingStore = LarTiddlerStore & {
  readNow(title: string): { record: LarTiddlerRecord | null };
};

const stringsOf = (tiddler: Readonly<Record<string, unknown>>): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(tiddler)) {
    if (key === "$origin-bag" || value === undefined || value === null) continue;
    out[key] = Array.isArray(value) ? value.map(String).join(" ") : String(value);
  }
  return out;
};

const recordOf = (held: LarTiddlerRecord | null): FoundingRecord | null => {
  if (held === null || held.meta?.deleted === true) return null;
  const fields = stringsOf(held.tiddler as unknown as Record<string, unknown>);
  return { fields, hash: `sha256-${sha256HexBytesSync(canonicalJsonBytes(fields))}` };
};

/**
 * THE HELD-BACK PLACEMENT: a sink over the store whose lands and tombstones stay in an overlay, so the one placement law
 * decides the shrine's records and the founding lands them beside the course in its own single change.
 */
function overlaySink(store: FoundingStore): { sink: MemeSink; lands: Map<string, TiddlerFields>; gone: Set<string> } {
  const lands = new Map<string, TiddlerFields>();
  const gone = new Set<string>();
  const sink: MemeSink = {
    titles: async () => [...new Set([...(await store.listVisible()).filter((t) => !gone.has(t)), ...lands.keys()])],
    read: async (title) => {
      if (gone.has(title)) return undefined;
      const held = lands.get(title);
      if (held) return held;
      const rec = await store.get(title);
      return !rec || rec.meta?.deleted ? undefined : rec.tiddler as unknown as TiddlerFields;
    },
    land: (fields) => { const title = String(fields.title); gone.delete(title); lands.set(title, fields); },
    tombstone: (title) => { lands.delete(title); gone.add(title); },
  };
  return { sink, lands, gone };
}

/** The ground over one bag's store: reads and the one atomic change. */
export function storeGroundOf(store: FoundingStore, bag: string, origin: ChangeOrigin): FoundingGround {
  if (!store.writeFamily || store.guardsFamily !== true) {
    throw new VerbRefusal("founding-guard-unavailable", `founding-guard-unavailable: ${bag} keeps no atomic guarded family store, so the founding act cannot land the course and the shrine as one change. Nothing moved.`);
  }
  const family = async (uri: string): Promise<string[]> => (await store.listVisible()).filter((t) => t === uri || t.startsWith(`${uri}#`));
  return {
    read: async (title) => recordOf(await store.get(title)),
    readNow: (title) => recordOf(store.readNow(title).record),
    readShrine: async (uri) => {
      const { sink } = overlaySink(store);
      const meme = await readMeme(uri, sink);
      return meme === null ? null : { text: meme.text, hash: meme.canonicalHash };
    },
    change: async (course, shrine, guard) => {
      // The family as the placement reads it: each member's hash now, so a write that lands between this read and the change refuses.
      const before = new Map((await family(shrine.uri)).map((t) => [t, recordOf(store.readNow(t).record)?.hash ?? null] as const));
      const { sink, lands, gone } = overlaySink(store);
      const receipt = await placeMeme({ uri: shrine.uri, text: shrine.text, baseHash: shrine.baseHash, keepAbsent: true, holdAnswer: true }, sink);
      if (receipt.decision === "conflict") throw new VerbRefusal("moved", `moved: ${shrine.uri} changed since you read it; read it again and found once more. Nothing moved.`);
      if (receipt.decision !== "ingest") throw new VerbRefusal("shrine-refused", `shrine-refused: the placement answered ${receipt.decision} for ${shrine.uri}${receipt.warnings[0] ? ` (${receipt.warnings[0]})` : ""}. Nothing moved.`);
      const puts = [{ tiddler: course.fields as unknown as LarTiddlerRecord["tiddler"] }, ...[...lands.values()].map((f) => ({ tiddler: f as unknown as LarTiddlerRecord["tiddler"] }))];
      await store.writeFamily!(puts, [...gone], origin, {
        bag,
        guard: () => {
          for (const title of new Set([...before.keys(), ...lands.keys(), ...gone])) {
            if ((recordOf(store.readNow(title).record)?.hash ?? null) !== (before.get(title) ?? null)) throw new VerbRefusal("moved", `moved: ${shrine.uri} changed since you read it (${title}); read it again and found once more. Nothing moved.`);
          }
          guard();
        },
      });
    },
    touch: async (slug, titles) => {
      const log = stageTitleOf(`touch/${slug}`);
      const standing = await store.get(log);
      const text = standing ? String((standing.tiddler as unknown as Record<string, unknown>)["text"] ?? "") : "";
      const have = new Set(text.split("\n"));
      const lines = titles.map((t) => `[[${t}]]`).filter((line) => !have.has(line));
      if (lines.length === 0) return;
      const joined = text === "" || text.endsWith("\n") ? text : `${text}\n`;
      await store.put({ tiddler: { ...(standing?.tiddler as unknown as Record<string, string> | undefined), title: log, text: `${joined}${lines.join("\n")}` } as unknown as LarTiddlerRecord["tiddler"] }, origin, { bag });
    },
  };
}

/** `lane-found { work, lead, dry? }`. */
export function makeLaneFoundReactor(opts: TiddlerVerbOptions): VerbReactor {
  return async (args, ctx) => {
    const slug = stringArg(args, "work");
    const lead = stringArg(args, "lead");
    if (slug === "") throw new VerbRefusal("fields-malformed", "fields-malformed: lane-found names the lane: `work=<slug>`. Nothing moved.");
    if (lead.trim() === "") throw new VerbRefusal("fields-malformed", "fields-malformed: lane-found names the course item by its lead words: `lead=<words>`. Nothing moved.");
    const origin: ChangeOrigin = { kind: "lares-verb", requestId: ctx.invocation.requestId, ...wornOrigin(ctx.worn) };
    const { bag } = await writeBagStore(opts as unknown as MemeVerbOptions, { recipe: "default", bag: WORKING_BAG }, origin, ctx.cap, "lane found", ctx.asker);
    const store = opts.composite.writableStoreForBag(bag) as FoundingStore | null;
    if (store === null) throw new VerbRefusal("remove-bag-unmounted", `lane-found: this island mounts no writable layer for ${bag}. Nothing moved.`);
    const dry = args["dry"] === true || (typeof args["dry"] === "string" && args["dry"] !== "" && args["dry"] !== "false");
    // A DRY RUN PROVES IT WROTE NOTHING: the store's heads read before and after, and moved heads refuse `dry-wrote`.
    if (dry) {
      const { answer, proof } = await provingDry(() => store.headsNow?.() ?? null, () => foundLane(storeGroundOf(store, bag, origin), { slug, lead, preview: true }));
      return { verb: "lane-found", bag, ...answer, dryProof: proof };
    }
    const answer = await foundLane(storeGroundOf(store, bag, origin), { slug, lead, preview: false });
    return { verb: "lane-found", bag, ...answer };
  };
}
