/**
 * load-bill — THE BOOT METER'S BILL AS RECORDS: one fact per heavy document, landed in the herm's state plane, where kilo's
 * `compact` pass reads it (lar:///ha.ka.ba/shrine/sprite/agathodaemon #/kulana).
 *
 * A load pays for its document's whole history at its peak (~124 bytes of wasm per operation), and each engine settles at its
 * heaviest single load. The vessel's Repo hears each heavy load (`watchDocumentLoads`); this book turns each reading into ONE
 * fact per document, overwritten in place, naming the bag that carries the document and whether that bag rests sealed. The
 * vessel's herm door lands each fact as a `tiddler-put`; a fact the door could not land waits in the book and lands with the
 * next reading or the next bind. No clock decides: a reading moving lands a fact, and the pass hears the fact moving.
 *
 * Records:
 *   `$:/state/lares/agathodaemon/load/<documentId>` `document`, `bag` (empty where no bag names the document), `sealed` (yes ·
 *       no · empty where unread), `ops`, `changes`, `engine-bytes`, `raised-bytes`, `kairos`, `yin`. YIN: the next reading of
 *       the document overwrites it; a raise clears the state plane, and the next boot's loads lay the bill again.
 */
import type { DocumentLoadReading } from "./island-repo.js";

/** Where the bill rests: the herm's state plane, withheld from every mirror and re-derived at each boot. */
export const LOAD_BILL = "$:/state/lares/agathodaemon/load/";

/** What the vessel knows of a document's bag at the moment the fact lands. */
export interface BillPlace { readonly bag: string | null; readonly sealed: boolean | null }

/** One heavy document's fact. Pure. */
export function loadBillFact(reading: DocumentLoadReading, place: BillPlace): Record<string, string> {
  return {
    title: `${LOAD_BILL}${reading.documentId}`,
    document: reading.documentId,
    bag: place.bag ?? "",
    sealed: place.sealed === null ? "" : place.sealed ? "yes" : "no",
    ops: String(reading.ops),
    changes: String(reading.changes),
    "engine-bytes": reading.engineBytes === null ? "" : String(reading.engineBytes),
    "raised-bytes": reading.raisedBytes === null ? "" : String(reading.raisedBytes),
    kairos: "document-loads",
    yin: "the next load of this document overwrites this fact; a raise clears the state plane",
  };
}

/** The `tiddler-put` one fact rides into the herm wiki. Pure. */
export function loadBillVerb(fact: Record<string, string>): { readonly verb: "tiddler-put"; readonly args: Record<string, string>; readonly requestedBy: string } {
  return { verb: "tiddler-put", args: { ...fact }, requestedBy: "agathodaemon" };
}

/** The door a bound book lands each fact through (the vessel's herm `placeWikiVerb`). */
export type BillLand = (verb: ReturnType<typeof loadBillVerb>) => Promise<unknown>;

export interface LoadBillBook {
  /** A heavy reading: it joins the book (the latest reading per document) and lands where a door stands. */
  hear(reading: DocumentLoadReading): void;
  /** Bind the herm door: every reading the book holds lands through it. */
  bind(land: BillLand): Promise<void>;
  /** The readings the book holds unlanded, by document. */
  owed(): string[];
}

/**
 * The book the vessel keeps: the latest reading per document, landed in order through one chain, so a fact never overtakes a
 * newer one for its document. `place` names the document's bag at landing (the bag map stands later in the boot than the
 * first loads). A landing that fails keeps the reading owed and logs one line; the next reading or bind lands it.
 */
export function loadBillBook(opts: { readonly place: (documentId: string) => BillPlace | Promise<BillPlace>; readonly log?: (line: string) => void }): LoadBillBook {
  const owed = new Map<string, DocumentLoadReading>();
  let land: BillLand | null = null;
  let chain: Promise<void> = Promise.resolve();
  const flush = (): Promise<void> => {
    chain = chain.then(async () => {
      if (land === null) return;
      for (const [documentId, reading] of [...owed]) {
        try {
          await land(loadBillVerb(loadBillFact(reading, await opts.place(documentId))));
          if (owed.get(documentId) === reading) owed.delete(documentId);
        } catch (e) {
          opts.log?.(`[lararium] load bill for ${documentId.slice(0, 12)}… waits: ${e instanceof Error ? e.message : String(e)}`);
          return;
        }
      }
    });
    return chain;
  };
  return {
    hear(reading) { owed.set(reading.documentId, reading); void flush(); },
    bind(door) { land = door; return flush(); },
    owed: () => [...owed.keys()],
  };
}
