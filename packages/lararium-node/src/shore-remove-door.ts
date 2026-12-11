/**
 * THE SHORE'S REMOVE DOOR — a pending removal leaves the layer its record stands in.
 *
 * A pending removal names a file that vanished from one bag's mirror: a hand deleted the carrier where that bag
 * keeps it. The answer `lares shore remove` carries that deletion into the same bag, never into the layer a
 * browser's save would take: the record's own layer lets it go, so whatever a kāpae there would shadow stands
 * in the composition beneath THAT layer, and its shadow file sits in THAT layer's mirror
 * (lar:///ha.ka.ba/lares/api/pono/kapae#/disk-sense).
 *
 * A DELETE DELETES PLAINLY; ONLY A LOWER LAYER MAKES IT A CHOICE (recipe-layer-model#/delete-reveals-or-shadows).
 * Where no layer beneath the bag holds the title, the family retracts to absent: no tombstone rises and no
 * `.kapae` lands. Where one does, the removal raises a kāpae in the bag, so the lower copy never surfaces, and
 * the projector asks a person's approval first (`answerRemovals`, `remove-raises-kapae`). A layer beneath that
 * the composition could not read counts as holding the title (`unknownBeneath`), named `an unread layer`.
 */
import type { CompositeStore } from "@lararium/mesh/composite-store";
import type { ChangeOrigin } from "@lararium/mesh/tiddler-store";
import { storeIsRetired } from "@lararium/mesh/effect-record";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { yieldToHost } from "@lararium/mesh/host-task";
import { removeMeme, storeMemeSink } from "@lararium/tw5";

/** The name a layer beneath reads by where the composition could not read it. */
export const UNREAD_LAYER = "an unread layer";

/**
 * The layers beneath `bagId` in this composition that hold a live record of `uri`, highest first, with
 * `an unread layer` where a layer beneath stands unread; `null` where the composition mounts no such bag.
 */
export function layersBeneathOf(composite: CompositeStore): (bagId: string, uri: string) => Promise<readonly string[] | null> {
  return async (bagId, uri) => {
    const at = composite.layerIndexOf(bagId);
    if (at < 0) return null;
    const holding = (await composite.resolveAll(uri)).filter((entry) => composite.layerIndexOf(entry.bagId) < at).map((entry) => entry.bagId);
    return composite.unknownBeneath(bagId) ? [...holding, UNREAD_LAYER] : holding;
  };
}

/**
 * Remove the carrier family `uri` from bag `bagId`'s own layer: each member retracts to absent where no layer
 * beneath holds it, and leaves as a kāpae in that bag where one does (`removeMeme` over the bag's store, which
 * knows the layers beneath it). The bag's own store answers, writable flag or not: the shore carries a deletion
 * the bag's own mirror already holds, as the ingest leg carries an edit, and the routed gate has read the bag's cap
 * and, for house canon, the Kahu hand (the remove names its bag). A bag the composition never mounts, or a retired
 * bag, refuses by name and nothing lands.
 */
export function removeInOwnLayer(composite: CompositeStore, origin: ChangeOrigin): (uri: string, bagId: string) => Promise<void> {
  return async (uri, bagId) => {
    const store = composite.writableStoreForBag(bagId) ?? composite.storeForBag(bagId);
    if (store === null) throw new VerbRefusal("remove-bag-unmounted", `remove-bag-unmounted: this island mounts no layer for ${bagId}, so ${uri} cannot leave it here`);
    // A RETIRED BAG TAKES NO LANDING (action-handler#/retired), a removal included: the composite's write door reads the
    // same marker, and this door reaches the bag's own store, so it reads the marker itself.
    if (await storeIsRetired(store, bagId)) throw new VerbRefusal("bag-retired", `bag-retired: ${bagId} stands retired (DROP); a retired bag takes no landing, and ${uri} stays as it stands`);
    const at = composite.layerIndexOf(bagId);
    const beneath = async (title: string): Promise<boolean> =>
      composite.unknownBeneath(bagId) || (await composite.resolveAll(title)).some((entry) => composite.layerIndexOf(entry.bagId) < at);
    await removeMeme({ uri }, storeMemeSink(store, bagId, origin, undefined, beneath));
  };
}

/** Settlement admits plain retraction alone. Every await precedes the store's final evidence check. */
export function guardedRemoveInOwnLayer(composite: CompositeStore, origin: ChangeOrigin) {
  return async (uri: string, bagId: string, prepare: () => Promise<() => void>): Promise<void> => {
    const ids = composite.layerIds;
    const stores = ids.map(id => composite.storeForBag(id));
    const store = composite.storeForBag(bagId);
    if (!store?.guardsFamily || !store.writeFamily || stores.some(s => !s?.notifiesSynchronously || (s.getHeads && !s.headsNow))) {
      throw new VerbRefusal("settlement-guard-unavailable", "settlement needs an atomic guarded family store and observable layers");
    }
    let moved = false;
    const stops = stores.map(s => s!.subscribe(() => { moved = true; }));
    try {
      const versions = stores.map(s => s!.headsNow ? JSON.stringify(s!.headsNow!()) : undefined);
      if (stores.some(s => s!.headsNow && s!.headsNow!() === null)) {
        throw new VerbRefusal("settlement-guard-unavailable", "settlement needs hydrated causal snapshots");
      }
      if (await storeIsRetired(store, bagId)) throw new VerbRefusal("bag-retired", `${bagId} takes no settlement while retired`);
      const check = await prepare();
      const at = composite.layerIndexOf(bagId);
      const sink = storeMemeSink(store, bagId, origin);
      const answer = await removeMeme({ uri }, {
        ...sink,
        beneath: async title => {
          if (composite.unknownBeneath(bagId) || (await composite.resolveAll(title)).some(r => composite.layerIndexOf(r.bagId) < at)) {
            throw new VerbRefusal("settlement-lower-holder", `${title} holds a lower or unread layer; settlement never raises a kāpae`);
          }
          return false;
        },
        leaveFamily: async (tombstones, retracts) => {
          if (tombstones.length) throw new VerbRefusal("settlement-lower-holder", "settlement never raises a kāpae");
          await store.writeFamily!([], [], origin, { bag: bagId, retracts, guard: () => {
            if (moved || JSON.stringify(composite.layerIds) !== JSON.stringify(ids)
              || ids.some((id, i) => composite.storeForBag(id) !== stores[i]) || composite.unknownBeneath(bagId)
              || stores.some((s, i) => s!.headsNow && JSON.stringify(s!.headsNow!()) !== versions[i])) {
              throw new VerbRefusal("settlement-evidence-moved", "the composition moved during the guarded family read");
            }
            check();
          } });
        },
      });
      if (answer.decision !== "removed") throw new VerbRefusal("settlement-evidence-moved", `${uri} no longer holds the approved family`);
    } finally { for (const stop of stops) stop(); }
  };
}

/** The slice of a TW5 wiki the view wait reads. */
interface ViewWiki {
  getTiddler?: (title: string) => { fields: Record<string, unknown> } | undefined | null;
  addEventListener?: (type: string, fn: () => void) => void;
  removeEventListener?: (type: string, fn: () => void) => void;
}

/**
 * Wait until the wiki's view stops answering `uri` from `bagId`, or the island's landing queue stands drained: a store
 * write reaches the view through that queue, a host task after the door returns. Each change event looks again; once the
 * queue drains with the carrier still in view, the wait ends and the caller's read-back names it as left. No clock ends it.
 */
export function viewLeaves(wiki: ViewWiki, uri: string, bagId: string, landingIdle: () => Promise<void>): Promise<void> {
  const gone = (): boolean => wiki.getTiddler?.(uri)?.fields["$origin-bag"] !== bagId;
  if (gone()) return Promise.resolve();
  return new Promise((resolve) => {
    let ended = false;
    // The listener leaves on the next microtask: the wiki walks its live listener list, and a leave inside the walk would
    // shift the next listener past its change.
    const done = (): void => { if (ended) return; ended = true; queueMicrotask(() => wiki.removeEventListener?.("change", look)); resolve(); };
    const look = (): void => { if (!ended && gone()) done(); };
    wiki.addEventListener?.("change", look);
    // The store's emission enqueues its wave on a later host task; the queue's drain after that settles the wait.
    void yieldToHost().then(landingIdle).then(done, done);
  });
}
