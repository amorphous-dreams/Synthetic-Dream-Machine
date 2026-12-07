/**
 * house-ask — ONE DOOR PER PROCESS: what a line asks its house before (or instead of) its own act.
 *
 * Help's renders (`wiki-render` over the skin's templates) and a line's bind (`call`, bind alone) ask the house where the
 * carriers live. A line inside the vessel asks on the vessel's own socket; a line the host runs, while the container house
 * stands, asks on the record road's door (`thin-call.ts`'s `openDoor`), opened once for the process and held as its own dial,
 * naming the container house's DID as a value, so nothing in this process moves. A house standing down answers nothing, and
 * the asker reads its own code's line.
 *
 * Law: lar:///ha.ka.ba/lares/api/pono/affordance · lar:///ha.ka.ba/lares/docs/pono/cli-test-laws#/L1
 */
import { larIdentityDir, readVesselDid } from "@lararium/node/door";
import { vesselDid } from "./env.js";
import { udsSocketPresent } from "./local-connector.js";
import { hostDoorInput, openDoor } from "./thin-call.js";
import { runVerb } from "./verb-call.js";
import type { SubmitResult } from "./verb-result.js";
import { relayDial } from "./vessel-dial.js";

/** One ask of the house: a vessel verb and its args, answered by the vessel's own result. */
export type HouseAsk = (verb: string, args: Record<string, unknown>) => Promise<SubmitResult>;

/** Open this process's door: the vessel's socket, else the host's relay; null where no house answers. */
async function openHouse(): Promise<HouseAsk | null> {
  let reached = false;
  try { reached = udsSocketPresent(); } catch { reached = false; }
  if (reached) {
    const did = await vesselDid();
    return (verb, args) => runVerb(verb, args, did);
  }
  const input = hostDoorInput([]);
  if (input === null) return null;
  const opened = await openDoor(input);
  if ("refused" in opened) return null;
  const dial = relayDial(opened.door.how, opened.door.probe);
  const did = readVesselDid(larIdentityDir(input.house));
  return (verb, args) => runVerb(verb, args, did, { dial });
}

let door: Promise<HouseAsk | null> | null = null;

/** This process's door to its house, opened on the first ask and held after; null where no house answers. */
export function houseAsk(): Promise<HouseAsk | null> {
  door ??= openHouse().catch(() => null);
  return door;
}

/** Seat the door a process asks (a test seats its own, or null for a house standing down); answers nothing. */
export function seatHouseAsk(ask: HouseAsk | null): void {
  door = Promise.resolve(ask);
}
