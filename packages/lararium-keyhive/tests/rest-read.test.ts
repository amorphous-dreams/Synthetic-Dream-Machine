import { expect, test } from "vitest";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { addressOfDocument, openRepo } from "@lararium/mesh/automerge-repo";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { onceArrived, readAtRest } from "@lararium/mesh/rest-read";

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

test("whoever waits for a document hears each arrival, what already rests first, until it has what it needs; then it hears nothing more", async () => {
  const backend = new MemoryBackend(), repo = await openRepo({ backend });
  const doc = await repo.create<LarDoc>({ tiddlers: {} } as LarDoc), at = addressOfDocument(doc.documentId);
  await repo.flush();
  const page = async (): Promise<boolean> => Object.keys((await readAtRest(backend, at))?.tiddlers ?? {}).includes("a/page"), seen: boolean[] = [];
  let came: () => void = () => {}, first: () => void = () => {};
  const arrived = new Promise<void>((resolve) => { came = resolve; }), looked = new Promise<void>((resolve) => { first = resolve; });
  onceArrived(backend, [at], async () => { const here = await page(); seen.push(here); first(); if (here) came(); return here; }, (error) => { throw error; });
  await looked;
  expect(seen, "what rests already gets one look").toEqual([false]);
  await doc.change((d) => { d.tiddlers["a/page"] = { tiddler: { title: "a/page", text: "words" } } as never; });
  await repo.flush(); await arrived;
  const heard = seen.length;
  await doc.change((d) => { d.tiddlers["b/page"] = { tiddler: { title: "b/page", text: "more" } } as never; });
  await repo.flush();
  expect(seen.at(-1)).toBe(true);
  expect(seen.length, "it stopped with the word it waited for").toBe(heard);
});

test("two documents that arrive together wake one look at a time, and the look that ends the wait stands alone", async () => {
  const backend = new MemoryBackend(), repo = await openRepo({ backend }), one = await repo.create({ word: "" }), two = await repo.create({ word: "" });
  await repo.flush();
  let looking = 0, most = 0, ready = false, ended = 0, over: () => void = () => {};
  const ends = new Promise<void>((resolve) => { over = resolve; });
  onceArrived(backend, [one, two].map((doc) => addressOfDocument(doc.documentId)), async () => {
    most = Math.max(most, ++looking); await repo.flush(); looking--;
    if (ready) { ended++; over(); }
    return ready;
  }, (error) => { throw error; });
  ready = true;
  await Promise.all([one, two].map((doc) => doc.change((d) => { d.word = "came"; }))); await repo.flush(); await ends;
  await one.change((d) => { d.word = "later"; }); await repo.flush();
  expect([most, ended]).toEqual([1, 1]);
});
