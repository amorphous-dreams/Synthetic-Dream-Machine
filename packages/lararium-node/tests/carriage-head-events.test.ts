import { expect, test } from "vitest";
import { createServer } from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { carriageCap, CARRIAGE_CAP, type CarriageComponent } from "@lararium/mesh/carriage-caps";
import { gateNativeCarriagePull } from "@lararium/mesh/carriage-pull";
import { composeVessel } from "@lararium/mesh/cap-compose";
import { exportFlowSnapshot } from "@lararium/mesh/flow-substrate";
import { placeSignerFromSeed } from "@lararium/mesh/place-signer";
import type { MeshPalaceDoc } from "@lararium/mesh/mesh-palace";
import { mountFlowReadFace } from "../src/flow-read-face.js";
import { floorGates, presenter, AUDIENCE, dialer } from "./flow-floor-rig.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
test("a remote-only public head reaches a connected leaf without any local write or pull timer", async () => {
  const repo = openRepo({ backend: new MemoryBackend() });
  const source = await repo.create<MeshPalaceDoc>({ tiddlers: {} });
  const leaf = await repo.create<MeshPalaceDoc>({ tiddlers: {} });
  const server = createServer();
  const dir = mkdtempSync(join(tmpdir(), "carriage-heads-"));
  await new Promise<void>(r => server.listen(0, "127.0.0.1", r));
  const endpoint = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const signer = placeSignerFromSeed(new Uint8Array(32).fill(7));
  const rig = floorGates(["nexus-a.synthetic"], { posture: "open" });
  const face = await mountFlowReadFace({ httpServer: server, floorHandle: source, signer, storageDir: dir, gates: rig.gates, exportSnapshot: d => exportFlowSnapshot(d as never) });
  const w = rig.worlds[0]!;
  const p = await presenter(w, "reader");
  const pull = gateNativeCarriagePull<MeshPalaceDoc>({
    pins: { get: () => w.pin }, nexuses: () => [w.nexus], audience: AUDIENCE,  dialSocket: dialer,
    presentationFor: async () => ({ certificate: p.certificate, signer: p.signer, arm: null, history: p.history }),
  });
  const vessel = await composeVessel([
    { id: CARRIAGE_CAP.meshpalace, build: () => ({ handle: leaf }) },
    carriageCap({ peers: [{ endpoint, gatePubKey: signer.key }], pullFlow: pull }),
  ]);
  try {
    await vessel.get<CarriageComponent>(CARRIAGE_CAP.carriage)!.pullOnce();
    const arrived = new Promise<void>(resolve => {
      const see = () => { if (leaf.doc()?.tiddlers.remote) { leaf.off("change", see); resolve(); } };
      leaf.on("change", see); see();
    });
    await source.change(d => { d.tiddlers.remote = { tiddler: { title: "remote", text: "arrived" } } as never; });
    await arrived;
    expect(leaf.doc()!.tiddlers.remote).toBeDefined();
  } finally {
    await vessel.dispose(); face.dispose(); await repo.shutdown();
    await new Promise<void>(r => server.close(() => r())); rmSync(dir, { recursive: true, force: true });
  }
});

test("a pin filed after boot wakes the carriage on the membership event, with no pull timer", async () => {
  const repo = openRepo({ backend: new MemoryBackend() });
  const source = await repo.create<MeshPalaceDoc>({ tiddlers: { alpha: { tiddler: { title: "alpha", text: "dial" } } } as never });
  const leaf = await repo.create<MeshPalaceDoc>({ tiddlers: {} });
  const server = createServer();
  const dir = mkdtempSync(join(tmpdir(), "carriage-moved-"));
  await new Promise<void>(r => server.listen(0, "127.0.0.1", r));
  const endpoint = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const signer = placeSignerFromSeed(new Uint8Array(32).fill(9));
  const rig = floorGates(["nexus-a.synthetic"], { posture: "open" });
  const face = await mountFlowReadFace({ httpServer: server, floorHandle: source, signer, storageDir: dir, gates: rig.gates, exportSnapshot: d => exportFlowSnapshot(d as never) });
  const w = rig.worlds[0]!;
  const p = await presenter(w, "reader");
  // The carry lands after the carriage first breathes: no pin stands at boot, and the membership refold files it.
  let filed = false;
  const followers = new Set<() => void>();
  const pull = gateNativeCarriagePull<MeshPalaceDoc>({
    pins: { get: () => (filed ? w.pin : null) }, nexuses: () => [w.nexus], audience: AUDIENCE, dialSocket: dialer,
    presentationFor: async () => ({ certificate: p.certificate, signer: p.signer, arm: null, history: p.history }),
    moved: (listener) => { followers.add(listener); return () => { followers.delete(listener); }; },
  });
  const vessel = await composeVessel([
    { id: CARRIAGE_CAP.meshpalace, build: () => ({ handle: leaf }) },
    carriageCap({ peers: [{ endpoint, gatePubKey: signer.key }], pullFlow: pull }),
  ]);
  try {
    await vessel.get<CarriageComponent>(CARRIAGE_CAP.carriage)!.pullOnce();
    expect(leaf.doc()!.tiddlers.alpha).toBeUndefined();
    expect(followers.size).toBe(1);
    const arrived = new Promise<void>(resolve => {
      const see = () => { if (leaf.doc()?.tiddlers.alpha) { leaf.off("change", see); resolve(); } };
      leaf.on("change", see); see();
    });
    filed = true;
    for (const follower of followers) follower();
    await arrived;
    expect(leaf.doc()!.tiddlers.alpha).toBeDefined();
  } finally {
    await vessel.dispose(); face.dispose(); await repo.shutdown();
    await new Promise<void>(r => server.close(() => r())); rmSync(dir, { recursive: true, force: true });
  }
  expect(followers.size).toBe(0);
});
