/**
 * older-root: the key that signs for a face crosses to its joined home, wherever the person's passphrase gets typed.
 *
 * The root rests behind the passphrase, so it crosses only inside the process that hears one: a house holding its own keys hears it at
 * the unlock (`older-home`), and a house whose keys rest in a keeper apart has the keeper hear it at the light. This module opens no
 * store and loads no key engine, so the keeper's process carries it too.
 *
 * Meme: lar:///ha.ka.ba/lararium/node/older-home
 */
import { readFaceAddressSecret, readFaceJoinRecord } from "./fleet-join-custody.js";
import { listAnchoredPersonas, loadIdentityAnchors } from "./identity-anchors.js";
import { landPersonaRoot, loadPersonaGroupRootSeed, loadPersonaGroupRootVerifyingKey } from "./node-vessel-identity.js";
import { namesPulama } from "./pulama-seat.js";
import type { WardCredential } from "./ward-credential.js";

/** An older half keeps its place until the person types the passphrase its root rests behind. */
export class RootWaits extends Error {
  readonly reason = "older-home-root-waits" as const;
  constructor() { super(`its older half holds the key that signs for it, behind your passphrase; ${namesPulama()
    ? "light the key keeper with your passphrase (`lares pulama light`), and the joined home takes that half over as the house next stands"
    : "unlock this house with your passphrase once, and the joined home takes that half over"}`); this.name = "RootWaits"; }
}

/** One face's two homes, by the places their faces hold here. */
export interface TwoHomes { readonly older: number; readonly newer: number }
/** The faces that stand open here twice, off one card: one founded here and one joined. */
export async function facesInTwoHomes(): Promise<readonly TwoHomes[]> {
  const open = await Promise.all((await listAnchoredPersonas()).map(async (face) => {
    const anchors = (await loadIdentityAnchors(face))!;
    return { face, prefix: anchors.personaKelPrefix, joined: (await readFaceJoinRecord(anchors.personaGroupId)) !== null };
  }));
  return open.filter((one) => one.joined).flatMap((newer) => open.filter((one) => !one.joined && one.prefix === newer.prefix).map((older) => ({ older: older.face, newer: newer.face })));
}

/** Both homes must compute one address for each page; a joined home that computes others would show none of what it took. */
export async function sameAddresses(one: string, other: string): Promise<boolean> {
  const a = await readFaceAddressSecret(one), b = await readFaceAddressSecret(other);
  try { return a !== null && b !== null && a.length === b.length && a.every((byte, at) => byte === b[at]); } finally { a?.fill(0); b?.fill(0); }
}

/** Lay the root the older half holds under the joined face too, under the passphrase a person typed. A joined face that holds it already needs nothing. */
export async function rootCrosses(older: number, newer: number, ward: WardCredential | undefined): Promise<void> {
  const key = await loadPersonaGroupRootVerifyingKey(older);
  if (key === undefined || await loadPersonaGroupRootVerifyingKey(newer) !== undefined) return;
  if (ward === undefined) throw new RootWaits();
  const seed = await loadPersonaGroupRootSeed(older, ward);
  try { await landPersonaRoot(newer, { signingKey: Buffer.from(seed).toString("hex"), verifyingKey: key }, ward); } finally { seed.fill(0); }
}

/** Every root an older half still holds alone crosses now, for the faces that stand open. Answers the joined faces that took one. */
export async function rootsCross(ward: WardCredential): Promise<readonly number[]> {
  const took: number[] = [];
  for (const { older, newer } of await facesInTwoHomes()) {
    if (await loadPersonaGroupRootVerifyingKey(newer) !== undefined || await loadPersonaGroupRootVerifyingKey(older) === undefined) continue;
    const from = (await loadIdentityAnchors(older))!.personaGroupId, into = (await loadIdentityAnchors(newer))!.personaGroupId;
    if (!await sameAddresses(from, into)) continue;
    await rootCrosses(older, newer, ward);
    took.push(newer);
  }
  return took;
}
