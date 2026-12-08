/**
 * stays-home-window.test.ts — the per-read privacy verdict holds a window by count: every title answers as the law reads
 * it, a repeat answers from the window without re-reading the law, and the window never grows past its count.
 */
import { describe, expect, it, vi } from "vitest";

describe("staysHome's verdict window", () => {
  it("answers each title as the law does, re-reads no repeat, and holds no more than its count", async () => {
    vi.resetModules();
    const offer = await import("@lararium/mesh/canon-offer");
    const law = vi.spyOn(offer, "offerWithheldTitle");
    const { staysHome, STAYS_HOME_WINDOW } = await import("../src/stay-home.js");
    const titles = ["$:/temp/x", "$:/StoryList", "lar:///ha.ka.ba/memory/forge/x", "Plain"];
    const first = titles.map(staysHome);
    expect(first).toEqual([true, true, false, false]);
    const calls = law.mock.calls.length;
    expect(titles.map(staysHome)).toEqual(first);
    expect(law.mock.calls.length).toBe(calls);
    for (let i = 0; i < STAYS_HOME_WINDOW + 10; i++) staysHome(`t/${i}`);
    law.mockClear();
    staysHome("$:/temp/x");
    expect(law).toHaveBeenCalledTimes(1);
  });
});
