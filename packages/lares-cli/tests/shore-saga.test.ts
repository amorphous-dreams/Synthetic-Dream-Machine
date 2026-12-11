import { describe, expect, test } from "vitest";
import { approvable, confirmationWords, runSettlement, type SettlementJournal } from "../src/shore-saga.js";

describe("shore settlement journals before applying, and resumes without rollback", () => {
  test("one approval journals all islands before the first family; refused entries do not stop siblings", async () => {
    const events: string[] = [];
    let saved: SettlementJournal | null = null;
    const entries = ["a", "b", "c"].map((uri, n) => ({ uri, bagId: "work", island: n === 1 ? "daemon" : "wiki", path: uri, base: { records: "h" }, settlement: { reason: "deletion-unobserved" } }));
    const receipt = await runSettlement(entries, null, true, {
      save: async (j) => { saved = structuredClone(j); events.push(`save:${j.entries.filter(r => r.status === "approved").length}`); },
      apply: async (r) => { expect(saved?.entries).toHaveLength(3); events.push(`apply:${r.uri}`); return r.uri === "b" ? { status: "refused", reason: "evidence-moved" } : { status: "applied" }; },
    });
    expect(events[0]).toBe("save:3");
    expect(receipt.entries.map(r => r.status)).toEqual(["applied", "refused", "applied"]);
    events.length = 0;
    await runSettlement([], receipt, false, { save: async () => {}, apply: async (r) => { events.push(String(r.uri)); return { status: "applied" }; } });
    expect(events).toEqual(["b"]);
  });

  test("uncertain deletions require the keeper's explicit word and never admit lower copies", async () => {
    let applied = 0;
    const ports = { save: async () => {}, apply: async () => { applied++; return { status: "applied" as const }; } };
    const entry = { uri: "a", bagId: "work", island: "wiki", settlement: { reason: "deletion-unobserved" } };
    expect((await runSettlement([entry], null, false, ports)).entries).toEqual([]);
    expect((await runSettlement([{ ...entry, beneath: ["canon"], settlement: { reason: "lower-holder" } }], null, true, ports)).entries).toEqual([]);
    expect(applied).toBe(0);
  });

  test("a lost answer leaves approval resumable; journal failure opens no door", async () => {
    let saved: SettlementJournal | null = null, calls = 0;
    const entries = [{ uri: "a", island: "wiki", settlement: { reason: "deletion-unobserved" } }];
    await expect(runSettlement(entries, null, true, { save: async j => { saved = structuredClone(j); }, apply: async () => { throw new Error("socket lost"); } })).rejects.toThrow("socket lost");
    expect(saved!.entries[0]!.status).toBe("applying");
    await expect(runSettlement(entries, null, true, { save: async () => { throw new Error("journal refused"); }, apply: async () => { calls++; return { status: "applied" }; } })).rejects.toThrow("journal refused");
    expect(calls).toBe(0);
  });

  test("an intent is journaled before the removal, and resume reads the store instead of trusting a lost answer", async () => {
    const entries = [{ uri: "a", island: "wiki", settlement: { reason: "deletion-unobserved" } }];
    let saved: SettlementJournal | null = null;
    await expect(runSettlement(entries, null, true, { save: async j => { saved = structuredClone(j); }, apply: async () => { throw new Error("answer lost"); }, reconcile: async () => "pending" })).rejects.toThrow("answer lost");
    expect(saved!.entries[0]!.status).toBe("applying");
    let applies = 0;
    const gone = await runSettlement([], saved, true, { save: async () => {}, apply: async () => { applies++; return { status: "applied" }; }, reconcile: async () => "removed" });
    expect(gone.entries[0]!.status).toBe("applied");
    expect(applies).toBe(0);
    const stays = await runSettlement([], saved, true, { save: async () => {}, apply: async () => { applies++; return { status: "applied" }; }, reconcile: async () => "pending" });
    expect(stays.entries[0]!.status).toBe("applied");
    expect(applies).toBe(1);
  });

  test("approval accepts only what the guarded door accepts: unobserved testimony with a deletion-unobserved reason", () => {
    const entry = { settlement: { reason: "deletion-observed" } };
    expect(approvable(entry, true)).toBe(false);
    expect(approvable(entry, false)).toBe(false);
    expect(approvable({ settlement: { reason: "deletion-unobserved" } }, false)).toBe(false);
    expect(approvable({ settlement: { reason: "deletion-unobserved" } }, true)).toBe(true);
  });

  test("the journal keeps the person's exact confirmation words, and a resume keeps the first run's words", async () => {
    const entry = { uri: "a", island: "wiki", settlement: { reason: "deletion-unobserved" } };
    let saved: SettlementJournal | null = null;
    const ports = { save: async (j: SettlementJournal) => { saved = structuredClone(j); }, apply: async () => ({ status: "applied" as const }) };
    const run = await runSettlement([entry], null, true, ports, "settle=unobserved  Yes, I saw it go ");
    expect(run.words).toBe("settle=unobserved  Yes, I saw it go ");
    expect(saved!.words).toBe("settle=unobserved  Yes, I saw it go ");
    const again = await runSettlement([], run, true, ports, "a later answer");
    expect(again.words).toBe("settle=unobserved  Yes, I saw it go ");
  });

  test("confirmationWords names the typed answer verbatim, else the flag words, beside any settle option", () => {
    expect(confirmationWords({ settle: "unobserved" }, true, "  yes please\n")).toBe("settle=unobserved   yes please\n");
    expect(confirmationWords({ settle: "unobserved" }, true, undefined)).toBe("settle=unobserved yes=true");
    expect(confirmationWords({}, true, "y")).toBe("y");
    expect(confirmationWords({}, true, undefined)).toBe("yes=true");
  });
});
