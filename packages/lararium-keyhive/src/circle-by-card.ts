/**
 * circle-by-card: one act by a face's circle key, woken by the person's card on whichever vessel the person holds.
 *
 * THE CLOSED KEY WAKES, ACTS, CLOSES AND RESTS, in that order on a node and in a browser alike (`circle-founding` holds the acts). It
 * hears what it missed before it acts; the file it closes on rests in the face's own record before any hive hears the act, so a run
 * cut between the two finishes on the next. The caller brings the key's seed and zero-fills it.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/layer-seats
 */
import type { CircleFile } from "@lararium/mesh/anchor-store";
import type { Repo } from "@lararium/mesh/automerge-repo";
import { closedCirclesOf, keepClosedCircle } from "@lararium/mesh/face-devices-record";
import { base64ToBytes, bytesToBase64 } from "@lararium/mesh/keeper-wire";
import { endGuest, type CircleOnFile, type ClosedCircle } from "./circle-founding.js";
import type { HiveDoor } from "./hive-port.js";

export interface CircleHere {
  readonly repo: Repo;
  /** The face's first circle, and the closed key this device's own anchors name. */
  readonly group: string;
  readonly anchored: CircleFile | undefined;
  readonly home: { readonly hive: Pick<HiveDoor, "eventsFor" | "hear" | "seats">; readonly backend: { news(): Promise<unknown> } };
}

/** `circle-not-here`: no closed key rests on this device. `card-ends-nothing`: every file refused the card or the act, and `cause` says why. */
export class CircleShut extends Error {
  constructor(readonly reason: "circle-not-here" | "card-ends-nothing", cause?: unknown) {
    super(`${reason}${cause === undefined ? "" : `: ${cause instanceof Error ? cause.message : String(cause)}`}`, { cause });
  }
}

/** Run one act by the circle's key, and hand every seated device's news to this device's hive. */
export async function byCircleKey<T extends { readonly closed: ClosedCircle; readonly news: ReadonlyMap<string, readonly Uint8Array[]> }>(at: CircleHere, act: (file: CircleOnFile) => Promise<T>): Promise<T> {
  const files = await closedCirclesOf(at.repo, at.group, at.anchored);
  if (files.length === 0) throw new CircleShut("circle-not-here");
  const missed = await at.home.hive.eventsFor(files[0]!.key);
  let did: T | null = null, fault: unknown;
  for (const { key, archive } of files) {
    try { did = await act({ key, archive: base64ToBytes(archive), missed }); break; } catch (error) { fault = error; }
  }
  if (did === null) throw new CircleShut("card-ends-nothing", fault);
  await keepClosedCircle(at.repo, at.group, { key: did.closed.key, archive: bytesToBase64(did.closed.archive) });
  // Every staying device's events rest here: this hive hands each one on as that device links.
  await at.home.hive.hear([...did.news.values()].flat());
  return did;
}

/** End a guest another device let in, on each of `locks`. Answers how many seats that guest had given left along, or null where no seat stood. `seed` gets asked for only where one does. */
export async function endGuestByCard(at: CircleHere, seed: () => Uint8Array, guest: string, locks: readonly string[]): Promise<{ readonly went: number } | null> {
  const sits = async (): Promise<boolean> => (await Promise.all(locks.map((lock) => at.home.hive.seats(lock)))).some((seats) => seats.has(guest));
  if (!await sits()) return null;
  const { went } = await byCircleKey(at, (file) => endGuest(seed(), file, at.group, locks, guest));
  if (await sits()) throw new Error("guest-sits-on: the end did not land on this device; run the same act again");
  await at.home.backend.news();
  return { went: went.length };
}
