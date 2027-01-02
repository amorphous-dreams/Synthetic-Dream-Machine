import { requireKahuReach } from "@lararium/mesh/kahu-canon-reach";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { carryOver } from "./action-handler.js";
import { wikiLandsWhole } from "./island-recipe.js";
import { wornOrigin, type VerbReactor } from "./verb-dispatcher.js";
import { stringArg } from "./handler-args.js";
import type { DraftHandlerOptions } from "./wiki-handler-options.js";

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
    if (!record) throw new VerbRefusal("not-found", `not-found: no layer of this wiki holds ${tiddler}`);

    const fromBag = (await opts.composite.listBagsHolding(tiddler))[0] ?? null;
    if (fromBag === toBag) {
      return { tiddler, toBag, fromBag, status: "already-in-target" };
    }

    if (!opts.composite.hasWritableBag(toBag)) {
      throw new Error(`target bag is not writable in this composite: ${toBag}`);
    }

    const draftedAt = new Date().toISOString();
    const marks = { "drafted-from": fromBag ?? "(none)", "drafted-at": draftedAt };
    if (opts.composite.layerIndexOf(toBag) > opts.composite.layerIndexOf(fromBag ?? "")) {
      const { Tiddler } = opts.tw5.$tw;
      const fields = new Tiddler(record.tiddler as { title: string }, marks as never).getFieldStrings() as Record<string, string>;
      await wikiLandsWhole(opts.tw5, { act: `${ctx.invocation.action || "draft"}#${ctx.invocation.requestId}`, ...wornOrigin(ctx.worn), bag: toBag, puts: [fields], leaves: [] });
    } else {
      // A COPY INTO A LAYER BENEATH the one the wiki shows edits nothing there: it crosses as any copy between layers does, whole
      // (`carryOver`).
      const { composite } = opts, changeId = ctx.invocation.requestId;
      await carryOver({ write: async (bag) => composite.writableStoreForBag(bag), namesOwnFace: undefined },
        { fromBag: fromBag ?? toBag, toBag, changeId }, new Map([[tiddler, { tiddler: { ...record.tiddler, ...marks }, meta: { ...(record.meta ?? {}), authority: "lares-draft" } }]]),
        { kind: "lares-verb", requestId: changeId, ...wornOrigin(ctx.worn) });
    }

    return {
      tiddler,
      fromBag,
      toBag,
      status: "drafted",
      draftedAt,
    };
  };
}
