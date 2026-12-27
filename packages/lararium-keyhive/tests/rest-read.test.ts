import { expect, test } from "vitest";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { addressOfDocument, openRepo } from "@lararium/mesh/automerge-repo";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { readAtRest } from "@lararium/mesh/rest-read";

test("a read at rest answers every flushed word, holds nothing open, and answers null where nothing rests", async () => {
  const backend = new MemoryBackend(), repo = await openRepo({ backend });
  const doc = await repo.create<LarDoc>({ tiddlers: {} } as LarDoc), other = await repo.create({ words: {} });
  await doc.change((d) => { d.tiddlers["a/page"] = { tiddler: { title: "a/page", text: "words" } } as never; });
  await repo.flush(); await repo.removeFromCache(doc.documentId);
  const read = await readAtRest(backend, addressOfDocument(doc.documentId));
  expect(read).toEqual({ tiddlers: { "a/page": { tiddler: { title: "a/page", text: "words" } } } });
  expect(doc.documentId in repo.handles, "the read stood no handle").toBe(false);
  expect(other.documentId in repo.handles, "CONTROL: a document in use stays held").toBe(true);
  expect(await readAtRest(new MemoryBackend(), addressOfDocument(doc.documentId))).toBeNull();
});
