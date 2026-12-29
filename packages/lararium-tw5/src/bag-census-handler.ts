/**
 * bag-census-handler — WHICH RECORDS HOLD ONE BAG'S HISTORY, RANKED BY WHAT A LOAD PAYS: the ask `lar:///carriage.bag.ranks` seats.
 *
 * The heavy-load meter names a document and its op count; the op count bills a whole-scalar version as one op, so it cannot
 * name the records that lift the engine (lar:///ha.ka.ba/memory/finding/oom-root-2026-12-17). This verb reads the bag's own
 * document, resolved by name (a daemon layer at the address its face's private name computes, every other bag through the
 * catalog), and answers `censusRecordHistory` over its change graph. Opening a document takes a wait no
 * filter can take, so the call road awaits this answer and the card's page draws it as `answer`; no wiki holds it.
 *
 * READ-ONLY. It writes no record and moves no pointer; it stands behind the daemon's content fence like every verb that reads
 * the mounted face's documents, and any asker but a person's hand shows a read cap on the bag it names.
 */
import type { Repo, AutomergeUrl } from "@lararium/mesh/automerge";
import { censusRecordHistory, ROOT_TITLE, SCALAR_LOAD_BYTES_PER_CHAR, TEXT_LOAD_BYTES_PER_CHAR, type HistoryCensus } from "@lararium/mesh/history-census";
import { askerRefusal } from "@lararium/mesh/hand-refusal";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import type { CatalogAccessor } from "./catalog-accessor.js";
import type { VerbContext, VerbReactor } from "./verb-dispatcher.js";
import { stringArg } from "./handler-args.js";

/** Where the daemon wiki's layers stand: each at an address its face's private name computes, never in the catalog. */
const DAEMON_LAYER_PREFIX = "lar:///ha.ka.ba/wikis/daemon/";

export const CENSUS_UNRESOLVED = "bag-census-unresolved";
export const CENSUS_UNOPENED = "bag-census-unopened";
/** The census reads every title and ranks the heaviest `top`: this many where none is named, and never more than one page draws. */
const CENSUS_TOP = 32, CENSUS_MOST = 200;

export interface BagCensusOptions {
  readonly repo: Pick<Repo, "find">;
  readonly catalog: Pick<CatalogAccessor, "urlOf">;
  /** The worn face's document of a daemon layer (`wikis/daemon/<kind>`), or null. */
  readonly slotUrl?: (bagUrl: string) => Promise<string | null>;
}

export interface BagCensusAnswer extends HistoryCensus {
  readonly bagUrl: string;
  readonly docUrl: string;
  /** Titles the ranking left out. */
  readonly unranked: number;
  readonly rates: { readonly scalarBytesPerChar: number; readonly textBytesPerChar: number };
}

/** The document a bag's name resolves to: a daemon layer at its computed address, every other bag through the catalog. */
export async function censusDocUrl(opts: BagCensusOptions, bagUrl: string): Promise<string> {
  if (bagUrl.startsWith(DAEMON_LAYER_PREFIX) && bagUrl.length > DAEMON_LAYER_PREFIX.length) {
    const named = await opts.slotUrl?.(bagUrl) ?? null;
    if (!named) throw new VerbRefusal(CENSUS_UNRESOLVED, `${CENSUS_UNRESOLVED}: ${bagUrl} names a daemon layer, and this island names no document for it under a seated face. Nothing read.`);
    return named;
  }
  const url = await opts.catalog.urlOf(bagUrl);
  if (!url) throw new VerbRefusal(CENSUS_UNRESOLVED, `${CENSUS_UNRESOLVED}: no catalog entry names a document for ${bagUrl}. Nothing read.`);
  return url;
}

/** THE CENSUS'S ONE CAP, asked where a verifier stands: any asker but a person's hand shows a read cap on the bag it names. Answers that bag. */
export async function admitCensus(args: Readonly<Record<string, unknown>>, ctx: Pick<VerbContext, "asker" | "cap">): Promise<string> {
  const bagUrl = stringArg(args, "bagUrl");
  if (!bagUrl) throw new Error("bag-census: args.bagUrl names no bag (give the bag's lar: URI)");
  if (askerRefusal(ctx.asker) !== null) {
    const proof = await ctx.cap("read", bagUrl);
    if (!proof.ok) throw new VerbRefusal("cap-denied", `cap-denied: read on ${bagUrl} required (${proof.reason ?? "no reason"}). Nothing read.`);
  }
  return bagUrl;
}

export function makeBagCensusReactor(opts: BagCensusOptions): VerbReactor {
  return async (args, ctx) => {
    const bagUrl = await admitCensus(args, ctx);
    const docUrl = await censusDocUrl(opts, bagUrl);
    const handle = await opts.repo.find<unknown>(docUrl as AutomergeUrl);
    const doc = handle.doc();
    if (doc === undefined || doc === null) throw new VerbRefusal(CENSUS_UNOPENED, `${CENSUS_UNOPENED}: ${bagUrl}'s document (${docUrl}) did not open. Nothing read.`);
    const named = args["top"], top = typeof named === "number" && named > 0 ? Math.min(named, CENSUS_MOST) : CENSUS_TOP;
    const census = censusRecordHistory(doc as never, { top });
    const answer: BagCensusAnswer = {
      bagUrl,
      docUrl,
      unranked: census.titles - census.ranked.filter((r) => r.title !== ROOT_TITLE).length,
      rates: { scalarBytesPerChar: SCALAR_LOAD_BYTES_PER_CHAR, textBytesPerChar: TEXT_LOAD_BYTES_PER_CHAR },
      ...census,
    };
    return answer as unknown as Record<string, unknown>;
  };
}
