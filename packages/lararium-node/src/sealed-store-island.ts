/**
 * sealed-store-island — what the node hands its daemon island so the content-key holder can stand there.
 *
 * THE HOLDER LIVES BESIDE THE KEY SEAT, in the daemon island, and the Keyhive package stays fs-blind. So the
 * node injects three rests, each beneath the island's rest grant (`IslandRestGrant`, the vessel's storage root), which
 * the vessel grants apart from every document (custody follows the keys):
 *
 *   sealed/   lockboxes, signed records and index records (`sealed-store-fs`), and under `keyhive-chunks/` the
 *             Keyhive ciphertext each identity tracks per bag. No secret, no name, no key.
 *   cad/      the sealed values themselves, by `blake3:` address: the same tier the vessel registers and a
 *             relay serves. A value reads back only where its bytes still recompute to its address.
 *   cas/      the cleartext-local tier a staged body reads from and an opened body lands in, by the SHA-256
 *             of its plaintext: the tier the wake reads.
 *
 * ONE OWNER. The grant's tiers take their names here alone (`islandRestTiers`). `sealed/` and `cad/` answer the island
 * and nothing else: the vessel reads a sealed value, or the held set, only through the island's door (`sealed-value`,
 * `sealed-held`), then registers the body by address (`seal-carrier-federation` `registerSealedCarrier`). `cas/` stays the
 * one cleartext tier the wake reads: the island lands an opened body there and reads a staged one from it.
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-store
 */
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import type { SealedStoreShore } from "@lararium/keyhive/operator-daemon-behavior";
import { casDirForStorage, readVerifiedCasBlobFromFs, writeCasEntriesFs } from "./node-cas.js";
import { fsProviderChunkRest, fsSealedStoreRest, sealedStoreDir } from "./sealed-store-fs.js";

/** The tiers beneath a node island's rest grant: the one place they take their names. */
export function islandRestTiers(restDir: string): { readonly sealed: string; readonly cad: string; readonly cas: string } {
  return { sealed: sealedStoreDir(restDir), cad: cadSealDir(restDir), cas: casDirForStorage(restDir) };
}

/** The `cad/` tier beneath a rest grant: sealed values by `blake3:` address, apart from the cleartext `cas/`. */
export function cadSealDir(restDir: string): string {
  return join(restDir, "cad");
}

/** Every sealed value's address a `cad/` tier holds: names alone, never a body; an absent tier holds none. */
export function listSealedCids(cadDir: string): string[] {
  let names: string[];
  try { names = readdirSync(cadDir); } catch { return []; }
  return names.filter((n) => n.startsWith("blake3:"));
}

/** The root the daemon island's rest grant names (`manifest.rest`); null for an island granted no rest on disk. */
export function islandRestDirOf(manifest: { readonly rest?: { readonly type: string; readonly dir?: string } }): string | null {
  const rest = manifest.rest;
  return rest?.type === "nodefs" && typeof rest.dir === "string" && rest.dir.length > 0 ? rest.dir : null;
}

/** The sealed store's shore for a daemon island whose rest grant names `restDir`. */
export function nodeSealedStoreShore(restDir: string): SealedStoreShore {
  const tiers = islandRestTiers(restDir);
  const cadDir = tiers.cad;
  const casDir = tiers.cas;
  return {
    rest: fsSealedStoreRest(tiers.sealed),
    chunks: fsProviderChunkRest(join(tiers.sealed, "keyhive-chunks")),
    held: () => listSealedCids(cadDir),
    values: {
      read:  async (address) => readVerifiedCasBlobFromFs(address, cadDir),
      write: async (address, sealed) => { writeCasEntriesFs([{ cid: address, bytes: sealed }], cadDir); },
    },
    staged: {
      read:  (cid) => readVerifiedCasBlobFromFs(cid, casDir),
      write: (plaintext) => {
        const cid = sha256HexBytesSync(plaintext);
        writeCasEntriesFs([{ cid, bytes: plaintext }], casDir);
        return cid;
      },
    },
  };
}
