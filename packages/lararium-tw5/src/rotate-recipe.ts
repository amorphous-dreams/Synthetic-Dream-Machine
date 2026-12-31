/**
 * rotate-recipe: a wiki starts a fresh canon document, and its earlier canon stays readable beneath it. The earlier canon wears
 * its own document's id and links the canon it followed (`rotated-from`), so no counter orders them.
 *
 * DAM: writes a document only through mesh's `landRecords` door; holds no state between calls.
 */

import { type Repo } from "@lararium/mesh/automerge";
import { plainRecordOrNull, ownEntry } from "@lararium/mesh/stored-value";
import { landRecords, storedLarRecord, storedRecord } from "@lararium/mesh/stored-record";
import { type LarDoc, emptyLarDoc } from "@lararium/mesh/base-doc";
import { mkDaemonResidencyOp, mkDaemonWikiAlert } from "@lararium/mesh/island-protocol";
import { wikiBagUri } from "@lararium/mesh/wiki-recipe";
import { recipeUri } from "@lararium/mesh/lar-uris";
import { handedWikiOf, wasHanded } from "@lararium/mesh/handed-wiki";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { bagStackFromRec } from "@lararium/mesh/bag-stack-from-rec";
import { isVeilBagEntry } from "@lararium/mesh/catalog-view";
import { earlierCanonUri, standNextCanon, type CanonHome } from "./canon-home.js";
import type { VerbReactor } from "./verb-dispatcher.js";
import type { CatalogAccessor } from "./catalog-accessor.js";
import type { ResidencyOpPost } from "./worker-data-verbs.js";
import { stringArg, makeRequestId } from "./handler-args.js";

export interface RotateRecipeOptions {
  readonly repo:    Repo;
  /** The worn face's road to its canon documents. Absent, or over a wiki the vessel's own floor holds, the repo begins the fresh canon at random. */
  readonly canonHome?: CanonHome;
  /** The catalog registry, where the wiki's entry and its recipe rest. */
  readonly catalog: CatalogAccessor;
  /** Carries the residency ask and the reboot alert to the vessel. */
  readonly post:    ResidencyOpPost;
}

/**
 * `lares wiki rotate-recipe <slug>` — fresh canonical, old retained as
 * previous-canon underlay.
 *
 * Steps:
 *   1. Stand the canon that follows the present one (`standNextCanon`): empty, unless another device of the face already
 *      rotated this same canon and its pages arrived.
 *   2. Name the previous-canon underlay by the superseded doc's own id: wikiBagUri/canon/<documentId>.
 *   3. Update catalog: wiki oracle's text → new doc URL; mint a
 *      previous-canon oracle whose text → old doc URL.
 *   4. Mutate recipe: keep wiki URI in stack at the same position
 *      (now points at new doc); insert previous-canon URI just BELOW
 *      it (lower priority). Earlier canons stay as deeper underlays,
 *      each linked to the one before it by `rotated-from`.
 *   5. Re-pin residency for both URIs.
 *
 * The working layer continues unchanged; an operator can lift
 * its pages → new canonical via residency ACTION verbs (`lares lar:///carriage.bag.moves`, `carriage.record.adds`, `carriage.bag.copies`).
 */
export function makeRotateRecipeReactor(opts: RotateRecipeOptions): VerbReactor {
  return async (args) => {
    const slug = stringArg(args, "slug");
    if (!slug) throw new Error("args.slug is required");

    const wikiKey     = wikiBagUri(slug);
    const recipeTitle = recipeUri("catalog", slug);

    const recipeRec = await opts.catalog.recordOf(recipeTitle);
    if (!recipeRec) throw new Error(`recipe not found for "${slug}" — run \`lares wiki init ${slug}\` first`);

    // A wiki another face shared follows its maker's canon, and its maker alone begins the next one.
    if (wasHanded(recipeRec as never)) throw new VerbRefusal("not-the-owner", `not-the-owner: another face shared "${handedWikiOf(slug, recipeRec as never)?.word ?? slug}", and its maker alone rotates it; nothing moved`);

    // Wiki oracle lives in the catalog registry — accessor read (recipe above stays
    // composite, it lives in the lararium bag, a real load layer).
    const oldDocUrl = await opts.catalog.urlOf(wikiKey);
    if (!oldDocUrl) throw new Error(`wiki catalog entry missing for "${slug}"`);

    // Name the previous canon by the superseded document's own id: the address the bytes already carry, never a count of
    // rotations. The canon it followed (if any) rides as its `rotated-from` link, so the chain orders the canons.
    const stack   = bagStackFromRec(recipeRec);
    const previousCanonUri = earlierCanonUri(wikiKey, oldDocUrl);
    if (stack.includes(previousCanonUri)) throw new Error(`"${slug}" already holds ${previousCanonUri} as a previous canon`);

    // THE FRESH CANON'S ADDRESS GROWS FROM THE ONE IT FOLLOWS, so two devices that rotate one canon apart open one successor.
    const catalogHandle = await opts.catalog.handle();
    const standing = ownEntry(catalogHandle.doc()?.tiddlers, wikiKey);
    const newHandle = opts.canonHome && !isVeilBagEntry(wikiKey, standing)
      ? (await standNextCanon(opts.canonHome, catalogHandle.doc(), wikiKey, oldDocUrl)).canon
      : await opts.repo.create<LarDoc>(emptyLarDoc());

    // Insert previous-canon just BELOW the wiki slot in the recipe (user registry data in the catalog registry).
    const wikiIdx = stack.indexOf(wikiKey);
    const nextStack: string[] = wikiIdx >= 0
      ? [...stack.slice(0, wikiIdx), previousCanonUri, ...stack.slice(wikiIdx)]
      : [...stack, previousCanonUri, wikiKey];

    // One landing on the catalog: wiki oracle → new URL; previous-canon oracle → old URL; the recipe's stack.
    const existingWiki = plainRecordOrNull(standing);
    const followed = typeof existingWiki?.tiddler?.["rotated-from"] === "string" ? existingWiki.tiddler["rotated-from"] as string : null;
    const now = new Date().toISOString();
    await landRecords(catalogHandle, {
      [wikiKey]: storedRecord({
        tiddler: { ...(existingWiki?.tiddler ?? { title: wikiKey }), title: wikiKey, text: newHandle.url, "rotated-at": now, "rotated-prev": oldDocUrl, "rotated-from": previousCanonUri },
        meta: { ...(existingWiki?.meta ?? {}), authority: existingWiki?.meta?.authority ?? "lares-cli:rotate-recipe" },
      }),
      [previousCanonUri]: storedLarRecord(previousCanonUri, { text: oldDocUrl, kind: "previous-canon", "rotated-to": newHandle.url, ...(followed ? { "rotated-from": followed } : {}), "frozen-at": now }, "lares-cli:rotate-recipe"),
      [recipeTitle]: storedRecord({
        tiddler: { ...recipeRec.tiddler, title: recipeTitle, "bag-stack": nextStack.join(" "), "updated-at": now, "rotated-from": previousCanonUri },
        meta: { ...(recipeRec.meta ?? {}), authority: recipeRec.meta?.authority ?? "lares-cli:rotate-recipe" },
      }),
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
