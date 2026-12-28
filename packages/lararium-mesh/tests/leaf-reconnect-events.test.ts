/** A FALLEN LINK CALLS AGAIN BY ITSELF. The pause port stands in for the clock, so no test here waits on time. */
import { describe, expect, it } from "vitest";
import { REDIAL_PACE, type GateDial, type GateDialState } from "../src/gate-dial.js";
import { faceGateRig, dialGate, type FaceGateRig } from "./gate-dial-fixture.js";
import { presenter } from "./face-gate-fixture.js";

const turns = (dial: GateDial, name: GateDialState["state"]): Promise<GateDialState> =>
  new Promise((resolve) => { const off = dial.onState((state) => { if (state.state === name) { off(); resolve(state); } }); });

/** Every pause the dial asked for, held until the test lets it go. */
function heldPauses() {
  const asked: Array<{ ms: number; signal: AbortSignal; go: () => void }> = [];
  return { asked, pause: (ms: number, signal: AbortSignal) => new Promise<void>((go) => { asked.push({ ms, signal, go }); }) };
}

/** A far end that carries nothing. */
const silent = () => ({ send: () => {}, recv: async () => null, close: () => {}, closed: Promise.resolve() }) as never;

/** A dial linked over the rig's real gate, with a wire the test can take down. */
async function linked(rig: FaceGateRig) {
  const pauses = heldPauses(), wire = { down: false, calls: 0 };
  const real = rig.dialOptions().dialSocket!;
  const dial = dialGate(rig.dialOptions({ pause: pauses.pause, dialSocket: () => { wire.calls++; return wire.down ? silent() : real(); } }));
  const up = turns(dial, "connected");
  dial.connect();
  const gate = rig.answer(await rig.nextChannel());
  await up;
  return { dial, gate, pauses, wire };
}

describe("a fallen link", () => {
  it("comes back, and a change made while it lay cut crosses", async () => {
    const rig = await faceGateRig(), { dial, gate, pauses, wire } = await linked(rig);
    wire.down = true;
    gate.close();
    await expect.poll(() => pauses.asked.length).toBe(1);
    expect(wire.calls).toBe(2);
    // The change waits where the vessel holds it, and goes over the next link that stands.
    const held = "made while cut";
    wire.down = false;
    const up = turns(dial, "connected");
    pauses.asked[0]!.go();
    rig.answer(await rig.nextChannel());
    await up;
    await expect.poll(() => rig.callerBackend.links.length).toBe(2);
    rig.callerBackend.links[1]!.send(new TextEncoder().encode(held));
    await expect.poll(() => rig.gateBackend.heard).toEqual([held]);
    await dial.disconnect();
  });

  it("a first call that meets silence calls again until the far end stands: a device may wake before its peer", async () => {
    const rig = await faceGateRig(), pauses = heldPauses(), wire = { down: true };
    const real = rig.dialOptions().dialSocket!;
    const dial = dialGate(rig.dialOptions({ pause: pauses.pause, dialSocket: () => wire.down ? silent() : real() }));
    dial.connect();
    await expect.poll(() => pauses.asked.length).toBe(1);
    pauses.asked[0]!.go();
    await expect.poll(() => pauses.asked.length).toBe(2);
    wire.down = false;
    const up = turns(dial, "connected");
    pauses.asked[1]!.go();
    rig.answer(await rig.nextChannel());
    await up;
    await dial.disconnect();
  });

  it("paces each silent try with a growing pause under one cap", async () => {
    const rig = await faceGateRig(), { dial, gate, pauses, wire } = await linked(rig);
    wire.down = true;
    gate.close();
    for (let i = 0; i < 9; i++) {
      await expect.poll(() => pauses.asked.length).toBe(i + 1);
      const ceiling = Math.min(REDIAL_PACE.capMs, REDIAL_PACE.firstMs * 2 ** i);
      expect(pauses.asked[i]!.ms).toBeGreaterThanOrEqual(ceiling / 2);
      expect(pauses.asked[i]!.ms).toBeLessThanOrEqual(ceiling);
      pauses.asked[i]!.go();
    }
    await dial.disconnect();
  });

  it("an edge during a pause calls at once", async () => {
    const rig = await faceGateRig(), { dial, gate, pauses, wire } = await linked(rig);
    wire.down = true;
    gate.close();
    await expect.poll(() => pauses.asked.length).toBe(1);
    wire.down = false;
    const up = turns(dial, "connected");
    dial.wake();
    expect([wire.calls, pauses.asked[0]!.signal.aborted]).toEqual([3, true]);
    rig.answer(await rig.nextChannel());
    await up;
    pauses.asked[0]!.go();
    await Promise.resolve();
    expect(wire.calls).toBe(3);
    await dial.disconnect();
  });

  it("a refused verdict stays quiet until an edge", async () => {
    const rig = await faceGateRig(), { dial, gate, pauses, wire } = await linked(rig), other = await presenter(rig.w, "another face");
    const good = dial.presentation;
    wire.down = true;
    gate.close();
    await expect.poll(() => pauses.asked.length).toBe(1);
    wire.down = false;
    const refused = turns(dial, "refused");
    dial.represent({ certificate: rig.p.certificate, signer: other.signer, arm: rig.p.arm, history: rig.p.history });
    await refused;
    expect([wire.calls, pauses.asked.length]).toEqual([3, 1]);
    pauses.asked[0]!.go();
    await Promise.resolve();
    expect([wire.calls, dial.state.state]).toEqual([3, "refused"]);
    const up = turns(dial, "connected");
    dial.represent(good);
    rig.answer(await rig.nextChannel());
    await up;
    await dial.disconnect();
  });

  it("disconnect during a pause makes no further call", async () => {
    const rig = await faceGateRig(), { dial, gate, pauses, wire } = await linked(rig);
    wire.down = true;
    gate.close();
    await expect.poll(() => pauses.asked.length).toBe(1);
    await dial.disconnect();
    expect(pauses.asked[0]!.signal.aborted).toBe(true);
    pauses.asked[0]!.go();
    await Promise.resolve();
    dial.wake();
    dial.represent(dial.presentation);
    expect([wire.calls, pauses.asked.length, dial.state.state]).toEqual([2, 1, "disconnected"]);
  });
});
