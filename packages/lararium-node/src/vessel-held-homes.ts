/**
 * vessel-held-homes — the homes a vessel reads and holds bodies in (`HeldHomes`), bound once for the standing vessel and every act.
 *
 * It stands apart from `held-git` since the canon home cuts pages with the wiki engine's own reader: a caller that only holds or reads
 * a body in git loads no engine.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/blob-carriage
 */
import { houseCanonGit } from "./canon-git-reader.js";
import { genesisCasDir } from "./genesis-artifact.js";
import { genesisGitOf, holdingRealm, type HeldHomes } from "./held-git.js";
import { daemonGenesisDir } from "./lares-config.js";
import { larRealmsHome } from "./vessel-paths.js";

/**
 * The homes a vessel's own holds take: the holding realm under the named house root, beside the cache `cacheDir` names, the shipped
 * genesis, the checkout whose git tracks it (`genesisGitOf`), so a floor an accept or a release stages rests each body develop
 * carries there, and the canon in the house's own git history. An image's genesis names no checkout; a config that refuses to
 * resolve names neither genesis nor canon.
 */
export function vesselHeldHomes(cacheDir: string, o: { readonly genesisDir?: string | undefined; readonly genesisPin?: string | null; readonly checkouts?: readonly string[] | undefined } = {}): HeldHomes {
  const homes = { realmRoot: holdingRealm(larRealmsHome()), cacheDir, ...(o.genesisPin !== undefined ? { genesisPin: o.genesisPin } : {}) };
  let genesisDir = o.genesisDir;
  try { genesisDir ??= daemonGenesisDir(); } catch { return homes; /* no resolvable genesis: the hold copies whole */ }
  return { ...homes, genesisCasDir: genesisCasDir(genesisDir), genesisGit: genesisGitOf(genesisDir), canon: houseCanonGit({ casDir: cacheDir, genesisDir, checkouts: o.checkouts }) };
}
