import { expect, test, vi } from "vitest";
import { dialFaceGate } from "../src/face-dial.js";
import { AUDIENCE, presenter, wire, world } from "./face-gate-fixture.js";
test.each([false, true])("a slow valid gate signer holds through jumps; transport withdrawal=%s releases its seat", async withdraw => {
  let signing!: () => void, release!: () => void;
  const entered = new Promise<void>(r => { signing = r; });
  const held = new Promise<void>(r => { release = r; });
  const w = await world({ gateBundle: bundle => ({ ...bundle, sign: async image => { signing(); await held; return bundle.sign(image); } }) });
  const p = await presenter(w, "slow gate signer");
  const { dial: socket, accepted } = wire();
  const reading = dialFaceGate({ pin: w.pin, tier: w.pin.tier, socket, audience: AUDIENCE, certificate: p.certificate, signer: p.signer, arm: p.arm, history: p.history });
  const accepting = accepted.then(s => w.gate.accept(s));
  await entered;
  vi.useFakeTimers();
  try {
    await vi.advanceTimersByTimeAsync(1e9);
    expect(w.gate.pending).toBe(1); expect(w.attached).toHaveLength(0);
    if (withdraw) {
      socket.close();
      expect((await reading).state).toBe("closed");
      expect((await accepting).outcome).toBe("silence");
      expect(w.gate.pending).toBe(0); expect(w.abandoned).toHaveLength(1);
      release();
    } else {
      release(); expect((await reading).state).toBe("verified");
      expect((await accepting).outcome).toBe("attached"); expect(w.attached).toHaveLength(1);
      socket.close();
    }
  } finally { release(); vi.useRealTimers(); }
});
