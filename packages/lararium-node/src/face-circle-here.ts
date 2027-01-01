/** What this node vessel lends the worn face's backup of its circle (`@lararium/keyhive/face-circle-part`): its own files and sealed records. */
import type { LarDoc } from "@lararium/mesh/base-doc";
import type { Repo } from "@lararium/mesh/automerge-repo";
import { personaBagIdFor } from "@lararium/mesh/persona-scope";
import { readFaceCircle, type FaceCircleRead } from "@lararium/keyhive/face-circle-part";
import { loadFaceAnchorOfGroup } from "./face-anchor-store.js";
import { readFaceAddressSecret } from "./fleet-join-custody.js";
import { loadIdentityAnchors } from "./identity-anchors.js";
import { readLocalPersonaKelChain } from "./local-persona-kel.js";
import { faceWays } from "./nexus-seats.js";
import { openVesselSecretHomeIfNamed } from "./secret-home-store.js";
import { readSocialBootstrap } from "./social-bootstrap.js";
import { larBootstrapPath } from "./vessel-paths.js";

/** The circle of the face at `handleIndex`, read off this node vessel. */
export const faceCircleHere = async (repo: Repo, handleIndex: number, wornKey: string): Promise<FaceCircleRead | { readonly lacks: string }> =>
  readFaceCircle(repo, {
    anchors: await loadIdentityAnchors(handleIndex),
    accepted: loadFaceAnchorOfGroup,
    personaUrl: async (group) => readSocialBootstrap(larBootstrapPath())[personaBagIdFor(group)]?.text ?? null,
    carried: async () => ((await openVesselSecretHomeIfNamed(repo))?.handle.doc() as LarDoc | undefined) ?? null,
    chain: (prefix) => readLocalPersonaKelChain(repo, prefix),
    privateName: readFaceAddressSecret,
    ways: (group, device) => faceWays(repo, group, device),
  }, wornKey);
