/** `withheldFromReads` runs once per record on every read: its verdicts hold, and a pass over a store allocates near nothing. */
import { Session } from "node:inspector/promises";

/** The sampled allocations a stopped heap profile carries; the protocol sends `samples`, the shipped types name only `head`. */
const samplesOf = (profile: object): readonly { readonly size: number }[] => (profile as { readonly samples: readonly { readonly size: number }[] }).samples;
import { describe, expect, it } from "vitest";
import { localFilter } from "../src/record-port-projection.js";
import { withheldFromReads } from "../src/stay-home.js";

const oldLocal = (title: string): boolean => title === "$:/StoryList" || title === "$:/HistoryList" ||
  ["$:/state", "$:/temp", "$:/status", "$:/info/browser"].some((p) => title === p || title.startsWith(`${p}/`));

const store = Array.from({ length: 8000 }, (_, i) =>
  i % 4 === 0 ? `A plain note ${i}` : i % 4 === 1 ? `$:/config/lares/entry-${i}` : `lar:///ha.ka.ba/memory/stream/spirit.${i}`);

describe("the read door's title check", () => {
  it("answers the device-local filter as before", () => {
    const heads = ["$:/state", "$:/temp", "$:/status", "$:/info/browser", "$:/info", "$:/StoryList", "$:/HistoryList"];
    const titles = heads.flatMap((h) => [h, `${h}/`, `${h}/a`, `${h}x`, `x${h}`, `${h}\n`, h.toUpperCase()]);
    for (const title of [...titles, ...store]) expect(localFilter(title), JSON.stringify(title)).toBe(oldLocal(title));
  });

  it("allocates near nothing over a pass of 8,000 titles", async () => {
    let kept = 0;
    // indexed: a `for…of` here would charge the harness's own iterator results to the check
    const pass = (): void => { for (let i = 0; i < store.length; i++) if (withheldFromReads(store[i]!)) kept++; };
    for (let i = 0; i < 50; i++) pass();
    const session = new Session();
    session.connect();
    await session.post("HeapProfiler.startSampling", {
      samplingInterval: 4096, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true,
    } as never);
    for (let i = 0; i < 20; i++) pass();
    const { profile } = await session.post("HeapProfiler.stopSampling");
    session.disconnect();
    expect(kept).toBe(0);
    expect(samplesOf(profile).reduce((sum, s) => sum + s.size, 0) / 20).toBeLessThan(256 * 1024);
  });
});
