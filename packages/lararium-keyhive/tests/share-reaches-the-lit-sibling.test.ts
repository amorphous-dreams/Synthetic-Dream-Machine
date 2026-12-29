/**
 * share-reaches-the-lit-sibling — the daemon's share landing counts and serves every lit face.
 *
 * What a landing writes reads in `share-apply.test.ts`. This reads the composition (static: the wiring lives in one function body):
 *
 *   W4 RED  the landing waits for every light before it counts the lit faces
 *   W3 RED  a landed share closes every named wiki's engine, so the next ask composes over the seat the landing left
 */
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";

const island = readFileSync(new URL("../src/operator-daemon-behavior.ts", import.meta.url), "utf8");

describe("the share landing reaches a lit sibling", () => {
  test("W4 RED (static): the landing waits for every light before it counts the lit faces", () => {
    const verb = island.slice(island.indexOf('registry.register("share-apply"'), island.indexOf('registry.register("working-layer-seat"'));
    const waits = verb.indexOf("await facesSettled()"), counts = verb.indexOf("const litByIndex");
    expect(waits).toBeGreaterThan(-1);
    expect(counts).toBeGreaterThan(waits);
  });

  test("W3 RED (static): the share landing closes the named wikis' engines, whose write slot a seat change leaves stale", () => {
    const verb = island.slice(island.indexOf('registry.register("share-apply"'), island.indexOf('registry.register("working-layer-seat"'));
    expect(verb).toMatch(/await seatWatchOf\(ctx\)\.during\(\(\) => applyShares\(/);
    expect(verb, "after the landing, before the answer, every named wiki's engine closes").toMatch(/await seatWatchOf\(ctx\)\.during\(\(\) => applyShares\([\s\S]*await namedWikiEngines\?\.dropAll\(\)[\s\S]*return \{ ok: true, \.\.\.applied/);
  });
});
