import { describe, expect, it, vi } from "vitest";
import { naluOut } from "../src/nalu-out.js";

const UNHELD = "requested base contains heads outside this document history";
const origin = { kind: "tw-local" } as never;
const page = (title: string): never => ({ tiddler: { title, text: "stew" } }) as never;
/** A layer that notes every wave and refuses while `refuses` answers a word. */
const layer = (refuses: (options: Record<string, unknown>) => string | null = () => null) => {
  const waves: unknown[][] = [];
  return { waves, writeFamily: async (puts: readonly { tiddler: { title: unknown } }[], gone: readonly string[], _origin: unknown, options?: object) => {
    waves.push([puts.map((put) => put.tiddler.title), [...gone], { ...options }]);
    const why = refuses({ ...options }); if (why) throw new Error(why);
  } };
};

describe("the nalu's out gate", () => {
  it("what a hand writes, hides and takes away leaves as one wave at the reading it built on", async () => {
    const soup = layer();
    await naluOut(soup as never, { bag: "b", origin, puts: [page("Soup")], tombstones: ["Broth"], retracts: ["Stock"], base: ["h1"], message: "m" });
    expect(soup.waves).toEqual([[["Soup"], ["Broth"], { bag: "b", base: ["h1"], retracts: ["Stock"], message: "m" }]]);
  });

  it("a reading the layer never held holds no words back, a delete's included", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const rebuilt = layer((options) => options["base"] ? UNHELD : null);
    await naluOut(rebuilt as never, { bag: "b", origin, tombstones: ["Soup"], base: ["lost"] });
    expect(rebuilt.waves).toEqual([[[], ["Soup"], { bag: "b", base: ["lost"] }], [[], ["Soup"], { bag: "b" }]]);
    expect(warn).toHaveBeenCalledOnce(); warn.mockRestore();
  });

  it("any other refusal reaches the hand, once", async () => {
    const full = layer(() => "the disk holds no more room");
    await expect(naluOut(full as never, { bag: "b", origin, puts: [page("Soup")], base: ["h1"] })).rejects.toThrow("no more room");
    expect(full.waves).toHaveLength(1);
  });
});
