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
import { verifyCidBytes } from "@lararium/mesh/cas-transit";
import { FLOOR_INDEX_MIME, floorIndexEnvelopeCids } from "@lararium/mesh/floor-manifest";
import { CoalesceSeat } from "@lararium/mesh/nalu";
import { holdOpfs, OpfsReleased, opfsReleased } from "./opfs-hold.js";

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
      await holdOpfs(async () => {
        const w = await (fileH as FileSystemFileHandle & { createWritable(): Promise<FileSystemWritableFileStream> }).createWritable();
        try { await w.write(bytes.slice()); } finally { await w.close(); }
      });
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

type CasFileHandle = FileSystemFileHandle & {
  createWritable(): Promise<FileSystemWritableFileStream>;
  createSyncAccessHandle?(): Promise<{ truncate(n: number): void; write(b: ArrayBufferView, o?: { at?: number }): number; flush(): void; close(): void }>;
};

/** Ask the house until it answers: a dropped connection or a 5xx says nothing of the blob, so the lane asks again. A 4xx answers. */
async function houseAnswer(url: string, signal: AbortSignal): Promise<Response> {
  for (;;) {
    const res = await fetch(url, { signal }).catch((err: unknown) => { if (signal.aborted) throw err; return null; });
    if (res !== null && res.status < 500) return res;
    // clockless: P — the pause spaces the asks; the house's own answer ends them.
    await new Promise<void>((resolve) => { setTimeout(resolve, HOUSE_ASK_PACE_MS); });
    signal.throwIfAborted();
  }
}
/** The space between two asks of a house that gave no answer. */
const HOUSE_ASK_PACE_MS = 500;

/** The name of the empty file that says one genesis inventory's floor envelopes all landed verified: a digest of the inventory. */
export const fillMark = (manifest: GenesisCasManifest): string =>
  `filled-${sha256HexBytesSync(new TextEncoder().encode(manifest.blobs.map(({ cid }) => cid).sort().join("\n")))}`;

/** Write one blob's bytes: the worker's sync handle where it opens (no swap file per write), else the async writable. */
async function writeCasFile(fileH: CasFileHandle, bytes: Uint8Array): Promise<void> {
  await holdOpfs(async () => {
    if (typeof fileH.createSyncAccessHandle === "function") {
      const sync = await fileH.createSyncAccessHandle().catch(() => null);
      if (sync) {
        try {
          if (opfsReleased()) throw new OpfsReleased();
          sync.truncate(0);
          let at = 0;
          while (at < bytes.byteLength) { const n = sync.write(bytes.subarray(at), { at }); if (n <= 0) throw new Error("[browser-genesis] the OPFS sync handle wrote no bytes"); at += n; }
          sync.flush();
          return;
        } finally { sync.close(); }
      }
    }
    const w = await fileH.createWritable();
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
 * tampered named byte rejects boot. Returns the count written. Blobs drain
 * `GENESIS_CAS_IN_FLIGHT` at a time.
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
  const ensure = async (cid: string, what: string, signal: AbortSignal): Promise<void> => {
    let existing: Uint8Array | null = null;
    try { existing = await readCasFileBytes(await cas.getFileHandle(cid)); } catch { /* absent → fetch below */ }
    if (existing && sha256HexBytesSync(existing) === cid) return;
    const res = await houseAnswer(`${base}/cas/${cid}`, signal);
    if (!res.ok) throw new Error(`[browser-genesis] genesis CAS fetch of ${what} ${cid} → HTTP ${res.status}`);
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (sha256HexBytesSync(bytes) !== cid) throw new Error(`[browser-genesis] genesis CAS fetch of ${what} ${cid} failed content-address verification`);
    await writeCasFile(await cas.getFileHandle(cid, { create: true }) as CasFileHandle, bytes);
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
  const owed = names.has(mark) ? [...envelopes].filter((envelope) => !names.has(envelope)) : envelopes;
  await fillCounted(owed, (envelope, signal) => ensure(envelope, "the floor envelope", signal));
  if (!names.has(mark)) await cas.getFileHandle(mark, { create: true });
  console.log(`[browser-genesis] OPFS CAS: fetched ${written} blob(s) by CID from ${base}/cas`);
  return written;
}

/** The slice of a FileSystemFileHandle the CAS read touches. `createSyncAccessHandle` exists only inside
 *  a dedicated worker; on the main thread and on older engines the property reads absent. */
export interface CasFileHandleLike {
  getFile(): Promise<{ arrayBuffer(): Promise<ArrayBuffer> }>;
  createSyncAccessHandle?(): Promise<{
    getSize(): number;
    read(buffer: ArrayBufferView, options?: { at?: number }): number;
    close(): void;
  }>;
}

/** Read content-addressed bytes by CID from the OPFS CAS. Null if absent/unavailable.
 *  This IS the worker's resolveByCid shore (OPFS origin-shared, no IPC). */
export async function readCasBlobFromOpfs(cid: string): Promise<Uint8Array | null> {
  let bytes: Uint8Array | null;
  try {
    const root  = await navigator.storage.getDirectory();
    const cas   = await root.getDirectoryHandle(OPFS_CAS_DIR);
    const fileH = await cas.getFileHandle(cid);
    bytes = await readCasFileBytes(fileH as unknown as CasFileHandleLike);
  } catch {
    return null;
  }
  if (bytes && !verifyCidBytes(bytes, cid)) throw new Error(`corrupt-bytes: CID mismatch for ${cid}`);
  return bytes;
}

/**
 * Read one CAS file's bytes — the sync leg where the handle offers it, the async read where it does not.
 *
 * Inside the island's dedicated worker `createSyncAccessHandle` reads the immutable blob straight into a
 * buffer with no lock dance and no File object. The main thread, and an engine without the handle, take
 * `getFile().arrayBuffer()`. A sync handle the platform refuses (another writer holds the file, a private
 * window) falls to the same async read: the floor stands under both legs, and the CID proves the bytes.
 */
export function readCasFileBytes(fileH: CasFileHandleLike): Promise<Uint8Array | null> {
  return holdOpfs(() => readCasFileBytesHeld(fileH));
}

async function readCasFileBytesHeld(fileH: CasFileHandleLike): Promise<Uint8Array | null> {
  if (typeof fileH.createSyncAccessHandle === "function") {
    let sync: Awaited<ReturnType<NonNullable<CasFileHandleLike["createSyncAccessHandle"]>>> | null = null;
    try {
      sync = await fileH.createSyncAccessHandle();
    } catch {
      sync = null;
    }
    if (sync) {
      // A span whose handle opened across a release closes it unread: the realm lets go as soon as the open lands.
      if (opfsReleased()) { sync.close(); throw new OpfsReleased(); }
      try {
        const out = new Uint8Array(sync.getSize());
        let at = 0;
        while (at < out.byteLength) {
          const n = sync.read(out.subarray(at), { at });
          if (n <= 0) break;
          at += n;
        }
        return at === out.byteLength ? out : out.subarray(0, at);
      } finally {
        sync.close();
      }
    }
  }
  const file = await fileH.getFile();
  return new Uint8Array(await file.arrayBuffer());
}

// ── CID helper ────────────────────────────────────────────────────────────────

/**
 * Derive a CIDv1 (sha2-256, raw, base32) from bytes — a content-addressed cache key.
 */
export function genesisCidFromBytes(bytes: Uint8Array): string {
  return cidV1Sha256(bytes);
}
