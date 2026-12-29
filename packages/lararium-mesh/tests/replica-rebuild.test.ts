/**
 * replica-rebuild — the narrow rebuild (`rm -rf hearth/vessel/replica`, an operator hand act) reads its own precondition:
 * it refuses while any mirror owes words, and names its cure.
 *
 *   R1  no mirror owes: the rebuild stands clear.
 *   R2  a mirror that owes words refuses `replica-owed`, naming each owing layer and both cures (flush, or light the face
 *       and project it).
 *   R3  a layer accepted lost on the record stops refusing; one still owing beside it keeps the refusal.
 *   R4  a layer with no plaintext twin (its words rest in the CRDT alone) owes until flushed or accepted lost.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/fate-storage#/rites
 */
import { describe, expect, test } from "vitest";
import { replicaRebuildReading } from "../src/replica-rebuild.js";

describe("the narrow rebuild reads its own precondition", () => {
  test("R1 — nothing owes: the rebuild stands clear", () => {
    expect(replicaRebuildReading({ owed: [], acceptedLost: [] })).toEqual({ ok: true });
  });

  test("R2 — an owing mirror refuses by name and names both cures", () => {
    const reading = replicaRebuildReading({ owed: [{ layer: "lar:///ha.ka.ba/wikis/daemon/working", face: "joshua-fontany", owes: 3 }], acceptedLost: [] });
    expect(reading.ok).toBe(false);
    if (reading.ok) return;
    expect(reading.refusal).toBe("replica-owed");
    expect(reading.entries.map((r) => r.layer)).toEqual(["lar:///ha.ka.ba/wikis/daemon/working"]);
    expect(reading.cure).toMatch(/lares shore flush/);
    expect(reading.cure).toMatch(/light the face/);
  });

  test("R3 — a layer accepted lost on the record stops refusing; another owing keeps the refusal", () => {
    const a = { layer: "lar:///ha.ka.ba/wikis/daemon/working", face: "joshua-fontany-referee", owes: 1 };
    const b = { layer: "lar:///ha.ka.ba/wikis/lararium/personal", face: "joshua-fontany", owes: 2 };
    expect(replicaRebuildReading({ owed: [a], acceptedLost: [`${a.face}:${a.layer}`] })).toEqual({ ok: true });
    const both = replicaRebuildReading({ owed: [a, b], acceptedLost: [`${a.face}:${a.layer}`] });
    expect(both.ok).toBe(false);
    if (!both.ok) expect(both.entries).toEqual([b]);
  });

  test("R4 — a layer with no plaintext twin owes until flushed or accepted lost", () => {
    const twinless = { layer: "lar:///ha.ka.ba/wikis/daemon/personal", face: "joshua-fontany", owes: 0, twinless: true };
    const reading = replicaRebuildReading({ owed: [twinless], acceptedLost: [] });
    expect(reading.ok).toBe(false);
    expect(replicaRebuildReading({ owed: [twinless], acceptedLost: [`${twinless.face}:${twinless.layer}`] })).toEqual({ ok: true });
  });
});
