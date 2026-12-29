import { hasHeads, type AutomergeUrl } from "@lararium/mesh/automerge";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { plainEntries } from "@lararium/mesh/stored-value";
import { requireKahuReach } from "@lararium/mesh/kahu-canon-reach";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { carryOver } from "./action-handler.js";
import { wikiLandsWhole } from "./island-recipe.js";
import { wornOrigin, type VerbReactor } from "./verb-dispatcher.js";
import { stringArg } from "./handler-args.js";
import type { DraftHandlerOptions, PruneStaleOptions } from "./wiki-handler-options.js";

export function makeDraftReactor(opts: DraftHandlerOptions): VerbReactor {
  return async (args, ctx) => {
    const tiddler = stringArg(args, "tiddler");
    let toBag = stringArg(args, "toBag");
    if (!tiddler) throw new Error("args.tiddler is required (lar: URI to draft)");

    if (!toBag) {
      const fallback = opts.composite.defaultWritableBagId();
      if (!fallback) {
        throw new Error("no default writable bag available — pass toBag explicitly");
      }
      toBag = fallback;
    }

    await requireKahuReach(toBag, opts.kahuReach, "draft", ctx.asker);
    const proof = await ctx.cap("edit", toBag);
    if (!proof.ok) {
      throw new Error(`cap-denied: edit on ${toBag} required (${proof.reason ?? "no reason"})`);
    }

    const record = await opts.composite.get(tiddler);
    if (!record) throw new Error(`tiddler not found: ${tiddler}`);

    const fromBag = (await opts.composite.listBagsHolding(tiddler))[0] ?? null;
    if (fromBag === toBag) {
      return { tiddler, toBag, fromBag, status: "already-in-target" };
    }

    if (!opts.composite.hasWritableBag(toBag)) {
      throw new Error(`target bag is not writable in this composite: ${toBag}`);
    }

    const draftedAt = new Date().toISOString();
    let drafts: Awaited<ReturnType<typeof carryOver>> = {};
    const marks = { "drafted-from": fromBag ?? "(none)", "drafted-at": draftedAt };
    if (opts.composite.layerIndexOf(toBag) > opts.composite.layerIndexOf(fromBag ?? "")) {
      const { Tiddler } = opts.tw5.$tw;
      const fields = new Tiddler(record.tiddler as { title: string }, marks as never).getFieldStrings() as Record<string, string>;
      await wikiLandsWhole(opts.tw5, { act: `${ctx.invocation.action || "draft"}#${ctx.invocation.requestId}`, ...wornOrigin(ctx.worn), bag: toBag, puts: [fields], leaves: [] });
    } else {
      // A COPY INTO A LAYER BENEATH the one the wiki shows edits nothing there: it crosses as any copy between layers does, and meets what
      // stands there (`carryOver`).
      const { composite } = opts, changeId = ctx.invocation.requestId;
      drafts = await carryOver({ read: async (bag) => composite.storeForBag(bag), write: async (bag) => composite.writableStoreForBag(bag) },
        { fromBag: fromBag ?? toBag, toBag, changeId }, new Map([[tiddler, { tiddler: { ...record.tiddler, ...marks }, meta: { ...(record.meta ?? {}), authority: "lares-draft" } }]]),
        { kind: "lares-verb", requestId: changeId, ...wornOrigin(ctx.worn) });
    }

    return {
      tiddler,
      fromBag,
      toBag,
      status: "drafted",
      ...drafts,
      draftedAt,
    };
  };
}

/**
 * `prune-stale` surfaces candidate drafts for the operator's own residency-action-or-prune call; it
 * removes, demotes and acts on nothing. A caller saves the returned heads, then supplies them on a later
 * read: only drafts already present at those heads and untouched since then count as candidates.
 */
export function makePruneStaleReactor(opts: PruneStaleOptions): VerbReactor {
  return async (args) => {
    const slug = stringArg(args, "slug");
    if (!slug) throw new Error("args.slug is required");
    if (stringArg(args, "before")) throw new Error("args.before no longer accepts timestamps; pass heads instead");
    const base = stringArg(args, "heads").split(",").filter(Boolean);

    const draftBagId = wikiSlotUri(slug, "draft");
    // The draft doc through THE ONE resolver — the same doc the mounts and `lares put bag=<a wiki slot>` reach.
    const draft = await opts.resolveDraftDoc(slug);

    const handle = await opts.repo.find<LarDoc>(draft.url as AutomergeUrl);
    const docState = handle.doc();

    if (!docState) throw new Error("draft document unavailable");
    if (base.length && !hasHeads(docState, base)) throw new Error("args.heads not found in draft document");
    const store = new AutomergeDocStore(handle, draftBagId);
    try {
      const heads = store.headsNow();
      const entries = plainEntries(docState.tiddlers).filter(([, rec]) => !rec.meta?.deleted);
      const stale = base.length ? entries.filter(([title]) => {
        const prior = store.getAt(title, base);
        return prior && !prior.meta?.deleted && store.editedSince(title, base) === null;
      }).map(([title]) => ({ title })).sort((a, b) => a.title.localeCompare(b.title)) : [];
      return { slug, draftBagId, draftDocUrl: draft.url, draftReach: draft.reach, heads, scanned: entries.length, stale };
    } finally { store.dispose(); }
  };
}
