/**
 * born — A RECORD WHOSE WORDS NAME ITS CHANGE (`LarWriteOptions.born`).
 *
 * Two devices of one face each rescue the same words before either hears the other. As two plain writes they stand two records at one key,
 * and a hand that lets the draft go on one device lets go only the record it saw: the other's copy comes back. So the change that makes such
 * a record depends on the record alone. It stands on the document's first change, which every device of a layer shares, under an actor its
 * own words name, at no clock. Two devices then make one change, and the delete that took it on one takes it on both.
 */
import { applyChanges, change, getChangesMetaSince, getChangesSince, decodeChange, getObjectId, init, save } from "@automerge/automerge";
import { openRepo } from "../automerge-repo.js";
import { MemoryBackend } from "../document-backend.js";
import type { DocHandle } from "@automerge/automerge-repo";
import type { LarDoc } from "../base-doc.js";
import type { LarTiddlerRecord } from "../tiddler-store.js";
import { storedRecord } from "../stored-record.js";
import { hasOwnEntry } from "../stored-value.js";
import { canonicalJson } from "../field-form-structure.js";
import { sha256HexSync } from "../crypto.js";
import { mergeGuarded } from "../prototype-key-shore.js";

/** Whether `title` ever stood in the document: a born change there would stand beside what the title held, never after it. */
function everStood(doc: LarDoc, title: string): boolean {
  if (hasOwnEntry(doc.tiddlers, title)) return true;
  const tiddlers = getObjectId(doc.tiddlers);
  return getChangesSince(doc, []).some((bytes) => decodeChange(bytes).ops.some((op) => op.obj === tiddlers && op.key === title));
}

/**
 * Make `puts` ready as one born change, or answer null where they take a plain write: more than one record, a title that stood before, or a
 * document that began twice. The answer merges the change at its call and resolves once it rests, or answers null where the title came to
 * stand meanwhile.
 */
export async function bornMerge(handle: DocHandle<LarDoc>, puts: readonly LarTiddlerRecord[]): Promise<(() => Promise<unknown> | null) | null> {
  const doc = handle.doc(), record = puts[0];
  if (!doc || !record || puts.length !== 1 || everStood(doc, record.tiddler.title)) return null;
  const roots = getChangesMetaSince(doc, []).filter(({ deps }) => deps.length === 0);
  const first = roots.length === 1 ? getChangesSince(doc, []).find((bytes) => decodeChange(bytes).hash === roots[0]!.hash) : undefined;
  if (!first) return null;
  const [seed] = applyChanges(init<LarDoc>({ actor: sha256HexSync(canonicalJson(JSON.parse(JSON.stringify(record)))).slice(0, 32) }), [first]);
  if (!seed.tiddlers) return null;
  const made = change(seed, { time: 0 }, (draft) => { (draft.tiddlers as unknown as Record<string, unknown>)[record.tiddler.title] = storedRecord(record); });
  const beside = await openRepo({ backend: new MemoryBackend() }).import<LarDoc>(save(made));
  return () => hasOwnEntry(handle.doc()?.tiddlers, record.tiddler.title) ? null : mergeGuarded(handle, beside, "born record");
}
