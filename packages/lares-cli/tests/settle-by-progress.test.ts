/**
 * SETTLE BY PROGRESS. A settle over many carriers asks the islands a page at a time and waits until every page
 * answers; no clock ends it (unknown means wait). A fault that names no expired wait ends it by its own name.
 */
import { describe, test, expect } from "vitest";
import { askShore } from "../src/shore-core.js";
import type { SubmitResult } from "../src/verb-result.js";

type RunVerb = (name: string, args: Record<string, unknown>, did: string, opts: { timeoutMs: number }) => Promise<SubmitResult>;

const BAG = "lar:///ha.ka.ba/bags/seed";
const carriersOf = (n: number) => Array.from({ length: n }, (_, i) => ({ uri: `lar:///ha.ka.ba/seed/c${i}`, records: `h${i}`, heads: ["a".repeat(64)] }));

describe("settle by progress", () => {
  test("CONTROL: a fault that names no expired wait throws, and stops the settle", async () => {
    const run: RunVerb = async () => { throw new Error("no lares daemon at /x"); };
    await expect(askShore({ op: "settle", bag: BAG, carriers: carriersOf(3) }, "did:test", run, { sleep: async () => {} })).rejects.toThrow(/no lares daemon/);
  });
});
