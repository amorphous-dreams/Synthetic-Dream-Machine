/**
 * browser-face-atom — the one key a browser vessel meets a face through (K15 step 2c, the browser half).
 *
 * The browser's place signer arms its KEL and signs no face act. Each face act signs with that
 * face's atom, a random seed no other seed derives, and the face's group secret seals to it. The seed rests in the
 * face's own custody record, `face-atom/<PersonaGroup>`, under the slot tree beside the face's other secret records: a
 * face's secret records take a slot first, so a vessel with no slot mints no atom. A browser that restores onto a
 * fresh origin finds no record and mints a fresh atom; the earlier atom never resurrects.
 *
 * The record "this browser holds atom X for group G" rests as that record alone, never on a wire or a board.
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/browser-face-atom
 */
import { faceAtomKeyFromSeed, type FaceAtomKey } from "@lararium/mesh/face-atom";
import {
  keepFaceAtomSeed,
  readFaceAtom,
  requireFaceAtomSeed,
  standFaceAtomSeed,
  type FaceAtomRecords,
} from "@lararium/mesh/face-atom-custody";
import { faceAtomRecord } from "./face-atom-record.js";
import { constantTimeBytesEqual, hexToBytes } from "@lararium/mesh/crypto";
import type { FaceFoundingKeys } from "@lararium/mesh/face-card";
import { vesselFaceTagFields, type VesselFaceTagDoor } from "@lararium/mesh/vessel-face-tag";
import { wardKeyPopImage } from "@lararium/mesh/ward-answer";
import { readKeystoreRecord, withCustodyRecords } from "./browser-custody.js";
import { browserWardBindRoute, browserWardKeyMint, browserWardKeyOf, browserWardKeySign, BrowserWardRefused, type WardAskKind } from "./browser-ward.js";
import type { WardRoute } from "./ward-core.js";
import type { BrowserWardRoute } from "./browser-ward-cosign.js";

export { faceAtomRecord };

/** This browser's record store for one face atom custody contract. */
export function browserFaceAtomRecords(idbName: string): FaceAtomRecords {
  return {
    async read(personaGroup) {
      const held = await readKeystoreRecord(idbName, faceAtomRecord(personaGroup));
      return held as Uint8Array | undefined;
    },
    withRecord(personaGroup, step) {
      const record = faceAtomRecord(personaGroup);
      return withCustodyRecords(idbName, async (records) => step(
        await records.read(record) as Uint8Array | undefined,
        async (seed) => { await records.write(record, Uint8Array.from(seed)); },
      ));
    },
  };
}

/** The face's atom as it rests, or `undefined` when none was ever minted. */
export async function readBrowserFaceAtom(idbName: string, personaGroup: string): Promise<FaceAtomKey | undefined> {
  return readFaceAtom(browserFaceAtomRecords(idbName), personaGroup);
}

/** The face's atom: the one at rest, or a fresh one sealed there in the same custody act when none stands. */
export async function browserFaceAtom(idbName: string, personaGroup: string): Promise<FaceAtomKey> {
  const seed = await standBrowserFaceAtomSeed(idbName, personaGroup);
  try { return faceAtomKeyFromSeed(seed, personaGroup); } finally { seed.fill(0); }
}

/** The atom seed a face rests, or a refusal by name: a boot never mints over a face whose edge names another key. */
export async function requireBrowserFaceAtomSeed(idbName: string, personaGroup: string): Promise<Uint8Array> {
  return requireFaceAtomSeed(browserFaceAtomRecords(idbName), personaGroup);
}

/** The atom seed for a face being joined or founded: the one at rest, or a fresh one sealed there. The caller zeroes the copy. */
export async function standBrowserFaceAtomSeed(idbName: string, personaGroup: string): Promise<Uint8Array> {
  return standFaceAtomSeed(browserFaceAtomRecords(idbName), personaGroup);
}

/** Keep the seed a founding minted under the group it founded; a record already standing must hold the same seed. */
export async function keepBrowserFaceAtomSeed(idbName: string, personaGroup: string, seed: Uint8Array): Promise<void> {
  await keepFaceAtomSeed(browserFaceAtomRecords(idbName), personaGroup, seed);
}

/** The custody record that keeps one face's address secret: the face's catalog document derives its address from it. */
export const faceAddressSecretRecord = (personaGroup: string): string => {
  if (personaGroup.length === 0) throw new Error("[browser-face-atom] an address secret names its PersonaGroup");
  return `face-address-secret/${personaGroup}`;
};

/**
 * THE FACE'S ADDRESS SECRET RESTS AT ITS FOUNDING, beside its atom, under the same slot tree: the private name its card grows, so
 * each device that grows this face from the card computes one set of addresses. A record already standing keeps its bytes, and a
 * joined browser lands the bytes its answer carried (`browser-fleet-join`).
 */
export async function keepBrowserFaceAddressSecret(idbName: string, personaGroup: string, privateName: FaceFoundingKeys["name"]): Promise<void> {
  const record = faceAddressSecretRecord(personaGroup);
  await withCustodyRecords(idbName, async (records) => {
    const held = await records.read(record);
    if (held instanceof Uint8Array && held.length === 32) return;
    if (held !== undefined) throw new Error("[browser-face-atom] the face's address secret record reads malformed");
    const secret = hexToBytes(privateName.slice(2));
    if (secret.length !== 32) throw new Error("[browser-face-atom] the face's private name holds no 32 bytes");
    try { await records.write(record, Uint8Array.from(secret)); } finally { secret.fill(0); }
  });
}

/** The face's address secret this browser holds (the caller zeroes the copy), or null; a read never mints. */
export async function readBrowserFaceAddressSecret(idbName: string, personaGroup: string): Promise<Uint8Array | null> {
  const held = await readKeystoreRecord(idbName, faceAddressSecretRecord(personaGroup));
  return held instanceof Uint8Array && held.length === 32 ? Uint8Array.from(held) : null;
}

/** The custody record that keeps one face's tag secret: the blinded vessel tag each admission into the face carries stands on it. */
export const vesselFaceTagRecord = (personaGroup: string): string => {
  if (personaGroup.length === 0) throw new Error("[browser-face-atom] a tag secret names its PersonaGroup");
  return `vessel-face-tag/${personaGroup}`;
};

/**
 * The LOGICAL name of one face's WARD KEY on this browser: every custody door refuses it by name (`ward-needs-fresh-unlock`). The key
 * rests under a ward of its own (`ward/sign/<group>/…`, `ward-core`): a signing seed minted at random per face inside one ward act,
 * derived from no seed and no vessel-wide key, so two faces present ward keys no reader links.
 */
export const wardSignRecord = (personaGroup: string): string => {
  if (personaGroup.length === 0) throw new Error("[browser-face-atom] a ward key names its PersonaGroup");
  return `ward-sign/${personaGroup}`;
};

/** The route a tag door asks for the face's ward key: the one the person types for this act. Its mint and every pop ride it. */
export interface BrowserTagDoorWard {
  /**
   * The page's dialog: the route the person types for this one act, asked by its kind. A MINT asks `bind` then `retype` and binds
   * only where both match (`ward-route-mismatch` binds nothing); a pop under a standing key asks `open`. A passkey opens no ward.
   */
  readonly route?: (act: string, kind: WardAskKind) => Promise<BrowserWardRoute | WardRoute>;
}

/**
 * THE BROWSER VESSEL'S TAG DOOR: the blinded per-face tag one admission of this browser carries (`vessel-face-tag`).
 * The face's tag secret rests in its own record beside its atom, 32 random bytes minted at the face's founding or first
 * join request and derived from no seed, so the place seed computes no face's tag. A re-join on the face reads the
 * record and presents the same tag. The door answers the tag, the face's ward key (`wardSignRecord`, minted under a ward of its own at the
 * first ask), the tag's signature and the ward key's POP (its own signature over (group, atom, ward key)), and zeroes the copies it
 * read. The key's public half reads off the plain record beside its ward, so naming the key opens no seed; the pop signs only inside a
 * ward act of this face (the per-act ward worker, opened from the route typed for it, zeroed after): the mint's own act where this ask
 * mints the key, a fresh one where the key stood. A mint asks its route twice (`bind`, `retype`) and binds only where both match.
 * An ask with no route refuses `ward-needs-fresh-unlock`, a passkey `ward-passkey-refused`.
 */
export function browserVesselFaceTagDoor(idbName = "lares:vessel", ward: BrowserTagDoorWard = {}, recordFace?: string): VesselFaceTagDoor {
  return async (group, deviceKey) => {
    // A FOUNDING'S TAG SECRET MINTS BEFORE ITS GROUP NAMES THE FACE'S TREE: the founding hands the unnamed face it stands, the
    // record seals under that face's own tree, and the name the ceremony then gives the tree reads the same record by its group.
    const record = vesselFaceTagRecord(recordFace ?? group);
    const secret = await withCustodyRecords(idbName, async (records) => {
      const held = await records.read(record);
      if (held instanceof Uint8Array && held.length === 32) return Uint8Array.from(held);
      if (held !== undefined) throw new Error("[browser-face-atom] the face's tag secret record reads malformed");
      const fresh = crypto.getRandomValues(new Uint8Array(32));
      await records.write(record, Uint8Array.from(fresh));
      return fresh;
    });
    try {
      if (!ward.route) throw new BrowserWardRefused("ward-needs-fresh-unlock", "the face's ward key opens only inside a ward act, and this door offers no route");
      const ask = ward.route;
      const stood = await browserWardKeyOf(idbName, group);
      // A MINT BINDS ONLY OVER A ROUTE TYPED TWICE ALIKE; a proof under a standing key opens it once.
      const route = stood ? await ask("the admission's ward key proof", "open") : await browserWardBindRoute(ask, "the face's ward key");
      const typed = route as WardRoute;
      // THE KEY HALF READS OFF PLAIN BYTES; the pop signs inside the ward act (the mint's own, or one fresh for this proof).
      const minted = stood ? null : await browserWardKeyMint(idbName, group, deviceKey, typed);
      const key = minted?.key ?? stood ?? await browserWardKeyOf(idbName, group);
      if (!key) throw new BrowserWardRefused("ward-absent", "the face's ward key landed nowhere");
      const sign = async (bytes: Uint8Array): Promise<string> => {
        if (minted && constantTimeBytesEqual(bytes, wardKeyPopImage(group, deviceKey, key))) return minted.pop;
        const signed = await browserWardKeySign(idbName, group, typed, bytes);
        if (signed.key !== key) throw new BrowserWardRefused("ward-key-mismatch");
        return signed.signature;
      };
      return await vesselFaceTagFields(secret, group, deviceKey, key, sign);
    } finally { secret.fill(0); }
  };
}
