/**
 * browser-rested-floor — read one floor's manifest off this browser's own content-addressed store, by its digest.
 *
 * The keeper reads it here before a `pulama admit floor` admits the floor: the bytes hash to the digest the person's pass names,
 * and they parse as a floor manifest. The manifest names each index, and each index each page, by content; whoever mounts the
 * floor checks those as it opens them (`resolveFloor`). So this read opens the manifest alone.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/the-worn-house#/the-pulama
 */
import { readFloorManifest } from "@lararium/mesh/floor-manifest";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { readCasBlobFromOpfs } from "./browser-genesis.js";

export type FloorManifestRead = { readonly ok: true } | { readonly ok: false; readonly why: string };

export async function readRestedFloor(manifest: string): Promise<FloorManifestRead> {
  const bytes = await readCasBlobFromOpfs(manifest).catch(() => null);
  if (!bytes) return { ok: false, why: "no such manifest rests in this browser" };
  if (sha256HexBytesSync(bytes) !== manifest) return { ok: false, why: "the bytes resting under that name hash to another" };
  const read = readFloorManifest(bytes);
  return "refusal" in read ? { ok: false, why: read.reason } : { ok: true };
}
