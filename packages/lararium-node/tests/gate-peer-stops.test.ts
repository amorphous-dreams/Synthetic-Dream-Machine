// gate-peer-stops.test — a test's gate peer told to stop before it asks stops at once. A round of askers starts its next peer while
// the test already says stop; over a gate that never opens (no face worn), that peer once waited without end and hung the hat suite.
import { expect, test } from "vitest";
import { GatePeer } from "./e2e/gate-peer.js";

test("a peer that starts asking after the stop answers none, over a gate that never opens", async () => {
  const peer = await GatePeer.stand("ws://127.0.0.1:1/ws", { nexus: "n" } as never, {} as never, "lar:///ha.ka.ba/bags/daemon");
  try {
    const stop = new AbortController();
    const early = peer.firstOf(["automerge:early"], stop.signal);   // CONTROL: one that asked before the stop hears it
    stop.abort();
    expect(await early).toBeNull();
    expect(await peer.reads("automerge:late", stop.signal)).toBe(false);
    expect(await peer.firstOf(["automerge:late"], stop.signal)).toBeNull();
    expect(peer.met).toBe(false);
  } finally { await peer.leave(); }
});
