/**
 * two-halves-one-home — ANA TYPED HER CARD AT TWO DEVICES, and each founded her garden by itself. She joins the desktop to the laptop,
 * and the desktop's own pages go on in the joined garden. Two houses on disk, each on its own root, joined by the real acts.
 *
 *   H1  RED: the landing takes the older garden over: its page opens in the joined home read alone, the pet name and the label moved,
 *       and the face list keeps the older place empty. CONTROL: before the join the older home alone held the page
 *   H2  the older garden's sealed files rest where they lay, and the act run again finds nothing left to take
 *   H3  a new face lands beside the joined one, though place 0 stands empty
 *   H4  RED: the boards this hearth keeps, and the key its chair signs by, go on with the joined face
 *   H5  RED: without a typed passphrase nothing moves; with it the root crosses first, so this device still signs for the face
 *   H7  RED: a folder she kept on the desktop, wearing its plain word, goes on holding its one wiki and its page in the joined garden
 *   H6  RED: with the keys in a keeper apart, its light carries the root; the house takes the half over and hears no passphrase
 */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { homesOf, lightFaceOn } from "@lararium/keyhive/repo-homes";
import { automergeSave } from "@lararium/mesh/automerge";
import { openRepo, parseAutomergeUrl, type AutomergeUrl, type Repo } from "@lararium/mesh/automerge-repo";
import { pinnedDoc } from "@lararium/mesh/pinned-doc";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { layerDocUrl, wikiAddressKey } from "@lararium/mesh/layer-address";
import { personaBagIdFor } from "@lararium/mesh/persona-scope";
import { ownEntry } from "@lararium/mesh/stored-value";
import {
  FsCustodyIo, foundSeedCharter, makeCustodyHolder, openNodeVessel, runFleetJoinAnswer, runFleetJoinLand, runFleetJoinOffer, runFleetJoinRequest, runFoundTheFace, runInit,
  seatCustody, seatFaceCard, seatFaceRoute, seatWardGatherer,
} from "../../dist/src/index.js";
import { faceStandingCustody } from "../../dist/src/custody-seat.js";
import { loadFaceAtomOfGroup } from "../../dist/src/face-atom-store.js";
import { readFaceLabelsHere } from "../../dist/src/face-labels.js";
import { marksHere } from "../../dist/src/folder-marks.js";
import { readFaceAddressSecret } from "../../dist/src/fleet-join-custody.js";
import { listFaceOrdinals, loadIdentityAnchors } from "../../dist/src/identity-anchors.js";
import { makeNodePersonaPetnameStore, mountedFaceOrdinal, setMountedFace } from "../../dist/src/node-vessel-identity.js";
import { takeOlderHomes } from "../../dist/src/older-home.js";
import { facesInTwoHomes } from "@lararium/mesh/older-home";
import { openHomes, rootsCross } from "../../dist/src/older-root.js";
import { pulamaHandDoor } from "../../dist/src/pulama-hand.js";
import { servePulama } from "../../dist/src/pulama-server.js";
import { pulamaImage, pulamaRecords } from "../../dist/src/pulama-state.js";
import { foundingHome } from "../../dist/src/nexus-seats.js";
import { seatKeysOfFace } from "../../dist/src/seat-key-store.js";
import { wardCredential, type WardCredential } from "../../dist/src/ward-credential.js";
import { wardRootSigner } from "../../dist/src/ward-signer.js";
import { ownedStore, vesselPlace } from "../../dist/src/owned-store.js";
import { readSocialBootstrap } from "../../dist/src/social-bootstrap.js";
import { larBootstrapPath, larDataDir, larIdentityDir, larSealHome } from "../../dist/src/vessel-paths.js";
import { withLarRoot } from "../../../../tests/harness/with-lar-root.js";
import { direct } from "../direct-built.js";
import { SESSION_DERIVES, litSet, openGate } from "../pulama-fixture.js";
import { testFaceCard } from "../support/test-face-card.js";

type Page = Record<string, string>;
// A standing house runs its islands from the built files, so every act here runs from them too.
const PASS = [{ kind: "passphrase" as const, passphrase: "two-halves-passphrase" }], SLOT = { t: 1, pins: PASS };
seatFaceRoute(async () => [SLOT]);
seatWardGatherer(async () => PASS);
async function openTestCustody(): Promise<void> {
  const homes = { identity: larIdentityDir(), storage: larDataDir(), seal: larSealHome() }, holder = makeCustodyHolder({ io: new FsCustodyIo(homes), homes });
  expect((await holder.unlock(PASS)).reading).toBe("opens");
  await holder.unlockFaces(PASS);
  seatCustody(holder);
}
const holdStore = async <T>(storage: string, act: (repo: Repo) => Promise<T>): Promise<T> => ownedStore(storage, await vesselPlace(), act);
/** The catalog a standing house keeps, naming the founding face's own plane: an answer asks it for that plane. */
async function standFacePlane(storage: string): Promise<string> {
  const bag = personaBagIdFor((await loadIdentityAnchors(0))!.personaGroupId), text = ownEntry(readSocialBootstrap(larBootstrapPath()), bag)!.text!;
  return holdStore(storage, async (repo) => { const catalog = await repo.create<LarDoc>({ tiddlers: { [bag]: { tiddler: { title: bag, text } } } } as unknown as LarDoc); await repo.flush([catalog.documentId]); return catalog.url; });
}
const ROOT = join(tmpdir(), `lar-two-halves-${process.pid}`), SHIPPED = join(import.meta.dirname, "..", "..", "..", "..", "genesis");
const house = (name: string) => ({ root: join(ROOT, name), storage: join(ROOT, name, "hearth", "vessel"), genesis: join(ROOT, name, "genesis") });
const laptop = house("laptop"), desktop = house("desktop"), kept = house("kept");
const at = <T>(v: { root: string }, work: () => Promise<T>): Promise<T> => withLarRoot(v.root, async () => { await openTestCustody(); return work(); });
// ONE CARD, typed at both devices.
seatFaceCard(async ({ index }) => { const face = await testFaceCard(41, index); return { root: { ...face.root, seed: Uint8Array.from(face.root.seed) }, recovery: face.recovery, circle: { seed: Uint8Array.from(face.circle.seed) }, name: face.name }; });

/** One face's home lit on a Repo, and that home's key. */
async function lit(repo: Repo, group: string): Promise<string> {
  const seed = (await loadFaceAtomOfGroup(group))!, { key } = faceAtomKeyFromSeed(seed, group);
  await lightFaceOn(repo, key, seed, group);
  return key;
}
/** What one home of the desktop holds of the page, read by that home alone. */
const alone = (group: string): Promise<Page | null> => at(desktop, () => holdStore(desktop.storage, async (repo) => {
  const reader = openRepo({ backend: homesOf(repo).hives.face(await lit(repo, group))!.backend });
  try { return { ...(await reader.find<Page>(notes)).doc() }; } catch { return null; } finally { await reader.shutdown(); }
}));

/** The desktop's house stands and rests again; answers the face it wore. */
const stands = (bootWard?: WardCredential, v = desktop): Promise<number | undefined> => at(v, async () => {
  const vessel = await openNodeVessel({ hostId: "two-halves", wikiId: "lararium", storageDir: v.storage, genesisDir: v.genesis, ...(bootWard ? { bootWard } : {}) });
  try { await vessel.daemon.workerEa; await vessel.poolSettled(); return mountedFaceOrdinal(); } finally { await vessel.teardown(); setMountedFace(undefined); }
});
const labels = () => readFaceLabelsHere(desktop.root).map(({ petname, handleIndex, group }) => ({ petname, handleIndex, group }));
let labelled: ReturnType<typeof labels> = [];
const RECIPES = join("faces", "garden", "wikis", "recipes");
/** Which wiki this house's folder "recipes" holds, by every mark that names it. */
const marked = (): string[] => marksHere(desktop.root).filter((one) => one.word === "recipes").map((one) => one.id);
let recipes: string[] = [];

let notes: AutomergeUrl, older = "", newer = "", olderId = "", before: Page | null, worn: number | undefined, chair: readonly string[] = [], waited: readonly number[] = [];
beforeAll(async () => {
  for (const v of [laptop, desktop]) {
    mkdirSync(v.storage, { recursive: true });
    cpSync(SHIPPED, v.genesis, { recursive: true, filter: (src) => !src.endsWith("social-bootstrap.json") });
    await withLarRoot(v.root, async () => {
      await direct(runInit)({ storageDir: v.storage, genesisDir: v.genesis, custody: { slots: [SLOT] }, placeFoundingCard: { readBack: async () => {} } });
      await foundSeedCharter({ name: "hearth", readBack: async () => {} });
      await direct(runFoundTheFace)({ storageDir: v.storage, genesisDir: v.genesis, petname: "garden" });
    });
  }
  await at(desktop, async () => {
    chair = await seatKeysOfFace(0);
    older = (await loadIdentityAnchors(0))!.personaGroupId;
    olderId = (await faceStandingCustody({ ordinal: 0 }))!.custodyId;
    const secret = (await readFaceAddressSecret(older))!;
    notes = layerDocUrl(wikiAddressKey(secret, "notes"), "working") as AutomergeUrl;
    await holdStore(desktop.storage, async (repo) => {
      const docId = parseAutomergeUrl(notes).documentId;
      await homesOf(repo).hives.begins(docId, await lit(repo, older));
      const page = await repo.import<Page>(automergeSave(pinnedDoc<Page>({})), { docId });
      await page.change((d) => { d["Soup"] = "written on the desktop alone"; });
      await repo.flush([docId]);
    });
  });
  mkdirSync(join(desktop.root, RECIPES), { recursive: true });
  writeFileSync(join(desktop.root, RECIPES, "Bread.tid"), "title: Bread\n\nflour and water\n");
  // She used the desktop before the join: its house stood, so the garden's folder and label stand.
  await stands();
  recipes = marked();
  expect(labels()).toEqual([{ petname: "garden", handleIndex: 0, group: older }]);
  before = await alone(older);
  const wired = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
  const offer = wired(await at(laptop, () => runFleetJoinOffer({ sealHome: larSealHome() })));
  const request = wired(await at(desktop, () => runFleetJoinRequest({ offer })));
  const catalogUrl = await at(laptop, () => standFacePlane(laptop.storage));
  const answer = wired(await at(laptop, () => direct(runFleetJoinAnswer)({ storageDir: laptop.storage, catalogUrl, request })));
  await at(desktop, () => direct(runFleetJoinLand)({ storageDir: desktop.storage, answer }));
  writeFileSync(join(desktop.root, "config", "last-worn-face"), "0\n");
  // The house stands: it takes the older home over as it opens, and wears the joined face.
  // No passphrase typed: the older half keeps its place, since its root could not cross.
  await stands();
  waited = await at(desktop, async () => listFaceOrdinals());
  // The same house once more, its keys in a keeper apart: the keeper's light hears the passphrase, the house never does.
  cpSync(desktop.root, kept.root, { recursive: true });
  worn = await stands(wardCredential(PASS));
  labelled = labels();
  newer = await at(desktop, async () => (await loadIdentityAnchors(1))!.personaGroupId);
});
afterAll(() => { seatFaceCard(null); rmSync(ROOT, { recursive: true, force: true }); });

test("H1 RED: the joined garden takes the older one's page, its pet name and its label, and the older place stays empty", async () => {
  expect(before, "CONTROL: the older home held the page before the join").toEqual({ Soup: "written on the desktop alone" });
  expect(newer, "CONTROL: two circles, one card").not.toBe(older);
  expect(worn, "the house that wore the older half wears the joined one").toBe(1);
  expect(await alone(newer)).toEqual({ Soup: "written on the desktop alone" });
  await at(desktop, async () => {
    expect(listFaceOrdinals()).toEqual([1]);
    expect(readFileSync(join(desktop.root, "config", "last-worn-face"), "utf8").trim()).toBe("1");
    expect(await (await makeNodePersonaPetnameStore()).get(1)).toBe("garden");
    expect(labelled, "one label, turned to the joined face").toEqual([{ petname: "garden", handleIndex: 1, group: newer }]);
    expect(readdirSync(join(desktop.root, "faces")), "and one folder").toEqual(["garden"]);
  });
});

test("H7 RED: the folder keeps its word, its one wiki and its page, and the joined home opens that wiki", async () => {
  expect(recipes, "CONTROL: one wiki began for the folder before the join").toEqual([expect.stringMatching(/^id-[a-z2-7]{26}$/)]);
  expect(marked(), "the joined face holds the same one").toEqual(recipes);
  expect(readFileSync(join(desktop.root, RECIPES, "Bread.tid"), "utf8")).toContain("flour and water");
  expect(readdirSync(join(desktop.root, "faces", "garden", "wikis")).filter((name) => name.startsWith("id-"))).toEqual([]);
  const held = await at(desktop, () => holdStore(desktop.storage, async (repo) => {
    const reader = openRepo({ backend: homesOf(repo).hives.face(await lit(repo, newer))!.backend });
    try { return ownEntry((await reader.find<LarDoc>(layerDocUrl(wikiAddressKey((await readFaceAddressSecret(newer))!, recipes[0]!), "working") as AutomergeUrl)).doc()?.tiddlers, "Bread"); } finally { await reader.shutdown(); }
  }));
  expect(JSON.stringify(held), "the joined home alone opens the page").toContain("flour and water");
});

test("H2 the older garden's files rest where they lay, and the act run again takes nothing", async () => {
  await at(desktop, async () => {
    expect(existsSync(join(larIdentityDir(), "faces", olderId))).toBe(true);
    expect(facesInTwoHomes(await openHomes())).toEqual([]);
    expect(await holdStore(desktop.storage, (repo) => takeOlderHomes(repo))).toEqual([]);
  });
});

test("H4 RED: this hearth's own boards stand in the joined home, which took the founding place over", async () => {
  await at(desktop, () => holdStore(desktop.storage, async (repo) => {
    expect((await foundingHome(repo))?.circle).toBe(newer.replace(/^0x/, ""));
  }));
  await at(desktop, async () => { expect(await seatKeysOfFace(1), "and the key its chair signs by").toEqual(chair); });
  expect(chair).toHaveLength(1);
});

test("H5 RED: the older half leaves only once its root stands under the joined face, so this device still signs for it", async () => {
  expect(waited, "without the passphrase nothing moved").toEqual([0, 1]);
  await at(desktop, async () => {
    expect((await wardRootSigner(1, wardCredential(PASS))).key).toBe((await testFaceCard(41, 0)).root.verifyingKey);
    const signer = await wardRootSigner(1, wardCredential(PASS));
    expect(await signer.sign(new Uint8Array(8))).toMatch(/^(0x)?[0-9a-f]{128}$/);
  });
});

test("H6 RED: a key keeper lit by the passphrase carries the root across, and the house then takes the older half over hearing no passphrase", async () => {
  await withLarRoot(kept.root, async () => {
    const homes = { identity: larIdentityDir(), storage: larDataDir(), seal: larSealHome() }, holder = makeCustodyHolder({ io: new FsCustodyIo(homes), homes }), lines: string[] = [];
    seatCustody(holder);
    const gate = openGate({ faces: litSet(0, 1), coldReads: [] }), door = pulamaHandDoor({
      holder, server: servePulama({ holder, gate, derives: SESSION_DERIVES }), image: pulamaImage(kept.root), records: pulamaRecords(kept.root),
      roots: (credentials) => rootsCross(wardCredential(credentials)), onLog: (line) => lines.push(line),
    });
    expect(await door({ op: "light", credentials: PASS })).toMatchObject({ op: "light", reading: "opens" });
    expect(lines.join("\n")).toContain("holds its root now");
    expect(lines.join("\n"), "no line carries the passphrase").not.toContain(PASS[0]!.passphrase);
    expect(await rootsCross(wardCredential(PASS)), "a second light finds nothing left to carry").toEqual([]);
  });
  await stands(undefined, kept);
  await at(kept, async () => {
    expect(await listFaceOrdinals()).toEqual([1]);
    expect((await wardRootSigner(1, wardCredential(PASS))).key).toBe((await testFaceCard(41, 0)).root.verifyingKey);
  });
});

test("H3 a new face lands beside the joined one, though place 0 stands empty", async () => {
  await at(desktop, async () => {
    await direct(runFoundTheFace)({ storageDir: desktop.storage, genesisDir: desktop.genesis, handleIndex: 2, petname: "workshop", called: "workshop" });
    expect(listFaceOrdinals()).toEqual([1, 2]);
  });
});
