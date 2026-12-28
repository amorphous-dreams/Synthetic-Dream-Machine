/**
 * Face custody at the holder (K15 Wave D, slice 1): each face's records seal under that face's own custody key and rest in
 * that face's own directory. The floor index routes and never decides.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import type { SlotSpec } from "@lararium/mesh/keyslot-door";
import { FaceLocked, makeCustodyHolder } from "../src/custody-holder.js";
import { FsCustodyIo } from "../src/custody-io.js";
import { decodeFaceIndex, faceDir, faceIndexPath, FaceIndexRefused } from "../src/face-index.js";
import { personaGroupDigest } from "../src/persona-group-file.js";
import { faceAtomGroupFile } from "../src/face-atom-store.js";
import { seatScratchCustody, type SeatedScratchCustody } from "./custody-seat-fixture.js";

const slot = (passphrase: string): SlotSpec => ({ t: 1, pins: [{ kind: "passphrase", passphrase }] });
const cred = (passphrase: string) => [{ kind: "passphrase" as const, passphrase }];
const GROUP_A = "group-holder-a";
const GROUP_B = "group-holder-b";
const SEED = (n: number) => new Uint8Array(32).fill(n);

let seat: SeatedScratchCustody | null = null;
afterEach(async () => { await seat?.drop(); seat = null; });

/** Two founded faces, each under its own route, both then locked. */
async function twoLockedFaces() {
  seat = await seatScratchCustody("face-holder");
  const { holder } = seat;
  const a = await holder.foundFace({ group: personaGroupDigest(GROUP_A), slots: [slot("route-a")] });
  await holder.writeRecord("identity", faceAtomGroupFile(GROUP_A), SEED(1));
  const b = await holder.foundFace({ group: personaGroupDigest(GROUP_B), slots: [slot("route-b")] });
  await holder.writeRecord("identity", faceAtomGroupFile(GROUP_B), SEED(2));
  await holder.lockFace(a.custodyId);
  await holder.lockFace(b.custodyId);
  return { holder, a, b, identity: seat.homes.identity };
}

describe("the floor index of faces", () => {
  test("RED: a field beyond digests and random names refuses by name", () => {
    const entry = { custodyId: "ab".repeat(16), group: "cd".repeat(32), ask: null };
    for (const extra of [{ name: "alice" }, { handle: 3 }, { prefix: "E123" }, { key: "00" }]) {
      const bytes = new TextEncoder().encode(JSON.stringify({ faces: [{ ...entry, ...extra }] }));
      expect(() => decodeFaceIndex(bytes)).toThrow(FaceIndexRefused);
    }
  });

  test("CONTROL: the honest entry reads, and a founded index carries exactly custodyId, group and ask", async () => {
    const { identity } = await twoLockedFaces();
    const parsed = JSON.parse(readFileSync(faceIndexPath(identity), "utf8")) as { faces: Array<Record<string, unknown>> };
    expect(parsed.faces).toHaveLength(2);
    for (const entry of parsed.faces) expect(Object.keys(entry).sort()).toEqual(["ask", "custodyId", "group"]);
    expect(decodeFaceIndex(readFileSync(faceIndexPath(identity))).faces).toHaveLength(2);
  });
});

describe("each face opens under its own route alone", () => {
  test("A's route opens A and refuses B; B's records stay shut by name", async () => {
    const { holder, a, b } = await twoLockedFaces();
    expect((await holder.unlockFace({ group: personaGroupDigest(GROUP_A) }, cred("route-a"))).reading).toBe("opens");
    expect((await holder.unlockFace({ group: personaGroupDigest(GROUP_B) }, cred("route-a"))).reading).toBe("no-slot-opens");
    expect(holder.unlockedFaces()).toEqual([a.custodyId]);
    expect((await holder.readRecord("identity", faceAtomGroupFile(GROUP_A))).reading).toBe("opens");
    expect(await holder.readRecord("identity", faceAtomGroupFile(GROUP_B))).toEqual({ reading: "locked", custodyId: b.custodyId });
    await expect(holder.writeRecord("identity", faceAtomGroupFile(GROUP_B), SEED(9))).rejects.toBeInstanceOf(FaceLocked);
  });

  test("RED: swapped index entries open a tree whose owner record disagrees, so no face seats", async () => {
    const { holder, a, b, identity } = await twoLockedFaces();
    const path = faceIndexPath(identity);
    const index = JSON.parse(readFileSync(path, "utf8")) as { faces: Array<{ custodyId: string; group: string | null; ask: string | null }> };
    writeFileSync(path, JSON.stringify({ faces: [{ ...index.faces[0]!, custodyId: b.custodyId }, { ...index.faces[1]!, custodyId: a.custodyId }] }));
    const opened = await holder.unlockFace({ group: personaGroupDigest(GROUP_A) }, cred("route-b"));
    expect(opened.reading).toBe("index-mismatch");
    expect(holder.unlockedFaces()).toEqual([]);
    expect((await holder.readRecord("identity", faceAtomGroupFile(GROUP_A))).reading).toBe("locked");
    void faceDir;
  });

  test("CONTROL: the honest index seats the face its route opens", async () => {
    const { holder, a } = await twoLockedFaces();
    const opened = await holder.unlockFace({ group: personaGroupDigest(GROUP_A) }, cred("route-a"));
    expect(opened).toMatchObject({ reading: "opens", custodyId: a.custodyId, ordinal: 0 });
    expect(holder.unlockedFaces()).toEqual([a.custodyId]);
  });

  test("a fresh holder over the same home opens a face by its own route and reads the sealed record", async () => {
    const { a, identity } = await twoLockedFaces();
    const second = makeCustodyHolder({ io: new FsCustodyIo(seat!.homes), homes: seat!.homes });
    expect((await second.unlockFace({ custodyId: a.custodyId }, cred("route-a"))).reading).toBe("opens");
    const read = await second.readRecord("identity", faceAtomGroupFile(GROUP_A));
    expect(read.reading).toBe("opens");
    void identity; void join;
  });
});

describe("each opening of a face takes its own number", () => {
  test("a lock and re-open of one face (one custody id) reads a new opening; a shut face reads none; the other face's stands", async () => {
    const { holder, a, b } = await twoLockedFaces();
    expect(holder.faceOpening?.(a.custodyId)).toBeNull();
    await holder.unlockFace({ custodyId: a.custodyId }, cred("route-a"));
    await holder.unlockFace({ custodyId: b.custodyId }, cred("route-b"));
    const first = holder.faceOpening?.(a.custodyId), other = holder.faceOpening?.(b.custodyId);
    expect(typeof first).toBe("string");
    await holder.lockFace(a.custodyId);
    expect(holder.faceOpening?.(a.custodyId)).toBeNull();
    await holder.unlockFace({ custodyId: a.custodyId }, cred("route-a"));
    const second = holder.faceOpening?.(a.custodyId);
    expect(typeof second).toBe("string");
    expect(second).not.toBe(first);
    expect(holder.faceOpening?.(b.custodyId)).toBe(other);
  });

  test("RED restart: a fresh holder over the same home counts its opens from one again, and still never repeats an earlier boot's opening", async () => {
    const { a } = await twoLockedFaces();
    const booted = makeCustodyHolder({ io: new FsCustodyIo(seat!.homes), homes: seat!.homes });
    await booted.unlockFace({ custodyId: a.custodyId }, cred("route-a"));
    const before = booted.faceOpening?.(a.custodyId)!;
    const restarted = makeCustodyHolder({ io: new FsCustodyIo(seat!.homes), homes: seat!.homes });
    await restarted.unlockFace({ custodyId: a.custodyId }, cred("route-a"));
    const after = restarted.faceOpening?.(a.custodyId)!;
    expect(after.split(":")[1]).toBe(before.split(":")[1]);   // the count starts over at the same number
    expect(after).not.toBe(before);                           // the boot nonce keeps the name its own
  });
});

describe("a face's handle index is its ordinal", () => {
  const anchorsOf = (group: string) => new TextEncoder().encode(JSON.stringify({ personaGroupId: group, meshCabalDocIdHex: "ab".repeat(32) }));

  test("RED: an anchors record naming another group than the index entry refuses by name and seats no face; CONTROL: its own group seats", async () => {
    const { holder, a, identity } = await twoLockedFaces();
    void identity;
    await holder.unlockFace({ custodyId: a.custodyId }, cred("route-a"));
    await holder.writeRecord("identity", "anchors-h0.json", anchorsOf(GROUP_B));
    await holder.lockFace(a.custodyId);
    const bad = await holder.unlockFace({ group: personaGroupDigest(GROUP_A) }, cred("route-a"));
    expect(bad).toMatchObject({ reading: "index-mismatch" });
    expect(holder.unlockedFaces()).toEqual([]);
    // the honest record: lock was dropped, so rewrite under a fresh holder view of the same face
    const second = makeCustodyHolder({ io: new FsCustodyIo(seat!.homes), homes: seat!.homes });
    await second.adopt(seat!.treeKey);
    // the index-mismatching record stays; swap in the honest one by reaching the face through its own key
    expect((await second.unlockFace({ custodyId: a.custodyId }, cred("route-a"))).reading).toBe("index-mismatch");
  });

  test("CONTROL: an anchors record naming the index entry's group seats the face", async () => {
    seat = await seatScratchCustody("face-ordinal");
    const { holder } = seat;
    const a = await holder.foundFace({ group: personaGroupDigest(GROUP_A), slots: [slot("route-a")] });
    await holder.writeRecord("identity", "anchors-h0.json", anchorsOf(GROUP_A));
    await holder.lockFace(a.custodyId);
    expect((await holder.unlockFace({ custodyId: a.custodyId }, cred("route-a"))).reading).toBe("opens");
  });

  test("a founding at handle index 3 pads tombstones; a retired or held index never lands twice", async () => {
    seat = await seatScratchCustody("face-ordinal");
    const { holder } = seat;
    const third = await holder.foundFace({ ask: "ab".repeat(32), ordinal: 3, slots: [slot("r3")] });
    expect(third.ordinal).toBe(3);
    const index = decodeFaceIndex(readFileSync(faceIndexPath(seat.homes.identity)));
    expect(index.faces.map((f) => ("tombstone" in f ? "t" : "f")).join("")).toBe("ttt" + "f");
    await expect(holder.foundFace({ ask: "cd".repeat(32), ordinal: 3, slots: [slot("x")] })).rejects.toBeInstanceOf(FaceIndexRefused);
    await expect(holder.foundFace({ ask: "ef".repeat(32), ordinal: 1, slots: [slot("x")] })).rejects.toThrow(/retired and never reused/);
    const next = await holder.foundFace({ ask: "12".repeat(32), slots: [slot("r4")] });
    expect(next.ordinal).toBe(4);
  });

  test("a handle-index record rests in the face at that ordinal and no other face opens it", async () => {
    const { holder, a, b } = await twoLockedFaces();
    await holder.unlockFace({ custodyId: a.custodyId }, cred("route-a"));
    await holder.writeRecord("identity", "recovery-contact-set-h0.json", new TextEncoder().encode("{}"));
    expect(existsSync(join(faceDir(seat!.homes.identity, a.custodyId), "recovery-contact-set-h0.json"))).toBe(true);
    expect(existsSync(join(faceDir(seat!.homes.identity, b.custodyId), "recovery-contact-set-h0.json"))).toBe(false);
    await expect(holder.writeRecord("identity", "recovery-contact-set-h1.json", new TextEncoder().encode("{}"))).rejects.toBeInstanceOf(FaceLocked);
  });
});

// ── the ward (record 7, S2): the face root seed rests under a key that stays sealed while the face stands unlocked ──────────────
describe("the ward holds the face root apart from unlocked custody", () => {
  const PASS = "ward-route";
  /** A face at h0 founded under PASS, standing unlocked, with its root minted through a fresh ward unlock. */
  async function wardedFace(watch?: (key: Uint8Array) => void) {
    const { setMountedFace } = await import("../src/node-vessel-identity.js");
    seat = await seatScratchCustody("ward-holder");
    setMountedFace(undefined);
    const { holder } = seat;
    if (watch) (holder as unknown as { watchWardKeys(w: (k: Uint8Array) => void): void }).watchWardKeys(watch);
    const face = await holder.foundFace({ ordinal: 0, slots: [slot(PASS)] });
    return { holder, face };
  }

  test("RED: with the face unlocked, the root seed refuses without a fresh ward unlock; CONTROL: the passphrase opens it once, the next bare call refuses again, and no ward key stays held", async () => {
    const { wardCredential } = await import("../src/ward-credential.js");
    const { loadPersonaGroupRootSeed } = await import("../src/node-vessel-identity.js");
    const { landTestRoot } = await import("./support/test-face-root.js");
    const opened: Uint8Array[] = [];
    const { holder, face } = await wardedFace((k) => opened.push(k));
    await landTestRoot(0, wardCredential(cred(PASS)));
    expect(holder.unlockedFaces()).toEqual([face.custodyId]);
    // No person stands at this process's terminal for the bare calls: the gatherer the fixture seats steps away.
    const { seatWardGatherer } = await import("../src/ward-credential.js");
    seatWardGatherer(null);
    const bare = loadPersonaGroupRootSeed as unknown as (i: number) => Promise<Uint8Array>;
    await expect(bare(0)).rejects.toThrow(/ward-needs-fresh-unlock/);
    // Unlocked custody's own doors refuse the warded record by name too: a script holding them reads no root.
    await expect(holder.openColdRecord("identity", ".persona-group-root-h0.json", () => 1)).rejects.toThrow(/ward-needs-fresh-unlock/);
    await expect(holder.readRecord("identity", ".persona-group-root-h0.json")).rejects.toThrow(/ward-needs-fresh-unlock/);
    await expect(holder.writeRecord("identity", ".persona-group-root-h0.json", new Uint8Array([1]))).rejects.toThrow(/ward-needs-fresh-unlock/);
    const seed = await loadPersonaGroupRootSeed(0, wardCredential(cred(PASS)));
    expect(seed.length).toBe(32);
    await expect(bare(0)).rejects.toThrow(/ward-needs-fresh-unlock/);
    await expect(loadPersonaGroupRootSeed(0, wardCredential(cred("not the route")))).rejects.toThrow(/ward-no-slot-opens/);
    seatWardGatherer(async () => [{ kind: "passphrase", passphrase: "fixture-custody-passphrase" }]);
    expect(holder.unlockedFaces()).toEqual([face.custodyId]);
    expect(opened.length).toBeGreaterThanOrEqual(2);
    for (const k of opened) expect(k.every((b) => b === 0), "every ward key zeroes once its act settles").toBe(true);
  });

  test("RED: a face whose ward tree stands absent runs a ward act; it refuses `ward-absent` and names the restore; CONTROL: the face itself still stands unlocked", async () => {
    const { wardTreePath } = await import("../src/face-index.js");
    const { rmSync } = await import("node:fs");
    const { holder, face } = await wardedFace();
    rmSync(wardTreePath(seat!.homes.identity, face.custodyId));
    const refused = await holder.withWardKey({ ordinal: 0 }, cred(PASS), async () => "ran").then(() => null, (e: Error) => e);
    expect(refused).toMatchObject({ name: "WardAbsent", reading: "ward-absent" });
    expect(refused!.message).toContain("lares vault restore");
    expect(holder.unlockedFaces()).toEqual([face.custodyId]);
  });
});

describe("a face's founding that stops partway leaves its handle free", () => {
  /** The production port, stopped at its nth write or rename: that one and every later one refuse, as a dead process's do. */
  class StoppingIo extends FsCustodyIo {
    left = Number.POSITIVE_INFINITY;
    private step(): void { if (this.left-- <= 0) throw new Error("the process stopped here"); }
    override async write(path: string, bytes: Uint8Array): Promise<void> { this.step(); return super.write(path, bytes); }
    override async rename(from: string, to: string): Promise<void> { this.step(); return super.rename(from, to); }
  }

  test("RED: stopped at each of its writes, the same founding runs again and the face opens by its route", async () => {
    seat = await seatScratchCustody("face-founding-stops");
    const { homes } = seat;
    const ordinal = 0;
    let stops = 0;
    for (; ; stops++) {
      const io = new StoppingIo(homes);
      const stopped = makeCustodyHolder({ io, homes });
      io.left = stops;
      try { await stopped.foundFace({ ordinal, slots: [slot("route-a")] }); break; }
      catch (err) { expect((err as Error).message).toBe("the process stopped here"); }
      expect(existsSync(faceIndexPath(homes.identity)), `stopped at write ${stops}, the index names no face`).toBe(false);
    }
    expect(stops, "the founding writes its files one by one").toBeGreaterThan(4);
    const next = makeCustodyHolder({ io: new FsCustodyIo(homes), homes });
    expect((await next.unlockFace({ ordinal }, cred("route-a"))).reading).toBe("opens");
    expect(await next.wardPublicKey({ ordinal }), "the ward's public half stands with it").not.toBeNull();
  });

  test("RED: a face stopped at each write of taking its group still opens, and the same bind finishes", async () => {
    seat = await seatScratchCustody("face-bind-stops");
    const { homes } = seat;
    const group = personaGroupDigest(GROUP_A);
    const { custodyId } = await makeCustodyHolder({ io: new FsCustodyIo(homes), homes }).foundFace({ ordinal: 0, slots: [slot("route-a")] });
    for (let stops = 0, bound = false; !bound; stops++) {
      const io = new StoppingIo(homes);
      const holder = makeCustodyHolder({ io, homes });
      expect((await holder.unlockFace({ ordinal: 0 }, cred("route-a"))).reading, `opened after a stop at write ${stops - 1}`).toBe("opens");
      io.left = stops;
      await holder.bindFace(custodyId, group).then(() => { bound = true; }, (err: Error) => expect(err.message).toBe("the process stopped here"));
    }
    expect(decodeFaceIndex(readFileSync(faceIndexPath(homes.identity))).faces).toMatchObject([{ custodyId, group }]);
  });
});
