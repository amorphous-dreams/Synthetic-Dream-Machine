/**
 * sealed-store-island — what the node hands its daemon island so the content-key holder can stand there.
 *
 * THE HOLDER LIVES BESIDE THE KEY SEAT, in the daemon island, and the Keyhive package stays fs-blind. So the
 * node injects three rests, each beneath the island's rest grant (`IslandRestGrant`, the vessel's storage root), which
 * the vessel grants apart from every document (custody follows the keys):
 *
 *   sealed/   lockboxes, signed records and index rows (`sealed-store-fs`), and under `keyhive-chunks/` the
 *             Keyhive ciphertext each identity tracks per bag. No secret, no name, no key.
 *   cad/      the sealed values themselves, by `blake3:` address: the same tier the vessel registers and a
 *             relay serves. A value reads back only where its bytes still recompute to its address.
 *   cas/      the cleartext-local tier a staged body reads from and an opened body lands in, by the SHA-256
 *             of its plaintext: the tier the wake reads.
 *
 * The island and the vessel share one filesystem and no key: the island writes a sealed value into `cad/`, and
 * the vessel registers it by address (`seal-carrier-federation` `registerSealedCarrier`).
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-store
 */
import { join } from "node:path";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import type { SealedStoreShore } from "@lararium/keyhive/operator-daemon-behavior";
import { casDirForStorage, readVerifiedCasBlobFromFs, writeCasEntriesFs } from "./node-cas.js";
import { cadSealDir } from "./seal-carrier-federation.js";
import { fsProviderChunkRest, fsSealedStoreRest, sealedStoreDir } from "./sealed-store-fs.js";

/** The root the daemon island's rest grant names (`manifest.rest`); null for an island granted no rest on disk. */
export function islandRestDirOf(manifest: { readonly rest?: { readonly type: string; readonly dir?: string } }): string | null {
  const rest = manifest.rest;
  return rest?.type === "nodefs" && typeof rest.dir === "string" && rest.dir.length > 0 ? rest.dir : null;
}

/** The sealed store's shore for a daemon island whose rest grant names `restDir`. */
export function nodeSealedStoreShore(restDir: string): SealedStoreShore {
  const storageDir = restDir;
  const cadDir = cadSealDir(storageDir);
  const casDir = casDirForStorage(storageDir);
  return {
    rest: fsSealedStoreRest(sealedStoreDir(storageDir)),
    chunks: fsProviderChunkRest(join(sealedStoreDir(storageDir), "keyhive-chunks")),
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
