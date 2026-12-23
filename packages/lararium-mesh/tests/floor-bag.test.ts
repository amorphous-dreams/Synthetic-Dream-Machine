/**
 * THE FLOOR MOUNTS BY ITS INDEXES (floor-design §18 G3, G2): a mount reads manifest and indexes, opens the boot set (a
 * plugin, a system record) and no other envelope; a record reads as its skinny header until a full read opens its envelope by
 * CID, verified against the CID and the index entry. A missing envelope keeps the header (PENDING), corrupt bytes refuse.
 */
import { describe, expect, it } from "vitest";
import { cutFloor, floorCutMembers, resolveFloor, resolveFloorIndexed } from "../src/floor-manifest.js";
import { FLOOR_CID_FIELD, SKINNY_FIELD, floorBootRequired, floorReadFace, withoutFloorMarkers } from "../src/floor-bag.js";
import { floorEnvelopeCid } from "../src/floor-envelope.js";
import { MemoryTiddlerStore } from "../../lararium-tw5/src/memory-store.js";
import type { LarTiddlerRecord } from "../src/tiddler-store.js";

const A = "lar:///t/a", B = "lar:///t/b", P = "$:/plugins/t/p", M = "lar:///t/module";
const tiddlerA = { tiddler: { title: A, text: "alpha", tags: ["x", "y"], type: "text/vnd.tiddlywiki" } } as unknown as LarTiddlerRecord;
const tiddlerB = { tiddler: { title: B, text: "beta" } } as unknown as LarTiddlerRecord;
const tiddlerP = { tiddler: { title: P, text: '{ "tiddlers":  {} }', "plugin-type": "plugin", type: "application/json" } } as unknown as LarTiddlerRecord;
const tiddlerM = { tiddler: { title: M, text: "exports.x = 1;", "module-type": "library", type: "application/javascript" } } as unknown as LarTiddlerRecord;
const bags = { ledger: { [A]: tiddlerA, [P]: tiddlerP, [M]: tiddlerM }, lararium: { [B]: tiddlerB } };

/** A CAS over one cut, counting each fetch by CID; `drop` names CIDs it holds no bytes for, `corrupt` CIDs it answers wrongly. */
function shoreOf(opts: { drop?: readonly string[]; corrupt?: readonly string[] } = {}) {
  const cut = cutFloor({ bags, engine: "engine", plugins: "f".repeat(64) });
  const { mount, envelopes } = floorCutMembers(cut);
  const held = new Map([...mount, ...envelopes].map((m) => [m.cid, m.bytes] as const));
  const fetched: string[] = [];
  const resolveByCid = async (cid: string): Promise<Uint8Array | null> => {
    fetched.push(cid);
    if (opts.drop?.includes(cid)) return null;
    if (opts.corrupt?.includes(cid)) return new TextEncoder().encode('{"tiddler":{"title":"forged"}}');
    return held.get(cid) ?? null;
  };
  return { cut, fetched, resolveByCid };
}

describe("the floor mounts by its indexes", () => {
  it("a mount opens the boot set (plugin, module) and no ordinary envelope; a header reads with no body", async () => {
    const { cut, fetched, resolveByCid } = shoreOf();
    const floor = await resolveFloorIndexed(cut.manifestCid, resolveByCid);
    if ("refusal" in floor) throw new Error(floor.reason);
    expect(fetched).toContain(floorEnvelopeCid(tiddlerP));
    expect(fetched).toContain(floorEnvelopeCid(tiddlerM));
    expect(fetched).not.toContain(floorEnvelopeCid(tiddlerA));
    expect(fetched).not.toContain(floorEnvelopeCid(tiddlerB));
    const ledger = floor.bags["ledger"]!;
    expect(ledger.peek(P)?.tiddler.text).toBe(tiddlerP.tiddler.text);
    const header = ledger.peek(A)!;
    expect(header.tiddler.text).toBeUndefined();
    expect(header.tiddler[FLOOR_CID_FIELD]).toBe(floorEnvelopeCid(tiddlerA));
    expect(header.tiddler[SKINNY_FIELD]).toBe("");
    expect(header.tiddler.tags).toEqual(["x", "y"]);
    expect(ledger.cidOf(A)).toBe(floorEnvelopeCid(tiddlerA));
    expect(ledger.cidOf("lar:///none")).toBeNull();
  });

  it("a full read opens one envelope by CID, verified, and holds it whole after; an unrelated envelope stays unopened", async () => {
    const { cut, fetched, resolveByCid } = shoreOf();
    const floor = await resolveFloorIndexed(cut.manifestCid, resolveByCid);
    if ("refusal" in floor) throw new Error(floor.reason);
    const face = floorReadFace({ bags: [floor.bags["lararium"]!, floor.bags["ledger"]!], base: new MemoryTiddlerStore() });
    expect((await face.listVisible()).sort()).toEqual([A, B, M, P].sort());
    const now = (face as unknown as { readNow(t: string): { record: LarTiddlerRecord | null } }).readNow(A).record!;
    expect(now.tiddler.text).toBeUndefined();
    expect((await face.get(A))?.tiddler.text).toBe("alpha");
    expect((face as unknown as { readNow(t: string): { record: LarTiddlerRecord | null } }).readNow(A).record?.tiddler.text).toBe("alpha");
    expect(fetched.filter((c) => c === floorEnvelopeCid(tiddlerA))).toHaveLength(1);
    expect(fetched).not.toContain(floorEnvelopeCid(tiddlerB));
  });

  it("two walks that ask one title before its read lands join one fetch (two `entries()` walks never double the CAS reads)", async () => {
    const { cut, fetched, resolveByCid } = shoreOf();
    const floor = await resolveFloorIndexed(cut.manifestCid, resolveByCid);
    if ("refusal" in floor) throw new Error(floor.reason);
    const ledger = floor.bags["ledger"]!;
    const [one, two] = await Promise.all([ledger.open(A), ledger.open(A)]);
    expect(one?.tiddler.text).toBe("alpha");
    expect(two).toBe(one);
    expect(fetched.filter((c) => c === floorEnvelopeCid(tiddlerA))).toHaveLength(1);
  });

  it("a missing envelope keeps the header (PENDING) and a later read with bytes opens it; corrupt bytes refuse by name", async () => {
    const missing = floorEnvelopeCid(tiddlerA);
    let drop = [missing];
    const base = shoreOf();
    const resolveByCid = async (cid: string) => (drop.includes(cid) ? null : base.resolveByCid(cid));
    const floor = await resolveFloorIndexed(base.cut.manifestCid, resolveByCid);
    if ("refusal" in floor) throw new Error(floor.reason);
    expect((await floor.bags["ledger"]!.open(A))?.tiddler[FLOOR_CID_FIELD]).toBe(missing);
    drop = [];
    expect((await floor.bags["ledger"]!.open(A))?.tiddler.text).toBe("alpha");
    const bad = shoreOf({ corrupt: [floorEnvelopeCid(tiddlerB)] });
    const badFloor = await resolveFloorIndexed(bad.cut.manifestCid, bad.resolveByCid);
    if ("refusal" in badFloor) throw new Error(badFloor.reason);
    await expect(badFloor.bags["lararium"]!.open(B)).rejects.toMatchObject({ code: "floor-envelope-cid-mismatch" });
  });

  it("a boot record whose envelope the shore lacks refuses the mount by CID; a whole resolve refuses any missing envelope", async () => {
    const noPlugin = shoreOf({ drop: [floorEnvelopeCid(tiddlerP)] });
    const mount = await resolveFloorIndexed(noPlugin.cut.manifestCid, noPlugin.resolveByCid);
    expect(mount).toMatchObject({ refusal: "floor-envelope-pending" });
    const noA = shoreOf({ drop: [floorEnvelopeCid(tiddlerA)] });
    expect(await resolveFloorIndexed(noA.cut.manifestCid, noA.resolveByCid)).not.toHaveProperty("refusal");
    expect(await resolveFloor(noA.cut.manifestCid, noA.resolveByCid)).toMatchObject({ refusal: "floor-envelope-pending" });
    const whole = await resolveFloor(shoreOf().cut.manifestCid, shoreOf().resolveByCid);
    if ("refusal" in whole) throw new Error(whole.reason);
    expect(whole.entries["ledger"]![A]?.tiddler.text).toBe("alpha");
  });

  it("the boot set: system titles, plugins, modules and system-tagged records; the markers leave an authored write", () => {
    expect(floorBootRequired("$:/config/x", {})).toBe(true);
    expect(floorBootRequired(A, { "plugin-type": "plugin" })).toBe(true);
    expect(floorBootRequired(A, { "module-type": "macro" })).toBe(true);
    expect(floorBootRequired(A, { tags: ["$:/tags/Global"] })).toBe(true);
    expect(floorBootRequired(A, { type: "application/x-tiddler-dictionary" })).toBe(true);
    expect(floorBootRequired(A, { tags: ["x"] })).toBe(false);
    expect(withoutFloorMarkers({ title: A, [FLOOR_CID_FIELD]: "c", [SKINNY_FIELD]: "", text: "t" })).toEqual({ title: A, text: "t" });
    // An authored pointer keeps its own lazy marker.
    expect(withoutFloorMarkers({ title: A, [FLOOR_CID_FIELD]: "c", [SKINNY_FIELD]: "yes", textCid: "d" })).toEqual({ title: A, [SKINNY_FIELD]: "yes", textCid: "d" });
  });
});
