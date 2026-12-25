/**
 * THE BAKE NAMES WHAT IT AUTHORED AND WHAT IT BUILT (lar:///forge-hand.bake.splits-authored-from-derived). Every body under
 * genesis/cas reads as one class, by what writes it: AUTHORED canon (each floor index and every envelope one names, cut from
 * bags/), a STAMP the bake itself writes (the floor manifest and its plugins offering, the floor's pin roots), a BUILT body
 * (a skin, the boot shadows, a stock theme: the plugin build makes them from the commit's own source), or a VENDORED
 * one a pin fetches (the TW5 core, each shelf plugin of the library realm). The split design (tools/third-way/bake-splits-authored-from-derived.md) reads this
 * class first; the second witness carries the measured fact that turned the design: each built body's bytes also rest at its
 * tracked build output under packages/lararium-tw5/plugins, so git holds ONE object for both paths and genesis/cas adds no
 * history byte for it.
 */
import { describe, expect, test } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import type { GenesisSeed } from "@lararium/mesh/genesis-doc";
import { classifyGenesisCas, genesisBlobClass } from "../src/genesis-body-class.js";
import { readShelfPluginPins } from "../src/shelf-plugin-pins.js";

const REPO = fileURLToPath(new URL("../../../", import.meta.url));
const GENESIS = join(REPO, "genesis");
const PLUGINS = join(REPO, "packages", "lararium-tw5", "plugins");

const pins = readShelfPluginPins();
const SHELF = new Set(pins.map((pin) => pin.id));
const seed = (): GenesisSeed => JSON.parse(readFileSync(join(GENESIS, "seed.json"), "utf8")) as GenesisSeed;
const casCids = (): string[] => readdirSync(join(GENESIS, "cas")).filter((n) => /^[0-9a-f]{64}$/.test(n));

describe("genesisBlobClass reads a seed blob's class off its declared kind and id", () => {
  test("each kind lands in its class", () => {
    expect(genesisBlobClass("tiddlywikicore", {}, SHELF)).toBe("vendored");
    expect(genesisBlobClass("lararium-boot-shadows", { kind: "base" }, SHELF)).toBe("built");
    expect(genesisBlobClass("lar:///ha.ka.ba/lararium/plugins/lares/lararium", { kind: "lararium" }, SHELF)).toBe("built");
    expect(genesisBlobClass("lar:///ha.ka.ba/lararium/plugins/lares/memetic-wikitext", { kind: "grammar" }, SHELF)).toBe("built");
    expect(genesisBlobClass("$:/themes/tiddlywiki/vanilla", { kind: "stock" }, SHELF)).toBe("built");
    expect(genesisBlobClass("$:/plugins/flibbles/graph", { kind: "recipe-plugin" }, SHELF)).toBe("vendored");
    expect(genesisBlobClass("lar:///ha.ka.ba/lararium/plugins/lares/lararium-forge", { kind: "recipe-plugin" }, SHELF)).toBe("built");
    expect(genesisBlobClass("floor-manifest", { kind: "floor" }, SHELF)).toBe("stamp");
    expect(genesisBlobClass("floor-plugin-offering", { kind: "floor" }, SHELF)).toBe("stamp");
    expect(genesisBlobClass("floor-lares.index", { kind: "floor" }, SHELF)).toBe("authored");
  });
});

describe("the tree's genesis/cas classifies whole", () => {
  test("every member reads one class, every seed blob a member, and the unnamed members read authored envelopes", () => {
    const s = seed();
    const cids = casCids();
    const classes = classifyGenesisCas(s, cids, SHELF);
    expect(classes.size).toBe(cids.length);
    for (const blob of Object.values(s.blobs)) expect(classes.has(blob.sha256)).toBe(true);
    const tally = { authored: 0, stamp: 0, built: 0, vendored: 0 };
    for (const c of classes.values()) tally[c] += 1;
    expect(tally.vendored).toBe(1 + pins.length);
    for (const pin of pins) expect(s.blobs[pin.id]?.sha256, `${pin.id} rests at the body its pin names`).toBe(pin.sha256);
    expect(tally.stamp).toBe(2);
    expect(tally.built).toBeGreaterThanOrEqual(5);
    expect(tally.authored).toBe(cids.length - tally.stamp - tally.built - tally.vendored);
  });

  test("each BUILT body's bytes also rest at a tracked build output, so git keeps one object for both paths", () => {
    const outputs = new Set(readdirSync(PLUGINS).filter((n) => n.endsWith(".json"))
      .map((n) => sha256HexBytesSync(new Uint8Array(readFileSync(join(PLUGINS, n))))));
    const s = seed();
    for (const [id, blob] of Object.entries(s.blobs)) {
      if (genesisBlobClass(id, blob, SHELF) !== "built") continue;
      expect(outputs.has(blob.sha256), `${id} rests at no packages/lararium-tw5/plugins output`).toBe(true);
    }
  });
});
