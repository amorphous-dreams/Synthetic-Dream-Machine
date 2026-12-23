/**
 * floor-index-collect.test.ts — a superseded floor's members leave the runtime CAS once the floor moves
 * (lar:///floor.indexes.leave-when-superseded; kīnā cas-sweep-never-paced).
 *
 * Each checkout cut stages a manifest and one record index per house-canon bag (~3 MB each on a live house). The age sweep
 * never reaches them where the realm clock reads no pace, and nothing else ever named them for leaving, so a house kept
 * every index every cut wrote. `collectSupersededFloors` runs on the floor's own causal event (a cut that publishes) and
 * removes every floor member (manifest, plugins offering and its blobs, record index, envelope) that a floor in the CAS names
 * and no held floor reaches: the floors the mount entries, accepts and the house pointer name, every manifest the protect set
 * or a standing pin holds, the protect set itself, every standing pin and every record reference keep theirs. A blob no floor
 * names never leaves here: its kind waits on the paced sweep, whose reach this collect cannot prove.
 */
import { describe, test, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync, existsSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cutFloor, floorCutMembers, type FloorCut } from "@lararium/mesh/floor-manifest";
import { floorsHeldOf, floorMountTitle, floorPinTitle } from "@lararium/mesh/floor-pin";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { signFloorOffering } from "@lararium/mesh/floor-offering";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { casSweep, collectSupersededFloors, listCasBlobs, writeCasEntriesFs } from "../src/node-cas.js";

let casDir = "";
beforeEach(() => { casDir = mkdtempSync(join(tmpdir(), "lr-floor-collect-")); });
afterEach(() => { rmSync(casDir, { recursive: true, force: true }); });

const LIFE = "a".repeat(32);
const record = (title: string, text: string) => ({ tiddler: { title, text } });
/** Cut `n` floors whose `ledger` bag moves each cut while `sdm` holds still, staging every member in the scratch CAS. */
const cutFloors = (n: number): FloorCut[] => {
  const cuts: FloorCut[] = [];
  for (let i = 0; i < n; i++) {
    const cut = cutFloor({ engine: "e".repeat(64), plugins: "f".repeat(64), bags: {
      ledger: { "lar:///t/ledger": record("lar:///t/ledger", `cut ${i}`) },
      lararium: { "lar:///t/lararium": record("lar:///t/lararium", "unmoved") },
      sdm: { "lar:///t/sdm": record("lar:///t/sdm", "unmoved") },
    } });
    const { mount, envelopes } = floorCutMembers(cut);
    writeCasEntriesFs([...mount, ...envelopes], casDir);
    cuts.push(cut);
  }
  return cuts;
};
const indexCids = (cut: FloorCut): string[] => Object.values(cut.manifest.records);
const held = (cid: string): boolean => existsSync(join(casDir, cid));

describe("superseded floor indexes leave the CAS", () => {
  test("the age sweep with no realm pace keeps every superseded index (the leak the live house shows)", () => {
    const cuts = cutFloors(4);
    const r = casSweep({ casDir, references: new Map(), protect: new Set(), grace: 8, ageOf: () => 0, currentLife: LIFE });
    expect(r.swept).toEqual([]);
    for (const cut of cuts) for (const cid of indexCids(cut)) expect(held(cid)).toBe(true);
  });

  test("the collect keeps only the indexes a held floor names", () => {
    const cuts = cutFloors(5);
    const current = cuts[4]!, mountedOlder = cuts[1]!;
    const r = collectSupersededFloors({ casDir, floors: [current.manifestCid, mountedOlder.manifestCid], protect: new Set(), currentLife: LIFE });
    const keep = new Set([...indexCids(current), ...indexCids(mountedOlder)]);
    for (const cut of cuts) for (const cid of indexCids(cut)) expect(held(cid)).toBe(keep.has(cid));
    // The unmoved `sdm` index rides every cut under one CID: the held floors name it, so it stays.
    expect(held(current.manifest.records["sdm"]!)).toBe(true);
    for (const cut of [cuts[0]!, cuts[2]!, cuts[3]!]) expect(r.collected).toContain(cut.manifest.records["ledger"]!);
  });

  test("the protect set and a standing pin keep their indexes; a pin of another life does not", () => {
    const cuts = cutFloors(4);
    const protectedIdx = cuts[0]!.manifest.records["ledger"]!;
    const pinnedIdx = cuts[1]!.manifest.records["ledger"]!;
    const endedIdx = cuts[2]!.manifest.records["ledger"]!;
    collectSupersededFloors({
      casDir, floors: [cuts[3]!.manifestCid], protect: new Set([protectedIdx]), currentLife: LIFE,
      pins: [{ cid: pinnedIdx, tier: "veil", holder: "h" }, { cid: endedIdx, tier: "veil", holder: "h", life: "b".repeat(32) }],
    });
    expect(held(protectedIdx)).toBe(true);
    expect(held(pinnedIdx)).toBe(true);
    expect(held(endedIdx)).toBe(false);
  });

  test("a held floor whose manifest will not read withholds the whole collect (fail toward keeping)", () => {
    const cuts = cutFloors(3);
    const r = collectSupersededFloors({ casDir, floors: [cuts[2]!.manifestCid, "0".repeat(64)], protect: new Set(), currentLife: LIFE });
    expect(r.collected).toEqual([]);
    expect(r.withheld).toMatch(/0{12}/);
    for (const cut of cuts) for (const cid of indexCids(cut)) expect(held(cid)).toBe(true);
  });

  test("a dry run names what would leave and deletes nothing; a non-index blob never leaves", () => {
    const cuts = cutFloors(3);
    writeFileSync(join(casDir, "9".repeat(64)), "{\"format\":\"something-else\"}");
    const r = collectSupersededFloors({ casDir, floors: [cuts[2]!.manifestCid], protect: new Set(), currentLife: LIFE, dryRun: true });
    // Two superseded cuts: each leaves its manifest, its moved `ledger` index and that index's one envelope.
    expect(r.collected.length).toBe(6);
    expect(listCasBlobs(casDir).length).toBeGreaterThan(0);
    for (const cut of cuts) for (const cid of indexCids(cut)) expect(held(cid)).toBe(true);
    expect(held("9".repeat(64))).toBe(true);
  });

  test("floorsHeldOf reads every mount entry and every accept's manifest, base and prior", () => {
    const m = (c: string) => c.repeat(64);
    const island = { tiddlers: {
      [floorMountTitle("daemon")]: { tiddler: { title: floorMountTitle("daemon"), cid: m("1") } },
      [floorMountTitle("kahu")]: { tiddler: { title: floorMountTitle("kahu"), cid: m("2") } },
    } } as unknown as LarDoc;
    const nexus = "nexus-x";
    const pin = { kind: "floor-accept", nexus, release: null, manifest: m("3"), took: [],
      local: { base: m("4"), receipt: m("5"), prior: { release: null, manifest: m("6"), base: m("7"), receipt: m("8") }, state: "confirmed" } };
    const state = { tiddlers: { [floorPinTitle(nexus)]: { tiddler: { title: floorPinTitle(nexus), text: JSON.stringify(pin) } } } } as unknown as LarDoc;
    expect(floorsHeldOf(island, state).sort()).toEqual([m("1"), m("2"), m("3"), m("4"), m("6"), m("7")].sort());
  });
});

/** Envelope CIDs a cut names, every bag. */
const envelopeCids = (cut: FloorCut): string[] => Object.values(cut.bags).flatMap((b) => b.envelopes.map((e) => e.cid));
/** Rest one plugins offering over `texts` (each a plugin blob) in the CAS, and answer its CID and its blob CIDs. */
const restOffering = async (texts: readonly string[]): Promise<{ cid: string; blobs: string[] }> => {
  const blobs = texts.map((t, i) => { const bytes = new TextEncoder().encode(t); return { id: `$:/plugins/t/${i}`, sha256: sha256HexBytesSync(bytes), bytes }; });
  writeCasEntriesFs(blobs.map((b) => ({ cid: b.sha256, bytes: b.bytes })), casDir);
  const o = await signFloorOffering({ blobs: blobs.map(({ id, sha256 }) => ({ id, sha256 })), seed: new Uint8Array(32).fill(7) });
  writeCasEntriesFs([{ cid: o.cid, bytes: o.bytes }], casDir);
  return { cid: o.cid, blobs: blobs.map((b) => b.sha256) };
};
/** Cut one floor over `ledger` text `t` and the plugins `plugins`, staging every member. */
const cutOne = (t: string, plugins: string, extra: Record<string, string> = {}): FloorCut => {
  const cut = cutFloor({ engine: "e".repeat(64), plugins, bags: {
    ledger: { "lar:///t/ledger": record("lar:///t/ledger", t), ...Object.fromEntries(Object.entries(extra).map(([k, v]) => [k, record(k, v)])) },
    lararium: { "lar:///t/lararium": record("lar:///t/lararium", "unmoved") },
  } });
  const { mount, envelopes } = floorCutMembers(cut);
  writeCasEntriesFs([...mount, ...envelopes], casDir);
  return cut;
};

describe("superseded floor members leave the CAS on the floor's own event (kīnā cas-sweep-never-paced)", () => {
  test("a superseded floor's manifest and the envelopes only it names leave; every envelope a held floor names stays", () => {
    const old = cutOne("old", "f".repeat(64), { "lar:///t/gone": "only the old floor carries me" });
    const now = cutOne("now", "f".repeat(64));
    const r = collectSupersededFloors({ casDir, floors: [now.manifestCid], protect: new Set(), currentLife: LIFE });
    expect(held(old.manifestCid)).toBe(false);
    for (const cid of envelopeCids(now)) expect(held(cid)).toBe(true);
    for (const cid of indexCids(now)) expect(held(cid)).toBe(true);
    expect(held(now.manifestCid)).toBe(true);
    const shared = new Set(envelopeCids(now));
    for (const cid of envelopeCids(old)) expect(held(cid)).toBe(shared.has(cid));
    expect(r.collected).toContain(old.manifestCid);
  });

  test("a superseded floor's offering and the plugin blobs only it names leave; a held offering keeps its blobs", async () => {
    const a = await restOffering(["plugin v1", "theme unmoved"]);
    const b = await restOffering(["plugin v2", "theme unmoved"]);
    cutOne("old", a.cid);
    const now = cutOne("now", b.cid);
    collectSupersededFloors({ casDir, floors: [now.manifestCid], protect: new Set(), currentLife: LIFE });
    expect(held(a.cid)).toBe(false);
    expect(held(a.blobs[0]!)).toBe(false);
    expect(held(b.cid)).toBe(true);
    for (const cid of b.blobs) expect(held(cid)).toBe(true);
  });

  test("a held floor whose offering will not read keeps every offering and plugin blob, and the floor's other members still leave", async () => {
    const a = await restOffering(["plugin v1"]);
    const old = cutOne("old", a.cid);
    const now = cutOne("now", "f".repeat(64));
    const r = collectSupersededFloors({ casDir, floors: [now.manifestCid], protect: new Set(), currentLife: LIFE });
    expect(held(a.cid)).toBe(true);
    expect(held(a.blobs[0]!)).toBe(true);
    expect(held(old.manifestCid)).toBe(false);
    expect(r.collected).not.toContain(a.cid);
  });

  test("a held floor whose index will not read keeps every envelope", () => {
    const old = cutOne("old", "f".repeat(64));
    const now = cutOne("now", "f".repeat(64));
    rmSync(join(casDir, now.manifest.records["lararium"]!));
    collectSupersededFloors({ casDir, floors: [now.manifestCid], protect: new Set(), currentLife: LIFE });
    for (const cid of envelopeCids(old)) expect(held(cid)).toBe(true);
  });

  test("a manifest the protect set or a standing pin holds keeps its whole closure", () => {
    const guarded = cutOne("genesis", "f".repeat(64), { "lar:///t/g": "genesis alone" });
    const pinned = cutOne("pinned", "f".repeat(64), { "lar:///t/p": "pinned alone" });
    const now = cutOne("now", "f".repeat(64));
    collectSupersededFloors({ casDir, floors: [now.manifestCid], protect: new Set([guarded.manifestCid]), currentLife: LIFE,
      pins: [{ cid: pinned.manifestCid, tier: "veil", holder: "h" }] });
    for (const cut of [guarded, pinned]) {
      expect(held(cut.manifestCid)).toBe(true);
      for (const cid of [...indexCids(cut), ...envelopeCids(cut)]) expect(held(cid)).toBe(true);
    }
  });

  test("a record reference keeps an envelope; a blob no floor names never leaves, reached or not", () => {
    const old = cutOne("old", "f".repeat(64), { "lar:///t/ref": "a record points at me" });
    const now = cutOne("now", "f".repeat(64));
    const shared = new Set(envelopeCids(now));
    const referenced = envelopeCids(old).find((c) => !shared.has(c))!;
    const stranger = new TextEncoder().encode("{\"tiddler\":{\"title\":\"a carrier body no floor names\"}}");
    writeCasEntriesFs([{ cid: sha256HexBytesSync(stranger), bytes: stranger }], casDir);
    collectSupersededFloors({ casDir, floors: [now.manifestCid], protect: new Set(), currentLife: LIFE,
      references: new Map([[referenced, new Set(["lar:///t/pointer"])]]) });
    expect(held(referenced)).toBe(true);
    expect(held(sha256HexBytesSync(stranger))).toBe(true);
    expect(held(old.manifestCid)).toBe(false);
  });
});
