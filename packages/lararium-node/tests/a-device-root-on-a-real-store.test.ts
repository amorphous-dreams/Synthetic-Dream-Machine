/**
 * a-device-root-on-a-real-store: a device reaches its herm from its one secret over a sealed store on disk, and a lost layer says so.
 *
 *   DR1 a herm layer begun from the root rests, and the next opening computes its address and reads its word, with no pointer kept
 *   DR2 the store leaves and the root stays: a layer that rested once refuses `own-layer-gone`, and nothing begins in its place
 *   DR3 the root leaves and the store stays: `own-secret-gone`, and the words still read under the root a person brings back
 */
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test } from "vitest";
import type { AutomergeUrl, Repo } from "@lararium/mesh/automerge-repo";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { openOwnLayer, ownRoot, type OwnRoot } from "../../lararium-mesh/src/begin-layer.js";
import { layerDocUrl, wikiAddressKey } from "../../lararium-mesh/src/layer-address.js";
import { hiveDir } from "../src/hive-files.js";
import { ownedStore } from "../src/owned-store.js";

const place = { key: "place", seed: async () => new Uint8Array(32).fill(7), fault: (_where: string, error: unknown) => { throw error; } };
const dirs: string[] = [];
afterEach(async () => { for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true }); });

const LAYER = "herm/working", TITLE = "a note on the herm";
const hermUrl = (root: OwnRoot): AutomergeUrl => layerDocUrl(wikiAddressKey(root.secret, "herm"), "working");
const herm = (repo: Repo, root: OwnRoot) => openOwnLayer(repo, hermUrl(root), LAYER, root);

/** A device that began its herm, wrote one word and closed. */
async function device() {
  const dir = await mkdtemp(join(tmpdir(), "device-root-")); dirs.push(dir);
  const born = ownRoot(null, false, () => crypto.getRandomValues(new Uint8Array(32)));
  await ownedStore(dir, place, async (repo) => {
    const layer = await herm(repo, born);
    layer.change((doc) => { doc.tiddlers[TITLE] = storedLarRecord(TITLE, { text: "the hearth burns" }, "test") as never; });
    await repo.flush();
  });
  return { dir, root: { ...born, stood: [LAYER] } satisfies OwnRoot };
}
const words = (dir: string, root: OwnRoot) => ownedStore(dir, place, async (repo) => JSON.stringify((await herm(repo, root)).doc()?.tiddlers?.[TITLE] ?? null));

test("DR1: the next opening computes the address and reads the word", async () => {
  const { dir, root } = await device();
  expect(await words(dir, root)).toContain("the hearth burns");
});

test("DR2: the store leaves, and the layer that rested once refuses by name", async () => {
  const { dir, root } = await device();
  await rm(hiveDir(dir, place.key), { recursive: true, force: true });
  await expect(words(dir, root)).rejects.toMatchObject({ reason: "own-layer-gone" });
  expect(await words(dir, { ...root, stood: [] }), "CONTROL: a root that never saw it rest begins it blank").toBe("null");
});

test("DR3: the root leaves, and the store that holds words refuses a second secret", async () => {
  const { dir, root } = await device();
  expect(() => ownRoot(null, true, () => new Uint8Array(32))).toThrow(expect.objectContaining({ reason: "own-secret-gone" }));
  expect(await words(dir, root), "the kept words read under the root a person brings back").toContain("the hearth burns");
});
