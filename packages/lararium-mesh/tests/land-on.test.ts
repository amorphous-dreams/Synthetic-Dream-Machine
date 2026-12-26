/**
 * The mesh's one landing seam: a write rides `handle.change` and answers a promise. A throw inside the draft function rejects
 * that promise and leaves the document as it stood; a named door lands several entries as one change or none.
 */
import { describe, expect, test } from "vitest";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { landOn } from "../src/land-on.js";
import { landIntent, signIntentEntry } from "../src/intent-entry.js";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } from "../src/ed25519-door.js";
import { storedLarRecord } from "../src/stored-record.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const plane = async () => await openRepo({ backend: new MemoryBackend() }).create<LarDoc>(emptyLarDoc());

describe("landOn", () => {
  test("RED: a write lands at the call, and a throw inside the draft rejects the promise and leaves the document as it stood", async () => {
    const handle = await plane();
    const landed = landOn(handle, (d) => { d.tiddlers["a"] = storedLarRecord("a", { text: "one" }, "t"); });
    expect(Object.keys(handle.doc()!.tiddlers)).toContain("a");   // the body ran at the call, so a caller's read-then-write keeps its order
    await landed;
    const before = JSON.stringify(handle.doc()!);
    await expect(landOn(handle, (d) => { d.tiddlers["b"] = storedLarRecord("b", { text: "two" }, "t"); throw new Error("the draft refused"); })).rejects.toThrow("the draft refused");
    expect(JSON.stringify(handle.doc()!)).toBe(before);
    expect(Object.keys(handle.doc()!.tiddlers)).not.toContain("b");
  });

  test("a handle whose change answers a rejecting promise rejects the door with the same error", async () => {
    const boom = new Error("the change refused later");
    const handle = { change: (_write: (draft: LarDoc) => void): Promise<void> => Promise.reject(boom) };
    await expect(landOn(handle, () => {})).rejects.toBe(boom);
  });

  test("a named door lands its entries together", async () => {
    const seed = new Uint8Array(32).fill(7);
    const signer = { key: await ed25519VerifyingKeyFromSeed(seed), sign: ed25519SignerFromSeed(seed) };
    const make = (nonce: string) => signIntentEntry({ group: "face", entry: "intent", refs: [], issuer: signer.key, verb: "t", args: {}, nonce, audience: { mode: "every" } }, signer);
    const a = await make("1"), b = await make("2");
    const handle = await plane();
    await landIntent(handle, a, b);
    expect(Object.keys(handle.doc()!.tiddlers)).toHaveLength(2);
  });
});
