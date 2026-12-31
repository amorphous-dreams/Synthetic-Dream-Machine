/**
 * face-route — THE SEAM A NEW FACE ASKS ITS OWN ROUTE THROUGH.
 *
 * A face's custody key rests in that face's own slot tree, bound under a human route that face asks for: the vessel's
 * route opens no sibling face, and a face's route opens no sibling. A founding or an admit that has no face custody yet
 * gathers the slots here. A CLI seats a terminal prompt; a test seats a fixed passphrase. With nothing seated the act
 * refuses by name and founds nothing, so no face ever rests under a route nobody gave.
 */
import { AsyncLocalStorage } from "node:async_hooks";
import { createHash, randomBytes } from "node:crypto";
import { assertFoundingRoute } from "./custody-session.js";
import type { SlotSpec } from "@lararium/mesh/keyslot-door";
import { FaceCardMissing, type FaceCardAsk, type FaceFoundingKeys } from "@lararium/mesh/face-card";
import { bindFaceAskCustody, bindFaceCustody, faceStandingCustody, foundFaceCustody, retireFaceAskCustody } from "./custody-seat.js";
import { loadPersonaGroupRootVerifyingKey, orphanPersonaRootKey } from "./node-vessel-identity.js";
import { personaGroupDigest } from "./persona-group-file.js";
import { CustodyLocked } from "./custody-holder.js";
import type { WardCredential } from "./ward-credential.js";

export type FaceRouteGatherer = (face: { readonly label: string }) => Promise<readonly SlotSpec[]>;

let gatherer: FaceRouteGatherer | null = null;

/** Seat the act that gathers a new face's route; `null` clears it. */
/** Whether a gatherer already sits (a host that seated its own keeps it). */
export function faceRouteSeated(): boolean { return gatherer !== null; }
export function seatFaceRoute(gather: FaceRouteGatherer | null): void { gatherer = gather; }

/**
 * THE CARD A FACE GROWS FROM (`face-card`): the founding asks here for the root and the recovery key's public half before it
 * mints anything. A CLI seats the card ceremony, a test seats a fixed card, and a standing vessel takes the grown keys beside
 * the parked route. With nothing seated the founding refuses `face-card-missing`.
 */
let cardAsk: FaceCardAsk | null = null;
/** Seat the ceremony that answers with a face's card keys; `null` clears it. */
export function seatFaceCard(ask: FaceCardAsk | null): void { cardAsk = ask; }
/** Whether a ceremony already sits (a host that seated its own keeps it). */
export function faceCardSeated(): boolean { return cardAsk !== null; }

/** One face's keys off its card, or `FaceCardMissing`. The caller zero-fills the root's seed. */
export async function gatherFaceCard(face: { readonly index: number; readonly stands: boolean; readonly name?: string }, ward?: WardCredential): Promise<FaceFoundingKeys> {
  const parkedKeys = operationRoute.getStore()?.card;
  if (parkedKeys) return parkedKeys;
  if (cardAsk === null) throw new FaceCardMissing();
  // The root an earlier run left names the place its face took on the card. A terminal beside a standing vessel holds no key to read it:
  // the face's name finds the same place, and the vessel refuses a root that differs from the one it keeps.
  const left = async (): Promise<string | null> => {
    try { return await loadPersonaGroupRootVerifyingKey(face.index) ?? await orphanPersonaRootKey(face.index, ward); }
    catch (err) { if (err instanceof CustodyLocked) return null; throw err; }
  };
  const root = face.stands ? await left() : null;
  return cardAsk({ ...face, ...(root === null ? {} : { root }) });
}

/** The acts a parked face route serves: a face's founding, a bundle's restore, and a joinee's request (its face custody born there). */
export const FACE_ROUTE_PURPOSES = ["persona-new", "bundle.restore", "fleet-join-request"] as const;
export type RoutePurpose = (typeof FACE_ROUTE_PURPOSES)[number];
/** Bind the public identifying arguments; never hash a human route or a bundle key into this name. */
export function faceRouteBindDigest(purpose: RoutePurpose, args: Readonly<Record<string, unknown>>): string {
  // A joinee's request binds the offer it answers, as the entry reads it.
  if (purpose === "fleet-join-request") return createHash("sha256").update(JSON.stringify({ purpose, offer: args["offer"] ?? null })).digest("hex");
  // Both restore callers know the sealed body only inside their run callback. Canonicalize its bytes here,
  // so the wire's base64 and the sealed act's decoded bytes bind the same bundle, including card restores.
  // With no explicit `as`, only the receiving store can choose the next free index. For that unknown index,
  // purpose + one-use + an unguessable ref stand; the known bundle bytes still bind at both ends.
  const body = args["body"];
  const bundle = purpose === "bundle.restore"
    ? createHash("sha256").update(typeof body === "string" ? Buffer.from(body, "base64") : body as Uint8Array).digest("hex") : null;
  // Match the store entry's int() parsing and the founding's default to h0.
  const index = args["handleIndex"];
  const handleIndex = typeof index === "number" && Number.isInteger(index) ? index : 0;
  return createHash("sha256").update(JSON.stringify(purpose === "persona-new"
    ? { purpose, handleIndex }
    : { purpose, bundle, as: args["as"] ?? null })).digest("hex");
}
interface ParkedRoute { slots: readonly SlotSpec[]; purpose: RoutePurpose; digest: string; card?: FaceFoundingKeys }
const parked = new Map<string, ParkedRoute>();
const operationRoute = new AsyncLocalStorage<{ slots: readonly SlotSpec[] | null; card?: FaceFoundingKeys }>();
/** Park at most four abandoned routes, each behind a fresh one-use capability, with the face's card keys where the act founds. */
export function parkFaceRoute(slots: readonly SlotSpec[], purpose: RoutePurpose, digest: string, card?: FaceFoundingKeys): string {
  const ref = randomBytes(32).toString("hex");
  parked.set(ref, { slots, purpose, digest, ...(card ? { card } : {}) });
  while (parked.size > 4) {
    const oldest = parked.keys().next().value!;
    parked.get(oldest)?.card?.root.seed.fill(0);
    parked.delete(oldest);
  }
  return ref;
}
export class FaceRouteRefused extends Error {
  override readonly name = "FaceRouteRefused";
  constructor() { super("face-route-refused: route reference absent, expired, spent, or for another operation or identifying arguments"); }
}
/** Spend the capability before the operation begins; async context isolates concurrent operations. */
export async function withFaceRoute<T>(ref: string | undefined, purpose: RoutePurpose, digest: string, act: () => Promise<T>): Promise<T> {
  if (ref === undefined) return act();
  const entry = parked.get(ref);
  parked.delete(ref); // Every presentation spends it, including a purpose or argument mismatch.
  if (!entry || entry.purpose !== purpose || entry.digest !== digest) { entry?.card?.root.seed.fill(0); throw new FaceRouteRefused(); }
  const scope = { slots: entry.slots as readonly SlotSpec[] | null, ...(entry.card ? { card: entry.card } : {}) };
  try { return await operationRoute.run(scope, act); }
  finally { scope.slots = null; entry.card?.root.seed.fill(0); }
}

export class FaceRouteAbsent extends Error {
  override readonly name = "FaceRouteAbsent";
  constructor(label: string) {
    super(`face ${label} asks its own human route and none was given: run the act at a terminal, or pass the face's route`);
  }
}

/** Hands a founding the route it gathered, so the founding's own ward act (its root's mint) rides that route: one prompt, one act. */
export type OnFaceRoute = (slots: readonly SlotSpec[]) => void;

/**
 * The route a caller parked for THIS operation (`withFaceRoute`: the CLI's `face-route` frame), spent here, or null where none was
 * parked. A founding whose face custody already stands (a reserved handle, or a founding that stopped and runs again) gathers no
 * route for its custody, yet its root acts still ride the face's route as their ward: it takes the parked one here.
 */
export function takeParkedFaceRoute(): readonly SlotSpec[] | null {
  const scoped = operationRoute.getStore();
  const handed = scoped?.slots ?? null;
  if (scoped) scoped.slots = null;
  return handed;
}

export async function gatherFaceRoute(label: string): Promise<readonly SlotSpec[]> {
  const scoped = operationRoute.getStore();
  const handed = scoped?.slots ?? null;
  if (scoped) scoped.slots = null;
  if (!handed && !gatherer) throw new FaceRouteAbsent(label);
  const slots = handed ?? await gatherer!({ label });
  assertFoundingRoute(slots);
  return slots;
}

/**
 * Make sure custody stands for the face of `group`: found it under a route the face asks for when the index names none.
 * A face that stands and rests locked refuses `FaceLocked` at its first entry; this act never opens a face by guessing.
 */
export async function ensureFaceCustodyOfGroup(group: string, onRoute?: OnFaceRoute): Promise<{ readonly custodyId: string; readonly ordinal: number }> {
  const digest = personaGroupDigest(group);
  const standing = await faceStandingCustody({ group: digest });
  if (standing !== null) return { custodyId: standing.custodyId, ordinal: standing.ordinal };
  // A joinee takes the next handle index at request time: its ordinal in the floor index.
  const slots = await gatherFaceRoute(`g${digest.slice(0, 8)}`);
  onRoute?.(slots);
  return foundFaceCustody({ group: digest, slots });
}

/** Found custody for a face that has no group yet, under its founding ask; the caller binds the group when it stands. */
export async function ensureFaceCustodyOfAsk(askDigest: string, label: string, handleIndex?: number, onRoute?: OnFaceRoute, cardMark?: string): Promise<string> {
  const standing = await faceStandingCustody({ ask: askDigest });
  if (standing !== null) return standing.custodyId;
  // A face's handle index is its ordinal: a face already settled at this index (its ask retired) serves the re-entry.
  if (handleIndex !== undefined) {
    const there = await faceStandingCustody({ ordinal: handleIndex });
    if (there !== null && there.group !== null) return there.custodyId;
    // A face RESERVED at this handle index (its first entry rested before the ask could be named) takes the ask.
    if (there !== null && there.ask === null) { await bindFaceAskCustody(there.custodyId, askDigest); return there.custodyId; }
  }
  const slots = await gatherFaceRoute(label);
  onRoute?.(slots);
  return (await foundFaceCustody({ ask: askDigest, slots, ...(handleIndex !== undefined ? { ordinal: handleIndex } : {}), ...(cardMark === undefined ? {} : { cardMark }) })).custodyId;
}

/**
 * Make sure custody stands for the face at handle index `handleIndex`, RESERVED under no group and no ask: the root of persona zero
 * rests before the seed charter whose AID the founding ask digests, so the face stands first and takes its ask when that stands.
 */
export async function ensureFaceCustodyAtHandle(handleIndex: number, label: string, onRoute?: OnFaceRoute, cardMark?: string): Promise<string> {
  const there = await faceStandingCustody({ ordinal: handleIndex });
  if (there !== null) return there.custodyId;
  const slots = await gatherFaceRoute(label);
  onRoute?.(slots);
  return (await foundFaceCustody({ ordinal: handleIndex, slots, ...(cardMark === undefined ? {} : { cardMark }) })).custodyId;
}

/**
 * The face's group stands: bind its digest to the face founded under the ask, move the ask's entries under the group, and
 * retire the ask from the floor index. A face whose ask already retired (an earlier run bound it) moves nothing.
 */
export async function settleFaceCustody(askDigest: string, group: string, moveEntries: () => Promise<void>): Promise<void> {
  const digest = personaGroupDigest(group);
  const byAsk = await faceStandingCustody({ ask: askDigest });
  if (byAsk === null) {
    if (await faceStandingCustody({ group: digest }) === null) throw new Error("[face-route] the face of this founding stands in no custody; found it again");
    return;
  }
  await bindFaceCustody(byAsk.custodyId, digest);
  await moveEntries();
  await retireFaceAskCustody(byAsk.custodyId);
}
