/** What a device's landings last seated comes back from its state as it went in. */
import { expect, test } from "vitest";
import { readLandedShares, restLandedShare } from "../src/landed-shares.js";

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
