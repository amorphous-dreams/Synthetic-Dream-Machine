import { describe, expect, test } from "vitest";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } from "@lararium/mesh/ed25519-door";
import { signSeatDutiesAsk } from "@lararium/mesh/seat-duties";
import type { VerbContext } from "@lararium/tw5";
import { faceAsks } from "../src/face-ask.js";
import { faceSeatDuties } from "../src/face-seat-duties.js";
import { lightAFace } from "../src/house-verbs.js";

const seeds = [new Uint8Array(32).fill(7), new Uint8Array(32).fill(8)];
const keys = await Promise.all(seeds.map(ed25519VerifyingKeyFromSeed));
const faces = keys.map((key, handleIndex) => ({ atom: { key }, handleIndex, personaGroupId: `group${handleIndex}`, deviceEdge: { personaRootDid: `root${handleIndex}` } }));
const auth = { placeVerifyingKey: "f".repeat(64), registerBags: [] } as never;
const asks = faceAsks(auth, ((ctx: { presenter?: string }) => faces.find((face) => face.atom.key === ctx.presenter) ?? null) as never, lightAFace);
const context = (presenter?: string): VerbContext => ({ presenter, invocation: { action: "seat-duties", requestId: "r1" } } as VerbContext);
const facts = { fleetRoot: "fleet", acts: [], rolled: [] };

describe("seat duties follow the asking face", () => {
  test("each face's signature opens its own fleet only", async () => {
    const ran: string[] = [];
    const duty = faceSeatDuties(asks, async (face) => { ran.push(face.atom!.key); return { group: face.personaGroupId }; });
    const proofs = await Promise.all(seeds.map((seed) => signSeatDutiesAsk({ requestId: "r1", facts, sign: ed25519SignerFromSeed(seed) })));
    expect(await duty({ facts, ask: proofs[0] }, context(keys[0]))).toMatchObject({ ran: true, group: "group0" });
    expect(await duty({ facts, ask: proofs[1] }, context(keys[1]))).toMatchObject({ ran: true, group: "group1" });
    await expect(duty({ facts, ask: proofs[0] }, context(keys[1]))).rejects.toThrow("proof does not hold");
    await expect(duty({ facts, ask: proofs[1] }, context(keys[0]))).rejects.toThrow("proof does not hold");
    await expect(duty({ facts, ask: proofs[0] }, context())).rejects.toMatchObject({ reason: "waking-floor" });
    expect(ran).toEqual(keys);
  });
});
