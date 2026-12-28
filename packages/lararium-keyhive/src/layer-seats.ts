/**
 * layer-seats — who reads and who writes a wiki's shared layer, landed on the hive that seats them.
 *
 * THE HIVE HOLDS THE ONE LIST. A share names faces and what each may do; this brings the seats of each store the wiki lays to
 * that, and reads them back from the hive alone. No ledger mirrors them.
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
import { askerRefusal } from "@lararium/mesh/hand-refusal";
import { WorkingLayerRefusal } from "@lararium/mesh/working-layer";
import { bareId } from "./bare-id.js";
import type { HiveDoor } from "./hive-port.js";

/** One face a share names, by its circle's id. */
export interface LayerMember { readonly circle: string; readonly access: "read" | "write" }

export interface LayerLanding {
  readonly slug: string;
  /** Every store this wiki lays; two where two devices began it apart. */
  readonly stores: readonly string[];
  /** The owning face's circle and any relay the owner seated: no landing moves these. */
  readonly keeps: readonly string[];
  readonly members: readonly LayerMember[];
  /** A face this wiki names stands shut, so its circle goes unsaid: the seat of an unnamed circle stays until a landing hears them all. */
  readonly unheard?: boolean;
  /** The line a person runs, given where no person's hand placed this landing. A store in `fresh` holds no past to give. */
  readonly handless?: string;
  readonly fresh?: ReadonlySet<string>;
}

/** What one landing moved, by circle. A replay moves nothing. */
export interface LayerLanded { readonly seated: readonly string[]; readonly removed: readonly string[]; readonly demoted: readonly string[] }

export async function landLayerSeats(hive: Pick<HiveDoor, "id" | "seat" | "unseat" | "seats">, landing: LayerLanding): Promise<LayerLanded> {
  // The hive names each seat bare, so every name a record hands over reads bare before the two meet.
  const kept = new Set([hive.id, ...landing.keeps].map(bareId));
  const wanted = new Map(landing.members.map((m) => [bareId(m.circle), m.access === "write" ? "edit" : "read"] as const).filter(([circle]) => !kept.has(circle)));
  const plans = await Promise.all(landing.stores.map(async (store) => {
    const held = await hive.seats(store);
    const removed = landing.unheard ? [] : [...held.keys()].filter((who) => !kept.has(who) && !wanted.has(who));
    const moving = [...wanted].filter(([who, power]) => held.get(who) !== power);
    // Ending a seat ends the seats it gave, so everyone staying gets named; an admin seat came with the store, and no writer gave it.
    const staying = [...held].filter(([who, power]) => power !== "admin" && who !== hive.id && !removed.includes(who)).map(([who]) => who);
    return { store, staying, removed, demoted: moving.filter(([who, power]) => power === "read" && held.has(who)).map(([who]) => who), seating: moving, entering: moving.filter(([who]) => !held.has(who)) };
  }));
  if (landing.handless !== undefined && plans.some((plan) => plan.entering.length > 0 && landing.fresh?.has(plan.store) !== true)) {
    throw new WorkingLayerRefusal("seat-needs-a-hand", `the shared layer of "${landing.slug}" already stands, and a new seat reads all of it; a person gives that seat by hand: ${landing.handless}`);
  }
  for (const { store, staying, removed, demoted, seating } of plans) {
    for (const who of [...removed, ...demoted]) await hive.unseat(store, who, staying.filter((other) => other !== who));
    for (const [who, power] of seating) await hive.seat(store, who, power);
  }
  const all = (of: (plan: (typeof plans)[number]) => readonly string[]): string[] => [...new Set(plans.flatMap(of))].sort();
  return { seated: all((plan) => plan.entering.map(([who]) => who)), removed: all((plan) => plan.removed), demoted: all((plan) => plan.demoted) };
}

/** Whether a landing asks under a person's hand: at their terminal (`cli`), or at their glass once the keeper spent a password pass for it (`tab`). A seat, a watcher and an ask no door read all answer no. */
export function landsUnderAHand(context: { readonly asker?: string }): boolean {
  return askerRefusal(context.asker, { terminal: true }) === null;
}
