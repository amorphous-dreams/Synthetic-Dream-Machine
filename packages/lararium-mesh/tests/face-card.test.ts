import { describe, expect, it } from "vitest";
import { coldKeyCode, coldKeySeedFromCode, mintColdKey } from "../src/cold-key-card.js";
import { ed25519SignerFromSeed } from "../src/ed25519-door.js";
import { cardServesHere, faceFromCard, faceInception, type FaceCardKey } from "../src/face-card.js";
import { mintPersonaInception, mintPersonaRotation, personaRotationSigningBytes, recoverySetCommitment, verifyPersonaKelFull, type PersonaKelEvent } from "../src/persona-kel.js";
import { sealKeySetHash } from "../src/wax-stamp.js";

const commit = (key: FaceCardKey): string => sealKeySetHash([key.verifyingKey], 1);
const rotate = async (head: PersonaKelEvent, fresh: string, next: string, by: FaceCardKey) => mintPersonaRotation({
  head, freshOpKeyDid: `0x${fresh}`, nextRecoverySetHash: next, recoveryRoster: [by.verifyingKey], recoveryThreshold: 1,
  rotationSigs: [{ signer: by.verifyingKey, sig: await ed25519SignerFromSeed(by.seed)(personaRotationSigningBytes(head, `0x${fresh}`, next)) }],
});

describe("face-card — one card brings every face back", () => {
  it("a card typed back on a new device rebuilds each face, and rotates each away from a lost one, twice", async () => {
    const typed = coldKeySeedFromCode(coldKeyCode((await mintColdKey()).seed).toUpperCase());
    const names = new Set<string>(), keys = new Set<string>();
    for (const face of [0, 1, 2]) {
      const born = await faceFromCard(typed, face);
      const inception = mintPersonaInception(`0x${born.root.verifyingKey}`, commit(born.recovery));
      const chain = [inception];
      for (const generation of [1, 2]) {
        const was = await faceFromCard(typed, face, generation - 1), now = await faceFromCard(typed, face, generation);
        const turned = await rotate(chain.at(-1)!, now.root.verifyingKey, recoverySetCommitment(inception.prefix, [now.recovery.verifyingKey], 1), was.recovery);
        if (!turned.ok) throw new Error(turned.reason);
        chain.push(turned.event);
        expect(now.name).toBe(born.name);
        for (const k of [was.root, was.recovery, was.circle]) keys.add(k.verifyingKey);
      }
      expect((await verifyPersonaKelFull(chain)).ok).toBe(true);
      expect(chain.every((e) => e.prefix === inception.prefix)).toBe(true);
      names.add(born.name);
    }
    expect([names.size, keys.size]).toEqual([3, 18]);
  });

  it("a thief who holds a device's root rotates nothing", async () => {
    const face = await faceFromCard((await mintColdKey()).seed, 0), thief = await faceFromCard(face.root.seed, 0);
    const inception = mintPersonaInception(`0x${face.root.verifyingKey}`, commit(face.recovery));
    for (const by of [face.root, thief.root, thief.recovery]) {
      expect((await rotate(inception, thief.root.verifyingKey, recoverySetCommitment(inception.prefix, [thief.recovery.verifyingKey], 1), by)).ok).toBe(false);
    }
  });

  it("a card written today brings the same face back in every later build", async () => {
    const { root, recovery, circle, name } = await faceFromCard(new Uint8Array(32).fill(7), 1, 1);
    expect([root.verifyingKey, recovery.verifyingKey, circle.verifyingKey, name]).toMatchInlineSnapshot(`
      [
        "dd1f53214ba30bb5561fd69b59c1b72fbf550c246fedefe747531c46707bbd83",
        "528b1332676f41b9dcbdfc3ec110b36b4fc70657430b3a06e7d7aaf72f4d452b",
        "ebd176f9a02be827d216d4bb23e73caaaea6f8bec741c704b8d0a76a50655db5",
        "0x74b6a156db84e5072fc5c4d6965283243d622b5c845c8ebf5e7f2145aaf95924",
      ]
    `);
  });

  it("a later face takes the card that grew one standing here, at any number, and no other; with none standing, any card serves", async () => {
    const [kept, lost] = [(await mintColdKey()).seed, (await mintColdKey()).seed];
    const third = faceInception(await faceFromCard(kept, 2)).prefix, stranger = faceInception(await faceFromCard((await mintColdKey()).seed, 0)).prefix;
    expect([await cardServesHere(kept, [stranger, third]), await cardServesHere(lost, [stranger, third]), await cardServesHere(lost, [])]).toEqual([true, false, true]);
  });
});
