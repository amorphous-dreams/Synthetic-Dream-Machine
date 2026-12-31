/**
 * share-doors-landing — a share landing rides the worn face's session, holds on it until the landing answers, and keeps it
 * open to the landing's end. A session whose socket went throws the face's `OutcomeUnknown`; no pause re-reads a receipt.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-share-config
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ensureRealmLabel } from "@lararium/node";
import { describe, expect, test, vi } from "vitest";
import { landOnFaceSession, landShares, matchlessLine, readBackOnExpiry, type FaceSession } from "../src/share-doors.js";
import { OutcomeUnknown, type ReceiptAnswer } from "../src/local-connector.js";
import { SessionRefused } from "../src/session-connector.js";

const sessionOf = (over: Partial<FaceSession>, log: string[] = []): FaceSession => ({
  call: async () => ({ kind: "session:result", status: "done", requestId: "r1", results: {} }),
  close: async () => { log.push("closed"); },
  ...over,
});

describe("landOnFaceSession", () => {
  test("an answer returns as the one-shot's does, and the session closes", async () => {
    const log: string[] = [];
    const r = await landOnFaceSession(async () => sessionOf({}, log), "share-apply", {}, 0);
    expect(r).toMatchObject({ status: "done", requestId: "r1" });
    expect(log).toEqual(["closed"]);
  });

  test("a slow landing holds on its session across any clock jump, then answers; the session closes after", async () => {
    vi.useFakeTimers();
    try {
      const log: string[] = [];
      let answer!: (v: Record<string, unknown>) => void;
      const held = new Promise<Record<string, unknown>>((resolve) => { answer = resolve; });
      const landing = landOnFaceSession(async () => sessionOf({ call: () => held }, log), "share-apply", {}, 0);
      let settled = false;
      void landing.then(() => { settled = true; });
      vi.setSystemTime(Date.now() + 1e12);
      await vi.advanceTimersByTimeAsync(1e9);
      vi.setSystemTime(0);
      expect(settled).toBe(false);
      expect(log).toEqual([]);
      answer({ kind: "session:result", status: "done", requestId: "r5", results: {} });
      await expect(landing).resolves.toMatchObject({ status: "done", requestId: "r5" });
      expect(log).toEqual(["closed"]);
    } finally { vi.useRealTimers(); }
  });

  test("a session whose socket went throws the face's OutcomeUnknown, and still closes", async () => {
    const log: string[] = [];
    const lost = new OutcomeUnknown("share-apply", "r9", "h0");
    await expect(landOnFaceSession(async () => sessionOf({ call: async () => { throw lost; } }, log), "share-apply", {}, 0)).rejects.toBe(lost);
    expect(log).toEqual(["closed"]);
  });

  test("a shut face reads `face-not-open` (the caller falls back); every other refusal keeps its own name", async () => {
    const shut = await landOnFaceSession(async () => { throw new SessionRefused("face-not-open"); }, "share-apply", {}, 2);
    expect(shut).toMatchObject({ status: "error", refusal: { reason: "face-not-open" } });
    const other = await landOnFaceSession(async () => { throw new SessionRefused("share-needs-hand"); }, "share-apply", {}, 2);
    expect(other).toMatchObject({ status: "error", refusal: { reason: "share-needs-hand" } });
    expect(other.errorMessage).toMatch(/^share-needs-hand:.*`lares wear 2`/);
  });

  test("a refusal on the call keeps its name and still closes the session", async () => {
    const log: string[] = [];
    const r = await landOnFaceSession(async () => sessionOf({ call: async () => { throw new SessionRefused("share-needs-hand"); } }, log), "share-apply", {}, 0);
    expect(r.refusal?.reason).toBe("share-needs-hand");
    expect(log).toEqual(["closed"]);
  });
});

describe("landShares", () => {
  const faces = [{ handleIndex: 0, petname: "ana", key: "83d8fe64-a567-4cea-add2-c2127fe773ed" }, { handleIndex: 1, petname: "ben", key: "542c50a0-8687-46c1-be86-7acba350db01" }];
  const landed = async (text: string | null): Promise<{ household: unknown; line: string | null }> => {
    const root = mkdtempSync(join(tmpdir(), "lar-shares-"));
    try {
      ensureRealmLabel(root, "diary");
      const asked: Array<Record<string, unknown>> = [];
      const doors = { projections: () => root, file: { read: () => text, write: () => {} }, verb: async (_: string, args: Record<string, unknown>) => { asked.push(args); return {}; } };
      await landShares(doors, faces);
      return { household: asked.at(-1)!["household"], line: matchlessLine(doors, faces) };
    } finally { rmSync(root, { recursive: true, force: true }); }
  };

  test("a share file that does not read opens no wiki to every face, and the line names the file", async () => {
    expect(await landed(null), "CONTROL: with no file, the household default stands").toEqual({ household: ["diary"], line: null });
    const torn = await landed("title: $:/config/lares/share/diary\nkind: wiki\nread: [all[]]\nwrite: \n");
    expect(torn.household).toEqual([]);
    expect(torn.line).toContain("config/share.tid does not read");
  });
});

describe("readBackOnExpiry", () => {
  const lost = async (): Promise<never> => { throw new OutcomeUnknown("share-apply", "r3"); };

  test("a socket that went reads the receipt ONCE: a landed outcome answers, with no second dispatch", async () => {
    const reads: string[] = [];
    let runs = 0;
    const r = await readBackOnExpiry("share-apply", async () => { runs += 1; return lost(); }, { receipt: async (id) => { reads.push(id); return { requestId: id, state: "done", results: {} }; } });
    expect(r).toMatchObject({ status: "done", requestId: "r3" });
    expect(reads).toEqual(["r3"]);
    expect(runs).toBe(1);
  });

  test("a receipt still running leaves the first OutcomeUnknown standing, read once, never re-read on a pause", async () => {
    const reads: string[] = [];
    const err = await readBackOnExpiry("share-apply", lost, { receipt: async (id): Promise<ReceiptAnswer> => { reads.push(id); return { requestId: id, state: "running" }; } }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(OutcomeUnknown);
    expect(reads).toEqual(["r3"]);
  });

  test("an abandoned request throws by name", async () => {
    await expect(readBackOnExpiry("share-apply", lost, { receipt: async (id) => ({ requestId: id, state: "abandoned" }) })).rejects.toThrow(/request-abandoned/);
  });
});
