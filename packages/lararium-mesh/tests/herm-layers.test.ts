/**
 * herm-layers — the herm's working, draft and personal documents stand at the place: a named one keeps its document and its pages,
 * an unnamed one stands at the address the place's key derives, and any number of starts end on the same three.
 */
import * as A from "@automerge/automerge";
import { Repo } from "@automerge/automerge-repo";
import { expect, test } from "vitest";
import { emptyLarDoc, mutableLarRecord, tiddlerText, type LarDoc } from "../src/base-doc.js";
import { floorSlotTitle } from "../src/device-daemon-docs.js";
import { hermLayerUrl, layBlankAt, standHermLayers } from "../src/herm-layers.js";
import { storedRecord } from "../src/stored-record.js";

const PLACE = "ab".repeat(32), PAGE = "lar:///ha.ka.ba/herm/a-page";
const write = (text: string, title = PAGE) => (d: LarDoc) => { d.tiddlers[title] = storedRecord(mutableLarRecord(title, { text }, "test")); };

test("a layer the place already names keeps its document and every page in it", async () => {
  const repo = new Repo(), place = await repo.create<LarDoc>(emptyLarDoc()), standing = await repo.create<LarDoc>(emptyLarDoc());
  standing.change(write("written before"));
  place.change(write(standing.url, floorSlotTitle("herm", "working")));
  const stood = await standHermLayers(repo, place, PLACE);
  expect([stood.workingUrl, stood.recorded]).toEqual([standing.url, true]);
  expect(tiddlerText((await repo.find<LarDoc>(stood.workingUrl as never)).doc()?.tiddlers[PAGE])).toBe("written before");
  expect([stood.draftUrl, stood.personalUrl], "the two it named nowhere stand at the place's own addresses").toEqual([hermLayerUrl("draft", PLACE), hermLayerUrl("personal", PLACE)]);
});

test("a second start changes nothing, and another place derives other addresses", async () => {
  const repo = new Repo(), place = await repo.create<LarDoc>(emptyLarDoc());
  const first = await standHermLayers(repo, place, PLACE);
  expect(first.recorded, "a fresh layer says so").toBe(false);
  const layers = await Promise.all([first.workingUrl, first.draftUrl, first.personalUrl].map((url) => repo.find<LarDoc>(url as never)));
  layers[0]!.change(write("kept"));
  const heads = () => [place, ...layers].map((h) => h.heads());
  const before = heads();
  expect(await standHermLayers(repo, place, PLACE)).toEqual({ ...first, recorded: true });
  expect(heads()).toEqual(before);
  expect(new Set([...layers.map((h) => h.url), hermLayerUrl("working", "cd".repeat(32))]).size).toBe(4);
});

test("two starters that never heard of each other reach one document, and what each wrote stands in both", async () => {
  const vessel = new Repo(), tab = new Repo(), url = hermLayerUrl("draft", PLACE);
  const [ours, again] = await Promise.all([layBlankAt(vessel, url), layBlankAt(vessel, url)]), theirs = await layBlankAt(tab, url);
  expect(again, "two calls in one house make one document").toBe(ours);
  ours.change(write("ours")); theirs.change(write("theirs", `${PAGE}/2`));
  // Laying the blank again over a layer that holds words adds nothing and drops nothing.
  const written = ours.heads();
  expect((await layBlankAt(vessel, url)).heads()).toEqual(written);
  const both = A.merge(A.clone(ours.doc()!), theirs.doc()!);
  expect([PAGE, `${PAGE}/2`].map((t) => tiddlerText(both.tiddlers[t]))).toEqual(["ours", "theirs"]);
});
