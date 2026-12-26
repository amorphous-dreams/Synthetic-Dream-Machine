import { expect, test, vi } from "vitest";
import { faceGateRig, dialGate } from "./gate-dial-fixture.js";

test("a dropped leaf stays disconnected across clock jumps; presenting again makes one dial", async () => {
  const rig = await faceGateRig();
  let calls = 0;
  const original = rig.dialOptions().dialSocket!;
  const dial = dialGate(rig.dialOptions({ dialSocket: () => { calls++; return original(); } }));
  dial.connect();
  const gate = rig.answer(await rig.nextChannel());
  await expect.poll(() => dial.state.state).toBe("connected");
  gate.close();
  await expect.poll(() => dial.state.state).toBe("disconnected");
  vi.useFakeTimers();
  try {
    await vi.advanceTimersByTimeAsync(1e9);
    expect(calls).toBe(1);
  } finally { vi.useRealTimers(); }
  dial.represent(dial.presentation);
  rig.answer(await rig.nextChannel());
  await expect.poll(() => dial.state.state).toBe("connected");
  expect(calls).toBe(2);
  dial.disconnect();
});
