/**
 * BASE FROM GIT (face-pools A5) — after a re-found the synced tree names no base, and the pool's HEAD stands in for one.
 *
 * The synced tree rests in `hearth/checkpoints/projection`, which a re-found clears; a face pool under
 * `faces/<pet name>/` outlives it with its git history. Read with no base, every edited file reaches the
 * capture door naming no base. Read with the pool's HEAD as the base, each state resolves:
 *
 *   G1 disk equals HEAD, records equal HEAD    → the base pins (both legs)
 *   G2 records moved, disk equals HEAD         → the records project
 *   G3 records equal HEAD, disk moved          → the projector hands the file to capture over HEAD (disk moved); the ingest
 *                                                leg lands the disk's words
 *   G4 both moved                              → the projector hands the file to capture over HEAD (both moved, never
 *                                                without a base); the ingest gate answers `conflict` `both-moved`
 *   G5 a file whose record the house does not hold → no base pins from HEAD: the projector pins nothing, and the wave lands
 *                                                the file (records absent) rather than echoing HEAD into a pinned base
 *   G6 a file outside any pool, or a pool with no `.git`, reads no HEAD and spawns no git
 */
import { describe, test, expect, beforeAll, afterAll } from "vitest";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { carrierHash } from "@lararium/mesh/crypto";
import { digestsEqual } from "@lararium/mesh/agile-digest";
import { ShoreRig, RIG_BAG, coreBlobSkip } from "./shore-rig.js";
import { syncedTreeKey } from "../src/synced-tree.js";
import { candidatesOf, fileToUriForSource, listSourceFiles, scanFiles, settleIngest } from "../src/ingest-scan.js";
import { ownerRootHeads, poolHeads, walledGit } from "../src/pool-head.js";
import type { GitRun } from "../src/watch-core.js";

const DISK_EDIT = "A HAND WROTE THIS LINE IN THE POOL.";
const RECORDS_EDIT = "THE RECORDS TOOK THIS LINE IN THE WIKI.";
const addLine = (text: string, line: string): string => text.replace(/\n! ([^\n]*)\n/, (m) => `${m}\n${line}\n`);

/** Git in the pool, walled: no caller `GIT_*`, an empty global config, no system config. */
function git(cwd: string, ...args: string[]): string {
  const env: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) if (v !== undefined && !k.startsWith("GIT_")) env[k] = v;
  env["GIT_CONFIG_GLOBAL"] = "/dev/null";
  env["GIT_CONFIG_NOSYSTEM"] = "1";
  const r = spawnSync("git", args, { cwd, env, encoding: "utf8" });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
  return r.stdout;
}

describe.skipIf(coreBlobSkip)("after a re-found, the pool's HEAD stands in for the cleared base", () => {
  let rig: ShoreRig;
  let A: string, B: string, C: string, D: string;
  const E = "lar:///ha.ka.ba/lares/api/pono/a-carrier-the-house-never-held";
  const wikiSays = (uri: string, words: string): boolean =>
    rig.titlesOf(uri).some((t) => String((rig.engine.$tw as unknown as { wiki: { getTiddler(t: string): { fields: Record<string, unknown> } } }).wiki.getTiddler(t).fields["text"] ?? "").includes(words));

  /** One unattended wave over the whole pool, as the watch core's settle sends it, reading HEAD where no base stands. */
  async function poolWave() {
    const scan = scanFiles(rig.scratch, listSourceFiles(rig.bagDir)!, RIG_BAG, rig.tree, fileToUriForSource(rig.scratch, rig.bagDir), poolHeads(rig.bagDir));
    const settled = await settleIngest({ source: rig.bagDir, toBag: RIG_BAG, candidates: candidatesOf(scan.entries), did: "did:test", unattended: true }, rig.tree, rig.submitWave);
    await rig.land();
    return { scan, settled };
  }

  beforeAll(async () => {
    rig = await ShoreRig.stand(4);
    [A, B, C, D] = rig.uris as [string, string, string, string];
    await rig.ingest();
    await rig.boot();
    await rig.rest();
    // A file the house never took: its record stands nowhere, though the pool's history holds it.
    rig.write(E, rig.read(C).replaceAll(C.slice("lar:///".length), E.slice("lar:///".length)));
    // The pool's history: every file as the last sitting left it.
    git(rig.bagDir, "init", "-q");
    git(rig.bagDir, "add", "-A");
    git(rig.bagDir, "-c", "user.name=Heron", "-c", "user.email=heron@face.invalid", "commit", "-q", "-m", "lar:///pool.closes.the-sitting/lock — the sitting closes");
    // While the vessel rests: the records move under B and D, a hand moves the files of C and D.
    for (const uri of [B, D]) {
      const slot = rig.titlesOf(uri).find((t) => t.includes("#/")) ?? uri;
      const held = (rig.engine.$tw as unknown as { wiki: { getTiddler(t: string): { fields: Record<string, unknown> } } }).wiki.getTiddler(slot)!;
      const text = `${String(held.fields["text"] ?? "")}\n\n${RECORDS_EDIT}`;
      // The wiki the projector renders, and the bag the island's gate weighs, both take the edit.
      await rig.save(slot, text);
      const { ...fields } = held.fields;
      await rig.store.put({ tiddler: { ...fields, title: slot, text } }, { kind: "operator-import", sessionId: "base-from-git" });
    }
    for (const uri of [C, D]) rig.write(uri, addLine(rig.read(uri), DISK_EDIT));
    // THE RE-FOUND: the synced tree comes back empty.
    rig.newTree();
  });
  afterAll(async () => { await rig?.close(); });

  test("the projecting leg: G1 pins, G2 projects, G3 and G4 go to capture over HEAD, G5 pins nothing", async () => {
    await rig.boot({ extra: { baseFromGit: poolHeads(rig.bagDir) } });
    // G3 and G4 alone reach the capture door, and each names HEAD's blob as its base: never a file without one.
    expect(rig.captures.map((c) => c.uri).sort()).toEqual([C, D].sort());
    for (const uri of [C, D]) {
      const head = poolHeads(rig.bagDir)(rig.fileOf(uri))!;
      const moved = rig.captures.find((c) => c.uri === uri)!;
      expect(moved.base?.disk).toBe(carrierHash(head.body));
      expect(head.body).not.toContain(DISK_EDIT);
    }
    // G3 moved the disk alone (the records still render what HEAD says); G4 moved both sides.
    const c3 = rig.captures.find((c) => c.uri === C)!;
    const c4 = rig.captures.find((c) => c.uri === D)!;
    expect(digestsEqual(c3.records!, c3.base!.disk)).toBe(true);
    expect(digestsEqual(c4.records!, c4.base!.disk)).toBe(false);
    // The rig's door refuses: both files keep the hand's words.
    expect(rig.read(D)).toContain(DISK_EDIT);
    // G1: the untouched carrier pins its base.
    expect(rig.tree.base(syncedTreeKey(RIG_BAG, A))).not.toBeNull();
    // G2: the records' edit reached the file.
    expect(rig.read(B)).toContain(RECORDS_EDIT);
    // G3: the hand's edit stays on disk, and no base pins over a refused capture.
    expect(rig.read(C)).toContain(DISK_EDIT);
    expect(rig.tree.base(syncedTreeKey(RIG_BAG, C))).toBeNull();
    // G5: no record, no base.
    expect(rig.tree.base(syncedTreeKey(RIG_BAG, E))).toBeNull();
    await rig.rest();
  });

  test("the ingest leg after a second re-found: G1 pins from HEAD, G3 ingests, G4 answers conflict both-moved, G5 lands rather than pins", async () => {
    rig.newTree();
    const { scan, settled } = await poolWave();
    const record = (uri: string) => scan.entries.find((r) => r.uri === uri)!;
    // Each record the pool holds rides with HEAD's base and says so.
    expect(record(A).syncedHash).toBe(carrierHash(poolHeads(rig.bagDir)(rig.fileOf(A))!.body));
    expect((record(A) as { headBase?: boolean }).headBase).toBe(true);
    // G1: the disk equals HEAD and the records match it: an echo, and the base pins there.
    expect(settled.named.get(A)?.["decision"]).toBe("noop");
    const pinned = rig.tree.base(syncedTreeKey(RIG_BAG, A));
    expect(pinned?.disk).toBe(record(A).diskHash);
    // G3: the records stand at HEAD and the disk moved: the hand's words land.
    expect(settled.named.get(C)?.["decision"]).toBe("ingest");
    expect(wikiSays(C, DISK_EDIT)).toBe(true);
    // G4: both moved past HEAD: the ingest gate answers conflict, never `no-base`, and nothing lands.
    expect(settled.conflicts.map((c) => c.uri)).toEqual([D]);
    expect(settled.named.get(D)?.["reason"]).toBe("both-moved");
    expect(wikiSays(D, DISK_EDIT)).toBe(false);
    // G5: the house holds no record under E, so HEAD names no base for it: the file lands as an arrival, never as an echo.
    expect(settled.named.get(E)?.["decision"]).toBe("ingest");
    expect(rig.titlesOf(E).length).toBeGreaterThan(0);
  });
});

describe.skipIf(coreBlobSkip)("HEAD vouches for no bytes the house never writes", () => {
  test.each([
    ["damaged bytes", Buffer.from([0x74, 0x69, 0x74, 0x6c, 0x65, 0x3a, 0x20, 0x78, 0x0a, 0x0a, 0xff, 0xfe, 0xe9, 0x20, 0x80])],
    ["letters outside NFC", Buffer.from("title: x\n\nh\u006f\u0304ku\n", "utf8")],
  ])("RED a file of %s, committed as the sitting closed and read by no page, keeps every byte when its page gets saved; CONTROL: a file of the house's own takes the save", async (_, bytes) => {
    const rig = await ShoreRig.stand(2);
    try {
      const [own, unread] = rig.uris as [string, string];
      await rig.ingest();
      await rig.boot();
      await rig.rest();
      writeFileSync(rig.fileOf(unread), bytes);
      git(rig.bagDir, "init", "-q");
      git(rig.bagDir, "add", "-A");
      git(rig.bagDir, "-c", "user.name=Heron", "-c", "user.email=heron@face.invalid", "commit", "-q", "-m", "lar:///pool.closes.the-sitting/lock — the sitting closes");
      for (const uri of [own, unread]) await rig.save(rig.titlesOf(uri).find((t) => t.includes("#/")) ?? uri, RECORDS_EDIT);
      rig.newTree();
      await rig.boot({ extra: { baseFromGit: poolHeads(rig.bagDir) } });
      expect(readFileSync(rig.fileOf(unread)).equals(bytes), "the bytes nobody read stay as they were left").toBe(true);
      expect(rig.captures.map((c) => c.uri), "the capture door hears of them").toEqual([unread]);
      expect(rig.read(own)).toContain(RECORDS_EDIT);
    } finally { await rig.close(); }
  });
});

describe("G6 — no pool, no HEAD", () => {
  test("a face's pool and a realm's tree each answer for their own files; a folder beside them reads none", () => {
    const root = mkdtempSync(path.join(tmpdir(), "owner-roots-"));
    try {
      const file = (owner: string): string => path.join(root, owner, "wikis", "herm", "page.mem");
      for (const owner of ["faces/kai", "realms/herm", "cache/kai"]) {
        mkdirSync(path.dirname(file(owner)), { recursive: true });
        writeFileSync(file(owner), `words of ${owner}`);
        const at = path.join(root, owner);
        git(at, "init", "-q"); git(at, "add", "-A");
        git(at, "-c", "user.name=probe", "-c", "user.email=probe@probe.invalid", "commit", "-q", "-m", "closes");
      }
      const heads = ownerRootHeads(() => root);
      expect(["faces/kai", "realms/herm", "cache/kai"].map((owner) => heads(file(owner))?.body ?? null)).toEqual(["words of faces/kai", "words of realms/herm", null]);
    } finally { rmSync(root, { recursive: true, force: true }); }
  });

  let scratch: string;
  beforeAll(() => { scratch = mkdtempSync(path.join(tmpdir(), "lar-base-from-git-")); });
  afterAll(() => { rmSync(scratch, { recursive: true, force: true }); });

  test("a pool with no .git, and a file outside the pool, read no HEAD and spawn no git", () => {
    const pool = path.join(scratch, "faces", "Heron");
    const file = path.join(pool, "wiki", "Room 4.tid");
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, "title: Room 4\n\nwords\n");
    const runs: string[][] = [];
    const spy: GitRun = (args) => { runs.push([...args]); return { code: 1, stdout: "", stderr: "" }; };
    expect(poolHeads(pool, spy)(file)).toBeNull();
    mkdirSync(path.join(pool, ".git"));
    expect(poolHeads(pool, spy)(path.join(scratch, "elsewhere.tid"))).toBeNull();
    expect(runs).toEqual([]);
  });

  test("RED a sound body beside a damaged .meta reads no HEAD at all; CONTROL: a sound pair reads both, a lone body reads itself", () => {
    const pool = path.join(scratch, "faces", "Tern"), at = (name: string): string => path.join(pool, "wiki", name);
    mkdirSync(path.join(pool, "wiki"), { recursive: true });
    for (const name of ["hurt.txt", "pair.txt", "lone.txt"]) writeFileSync(at(name), "words");
    writeFileSync(at("hurt.txt.meta"), Buffer.from([0x74, 0x61, 0x67, 0x73, 0x3a, 0x20, 0xff, 0xfe]));
    writeFileSync(at("pair.txt.meta"), "tags: kept");
    git(pool, "init", "-q");
    git(pool, "add", "-A");
    git(pool, "-c", "user.name=Tern", "-c", "user.email=tern@face.invalid", "commit", "-q", "-m", "lar:///pool.closes.the-sitting/lock — x");
    expect(["hurt.txt", "pair.txt", "lone.txt"].map((name) => poolHeads(pool)(at(name)))).toEqual([null, { body: "words", meta: "tags: kept" }, { body: "words" }]);
  });

  test("a file HEAD never held reads no HEAD", () => {
    const pool = path.join(scratch, "faces", "Egret");
    mkdirSync(path.join(pool, "wiki"), { recursive: true });
    writeFileSync(path.join(pool, "wiki", "kept.tid"), "title: kept\n\nwords\n");
    git(pool, "init", "-q");
    git(pool, "add", "-A");
    git(pool, "-c", "user.name=Egret", "-c", "user.email=egret@face.invalid", "commit", "-q", "-m", "lar:///pool.closes.the-sitting/lock — x");
    const fresh = path.join(pool, "wiki", "fresh.tid");
    writeFileSync(fresh, "title: fresh\n\nwords\n");
    expect(poolHeads(pool)(fresh)).toBeNull();
    expect(poolHeads(pool)(path.join(pool, "wiki", "kept.tid"))?.body).toBe("title: kept\n\nwords\n");
  });
});

describe("HEAD reads by commit", () => {
  let scratch: string;
  beforeAll(() => { scratch = mkdtempSync(path.join(tmpdir(), "lar-base-by-commit-")); });
  afterAll(() => { rmSync(scratch, { recursive: true, force: true }); });

  const commit = (pool: string): void => {
    git(pool, "add", "-A");
    git(pool, "-c", "user.name=Ibis", "-c", "user.email=ibis@face.invalid", "commit", "-q", "-m", "lar:///pool.closes.the-sitting/lock — x");
  };
  /** A committed pool of `n` files, one with a sidecar, and a git that counts its spawns. */
  function stand(name: string, n: number) {
    const pool = path.join(scratch, name);
    mkdirSync(path.join(pool, "wiki"), { recursive: true });
    const files = Array.from({ length: n }, (_, i) => path.join(pool, "wiki", `Room ${i}.tid`));
    files.forEach((f, i) => writeFileSync(f, `title: Room ${i}\n\nʻōlelo ${i} 🜂\n`));
    writeFileSync(`${files[0]}.meta`, "tags: kept\n");
    git(pool, "init", "-q");
    commit(pool);
    const runs: string[] = [];
    const counting: GitRun = (...run) => { runs.push(run[0][0]!); return walledGit(...run); };
    return { pool, files, runs, counting };
  }

  test("a scan of N no-base files starts git once, for one batch", () => {
    const { pool, files, runs, counting } = stand("Ibis", 6);
    const tree = { baseAt: () => null } as unknown as Parameters<typeof scanFiles>[3];
    const scan = scanFiles(pool, files, RIG_BAG, tree, (_root, f) => `lar:///ha.ka.ba/ibis/${path.basename(f)}`, poolHeads(pool, counting));
    expect(runs).toEqual(["cat-file"]);
    expect(scan.entries.map((r) => r.headBase)).toEqual(files.map(() => true));
    expect(scan.entries.map((r) => r.syncedHash)).toEqual(scan.entries.map((r) => r.diskHash));
  });

  test("a commit lists its files once across passes, a file it never held starts no git, and a moved HEAD reads at the next pass", () => {
    const { pool, files, runs, counting } = stand("Avocet", 3);
    const heads = poolHeads(pool, counting);
    const absent = path.join(pool, "wiki", "never.tid");
    for (const f of [...files, ...files]) heads(f);
    expect(runs).toEqual(["ls-tree", ...files.map(() => "cat-file")]);
    // A wave of new pages, each its own pass as the projector reconciles them.
    for (let i = 0; i < 20; i++) { heads.endPass?.(); expect(heads(path.join(pool, "wiki", `new ${i}.tid`))).toBeNull(); }
    expect(runs).toHaveLength(1 + files.length);
    expect(heads(files[0]!)).toEqual({ body: "title: Room 0\n\nʻōlelo 0 🜂\n", meta: "tags: kept\n" });
    expect(heads(absent)).toBeNull();
    writeFileSync(files[1]!, "title: Room 1\n\nmoved\n");
    writeFileSync(absent, "title: never\n\narrived\n");
    commit(pool);
    heads.endPass?.();
    expect(heads(absent)?.body).toBe("title: never\n\narrived\n");
    expect(heads(files[1]!)?.body).toBe("title: Room 1\n\nmoved\n");
  });

  test("a batch git could not run holds no verdict", () => {
    const { pool, files } = stand("Stilt", 1);
    let broken = true;
    const heads = poolHeads(pool, (...run) => (broken && run[0][0] === "cat-file" ? { code: 1, stdout: "", stderr: "" } : walledGit(...run)));
    expect(heads(files[0]!)).toBeNull();
    broken = false;
    expect(heads(files[0]!)).not.toBeNull();
  });
});
