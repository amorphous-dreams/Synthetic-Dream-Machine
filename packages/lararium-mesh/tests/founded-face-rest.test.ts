/** founded-face-rest — a founded face rests in one order on every vessel, its address secret read off its card. */
import { expect, test } from "vitest";
import { hex } from "../src/crypto.js";
import { faceFromCard } from "../src/face-card.js";
import { restFoundedFace, type FoundedFace, type FoundedFacePorts } from "../src/founded-face-rest.js";

const FACE = {
  personaGroupId: "group", personaKelPrefix: "prefix", meshCabalDocIdHex: "ab", signerDid: "0xsigner", atomSeed: new Uint8Array(32).fill(3),
  founderEdge: { personaRootDid: "0xroot", deviceVerifyingKey: "0xdevice", hearthTrueName: "", boundEpoch: "0" },
} as unknown as FoundedFace;
/** A vessel's ports that write down what they keep, stopping at `falls` where one is named. */
const vessel = (falls?: string) => {
  const kept: string[] = [], held: { secret?: Uint8Array; copy?: string } = {};
  const keep = async (what: string): Promise<void> => { if (what === falls) throw new Error(`${what} fell`); kept.push(what); };
  const ports: FoundedFacePorts = {
    keepAtom: () => keep("atom"), keepAnchor: () => keep("anchor"), keepMount: () => keep("mount"),
    keepAddressSecret: async (_group, secret) => { held.secret = secret; held.copy = hex(secret); await keep("secret"); },
  };
  return { ports, kept, held };
};

test("the address secret reads as the card's private name, and this module's own copy clears after", async () => {
  const { name } = await faceFromCard(new Uint8Array(32).fill(1), 0), { ports, kept, held } = vessel();
  await restFoundedFace(FACE, name, ports);
  expect(`0x${held.copy}`).toBe(name);
  expect(held.secret!.every((byte) => byte === 0)).toBe(true);
  expect(kept).toEqual(["atom", "secret", "anchor", "mount"]);
});

test("a founding that stops at any record leaves no mount entry to light half a face from; a bundle with no name rests none", async () => {
  for (const falls of ["atom", "secret", "anchor"]) {
    const { ports, kept } = vessel(falls);
    await expect(restFoundedFace(FACE, `0x${"5a".repeat(32)}`, ports)).rejects.toThrow(`${falls} fell`);
    expect(kept).not.toContain("mount");
  }
  const { ports, kept } = vessel();
  await restFoundedFace(FACE, null, ports);
  expect(kept).toEqual(["atom", "anchor", "mount"]);
  await expect(restFoundedFace(FACE, "0x5a", ports)).rejects.toThrow("no 32 bytes");
});
