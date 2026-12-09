/**
 * sealed-load-frees — A WHOLE-DOCUMENT READ AT REST GIVES ITS ENGINE MEMORY BACK (lar:///vessel.stops.spinning).
 *
 * The live daemon island's Automerge engine climbed to its 4 GiB WebAssembly ceiling (JS heap 639 MiB, external 4.07 GiB),
 * spinning the collector, then faulted every write with "Module terminated". Each snapshot the document store rests passed
 * through two whole-document loads (`chunkActors` reading the writer, the checkpoint's `frontier`), and neither freed the
 * document it loaded: the engine's linear memory held each until a JS collection happened to finalize its handle, and a
 * small JS heap rarely collects. A daemon wiki's snapshot runs megabytes, so a few compactions filled the ceiling (a probe
 * measured about 5 MB of engine memory held per unfreed load of an 88 KB snapshot, 1 GB across 195 loads).
 *
 * The bound: every document a reader at rest loads, it frees before it answers; the frees count the loads, one for one.
 */
import { describe, expect, it, vi } from "vitest";

const counts = vi.hoisted(() => ({ loads: 0, frees: 0 }));
vi.mock("@automerge/automerge", async (original) => {
  const A = await original<typeof import("@automerge/automerge")>();
  return {
    ...A,
    load: (...args: Parameters<typeof A.load>) => { counts.loads++; return A.load(...args); },
    free: (...args: Parameters<typeof A.free>) => { counts.frees++; return A.free(...args); },
  };
});

import * as A from "@automerge/automerge";
import { checkpointFrontierOf, cutFreshBase, readsAsFreshBase } from "../src/sealed-doc-store.js";
import { chunkActors } from "../src/sealed-rest.js";
import { cutFloorSnapshot, openFloorSnapshot } from "../src/floor-manifest.js";
import { sha256HexBytesSync } from "../src/crypto.js";

describe("a whole-document read at rest frees what it loaded", () => {
  it("each snapshot load at rest meets its free", () => {
    let doc = A.from<{ tiddlers: Record<string, { title: string }> }>({ tiddlers: {} });
    for (let c = 0; c < 5; c++) doc = A.change(doc, (d) => { for (let i = c * 20; i < c * 20 + 20; i++) d.tiddlers[`t${i}`] = { title: `t${i}` }; });
    const snapshot = A.save(doc);
    counts.loads = 0; counts.frees = 0;
    for (let i = 0; i < 4; i++) {
      expect(chunkActors(snapshot)?.length).toBe(1);
      expect(checkpointFrontierOf(snapshot)).toHaveLength(1);
      expect(readsAsFreshBase(snapshot)).toBe(false);
    }
    expect(cutFreshBase(snapshot)).not.toBeNull();
    expect(counts.loads).toBe(13);
    // The fresh base frees the document it founds as well as the one it loaded.
    expect(counts.frees).toBe(14);
  });

  // Every island opens every floor snapshot at each mount; the largest grew its engine memory by tens of MiB. A snapshot cut
  // now rides the plain form and opens with no engine load; one an engine saved before still meets its free, refused or read.
  it("each floor snapshot an island opens meets its free, refused or read", () => {
    const title = "lar:///ha.ka.ba/lares/api/probe";
    const cut = cutFloorSnapshot({ [title]: { tiddler: { title, text: "probe" } } });
    const two = A.save(A.change(A.from<{ tiddlers: Record<string, unknown> }>({ tiddlers: {} }), (d) => { d.tiddlers["x"] = {}; }));
    counts.loads = 0; counts.frees = 0;
    expect(openFloorSnapshot(cut.bytes, cut.cid)).toEqual({ rows: { [title]: { tiddler: { title, text: "probe" } } } });
    expect(counts.loads).toBe(0);
    expect(openFloorSnapshot(two, sha256HexBytesSync(two))).toMatchObject({ refusal: "floor-snapshot-malformed" });
    expect(counts.loads).toBe(1);
    expect(counts.frees).toBe(1);
  });
});
