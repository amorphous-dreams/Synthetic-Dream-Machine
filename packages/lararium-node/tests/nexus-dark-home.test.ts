/** A hearth's boards at a shared Nexus rest in its founder's home there: a dark home refuses a look by name, and a look stands none. */
import { seatSuiteWard } from "./support/scratch-custody-setup.js";
seatSuiteWard();
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test } from "vitest";
import * as ed from "@noble/ed25519";
import { Hive } from "@lararium/keyhive/hive";
import { standSeatAbroad } from "@lararium/keyhive/face-abroad-seats";
import { foundNexusCircle } from "@lararium/keyhive/nexus-home";
import { standRepoHomes, type RepoHomes } from "@lararium/keyhive/repo-homes";
import type { Repo } from "@lararium/mesh/automerge-repo";
import { nexusAidOf } from "@lararium/mesh/nexus-seal-seed";
import { carriedCharterHome, charterHomeFor } from "../src/carried-set.js";
import { runNexusKapaeList } from "../src/commands/nexus-kapae.js";
import { runNexusMembersList, runNexusRollPriorAnchorCheck } from "../src/commands/nexus-contract.js";
import { keepFaceAtom } from "../src/face-atom-store.js";
import { faceActsOf, faceKeyOf, standFaceOn } from "../src/face-keeper.js";
import { openHiveFiles } from "../src/hive-files.js";
import { listFaceCustodyIds, persistIdentityAnchors } from "../src/identity-anchors.js";
import { writeNexusDoc } from "../src/nexus-doc.js";
import { faceWays, quorumBoards } from "../src/nexus-seats.js";
import { generateOrLoadVesselIdentity } from "../src/node-vessel-identity.js";
import { larSealHome } from "../src/vessel-paths.js";
import { seatScratchCustody } from "./custody-seat-fixture.js";
import { chairKey, seatChairs } from "./seat-fixture.js";
import { heldCharter } from "../../lararium-mesh/tests/charter-fixture.js";
import { landTestRoot } from "./support/test-face-root.js";

const downs: (() => unknown)[] = [];
afterEach(async () => { for (const down of downs.splice(0).reverse()) await down(); });
/** Seat one face at `index`, its circle founded once on the rest its home opens on. */
async function face(dir: string, index: number, byte: number): Promise<{ group: string; key: string }> {
  const seed = new Uint8Array(32).fill(byte), key = Buffer.from(await ed.getPublicKeyAsync(seed)).toString("hex"), rests = await openHiveFiles(join(dir, key));
  const hive = await Hive.open({ seed: async () => seed.slice(), rest: rests.archive }), group = (await foundNexusCircle(hive)).circle;
  await hive.close(); await rests.close();
  await persistIdentityAnchors({ personaGroupId: group, meshCabalDocIdHex: "00" }, index);
  await keepFaceAtom(group, seed);
  return { group, key };
}

/** A hearth that holds chairs of a two-founder Nexus whose seal rolled once, its homes standing as a boot stands them. */
async function hearth(): Promise<{ homes: RepoHomes; repo: Repo; aid: string; key: string; group: string; dir: string; lockFace(index: number): Promise<void> }> {
  const c = await seatScratchCustody("dark-home");
  downs.push(() => c.drop());
  await generateOrLoadVesselIdentity({ placeFoundingCard: { readBack: async () => {} } });
  await landTestRoot(0);
  const old = [await chairKey(0), await chairKey(1)], next = [await chairKey(0, 1), await chairKey(1, 1)];
  await seatChairs([0, 1]);
  const { hands } = await seatChairs([0, 1], { generation: 1 });
  const genesis = heldCharter({ keys: old, threshold: 2, successors: { keys: next, threshold: 2 } }), aid = nexusAidOf(genesis.doc())!;
  writeNexusDoc(carriedCharterHome(larSealHome(), aid), (await genesis.roll(hands)).doc({ labels: ["Kahu A", "Kahu B"] }));
  const dir = await mkdtemp(join(tmpdir(), "lar-dark-home-"));
  downs.push(() => rm(dir, { recursive: true, force: true }));
  const { group, key } = await face(dir, 0, 9);
  const homes = await standRepoHomes({ place: { key: "place", seed: async () => new Uint8Array(32).fill(7) }, rests: (key) => openHiveFiles(join(dir, key)), acts: faceActsOf, fault: (where, error) => { throw new Error(where, { cause: error }); } });
  downs.push(() => homes.repo.shutdown().then(() => homes.hives.close()));
  await standFaceOn(homes.repo, group);
  expect(await faceKeyOf(group)).toBe(key);
  return { homes, repo: homes.repo, aid, key, group, dir, lockFace: (index) => c.holder.lockFace(listFaceCustodyIds().find(({ ordinal }) => ordinal === index)!.custodyId) };
}
const lists = (repo: Repo, aid: string) => [runNexusMembersList, runNexusKapaeList].map((list) => () => list({ repo, sealHome: larSealHome(), aid }));

test("a dark home refuses every list by name, and lit again it answers", async () => {
  const { homes, repo, aid, key, group } = await hearth();
  expect(await quorumBoards(repo, larSealHome(), charterHomeFor(larSealHome(), aid)!)).not.toBe(repo);   // an act stands the home
  for (const list of lists(repo, aid)) await list();
  await homes.hives.darken(key);
  for (const list of lists(repo, aid)) await expect(list()).rejects.toMatchObject({ reason: "hive-dark" });
  await expect(runNexusRollPriorAnchorCheck({ repo, sealHome: larSealHome(), aid })).rejects.toMatchObject({ reason: "hive-dark" });
  await standFaceOn(repo, group);
  for (const list of lists(repo, aid)) await list();
}, 120_000);

test("a look and the prior-anchor check stand no home", async () => {
  const { repo, aid, key, group } = await hearth(), circles = async () => (await faceWays(repo, group, key)).at(aid).record.read().circles.size;
  for (const list of lists(repo, aid)) await list();
  await expect(runNexusRollPriorAnchorCheck({ repo, sealHome: larSealHome(), aid })).rejects.toThrow("prior-roll-unanchored");
  expect(await circles()).toBe(0);
}, 120_000);

test("a second face went there first: an act lands in its home, and while it stands dark no look reads empty", async () => {
  const { homes, repo, aid, key, group, dir, lockFace } = await hearth();
  await landTestRoot(1);
  const two = await face(dir, 1, 11);
  await standFaceOn(repo, two.group);
  const ways = async (of: { group: string; key: string }) => (await faceWays(repo, of.group, of.key)).at(aid);
  const kept = await standSeatAbroad(await ways(two), { cardKey: undefined }), boards = () => quorumBoards(repo, larSealHome(), charterHomeFor(larSealHome(), aid)!);
  expect(await boards()).toBe(kept!.repo);
  await homes.hives.darken(two.key);
  for (const list of lists(repo, aid)) await expect(list()).rejects.toMatchObject({ reason: "hive-dark" });
  await boards();   // an act lights the face it asks
  expect(homes.hives.face(two.key)).not.toBeNull();
  for (const list of lists(repo, aid)) await list();
  expect((await ways({ group, key })).record.read().circles.size).toBe(0);
  await homes.hives.darken(two.key);
  await lockFace(1);
  await expect(boards()).rejects.toMatchObject({ reason: "hive-dark" });   // locked, it may keep the boards: no second home stands
  for (const list of lists(repo, aid)) await expect(list()).rejects.toMatchObject({ reason: "hive-dark" });
  expect((await ways({ group, key })).record.read().circles.size).toBe(0);
}, 120_000);
