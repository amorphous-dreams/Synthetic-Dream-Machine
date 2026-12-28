/**
 * keeper-signs-by-act.test: a vessel asks its keeper to act as a lit face, and no seed crosses.
 *
 * Every ask here rides the keeper's own session server and codec (`keeper-serve`, `keeper-wire`), on node and in a browser alike.
 */
import { describe, expect, test } from "vitest";
import { faceAtomPublicKey } from "@lararium/mesh/face-atom";
import { actSignerOf, enactWord, faceKeyFrom, type FaceActName } from "@lararium/mesh/named-act";
import { PROMOTE_ACT_DOMAIN, HAND_STORE_ACT_DOMAIN } from "@lararium/mesh/domains";
import { readPlaceSessionCertificate } from "@lararium/mesh/face-proof-subjects";
import { signPromoteDrop, signPromoteKapae } from "@lararium/mesh/promote-board";
import { seatDutiesAskRefusal, signSeatDutiesAsk, signSeatRoll, verifiedSeatRoll } from "@lararium/mesh/seat-duties";
import { signHandStoreAct } from "@lararium/mesh/hand-store-tiddlers";
import { canonicalJsonBytes } from "@lararium/mesh/crypto";
import { verifyEd25519 } from "@lararium/mesh/ed25519-door";
import { FaceAtomMissing } from "@lararium/mesh/face-atom-custody";
import { faceKeeping } from "../src/face-keeping.js";
import { keptFaces } from "./kept-face.js";

const SEED = new Uint8Array(32).fill(0x31), OTHER_SEED = new Uint8Array(32).fill(0x32), KEY = faceAtomPublicKey(SEED);
const GROUP = "ab".repeat(32), OTHER = "cd".repeat(32), D = "e".repeat(64);
const FACES = [{ group: GROUP, seed: SEED }, { group: OTHER, seed: OTHER_SEED }];
const ROLL = { kind: "seat-roll", scope: "scope", edgeId: "edge", raiseCids: ["cid"], how: "revoked" } as const;

describe("the keeper signs as a lit face", () => {
  test("it names the face's key and signs, and no line on the wire holds the seed", async () => {
    const kept = await keptFaces(FACES), acts = kept.of(GROUP);
    expect(await faceKeyFrom(acts)).toBe(KEY);
    expect(await faceKeyFrom(kept.of(OTHER))).toBe(faceAtomPublicKey(OTHER_SEED));
    expect(verifiedSeatRoll(await signSeatRoll(ROLL, actSignerOf(acts)), KEY)).toEqual(ROLL);
    const wire = [...kept.lines.fromVessel, ...kept.lines.fromPulama].join("\n");
    expect(wire).toContain("face.enacts");
    for (const spelt of ["hex", "base64", "base64url"] as const) expect(wire).not.toContain(Buffer.from(SEED).toString(spelt));
  });
  test("a record crosses with its key order, and words shaped like the wire's own byte mark stay words", async () => {
    const acts = (await keptFaces(FACES)).of(GROUP), operation = { state: "complete", output: { zebra: 1, apple: { $b: "AAEC" }, 10: "ten", mid: null } };
    const sealed = await enactWord(acts, { act: "operation-seal", record: operation });
    expect(JSON.stringify(await acts.enacts({ act: "operation-open", record: sealed }))).toBe(JSON.stringify(operation));
  });
  test("a face outside the lit set, a face with no atom and an act no table names each refuse by name", async () => {
    const kept = await keptFaces(FACES, { lit: [0] });
    await expect(faceKeyFrom(kept.of(OTHER))).rejects.toMatchObject({ name: "PulamaRefused", reading: "outside-the-lei" });
    await expect(faceKeyFrom(kept.of("ef".repeat(32)))).rejects.toMatchObject({ name: "FaceAtomMissing" });
    await expect(kept.of(GROUP).enacts({ act: "sign" as FaceActName, record: "ab" })).rejects.toThrow("face-act-unknown");
    await expect(kept.of(GROUP).enacts({ act: "seat-roll", record: { ...ROLL, how: "however" } })).rejects.toThrow("face-act-shape");
    expect(kept.awaited()).toBeNull();
  });
  test("a keeper that answers late leaves the ask waiting under its name; a session that drops refuses it", async () => {
    let answer!: () => void;
    const until = new Promise<void>((done) => { answer = done; });
    const kept = await keptFaces(FACES, { read: async (reading) => { await until; return reading(); } });
    let settled = false;
    const signed = signSeatRoll(ROLL, actSignerOf(kept.of(GROUP))); void signed.finally(() => { settled = true; });
    for (let turn = 0; turn < 20; turn++) await new Promise((next) => setImmediate(next));
    expect(settled).toBe(false);
    expect(kept.awaited()).toBe("keeper-unanswered: seat-roll");
    answer();
    expect(verifiedSeatRoll(await signed, KEY)).toEqual(ROLL);
    expect(kept.awaited()).toBeNull();

    const silent = await keptFaces(FACES, { read: () => new Promise(() => {}) });
    const never = faceKeyFrom(silent.of(GROUP));
    expect(silent.awaited()).toBe("keeper-unanswered: atom-key");
    silent.drop();
    await expect(never).rejects.toThrow("session dropped");
    expect(silent.awaited()).toBeNull();
  });
});

describe("the acts a vessel asks for on its own side", () => {
  test("a place session's certificate, for this atom alone", async () => {
    const acts = (await keptFaces(FACES)).of(GROUP), sessionKey = faceAtomPublicKey(new Uint8Array(32).fill(0x44));
    const ask = (atomKey: string) => ({ scope: { atomKey, place: `E${"A".repeat(43)}` }, sessionKey, profile: "face" });
    const signature = await enactWord(acts, { act: "place-session", record: ask(KEY) });
    expect(readPlaceSessionCertificate({ ...ask(KEY), signature })).toHaveProperty("read");
    await expect(enactWord(acts, { act: "place-session", record: ask(faceAtomPublicKey(OTHER_SEED)) })).rejects.toThrow("face-act-foreign");
  });
  test("a device's word on its promote board; a lower asks the root and finds no signer here", async () => {
    const signer = { key: KEY, sign: actSignerOf((await keptFaces(FACES)).of(GROUP)) }, at = { group: GROUP, epoch: 0, wiki: "daemon", digest: D };
    const drop = await signPromoteDrop({ ...at, seq: 1 }, signer);
    expect(drop.body.kind).toBe(PROMOTE_ACT_DOMAIN);
    expect(verifyEd25519(drop.sig, canonicalJsonBytes(drop.body), KEY)).toBe(true);
    expect((await signPromoteKapae({ ...at, raised: true, parents: [] }, signer)).signer).toBe(KEY);
    await expect(signPromoteKapae({ ...at, raised: false, parents: [D] }, signer)).rejects.toThrow("face-act-shape");
    await expect(signPromoteDrop({ ...at, group: OTHER, seq: 1 }, signer)).rejects.toThrow("face-act-foreign");
  });
  test("a seat-duties ask, and what a vessel witnesses of a hand's lei; the lei itself asks the hand", async () => {
    const sign = actSignerOf((await keptFaces(FACES)).of(GROUP)), facts = { fleetRoot: D, acts: [], rolled: [] };
    expect(seatDutiesAskRefusal({ requestId: "r1", facts, ask: await signSeatDutiesAsk({ requestId: "r1", facts, sign }), vesselVerifyingKey: KEY })).toBeNull();
    const spent = { act: "lei-returned", group: GROUP, branch: "develop", head: "a".repeat(40), tree: "b".repeat(40), lei: D, n: 1 } as const;
    const returned = await signHandStoreAct(spent, { key: KEY, sign });
    expect(returned.body.kind).toBe(HAND_STORE_ACT_DOMAIN);
    expect(verifyEd25519(returned.sig, canonicalJsonBytes(returned.body), KEY)).toBe(true);
    await expect(signHandStoreAct({ ...spent, group: OTHER }, { key: KEY, sign })).rejects.toThrow("face-act-foreign");
    await expect(signHandStoreAct({ act: "lei-unstrung", group: GROUP, rite: "push", branch: "develop", lei: D }, { key: KEY, sign })).rejects.toThrow("face-act-shape");
  });
});

describe("one keeping, whatever keeps the seed", () => {
  test("a keeper that serves answers and this side opens no seed; with none, the seed opens for the one act and zeroes", async () => {
    const kept = await keptFaces(FACES), opened: Uint8Array[] = [];
    let serves = true;
    const keeping = faceKeeping({ keeper: (group) => (serves ? kept.of(group) : null), seed: async (group) => {
      const face = FACES.find((f) => f.group === group);
      if (!face) throw new FaceAtomMissing(group);
      const seed = face.seed.slice(); opened.push(seed); return seed;
    } });
    const across = await signSeatRoll(ROLL, (await keeping.hat(GROUP))!.sign);
    expect(await keeping.key("ef".repeat(32))).toBeNull();
    expect(opened).toHaveLength(0);
    serves = false;
    expect(await signSeatRoll(ROLL, (await keeping.hat(GROUP))!.sign)).toEqual(across);
    expect(await keeping.key("ef".repeat(32))).toBeNull();
    expect(opened.length).toBeGreaterThan(0);
    expect(opened.every((seed) => seed.every((byte) => byte === 0))).toBe(true);
  });
});
