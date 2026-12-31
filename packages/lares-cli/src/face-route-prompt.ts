/**
 * face-route-prompt — THE ROUTE A NEW FACE ASKS FOR.
 *
 * Each face seals its custody under a key wrapped in that face's own slot tree, bound under a human route the face
 * asks for when it founds: the vessel's route opens no sibling face and no face's route opens the vessel. A terminal
 * answers with a prompt; a harness seats its own route explicitly (`tools/test-ward-route.mjs`); with neither, the act
 * refuses by name and founds nothing. No marker file ever answers for a route.
 */
import type { SlotSpec } from "@lararium/mesh/keyslot-door";
import { faceRouteBindDigest, faceRouteSeated, gatherFaceCard, gatherFaceRoute, seatFaceRoute } from "@lararium/node";
import { hex } from "@lararium/mesh/crypto";
import { sendCustodyFrame } from "./custody-door.js";
import { gatherFoundingRoute, requireTty } from "./custody-prompt.js";
import { faceWho } from "@lararium/mesh/face-who";

/**
 * THE ONE ROUTE OF THIS FOUNDING (operator ruling 2026-12-09): the route a founding gathered seals the vessel's tree and every
 * face that founding names, each tree its own wrapped key, KDF salt and slot ids, so a later `rekey` of one slot moves no other.
 * A face founded by any later act asks a route of its own.
 */
let routeOfThisFounding: readonly SlotSpec[] | null = null;

/** Why a new face over a standing vessel's door binds a passphrase alone. */
export const STANDING_VESSEL_PASSPHRASE_ONLY = "a standing vessel takes a passphrase route for a new face over its door; stop the vessel to bind a paper sheet";

/** Set while a route gathers for a standing vessel's door: the bind prompt then offers the passphrase alone. */
let gatheringForStandingVessel = false;
/** Name the route this founding gathered, for every face the same founding founds; `null` ends it once the founding settles. */
export function noteFoundingRoute(slots: readonly SlotSpec[] | null): void { routeOfThisFounding = slots; }

/**
 * One new face's route: the founding's own route while a founding runs, else a prompt on a terminal, and nothing else. No file
 * answers for it: a face (and the ward it binds) founds only under a route a person typed. A test harness seats its route
 * explicitly (`tools/test-ward-route.mjs`, loaded ahead of the binary); the product never reads a marker here.
 */
export async function gatherNewFaceRoute(face: { readonly label: string }): Promise<readonly SlotSpec[]> {
  if (routeOfThisFounding !== null) return routeOfThisFounding;
  // A face takes its route before it takes a name, so the line speaks the number that seats its key.
  const who = `a new face (${face.label.replace(/^h(\d+)$/, "face=$1")})`;
  requireTty(who);
  process.stdout.write(`${who.replace(/^a/, "A")} takes a route of its own, apart from this vessel's. Lose it and this face's sealed state opens for no one.\n`);
  return gatherFoundingRoute(gatheringForStandingVessel ? { passphraseOnly: STANDING_VESSEL_PASSPHRASE_ONLY } : {});
}

/** Seat the gatherer the face-founding acts of this process ask. */
export function seatNewFaceRoute(): void { if (!faceRouteSeated()) seatFaceRoute(gatherNewFaceRoute); }

/**
 * The card keys a founding inside the standing vessel takes, grown in this process: the card itself never crosses. Such a
 * founding completes one that stopped, so the card that stopped run showed answers for it.
 */
async function cardKeysFor(index: number, called?: string): Promise<{ readonly rootSeed: string; readonly rootKey: string; readonly recoveryKey: string; readonly circleSeed: string; readonly name: string; readonly mark?: string }> {
  const { root, recovery, circle, name, mark } = await gatherFaceCard({ index, stands: true, ...(called === undefined ? {} : { name: called }) });
  try { return { rootSeed: hex(root.seed), rootKey: root.verifyingKey, recoveryKey: recovery.verifyingKey, circleSeed: hex(circle.seed), name: name.slice(2), ...(mark === undefined ? {} : { mark }) }; }
  finally { root.seed.fill(0); circle.seed.fill(0); }
}

/**
 * Hand a new face's route to the vessel standing on this store, over its custody door, before a face founds inside it.
 * The route rides the custody frame alone: a verb's arguments get hashed into a receipt, so the route never rides one.
 */
export async function handFaceRouteToVessel(label: string, purpose: "persona-new" | "bundle.restore" | "fleet-join-request", args: Readonly<Record<string, unknown>>, called?: string): Promise<string> {
  // The gatherer this process seated asks (the binary seats the terminal prompt; a harness seats its own route explicitly).
  // THE PROMPT KNOWS FIRST: it offers the passphrase alone, so no sheet prints that the door would then refuse.
  gatheringForStandingVessel = true;
  let slots: readonly SlotSpec[];
  try { slots = await gatherFaceRoute(label); } finally { gatheringForStandingVessel = false; }
  // A harness that seats its own route still meets the door's rule here.
  for (const slot of slots) {
    if (slot.pins.some((pin) => pin.kind !== "passphrase")) throw new Error(STANDING_VESSEL_PASSPHRASE_ONLY);
  }
  const card = purpose === "persona-new" ? await cardKeysFor(Number(args["handleIndex"] ?? 0), called) : undefined;
  const answer = await sendCustodyFrame({ op: "face-route", slots, purpose, argsDigest: faceRouteBindDigest(purpose, args), ...(card ? { card } : {}) });
  if (answer === null || typeof answer["ref"] !== "string") {
    throw new Error("the standing vessel did not take the new face's route; nothing was founded");
  }
  return answer["ref"] as string;
}

/**
 * Hand a face's EXISTING route to the standing vessel, for a founding that stopped midway (its custody and anchors stand, its
 * plane entry does not): the act runs again under the route that face already binds, so the ward door asks it ONCE, hidden, and
 * nothing binds a new one (`persona-route-rebind`). The route rides the custody frame alone, as a new face's does.
 */
export async function handExistingFaceRouteToVessel(face: number, purpose: "persona-new", args: Readonly<Record<string, unknown>>, called?: string): Promise<string> {
  // LOADED WHEN ASKED: the ward door reaches the store door and its session connector, and this module rides every founding's import
  // graph (a suite's setup loads it), so a static import would load the connector before a suite can mock it.
  const { gatherWardRoute } = await import("./ward-door.js");
  const route = await gatherWardRoute(`lares persona new ${face} (completing the founding of ${faceWho(face)})`, face);
  const slots: SlotSpec[] = route.flatMap((c) => (c.kind === "passphrase" ? [{ t: 1, pins: [{ kind: "passphrase" as const, passphrase: c.passphrase }] }] : []));
  if (slots.length === 0) throw new Error(STANDING_VESSEL_PASSPHRASE_ONLY);
  const answer = await sendCustodyFrame({ op: "face-route", slots, purpose, argsDigest: faceRouteBindDigest(purpose, args), card: await cardKeysFor(face, called) });
  if (answer === null || typeof answer["ref"] !== "string") throw new Error(`the standing vessel did not take the route of ${faceWho(face)}; nothing was founded`);
  return answer["ref"] as string;
}
