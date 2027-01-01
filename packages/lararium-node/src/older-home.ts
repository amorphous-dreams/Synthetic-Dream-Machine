/**
 * older-home: a house's own hands for the order in which a joined home takes an older one over (`@lararium/mesh/older-home`).
 *
 * The house asks as it stands, before any face lights, so a face that rested locked through the join gets its turn at the first standing
 * that finds it open. The root crosses at whichever door hears the passphrase (`older-root`).
 *
 * NOTHING GETS DELETED. The older face leaves the face list, where its place names the joined one from then on, and its sealed files rest where they lie.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/older-home
 */
import { join } from "node:path";
import { lightFaceOn, homesOf } from "@lararium/keyhive/repo-homes";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import { takeOlderHomes as take, type HomeTaken } from "@lararium/mesh/older-home";
import type { Repo } from "@lararium/mesh/automerge-repo";
import { retireFaceCustody, faceStandingCustody } from "./custody-seat.js";
import { loadFaceAtomOfGroup } from "./face-atom-store.js";
import { readFaceLabelsHere, writeFaceLabel } from "./face-labels.js";
import { readFaceAddressSecret } from "./fleet-join-custody.js";
import { makeNodePersonaPetnameStore } from "./node-vessel-identity.js";
import { openHomes, rootCrosses } from "./older-root.js";
import type { WardCredential } from "./ward-credential.js";
import { HOUSE_WORN_FACE_FILE, readHouseWornFace } from "./pulama-seat.js";
import { atomicWriteFileSync } from "./fs-atomic.js";
import { larConfigHome, larHouseRoot } from "./vessel-paths.js";

async function lit(repo: Repo, group: string): Promise<string> {
  const seed = await loadFaceAtomOfGroup(group);
  if (seed === null) throw new Error("older-home-atomless: a face of this card holds no key here, so nothing moved");
  try { const { key } = faceAtomKeyFromSeed(seed, group); await lightFaceOn(repo, key, seed, group); return key; } finally { seed.fill(0); }
}

/** Take every older home over. Each step runs again safely; the older face leaves the list last, so a run cut short finds both again. */
export const takeOlderHomes = (repo: Repo, ward?: WardCredential): Promise<readonly HomeTaken<number>[]> => take<number>({
  open: openHomes,
  secretOf: readFaceAddressSecret,
  rootCrosses: (older, newer) => rootCrosses(older, newer, ward),
  light: (group) => lit(repo, group),
  handOver: (olderKey, newerKey) => homesOf(repo).hives.handOver(olderKey, newerKey),
  darken: async (olderKey) => { await homesOf(repo).hives.darken(olderKey); },
  async takesName(older, newer) {
    const names = await makeNodePersonaPetnameStore(), called = await names.get(older.face) ?? null;
    if (called !== null) await names.set(newer.face, called);
    // The label turns before the joined face's first pour: a pour that met the older number would make a second folder by this name.
    for (const label of readFaceLabelsHere(larHouseRoot())) if (label.handleIndex === older.face && label.petname === called) writeFaceLabel({ ...label, handleIndex: newer.face, group: newer.group }, larHouseRoot());
    // The house remembers which face it last wore by its place, so the note turns with the face.
    if (readHouseWornFace(larConfigHome) === older.face) atomicWriteFileSync(join(larConfigHome(), HOUSE_WORN_FACE_FILE), `${newer.face}\n`);
    return called;
  },
  async leaves(older, newer) {
    const going = await faceStandingCustody({ ordinal: older }), stays = await faceStandingCustody({ ordinal: newer });
    if (going !== null && stays !== null) await retireFaceCustody(going.custodyId, stays.custodyId);
  },
});
