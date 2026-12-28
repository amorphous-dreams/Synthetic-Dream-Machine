/**
 * share-reaches-the-lit-sibling — the daemon island's share landing reaches a lit sibling without opening its sealed half.
 *
 * A face's catalog half rests sealed under that face's own content key, and the island's one holder carries the worn
 * face's. The landing asked for each lit sibling's half by address, waited the document bound on each (`[share-apply] h1's
 * catalog half unreached in 60007ms`) and answered `landed: 0 grant(s); 2 wait for a shut face` with every face open
 * (walked, 0dd4659ff). The behaviour of the carry and the lift lives in `share-apply.test.ts` (SA4, SA5); the walked hearth
 * proves the door. This reads the composition (static: the wiring lives in one function body):
 *
 *   W1 RED  the verb names NO catalog document for a lit sibling, hands the landing a carry over the vessel state,
 *           and the worn face's stand lifts what carried
 *   W2 RED  a lit sibling's hive hands the worn hive the cap events it delegated to it, at the sibling's light
 *   W3 RED  a landed share closes every named wiki's engine, so the next ask composes over the seat the landing left
 */
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";

const island = readFileSync(new URL("../src/operator-daemon-behavior.ts", import.meta.url), "utf8");

describe("the share landing reaches a lit sibling", () => {
  test("W1 RED (static): a lit sibling names no catalog half, the landing carries, and the wear lifts", () => {
    const verb = island.slice(island.indexOf('registry.register("share-apply"'), island.indexOf("working layer: async (entry, owner, members)"));
    expect(verb, "a sibling's half never rides a document find").toMatch(/litByIndex\.set\(entry\.handleIndex, \{ group: entry\.personaGroupId, catalogUrl: null \}\)/);
    expect(verb).not.toMatch(/faceCatalogDocUrl/);
    expect(verb).toMatch(/carry: shareCarryOver\(state\)/);
    const stand = island.slice(island.indexOf("THE WEAR LIFTS WHAT CARRIED"), island.indexOf('registry.register("share-apply"'));
    expect(stand, "the worn face's stand lifts the carried entries into its own half").toMatch(/liftCarriedShares\(\{ group,/);
  });

  test("W4 RED (static): the landing waits for every light before it counts the lit faces", () => {
    const verb = island.slice(island.indexOf('registry.register("share-apply"'), island.indexOf('registry.register("working-layer-seat"'));
    const waits = verb.indexOf("await facesSettled()"), counts = verb.indexOf("const litByIndex");
    expect(waits).toBeGreaterThan(-1);
    expect(counts).toBeGreaterThan(waits);
  });

  test("W2 RED (static): the sibling's light hands the worn hive the sibling's cap events for it", () => {
    const light = island.slice(island.indexOf("const lightJoinedFace = async"), island.indexOf("THE LIFT'S RE-REGISTRATION"));
    expect(light).toMatch(/joined\.keyhive\.receiveContactCard\(await worn\.contactCard\(\)\)/);
    expect(light).toMatch(/worn\.ingestPeerEvents\(await joined\.keyhive\.eventsForPeer\(id\)\)/);
  });

  test("W3 RED (static): the share landing closes the named wikis' engines, whose write slot a seat change leaves stale", () => {
    const verb = island.slice(island.indexOf('registry.register("share-apply"'), island.indexOf('registry.register("working-layer-seat"'));
    expect(verb).toMatch(/await seatWatchOf\(ctx\)\.during\(\(\) => applyShares\(/);
    expect(verb, "after the landing, before the answer, every named wiki's engine closes").toMatch(/await seatWatchOf\(ctx\)\.during\(\(\) => applyShares\([\s\S]*await namedWikiEngines\?\.dropAll\(\)[\s\S]*return \{ ok: true, \.\.\.applied/);
  });
});
