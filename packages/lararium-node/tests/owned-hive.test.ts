import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { waitHandle } from "@lararium/mesh/wait-handle";
import { standVesselHives } from "@lararium/keyhive/vessel-hives";
import { hiveDir, openHiveFiles } from "../src/hive-files.js";
import { homesOf } from "@lararium/keyhive/repo-homes";
import { ownedStore } from "../src/owned-store.js";

const seeded = (byte: number) => async () => new Uint8Array(32).fill(byte);
const fault = (_where: string, error: unknown) => { throw error; };
const place = { key: "place", seed: seeded(7), fault };

test("offline opener saves a word across openings", async () => {
  const dir = await mkdtemp(join(tmpdir(), "owned-hive-"));
  try {
    const url = await ownedStore(dir, place, async (repo) => (await repo.create<{ word: string }>({ word: "hello" })).url);
    await ownedStore(dir, place, async (repo) => {
      expect((await waitHandle<{ word: string }>(repo, url)).doc().word).toBe("hello");
    });
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test("an offline act reads a face's word once it lights that face", async () => {
  const dir = await mkdtemp(join(tmpdir(), "owned-hive-"));
  try {
    const rests = async (key: string) => openHiveFiles(hiveDir(dir, key));
    const hives = await standVesselHives({ seed: place.seed, rests: await rests("place") }, fault);
    const face = await hives.light("face", { seed: seeded(9), rests: await rests("face") });
    const repo = openRepo({ backend: face.backend });
    const { url } = await repo.create<{ word: string }>({ word: "kept" });
    await repo.shutdown();
    await hives.close();
    await ownedStore(dir, place, async (opened) => {
      await expect(waitHandle(opened, url), "control: the place alone holds no such document").rejects.toThrow();
      await homesOf(opened).light("face", await seeded(9)(), "0xcircle");
      expect((await waitHandle<{ word: string }>(opened, url)).doc().word).toBe("kept");
    });
  } finally { await rm(dir, { recursive: true, force: true }); }
});
