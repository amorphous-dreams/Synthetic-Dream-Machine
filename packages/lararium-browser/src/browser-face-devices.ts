/**
 * browser-face-devices: a browser's shore for the devices of one face (`@lararium/keyhive/lost-device` holds the order that ends a lost one).
 * It lends the face's home as this browser lit it, the closed circle key its own record names, and the key history its board folds.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/lost-device
 */
import type { Repo } from "@lararium/mesh/automerge-repo";
import { readIdentityAnchors } from "@lararium/mesh/anchor-store";
import { materializeSharedLarDoc, personaKelBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import { readFace } from "@lararium/mesh/face-reading";
import { personaKelChainForPrefix } from "@lararium/mesh/persona-kel-board";
import { faceWays } from "@lararium/keyhive/face-ways";
import { devicesHere, EdgeDeviceError, type DevicesHere } from "@lararium/keyhive/lost-device";
import { homesOf } from "@lararium/keyhive/repo-homes";
import { requireBrowserFaceAtomSeed } from "./browser-face-atom.js";
import { browserFaceKeeping } from "./browser-face-keeper.js";
import type { KeptOverlay } from "./browser-fleet-root.js";

/** The devices of a face lit here, and the prefix its card answers to. */
export async function browserFaceDevices(at: {
  readonly idbName: string; readonly repo: Repo;
  /** The face, and its overlay as the boot record keeps it. */
  readonly group: string; readonly overlay: KeptOverlay;
  /** The island this vessel's persona-KEL board keys on. */
  readonly kelIsland: string;
}): Promise<{ readonly prefix: string; readonly devices: DevicesHere }> {
  const { idbName, repo, group, overlay } = at, anchors = readIdentityAnchors({ ...overlay, personaGroupId: group });
  const fleetRoot = anchors?.signerDid, prefix = anchors?.personaKelPrefix;
  if (!fleetRoot || !prefix) throw new EdgeDeviceError("this face has no key history in this browser yet, so its devices read from no list here.");
  const seed = await requireBrowserFaceAtomSeed(idbName, group);
  const device = ((): string => { try { return faceAtomKeyFromSeed(seed, group).key; } finally { seed.fill(0); } })();
  const home = homesOf(repo).hives.face(device);
  if (!home) throw new EdgeDeviceError("the face rests locked in this browser: open it with its passphrase, then press again.");
  const devices = await devicesHere({
    repo, group, device, fleetRoot, anchored: anchors.circle, home,
    ways: () => faceWays(repo, browserFaceKeeping(idbName), group, device),
    lineage: async () => {
      const chain = personaKelChainForPrefix((await materializeSharedLarDoc(repo, personaKelBoardDocUrl(at.kelIsland), "board:persona-kel")).doc(), prefix);
      return chain ? readFace(chain)?.lineage ?? null : null;
    },
  });
  return { prefix, devices };
}
