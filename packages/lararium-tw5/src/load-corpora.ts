/**
 * load-corpora — the shared catalog-corpus loader, ONE body for both vessels (the node↔browser YIN
 * collapse the saga missed; node + browser carried ~40 byte-identical lines apart from a provenance
 * string + the local-mint factory).
 *
 * Each catalog `corpus:` entry becomes one read-only top-level bag. An entry DECLARING a mesh scale
 * federates via the tideline resolver (`resolveBootDoc` — StillJoining skips its layer, reconciling
 * later, never a blank ghost); an undeclared entry mints local. The per-vessel pieces collapse to a
 * single injected `mintLocalHandle` (each vessel binds its source-aware `waitHandle`) plus the
 * provenance `source`.
 *
 * Home = tw5 (it owns `addReadOnlyLayer` and imports the mesh helpers; mesh cannot import tw5).
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/load-corpora
 */

import { addReadOnlyLayer } from "./vessel-steps.js";
import { CATALOG_CORPUS_PREFIX, parseMeshScale, corpusLarUri, catalogCorpusEntryUri, type MeshScale } from "@lararium/mesh/lar-uris";
import { resolveBootDoc, isStillJoining } from "@lararium/mesh/boot-resolver";
import { corpusBagId, type CompositeStore } from "@lararium/mesh/composite-store";
import { nameInCatalog } from "@lararium/mesh/catalog-entry";
import { tiddlerText, type LarDoc } from "@lararium/mesh/base-doc";
import { type Repo, type DocHandle, type AutomergeUrl } from "@lararium/mesh/automerge";
import { sealedUnopened } from "@lararium/mesh/automerge-doc-store";
import { plainField } from "@lararium/mesh/stored-value";

export interface CorpusLoaderDeps {
  readonly repo: Repo;
  readonly catalogHandle: DocHandle<LarDoc>;
  /** Per-vessel source-aware handle resolver. */
  /** The corpus's own bag rides with its URL: the mint names the document for that bag before any byte moves. */
  readonly mintLocalHandle: (docUrl: string, bagId: string) => Promise<DocHandle<LarDoc>>;
  /** Provenance stamped on the corpus + registry records (`"lararium-seed"` / `"browser-boot"`). */
  readonly source: string;
}

/** Load every catalog `corpus:` entry as a read-only layer on the composite. */
export async function loadCatalogCorpora(deps: CorpusLoaderDeps, composite: CompositeStore): Promise<void> {
  const { repo, catalogHandle, mintLocalHandle, source } = deps;

  const entries = Object.entries(catalogHandle.doc()?.tiddlers ?? {})
    .filter(([uri]) => uri.startsWith(CATALOG_CORPUS_PREFIX))
    .map(([uri, t]) => ({
      id:    uri.slice(CATALOG_CORPUS_PREFIX.length),
      docUrl: tiddlerText(t),
      // a corpus entry MAY declare its federation scale (the residency-bag layer); absent → local.
      scale: parseMeshScale(plainField(t, "scale") as string | undefined),
    }))
    .filter((e): e is { id: string; docUrl: string; scale: MeshScale | undefined } => Boolean(e.docUrl));

  await Promise.all(entries.map(async (entry) => {
    const mount = async (h: DocHandle<LarDoc>): Promise<void> => {
      addReadOnlyLayer(composite, corpusBagId(entry.id), h);

      const cu = corpusLarUri(entry.id);
      const stamp = async (): Promise<void> => {
        await nameInCatalog(h, cu, h.url, {}, source);
    };
    // A SEALED CORPUS HELD READ-ONLY over its own id (`waitHandle`) takes its stamp once its keyed load opens it, never before.
    let stamped: Promise<void> | undefined;
    if (sealedUnopened(h) === undefined) stamped = stamp();
    // Nobody waits on a load that opens later, so a refused stamp ends in the log.
    else void h.whenReady().then(stamp, () => { /* the load never opened: no stamp, nothing written */ })
      .catch((error: unknown) => console.warn(`[corpora] ${entry.id}: the corpus stamp refused: ${String(error)}`));
    const ru = catalogCorpusEntryUri(entry.id);
    // The corpus stamp and the registry entry rest in two documents that stand apart.
    await Promise.all([stamped, nameInCatalog(catalogHandle, ru, entry.docUrl, {}, source)]);
    };
    let h: DocHandle<LarDoc>;
    if (entry.scale) {
      // declared mesh scale → tideline resolver; StillJoining skips (no blank), reconciles later.
      const resolved = await resolveBootDoc<LarDoc>(repo, entry.docUrl as AutomergeUrl, {
        tideline: "mesh-shared", scale: entry.scale, label: `@${entry.id} (joined corpus)`,
      });
      if (isStillJoining(resolved)) { void resolved.ready.then(handle => mount(handle as DocHandle<LarDoc>)).catch((error: unknown) => console.warn(String(error))); return; }
      h = resolved;
    } else {
      h = await mintLocalHandle(entry.docUrl, corpusBagId(entry.id));
    }
    await mount(h);
  }));
}
