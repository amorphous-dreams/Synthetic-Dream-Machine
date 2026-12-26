/** face-home-fixture — a founded face's home over a suite's one Repo. It checks what a ceremony hands it, as a hive would. */
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import type { Repo } from "@lararium/mesh/automerge-repo";
import { faceHomeOver, type LightFaceHome } from "../src/resolve-binding.js";

export const homeOnRepo = (repo: Repo, begun: Map<string, string> = new Map()): LightFaceHome => async ({ key, group, atomSeed, archive }) => {
  if (faceAtomKeyFromSeed(atomSeed, group).key !== key) throw new Error("face-home-fixture: the key names another atom");
  if (archive.length === 0) throw new Error("face-home-fixture: the ceremony handed no archive");
  return faceHomeOver(repo, { begins: (id) => { begun.set(id, key); }, holds: async (id) => begun.has(id) && (await repo.find(id as never).catch(() => null)) !== null });
};
