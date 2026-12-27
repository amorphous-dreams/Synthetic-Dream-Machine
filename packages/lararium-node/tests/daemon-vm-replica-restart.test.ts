/**
 * Daemon VM Repo: the island owns no document (custody follows the keys).
 *
 *   1. the island reaches the daemon document through the vessel's Repo alone, and restarts while that peer stands;
 *   2. its rest grant replays nothing: with the peer cut, the island refuses visibly, whatever rest the vessel granted;
 *   3. with the peer restored, a main-Repo tombstone wins and the island observes it;
 *   4. the rest grant holds no file of the document through all of it.
 *
 * The probe reports a tiddler's presence, so an `ea` handshake alone cannot make this green.
 * No wall-clock value participates in the assertion; bounded waits only stop a hung fixture.
 */
import { afterEach, describe, expect, test } from "vitest";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Repo } from "@automerge/automerge-repo";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { type IslandMsg_Event } from "@lararium/mesh/island-protocol";
import { openDaemonVm } from "../src/open-daemon-vm.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const PROBE = new URL("./fixtures/daemon-replay-probe.mjs", import.meta.url);
const NO_SYNC_PROBE = new URL("./fixtures/daemon-replay-probe-nosync.mjs", import.meta.url);
const MARKER = "lar:///ha.ka.ba/daemon-replay-probe/marker";

function probeUrl(noSync = false): URL {
  return new URL(noSync ? NO_SYNC_PROBE : PROBE);
}

function waitFor(
  events: IslandMsg_Event[],
  present: boolean,
  timeoutMs = 8_000,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const check = (): void => {
      if (events.some((e) => e.listenable === "daemon:replay-probe" && e.payload.present === present)) {
        clearInterval(timer);
        resolve();
      }
    };
    const timer = setInterval(check, 20);
    setTimeout(() => {
      clearInterval(timer);
      reject(new Error(`probe did not observe present=${present}; events=${JSON.stringify(events)}`));
    }, timeoutMs).unref?.();
    check();
  });
}

async function openProbe(
  repo: Repo,
  daemonUrl: string,
  storageDir: string | undefined,
  noSync = false,
): Promise<{ core: Awaited<ReturnType<typeof openDaemonVm>>; events: IslandMsg_Event[] }> {
  const events: IslandMsg_Event[] = [];
  const core = await openDaemonVm({ caps: {},
    repo,
    daemonUrl,
    coreHash: null,
    grants: { islandUrl: daemonUrl, wikiUrl: daemonUrl },
    ...(storageDir ? { storageDir } : {}),
    workerScriptUrl: probeUrl(noSync),
  });
  core.worker.listen((raw: unknown) => {
    const event = raw as Partial<IslandMsg_Event>;
    if (event.type === "event" && event.listenable === "daemon:replay-probe") events.push(event as IslandMsg_Event);
  });
  try {
    await core.workerEa;
  } catch (error) {
    core.dispose();
    throw error;
  }
  return { core, events };
}

describe("daemon VM Repo persistence fork", () => {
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

  test("refuses an explicit empty storage path rather than read it as no rest", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    repos.push(repo);
    const daemon = await repo.create<LarDoc>(emptyLarDoc());

    await expect(openDaemonVm({ caps: {},
      repo,
      daemonUrl: daemon.url,
      coreHash: null,
      grants: { islandUrl: daemon.url, wikiUrl: daemon.url },
      storageDir: "",
      workerScriptUrl: probeUrl(true),
    })).rejects.toThrow("storageDir must be omitted");
  });

  test("the island relays through the vessel, replays nothing from its rest grant, and refuses without the peer", async () => {
    const storageRoot = mkdtempSync(join(tmpdir(), "daemon-replay-"));
    roots.push(storageRoot);
    const repo = openRepo({ backend: new MemoryBackend() });
    repos.push(repo);
    const daemon = await repo.create<LarDoc>(emptyLarDoc());

    // Seed and observe a marker through the live sync peer.
    const first = await openProbe(repo, daemon.url, storageRoot);
    cores.push(first.core);
    await daemon.change((doc) => { doc.tiddlers[MARKER] = { tiddler: { title: MARKER, text: "relayed" } }; });
    await waitFor(first.events, true);
    await first.core.shutdown();
    cores.splice(cores.indexOf(first.core), 1);

    // NO SYNC: the rest grant keeps no replica of the document, so the island refuses visibly.
    const refused = await openProbe(repo, daemon.url, storageRoot, true).catch((error: unknown) => ({ error }));
    if (!("error" in refused)) throw new Error(`a peerless island booted off its rest grant: ${JSON.stringify(refused.events)}`);

    // A main-Repo tombstone converges through the available peer, so the harness reads a document outcome rather than an
    // ea alone.
    await daemon.change((doc) => { delete doc.tiddlers[MARKER]; });
    const converged = await openProbe(repo, daemon.url, storageRoot);
    cores.push(converged.core);
    await waitFor(converged.events, false);
    await converged.core.shutdown();
    cores.splice(cores.indexOf(converged.core), 1);

    // The document rests in the vessel alone: the grant holds no file of it.
    expect(readdirSync(storageRoot)).toEqual([]);
  });
});
