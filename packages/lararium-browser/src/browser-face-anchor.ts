/** The browser's sealed, PersonaGroup-named face anchor custody record. */
import { keepFaceAnchor, loadFaceAnchor, requireFaceAnchor, type FaceAnchorRecords } from "@lararium/mesh/face-anchor-custody";
import { type FaceAnchor } from "@lararium/mesh/face-anchor";
import { readKeystoreRecord, withCustodyRecords } from "./browser-custody.js";

export function faceAnchorRecord(personaGroup: string): string {
  if (!personaGroup) throw new Error("[browser-face-anchor] an anchor names its PersonaGroup");
  return `face-anchor/${personaGroup}`;
}

export function browserFaceAnchorRecords(idbName: string): FaceAnchorRecords {
  return {
    async read(personaGroup) {
      return await readKeystoreRecord(idbName, faceAnchorRecord(personaGroup)) as Uint8Array | undefined;
    },
    async write(personaGroup, bytes) {
      const record = faceAnchorRecord(personaGroup);
      await withCustodyRecords(idbName, async (records) => {
        await records.write(record, Uint8Array.from(bytes));
      });
    },
  };
}

export const loadBrowserFaceAnchor = (idbName: string, personaGroup: string): Promise<FaceAnchor | null> =>
  loadFaceAnchor(browserFaceAnchorRecords(idbName), personaGroup);

export const requireBrowserFaceAnchor = (idbName: string, personaGroup: string): Promise<FaceAnchor> =>
  requireFaceAnchor(browserFaceAnchorRecords(idbName), personaGroup);

/** Founding, admission and recovery keep the anchor under the group that owns it. */
export const keepBrowserFaceAnchor = (idbName: string, anchor: FaceAnchor): Promise<void> =>
  keepFaceAnchor(browserFaceAnchorRecords(idbName), anchor);
