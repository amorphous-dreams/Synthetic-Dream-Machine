/**
 * herm-landings-ride-the-daemon-door — THE VESSEL'S HERM LANDINGS TAKE THE DAEMON'S PUT (stage.loads.under-its-peak).
 *
 * The live meter logged `load bill for Y4SUMbNjCwfU… waits: no handler for "tiddler-put"`: the load bill, the lei board and
 * the restand proposal each placed a `tiddler-put` onto the herm's wiki-island road. Record verbs ride the daemon island for
 * every wiki, routed by `recipe`. The vessel wires all three through `hermLandings(hermAsk)` (herm-landings.ts); this suite
 * drives the real landings (`proposeRestand`, `leiBoardVerb`, `loadBillBook.bind`) through those doors over a recording
 * daemon ask, and reads the verb and the recipe each call carries.
 *
 *   W0  the recording ask catches a wrong recipe (a door built on another slug reads red)
 *   W1  the restand proposal puts through the daemon with recipe herm
 *   W2  the lei board puts through the daemon with recipe herm
 *   W3  the load bill puts through the daemon with recipe herm
 */
import { describe, expect, test } from "vitest";
import { hermPut, loadBillBook, type DaemonAsk } from "@lararium/mesh/load-bill";
import { leiBoardVerb } from "@lararium/mesh/pulama-board";
import { floorRemountDecision, proposeRestand } from "@lararium/mesh/floor-pin";
import { HERM_WIKI_SLUG } from "@lararium/mesh/wiki-recipe";
import { hermLandings } from "../src/herm-landings.js";

type Call = { readonly verb: string; readonly args: Record<string, unknown> };

/** A daemon ask that records each call and answers ok. */
function recordingAsk(): { readonly ask: DaemonAsk; readonly calls: Call[] } {
  const calls: Call[] = [];
  return { calls, ask: async (verb, args) => { calls.push({ verb, args }); return { ok: true }; } };
}

/** Each call put through the daemon and named the herm's recipe. */
function expectHermPuts(calls: readonly Call[], count: number): void {
  expect(calls).toHaveLength(count);
  for (const c of calls) {
    expect(c.verb).toBe("tiddler-put");
    expect(c.args["recipe"]).toBe(HERM_WIKI_SLUG);
  }
}

const REMOUNT = floorRemountDecision({ floorSwap: false }, "a".repeat(64));

describe("the vessel's herm landings ride the daemon's put", () => {
  test("W0 — the recording ask catches a door built on a wrong recipe", async () => {
    const { ask, calls } = recordingAsk();
    expect(await proposeRestand(hermPut(ask, "daemon"), REMOUNT)).toBe(true);
    expect(() => expectHermPuts(calls, 1)).toThrow();
  });

  test("W1 — the restand proposal puts through the daemon with recipe herm", async () => {
    const { ask, calls } = recordingAsk();
    expect(await proposeRestand(hermLandings(ask).restand, REMOUNT)).toBe(true);
    expectHermPuts(calls, 1);
  });

  test("W2 — the lei board puts through the daemon with recipe herm", async () => {
    const { ask, calls } = recordingAsk();
    await hermLandings(ask).leiBoard(leiBoardVerb(1, [{ rite: "kukulu", branch: "develop" }], "lei-give", "hand"));
    expectHermPuts(calls, 1);
  });

  test("W3 — the load bill puts through the daemon with recipe herm", async () => {
    const { ask, calls } = recordingAsk();
    const book = loadBillBook({ place: () => ({ bag: "daemon", sealed: false }) });
    book.hear({ documentId: "Y4SUMbNjCwfU", ops: 9, changes: 3, loadMs: 12, engineBytes: null, raisedBytes: null });
    await book.bind(hermLandings(ask).loadBill);
    expectHermPuts(calls, 1);
    expect(book.owed()).toEqual([]);
  });
});
