/**
 * The vessel's CAS dirs are fixed at CONSTRUCTION: no content read touches process.env afterward, and the corpus store
 * rides inside the record's `cas` as its second tier.
 *
 *   C1  a pool's content reader reads the one `cidDir` the vessel handed it; setting LAR_CAS after construction changes
 *       nothing (control: the same blob in the handed dir answers).
 *   C2  the island worker's CAS path and the pool read no env (source witness over the two files).
 *   C3  the corpus tier: a record's `cas` resolver (the vessel's `makeNodeCasResolver`) answers a blob from the corpus
 *       dir after the runtime dir misses (control: with no corpus dir the same cid misses).
 */
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { nodeContentReader } from "../src/vessel-island-pool.js";
import { createHash } from "node:crypto";
import { casFetchReading, corpusCasDirFromEnv, makeNodeCasResolver } from "../src/node-cas.js";

const made: string[] = [];
const tmp = (): string => { const d = mkdtempSync(join(tmpdir(), "cas-construction-")); made.push(d); return d; };
afterEach(() => { for (const d of made.splice(0)) rmSync(d, { recursive: true, force: true }); delete process.env["LAR_CAS"]; });

const CID = "sha256:" + "ab".repeat(32);
const BYTES = new Uint8Array([1, 2, 3]);

describe("the CAS dirs are fixed at construction", () => {
  test("C1 — LAR_CAS set after the reader was built changes nothing", async () => {
    const handed = tmp(), late = tmp();
    mkdirSync(handed, { recursive: true });
    writeFileSync(join(late, CID), BYTES);
    const read = nodeContentReader(handed, {});
    process.env["LAR_CAS"] = late;
    expect(await read(CID)).toBeNull();
    // control: the blob in the handed dir answers
    writeFileSync(join(handed, CID), BYTES);
    expect(await read(CID)).toEqual(BYTES);
  });

  test("C2 — the pool and the island worker's CAS path read no env", () => {
    for (const f of ["vessel-island-pool.ts", "sovereign-island-model.ts"]) {
      const src = readFileSync(join(import.meta.dirname, "..", "src", f), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
      expect(src.includes("process" + ".env"), f).toBe(false);
    }
  });

  test("C5 — a session island's spawn is handed no CAS dir; a wiki island's is", async () => {
    const { VesselIslandPool } = await import("../src/vessel-island-pool.js");
    const wh = await import("../src/worker-handle.js");
    const src = readFileSync(join(import.meta.dirname, "..", "src", "vessel-island-pool.ts"), "utf8");
    expect(/nodeSpawnSessionWorker\(workerUrl, options\.caps\)/.test(src)).toBe(true);
    expect(/nodeSpawnWikiWorker\(workerUrl, options\.caps, casData\b/.test(src)).toBe(true);
    expect(typeof VesselIslandPool).toBe("function"); expect(typeof wh.nodeSpawnSessionWorker).toBe("function");
  });

  test("C6 — open-node-vessel derives the CAS dir once: casDirForStorage( appears a single time", () => {
    const src = readFileSync(join(import.meta.dirname, "..", "src", "open-node-vessel.ts"), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    expect(src.split("casDirForStorage(").length - 1).toBe(1);
  });

  test("C7 — cas-fetch: a corrupt local file with good shore bytes reads fetched:true; a sound local or corpus hit reads fetched:false", async () => {
    const good = new TextEncoder().encode("the bytes the address names");
    const cid = "sha256:" + createHash("sha256").update(good).digest("hex");
    const runtime = tmp(), corpus = tmp();
    const shore = { discover: async () => ["herm"], fetchBlock: async () => good };
    const dirs = { cidDir: runtime, corpusCasDir: corpus };
    const resolve = makeNodeCasResolver({ ...dirs, shore });
    writeFileSync(join(runtime, cid), new TextEncoder().encode("rotted at rest"));
    expect(await casFetchReading(cid, dirs, resolve)).toEqual({ held: true, fetched: true, bytes: good.byteLength });
    // the write-through repaired the file, so the next read holds it locally
    expect(await casFetchReading(cid, dirs, resolve)).toEqual({ held: true, fetched: false, bytes: good.byteLength });
    // CONTROL: a sound corpus-tier hit fetched nothing
    const other = new TextEncoder().encode("a staged carrier body");
    const otherCid = "sha256:" + createHash("sha256").update(other).digest("hex");
    writeFileSync(join(corpus, otherCid), other);
    expect(await casFetchReading(otherCid, dirs, resolve)).toEqual({ held: true, fetched: false, bytes: other.byteLength });
    // CONTROL: absent everywhere with no shore holder is a miss
    const none = makeNodeCasResolver({ ...dirs, shore: { discover: async () => [], fetchBlock: async () => null } });
    expect(await casFetchReading("sha256:" + "00".repeat(32), dirs, none)).toEqual({ held: false, fetched: false, bytes: 0 });
  });

  test("C3 — the record's cas answers from the corpus dir as its second tier", async () => {
    const cid = "sha256:" + createHash("sha256").update(BYTES).digest("hex");
    const runtime = tmp(), corpus = tmp();
    writeFileSync(join(corpus, cid), BYTES);
    expect(await makeNodeCasResolver({ cidDir: runtime, corpusCasDir: corpus, shore: null })(cid)).toEqual(BYTES);
    // control: with no corpus dir handed, the same cid misses
    expect(await makeNodeCasResolver({ cidDir: runtime, corpusCasDir: null, shore: null })(cid)).toBeNull();
  });

  test("C4 — corpusCasDirFromEnv is the one env read, made by the vessel at construction", () => {
    const d = tmp();
    process.env["LAR_CAS"] = d;
    expect(corpusCasDirFromEnv()).toBe(d);
  });

  test("C5 — with no LAR_CAS, the corpus CAS rests in the vessel's replica cache hearth/vessel/replica/cas, never a classless <root>/cas", () => {
    const saved = { cas: process.env["LAR_CAS"], root: process.env["LAR_ROOT"] };
    try {
      delete process.env["LAR_CAS"];
      process.env["LAR_ROOT"] = "/iso-house";
      expect(corpusCasDirFromEnv()).toBe("/iso-house/hearth/vessel/replica/cas");
    } finally {
      if (saved.cas === undefined) delete process.env["LAR_CAS"]; else process.env["LAR_CAS"] = saved.cas;
      if (saved.root === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = saved.root;
    }
  });
});
