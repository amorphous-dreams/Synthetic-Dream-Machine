/**
 * ea-breath.test.ts — the island wake ends on the island's own word: its `ea`, or a `fault` it names.
 *
 * NO CLOCK DECIDES THE ISLAND DEAD (causal-island law): a breath settles nothing, a fault rejects by name, and only the
 * expected type resolves.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/vessel-host
 */

import { describe, test, expect } from "vitest";
import { awaitIslandMsg } from "../src/vessel-host.js";
import { mkEa, mkBreath, mkFault, type IslandMsg_Ea } from "../src/island-protocol.js";

const WIKI = "lar:///ha.ka.ba/bags/test/wiki";

/** A bare in-memory wire: handlers + an emit, standing in for worker.listen. */
function fakeWire() {
  const handlers: Array<(raw: unknown) => void> = [];
  return {
    subscribe: (h: (raw: unknown) => void): (() => void) => {
      handlers.push(h);
      return () => {};
    },
    emit: (msg: unknown): void => {
      for (const h of handlers) h(msg);
    },
  };
}

describe("awaitIslandMsg — the island's own word ends the wake", () => {
  test("a named fault rejects by name", async () => {
    const wire = fakeWire();
    const wait = awaitIslandMsg<IslandMsg_Ea>({
      expectedType:  "ea",
      resetOnTypes:  ["breath"],
      rejectOnTypes: ["fault"],
      subscribe:     wire.subscribe,
    });

    wire.emit(mkFault(WIKI, "keyhive gate B failed"));

    await expect(wait).rejects.toThrow(/fault while waiting for ea: keyhive gate B failed/);
  });

  test("a breath never settles the wait — only the expected type resolves", async () => {
    const wire = fakeWire();
    const wait = awaitIslandMsg<IslandMsg_Ea>({
      expectedType: "ea",
      resetOnTypes: ["breath"],
      subscribe:    wire.subscribe,
    });

    wire.emit(mkBreath(WIKI, "slots"));
    wire.emit(mkEa(WIKI));

    const msg = await wait;
    expect(msg.type).toBe("ea");
    expect(msg.wikiUri).toBe(WIKI);
  });
});
