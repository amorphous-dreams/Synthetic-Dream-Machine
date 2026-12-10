import { expect, test, vi } from "vitest";
import { faceGateRig, dialGate } from "./gate-dial-fixture.js";
import type { PeerId } from "@automerge/automerge-repo";
test("a dropped leaf stays disconnected across clock jumps; presenting again makes one dial", async () => {
  const rig = await faceGateRig();
  let calls = 0;
  const original = rig.adapterOptions().dialSocket!;
  const adapter = dialGate(rig.adapterOptions({ dialSocket: () => { calls++; return original(); } }));
  adapter.connect("event-leaf" as PeerId);
  const channel = await rig.nextChannel(); await channel.recv();
  vi.useFakeTimers();
  try {
    channel.close();
    await vi.advanceTimersByTimeAsync(1e9);
    expect(calls).toBe(1);
    adapter.represent(adapter.presentation);
    await vi.advanceTimersByTimeAsync(0);
    expect(calls).toBe(2);
  } finally { adapter.disconnect(); vi.useRealTimers(); }
});
