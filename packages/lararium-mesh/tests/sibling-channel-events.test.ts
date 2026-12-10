import { expect, test, vi } from "vitest";
import { SEEDS, founded, enrol, leafOf, memoryRelay, standLeaf } from "./fixtures/sibling-fleet.js";
test("a dropped sibling relay makes no timed dial; next connect acts once", async () => {
  const { inception } = await founded();
  const e = await enrol(SEEDS.opA, SEEDS.deviceX, inception.prefix);
  const relay = memoryRelay();
  const leaf = standLeaf(SEEDS.deviceX, e, await leafOf(SEEDS.deviceX, e, [inception]), relay);
  await leaf.adapter.whenReady();
  expect(relay.holds(leaf.self.deviceKey)).toBe(true);
  vi.useFakeTimers();
  try {
    relay.drop(leaf.self.deviceKey);
    await vi.advanceTimersByTimeAsync(1e9);
    expect(relay.holds(leaf.self.deviceKey)).toBe(false);
    leaf.adapter.connect(leaf.adapter.peerId!);
    await vi.advanceTimersByTimeAsync(0);
    expect(relay.holds(leaf.self.deviceKey)).toBe(true);
    expect(leaf.refusals.some(r => r.reason.includes("disconnected · re-dials on next use"))).toBe(true);
  } finally { vi.useRealTimers(); await leaf.repo.shutdown(); }
});
