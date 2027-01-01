/**
 * handed-bags — a face's home learns which locks its catalog's handed-over bags and wiki layers stand under.
 *
 * A SHARE RESTS THE LOCKS IN THE GRANTEE'S ENTRY (`share-apply`), so the catalog carries them to every device of the face and
 * through every restart. A home trusts a lock only where its own circle wrote it or somebody said so (`handed`); this says so,
 * once at the stand and again whenever the catalog changes, so a seat that lands later opens the words under it.
 *
 * A HOME THAT CLAIMS A LAYER AND TRUSTS NO LOCK ON IT counts none of its words, and still answers that it holds the document. So every
 * lit face gets its locks said as it lights, worn or beside the worn one, ahead of anybody who opens the wiki.
 *
 * It seats nobody and begins no document.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/hive-port
 */
import type { DocHandle } from "@lararium/mesh/automerge";
import { tiddlerText, type LarDoc } from "@lararium/mesh/base-doc";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { storedDeleted } from "@lararium/mesh/stored-value";
import { sharedWikiSlugs, sharedWikiStores } from "@lararium/mesh/wiki-stores";
import type { HiveDoor } from "./hive-port.js";
import { handedLocks } from "./share-apply.js";

/** Say the locks of every handed-over bag and shared wiki layer to the face's home. Answers how many documents it named. */
export async function sayHandedBags(catalog: LarDoc | null | undefined, door: Pick<HiveDoor, "handed">): Promise<number> {
  let said = 0;
  for (const entry of Object.values(catalog?.tiddlers ?? {})) {
    if (storedDeleted(entry)) continue;
    const locks = handedLocks(entry), id = documentIdOfUrl(tiddlerText(entry as never) ?? "");
    if (locks === null || locks.length === 0 || id === null) continue;
    await door.handed(id, locks);
    said++;
  }
  for (const slug of sharedWikiSlugs(catalog)) for (const { documentId, locks } of [...sharedWikiStores(catalog, slug).values()].flat()) {
    if (locks.length === 0) continue;
    await door.handed(documentId, locks);
    said++;
  }
  return said;
}

/** Say them now and after every change of the catalog. Answers the act that stops listening. */
export async function followHandedBags(catalog: DocHandle<LarDoc>, door: () => Promise<Pick<HiveDoor, "handed">>, onFault: (error: unknown) => void = () => {}): Promise<() => void> {
  const say = (): void => { void door().then((d) => sayHandedBags(catalog.doc(), d)).catch(onFault); };
  await sayHandedBags(catalog.doc(), await door());
  catalog.on("change", say);
  return () => { catalog.off("change", say); };
}
