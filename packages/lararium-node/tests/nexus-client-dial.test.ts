/**
 * nexus-client-dial — the node's dial-out mount over a live socket and a real sovereign gate.
 *
 *   (1) INERT: no sync URL, no held pin or no home to present returns null, and the gate seats nobody;
 *   (2) CONFIGURED: the same inputs complete → one home links, and `stop()` lets the link go at both ends;
 *   (3) THE RETURN: a link the far gate drops comes back by itself and fires `onReconnect`.
 *   (4) A REFUSED CALL: no admission, another's signer or another gate's pin links nobody; the same call made true links.
 *
 * Gate: lar:///ha.ka.ba/lararium/node/nexus-client-dial
 */
import { wireKey } from "@lararium/mesh/proven-wire";
import { afterEach, describe, expect, test } from "vitest";
import { hearthPinIndex } from "@lararium/mesh/admit-gate-pin";
import type { FacePresentation } from "@lararium/mesh/gate-dial";
import { AUDIENCE, presenter, rootOf, world } from "../../lararium-mesh/tests/face-gate-fixture.js";
import { heardBackend } from "./gate-dial-fixture.js";
import { standWorldNode } from "./gated-node-rig.js";
import { maybeStartNexusClientDial, type NexusClientDialInput } from "../src/nexus-client-dial.js";

const downs: (() => unknown)[] = [];
afterEach(async () => { for (const down of downs.splice(0).reverse()) await down(); });

async function stood() {
  const far = await standWorldNode();
  downs.push(() => far.close());
  const pins = hearthPinIndex();
  pins.put("hearth-far", far.pin);
  const p = await presenter(far.world, "dialing node"), near = heardBackend(), said: string[] = [];
  const input: NexusClientDialInput = {
    syncUrl: far.url, pins, hearth: "hearth-far", nexus: far.pin.nexus, aud: AUDIENCE,
    hives: { darken: async () => {} }, onLog: (line) => said.push(line),
    homes: [{ home: "face", key: wireKey(new Uint8Array(32).fill(62)), backend: near, presentation: { certificate: p.certificate, signer: p.signer, arm: p.arm, history: p.history } }],
  };
  return { far, near, said, input };
}

describe("the node's dial-out mount", () => {
  test("INERT: no sync URL, no held pin, or no home to present stands nothing and says which", async () => {
    const { far, said, input } = await stood();
    expect(maybeStartNexusClientDial({ ...input, syncUrl: null })).toBeNull();
    expect(maybeStartNexusClientDial({ ...input, pins: hearthPinIndex() })).toBeNull();
    expect(maybeStartNexusClientDial({ ...input, homes: [] })).toBeNull();
    expect(said.join("\n")).toContain("pin-absent");
    expect(said.join("\n")).toContain("presentation-absent");
    expect(far.registry.live()).toEqual([]);
  });

  test("CONFIGURED: one home links, and stop() lets the link go at both ends", async () => {
    const { far, near, input } = await stood();
    const dial = maybeStartNexusClientDial(input)!;
    downs.push(() => dial.stop());
    await expect.poll(() => [near.links.length, far.backend.links.length]).toEqual([1, 1]);
    await dial.stop();
    await expect.poll(() => [near.let, far.backend.let.length, far.gateSync.links().length]).toEqual([[far.key.id], 1, 0]);
  });

  test("THE RETURN: a link the far gate drops comes back by itself and fires onReconnect", async () => {
    const { far, near, input } = await stood();
    let returns = 0;
    const dial = maybeStartNexusClientDial({ ...input, onReconnect: () => { returns += 1; } })!;
    downs.push(() => dial.stop());
    await expect.poll(() => far.backend.links.length).toBe(1);
    expect(returns).toBe(0);
    far.registry.drop(() => true);
    await expect.poll(() => [near.links.length, returns]).toEqual([2, 1]);
  });

  test("A REFUSED CALL: no admission, another's signer or another gate's pin links nobody; CONTROL: the same call made true links", async () => {
    const { far, near, input } = await stood(), other = await world({ root: rootOf("another gate") });
    expect(other.pin.signingKey, "control: the two gates hold two keys").not.toBe(far.pin.signingKey);
    const [home] = input.homes, told = home!.presentation as FacePresentation, stranger = await presenter(far.world, "another signer"), wrongPins = hearthPinIndex();
    wrongPins.put("hearth-far", { ...other.pin, nexus: far.pin.nexus });
    const refused = (over: Partial<FacePresentation>, held = input.pins) => {
      const backend = heardBackend(), dial = maybeStartNexusClientDial({ ...input, pins: held, homes: [{ ...home!, backend, presentation: { ...told, ...over } }] })!;
      downs.push(() => dial.stop());
      return { backend, dial };
    };
    const calls = { "no admission": refused({ arm: null }), "another's signer": refused({ signer: stranger.signer }), "another gate's pin": refused({}, wrongPins) };
    // Each refused call starts first; the true one then links twice over, so the gate had the time to seat any of them.
    for (const round of [1, 2]) {
      const dial = maybeStartNexusClientDial(input)!;
      await expect.poll(() => [near.links.length, far.backend.links.length]).toEqual([round, round]);
      await dial.stop();
    }
    for (const [what, { backend, dial }] of Object.entries(calls)) expect([backend.links.length, dial.dials.dial("face")!.state.state === "connected"], what).toEqual([0, false]);
  });
});
