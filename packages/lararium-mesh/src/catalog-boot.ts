/**
 * catalog-boot: the one road a vessel opens its catalog by.
 *
 * A vessel keeps one pointer to its catalog floor. With no pointer, this module founds a blank catalog, flushes it, and only then
 * hands the vessel the url to keep: a pointer written ahead of its document can name a document no store holds. A blank founded
 * over a dead pointer gets kept by the same road, so the next boot opens it. With a pointer, it
 * reads that document. A vessel that may re-found over a dead pointer says the loss aloud first; one that may not lets the failure
 * stand. A vessel hands in only where it differs: where its pointer rests, how it reads a named document and whether it re-founds.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/catalog-boot
 */
import type { AutomergeUrl, DocHandle, Repo } from "@automerge/automerge-repo";
import { emptyLarDoc, type LarDoc } from "./base-doc.js";
import { nameInCatalog } from "./catalog-entry.js";
import { CATALOG_DOC_URI } from "./lar-uris.js";

export interface CatalogBootPorts {
  readonly repo: Pick<Repo, "create" | "flush">;
  /** Who names the floor's own entry. */
  readonly authority: string;
  /** The url this vessel's pointer names; none on a first boot. */
  readonly url: string | null | undefined;
  /** Reads a named catalog, and throws where no copy answers. */
  readonly find: (url: AutomergeUrl) => Promise<DocHandle<LarDoc>>;
  /** Writes the vessel's pointer. */
  readonly keep: (url: AutomergeUrl) => void;
  /** Present, a dead pointer founds a blank catalog and speaks the loss here; absent, the failed read stands. */
  readonly refoundLost?: (message: string) => void;
}

export async function bootCatalog(ports: CatalogBootPorts): Promise<DocHandle<LarDoc>> {
  const found = async (): Promise<DocHandle<LarDoc>> => {
    const handle = await ports.repo.create<LarDoc>(emptyLarDoc());
    await nameInCatalog(handle, CATALOG_DOC_URI, handle.url, {}, ports.authority);
    await ports.repo.flush();
    return handle;
  };
  const foundAndKeep = async (): Promise<DocHandle<LarDoc>> => {
    const handle = await found();
    ports.keep(handle.url);
    return handle;
  };
  if (!ports.url) return foundAndKeep();
  try {
    return await ports.find(ports.url as AutomergeUrl);
  } catch (error) {
    if (!ports.refoundLost) throw error;
    ports.refoundLost(
      `[lararium] DATA-AMNESIA: the persisted catalog doc (${ports.url}) FAILED to load: its local copy stands gone ` +
      `(IndexedDB quota eviction or corruption). Founding a BLANK catalog so the vessel boots; previously registered ` +
      `wikis and recipes stay ABSENT locally until a peer re-sync restores them. Repair or re-admit before relying on ` +
      `local catalog state: ${String(error)}`,
    );
    return foundAndKeep();
  }
}
