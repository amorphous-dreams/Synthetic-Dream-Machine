/**
 * A SOCKET THAT GOES READS THE RECEIPT ONCE BEFORE IT SPEAKS.
 *
 * A wave's call holds until the vessel answers; only a socket that goes after the line left ends it. The gesture then reads
 * that same request's receipt ONCE (never a dispatch, never a re-read on a pause): an outcome that landed reads as the
 * outcome, `running` reads running, and anything else stays unknown with its request id. Stubs stand in for every door here.
 */
import { describe, expect, test } from "vitest";
import { VERB_RESULT_KEY } from "@lararium/mesh/verb-tiddler";
import { type ScanEntry } from "@lararium/node";
import { submitIngest, WaveOutcomeUnknown, type IngestDoors } from "../src/ingest-core.js";
import { OutcomeUnknown, type ReceiptAnswer } from "../src/local-connector.js";
import { verbFailure } from "../src/verb-call.js";
import { ingestRunReading } from "../src/commands/ingest.js";
import type { IngestSettlement } from "../src/ingest-core.js";

const entry = (i: number, bytes = 200): ScanEntry => ({ file: `/b/c${i}.mem`, uri: `lar:///ha.ka.ba/t/c${i}`, text: "x".repeat(bytes), diskHash: `sha256:${i}`, syncedHash: null, status: "new", ext: ".mem" });
const opts = (n: number, bytes?: number) => ({ source: "/b", toBag: "lar:///ha.ka.ba/bags/t", candidates: Array.from({ length: n }, (_, i) => entry(i, bytes)), did: "did:key:test" });

/** Doors whose verb socket always goes; the receipt answers `answer`. Records the options each wave carried. */
function doors(answer: (requestId: string) => ReceiptAnswer | Error): IngestDoors & { asked: Array<Record<string, unknown>>; reads: string[] } {
  const asked: Array<Record<string, unknown>> = [];
  const reads: string[] = [];
  return {
    asked, reads,
    run: async (verb, _args, _by, o = {}) => { asked.push({ ...o }); throw new OutcomeUnknown(verb, o.requestId ?? "req-x"); },
    receipt: async (requestId) => { reads.push(requestId); const a = answer(requestId); if (a instanceof Error) throw a; return a; },
  };
}

describe("submitIngest — the receipt speaks after the wait", () => {
  test("an outcome that landed reads as the wave's own answer, from the same request id", async () => {
    const d = doors((requestId) => ({ requestId, state: "done", results: { [VERB_RESULT_KEY]: { ok: true, output: { carriers: [] } } } }));
    const r = await submitIngest(opts(3), d);
    expect(r.status).toBe("done");
    expect(d.reads).toEqual([r.requestId]);
    expect(r.results?.[VERB_RESULT_KEY]?.ok).toBe(true);
  });

  test("the receipt reads ONCE: an unknown first read stays unknown, with no re-read on a pause and no second dispatch", async () => {
    let reads = 0;
    const d = doors((requestId) => ++reads === 1
      ? { requestId, state: "unknown" }
      : { requestId, state: "done", results: { [VERB_RESULT_KEY]: { ok: true, output: { carriers: [] } } } });
    const err = await submitIngest(opts(3), d).catch((e: unknown) => e);
    expect((err as WaveOutcomeUnknown).receiptState).toBe("unknown");
    expect(d.reads).toHaveLength(1);
    expect(d.asked).toHaveLength(1);
  });

  test("the wave's call carries its request id and no wait figure", async () => {
    const d = doors((requestId) => ({ requestId, state: "done", results: { [VERB_RESULT_KEY]: { ok: true, output: { carriers: [] } } } }));
    await submitIngest(opts(40, 4000), d);
    expect(Object.keys(d.asked[0]!)).toEqual(["requestId"]);
  });

  test("running reads running, by its id, and never as failed", async () => {
    const d = doors((requestId) => ({ requestId, state: "running" }));
    const err = await submitIngest(opts(3), d).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(WaveOutcomeUnknown);
    expect((err as WaveOutcomeUnknown).receiptState).toBe("running");
    const f = verbFailure(err);
    expect(f.code).toBe("outcome-running");
    expect(f.requestId).toBe((err as WaveOutcomeUnknown).requestId);
    expect(f.message).toMatch(/running/);
    expect(f.message).not.toMatch(/fail/);
  });

  test("a receipt that cannot answer keeps the outcome unknown with its id", async () => {
    for (const answer of [
      (requestId: string): ReceiptAnswer => ({ requestId, state: "unanswered" }),
      (requestId: string): ReceiptAnswer => ({ requestId, state: "unknown" }),
      (): Error => new Error("socket gone"),
    ]) {
      const err = await submitIngest(opts(2), doors(answer)).catch((e: unknown) => e);
      expect((err as WaveOutcomeUnknown).receiptState).toBe("unknown");
      expect(verbFailure(err).code).toBe("outcome-unknown");
      expect(verbFailure(err).requestId).toBeTruthy();
    }
  });

  test("a dead engine's refusal on the receipt read gives no verdict on the wave: it stays unknown and names the engine", async () => {
    const d = doors((requestId) => ({ requestId, state: "error", errorMessage: "engine-terminated: this vessel's Automerge engine stopped", refusal: { reason: "engine-terminated" } }));
    const err = await submitIngest(opts(2), d).catch((e: unknown) => e);
    expect((err as WaveOutcomeUnknown).receiptState).toBe("unknown");
    expect(verbFailure(err).message).toMatch(/engine-terminated/);
  });

  test("running on a fallen vessel names the fall: the outcome lands only after the hand restarts it", async () => {
    const d = doors((requestId) => ({ requestId, state: "running", engine: { status: "engine-terminated", cause: "module-terminated" } } as ReceiptAnswer));
    const err = await submitIngest(opts(2), d).catch((e: unknown) => e);
    expect((err as WaveOutcomeUnknown).receiptState).toBe("running");
    const f = verbFailure(err);
    expect(f.code).toBe("outcome-running");
    expect(f.message).toMatch(/running, but the engine stopped \(module-terminated\)/);
    expect(f.message).toMatch(/will not land until the hand restarts the vessel/);
  });

});

describe("lares ingest — a running later wave reads running in the envelope and the exit", () => {
  /** A settlement whose first wave landed and whose second wave's wait ended with its receipt read back. */
  const stopped = (outcome: "running" | "unknown"): IngestSettlement => ({
    first: { status: "done", requestId: "req-first-wave" }, pages: [], submitted: 96, asked: [], askedDeletions: [],
    landed: new Set(Array.from({ length: 48 }, (_, i) => `lar:///t/c${i}`)), unanswered: [], named: new Map(), refused: [], conflicts: [], derived: [],
    tallies: { ingest: 48 }, deletions: undefined, recorded: 48, rendered: [],
    pageError: { message: "stopped waiting", unread: 48, requestId: "req-second-wave", outcome },
    waves: [{ requestId: "req-first-wave", carriers: 48, deletions: 0, status: "done" }, { requestId: "req-second-wave", carriers: 48, deletions: 0, status: outcome }],
  });

  test("running: code outcome-running, exit 6, a ◐ headline naming the wave's id; never ✗ or verb-error", () => {
    const r = ingestRunReading(stopped("running"), { candidates: 96, requestId: "req-first-wave", kapaeFault: null });
    expect(r.ok).toBe(false);
    expect(r.code).toBe("outcome-running");
    expect(r.exit).toBe(6);
    expect(r.headline).toMatch(/^INGEST ◐/);
    expect(r.headline).toContain("req-second-wave");
    expect(r.headline).not.toMatch(/✗|failed/);
  });

  test("unknown: code outcome-unknown, exit 6, ◐ with the id", () => {
    const r = ingestRunReading(stopped("unknown"), { candidates: 96, requestId: "req-first-wave", kapaeFault: null });
    expect(r.code).toBe("outcome-unknown");
    expect(r.exit).toBe(6);
    expect(r.headline).toMatch(/^INGEST ◐.*unknown.*req-second-wave/);
  });

  test("CONTROL: a later wave the island refused still fails as verb-error with ✗", () => {
    const s = { ...stopped("running"), pageError: { message: "the island refused", unread: 48, requestId: "req-second-wave" } };
    const r = ingestRunReading(s, { candidates: 96, requestId: "req-first-wave", kapaeFault: null });
    expect(r.code).toBe("verb-error");
    expect(r.exit).toBe(4);
    expect(r.headline).toMatch(/^INGEST ✗/);
  });
});

