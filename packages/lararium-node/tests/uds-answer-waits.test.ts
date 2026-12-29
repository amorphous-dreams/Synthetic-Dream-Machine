/**
 * A ONE-SHOT'S ANSWER CARRIES WHAT THE DEVICE WAITS FOR: a phone whose person still owes it an act says so on every answer, and an
 * answer carries nothing more once nothing waits.
 */
import { answerRingOf, answerStore } from "@lararium/mesh/answer-home";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { concludeVerb } from "@lararium/mesh/verb-tiddler";
import { mkdtempSync, rmSync } from "node:fs";
import { createConnection } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { claimStore } from "../src/owned-store.js";
import { startUdsChannel } from "../src/uds-channel.js";

const ask = (path: string, line: unknown): Promise<Record<string, unknown>> => new Promise((resolve, reject) => {
  const sock = createConnection(path); let heard = "";
  sock.setEncoding("utf8").on("connect", () => sock.write(JSON.stringify(line) + "\n")).on("error", reject);
  sock.on("data", (chunk: string) => { heard += chunk; if (heard.includes("\n")) { sock.end(); resolve(JSON.parse(heard)); } });
});

test("a read answers beside what the device waits for, whether it lands or errs, and falls quiet once nothing waits", async () => {
  const dir = mkdtempSync(join(tmpdir(), "uds-waits-")), claim = await claimStore(dir, { holder: "vessel" }), answers = answerStore();
  let waiting = ["this device waits to be let in"], status: "done" | "error" = "done";
  const channel = startUdsChannel({
    standing: null, answers, claim, repo: openRepo({ backend: new MemoryBackend() }), waits: () => waiting,
    placeVerb: ({ requestId, verb }) => {
      const outcome = concludeVerb({ requestId, verb, status, cause: "test-worker", batchMode: "best-effort", results: { summary: { ok: status === "done" } } });
      void answers.put(outcome, { kind: "lares-verb", requestId }); answerRingOf(answers).put(outcome);
    },
  });
  const get = (requestId: string) => ask(claim.socketPath, { verb: "tiddler-get", args: { title: "x" }, requestedBy: "did:key:test", requestId });
  try {
    await expect.poll(() => get("req-waits-1").catch(() => null)).toMatchObject({ status: "done" });
    expect(await get("req-waits-2")).toMatchObject({ status: "done", waits: waiting });
    status = "error";
    expect(await get("req-waits-3")).toMatchObject({ status: "error", waits: waiting });
    waiting = [];
    expect(await get("req-waits-4")).not.toHaveProperty("waits");
  } finally { channel.close(); await claim.release(); rmSync(dir, { recursive: true, force: true }); }
});
