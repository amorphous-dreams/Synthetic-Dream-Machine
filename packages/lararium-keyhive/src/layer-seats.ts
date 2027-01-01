/**
 * layer-seats — who reads and who writes a wiki's shared layer, landed on the hive that seats them.
 *
 * THE HIVE HOLDS THE ONE LIST, and every device of the owner's face reads it. This device brings what its person SAID: who takes a seat, and
 * whose seat ends. A circle on the lock that this device's share never named sits there by another device's word, so the landing moves
 * nothing of it and names it (`beside`).
 *
 * A SHARE THAT STANDS AS THIS DEVICE LAST LANDED IT ASKS FOR NOTHING (`seats-to-give`). Where such a circle has left the lock, another device
 * ended it, and the landing names it (`gone`) and seats nobody.
 *
 * A FACE SITS BY ITS CIRCLE, so every device of that face reads what the circle may.
 *
 * A SEAT CARRIES THE STORE'S PAST, so a person gives it: where no hand stands behind a landing, a fresh seat on a store that
 * already stood refuses `seat-needs-a-hand` before any seat moves, on any store.
 *
 * A WRITER TURNED READER loses its seat first and takes the smaller one after. A stop between the two leaves it no seat, and the
 * next landing gives the reader's one.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/layer-seats
 */
import { endSeatHere } from "./share-seat.js";
import { askerRefusal } from "@lararium/mesh/hand-refusal";
import { WorkingLayerRefusal } from "@lararium/mesh/working-layer";
import { bareId } from "./bare-id.js";
import type { HiveDoor } from "./hive-port.js";
import { seatsToGive, type SeatRight } from "./seats-to-give.js";

/** One face a share names, by its circle's id. */
export interface LayerMember { readonly circle: string; readonly access: "read" | "write"; /** What this device last asked for this face, by store; absent where a person names it now. */ readonly landed?: ReadonlyMap<string, SeatRight> }

export interface LayerLanding {
  readonly slug: string;
  /** Every store this wiki lays; two where two devices began it apart. */
  readonly stores: readonly string[];
  /** The owning face's circle and any relay the owner seated: no landing moves these. */
  readonly keeps: readonly string[];
  readonly members: readonly LayerMember[];
  /** Seat each member from this device too where another device's seat holds them (`seatOnLocks`). */
  readonly vouch?: boolean;
  /** Whose seat a person ended: each circle they took out, or `all` where they ended the share. Absent ends none. */
  readonly ends?: "all" | readonly string[];
  /** The line a person runs, given where no person's hand placed this landing. A store in `fresh` holds no past to give. */
  readonly handless?: string;
  readonly fresh?: ReadonlySet<string>;
}

/** What one landing moved, by circle. A replay moves nothing. */
export interface LayerLanded { readonly seated: readonly string[]; readonly removed: readonly string[]; readonly demoted: readonly string[]; readonly gone: readonly string[]; readonly beside: readonly string[]; /** Each circle a person ended that sits on by another device's word, with the locks it sits on: the card alone ends it. */ readonly held: ReadonlyMap<string, readonly string[]> }

export async function landLayerSeats(hive: Pick<HiveDoor, "id" | "seat" | "unseat" | "seats">, landing: LayerLanding): Promise<LayerLanded> {
  // The hive names each seat bare, so every name a record hands over reads bare before the two meet.
  const kept = new Set([hive.id, ...landing.keeps].map(bareId));
  const lists = await Promise.all(landing.stores.map(async (store) => ({ store, held: await hive.seats(store) })));
  const wanted = new Map<string, ReadonlyMap<string, SeatRight>>(), gone: string[] = [], named = new Set(landing.members.map((m) => bareId(m.circle)));
  for (const { circle, access, landed } of landing.members) {
    const who = bareId(circle), seats = kept.has(who) ? undefined : seatsToGive(lists.map(({ store, held }) => ({ lock: store, held })), who, access === "write" ? "edit" : "read", landed);
    if (seats === null) gone.push(who); else if (seats) wanted.set(who, seats);
  }
  const ends = landing.ends === "all" ? null : new Set((landing.ends ?? []).map(bareId));
  const plans = lists.map(({ store, held }) => {
    const removed = [...held.keys()].filter((who) => !kept.has(who) && !wanted.has(who) && (ends === null || ends.has(who)));
    const moving = [...wanted].map(([who, seats]) => [who, seats.get(store)!] as const).filter(([who, power]) => held.get(who) !== power || landing.vouch === true);
    // Ending a seat ends the seats it gave, so everyone staying gets named; an admin seat came with the store, and no writer gave it.
    const staying = [...held].filter(([who, power]) => power !== "admin" && who !== hive.id && !removed.includes(who)).map(([who]) => who);
    return { store, staying, removed, demoted: moving.filter(([who, power]) => power === "read" && held.has(who) && held.get(who) !== power).map(([who]) => who), seating: moving, entering: moving.filter(([who]) => !held.has(who)), beside: [...held.keys()].filter((who) => !kept.has(who) && !named.has(who) && !removed.includes(who)) };
  });
  if (landing.handless !== undefined && plans.some((plan) => plan.entering.length > 0 && landing.fresh?.has(plan.store) !== true)) {
    throw new WorkingLayerRefusal("seat-needs-a-hand", `the shared layer of "${landing.slug}" already stands, and a new seat reads all of it; a person gives that seat by hand: ${landing.handless}`);
  }
  // ONE SEAT ANOTHER DEVICE HOLDS stops no other: the rest land, and the caller hears whom the card has to end.
  const stuck = new Map<string, string[]>();
  for (const { store, staying, removed, demoted, seating } of plans) {
    for (const who of [...removed, ...demoted]) if (await endSeatHere(hive, store, who, staying.filter((other) => other !== who), demoted.includes(who) ? "read" : undefined)) stuck.set(who, [...stuck.get(who) ?? [], store]);
    for (const [who, power] of seating) if (!stuck.get(who)?.includes(store)) await hive.seat(store, who, power);
  }
  const all = (of: (plan: (typeof plans)[number]) => readonly string[]): string[] => [...new Set(plans.flatMap(of))].sort();
  return { seated: all((plan) => plan.entering.map(([who]) => who)), removed: all((plan) => plan.removed).filter((who) => !stuck.has(who)), demoted: all((plan) => plan.demoted).filter((who) => !stuck.has(who)), held: stuck, gone: gone.sort(), beside: all((plan) => plan.beside) };
}

/** Whether a landing asks under a person's hand: at their terminal (`cli`), or at their glass once the keeper spent a password pass for it (`tab`). A seat, a watcher and an ask no door read all answer no. */
export function landsUnderAHand(context: { readonly asker?: string }): boolean {
  return askerRefusal(context.asker, { terminal: true }) === null;
}
