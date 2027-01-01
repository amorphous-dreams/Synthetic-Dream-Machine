/**
 * face-rejoin — a restored face takes a seat in the circle it already had, by its card and its backup, with no other device near.
 *
 * The card wakes the circle key, which hears what it missed and seats this device; the face's root signs the same admission and
 * edge it signs for any joining device; then this device lands that admission as any joining device does. One face keeps one
 * circle, so whatever stands sealed to that circle opens here, and a device that comes back finds its face where it left it.
 *
 * A RUN THAT STOPPED RUNS AGAIN WHOLE: the atom, the tag and the edge answer the same, and a second seat for the same device
 * changes nothing it may do.
 *
 * Meme: lar:///ha.ka.ba/lararium/node/face-rejoin
 */
import type { DocumentId, Repo } from "@automerge/automerge-repo";
import { base64ToBytes, bytesToBase64 } from "@lararium/mesh/keeper-wire";
import { seatDeviceInFace } from "@lararium/mesh/device-seat";
import { buildDeviceDelegationRootHalf } from "@lararium/mesh/device-delegation";
import { mintFaceAnchor, type FaceAnchor } from "@lararium/mesh/face-anchor";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import type { FaceBundleCircle } from "@lararium/mesh/face-bundle";
import { readFace } from "@lararium/mesh/face-reading";
import type { PersonaKelEvent } from "@lararium/mesh/persona-kel";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { landStoodDocument } from "@lararium/mesh/stood-document";
import { mintJoiningHive, runDeviceAdmitEdge, seatFromCard } from "@lararium/keyhive";
import { openFaceBook } from "@lararium/keyhive/face-book";
import { faceHomeOver } from "@lararium/keyhive/face-home";
import { seatAbroadByCard, standSeatAbroad } from "@lararium/keyhive/face-abroad-seats";
import { NexusSeatWaits } from "@lararium/keyhive/nexus-home";
import { homesOf } from "@lararium/keyhive/repo-homes";
import { runInit } from "./commands/init.js";
import { bindFaceCustody, faceStandingCustody } from "./custody-seat.js";
import { standFaceAtom } from "./face-atom-store.js";
import { keepClosedCircle } from "@lararium/mesh/face-devices-record";
import { landFaceAddressSecret } from "./fleet-join-custody.js";
import { keepNodeVeilLift } from "./node-veil-lift.js";
import { faceWays } from "./nexus-seats.js";
import { loadPersonaGroupRootSeed } from "./node-vessel-identity.js";
import { personaGroupDigest } from "./persona-group-file.js";
import { vesselFaceTagDoor } from "./vessel-face-tag-store.js";
import type { WardCredential } from "./ward-credential.js";

export interface FaceRejoin {
  readonly repo:          Repo;
  readonly handleIndex:   number;
  readonly circle:        FaceBundleCircle;
  readonly kel:           readonly PersonaKelEvent[];
  readonly prefix:        string;
  readonly signerDid:     string;
  /** The card's circle key for this face. The caller zero-fills it. */
  readonly circleSeed:    Uint8Array;
  readonly addressSecret: Uint8Array | null;
  /** This vessel's own hearth: the seed charter the new edge binds. */
  readonly hearthTrueName: string;
  readonly genesisDir?:   string;
  readonly ward?:         WardCredential;
}

/** Take the new device's seat at each other Nexus the face's record names. One the card cannot open waits for a sibling, and holds nothing else up. */
async function takeSeatsAbroad(repo: Repo, group: string, device: string, hearth: string, cardSeed: Uint8Array): Promise<void> {
  const ways = await faceWays(repo, group, device);
  for (const nexus of ways.all().keys()) {
    if (nexus === hearth) continue;
    const ports = ways.at(nexus);
    try {
      const stood = await standSeatAbroad(ports).catch((error: unknown) => { if (error instanceof NexusSeatWaits) return null; throw error; });
      if (!stood) await seatAbroadByCard(ports, cardSeed);
    } catch (error) { console.warn(`[face-rejoin] this device's seat at ${nexus.slice(0, 18)}… waits for another device of the face: ${error instanceof Error ? error.message : String(error)}`); }
  }
}

export async function rejoinFaceByCard(args: FaceRejoin): Promise<void> {
  const { repo, circle, kel, prefix, circleSeed, ward, hearthTrueName } = args, group = circle.group;
  const standing = await faceStandingCustody({ ordinal: args.handleIndex });
  if (standing === null) throw new Error(`face-rejoin: no custody stands at h${args.handleIndex}`);
  if (standing.group === null) await bindFaceCustody(standing.custodyId, personaGroupDigest(group));
  const atomSeed = await standFaceAtom(group), signerSeed = await loadPersonaGroupRootSeed(args.handleIndex, ward);
  try {
    // The new device joins as any other does (`joining-hive`): a hive with a card, and events that seat it. Here the card's key answers instead of a sibling.
    const hive = await mintJoiningHive(atomSeed);
    const { events, closed } = await seatFromCard(circleSeed, { key: circle.key, archive: base64ToBytes(circle.archive), missed: circle.missed.map(base64ToBytes) }, group, base64ToBytes(hive.card));

    // The backup names the acts and the lease epoch its device had accepted: this device signs from there and never below.
    const deviceKey = faceAtomKeyFromSeed(atomSeed, group).key, bare = mintFaceAnchor({ personaGroup: group, personaKelPrefix: prefix, personaRootDid: args.signerDid, edge: null, leaseEpoch: circle.leaseEpoch });
    const read = (anchor?: FaceAnchor) => { const face = readFace([...kel], anchor); if (!face) throw new Error("face-rejoin: the backup's key history names no lineage"); return face; };
    const head = read().project([...circle.acts], group).head;
    const anchor: FaceAnchor = head ? { ...bare, frontier: { leaseEpoch: circle.leaseEpoch, actSeq: head.seq, actCid: head.cid } } : bare;
    const { payload } = await seatDeviceInFace({
      personaGroupId: group, reading: read(anchor), issuerAnchor: anchor, kelEpoch: kel[kel.length - 1]!.seq, records: circle.acts, leaseSlotValues: [], signerSeed,
      hearthTrueName, deviceKey, vesselTag: await vesselFaceTagDoor(ward)(group, deviceKey), rootHalf: buildDeviceDelegationRootHalf,
      enrol: ({ boundEpoch, personaActs }) => runDeviceAdmitEdge({
        signerSeed, joineeVerifyingKey: deviceKey, personaKelPrefix: prefix, personaKelChain: kel, personaActs, edgeFrontier: circle.frontier, hearthTrueName,
        personaGroupId: group, meshCabalDocIdHex: circle.meshCabal, boundEpoch, syncUrl: null, hearthDaemonUrl: null, personaUrl: circle.personaUrl,
        circle: { key: closed.key, archive: bytesToBase64(closed.archive) }, capEvents: events.map(bytesToBase64),
      }),
    });

    if (args.addressSecret) await landFaceAddressSecret(group, args.addressSecret);
    await keepNodeVeilLift(group, atomSeed);
    await runInit({
      repo, force: true, archiveBytes: base64ToBytes(hive.archive), custody: { slots: [] }, ...(args.genesisDir ? { genesisDir: args.genesisDir } : {}),
      // The face lands on this vessel's own hearth, so its key history seats on this hearth's own board.
      admitPayload: { ...payload, hearthIslandKind: "charter", hearthIslandScope: hearthTrueName },
    });
    // Each document rests in the face's own home, its whole history with it, and merges with whatever another device sends.
    for (const [url, bytes] of Object.entries(circle.planes)) { await homesOf(repo).hives.begins(documentIdOfUrl(url)!, deviceKey); await landStoodDocument(repo, url, base64ToBytes(bytes)); }
    // A BACKUP CUT BEFORE THE NAMES BOOK CAME BRINGS A BLANK ONE, and no other device may live to send it. So the card's own act opens one here; a book
    // that came stays as it came. Where a sibling still holds the older book, the two meet as one document, each friend and each wiki standing.
    const { addressSecret } = args, landed = new Set(Object.keys(circle.planes).map((url) => documentIdOfUrl(url)!));
    if (addressSecret) await openFaceBook(faceHomeOver(repo, { begins: (id) => homesOf(repo).hives.begins(id, deviceKey), holds: async (id) => landed.has(id) }), () => addressSecret.slice());
    // Every later act of the card wakes the circle key as this seat closed it.
    await keepClosedCircle(repo, group, { key: closed.key, archive: bytesToBase64(closed.archive) });
    await takeSeatsAbroad(repo, group, deviceKey, hearthTrueName, circleSeed);
    await repo.flush(Object.keys(circle.planes).map((url) => documentIdOfUrl(url)! as DocumentId));
  } finally { atomSeed.fill(0); signerSeed.fill(0); }
}
