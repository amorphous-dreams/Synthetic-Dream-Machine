/** The island checks the answer to its own fetch and waits for clearance before counting a receipt. */
import { createHash } from "node:crypto";
import { EventEmitter } from "node:events";
import { describe, expect, test } from "vitest";

function wire() {
  const emitter = new EventEmitter();
  const posted: Array<Record<string, unknown>> = [];
  const port = {
    postMessage: (message: unknown) => { posted.push(message as Record<string, unknown>); },
    on: (_event: "message", listener: (message: unknown) => void) => { emitter.on("message", listener); },
  };
  return { port, posted, reply: (message: unknown) => emitter.emit("message", message) };
}

async function islandAskers() {
  const module = await import("../src/sovereign-island-model.js").catch(() => null) as {
    portTransit?: (port: ReturnType<typeof wire>["port"]) => { fetchBlock(cid: string): Promise<Uint8Array | null> };
  } | null;
  expect(module?.portTransit, "the island exports its checked cas asker for a reply witness").toBeTypeOf("function");
  return module!;
}

const cidOf = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

// The production browser island composes the same mesh CID verifier; this witness drives the node island's IPC asks.
describe("the sovereign island's reply integrity", () => {
  test("a block under the asked CID refuses mismatched bytes by name; matching bytes cross", async () => {
    const { portTransit } = await islandAskers();
    const w = wire(); const transit = portTransit!(w.port);
    const good = new TextEncoder().encode("the named block");
    const cid = cidOf(good);
    const rejected = transit.fetchBlock(cid);
    const first = w.posted.at(-1)!;
    expect(first, "the cas ask names the wanted CID").toMatchObject({ type: "cas:want", cid });
    w.reply({ type: "cas:block", requestId: first.requestId, bytes: new TextEncoder().encode("other bytes") });
    await expect(rejected, "a CID mismatch refuses the answer by name").rejects.toThrow(/cid.*mismatch|mismatch.*cid/i);
    const accepted = transit.fetchBlock(cid);
    w.reply({ type: "cas:block", requestId: w.posted.at(-1)!.requestId, bytes: good });
    await expect(accepted, "control: bytes that hash to the asked CID cross").resolves.toEqual(good);
  });
});
