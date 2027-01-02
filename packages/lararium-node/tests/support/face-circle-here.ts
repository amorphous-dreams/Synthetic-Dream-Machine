/** What a standing vessel lends a backup's cut, with no vessel composed: the face's own home, lit in the store this process holds. */
import type { Repo } from "@automerge/automerge-repo";
import type { Hive } from "@lararium/keyhive/hive";
import { bookOfFace, type FaceBook } from "@lararium/keyhive/face-book";
import { faceHomeOver } from "@lararium/keyhive/face-home";
import { homesOf, lightFaceOn } from "@lararium/keyhive/repo-homes";
import { addressOfDocument } from "@lararium/mesh/automerge-repo";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import type { RestoreCard } from "@lararium/keyhive/face-restore-read";
import { loadFaceAtomOfGroup } from "../../src/face-atom-store.js";
import { readFaceAddressSecret } from "../../src/fleet-join-custody.js";
import type { BackupDoor } from "@lararium/keyhive/face-bundle-cut";
import { faceCircleHere } from "../../src/face-circle-here.js";
import { loadIdentityAnchors } from "../../src/identity-anchors.js";
import { readLocalPersonaKelChain } from "../../src/local-persona-kel.js";
import { grownFace } from "./test-face-card.js";

type WithRepo = <T>(act: (repo: Repo) => Promise<T>) => Promise<T>;

/** The hive of the face at `ordinal`, lit, and the key it stands under. */
export async function hiveHere(repo: Repo, ordinal: number): Promise<{ readonly key: string; readonly hive: Hive }> {
  const group = (await loadIdentityAnchors(ordinal))!.personaGroupId, seed = (await loadFaceAtomOfGroup(group))!;
  const key = faceAtomKeyFromSeed(seed, group).key;
  await lightFaceOn(repo, key, seed, group);
  return { key, hive: homesOf(repo).hives.face(key)!.hive };
}

/** The names book of the face at `ordinal`, as the house opens it for that face. */
export async function bookHere(repo: Repo, ordinal: number): Promise<FaceBook> {
  const { key } = await hiveHere(repo, ordinal), { hives } = homesOf(repo), secret = (await readFaceAddressSecret((await loadIdentityAnchors(ordinal))!.personaGroupId))!;
  return bookOfFace(faceHomeOver(repo, { begins: (id) => hives.begins(id, key), holds: (id) => hives.face(key)!.backend.holds(addressOfDocument(id)) }), () => secret.slice());
}

export const backupDoorHere = (withRepo: WithRepo, ordinal = 0): BackupDoor => ({
  lit: (face) => face === ordinal, ownEdgeShadowed: async () => false,
  circle: () => withRepo(async (repo) => faceCircleHere(repo, ordinal, (await hiveHere(repo, ordinal)).key)),
  kel: (prefix) => withRepo((repo) => readLocalPersonaKelChain(repo, prefix)),
});

/** The two keys the card that grew `rootKey` hands a restore: a copy, since a restore's caller zero-fills its own. */
export const cardOfRoot = (rootKey: string): RestoreCard => {
  const face = grownFace(rootKey);
  return { recovery: face.recovery.verifyingKey, circle: Uint8Array.from(face.circle.seed) };
};
