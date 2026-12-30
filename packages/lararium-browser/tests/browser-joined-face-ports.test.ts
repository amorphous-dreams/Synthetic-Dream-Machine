/**
 * THE BROWSER'S JOINED-FACE PORTS: mesh `joinedFaceAuth` builds each lit sibling's gate input over this browser's IndexedDB.
 *
 *   P1  two faces founded beside each other: the mount's ordinal gets no entry, and the sibling's entry carries its own atom,
 *       whose key equals its device edge's, its anchor and its chain off the vessel's own island.
 *   P2  a face joined on a charter island reads its chain off THAT island's board; CONTROL: the same face read as founded
 *       here (no overlay island) finds no chain on the vessel's own island and stays out, by name.
 *   P3  an overlay whose custody tree left this browser holds no ordinal: the log names it skipped, and no entry carries it.
 *   P4  AN UNADMITTED IMAGE LIGHTS NO SIBLING (faces-plan B4, K5): the keeper holds both faces unlocked, yet a vessel door whose
 *       bundle the keeper never admitted gets no session, so the sibling's atom reads nothing and no entry carries it. CONTROL:
 *       the admitted bundle's door, over the same keeper, proves the sibling.
 *   P5  A SECOND LIT FACE NAMES ITS RELATION AND ITS PLANES off its own signed log, read once its home lights; CONTROLS: an intents
 *       url the log never named proves neither, and a face that shuts while its plane reads proves neither.
 *
 * The vessel's custody runs for real over IndexedDB; the persona-KEL boards rest in an in-memory repo.
 */
import { describe, expect, test } from "vitest";
import type { Repo } from "@automerge/automerge-repo";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { emptyLarDoc } from "@lararium/mesh/base-doc";
import { edgeBodyDigest, faceRootCommitment } from "@lararium/mesh/face-anchor";
import { signFoundingLog, writePersonaAct } from "@lararium/mesh/persona-act-board";
import { testVesselTag } from "../../lararium-mesh/tests/vessel-tag-fixture.js";
import * as ed from "@noble/ed25519";
import { joinedFaceAuth } from "@lararium/mesh/joined-face-auth";
import { mintFaceAnchor } from "@lararium/mesh/face-anchor";
import { mintPersonaInception } from "@lararium/mesh/persona-kel";
import { materializeSharedLarDoc, personaKelBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { writePersonaKelEvent } from "@lararium/mesh/persona-kel-board";
import type { DeviceDelegationTiddler } from "@lararium/mesh/device-delegation";
import { bindSyntheticBrowserCustodySlot } from "./browser-custody-fixture.js";
import { browserFaceAtom, keepBrowserFaceAddressSecret } from "../src/browser-face-atom.js";
import { keepBrowserFaceAnchor } from "../src/browser-face-anchor.js";
import { readFaceIndexEntries, faceGroupDigest } from "../src/browser-face-custody.js";
import { browserJoinedFacePorts, faceIslandOf, type BrowserFaceOverlayPins } from "../src/browser-joined-face-ports.js";
import { readyWorker } from "./fixtures/ready-worker.js";
import { dialBrowserKeeper } from "../src/browser-keeper-client.js";
import { lockBrowserCustody, unlockBrowserCustody } from "../src/browser-custody.js";
import { lockFaceCustody, overwriteEveryFaceCustody, unlockFaceCustody } from "../src/browser-face-custody.js";

const OWN = "a1".repeat(32);
const VESSEL_KEY = "b2".repeat(32);
const CHARTER = `nexus-${"e7".repeat(32)}`;
const HEARTH = "cd".repeat(32);

/** Seat one face: its atom, address secret and anchor records, and its inception on `island`'s board. Answers its overlay. */
async function seatFace(idbName: string, repo: Repo, group: string, island: string, n: number, extra: Partial<BrowserFaceOverlayPins> = {}): Promise<BrowserFaceOverlayPins> {
  const atom = await browserFaceAtom(idbName, group);
  await keepBrowserFaceAddressSecret(idbName, group, new Uint8Array(32).fill(0x5a));
  const did = `0x${Array.from(await ed.getPublicKeyAsync(new Uint8Array(32).fill(40 + n)), (x) => x.toString(16).padStart(2, "0")).join("")}`;
  const inception = mintPersonaInception(did, `recovery-${n.toString(16).padStart(2, "0").repeat(30)}`);
  await keepBrowserFaceAnchor(idbName, mintFaceAnchor({ personaGroup: group, personaKelPrefix: inception.prefix, personaRootDid: did, edge: { n }, leaseEpoch: 0 }));
  await (await materializeSharedLarDoc(repo, personaKelBoardDocUrl(island), "board:persona-kel")).change((d) => writePersonaKelEvent(d, inception));
  return { personaGroupId: group, meshCabalDocIdHex: `cabal-${n}`, signerDid: did, personaKelPrefix: inception.prefix,
    deviceEdge: { deviceVerifyingKey: atom.key } as DeviceDelegationTiddler, ...extra };
}

/** The ordinal the face index gives `group`. */
async function ordinalOf(idbName: string, group: string): Promise<number> {
  const digest = await faceGroupDigest(group);
  return (await readFaceIndexEntries(idbName)).findIndex((e) => e?.group === digest);
}

async function vessel(...groups: string[]): Promise<{ idbName: string; repo: Repo }> {
  const idbName = `joined-face-ports-${crypto.randomUUID()}`;
  await bindSyntheticBrowserCustodySlot(idbName, ...groups);
  return { idbName, repo: openRepo({ backend: new MemoryBackend() }) };
}

describe("the browser's joined-face ports", () => {
  test("P1: two faces founded beside each other — the sibling's entry carries its own atom, whose key equals its edge", async () => {
    const { idbName, repo } = await vessel("group-a", "group-b");
    const overlays = { "group-a": await seatFace(idbName, repo, "group-a", OWN, 1), "group-b": await seatFace(idbName, repo, "group-b", OWN, 2) };
    const [a, b] = [await ordinalOf(idbName, "group-a"), await ordinalOf(idbName, "group-b")];
    expect(a).toBeGreaterThanOrEqual(0);
    expect(b).toBeGreaterThanOrEqual(0);
    const logs: string[] = [];
    const entries = await joinedFaceAuth(await browserJoinedFacePorts({ idbName, repo, overlays, mounted: a, ownIsland: OWN, vesselVerifyingKey: VESSEL_KEY, current: () => true, light: async () => {}, log: (l) => logs.push(l) }));
    expect(entries.map((e) => e.personaGroupId), logs.join(" | ")).toEqual(["group-b"]);
    const [one] = entries;
    expect(one!.handleIndex).toBe(b);
    expect(one!.atom.key).toBe(overlays["group-b"].deviceEdge!.deviceVerifyingKey);
    expect(one!.atom, "the entry carries the public key alone").toEqual({ key: one!.atom.key });
    expect(one!.faceAddressSecret).toMatch(/^[0-9a-f]{64}$/);
    expect(one!.personaKel.prefix).toBe(overlays["group-b"].personaKelPrefix);
    expect(one!.personaKel.chain).toHaveLength(1);
    expect(one!.faceAnchor?.personaGroup).toBe("group-b");
  });

  test("P2: a face joined on a charter island reads its chain off that island's board; CONTROL: read as founded here, it finds none", async () => {
    const { idbName, repo } = await vessel("group-a", "group-j");
    const joinedIsland = faceIslandOf({ hearthGatePubKey: HEARTH, hearthIsland: { kind: "charter", scope: CHARTER } }, OWN, VESSEL_KEY);
    expect(joinedIsland).toBe(CHARTER);
    const overlays = {
      "group-a": await seatFace(idbName, repo, "group-a", OWN, 1),
      "group-j": await seatFace(idbName, repo, "group-j", CHARTER, 3, { hearthGatePubKey: HEARTH, hearthIsland: { kind: "charter", scope: CHARTER } }),
    };
    const seat = { idbName, repo, mounted: await ordinalOf(idbName, "group-a"), ownIsland: OWN, vesselVerifyingKey: VESSEL_KEY, current: () => true, light: async () => {} };
    const joined = await joinedFaceAuth(await browserJoinedFacePorts({ ...seat, overlays, log: () => {} }));
    expect(joined.map((e) => e.personaGroupId)).toEqual(["group-j"]);
    expect(joined[0]!.personaKel.chain).toHaveLength(1);
    const logs: string[] = [];
    const { hearthIsland: _island, ...asFounded } = overlays["group-j"];
    const control = await joinedFaceAuth(await browserJoinedFacePorts({ ...seat, overlays: { ...overlays, "group-j": asFounded }, log: (l) => logs.push(l) }));
    expect(control).toEqual([]);
    expect(logs.join(" | ")).toContain(`joined face h${await ordinalOf(idbName, "group-j")} skipped: no board this vessel holds carries its key log`);
  });

  test("P3: an overlay whose custody tree left this browser holds no ordinal, and the log names it skipped", async () => {
    const { idbName, repo } = await vessel("group-a", "group-b");
    const overlays = {
      "group-a": await seatFace(idbName, repo, "group-a", OWN, 1),
      "group-b": await seatFace(idbName, repo, "group-b", OWN, 2),
      "group-gone": { personaGroupId: "group-gone", personaKelPrefix: "gone", signerDid: "did-gone" },
    };
    const logs: string[] = [];
    const entries = await joinedFaceAuth(await browserJoinedFacePorts({ idbName, repo, overlays, mounted: await ordinalOf(idbName, "group-a"), ownIsland: OWN, vesselVerifyingKey: VESSEL_KEY, current: () => true, light: async () => {}, log: (l) => logs.push(l) }));
    expect(entries.map((e) => e.personaGroupId)).toEqual(["group-b"]);
    expect(logs).toContain("joined face group-gone skipped: its custody tree left this browser");
  });

  test("P4: an unadmitted image lights no sibling, though the keeper holds its face open; CONTROL: the admitted image proves it", async () => {
    const { idbName, repo } = await vessel("group-a", "group-b");
    const overlays = { "group-a": await seatFace(idbName, repo, "group-a", OWN, 1), "group-b": await seatFace(idbName, repo, "group-b", OWN, 2) };
    const mounted = await ordinalOf(idbName, "group-a");
    // EVERY KEY LEAVES THIS THREAD: the keeper worker holds them from here on.
    overwriteEveryFaceCustody(idbName);
    lockBrowserCustody(idbName);
    const keeper = await readyWorker(new URL("./fixtures/keeper.worker.ts", import.meta.url));
    const ROUTE = { kind: "passphrase", passphrase: "browser fixture custody slot" } as const;
    const IMAGE = "a".repeat(64), OTHER = "b".repeat(64), FLOOR = "f".repeat(64);
    const dial = (image: string) => {
      const { port1, port2 } = new MessageChannel();
      keeper.postMessage({ t: "vessel", image, floor: FLOOR }, [port2]);
      return dialBrowserKeeper({ idbName, port: port1 });
    };
    const sibling = async (): Promise<string[] | string> => {
      const logs: string[] = [];
      const ports = await browserJoinedFacePorts({ idbName, repo, overlays, mounted, ownIsland: OWN, vesselVerifyingKey: VESSEL_KEY, current: () => true, light: async () => {}, log: (l) => logs.push(l) });
      return joinedFaceAuth(ports).then((es) => es.map((e) => e.personaGroupId), (e: unknown) => `refused: ${(e as { reading?: string }).reading ?? String(e)}`);
    };
    try {
      // THE FOUNDING ADMITS IMAGE, and its door opens the place and both faces at the keeper.
      const founding = dial(IMAGE);
      await unlockBrowserCustody(idbName, [ROUTE]);
      for (const g of ["group-a", "group-b"]) expect(await unlockFaceCustody(idbName, g, [ROUTE])).toMatchObject({ reading: "opens" });
      expect(await sibling(), "CONTROL: the admitted image proves the sibling").toEqual(["group-b"]);
      founding.dispose();

      // ANOTHER BUNDLE: the keeper still holds both faces open, and its door gets no session, so the sibling proves nothing.
      const unadmitted = dial(OTHER);
      await unadmitted.opened;
      const read = await sibling();
      expect(read, "an unadmitted image lights no sibling").not.toEqual(["group-b"]);
      expect(Array.isArray(read) ? read : [], "no entry carries the sibling").not.toContain("group-b");
      expect(await unadmitted.session(), "the unadmitted door holds no session").toBeNull();
      unadmitted.dispose();

      // CONTROL, AFTER: the admitted image's door over the same keeper proves it again.
      const again = dial(IMAGE);
      expect(await sibling()).toEqual(["group-b"]);
      again.dispose();
    } finally { keeper.terminate(); }
  });

  test("P5: a second lit face names its relation and its planes; a forged url and a lock mid-read name neither", async () => {
    const { idbName, repo } = await vessel("group-a", "group-b");
    const n = 2, seat = await seatFace(idbName, repo, "group-b", OWN, n), first = await seatFace(idbName, repo, "group-a", OWN, 1);
    const root = { key: seat.signerDid!.slice(2), sign: async (b: Uint8Array) => Array.from(await ed.signAsync(b, new Uint8Array(32).fill(40 + n)), (x) => x.toString(16).padStart(2, "0")).join("") };
    const atomKey = seat.deviceEdge!.deviceVerifyingKey;
    const edge = { personaRootDid: seat.signerDid!, deviceVerifyingKey: atomKey, hearthTrueName: "hearth", boundEpoch: 0 };
    const plane = await repo.create(emptyLarDoc()), intents = "automerge:intents", relation = crypto.randomUUID();
    const log = await signFoundingLog({ group: "group-b", personaKelPrefix: seat.personaKelPrefix!, rootCommitment: faceRootCommitment(seat.signerDid!), epoch: 0,
      planes: { persona: plane.url, intents, face: relation }, deviceKey: atomKey, edgeDigest: edgeBodyDigest(edge), vesselTag: await testVesselTag(1, "group-b", atomKey) }, root);
    let lit = false;
    const light = async (key: string): Promise<void> => { expect(key).toBe(atomKey); if (!lit) await plane.change((d) => { for (const act of log) writePersonaAct(d, act); }); lit = true; };
    const mounted = await ordinalOf(idbName, "group-a");
    const entry = async (pins: Partial<BrowserFaceOverlayPins>, lights = light) => (await joinedFaceAuth(await browserJoinedFacePorts({ idbName, repo, mounted, ownIsland: OWN, vesselVerifyingKey: VESSEL_KEY,
      overlays: { "group-a": first, "group-b": { ...seat, personaUrl: plane.url, intentsUrl: intents, ...pins } }, current: () => true, light: lights, log: () => {} })))[0];
    const proved = await entry({});
    expect(proved!.facePlanes).toEqual({ persona: plane.url, intents });
    expect(proved!.faceRelation).toBe(relation);
    const forged = await entry({ intentsUrl: "automerge:forged" });
    expect([forged!.facePlanes, forged!.faceRelation]).toEqual([undefined, undefined]);
    const shut = await entry({}, async () => { queueMicrotask(() => { lockFaceCustody(idbName, "group-b"); }); });
    expect([shut?.facePlanes, shut?.faceRelation]).toEqual([undefined, undefined]);
  });
});
