/**
 * node-vessel-rests-by-fate — THE NODE'S STANDING VESSEL HOLDS ITS REPO ON THE COMPOSED REST (sealed-store#/owed, R1), read off
 * what the composition lays on disk, never off its source.
 *
 * `openNodeVessel` composes a founded hearth and its Repo stores through the sealed rest over the homes by fate
 * (`nodeFateStorage`): custody holds what the vessel's secret homes and a face's planes name, replica what a bag the vessel
 * knows names, and a document no name reaches waits in memory. A Repo over a plain store would lay every save at the store's
 * top level under its own id. Once the worn face lights, the map names the face's daemon working document; a change to it
 * lands under `replica/` and nowhere else, and custody holds no byte of it.
 *
 *   V1  RED: the face's daemon working document rests in the replica home alone; custody stands and holds none of it.
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/owed
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { EventEmitter } from "node:events";
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { withLarRoot } from "../../../tests/harness/with-lar-root.js";
import { direct } from "./direct-store.js";
import { TEST_CUSTODY, TEST_SLOT } from "./found-route.js";
import { runInit, runFoundTheFace, foundSeedCharter, openNodeVessel, seatFaceCard, seatFaceRoute, seatWardGatherer } from "../dist/src/index.js";
import type { NodeVesselResult } from "../dist/src/open-node-vessel.js";
import { houseFaceCard } from "./support/test-face-card.js";

seatFaceRoute(async () => [TEST_SLOT]);
seatFaceCard(houseFaceCard);
seatWardGatherer(async () => TEST_SLOT.pins.flatMap((pin) => (pin.kind === "passphrase" ? [{ kind: "passphrase" as const, passphrase: pin.passphrase }] : [])));

const PROBE = "the-heron-nests-by-the-third-pond";
const leaving: Array<() => Promise<void>> = [];
afterEach(async () => { while (leaving.length) await leaving.pop()!(); vi.restoreAllMocks(); });

/** Every file under `dir`: its path relative to `dir`, and its bytes. */
function filesUnder(dir: string): Array<{ path: string; bytes: Buffer }> {
  return readdirSync(dir, { withFileTypes: true, recursive: true }).filter((e) => e.isFile()).map((e) => {
    const full = join(e.parentPath, e.name);
    return { path: full.slice(dir.length + 1), bytes: readFileSync(full) };
  });
}

describe("the node's standing vessel holds its Repo on the composed rest", () => {
  test("V1 RED: the face's daemon working document rests in the replica home alone; custody holds none of it", async () => {
    const root = mkdtempSync(join(tmpdir(), "vessel-rests-by-fate-"));
    const genesisDir = join(root, "genesis");
    const storageDir = join(root, "hearth", "vessel");
    cpSync(join(import.meta.dirname, "..", "..", "..", "genesis"), genesisDir, { recursive: true });
    let vessel: NodeVesselResult | null = null;
    leaving.push(async () => { if (vessel) await withLarRoot(root, () => vessel!.teardown()); rmSync(root, { recursive: true, force: true }); });
    // The vessel's own log line names the documents its map holds for the lit face's bags, each time it moves.
    // The face lights as its keyhive stands, a step past the island's boot: the map then names its daemon working document,
    // and the line that names it settles the wait (no timer decides; the suite's own bound holds a face that never lights).
    let named!: (prefix: string) => void;
    const working = new Promise<string>((resolve) => { named = resolve; });
    const log = console.log.bind(console);
    vi.spyOn(console, "log").mockImplementation((...args: unknown[]) => {
      const line = /^\[sealed-rest\] the map names: (.+)$/.exec(args.map(String).join(" "))?.[1] ?? "";
      const doc = /lar:\/\/\/ha\.ka\.ba\/wikis\/daemon\/working=(\w{8})/.exec(line)?.[1];
      if (doc) named(doc);
      log(...args);
    });
    await withLarRoot(root, () => direct(runInit)({ storageDir, genesisDir, custody: TEST_CUSTODY, placeFoundingCard: { readBack: async () => {} } }));
    await withLarRoot(root, () => foundSeedCharter({ name: "rest by fate founder", readBack: async () => {} }));
    await withLarRoot(root, () => direct(runFoundTheFace)({ storageDir, genesisDir }));
    vessel = await withLarRoot(root, () => openNodeVessel({ hostId: "rests-by-fate", wikiId: "rests-by-fate", storageDir, genesisDir, wss: new EventEmitter() as never }));
    await withLarRoot(root, () => vessel!.daemon.workerEa);

    const prefix = await working;
    // The daemon island alone opens this document, so its full id reads off the replica's own directories: `<two>/<the rest>`.
    const replica = join(storageDir, "replica", prefix.slice(0, 2));
    const id = readdirSync(replica).map((rest) => prefix.slice(0, 2) + rest).find((d) => d.startsWith(prefix));
    expect(id, "the replica holds the document the map names").toBeTruthy();
    const handle = await vessel.repo.find<{ probe?: string }>(`automerge:${id}` as never);
    handle.change((d) => { d.probe = PROBE; });
    await vessel.repo.flush();
    // The lock's own order settles every waiting save: flush, then teardown.
    await withLarRoot(root, () => vessel!.teardown());
    vessel = null;

    const files = filesUnder(storageDir);
    const spelling = files.filter((f) => f.bytes.includes(PROBE)).map((f) => f.path);
    // CONTROL: the change reached rest, and custody stands beside the replica.
    expect(spelling.length).toBeGreaterThan(0);
    expect(files.some((f) => f.path.startsWith("custody/"))).toBe(true);
    // THE HOMES BY FATE: every byte of the change rests under the replica, under its own document's directory.
    expect(spelling.filter((p) => !p.startsWith(`replica/${id!.slice(0, 2)}/${id!.slice(2)}/`))).toEqual([]);
  });
});
