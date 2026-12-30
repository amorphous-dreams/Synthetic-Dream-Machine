/**
 * browser-genesis — browser genesis byte SOURCE (the OPFS CAS byte plane).
 *
 * The oracle CRDT itself rides the ONE isomorphic intake (`materializeGenesisIsland`
 * in @lararium/mesh `genesis-intake`): the browser vessel materializes it FRESH from
 * the plain-data seed under the deterministic doc id, or reloads the persisted one by
 * find-first from IndexedDB — node-parity, no binary import, no merge-into-
 * stale reconcile. This file keeps ONLY the genuinely-
 * browser byte SOURCE: the OPFS content-addressed store (engine + plugin bytes by CID,
 * fetched over HTTP by the seed-derived inventory, read by the worker via resolveByCid).
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/browser-genesis
 */

// The narrow subpaths, never the mesh barrel: the page's mirror reads the OPFS store through this module (`@lararium/browser/page`).
import { cidV1Sha256, sha256HexBytesSync } from "@lararium/mesh/crypto";
import { casBlobEntries, type CasBlobLike, type GenesisCasManifest } from "@lararium/mesh/cas";
import { casPackHeader, casPackIndex, gatherCasPack, type PackGathered } from "@lararium/mesh/cas-pack";
import { verifyCidBytes } from "@lararium/mesh/cas-transit";
import { FLOOR_INDEX_MIME, floorIndexEnvelopeCids } from "@lararium/mesh/floor-manifest";
import { CoalesceSeat } from "@lararium/mesh/nalu";
import { sayCasArrived } from "./browser-cas-arrivals.js";
import { holdOpfs } from "./opfs-hold.js";

// ── OPFS content-addressed store (CAS) — engine + plugin bytes by CID ──────────
//
// The breath path: heavy immutable engine bytes (TW5 core + plugin tiddlers) live here,
// keyed by sha256 (CID), written once by the vessel on genesis-load and pulled by each
// worker via resolveByCid — NEVER CRDT-synced over the port. OPFS is origin-shared, so a
// worker reads what the main thread wrote. Canon: lararium-identity#the-oracle-plane.

export const OPFS_CAS_DIR = "cas";

/** Write each blob entry to the OPFS CAS, keyed by its sha256 (CID). No-ops if OPFS is
 *  unavailable. Returns the count written. */
export async function writeBlobsToCasOpfs(
  blobs: Record<string, CasBlobLike>,
): Promise<number> {
  let written = 0;
  try {
    const root = await navigator.storage.getDirectory();
    const cas  = await root.getDirectoryHandle(OPFS_CAS_DIR, { create: true });
    for (const { cid, bytes } of casBlobEntries(blobs)) {
      const fileH = await cas.getFileHandle(cid, { create: true });
      await writeCasFile(fileH, bytes);
      written += 1;
    }
    console.log(`[browser-genesis] OPFS CAS: wrote ${written} blob(s) by CID`);
  } catch {
    // OPFS unavailable — the worker falls back to oracle-doc blobs.
  }
  return written;
}

/**
 * How many genesis CAS blobs one boot fetches, verifies and writes at once (clockless D: a count, never a clock). The first boot
 * pulls ~9600 blobs; walked one at a time it spent ~55 s on round trips and per-file writer setup, and a count of this depth
 * keeps the host's connection pool and the OPFS writer busy without opening every file at once.
 */
export const GENESIS_CAS_IN_FLIGHT = 32;

/**
 * Run `each` over `cids` on the nalu coalesce seat's counted lanes: at most `GENESIS_CAS_IN_FLIGHT` fly, and each lane frees
 * on its own completion, so one silent fetch holds one lane and never the rest. The first refusal settles the seat: nothing
 * new starts, every flying fetch's signal aborts, and the fill rejects with that refusal.
 */
async function fillCounted(cids: Iterable<string>, each: (cid: string, signal: AbortSignal) => Promise<void>): Promise<void> {
  let failed: { readonly err: unknown } | null = null;
  const seat: CoalesceSeat<string> = new CoalesceSeat<string>({
    lanes: GENESIS_CAS_IN_FLIGHT,
    run: (cid, signal) => each(cid, signal),
    yieldPort: () => Promise.resolve(),
    report: (err) => { if (failed === null) { failed = { err }; void seat.settle(); } },
  });
  for (const cid of cids) seat.mark(cid);
  await seat.idle();
  if (failed !== null) throw (failed as { readonly err: unknown }).err;
}

/** Ask the house until it answers whole: a connection dropped at any byte, or a 5xx, says nothing of the blob, so the lane asks again. A 4xx answers, and so
 * does a web page: a host that sends its home page for an address it does not know holds no such body. */
async function houseAnswer(url: string, signal?: AbortSignal): Promise<{ readonly status: number | string; readonly bytes: Uint8Array | null }> {
  for (;;) {
    try {
      const res = await fetch(url, signal ? { signal } : {});
      if (res.ok && /^text\/html\b/i.test(res.headers.get("content-type") ?? "")) return { status: `${res.status} with a web page`, bytes: null };
      if (res.ok) return { status: res.status, bytes: new Uint8Array(await res.arrayBuffer()) };
      if (res.status < 500) return { status: res.status, bytes: null };
    } catch (err) { if (signal?.aborted) throw err; }
    // clockless: P — the pause spaces the asks; the house's own answer ends them.
    await new Promise<void>((resolve) => { setTimeout(resolve, HOUSE_ASK_PACE_MS); });
    signal?.throwIfAborted();
  }
}
/** The space between two asks of a house that gave no answer. */
const HOUSE_ASK_PACE_MS = 500;

/**
 * The name of the file that says one genesis inventory's fill ended, each page verified: a digest of the inventory. Its lines name the
 * pages the house held no bytes for, so a return asks for none of them here; the island that opens such a page asks for it again.
 */
export const fillMark = (manifest: GenesisCasManifest): string =>
  `filled-${sha256HexBytesSync(new TextEncoder().encode(manifest.blobs.map(({ cid }) => cid).sort().join("\n")))}`;

/** Write one blob whole. For files this small a sync access handle costs Chromium three to four times this, and Firefox the same. */
function writeCasFile(fileH: FileSystemFileHandle, bytes: Uint8Array): Promise<void> {
  return holdOpfs(async () => {
    const w = await (fileH as FileSystemFileHandle & { createWritable(): Promise<FileSystemWritableFileStream> }).createWritable();
    try { await w.write(bytes.slice()); } finally { await w.close(); }
  });
}

/**
 * Fetch each CAS blob named by the seed-derived logical inventory over HTTP (`baseUrl`/cas/<cid>)
 * and write it to the OPFS CAS — the browser face of the byte SOURCE the genesis CRDT
 * does not carry (mirrors the node `mirrorGenesisCasFs`). The genesis static host
 * serves genesis/seed.json + genesis/cas/<cid>; the worker later resolves each by
 * the SAME cid via readCasBlobFromOpfs. Existing files are re-verified before reuse;
 * fetched bytes are verified before they enter OPFS. A missing, unavailable, or
 * tampered named blob rejects boot, and so does a tampered page. A PAGE THE HOUSE DOES NOT HOLD STOPS NO START: a seed may name
 * canon's pages and ship only some, so a page the house answers 4xx or with a web page, or leaves out of the pack, stays travelling. Returns the count written. Blobs drain
 * `GENESIS_CAS_IN_FLIGHT` at a time.
 *
 * A FIRST VISIT TAKES ONE PACK (`cas-pack`): a browser pays milliseconds for each request and each file, and a floor names
 * thousands. The pack lands as one file once every member in it hashes to its CID.
 *
 * THE FILL MARK (`fillMark`) spares a return visit the whole re-hash. It lands once every floor envelope stands verified, so an
 * envelope named in the store under it reads as held by its name alone; each island read hashes those bytes against their CID,
 * and one that fails falls through to the house (`browserCidShore`). A store with no mark verifies every envelope.
 */
export async function fetchGenesisCasToOpfs(
  manifest: GenesisCasManifest,
  baseUrl:  string,
): Promise<number> {
  let written = 0;
  const base = baseUrl.replace(/\/$/, "");
  const root = await navigator.storage.getDirectory();
  const cas  = await root.getDirectoryHandle(OPFS_CAS_DIR, { create: true });
  const ensure = async (cid: string, what: string, signal: AbortSignal, unheld?: (cid: string) => void): Promise<void> => {
    let existing: Uint8Array | null = null;
    try { existing = await readCasFileBytes(await cas.getFileHandle(cid)); } catch { /* absent → fetch below */ }
    if (existing && sha256HexBytesSync(existing) === cid) return;
    const { status, bytes } = await houseAnswer(`${base}/cas/${cid}`, signal);
    if (!bytes && unheld) { unheld(cid); return; }
    if (!bytes) throw new Error(`[browser-genesis] genesis CAS fetch of ${what} ${cid} → HTTP ${status}`);
    if (sha256HexBytesSync(bytes) !== cid) throw new Error(`[browser-genesis] genesis CAS fetch of ${what} ${cid} failed content-address verification`);
    await writeCasFile(await cas.getFileHandle(cid, { create: true }), bytes);
    written += 1;
  };
  await fillCounted(manifest.blobs.map((b) => b.cid), (cid, signal) => ensure(cid, "the blob", signal));
  // THE FLOOR'S ENVELOPES REST WHERE ISLANDS READ THEM (floor-design §18 G3), as the node mirror copies them: each envelope a
  // genesis record index names, fetched by its own CID and re-hashed.
  const envelopes = new Set<string>();
  for (const { cid, mimeType } of manifest.blobs) {
    if (mimeType !== FLOOR_INDEX_MIME) continue;
    const index = await readCasFileBytes(await cas.getFileHandle(cid));
    if (!index) throw new Error(`[browser-genesis] the genesis record index ${cid} rests in no OPFS CAS file`);
    for (const envelope of floorIndexEnvelopeCids(index, cid)) envelopes.add(envelope);
  }
  const mark = fillMark(manifest);
  const names = new Set<string>();
  for await (const name of (cas as unknown as { keys(): AsyncIterable<string> }).keys()) names.add(name);
  const kept = names.has(mark) ? new TextDecoder().decode(await readCasFileBytes(await cas.getFileHandle(mark))) : null;
  const travelling = new Set(kept?.split("\n").filter((cid) => cid !== "") ?? []);
  const owedNow = async (): Promise<string[]> => {
    const packed = await packsHeld(cas);
    return [...envelopes].filter((envelope) => !packed.has(envelope) && !travelling.has(envelope) && !(names.has(mark) && names.has(envelope)));
  };
  let owed = await owedNow();
  if (owed.length > PACK_WORTH) {
    // One body for all of them. A house that serves no pack answers a 4xx, or a page of its own, and the files travel one by one.
    const { bytes } = await houseAnswer(`${base}/pack`);
    const index = bytes && casPackIndex(bytes);
    if (bytes && index) {
      for (const [cid, [start, end]] of index) {
        if (sha256HexBytesSync(bytes.subarray(start, end)) !== cid) throw new Error(`[browser-genesis] the genesis pack's member ${cid} failed content-address verification`);
      }
      const name = `${PACK_PREFIX}${mark}`;
      await writeCasFile(await cas.getFileHandle(name, { create: true }), bytes);
      await namePack(cas, name);
      packBytes.delete(name);
      written += index.size;
      // The pack holds every page the house holds, so what it leaves out travels.
      for (const envelope of await owedNow()) travelling.add(envelope);
      owed = [];
    }
  }
  await fillCounted(owed, (envelope, signal) => ensure(envelope, "the floor envelope", signal, (cid) => { travelling.add(cid); }));
  const ended = [...travelling].sort().join("\n");
  if (kept !== ended) await writeCasFile(await cas.getFileHandle(mark, { create: true }), new TextEncoder().encode(ended));
  console.log(`[browser-genesis] OPFS CAS: fetched ${written} blob(s) by CID from ${base}/cas${travelling.size > 0 ? `; ${travelling.size} page(s) have not arrived` : ""}`);
  return written;
}

/** Beyond this many owed envelopes one pack costs a visit less than single files. */
const PACK_WORTH = 256;
const PACK_PREFIX = "pack-";
interface HeldPack { readonly name: string; readonly start: number; readonly end: number }
/** This realm's reading of the packs in the store: where each member rests. The bytes stay while the engine has room for them. */
const packIndex = new Map<string, HeldPack>();
const packBytes = new Map<string, WeakRef<Uint8Array>>();
const packReads = new Map<string, Promise<Uint8Array>>();

/** One pack's bytes, read whole once however many ask together. */
async function packWhole(cas: FileSystemDirectoryHandle, name: string): Promise<Uint8Array> {
  const held = packBytes.get(name)?.deref();
  if (held) return held;
  let read = packReads.get(name);
  if (!read) {
    read = cas.getFileHandle(name).then(readCasFileBytes).finally(() => { packReads.delete(name); });
    packReads.set(name, read);
  }
  const bytes = await read;
  packBytes.set(name, new WeakRef(bytes));
  return bytes;
}

/** The file that names every pack the store holds, one a line. A reader asks for it by name, so a miss never lists the folder. */
const PACK_LIST = "packs";
async function packNames(cas: FileSystemDirectoryHandle): Promise<string[]> {
  const fileH = await cas.getFileHandle(PACK_LIST).catch((err: unknown) => { if ((err as Error).name === "NotFoundError") return null; throw err; });
  return fileH ? new TextDecoder().decode(await readCasFileBytes(fileH)).split("\n").filter((name) => name !== "") : [];
}

/** Add `name` to the pack list, once its pack rests whole. One writer at a time across every realm of the origin. */
async function namePack(cas: FileSystemDirectoryHandle, name: string): Promise<void> {
  await navigator.locks.request("lares:cas-packs", async () => {
    const names = new Set(await packNames(cas)).add(name);
    await writeCasFile(await cas.getFileHandle(PACK_LIST, { create: true }), new TextEncoder().encode([...names].join("\n")));
  });
}

/** Every member of every pack the store holds; a pack this realm has not met opens now. */
async function packsHeld(cas: FileSystemDirectoryHandle): Promise<ReadonlyMap<string, HeldPack>> {
  for (const name of await packNames(cas)) {
    if (packBytes.has(name)) continue;
    for (const [cid, [start, end]] of casPackIndex(await packWhole(cas, name)) ?? []) packIndex.set(cid, { name, start, end });
  }
  return packIndex;
}

/** One stored blob: from a pack where one holds it, else from its own file. */
async function readStored(cas: FileSystemDirectoryHandle, cid: string): Promise<Uint8Array> {
  const packed = async (): Promise<Uint8Array | null> => {
    const at = packIndex.get(cid);
    return at ? (await packWhole(cas, at.name)).slice(at.start, at.end) : null;
  };
  return await packed()
    ?? await cas.getFileHandle(cid).then(readCasFileBytes, async (absent) => { await packsHeld(cas); const late = await packed(); if (late) return late; throw absent; });
}

/**
 * EVERY PAGE A FLOOR NAMES AND THE STORE LACKS, IN ONE ASK (`CidReader.gather`): the house's pack lands as one file of the members that
 * hash to their names, and any island of the origin reads them there. The islands take turns, so the next one finds what the first
 * one brought. Answers the ones that never came. A house that answers no pack leaves every one to its own ask.
 */
export async function gatherCasToOpfs(cids: readonly string[], origin: string, doFetch?: typeof fetch): Promise<PackGathered> {
  return navigator.locks.request("lares:cas-gather", async () => {
    const cas = await (await navigator.storage.getDirectory()).getDirectoryHandle(OPFS_CAS_DIR, { create: true });
    return await gatherCasPack(await lackedInOpfs(cids), origin, async (members) => {
      const header = casPackHeader(members), name = `${PACK_PREFIX}${sha256HexBytesSync(header)}`;
      await writeCasFile(await cas.getFileHandle(name, { create: true }), new Uint8Array(await new Blob([header, ...members.map(([, bytes]) => bytes)] as BlobPart[]).arrayBuffer()));
      await namePack(cas, name);
      sayCasArrived(members.map(([cid]) => cid));
    }, doFetch) ?? { lacks: new Set<string>(), whole: false };
  });
}

/** Which of `cids` the store holds in no pack and no file, by name: no body opens. */
export async function lackedInOpfs(cids: readonly string[]): Promise<readonly string[]> {
  const cas = await (await navigator.storage.getDirectory()).getDirectoryHandle(OPFS_CAS_DIR, { create: true });
  const packed = await packsHeld(cas), files = new Set<string>();
  for await (const name of (cas as unknown as { keys(): AsyncIterable<string> }).keys()) files.add(name);
  return cids.filter((cid) => !packed.has(cid) && !files.has(cid));
}

/** Rest one verified body in the store under its own CID. */
export async function landCasBlobInOpfs(cid: string, bytes: Uint8Array): Promise<void> {
  const cas = await (await navigator.storage.getDirectory()).getDirectoryHandle(OPFS_CAS_DIR, { create: true });
  await writeCasFile(await cas.getFileHandle(cid, { create: true }), bytes);
  sayCasArrived([cid]);
}

/** The store's folder, held once opened: a floor names thousands of pages, and each opening asks the browser's own process twice. */
let casFolder: Promise<FileSystemDirectoryHandle> | null = null;
const openCasFolder = (): Promise<FileSystemDirectoryHandle> =>
  casFolder = navigator.storage.getDirectory().then((root) => root.getDirectoryHandle(OPFS_CAS_DIR));

/** Read content-addressed bytes by CID from the OPFS CAS. Null if absent/unavailable.
 *  This IS the worker's resolveByCid shore (OPFS origin-shared, no IPC). A read that finds nothing asks once more through the
 *  folder opened afresh, since a store cleared and made again answers nothing through the folder held before. */
export async function readCasBlobFromOpfs(cid: string): Promise<Uint8Array | null> {
  const held = casFolder;
  const through = async (folder: Promise<FileSystemDirectoryHandle>): Promise<Uint8Array | null> => {
    try { return await readStored(await folder, cid); } catch { return null; }
  };
  const bytes = (held ? await through(held) : null) ?? await through(held === casFolder ? openCasFolder() : casFolder!);
  if (bytes && !verifyCidBytes(bytes, cid)) throw new Error(`corrupt-bytes: CID mismatch for ${cid}`);
  return bytes;
}

/** Read one CAS file's bytes under the realm's hold. A sync access handle costs Chromium five times this, and Firefox seventeen. */
export function readCasFileBytes(fileH: { getFile(): Promise<{ arrayBuffer(): Promise<ArrayBuffer> }> }): Promise<Uint8Array> {
  return holdOpfs(async () => new Uint8Array(await (await fileH.getFile()).arrayBuffer()));
}

// ── CID helper ────────────────────────────────────────────────────────────────

/**
 * Derive a CIDv1 (sha2-256, raw, base32) from bytes — a content-addressed cache key.
 */
export function genesisCidFromBytes(bytes: Uint8Array): string {
  return cidV1Sha256(bytes);
}
