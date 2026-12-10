/**
 * THE LIVE FLOOR-UPDATE SIGNAL (floor-design §4, §14 Q2, §18 G7, C0b): a moved floor reaches the daemon island and every live
 * wiki as `floor-swap`; a wiki that refuses (or throws) keeps its floor and carries the reboot alert; a cool wiki hears nothing;
 * a per-recipe read swaps each island to its own floor and leaves one that reads null as it stands.
 */
import { describe, expect, test } from "vitest";
import { FLOOR_SWAP_DAEMON, swapFloorLive } from "../src/floor-pin.js";

describe("swapFloorLive", () => {
  test("each live wiki hears floor-swap; a refusal or a throw raises the reboot alert there alone; a cool wiki hears nothing", async () => {
    const heard: Array<[string, string]> = [];
    const pool = {
      inspect: () => [{ wikiId: "a", temperature: "wela" }, { wikiId: "b", temperature: "wela" }, { wikiId: "c", temperature: "wela" }, { wikiId: "d", temperature: "anu" }],
      placeWikiVerb: async (wikiId: string, opts: { verb: string; args: Record<string, unknown> }) => {
        heard.push([wikiId, opts.verb]);
        if (opts.verb !== "floor-swap") return { ok: true };
        if (wikiId === "b") return { ok: false, refusal: "floor-swap-unmounted", why: "this island mounts no floor" };
        if (wikiId === "c") throw new Error("the island exited");
        return { ok: true, floor: opts.args["floor"] };
      },
    };
    const reached = await swapFloorLive(pool, "f".repeat(64));
    expect(reached).toEqual([
      { wikiId: "a", swapped: true },
      { wikiId: "b", swapped: false, why: "this island mounts no floor" },
      { wikiId: "c", swapped: false, why: "the island exited" },
    ]);
    expect(heard).toEqual([["a", "floor-swap"], ["b", "floor-swap"], ["b", "system-alert"], ["c", "floor-swap"], ["c", "system-alert"]]);
  });

  test("the daemon island hears the swap first; a per-recipe floor read reaches each island with its own floor, and null skips it", async () => {
    const heard: Array<[string, string, unknown]> = [];
    const pool = {
      inspect: () => [{ wikiId: "a", temperature: "wela" }, { wikiId: "b", temperature: "wela" }],
      placeWikiVerb: async (wikiId: string, opts: { verb: string; args: Record<string, unknown> }) => { heard.push([wikiId, opts.verb, opts.args["floor"]]); return { ok: true }; },
    };
    const daemon = async (verb: string, args: Record<string, unknown>) => { heard.push([FLOOR_SWAP_DAEMON, verb, args["floor"]]); return { ok: false, refusal: "floor-swap-code-moved", why: "code moved" }; };
    const floorOf = (slug: string) => (slug === "b" ? null : slug === FLOOR_SWAP_DAEMON ? "d".repeat(64) : "a".repeat(64));
    const reached = await swapFloorLive(pool, floorOf, { daemon });
    expect(reached).toEqual([{ wikiId: FLOOR_SWAP_DAEMON, swapped: false, why: "code moved" }, { wikiId: "a", swapped: true }]);
    expect(heard).toEqual([[FLOOR_SWAP_DAEMON, "floor-swap", "d".repeat(64)], ["a", "floor-swap", "a".repeat(64)]]);
  });
});
