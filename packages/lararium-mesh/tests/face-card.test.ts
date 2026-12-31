import { describe, expect, it } from "vitest";
import { coldKeyCode, coldKeySeedFromCode, mintColdKey } from "../src/cold-key-card.js";
import { ed25519SignerFromSeed } from "../src/ed25519-door.js";
import { cardServesHere, FACE_PLACES, faceForFounding, faceFromCard, faceInception, faceWords, placeOfName, type FaceCardKey } from "../src/face-card.js";
import { didFromVerifyingKey } from "../src/lar-did.js";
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
    const at = async (seed: Uint8Array, place: number) => { const face = await faceFromCard(seed, place); return { signerDid: didFromVerifyingKey(face.root.verifyingKey), personaKelPrefix: faceInception(face).prefix }; };
    const third = await at(kept, 2), stranger = await at((await mintColdKey()).seed, 0);
    expect(await cardServesHere(kept, [{ ...third, signerDid: stranger.signerDid }]), "a face whose key turned").toBe(true);
    expect([await cardServesHere(kept, [stranger, third]), await cardServesHere(lost, [stranger, third]), await cardServesHere(lost, [])]).toEqual([true, false, true]);
  });

  it("RED: a person with nothing but the paper brings a later face back by the name they first gave it, on a device that never met it", async () => {
    const { seed } = await mintColdKey(), at = async (place: number) => ({ personaKelPrefix: faceInception(await faceFromCard(seed, place)).prefix }), first = await at(0);
    const made = await faceForFounding(seed, { index: 3, name: "garden" }, [first, await at(placeOfName("work"))]);
    const back = await faceForFounding(seed, { index: 1, name: " garden " }, [first]);
    expect([back.root.verifyingKey, back.name]).toEqual([made.root.verifyingKey, made.name]);
    const other = await faceForFounding(seed, { index: 1, name: "work" }, [first]);
    expect(other.root.verifyingKey, "two devices that give two names grow two faces").not.toBe(made.root.verifyingKey);
    expect((await faceForFounding(seed, { index: 1, name: "garden", root: other.root.verifyingKey }, [first])).name, "a stopped founding grows its own again").toBe(other.name);
    expect((await faceForFounding(seed, { index: 0, name: "garden" }, [])).root.verifyingKey, "a card's first face takes place 0 under any name").toBe((await faceFromCard(seed, 0)).root.verifyingKey);
    await expect(faceForFounding(seed, { index: 1 }, [first])).rejects.toThrow(/face-needs-its-name/);
  });

  it("two names that meet at one place grow two faces: the later one takes its next place", async () => {
    const seed = new Uint8Array(32).fill(9), here = { personaKelPrefix: faceInception(await faceFromCard(seed, placeOfName("owl"))).prefix };
    expect((await faceForFounding(seed, { index: 2, name: "owl" }, [here])).name).toBe((await faceFromCard(seed, placeOfName("owl", 1))).name);
    const places = Array.from({ length: 500 }, (_, n) => placeOfName(`face-${n}`));
    expect([Math.min(...places) > 0, Math.max(...places) < FACE_PLACES, new Set(places).size > 400]).toEqual([true, true, true]);
  });
});

it("a face's three words follow its card and its name alone, and another name, another card or a place already taken reads other words", async () => {
  const seed = new Uint8Array(32).fill(9), of = async (name: string, from = seed, here: { personaKelPrefix: string }[] = []) => faceWords(await faceForFounding(from, { index: 1, name }, here));
  const words = await of("garden");
  expect(words).toMatch(/^[a-z]+-[a-z]+-[a-z]+$/);
  expect(await of("garden")).toBe(words);
  const taken = [{ personaKelPrefix: faceInception(await faceForFounding(seed, { index: 1, name: "garden" }, [])).prefix }];
  expect(new Set([words, await of("gardn"), await of("garden", new Uint8Array(32).fill(8)), await of("garden", seed, taken)]).size).toBe(4);
});
