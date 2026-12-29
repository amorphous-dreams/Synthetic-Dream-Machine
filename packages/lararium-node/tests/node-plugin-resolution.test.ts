/**
 * node-plugin-resolution — M1: the ONE node resolver, driven over a REAL fs CAS (sha256-keyed,
 * exactly the bytes a node vessel reads via `readCasBlobFromFs`/`casDirForStorage`) and a REAL
 * Crossroads board doc holding the signed highlight offering — never the mesh package's own
 * reproduced combinator (`vessel-island-pool-plugin-resolution.test.ts`'s `makeResolver`, which
 * hashes with an identity stub). The vessel calls it in ONE place
 * (`open-node-vessel.ts`'s `recipePlugins`), which the daemon VM, each pool mount and the doors' engines ask.
 */
import { describe, test, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as ed from "@noble/ed25519";
import { hex, sha256HexBytesSync } from "@lararium/mesh/crypto";
import { ENGINE_CORE_ID, type LarDoc } from "@lararium/mesh/base-doc";
import { signPluginOffering, pluginOfferingCid, type OfferedBlob, type PluginOffering } from "@lararium/mesh/plugin-offering";
import { computePluginsCid } from "@lararium/mesh/genesis-doc";
import { pluginOfferingAnnounceOf } from "@lararium/mesh/offering-announce";
import { casDirForStorage } from "../src/node-cas.js";
import { islandPluginReader, type IslandPluginPorts } from "@lararium/mesh/island-plugins";
import type { WikiRecipe } from "@lararium/mesh/wiki-recipe";

const GRAMMAR_ID  = "lar:///ha.ka.ba/lararium/plugins/lares/memetic-wikitext";
const SHADOWS_ID  = "lararium-boot-shadows";

const SEED = new Uint8Array(32).fill(44);
const sign = async (bytes: Uint8Array): Promise<string> => hex(await ed.signAsync(bytes, SEED));
const offerorKey = async (): Promise<string> => hex(await ed.getPublicKeyAsync(SEED));

/** Writes real bytes to `casDir/<sha256(bytes)>` and returns that cid — the real fs CAS a node
 *  vessel's own `readCasBlobFromFs` resolves, keyed by the SAME sha256 this module verifies with. */
function putRealBlob(casDir: string, bytes: Uint8Array): string {
  const cid = sha256HexBytesSync(bytes);
  mkdirSync(casDir, { recursive: true });
  writeFileSync(join(casDir, cid), bytes);
  return cid;
}

async function buildHighlightOffering(blobSha: string): Promise<{ offering: PluginOffering; cid: string }> {
  const blob: OfferedBlob = {
    id: "$:/plugins/tiddlywiki/highlight", version: "0.9.0", sha256: blobSha,
    provenance: {
      source: "https://github.com/tiddlywiki/tiddlywiki5", commit: "23859c84a",
      path: "plugins/tiddlywiki/highlight", licence: "BSD-3-Clause", author: "Jeremy Ruston and contributors",
    },
  };
  const offering = await signPluginOffering(
    { offeror: await offerorKey(), pluginsCid: computePluginsCid([blob]), blobs: [blob] }, sign);
  return { offering, cid: pluginOfferingCid(offering) };
}

/** A REAL Crossroads board doc — `offeringAnnouncesFromDoc` reads this exact tiddler shape off a
 *  live LarDoc; this fixture builds one directly rather than going through an Automerge handle
 *  (the shape is what the function certifies, not the CRDT machinery around it). */
function crossroadsDocHolding(offerings: readonly PluginOffering[]): LarDoc {
  const tiddlers: Record<string, unknown> = {};
  for (const offering of offerings) {
    const announce = pluginOfferingAnnounceOf(offering);
    const key = `lar:///ha.ka.ba/dreamnet/plugin-offering-announces/${encodeURIComponent(announce.offeringCid)}`;
    tiddlers[key] = { tiddler: { text: JSON.stringify(announce) } };
  }
  return { tiddlers } as unknown as LarDoc;
}

/** One ask at the vessel's own reader: the fixture hands the board and content store it would. */
const resolve = (o: { islandBlobs: ReturnType<IslandPluginPorts["islandBlobs"]>; recipe: WikiRecipe; board?: LarDoc; readBytes: IslandPluginPorts["readBytes"] }) =>
  islandPluginReader({ islandBlobs: () => o.islandBlobs, board: () => o.board, readBytes: o.readBytes, floorCid: async () => undefined })(o.recipe);

describe("★ M1 — the node resolver, driven over a real fs CAS and a real Crossroads board ★", () => {
  let casDir: string;
  let cleanup: () => void;

  beforeEach(() => {
    const storageDir = mkdtempSync(join(tmpdir(), "lar-node-plugin-resolution-"));
    casDir = casDirForStorage(storageDir);
    cleanup = () => rmSync(storageDir, { recursive: true, force: true });
  });
  afterEach(() => cleanup());

  test("★ TWO WIKIS DISJOINT, plus an EMPTY recipe, all read the boot set — the CAS holds the offering throughout ★", async () => {
    const grammarCid = putRealBlob(casDir, new TextEncoder().encode("the grammar plugin's bytes"));
    const shadowsCid = putRealBlob(casDir, new TextEncoder().encode("the boot-shadows bytes"));
    const coreCid    = putRealBlob(casDir, new TextEncoder().encode("the engine core bytes"));
    const highlightBytes = new TextEncoder().encode("the highlight plugin's real tiddler bytes");
    const highlightSha = sha256HexBytesSync(highlightBytes);
    putRealBlob(casDir, highlightBytes);

    const { offering, cid: offeringCid } = await buildHighlightOffering(highlightSha);
    const crossroadsDoc = crossroadsDocHolding([offering]);
    const board = crossroadsDoc;

    const islandBlobs = {
      core:    { id: ENGINE_CORE_ID, sha256: coreCid,    mimeType: "application/javascript" },
      grammar: { id: GRAMMAR_ID,     sha256: grammarCid, mimeType: "application/json" },
      shadows: { id: SHADOWS_ID,     sha256: shadowsCid, mimeType: "application/json" },
    };
    const readBytes = (cid: string) => { try { return new Uint8Array(readFileSync(join(casDir, cid))); } catch { return null; } };

    const withOffering = await resolve({
      islandBlobs, recipe: { wikiSlug: "wiki-a", pluginOfferings: [offeringCid] }, board, readBytes,
    });
    const withoutOffering = await resolve({
      islandBlobs, recipe: { wikiSlug: "wiki-b" }, board, readBytes,
    });
    const explicitEmpty = await resolve({
      islandBlobs, recipe: { wikiSlug: "wiki-c", pluginOfferings: [] }, board, readBytes,
    });

    expect(withOffering.ok).toBe(true);
    expect(withoutOffering.ok).toBe(true);
    expect(explicitEmpty.ok).toBe(true);
    if (!withOffering.ok || !withoutOffering.ok || !explicitEmpty.ok) return;

    const floor = [grammarCid, shadowsCid].sort();
    // The boot set stands in ALL THREE.
    for (const cids of [withOffering.pluginCids, withoutOffering.pluginCids, explicitEmpty.pluginCids]) {
      expect([...cids].sort().filter((c) => floor.includes(c))).toEqual(floor);
    }
    // DISJOINT in the optional portion: only wiki-a carries the highlight blob.
    expect(withOffering.pluginCids).toContain(highlightSha);
    expect(withoutOffering.pluginCids).not.toContain(highlightSha);
    expect(explicitEmpty.pluginCids).not.toContain(highlightSha);
    // The empty and absent recipes resolve to the SAME set — an explicit [] is no different from none.
    expect([...withoutOffering.pluginCids].sort()).toEqual([...explicitEmpty.pluginCids].sort());
  });

  test("★ missing-bytes refuses the mount BY NAME — the CAS lacks the selected blob's bytes ★", async () => {
    const highlightBytes = new TextEncoder().encode("bytes that never reach the CAS");
    const highlightSha = sha256HexBytesSync(highlightBytes);
    // Deliberately NOT written to casDir.
    const { offering, cid: offeringCid } = await buildHighlightOffering(highlightSha);
    const board = crossroadsDocHolding([offering]);
    const readBytes = (cid: string) => { try { return new Uint8Array(readFileSync(join(casDir, cid))); } catch { return null; } };

    const verdict = await resolve({
      islandBlobs: undefined, recipe: { wikiSlug: "wiki-missing", pluginOfferings: [offeringCid] }, board, readBytes,
    });
    expect(verdict.ok).toBe(false);
    if (!verdict.ok) expect(verdict.error).toMatch(/missing-bytes/);
  });

  test("★ corrupt-bytes refuses the mount BY NAME — the CAS holds bytes that no longer hash to the claim ★", async () => {
    const highlightBytes = new TextEncoder().encode("the real bytes");
    const highlightSha = sha256HexBytesSync(highlightBytes);
    // Write DIFFERENT bytes under the claimed cid — a torn / tampered local CAS entry.
    mkdirSync(casDir, { recursive: true });
    writeFileSync(join(casDir, highlightSha), new TextEncoder().encode("tampered bytes, wrong digest"));
    const { offering, cid: offeringCid } = await buildHighlightOffering(highlightSha);
    const board = crossroadsDocHolding([offering]);
    const readBytes = (cid: string) => { try { return new Uint8Array(readFileSync(join(casDir, cid))); } catch { return null; } };

    const verdict = await resolve({
      islandBlobs: undefined, recipe: { wikiSlug: "wiki-corrupt", pluginOfferings: [offeringCid] }, board, readBytes,
    });
    expect(verdict.ok).toBe(false);
    if (!verdict.ok) expect(verdict.error).toMatch(/corrupt-bytes/);
  });

  test("★ M2 — a recipe carrying pluginOfferingsFault refuses THIS wiki's resolution by name, malformed-offerings-field ★", async () => {
    const readBytes = () => null;
    const verdict = await resolve({
      islandBlobs: undefined,
      recipe: { wikiSlug: "wiki-torn", pluginOfferingsFault: "plugin-offerings field is a number" },
      
      readBytes,
    });
    expect(verdict.ok).toBe(false);
    if (!verdict.ok) expect(verdict.error).toMatch(/malformed-offerings-field/);
  });

  test("CONTROL — an island with no offerings at all and no fault resolves to the boot set alone", async () => {
    const grammarCid = putRealBlob(casDir, new TextEncoder().encode("grammar bytes"));
    const shadowsCid = putRealBlob(casDir, new TextEncoder().encode("shadows bytes"));
    const readBytes = (cid: string) => { try { return new Uint8Array(readFileSync(join(casDir, cid))); } catch { return null; } };
    const verdict = await resolve({
      islandBlobs: {
        grammar: { id: GRAMMAR_ID, sha256: grammarCid, mimeType: "application/json" },
        shadows: { id: SHADOWS_ID, sha256: shadowsCid, mimeType: "application/json" },
      },
      recipe: { wikiSlug: "solo" }, readBytes,
    });
    expect(verdict.ok).toBe(true);
    if (verdict.ok) expect([...verdict.pluginCids].sort()).toEqual([grammarCid, shadowsCid].sort());
  });

  test("★ ONE CALL — the daemon's open, each pool mount and the daemon island's ask reach one resolution, handed the recipe whole ★", () => {
    // A vessel's worker pool and daemon VM stand too heavy for this unit, so it reads the wiring off the source.
    const src = readFileSync(new URL("../src/open-node-vessel.ts", import.meta.url), "utf8");
    // A second call would mean a path grew a resolution of its own.
    expect(src.match(/islandPluginReader\(/g)).toHaveLength(1);
    const call = /islandPluginReader\(\{[\s\S]*?\n {4}\}\)/.exec(src)?.[0] ?? "";
    // The reader takes the caller's own recipe whole, so no vessel rebuilds it and drops a field.
    expect(call).toMatch(/^\s*floorCid: floorOf,$/m);
    expect(src).toMatch(/const floorOf = \(slug: string\) => followImageSeed\(\)\.then\(\(\) => vesselMountFloorCid\(/);
    expect(src, "the daemon's open").toMatch(/resolvePlugins: \(\) => recipePlugins\(/);
    expect(src, "each mount").toMatch(/resolvePluginCids: \(recipe, island\) => recipePlugins\(recipe, island\)/);
    expect(src, "the daemon island's ask").toMatch(/plugins: \(recipe\) => recipePlugins\(recipe\)/);
    // An island holds the founding record's blobs alone, never the engine the vessel serves over them, so its kernel reads no floor set.
    expect(readFileSync(new URL("../../lararium-tw5/src/sovereign-kernel.ts", import.meta.url), "utf8")).not.toContain("floorMountSet");
  });
});
