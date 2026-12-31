/**
 * face-custody — one face's custody on disk: its directory, its slot tree, the carriers that rest under its key.
 *
 * A face lives in `faces/<custodyId>/` under the identity home. The tree `fk-slots.bin` wraps the face's custody key (FCK)
 * under each human route of that face and nothing else; the D records of the face rest beside it, each sealed under the FCK
 * with a context that names the face's custody id, the record, its kind and its reference (`@lararium/mesh` `fck`). Nothing
 * outside the directory is the face's, and the node holds no key that opens a sibling's directory.
 */
import { join } from "node:path";
import { decodeSlotTree, openTreeKey, type Credential, type SlotTree } from "@lararium/mesh/keyslot-door";
import { settleFaceRotation, type CustodyIo } from "@lararium/mesh/sealed-writer";
import { type FaceCarrier, type FaceCustodyKey } from "@lararium/mesh/fck";
import { nativeKdf } from "@lararium/mesh/node";
import { carrierTable, type CarrierSpec, type CustodyHomes } from "./vault-carriers.js";
import { CARD_MARK_FILE, FACE_TREE_FILE, FACES_DIR, WARD_TREE_FILE, faceDir, faceTreePath } from "./face-index.js";

/** The store namespace every node D context binds: one vessel store. */
export const FACE_STORE = "lares-vessel";

/** What a route opens at a face's slot tree. */
export type FaceTreeOpening =
  | { readonly reading: "opens"; readonly fck: FaceCustodyKey; readonly slot: string }
  | { readonly reading: "no-slot-opens"; readonly notes: readonly string[] }
  | { readonly reading: "tree-absent" }
  | { readonly reading: "tree-unreadable"; readonly why: string };

/** The carrier a face record at `faces/<custodyId>/<file>` is: the context fields come from the record and the face, never from the bytes. */
export function faceCarrierFor(homes: CustodyHomes, custodyId: string, file: string, spec: Pick<CarrierSpec, "record" | "keyClass">): FaceCarrier {
  return {
    name: `identity/${file}`, path: join(faceDir(homes.identity, custodyId), file), kind: spec.record, ref: `identity/${file}`,
    owner: custodyId, store: FACE_STORE, keyClass: spec.keyClass,
  };
}

/** Every carrier standing in one face's directory that a face record names, as the sealed writer's census wants them. */
export async function faceCarriersOf(io: Pick<CustodyIo, "list">, homes: CustodyHomes, custodyId: string): Promise<FaceCarrier[]> {
  const dir = faceDir(homes.identity, custodyId);
  // A warded record rests under the face's WARD key, never its FCK: an FCK rotation re-seals none of them, and the ward tree stays as it stands.
  const specs = carrierTable().filter((r) => r.faceRecord !== undefined && r.custody !== "ward-cold");
  const out: FaceCarrier[] = [];
  for (const path of await io.list()) {
    if (!path.startsWith(`${dir}/`)) continue;
    const file = path.slice(dir.length + 1);
    if (file === FACE_TREE_FILE || file === WARD_TREE_FILE || file === CARD_MARK_FILE || file.includes("/")) continue;
    const spec = specs.find((r) => r.faceRecord!.inner.test(file));
    if (spec) out.push(faceCarrierFor(homes, custodyId, file, spec));
  }
  return out;
}

/** Open one face's FCK with the presented credentials, settling a left-behind rotation first; never throws on a credential. */
export async function openFaceTree(args: {
  readonly io: CustodyIo; readonly homes: CustodyHomes; readonly custodyId: string; readonly credentials: readonly Credential[];
}): Promise<FaceTreeOpening> {
  const treePath = faceTreePath(args.homes.identity, args.custodyId);
  await settleFaceRotation({ io: args.io, treePath, carriers: await faceCarriersOf(args.io, args.homes, args.custodyId) });
  const reading = decodeSlotTree(await args.io.read(treePath));
  if (reading.reading === "absent") return { reading: "tree-absent" };
  if (reading.reading === "unreadable") return { reading: "tree-unreadable", why: reading.why };
  const opened = await openTreeKey(reading.tree, args.credentials, nativeKdf);
  if (opened.reading !== "opens") return { reading: "no-slot-opens", notes: opened.notes };
  return { reading: "opens", fck: opened.treeKey, slot: opened.slot };
}

/** The tree standing for a face, readable or the reading that names why not. */
export async function readFaceTree(io: Pick<CustodyIo, "read">, homes: CustodyHomes, custodyId: string): Promise<{ readonly bytes: Uint8Array | null; readonly tree: SlotTree | null }> {
  const bytes = await io.read(faceTreePath(homes.identity, custodyId));
  const reading = decodeSlotTree(bytes);
  return { bytes, tree: reading.reading === "readable" ? reading.tree : null };
}

export { FACES_DIR };
