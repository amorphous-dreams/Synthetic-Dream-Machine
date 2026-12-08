/** The daemon island's own `canon-layer` read over the layers a suite stands: the ask a standing vessel lends its store door. */
import { makeCanonLayerReactor } from "@lararium/tw5/canon-offer-verbs";
import type { CanonLayerAnswer } from "@lararium/mesh/canon-offer";
import type { LarTiddlerStore } from "@lararium/mesh/tiddler-store";
import type { CanonAsk } from "../../src/commands/floor.js";

export function canonAskOver(storeForBag: (bag: string) => LarTiddlerStore | null): CanonAsk {
  const read = makeCanonLayerReactor({ storeForBag });
  return async (args) => await read({ ...args }, {} as never) as unknown as CanonLayerAnswer;
}
