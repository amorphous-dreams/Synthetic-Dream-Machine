/** Stand a vessel-local daemon canon for a worn face: the node and the browser vessel share this one door. The vessel's
 *  fixed-title state (`vessel-state`, its secret home) names the canon; the face still seals it. */
import type { DocHandle, Repo } from "@automerge/automerge-repo";
import { parseAutomergeUrl, type AutomergeUrl } from "@automerge/automerge-repo";
import { emptyLarDoc, tiddlerText, type LarDoc } from "./base-doc.js";
import { daemonCanonTitle } from "./device-daemon-docs.js";
import { nameInCatalog, oneMaking } from "./catalog-entry.js";
import { ownEntry } from "./stored-value.js";
import { daemonFaceCanonBag } from "./wiki-recipe.js";

/** The daemon canon for this face and vessel. */
export interface FaceDaemonCanon {
  readonly bagId: string;
  readonly url: string;
  readonly documentId: string;
}

/**
 * Reopen or mint the document named in the vessel's fixed-title state.
 *
 * A REOPEN NAMES, IT NEVER READS. A restart's load of the canon waits on the daemon island's door, which opens only after
 * the composition this stand serves; awaiting the document here would hold the composition on itself.
 */
export async function standFaceDaemonCanon(opts: {
  readonly repo: Repo;
  /** The vessel's fixed-title state (its secret home). */
  readonly state: Pick<DocHandle<LarDoc>, "doc" | "change">;
  readonly faceRelation: string;
}): Promise<FaceDaemonCanon> {
  const bagId = daemonFaceCanonBag(opts.faceRelation);
  const title = daemonCanonTitle(opts.faceRelation);
  const named = tiddlerText(ownEntry(opts.state.doc()?.tiddlers, title));
  if (named && named.startsWith("automerge:")) return { bagId, url: named, documentId: parseAutomergeUrl(named as AutomergeUrl).documentId };
  return oneMaking(opts.repo, title, async () => {
    const handle = await opts.repo.create<LarDoc>(emptyLarDoc());
    await nameInCatalog(opts.state, title, handle.url, { kind: "registry" }, "daemon-face-canon");
    return { bagId, url: handle.url, documentId: handle.documentId };
  });
}
