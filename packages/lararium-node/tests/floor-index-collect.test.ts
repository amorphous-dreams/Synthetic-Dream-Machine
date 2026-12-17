/**
 * floor-index-collect.test.ts — a superseded floor's record indexes leave the runtime CAS once the floor moves
 * (lar:///floor.indexes.leave-when-superseded).
 *
 * Each checkout cut stages a manifest and one record index per house-canon bag (~3 MB each on a live house). The age sweep
 * never reaches them where the realm clock reads no pace, and nothing else ever named them for leaving, so a house kept
 * every index every cut wrote. `collectSupersededFloorIndexes` runs on the floor's own causal event (a cut that publishes)
 * and removes every floor index no held floor names: the floors the mount entries, accepts and the house pointer name,
 * the protect set (genesis and this life's staged members) and every standing pin keep theirs.
 */
import { describe, test, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync, existsSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cutFloor, floorCutMembers, type FloorCut } from "@lararium/mesh/floor-manifest";
import { floorsHeldOf, floorMountTitle, floorPinTitle } from "@lararium/mesh/floor-pin";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { casSweep, collectSupersededFloorIndexes, listCasBlobs, writeCasEntriesFs } from "../src/node-cas.js";

let casDir = "";
beforeEach(() => { casDir = mkdtempSync(join(tmpdir(), "lr-floor-collect-")); });
afterEach(() => { rmSync(casDir, { recursive: true, force: true }); });

const LIFE = "a".repeat(32);
const record = (title: string, text: string) => ({ tiddler: { title, text } });
/** Cut `n` floors whose `lares` bag moves each cut while `sdm` holds still, staging every member in the scratch CAS. */
const cutFloors = (n: number): FloorCut[] => {
  const cuts: FloorCut[] = [];
  for (let i = 0; i < n; i++) {
    const cut = cutFloor({ engine: "e".repeat(64), plugins: "f".repeat(64), bags: {
      lares: { "lar:///t/lares": record("lar:///t/lares", `cut ${i}`) },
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

  test("the collect keeps only the indexes a held floor names; manifests and envelopes stay", () => {
    const cuts = cutFloors(5);
    const current = cuts[4]!, mountedOlder = cuts[1]!;
    const r = collectSupersededFloorIndexes({ casDir, floors: [current.manifestCid, mountedOlder.manifestCid], protect: new Set(), currentLife: LIFE });
    const keep = new Set([...indexCids(current), ...indexCids(mountedOlder)]);
    for (const cut of cuts) for (const cid of indexCids(cut)) expect(held(cid)).toBe(keep.has(cid));
    // The unmoved `sdm` index rides every cut under one CID: the held floors name it, so it stays.
    expect(held(current.manifest.records["sdm"]!)).toBe(true);
    expect(r.collected.sort()).toEqual([cuts[0]!, cuts[2]!, cuts[3]!].map((c) => c.manifest.records["lares"]!).sort());
    for (const cut of cuts) expect(held(cut.manifestCid)).toBe(true);
    for (const cut of cuts) for (const bag of Object.values(cut.bags)) for (const e of bag.envelopes) expect(held(e.cid)).toBe(true);
  });

  test("the protect set and a standing pin keep their indexes; a pin of another life does not", () => {
    const cuts = cutFloors(4);
    const protectedIdx = cuts[0]!.manifest.records["lares"]!;
    const pinnedIdx = cuts[1]!.manifest.records["lares"]!;
    const endedIdx = cuts[2]!.manifest.records["lares"]!;
    collectSupersededFloorIndexes({
      casDir, floors: [cuts[3]!.manifestCid], protect: new Set([protectedIdx]), currentLife: LIFE,
      pins: [{ cid: pinnedIdx, tier: "veil", holder: "h" }, { cid: endedIdx, tier: "veil", holder: "h", life: "b".repeat(32) }],
    });
    expect(held(protectedIdx)).toBe(true);
    expect(held(pinnedIdx)).toBe(true);
    expect(held(endedIdx)).toBe(false);
  });

  test("a held floor whose manifest will not read withholds the whole collect (fail toward keeping)", () => {
    const cuts = cutFloors(3);
    const r = collectSupersededFloorIndexes({ casDir, floors: [cuts[2]!.manifestCid, "0".repeat(64)], protect: new Set(), currentLife: LIFE });
    expect(r.collected).toEqual([]);
    expect(r.withheld).toMatch(/0{12}/);
    for (const cut of cuts) for (const cid of indexCids(cut)) expect(held(cid)).toBe(true);
  });

  test("a dry run names what would leave and deletes nothing; a non-index blob never leaves", () => {
    const cuts = cutFloors(3);
    writeFileSync(join(casDir, "9".repeat(64)), "{\"format\":\"something-else\"}");
    const r = collectSupersededFloorIndexes({ casDir, floors: [cuts[2]!.manifestCid], protect: new Set(), currentLife: LIFE, dryRun: true });
    expect(r.collected.length).toBe(2);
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
