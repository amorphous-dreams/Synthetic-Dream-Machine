/**
 * THE LIVE FLOOR-UPDATE SIGNAL (floor-design §4, §14 Q2, §18 G7, C0b): a moved checkout floor reaches every live wiki as
 * `floor-swap`; a wiki that refuses (or throws) keeps its floor and carries the reboot alert; a cool wiki hears nothing.
 */
import { describe, expect, test } from "vitest";
import { swapFloorLive } from "../src/floor-pin.js";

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
});
