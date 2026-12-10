/**
 * THE SHORE'S CENSUS — what the disk projector has not settled, named by title before a stop.
 *
 *   C1  a carrier whose reconcile threw reads `failed`, and one the queue still owes when the caller cancels reads
 *       `pending`; each names its bag.                                     control: a projector that drained reads clean
 *   C2  a carrier that throws and then lands leaves the failed set: the latest reconcile counts.
 *   C3  the census rides the shore verb as its own act; a malformed cursor refuses by name.
 *   C4  a file a mirror's checkout never tracked reads by path on the first page (an owed commit); an ignored one
 *       and a committed one read none, a mirror under the projections root (a face pool) reads none, and a checkout
 *       git cannot read lands in `untrackedUnread`, never clean.
 */
import { describe, test, expect, afterEach, vi } from "vitest";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MEME_EXT } from "@lararium/mesh/mirror-paths";
import { LarDiskProjector } from "../src/disk-projector.js";
import { SyncedTree } from "../src/synced-tree.js";
import { answerFloorShore, answerShore, answerShoreSeats, shoreCensus } from "../src/shore-verb.js";
import { existsSync, readFileSync } from "node:fs";
import { checkoutTracking, type CarrierTracking } from "../src/checkout-carriers.js";
import type { TW5Engine } from "@lararium/tw5";

let root = "";
afterEach(() => { if (root) { rmSync(root, { recursive: true, force: true }); root = ""; } });

const BAG = "lares";
const OK = "lar:///ha.ka.ba/probe/census-lands";
const FAILS = "lar:///ha.ka.ba/probe/census-throws";
const HANGS = "lar:///ha.ka.ba/probe/census-waits";

function stand(uris: string[], fileOf: (uri: string) => Promise<{ ext: string; body: string; encoding: "utf8" }>, untrackedAt?: (root: string) => CarrierTracking): LarDiskProjector {
  root = mkdtempSync(join(tmpdir(), "lar-shore-census-"));
  const projector = new LarDiskProjector({
    mirrors: [{ bagId: BAG, mirrorRoot: root }],
    carrierFileFn: fileOf,
    syncedTree: new SyncedTree(join(root, ".projection", "synced-tree")),
    ...(untrackedAt ? { untrackedAt: untrackedAt(root) } : {}),
  });
  const engine = { $tw: { wiki: {
    getTiddler: (title: string) => (uris.includes(title) ? { fields: { title, "$origin-bag": BAG } } : undefined),
    allTitles: () => uris,
    addEventListener: () => {}, removeEventListener: () => {},
  } } } as unknown as TW5Engine;
  projector.start(engine);
  return projector;
}
const renders = async (uri: string) => ({ ext: MEME_EXT, body: `title: ${uri}\n\nbody\n`, encoding: "utf8" as const });

describe("the shore's census", () => {
  test("C1 — a thrown reconcile reads failed, an owed one reads pending, each by title and bag", async () => {
    let release!: () => void;
    const held = new Promise<void>((r) => { release = r; });
    const projector = stand([OK, FAILS, HANGS], async (uri) => {
      if (uri === FAILS) throw new Error("the render fell over");
      if (uri === HANGS) await held;
      return renders(uri);
    });
    await vi.waitFor(() => expect(projector.unsettled().failed).toHaveLength(1));
    const cancel = new AbortController();
    const waiting = shoreCensus(projector, null, cancel.signal);
    cancel.abort();
    const census = await waiting;
    expect(census.drained).toBe(false);
    expect(census.carriers).toEqual([
      { state: "failed", uri: FAILS, bagId: BAG },
      { state: "pending", uri: HANGS, bagId: BAG },
    ]);
    expect(census.carrierCount).toBe(2);
    expect(census.next).toBeNull();
    release();
    await projector.idle();
    await projector.stop();
  });

  test("C1 CONTROL — a projector that drained reads clean", async () => {
    const projector = stand([OK], renders);
    const census = await shoreCensus(projector);
    expect(census).toEqual({ carriers: [], carrierCount: 0, drained: true, next: null });
    await projector.stop();
  });

  test("C2 — a carrier that throws and then lands leaves the failed set", async () => {
    let throws = true;
    const projector = stand([FAILS], async (uri) => { if (throws) throw new Error("not yet"); return renders(uri); });
    await projector.idle();
    expect(projector.unsettled().failed).toEqual([{ uri: FAILS, bagId: BAG }]);
    throws = false;
    await projector.sense([FAILS]);
    await projector.idle();
    expect(projector.unsettled()).toEqual({ pending: [], failed: [] });
    await projector.stop();
  });

  test("C3 — the census rides the shore verb; a malformed cursor refuses by name", async () => {
    const projector = stand([OK], renders);
    expect(await answerShore(projector, { op: "census" })).toMatchObject({ ok: true, op: "census", carriers: [], carrierCount: 0, next: null });
    expect(await answerShore(projector, { op: "census", after: 7 })).toMatchObject({ ok: false, refusal: "shore-answer-incomplete" });
    await projector.stop();
  });

  test("C0b — the census and the list name the overlay entries canon moved under, and name none where none stand", async () => {
    const projector = stand([OK], renders);
    const row = { bag: "lar:///ha.ka.ba/bags/lares", title: "lar:///ha.ka.ba/lares/api/x", base: "a".repeat(64), floor: "b".repeat(64), digest: "d".repeat(64) };
    const ports = { movedUnder: async () => [row] };
    expect(await answerShore(projector, { op: "census" }, undefined, undefined, ports)).toMatchObject({ ok: true, movedUnder: [row], movedUnderCount: 1 });
    expect(await answerShore(projector, { op: "list" }, undefined, undefined, ports)).toMatchObject({ ok: true, movedUnder: [row], movedUnderCount: 1 });
    expect(await answerShore(projector, { op: "census" }, undefined, undefined, { movedUnder: async () => [] })).not.toHaveProperty("movedUnder");
    await projector.stop();
  });

  test("C0b — keep and drop reach the answer door by bag, title and digest; a missing part or a missing door refuses by name", async () => {
    const projector = stand([OK], renders);
    const heard: unknown[] = [];
    const answerMoved = async (act: "keep" | "drop", row: { bag: string; title: string; digest: string }) => { heard.push([act, row]); return { ok: true as const, act, bag: row.bag, title: row.title, base: null, floor: "f".repeat(64) }; };
    const args = { op: "keep", bag: "lar:///ha.ka.ba/bags/lares", title: "lar:///x", base: "d".repeat(64) };
    expect(await answerShore(projector, args, undefined, undefined, { answerMoved })).toMatchObject({ ok: true, op: "keep", title: "lar:///x", floor: "f".repeat(64) });
    expect(heard).toEqual([["keep", { bag: args.bag, title: "lar:///x", digest: "d".repeat(64) }]]);
    expect(await answerShore(projector, { ...args, op: "drop", base: undefined }, undefined, undefined, { answerMoved })).toMatchObject({ ok: false, refusal: "shore-answer-incomplete" });
    expect(await answerShore(projector, args)).toMatchObject({ ok: false, refusal: "floor-moved-none" });
    await projector.stop();
  });

  test("C0b — the floor's shore answers with no projector: `moved` pages by (bag, title), keep/drop/fold reach the door, other ops pass", async () => {
    const rows = Array.from({ length: 40 }, (_, i) => ({ bag: i % 2 ? "lar:///ha.ka.ba/bags/lares" : "lar:///ha.ka.ba/bags/lararium", title: `lar:///t${String(i).padStart(2, "0")}`, base: null, floor: "f".repeat(64), digest: String(i).repeat(64).slice(0, 64) }));
    const ports = { movedUnder: async () => rows };
    const seen: string[] = [];
    let after: string | undefined;
    for (let pages = 0; pages < 5; pages++) {
      const page = await answerFloorShore({ op: "moved", ...(after ? { after } : {}) }, ports) as { moved: typeof rows; movedCount: number; next?: string };
      expect(page.movedCount).toBe(40);
      seen.push(...page.moved.map((r) => `${r.bag} ${r.title}`));
      if (!page.next) break;
      after = page.next;
    }
    expect(seen).toHaveLength(40);
    expect(new Set(seen).size).toBe(40);
    expect(await answerFloorShore({ op: "moved", bag: "lar:///ha.ka.ba/bags/lares" }, ports)).toMatchObject({ movedCount: 20 });
    const answerMoved = async (act: "keep" | "drop" | "fold", row: { bag: string; title: string; digest: string }) => ({ ok: true as const, act, bag: row.bag, title: row.title, base: null, floor: null, ...(act === "fold" ? { path: "/x.mem" } : {}) });
    expect(await answerFloorShore({ op: "fold", bag: "b", title: "t", base: "d" }, { answerMoved })).toMatchObject({ ok: true, op: "fold", path: "/x.mem" });
    expect(await answerFloorShore({ op: "list" }, ports)).toBeNull();
    // The daemon island's seats answer the floor's ops though no projector stands there.
    const seats = { own: null, worn: 0, lit: () => null, litFaces: () => [], floor: ports };
    expect(await answerShoreSeats(seats, { op: "moved" })).toMatchObject({ ok: true, movedCount: 40 });
    expect(await answerShoreSeats(seats, { op: "list" })).toMatchObject({ ok: false, refusal: "no-disk-shore" });
  });

  test("C0b — fold writes the resolved carrier over a checkout canon mirror's file and pins it; any other mirror refuses floor-fold-unavailable", async () => {
    const projector = stand([OK], renders);
    expect(await projector.fold(BAG, OK)).toMatchObject({ ok: false, refusal: "floor-fold-unavailable" });
    await projector.stop();
    root = mkdtempSync(join(tmpdir(), "lar-shore-fold-"));
    const canon = new LarDiskProjector({
      mirrors: [{ bagId: BAG, mirrorRoot: root, canonSource: true } as never],
      carrierFileFn: async (uri) => ({ ext: MEME_EXT, body: `title: ${uri}\n\nthe live edit\n`, encoding: "utf8" as const }),
      syncedTree: new SyncedTree(join(root, ".projection", "synced-tree")),
    });
    const folded = await canon.fold(BAG, OK) as { ok: true; path: string };
    expect(folded.ok).toBe(true);
    expect(existsSync(folded.path)).toBe(true);
    expect(readFileSync(folded.path, "utf8")).toContain("the live edit");
  });

  test("C4 — a file the checkout never tracked reads by path; ignored, committed and pool files read none", async () => {
    const projector = stand([OK], renders, () => checkoutTracking(() => null));
    const git = (...a: string[]): void => {
      const r = spawnSync("git", ["-c", "user.name=Heron", "-c", "user.email=heron@probe.invalid", ...a], { cwd: root, encoding: "utf8", env: { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_"))), GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" } });
      if (r.status !== 0) throw new Error(`git ${a.join(" ")}: ${r.stderr}`);
    };
    git("init", "-q");
    writeFileSync(join(root, ".gitignore"), ".projection/\nheld-out.txt\n");
    writeFileSync(join(root, "held-out.txt"), "ignored on purpose\n");
    git("add", ".gitignore"); git("commit", "-q", "-m", "lar:///probe.ignores.held-out/commit");
    await projector.idle();
    const census = await shoreCensus(projector);
    const file = join(root, "ha.ka.ba", "probe", `census-lands${MEME_EXT}`);
    expect(census.untracked).toEqual([{ path: file, bagId: BAG }]);
    expect(census.untrackedUnread).toBeUndefined();
    expect(await answerShore(projector, { op: "census" })).toMatchObject({ ok: true, untracked: [{ path: file, bagId: BAG }] });
    git("add", "-A"); git("commit", "-q", "-m", "lar:///probe.keeps.the-carrier/commit");
    expect((await shoreCensus(projector)).untracked).toBeUndefined();
    await projector.stop();
    // A mirror under the projections root: the house commits its own pool, so nothing reads owed.
    const pool = stand([OK], renders, (at) => checkoutTracking(() => at));
    git("init", "-q");
    await pool.idle();
    expect((await shoreCensus(pool)).untracked).toBeUndefined();
    await pool.stop();
    // A checkout git cannot read never reads clean.
    const blind = stand([OK], renders, () => checkoutTracking(() => null, () => ({ code: 1, stdout: "", stderr: "spawnSync git ENOENT" })));
    git("init", "-q");
    await blind.idle();
    const unread = await shoreCensus(blind);
    expect(unread.untracked).toBeUndefined();
    expect(unread.untrackedUnread).toEqual([{ root: expect.stringContaining("lar-shore-census-"), why: expect.stringMatching(/git cannot run in this runtime/) }]);
    await blind.stop();
  });
});
