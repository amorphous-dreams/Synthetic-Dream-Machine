/**
 * THE SETTLE DOOR (step-5b §N): nothing else answers "the vessel's canon source has followed this checkout write". The signal
 * already stands (U1): the vessel moves the tiddler naming each recipe's floor in the floor document every island syncs. The door
 * holds on that document's change event until the tiddler names a floor whose record index carries the named record (title and
 * envelope CID), and answers that floor's CID. The change event or the caller's leaving ends it; no clock does.
 *
 *   S1  RED: a floor lacking the record, or carrying other bytes under its title, holds; the floor carrying it answers its CID
 *   S2  a tiddler already naming a carrying floor answers at once
 *   S3  the caller's leaving (its signal) ends the hold by name and unhooks the change listener
 *   S4  a tiddler naming a floor no CAS this shore reaches holds, and the next carrying floor still answers
 */
import { describe, expect, test } from "vitest";
import type { LarDoc } from "../src/base-doc.js";
import { cutFloor, floorCutMembers } from "../src/floor-manifest.js";
import { floorIndexEntryOf } from "../src/floor-bag.js";
import { floorRecordCid, holdFloorSettle, publishFloorMounts } from "../src/floor-pin.js";
import type { LarTiddlerRecord } from "../src/tiddler-store.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const settle = () => new Promise<void>((resolve) => setImmediate(resolve));
const TITLE = "lar:///ha.ka.ba/lares/api/offered-note";
const PLUGINS = "e".repeat(64);

async function floorDoc() {
  const repo = openRepo({ backend: new MemoryBackend() });
  return await repo.create<LarDoc>({ tiddlers: {}, blobs: {} } as unknown as LarDoc);
}

const tiddler = (title: string, text: string): LarTiddlerRecord => ({ tiddler: { title, text } as LarTiddlerRecord["tiddler"] });

/** One floor over `lararium` tiddlers, its members rested in `cas`; answers its manifest CID. */
function floorOver(cas: Map<string, Uint8Array>, lararium: Record<string, LarTiddlerRecord>): string {
  const cut = cutFloor({ bags: { lararium }, engine: "engine-digest", plugins: PLUGINS });
  const { mount, envelopes } = floorCutMembers(cut);
  for (const m of [...mount, ...envelopes]) cas.set(m.cid, m.bytes);
  return cut.manifestCid;
}

describe("the settle door holds on the floor tiddler until a floor carries the record", () => {
  const cas = new Map<string, Uint8Array>();
  const read = async (cid: string) => cas.get(cid) ?? null;
  const want = floorIndexEntryOf(tiddler(TITLE, "the offered words")).cid;
  const bare = floorOver(cas, { "lar:///ha.ka.ba/lares/api/other": tiddler("lar:///ha.ka.ba/lares/api/other", "x") });
  const stale = floorOver(cas, { [TITLE]: tiddler(TITLE, "older words") });
  const carrying = floorOver(cas, { [TITLE]: tiddler(TITLE, "the offered words") });

  test("the record's CID reads off a floor's index, null where the floor lacks it", async () => {
    expect(await floorRecordCid(carrying, TITLE, read)).toBe(want);
    expect(await floorRecordCid(bare, TITLE, read)).toBeNull();
    expect(await floorRecordCid("0".repeat(64), TITLE, read)).toBeNull();
  });

  test("S1 RED: a floor lacking the record or carrying other bytes holds; the carrying floor answers its CID", async () => {
    const handle = await floorDoc();
    await publishFloorMounts(handle, ["daemon"], () => bare);
    let answer: unknown = null;
    const held = holdFloorSettle({ handle, slug: "daemon", title: TITLE, cid: want, resolveByCid: read }).then((a) => { answer = a; });
    await settle();
    expect(answer).toBeNull();
    await publishFloorMounts(handle, ["daemon"], () => stale);
    await settle();
    expect(answer).toBeNull();
    await publishFloorMounts(handle, ["w1"], () => carrying);
    await settle();
    expect(answer).toBeNull();
    await publishFloorMounts(handle, ["daemon"], () => carrying);
    await held;
    expect(answer).toEqual({ settled: true, floor: carrying });
  });

  test("S2 a tiddler already naming a carrying floor answers at once", async () => {
    const handle = await floorDoc();
    await publishFloorMounts(handle, ["daemon"], () => carrying);
    expect(await holdFloorSettle({ handle, slug: "daemon", title: TITLE, cid: want, resolveByCid: read })).toEqual({ settled: true, floor: carrying });
  });

  test("S3 the caller's leaving ends the hold by name and unhooks the listener", async () => {
    const handle = await floorDoc();
    const left = new AbortController();
    const held = holdFloorSettle({ handle, slug: "daemon", title: TITLE, cid: want, resolveByCid: read, signal: left.signal });
    await settle();
    const listening = handle.listenerCount("change");
    left.abort();
    expect(await held).toEqual({ settled: false, why: "withdrawn" });
    expect(handle.listenerCount("change")).toBe(listening - 1);
  });

  test("S4 a tiddler naming an unreached floor holds; the next carrying floor still answers", async () => {
    const handle = await floorDoc();
    const held = holdFloorSettle({ handle, slug: "daemon", title: TITLE, cid: want, resolveByCid: read });
    await publishFloorMounts(handle, ["daemon"], () => "9".repeat(64));
    await settle();
    await publishFloorMounts(handle, ["daemon"], () => carrying);
    expect(await held).toEqual({ settled: true, floor: carrying });
  });
});
