import type { AutomergeUrl } from "@lararium/mesh/automerge";
import { plainEntries } from "@lararium/mesh/stored-value";
import { requireKahuReach } from "@lararium/mesh/kahu-canon-reach";
import type { ChangeOrigin, LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import type { VerbReactor } from "./verb-dispatcher.js";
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
    const proof = await ctx.cap("admin", toBag);
    if (!proof.ok) {
      throw new Error(`cap-denied: admin on ${toBag} required (${proof.reason ?? "no reason"})`);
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

    const origin: ChangeOrigin = { kind: "lares-verb", requestId: ctx.invocation.requestId };
    const drafted: LarTiddlerRecord = {
      tiddler: {
        ...record.tiddler,
        title: record.tiddler.title,
        "drafted-from": fromBag ?? "(none)",
        "drafted-at": new Date().toISOString(),
      },
      meta: {
        ...(record.meta ?? {}),
        authority: "lares-draft",
      },
    };
    await opts.composite.put(drafted, origin, { bag: toBag });

    return {
      tiddler,
      fromBag,
      toBag,
      status: "drafted",
      draftedAt: new Date().toISOString(),
    };
  };
}

/**
 * `prune-stale` surfaces candidate drafts for the operator's own residency-action-or-prune call; it
 * removes, demotes and acts on nothing. No clock decides here (the house's no-global-now law): the stale
 * list orders the drafts by their own last-update stamps, oldest first, and a cut enters only as
 * `before=<iso>`, which the PERSON names. A draft with no stamp leads the list. A draft stays when its
 * stamp reads at or after the person's cut; with no cut named, every draft rides the list for the person
 * to read in that order.
 */
export function makePruneStaleReactor(opts: PruneStaleOptions): VerbReactor {
  return async (args) => {
    const slug = stringArg(args, "slug");
    if (!slug) throw new Error("args.slug is required");
    const before = stringArg(args, "before");
    const cutMs = before ? Date.parse(before) : null;
    if (before && !Number.isFinite(cutMs)) throw new Error("args.before must read as an ISO time");

    const draftBagId = wikiSlotUri(slug, "draft");
    // The draft doc through THE ONE resolver — the same doc the mounts and `lares put bag=<a wiki slot>` reach.
    const draft = await opts.resolveDraftDoc(slug);

    const handle = await opts.repo.find<LarDoc>(draft.url as AutomergeUrl);
    await handle.whenReady();
    const docState = handle.doc();

    const stale: Array<{ title: string; lastUpdate: string | null }> = [];
    let scanned = 0;
    for (const [title, rec] of plainEntries(docState?.tiddlers)) {
      if (rec.meta?.deleted) continue;
      scanned++;
      const lastUpdate = (typeof rec.tiddler["synced-at"] === "string" ? rec.tiddler["synced-at"] : undefined)
        ?? (typeof rec.tiddler["updated-at"] === "string" ? rec.tiddler["updated-at"] : undefined)
        ?? null;
      if (!lastUpdate) {
        stale.push({ title, lastUpdate: null });
        continue;
      }
      const ts = Date.parse(lastUpdate);
      if (Number.isFinite(ts) && (cutMs === null || ts < cutMs)) stale.push({ title, lastUpdate });
    }
    // The stamps' own order: unstamped first, then oldest to newest.
    stale.sort((x, y) => (x.lastUpdate === null ? -1 : y.lastUpdate === null ? 1 : Date.parse(x.lastUpdate) - Date.parse(y.lastUpdate)));

    return {
      slug,
      draftBagId,
      draftDocUrl: draft.url,
      draftReach: draft.reach,
      before: before || null,
      scanned,
      stale,
    };
  };
}