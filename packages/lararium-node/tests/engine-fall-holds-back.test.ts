/**
 * THE DOCUMENT IN FLIGHT AT AN ENGINE FALL STANDS HELD AT THE NEXT BOOT, THROUGH THE COMPOSITION'S OWN PATH.
 *
 * A fall rests the document the Repo was handling (`EngineFall.inFlight`). The next boot hands that id to the keel's probe
 * doors (`fallAwareProbeDoors`). One that probes clean stands HELD: read-only in the `pending` branch, no writable
 * stand-in, until the hand releases it.
 *
 *   H1  a sound held daemon document mounts pending and read-only.
 *   H1 CONTROL  with no fall resting, the same store mounts writable.
 *
 * The probe answers `ok` by hand; the fall rests by hand, as a fallen life leaves it.
 */
import { afterEach, describe, expect, test } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assembleVessel } from "@lararium/mesh/open-vessel-core";
import { openRepo, type AutomergeUrl } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { createEngineWatch } from "../src/engine-watch.js";
import { fallAwareProbeDoors, readEngineFalls, restEngineFall } from "../src/engine-fall.js";

let dir = "";
afterEach(() => { if (dir) { rmSync(dir, { recursive: true, force: true }); dir = ""; } });

/** Boot the keel over a Repo holding one daemon document, aware of whatever falls rest at `storageDir`. */
async function boot(storageDir: string, restFall: boolean) {
  const repo = openRepo({ backend: new MemoryBackend() });
  const daemon = await repo.create<LarDoc>(emptyLarDoc());
  const daemonId = daemon.documentId as string;
  if (restFall) {
    const watch = createEngineWatch(() => new Date("2026-11-22T10:00:00.000Z"));
    watch.carrying(daemonId, () => watch.note(new WebAssembly.RuntimeError("unreachable"), "repo"));
    restEngineFall(storageDir, watch.fallen()!, "a".repeat(32));
  }
  const doors = fallAwareProbeDoors(readEngineFalls(storageDir), {
    probe: { probe: async (documentId: string) => ({ documentId, status: "ok" as const }) },
    recoverCleanTail: async () => null,
    quarantineDoc: () => { throw new Error("a sound document moved"); },
  });
  const assembly = await assembleVessel({
    repo,
    catalogHandle: await repo.create<LarDoc>(emptyLarDoc()),
    waitHandle: async (url) => repo.find(url as AutomergeUrl) as never,
    systemCanon: async () => ({}),
    loadGenesis: async () => ({ islandHandle: await repo.create<LarDoc>(emptyLarDoc()), coreHash: "probe-core", bootstrap: { daemonUrl: daemon.url, personaPlanes: [] } }),
    tempStore: () => ({}) as never,
    ...doors,
  });
  return { repo, assembly, daemonId };
}

describe("the document in flight at a fall stands held at the next boot", () => {
  test("H1 — a sound held document mounts pending and read-only", async () => {
    const storageDir = (dir = mkdtempSync(join(tmpdir(), "lar-fall-holds-back-")));
    const { repo, assembly, daemonId } = await boot(storageDir, true);
    const entry = assembly.mountManifest.entries.find((e) => e.documentId === daemonId);
    expect(entry?.status).toBe("pending");
    expect(entry?.reason).toMatch(/held/);
    expect(assembly.composite.hasWritableBag(DAEMON_BAG_ID)).toBe(false);
    await repo.shutdown();
  });

  test("H1 CONTROL — with no fall resting, the same store mounts the daemon plane writable", async () => {
    const storageDir = (dir = mkdtempSync(join(tmpdir(), "lar-fall-holds-back-")));
    const { repo, assembly, daemonId } = await boot(storageDir, false);
    expect(assembly.mountManifest.entries.find((e) => e.documentId === daemonId)?.status).toBe("mounted");
    expect(assembly.composite.hasWritableBag(DAEMON_BAG_ID)).toBe(true);
    await repo.shutdown();
  });
});
