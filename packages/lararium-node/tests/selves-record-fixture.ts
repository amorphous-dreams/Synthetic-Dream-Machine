/**
 * selves-record-fixture — one face's persona plane (a document holding a signed public record) and the selves plane over
 * it (persona-selves-sealed#/design), composed as the node composes it: each record answers the rest its face stands at.
 */
import type { Repo } from "@automerge/automerge-repo";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { personaBagIdFor } from "@lararium/mesh/persona-scope";
import { selvesRecordOf } from "@lararium/mesh/persona-selves";
import { PERSONA_NAMESPACE } from "@lararium/mesh/lar-uris";

/** A persona-plane record title (the old signer pin's spelling) that stands beside the selves records. */
const SIGNER_DID_TIDDLER = `${PERSONA_NAMESPACE}/binding/signer-did`;
import { repoPersonaSelvesPlane } from "../src/persona-selves-plane.js";
import type { PlaneRest } from "../src/sealed-acts.js";

/** The group the witnesses' face stands in, and its selves record. */
export const GROUP = "d3".repeat(16);
export const RECORD = selvesRecordOf(GROUP);
/** The public act the plane holds: the floor folds it in the clear. */
export const PUBLIC_SIGNER = "did:key:zSEARCH-ME-the-public-signer";

/** The face's plane in `repo`: a clear document holding the signer pin, a public act. */
export async function standPlane(repo: Repo) {
  const plane = await repo.create<LarDoc>(emptyLarDoc());
  await new AutomergeDocStore(plane as never, personaBagIdFor(GROUP)).put(
    { tiddler: { title: SIGNER_DID_TIDDLER, text: PUBLIC_SIGNER } as never, meta: { authority: "lares-verb" } },
    { kind: "lares-verb", requestId: "plane-signer" },
  );
  return plane;
}

/** The selves plane over `repo`: `sealed` while the face stands lit, `shut` until it lifts. */
export const selvesOver = (repo: Repo, planeUrl: string, rest: PlaneRest) =>
  repoPersonaSelvesPlane(repo, [{ personaGroupId: GROUP, url: planeUrl }], async () => [{ handleIndex: 0, personaGroupId: GROUP }], {
    restOf: () => rest,
  });
