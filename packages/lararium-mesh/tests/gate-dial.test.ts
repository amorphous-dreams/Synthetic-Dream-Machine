/**
 * gate-dial and gate-link: one vessel calls another's real gate (`makeFaceGate`, in this process), and both ends link over the
 * channel the gate leaves behind.
 */
import { describe, expect, it } from "vitest";
import { hearthPinIndex } from "../src/admit-gate-pin.js";
import type { GateDial, GateDialState } from "../src/gate-dial.js";
import { dialGate, faceGateRig, type FaceGateRig } from "./gate-dial-fixture.js";
import { wireKey } from "../src/proven-wire.js";
import { presenter } from "./face-gate-fixture.js";

const words = (text: string): Uint8Array => new TextEncoder().encode(text);
/** Settles at the first state `name` from here on. */
const turns = (dial: GateDial, name: GateDialState["state"]): Promise<GateDialState> =>
  new Promise((resolve) => { const off = dial.onState((state) => { if (state.state === name) { off(); resolve(state); } }); });

async function crossed(rig: FaceGateRig, dial = dialGate(rig.dialOptions())) {
  const connected = turns(dial, "connected"), sessions: unknown[] = [];
  dial.connect();
  const channel = await rig.nextChannel();
  let up = (): void => {};
  const stood = new Promise<void>((resolve) => { up = resolve; });
  const gate = rig.answer(channel, { stood: () => { up(); }, onSession: (msg) => { sessions.push(msg); } });
  await Promise.all([connected, stood]);
  return { dial, channel, gate, sessions };
}

describe("a dial over a real gate", () => {
  it("links both ends under the vessel keys they proved, and carries words both ways", async () => {
    const rig = await faceGateRig(), { dial, gate } = await crossed(rig);
    expect(dial.state).toEqual({ state: "connected", peer: rig.gateKey.id, gatePubKey: rig.w.pin.signingKey.toLowerCase() });
    expect(dial.session?.handshakeHash).toMatch(/^[0-9a-f]{64}$/);
    expect(gate.peer).toBe(rig.callerKey.id);
    rig.callerBackend.links[0]!.send(words("from the caller"));
    rig.gateBackend.links[0]!.send(words("w".repeat(200_000)));
    await expect.poll(() => [rig.gateBackend.heard.length, rig.callerBackend.heard.length]).toEqual([1, 1]);
    expect(rig.gateBackend.heard).toEqual(["from the caller"]);
    expect(rig.callerBackend.heard[0]).toHaveLength(200_000);
    dial.disconnect();
  });

  it("carries session messages beside the wire, each to its own hearer, and never the key it said", async () => {
    const rig = await faceGateRig(), { dial, gate, sessions } = await crossed(rig), heard: string[] = [];
    dial.onSession((msg) => { heard.push(msg.kind); });
    expect(gate.say("hosting/mint", { n: 1 })).toBe(true);
    expect(dial.sendSession("walk/ask", { q: 1 })).toBe(true);
    await expect.poll(() => [heard, sessions]).toEqual([["hosting/mint"], [{ type: "lar:session", kind: "walk/ask", body: { q: 1 } }]]);
    expect([...rig.callerBackend.heard, ...rig.gateBackend.heard]).toEqual([]);
    dial.disconnect();
  });

  it("a far end that names a key it cannot prove, or no usable key, gets no link, and the call ends", async () => {
    const other = wireKey(new Uint8Array(32).fill(63)).id;
    for (const said of [other, "ab".repeat(32), "short"]) {
      const rig = await faceGateRig(), dial = dialGate(rig.dialOptions()), down = turns(dial, "disconnected");
      dial.connect();
      rig.answer(await rig.nextChannel(), { homes: () => [{ key: { id: said, pair: rig.gateKey.pair }, backend: rig.gateBackend }], fault: () => {} });
      await down;
      expect([rig.callerBackend.links, rig.gateBackend.links], said.slice(0, 8)).toEqual([[], []]);
    }
  });

  it("disconnect lets the link go at both ends, and the dial stays down until its next connect", async () => {
    const rig = await faceGateRig(), { dial, channel, gate } = await crossed(rig), down = turns(dial, "disconnected");
    dial.disconnect();
    await Promise.all([gate.ended, down]);
    expect(channel.closedBy).toBe("peer-close");
    expect([rig.callerBackend.let, rig.gateBackend.let]).toEqual([[rig.gateKey.id], [rig.callerKey.id]]);
    expect([dial.session, dial.sendSession("k", 1)]).toEqual([null, false]);
    dial.represent(dial.presentation);
    expect(dial.state.state).toBe("disconnected");
    await crossed(rig, dial);
    dial.disconnect();
  });

  it("wake leaves a linked dial alone, cuts it where the wire changed, and moves no stopped dial", async () => {
    const rig = await faceGateRig(), { dial } = await crossed(rig);
    dial.wake();
    expect([dial.state.state, rig.sockets.length]).toEqual(["connected", 1]);
    const up = turns(dial, "connected");
    dial.wake({ relink: true });
    rig.answer(await rig.nextChannel());
    await up;
    expect(rig.sockets).toHaveLength(2);
    await dial.disconnect();
    dial.wake();
    expect([dial.state.state, rig.sockets.length]).toEqual(["disconnected", 2]);
  });
});

describe("a dial that stays down", () => {
  it("dials nothing for a pin the index does not hold, and names an index that cannot read", async () => {
    const rig = await faceGateRig();
    for (const [pins, reason] of [[hearthPinIndex(), "pin-absent"], [{ get: () => { throw new Error("torn"); } }, "pin-unreadable"]] as const) {
      const dial = dialGate(rig.dialOptions({ pins })), refused = turns(dial, "refused");
      dial.connect();
      expect(await refused).toEqual({ state: "refused", reason });
      expect(dial.anergized).toBe(reason);
      const again = turns(dial, "refused");
      dial.connect();
      expect(await again).toEqual({ state: "refused", reason });
    }
    expect(rig.sockets).toHaveLength(0);
  });

  it("a refusal on this side anergizes by name, and a new presentation crosses", async () => {
    const rig = await faceGateRig(), other = await presenter(rig.w, "another face");
    const good = { certificate: rig.p.certificate, signer: rig.p.signer, arm: rig.p.arm, history: rig.p.history };
    const dial = dialGate(rig.dialOptions({ presentation: { ...good, signer: other.signer } })), refused = turns(dial, "refused");
    dial.connect();
    expect(await refused).toEqual({ state: "refused", reason: "refused:signer-other-chain" });
    expect(rig.opened).toHaveLength(0);
    const up = turns(dial, "connected");
    dial.represent(good);
    rig.answer(await rig.nextChannel());
    await up;
    dial.disconnect();
  });

  it("an edge that comes mid-call makes one more call, under the newest presentation", async () => {
    const rig = await faceGateRig(), dial = dialGate(rig.dialOptions()), up = turns(dial, "connected");
    dial.connect();
    dial.represent(dial.presentation); dial.represent(dial.presentation);
    rig.answer(await rig.nextChannel());
    await up;
    expect(rig.sockets).toHaveLength(2);
    dial.disconnect();
  });

  it("silence reads disconnected, and a hearer that throws moves nothing", async () => {
    const rig = await faceGateRig(), faults: string[] = [];
    const silent = { send: () => {}, recv: async () => null, close: () => {}, closed: Promise.resolve() } as never;
    const dial = dialGate(rig.dialOptions({ dialSocket: () => silent, fault: (where) => { faults.push(where); } }));
    dial.onState(() => { throw new Error("a hearer broke"); });
    const down = turns(dial, "disconnected");
    dial.connect();
    await down;
    expect(faults.length).toBeGreaterThan(0);
    await dial.disconnect();
  });
});
