import { describe, expect, test } from "vitest";
import type { VerbContext } from "@lararium/tw5";
import { faceAsks } from "../src/face-ask.js";
import { lightAFace } from "../src/house-verbs.js";
import { workingLayerSeat } from "../src/working-layer-seat.js";

const key0 = "a".repeat(64), key1 = "b".repeat(64), place = "c".repeat(64);
const auth = { placeVerifyingKey: place, registerBags: [] } as never;
const faces = new Map([[key0, { atom: { key: key0 }, handleIndex: 0 }], [key1, { atom: { key: key1 }, handleIndex: 1 }]]);
const asks = faceAsks(auth, ((ctx: { presenter?: string }) => faces.get(ctx.presenter ?? "") ?? null) as never, lightAFace);
const context = (presenter?: string): VerbContext => ({ presenter, invocation: { action: "working-layer-seat" } } as VerbContext);

describe("working layer follows the face that asks", () => {
  test("two lit faces read their own names, layers and write slots", async () => {
    const calls: string[] = [];
    const read = workingLayerSeat(asks, {
      slug: async (face, word) => { calls.push(`name:${face.atom!.key}`); return `${word}-${face.handleIndex}`; },
      layer: async (face, slug) => { calls.push(`layer:${face.atom!.key}:${slug}`); return face.handleIndex === 0 ? { owner: null, url: key0 } : null; },
      rests: async (face, url) => { calls.push(`rests:${face.atom!.key}:${url}`); return face.atom!.key === url; },
      writeSlot: async (face, slug) => { calls.push(`slot:${face.atom!.key}:${slug}`); return face.handleIndex === 0 ? "working" : "personal"; },
    });
    expect(await read({ slug: "garden" }, context(key0))).toEqual({ ok: true, slug: "garden-0", bound: true, writeSlot: "working" });
    expect(await read({ slug: "garden" }, context(key1))).toEqual({ ok: true, slug: "garden-1", bound: false, writeSlot: "personal" });
    expect(calls).toEqual([`name:${key0}`, `layer:${key0}:garden-0`, `rests:${key0}:${key0}`, `slot:${key0}:garden-0`, `name:${key1}`, `layer:${key1}:garden-1`, `slot:${key1}:garden-1`]);
    await expect(read({ slug: "garden" }, context())).rejects.toMatchObject({ reason: "waking-floor" });
    await expect(read({ slug: "garden" }, context("d".repeat(64)))).rejects.toMatchObject({ reason: "face-not-open" });
  });
});
