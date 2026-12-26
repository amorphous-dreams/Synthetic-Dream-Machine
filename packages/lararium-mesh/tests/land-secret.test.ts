/**
 * landSecret — the one door a write into the secret home lands through: the draft function stays the caller's, the change runs at
 * the call, and a throw inside it rejects the promise and leaves the home as it stood.
 */
import { describe, expect, test } from "vitest";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { landSecret } from "../src/secret-home.js";
import { storedLarRecord } from "../src/stored-record.js";
import { ownEntry } from "../src/stored-value.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const home = async () => await openRepo({ backend: new MemoryBackend() }).create<LarDoc>(emptyLarDoc());
const T = "lar:///ha.ka.ba/probe/secret";

describe("landSecret", () => {
  test("the change runs at the call, the draft's own order holds, and a throw rejects and leaves the home as it stood", async () => {
    const h = await home();
    const landing = landSecret(h, (doc) => { doc.tiddlers[T] = storedLarRecord(T, { text: "one" }, "t"); });
    expect(ownEntry(h.doc()!.tiddlers, T), "the write stands at the call, before any await").toBeDefined();
    await landing;
    const heads = h.heads();
    await expect(landSecret(h, (doc) => { delete doc.tiddlers[T]; throw new Error("the draft refused"); })).rejects.toThrow("the draft refused");
    expect(h.heads()).toEqual(heads);
    expect(ownEntry(h.doc()!.tiddlers, T)).toBeDefined();
  });
});
