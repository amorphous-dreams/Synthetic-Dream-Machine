/**
 * shard-store — a forge shard's text reads out of the checkout's git.
 *
 * A shard names a tracked file by its cid and carries no body. The project's manifest in the forge wiki
 * (`lar:///ha.ka.ba/forge/<project>/manifest`, laid by `tools/forge-shards.mjs land`) serves as the index: its `head` field names
 * the commit the land walked, and each line of its text pins one file as `<path> <ni address> <size>`. The reader takes a cid to its
 * line, the line to its path at that commit, and the bytes out of the checkout's object store, as a library shelf's index line does
 * for a shelf body (`library-store.ts`). It hashes the bytes back to the cid before it answers, so it trusts no manifest and no path.
 *
 * It reads the manifest where the forge wiki projects it, and it spawns no git. A cid the standing manifest names nowhere (a shard
 * whose file moved on), a commit the checkout lacks, or no checkout at all answers null.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/blob-carriage
 */
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { niUriSha256FromHex, sha256HexBytesSync } from "@lararium/mesh/crypto";
import { readGitBlobAt } from "./git-tree-reader.js";
import { realmPlacement } from "./realm-labels.js";

const CID = /^[0-9a-f]{64}$/;

/** The forge wiki's slug (`FORGE_WIKI`, tools/forge-shards.mjs). */
const FORGE_WIKI = "forge";

/** The CAS face of the forge's shards: the bytes a project's manifest pins under `cid`, read from `checkout`'s git and verified. */
export function shardBlobReader(realmsHome: string, checkout: string): (cid: string) => Uint8Array | null {
  return (cid) => {
    const want = cid.toLowerCase();
    if (!CID.test(want)) return null;
    const address = ` ${niUriSha256FromHex(want)} `;
    // The realm labels say which realm's folder holds the forge wiki, read now, so a renamed realm still answers.
    const wikis = realmPlacement(dirname(realmsHome)).wikisBase(FORGE_WIKI);
    if (wikis === null) return null;
    const home = join(wikis, FORGE_WIKI, "ha.ka.ba", "forge");
    let projects: string[];
    try { projects = readdirSync(home).sort(); } catch { return null; }
    for (const project of projects) {
      let manifest: string;
      try { manifest = readFileSync(join(home, project, "manifest.tid"), "utf8"); } catch { continue; }
      const at = manifest.indexOf(address);
      const head = /^head: ([0-9a-f]{40,64})$/m.exec(manifest)?.[1];
      if (at < 0 || head === undefined) continue;
      const path = manifest.slice(manifest.lastIndexOf("\n", at) + 1, at);
      try {
        const bytes = readGitBlobAt(checkout, head, path);
        if (sha256HexBytesSync(bytes) === want) return new Uint8Array(bytes);
      } catch { /* the checkout holds no such commit or path */ }
    }
    return null;
  };
}
