// opened-store — read every document a STOPPED vessel's store rests, opened through the vessel itself.
//
// A store rests every document as SEALED pieces, one directory to a document under the hive that holds it
// (`hives/<home>/pieces/<document address>/…`, packages/lararium-node/src/hive-files.ts), so the raw files say which
// documents rest and nothing of what they hold. This reader takes those names, stands the floor in the calling process,
// seats custody over the root's own homes, opens the node key and the vessel's face under the published TEST route,
// composes the vessel over the root's own store with that route as its boot ward, and opens every named document through
// the vessel's Repo. It then tears the composition down, releases the floor and unseats every seat it took, so a
// caller's process ends clean.
//
// One reader for every suite: custody-door K1 (node:test) and the root e2e set (vitest) both import it. The root
// must hold no live daemon (the floor claims the store), and its custody must open under TEST_PASSPHRASE.
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { TEST_PASSPHRASE } from "./test-custody-route.mjs";

const repo = fileURLToPath(new URL("../", import.meta.url));
const nodeDist = (file) => pathToFileURL(join(repo, "packages/lararium-node/dist/src", file)).href;

/** The built node package, as both callers load it. */
export const loadNode = () => import(nodeDist("index.js"));

/**
 * The address of every document whose pieces rest in some hive of the store at `storageDir`, each named once. Pieces
 * rest and travel by LOCK: `pieces/<lock>/` holds them, and `locks/<document>/<lock>` notes which document a lock drawn
 * apart from its address belongs to. A pieces directory no other document claims carries its own address. A directory
 * whose lock two documents claim names them both.
 */
export function restedAddresses(storageDir) {
  const list = (dir) => { try { return readdirSync(dir); } catch (e) { if (e.code === "ENOENT") return []; throw e; } };
  const address = (name) => /^[0-9a-f]{64}$/.test(name);
  const held = new Set(), claims = new Map();
  for (const home of list(join(storageDir, "hives"))) {
    const at = join(storageDir, "hives", home);
    for (const lock of list(join(at, "pieces"))) if (address(lock) && list(join(at, "pieces", lock)).length > 0) held.add(lock);
    for (const doc of list(join(at, "locks"))) {
      for (const lock of list(join(at, "locks", doc))) if (address(doc) && address(lock)) claims.set(lock, (claims.get(lock) ?? new Set()).add(doc));
    }
  }
  return [...new Set([...held].flatMap((lock) => [...(claims.get(lock) ?? [lock])]))].sort();
}

/** How long one document may take to open before the read refuses it by name. */
const OPEN_BOUND_MS = 30_000;

/**
 * Every document `root`'s stopped store rests, opened through the vessel: `{ docs: [{ id, doc }], rested, released }`, where
 * `rested` counts the documents the hive files name and the store still keeps. `released` names those whose pieces the
 * composing vessel let go before they opened. A document the store keeps and the vessel refuses throws, by name.
 */
export async function openedStored(root, { node: given, wikiId = "lararium", hostId = "opened-store-reader" } = {}) {
  const node = given ?? await loadNode();
  const prior = process.env.LAR_ROOT;
  process.env.LAR_ROOT = root;
  try {
    const storageDir = node.larDataDir();
    const rested = restedAddresses(storageDir);
    const { documentIdAt } = await import(pathToFileURL(join(repo, "packages/lararium-mesh/dist/automerge-repo.js")).href);
    const floor = await node.standNodeFloor(storageDir);
    let vessel = null;
    try {
      const homes = node.vesselCustodyHomes();
      const holder = node.makeCustodyHolder({ io: new node.FsCustodyIo(homes), homes });
      node.seatCustody(holder);
      const route = [{ kind: "passphrase", passphrase: TEST_PASSPHRASE }];
      const key = await holder.unlock(route);
      if (key.reading !== "opens") throw new Error(`opened-store: the test route opens no node key (${key.reading})`);
      const faces = (await holder.unlockFaces(route)).filter((r) => r.reading === "opens").map((r) => r.ordinal);
      if (faces.length === 0) throw new Error("opened-store: the test route opens no face");
      node.setMountedFace(faces[0]);
      if (!node.sovereignStands()) throw new Error("opened-store: the reader composes no sovereign vessel");
      // The unlock's own route rides the composition as its boot ward, as the custody door's recomposition hands it.
      node.seatWardGatherer(async () => route);
      vessel = await node.openNodeVessel({ hostId, floor, bootWard: node.wardCredential(route), wikiId, storageDir, genesisDir: join(root, "genesis"), rootDir: root });
      await vessel.daemon.workerEa;
      const docs = [], released = [];
      for (const address of rested) {
        const id = documentIdAt(address);
        let timer;
        const bound = new Promise((_, refuse) => { timer = setTimeout(() => refuse(new Error(`no answer in ${OPEN_BOUND_MS}ms`)), OPEN_BOUND_MS); });
        try { docs.push({ id, doc: (await Promise.race([vessel.repo.find(`automerge:${id}`), bound])).doc() }); }
        catch (e) {
          // A document whose pieces left the store while the vessel composed is one the store keeps no longer.
          if (restedAddresses(storageDir).includes(address)) throw new Error(`opened-store: the vessel opens no rested document ${id}`, { cause: e });
          released.push(id);
        }
        finally { clearTimeout(timer); }
      }
      return { docs, rested: rested.length - released.length, released };
    } finally {
      if (vessel !== null) await vessel.teardown();
      await floor.release();
      node.seatCustody(null);
      node.seatWardGatherer(null);
      node.setMountedFace(undefined);
    }
  } finally {
    if (prior === undefined) delete process.env.LAR_ROOT; else process.env.LAR_ROOT = prior;
  }
}

/** A document as plain JSON: each Automerge string wrapper reads as its string. */
const plain = (doc) => JSON.parse(JSON.stringify(doc, (_k, v) => (v !== null && typeof v === "object" && typeof v.val === "string" && Object.keys(v).length === 1 ? v.val : v)));

/**
 * The same reading in a process of its own: `node tools/opened-store.mjs <root> <out.json>` writes `{ docs, rested }` (each document as plain JSON) and exits. A vitest caller reads through this child: the reader seats
 * process-wide custody, a mounted face and a ward gatherer, and the store's holder, and a child that exits takes every
 * one of them with it, so nothing the reading took outlives it inside the test worker.
 */
export async function openedStoredApart(root) {
  const { spawn } = await import("node:child_process");
  const { mkdtempSync, readFileSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const dir = mkdtempSync(join(tmpdir(), "opened-store-"));
  const out = join(dir, "read.json");
  try {
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url), root, out], { stdio: ["ignore", "ignore", "pipe"], env: { ...process.env, LAR_ROOT: root } });
    let err = "";
    child.stderr?.on("data", (d) => { err += String(d); });
    const code = await new Promise((resolve) => child.once("exit", resolve));
    if (code !== 0) throw new Error(`opened-store: the reader exited ${code}: ${err.slice(-2000)}`);
    return JSON.parse(readFileSync(out, "utf8"));
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [root, out] = process.argv.slice(2);
  const { writeFileSync } = await import("node:fs");
  const read = await openedStored(root);
  writeFileSync(out, JSON.stringify({ docs: read.docs.map(({ id, doc }) => ({ id, doc: plain(doc) })), rested: read.rested, released: read.released }));
  process.exit(0);
}
