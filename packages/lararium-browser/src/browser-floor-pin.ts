/**
 * browser-floor-pin — the browser vessel's binding of the ONE floor accept seam (`@lararium/mesh` `floor-pin`).
 *
 * The place accepts the floor (w26-floor-lane#/the-vessel-pin): the browser reads the same accept record, from the place's own
 * daemon document, and decides status and accept through the same mesh functions the node calls. Only the substrate forks:
 *
 *   · `home`     — the place's daemon document (the floor record's), as the boot found it; none found refuses
 *                  `floor-state-unread` by name; the floor key (`floorKey`) gates each write, never a read;
 *   · `entries`     — the hearth's porch answer (`GET <origin>/floor/<AID>`), read by the mesh's own entry reader;
 *   · `fetchCas` — this vessel's OPFS CAS, then the porch's (`<origin>/cas/<cid>`); every byte re-hashes in the mesh;
 *   · `stage`    — the OPFS CAS the wiki islands read, so the next island boot resolves the accepted floor;
 *   · `mount`    — the vessel rewrites each recipe's floor entry in the floor document every island syncs (`publishMounts`, the
 *                  mesh's `publishFloorMounts`), and each island swaps its `@floor` read-face on that document's change, its
 *                  blobs resolving through the island's CID shore (road step-5b §B); only an island the floor moved code
 *                  under carries the reboot-pending alert, in its own temp. A binding with no `publishMounts` keeps the alert alone.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/w26-floor-lane#/the-vessel-pin
 */
import {
  acceptFloorRelease,
  readFloorStatus,
  type FloorAcceptOutcome,
  type FloorPinHome,
  type FloorPinPorts,
  type FloorRemount,
  type FloorStatus,
  type FloorMountMove,
} from "@lararium/mesh/floor-pin";
import { floorAnswerEntries } from "@lararium/mesh/floor-answer";
import { FloorUnavailable, type FloorKeyRefusal } from "@lararium/mesh/floor-registry";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { OPFS_CAS_DIR, readCasBlobFromOpfs } from "./browser-genesis.js";
import { sayCasArrived } from "./browser-cas-arrivals.js";
import { holdOpfs } from "./opfs-hold.js";
import { floorNexusOf, porchOriginOf } from "./browser-floor-read.js";

/** A floor door the browser cannot run, and why. */
export interface BrowserFloorRefusal {
  readonly ok: false;
  readonly refusal: "floor-no-nexus" | "floor-state-unread" | "floor-no-genesis" | "floor-porch-silent" | "floor-unavailable";
  readonly detail: string;
}

export interface BrowserFloorBinding {
  /** The place's daemon document the boot found, or null where none stands yet. */
  readonly home:            () => FloorPinHome | null;
  /** The floor key's answer: null where it stands, else the refusal every write takes. */
  readonly floorKey:        () => FloorKeyRefusal | null;
  /** The Nexus the page holds for this hearth, pin-spelled (hex of the AID's UTF-8). */
  readonly nexusPin:        string | null | undefined;
  readonly baseUrl:         string;
  readonly genesisManifest: string | null;
  /** The blob ids every mount needs, off this vessel's island (`floorRequiredBlobIds`). */
  readonly requiredBlobIds: readonly string[];
  readonly raiseAlert:      (remount: Extract<FloorRemount, { act: "alert" }>) => Promise<readonly string[]> | readonly string[];
  /** Rewrite each recipe's floor entry onto the accepted floor; answers each entry it moved, and each island swaps on the change. */
  readonly publishMounts?:    (manifest: string) => Promise<readonly FloorMountMove[]>;
  readonly fetchFn?:        typeof fetch;
  /** The local CAS: OPFS by default. */
  readonly readLocal?:      (cid: string) => Promise<Uint8Array | null>;
  readonly writeLocal?:     (blobs: ReadonlyArray<{ readonly cid: string; readonly bytes: Uint8Array }>) => Promise<void>;
}

/** Write blobs into the OPFS CAS the wiki islands read, each keyed by its CID. */
async function writeBlobsOpfs(blobs: ReadonlyArray<{ readonly cid: string; readonly bytes: Uint8Array }>): Promise<void> {
  const root = await navigator.storage.getDirectory();
  const cas = await root.getDirectoryHandle(OPFS_CAS_DIR, { create: true });
  for (const { cid, bytes } of blobs) {
    const fileH = await cas.getFileHandle(cid, { create: true }) as FileSystemFileHandle & { createWritable(): Promise<FileSystemWritableFileStream> };
    await holdOpfs(async () => {
      const w = await fileH.createWritable();
      try { await w.write(bytes.slice()); } finally { await w.close(); }
    });
  }
  sayCasArrived(blobs.map(({ cid }) => cid));
}

/** Bind the browser's substrate to the floor pin ports, or say why it cannot. */
export function browserFloorPorts(b: BrowserFloorBinding): (FloorPinPorts & { readonly alerted: string[] }) | BrowserFloorRefusal {
  const nexus = floorNexusOf(b.nexusPin);
  const origin = porchOriginOf(b.baseUrl);
  if (nexus === null || origin === null) return { ok: false, refusal: "floor-no-nexus", detail: "no Nexus AID is known for this hearth: the URL carries no floor card, and no face joined here names one" };
  const home = b.home();
  if (home === null) return { ok: false, refusal: "floor-state-unread", detail: "this vessel found no daemon document for its place yet, so it holds no accept to read or move" };
  if (b.genesisManifest === null) return { ok: false, refusal: "floor-no-genesis", detail: "this vessel's genesis seed names no floor" };
  const doFetch = b.fetchFn ?? globalThis.fetch.bind(globalThis);
  const readLocal = b.readLocal ?? readCasBlobFromOpfs;
  const alerted: string[] = [];
  return {
    alerted,
    home, nexus, genesisManifest: b.genesisManifest, requiredBlobIds: b.requiredBlobIds, floorKey: b.floorKey,
    entries: async () => {
      const res = await doFetch(`${origin}/floor/${nexus}`);
      if (!res.ok) throw new Error(`floor-porch-silent: the porch answered ${res.status}`);
      const opened = floorAnswerEntries(await res.json(), nexus);
      if ("refusal" in opened) throw new Error(`floor-porch-silent: ${opened.refusal}`);
      return opened.entries;
    },
    fetchCas: async (cid) => {
      const local = await readLocal(cid).catch(() => null);
      if (local && sha256HexBytesSync(local) === cid) return local;
      const res = await doFetch(`${origin}/cas/${cid}`).catch(() => null);
      return res?.ok ? new Uint8Array(await res.arrayBuffer()) : null;
    },
    stage: async (blobs) => { await (b.writeLocal ?? writeBlobsOpfs)(blobs); },
    mount: {
      floorSwap: b.publishMounts !== undefined,
      // Each island follows its own entry: one the floor moved code under raises the reboot alert in its own temp.
      ...(b.publishMounts ? { swap: async (manifest: string) => { await b.publishMounts!(manifest); } } : {}),
      alert: async (remount) => { alerted.push(...await b.raiseAlert(remount)); },
    },
  };
}

/** `floor status` on the browser: the same mesh read the node runs. */
export async function browserFloorStatus(b: BrowserFloorBinding): Promise<({ readonly ok: true } & FloorStatus) | BrowserFloorRefusal> {
  const ports = browserFloorPorts(b);
  if ("refusal" in ports) return ports;
  try { return { ok: true, ...(await readFloorStatus(ports)) }; }
  catch (e) { return { ok: false, refusal: "floor-porch-silent", detail: e instanceof Error ? e.message : String(e) }; }
}

/** `floor accept` on the browser: the same mesh decision, the outcome and the live wikis the alert reached. */
export async function browserFloorAccept(b: BrowserFloorBinding, target?: string):
  Promise<(FloorAcceptOutcome & { readonly alerted: readonly string[] }) | BrowserFloorRefusal> {
  const ports = browserFloorPorts(b);
  if ("refusal" in ports) return ports;
  try { return { ...(await acceptFloorRelease(ports, target)), alerted: ports.alerted }; }
  catch (e) {
    // A shut floor key refuses by its own name: the read stands, and the write waits for the unlock.
    if (e instanceof FloorUnavailable) return { ok: false, refusal: "floor-unavailable", detail: e.message };
    return { ok: false, refusal: "floor-porch-silent", detail: e instanceof Error ? e.message : String(e) };
  }
}
