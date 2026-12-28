/** A face lit again while its last life still closes waits for its files, and stands. */
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { standRepoHomes } from "@lararium/keyhive/repo-homes";
import { openHiveFiles } from "../src/hive-files.js";

const seedOf = (byte: number): Uint8Array => new Uint8Array(32).fill(byte);

test("a hat that turns back at once finds its own store free", async () => {
  const dir = await mkdtemp(join(tmpdir(), "lar-face-closes-")), faults: unknown[] = [];
  const homes = await standRepoHomes({ place: { key: "place", seed: async () => seedOf(1) }, rests: (key) => openHiveFiles(join(dir, key)), acts: () => ({ enacts: async () => { throw new Error("no act asked here"); } }), fault: (_where, error) => { faults.push(error); } });
  try {
    const first = await homes.light("face", seedOf(2), "group"), name = first.hive.id;
    const closed = homes.hives.darken("face");
    const again = await homes.light("face", seedOf(2), "group");
    await closed;
    expect(again).not.toBe(first);
    expect(homes.hives.face("face")).toBe(again);
    expect(again.hive.id).toBe(name);
    // Two closings asked at once answer as one, and the face lights after them.
    await Promise.all([homes.hives.darken("face"), homes.hives.darken("face")]);
    expect(homes.hives.face("face")).toBeNull();
    await homes.light("face", seedOf(2), "group");
    expect(homes.hives.face("face")).not.toBeNull();
    expect(faults).toEqual([]);
  } finally { await homes.repo.shutdown(); await rm(dir, { recursive: true, force: true }); }
});
