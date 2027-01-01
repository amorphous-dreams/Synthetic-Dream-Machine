/**
 * browser-two-halves-one-home.test: one card typed in two browsers, then a true join between them. The second browser's older half goes
 * over into its joined home. Real IndexedDB, real founding, offer, request, answer and landing.
 *
 *   B1  RED: the passphrase typed for the joined garden opens its older half, and the next start reads the older page in the joined home;
 *       one face stands, under the older one's pet name, and it holds the root.
 *   B2  RED: an older half that opens by another passphrase stands on with its page, and so does one another tab wears.
 *   B4  RED: the session's own unlock of the joined garden does that opening: one ask, both halves open as the vessel lights.
 *   B5  RED: the same with the keys at a keeper worker of its own, as a page stands it: this thread holds a route ticket and no key.
 *   B3  the older half's sealed records rest where they lay, and a further start takes nothing.
 */
import { afterEach, expect, test, vi } from "vitest";
import { automergeSave } from "@lararium/mesh/automerge";
import { openRepo, parseAutomergeUrl, type AutomergeUrl, type Repo } from "@lararium/mesh/automerge-repo";
import { layerDocUrl, wikiAddressKey } from "@lararium/mesh/layer-address";
import { pinnedDoc } from "@lararium/mesh/pinned-doc";
import { standRepoHomes } from "@lararium/keyhive/repo-homes";
import { readBrowserFaceAddressSecret } from "../src/browser-face-atom.js";
import { readKeystoreRecord, unlockBrowserCustody } from "../src/browser-custody.js";
import { bindFirstFaceSlot, browserFaceOrdinal, faceCustodyHeld, faceTreeIdOf, faceTreeStands, lockFaceCustody, unlockFaceCustody } from "../src/browser-face-custody.js";
import { browserFaceKeeping } from "../src/browser-face-keeper.js";
import { browserFleetJoinKept, browserFleetJoinLand, browserFleetJoinRequest } from "../src/browser-fleet-join.js";
import { browserFleetJoinOffer, browserFleetRootDoor, browserRootFaces, keptOverlays } from "../src/browser-fleet-root.js";
import { browserHiveName, openHiveIdb } from "../src/hive-idb.js";
import { openOlderHalf } from "../src/browser-older-home.js";
import { generateOrLoadBrowserVesselIdentity, idbKeys, loadBrowserSigningSeed, makeBrowserPersonaPetnameStore, openVesselIdb } from "../src/browser-vessel-identity.js";
import { readBrowserPersonaRoster } from "../src/browser-ward-tree.js";
import { dialBrowserKeeper } from "../src/browser-keeper-client.js";
import { lockBrowserCustody } from "../src/browser-custody.js";
import { readyWorker } from "./fixtures/ready-worker.js";
import { standVesselHouse } from "../src/vessel-sessions.js";
import { openBrowserVessel, type BrowserVesselOptions } from "../src/open-browser-vessel.js";
import { testCardAsk } from "./test-face-card.js";
import { BootHalted } from "./wire-vessel-rig.js";

type Page = Record<string, string>;
const ANA = { kind: "passphrase", passphrase: "ana keeps one passphrase" } as const, OTHER = { kind: "passphrase", passphrase: "ana chose another here" } as const;
type Route = { readonly kind: "passphrase"; readonly passphrase: string };
const undo: (() => Promise<void>)[] = [];
afterEach(async () => { vi.restoreAllMocks(); for (const back of undo.splice(0).reverse()) await back(); });

async function start(idbName: string, extra: Record<string, unknown> = {}): Promise<void> {
  await expect(openBrowserVessel({ idbName, ...extra, onPhase: (phase: string) => { if (phase === "bootstrap-kept") throw new BootHalted(); } } as unknown as BrowserVesselOptions)).rejects.toBeInstanceOf(BootHalted);
}
/** One browser where Ana typed her card and named her garden. */
async function founded(): Promise<{ idbName: string; group: string }> {
  const idbName = `two-halves-${crypto.randomUUID()}`;
  await start(idbName, { foundFace: true, faceCard: testCardAsk, faceName: "garden", askCustody: async () => ANA, askWardRoute: async () => ANA.passphrase });
  return { idbName, group: Object.keys(await keptOverlays(idbName))[0]! };
}
/** The homes of one browser, stood for one act, the named faces lit. */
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
const pageOf = (idbName: string, group: string, url: AutomergeUrl): Promise<Page | null> => homes(idbName, [group], async (_repo, hives, [key]) => {
  const reader = openRepo({ backend: hives.face(key!)!.backend });
  try { return { ...(await reader.find<Page>(url)).doc() }; } catch { return null; } finally { await reader.shutdown(); }
});
const rooted = async (idbName: string): Promise<readonly string[]> => (await readBrowserPersonaRoster((record) => readKeystoreRecord(idbName, record))).map(({ tree }) => tree);
const records = async (idbName: string): Promise<string[]> => { const db = await openVesselIdb(idbName); try { return await idbKeys(db, "keystore"); } finally { db.close(); } };

/** The laptop and the phone each founded the garden; the phone wrote a page alone, then joined the laptop's circle. */
async function joined(route: Route = ANA) {
  const laptop = await founded(), phone = await founded();
  const secret = (await readBrowserFaceAddressSecret(phone.idbName, phone.group))!;
  const url = layerDocUrl(wikiAddressKey(secret, "notes"), "working") as AutomergeUrl;
  await homes(phone.idbName, [phone.group], async (repo, hives, [key]) => {
    const docId = parseAutomergeUrl(url).documentId;
    await hives.begins(docId, key!);
    const page = await repo.import<Page>(automergeSave(pinnedDoc<Page>({})), { docId });
    await page.change((d) => { d["Soup"] = "written on the phone alone"; });
    await repo.flush([docId]);
  });
  expect(await pageOf(phone.idbName, phone.group, url), "the control: the older half reads its page").toMatchObject({ Soup: "written on the phone alone" });
  const { seat: _seat, ...root } = (await browserRootFaces(laptop.idbName))[0]!, wired = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
  const offer = wired(await browserFleetJoinOffer({ face: root, idbName: laptop.idbName }));
  await bindFirstFaceSlot(phone.idbName, laptop.group, route);
  const request = wired(await browserFleetJoinRequest({ offer, idbName: phone.idbName, ward: { route: async () => route.passphrase } }));
  const answer = wired(await homes(laptop.idbName, [laptop.group], async (repo) => browserFleetRootDoor({ idbName: laptop.idbName, repo, kelIsland: (await generateOrLoadBrowserVesselIdentity(laptop.idbName)).verifyingKey, askWard: async () => ANA.passphrase }).answer(laptop.group, request)));
  await browserFleetJoinLand({ answer, idbName: phone.idbName });
  // A tab turns to the joined face: the older half rests locked, as a fresh start leaves it.
  lockFaceCustody(phone.idbName, phone.group);
  return { idbName: phone.idbName, older: phone.group, newer: laptop.group, url };
}
const lands = async (s: { idbName: string; newer: string }): Promise<void> => start(s.idbName, { face: s.newer, admit: (await browserFleetJoinKept(s.idbName, s.newer))! });

test("B1 RED: one passphrase opens both halves, and the joined garden holds the older page, its name and its root", async () => {
  const s = await joined(), before = await records(s.idbName), olderTree = (await faceTreeIdOf(s.idbName, s.older))!;
  expect(await openOlderHalf(s.idbName, s.newer, ANA, () => false)).toBe(s.older);
  await lands(s);
  expect(Object.keys(await keptOverlays(s.idbName))).toEqual([s.newer]);
  expect(await faceTreeStands(s.idbName, s.older)).toBe(false);
  expect(faceCustodyHeld(s.idbName, s.older)).toBe(false);
  expect(await pageOf(s.idbName, s.newer, s.url)).toMatchObject({ Soup: "written on the phone alone" });
  expect(await (await makeBrowserPersonaPetnameStore(s.idbName)).get((await browserFaceOrdinal(s.idbName, s.newer))!)).toBe("garden");
  expect(await rooted(s.idbName)).toContain((await faceTreeIdOf(s.idbName, s.newer))!);
  // B3: nothing got deleted, and a further start finds one face and takes nothing.
  const after = await records(s.idbName), held = before.filter((r) => r.includes(olderTree));
  expect(held.length).toBeGreaterThan(0);
  expect(held.filter((r) => !after.includes(r))).toEqual([]);
  const said = vi.spyOn(console, "log");
  await start(s.idbName, { face: s.newer });
  expect(said.mock.calls.flat().filter((line) => String(line).includes("stood here twice"))).toEqual([]);
});

test("B2 RED: another passphrase, or another tab wearing it, keeps the older half standing with its page", async () => {
  const warned = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  const s = await joined(OTHER);
  expect(await openOlderHalf(s.idbName, s.newer, ANA, () => true), "another tab wears it").toBeNull();
  expect(await openOlderHalf(s.idbName, s.newer, OTHER, () => false)).toBeNull();
  expect(warned.mock.calls.flat().join("\n")).toContain("opens by another passphrase");
  await lands(s);
  expect(Object.keys(await keptOverlays(s.idbName)).sort()).toEqual([s.newer, s.older].sort());
  await unlockBrowserCustody(s.idbName, [ANA]);
  expect((await unlockFaceCustody(s.idbName, s.older, [ANA])).reading).toBe("opens");
  expect(await pageOf(s.idbName, s.older, s.url)).toMatchObject({ Soup: "written on the phone alone" });
});

test("B4 RED: a tab's own unlock of the joined garden asks once, and the vessel lights with both halves open", async () => {
  const s = await joined(), asked: string[] = [], lit: boolean[][] = [];
  const house = await standVesselHouse({
    idbName: s.idbName, recordNames: async () => true,
    light: async () => { lit.push([faceCustodyHeld(s.idbName, s.newer), faceCustodyHeld(s.idbName, s.older)]); return { face: s.newer, lock: async () => null } as never; },
  } as unknown as Parameters<typeof standVesselHouse>[0]);
  lockFaceCustody(s.idbName, s.newer);
  const session = await house.open({ tabId: "tab-1", face: s.newer } as never);
  await house.admit(session.sessionId, { ask: async (q: { kind: string; face?: string | null }) => { asked.push(`${q.kind} ${q.face === s.newer ? "joined" : String(q.face)}`); return ANA; } } as never);
  expect(asked).toEqual(["unlock joined"]);
  expect(lit).toEqual([[true, true]]);
});

test("B5 RED: with the keys at a keeper apart, a route ticket opens both halves and the joined garden takes the older page", async () => {
  const s = await joined();
  lockFaceCustody(s.idbName, s.newer);
  lockBrowserCustody(s.idbName);
  const worker = await readyWorker(new URL("./fixtures/keeper.worker.ts", import.meta.url)), door = new MessageChannel();
  worker.postMessage({ t: "vessel", image: "a".repeat(64), floor: "f".repeat(64) }, [door.port2]);
  const keeper = dialBrowserKeeper({ idbName: s.idbName, port: door.port1 });
  undo.push(async () => { keeper.dispose(); worker.terminate(); });
  await keeper.opened;
  const ceremony = new MessageChannel();
  ceremony.port1.onmessage = () => ceremony.port1.postMessage({ passphrase: ANA.passphrase });
  const ticket = (await keeper.route({ act: "unlock", face: s.newer } as never, ceremony.port2))!;
  expect(JSON.stringify(ticket), "this thread reads no passphrase").not.toContain(ANA.passphrase);
  await unlockBrowserCustody(s.idbName, [ticket]);
  expect((await unlockFaceCustody(s.idbName, s.newer, [ticket])).reading).toBe("opens");
  expect(await openOlderHalf(s.idbName, s.newer, ticket, () => false)).toBe(s.older);
  await lands(s);
  expect(Object.keys(await keptOverlays(s.idbName))).toEqual([s.newer]);
  expect(faceCustodyHeld(s.idbName, s.older)).toBe(false);
  expect(await pageOf(s.idbName, s.newer, s.url)).toMatchObject({ Soup: "written on the phone alone" });
  expect(await rooted(s.idbName)).toContain((await faceTreeIdOf(s.idbName, s.newer))!);
});
