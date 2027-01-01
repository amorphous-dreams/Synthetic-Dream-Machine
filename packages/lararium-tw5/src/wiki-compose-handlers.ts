import type { LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { landRecords, storedRecord } from "@lararium/mesh/stored-record";
import { bagStackFromRec } from "@lararium/mesh/bag-stack-from-rec";
import { mutableLarRecord, type LarDoc } from "@lararium/mesh/base-doc";
import { faceBagWord, handedBagsMeant } from "@lararium/mesh/handed-wiki";
import { realmStandingDocUrl } from "@lararium/mesh/realm-bag";
import { ownEntry, storedDeleted } from "@lararium/mesh/stored-value";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { recipeUri } from "@lararium/mesh/lar-uris";
import { SYSTEM_BAGS, wikiBagUri } from "@lararium/mesh/wiki-recipe";
import { mkDaemonWikiAlert } from "@lararium/mesh/island-protocol";
import { effectiveRecipeOf, type RecipePlane } from "./recipe-planes.js";
import { makersAlone } from "./shared-wikis.js";
import type { VerbReactor } from "./verb-dispatcher.js";
import { stringArg } from "./handler-args.js";
import { earlierCanonAside } from "./canon-home.js";
import type { WikiComposeOptions } from "./wiki-handler-options.js";

/**
 * Read a recipe-verb's {slug, bagUrl} from the structured args — ONE contract for the
 * CLI / MCP AND the DOM path: the DOM summon rides the same `slug` / `bagUrl`
 * args (its `arg-slug` / `arg-bagUrl` fields the reaction-router lifts into the payload).
 */
function recipeArgs(args: Readonly<Record<string, unknown>>): { slug: string; bagUrl: string } {
  return {
    slug:   stringArg(args, "slug"),
    bagUrl: stringArg(args, "bagUrl"),
  };
}

/**
 * The bag a person means: the one they named where their own catalog holds it or their recipe stacks it, else the one bag of that word
 * another face handed them. Where several did, the refusal names each.
 */
function bagMeant(catalog: LarDoc | null | undefined, said: string, stack: readonly string[], among: readonly string[] | null): string {
  const word = faceBagWord(said), held = ownEntry(catalog?.tiddlers, said);
  if (word === null || stack.includes(said) || (held !== undefined && !storedDeleted(held))) return said;
  const handed = handedBagsMeant(catalog, word).filter((bag) => among === null || among.includes(bag));
  if (handed.length > 1) throw new VerbRefusal("bag-word-shared", `bag-word-shared: several people shared a bag named "${word}" with you; name one: ${handed.join(" · ")}`);
  return handed[0] ?? said;
}

/**
 * What the door says of a bag nothing here stands for: no plane names it and no realm this face stands in lists it. The recipe keeps the
 * address, since a bag may arrive after its name, so the answer carries the sentence and the act never claims the bag reads.
 */
async function notHereYet(opts: WikiComposeOptions, bag: string): Promise<{ readonly notHere?: string }> {
  const planes = await Promise.all([opts.catalog, opts.floor].map(async (plane) => (await plane?.handle())?.doc()));
  const stands = SYSTEM_BAGS.has(bag) || realmStandingDocUrl(planes[0], bag) !== null
    || planes.some((doc) => { const held = ownEntry(doc?.tiddlers, bag); return held !== undefined && !storedDeleted(held); });
  return stands ? {} : { notHere: `no bag stands at ${bag} on this device yet, so the wiki reads nothing from it until one comes; \`lares nexus realm-bags\` lists each shared bag by its own address` };
}

/** The recipe doors' one clock read: it stamps when a hand moved the record and decides nothing. */
const stampedAt = (): string => new Date().toISOString();

/** The vessel's recipe for a slug, ready to edit. The effective record may stand in the oracle plane
 *  (a system wiki's default): the edit then writes the vessel's own record into the catalog, the
 *  default's fields beneath it, `composed-from` naming the default. */
async function recipeToEdit(
  opts: WikiComposeOptions, slug: string, authority: string, missing: string,
): Promise<{ recipeTitle: string; recipeRec: LarTiddlerRecord; adopt: boolean; standsAt: { title: string; plane: RecipePlane } }> {
  const effective = await effectiveRecipeOf(slug, opts);
  if (!effective) {
    throw new Error(SYSTEM_BAGS.has(wikiBagUri(slug))
      ? `recipe not found for "${slug}" — the floor plane carries no default recipe for this system wiki`
      : missing);
  }
  makersAlone(slug, effective.record, "changes its bags");
  const recipeTitle = recipeUri("catalog", slug);
  if (effective.plane === "catalog") return { recipeTitle, recipeRec: effective.record, adopt: false, standsAt: effective };
  const adopted: LarTiddlerRecord = {
    ...mutableLarRecord(recipeTitle, {}, authority),
    tiddler: { ...effective.record.tiddler, title: recipeTitle, "composed-from": effective.title },
  };
  return { recipeTitle, recipeRec: adopted, adopt: true, standsAt: effective };
}

/**
 * `lares wiki add-bag <slug> <bag-uri> [at=<position>]` — add a bag to
 * the wiki's recipe at runtime.
 *
 * Idempotent: if the bag URL is already in the recipe stack, returns
 * "already-in-stack" without mutation.
 *
 * A bag may come after its name: where nothing here stands for the address, the answer says so (`notHere`).
 * This door mints no bag (`init-wiki` or specific mint ceremonies handle that).
 */
export function makeAddBagReactor(opts: WikiComposeOptions): VerbReactor {
  return async (args) => {
    const { slug, bagUrl: named } = recipeArgs(args);
    if (!slug) throw new Error("args.slug is required");
    if (!named) throw new Error("args.bagUrl is required (the bag's lar: URI)");

    // The vessel's own recipe lives in catalog (registry) — read + write via the accessor; a system
    // wiki's default (oracle) is adopted into the catalog on the first edit.
    const { recipeTitle, recipeRec, adopt, standsAt } = await recipeToEdit(
      opts, slug, "lares-cli:wiki-add-bag",
      `recipe not found for "${slug}" — run \`lares put title=${slug}:lar:/// create=true\` first`,
    );

    const stack = bagStackFromRec(recipeRec), bagUrl = bagMeant((await opts.catalog.handle()).doc(), named, stack, null);
    if (stack.includes(bagUrl)) {
      return { slug, recipeUri: standsAt.title, recipePlane: standsAt.plane, status: "already-in-stack", bagUrl, ...await notHereYet(opts, bagUrl) };
    }

    const nextStack = [...stack, bagUrl];

    const updated: LarTiddlerRecord = {
      tiddler: {
        ...recipeRec.tiddler,
        title: recipeTitle,
        "bag-stack": nextStack.join(" "),
        "updated-at": stampedAt(),
      },
      meta: {
        ...(recipeRec.meta ?? {}),
        authority: recipeRec.meta?.authority ?? "lares-cli:wiki-add-bag",
      },
    };
    const catalogHandle = await opts.catalog.handle();
    await landRecords(catalogHandle, { [recipeTitle]: storedRecord(updated), ...earlierCanonAside(catalogHandle, bagUrl, false) });

    // Pono: no live-layer mount. The recipe change syncs; each island mounts the bag
    // when it reconciles its own stack; the bag's residency derives from the islands that reference it.
    // Live islands reconcile this via recipe-watch and clear the notice themselves;
    // the alert stays the FALLBACK for islands that sleep through the change.
    opts.post(mkDaemonWikiAlert({ wikiSlug: slug, message: `Bag added to "${slug}" — live islands mount it automatically; reboot if this notice persists.`, cause: "add-bag" }));

    return {
      slug,
      recipeUri: recipeTitle,
      recipePlane: "catalog" as RecipePlane,
      ...(adopt ? { adopted: true } : {}),
      status: "added",
      bagUrl,
      ...await notHereYet(opts, bagUrl),
      stack: nextStack,
      rebootRequired: false,
      note: "recipe updated + synced; live islands reconcile via recipe-watch (alert seeded as fallback for sleeping islands)",
    };
  };
}

/**
 * `lares wiki remove-bag <slug> <bag-uri>` — remove a bag from the wiki's
 * recipe at runtime.
 *
 * Idempotent: if the bag URL isn't in the recipe stack, returns
 * "not-in-stack" without mutation.
 *
 * Soft remove: the recipe change syncs; live islands drop the layer via
 * recipe-watch (departed titles tombstone, unshadowed records resurface).
 * Operator tabs/state pointing into the removed bag may resolve to nothing.
 */
export function makeRemoveBagReactor(opts: WikiComposeOptions): VerbReactor {
  return async (args) => {
    const { slug, bagUrl: named } = recipeArgs(args);
    if (!slug) throw new Error("args.slug is required");
    if (!named) throw new Error("args.bagUrl is required");

    const { recipeTitle, recipeRec, adopt, standsAt } = await recipeToEdit(
      opts, slug, "lares-cli:wiki-remove-bag", `recipe not found for "${slug}"`,
    );

    const stack = bagStackFromRec(recipeRec), bagUrl = bagMeant((await opts.catalog.handle()).doc(), named, stack, stack);
    if (!stack.includes(bagUrl)) {
      return { slug, recipeUri: standsAt.title, recipePlane: standsAt.plane, status: "not-in-stack", bagUrl };
    }

    const nextStack = stack.filter((u) => u !== bagUrl);

    const updated: LarTiddlerRecord = {
      tiddler: {
        ...recipeRec.tiddler,
        title: recipeTitle,
        "bag-stack": nextStack.join(" "),
        "updated-at": stampedAt(),
      },
      meta: {
        ...(recipeRec.meta ?? {}),
        authority: recipeRec.meta?.authority ?? "lares-cli:wiki-remove-bag",
      },
    };
    const catalogHandle = await opts.catalog.handle();
    await landRecords(catalogHandle, { [recipeTitle]: storedRecord(updated), ...earlierCanonAside(catalogHandle, bagUrl, true) });

    // Pono: no live-layer unmount from daemon. The recipe change syncs; each island
    // drops the bag itself (recipe-watch).
    // The alert stays the FALLBACK for islands that sleep through the change.
    opts.post(mkDaemonWikiAlert({ wikiSlug: slug, message: `Bag removed from "${slug}" — live islands drop it automatically; reboot if this notice persists.`, cause: "remove-bag" }));

    return {
      slug,
      recipeUri: recipeTitle,
      recipePlane: "catalog" as RecipePlane,
      ...(adopt ? { adopted: true } : {}),
      status: "removed",
      bagUrl,
      stack: nextStack,
      rebootRequired: false,
      note: "recipe updated + synced; live islands reconcile via recipe-watch (alert seeded as fallback for sleeping islands)",
    };
  };
}
