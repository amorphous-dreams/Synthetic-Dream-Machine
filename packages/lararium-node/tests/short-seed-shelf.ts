/**
 * A shelf for a suite that mounts the tracked genesis whole. The seed ships short, so this reads its CAS first and then the checkout's git,
 * by the road a house takes for a page its seed leaves out (`houseCanonGit`).
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { repoRoot } from "@lararium/mesh/node";
import { houseCanonGit } from "../src/canon-git-reader.js";

export function shelfReader(casDir: string): (cid: string) => Uint8Array | null {
  const git = houseCanonGit({ casDir, genesisDir: dirname(casDir), checkouts: [repoRoot] });
  return (cid) => { try { return new Uint8Array(readFileSync(join(casDir, cid))); } catch { return git.bodyOf(cid); } };
}
