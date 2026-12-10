/**
 * floor-cut-fixture — a test floor cut through the one assembly (`cutFloor`), every member it names resting in a test CAS map:
 * the manifest, each bag's snapshot, census and record index, and every record's envelope.
 */
import { cutFloor, floorCutMembers, type FloorCut } from "../src/floor-manifest.js";
import type { LarTiddlerRecord } from "../src/tiddler-store.js";

/** Cut `bags` with the code fields given and rest every member in `cas`. */
export function restFloor(cas: Map<string, Uint8Array>, args: {
  readonly bags: Readonly<Record<string, Readonly<Record<string, LarTiddlerRecord>>>>;
  readonly engine: string;
  readonly plugins: string;
}): FloorCut {
  const cut = cutFloor(args);
  const { mount, envelopes } = floorCutMembers(cut);
  for (const member of [...mount, ...envelopes]) cas.set(member.cid, member.bytes);
  return cut;
}
