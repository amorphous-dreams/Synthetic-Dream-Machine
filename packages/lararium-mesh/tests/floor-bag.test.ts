/**
 * THE FLOOR MOUNTS WHOLE: a mount reads the manifest and its indexes and opens every envelope each index names, once, verified
 * against its CID and its index entry, so every record answers with its text. A missing envelope refuses the mount by bag, count,
 * CID and title; corrupt bytes refuse by name.
 */
import { describe, expect, it } from "vitest";
import { cutFloor, floorCutMembers, floorPagesOf, resolveFloor } from "../src/floor-manifest.js";
import { floorReadFace } from "../src/floor-bag.js";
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

describe("the floor mounts whole", () => {
  it("a mount opens every envelope once, and each record answers with its text, synchronously", async () => {
    const { cut, fetched, resolveByCid } = shoreOf();
    const floor = await resolveFloor(cut.manifestCid, resolveByCid);
    if ("refusal" in floor) throw new Error(floor.reason);
    for (const tiddler of [tiddlerA, tiddlerB, tiddlerP, tiddlerM]) expect(fetched.filter((c) => c === floorEnvelopeCid(tiddler))).toHaveLength(1);
    const ledger = floor.bags["ledger"]!;
    expect(ledger.read(P)?.tiddler.text).toBe(tiddlerP.tiddler.text);
    expect(ledger.read(A)?.tiddler).toEqual(tiddlerA.tiddler);
    expect(ledger.read("lar:///none")).toBeNull();
    expect(ledger.cidOf(A)).toBe(floorEnvelopeCid(tiddlerA));
    expect(ledger.cidOf("lar:///none")).toBeNull();
    expect(floor.entries["ledger"]![A]).toBe(ledger.read(A));
  });

  it("the read face answers every floor record whole, at once and awaited, and fetches nothing more", async () => {
    const { cut, fetched, resolveByCid } = shoreOf();
    const floor = await resolveFloor(cut.manifestCid, resolveByCid);
    if ("refusal" in floor) throw new Error(floor.reason);
    const mounted = fetched.length;
    const face = floorReadFace({ bags: [floor.bags["lararium"]!, floor.bags["ledger"]!], base: new MemoryTiddlerStore() });
    expect((await face.listVisible()).sort()).toEqual([A, B, M, P].sort());
    expect((face as unknown as { readNow(t: string): { record: LarTiddlerRecord | null } }).readNow(A).record?.tiddler.text).toBe("alpha");
    expect((await face.get(B))?.tiddler.text).toBe("beta");
    expect(fetched).toHaveLength(mounted);
  });

  it("a bag that lacks an envelope refuses the mount, naming the bag, the count, the CID and the title; corrupt bytes refuse by name", async () => {
    const noA = shoreOf({ drop: [floorEnvelopeCid(tiddlerA), floorEnvelopeCid(tiddlerP)] });
    const lacking = await resolveFloor(noA.cut.manifestCid, noA.resolveByCid);
    expect(lacking).toMatchObject({ refusal: "floor-envelope-pending" });
    expect((lacking as { reason: string }).reason).toBe(`ledger: 2 of 3 envelopes rest in no CAS this shore reaches; the first: ${floorEnvelopeCid(tiddlerP)} (${P})`);
    const bad = shoreOf({ corrupt: [floorEnvelopeCid(tiddlerB)] });
    expect(await resolveFloor(bad.cut.manifestCid, bad.resolveByCid)).toMatchObject({ refusal: "floor-envelope-cid-mismatch", reason: expect.stringContaining(B) });
  });

  it("an island's own mount stands on what arrived: a meme lacking one record stays out whole, a bag with no index travels whole, and lies still refuse", async () => {
    const root = "lar:///t.u.v/meme", slot = `${root}#/part`;
    const meme = { [root]: { tiddler: { title: root, text: "root" } }, [slot]: { tiddler: { title: slot, text: "part" } }, [A]: tiddlerA } as unknown as Record<string, LarTiddlerRecord>;
    const cut = cutFloor({ bags: { lararium: meme, ledger: bags.ledger }, engine: "engine", plugins: "f".repeat(64) });
    const { mount, envelopes } = floorCutMembers(cut);
    const held = new Map([...mount, ...envelopes].map((m) => [m.cid, m.bytes] as const));
    held.delete(floorEnvelopeCid(meme[slot]!));
    held.delete(cut.manifest.records["ledger"]!);
    const read = async (cid: string) => held.get(cid) ?? null;
    const floor = await resolveFloor(cut.manifestCid, read, { partial: true });
    if ("refusal" in floor) throw new Error(floor.reason);
    const bag = floor.bags["lararium"]!;
    expect(bag.titles()).toEqual([A]);
    expect([bag.has(root), bag.cidOf(root)]).toEqual([false, floorEnvelopeCid(meme[root]!)]);
    expect(bag.arriving).toEqual({ version: cut.manifest.records["lararium"], titles: [root, slot] });
    expect(floor.bags["ledger"]!.arriving).toEqual({ version: cut.manifest.records["ledger"], titles: [] });
    held.set(floorEnvelopeCid(meme[slot]!), new TextEncoder().encode("{}"));
    expect(await resolveFloor(cut.manifestCid, read, { partial: true })).toMatchObject({ refusal: "floor-envelope-cid-mismatch" });
  });
});

describe("one bag of a floor reads a page at a time", () => {
  const LEDGER = "lar:///ha.ka.ba/bags/ledger";
  it("a page opens its bag's index and its own envelope alone; a title or a bag the floor carries none of reads null", async () => {
    const { cut, fetched, resolveByCid } = shoreOf();
    const pages = await floorPagesOf(cut.manifestCid, resolveByCid, LEDGER);
    expect((await pages!.get(A))?.tiddler).toEqual(tiddlerA.tiddler);
    expect(fetched).toEqual([cut.manifestCid, cut.manifest.records["ledger"], floorEnvelopeCid(tiddlerA)]);
    expect(await pages!.get("lar:///none")).toBeNull();
    expect(await floorPagesOf(cut.manifestCid, resolveByCid, "lar:///ha.ka.ba/bags/none")).toBeNull();
  });
  it("RED: bytes that never came, or that lie, refuse by name and never read as a page canon lacks", async () => {
    const lost = shoreOf({ drop: [floorEnvelopeCid(tiddlerA)] }), forged = shoreOf({ corrupt: [floorEnvelopeCid(tiddlerA)] });
    await expect((await floorPagesOf(lost.cut.manifestCid, lost.resolveByCid, LEDGER))!.get(A)).rejects.toMatchObject({ reason: "floor-absent" });
    await expect((await floorPagesOf(forged.cut.manifestCid, forged.resolveByCid, LEDGER))!.get(A)).rejects.toMatchObject({ reason: "floor-manifest-malformed" });
    await expect(floorPagesOf("a".repeat(64), lost.resolveByCid, LEDGER)).rejects.toMatchObject({ reason: "floor-absent" });
  });
});
