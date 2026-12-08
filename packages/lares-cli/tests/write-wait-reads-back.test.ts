/**
 * write-wait-reads-back — a write whose local wait expires reads its receipt once before it answers "outcome unknown",
 * so a caller never runs a landed put a second time.
 */
import { describe, test, expect } from "vitest";
import { LocalWaitExpired } from "../src/local-connector.js";
import { writeReadsBack } from "../src/verb-call.js";

const expired = new LocalWaitExpired("tiddler-put", 5000, "req-w");

describe("writeReadsBack", () => {
  test("a landed write answers its own verdict, from one read of the same id", async () => {
    const asked: string[] = [];
    const out = await writeReadsBack("tiddler-put", expired, async (id) => { asked.push(id); return { state: "done", results: { r: 1 } }; });
    expect(out).toEqual({ status: "done", requestId: "req-w", results: { r: 1 } });
    expect(asked).toEqual(["req-w"]);
  });

  test("a session receipt's nested outcome reads the same", async () => {
    const out = await writeReadsBack("tiddler-put", expired, async () => ({ state: "error", outcome: { errorMessage: "base-moved" } }));
    expect(out).toEqual({ status: "error", requestId: "req-w", errorMessage: "base-moved" });
  });

  test("a receipt with no verdict, or one that fails, leaves the expiry standing", async () => {
    await expect(writeReadsBack("tiddler-put", expired, async () => ({ state: "committed" }))).rejects.toBe(expired);
    await expect(writeReadsBack("tiddler-put", expired, async () => { throw new Error("gone"); })).rejects.toBe(expired);
  });

  test("CONTROL: a read, and any other fault, read nothing back", async () => {
    let reads = 0;
    const receipt = async () => { reads++; return { state: "done" }; };
    await expect(writeReadsBack("tiddler-get", expired, receipt)).rejects.toBe(expired);
    const fault = new Error("transport");
    await expect(writeReadsBack("tiddler-put", fault, receipt)).rejects.toBe(fault);
    expect(reads).toBe(0);
  });
});
