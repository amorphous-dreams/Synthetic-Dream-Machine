import { placeSignerFromSeed } from "@lararium/mesh/place-signer";
/**
 * flow-floor-resweep — the flow face's floor gates follow the Nexuses this vessel stands in, at every refold, as the
 * sync gates do (`mountFlowReadFace`'s `gates.onMoved`).
 *
 * A carry-take on a running herm lands a carrier seal the gate sweep then reads: the floor gate for that Nexus must
 * stand without a restart, and an uncarry must stand it down. The face once called its gates once, at mount.
 *
 * Proven:
 *   · RED: a Nexus read after the mount stands its floor gate once the gate source says it moved, on its own knock /
 *     CONTROL: the gate already standing stays the same gate;
 *   · RED: a Nexus no longer read stands its gate down, and its knock is claimed no more;
 *   · RED: a reader the gate met with silence stops waiting at the next move / CONTROL: until then its read stays open;
 *   · a dispose stops following: a move after it stands nothing;
 *   · the vessel's floor gate source tells the face, from the membership refold.
 */
import { afterEach, describe, expect, test } from "vitest";
import { createServer, type IncomingMessage, type Server } from "node:http";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Duplex } from "node:stream";
import { FLOW_SOCKET_ROUTE } from "@lararium/mesh/flow-read-client";
import { type GateSessionTable } from "@lararium/mesh/face-gate-door";
import { type MeshPalaceDoc } from "@lararium/mesh/mesh-palace";
import { mountFlowMapReadFace, type FlowFloorFace, type FlowReadGate } from "../src/flow-read-face.js";
import { gatePath } from "../src/face-gate-server.js";
import type { HttpFaceDispatcher } from "../src/http-face-dispatcher.js";
import { presenter, world, type World } from "../../lararium-mesh/tests/face-gate-fixture.js";
import { pullFloor } from "./flow-floor-rig.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const SEED = new Uint8Array(32).fill(7);
const SRC = readFileSync(new URL("../src/open-node-vessel.ts", import.meta.url), "utf8");

const opened: Array<{ server: Server; face: FlowFloorFace | null; dir: string }> = [];
afterEach(async () => {
  for (const o of opened.splice(0)) {
    o.face?.dispose();
    await new Promise<void>((r) => o.server.close(() => r()));
    rmSync(o.dir, { recursive: true, force: true });
  }
});

/** A dispatcher that records what is registered on it, as the vessel's own does. */
function recordingDispatcher(): HttpFaceDispatcher & { readonly paths: Set<string> } {
  const paths = new Set<string>();
  return {
    paths,
    registerUpgrade(entry: { name: string; path: string; handle: (req: IncomingMessage, socket: Duplex, head: Buffer) => void }) {
      paths.add(entry.path);
      return () => { paths.delete(entry.path); };
    },
  } as unknown as HttpFaceDispatcher & { readonly paths: Set<string> };
}

/** Stand the face over a gate source whose Nexus list a suite moves; `moved()` tells the face as the vessel does. */
async function stand(initial: readonly string[], bare?: { readonly onSilence: () => void }) {
  const server = createServer();
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const dir = mkdtempSync(join(tmpdir(), "flow-resweep-"));
  const repo = openRepo({ backend: new MemoryBackend() });
  const handle = await repo.create<MeshPalaceDoc>({ tiddlers: {} });
  const entry: { server: Server; face: FlowFloorFace | null; dir: string } = { server, face: null, dir };
  opened.push(entry);
  let nexuses = [...initial];
  const worlds = new Map<string, World>();
  const listeners = new Set<() => void>();
  const gates = Object.assign(async (sessions: GateSessionTable): Promise<readonly FlowReadGate[]> => {
    const out: FlowReadGate[] = [];
    for (const nexus of nexuses) {
      const w = await world({ nexus, tier: "floor", route: FLOW_SOCKET_ROUTE, sessions });
      worlds.set(nexus, w);
      if (bare) {
        const accept = w.gate.accept.bind(w.gate);
        out.push({ pin: w.pin, gate: Object.assign(Object.create(w.gate) as typeof w.gate, { accept: async (socket: Parameters<typeof accept>[0]) => {
          const outcome = await accept(socket);
          if (outcome.outcome === "silence") bare.onSilence();
          return outcome;
        } }) });
        continue;
      }
      out.push({ gate: w.gate, pin: w.pin });
    }
    return out;
  }, { onMoved: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; } });
  const dispatcher = recordingDispatcher();
  const face = await mountFlowMapReadFace({ httpServer: server, meshPalaceHandle: handle, signer: placeSignerFromSeed(SEED), storageDir: dir, gates, ...(bare ? {} : { dispatcher }) });
  entry.face = face;
  return {
    face, dispatcher, worlds, listeners, url: `http://127.0.0.1:${(server.address() as { port: number }).port}`,
    async move(next: readonly string[]) {
      nexuses = [...next];
      for (const l of [...listeners]) l();
      // The face sweeps on its own turn; wait until its paths settle.
      for (let i = 0; i < 100; i++) await new Promise((r) => setTimeout(r, 10));
    },
  };
}

describe("the flow face's floor gates follow the refold", () => {
  test("RED: a Nexus read after the mount stands its gate; RED: one no longer read stands down; CONTROL: a standing gate stays", async () => {
    const r = await stand(["nexus-a.synthetic"]);
    const a = gatePath(r.worlds.get("nexus-a.synthetic")!.pin);
    expect(r.face.paths()).toEqual([a]);

    await r.move(["nexus-a.synthetic", "nexus-b.synthetic"]);
    const b = gatePath(r.worlds.get("nexus-b.synthetic")!.pin);
    expect([...r.face.paths()].sort()).toEqual([a, b].sort());                         // RED: B stands
    expect(r.dispatcher.paths.has(b)).toBe(true);
    expect(r.dispatcher.paths.has(a)).toBe(true);                                        // CONTROL: A stays

    await r.move(["nexus-b.synthetic"]);
    expect(r.face.paths()).toEqual([b]);                                                 // RED: A stands down
    expect(r.dispatcher.paths.has(a)).toBe(false);
  });

  test("RED: a reader met with silence stops waiting once the gates hear a move; CONTROL: until then its read stays open", async () => {
    let silent!: () => void;
    const fellSilent = new Promise<void>((resolve) => { silent = resolve; });
    const r = await stand(["nexus-a.synthetic"], { onSilence: () => silent() });
    const w = r.worlds.get("nexus-a.synthetic")!;
    // A private Nexus answers a reader that shows no arm with silence, and holds its line.
    const ended: string[] = [];
    const read = pullFloor(r.url, w, await presenter(w, "a reader"), { arm: null, publisherSeed: SEED }).then((got) => { ended.push(got.ok ? "ok" : got.reason ?? "no reason"); });
    await fellSilent;
    for (let i = 0; i < 50; i++) await new Promise((next) => setImmediate(next));
    expect(ended).toEqual([]);                                                           // CONTROL: it waits
    for (const listener of r.listeners) listener();
    await read;                                                                          // RED: without the cut this never ends
    expect(ended).toEqual(["dial failed: the gate said nothing"]);
  });

  test("a dispose stops following: a move after it stands nothing", async () => {
    const r = await stand(["nexus-a.synthetic"]);
    expect(r.listeners.size).toBe(1);
    r.face.dispose();
    expect(r.listeners.size).toBe(0);
    await r.move(["nexus-a.synthetic", "nexus-b.synthetic"]);
    expect(r.face.paths()).toEqual([]);
  });

  test("the vessel's floor gate source tells the face from the membership refold", () => {
    expect(SRC).toMatch(/floorGatesMoved\(\)/);
    expect(SRC).toMatch(/onMoved:/);
  });
});
