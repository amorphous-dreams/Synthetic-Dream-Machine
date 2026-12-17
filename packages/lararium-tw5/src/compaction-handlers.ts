/**
 * compaction-handlers — DXOS-style snapshot-restart on a bag.
 *
 * The only local-first CRDT mechanism that actually bounds history. Mints
 * a NEW Automerge doc with the source bag's current materialized tiddlers
 * (no history); updates catalog oracle + composite layer to point at the
 * new doc; old doc remains in the repo (operator prunes later via OS-level
 * means or future GC sprint).
 *
 * Lossy by design. Pre-Epoch vessels that haven't synced through cannot
 * reconstruct the change graph from the new doc alone — they'd need the
 * old doc URL to recover. Acceptable at hobbyist scale per operator's
 * named version-bump-with-migration policy.
 *
 * Cassandra-derived rule honored: tombstones (records with deleted=true)
 * survive the Epoch. They migrate as first-class state, not history. A
 * tiddler deleted in bag-H to unshadow bag-L's copy must persist after
 * the Epoch or the deletion gets lost on restart.
 */

import type { Repo, AutomergeUrl } from "@lararium/mesh/automerge";
import { plainEntries, plainRecordOrNull, ownEntry } from "@lararium/mesh/stored-value";
import { storedRecord } from "@lararium/mesh/stored-record";
import { type LarDoc, emptyLarDoc } from "@lararium/mesh/base-doc";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { mkDaemonResidencyOp, mkDaemonWikiAlert } from "@lararium/mesh/island-protocol";
import { wikiBagUri } from "@lararium/mesh/wiki-recipe";
import { recipeUri } from "@lararium/mesh/lar-uris";
import { bagStackFromRec } from "@lararium/mesh/bag-stack-from-rec";
import { catalogEntryHalf, isVeilBagEntry } from "@lararium/mesh/catalog-view";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { COMPACT_SEALED, COMPACT_UNCATALOGUED } from "./compact-pass.js";
import type { StoredLarRecord } from "@lararium/mesh/stored-value";
import type { VerbReactor } from "./verb-dispatcher.js";
import type { CatalogAccessor } from "./catalog-accessor.js";
import type { ResidencyOpPost } from "./worker-data-verbs.js";
import { stringArg, makeRequestId } from "./handler-args.js";

export interface EpochHandlerOptions {
  readonly repo:    Repo;
  /** Catalog accessor — updates the oracle tiddler that points at the bag's
   *  Automerge doc URL, via the registry doc (access≠load). */
  readonly catalog: CatalogAccessor;
  /** Poster for worker→main commands — residency-op (register-cold) + wiki-alert
   *  (reboot-pending notice to affected live islands). */
  readonly post:    ResidencyOpPost;
}

/**
 * `lares bag compact <bag-url>` — snapshot-restart a single bag.
 *
 * Steps (pono web3 — daemon holds ACCESS, never reaches into a mounted wiki):
 *   1. Resolve old Automerge URL via the catalog accessor (access≠load); refuse a bag no entry names
 *      (`bag-compact-uncatalogued`) and a bag that rests sealed (`bag-compact-sealed`, `compactRestsSealed`).
 *   2. Open old doc; read all tiddlers (including tombstones).
 *   3. Mint new LarDoc with the materialized tiddler set.
 *   4. Update the catalog oracle tiddler's text to the new doc URL.
 *
 * The change SYNCS to every island holding the bag; each reconciles on its own
 * cadence (live recipe-watch is F-arc; today, next boot). The daemon does NOT
 * hot-swap any running wiki's composite layer (a web2 shape). Residency
 * needs no re-pin: the manager keys by the bag's lar-URI, which is unchanged
 * across the epoch (only the doc the oracle points at moves).
 *
 * Returns { bagUrl, oldDocUrl, newDocUrl, tiddlerCount, tombstoneCount }.
 */
export { COMPACT_SEALED, COMPACT_UNCATALOGUED };

/**
 * Whether a bag's catalog entry names a SEALED rest: an entry on a face's half (every wiki content store rests sealed under its
 * face) or a veil entry (filed under the floor's rest key). Pure.
 */
export function compactRestsSealed(bagUrl: string, entry: StoredLarRecord | null): boolean {
  if (entry !== null && isVeilBagEntry(bagUrl, entry)) return true;
  return catalogEntryHalf(bagUrl, entry) === "face";
}

/** The `bag-compact` reactor — the verb an operator types, and the `authority` a compacted record
 *  carries. The module carries the mechanism's own word too: a filename holding the RESERVED word would
 *  make every grep for the fencing epoch land on a history cut. */
export function makeCompactBagReactor(opts: EpochHandlerOptions): VerbReactor {
  return async (args) => {
    const bagUrl = stringArg(args, "bagUrl");
    if (!bagUrl) throw new Error("args.bagUrl is required");

    // Find the oracle for the bag — the bag→doc-URL mapping is a catalog
    // registry entry, read via the accessor (access≠load), not the composite.
    const oldDocUrl = await opts.catalog.urlOf(bagUrl);
    if (!oldDocUrl) {
      throw new VerbRefusal(COMPACT_UNCATALOGUED, `${COMPACT_UNCATALOGUED}: no catalog entry names a document for ${bagUrl} (a face's working or draft slot resolves through its slot binding, never the catalog), so this road cannot repoint it. Nothing moved.`);
    }
    // A SEALED BAG REFUSES BY NAME. The sealed rest signs each save under the session that booked the document's change; this
    // road mints its document under no session, so the minted document's saves would wait in memory alone (`save-unbooked`)
    // while the oracle already points at it, and a stop would drop the bag's whole state.
    const entry = await opts.catalog.recordOf(bagUrl);
    if (compactRestsSealed(bagUrl, entry ? storedRecord(entry) as unknown as StoredLarRecord : null)) {
      throw new VerbRefusal(COMPACT_SEALED, `${COMPACT_SEALED}: ${bagUrl} rests sealed, and this road mints its document under no session, so the sealed rest could not seal a save of it. Nothing moved.`);
    }

    // Open the doc under compaction; enumerate every tiddler, tombstones included.
    const oldHandle = await opts.repo.find<LarDoc>(oldDocUrl as AutomergeUrl);
    await oldHandle.whenReady();
    const oldDoc   = oldHandle.doc();
    const oldEntry = plainEntries(oldDoc?.tiddlers);

    let tiddlerCount   = 0;
    let tombstoneCount = 0;

    // Mint a fresh doc and populate it with the materialized state.
    const newHandle = opts.repo.create<LarDoc>(emptyLarDoc());
    await newHandle.whenReady();
    newHandle.change((doc) => {
      for (const [title, rec] of oldEntry) {
        // Honor the Cassandra rule: tombstones survive Epochs as first-class
        // state. Carry deleted flag forward unchanged.
        doc.tiddlers[title] = storedRecord(rec);
        if (rec.meta?.deleted) tombstoneCount++;
        else             tiddlerCount++;
      }
    });

    // Update the catalog oracle tiddler. Reached through the registry doc —
    // same pattern as wiki-init's oracle write.
    const catalogHandle = await opts.catalog.handle();
    catalogHandle.change((doc) => {
      const existing = plainRecordOrNull(ownEntry(doc.tiddlers, bagUrl));
      doc.tiddlers[bagUrl] = storedRecord({
        tiddler: {
          ...(existing?.tiddler ?? { title: bagUrl }),
          title: bagUrl,
          text: newHandle.url,
          "epoch-at": new Date().toISOString(),
          "epoch-prev": oldDocUrl,
        },
        meta: {
          ...(existing?.meta ?? {}),
          authority: existing?.meta?.authority ?? "lares-cli:bag-compact",
        },
      });
    });

    // No live-composite layer swap, no residency re-pin: the oracle change syncs;
    // islands reconcile on their own; the manager keys by the unchanged bag lar-URI.

    // Reboot-pending: one bag → many wikis. Scan the catalog registry's recipes for those whose
    // bag-stack includes this bag, and alert each (main skips unmounted ones). The
    // oracle points at the compacted doc, while a live island holds the doc it compacted mounted.
    const alertedWikis = await alertWikisUsingBag(opts, bagUrl, "bag-compact");

    return {
      bagUrl,
      oldDocUrl,
      alertedWikis,
      newDocUrl:    newHandle.url,
      tiddlerCount,
      tombstoneCount,
      note: "old doc retained in repo; floor change syncs to islands (reconcile on next boot / F-arc live-watch); prune via OS-level means or future GC",
    };
  };
}

// ---------------------------------------------------------------------------
// rotate-recipe — Nix-generations stack rotation
// ---------------------------------------------------------------------------
//
// Whole-wiki "fresh start" lever. Composes Epoch (mint new canonical doc)
// with recipe mutation (insert old canonical as a previous-canon underlay
// slot at lower priority). Operator wants a clean canonical surface but
// keeps the superseded canon accessible read-only, addressed by its own document id
// and linked to the canon it followed (`rotated-from`): no counter orders them.

export type RotateRecipeOptions = EpochHandlerOptions;

/**
 * `lares wiki rotate-recipe <slug>` — fresh canonical, old retained as
 * previous-canon underlay.
 *
 * Steps:
 *   1. Mint a NEW canonical Automerge doc (fresh, empty).
 *   2. Name the previous-canon underlay by the superseded doc's own id: wikiBagUri/canon/<documentId>.
 *   3. Update catalog: wiki oracle's text → new doc URL; mint a
 *      previous-canon oracle whose text → old doc URL.
 *   4. Mutate recipe: keep wiki URI in stack at the same position
 *      (now points at new doc); insert previous-canon URI just BELOW
 *      it (lower priority). Earlier canons stay as deeper underlays,
 *      each linked to the one before it by `rotated-from`.
 *   5. Re-pin residency for both URIs.
 *
 * Draft-drain into new canonical is deferred to F-arc routing rules.
 * Today the draft layer continues unchanged; operator can lift
 * draft → new canonical via residency ACTION verbs (`lares lar:///carriage.bag.moves`, `carriage.record.adds`, `carriage.bag.copies`).
 */
export function makeRotateRecipeReactor(opts: RotateRecipeOptions): VerbReactor {
  return async (args) => {
    const slug = stringArg(args, "slug");
    if (!slug) throw new Error("args.slug is required");

    const wikiKey     = wikiBagUri(slug);
    const recipeTitle = recipeUri("catalog", slug);

    const recipeRec = await opts.catalog.recordOf(recipeTitle);
    if (!recipeRec) throw new Error(`recipe not found for "${slug}" — run \`lares wiki init ${slug}\` first`);

    // Wiki oracle lives in the catalog registry — accessor read (recipe above stays
    // composite, it lives in the lararium bag, a real load layer).
    const oldDocUrl = await opts.catalog.urlOf(wikiKey);
    if (!oldDocUrl) throw new Error(`wiki catalog entry missing for "${slug}"`);

    // Name the previous canon by the superseded document's own id: the address the bytes already carry, never a count of
    // rotations. The canon it followed (if any) rides as its `rotated-from` link, so the chain orders the canons.
    const stack   = bagStackFromRec(recipeRec);
    const previousCanonUri = `${wikiKey}/canon/${oldDocUrl.replace(/^automerge:/, "")}`;
    if (stack.includes(previousCanonUri)) throw new Error(`"${slug}" already holds ${previousCanonUri} as a previous canon`);

    // Mint fresh canonical doc.
    const newHandle = opts.repo.create<LarDoc>(emptyLarDoc());
    await newHandle.whenReady();

    // Update catalog: wiki oracle → new URL; previous-canon oracle → old URL.
    const catalogHandle = await opts.catalog.handle();
    catalogHandle.change((doc) => {
      const tiddlers = doc.tiddlers;
      const existingWiki = plainRecordOrNull(ownEntry(tiddlers, wikiKey));
      const followed = typeof existingWiki?.tiddler?.["rotated-from"] === "string" ? existingWiki.tiddler["rotated-from"] as string : null;
      tiddlers[wikiKey] = storedRecord({
        tiddler: {
          ...(existingWiki?.tiddler ?? { title: wikiKey }),
          title: wikiKey,
          text: newHandle.url,
          "rotated-at": new Date().toISOString(),
          "rotated-prev": oldDocUrl,
          "rotated-from": previousCanonUri,
        },
        meta: {
          ...(existingWiki?.meta ?? {}),
          authority: existingWiki?.meta?.authority ?? "lares-cli:rotate-recipe",
        },
      });
      tiddlers[previousCanonUri] = storedLarRecord(previousCanonUri, {
        text: oldDocUrl,
        kind: "previous-canon",
        ...(followed ? { "rotated-from": followed } : {}),
        "frozen-at": new Date().toISOString(),
      }, "lares-cli:rotate-recipe");
    });

    // Mutate recipe: insert previous-canon just BELOW the wiki slot. The recipe is
    // user registry data — it lives in the catalog registry, written via the accessor.
    const wikiIdx = stack.indexOf(wikiKey);
    const nextStack: string[] = wikiIdx >= 0
      ? [...stack.slice(0, wikiIdx), previousCanonUri, ...stack.slice(wikiIdx)]
      : [...stack, previousCanonUri, wikiKey];

    catalogHandle.change((doc) => {
      doc.tiddlers[recipeTitle] = storedRecord({
        tiddler: {
          ...recipeRec.tiddler,
          title: recipeTitle,
          "bag-stack": nextStack.join(" "),
          "updated-at": new Date().toISOString(),
          "rotated-from": previousCanonUri,
        },
        meta: {
          ...(recipeRec.meta ?? {}),
          authority: recipeRec.meta?.authority ?? "lares-cli:rotate-recipe",
        },
      });
    });

    // No live-composite layer swap (oracle + recipe changes sync; islands reconcile),
    // no wiki re-pin (manager keys by the unchanged wikiKey lar-URI). Previous-canon is
    // a NEW bag → command main to register it cold via daemon:residency-op.
    opts.post(mkDaemonResidencyOp({ requestId: makeRequestId("resop"), op: "register-cold", bagId: previousCanonUri }));
    // Reboot-pending: new canonical doc + recipe change — the live island still has the
    // old canon mounted. Alert it.
    opts.post(mkDaemonWikiAlert({ wikiSlug: slug, message: `Recipe rotated for "${slug}" (previous canon ${previousCanonUri}) — reboot to load the new canonical.`, cause: "rotate-recipe" }));

    return {
      slug,
      newCanonDocUrl:    newHandle.url,
      previousCanonUri,
      previousCanonDocUrl: oldDocUrl,
      stack:              nextStack,
      rebootRequired:     true,
      note: "floor + recipe changes sync to islands (reboot — alert seeded); draft-drain into new canonical reserved for F-arc (`lares lar:///carriage.bag.moves`, `carriage.record.adds`)",
    };
  };
}

/** Prefix of a user wiki recipe title in the catalog registry: `lar:///ha.ka.ba/bags/catalog/recipes/`. */
const RECIPE_PREFIX = recipeUri("catalog", "");

/**
 * Scan the catalog registry's recipes for wikis whose bag-stack includes `bagUrl` and post a
 * reboot-pending wiki-alert for each (main filters to the live ones). One bag can
 * feed many wikis — the daemon computes "affected by content", main delivers to "live".
 */
async function alertWikisUsingBag(
  opts: { readonly catalog: CatalogAccessor; readonly post: ResidencyOpPost },
  bagUrl: string,
  cause: string,
): Promise<string[]> {
  const cat = await opts.catalog.handle();
  const slugs: string[] = [];
  for (const [title, rec] of plainEntries(cat.doc()?.tiddlers)) {
    if (!title.startsWith(RECIPE_PREFIX)) continue;
    if (rec.meta?.deleted) continue;
    const slug = title.slice(RECIPE_PREFIX.length);
    if (!slug || slug.includes("/")) continue;
    if (!bagStackFromRec(rec).includes(bagUrl)) continue;
    opts.post(mkDaemonWikiAlert({
      wikiSlug: slug,
      message:  `Bag "${bagUrl}" was epoched — reboot "${slug}" to load the new snapshot.`,
      cause,
    }));
    slugs.push(slug);
  }
  return slugs;
}
