/**
 * nalu-out — THE NALU'S OUT GATE: every change of words a wiki's engine makes leaves for the CRDT documents here.
 *
 * `modules/nalu-engine.ts` holds the gate in: a document's change reaches the engine through `applyNalu`, one crest a wave. This holds the
 * way back. The shore (`island-adaptor.ts`) and its drain own WHEN a change leaves and which layer the wiki's cascade names; this module
 * owns HOW one leaves: one wave, one layer, one Automerge change, so no peer reads half of it. The store writes the fields that
 * differ, and in a text the lines that differ, at the reading the hand built on.
 *
 * A DELETE LEAVES AS ANY CHANGE DOES. A wave carries what it writes, what it hides (a kāpae, over a record beneath) and what it takes away.
 *
 * A READING THIS DOCUMENT NEVER HELD holds nobody's words back: the wave leaves as the layer stands. A layer that lost its history
 * (a document rebuilt, a device rejoined) would otherwise refuse one hand for ever.
 *
 * A residency act (`action-handler.ts`: LOAD, MOVE, COPY, promote) changes a page's layer and none of its words, and takes its own road.
 *
 * DAM: no clock, no state.
 */
import type { ChangeOrigin, LarTiddlerRecord, LarTiddlerStore } from "@lararium/mesh/tiddler-store";

/** One wave on its way out: everything it changes in one layer, and the reading (`base`) its hand built on. */
export interface NaluOut {
  readonly bag: string;
  readonly origin: ChangeOrigin;
  readonly puts?: readonly LarTiddlerRecord[];
  readonly tombstones?: readonly string[];
  readonly retracts?: readonly string[];
  readonly base?: readonly string[] | undefined;
  readonly message?: string | undefined;
  /** The records name words that already stand elsewhere, so two devices writing them write one record. */
  readonly born?: true;
}

const unheld = (error: unknown): boolean => error instanceof Error && error.message.includes("requested base contains heads outside this document history");

export async function naluOut(store: { readonly writeFamily: NonNullable<LarTiddlerStore["writeFamily"]> }, { bag, origin, puts = [], tombstones = [], retracts = [], base, message, born }: NaluOut): Promise<void> {
  const leaves = (at?: readonly string[]): Promise<void> => store.writeFamily(puts, tombstones, origin, {
    bag, ...(at ? { base: at } : {}), ...(retracts.length > 0 ? { retracts } : {}), ...(message !== undefined ? { message } : {}), ...(born ? { born } : {}),
  });
  try { await leaves(base); }
  catch (error) {
    if (!base || !unheld(error)) throw error;
    console.warn(`[nalu-out] ${bag} never held the reading ${[...puts.map((record) => record.tiddler.title), ...tombstones, ...retracts].slice(0, 3).join(", ")} built on; the change leaves as the layer stands`);
    await leaves();
  }
}
