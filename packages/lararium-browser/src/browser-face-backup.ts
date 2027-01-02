/**
 * browser-face-backup: one face's backup file, made in the browser that founded it.
 *
 * What rides and what refuses stands once for both shores (`@lararium/keyhive/face-bundle-cut`, `face-circle-part`). This module lends
 * them the browser's own records, then hands the body to whoever holds the face's keys, which alone opens the root and seals the file
 * (`sealBrowserBackup`). The file opens under the face's own passphrase and comes back beside its card.
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/browser-face-backup
 */
import type { Repo } from "@lararium/mesh/automerge-repo";
import { readIdentityAnchors } from "@lararium/mesh/anchor-store";
import type { LarDoc } from "@lararium/mesh/base-doc";
import type { DyadReader } from "@lararium/mesh/capability-record";
import { materializeSharedLarDoc, personaKelBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import { faceBundleBodyBytes } from "@lararium/mesh/face-bundle";
import type { PersonaKelEvent } from "@lararium/mesh/persona-kel";
import { personaKelChainForPrefix } from "@lararium/mesh/persona-kel-board";
import { cutFaceBundleBody, type CutShore, type FaceBundleCut } from "@lararium/keyhive/face-bundle-cut";
import { readFaceCircle } from "@lararium/keyhive/face-circle-part";
import { faceWays } from "@lararium/keyhive/face-ways";
import { loadBrowserFaceAnchor } from "./browser-face-anchor.js";
import { readBrowserFaceAddressSecret, requireBrowserFaceAtomSeed } from "./browser-face-atom.js";
import { browserFaceOrdinal, faceTreeIdOf } from "./browser-face-custody.js";
import { browserFaceKeeping } from "./browser-face-keeper.js";
import type { KeptOverlay } from "./browser-fleet-root.js";
import { makeBrowserPersonaDeclarationStore, makeBrowserPersonaPetnameStore, readBrowserPersonaRootKey } from "./browser-vessel-identity.js";
import { BrowserWardRefused } from "./browser-custody.js";
import { sealBrowserBackup } from "./browser-ward-tree.js";
import type { WardRoute } from "./ward-core.js";

/** What a browser's records hold of a face, in the names the bundle's table uses. No per-Nexus key and no recovery set rests in a browser. */
const CARRIERS = ["persona-root", "anchors", "persona-roster", "persona-petnames", "persona-declarations", "face-address-secret"] as const;

/** A backup as it leaves: the whole file, and what it carries. Nothing in it opens without the passphrase and the card. */
export interface BrowserFaceBackup { readonly file: Uint8Array; readonly carries: FaceBundleCut["carries"] }

export async function backUpBrowserFace(vessel: {
  readonly idbName: string; readonly repo: Repo;
  /** The face, and its overlay as the boot record keeps it. */
  readonly group: string; readonly overlay: KeptOverlay;
  /** The island this vessel's persona-KEL board keys on. */
  readonly kelIsland: string;
  /** The vessel's sealed home, where it stands: signed acts that wait there ride too. */
  readonly carried: () => Promise<LarDoc | null>;
  /** How one device of a fleet stands, as this vessel reads the fleet's board: a browser whose own seat ended, or that cannot tell, hands on no key. */
  readonly standing: DyadReader;
  /** The face's own unlock, asked once, after everything that can refuse has spoken. */
  readonly askWard: (act: string) => Promise<WardRoute>;
}): Promise<BrowserFaceBackup> {
  const { idbName, repo, group, overlay } = vessel, keeping = browserFaceKeeping(idbName);
  const board = await materializeSharedLarDoc(repo, personaKelBoardDocUrl(vessel.kelIsland), "board:persona-kel");
  const chain = async (prefix: string): Promise<readonly PersonaKelEvent[]> => personaKelChainForPrefix(board.doc(), prefix) ?? [];
  const anchors = readIdentityAnchors({ ...overlay, personaGroupId: group });
  const atomSeed = await requireBrowserFaceAtomSeed(idbName, group);
  const device = ((): string => { try { return faceAtomKeyFromSeed(atomSeed, group).key; } finally { atomSeed.fill(0); } })();
  // A browser's root rests at index 0 of its own face's tree, and its names at the face's place on the list.
  const ordinal = async (): Promise<number> => (await browserFaceOrdinal(idbName, group)) ?? 0;
  const shore: CutShore = {
    carriers: () => CARRIERS,
    line: async (handleIndex) => { const key = await readBrowserPersonaRootKey(idbName, handleIndex, group); return key === null ? null : { handleIndex, verifyingKey: key }; },
    root: null,
    proofKeys: async () => [],
    anchors: async () => anchors,
    petname: async () => (await makeBrowserPersonaPetnameStore(idbName)).get(await ordinal()),
    handle: async () => (await (await makeBrowserPersonaDeclarationStore(idbName)).get(await ordinal()))?.handle,
    addressSecret: (at) => readBrowserFaceAddressSecret(idbName, at),
    recoveryContacts: async () => null,
  };
  const cut = await cutFaceBundleBody({ face: 0, shore, door: {
    lit: (at) => at === 0,
    ownEdgeShadowed: async () => {
      if (!anchors?.signerDid) return false;   // no root signs here, and the cut refuses that by its own name
      const at = await vessel.standing(anchors.signerDid, device);
      return at === "aside" || at === "unknown";
    },
    kel: chain,
    circle: () => readFaceCircle(repo, {
      anchors, chain, carried: vessel.carried,
      accepted: (at) => loadBrowserFaceAnchor(idbName, at),
      personaUrl: async () => overlay.personaUrl ?? null,
      privateName: (at) => readBrowserFaceAddressSecret(idbName, at),
      ways: (at, key) => faceWays(repo, keeping, at, key),
    }, device),
  } });
  const bytes = faceBundleBodyBytes(cut.body), tree = await faceTreeIdOf(idbName, group);
  try {
    const file = tree === null ? null : await sealBrowserBackup(idbName, tree, await vessel.askWard("back up this face"), bytes);
    if (file === null) throw new BrowserWardRefused("ward-root-names-another-key", "the keys this browser holds open another face than the one this backup names; no file got made");
    return { file, carries: cut.carries };
  } finally { bytes.fill(0); }
}
