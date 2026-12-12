/** The node's sealed, PersonaGroup-named face anchor record. */
import { keepFaceAnchor, loadFaceAnchor, requireFaceAnchor, type FaceAnchorRecords } from "@lararium/mesh/face-anchor-custody";
import { type FaceAnchor } from "@lararium/mesh/face-anchor";
import { readCustodyRecord, writeCustodyRecord } from "./custody-seat.js";
import { personaGroupDigest } from "./persona-group-file.js";

export const FACE_ANCHOR_GROUP_FILE = /^face-anchor-g([0-9a-f]{64})\.json$/;

export function faceAnchorGroupFile(group: string): string {
  if (!group) throw new Error("face anchor record names no PersonaGroup");
  return `face-anchor-g${personaGroupDigest(group)}.json`;
}

export const nodeFaceAnchorRecords: FaceAnchorRecords = {
  async read(group) { return (await readCustodyRecord("identity", faceAnchorGroupFile(group))) ?? undefined; },
  async write(group, bytes) { await writeCustodyRecord("identity", faceAnchorGroupFile(group), bytes); },
};

export const loadFaceAnchorOfGroup = (group: string): Promise<FaceAnchor | null> => loadFaceAnchor(nodeFaceAnchorRecords, group);
export const requireFaceAnchorOfGroup = (group: string): Promise<FaceAnchor> => requireFaceAnchor(nodeFaceAnchorRecords, group);
export const keepFaceAnchorOfGroup = (anchor: FaceAnchor): Promise<void> => keepFaceAnchor(nodeFaceAnchorRecords, anchor);
