/**
 * face-labels-kept — the vessel keeps each face's label and its bases sidecar true with no CLI door running.
 *
 *   K1  a label writes once, rewrites where the pet-name moved, and refuses no face (never throws)
 *   K2  the bases keeper writes a face's sidecar off its working documents, rewrites on each change, keeps the sidecar
 *       while a document stands unhydrated, and lets go on stop
 *   K3  two faces: the owner table files each face's working slot under its own group, so each face's keeper writes its
 *       own sidecar, never the bases of the face lit now
 *   K4  a fresh face that pins no stage lists an empty stage named `none`, never a refusal; every other refusal stands
 *   K5  the label and the sidecar name their shape by what they hold (`lar-face-label`, `lar-face-bases`); a sidecar
 *       whose bytes stand as the keeper would write them takes no write
 *   K6  RED: a working document its island rests, with no copy on the vessel: the keeper asks the island for its bases
 *       through the rest door, follows each landed save, and opens nothing on the vessel; an island that stands no bases
 *       reader, and a document no island holds, each speak once by name and leave the sidecar as it said
 *   K7  RED: saves that land while the island answers start no second round beside it and drop none: the round under way
 *       writes the sidecar, and exactly one more round follows
 *   K8  RED: each island thread a face's working document may live in (the daemon island, and a hat's wiki island) stands the
 *       `face-bases` reader: the vessel's ask to a document held in that thread answers its bases. Each runs the BUILT entry.
 */
import { VESSEL_STATE_HOME } from "@lararium/mesh/vessel-state";
import { describe, expect, test, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync, existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deviceDaemonDocs } from "@lararium/mesh/device-daemon-docs";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { writeFaceLabel, readFaceLabel, keepFaceBases, readFaceBases, writeFaceBases, faceBasesPath, faceLabelPath, type KeptDoc, type KeptDocState } from "../src/face-labels.js";
import { listStage, KahuaRefused } from "../src/commands/kahua.js";
import { Worker } from "node:worker_threads";
import { Repo } from "@automerge/automerge-repo";
import { attachMessageChannelSync, makeIslandRepo } from "@lararium/mesh/island-repo-door";
import { seatRestDoor, standRestReader } from "@lararium/mesh/rest-door";
import { basesOfDoc, type IslandKeptDoc } from "../src/face-labels.js";
import { FACE_BASES_READER, islandKeptDoc } from "../src/face-bases-reader.js";

const F1 = "11111111-1111-4111-8111-111111111111";
const F3 = "33333333-3333-4333-8333-333333333333";
const B1 = `sha256:${"1".repeat(64)}`, B2 = `sha256:${"2".repeat(64)}`, B3 = `sha256:${"3".repeat(64)}`;

/** A working document a keeper watches: its tiddlers, and change events a test fires. */
class Doc implements KeptDoc {
  listeners = new Set<() => void>();
  constructor(public state: { tiddlers: Record<string, { meta?: Record<string, unknown> }> } | undefined) {}
  doc() { return this.state as unknown as KeptDocState | undefined; }
  on(_e: "change", l: () => void) { this.listeners.add(l); }
  off(_e: "change", l: () => void) { this.listeners.delete(l); }
  set(title: string, meta: Record<string, unknown>) { this.state = { tiddlers: { ...(this.state?.tiddlers ?? {}), [title]: { meta } } }; for (const l of this.listeners) l(); }
}
const turn = () => new Promise((r) => setTimeout(r, 0));

let root: string;
beforeEach(() => { root = mkdtempSync(join(tmpdir(), "lar-face-labels-")); });
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("the vessel keeps each face's label and bases", () => {
  test("K1 — a label writes once, follows a renamed pet-name, and never throws", () => {
    expect(writeFaceLabel({ relation: F1, petname: "hearth-one", handleIndex: 0 }, root)).toBe(true);
    expect(writeFaceLabel({ relation: F1, petname: "hearth-one", handleIndex: 0 }, root)).toBe(false);
    expect(readFaceLabel(F1, root)).toMatchObject({ relation: F1, petname: "hearth-one", handleIndex: 0 });
    expect(writeFaceLabel({ relation: F1, petname: "renamed", handleIndex: 0 }, root)).toBe(true);
    expect(readFaceLabel(F1, root)?.petname).toBe("renamed");
    expect(writeFaceLabel({ relation: null, petname: "x", handleIndex: 0 }, root)).toBe(false);
    expect(writeFaceLabel({ relation: "not-a-relation", petname: "x", handleIndex: 0 }, root)).toBe(false);
    expect(writeFaceLabel({ relation: F3, petname: undefined, handleIndex: 1 }, root)).toBe(false);
  });

  test("K2 — the keeper writes the sidecar, follows each change, keeps it while unhydrated, and lets go on stop", async () => {
    const working = new Doc({ tiddlers: { pond: { meta: { overrideBase: B1 } }, heron: { meta: {} }, gone: { meta: { overrideBase: B2, deleted: true } } } });
    const keeper = keepFaceBases({ relation: F1, projections: root, docs: () => [working] });
    expect(readFaceBases(F1, root)).toEqual({ pond: B1 });
    working.set("lake", { overrideBase: B2 });
    await turn();
    expect(readFaceBases(F1, root)).toEqual({ lake: B2, pond: B1 });
    const late = new Doc(undefined);
    const k2 = keepFaceBases({ relation: F3, projections: root, docs: () => [late] });
    expect(existsSync(faceBasesPath(F3, root))).toBe(false);          // nothing hydrated: nothing written, nothing wiped
    k2.stop();
    keeper.stop();
    working.set("after-stop", { overrideBase: B3 });
    await turn();
    expect(readFaceBases(F1, root)).toEqual({ lake: B2, pond: B1 });
  });

  test("K3 — two faces: each keeper reads its own group's working slot through the owner table", async () => {
    const table = deviceDaemonDocs({ enrollFloor: () => {} });
    const control: LarDoc = emptyLarDoc();
    const G1 = "group-one", G3 = "group-three";
    control.tiddlers[`${VESSEL_STATE_HOME}/daemon-slot/working/${G1}`] = storedLarRecord(`${VESSEL_STATE_HOME}/daemon-slot/working/${G1}`, { text: "automerge:2DrjgbFdhNzMs7KwYv3jcFpqxH3L" }, "t") as never;
    control.tiddlers[`${VESSEL_STATE_HOME}/daemon-slot/working/${G3}`] = storedLarRecord(`${VESSEL_STATE_HOME}/daemon-slot/working/${G3}`, { text: "automerge:3TzPkAHbW2dVcYgnJ1ofoaJv7mNS" }, "t") as never;
    table.readState(control);
    const docs: Record<string, Doc> = {
      "2DrjgbFdhNzMs7KwYv3jcFpqxH3L": new Doc({ tiddlers: { pond: { meta: { overrideBase: B1 } } } }),
      "3TzPkAHbW2dVcYgnJ1ofoaJv7mNS": new Doc({ tiddlers: { pond: { meta: { overrideBase: B3 } } } }),
    };
    const WORKING = "lar:///ha.ka.ba/wikis/daemon/working";
    const keep = (group: string, relation: string) => keepFaceBases({ relation, projections: root, docs: () => table.docsOf(WORKING, [{ group, relation, face: null }]).map((id) => docs[id]!).filter(Boolean) });
    const one = keep(G1, F1), three = keep(G3, F3);
    expect(readFaceBases(F1, root)).toEqual({ pond: B1 });
    expect(readFaceBases(F3, root)).toEqual({ pond: B3 });
    one.stop(); three.stop();
  });

  test("K4 — a fresh face lists an empty stage named none; every other refusal stands", async () => {
    await expect(listStage({ list: async () => { throw new KahuaRefused("kahua-unpinned: the face pins no stage"); } }, null)).resolves.toEqual({ items: [], relation: null, stage: "none" });
    await expect(listStage({ list: async () => [{ title: "t" }] }, F1)).resolves.toEqual({ items: [{ title: "t" }], relation: F1 });
    await expect(listStage({ list: async () => { throw new KahuaRefused("face-log-unreadable: the face's signed log does not fold"); } }, null)).rejects.toThrow(/face-log-unreadable/);
  });

  test("K5 — the label and the sidecar name what they hold; a sidecar standing with the same bases takes no write", () => {
    expect(writeFaceLabel({ relation: F1, petname: "hearth-one", handleIndex: 0 }, root)).toBe(true);
    expect(writeFaceBases(F1, { pond: B1 }, root)).toBe(true);
    expect(JSON.parse(readFileSync(faceLabelPath(F1, root), "utf8")).schema).toBe("lar-face-label");
    expect(JSON.parse(readFileSync(faceBasesPath(F1, root), "utf8")).schema).toBe("lar-face-bases");
    expect(writeFaceBases(F1, { pond: B1 }, root)).toBe(false);
    // A face holding no bases writes its sidecar once.
    expect(writeFaceBases(F3, {}, root)).toBe(true);
    expect(writeFaceBases(F3, {}, root)).toBe(false);
  });
  test("K6 RED — a working document its island rests: the keeper asks the island, follows each landed save, and names an island that gives none", async () => {
    const chunks = new Map<string, Uint8Array>();
    const lead = (prefix: string[]) => `${prefix.join("/")}/`;
    const store = {
      load: async (key: string[]) => chunks.get(key.join("/")),
      save: async (key: string[], data: Uint8Array) => { chunks.set(key.join("/"), data); },
      remove: async (key: string[]) => { chunks.delete(key.join("/")); },
      loadRange: async (prefix: string[]) => [...chunks].filter(([k]) => k.startsWith(lead(prefix))).map(([k, data]) => ({ key: k.split("/"), data })),
      removeRange: async (prefix: string[]) => { for (const k of [...chunks.keys()]) if (k.startsWith(lead(prefix))) chunks.delete(k); },
    };
    const vessel = new Repo({ storage: store as never, network: [] });
    const door = seatRestDoor(vessel, store as never);
    const channel = new MessageChannel();
    const detach = attachMessageChannelSync(vessel, channel.port1);
    const island = makeIslandRepo({ syncPort: channel.port2, restDoor: true });
    while (!(island.peers.length === 1 && vessel.peers.includes(island.peerId))) await turn();
    type Working = { tiddlers: Record<string, { meta: Record<string, unknown> }> };
    const working = island.create<Working>({ tiddlers: { pond: { meta: { overrideBase: B1 } } } });
    await island.flush();

    const said: string[] = [];
    const ids: string[] = [working.documentId];
    const keeper = keepFaceBases({ relation: F1, projections: root, docs: () => [], islandDocs: () => ids.map((id) => islandKeptDoc(door, id)), warn: (line) => said.push(line) });
    // No reader stands in the island's thread yet: the keeper says so once, by name, and writes nothing.
    await keeper.settled();
    keeper.refresh(); await turn(); await keeper.settled();
    expect(said).toHaveLength(1);
    expect(said[0]).toContain(working.documentId);
    expect(said[0]).toContain("rest-reader-unnamed");
    expect(existsSync(faceBasesPath(F1, root))).toBe(false);

    standRestReader(FACE_BASES_READER, (doc) => basesOfDoc(doc as never));
    keeper.refresh(); await turn(); await keeper.settled();
    expect(readFaceBases(F1, root)).toEqual({ pond: B1 });

    // A landed save of the document, and nothing else, moves the keeper.
    working.change((d) => { d.tiddlers["lake"] = { meta: { overrideBase: B2 } }; });
    await island.flush();
    await turn(); await keeper.settled();
    expect(readFaceBases(F1, root)).toEqual({ pond: B1, lake: B2 });
    expect(vessel.handles[working.documentId], "the keeper opened the island's document on the vessel").toBeUndefined();

    // A document no island holds speaks by name; the sidecar keeps what it said.
    ids.push("4NMNnkMhL8jXrdJ9jamS58PAVdXu");
    keeper.refresh(); await turn(); await keeper.settled();
    expect(said).toHaveLength(2);
    expect(said[1]).toContain("rest-document-unheld");
    expect(readFaceBases(F1, root)).toEqual({ pond: B1, lake: B2 });
    keeper.stop();
    detach(); channel.port1.close(); channel.port2.close();
  });
  test("K7 RED — saves during a round: that round still writes, and exactly one more follows", async () => {
    let fire: () => void = () => {};
    const asks: Array<(bases: Record<string, string>) => void> = [];
    const slow: IslandKeptDoc = {
      documentId: "doc-slow",
      bases: () => new Promise((resolve) => { asks.push(resolve); }),
      watch: (listener) => { fire = listener; return () => {}; },
    };
    const keeper = keepFaceBases({ relation: F1, projections: root, docs: () => [], islandDocs: () => [slow] });
    expect(asks).toHaveLength(1);
    // Three saves land while the island still answers the first round.
    fire(); await turn(); fire(); await turn(); fire(); await turn();
    expect(asks, "a save started a round beside the one under way").toHaveLength(1);
    asks[0]!({ pond: B1 });
    await turn();
    expect(readFaceBases(F1, root), "the round under way never wrote").toEqual({ pond: B1 });
    expect(asks, "the saves owe exactly one more round").toHaveLength(2);
    asks[1]!({ pond: B1, lake: B2 });
    await keeper.settled();
    expect(readFaceBases(F1, root)).toEqual({ pond: B1, lake: B2 });
    await turn();
    expect(asks).toHaveLength(2);
    keeper.stop();
  });
  test.each(["node-daemon-island.js", "node-wiki-island.js"])("K8 RED — the island thread %s answers a held working document's bases", async (entry) => {
    const chunks = new Map<string, Uint8Array>();
    const lead = (prefix: string[]) => `${prefix.join("/")}/`;
    const store = {
      load: async (key: string[]) => chunks.get(key.join("/")),
      save: async (key: string[], data: Uint8Array) => { chunks.set(key.join("/"), data); },
      remove: async (key: string[]) => { chunks.delete(key.join("/")); },
      loadRange: async (prefix: string[]) => [...chunks].filter(([k]) => k.startsWith(lead(prefix))).map(([k, data]) => ({ key: k.split("/"), data })),
      removeRange: async (prefix: string[]) => { for (const k of [...chunks.keys()]) if (k.startsWith(lead(prefix))) chunks.delete(k); },
    };
    const vessel = new Repo({ storage: store as never, network: [] });
    const door = seatRestDoor(vessel, store as never);
    const channel = new MessageChannel();
    const detach = attachMessageChannelSync(vessel, channel.port1);
    // The thread loads the island's built entry, then stands one Repo on the vessel's door and holds one working document.
    const source = `
      const { parentPort, workerData } = require("node:worker_threads");
      (async () => {
        await import(workerData.entry);
        const { makeIslandRepo } = await import("@lararium/mesh/island-repo-door");
        const repo = makeIslandRepo({ syncPort: workerData.port, restDoor: true });
        const handle = repo.create({ tiddlers: { pond: { meta: { overrideBase: workerData.base } } } });
        await repo.flush();
        parentPort.postMessage({ type: "test:held", documentId: handle.documentId });
      })().catch((e) => parentPort.postMessage({ type: "test:fault", why: String(e && e.stack || e) }));
    `;
    const worker = new Worker(source, { eval: true, workerData: { entry: new URL(`../dist/src/${entry}`, import.meta.url).href, port: channel.port2, base: B1 }, transferList: [channel.port2 as never] });
    try {
      const held = await new Promise<{ type: string; documentId?: string; why?: string }>((resolve) => {
        worker.on("message", (m: { type?: string }) => { if (m?.type === "test:held" || m?.type === "test:fault") resolve(m as never); });
      });
      expect(held.why).toBeUndefined();
      expect(await islandKeptDoc(door, held.documentId!).bases()).toEqual({ pond: B1 });
    } finally {
      await worker.terminate();
      detach(); channel.port1.close();
    }
  }, 60_000);
});
