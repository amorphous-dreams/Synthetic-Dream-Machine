/**
 * bag-census-lines — `lares bag census <bag>` PRINTS THE RANKING THE VESSEL'S `bag-census` ANSWERS.
 *
 *   C1  the lines name the totals, then each title heaviest first with its load, versions, history, last actor and writer,
 *       then the actors
 *   C2  the door asks `bag-census` with the bag and the cut, prints the lines, and answers 0; `json=true` prints the answer whole
 *   C3  no bag: usage, exit 2; a vessel error: exit 4
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { censusLines, cmdBagCensus } from "../src/commands/bag.js";

const ANSWER = {
  bagUrl: "lar:///ha.ka.ba/wikis/daemon/personal", docUrl: "automerge:aC6pi6TJ1ZNx", changes: 9, ops: 99, titles: 2,
  scalarChars: 2_000_000, textChars: 10, loadBytes: 10_001_240,
  ranked: [
    { title: "lar:///ha.ka.ba/shrine/spirit/x/stream", changes: 7, ops: 20, textVersions: 7, scalarChars: 2_000_000, textChars: 0, loadBytes: 10_000_000, bodyChars: 400_000, lastActor: "abcdef0123456789", lastTime: 1_797_480_000, lastWriter: { modifier: "spirit-ah" } },
    { title: "lar:///ha.ka.ba/memory/note", changes: 2, ops: 79, textVersions: 1, scalarChars: 0, textChars: 10, loadBytes: 1_240, lastActor: "0123", lastTime: 0, lastWriter: {} },
  ],
  actors: [{ actor: "abcdef0123456789", changes: 9, ops: 99, loadBytes: 10_001_240 }],
};

const DID = async () => "did:key:z6MkTest";
const result = (output: unknown, status = "ok") => ({ status, ...(status === "error" ? { errorMessage: "bag-census-unresolved: no" } : {}), results: { summary: { output } } });

afterEach(() => vi.restoreAllMocks());

describe("lares bag census prints the ranking", () => {
  test("C1 — totals, then titles heaviest first, then actors", () => {
    const lines = censusLines(ANSWER);
    expect(lines[0]).toBe("bag census: lar:///ha.ka.ba/wikis/daemon/personal");
    expect(lines[2]).toContain("2 titles · 9 changes · 99 ops");
    const first = lines.findIndex((l) => l.includes("shrine/spirit/x/stream"));
    const second = lines.findIndex((l) => l.includes("memory/note"));
    expect(first).toBeGreaterThan(0);
    expect(second).toBeGreaterThan(first);
    expect(lines[first]).toContain("9.5MB");
    expect(lines[first]).toContain("modifier=spirit-ah");
    expect(lines[first]).toContain("abcdef01@");
    expect(lines.at(-1)).toContain("abcdef0123456789");
    // A longer list crosses as a count and a sample: the sample prints, and the lines say how many it leaves out.
    const bounded = (list: readonly unknown[], count: number) => ({ boundedArrayCount: count, tallies: {}, sha256: "0", sample: list, held: [], heldMore: 0 });
    const long = censusLines({ ...ANSWER, ranked: bounded(ANSWER.ranked, 40), actors: bounded(ANSWER.actors, 1671) });
    expect(long.some((l) => l.includes("shrine/spirit/x/stream"))).toBe(true);
    expect(long.some((l) => l.includes("38 more title(s)"))).toBe(true);
    expect(long.some((l) => l.includes("actors (1 of 1671)"))).toBe(true);
  });

  test("C2 — the door asks bag-census with the bag and the cut; json prints the answer whole", async () => {
    const asked: Array<[string, Record<string, unknown>]> = [];
    const run = (async (verb: string, args: Record<string, unknown>) => { asked.push([verb, args]); return result(ANSWER); }) as never;
    const out: string[] = [];
    vi.spyOn(console, "log").mockImplementation((line: string) => { out.push(line); });
    const code = await cmdBagCensus({ command: "bag", positional: [ANSWER.bagUrl], options: { top: "all" }, flags: new Set() } as never, run, DID);
    expect(code).toBe(0);
    expect(asked).toEqual([["bag-census", { bagUrl: ANSWER.bagUrl, top: "all" }]]);
    expect(out.some((l) => l.includes("shrine/spirit/x/stream"))).toBe(true);
    out.length = 0;
    await cmdBagCensus({ command: "bag", positional: [ANSWER.bagUrl], options: {}, flags: { json: true } } as never, run, DID);
    expect(JSON.parse(out.join("\n")).ranked).toHaveLength(2);
  });

  test("C3 — no bag answers usage; a vessel error answers 4", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await cmdBagCensus({ command: "bag", positional: [], options: {}, flags: new Set() } as never)).toBe(2);
    const run = (async () => result(undefined, "error")) as never;
    expect(await cmdBagCensus({ command: "bag", positional: ["x"], options: {}, flags: new Set() } as never, run, DID)).toBe(4);
  });
});
