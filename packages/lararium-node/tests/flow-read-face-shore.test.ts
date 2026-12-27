import { placeSignerFromSeed } from "@lararium/mesh/place-signer";
/**
 * flow-read-face-shore — the read-face serves what its export shore projects and nothing else: the entries the
 * projection names, at their live values, as ONE change with no history. A vessel's private keys and the values they
 * superseded never reach a proven dialer, and a mount holding no export shore refuses (no raw document serves by
 * omission). The floor of system canon no longer rides this face: the Nexus's release names it by CID.
 * Canon: lar:///ha.ka.ba/lares/api/pono/lararium-identity#/the-oracle-plane
 */
import { afterEach, describe, expect, test } from "vitest";
import { createServer, type Server } from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as A from "@automerge/automerge";
import { type Repo, type DocHandle } from "@automerge/automerge-repo";
import { materializeGenesisDoc, type GenesisSeed } from "@lararium/mesh/genesis-doc";
import { exportFlowSnapshot } from "@lararium/mesh/flow-substrate";
import { pinnedDoc } from "@lararium/mesh/pinned-doc";
import { plainRecord } from "@lararium/mesh/stored-value";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { mountFlowReadFace } from "../src/flow-read-face.js";
import { floorGates, presenter, pullFloor as pullFromFloor } from "./flow-floor-rig.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const SEED   = new Uint8Array(32).fill(7);

const GENESIS = {
  format: "lararium-genesis-seed", actorSeed: "ab".repeat(16),
  blobs: { "lar:///core": { id: "core", version: "1", sha256: "c".repeat(64), mimeType: "application/javascript" } },
  tiddlers: {
    "lar:///seeded": { tiddler: { title: "lar:///seeded", text: "seed value" } },
    "lar:///seeded-two": { tiddler: { title: "lar:///seeded-two", text: "second" } },
  },
} as unknown as GenesisSeed;

const servers: Server[] = [];
const dirs: string[] = [];
afterEach(async () => {
  for (const s of servers.splice(0)) await new Promise<void>((r) => s.close(() => r()));
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

/** The vessel's oracle doc: the materialized seed, then the vessel's own private writes over it. */
async function liveIslandDoc(repo: Repo): Promise<DocHandle<LarDoc>> {
  const handle = await repo.import<LarDoc>(materializeGenesisDoc(GENESIS));
  await handle.change((d) => {
    const t = (d as unknown as { tiddlers: Record<string, unknown> }).tiddlers;
    t["bags/catalog"] = { tiddler: { text: "private-catalog-url" } };
    t["bags/daemon"] = { tiddler: { text: "private-daemon-url" } };
    t["lar:///ha.ka.ba/lares/bags/identities-abc123"] = { tiddler: { text: "private-face-plane" } };
    t["bags/realm/steward-nym"] = { tiddler: { text: "private-steward" } };
  });
  await handle.change((d) => {
    (d as unknown as { tiddlers: Record<string, { tiddler: { text: string } }> }).tiddlers["bags/catalog"]!.tiddler.text = "SUPERSEDED-PRIVATE-BYTES";
  });
  return handle;
}

async function pullFloor(mount: (args: Parameters<typeof mountFlowReadFace>[0]) => Promise<{ dispose: () => void }>) {
  const repo = openRepo({ backend: new MemoryBackend() });
  const handle = await liveIslandDoc(repo);
  const server = createServer();
  servers.push(server);
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const origin = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const storageDir = mkdtempSync(join(tmpdir(), "flow-shore-")); dirs.push(storageDir);
  const logs: string[] = [];
  const rig = floorGates(["nexus-a.synthetic"], { posture: "open" });
  const face = await mount({
    httpServer: server, floorHandle: handle as DocHandle<unknown>, signer: placeSignerFromSeed(SEED), storageDir,
    gates: rig.gates, onLog: (l) => logs.push(l),
    exportSnapshot: undefined as never,
  });
  const w = rig.worlds[0]!;
  const pulled = await pullFromFloor<{ tiddlers: Record<string, unknown> }>(origin, w, await presenter(w, "reader"), { arm: null, publisherSeed: SEED });
  face.dispose();
  return { pulled, logs };
}

/** A shore that projects the seeded entries alone, each at its live value, as one pinned change. */
const projectSeeded = async (doc: LarDoc) => {
  const tiddlers: Record<string, unknown> = {};
  for (const title of Object.keys(GENESIS.tiddlers).sort()) if (doc.tiddlers?.[title] !== undefined) tiddlers[title] = plainRecord(doc.tiddlers[title]!);
  return exportFlowSnapshot(pinnedDoc({ blobs: {}, tiddlers } as unknown as Record<string, unknown>));
};
const mountAsMain: Parameters<typeof pullFloor>[0] = (a) => mountFlowReadFace({ ...a, exportSnapshot: (doc) => projectSeeded(doc as LarDoc) });

describe("the read-face serves its export shore alone", () => {
  test("the pulled doc holds exactly the seed's keys, one change, and no superseded bytes", async () => {
    const { pulled } = await pullFloor(mountAsMain);
    expect(pulled.ok, pulled.reason).toBe(true);
    const doc = pulled.doc!;
    expect(Object.keys(doc.tiddlers).sort()).toEqual(Object.keys(GENESIS.tiddlers).sort());
    expect(A.getAllChanges(doc as never).length).toBe(1);
    const wire = Buffer.from(A.save(doc as never)).toString("latin1");
    expect(wire).not.toContain("SUPERSEDED-PRIVATE-BYTES");
    expect(wire).not.toContain("private-daemon-url");
  });

  test("a mount holding no exportSnapshot refuses; no raw document serves by omission", async () => {
    await expect(pullFloor((a) => mountFlowReadFace({ ...a, exportSnapshot: undefined as never }))).rejects.toThrow(/exportSnapshot/);
  });
});
