/**
 * older-root: the key that signs for a face crosses to its joined home, wherever the person's passphrase gets typed.
 *
 * The root rests behind the passphrase, so it crosses only inside the process that hears one: a house holding its own keys hears it at
 * the unlock (`older-home`), and a house whose keys rest in a keeper apart has the keeper hear it at the light. This module opens no
 * store and loads no key engine, so the keeper's process carries it too.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/older-home
 */
import { facesInTwoHomes, sameAddresses, type OpenHome } from "@lararium/mesh/older-home";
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

/** The faces that stand open here, as the takeover reads them. */
export async function openHomes(): Promise<readonly OpenHome<number>[]> {
  return Promise.all((await listAnchoredPersonas()).map(async (face) => {
    const { personaGroupId: group, personaKelPrefix: prefix } = (await loadIdentityAnchors(face))!;
    return { face, group, prefix, joined: (await readFaceJoinRecord(group)) !== null };
  }));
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
  for (const { older, newer } of facesInTwoHomes(await openHomes())) {
    if (await loadPersonaGroupRootVerifyingKey(newer.face) !== undefined || await loadPersonaGroupRootVerifyingKey(older.face) === undefined) continue;
    if (!await sameAddresses(older.group, newer.group, readFaceAddressSecret)) continue;
    await rootCrosses(older.face, newer.face, ward);
    took.push(newer.face);
  }
  return took;
}
