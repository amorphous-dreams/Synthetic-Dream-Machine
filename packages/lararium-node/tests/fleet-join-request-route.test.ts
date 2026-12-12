/**
 * A JOINEE'S PARKED ROUTE SERVES THE OFFER IT NAMED. `lares fleet join request` parks the new face's route over the custody door
 * for one request (`fleet-join-request`), bound to the offer the entry reads: the same offer spends it, another offer or another
 * purpose refuses `face-route-refused` and spends it too.
 */
import { describe, expect, test } from "vitest";
import { faceRouteBindDigest, FaceRouteRefused, parkFaceRoute, withFaceRoute } from "../src/face-route.js";

const OFFER = { kind: "fleet-join-offer", personaGroup: "g-one", nonce: "ab".repeat(32) };
const OTHER = { ...OFFER, nonce: "cd".repeat(32) };
const slots = [{ t: 1, pins: [{ kind: "passphrase" as const, passphrase: "joining-face-route" }] }];

describe("fleet-join-request face route", () => {
  test("the digest binds the offer and the purpose", () => {
    const one = faceRouteBindDigest("fleet-join-request", { offer: OFFER });
    expect(faceRouteBindDigest("fleet-join-request", { offer: { ...OFFER } })).toBe(one);
    expect(faceRouteBindDigest("fleet-join-request", { offer: OTHER })).not.toBe(one);
    expect(faceRouteBindDigest("persona-new", { offer: OFFER })).not.toBe(one);
  });

  test("a route parked for one offer runs that request, once", async () => {
    const ref = parkFaceRoute(slots, "fleet-join-request", faceRouteBindDigest("fleet-join-request", { offer: OFFER }));
    expect(await withFaceRoute(ref, "fleet-join-request", faceRouteBindDigest("fleet-join-request", { offer: OFFER }), async () => "ran")).toBe("ran");
    await expect(withFaceRoute(ref, "fleet-join-request", faceRouteBindDigest("fleet-join-request", { offer: OFFER }), async () => "again")).rejects.toBeInstanceOf(FaceRouteRefused);
  });

  test("another offer, or another purpose, refuses and spends the ref", async () => {
    const ref = parkFaceRoute(slots, "fleet-join-request", faceRouteBindDigest("fleet-join-request", { offer: OFFER }));
    await expect(withFaceRoute(ref, "fleet-join-request", faceRouteBindDigest("fleet-join-request", { offer: OTHER }), async () => "ran")).rejects.toBeInstanceOf(FaceRouteRefused);
    const ref2 = parkFaceRoute(slots, "fleet-join-request", faceRouteBindDigest("fleet-join-request", { offer: OFFER }));
    await expect(withFaceRoute(ref2, "persona-new", faceRouteBindDigest("fleet-join-request", { offer: OFFER }), async () => "ran")).rejects.toBeInstanceOf(FaceRouteRefused);
  });
});
