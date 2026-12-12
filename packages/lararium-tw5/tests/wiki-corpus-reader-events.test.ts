/**
 * wiki-corpus-reader-events — the paced fold slices by a count of titles, never by elapsed time.
 *
 * The fold once read `performance.now()` and yielded when a slice had held the loop 12 ms, so a clock shaped where it
 * yielded. Now it gives the loop back after a fixed count of titles: the yields land in the same places whatever any
 * clock reads, and the fold's answer stays the cold projection's.
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { WikiStoreAdapter, buildFixtureIsland, projectWikiSensorium } from "../src/wiki-store-adapter.js";
import { compositeCorpusReader, FOLD_SLICE_TITLES } from "../src/wiki-corpus-reader.js";

const seeds = Array.from({ length: 40 }, (_, i) => ({ title: `Carrier ${i}`, text: `<<~ ahu slot=\`#/a${i}\`>>\n\n! Head ${i}\n\nbody words number ${i} recurring grammar here\n\n<<~/ahu>>` }));

afterEach(() => { vi.restoreAllMocks(); });

/** Count the host tasks that ran inside one snapshot: a chain of immediates, each one a turn the fold gave back. */
async function turnsInside(run: () => Promise<unknown>): Promise<number> {
  let turns = 0;
  let live = true;
  const tick = (): void => { if (!live) return; turns++; setImmediate(tick); };
  setImmediate(tick);
  await run();
  live = false;
  return turns;
}

describe("the paced fold yields by count", () => {
  test("RED: the fold reads no clock, and a clock that leaps or stalls moves neither its yields nor its answer", async () => {
    const store = await buildFixtureIsland("w", seeds);
    const cold = projectWikiSensorium(await store.entries());

    const clock = vi.spyOn(performance, "now");
    const steady = await new WikiStoreAdapter(store, compositeCorpusReader(store, { sliceTitles: 4 })).snapshot();
    const readsInFold = clock.mock.calls.length;

    let t = 0;
    clock.mockImplementation(() => (t += 3_600_000));
    const leaping = await new WikiStoreAdapter(store, compositeCorpusReader(store, { sliceTitles: 4 })).snapshot();
    clock.mockImplementation(() => 0);
    const stalled = await new WikiStoreAdapter(store, compositeCorpusReader(store, { sliceTitles: 4 })).snapshot();

    expect(readsInFold, "the fold itself asks no clock").toBe(0);
    for (const fold of [steady, leaping, stalled]) expect(fold.readings).toEqual(cold.readings);
  });

  test("the host gets a turn between bounded slices: a finer slice gives more turns, an unbounded one gives none inside the fold", async () => {
    const store = await buildFixtureIsland("w", seeds);
    const fold = (sliceTitles: number) => {
      const reader = compositeCorpusReader(store, { sliceTitles });
      return async () => { const docs = await reader.docs(); await reader.foldPaced!(docs); };
    };
    const docsOnly = await turnsInside(async () => { await compositeCorpusReader(store).docs(); });
    const whole = await turnsInside(fold(Number.POSITIVE_INFINITY));
    const fine = await turnsInside(fold(2));
    const coarse = await turnsInside(fold(20));
    expect(fine).toBeGreaterThan(coarse);
    expect(coarse).toBeGreaterThan(whole);
    expect(whole).toBeLessThanOrEqual(docsOnly + 1);
    expect(FOLD_SLICE_TITLES).toBeGreaterThan(0);
  });
});
