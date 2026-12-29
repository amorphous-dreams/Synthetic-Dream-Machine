/**
 * worn-catalog: the worn face's own catalog, laid over the vessel's floor catalog, on every vessel.
 *
 * The floor's catalog names public entries. Each entry a face owns (its planes, its wikis, the shares it holds) rests in the
 * document its address secret derives, in that face's own home. Two moments: `expectWornCatalog` names the document and keeps every
 * face entry written from there on in memory, off the floor; `stand` opens it, lands those entries, and moves over any face entry
 * the floor still held. A vessel whose home already stands does both at once.
 *
 * A FACE'S OWN OPENING FOUNDS ITS CATALOG: its wear, or its first light beside a worn face (`foundFaceCatalog`). The address and the
 * blank first bytes both compute, so a face that joined from another device begins the same document here, and what that device wrote
 * merges into it. A reader that finds none here learns that none rests here, never that the face holds none.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/worn-catalog
 */
import type { DocHandle, Repo } from "@automerge/automerge-repo";
import type { LarDoc } from "./base-doc.js";
import { catalogEntryHalf, catalogViewOf, faceCatalogDocUrl, liftFaceCatalogEntries, openFaceCatalog, standLitFaceCatalog } from "./catalog-view.js";
import { hexToBytes } from "./crypto.js";
import { documentIdOfUrl } from "./document-id.js";
import { ownEntry } from "./stored-value.js";

export interface WornCatalogPorts {
  readonly repo: Repo;
  /** Says the document begins in the worn face's home, ahead of its first word. */
  readonly begins: (documentId: string) => void | Promise<void>;
  /** Wraps the open where a vessel names its boot waits. */
  readonly waits?: (open: Promise<DocHandle<LarDoc>>) => Promise<DocHandle<LarDoc>>;
  readonly log?: (line: string) => void;
}

/**
 * Open the catalog a face's address secret names, begun in that face's own home where none rests here yet. A vessel runs this as it
 * lights a face beside the worn one, ahead of any reader.
 */
export async function foundFaceCatalog(secretHex: string, { repo, begins }: Pick<WornCatalogPorts, "repo" | "begins">): Promise<DocHandle<LarDoc>> {
  const secret = hexToBytes(secretHex);
  try {
    const url = faceCatalogDocUrl(secret);
    await begins(documentIdOfUrl(url)!);
    return await openFaceCatalog(repo, url, secret);
  } finally { secret.fill(0); }
}

export interface WornCatalog {
  readonly url: string;
  readonly documentId: string;
  /** Opens the catalog and lays it over the floor. Answers what takes it off again. */
  stand(ports: WornCatalogPorts): Promise<() => void>;
}

/** Name the worn face's catalog behind `catalog`, or null where that handle reads the floor alone or a face stands there already. */
export function expectWornCatalog(catalog: DocHandle<LarDoc>, secretHex: string): WornCatalog | null {
  const view = catalogViewOf(catalog);
  if (!view || view.faceHandle()) return null;
  const withSecret = <T>(read: (secret: Uint8Array) => T): T => { const secret = hexToBytes(secretHex); try { return read(secret); } finally { secret.fill(0); } };
  const url = withSecret(faceCatalogDocUrl), documentId = documentIdOfUrl(url)!;
  view.expectFace();
  return {
    url, documentId,
    stand: async ({ repo, begins, waits = (open) => open, log = () => {} }) => {
      const face = await waits(foundFaceCatalog(secretHex, { repo, begins }));
      await view.bindFace(face);
      // The floor lets go only of what rests: the face's change flushes into its own home first.
      const moved = await liftFaceCatalogEntries(view.floorHandle, face, { restsSealed: async () => { await repo.flush([face.documentId]); return true; } });
      const floor = view.floorHandle.doc()?.tiddlers;
      if (moved.length) log(`[catalog] ${moved.length} face entry(s) left the floor for the face's own catalog`);
      else if (Object.keys(floor ?? {}).some((title) => catalogEntryHalf(title, ownEntry(floor, title) as never) === "face")) log("[catalog] the face's entries reached no rest; the floor keeps them for the next lift");
      const unstand = standLitFaceCatalog(catalog.url, face.url);
      log(`[catalog] the face's own catalog stands: ${face.url}`);
      return () => { unstand(); void view.bindFace(null); };
    },
  };
}
