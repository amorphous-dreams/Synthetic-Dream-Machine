import { describe, expect, test } from "vitest";
import { approvable, runSettlement, type SettlementJournal } from "../src/shore-saga.js";

describe("shore settlement journals before applying, and resumes without rollback", () => {
  test("one approval journals all islands before the first family; refused rows do not stop siblings", async () => {
    const events: string[] = [];
    let saved: SettlementJournal | null = null;
    const rows = ["a", "b", "c"].map((uri, n) => ({ uri, bagId: "work", island: n === 1 ? "daemon" : "wiki", path: uri, base: { records: "h" }, settlement: { reason: "deletion-unobserved" } }));
    const receipt = await runSettlement(rows, null, true, {
      save: async (j) => { saved = structuredClone(j); events.push(`save:${j.rows.filter(r => r.status === "approved").length}`); },
      apply: async (r) => { expect(saved?.rows).toHaveLength(3); events.push(`apply:${r.uri}`); return r.uri === "b" ? { status: "refused", reason: "evidence-moved" } : { status: "applied" }; },
    });
    expect(events[0]).toBe("save:3");
    expect(receipt.rows.map(r => r.status)).toEqual(["applied", "refused", "applied"]);
    events.length = 0;
    await runSettlement([], receipt, false, { save: async () => {}, apply: async (r) => { events.push(String(r.uri)); return { status: "applied" }; } });
    expect(events).toEqual(["b"]);
  });

  test("uncertain deletions require the keeper's explicit word and never admit lower copies", async () => {
    let applied = 0;
    const ports = { save: async () => {}, apply: async () => { applied++; return { status: "applied" as const }; } };
    const row = { uri: "a", bagId: "work", island: "wiki", settlement: { reason: "deletion-unobserved" } };
    expect((await runSettlement([row], null, false, ports)).rows).toEqual([]);
    expect((await runSettlement([{ ...row, beneath: ["canon"], settlement: { reason: "lower-holder" } }], null, true, ports)).rows).toEqual([]);
    expect(applied).toBe(0);
  });

  test("a lost answer leaves approval resumable; journal failure opens no door", async () => {
    let saved: SettlementJournal | null = null, calls = 0;
    const rows = [{ uri: "a", island: "wiki", settlement: { reason: "deletion-unobserved" } }];
    await expect(runSettlement(rows, null, true, { save: async j => { saved = structuredClone(j); }, apply: async () => { throw new Error("socket lost"); } })).rejects.toThrow("socket lost");
    expect(saved!.rows[0].status).toBe("approved");
    await expect(runSettlement(rows, null, true, { save: async () => { throw new Error("journal refused"); }, apply: async () => { calls++; return { status: "applied" }; } })).rejects.toThrow("journal refused");
    expect(calls).toBe(0);
  });

  test("approval accepts only what the guarded door accepts: unobserved testimony with a deletion-unobserved reason", () => {
    const row = { settlement: { reason: "deletion-observed" } };
    expect(approvable(row, true)).toBe(false);
    expect(approvable(row, false)).toBe(false);
    expect(approvable({ settlement: { reason: "deletion-unobserved" } }, false)).toBe(false);
    expect(approvable({ settlement: { reason: "deletion-unobserved" } }, true)).toBe(true);
  });
});
