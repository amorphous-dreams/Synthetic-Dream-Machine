/**
 * face-acts.test: a lit face signs by named act, and by nothing else.
 *
 * Each kind gets signed the way its own module signs it, through the hand an island holds and the port it crosses, then read by the
 * reader that counts it today. The control beside each: the same record under another face, and bytes no kind describes.
 */
import { afterEach, describe, expect, test } from "vitest";
import { buildDeviceDelegation } from "@lararium/mesh/device-delegation";
import { nexusOfferSigner, openCanonOffer, signCanonOffer, verifyCanonOffer } from "@lararium/mesh/canon-offer";
import { faceAtomPublicKey } from "@lararium/mesh/face-atom";
import { buildIntent } from "@lararium/mesh/intent-issue";
import { readIntentEntry } from "@lararium/mesh/intent-entry";
import type { FaceActName } from "@lararium/mesh/named-act";
import { signSeatRoll, verifiedSeatRoll } from "@lararium/mesh/seat-duties";
import { readShoreVotum, vowShoreVotum } from "@lararium/mesh/shore-votum";
import { faceIntentVerbs } from "@lararium/mesh/intent-verbs";
import { countGuestActs, markGuest, readGuestMark } from "@lararium/mesh/guest-edge";
import { FACE_ACTS } from "../src/face-acts.js";
import { faceHand, type FaceHand } from "../src/face-hand.js";
import { signFaceGrantRecord } from "../src/face-grant-record.js";
import { faceGrantImage, type UnsignedFaceGrantRecord } from "../src/face-grant-image.js";
import { operationSealOf } from "../src/face-operation-record.js";
import { sealCheckpoint } from "../src/checkpoint-seal.js";
import { hivesOverPort } from "../src/hive-port.js";
import { verifyEd25519 } from "@lararium/mesh/ed25519-door";
import { FACE_OPERATION_RECORD_INFO } from "@lararium/mesh/domains";
import { faceHivePort } from "./face-hive-port.js";

const SEED = new Uint8Array(32).fill(0x21), KEY = faceAtomPublicKey(SEED), GROUP = "ab".repeat(32), OTHER = "cd".repeat(32), NEXUS = "ef".repeat(32);
const hexOf = (b: Uint8Array): string => Buffer.from(b).toString("hex");
const shuts: (() => void)[] = [];
afterEach(() => { for (const shut of shuts.splice(0)) shut(); });

/** An island's hand on the face, across the port a vessel serves. */
async function hand(): Promise<FaceHand> {
  const { port, shut } = await faceHivePort({ atom: { seed: hexOf(SEED), key: KEY }, group: GROUP });
  shuts.push(shut);
  const doors = hivesOverPort(port);
  return faceHand(KEY, () => doors(KEY));
}
/** An ask no module makes: the act's name beside any record at all. */
const asks = (by: FaceHand, act: string, record: unknown): Promise<string> => by.sign(new Uint8Array(), { act: act as FaceActName, record });

const intent = (signer: { key: string; sign: FaceHand["sign"] }, group = GROUP) =>
  buildIntent({ group, signer, verb: "kairos-act", args: { trigger: "t", act: "x", args: {} }, nonce: "n1", audience: { mode: "pinned", atom: KEY }, verbs: faceIntentVerbs() });
const grantOf = async (over: Partial<UnsignedFaceGrantRecord> = {}): Promise<UnsignedFaceGrantRecord> => ({
  kind: "face-join-grant", groupId: `0x${GROUP}`, joineeAgentIdHex: `0x${"6".repeat(64)}`, founderCard: "Y2FyZA==", capEvents: ["ZXZlbnQ="], reKeyed: false, serial: 1,
  founderEdge: await buildDeviceDelegation({ personaRootSeed: new Uint8Array(32).fill(7), atomSeed: SEED, hearthTrueName: "bafkreift7cvcpxxqusdb4lkxsxnt3mzv5uip6tpytinrh7ibgrvu7ceqwa", boundEpoch: 0 }), ...over });
const ROLL = { kind: "seat-roll", scope: "scope", edgeId: "edge", raiseCids: ["cid"], how: "revoked" } as const;
const offerOf = (offerer: string) => openCanonOffer({ nexus: NEXUS, bag: "lararium", offerer, records: [{ record: { tiddler: { title: "lar:///ha.ka.ba/lares/a-page", text: "words" } }, base: null }] } as never);

describe("each named act writes the signature its own reader counts", () => {
  test("an intent entry, over this face's plane", async () => {
    const by = await hand(), entry = await intent(by);
    expect(readIntentEntry(entry, { group: GROUP, authorize: () => true }).ok).toBe(true);
    expect(entry.signer).toBe(KEY);
    await expect(intent(by, OTHER)).rejects.toThrow("face-act-foreign");
    await expect(asks(by, "intent-entry", { ...entry.body, issuer: OTHER })).rejects.toThrow("face-act-foreign");
  });
  test("a shore vow, for this face as its vower", async () => {
    const by = await hand(), args = { title: "a page", nested: { b: 1, a: [2] } };
    const vowed = await vowShoreVotum(by, GROUP, OTHER, "tiddler-put", args);
    expect(readShoreVotum(OTHER, "tiddler-put", vowed, undefined)).toMatchObject({ ok: true });
    await expect(vowShoreVotum(by, OTHER, OTHER, "tiddler-put", args)).rejects.toThrow("face-act-foreign");
    await expect(asks(by, "shore-vow", { holder: OTHER, verb: "vessel-down", args, vower: { face: GROUP, key: KEY } })).rejects.toThrow("face-act-shape");
  });
  test("a seat roll's receipt", async () => {
    const by = await hand(), signed = await signSeatRoll(ROLL, by.sign);
    expect(verifiedSeatRoll(signed, KEY)).toEqual(ROLL);
    await expect(asks(by, "seat-roll", { ...ROLL, how: "however" })).rejects.toThrow("face-act-shape");
  });
  test("a join grant, for this circle under this founder", async () => {
    const by = await hand(), signed = await signFaceGrantRecord(await grantOf(), by.sign);
    expect(verifyEd25519(signed.sig, faceGrantImage(signed), KEY)).toBe(true);
    await expect(signFaceGrantRecord(await grantOf({ groupId: OTHER }), by.sign)).rejects.toThrow("face-act-foreign");
    await expect(asks(by, "face-grant", { ...await grantOf(), beside: 1 })).rejects.toThrow("face-act-shape");
  });
  test("a canon offer, under the key this face shows at that Nexus", async () => {
    const by = await hand(), at = await by.offers(NEXUS);
    expect(at.key).toBe(nexusOfferSigner(SEED, NEXUS).key);
    expect(at.key).not.toBe(KEY);
    const offer = await signCanonOffer(offerOf(at.key), at);
    expect(verifyCanonOffer({ record: offer, nexus: NEXUS })).toMatchObject({ ok: true });
    await expect(signCanonOffer(offerOf(KEY), { key: KEY, sign: at.sign })).rejects.toThrow("face-act-foreign");
  });
  test("a join operation seals and opens again word for word, and nothing else the face sealed opens here", async () => {
    const { operationSeal: seal } = await hand(), operation = { state: "complete", output: { zebra: 1, apple: { m: 1, b: 2 } } };
    const sealed = await seal.seal(operation);
    expect(JSON.stringify(await seal.open(sealed)), "the key order survives, since a re-entry compares bytes").toBe(JSON.stringify(operation));
    expect(await operationSealOf(SEED).open(sealed), "today's reader opens it").toEqual(operation);
    await expect(seal.seal({ anything: "else" })).rejects.toThrow("face-act-shape");
    const elsewhere = await sealCheckpoint({ secret: "another record of this face" }, SEED, FACE_OPERATION_RECORD_INFO);
    await expect(seal.open(elsewhere)).rejects.toThrow("face-act-shape");
  });
});

test("a word over a guest, whose edge the keeper builds itself", async () => {
  const by = await hand(), at = { wiki: "id-gardengardengardengardenga", guest: OTHER };
  const away = await markGuest({ ...at, away: true, after: [], by });
  expect(readGuestMark(await countGuestActs([away], [KEY]), at).away).toBe(true);
  await expect(asks(by, "guest-word", { ...at, away: true, after: [], edgeId: away.edgeId })).rejects.toThrow("face-act-shape");
});

describe("the door answers named acts alone", () => {
  test("loose bytes, a bare string and a name outside the table find no signer", async () => {
    const by = await hand();
    for (const loose of [new Uint8Array(32), "ab".repeat(32), { bytes: [1, 2, 3] }, null]) {
      await expect(asks(by, "sign", loose)).rejects.toThrow("face-act-unknown");
      await expect(asks(by, "toString", loose)).rejects.toThrow("face-act-unknown");
      for (const act of Object.keys(FACE_ACTS).filter((name) => name !== "operation-open" && !(name === "atom-key" && loose === null))) await expect(asks(by, act, loose), act).rejects.toThrow("face-act-shape");
    }
    await expect(asks(by, "operation-open", "ab".repeat(32))).rejects.toThrow();
  });
  test("a dark face refuses, and the place signs nothing", async () => {
    const { port, shut } = await faceHivePort({ atom: { seed: hexOf(SEED), key: KEY }, group: GROUP });
    shuts.push(shut);
    const doors = hivesOverPort(port);
    await expect(faceHand(OTHER, () => doors(OTHER)).sign(new Uint8Array(), { act: "seat-roll", record: ROLL })).rejects.toThrow("hive-dark");
    await expect((await doors(null)).enacts({ act: "seat-roll", record: ROLL })).rejects.toThrow("face-act-unheld");
  });
});
