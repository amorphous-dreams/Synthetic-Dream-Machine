/**
 * gate-sync-server — the answering end of a vessel's gates: each session a gate opened links one home to the caller.
 *
 * Proven, each with its control (the link over a real socket between two hives stands in `gate-sync-hives`):
 *   · an opened session stands one link, and the gate's proof answers for it; a channel that ends leaves none;
 *     a session that cannot settle closes, and no link stands;
 *   · a "session" message the link does not read goes to the session listener, and one that reads as no JSON goes nowhere;
 *   · THE FLOOR PIN SET (house ruling "The admit's gate pin", carrier (a)): a SOVEREIGN session hears, once at open, one
 *     "session" message of kind hearth/floor-pins carrying the floor pins at the Nexus its gate seated it under / RED: a
 *     floor-tier session hears none; a session with no Nexus hears none; a provider that throws or yields nothing sends
 *     nothing and the session stands;
 *   · THE CLAIMS BESIDE THE SET (W14): where the vessel stands a place KEL (`floorProof`), the message body carries the floor
 *     pin claims and the KEL entries beside the pins / RED: a proof that throws or yields nothing sends the bare set.
 */
import { describe, expect, test } from "vitest";
import { HEARTH_FLOOR_PINS_SESSION_KIND } from "@lararium/mesh/hearth-floor-pins";
import { type GateBundlePin } from "@lararium/mesh/gate-bundle-door";
import { type GateSession } from "@lararium/mesh/face-gate-door";
import { type GateSessionChannel } from "@lararium/mesh/gate-session-channel";
import { type SealedMessage } from "@lararium/mesh/sealed-carriage";
import { gateSyncServer } from "../src/gate-sync-server.js";

import type { HearthFloorProof } from "@lararium/mesh/hearth-floor-pins";

/** No caller seeks here, so no home ever answers. */
const homes = (): [] => [];

function fakeChannel() {
  const inbox: Array<SealedMessage | null> = [];
  const waiters: Array<(m: SealedMessage | null) => void> = [];
  const sent: Array<{ kind: string; bytes: Uint8Array }> = [];
  let state: "open" | "closed" = "open";
  const channel = {
    get state() { return state; },
    closedBy: null,
    send(kind: string, bytes: Uint8Array) { if (state !== "open") throw new Error("closed"); sent.push({ kind, bytes }); },
    recv() { const next = inbox.shift(); if (next !== undefined) return Promise.resolve(next); return new Promise<SealedMessage | null>((r) => waiters.push(r)); },
    close() { if (state === "closed") return; state = "closed"; for (const w of waiters.splice(0)) w(null); },
  } as unknown as GateSessionChannel;
  const deliver = (m: SealedMessage | null) => { const w = waiters.shift(); if (w) w(m); else inbox.push(m); };
  return { channel, sent, deliver, end: () => deliver(null) };
}
const session = { tier: "sovereign", class: "contracted", scope: { faceKey: "aa".repeat(32), nexus: "n" } } as unknown as GateSession;
const turn = () => new Promise<void>((r) => setImmediate(r));

describe("the gate sync server", () => {
  test("an opened session stands one link its proof answers for; a channel that ends leaves none", async () => {
    const server = gateSyncServer({ homes });
    const ended = fakeChannel(), live = fakeChannel();
    server.onOpen(ended.channel, session);
    server.onOpen(live.channel, session);
    const links = server.links();
    expect(links).toHaveLength(2);
    expect(links.map((link) => server.sessionOf(link))).toEqual([session, session]);
    ended.end();
    await turn();
    expect(server.links()).toEqual([links[1]]);
    server.close();
    expect(live.channel.state).toBe("closed");
  });

  test("a session that cannot settle closes and stands no link; CONTROL: one that settles links", async () => {
    const refused = gateSyncServer({ homes, settle: async () => { throw new Error("no alias"); } });
    const stood = gateSyncServer({ homes, settle: async () => {} });
    const a = fakeChannel(), b = fakeChannel();
    refused.onOpen(a.channel, session); stood.onOpen(b.channel, session);
    await turn();
    expect([a.channel.state, refused.links().length]).toEqual(["closed", 0]);
    expect([b.channel.state, stood.links().length]).toEqual(["open", 1]);
    stood.close();
  });

  test("a session message goes to the session listener, and one that reads as no JSON goes nowhere", async () => {
    const heard: unknown[] = [];
    const server = gateSyncServer({ homes, onSession: (_link, message) => heard.push(message) });
    const c = fakeChannel();
    server.onOpen(c.channel, session);
    const said = { type: "lar:session", kind: "test/word", body: 1 };
    c.deliver({ kind: "session", bytes: new TextEncoder().encode("{not json") } as SealedMessage);
    c.deliver({ kind: "session", bytes: new TextEncoder().encode(JSON.stringify(said)) } as SealedMessage);
    await turn();
    expect(heard).toEqual([said]);
    server.close();
  });

  test("THE FLOOR PIN SET: a sovereign session hears its Nexus's floor pins once at open; a floor session, a Nexus-less one, a failing provider: none", async () => {
    const PIN = { tier: "floor", route: "/flow", nexus: "6e", signingKey: "aa".repeat(32), noiseKey: "bb".repeat(32) } as unknown as GateBundlePin;
    const asked: string[] = [];
    const server = gateSyncServer({ homes, floorPins: (nexus) => { asked.push(nexus); return nexus === "n" ? [PIN] : nexus === "throws" ? (() => { throw new Error("no door"); })() : []; } });
    const read = (c: ReturnType<typeof fakeChannel>) => c.sent.filter((m) => m.kind === "session").map((m) => JSON.parse(new TextDecoder().decode(m.bytes)));
    // CONTROL: the sovereign session at "n".
    const sov = fakeChannel();
    server.onOpen(sov.channel, session);
    await turn();
    expect(read(sov)).toEqual([{ type: "lar:session", kind: HEARTH_FLOOR_PINS_SESSION_KIND, body: { pins: [PIN] } }]);
    // A place's seat, Nexus by its standing: also sovereign, also heard.
    const standing = fakeChannel();
    server.onOpen(standing.channel, { tier: "sovereign", class: "contracted", scope: null, standing: { nym: "x", aid: "n" } } as unknown as GateSession);
    await turn();
    expect(read(standing)).toHaveLength(1);
    // RED: a floor-tier session hears none.
    const floor = fakeChannel();
    server.onOpen(floor.channel, { ...session, tier: "floor" } as unknown as GateSession);
    // RED: a session that names no Nexus hears none.
    const bare = fakeChannel();
    server.onOpen(bare.channel, { tier: "sovereign", class: "contracted", scope: null } as unknown as GateSession);
    // RED: a provider that throws, or yields an empty set, sends nothing, and the session stands.
    const thrown = fakeChannel();
    server.onOpen(thrown.channel, { ...session, scope: { faceKey: "aa".repeat(32), nexus: "throws" } } as unknown as GateSession);
    const empty = fakeChannel();
    server.onOpen(empty.channel, { ...session, scope: { faceKey: "aa".repeat(32), nexus: "elsewhere" } } as unknown as GateSession);
    await turn();
    expect(read(floor)).toEqual([]);
    expect(read(bare)).toEqual([]);
    expect(read(thrown)).toEqual([]);
    expect(read(empty)).toEqual([]);
    expect(thrown.channel.state).toBe("open");
    expect(asked).toEqual(["n", "n", "throws", "elsewhere"]);
    expect(server.links()).toHaveLength(6);
    server.close();
  });

  test("THE CLAIMS BESIDE THE SET: a proof rides beside the pins; a proof that throws or yields nothing sends the bare set", async () => {
    const PIN = { tier: "floor", route: "/flow", nexus: "6e", signingKey: "aa".repeat(32), noiseKey: "bb".repeat(32) } as unknown as GateBundlePin;
    const PROOF = { claims: [{ kind: "place-floor-pin", aid: "cc".repeat(32), seq: 1, head: "dd".repeat(32), pin: PIN, sig: "ee".repeat(64) }], kel: [] } as unknown as HearthFloorProof;
    const read = (c: ReturnType<typeof fakeChannel>) => c.sent.filter((m) => m.kind === "session").map((m) => JSON.parse(new TextDecoder().decode(m.bytes)));
    const withProof = gateSyncServer({ homes, floorPins: () => [PIN], floorProof: async () => PROOF });
    const a = fakeChannel(); withProof.onOpen(a.channel, session); await turn(); await turn();
    expect(read(a)).toEqual([{ type: "lar:session", kind: HEARTH_FLOOR_PINS_SESSION_KIND, body: { pins: [PIN], claims: PROOF.claims, kel: [] } }]);
    for (const floorProof of [async () => null, async () => { throw new Error("no place KEL"); }]) {
      const bare = gateSyncServer({ homes, floorPins: () => [PIN], floorProof });
      const c = fakeChannel(); bare.onOpen(c.channel, session); await turn(); await turn();
      expect(read(c)).toEqual([{ type: "lar:session", kind: HEARTH_FLOOR_PINS_SESSION_KIND, body: { pins: [PIN] } }]);
      expect(c.channel.state).toBe("open");
    }
    withProof.close();
  });
});
