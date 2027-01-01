/**
 * seat-from-backup: a device takes its seat in the circle a face already had, from the face's backup and its card, with no other device near.
 *
 * It joins as any device joins: a hive with a card of its own, and events that seat it. Here the paper answers where a sibling would: the
 * card wakes the circle key, which hears what it missed and seats this device, and the root the backup carries signs the same admission
 * and edge it signs for any joining device. What comes back reads as that one admission, so each shore lands it by its own join road.
 *
 * A RUN THAT STOPPED RUNS AGAIN WHOLE: the same device, tag and history answer the same edge, and a second seat changes nothing it may do.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/seat-from-backup
 */
import type { Repo } from "@lararium/mesh/automerge-repo";
import { base64ToBytes, bytesToBase64 } from "@lararium/mesh/keeper-wire";
import { buildDeviceDelegationRootHalf } from "@lararium/mesh/device-delegation";
import { seatDeviceInFace } from "@lararium/mesh/device-seat";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { mintFaceAnchor, type FaceAnchor } from "@lararium/mesh/face-anchor";
import type { FaceBundleCircle } from "@lararium/mesh/face-bundle";
import { keepClosedCircle } from "@lararium/mesh/face-devices-record";
import { readFace } from "@lararium/mesh/face-reading";
import type { PersonaKelEvent } from "@lararium/mesh/persona-kel";
import { landStoodDocument } from "@lararium/mesh/stood-document";
import { seatFromCard, type ClosedCircle } from "./circle-founding.js";
import { runDeviceAdmitEdge } from "./ceremony-core.js";
import { openFaceBook } from "./face-book.js";
import { faceHomeOver } from "./face-home.js";
import { homesOf } from "./repo-homes.js";

export interface BackupSeat {
  readonly circle: FaceBundleCircle;
  readonly kel: readonly PersonaKelEvent[];
  readonly prefix: string;
  readonly signerDid: string;
  /** The card's circle key for this face, and the root's seed off the backup. The caller zero-fills both. */
  readonly circleSeed: Uint8Array;
  readonly signerSeed: Uint8Array;
  /** The new device: its key in this face, its hive's card, and the vessel's own tag for it. */
  readonly deviceKey: string;
  readonly hiveCard: Uint8Array;
  readonly vesselTag: Parameters<typeof seatDeviceInFace>[0]["vesselTag"];
  /** The hearth the new edge binds; blank where the face stands at none. */
  readonly hearthTrueName: string;
}

/** Seat the device: the admission its own join road lands, and the circle's file as this seat closed it. */
export async function seatFromBackup(at: BackupSeat) {
  const { circle, kel, prefix, hearthTrueName, deviceKey, signerSeed } = at, group = circle.group;
  const { events, closed } = await seatFromCard(at.circleSeed, { key: circle.key, archive: base64ToBytes(circle.archive), missed: circle.missed.map(base64ToBytes) }, group, at.hiveCard);

  // The backup names the acts and the lease epoch its device had accepted: this device signs from there and never below.
  const bare = mintFaceAnchor({ personaGroup: group, personaKelPrefix: prefix, personaRootDid: at.signerDid, edge: null, leaseEpoch: circle.leaseEpoch });
  const read = (anchor?: FaceAnchor) => { const face = readFace([...kel], anchor); if (!face) throw new Error("seat-from-backup: the backup's key history names no lineage"); return face; };
  const head = read().project([...circle.acts], group).head;
  const anchor: FaceAnchor = head ? { ...bare, frontier: { leaseEpoch: circle.leaseEpoch, actSeq: head.seq, actCid: head.cid } } : bare;
  const { payload } = await seatDeviceInFace({
    personaGroupId: group, reading: read(anchor), issuerAnchor: anchor, kelEpoch: kel[kel.length - 1]!.seq, records: circle.acts, leaseSlotValues: [], signerSeed,
    hearthTrueName, deviceKey, vesselTag: at.vesselTag, rootHalf: buildDeviceDelegationRootHalf,
    enrol: ({ boundEpoch, personaActs }) => runDeviceAdmitEdge({
      signerSeed, joineeVerifyingKey: deviceKey, personaKelPrefix: prefix, personaKelChain: kel, personaActs, edgeFrontier: circle.frontier, hearthTrueName,
      personaGroupId: group, meshCabalDocIdHex: circle.meshCabal, boundEpoch, syncUrl: null, hearthDaemonUrl: null, personaUrl: circle.personaUrl,
      circle: { key: closed.key, archive: bytesToBase64(closed.archive) }, capEvents: events.map(bytesToBase64),
    }),
  });
  return { payload, closed };
}

/**
 * Land what the backup carried, once the device stands in its circle: each document in the face's own home, its whole history with it, where
 * it merges with whatever another device sends; then the circle key as the last seat closed it, which every later act of the card wakes.
 */
export async function landBackupDocuments(repo: Repo, circle: FaceBundleCircle, closed: ClosedCircle, deviceKey: string, addressSecret: Uint8Array | null): Promise<void> {
  const urls = Object.keys(circle.planes), landed = new Set(urls.map((url) => documentIdOfUrl(url)!)), { hives } = homesOf(repo);
  for (const [url, bytes] of Object.entries(circle.planes)) { await hives.begins(documentIdOfUrl(url)!, deviceKey); await landStoodDocument(repo, url, base64ToBytes(bytes)); }
  // A BACKUP CUT BEFORE THE NAMES BOOK CAME BRINGS A BLANK ONE, and no other device may live to send it. So the card's own act opens one here; a book
  // that came stays as it came. Where a sibling still holds the older book, the two meet as one document, each friend and each wiki standing.
  if (addressSecret) await openFaceBook(faceHomeOver(repo, { begins: (id) => hives.begins(id, deviceKey), holds: async (id) => landed.has(id) }), () => addressSecret.slice());
  await keepClosedCircle(repo, circle.group, { key: closed.key, archive: bytesToBase64(closed.archive) });
}
