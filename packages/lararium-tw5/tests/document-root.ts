/**
 * document-root: a stand-in document with a real one beneath it. A store reads its document's heads as it opens, and only a real
 * Automerge root answers; `overDocument` lays a test's own fields over an empty one, writable as a plain object.
 */
import { openRepo } from "@lararium/mesh/automerge-repo";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const ROOT = (await openRepo({ backend: new MemoryBackend() }).create({ tiddlers: {} })).doc()!;

export function overDocument(fields: object = { tiddlers: {} }): LarDoc {
  return Object.create(ROOT, Object.fromEntries(Object.entries(fields).map(([name, value]) => [name, { value, writable: true, enumerable: true, configurable: true }]))) as LarDoc;
}
