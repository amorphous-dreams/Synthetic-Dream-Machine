/**
 * genesis-region-cid — the engine/plugins content-CID split, and the false-schism cure.
 *
 * The engine CID reads as the hearth's TRUE-NAME and a pure function of the core BLOB's bytes; a plugin
 * change must never perturb it. The plugins CID tracks the composition and stays order-blind.
 *
 * THE LOAD-BEARING PROPERTY HERE READS AS A REFUSAL. Neither preimage carries a VERSION LABEL, because a
 * label makes a pure re-tag — identical bytes, renamed — mint a fresh identity, and any system that
 * identifies peers by these digests would then manufacture a schism out of an editorial act. The sha256
 * already binds every byte a label could describe. These tests assert the label cannot move anything.
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/genesis-doc
 */

import { describe, it, expect } from "vitest";
import { computeEngineCid, computePluginsCid, buildGenesisDoc, isStockTw5PluginTitle, type GenesisPluginEntry, type GenesisInputs } from "../src/genesis-doc.js";
import { LARES_MEMETIC_WIKITEXT_PLUGIN_URI } from "../src/lar-uris.js";

describe("genesis region content-CIDs — bytes name the region, labels never do", () => {
  const plugins = [
    { id: "lar:///plugins/b", version: "1.0", sha256: "bb" },
    { id: "lar:///plugins/a", version: "2.1", sha256: "aa" },
  ];

  it("engineCid runs deterministic and moves with the core BYTES", () => {
    expect(computeEngineCid("abcd")).toBe(computeEngineCid("abcd"));
    expect(computeEngineCid("abcd")).not.toBe(computeEngineCid("ef01"));
  });

  it("★ the engineCid preimage holds byte-identical — the core's sha256 alone names the engine ★", () => {
    // The true-name is a pinned value, never a recomputation: a preimage that grew a label (a version, a
    // packager's tag) would move these digests, and every hearth named under the old preimage would split
    // off over an editorial act. The label takes no part in the signature at all, so no re-tag can reach it.
    expect(computeEngineCid("abcd")).toBe("bd984e7e4c6880aa4fae3310d6c157ce8fe703d6f1fa6af6fe7fb6578be36539");
    expect(computeEngineCid("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"))
      .toBe("ba3cd8f6d215511c0892e020074b5403c75c0cbbdddfc5b4a70ed5a1f0f35fcf");
    // CONTROL: the pin is not a constant — other core bytes name another engine.
    expect(computeEngineCid("abce")).not.toBe("bd984e7e4c6880aa4fae3310d6c157ce8fe703d6f1fa6af6fe7fb6578be36539");
  });

  it("pluginsCid stays order-independent (sorted by id) and deterministic", () => {
    const reversed = [...plugins].reverse();
    expect(computePluginsCid(plugins)).toBe(computePluginsCid(reversed));   // write-order never perturbs it
  });

  it("★ a plugin RE-TAG never moves the pluginsCid, and a plugin's BYTES always do ★", () => {
    const reTagged = plugins.map((p) => (p.id === "lar:///plugins/a" ? { ...p, version: "2.2" } : p));
    expect(computePluginsCid(reTagged)).toBe(computePluginsCid(plugins));

    const rebuilt = plugins.map((p) => (p.id === "lar:///plugins/a" ? { ...p, sha256: "zz" } : p));
    expect(computePluginsCid(rebuilt)).not.toBe(computePluginsCid(plugins));
  });

  it("a plugin change NEVER perturbs the engineCid — the true-name holds through composition", () => {
    const engineBefore = computeEngineCid("abcd");
    const rebuilt = plugins.map((p) => (p.id === "lar:///plugins/a" ? { ...p, sha256: "zz" } : p));
    expect(computePluginsCid(rebuilt)).not.toBe(computePluginsCid(plugins));
    expect(computeEngineCid("abcd")).toBe(engineBefore);
  });

  it("an ADDED plugin moves the composition — the pair names WHAT composed, never WHO belongs", () => {
    const grown = [...plugins, { id: "lar:///plugins/c", version: "0.1", sha256: "cc" }];
    expect(computePluginsCid(grown)).not.toBe(computePluginsCid(plugins));
  });
});

/**
 * THE GRAMMAR REGION — kāhuli's fast ratchet, and what it deliberately EXCLUDES.
 *
 * Ruled: kāhuli overturns exactly two tiers, ENGINE and GRAMMAR. Every other plugin is CONTENT — offered
 * peer-to-peer as an `@cad` cap by any operator — so it ships in the island's blobs but stands OUTSIDE the
 * ratchet's identity. Folding it into the grammar epoch would make one operator's extra plugin overturn
 * everybody's grammar, which is precisely the schism the region CIDs exist to prevent.
 *
 * `computePluginsCid` keeps its general contract (fold whatever entries you hand it); the SELECTION is the
 * ruling, and it lives at one site so the mint and the verify can never disagree about what the region is.
 */
describe("the GRAMMAR region — the ratchet folds the grammar alone", () => {
  const blobOf = (s: string): Uint8Array => new TextEncoder().encode(s);
  const entry = (id: string, sha: string): GenesisPluginEntry =>
    ({ id, version: "1.0", sha256: sha, mimeType: "application/json", blob: blobOf(id) });
  const inputsWith = (plugins: readonly GenesisPluginEntry[]): GenesisInputs => ({
    actorSeed: "00".repeat(32), coreBlob: blobOf("tw5-core"), coreVersion: "5.5.0", coreSha256: "ab".repeat(32), plugins,
  });
  const GRAMMAR = LARES_MEMETIC_WIKITEXT_PLUGIN_URI;

  it("★ BASE SEED moves NEITHER region — it ships, and it ratchets nothing ★", () => {
    // `lararium-boot-shadows` is not a plugin at all: it is an array of API/shadow tiddlers, the base seed
    // that rides beside the lares/lararium bags. The old glob read every .json in the plugins dir as a
    // plugin and swept it into the composition, so base-seed material overturned an operator's plugin
    // epoch. Class is DECLARED now (read the declaration, never the path), and base belongs to neither
    // ratchet: its bytes are attested by the manifest blob sha, and a change moves the island, not an epoch.
    const grammar = entry(GRAMMAR, "11".repeat(32));
    const operatorPlugin = entry("$:/plugins/sq/streams", "22".repeat(32));
    const base: GenesisPluginEntry = { ...entry("lararium-boot-shadows", "44".repeat(32)), kind: "base" };

    const without = buildGenesisDoc(inputsWith([grammar, operatorPlugin]));
    const withBase = buildGenesisDoc(inputsWith([grammar, operatorPlugin, base]));
    expect(withBase.grammarCid, "base seed is not grammar").toBe(without.grammarCid);
    expect(withBase.pluginsCid, "base seed is not an operator plugin").toBe(without.pluginsCid);
    expect(withBase.engineCid,  "base seed is not the engine").toBe(without.engineCid);
    // …and it SHIPS regardless: a required blob, carried and attested, naming no epoch.
    expect(withBase.casEntries.length).toBeGreaterThan(without.casEntries.length);
  });

  it("★ a STOCK TW5 theme moves NEITHER region — it ships beside the core, and an operator's epoch never reads it ★", () => {
    // The vanilla and snowwhite themes pack from the core's own TW5 revision (build-tw5-themes.ts), so they ship in the boot set
    // and fold into no epoch. CONTROL: the same blob declared an operator's plugin moves the plugins region.
    const grammar = entry(GRAMMAR, "11".repeat(32));
    const operatorPlugin = entry("$:/plugins/sq/streams", "22".repeat(32));
    const stock: GenesisPluginEntry = { ...entry("$:/themes/tiddlywiki/vanilla", "55".repeat(32)), kind: "stock" };

    const without = buildGenesisDoc(inputsWith([grammar, operatorPlugin]));
    const withStock = buildGenesisDoc(inputsWith([grammar, operatorPlugin, stock]));
    expect(withStock.pluginsCid, "a stock theme is not an operator plugin").toBe(without.pluginsCid);
    expect(withStock.grammarCid).toBe(without.grammarCid);
    expect(withStock.engineCid).toBe(without.engineCid);
    expect(withStock.casEntries.length).toBeGreaterThan(without.casEntries.length);
    const asPlugin = buildGenesisDoc(inputsWith([grammar, operatorPlugin, { ...stock, kind: "plugin" }]));
    expect(asPlugin.pluginsCid).not.toBe(without.pluginsCid);
    // The class reads from the title's TW5-reserved namespace, never from a list of names.
    expect(isStockTw5PluginTitle("$:/themes/tiddlywiki/snowwhite")).toBe(true);
    expect(isStockTw5PluginTitle("$:/plugins/tiddlywiki/markdown")).toBe(true);
    expect(isStockTw5PluginTitle("$:/plugins/sq/streams")).toBe(false);
    expect(isStockTw5PluginTitle("$:/themes/someone/dark")).toBe(false);
  });

  it("★ the two regions are INDEPENDENT — an operator's collection never overturns the grammar ★", () => {
    const grammar = entry(GRAMMAR, "11".repeat(32));
    const alone = buildGenesisDoc(inputsWith([grammar]));
    const withPlugin = buildGenesisDoc(inputsWith([grammar, entry("$:/plugins/sq/streams", "22".repeat(32))]));
    // The operator's collection moved; the grammar epoch did not. This is the whole point of the split:
    // any operator offers their own plugins ON TOP of the required base without overturning anyone's grammar.
    expect(withPlugin.pluginsCid, "the operator's own region moves with their collection").not.toBe(alone.pluginsCid);
    expect(withPlugin.grammarCid, "the grammar epoch is theirs to keep").toBe(alone.grammarCid);
    expect(withPlugin.engineCid).toBe(alone.engineCid);
  });

  it("CONTROL — the GRAMMAR's own bytes DO overturn it, and the engine true-name holds throughout", () => {
    const alone = buildGenesisDoc(inputsWith([entry(GRAMMAR, "11".repeat(32))]));
    const moved = buildGenesisDoc(inputsWith([entry(GRAMMAR, "33".repeat(32))]));
    expect(moved.grammarCid, "the grammar's bytes are its ratchet").not.toBe(alone.grammarCid);
    expect(moved.engineCid, "the true-name never moves with the grammar").toBe(alone.engineCid);
  });

  /**
   * THE CAS MANIFEST WITNESSES EVERY REGION, INCLUDING THE ONE THAT MOVES.
   *
   * The manifest is the CAS plane's record of a genesis composition — what was baked, addressed by hash.
   * It carried the engine true-name and the operator's plugin region and NOT the grammar, which is the one
   * region kāhuli actually overturns. So a manifest could not tell two bakes apart by exactly the fact the
   * fast ratchet exists to move, and a reader reconciling a peer's CAS plane against its own would find the
   * grammar epoch simply absent from the record. The omission dates from before the split, when grammar and
   * plugins were one region and `pluginsCid` covered both.
   */
  describe("the genesis CAS manifest", () => {
    it("★ carries all THREE region CIDs — the fast ratchet is in the record that ships ★", () => {
      const built = buildGenesisDoc(inputsWith([
        entry(GRAMMAR, "11".repeat(32)),
        entry("$:/plugins/sq/streams", "22".repeat(32)),
      ]));
      const m = built.casManifest;
      expect(m.engineCid).toBe(built.engineCid);
      expect(m.grammarCid, "the manifest omits the region kāhuli overturns").toBe(built.grammarCid);
      expect(m.pluginsCid).toBe(built.pluginsCid);
    });

    it("CONTROL — a grammar overturn MOVES the manifest, where before it could not", () => {
      const before = buildGenesisDoc(inputsWith([entry(GRAMMAR, "11".repeat(32))]));
      const after  = buildGenesisDoc(inputsWith([entry(GRAMMAR, "33".repeat(32))]));
      expect(after.casManifest.grammarCid).not.toBe(before.casManifest.grammarCid);
      // The other two regions hold, so the manifest moved for the grammar ALONE.
      expect(after.casManifest.engineCid).toBe(before.casManifest.engineCid);
      expect(after.casManifest.pluginsCid).toBe(before.casManifest.pluginsCid);
    });
  });
});
