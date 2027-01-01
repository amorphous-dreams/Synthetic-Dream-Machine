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
import { base64ToBytes } from "@lararium/mesh/keeper-wire";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import type { FaceBundleCircle } from "@lararium/mesh/face-bundle";
import type { PersonaKelEvent } from "@lararium/mesh/persona-kel";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { mintJoiningHive } from "@lararium/keyhive";
import { landBackupDocuments, seatFromBackup } from "@lararium/keyhive/seat-from-backup";
import { seatAbroadByCard, standSeatAbroad } from "@lararium/keyhive/face-abroad-seats";
import { NexusSeatWaits } from "@lararium/keyhive/nexus-home";
import { runInit } from "./commands/init.js";
import { bindFaceCustody, faceStandingCustody } from "./custody-seat.js";
import { standFaceAtom } from "./face-atom-store.js";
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
    const hive = await mintJoiningHive(atomSeed);
    const deviceKey = faceAtomKeyFromSeed(atomSeed, group).key;
    const { payload, closed } = await seatFromBackup({
      circle, kel, prefix, signerDid: args.signerDid, circleSeed, signerSeed, deviceKey, hiveCard: base64ToBytes(hive.card), vesselTag: await vesselFaceTagDoor(ward)(group, deviceKey), hearthTrueName,
    });

    if (args.addressSecret) await landFaceAddressSecret(group, args.addressSecret);
    await keepNodeVeilLift(group, atomSeed);
    await runInit({
      repo, force: true, archiveBytes: base64ToBytes(hive.archive), custody: { slots: [] }, ...(args.genesisDir ? { genesisDir: args.genesisDir } : {}),
      // The face lands on this vessel's own hearth, so its key history seats on this hearth's own board.
      admitPayload: { ...payload, hearthIslandKind: "charter", hearthIslandScope: hearthTrueName },
    });
    await landBackupDocuments(repo, circle, closed, deviceKey, args.addressSecret);
    await takeSeatsAbroad(repo, group, deviceKey, hearthTrueName, circleSeed);
    await repo.flush(Object.keys(circle.planes).map((url) => documentIdOfUrl(url)! as DocumentId));
  } finally { atomSeed.fill(0); signerSeed.fill(0); }
}
