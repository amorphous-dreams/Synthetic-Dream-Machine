/**
 * layer-feed: the words of one layer go on to another, record by record, and neither layer opens as a document.
 *
 * A gathered camp (`gather-twins`) takes every word of the camps it gathers, late ones too. The store hands over the records that rest,
 * then each one that arrives, and knows the ones it already holds, so a second start writes nothing and no mark says how far a feed came.
 *
 * ONE WAY. Nothing of the gathered layer reaches the layers that feed it.
 *
 * BOTH LAYERS BEGAN FROM ONE FIRST CHANGE, OR NOTHING CROSSES (`begin-layer`). A record with no parent names a beginning; any beginning
 * but the shared one would hide a whole list of pages, so the feed refuses by name before it hands over a batch that holds one.
 *
 * Isomorphic: no node: imports, no DOM, no clock.
 * Meme: lar:///ha.ka.ba/lararium/mesh/begin-layer
 */
import { FIRST_CHANGE } from "./begin-layer.js";
import { addressOfDocument } from "./automerge-repo.js";
import { readBundle, type DocumentBackend, type DocumentRecord, type DocumentSession } from "./document-backend.js";
import { documentIdOfUrl } from "./document-id.js";
import { VerbRefusal } from "./verb-refusal.js";

/** The beginnings a record holds: its own where it names no parent, or those folded inside it. */
const beginnings = (record: DocumentRecord): readonly string[] =>
  record.kind === "commit" ? (record.parents.length === 0 ? [String(record.id)] : [])
    : record.boundary.length > 0 ? [] : readBundle(record.blob).changes.filter((change) => change.deps.length === 0).map((change) => change.hash);

export interface LayerFeeds {
  /**
   * Feed the layer at `on` from the one at `out`, from here on. Settles once every word this device can read of `out` right then stands in
   * `on`: a layer whose face rests dark may show nothing yet, and its words follow once it lights. Refuses where the feed ended sooner.
   * Called once more while the feed stands, it changes nothing; called after it fell, it begins a fresh one.
   */
  feed(out: string, on: string): Promise<void>;
  /** Stop every feed out of a layer; what crossed stays. */
  stop(out: string): void;
  close(): void;
}

/** `fell` hears of a feed that ended after it rested, unless somebody stopped it, and why: an error, or null where the store ended it. */
export function layerFeeds(backend: Pick<DocumentBackend, "open" | "store">, fell: (out: string, on: string, error: unknown) => void): LayerFeeds {
  const standing = new Map<string, { readonly out: string; readonly session: DocumentSession; readonly rests: Promise<void> }>();
  const end = (key: string): void => { const held = standing.get(key); standing.delete(key); void held?.session.close(); };
  return {
    feed(out, on) {
      const key = `${out} ${on}`, held = standing.get(key);
      if (held) return held.rests;
      const to = addressOfDocument(documentIdOfUrl(on)!), session = backend.open(addressOfDocument(documentIdOfUrl(out)!));
      const run = async (loaded: () => void): Promise<void> => {
        for await (const event of session.events) {
          if (standing.get(key)?.session !== session) return;
          if (event.type === "failure") throw event.error;
          if (event.type === "local-load-complete") loaded();
          if (event.type !== "records") continue;
          if (event.records.some((record) => beginnings(record).some((one) => one !== FIRST_CHANGE)))
            throw new VerbRefusal("layer-begun-apart", "a layer began by a first change of its own; taking its words in would hide one whole list of pages");
          await backend.store(to, event.records);
        }
      };
      let rested = false;
      const rests = new Promise<void>((resolve, reject) => {
        const over = (error: unknown): void => {
          const stood = standing.get(key)?.session === session;
          if (stood) end(key);
          if (!rested) reject(error ?? new VerbRefusal("feed-ended", "the feed ended before the words that rest had crossed; the next call begins it afresh"));
          else if (stood) fell(out, on, error);
        };
        queueMicrotask(() => void run(() => { rested = true; resolve(); }).then(() => over(null), over));
      });
      rests.catch(() => {});   // whoever asked hears it; a feed nobody waits on ends no process
      standing.set(key, { out, session, rests });
      return rests;
    },
    stop(out) { for (const [key, held] of [...standing]) if (held.out === out) end(key); },
    close() { for (const key of [...standing.keys()]) end(key); },
  };
}
