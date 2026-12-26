import { expect, test, vi } from "vitest";
import type { GateDialState } from "@lararium/mesh/gate-dial";
import { armDialReconnect } from "../src/nexus-client-dial.js";

test("refreshes on later connections and stops listening", async () => {
  let hear: (state: GateDialState) => void = () => {};
  const leave = vi.fn();
  const refresh = vi.fn();
  const arm = armDialReconnect({ adapter: { onState: (fn) => { hear = fn; return leave; } }, onReconnect: refresh });
  hear({ state: "connected", peer: "aa", gatePubKey: "bb" });
  hear({ state: "disconnected" });
  hear({ state: "connected", peer: "aa", gatePubKey: "bb" });
  await Promise.resolve();
  expect(refresh).toHaveBeenCalledTimes(1);
  arm.stop();
  hear({ state: "connected", peer: "aa", gatePubKey: "bb" });
  await Promise.resolve();
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(leave).toHaveBeenCalledTimes(1);
});
