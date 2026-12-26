/**
 * bag-census-handler — `lares bag census <bag-url> [top=<n>]`: WHICH RECORDS HOLD ONE BAG'S HISTORY, RANKED BY WHAT A LOAD PAYS.
 *
 * The heavy-load meter names a document and its op count; the op count bills a whole-scalar version as one op, so it cannot
 * name the records that lift the engine (lar:///ha.ka.ba/memory/finding/oom-root-2026-12-17). This verb reads the bag's own
 * document, resolved by name (a device slot through the vessel state under the face that owns it, every
 * other bag through the catalog), and answers `censusRecordHistory` over its change graph: per title the changes, ops, body
 * versions, history characters, the estimated load bytes, and the last writer.
 *
 * READ-ONLY. It writes no record and moves no pointer, so it needs no grant; it runs on the mounted face's
 * documents, so it stands behind the daemon's content fence like every verb that reads them.
 */
import type { Repo, AutomergeUrl } from "@lararium/mesh/automerge";
import { censusRecordHistory, SCALAR_LOAD_BYTES_PER_CHAR, TEXT_LOAD_BYTES_PER_CHAR, type HistoryCensus } from "@lararium/mesh/history-census";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import type { CatalogAccessor } from "./catalog-accessor.js";
import type { VerbReactor } from "./verb-dispatcher.js";
import { stringArg } from "./handler-args.js";
import { AUDIT_ARRAY_CAP } from "./verb-vm.js";

/** Where the daemon wiki's device slots stand: their names rest in the vessel state, never the catalog. */
const DEVICE_SLOT_PREFIX = "lar:///ha.ka.ba/wikis/daemon/";

export const CENSUS_UNRESOLVED = "bag-census-unresolved";
export const CENSUS_UNOPENED = "bag-census-unopened";
/** The ranking's default cut: the census reads every title, and answers the heaviest this many. */
export const CENSUS_TOP = AUDIT_ARRAY_CAP;

export interface BagCensusOptions {
  readonly repo: Pick<Repo, "find">;
  readonly catalog: Pick<CatalogAccessor, "urlOf">;
  /** The document the vessel state names for a device slot (`wikis/daemon/<kind>`) under the worn face, or null. */
  readonly slotUrl?: (bagUrl: string) => Promise<string | null>;
}

export interface BagCensusAnswer extends HistoryCensus {
  readonly bagUrl: string;
  readonly docUrl: string;
  readonly rates: { readonly scalarBytesPerChar: number; readonly textBytesPerChar: number };
}

/** The document a bag's name resolves to: a device slot through the vessel state, every other bag through the catalog. */
export async function censusDocUrl(opts: BagCensusOptions, bagUrl: string): Promise<string> {
  if (bagUrl.startsWith(DEVICE_SLOT_PREFIX) && bagUrl.length > DEVICE_SLOT_PREFIX.length) {
    const named = await opts.slotUrl?.(bagUrl) ?? null;
    if (!named) throw new VerbRefusal(CENSUS_UNRESOLVED, `${CENSUS_UNRESOLVED}: ${bagUrl} names a device slot, and this island names no document for it under a seated face. Nothing read.`);
    return named;
  }
  const url = await opts.catalog.urlOf(bagUrl);
  if (!url) throw new VerbRefusal(CENSUS_UNRESOLVED, `${CENSUS_UNRESOLVED}: no catalog entry names a document for ${bagUrl}. Nothing read.`);
  return url;
}

/** Parse `top`: absent reads the default cut, `all` or `0` reads every title. */
export function censusTop(raw: unknown): number | undefined {
  if (raw === undefined || raw === null || raw === "") return CENSUS_TOP;
  if (raw === "all" || raw === 0 || raw === "0") return undefined;
  const n = typeof raw === "number" ? raw : Number(raw);
  return Number.isInteger(n) && n > 0 ? n : CENSUS_TOP;
}

export function makeBagCensusReactor(opts: BagCensusOptions): VerbReactor {
  return async (args) => {
    const bagUrl = stringArg(args, "bagUrl");
    if (!bagUrl) throw new Error("bag-census: args.bagUrl names no bag (give the bag's lar: URI)");
    const docUrl = await censusDocUrl(opts, bagUrl);
    const handle = await opts.repo.find<unknown>(docUrl as AutomergeUrl);
    const doc = handle.doc();
    if (doc === undefined || doc === null) throw new VerbRefusal(CENSUS_UNOPENED, `${CENSUS_UNOPENED}: ${bagUrl}'s document (${docUrl}) did not open. Nothing read.`);
    const top = censusTop((args as Record<string, unknown>)["top"]);
    const census = censusRecordHistory(doc as never, top !== undefined ? { top } : {});
    const answer: BagCensusAnswer = {
      bagUrl,
      docUrl,
      rates: { scalarBytesPerChar: SCALAR_LOAD_BYTES_PER_CHAR, textBytesPerChar: TEXT_LOAD_BYTES_PER_CHAR },
      ...census,
    };
    return answer as unknown as Record<string, unknown>;
  };
}
