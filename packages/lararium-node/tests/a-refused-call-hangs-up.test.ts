/**
 * A CALL REFUSED BEFORE A FACE LIT CALLS AGAIN ONCE THE RECORDS READ. Two devices of one face restart together; the gate stands before its
 * face lights, so the other device's call meets records that cannot answer it, and falls silent. The line stays up on purpose, so a
 * stranger learns nothing by it. Its caller waits on that line, and the gate cuts it when the records read again.
 *
 * Here a real caller (`gate-dial`) meets a real gate over a real socket; the records arrive late by the test's own hand.
 */
import { createServer, type Server } from "node:http";
import { afterEach, describe, expect, test } from "vitest";
import { type GateOutcome } from "@lararium/mesh/face-gate-door";
import { faceGateServer, type FaceGateServer, type StandableGate } from "../src/face-gate-server.js";
import { nodeDialSocket } from "../src/node-dial-socket.js";
import { dialGate, faceGateRig } from "../../lararium-mesh/tests/gate-dial-fixture.js";

const ends: Array<() => Promise<void> | void> = [];
afterEach(async () => { for (const end of ends.splice(0).reverse()) await end(); });

/** One gate whose records wait for the test, and one caller at it. `judged` holds a refusal back until the test lets it fall. */
async function stand(judged: (outcome: GateOutcome) => Promise<void> = async () => {}) {
  const rig = await faceGateRig();
  const world = rig.w as unknown as { held: unknown };
  const records = world.held;
  world.held = null;
  const outcomes: string[] = [], waiting: Array<{ readonly count: number; readonly go: () => void }> = [];
  const heard = (): void => { for (const one of waiting.splice(0)) { if (outcomes.length >= one.count) one.go(); else waiting.push(one); } };
  const gate: StandableGate = {
    preflight: (message1) => rig.gate.preflight(message1), get pending() { return rig.gate.pending; },
    accept: async (socket) => { const outcome = await rig.gate.accept(socket); await judged(outcome); return outcome; },
  };
  const server: FaceGateServer = faceGateServer({ onOutcome: (_path, outcome) => {
    outcomes.push(outcome.outcome === "silence" ? `silence:${outcome.reason}` : outcome.outcome);
    if (outcome.outcome === "attached") void rig.nextChannel().then((channel) => rig.answer(channel));
    heard();
  } });
  server.stand({ gate, pin: rig.w.pin });
  const http: Server = createServer();
  http.on("upgrade", (req, socket, head) => { if (!server.handleUpgrade(req, socket as never, head)) socket.destroy(); });
  await new Promise<void>((resolve) => http.listen(0, "127.0.0.1", resolve));
  const at = http.address();
  if (at === null || typeof at === "string") throw new Error("the rig took no port");
  const url = `ws://127.0.0.1:${at.port}/ws`;
  const calls: number[] = [];
  const dial = dialGate(rig.dialOptions({ url, dialSocket: () => { calls.push(calls.length); return nodeDialSocket(url); }, pause: async () => {} }));
  ends.push(async () => { await dial.disconnect(); server.close(); await new Promise<void>((resolve) => http.close(() => resolve())); });
  const connected = new Promise<void>((resolve) => { dial.onState((state) => { if (state.state === "connected") resolve(); }); });
  void dial.connect();
  return { server, outcomes, calls, connected, light: () => { world.held = records; }, reached: (count: number) => new Promise<void>((go) => { waiting.push({ count, go }); heard(); }) };
}

describe("a call the gate refused before its records read", () => {
  test("HU1 RED: the records read again cut the silent line, and the caller connects under them by itself", async () => {
    const at = await stand();
    await at.reached(1);
    expect(at.outcomes).toEqual(["silence:admit-refused"]);
    at.light();
    at.server.recordsMoved();
    await at.connected;
    expect(at.outcomes).toEqual(["silence:admit-refused", "attached"]);
  });

  test("HU2 RED: a call judged by the older records that falls silent just after the read calls again too", async () => {
    let refused!: () => void, letFall!: () => void;
    const standsRefused = new Promise<void>((resolve) => { refused = resolve; }), mayFall = new Promise<void>((resolve) => { letFall = resolve; });
    const at = await stand(async (outcome) => { if (outcome.outcome === "silence") { refused(); await mayFall; } });
    await standsRefused;
    at.light();
    at.server.recordsMoved();
    letFall();
    await at.connected;
    expect(at.outcomes).toEqual(["silence:admit-refused", "attached"]);
  });

  test("HU3 CONTROL: a line refused under the newest records rests, and each later read hangs it up once", async () => {
    const at = await stand();
    await at.reached(1);
    expect(at.calls).toHaveLength(1);
    at.server.recordsMoved();
    await at.reached(2);
    expect(at.calls).toHaveLength(2);
    expect(at.outcomes).toEqual(["silence:admit-refused", "silence:admit-refused"]);
  });
});
