/**
 * herm-layers: the herm's working, draft and personal documents stand at the place. A named one keeps its document and its pages, and
 * any number of starts end on the same three.
 */
import { MemoryBackend } from "@automerge/automerge-repo";
import { expect, test } from "vitest";
import { openRepo } from "../src/automerge-repo.js";
import { WordsWait } from "../src/document-backend.js";
import { emptyLarDoc, mutableLarRecord, tiddlerText, type LarDoc } from "../src/base-doc.js";
import { floorSlotTitle } from "../src/device-daemon-docs.js";
import { standHermLayers } from "../src/herm-layers.js";
import { storedRecord } from "../src/stored-record.js";

const PLACE = "ab".repeat(32), PAGE = "lar:///ha.ka.ba/herm/a-page";
const write = (text: string, title = PAGE) => (d: LarDoc) => { d.tiddlers[title] = storedRecord(mutableLarRecord(title, { text }, "test")); };

test("a layer the place already names keeps its document and every page in it", async () => {
  const repo = openRepo({ backend: new MemoryBackend() }), place = await repo.create<LarDoc>(emptyLarDoc()), standing = await repo.create<LarDoc>(emptyLarDoc());
  await standing.change(write("written before"));
  await place.change(write(standing.url, floorSlotTitle("herm", "working")));
  const stood = await standHermLayers(repo, place, PLACE);
  expect([stood.workingUrl, stood.recorded]).toEqual([standing.url, true]);
  expect(tiddlerText((await repo.find<LarDoc>(stood.workingUrl as never)).doc()?.tiddlers[PAGE])).toBe("written before");
});

test("two asks at once make one set, and a later start changes nothing", async () => {
  const repo = openRepo({ backend: new MemoryBackend() }), place = await repo.create<LarDoc>(emptyLarDoc());
  const [first, beside] = await Promise.all([standHermLayers(repo, place, PLACE), standHermLayers(repo, place, PLACE)]);
  expect(first.recorded, "a fresh layer says so").toBe(false);
  expect(beside).toEqual(first);
  expect(new Set([first.workingUrl, first.personalUrl]).size).toBe(2);
  const before = place.heads();
  expect(await standHermLayers(repo, place, PLACE)).toEqual({ ...first, recorded: true });
  expect(place.heads()).toEqual(before);
});

test("a name lands only after its document rests, so a store that refuses leaves no name that opens nothing", async () => {
  const repo = openRepo({ backend: new MemoryBackend() }), place = await repo.create<LarDoc>(emptyLarDoc());
  const refusing = { create: repo.create.bind(repo), flush: async () => { throw new Error("the disk refused"); } } as unknown as typeof repo;
  await expect(standHermLayers(refusing, place, PLACE)).rejects.toThrow("the disk refused");
  expect(Object.keys(place.doc()!.tiddlers)).toEqual([]);
  expect((await standHermLayers(repo, place, PLACE)).recorded).toBe(false);
});

test("a store that keeps the words sealed for want of room stops no layer: both stand, and the place names them", async () => {
  const repo = openRepo({ backend: new MemoryBackend() }), place = await repo.create<LarDoc>(emptyLarDoc());
  const full = { create: repo.create.bind(repo), flush: async () => { throw new AggregateError([new WordsWait("ENOSPC")]); } } as unknown as typeof repo;
  const stood = await standHermLayers(full, place, PLACE);
  expect(await standHermLayers(repo, place, PLACE)).toEqual({ ...stood, recorded: true });
});
