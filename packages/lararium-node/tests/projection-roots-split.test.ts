/**
 * projection-roots-split — the house's disk mirrors split by ORIGIN (operator ruling, 2026-11-01: "Are those things that
 * start in bags? then they should 'end up back in bags/'. Only live edits end up in the wiki layers ... the dirs in the
 * workspace right now (and the wikis they shall compose) DO need to get written back to the main repo checkout").
 *
 *   · a bag whose source dir stands under the canon source (`LAR_BAGS`) projects back to `<canon>/<slug>`, and the wiki it
 *     composes to `<canon parent>/wikis/<slug>`;
 *   · every other bag and wiki (house-minted, a user's own) projects under the house's projections root
 *     (`<root>/projections`), never the state root it sits in and never the hearth;
 *   · the kahua stage projects under the projections root; daemon control writers await their unmirrored home.
 *
 * Membership reads the source tree; no bag name is listed, save the private planes.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { CROSSROADS_DOC_URI, DAEMON_BAG_ID, ANSWER_HOME_ID } from "@lararium/mesh/lar-uris";
import { KAHUA_BAG, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import {
  projectionRoots, daemonWorkingMirror, kahuaStageMirror, daemonDiskMirrors, isPrivateProjectionSlug,
} from "../src/bag-paths.js";
import { atomicWriteFileSync, durableSyncIo } from "../src/fs-atomic.js";
import { PROJECTION_FILE_MODE } from "../src/disk-projector.js";
import { LarDiskProjector } from "./view-projector.js";

const TAG = "7b0f6c1e-4a52-4d3b-9c18-2e5a6f0d8b31";
let dir = "";
afterEach(() => { if (dir) rmSync(dir, { recursive: true, force: true }); dir = ""; });

/** Three distinct roots: the house root (state), its projections root, and a canon source in a checkout. */
function tree(...bags: string[]): { state: string; projections: string; canon: string } {
  dir = mkdtempSync(join(tmpdir(), "proj-split-"));
  const state = join(dir, "house"), projections = join(state, "projections"), canon = join(dir, "checkout", "bags");
  for (const b of bags) mkdirSync(join(canon, b), { recursive: true });
  mkdirSync(projections, { recursive: true });
  return { state, projections, canon };
}

describe("projectionRoots — the mirror root splits by origin", () => {
  test("a bag present in the canon source projects back to it, and its wiki beside it", () => {
    const { projections, canon } = tree("lararium", "elyncia");
    const roots = projectionRoots({ projectionRoot: projections, canonBags: canon });
    expect(roots.bagRoot("lararium")).toBe(join(canon, "lararium"));
    expect(roots.bagRoot("elyncia")).toBe(join(canon, "elyncia"));
    expect(roots.sourcedSlugs()).toEqual(["elyncia", "lararium"]);
  });
  test("a house bag with no source dir projects under the projections root, never the state root", () => {
    const { state, projections, canon } = tree("lararium");
    const roots = projectionRoots({ projectionRoot: projections, canonBags: canon });
    expect(roots.bagRoot("notes")).toBe(join(projections, "bags", "notes"));
    expect(roots.bagRoot("notes").startsWith(join(state, "bags"))).toBe(false);
  });
  test("a canon source dir named for the TW5 docs library stands no bag: the slug rests reserved", () => {
    const { projections, canon } = tree("lararium", "tw5-docs");
    const roots = projectionRoots({ projectionRoot: projections, canonBags: canon });
    expect(roots.sourcedSlugs()).toEqual(["lararium"]);
    expect(roots.bagRoot("tw5-docs")).toBe(join(projections, "bags", "tw5-docs"));
  });
  test("a private plane stays under the projections root even where a source dir of its name stands", () => {
    const { projections, canon } = tree("daemon", "kahua");
    const roots = projectionRoots({ projectionRoot: projections, canonBags: canon });
    expect(roots.sourcedSlugs()).toEqual([]);
    expect(isPrivateProjectionSlug("daemon")).toBe(true);
  });
  test("a workspace folder names no face: a face's private planes rest in its own root under faces/, never under bags/ or wikis/", () => {
    expect(isPrivateProjectionSlug("kahua")).toBe(true);
    expect(isPrivateProjectionSlug(`daemon-${TAG}`)).toBe(false);
    // A wiki's one workspace folder (`wikis/<slug>`) holds every seated face's shared document: no `<slug>-<F>` folder stands.
    expect(isPrivateProjectionSlug(`lares-${TAG}`)).toBe(false);
    expect(isPrivateProjectionSlug("elyncia-referee")).toBe(false);
  });
  test("an absent canon source sources nothing: every root stays under the projections root", () => {
    dir = mkdtempSync(join(tmpdir(), "proj-split-"));
    const roots = projectionRoots({ projectionRoot: join(dir, "projections"), canonBags: join(dir, "nowhere") });
    expect(roots.sourcedSlugs()).toEqual([]);
    expect(roots.bagRoot("lararium")).toBe(join(dir, "projections", "bags", "lararium"));
  });
});

describe("the daemon VM's mirrors under distinct state, canon and projection roots", () => {
  test("the daemon working top and kahua receive mirrors; the crossroads, the daemon and control documents remain unmirrored", () => {
    const { state, projections, canon } = tree("crossroads");
    const mirrors = daemonDiskMirrors({ projectionRoot: projections, face: { relation: TAG, segment: "Heron" } });
    const byBag = new Map(mirrors.map((m) => [m.bagId, m.mirrorRoot]));
    expect(byBag.get(wikiSlotUri("daemon", "working"))).toBe(join(projections, "faces", "Heron", "wikis", "daemon"));
    expect(byBag.has(ANSWER_HOME_ID)).toBe(false);
    expect(byBag.get(KAHUA_BAG)).toBe(join(projections, "faces", "Heron", "bags", "kahua"));
    expect(byBag.has(CROSSROADS_DOC_URI)).toBe(false);
    expect(mirrors.some((m) => m.bagId === DAEMON_BAG_ID)).toBe(false);
    for (const root of byBag.values()) expect(root.startsWith(join(state, "bags")) || root.startsWith(join(state, "wikis"))).toBe(false);
    expect(mirrors.some((m) => m.mirrorRoot.startsWith(join(canon, "daemon")))).toBe(false);
  });
  test("the daemon wiki's folder and the kahua stage rest in the face's root, named by its pet name", () => {
    expect(daemonWorkingMirror("/p", { relation: TAG, segment: "Heron" }).mirrorRoot).toBe(join("/p", "faces", "Heron", "wikis", "daemon"));
    expect(kahuaStageMirror("/p", { relation: TAG, segment: "Heron" }).mirrorRoot).toBe(join("/p", "faces", "Heron", "bags", "kahua"));
    expect(() => daemonWorkingMirror("/p", { relation: TAG, segment: "../escape" })).toThrow(/face-segment-separator/);
  });
});

describe("the projector's write lands durably", () => {
  test("an atomic write fsyncs the temp file and the parent dir around the rename", () => {
    dir = mkdtempSync(join(tmpdir(), "proj-fsync-"));
    const calls: string[] = [];
    const { fsyncSync, renameSync } = durableSyncIo;
    durableSyncIo.fsyncSync = (fd) => { calls.push("fsync"); fsyncSync(fd); };
    durableSyncIo.renameSync = (a, b) => { calls.push("rename"); renameSync(a, b); };
    try {
      atomicWriteFileSync(join(dir, "f.mem"), "body", join(dir, "f.mem.tmp"), { mode: 0o600 });
    } finally {
      durableSyncIo.fsyncSync = fsyncSync;
      durableSyncIo.renameSync = renameSync;
    }
    expect(calls).toEqual(["fsync", "rename", "fsync"]);
    expect(statSync(join(dir, "f.mem")).mode & 0o777).toBe(0o600);
    expect(readdirSync(dir)).toEqual(["f.mem"]);
  });

  /** One carrier projected through a real projector, `onSync` standing in for the disk's confirmation. */
  async function project(onSync: (nth: number, file: string) => void): Promise<string> {
    dir = mkdtempSync(join(tmpdir(), "proj-mode-"));
    const file = join(dir, "faces", "Heron", "wikis", "daemon", "ha.ka.ba", "t", "x.mem");
    const { sync } = durableSyncIo;
    let nth = 0;
    durableSyncIo.sync = async (fh) => { onSync(++nth, file); await sync(fh); };
    const projector = new LarDiskProjector({
      mirrors: [daemonWorkingMirror(dir, { relation: TAG, segment: "Heron" })],
      carrierFileFn: async () => ({ ext: ".mem", body: "carrier", defaultRelPath: "ha.ka.ba/t/x.mem" }),
    });
    try {
      await (projector as unknown as { flush(b: string, t: string): Promise<void> }).flush(wikiSlotUri("daemon", "working"), "lar:///ha.ka.ba/t/x");
    } finally { durableSyncIo.sync = sync; }
    return file;
  }

  test("a projected carrier lands at mode 0600, its bytes confirmed before the rename and its folder after", async () => {
    const stood: boolean[] = [];
    const file = await project((_nth, path) => stood.push(existsSync(path)));
    expect(stood).toEqual([false, true]);
    expect(readFileSync(file, "utf-8")).toBe("carrier");
    expect(statSync(file).mode & 0o777).toBe(PROJECTION_FILE_MODE);
  });

  test("a file a hand saves while the disk confirms the projector's bytes stands as the hand left it", async () => {
    const file = await project((nth, path) => { if (nth === 1) writeFileSync(path, "a hand's words"); });
    expect(readFileSync(file, "utf-8")).toBe("a hand's words");
    expect(readdirSync(dirname(file))).toEqual(["x.mem"]);
  });
});
