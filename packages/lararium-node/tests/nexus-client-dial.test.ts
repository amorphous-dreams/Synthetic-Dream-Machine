/**
 * nexus-client-dial — the node's dial-out mount over a live socket and a real sovereign gate.
 *
 *   (1) INERT: no sync URL, no held pin or no home to present returns null, and the gate seats nobody;
 *   (2) CONFIGURED: the same inputs complete → one home links, and `stop()` lets the link go at both ends;
 *   (3) THE RETURN: a link the far gate drops comes back by itself and fires `onReconnect`.
 *
 * Gate: lar:///ha.ka.ba/lararium/node/nexus-client-dial
 */
import { afterEach, describe, expect, test } from "vitest";
import { hearthPinIndex } from "@lararium/mesh/admit-gate-pin";
import { AUDIENCE, presenter } from "../../lararium-mesh/tests/face-gate-fixture.js";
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
    homes: [{ home: "face", seed: new Uint8Array(32).fill(62), backend: near, presentation: { certificate: p.certificate, signer: p.signer, arm: p.arm, history: p.history } }],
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
});
