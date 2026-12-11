/**
 * genesis-region-cid — the engine/plugins content-CID split, and the false-schism cure.
 *
 * The engine CID folds the core BLOB's bytes alone (the hearth's true name binds the seed-charter Nexus AID,
 * never the engine); a plugin change must never perturb it. The plugins CID tracks the composition and stays order-blind.
 *
 * THE LOAD-BEARING PROPERTY HERE READS AS A REFUSAL. Neither preimage carries a VERSION LABEL, because a
 * label makes a pure re-tag — identical bytes, renamed — mint a fresh identity, and any system that
 * identifies peers by these digests would then manufacture a schism out of an editorial act. The sha256
 * already binds every byte a label could describe. These tests assert the label cannot move anything.
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/genesis-doc
 */

import { describe, it, expect } from "vitest";
import { computeEngineCid, computePluginsCid, buildGenesisDoc, isStockTw5PluginTitle, GENESIS_CID_ENGINE_TIDDLER, type GenesisPluginEntry, type GenesisInputs } from "../src/genesis-doc.js";
import { HOUSE_PLUGINS_PREFIX, LARES_LARARIUM_PLUGIN_URI, LARES_MEMETIC_WIKITEXT_PLUGIN_URI } from "../src/lar-uris.js";
import { blobDescriptorUri } from "../src/base-doc.js";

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
    // The engine CID pins a value, never a recomputation: a preimage that grew a label (a version, a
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

  it("a plugin change NEVER perturbs the engineCid — the engine CID holds through composition", () => {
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
 * THE REGIONS' SELECTION — what each fold deliberately EXCLUDES.
 *
 * The grammar names no epoch (it drifts by use), so the seed bakes no grammar witness; the grammar blob ships and
 * moves no region the seed records. `computePluginsCid` keeps its general contract (fold whatever entries you hand
 * it); the SELECTION is the ruling, and it lives at one site so the mint and the verify can never disagree.
 */
describe("the regions' selection — what ships and what folds", () => {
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

  it("★ the grammar's own bytes move no region the seed records — the grammar holds no epoch ★", () => {
    const alone = buildGenesisDoc(inputsWith([entry(GRAMMAR, "11".repeat(32))]));
    const moved = buildGenesisDoc(inputsWith([entry(GRAMMAR, "33".repeat(32))]));
    expect(moved.pluginsCid, "the grammar is no operator plugin").toBe(alone.pluginsCid);
    expect(moved.engineCid).toBe(alone.engineCid);
    expect(Object.keys(moved.seed.tiddlers).some((t) => t.endsWith("/genesis-cid-grammar")), "the seed bakes no grammar witness").toBe(false);
    expect(moved.casEntries.length).toBe(alone.casEntries.length);
  });

  describe("the genesis CAS manifest", () => {
    it("★ carries the two region CIDs and no grammar ★", () => {
      const built = buildGenesisDoc(inputsWith([
        entry(GRAMMAR, "11".repeat(32)),
        entry("$:/plugins/sq/streams", "22".repeat(32)),
      ]));
      const m = built.casManifest;
      expect(m.engineCid).toBe(built.engineCid);
      expect(m.pluginsCid).toBe(built.pluginsCid);
      expect(m).not.toHaveProperty("grammarCid");
      expect(built).not.toHaveProperty("grammarCid");
    });
  });
});

describe("the seed's descriptors and witness notes say what the bytes hold", () => {
  const blobOf = (s: string): Uint8Array => new TextEncoder().encode(s);
  const built = buildGenesisDoc({
    actorSeed: "00".repeat(32), coreBlob: blobOf("tw5-core"), coreVersion: "5.5.0", coreSha256: "ab".repeat(32),
    plugins: [
      { id: LARES_MEMETIC_WIKITEXT_PLUGIN_URI, version: "1.0", sha256: "11".repeat(32), mimeType: "application/json", blob: blobOf("g") },
      { id: LARES_LARARIUM_PLUGIN_URI, version: "1.0", sha256: "22".repeat(32), mimeType: "application/json", blob: blobOf("h") },
      { id: "lararium-boot-shadows", version: "1.0", sha256: "44".repeat(32), mimeType: "application/json", blob: blobOf("b"), kind: "base" },
    ],
  });
  const fields = (title: string): Record<string, unknown> =>
    ((built.seed.tiddlers[title] as { tiddler: Record<string, unknown> }).tiddler);

  it("★ each house plugin's descriptor reads plugin-descriptor and installable; a base blob reads neither ★", () => {
    for (const id of [LARES_MEMETIC_WIKITEXT_PLUGIN_URI, LARES_LARARIUM_PLUGIN_URI]) {
      expect(id.startsWith(HOUSE_PLUGINS_PREFIX)).toBe(true);
      const d = fields(blobDescriptorUri(id));
      expect(d.tags).toBe("blob-descriptor plugin-descriptor");
      expect(d.pluginInstallable).toBe("true");
    }
    const base = fields(blobDescriptorUri("lararium-boot-shadows"));
    expect(base.tags).toBe("blob-descriptor");
    expect(base.pluginInstallable).toBeUndefined();
  });

  it("the engine witness note names the core's sha256 alone, and no true name", () => {
    const note = String(fields(GENESIS_CID_ENGINE_TIDDLER).note);
    expect(note).not.toMatch(/version|true-name|true name/);
    expect(note).toMatch(/sha256/);
  });
});
