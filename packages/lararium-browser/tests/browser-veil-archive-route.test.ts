/**
 * browser-veil-archive-route — the browser island rests the worn face's Archive alone: the floor's routing word routes the
 * worn PersonaGroup and nothing else, and a face it refuses mints no card.
 */
import { describe, expect, test, vi } from "vitest";
import { persistArchiveFloor } from "@lararium/keyhive";
import { browserRoutesVeilArchive } from "../src/browser-veil-archive-route.js";

const WORN = "group-of-the-worn-face";
const bytes = new Uint8Array([4, 4]);

describe("the browser's one archive route", () => {
  test("the routing word routes the worn face alone, for every worn reading", () => {
    for (const worn of [WORN, undefined, null, ""]) {
      for (const face of [WORN, "group-of-a-sibling", ""]) {
        expect(browserRoutesVeilArchive(worn)(face), `worn ${String(worn)} · face ${face}`).toBe(worn === WORN && face === WORN);
      }
    }
  });

  test("a sibling's floor exports nothing (no card mints); the worn face's lands at the island's writer", async () => {
    const persistVeilArchive = vi.fn(async () => {});
    const writers = { persistVeilArchive, routesVeilArchive: browserRoutesVeilArchive(WORN) };
    const exportVeilArchive = vi.fn(async () => bytes);
    const sibling = await persistArchiveFloor({ archiveOpens: true, writers, face: "group-of-a-sibling", exportVeilArchive });
    expect(sibling).toMatchObject({ wrote: [], refusals: [], unrouted: true });
    expect(exportVeilArchive).not.toHaveBeenCalled();
    const worn = await persistArchiveFloor({ archiveOpens: true, writers, face: WORN, exportVeilArchive });
    expect(worn.wrote).toEqual(["veil"]);
    expect(persistVeilArchive).toHaveBeenCalledWith(bytes, WORN);
  });
});
