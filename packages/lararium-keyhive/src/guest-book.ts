/**
 * guest-book: what one face lit here said of its guests, and which of those words this device has acted on.
 *
 * THE WORDS REST IN THE FACE'S RECORD OF ITS DEVICES (`@lararium/mesh/guest-marks`), signed by the key of the device that said them. A device
 * the person set aside adds none, and what it said in time goes on counting.
 *
 * WHAT THIS DEVICE DID ABOUT A WORD STAYS HERE, in the vessel's own state: each device ends its own seats, so each remembers for itself.
 *
 * A WORD THAT ARRIVES RUNS THE LANDING AGAIN (`hearsGuests`). No clock asks for it, and a device with nothing landed since its start waits for its
 * first landing, which reads every word.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/kapae
 */
import type { Repo } from "@lararium/mesh/automerge-repo";
import { mutableLarRecord } from "@lararium/mesh/base-doc";
import type { CompositeStore } from "@lararium/mesh/composite-store";
import { edgeKapaeActsFromBoard } from "@lararium/mesh/edge-kapae";
import { faceDevicesRecord } from "@lararium/mesh/face-devices-record";
import { asideIn, readFleetBoard } from "@lararium/mesh/fleet-edge-act";
import { readGuestMark } from "@lararium/mesh/guest-edge";
import { hearGuestActs, sayOfGuest, type GuestMarksHere } from "@lararium/mesh/guest-marks";
import type { ActSigner } from "@lararium/mesh/named-act";
import { bareId } from "./bare-id.js";
import type { HiveDoor } from "./hive-port.js";
import type { GuestBook } from "./share-apply.js";

const ACTED = "$:/config/lares/guest-words-acted";

export interface GuestBookPorts {
  readonly repo: Repo;
  readonly group: string;
  /** This device's own key in the face. */
  readonly device: string;
  /** The face's root, whose board says which devices stand aside. */
  readonly fleetRoot: string;
  readonly door: Pick<HiveDoor, "seats">;
  readonly sign: ActSigner;
  readonly state: Pick<CompositeStore, "get" | "put">;
}

/** One face's word on its guests, read as this device holds it now. */
export async function openGuestBook({ repo, group, device, fleetRoot, door, sign, state }: GuestBookPorts): Promise<GuestBook> {
  const own = bareId(device), root = bareId(fleetRoot), aside = asideIn(await readFleetBoard({ repo, fleetRoot: root, vesselKey: own }), root);
  const here: GuestMarksHere = { repo, group, device: own, devices: [...new Set([own, ...[...(await door.seats(group)).keys()].map(bareId)])].filter((key) => key === own || !aside(key)) };
  let heard = await hearGuestActs(here);
  const acted = new Set(String(((await state.get(ACTED))?.tiddler as { text?: unknown } | undefined)?.text ?? "").split(" ").filter(Boolean));
  return {
    read: (wiki, guest) => readGuestMark(heard, { wiki, guest }),
    say: async (wiki, guest, away) => { const mark = await sayOfGuest(here, { wiki, guest, away, sign }); heard = await hearGuestActs(here); return mark; },
    acted: (act) => acted.has(act),
    act: async (acts) => {
      const fresh = acts.filter((act) => !acted.has(act));
      for (const act of fresh) acted.add(act);
      if (fresh.length > 0) await state.put(mutableLarRecord(ACTED, { text: [...acted].join(" ") }, "share-apply"), { kind: "lares-verb", requestId: "share-apply" });
    },
  };
}

/** Call `lands` each time a word this device has not met arrives in a face's record. Answers the leave. */
export async function hearsGuests(repo: Repo, group: string, lands: () => void): Promise<() => void> {
  const record = await faceDevicesRecord(repo, group), met = new Set(edgeKapaeActsFromBoard(record.doc()).map((act) => act.actCid));
  const hear = (): void => {
    const fresh = edgeKapaeActsFromBoard(record.doc()).filter((act) => !met.has(act.actCid));
    for (const act of fresh) met.add(act.actCid);
    if (fresh.length > 0) lands();
  };
  record.on("change", hear);
  return () => { record.off("change", hear); };
}
