/**
 * face-keeping: whoever keeps a face's seed for this vessel, asked by named act, on any vessel alike.
 *
 * Where a keeper serves, the ask crosses to it and no seed reaches this side. Where this vessel holds its own custody, the keeper
 * stands here: the seed opens for the one act and zeroes. A vessel brings two ports, its keeper and its own custody.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/face-keeping
 */
import type { Repo } from "@lararium/mesh/automerge-repo";
import { FaceAtomMissing } from "@lararium/mesh/face-atom-custody";
import type { HatAtom } from "@lararium/mesh/lit-hat";
import { actSignerOf, faceKeyFrom, type FaceActs } from "@lararium/mesh/named-act";
import { keptFaceActs } from "./face-acts.js";
import type { Hive } from "./hive.js";
import type { HomeAbroad } from "./nexus-home.js";
import { faceStandsOn, homesOf, lightFaceOn } from "./repo-homes.js";

export interface FaceKeepingPorts {
  /** The keeper that serves this vessel, answering as `group`; null where the vessel holds its own custody. */
  keeper(group: string): FaceActs | null | Promise<FaceActs | null>;
  /** A copy of the seed this vessel's custody holds for `group`; it refuses `FaceAtomMissing` where it holds none. Whoever asked zeroes it. */
  seed(group: string): Promise<Uint8Array>;
}

export interface FaceKeeping {
  acts(group: string): FaceActs;
  /** The public key a face shows, or null where nobody here keeps an atom for it. Any other refusal throws. */
  key(group: string): Promise<string | null>;
  /** A face's atom as a wearer holds it: its key, and a signer by named act. It opens no home. */
  hat(group: string): Promise<HatAtom | null>;
  /** The same, with the face's own home standing on `repo`. A home that stands opens no seed; lighting one reads it, since a hive opens on its seed. */
  stand(repo: Repo, group: string): Promise<HatAtom | null>;
  /** The face's home at a Nexus another hearth founded, its own home lit first; null where nobody here keeps an atom for the face. */
  nexusHome(repo: Repo, group: string, at: { readonly nexus: string; readonly circle: (hive: Hive) => Promise<string> }): Promise<HomeAbroad | null>;
}

export function faceKeeping(ports: FaceKeepingPorts): FaceKeeping {
  const acts = (group: string): FaceActs => {
    const here = keptFaceActs({ group, seed: () => ports.seed(group) });
    return { enacts: async (by) => (await ports.keeper(group) ?? here).enacts(by) };
  };
  const key = async (group: string): Promise<string | null> => {
    try { return await faceKeyFrom(acts(group)); }
    catch (error) { if (error instanceof FaceAtomMissing) return null; throw error; }
  };
  const hat = async (group: string): Promise<HatAtom | null> => {
    const named = await key(group);
    return named === null ? null : { key: named, sign: actSignerOf(acts(group)) };
  };
  const stand = async (repo: Repo, group: string): Promise<HatAtom | null> => {
    const worn = await hat(group);
    if (worn === null || await faceStandsOn(repo, worn.key)) return worn;
    const seed = await ports.seed(group);
    try { await lightFaceOn(repo, worn.key, seed, group); } finally { seed.fill(0); }
    return worn;
  };
  return {
    acts, key, hat, stand,
    nexusHome: async (repo, group, at) => {
      const worn = await stand(repo, group);
      if (worn === null) return null;
      const atomSeed = await ports.seed(group);
      try { return await homesOf(repo).nexusHome(worn.key, { atomSeed, ...at }); } finally { atomSeed.fill(0); }
    },
  };
}
