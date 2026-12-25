/**
 * surface-fallback — A PAGE NEVER STAYS BLANK FOR ONE WIKI (`src/page/surface-fallback.ts`).
 *
 *   SF1 the page stands on the wiki its vessel names, and says nothing.
 *   SF2 RED a daemon wiki whose island does not open leaves the page on the herm, with one plain sentence naming the wiki
 *       and the reason. CONTROL: the herm's own failure has nowhere to fall and throws as it came.
 *   SF3 once an engine boots, a failure belongs to that wiki: no fall, and the herm never gets asked.
 */
import { describe, expect, test } from "vitest";
import { standOnSurface } from "../src/page/surface-fallback.js";

describe("the page's stand falls to the herm before any engine boots", () => {
  test("SF1 the asked wiki stands and the page says nothing", async () => {
    const asked: string[] = [];
    expect(await standOnSurface("daemon", "herm", async (at) => { asked.push(at); return `page of ${at}`; }, () => true)).toEqual({ made: "page of daemon", surface: "daemon", fell: null });
    expect(asked).toEqual(["daemon"]);
  });

  test("SF2 RED a daemon wiki that does not open leaves the page on the herm, in plain words — CONTROL: the herm's own failure throws", async () => {
    const asked: string[] = [];
    const stood = await standOnSurface("daemon", "herm", async (at) => { asked.push(at); if (at === "daemon") throw new Error("port-gone:island-absent"); return `page of ${at}`; }, () => true);
    expect(asked).toEqual(["daemon", "herm"]);
    expect(stood).toEqual({ made: "page of herm", surface: "herm", fell: "The daemon wiki did not open (port-gone:island-absent), so this page stands on the herm wiki." });
    await expect(standOnSurface("herm", "herm", async () => { throw new Error("port-reset:unnamed"); }, () => true)).rejects.toThrow("port-reset:unnamed");
  });

  test("SF3 a failure after an engine booted belongs to that wiki: nothing falls", async () => {
    const asked: string[] = [];
    await expect(standOnSurface("daemon", "herm", async (at) => { asked.push(at); throw new Error("the engine fell"); }, () => false)).rejects.toThrow("the engine fell");
    expect(asked).toEqual(["daemon"]);
  });
});
