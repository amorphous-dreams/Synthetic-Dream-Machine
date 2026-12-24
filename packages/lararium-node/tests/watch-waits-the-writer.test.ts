/**
 * watch-waits-the-writer — THE FACE-POOL WATCH READS NO CARRIER THE PROJECTOR HOLDS MID-WRITE (Y28).
 *
 * The projector lands a carrier body first, then its `.meta` (the crash-ordering law, `disk-projector/flush.ts`). The face
 * pool's watch runs in the vessel's own thread, apart from the island thread that projects, and its drain waves on the next
 * host task after the body's event, with no quiet span: the wave can read the pool between the body's rename and the `.meta`'s.
 * A carrier read there states no title (no `.meta` beside it, no base at its path on a first projection), so the siting falls
 * to its FILENAME (`rites_probe-daemon-module` for `rites/probe-daemon-module`) and the wave would land a stray record.
 *
 * The witness holds the real projector inside that window: its body write runs, and the pool's state at that instant gets
 * copied aside. The real wave then reads the copy.
 *
 *   W1 in the window the body stands and its `.meta` does not; the projector's staged sidecar stands beside it, named for its
 *      writer, so the window shows on disk to any thread
 *   W2 a wave over the window lands NOTHING: the carrier the projector holds mid-write rides no candidate
 *   W3 a sidecar temp whose writer left (a crash between the two renames) holds nothing: the wave reads the body as it stands
 *   W4 the ECHO: once both files stand, a wave over the projector's own tree recognises the base and submits nothing; over a
 *      fresh tree (the vessel thread's, before the island's pending pin lands) it reads the carrier under its TRUE title, which
 *      the island answers noop
 */
import { describe, test, expect, afterEach } from "vitest";
import { cpSync, existsSync, mkdtempSync, readdirSync, renameSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { VERB_RESULT_KEY } from "@lararium/mesh/verb-tiddler";
import { LarDiskProjector } from "../src/disk-projector.js";
import { daemonCanonMirror } from "../src/bag-paths.js";
import { daemonFaceCanonBag } from "@lararium/mesh/wiki-recipe";
import { SyncedTree } from "../src/synced-tree.js";
import { poolIngestPorts, settleIngest } from "../src/ingest-scan.js";
import { PROJECTOR_TEMP_MARK } from "../src/disk-projector/temp-name.js";
import type { CarrierFile } from "@lararium/tw5";

const TAG = "7b0f6c1e-4a52-4d3b-9c18-2e5a6f0d8b31";
const SITE = { relation: TAG, segment: "Heron" };
const CANON = daemonFaceCanonBag(TAG);
const TITLE = "rites/probe-daemon-module";
const MODULE: CarrierFile = {
  ext: ".js",
  // TW5's flatten sites the title: `rites/probe-daemon-module` -> `rites_probe-daemon-module.js`.
  defaultRelPath: "rites_probe-daemon-module.js",
  body: "exports.name = \"probe-daemon-module\";\nexports.startup = function() {};\n",
  metaBody: `title: ${TITLE}\ntype: application/javascript\nmodule-type: startup\n`,
};

type Opts = Parameters<typeof settleIngest>[0];
function island() {
  const waves: Opts[] = [];
  const submit = async (o: Opts) => {
    waves.push(o);
    return {
      status: "done" as const, requestId: `r${waves.length}`,
      results: { [VERB_RESULT_KEY]: { ok: true, output: { carriers: o.candidates.map((c) => ({ uri: c.uri, decision: "ingest", canonicalHash: c.diskHash })) } } },
    };
  };
  return { waves, submit };
}
const sense = async (): Promise<unknown> => ({});

let house = "";
afterEach(() => { if (house) { rmSync(house, { recursive: true, force: true }); house = ""; } });

type Seat = { flush(b: string, u: string): Promise<void>; atomicWrite(candidate: string, body: string | Buffer, still?: () => boolean): Promise<boolean> };

/** The real projector over the face's daemon canon mirror, its body write held: `window` copies the pool as it stands then. */
function rig() {
  house = mkdtempSync(join(tmpdir(), "lar-watch-waits-"));
  const pool = join(house, "faces", "Heron");
  const window = join(house, "window", "Heron");
  const tree = new SyncedTree(join(house, "tree"));
  const projector = new LarDiskProjector({ mirrors: [daemonCanonMirror(house, SITE)], carrierFileFn: async () => MODULE, syncedTree: tree }) as unknown as Seat;
  const write = projector.atomicWrite.bind(projector);
  let held = false;
  projector.atomicWrite = async (candidate, body, still) => {
    const landed = await write(candidate, body, still);
    if (candidate.endsWith(".js") && !held) { held = true; cpSync(pool, window, { recursive: true }); }
    return landed;
  };
  return { pool, window, tree, projector, heldOnce: () => held };
}

const bodyIn = (pool: string): string => join(pool, "bags", "daemon", "rites_probe-daemon-module.js");

describe("Y28 — the watch waits the writer", () => {
  test("W1 ★ the window: the body stands, its .meta not yet, and the staged sidecar names the writer ★", async () => {
    const { window, projector, heldOnce } = rig();
    await projector.flush(CANON, TITLE);
    expect(heldOnce(), "the projector wrote no .js body").toBe(true);
    const body = bodyIn(window);
    expect(existsSync(body)).toBe(true);
    expect(existsSync(`${body}.meta`), "the .meta landed before the body (the crash law broke)").toBe(false);
    const staged = readdirSync(join(window, "bags", "daemon")).filter((n) => n.startsWith(`rites_probe-daemon-module.js.meta${PROJECTOR_TEMP_MARK}`));
    expect(staged, "no staged sidecar shows the write in flight").toHaveLength(1);
  });

  test("W2 ★ a wave over the window lands nothing: no filename-titled record ★", async () => {
    const { window, projector } = rig();
    await projector.flush(CANON, TITLE);
    const { waves, submit } = island();
    const lines: string[] = [];
    await poolIngestPorts({ pool: window, bags: { canon: CANON }, submit, sense, did: "did:vessel", tree: () => new SyncedTree(join(house, "fresh")), log: (l) => lines.push(l) })
      .wave([bodyIn(window)]);
    const uris = waves.flatMap((w) => w.candidates.map((c) => c.uri));
    expect(uris, `the wave landed a carrier read mid-write: ${uris.join(", ")}`).toEqual([]);
    expect(lines.join("\n")).toMatch(/mid-write/);
  });

  test("W3 a staged sidecar whose writer left holds nothing: the body reads as it stands", async () => {
    const { window, projector } = rig();
    await projector.flush(CANON, TITLE);
    const dir = join(window, "bags", "daemon");
    const staged = readdirSync(dir).find((n) => n.includes(PROJECTOR_TEMP_MARK))!;
    // A crash between the two renames leaves the staged sidecar naming a writer no process answers for.
    renameSync(join(dir, staged), join(dir, `rites_probe-daemon-module.js.meta${PROJECTOR_TEMP_MARK}2147483646.1`));
    const { waves, submit } = island();
    await poolIngestPorts({ pool: window, bags: { canon: CANON }, submit, sense, did: "did:vessel", tree: () => new SyncedTree(join(house, "fresh")), log: () => {} })
      .wave([bodyIn(window)]);
    expect(waves.flatMap((w) => w.candidates.map((c) => c.uri))).toEqual(["rites_probe-daemon-module"]);
  });

  test("W4 ★ the echo: a completed write lands nothing over the projector's tree, and reads its true title over a fresh one ★", async () => {
    const { pool, tree, projector } = rig();
    await projector.flush(CANON, TITLE);
    await (projector as unknown as { idle(): Promise<void> }).idle?.();
    expect(existsSync(`${bodyIn(pool)}.meta`)).toBe(true);
    expect(readdirSync(join(pool, "bags", "daemon")).filter((n) => n.includes(PROJECTOR_TEMP_MARK)), "a staged sidecar stranded").toEqual([]);

    const own = island();
    await poolIngestPorts({ pool, bags: { canon: CANON }, submit: own.submit, sense, did: "did:vessel", tree: () => tree, log: () => {} }).wave([bodyIn(pool)]);
    expect(own.waves, "the projector's own write echoed over its own base").toEqual([]);

    const fresh = island();
    await poolIngestPorts({ pool, bags: { canon: CANON }, submit: fresh.submit, sense, did: "did:vessel", tree: () => new SyncedTree(join(house, "fresh")), log: () => {} }).wave([bodyIn(pool)]);
    expect(fresh.waves.flatMap((w) => w.candidates.map((c) => c.uri))).toEqual([TITLE]);
  });
});
