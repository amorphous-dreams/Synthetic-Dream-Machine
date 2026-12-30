/**
 * browser-face-presentation — what this browser presents at a gate: the face a fleet join seated here, or nothing
 * but the floor.
 *
 * THE FLOOR FIRST (operator ruling 2026-10-16: browser devices stand at the floor). A browser device begins as an anon
 * capability stack, and the person decides which faces to join to it. A device holding no joined face presents nothing at a
 * gate: it reads the Nexus's floor off the hearth's porch (`browser-floor-read`), which answers by a name the reader brings
 * and needs no proof, so no faceless key mints and no pointer is signed over a floor.
 *
 * A JOINED FACE. `composeBrowserFacePresentation` reads what the fleet-join door left in this browser's store, the
 * way the node's joinee does (`lararium-node` `dial-presentation`, the joinee branch): the face's record (the root
 * holder's certificates and grants, `record:<group>`), the dial the root-signed answer carried (the hearth's charter
 * and the face's own admit at the hearth's Nexus, `dial:<group>`), and the face-scoped key the request minted into
 * this browser's own custody record. The admit reads at the root the KEPT charter seats (`presentedAdmitReader`), never
 * at one the gate or a URL names; the session opens on the mesh's one door (`openJoinedFaceSession`). Each absence is
 * named: the pin's Nexus, the face's group, the join, the dial, the charter, the admit's verdict, the scope, the grant,
 * the key, or the session's own refusal.
 *
 * WHICH FACE. The one face this vessel's boot stands on (the bootstrap's PersonaGroup, which the fleet-join admit
 * seated). A session wears the face and the vessel wears none (stable-founding-road, "A SESSION wears the face"): a
 * per-tab face and the recorded switch act wait on ONE FACE, and this module wires neither.
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/browser-face-presentation
 */
import * as ed25519 from "@noble/ed25519";
import { hex } from "@lararium/mesh/crypto";
import { nexusAidOfPin, type GateBundlePin } from "@lararium/mesh/gate-bundle-door";
import { presentJoinedFace, type AdmittedWay, type FacePapers, type PresentationRefusal } from "@lararium/mesh/joined-face-presentation";
import { type SessionBinding, type SessionTable } from "@lararium/mesh/session-contract";
import { type FacePresentation } from "@lararium/mesh/gate-dial";
import { type FaceScope } from "@lararium/mesh/face-proof-subjects";
import { browserVesselFaceKeyCustody, dialRecord, faceKeyRecord, faceRecord, type KeptFleetJoinDial } from "./browser-fleet-join.js";
import { FaceCustodyRefused } from "./browser-face-custody.js";
import { FLEET_JOIN_STORE, idbGet, openVesselIdb } from "./browser-vessel-identity.js";
import { BrowserCustodyRefused, readKeystoreRecord } from "./browser-custody.js";

/** Why no face presentation stands, by name. */
export type BrowserFacePresentationRefusal = PresentationRefusal;

/** This browser's own key at a scope, by its public half; a refusal names a locked custody or an absent key. */
export async function browserKeyAt(idbName: string, group: string, scope: FaceScope): Promise<string | PresentationRefusal> {
  let secret: unknown;
  try { secret = await readKeystoreRecord(idbName, faceKeyRecord(group, scope)); }
  catch (error) {
    if (error instanceof BrowserCustodyRefused && error.reading === "sealed-locked") return { refusal: "custody-locked" };
    if (error instanceof FaceCustodyRefused && error.reading === "face-locked") return { refusal: "custody-locked" };
    throw error;
  }
  if (!(secret instanceof Uint8Array) || secret.length !== 32) return { refusal: "vessel-face-key-absent" };
  const held = Uint8Array.from(secret);
  try { return hex(await ed25519.getPublicKeyAsync(held)); } finally { held.fill(0); }
}

/**
 * The face presentation this browser makes at `pin`'s Nexus, for the face `personaGroup` names: its own certificate, a session on the
 * handed table, the admit as its arm, and the face's withdrawal memory. `way` names another Nexus's charter and admit, as the face's
 * own record holds them; without it the dial the fleet join left answers.
 */
export async function composeBrowserFacePresentation(args: {
  readonly idbName:      string;
  readonly pin:          GateBundlePin;
  readonly personaGroup: string | null | undefined;
  readonly way?:         AdmittedWay;
  /** The dial's own session table; one per dial where none is handed. */
  readonly table?:       SessionTable;
  readonly binding?:     SessionBinding;
  readonly profile?:     unknown;
}): Promise<{ readonly presentation: FacePresentation } | BrowserFacePresentationRefusal> {
  const nexus = nexusAidOfPin(args.pin), group = args.personaGroup;
  if (nexus === null) return { refusal: "pin-nexus-unreadable" };
  if (!group) return { refusal: "face-group-absent", detail: "this vessel stands at the floor: no face is joined to it" };
  const db = await openVesselIdb(args.idbName);
  let papers: FacePapers | undefined, way: AdmittedWay | undefined = args.way;
  try {
    papers = await idbGet<FacePapers>(db, FLEET_JOIN_STORE, faceRecord(group));
    way ??= await idbGet<KeptFleetJoinDial>(db, FLEET_JOIN_STORE, dialRecord(group));
  } finally { db.close(); }
  if (papers === undefined) return { refusal: "join-absent", detail: "no fleet join of this face landed in this browser" };
  if (way === undefined) return { refusal: "dial-absent", detail: "the join landed before its dial was kept; land a fresh fleet-join answer" };
  return await presentJoinedFace({ nexus, papers, way, keyAt: (scope) => browserKeyAt(args.idbName, group, scope), custody: browserVesselFaceKeyCustody(args.idbName, group),
    ...(args.table ? { table: args.table } : {}), ...(args.binding ? { binding: args.binding } : {}), ...(args.profile === undefined ? {} : { profile: args.profile }) });
}
