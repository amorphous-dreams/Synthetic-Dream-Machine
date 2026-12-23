/**
 * SETTLE BY EVIDENCE. A settle over many carriers asks the islands a page at a time, in order, and each ask holds until its
 * island answers: no clock ends it and no pause re-asks it. An island whose socket went names itself unsettled by its request
 * id (`settle-unanswered`) and ends the settle; a fault that names no lost answer ends it by its own name.
 */
import { describe, test, expect, vi } from "vitest";
import { VERB_RESULT_KEY } from "@lararium/mesh/verb-tiddler";
import { askShore, SETTLE_PAGE } from "../src/shore-core.js";
import { OutcomeUnknown } from "../src/local-connector.js";
import type { SubmitResult } from "../src/verb-result.js";

type RunVerb = (name: string, args: Record<string, unknown>, did: string) => Promise<SubmitResult>;

const BAG = "lar:///ha.ka.ba/bags/seed";
const carriersOf = (n: number) => Array.from({ length: n }, (_, i) => ({ uri: `lar:///ha.ka.ba/seed/c${i}`, records: `h${i}`, heads: ["a".repeat(64)] }));
const islandOf = (name: string): "wiki:works" | "daemon" => (name === "wiki-act" ? "wiki:works" : "daemon");
const pageOf = (name: string, args: Record<string, unknown>) => ((islandOf(name) === "wiki:works" ? args["args"] : args) as { carriers: Array<{ uri: string }> }).carriers;
const settled = (page: Array<{ uri: string }>): SubmitResult => ({
  status: "done", requestId: "req-s",
  results: { [VERB_RESULT_KEY]: { ok: true, output: { ok: true, op: "settle", mirrored: true, settled: page.map((c) => c.uri), settledCount: page.length, elsewhere: [], elsewhereCount: 0, superseded: [], supersededCount: 0 } } },
} as SubmitResult);
const ROSTER = { status: "done", requestId: "req-r", results: { [VERB_RESULT_KEY]: { ok: true, output: { islands: ["wiki:works", "daemon"] } } } } as SubmitResult;

describe("settle by evidence", () => {
  test("an island that holds its answer across a clock jump keeps the settle pending; its answer lands the page", async () => {
    vi.useFakeTimers();
    try {
      let release!: () => void;
      const held = new Promise<void>((resolve) => { release = resolve; });
      const asked: string[] = [];
      const run: RunVerb = async (name, args) => {
        if (name === "shore-islands") return ROSTER;
        asked.push(islandOf(name));
        if (islandOf(name) === "daemon") await held;
        return settled(pageOf(name, args));
      };
      const settle = askShore({ op: "settle", bag: BAG, carriers: carriersOf(3) }, "did:test", run);
      let done = false;
      void settle.then(() => { done = true; });
      vi.setSystemTime(Date.now() + 1e12);
      await vi.advanceTimersByTimeAsync(1e9);
      expect(done).toBe(false);
      expect(asked).toEqual(["wiki:works", "daemon"]);
      release();
      const answer = await settle;
      expect(answer).toMatchObject({ ok: true, output: { settledCount: 3 } });
      expect(asked).toEqual(["wiki:works", "daemon"]);
    } finally { vi.useRealTimers(); }
  });

  test("an island whose socket went names itself unsettled by its request id, and no page re-asks", async () => {
    const asked: string[] = [];
    const run: RunVerb = async (name, args) => {
      if (name === "shore-islands") return ROSTER;
      asked.push(`${islandOf(name)}:${pageOf(name, args).length}`);
      if (islandOf(name) === "daemon") throw new OutcomeUnknown("shore", "req-lost");
      return settled(pageOf(name, args));
    };
    const answer = await askShore({ op: "settle", bag: BAG, carriers: carriersOf(SETTLE_PAGE + 2) }, "did:test", run);
    expect(answer).toMatchObject({ ok: false, refusal: "settle-unanswered", requestId: "req-lost" });
    expect(answer.why).toMatch(/daemon island's settle stands unsettled/);
    expect(asked).toEqual([`wiki:works:${SETTLE_PAGE}`, `daemon:${SETTLE_PAGE}`]);
  });

  test("CONTROL: a fault that names no lost answer throws, and stops the settle", async () => {
    const run: RunVerb = async () => { throw new Error("no lares daemon at /x"); };
    await expect(askShore({ op: "settle", bag: BAG, carriers: carriersOf(3) }, "did:test", run)).rejects.toThrow(/no lares daemon/);
  });
});
