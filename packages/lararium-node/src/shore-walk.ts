/**
 * shore-walk — THE LIST OF EVERY DISK SHORE A VESSEL STANDS, read as one. Each island answers its own shore a page at a time;
 * this reads every page of each and hands back one list. Two callers walk it: the daemon island's `shore-list` verb, which
 * `lar:///carriage.disk.reads` seats, and the terminal's own answers over the sock (`shore-core.ts`).
 */
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { SHORE_VERB } from "./shore-verb.js";
import { pendingReceipts, withRetiredBy } from "./shore-retirement.js";

/** The island's answer to one shore act, read whole. */
export interface ShoreAnswer {
  readonly ok:      boolean;
  readonly output:  Record<string, unknown>;
  readonly refusal: string | null;
  readonly why:     string | null;
  readonly requestId?: string;
}

/** Every pending removal one island's shore listed, read across its pages. */
export interface ShoreListing {
  readonly ok:        true;
  readonly pending:   ReadonlyArray<Record<string, unknown>>;
  /** Each file that keeps older words than the records hold, up to a page of them, and how many stand in all. */
  readonly refused:   ReadonlyArray<Record<string, unknown>>;
  readonly refusedCount: number;
  readonly requestId?: string;
}

/**
 * READ EVERY PAGE OF ONE ISLAND'S LIST. The island answers a page at a time and names the cursor of the page
 * behind (`next`); this hands each cursor back as `after` until none remains. A page that carries a count
 * where its entries belong refuses by name (`shore-list-unpaged`): a list that printed nothing over a full shore
 * would state a thing nobody measured. A cursor that fails to move forward refuses the same way. Each page
 * names the mark of the shore it read (`mark`, folding every entry that pends); a mark that moves between two
 * pages refuses as `shore-list-moved`, since the entries read would then name no one shore.
 */
export async function readShoreList(
  ask: (shoreArgs: Readonly<Record<string, unknown>>) => Promise<ShoreAnswer>,
  listArgs: Readonly<Record<string, unknown>>,
): Promise<ShoreListing | (ShoreAnswer & { readonly ok: false })> {
  const pending: Array<Record<string, unknown>> = [];
  let counts: string | null = null, refused: Array<Record<string, unknown>> = [], refusedCount = 0;
  let mark: string | null = null;
  let requestId: string | undefined;
  const refuse = (refusal: string, why: string): ShoreAnswer & { readonly ok: false } =>
    ({ ok: false, output: {}, refusal, why, ...(requestId !== undefined ? { requestId } : {}) });
  for (let after: string | null = null; ;) {
    const answer = await ask(after === null ? { ...listArgs, op: "list" } : { ...listArgs, op: "list", after });
    requestId = answer.requestId;
    if (!answer.ok) return answer as ShoreAnswer & { readonly ok: false };
    const o = answer.output;
    if (!Array.isArray(o["pending"])) {
      const count = (o["pending"] as { boundedArrayCount?: unknown } | null | undefined)?.boundedArrayCount;
      return refuse("shore-list-unpaged", typeof count === "number"
        ? `the shore's pending arrived as a count of ${count} and named none of them; this vessel answers an unpaged list`
        : "the shore's answer named no pending array");
    }
    // The mark folds every entry that pends; two pages under one mark read one shore.
    const told = String(o["pendingCount"]);
    const markNow = typeof o["mark"] === "string" ? o["mark"] : null;
    if (markNow === null) return refuse("shore-list-unpaged", "the shore's page named no mark of the shore it read; this vessel answers an unpaged list");
    if (mark !== null && markNow !== mark) return refuse("shore-list-moved", `the shore moved while the read walked its pages (${counts} pending, then ${told}); read it again`);
    mark = markNow;
    counts = told;
    if (after === null && Array.isArray(o["refused"])) { refused = o["refused"] as Array<Record<string, unknown>>; refusedCount = Number(o["refusedCount"] ?? refused.length); }
    pending.push(...(o["pending"] as Array<Record<string, unknown>>));
    const next = o["next"];
    if (typeof next !== "string" || next === "") break;
    if (after !== null && next <= after) return refuse("shore-list-unpaged", "the shore's cursor stood still between two pages");
    after = next;
  }
  // The pages owe every entry the count names.
  if (counts !== String(pending.length)) return refuse("shore-list-unpaged", `the shore counted ${counts} pending and its pages named ${pending.length}`);
  return { ok: true, pending, refused, refusedCount, ...(requestId !== undefined ? { requestId } : {}) };
}

/**
 * THE ISLANDS THAT MOUNT A DISK SHORE, as the vessel names them (`shore-islands`). Each standing wiki's island answers the
 * shore verb for the mirrors its recipe designates, reached through `wiki-act` by its name; the daemon island answers it for the mirrors it mounts (the
 * daemon wiki's working layer and crossroads), reached by the verb itself (`shore`, registered where the
 * node entry injects its door). Each answers for the pending removals its own projector holds.
 */
export type ShoreIsland = "daemon" | `wiki:${string}`;
export const isShoreIsland = (v: unknown): v is ShoreIsland => v === "daemon" || (typeof v === "string" && v.startsWith("wiki:") && v.length > 5);
export const placeOf = (island: ShoreIsland): string => (island === "daemon" ? "daemon" : `${island.slice(5)} wiki's`);

/** The vessel's roster of its shores, with each lit hat's island by its handle index (`hats`). */
export interface ShoreRoster { readonly islands: readonly ShoreIsland[]; readonly hats: Readonly<Record<string, unknown>> }

/** Read `shore-islands`' answer. A roster that names anything unreadable throws: no count rests on part of one. */
export function readShoreRoster(output: Readonly<Record<string, unknown>> | null | undefined, why?: string | undefined): ShoreRoster {
  const named = output?.["islands"], hats = output?.["hats"];
  if (!Array.isArray(named) || !named.includes("daemon") || !named.every(isShoreIsland)) {
    throw new Error(`shore-roster-unread: the vessel named no whole roster of its disk shores${why === undefined ? "" : `: ${why}`}`);
  }
  return { islands: named, hats: hats !== null && typeof hats === "object" ? hats as Record<string, unknown> : {} };
}

/** A FACE NAMES ONE SHORE: a lit hat's daemon wiki stands in its own island (`hat`), and the worn face's in the daemon's. No face names every shore. */
export function shoreReach({ islands, hats }: ShoreRoster, face: unknown): { readonly reach: readonly ShoreIsland[]; readonly hat: boolean } {
  if (face === undefined) return { reach: islands, hat: false };
  const hat = islands.find((island) => island === hats[String(face)]);
  return hat === undefined ? { reach: ["daemon"], hat: false } : { reach: [hat], hat: true };
}

/** An island that mounts no projection holds nothing at its shore: its refusal reads as an empty shore. */
export const holdsNoShore = (a: ShoreAnswer): boolean => !a.ok && a.refusal === "no-disk-shore";

/** An island's refusal, its name kept and the island named in its reason. */
export const refusedAt = (island: ShoreIsland, a: ShoreAnswer): ShoreAnswer =>
  ({ ...a, why: `the ${placeOf(island)} island: ${a.why ?? "refused"}` });

/** Every page of every island in `reach`, as one list, each entry naming its island; an island that mounts no projection lists nothing. */
export async function walkShores(
  reach: readonly ShoreIsland[], ask: (island: ShoreIsland, args: Readonly<Record<string, unknown>>) => Promise<ShoreAnswer>, listArgs: Readonly<Record<string, unknown>>,
): Promise<ShoreAnswer> {
  const pending: Array<Record<string, unknown>> = [], refused: Array<Record<string, unknown>> = [];
  let refusedCount = 0;
  const marks: string[] = [];
  let requestId: string | undefined;
  for (const island of reach) {
    const listed = await readShoreList((a) => ask(island, a), listArgs);
    if (!listed.ok) { if (holdsNoShore(listed)) { marks.push(`${island}:none`); continue; } return refusedAt(island, listed); }
    requestId ??= listed.requestId;
    pending.push(...listed.pending.map((r) => ({ ...r, island })));
    refused.push(...listed.refused.map((r) => ({ ...r, island })));
    refusedCount += listed.refusedCount;
    marks.push(`${island}:${listed.pending.length}`);
  }
  return {
    ok: true, refusal: null, why: null, ...(requestId !== undefined ? { requestId } : {}),
    output: { ok: true, op: "list", pending, pendingCount: pending.length, mark: marks.join(" "), next: null, refused, refusedCount },
  };
}

/** One verb of the house, asked from inside the daemon island under the caller's own reach. */
export type AskHouse = (verb: string, args: Record<string, unknown>) => Promise<Record<string, unknown>>;

/**
 * THE ANSWER `lar:///carriage.disk.reads` DRAWS (`shore-list`): the whole walk, taken inside the house. The daemon island's own
 * shore answers here and every other through `wiki-act`, so each ask meets the gates a terminal's own ask meets. `bag` narrows what
 * the walk read and never rides to an island. A commit that took a pending removal's file rides its entry as `retiredBy`.
 */
export async function shoreListAnswer(args: Readonly<Record<string, unknown>>, ask: AskHouse, retired = pendingReceipts): Promise<Record<string, unknown>> {
  const target = args["target"], bag = args["bag"];
  if (target !== undefined && !/^h?(?:0|[1-9][0-9]*)$/.test(String(target))) throw new VerbRefusal("target-malformed", `target-malformed: target= names a lit face by handle index (2, or h2); "${String(target)}" names none`);
  const face = target === undefined ? undefined : Number(String(target).replace(/^h/, ""));
  const { reach, hat } = shoreReach(readShoreRoster(await ask("shore-islands", {})), face);
  const listed = await walkShores(reach, async (island, a) => {
    const o = island === "daemon" ? await ask(SHORE_VERB, { ...a }) : await ask("wiki-act", { wiki: island.slice(5), verb: SHORE_VERB, args: { ...a } });
    return { ok: o["ok"] === true, output: o, refusal: o["ok"] === true ? null : String(o["refusal"] ?? "shore-answer-unread"), why: o["ok"] === true ? null : String(o["why"] ?? "the island answered in a shape this door cannot read") };
  }, face === undefined || hat ? {} : { face });
  if (!listed.ok) throw new VerbRefusal(listed.refusal!, `${listed.refusal}: ${listed.why}`);
  const inBag = (p: Record<string, unknown>): boolean => typeof bag !== "string" || bag === "" || p["bagId"] === bag || String(p["bagId"]).endsWith(`/bags/${bag}`);
  const kept = (listed.output["pending"] as Array<Record<string, unknown>>).filter(inBag);
  const all = listed.output["refused"] as Array<Record<string, unknown>>, refused = all.filter(inBag);
  // Narrowed to one bag the count reads what the walk named; whole, it reads every file, named or past the page.
  const refusedCount = refused.length === all.length ? Number(listed.output["refusedCount"]) : refused.length;
  const bags = [...new Set(kept.map((p) => String(p["bagId"])))].map((id) => ({ bag: id, count: kept.filter((p) => p["bagId"] === id).length }));
  return { op: "list", pending: withRetiredBy(kept, await retired(kept)), pendingCount: kept.length, bags, refused, refusedCount, ...(face === undefined ? {} : { face }) };
}
