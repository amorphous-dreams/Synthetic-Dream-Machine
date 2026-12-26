/** Carry persona acts in LarDocs; proof decides which records count. */
import type { DocHandle, Repo } from "@lararium/mesh/automerge-repo";
import { waitHandle } from "@lararium/mesh/wait-handle";
import {
  heldDocOf,
  personaActRecordsOfGroup,
  landPersonaActs,
} from "@lararium/mesh/persona-act-board";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { type SignedAct } from "@lararium/mesh/signed-act";

export async function appendPersonaActs(handle: DocHandle<LarDoc>, acts: readonly SignedAct[]): Promise<void> {
  await landPersonaActs(handle, acts);
}

export async function readFacePersonaRecords(repo: Repo, input: {
  readonly personaUrl: string;
  readonly group: string;
  readonly extraDocs?: readonly (LarDoc | null | undefined)[];
  /** A boot reads the plane only if this replica already holds it; a founder's door waits for its own doc. */
  readonly heldOnly?: boolean;
}): Promise<unknown[]> {
  const plane = input.heldOnly ? heldDocOf(repo, input.personaUrl) : (await waitHandle<LarDoc>(repo, input.personaUrl)).doc();
  return [plane, ...(input.extraDocs ?? [])].flatMap((doc) => personaActRecordsOfGroup(doc, input.group));
}
