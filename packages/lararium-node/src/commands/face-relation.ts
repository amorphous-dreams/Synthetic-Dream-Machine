/**
 * face-relation — the relation F a face's verified log pins: the identity its daemon canon bag carries (`bags/daemon-<F>`).
 *
 * The face proves through the intent door's face load (anchor, verified KEL, the signed log), and the relation reads off its
 * projection. A face whose log pins none answers null, never a refusal, so a reader that maps faces to folders reads on.
 */
import type { Repo } from "@automerge/automerge-repo";
import { faceRecordsOf } from "@lararium/mesh/face-reading";
import { faceRelationOf } from "@lararium/mesh/face-relation";
import { loadIntentFace, IntentRefused } from "./intent.js";

export async function readFaceRelation(opts: { readonly repo: Repo; readonly catalogUrl?: string; readonly face?: number }): Promise<{ relation: string | null }> {
  const { group, face, personaPlane } = await loadIntentFace(opts.repo, opts.catalogUrl, { index: opts.face });
  if (!personaPlane) throw new IntentRefused("face-log-unreadable: the catalog names no persona plane for the face");
  return { relation: faceRelationOf(face.project(faceRecordsOf([personaPlane.doc()], group), group)) };
}
