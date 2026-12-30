/**
 * page-notices — WHERE A BROWSER LAYS A NOTICE FOR A PERSON: on every page that shows the wiki it speaks of.
 *
 * A page runs its own engine over its daemon wiki, and reads a wiki beside it through a port a worker serves. A notice laid in a worker
 * nobody reads through reaches nobody, so no worker wakes to take one.
 */
import type { VesselAlertVerbOpts } from "@lararium/tw5";

export interface NoticeRoads {
  /** Every session whose own page stands this wiki. */
  readonly pages: (wikiId: string) => readonly string[];
  readonly onPage: (session: string, notice: VesselAlertVerbOpts) => Promise<unknown>;
  /** Whether a page reads this wiki through a worker's port now. */
  readonly lent: (wikiId: string) => boolean;
  readonly inWorker: (wikiId: string, notice: VesselAlertVerbOpts) => Promise<unknown>;
}

/** Lay one notice everywhere a person reads the wiki. Rejects where it landed nowhere. */
export const layNotice = (roads: NoticeRoads) => async (wikiId: string, notice: VesselAlertVerbOpts): Promise<void> => {
  const laid = await Promise.allSettled([
    ...roads.pages(wikiId).map((session) => roads.onPage(session, notice)),
    ...(roads.lent(wikiId) ? [roads.inWorker(wikiId, notice)] : []),
  ]);
  if (!laid.some(({ status }) => status === "fulfilled")) throw new Error(`no page shows ${wikiId}`);
};
