/**
 * browser-joined-face-ports — the browser's ports for mesh `joinedFaceAuth`: each lit sibling's gate input, read over IndexedDB.
 *
 * The decision lives in mesh (`@lararium/mesh/joined-face-auth`), one code path for the node and the browser; this file
 * supplies reads and no logic. Each face reads off its own records: its ordinal off the face index, its anchors off its
 * overlay in the boot record, its persona-KEL chain off the board of ITS OWN island (a joined face's overlay names the island
 * its landing seeded; a face founded here seats on the vessel's own island), its atom and address secret off its own custody
 * records. An overlay whose custody tree left this browser holds no index entry, and the log names it skipped.
 */
import type { AutomergeUrl, Repo } from "@automerge/automerge-repo";
import type { LarDoc } from "@lararium/mesh/base-doc";
import type { PersonaKelEvent } from "@lararium/mesh/persona-kel";
import { siblingFaceProof, type SiblingProof } from "@lararium/mesh/sibling-proof";
import type { JoinedFaceAuthPorts } from "@lararium/mesh/joined-face-auth";
import type { DeviceDelegationTiddler } from "@lararium/mesh/device-delegation";
import { faceAtomPublicKey } from "@lararium/mesh/face-atom";
import { admittedJoineeIsland } from "@lararium/mesh/nexus-identity";
import { materializeSharedLarDoc, personaKelBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { personaKelChainForPrefix } from "@lararium/mesh/persona-kel-board";
import { faceCustodyHeld, faceGroupDigest, onFaceSeat, readFaceIndexEntries } from "./browser-face-custody.js";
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
  readonly personaUrl?: string | null; readonly intentsUrl?: string | null; readonly identitiesUrl?: string | null;
  readonly circlesUrl?: string | null; readonly sessionsUrl?: string | null;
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
  /** Light the face's own home, where its planes rest; a plane asked for before that reads as absent. */
  readonly light: (atomKey: string, atomSeed: Uint8Array, group: string) => Promise<unknown>;
  /** The documents that carry a joined face's acts until its plane syncs (the secret home). */
  readonly carried?: () => readonly (LarDoc | null | undefined)[];
}

/** The planes a sibling's record names, proven once per ask: its seat holds when the read begins and still holds when the proof lands. */
async function proveBrowserSibling(seat: BrowserJoinedFaceSeat, group: string, overlay: BrowserFaceOverlayPins, chainOf: (prefix: string) => Promise<readonly PersonaKelEvent[] | null>): Promise<SiblingProof | null> {
  const { personaUrl, intentsUrl, personaKelPrefix } = overlay;
  if (!personaUrl || !intentsUrl || !personaKelPrefix) return null;
  const [anchor, chain] = [await loadBrowserFaceAnchor(seat.idbName, group), await chainOf(personaKelPrefix)];
  if (!anchor || !chain?.length) return null;
  const atomSeed = await requireBrowserFaceAtomSeed(seat.idbName, group);
  try { await seat.light(faceAtomPublicKey(atomSeed), atomSeed, group); } finally { atomSeed.fill(0); }
  let shut = false;
  const unhear = onFaceSeat(seat.idbName, () => { if (!faceCustodyHeld(seat.idbName, group)) shut = true; });
  try {
    return await siblingFaceProof({ group, personaUrl, anchor, chain,
      urls: { circles: overlay.circlesUrl ?? null, identities: overlay.identitiesUrl ?? null, sessions: overlay.sessionsUrl ?? null, intents: intentsUrl },
      read: async (url) => (await seat.repo.find<LarDoc>(url as AutomergeUrl).catch(() => null))?.doc() ?? null,
      face: { open: async () => faceCustodyHeld(seat.idbName, group) ? group : null, stillOpen: () => !shut && faceCustodyHeld(seat.idbName, group) },
      carried: seat.carried?.() ?? [], warn: seat.log });
  } finally { unhear(); }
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
  const chainOf = async (prefix: string) => {
    const island = islandOfPrefix.get(prefix);
    if (island === undefined) return null;
    const board = await materializeSharedLarDoc(seat.repo, personaKelBoardDocUrl(island), "board:persona-kel");
    return personaKelChainForPrefix(board.doc(), prefix);
  };
  const proofs = new Map<string, Promise<SiblingProof | null>>();
  const proofOf = (group: string): Promise<SiblingProof | null> => {
    const overlay = seat.overlays[group];
    const proof = proofs.get(group) ?? (overlay ? proveBrowserSibling(seat, group, overlay, chainOf) : Promise.resolve(null));
    proofs.set(group, proof);
    return proof;
  };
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
    chain: chainOf,
    relation: async (group) => (await proofOf(group))?.relation ?? null,
    planes: async (group) => {
      const intents = (await proofOf(group))?.planes?.intents, persona = seat.overlays[group]?.personaUrl;
      return intents && persona ? { persona, intents } : null;
    },
    // A face whose atom record stands absent refuses by name (`requireBrowserFaceAtomSeed`), and the log carries that name.
    atomKey: async (group) => { const seed = await requireBrowserFaceAtomSeed(seat.idbName, group); try { return faceAtomPublicKey(seed); } finally { seed.fill(0); } },
    addressSecret: (group) => readBrowserFaceAddressSecret(seat.idbName, group),
    log: seat.log,
  };
}
