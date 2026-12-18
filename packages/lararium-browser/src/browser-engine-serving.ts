/**
 * browser-engine-serving — THE BROWSER VESSEL SERVES THE ENGINE BY THE NODE'S ROAD (engine.follows.the-holder; Iris parity: vessels
 * differ in affordances alone). Its two ports: the genesis seed the page booted from, and the OPFS CAS. Settled under the daemon's
 * floor, a floor naming the seed's engine serves the seed's core (its bytes re-hashed), else the founding record's
 * (`@lararium/mesh` `engine-serving`).
 */
import { engineServing, type EngineServing, type EngineServingPorts, type ServedEngine, type ServingSeed } from "@lararium/mesh/engine-serving";
import { readCasBlobFromOpfs } from "./browser-genesis.js";

/** The browser's serving over its seed and its CAS read (OPFS unless a caller binds another). */
export function browserEngineServing(seed: ServingSeed | null | undefined, opts: {
  readonly readBytes?: EngineServingPorts["readBytes"];
  readonly onFollowed?: (served: ServedEngine, recordCore: string, floorCid: string | null) => void;
} = {}): EngineServing {
  return engineServing({ seed: () => seed ?? null, readBytes: opts.readBytes ?? readCasBlobFromOpfs }, opts.onFollowed);
}
