import { memorySealedStoreRest, type SealedStoreRest } from "@lararium/mesh/sealed-store-rest";

/** One memory rest for every face's Keyhive events: what an island's rest grant gives a rig that stands no sealed store. */
export function memoryEventRest(): () => SealedStoreRest {
  const rest = memorySealedStoreRest();
  return () => rest;
}

const rests = new WeakMap<object, () => SealedStoreRest>();
/** One founded place's event rest, across every stand of it: for a suite whose stands each take a fresh archive rest. */
export function eventRestOf(place: object): () => SealedStoreRest {
  const rest = rests.get(place) ?? memoryEventRest();
  rests.set(place, rest);
  return rest;
}
