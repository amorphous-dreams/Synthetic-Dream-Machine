/**
 * names-on-pages — EACH PAGE HEARS THE NAMES OF THE FACE IT WEARS, and never another's.
 *
 *   N1 a page that arrives hears its face's names, and a page that arrives later hears the same reading
 *   N2 a face this browser holds no anchor for reads unheard, and a stopped vessel paints nothing more
 *   N5 a page hears the people in its own face's book, late pages too, and no other face's
 *   N6 the same book answers an address, once it came, and a page turned a moment ago answers by its new word
 *   N3 an act says done, unmoved or refused to the page, and a refusal still reaches its caller
 *   N4 an act speaks for the face whose page pressed it, ahead of the one the browser wears
 */
import { expect, test } from "vitest";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { nameThing } from "@lararium/mesh/place-book";
import { mintFace } from "@lararium/mesh/thing-id";
import { nameActIndex, namesOnPages, sayNameAct } from "../src/names-on-pages.js";

test("N1+N2 each page hears its own face, late pages too, and a face unknown here reads unheard", async () => {
  const repo = openRepo({ backend: new MemoryBackend() }), said: [string, unknown, string | undefined][] = [];
  const names = namesOnPages({
    repo, nexus: "a1".repeat(32), prefixOf: async (face) => (face === "ana" ? `0x${"b2".repeat(32)}` : null), bookOf: async () => null,
    paint: (face, verb, args, session) => { said.push([face, `${verb}:${String(args["board"])}`, session]); },
  });
  names.push("ana", "tab-1");
  await expect.poll(() => said.length).toBeGreaterThan(0);
  const first = said.length;
  names.push("ana", "tab-2");
  expect(said.slice(first)).toEqual([["ana", said[first - 1]![1], "tab-2"]]);
  names.push("nobody");
  await expect.poll(() => said.filter(([face]) => face === "nobody").map(([, heard]) => heard)).toContain("names-state:unheard");
  expect(said.some(([face, heard]) => face === "nobody" && heard === "names-state:heard")).toBe(false);
  names.stop();
  await repo.shutdown();
});

test("N5 a page hears the people in its own face's book, asked again where it could not open yet, and nobody else's", async () => {
  const repo = openRepo({ backend: new MemoryBackend() }), said: [string, string, string | undefined][] = [], ben = `handle-${"c3".repeat(32)}`; let asks = 0;
  const book = await repo.create<LarDoc>({ ...emptyLarDoc(), tiddlers: { [`$:/lares/names/${ben}`]: storedLarRecord(`$:/lares/names/${ben}`, { caption: "Ben from the market" }, "test") } });
  const names = namesOnPages({
    repo, nexus: "a1".repeat(32), prefixOf: async () => null, bookOf: async (face) => { asks += 1; return face === "ana" && asks > 1 ? book.url : null; },
    paint: (face, verb, args, session) => { if (verb === "people-state") said.push([face, JSON.stringify(args["people"]), session]); },
  });
  names.push("ana", "tab-1"); await expect.poll(() => asks).toBe(1); await Promise.resolve();
  names.push("ana", "tab-1"); names.push("cara");
  const heard = JSON.stringify([{ nym: ben, stands: "unheard" }]);
  await expect.poll(() => said).toEqual([["ana", heard, undefined]]);
  names.push("ana", "tab-2");
  expect(said[1]).toEqual(["ana", heard, "tab-2"]);
  names.stop();
  await repo.shutdown();
});

test("N3 an act says what came of it, and a refusal still reaches its caller", async () => {
  const said: unknown[] = [], say = (one: unknown): void => { said.push(one); };
  await sayNameAct("face-publish", async () => ({ nym: "n" }), say);
  await sayNameAct("face-take-down", async () => ({ moved: true }), say);
  await sayNameAct("face-take-down", async () => ({ moved: false }), say);
  await expect(sayNameAct("face-burn", async () => { throw new Error("name-moved: another word stands"); }, say)).rejects.toThrow("name-moved");
  expect(said).toEqual([
    { verb: "face-publish", band: "done", text: "" }, { verb: "face-take-down", band: "done", text: "" },
    { verb: "face-take-down", band: "unmoved", text: "" }, { verb: "face-burn", band: "refused", text: "name-moved: another word stands" },
  ]);
});

test("N4 an act speaks for the face whose page pressed it", async () => {
  const worn = async (): Promise<number> => 0;
  expect([await nameActIndex({}, 1, worn), await nameActIndex({}, undefined, worn), await nameActIndex({ persona: "2" }, 1, worn)]).toEqual([1, 0, 2]);
});

test("N6 the book a page hears answers by what it holds now, and reads as not come until the face's own page stands in it", async () => {
  const repo = openRepo({ backend: new MemoryBackend() }), face = mintFace(), mine = nameThing({ ...face, word: "ana", names: "face" });
  const layer = await repo.create<LarDoc>(emptyLarDoc());
  const names = namesOnPages({ repo, nexus: "a1".repeat(32), prefixOf: async () => null, bookOf: async () => layer.url, paint: () => {} });
  expect(names.placeBook("ana"), "no page of hers drew yet").toBeNull();
  names.push("ana");
  await new Promise((done) => setTimeout(done, 20));
  expect(names.placeBook("ana"), "a blank layer reads as a book that has not come").toBeNull();
  layer.change((doc) => { doc.tiddlers[mine.title] = storedLarRecord(mine.title, { ...mine }, "test"); });
  await expect.poll(() => names.placeBook("ana") === null ? [] : [...names.placeBook("ana")!.titles()]).toEqual([mine.title]);
  expect(names.placeBook("ben")).toBeNull();
  names.stop();
  await repo.shutdown();
});
