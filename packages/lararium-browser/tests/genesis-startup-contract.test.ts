/**
 * Browser's startup face consumes the seed-derived inventory over its HTTP byte
 * source, then verifies the exact named bytes in OPFS before a worker is eligible.
 */
import { describe, expect, test, vi } from "vitest";
import { buildGenesisDoc, genesisCasManifestFromSeed } from "@lararium/mesh/genesis-doc";
import { LARES_MEMETIC_WIKITEXT_PLUGIN_URI } from "@lararium/mesh/lar-uris";
import { sha256HexBytesSync, utf8Bytes } from "@lararium/mesh/crypto";
import { fetchGenesisCasToOpfs, readCasBlobFromOpfs } from "../src/browser-genesis.js";

describe("Browser startup contract — seed-derived HTTP/OPFS source", () => {
  test("fetches exactly the seed inventory and retains hash-valid bytes in OPFS", async () => {
    const core = utf8Bytes("browser startup core");
    const plugin = utf8Bytes("browser startup plugin");
    const artifact = buildGenesisDoc({
      actorSeed: "03".repeat(32),
      coreBlob: core,
      coreVersion: "test",
      plugins: [{
        id: LARES_MEMETIC_WIKITEXT_PLUGIN_URI,
        version: "test",
        sha256: sha256HexBytesSync(plugin),
        mimeType: "application/javascript",
        blob: plugin,
      }],
    });
    const manifest = genesisCasManifestFromSeed(artifact.seed);
    const bytesByCid = new Map(artifact.casEntries.map(({ cid, bytes }) => [cid, bytes]));
    const requested: string[] = [];
    vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
      const url = String(input);
      const cid = url.slice(url.lastIndexOf("/") + 1);
      requested.push(cid);
      const bytes = bytesByCid.get(cid);
      return bytes
        ? new Response(bytes.slice(), { status: 200 })
        : new Response("missing", { status: 404 });
    });
    try {
      await fetchGenesisCasToOpfs(manifest, "https://genesis.invalid/genesis");
      expect(requested).toEqual(manifest.blobs.map(({ cid }) => cid));
      for (const { cid } of manifest.blobs) {
        const bytes = await readCasBlobFromOpfs(cid);
        expect(bytes).not.toBeNull();
        expect(sha256HexBytesSync(bytes!)).toBe(cid);
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });

  test("refuses a source response whose bytes do not match its seed-named CID", async () => {
    const core = utf8Bytes("browser malformed source core");
    const plugin = utf8Bytes("browser malformed source plugin");
    const artifact = buildGenesisDoc({
      actorSeed: "04".repeat(32),
      coreBlob: core,
      coreVersion: "test",
      plugins: [{
        id: LARES_MEMETIC_WIKITEXT_PLUGIN_URI,
        version: "test",
        sha256: sha256HexBytesSync(plugin),
        mimeType: "application/javascript",
        blob: plugin,
      }],
    });
    const manifest = genesisCasManifestFromSeed(artifact.seed);
    vi.stubGlobal("fetch", async () => new Response(utf8Bytes("wrong bytes"), { status: 200 }));
    try {
      await expect(fetchGenesisCasToOpfs(manifest, "https://genesis.invalid/genesis"))
        .rejects.toThrow(/failed content-address verification/);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  test("one silent fetch among 32 never stalls the other 31: each lands in OPFS while it hangs", async () => {
    const bodies = Array.from({ length: 32 }, (_, i) => utf8Bytes(`a genesis blob, number ${i}`));
    const cids = bodies.map((b) => sha256HexBytesSync(b));
    const byCid = new Map(cids.map((cid, i) => [cid, bodies[i]!]));
    const manifest = {
      format: "lar-genesis-cas/v1", engineCid: "e", grammarCid: "g", pluginsCid: "p",
      blobs: cids.map((cid, i) => ({ cid, id: `blob-${i}`, mimeType: "application/octet-stream", version: "test" })),
    } as unknown as Parameters<typeof fetchGenesisCasToOpfs>[0];
    let silentSignal: AbortSignal | undefined;
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const cid = url.slice(url.lastIndexOf("/") + 1);
      if (cid === cids[0]) { silentSignal = init?.signal ?? undefined; return new Promise<Response>(() => {}); }
      return new Response(byCid.get(cid)!.slice(), { status: 200 });
    });
    try {
      void fetchGenesisCasToOpfs(manifest, "https://genesis.invalid/genesis");
      await vi.waitFor(async () => {
        for (const cid of cids.slice(1)) expect(await readCasBlobFromOpfs(cid)).not.toBeNull();
      });
      expect(await readCasBlobFromOpfs(cids[0]!)).toBeNull();
      expect(silentSignal?.aborted).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
