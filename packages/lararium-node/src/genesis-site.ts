/**
 * genesis-site: the ONE resolver that names the genesis dir (seed.json + cas/).
 *
 * The founding, the daemon and the CLI all call it, because the genesis manifest is the CAS sweep's protect set
 * (an empty set means delete): two readers resolving differently would let one sweep away a seed the other
 * never saw.
 *
 * ORDER. An explicit declaration (`genesis=`, `LAR_GENESIS`) wins and never falls back; so does a configured
 * one (`config.resources.genesis`). Otherwise `<corpus>/genesis` when it holds a `seed.json` (a torn one stays
 * the root's to refuse; it never falls back). Otherwise the SHIPPED genesis of the build (`<repo>/genesis`),
 * read in place and never written, when it holds a seed. Otherwise the root path, failing as it always did.
 *
 * It reads paths alone, so a terminal line learns where the seed rests and loads no document engine. It imports no other module of
 * this package: `lares-config` calls it. `genesis-resolve` holds the seed's witness and compares its bytes.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";

export type GenesisSource = "explicit" | "configured" | "root" | "shipped";

export interface GenesisResolution {
  readonly dir: string;
  readonly source: GenesisSource;
}

export interface GenesisResolveInputs {
  readonly explicit?: string | undefined;
  readonly configured?: string | undefined;
  readonly corpusRoot: string;
  readonly shippedRoot: string;
}

const holdsSeed = (dir: string): boolean => existsSync(join(dir, "seed.json"));

export function resolveGenesis(inputs: GenesisResolveInputs): GenesisResolution {
  if (inputs.explicit !== undefined && inputs.explicit !== "") return { dir: inputs.explicit, source: "explicit" };
  if (inputs.configured !== undefined && inputs.configured !== "") return { dir: inputs.configured, source: "configured" };
  const rootDir = join(inputs.corpusRoot, "genesis");
  if (holdsSeed(rootDir)) return { dir: rootDir, source: "root" };
  const shippedDir = join(inputs.shippedRoot, "genesis");
  if (holdsSeed(shippedDir)) return { dir: shippedDir, source: "shipped" };
  return { dir: rootDir, source: "root" };
}
