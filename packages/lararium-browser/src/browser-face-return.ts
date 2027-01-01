/**
 * browser-face-return: a face comes back to a browser from its backup file and its card, with no other device and no house near.
 *
 * It comes back as a join. This browser asks, as any joining device asks, and the paper answers where another device would: the file holds the
 * face's root, and the card wakes its circle. What the restore decides and how the paper seats a device stand once for every shore
 * (`@lararium/keyhive/face-restore-read`, `seat-from-backup`); the answer then lands by the join road, and the face's next start here lands
 * the documents the file carried.
 *
 * STOPPED HALFWAY, RUN AGAIN: the same file and card go on from the same offer, and answer the same seat.
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/browser-face-return
 */
import * as ed25519 from "@noble/ed25519";
import type { Repo } from "@lararium/mesh/automerge-repo";
import { hex, hexToBytes } from "@lararium/mesh/crypto";
import { materializeSharedLarDoc, personaKelBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { openBundleKey, readFaceBundle, type FaceBundleBody, type FaceBundleCircle } from "@lararium/mesh/face-bundle";
import { composeFleetJoinAnswer, composeFleetJoinOffer, type FleetJoinAnswer } from "@lararium/mesh/fleet-join";
import { base64ToBytes, bytesToBase64 } from "@lararium/mesh/keeper-wire";
import { nobleKdf } from "@lararium/mesh/keyslot-door";
import { personaKelChainForPrefix } from "@lararium/mesh/persona-kel-board";
import { RestoreRefused, bodyAgrees, cardGrewBody, openRestoreBody, rootStillAnswers, type RestoreCard } from "@lararium/keyhive/face-restore-read";
import { seatFromBackup } from "@lararium/keyhive/seat-from-backup";
import type { BrowserTagDoorWard } from "./browser-face-atom.js";
import { browserFleetJoinLand, browserFleetJoinOfferHere, browserFleetJoinRequest, keepReturnedCircle } from "./browser-fleet-join.js";
import { BrowserWardRefused } from "./browser-custody.js";
import { FaceCustodyRefused, faceTreeIdOf } from "./browser-face-custody.js";
import { keptOverlays } from "./browser-fleet-root.js";
import { mintBrowserWardedRoot } from "./browser-ward-tree.js";
import { petNameOrRefuse } from "./face-pet-name.js";
import type { WardRoute } from "./ward-core.js";

/** Read a backup file before anybody gets asked for a secret: a file that holds no backup refuses here. `open` answers null where a passphrase opens none of its locks. */
export function readBackupFile(file: Uint8Array): { open(passphrase: string): Promise<FaceBundleBody | null> } {
  const read = readFaceBundle(file);
  if (!("tree" in read)) throw new RestoreRefused("bundle-refused", "this file reads as no backup of a face.");
  return {
    async open(passphrase) {
      const opened = await openBundleKey(read.tree, [{ kind: "passphrase", passphrase }], nobleKdf);
      if (opened.reading !== "opens") return null;
      try { return openRestoreBody(read.sealedBody, opened.bundleKey); } finally { opened.bundleKey.fill(0); }
    },
  };
}

/**
 * Bring the face back: every reading that can refuse runs first, and each leaves this browser as it stood. Then `within` stands the face's
 * tree, by a passphrase the person chooses here, and the join waits on the face's own start. The caller zero-fills the card's circle key after.
 */
export async function returnBrowserFace(vessel: {
  readonly idbName: string; readonly repo: Repo;
  /** The island this vessel's persona-KEL board keys on. */
  readonly kelIsland: string;
  readonly body: FaceBundleBody;
  readonly card: RestoreCard;
  /** The pet name the face wears here; absent, the one its backup carries. */
  readonly name?: string;
  /** The face's ward route in this browser: its tag's key mints under it, and the root lands under it. */
  readonly ward: Required<BrowserTagDoorWard>;
  /** Stand the face's tree in this browser and run the rest as that face. */
  readonly within: <T>(personaGroup: string, act: () => Promise<T>) => Promise<T>;
}): Promise<{ readonly personaGroup: string; readonly signerDid: string; readonly checked: "board" | "bundle" }> {
  const { idbName, repo, body, card } = vessel, circle = body.personaGroup;
  const agreed = await bodyAgrees(body);
  await cardGrewBody(body, agreed, card);
  if (circle === null) throw new RestoreRefused("bundle-inconsistent", "this backup carries no circle, so its card alone brings the face back.");
  const name = petNameOrRefuse(vessel.name ?? body.names.petname, "bring this face back");
  const board = await materializeSharedLarDoc(repo, personaKelBoardDocUrl(vessel.kelIsland), "board:persona-kel");
  const { from } = await rootStillAnswers(body, body.kel, personaKelChainForPrefix(board.doc(), body.anchors.personaKelPrefix) ?? [], agreed.signerDid, agreed.recoveryCommit);

  const personaGroup = circle.group;
  if ((await keptOverlays(idbName))[personaGroup] !== undefined) throw new RestoreRefused("face-already-held", "this face stands in this browser already. Nothing moved.");
  await vessel.within(personaGroup, () => landTheReturn({ ...vessel, circle, name, signerDid: agreed.signerDid }));
  return { personaGroup, signerDid: agreed.signerDid, checked: from };
}

/** The join the paper answers, run as the face: its request, the seat the card gives this browser, its root, its answer at rest. */
async function landTheReturn({ idbName, body, card, circle, name, signerDid, kelIsland, ward }: Omit<Parameters<typeof returnBrowserFace>[0], "name"> & {
  readonly circle: FaceBundleCircle; readonly name: string; readonly signerDid: string;
}): Promise<void> {
  const personaGroup = circle.group, rootKey = body.root.verifyingKey, signerSeed = hexToBytes(body.root.signingKey);
  try {
    const offer = await browserFleetJoinOfferHere(idbName, personaGroup) ?? composeFleetJoinOffer({ personaGroup, rootKey, scopes: [] });
    const request = await browserFleetJoinRequest({ offer, idbName, name, ward });
    const answer: FleetJoinAnswer = await composeFleetJoinAnswer({
      request, personaGroup, rootKey, scopes: [],
      doors: {
        seat: async ({ atomKey, card: hiveCard, vesselTag, vesselSig, wardKey, wardPop }) => {
          const { payload, closed } = await seatFromBackup({
            circle, kel: body.kel, prefix: body.anchors.personaKelPrefix, signerDid, circleSeed: card.circle, signerSeed,
            deviceKey: atomKey.toLowerCase(), hiveCard: base64ToBytes(hiveCard), vesselTag: { vesselTag, vesselSig, wardKey, wardPop }, hearthTrueName: "",
          });
          await keepReturnedCircle(idbName, personaGroup, { circle, closed: { key: closed.key, archive: bytesToBase64(closed.archive) } });
          return { edge: payload, reach: { syncUrl: null, islandKind: "own", islandScope: kelIsland.toLowerCase() }, hearth: null };
        },
        // The offer names no scope, so no request over it asks a certificate.
        certify: async ({ scope }) => { throw new RestoreRefused("bundle-inconsistent", `a backup holds no face key at ${scope.nexus}.`); },
        noteIssued: async () => {},
        withRoot: (act) => act(async (image) => hex(await ed25519.signAsync(image, signerSeed))),
        addressSecret: async () => hexToBytes(body.addressSecret!),
      },
    });
    // The root rests before the answer does: a face that stands here stands able to back itself up again and to let another device in.
    // This vessel wears the face once its start lands it, so the root rests on the tree this act holds open, never on a worn face's.
    const tree = await faceTreeIdOf(idbName, personaGroup);
    if (tree === null) throw new FaceCustodyRefused("face-absent");
    const kept = await mintBrowserWardedRoot(idbName, tree, await ward.route("bring this face back", "open") as WardRoute, { verifyingKey: rootKey, signingKey: body.root.signingKey });
    if (kept.verifyingKey !== rootKey) throw new BrowserWardRefused("ward-root-names-another-key", "another root rests under this face in this browser; nothing moved over it");
    await browserFleetJoinLand({ answer, idbName });
  } finally { signerSeed.fill(0); }
}
