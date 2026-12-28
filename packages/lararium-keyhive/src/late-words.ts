/**
 * late-words: a retired wiki stands again where a page reaches its working layer that the retire never saw.
 *
 * A retire empties the wiki's own layers and takes its catalog entry and recipe. Another device may have written a page there
 * meanwhile. The page crosses and rests in the layer, and no entry names the wiki any more. So the daemon keeps each retired wiki's
 * own working layer open and reads it once now and once at every change: one authored page there names a wiki somebody still writes in.
 * The house's effect records name none.
 *
 * The layer's own words answer, and no clock does. Every device of the face reads the same words and writes the same entries.
 *
 * AN EDIT OF A PAGE THE RETIRE ITSELF DELETED STANDS NOWHERE LIVE, so it raises no wiki here. The layer's history keeps it, and the wiki
 * made again under its name gives it back as a draft (`automerge-doc-store/unseen.ts`).
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/late-words
 */
import type { LarDoc } from "@lararium/mesh/base-doc";
import type { DocHandle } from "@lararium/mesh/automerge";
import { retiredWikis, standRetiredWiki } from "@lararium/tw5";
import { ledgerBagsOf, liveRecordSplit } from "./wiki-shell-ports.js";

export interface LateWordsPorts {
  readonly catalog: DocHandle<LarDoc>;
  /** The face's own working layer of a wiki, or null where its home here keeps none. */
  readonly layer: (slug: string) => Promise<DocHandle<LarDoc> | null>;
  readonly fault: (slug: string, error: unknown) => void;
}

/** Watch every retired wiki the catalog names, now and at each change of the catalog or of such a layer. Answers the stop. */
export function watchLateWords({ catalog, layer, fault }: LateWordsPorts): { readonly read: () => Promise<void>; readonly stop: () => void } {
  const heard = new Map<DocHandle<LarDoc>, () => void>();
  let turn: Promise<void> = Promise.resolve(), owed = false, stopped = false;
  const pass = async (): Promise<void> => {
    owed = false;
    for (const wiki of retiredWikis(catalog)) {
      if (stopped) return;
      try {
        const own = await layer(wiki.slug);
        if (!own || stopped) continue;
        if (!heard.has(own)) { own.on("change", heed); heard.set(own, () => { own.off("change", heed); }); }
        if (liveRecordSplit(own.doc(), ledgerBagsOf(wiki.slug, "working")).authored > 0) await standRetiredWiki(catalog, wiki);
      } catch (error) { fault(wiki.slug, error); }
    }
  };
  /** Many changes in one stretch ask for one more pass. */
  const read = (): Promise<void> => { if (!owed) { owed = true; turn = turn.then(pass); } return turn; };
  const heed = (): void => { void read(); };
  catalog.on("change", heed);
  return { read, stop: () => { stopped = true; catalog.off("change", heed); for (const off of heard.values()) off(); heard.clear(); } };
}
