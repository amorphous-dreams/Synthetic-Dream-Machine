/**
 * D-VR-C: the island owns no document (custody follows the keys).
 *
 * The vessel keeps the documents; the daemon island keeps its keys and what they seal. So the manifest a node vessel
 * posts names the island's rest grant (the vessel's storage root) and no document store and no owned scope; the daemon
 * document (P) the island writes reaches the vessel's Repo by sync, where it rests once; and after the island stands
 * down, its rest grant holds no file of P or of an ordinary document (O) it read. The holder material the grant does
 * hold reads in `sealed-store-island-dir.test.ts`.
 */
import { afterEach, describe, expect, test } from "vitest";
import { existsSync, mkdtempSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Repo } from "@automerge/automerge-repo";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { type IslandMsg_Event } from "@lararium/mesh/island-protocol";
import { openDaemonVm } from "../src/open-daemon-vm.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const PROBE = new URL("./fixtures/daemon-dvr-document-boundary.mjs", import.meta.url);
const ORDINARY_MARKER = "lar:///ha.ka.ba/dvr-boundary/ordinary";
const PINNED_MARKER = "lar:///ha.ka.ba/dvr-boundary/pinned";

/** Every file under a root, by its path relative to the root. */
function filesUnder(root: string): string[] {
  const files: string[] = [];
  const walk = (path: string, rel: string): void => {
    if (!existsSync(path)) return;
    const stat = statSync(path);
    if (stat.isFile()) { files.push(rel); return; }
    if (!stat.isDirectory()) return;
    for (const name of readdirSync(path)) walk(join(path, name), rel ? `${rel}/${name}` : name);
  };
  walk(root, "");
  return files;
}

function waitForBoundary(events: IslandMsg_Event[], timeoutMs = 8_000): Promise<IslandMsg_Event> {
  return new Promise((resolve, reject) => {
    const check = (): void => {
      const event = events.find((candidate) => candidate.listenable === "daemon:dvr-document-boundary");
      if (event) {
        clearInterval(timer);
        resolve(event);
      }
    };
    const timer = setInterval(check, 20);
    setTimeout(() => {
      clearInterval(timer);
      reject(new Error(`D-VR boundary probe did not return; events=${JSON.stringify(events)}`));
    }, timeoutMs).unref?.();
    check();
  });
}

describe("D-VR-C: the island owns no document", () => {
  const roots: string[] = [];
  const repos: Repo[] = [];
  const cores: Array<Awaited<ReturnType<typeof openDaemonVm>>> = [];

  afterEach(async () => {
    for (const core of cores.splice(0)) {
      try { await core.shutdown(); } catch { core.dispose(); }
    }
    for (const repo of repos.splice(0)) await repo.shutdown();
    for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
  });

  test("the manifest grants a rest and no document; P reaches the vessel, and the grant holds no file of P or O", async () => {
    const storageRoot = mkdtempSync(join(tmpdir(), "daemon-dvr-document-boundary-"));
    roots.push(storageRoot);
    const repo = openRepo({ backend: new MemoryBackend() });
    repos.push(repo);
    const ordinary = await repo.create<LarDoc>(emptyLarDoc());
    await ordinary.change((doc) => { doc.tiddlers[ORDINARY_MARKER] = { tiddler: { title: ORDINARY_MARKER, text: "parent-attached" } }; });
    const daemon = await repo.create<LarDoc>(emptyLarDoc());
    const events: IslandMsg_Event[] = [];
    const core = await openDaemonVm({ caps: {},
      repo,
      daemonUrl: daemon.url,
      coreHash: null,
      grants: { islandUrl: ordinary.url, wikiUrl: daemon.url },
      storageDir: storageRoot,
      workerScriptUrl: PROBE,
    });
    cores.push(core);
    core.worker.listen((raw: unknown) => {
      const event = raw as Partial<IslandMsg_Event>;
      if (event.type === "event" && event.listenable === "daemon:dvr-document-boundary") events.push(event as IslandMsg_Event);
    });
    await core.workerEa;
    const witness = await waitForBoundary(events);
    expect(witness.payload.ordinaryPresent).toBe(true);
    expect(witness.payload.pinnedUrl).toBe(daemon.url);
    expect(witness.payload.rest).toEqual({ type: "nodefs", dir: storageRoot });
    expect(witness.payload.namesStore).toBe(false);
    expect(witness.payload.namesOwnedDocument).toBe(false);

    // P rests once, in the vessel's Repo: the island's write reaches it by sync.
    await new Promise<void>((resolve) => {
      const landed = (): boolean => Boolean(daemon.doc()?.tiddlers?.[PINNED_MARKER]);
      if (landed()) { resolve(); return; }
      const on = (): void => { if (landed()) { daemon.off("change", on); resolve(); } };
      daemon.on("change", on);
    });

    await core.shutdown();
    cores.splice(cores.indexOf(core), 1);
    // The island's rest grant holds no document: nothing it read or wrote rests beneath it.
    expect(filesUnder(storageRoot)).toEqual([]);
  });
});
