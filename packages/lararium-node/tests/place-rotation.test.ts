import { afterAll, describe, expect, test, vi } from "vitest";
import { cpSync, existsSync, mkdirSync, mkdtempSync, symlinkSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { canonicalJson, type RandomProvider } from "@lararium/mesh/crypto";
import { coldKeyFromSeed, mintColdKey } from "@lararium/mesh/cold-key-card";
import { mintPlaceRotation } from "@lararium/mesh/vessel-kel";
import { placeSignerFromSeed } from "@lararium/mesh/place-signer";
import { withLarRoot } from "../../../tests/harness/with-lar-root.js";
import { foundDirect } from "./found-route.js";
import { loadPlaceKelChain, loadPlaceReading, placeReadingWatch, vesselPlaceSignerDoor, loadVesselVerifyingKey, reconcilePlaceRotation, rotatePlace } from "../src/node-vessel-identity.js";
import { larIdentityDir } from "../src/vessel-paths.js";

vi.setConfig({ testTimeout: 240_000 });
const roots: string[] = [];
afterAll(() => roots.forEach((r) => rmSync(r, { recursive: true, force: true })));
function root() {
  const r = mkdtempSync(join(tmpdir(), "lar-place-rotation-"));
  // The seed copies; the CAS links (content-addressed and read-only, as wire-daemon-bootstrap reads it), so each root holds
  // kilobytes, not genesis's 53 MB, and the teardown clears them inside its hook.
  const genesis = join(import.meta.dirname, "../../../genesis");
  mkdirSync(join(r, "genesis"));
  cpSync(join(genesis, "seed.json"), join(r, "genesis", "seed.json"));
  symlinkSync(join(genesis, "cas"), join(r, "genesis", "cas"));
  roots.push(r); return r;
}
function entropy(start: number): RandomProvider {
  let n = start;
  return { getRandomValues<T extends Uint8Array<ArrayBuffer>>(a: T): T { for (let i = 0; i < a.length; i++) a[i] = n++ & 255; return a; }, randomUUID: () => "deterministic" };
}
const at = (r: string) => ({ storageDir: join(r, "hearth", "vessel"), genesisDir: join(r, "genesis") });

describe("place rotation", () => {
  test("a read-back rotates twice and a fresh read sees each committed head", async () => {
    const r = root(); let card = new Uint8Array();
    await withLarRoot(r, async () => {
      await foundDirect({ ...at(r), entropy: entropy(1), placeFoundingCard: { readBack: async (c) => { card = new Uint8Array(c.seed); } } });
      const old = (await vesselPlaceSignerDoor()).key;
      let next = new Uint8Array();
      const one = await rotatePlace({ card, entropy: entropy(90), placeFoundingCard: { readBack: async (c) => { next = new Uint8Array(c.seed); } } });
      expect(one.seq).toBe(1);
      expect((await loadPlaceKelChain()).length).toBe(2);
      expect(await loadVesselVerifyingKey()).toBe(one.event.key);
      expect((await vesselPlaceSignerDoor()).key).not.toEqual(old);
      const two = await rotatePlace({ card: next, entropy: entropy(180), placeFoundingCard: { readBack: async () => {} } });
      expect(two.seq).toBe(2);
      expect((await loadPlaceKelChain()).length).toBe(3);
    });
  });

  test("RED: a standing door's place reading keys on the KEL's bytes: unchanged, it re-verifies nothing; a git config change moves no anchor; a rotation moves the head", async () => {
    const r = root(); let card = new Uint8Array();
    const gitConfig = join(r, "gitconfig");
    writeFileSync(gitConfig, "[user]\n\temail = first.login@example.invalid\n");
    const prior = process.env["GIT_CONFIG_GLOBAL"];
    process.env["GIT_CONFIG_GLOBAL"] = gitConfig;
    try {
      await withLarRoot(r, async () => {
        await foundDirect({ ...at(r), entropy: entropy(1), placeFoundingCard: { readBack: async (c) => { card = new Uint8Array(c.seed); } } });
        const watch = placeReadingWatch();
        const first = await watch();
        expect(first).toEqual(await loadPlaceReading());
        expect(await watch()).toBe(first);                                    // the same reading: the unchanged KEL verified once
        // The operator's git config moves: no custody name reads it, so a fresh read and the door both stand on one KEL.
        writeFileSync(gitConfig, "[user]\n\temail = another.login@example.invalid\n");
        expect(await loadPlaceReading()).toEqual(first);
        expect(await watch()).toBe(first);
        await rotatePlace({ card, entropy: entropy(90), placeFoundingCard: { readBack: async () => {} } });
        const rotated = await watch();
        expect(rotated.place).toBe(first.place);
        expect(rotated.seq).toBe(first.seq + 1);
        expect(rotated.head).not.toBe(first.head);                           // the rotation moved the head the door reads
      });
    } finally { if (prior === undefined) delete process.env["GIT_CONFIG_GLOBAL"]; else process.env["GIT_CONFIG_GLOBAL"] = prior; }
  });

  test("wrong card and failed replacement read-back leave the head and both files whole", async () => {
    const r = root(); let card = new Uint8Array();
    await withLarRoot(r, async () => {
      await foundDirect({ ...at(r), entropy: entropy(1), placeFoundingCard: { readBack: async (c) => { card = new Uint8Array(c.seed); } } });
      const dir = larIdentityDir();
      const files = readdirSync(dir).filter((n) => n.startsWith(".vessel-key") || n.startsWith(".vessel-kel"));
      const before = files.map((n) => readFileSync(join(dir, n)));
      await expect(rotatePlace({ card: new Uint8Array(32).fill(9), entropy: entropy(90), placeFoundingCard: { readBack: async () => {} } })).rejects.toThrow("place-card-refused");
      await expect(rotatePlace({ card, entropy: entropy(90), placeFoundingCard: { readBack: async () => { throw new Error("read-back refused"); } } })).rejects.toThrow("read-back refused");
      expect(files.map((n) => readFileSync(join(dir, n)))).toEqual(before);
      expect((await loadPlaceKelChain()).length).toBe(1);
    });
  });

  /** A crash between the stage and the publish: the staged file stands, the chain and key file still name the old head. */
  async function stageOnly(card: Uint8Array, signerByte: number, cardRead: boolean) {
    const chain = await loadPlaceKelChain();
    const nextCold = await mintColdKey(entropy(signerByte));
    const signingKey = Buffer.from(new Uint8Array(32).fill(signerByte)).toString("hex");
    const event = mintPlaceRotation({ chain, coldSeed: card, newSignerKey: placeSignerFromSeed(new Uint8Array(32).fill(signerByte)).key, nextColdVerifyingKey: nextCold.verifyingKey });
    const path = join(larIdentityDir(), readdirSync(larIdentityDir()).find((n) => n.startsWith(".vessel-key"))!.replace(".vessel-key", ".vessel-rotating"));
    writeFileSync(path, canonicalJson(cardRead ? { event, signingKey, cardRead: true } : { event, signingKey }));
    return { path, event };
  }

  test("a staged rotation finishes on restart; a staged rotation of another head or without its card never publishes", async () => {
    const r = root(); let card = new Uint8Array();
    await withLarRoot(r, async () => {
      await foundDirect({ ...at(r), entropy: entropy(1), placeFoundingCard: { readBack: async (c) => { card = new Uint8Array(c.seed); } } });
      const unread = await stageOnly(card, 77, false);
      await expect(reconcilePlaceRotation()).rejects.toThrow("place-rotation-torn");
      await expect(rotatePlace({ card, entropy: entropy(90), placeFoundingCard: { readBack: async () => {} } })).rejects.toThrow("place-rotation-torn");
      await expect(loadPlaceKelChain()).rejects.toThrow("place-rotation-torn");   // the torn stage refuses every read until it is cleared
      rmSync(unread.path);
      expect((await loadPlaceKelChain()).length).toBe(1);
      const staged = await stageOnly(card, 78, true);
      await reconcilePlaceRotation();                                         // the restart's reconcile finishes the publish
      expect(existsSync(staged.path)).toBe(false);
      expect((await loadPlaceKelChain()).length).toBe(2);
      expect(await loadVesselVerifyingKey()).toBe(staged.event.key);
      // a stage naming an event the chain already holds finishes idempotently
      writeFileSync(staged.path, canonicalJson({ event: staged.event, signingKey: Buffer.from(new Uint8Array(32).fill(78)).toString("hex"), cardRead: true }));
      await expect(reconcilePlaceRotation()).resolves.toBeUndefined();     
      expect(existsSync(staged.path)).toBe(false);
    });
  });

  test("a reused commitment refuses at the mint", async () => {
    const r = root(); let card = new Uint8Array(); let cold = "";
    await withLarRoot(r, async () => {
      await foundDirect({ ...at(r), entropy: entropy(1), placeFoundingCard: { readBack: async (c) => { card = new Uint8Array(c.seed); cold = c.verifyingKey; } } });
      const chain = await loadPlaceKelChain();
      const same = await coldKeyFromSeed(card);
      expect(() => mintPlaceRotation({ chain, coldSeed: card, newSignerKey: placeSignerFromSeed(new Uint8Array(32).fill(5)).key, nextColdVerifyingKey: same.verifyingKey })).toThrow();
      expect(cold).toBe(same.verifyingKey);
    });
  });
});
