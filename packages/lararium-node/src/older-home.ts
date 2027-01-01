/**
 * older-home: the joined home takes over the pages of the home this device founded from the same card.
 *
 * One card typed at two devices founds two circles. Once this device joined the other's circle, the face stands here twice: the home
 * it founded alone, whose words no other device opens, and the joined one. Both compute the same address for each page, so the joined
 * home copies every page under its own lock (`handPages`), takes the pet name, and the older home rests.
 *
 * READ OFF WHAT STANDS, never off the join's own moment: two open faces off one card, of which one holds a join record. A house asks as
 * it stands, before any face lights, so a face that rested locked through the landing gets taken over at the first standing that finds it
 * open, and a run that stops anywhere goes on at the next.
 *
 * THE ROOT CROSSES FIRST. It signs the face's commits, its code approvals and the raise, and it rests behind the person's passphrase. So
 * an older half that holds the root waits for an unlock where the person typed it; until then nothing moves, and the house says so.
 *
 * NOTHING GETS DELETED. The older face leaves the face list, where its place names the joined one from then on, and its sealed files rest where they lie.
 * A page that did not cross whole keeps the older home standing, and the act names it.
 *
 * Meme: lar:///ha.ka.ba/lararium/node/older-home
 */
import { join } from "node:path";
import { lightFaceOn, homesOf } from "@lararium/keyhive/repo-homes";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import type { Repo } from "@lararium/mesh/automerge-repo";
import { retireFaceCustody, faceStandingCustody } from "./custody-seat.js";
import { loadFaceAtomOfGroup } from "./face-atom-store.js";
import { readFaceLabelsHere, writeFaceLabel } from "./face-labels.js";
import { readFaceAddressSecret, readFaceJoinRecord } from "./fleet-join-custody.js";
import { listAnchoredPersonas, loadIdentityAnchors } from "./identity-anchors.js";
import { landPersonaRoot, loadPersonaGroupRootSeed, loadPersonaGroupRootVerifyingKey, makeNodePersonaPetnameStore } from "./node-vessel-identity.js";
import type { WardCredential } from "./ward-credential.js";
import { HOUSE_WORN_FACE_FILE, namesPulama, readHouseWornFace } from "./pulama-seat.js";
import { atomicWriteFileSync } from "./fs-atomic.js";
import { larConfigHome, larHouseRoot } from "./vessel-paths.js";

/** An older half keeps its place until the person types the passphrase its root rests behind. */
export class RootWaits extends Error {
  readonly reason = "older-home-root-waits" as const;
  constructor() { super(`its older half holds the key that signs for it, behind your passphrase; ${namesPulama()
    ? "this house keeps its keys in a keeper apart, which carries that key for nobody yet, so both halves stand on"
    : "unlock this house with your passphrase once, and the joined home takes that half over"}`); this.name = "RootWaits"; }
}

/** One face's two homes, by the places their faces hold here. */
export interface TwoHomes { readonly older: number; readonly newer: number }
export interface HomeTaken extends TwoHomes {
  /** The pages that read on in the joined home. */
  readonly handed: readonly string[];
  /** Pages whose words did not all cross. Where any stands, the older home stands on and the next run asks again. */
  readonly stuck: readonly { readonly document: string; readonly why: string }[];
  /** Wikis a friend lent the older half, which the friend must share with the joined face again. */
  readonly lent: readonly string[];
  /** This face's own pages that a guest read by a seat in the older home. */
  readonly guests: readonly string[];
  /** The pet name the joined face wears now, where the older one wore any. */
  readonly called: string | null;
}

/** The faces that stand open here twice, off one card: one founded here and one joined. */
export async function facesInTwoHomes(): Promise<readonly TwoHomes[]> {
  const open = await Promise.all((await listAnchoredPersonas()).map(async (face) => {
    const anchors = (await loadIdentityAnchors(face))!;
    return { face, prefix: anchors.personaKelPrefix, joined: (await readFaceJoinRecord(anchors.personaGroupId)) !== null };
  }));
  return open.filter((one) => one.joined).flatMap((newer) => open.filter((one) => !one.joined && one.prefix === newer.prefix).map((older) => ({ older: older.face, newer: newer.face })));
}

/** Both homes must compute one address for each page; a joined home that computes others would show none of what it took. */
async function sameAddresses(one: string, other: string): Promise<boolean> {
  const a = await readFaceAddressSecret(one), b = await readFaceAddressSecret(other);
  try { return a !== null && b !== null && a.length === b.length && a.every((byte, at) => byte === b[at]); } finally { a?.fill(0); b?.fill(0); }
}

async function lit(repo: Repo, group: string): Promise<string> {
  const seed = await loadFaceAtomOfGroup(group);
  if (seed === null) throw new Error("older-home-atomless: a face of this card holds no key here, so nothing moved");
  try { const { key } = faceAtomKeyFromSeed(seed, group); await lightFaceOn(repo, key, seed, group); return key; } finally { seed.fill(0); }
}

/** The house remembers which face it last wore by its place, so the note turns with the face. */
function moveLastWorn(older: number, newer: number): void {
  if (readHouseWornFace(larConfigHome) === older) atomicWriteFileSync(join(larConfigHome(), HOUSE_WORN_FACE_FILE), `${newer}\n`);
}

/** Lay the root the older half holds under the joined face too, under the passphrase a person typed. A joined face that holds it already needs nothing. */
async function rootCrosses(older: number, newer: number, ward: WardCredential | undefined): Promise<void> {
  const key = await loadPersonaGroupRootVerifyingKey(older);
  if (key === undefined || await loadPersonaGroupRootVerifyingKey(newer) !== undefined) return;
  if (ward === undefined) throw new RootWaits();
  const seed = await loadPersonaGroupRootSeed(older, ward);
  try { await landPersonaRoot(newer, { signingKey: Buffer.from(seed).toString("hex"), verifyingKey: key }, ward); } finally { seed.fill(0); }
}

/** Take every older home over. Each step runs again safely; the older face leaves the list last, so a run cut short finds both again. */
export async function takeOlderHomes(repo: Repo, ward?: WardCredential): Promise<readonly HomeTaken[]> {
  const taken: HomeTaken[] = [];
  for (const { older, newer } of await facesInTwoHomes()) {
    const from = (await loadIdentityAnchors(older))!.personaGroupId, into = (await loadIdentityAnchors(newer))!.personaGroupId;
    if (!await sameAddresses(from, into)) throw new Error("older-home-apart: the two homes of this face compute different addresses, so nothing moved and both stand as they stood");
    await rootCrosses(older, newer, ward);
    const olderKey = await lit(repo, from), ran = await homesOf(repo).hives.handOver(olderKey, await lit(repo, into));
    const names = await makeNodePersonaPetnameStore(), called = await names.get(older) ?? null;
    if (ran.stuck.length === 0) {
      if (called !== null) await names.set(newer, called);
      // The label turns before the joined face's first pour: a pour that met the older number would make a second folder by this name.
      for (const label of readFaceLabelsHere(larHouseRoot())) if (label.handleIndex === older && label.petname === called) writeFaceLabel({ ...label, handleIndex: newer, group: into }, larHouseRoot());
      moveLastWorn(older, newer);
      const leaves = await faceStandingCustody({ ordinal: older }), stays = await faceStandingCustody({ ordinal: newer });
      if (leaves !== null && stays !== null) await retireFaceCustody(leaves.custodyId, stays.custodyId);
    }
    await homesOf(repo).hives.darken(olderKey);
    taken.push({ older, newer, called, handed: ran.handed, stuck: ran.stuck, lent: ran.lent, guests: ran.guests });
  }
  return taken;
}

/** What a person hears once a home got taken over, and what they still have to do. */
export function homeTakenWords(home: HomeTaken): readonly string[] {
  const name = home.called ?? "this face", pages = (n: number): string => `${n} wiki layer${n === 1 ? "" : "s"}`;
  if (home.stuck.length > 0) return [`${name} stands here twice, and ${pages(home.stuck.length)} did not cross whole into the joined home; nothing left, and the next standing tries again. First: ${home.stuck[0]!.document}, ${home.stuck[0]!.why}`];
  return [
    `${name} stood here twice, once founded here and once joined; the joined home holds both now (${pages(home.handed.length)} crossed)`,
    ...home.lent.length === 0 ? [] : [`${pages(home.lent.length)} that somebody shared with the older home stayed behind: ask whoever keeps them to share with ${name} again`],
    ...home.guests.length === 0 ? [] : [`${pages(home.guests.length)} had guests in the older home: invite them again`],
  ];
}
