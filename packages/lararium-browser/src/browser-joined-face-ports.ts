/**
 * browser-joined-face-ports — the browser's ports for mesh `joinedFaceAuth`: each lit sibling's gate input, read over IndexedDB.
 *
 * The decision lives in mesh (`@lararium/mesh/joined-face-auth`), one code path for the node and the browser; this file
 * supplies reads and no logic. Each face reads off its own records: its ordinal off the face index, its anchors off its
 * overlay in the boot record, its persona-KEL chain off the board of ITS OWN island (a joined face's overlay names the island
 * its landing seeded; a face founded here seats on the vessel's own island), its atom and address secret off its own custody
 * records. An overlay whose custody tree left this browser holds no index entry, and the log names it skipped.
 */
import type { Repo } from "@automerge/automerge-repo";
import type { JoinedFaceAuthPorts } from "@lararium/mesh/joined-face-auth";
import type { DeviceDelegationTiddler } from "@lararium/mesh/device-delegation";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import { admittedJoineeIsland } from "@lararium/mesh/nexus-identity";
import { materializeSharedLarDoc, personaKelBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { personaKelChainForPrefix } from "@lararium/mesh/persona-kel-board";
import { faceCustodyHeld, faceGroupDigest, readFaceIndexEntries } from "./browser-face-custody.js";
import { readBrowserFaceAddressSecret, requireBrowserFaceAtomSeed } from "./browser-face-atom.js";
import { loadBrowserFaceAnchor } from "./browser-face-anchor.js";

/** The pins one face's overlay in the boot record carries, which its gate input reads. */
export interface BrowserFaceOverlayPins {
  readonly personaGroupId?: string;
  readonly meshCabalDocIdHex?: string;
  readonly signerDid?: string;
  readonly personaKelPrefix?: string;
  readonly deviceEdge?: DeviceDelegationTiddler;
  readonly hearthGatePubKey?: string | null;
  readonly hearthIsland?: { readonly kind: string; readonly scope: string } | null;
}

export interface BrowserJoinedFaceSeat {
  readonly idbName: string;
  readonly repo: Repo;
  /** Every face's overlay the boot record holds, by PersonaGroup (`faces`). */
  readonly overlays: Readonly<Record<string, BrowserFaceOverlayPins>>;
  /** The ordinal the composition wears: its gate input comes from the boot itself, never from here. */
  readonly mounted: number;
  /** The island a face founded on this browser seats its chain on (the vessel's own). */
  readonly ownIsland: string;
  readonly vesselVerifyingKey: string;
  /** Whether the composition still stands for this face's read (the caller's opening). */
  readonly current: (ordinal: number) => boolean;
  readonly log: (line: string) => void;
}

/** The island one face's persona-KEL chain rests on: the island its landing seeded, or the vessel's own for a face founded here. */
export function faceIslandOf(overlay: BrowserFaceOverlayPins, ownIsland: string, vesselVerifyingKey: string): string {
  return overlay.hearthIsland
    ? admittedJoineeIsland({ hearthGatePubKey: overlay.hearthGatePubKey ?? null, hearthIslandKind: overlay.hearthIsland.kind,
      hearthIslandScope: overlay.hearthIsland.scope, ownVesselKey: vesselVerifyingKey })
    : ownIsland;
}

/** The ports `joinedFaceAuth` reads for this browser vessel: the face index and the overlays read once, at the call. */
export async function browserJoinedFacePorts(seat: BrowserJoinedFaceSeat): Promise<JoinedFaceAuthPorts> {
  const entries = await readFaceIndexEntries(seat.idbName);
  const byDigest = new Map<string, BrowserFaceOverlayPins & { readonly personaGroupId: string }>();
  for (const [group, overlay] of Object.entries(seat.overlays)) byDigest.set(await faceGroupDigest(group), { ...overlay, personaGroupId: group });
  // EACH ORDINAL NAMES ITS FACE through the index entry's group digest; a tombstone holds its place and names none.
  const faceAt = new Map<number, BrowserFaceOverlayPins & { readonly personaGroupId: string }>();
  entries.forEach((entry, ordinal) => { const overlay = entry ? byDigest.get(entry.group) : undefined; if (overlay) faceAt.set(ordinal, overlay); });
  const placed = new Set([...faceAt.values()].map((o) => o.personaGroupId));
  for (const group of Object.keys(seat.overlays)) {
    if (!placed.has(group)) seat.log(`joined face ${group} skipped: its custody tree left this browser`);
  }
  // THE CHAIN READS OFF ITS FACE'S OWN ISLAND: the prefix names the face, and the face names the island.
  const islandOfPrefix = new Map<string, string>();
  for (const overlay of faceAt.values()) {
    if (overlay.personaKelPrefix) islandOfPrefix.set(overlay.personaKelPrefix, faceIslandOf(overlay, seat.ownIsland, seat.vesselVerifyingKey));
  }
  return {
    ordinals: () => entries.flatMap((entry, ordinal) => (entry ? [ordinal] : [])),
    mounted: seat.mounted,
    current: seat.current,
    unlocked: async (ordinal) => { const face = faceAt.get(ordinal); return face !== undefined && faceCustodyHeld(seat.idbName, face.personaGroupId); },
    anchors: async (ordinal) => {
      const face = faceAt.get(ordinal);
      if (!face) return null;
      return { personaGroupId: face.personaGroupId, meshCabalDocIdHex: face.meshCabalDocIdHex ?? "",
        ...(face.signerDid ? { signerDid: face.signerDid } : {}), ...(face.personaKelPrefix ? { personaKelPrefix: face.personaKelPrefix } : {}),
        ...(face.deviceEdge ? { deviceEdge: face.deviceEdge } : {}) };
    },
    anchor: (group) => loadBrowserFaceAnchor(seat.idbName, group),
    chain: async (prefix) => {
      const island = islandOfPrefix.get(prefix);
      if (island === undefined) return null;
      const board = await materializeSharedLarDoc(seat.repo, personaKelBoardDocUrl(island), "board:persona-kel");
      return personaKelChainForPrefix(board.doc(), prefix);
    },
    // A face whose atom record stands absent refuses by name (`requireBrowserFaceAtomSeed`), and the log carries that name.
    atomSeed: (group) => requireBrowserFaceAtomSeed(seat.idbName, group),
    atomKey: (seed, group) => faceAtomKeyFromSeed(seed, group).key,
    addressSecret: (group) => readBrowserFaceAddressSecret(seat.idbName, group),
    log: seat.log,
  };
}
