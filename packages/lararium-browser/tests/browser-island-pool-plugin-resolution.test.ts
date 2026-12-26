/** browser-island-pool-plugin-resolution — the browser's own plugin resolver over real OPFS: a recipe draws its signed offering, and bytes this origin cannot vouch for refuse. */
import { expect, test } from "vitest";
import * as ed from "@noble/ed25519";
import { hex, sha256HexBytesSync } from "@lararium/mesh/crypto";
import { ENGINE_CORE_ID } from "@lararium/mesh/base-doc";
import { signPluginOffering, pluginOfferingCid } from "@lararium/mesh/plugin-offering";
import { computePluginsCid } from "@lararium/mesh/genesis-doc";
import type { CasBlobLike } from "@lararium/mesh/cas";
import { writeBlobsToCasOpfs } from "../src/browser-genesis.js";
import { islandPluginReader } from "@lararium/mesh/island-plugins";
import { offeringAnnounceKey, pluginOfferingAnnounceOf } from "@lararium/mesh/offering-announce";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { readCasBlobFromOpfs } from "../src/browser-genesis.js";

const SEED = new Uint8Array(32).fill(21), bytes = (words: string) => new TextEncoder().encode(words);
const blobOf = (id: string, words = id) => ({ id, sha256: sha256HexBytesSync(bytes(id)), mimeType: "application/json", blob: bytes(words) }) satisfies CasBlobLike;
const grammar = blobOf("lar:///ha.ka.ba/lararium/plugins/lares/memetic-wikitext"), shadows = blobOf("lararium-boot-shadows");
const islandBlobs = { core: { id: ENGINE_CORE_ID, sha256: "33".repeat(32), mimeType: "application/javascript" }, grammar, shadows };
const floor = [grammar.sha256, shadows.sha256];

// OPFS outlives each case, so every offering names bytes of its own.
test.each<[string, string, string | null, (own: string) => unknown]>([
  ["whole bytes join the floor", "$:/plugins/whole", "$:/plugins/whole", (own) => ({ ok: true, pluginCids: [...floor, own].sort() })],
  ["absent bytes refuse", "$:/plugins/absent", null, () => ({ ok: false, error: expect.stringContaining("missing-bytes") })],
  ["bytes that hash elsewhere refuse", "$:/plugins/corrupt", "other bytes", () => ({ ok: false, error: expect.stringContaining("corrupt-bytes") })],
])("an offering's %s", async (_name, id, written, answers) => {
  const own = blobOf(id, written ?? id);
  await writeBlobsToCasOpfs({ grammar, shadows, ...(written === null ? {} : { own }) });
  const blob = { id, version: "0.9.0", sha256: own.sha256, provenance: { source: "https://example.test", commit: "c", path: "p", licence: "BSD-3-Clause", author: "a" } };
  const offering = await signPluginOffering({ offeror: hex(await ed.getPublicKeyAsync(SEED)), pluginsCid: computePluginsCid([blob]), blobs: [blob] }, async (b) => hex(await ed.signAsync(b, SEED)));
  const cid = pluginOfferingCid(offering);
  const board = { tiddlers: { [offeringAnnounceKey(cid)]: { tiddler: { text: JSON.stringify(pluginOfferingAnnounceOf(offering)) } } } } as unknown as LarDoc;
  const reader = islandPluginReader({ islandBlobs: () => islandBlobs, board: () => board, readBytes: readCasBlobFromOpfs, floorCid: async () => undefined });
  const resolve = async (pluginOfferings?: string[]) => { const said = await reader({ wikiSlug: "w", ...(pluginOfferings ? { pluginOfferings } : {}) }).catch((err: Error) => ({ ok: false as const, error: err.message })); return said.ok ? { ...said, pluginCids: [...said.pluginCids].sort() } : said; };
  expect(await resolve([cid])).toMatchObject(answers(own.sha256) as object);
  expect(await resolve(), "a recipe that names none draws the floor alone").toMatchObject({ ok: true, pluginCids: [...floor].sort() });
  expect(await resolve([`sha256:${"ff".repeat(32)}`]), "an offering nobody holds refuses").toMatchObject({ ok: false });
});
