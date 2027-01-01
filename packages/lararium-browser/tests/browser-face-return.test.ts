/**
 * browser-face-return.test: a face leaves one browser as a file and comes back in another, beside its card, with no node near. Real IndexedDB,
 * real founding, backup, return and start.
 *
 *   R1  RED: the file and the card bring the face back: its circle, its root, its pet name and the friend it follows, and the returned
 *       browser backs the face up again.
 *   R2  RED: a wrong passphrase, another person's card, and a file whose circle stayed behind each refuse, and the browser holds no join.
 *   R3  RED: a return stopped before its answer rested goes on from the same file, and the face takes one seat.
 *   R4  RED: the returned browser lists the laptop the file came from, names it, and ends its seat by the card; another person's card, no
 *       card at all, and this browser itself each move nothing, and a second run asks for no card.
 */
import { afterEach, expect, test } from "vitest";
import { automergeSave } from "@lararium/mesh/automerge";
import { parseAutomergeUrl, type AutomergeUrl, type Repo } from "@lararium/mesh/automerge-repo";
import { hex } from "@lararium/mesh/crypto";
import type { RestoreCard } from "@lararium/keyhive/face-restore-read";
import { endLostDevice, listedDevices, nameDevice, type CardKeys } from "@lararium/keyhive/lost-device";
import { standRepoHomes } from "@lararium/keyhive/repo-homes";
import { wikiLayers } from "@lararium/mesh/layer-address";
import { pinnedDoc } from "@lararium/mesh/pinned-doc";
import { readBrowserFaceAddressSecret } from "../src/browser-face-atom.js";
import { backUpBrowserFace } from "../src/browser-face-backup.js";
import { bindFirstFaceSlot, browserFaceOrdinal, faceTreeStands } from "../src/browser-face-custody.js";
import { browserFaceKeeping } from "../src/browser-face-keeper.js";
import { browserFaceDevices } from "../src/browser-face-devices.js";
import { readBackupFile, returnBrowserFace } from "../src/browser-face-return.js";
import { browserFleetJoinKept, browserFleetJoinsWaiting } from "../src/browser-fleet-join.js";
import { browserRootFaces, keptOverlays } from "../src/browser-fleet-root.js";
import { browserHiveName, openHiveIdb } from "../src/hive-idb.js";
import { generateOrLoadBrowserVesselIdentity, loadBrowserSigningSeed, makeBrowserPersonaPetnameStore } from "../src/browser-vessel-identity.js";
import { openBrowserVessel, type BrowserVesselOptions } from "../src/open-browser-vessel.js";
import { bindSyntheticBrowserCustodySlot } from "./browser-custody-fixture.js";
import { testCardAsk, testFaceCard } from "./test-face-card.js";
import { BootHalted } from "./wire-vessel-rig.js";

const ANA = { kind: "passphrase", passphrase: "ana keeps one passphrase" } as const, HERE = { kind: "passphrase", passphrase: "another one on the new laptop" } as const;
const FRIEND = `$:/lares/names/handle-${"be".repeat(32)}`;
type Book = { tiddlers?: Record<string, { tiddler?: unknown; text?: string; caption?: string }> };
const undo: (() => Promise<void>)[] = [];
afterEach(async () => { for (const back of undo.splice(0).reverse()) await back(); });

async function start(idbName: string, extra: Record<string, unknown>): Promise<void> {
  await expect(openBrowserVessel({ idbName, ...extra, onPhase: (phase: string) => { if (phase === "bootstrap-kept") throw new BootHalted(); } } as unknown as BrowserVesselOptions)).rejects.toBeInstanceOf(BootHalted);
}
async function homes<T>(idbName: string, groups: readonly string[], act: (repo: Repo, hives: Awaited<ReturnType<typeof standRepoHomes>>["hives"], keys: readonly string[]) => Promise<T>): Promise<T> {
  const overlays = await keptOverlays(idbName);
  const { repo, hives } = await standRepoHomes({ place: { key: "place", seed: () => loadBrowserSigningSeed(idbName) }, acts: browserFaceKeeping(idbName).acts,
    rests: (key) => openHiveIdb(browserHiveName(idbName, key)), planes: (group) => [overlays[group]?.personaUrl], fault: (where, error) => { throw new Error(where, { cause: error }); } });
  try {
    const keys: string[] = [];
    for (const group of groups) keys.push((await browserFaceKeeping(idbName).stand(repo, group))!.key);
    return await act(repo, hives, keys);
  } finally { await repo.shutdown(); await hives.close(); }
}
const islandOf = async (idbName: string): Promise<string> => (await generateOrLoadBrowserVesselIdentity(idbName)).verifyingKey;
const bookUrl = async (idbName: string, group: string): Promise<AutomergeUrl> => wikiLayers((await readBrowserFaceAddressSecret(idbName, group))!, "daemon").personal as AutomergeUrl;
const backUp = (idbName: string, group: string, pass: string) => homes(idbName, [group], async (repo) => backUpBrowserFace({
  idbName, repo, group, overlay: (await keptOverlays(idbName))[group]!, kelIsland: await islandOf(idbName), carried: async () => null, standing: () => "clear", askWard: async () => pass }));

/** Ana founds her garden in one browser, follows a friend there, and saves a backup. */
async function saved(): Promise<{ file: Uint8Array; group: string }> {
  const idbName = `return-from-${crypto.randomUUID()}`;
  await start(idbName, { foundFace: true, faceCard: testCardAsk, faceName: "garden", askCustody: async () => ANA, askWardRoute: async () => ANA.passphrase });
  const group = Object.keys(await keptOverlays(idbName))[0]!, url = await bookUrl(idbName, group);
  await homes(idbName, [group], async (repo, hives, [key]) => {
    const docId = parseAutomergeUrl(url).documentId;
    await hives.begins(docId, key!);
    const book = await repo.import<Book>(automergeSave(pinnedDoc<Book>({})), { docId });
    await book.change((d) => { d.tiddlers = { [FRIEND]: { text: "", caption: "Benny" } }; });
    await repo.flush([docId]);
  });
  return { file: (await backUp(idbName, group, ANA.passphrase)).file, group };
}
const cardOf = async (n = 1): Promise<RestoreCard> => { const face = await testFaceCard(n, 0); return { recovery: face.recovery.verifyingKey, circle: face.circle.seed }; };
async function fresh(): Promise<string> {
  const idbName = `return-to-${crypto.randomUUID()}`;
  await generateOrLoadBrowserVesselIdentity(idbName);
  await bindSyntheticBrowserCustodySlot(idbName);
  return idbName;
}
const returns = async (idbName: string, file: Uint8Array, over: { pass?: string; card?: RestoreCard; circle?: null; route?: (act: string) => Promise<string> } = {}) => homes(idbName, [], async (repo) => {
  const body = await readBackupFile(file).open(over.pass ?? ANA.passphrase);
  if (body === null) return null;
  return returnBrowserFace({ idbName, repo, kelIsland: await islandOf(idbName), body: over.circle === null ? { ...body, personaGroup: null } : body, card: over.card ?? await cardOf(), ward: { route: over.route ?? (async () => HERE.passphrase) },
    within: async (group, act) => { if (!(await faceTreeStands(idbName, group))) await bindFirstFaceSlot(idbName, group, HERE); return act(); } });
});

test("R1 RED: the file and the card bring the face back whole, and this browser backs it up again", async () => {
  const { file, group } = await saved(), idbName = await fresh();
  expect(await returns(idbName, file)).toMatchObject({ personaGroup: group });
  await start(idbName, { face: group, faceName: "garden", admit: (await browserFleetJoinKept(idbName, group))! });
  expect(Object.keys(await keptOverlays(idbName))).toEqual([group]);
  expect((await browserRootFaces(idbName)).map((face) => face.personaGroup), "the face holds its root here").toEqual([group]);
  expect(await browserFleetJoinsWaiting(idbName), "the join left with the start that landed it").toEqual([]);
  expect(await (await makeBrowserPersonaPetnameStore(idbName)).get((await browserFaceOrdinal(idbName, group))!)).toBe("garden");
  await expect(returns(idbName, file), "a face that stands here comes back to nothing").rejects.toMatchObject({ reason: "face-already-held" });
  const url = await bookUrl(idbName, group);
  const book = await homes(idbName, [group], async (repo) => (await repo.find<Book>(url)).doc());
  expect(book?.tiddlers?.[FRIEND]?.caption, "the friend came back with the face").toBe("Benny");

  const again = (await readBackupFile((await backUp(idbName, group, HERE.passphrase)).file).open(HERE.passphrase))!;
  expect(again.personaGroup?.group).toBe(group);
  expect(Object.keys(again.personaGroup!.planes)).toContain(url);
});

test("R2 RED: what cannot bring the face back refuses by name and leaves no join waiting", async () => {
  const { file, group } = await saved(), idbName = await fresh();
  expect(await returns(idbName, file, { pass: "a guess" }), "no lock of the file opens").toBeNull();
  await expect(returns(idbName, file, { card: await cardOf(2) })).rejects.toMatchObject({ reason: "card-another-face" });
  await expect(returns(idbName, file, { circle: null })).rejects.toMatchObject({ reason: "bundle-inconsistent" });
  expect(() => readBackupFile(new TextEncoder().encode("a shopping list"))).toThrow(/no backup of a face/);
  expect(await browserFleetJoinsWaiting(idbName)).toEqual([]);
  expect(await faceTreeStands(idbName, group), "no passphrase got asked for a face that cannot come").toBe(false);
  expect(await returns(idbName, file), "CONTROL: the right three bring it back").toMatchObject({ personaGroup: group });
});

test("R3 RED: a return the person stopped at the last passphrase goes on from the same file", async () => {
  const { file, group } = await saved(), idbName = await fresh();
  let stopped = false;
  await expect(returns(idbName, file, { route: async (act) => { if (act === "bring this face back") { stopped = true; throw new Error("declined"); } return HERE.passphrase; } })).rejects.toThrow("declined");
  expect(stopped).toBe(true);
  expect((await browserFleetJoinsWaiting(idbName)).map((join) => join.waitsOn)).toEqual(["answer"]);
  await returns(idbName, file);
  expect((await browserFleetJoinsWaiting(idbName)).map((join) => join.waitsOn)).toEqual(["boot"]);
  expect(hex((await readBrowserFaceAddressSecret(idbName, group))!)).toHaveLength(64);
});

test("R4 RED: the returned browser ends the seat of the laptop it lost, by the card alone", async () => {
  const { file, group } = await saved(), idbName = await fresh();
  await returns(idbName, file);
  await start(idbName, { face: group, faceName: "garden", admit: (await browserFleetJoinKept(idbName, group))! });
  const keys = async (n: number): Promise<CardKeys> => { const face = await testFaceCard(n, 0); return { rootSeed: face.root.seed, circleSeed: face.circle.seed }; };
  const lost = await homes(idbName, [group], async (repo) => {
    const read = async () => (await browserFaceDevices({ idbName, repo, group, overlay: (await keptOverlays(idbName))[group]!, kelIsland: await islandOf(idbName) })).devices;
    const first = listedDevices(await read()), here = first.find((d) => d.here)!, laptop = first.find((d) => !d.here)!;
    expect(first).toHaveLength(2);
    expect([here.seated, laptop.seated, laptop.aside]).toEqual([true, true, false]);
    await nameDevice(await read(), "old laptop", laptop.key);
    await expect(endLostDevice(await read(), here.key, () => keys(1)), "this browser ends no seat of its own").rejects.toThrow("the device you type on");
    await expect(endLostDevice(await read(), "old laptop", () => keys(2))).rejects.toThrow("this card grows another root");
    await expect(endLostDevice(await read(), "old laptop", () => null)).rejects.toThrow("only the face's recovery card");
    expect(listedDevices(await read()).every((d) => d.seated && !d.aside), "CONTROL: nothing moved yet").toBe(true);
    expect((await endLostDevice(await read(), "old laptop", () => keys(1))).did).toBe("ended");
    return laptop.key;
  });
  await homes(idbName, [group], async (repo) => {
    const at = (await browserFaceDevices({ idbName, repo, group, overlay: (await keptOverlays(idbName))[group]!, kelIsland: await islandOf(idbName) })).devices;
    expect(at.device(lost), "the end rests in this browser").toMatchObject({ name: "old laptop", seated: false, aside: true });
    expect((await endLostDevice(at, lost, () => { throw new Error("nobody asks for a card"); })).did).toBe("already-ended");
  });
});
