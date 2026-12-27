/**
 * course-leave-verb — the `course-leave` engine verb and its ground over the working bag's store.
 *
 * `course-leave { title, dry? }` cuts the one course item whose bold title reads `title` out of `state/course` (`course-leaving.ts`),
 * the act a founding om calls once its shrine stands (rulings/om-founds-with-intent). The course rests in the working bag, whose store
 * keeps one Automerge document, so the ground lands the course through one `writeFamily`, its guard checking the course's hash at
 * the final synchronous step. The write gate the bag's other doors walk (the Kahu predicate, then the edit cap) stands before the read.
 *
 */
import { canonicalJsonBytes, sha256HexBytesSync } from "@lararium/mesh/crypto";
import { DAEMON_WIKI_SLUG, defaultWritableSlot } from "@lararium/mesh/wiki-recipe";
import type { ChangeOrigin, LarTiddlerRecord, LarTiddlerStore } from "@lararium/mesh/tiddler-store";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { provingDry } from "./dry-proof.js";
import { stringArg } from "./handler-args.js";
import { leaveCourse, type CourseGround, type CourseRecord } from "./course-leaving.js";
import { writeBagStore, type MemeVerbOptions } from "./meme-verbs.js";
import type { TiddlerVerbOptions } from "./tiddler-verbs.js";
import { wornOrigin, type VerbReactor } from "./verb-dispatcher.js";

/** The bag the course rests in. */
export const COURSE_BAG = defaultWritableSlot(DAEMON_WIKI_SLUG);

/** A store the act can ride: an atomic, guarded family write and a synchronous read. */
export type CourseStore = LarTiddlerStore & {
  readNow(title: string): { record: LarTiddlerRecord | null };
};

const stringsOf = (tiddler: Readonly<Record<string, unknown>>): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(tiddler)) {
    if (value === undefined || value === null) continue;
    out[key] = Array.isArray(value) ? value.map(String).join(" ") : String(value);
  }
  return out;
};

const recordOf = (held: LarTiddlerRecord | null): CourseRecord | null => {
  if (held === null || held.meta?.deleted === true) return null;
  const fields = stringsOf(held.tiddler as unknown as Record<string, unknown>);
  return { fields, hash: `sha256-${sha256HexBytesSync(canonicalJsonBytes(fields))}` };
};

/** The ground over one bag's store: reads and the one guarded change. */
export function storeGroundOf(store: CourseStore, bag: string, origin: ChangeOrigin): CourseGround {
  if (!store.writeFamily || store.guardsFamily !== true) {
    throw new VerbRefusal("course-guard-unavailable", `course-guard-unavailable: ${bag} keeps no atomic guarded family store, so the course cannot change under its base guard. Nothing moved.`);
  }
  return {
    read: async (title) => recordOf(await store.get(title)),
    readNow: (title) => recordOf(store.readNow(title).record),
    put: async (course, guard) => {
      await store.writeFamily!([{ tiddler: course.fields as unknown as LarTiddlerRecord["tiddler"] }], [], origin, { bag, guard });
    },
  };
}

/** `course-leave { title, dry? }`. */
export function makeCourseLeaveReactor(opts: TiddlerVerbOptions): VerbReactor {
  return async (args, ctx) => {
    const title = stringArg(args, "title");
    if (title.trim() === "") throw new VerbRefusal("fields-malformed", "fields-malformed: course-leave names the course item by its title: `title=<the item's bold title>`. Nothing moved.");
    const origin: ChangeOrigin = { kind: "lares-verb", requestId: ctx.invocation.requestId, ...wornOrigin(ctx.worn) };
    const { bag } = await writeBagStore(opts as unknown as MemeVerbOptions, { recipe: "default", bag: COURSE_BAG }, origin, ctx.cap, "course leave", ctx.asker);
    const store = opts.composite.writableStoreForBag(bag) as CourseStore | null;
    if (store === null) throw new VerbRefusal("remove-bag-unmounted", `course-leave: this island mounts no writable layer for ${bag}. Nothing moved.`);
    const dry = args["dry"] === true || (typeof args["dry"] === "string" && args["dry"] !== "" && args["dry"] !== "false");
    // A DRY RUN PROVES IT WROTE NOTHING: the store's heads read before and after, and moved heads refuse `dry-wrote`.
    if (dry) {
      const { answer, proof } = await provingDry(() => store.headsNow?.() ?? null, () => leaveCourse(storeGroundOf(store, bag, origin), { title, preview: true }));
      return { verb: "course-leave", bag, ...answer, dryProof: proof };
    }
    const answer = await leaveCourse(storeGroundOf(store, bag, origin), { title, preview: false });
    return { verb: "course-leave", bag, ...answer };
  };
}
