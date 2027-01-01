/** What a device's landings last seated comes back from its state as it went in. */
import { expect, test } from "vitest";
import { sharesById } from "../src/share-words.js";
import { readLandedShares, restLandedShare, sharesToEnd } from "../src/landed-shares.js";

test("each share reads back its seats, its line and its entry; an emptied one reads back empty, and a stranger's tiddler reads as none", async () => {
  const kept = new Map<string, any>([["$:/config/lares/other", { tiddler: { title: "$:/config/lares/other", slug: "x" } }]]);
  const state = { listVisible: async () => [...kept.keys()], get: async (title: string) => kept.get(title), put: async (record: any) => void kept.set(record.tiddler.title, record) } as never;
  const garden = { entry: { slug: "garden", kind: "wiki" as const, owner: "ana" }, line: true, seats: new Map([["ben", new Map([["lock one", "read"], ["lock two", "edit"]] as const)], ["cy", new Map([["lock one", "edit"]] as const)]]) };
  const sdm = { entry: { slug: "sdm", kind: "bag" as const }, line: false, seats: new Map([["ben", new Map([["lock one", "read"]] as const)]]) };
  await restLandedShare(state, "ana/garden", garden); await restLandedShare(state, "sdm", sdm);
  expect(await readLandedShares(state)).toEqual(new Map<string, unknown>([["ana/garden", garden], ["sdm", sdm]]));
  await restLandedShare(state, "ana/garden", { ...garden, seats: new Map() });
  expect((await readLandedShares(state)).get("ana/garden")!.seats.size).toBe(0);
});

test("a memory that does not read says so, and never reads as a device that landed nothing", async () => {
  for (const text of ["{\"ben\":", "[]", "5", "null", "{\"ben\":5}", "{\"ben\":{\"lock\":\"own\"}}", undefined]) {
    const title = "$:/config/lares/share-landed/ana%2Fgarden", state = { listVisible: async () => [title], get: async () => ({ tiddler: { title, slug: "garden", kind: "wiki", owner: "ana", line: "yes", text } }) } as never;
    expect((await readLandedShares(state)).get("ana/garden"), String(text)).toMatchObject({ torn: true });
  }
});

test("a line ends a share the file holds, or one it lacks that a person's line opened; the household's default takes no ending", () => {
  const seats = new Map(), entry = { slug: "id-1", kind: "wiki" as const, owner: "ana" };
  const landed = new Map([["ana/id-1", { entry, line: true, seats }], ["ana/id-2", { entry, line: false, seats }]]);
  const words = { keyOf: (typed: string) => typed === "ana/notes" ? "ana/id-9" : typed, said: (key: string) => ({ "ana/id-1": "ana/garden", "ana/id-2": "ana/diary" })[key] ?? key };
  expect(sharesToEnd(["ana/notes", "ana/garden", "ana/diary", "ana/nobody"], ["ana/id-9"], landed, words).ends).toEqual(["ana/id-9", "ana/id-1"]);
  expect(sharesToEnd(["ana/garden"], [], landed, words, landed.get("ana/id-1")!.entry.kind === "wiki" ? "bag" : "wiki"), "a line about the other kind ends nothing").toEqual({ ends: [], among: [] });
});

test("RED: a wiki's share the file lost ends by the word its maker uses, with the maker in front or bare, and two makers' one word asks whose", () => {
  const id = (c: string): string => `id-${c.repeat(26)}`, [ana, cy] = ["a1".repeat(32), "c2".repeat(32)];
  const { keyOf, said } = sharesById([], [{ key: ana, words: new Map([[id("a"), "garden"]]) }, { key: cy, words: new Map([[id("c"), "garden"]]) }]), words = { keyOf, said: (key: string) => said(key) };
  const share = (owner: string, slug: string) => [`${owner}/${slug}`, { entry: { slug, kind: "wiki" as const, owner }, line: true, seats: new Map([["ben", new Map([["lock", "read" as const]])]]) }] as const;
  const one = new Map([share(ana, id("a"))]), two = new Map([...one, share(cy, id("c"))]);
  expect(said({ endingsOwed: [{ slug: `${ana}/${id("a")}` }] })).toEqual({ endingsOwed: [{ slug: `${ana}/garden` }] });
  for (const typed of ["garden", `${ana}/garden`, `${ana}/${id("a")}`]) expect(sharesToEnd([typed], [], one, words, "wiki").ends, typed).toEqual([`${ana}/${id("a")}`]);
  expect(sharesToEnd(["garden"], [], two, words, "wiki")).toEqual({ ends: [], among: [`${ana}/garden`, `${cy}/garden`] });
  expect(sharesToEnd([`${cy}/garden`], [], two, words, "wiki").ends).toEqual([`${cy}/${id("c")}`]);
});
