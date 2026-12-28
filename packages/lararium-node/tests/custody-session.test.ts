/**
 * custody-session.test — a founding seals custody from birth, on real files through the production port.
 *
 * Every proof carries a CONTROL (the same act without the fault) and a MUTATION (the fault moved by one byte):
 *   · found with no slot refuses by name and writes nothing; with a slot it stands (tree + sealed custody root);
 *   · found over today's cleartext founding output refuses `OccupiedStoreRefusal`, the directory hash unchanged;
 *   · found, drop the process, unlock from disk: the custody root opens and derives the same veil;
 *   · a wrong passphrase reads `no-slot-opens` and destroys nothing (a one-byte tamper of the tree reads the same);
 *   · unbind of the last route refuses; a bind then an unbind returns the rotation offer untouched;
 *   · a rotation moves the S key: the old credential's S key opens nothing, the new tree opens the custody root;
 *   · status opens nothing, names the tree's slots, and reads an unconverted record `bare`;
 *   · `runInit` itself: no route refuses before the first byte, a route leaves `s-slots.bin` and a sealed root.
 */
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { pieceName } from "@lararium/mesh/piece-trade";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { CensusRefusal, OccupiedStoreRefusal, writeSealedCarrier } from "@lararium/mesh/sealed-writer";
import { S_SEAL_MAGIC } from "@lararium/mesh/s-envelope";
import { DEVICE_DELEGATION_DOMAIN } from "@lararium/mesh/domains";
import { floorRestKey } from "@lararium/mesh/held-rest-key";
import { FsCustodyIo } from "../src/custody-io.js";
import { appendFaceEntry } from "../src/face-index.js";
import { handleRecordPathIn } from "./face-paths.js";
import { custodyRootPath, custodyDerive, openCustodyRootCarrier, custodyRootFromBytes } from "../src/custody-root.js";
import {
  bindCustodySlot, custodyStatus, CustodyFoundingRefused, finishCustodyFounding, foundCustody, rotateCustody, unbindCustodySlot, unlockCustody,
} from "../src/custody-session.js";
import { sSlotsPath, type CustodyHomes } from "../src/vault-carriers.js";
import { withLarRoot } from "../../../tests/harness/with-lar-root.js";
import { larIdentityDir, larSealHome } from "../src/vessel-paths.js";
import { runInit } from "../src/commands/init.js";
import { direct } from "./direct-store.js";
import { TEST_PASSPHRASE, TEST_SLOT, foundDirect } from "./found-route.js";

let root: string;
let homes: CustodyHomes;
let io: FsCustodyIo;
const passphrase = (p: string) => ({ kind: "passphrase" as const, passphrase: p });
const slotOf = (p: string) => ({ t: 1, pins: [passphrase(p)] });

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "lar-custody-session-"));
  homes = { identity: join(root, "identity"), storage: join(root, "vessel"), seal: join(root, "nexus") };
  mkdirSync(homes.identity, { recursive: true });
  io = new FsCustodyIo(homes);
});
afterEach(() => { rmSync(root, { recursive: true, force: true }); });

/** Every file under `dir`, by relative path, to its sha256 — the directory as bytes. */
function hashes(dir: string, base = dir): Record<string, string> {
  if (!existsSync(dir)) return {};
  const out: Record<string, string> = {};
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) Object.assign(out, hashes(p, base));
    else if (statSync(p).isFile()) out[p.slice(base.length)] = createHash("sha256").update(readFileSync(p)).digest("hex");
  }
  return out;
}

describe("foundCustody", () => {
  test("RED: no slot refuses by name and writes nothing — CONTROL: one slot founds", async () => {
    const before = hashes(root);
    await expect(foundCustody({ io, homes, slots: [] })).rejects.toBeInstanceOf(CustodyFoundingRefused);
    expect(hashes(root)).toEqual(before);
    expect(existsSync(sSlotsPath(homes.identity))).toBe(false);

    const f = await foundCustody({ io, homes, slots: [TEST_SLOT] });
    expect(existsSync(sSlotsPath(homes.identity))).toBe(true);
    const sealed = readFileSync(custodyRootPath(homes.identity));
    expect(Array.from(sealed.subarray(0, S_SEAL_MAGIC.length))).toEqual(Array.from(S_SEAL_MAGIC));
    expect(f.tree.slots).toHaveLength(1);
  });

  test("RED: over today's cleartext founding output it refuses OccupiedStoreRefusal, the directory hash unchanged — CONTROL: a clean home founds", async () => {
    // A cleartext face record stands with no slot tree: the store holds a carrier it did not seal.
    const standing = join(homes.identity, "faces", "ab".repeat(16), "anchors-h0.json");
    mkdirSync(dirname(standing), { recursive: true });
    writeFileSync(standing, '{"personaGroupId":"00"}', { mode: 0o600 });
    const before = hashes(root);
    await expect(foundCustody({ io, homes, slots: [TEST_SLOT] })).rejects.toBeInstanceOf(OccupiedStoreRefusal);
    expect(hashes(root)).toEqual(before);
    expect(existsSync(sSlotsPath(homes.identity))).toBe(false);

    rmSync(join(homes.identity, "faces"), { recursive: true });
    await foundCustody({ io, homes, slots: [TEST_SLOT] });
    expect(existsSync(sSlotsPath(homes.identity))).toBe(true);
  });
});

describe("finishCustodyFounding", () => {
  const credentials = [passphrase(TEST_PASSPHRASE)];
  const rootReads = async () => {
    const u = await unlockCustody({ io, homes, credentials });
    if (u.reading !== "opens") throw new Error(`the tree reads ${u.reading}`);
    return (await openCustodyRootCarrier({ io, treeKey: u.treeKey, identityDir: homes.identity })).reading;
  };
  test("RED: a founding stopped between its tree and its root finishes by its own route, once", async () => {
    await foundCustody({ io, homes, slots: [TEST_SLOT] });
    rmSync(custodyRootPath(homes.identity));
    expect(await finishCustodyFounding({ io, homes, credentials: [passphrase("another route")] })).toBe(false);
    expect(await rootReads()).toBe("absent");
    expect(await finishCustodyFounding({ io, homes, credentials })).toBe(true);
    expect(await rootReads()).toBe("opens");
    const before = hashes(root);
    expect(await finishCustodyFounding({ io, homes, credentials }), "a standing root stays").toBe(false);
    expect(hashes(root)).toEqual(before);
  });
  test("CONTROL: a house that lost its root while other sealed records stand refuses, and no byte moves", async () => {
    const f = await foundCustody({ io, homes, slots: [TEST_SLOT] });
    await writeSealedCarrier({ io, treeKey: f.treeKey, treePath: sSlotsPath(homes.identity), carrier: { name: "seal/x", path: join(homes.seal, "a-record.bin") }, plaintext: new Uint8Array([1]) });
    rmSync(custodyRootPath(homes.identity));
    const before = hashes(root);
    await expect(finishCustodyFounding({ io, homes, credentials })).rejects.toBeInstanceOf(OccupiedStoreRefusal);
    expect(hashes(root)).toEqual(before);
  });
});

describe("unlockCustody", () => {
  test("found, drop the process, unlock from disk: the custody root opens and derives the same domain child", async () => {
    const f = await foundCustody({ io, homes, slots: [TEST_SLOT] });
    const child = custodyDerive(f.root, DEVICE_DELEGATION_DOMAIN);

    const fresh = new FsCustodyIo(homes);                       // nothing carried over but the disk
    const u = await unlockCustody({ io: fresh, homes, credentials: [passphrase(TEST_PASSPHRASE)] });
    expect(u.reading).toBe("opens");
    if (u.reading !== "opens") throw new Error("unreachable");
    const opened = await openCustodyRootCarrier({ io: fresh, treeKey: u.treeKey, identityDir: homes.identity });
    expect(opened.reading).toBe("opens");
    if (opened.reading !== "opens") throw new Error("unreachable");
    expect(custodyDerive(custodyRootFromBytes(opened.opened), DEVICE_DELEGATION_DOMAIN)).toEqual(child);
  });

  test("RED: a wrong passphrase reads no-slot-opens and destroys nothing — CONTROL: the right one opens; MUTATION: a tampered tree reads the same", async () => {
    await foundCustody({ io, homes, slots: [TEST_SLOT] });
    const before = hashes(root);

    const wrong = await unlockCustody({ io, homes, credentials: [passphrase(TEST_PASSPHRASE + "x")] });
    expect(wrong.reading).toBe("no-slot-opens");
    expect(hashes(root)).toEqual(before);

    expect((await unlockCustody({ io, homes, credentials: [passphrase(TEST_PASSPHRASE)] })).reading).toBe("opens");
    expect(hashes(root)).toEqual(before);

    // MUTATION: the right passphrase over a tree whose wrapped S key moved by one byte opens nothing — and still destroys nothing.
    const path = sSlotsPath(homes.identity);
    const tree = JSON.parse(readFileSync(path, "utf8")) as { slots: { wrappedKey: string }[] };
    const w = tree.slots[0]!.wrappedKey;
    tree.slots[0]!.wrappedKey = (w[0] === "0" ? "1" : "0") + w.slice(1);
    writeFileSync(path, JSON.stringify(tree));
    const tampered = hashes(root);
    expect((await unlockCustody({ io, homes, credentials: [passphrase(TEST_PASSPHRASE)] })).reading).toBe("no-slot-opens");
    expect(hashes(root)).toEqual(tampered);
  });

  test("an absent tree and an unreadable tree read by name", async () => {
    expect(await unlockCustody({ io, homes, credentials: [passphrase("a")] })).toEqual({ reading: "tree-absent" });
    writeFileSync(sSlotsPath(homes.identity), "not a tree");
    const u = await unlockCustody({ io, homes, credentials: [passphrase("a")] });
    expect(u.reading).toBe("tree-unreadable");
  });
});

describe("bind, unbind", () => {
  test("RED: unbinding the last route refuses — CONTROL: bind a second slot, then the first unbinds and the offer comes back untouched", async () => {
    const f = await foundCustody({ io, homes, slots: [TEST_SLOT] });
    const only = f.tree.slots[0]!.id;
    const before = hashes(root);
    await expect(unbindCustodySlot({ io, homes, treeKey: f.treeKey, slotId: only })).rejects.toThrow(/last slot/);
    expect(hashes(root)).toEqual(before);

    const bound = await bindCustodySlot({ io, homes, treeKey: f.treeKey, spec: slotOf("second route") });
    expect(bound.tree.slots).toHaveLength(2);
    const out = await unbindCustodySlot({ io, homes, treeKey: f.treeKey, slotId: only });
    expect(out.rotationOffer).toMatch(/rotat/i);
    expect(out.tree.slots.map((s) => s.id)).toEqual([bound.slotId]);
    expect((await unlockCustody({ io, homes, credentials: [passphrase("second route")] })).reading).toBe("opens");
    expect((await unlockCustody({ io, homes, credentials: [passphrase(TEST_PASSPHRASE)] })).reading).toBe("no-slot-opens");
  });

  test("bind refuses an S key the tree does not commit to", async () => {
    const a = await foundCustody({ io, homes, slots: [TEST_SLOT] });
    const other = new FsCustodyIo({ identity: join(root, "i2"), storage: join(root, "v2"), seal: join(root, "n2") });
    mkdirSync(join(root, "i2"), { recursive: true });
    const b = await foundCustody({ io: other, homes: { identity: join(root, "i2"), storage: join(root, "v2"), seal: join(root, "n2") }, slots: [TEST_SLOT] });
    expect(b.treeKey).not.toEqual(a.treeKey);
    await expect(bindCustodySlot({ io, homes, treeKey: b.treeKey, spec: slotOf("x") })).rejects.toThrow();
  });
});

describe("an unbind that rotates runs as ONE act", () => {
  const text = (v: string): Uint8Array => new TextEncoder().encode(v);

  test("CONTROL: the removed route opens nothing, the staying route opens the same custody root under a new S key", async () => {
    const f = await foundCustody({ io, homes, slots: [TEST_SLOT] });
    const child = custodyDerive(f.root, DEVICE_DELEGATION_DOMAIN);
    const bound = await bindCustodySlot({ io, homes, treeKey: f.treeKey, spec: slotOf("second route") });
    const out = await unbindCustodySlot({ io, homes, treeKey: f.treeKey, slotId: bound.slotId, rotate: [TEST_SLOT] });
    expect(out.rotated).toBe(true);
    expect(out.tree.slots).toHaveLength(1);
    expect(out.treeKey).not.toEqual(f.treeKey);
    expect((await unlockCustody({ io, homes, credentials: [passphrase("second route")] })).reading).toBe("no-slot-opens");
    const u = await unlockCustody({ io, homes, credentials: [passphrase(TEST_PASSPHRASE)] });
    if (u.reading !== "opens") throw new Error(`the staying route reads ${u.reading}`);
    expect(u.treeKey).toEqual(out.treeKey);
    const opened = await openCustodyRootCarrier({ io, treeKey: u.treeKey, identityDir: homes.identity });
    if (opened.reading !== "opens") throw new Error(`custody root reads ${opened.reading}`);
    expect(custodyDerive(custodyRootFromBytes(opened.opened), DEVICE_DELEGATION_DOMAIN)).toEqual(child);
    expect((await openCustodyRootCarrier({ io, treeKey: f.treeKey, identityDir: homes.identity })).reading).not.toBe("opens");
  });

  test("RED: the FLOOR's rest key holds across a rotation of the S key: the same custody root re-seals, so every floor document still opens", async () => {
    const f = await foundCustody({ io, homes, slots: [TEST_SLOT] });
    const before = floorRestKey((info) => custodyDerive(f.root, info));
    const bound = await bindCustodySlot({ io, homes, treeKey: f.treeKey, spec: slotOf("second route") });
    const out = await unbindCustodySlot({ io, homes, treeKey: f.treeKey, slotId: bound.slotId, rotate: [TEST_SLOT] });
    expect(out.rotated).toBe(true);
    expect(out.treeKey).not.toEqual(f.treeKey);
    const opened = await openCustodyRootCarrier({ io, treeKey: out.treeKey, identityDir: homes.identity });
    if (opened.reading !== "opens") throw new Error(`custody root reads ${opened.reading}`);
    const after = floorRestKey((info) => custodyDerive(custodyRootFromBytes(opened.opened), info));
    expect([...after]).toEqual([...before]);
    // A second rotation holds it too.
    const again = await rotateCustody({ io, homes, oldTreeKey: out.treeKey, slots: [TEST_SLOT] });
    const reopened = await openCustodyRootCarrier({ io, treeKey: again.treeKey, identityDir: homes.identity });
    if (reopened.reading !== "opens") throw new Error(`custody root reads ${reopened.reading}`);
    expect([...floorRestKey((info) => custodyDerive(custodyRootFromBytes(reopened.opened), info))]).toEqual([...before]);
  });

  test("RED: a sealed file no record names refuses the rotation BEFORE the unbind, so the slot stays bound and no byte moved", async () => {
    const f = await foundCustody({ io, homes, slots: [TEST_SLOT] });
    const bound = await bindCustodySlot({ io, homes, treeKey: f.treeKey, spec: slotOf("second route") });
    await writeSealedCarrier({ io, treeKey: f.treeKey, treePath: sSlotsPath(homes.identity), carrier: { name: "storage/stray.bin", path: join(homes.storage, "stray.bin") }, plaintext: text("x") });
    const before = hashes(root);
    const err = await unbindCustodySlot({ io, homes, treeKey: f.treeKey, slotId: bound.slotId, rotate: [TEST_SLOT] }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(CensusRefusal);
    expect(hashes(root)).toEqual(before);
    expect((await unlockCustody({ io, homes, credentials: [passphrase("second route")] })).reading).toBe("opens");
    expect((await unlockCustody({ io, homes, credentials: [passphrase(TEST_PASSPHRASE)] })).reading).toBe("opens");
    // CONTROL: the same unbind with no rotation never asks the census, and removes the slot.
    const plain = await unbindCustodySlot({ io, homes, treeKey: f.treeKey, slotId: bound.slotId });
    expect(plain.rotated).toBe(false);
    expect(plain.tree.slots).toHaveLength(1);
  });

  test("RED: a rotation that re-binds fewer slots than stay refuses by name before any byte moves", async () => {
    const f = await foundCustody({ io, homes, slots: [TEST_SLOT] });
    const second = await bindCustodySlot({ io, homes, treeKey: f.treeKey, spec: slotOf("second route") });
    await bindCustodySlot({ io, homes, treeKey: f.treeKey, spec: slotOf("third route") });
    const before = hashes(root);
    await expect(unbindCustodySlot({ io, homes, treeKey: f.treeKey, slotId: second.slotId, rotate: [TEST_SLOT] })).rejects.toThrow(/2 slot\(s\) stay/);
    await expect(unbindCustodySlot({ io, homes, treeKey: f.treeKey, slotId: "no-such-slot", rotate: [TEST_SLOT, slotOf("third route")] })).rejects.toThrow(/no slot/);
    expect(hashes(root)).toEqual(before);
  });
});

describe("rotateCustody", () => {
  test("a rotation moves the S key: the old passphrase reads no-slot-opens, the new route opens the same custody root", async () => {
    const f = await foundCustody({ io, homes, slots: [TEST_SLOT] });
    const child = custodyDerive(f.root, DEVICE_DELEGATION_DOMAIN);
    const r = await rotateCustody({ io, homes, oldTreeKey: f.treeKey, slots: [slotOf("rotated")] });
    expect(r.treeKey).not.toEqual(f.treeKey);

    expect((await unlockCustody({ io, homes, credentials: [passphrase(TEST_PASSPHRASE)] })).reading).toBe("no-slot-opens");
    const u = await unlockCustody({ io, homes, credentials: [passphrase("rotated")] });
    expect(u.reading).toBe("opens");
    if (u.reading !== "opens") throw new Error("unreachable");
    const opened = await openCustodyRootCarrier({ io, treeKey: u.treeKey, identityDir: homes.identity });
    if (opened.reading !== "opens") throw new Error(`custody root reads ${opened.reading}`);
    expect(custodyDerive(custodyRootFromBytes(opened.opened), DEVICE_DELEGATION_DOMAIN)).toEqual(child);
    // CONTROL: the old S key opens nothing now.
    expect((await openCustodyRootCarrier({ io, treeKey: f.treeKey, identityDir: homes.identity })).reading).not.toBe("opens");
  });
});

describe("custodyStatus", () => {
  test("opens nothing: names the slots and pin kinds, reads the sealed root `sealed` and an unconverted record `bare`", async () => {
    await foundCustody({ io, homes, slots: [TEST_SLOT] });
    await appendFaceEntry(io, homes.identity, { ordinal: 0, ask: "ab".repeat(32) });
    const anchors = handleRecordPathIn(homes.identity, "anchors-h0.json");
    mkdirSync(join(anchors, ".."), { recursive: true });
    writeFileSync(anchors, '{"a":1}', { mode: 0o600 });
    const before = hashes(root);
    const s = await custodyStatus({ io, homes });
    expect(hashes(root)).toEqual(before);
    expect(s.tree.reading).toBe("readable");
    if (s.tree.reading !== "readable") throw new Error("unreachable");
    expect(s.tree.slots.map((x) => x.pins)).toEqual([["passphrase"]]);
    const byRecord = new Map(s.entries.map((r) => [r.record, r]));
    expect(byRecord.get("gate-root")?.reading).toBe("sealed");
    expect(byRecord.get("anchors")?.reading).toBe("bare");
    expect(byRecord.get("anchors")?.custody).toBe("face-hot");
  });
  test("RED: one reading of one file: a floor record names the law it rests bare under, a bare hot record reads as a fault, and a private file no record names reads outside", async () => {
    await foundCustody({ io, homes, slots: [TEST_SLOT] });
    writeFileSync(join(homes.identity, ".vessel-key.json"), "{}", { mode: 0o600 });
    await appendFaceEntry(io, homes.identity, { ordinal: 0, ask: "ab".repeat(32) });
    const anchors = handleRecordPathIn(homes.identity, "anchors-h0.json");
    mkdirSync(join(anchors, ".."), { recursive: true });
    writeFileSync(anchors, '{"a":1}', { mode: 0o600 });
    writeFileSync(join(homes.identity, "side-key.json"), "{}", { mode: 0o600 });
    const s = await custodyStatus({ io, homes });
    const byRecord = new Map(s.entries.map((r) => [r.record, r]));
    expect(byRecord.get("vessel-key")).toMatchObject({ reading: "bare", custody: "floor", fault: false });
    expect(byRecord.get("vessel-key")?.bare).toMatch(/floor/);
    expect(byRecord.get("s-slots")).toMatchObject({ reading: "bare", fault: false });
    expect(byRecord.get("gate-root")).toMatchObject({ reading: "sealed", bare: null, fault: false });
    expect(byRecord.get("anchors")).toMatchObject({ reading: "bare", bare: null, fault: true });
    expect(s.outside.map((o) => [o.home, o.file, o.why])).toEqual([["identity", "side-key.json", "owner-only"]]);
    expect(new Set(s.entries.map((r) => `${r.home}/${r.file}`)).size).toBe(s.entries.length);
  });
  test("RED: a file spelled like a plain record answers to that record's law: plain bytes read clean, and a seal no rotation re-seals reads as a fault", async () => {
    const f = await foundCustody({ io, homes, slots: [TEST_SLOT] });
    const key = new TextEncoder().encode("a private key a hand dropped here");
    mkdirSync(join(homes.seal, "nexus", "carriage-consent"), { recursive: true });
    writeFileSync(join(homes.seal, "nexus", "carriage-consent", "plain.json"), "{}");                       // CONTROL: plain bytes at a plain record
    await writeSealedCarrier({ io, treeKey: f.treeKey, treePath: sSlotsPath(homes.identity), carrier: { name: "seal/x", path: join(homes.seal, "nexus", "carriage-consent", "sealed.json") }, plaintext: key });
    const s = await custodyStatus({ io, homes });
    const at = (file: string) => s.entries.find((r) => r.file === file);
    expect(at("nexus/carriage-consent/plain.json")).toMatchObject({ record: "carriage-consent", reading: "bare", fault: false });
    expect(at("nexus/carriage-consent/sealed.json")).toMatchObject({ record: "carriage-consent", reading: "sealed", fault: true });
    expect(s.outside).toEqual([]);
  });
  test("RED: a hive's file reads under custody class \"hive\" with no fault", async () => {
    await foundCustody({ io, homes, slots: [TEST_SLOT] });
    const hive = join(homes.storage, "hives", "ab".repeat(16));
    mkdirSync(hive, { recursive: true });
    writeFileSync(join(hive, "archive"), new Uint8Array([1, 2, 3, 4]), { mode: 0o600 });
    const s = await custodyStatus({ io, homes });
    expect(s.entries.find((r) => r.file === `hives/${"ab".repeat(16)}/archive`)).toMatchObject({ record: "hive-files", custody: "hive", fault: false });
    expect(s.outside).toEqual([]);
  });
  test("RED: a hive's folder holds the files the table names: a stray reads outside, and a file that fails its own check reads a fault", async () => {
    await foundCustody({ io, homes, slots: [TEST_SLOT] });
    const id = "cd".repeat(16), hive = join(homes.storage, "hives", id);
    mkdirSync(join(hive, "pieces", "aa"), { recursive: true });
    mkdirSync(join(hive, "locks", "aa"), { recursive: true });
    const piece = new Uint8Array([7, 7, 7]);
    writeFileSync(join(hive, "lock"), JSON.stringify({ pid: 1, boot: "b", as: "hive" }) + "\n", { mode: 0o600 });
    writeFileSync(join(hive, "pieces", "aa", pieceName(piece)), piece, { mode: 0o600 });
    writeFileSync(join(hive, "pieces", "aa", "bb"), piece, { mode: 0o600 });
    writeFileSync(join(hive, "locks", "aa", "cc"), new Uint8Array([1]), { mode: 0o600 });
    writeFileSync(join(hive, "a-key-a-hand-dropped"), new Uint8Array([9]), { mode: 0o600 });
    const s = await custodyStatus({ io, homes });
    const fault = (file: string) => s.entries.find((r) => r.file === `hives/${id}/${file}`)?.fault;
    // CONTROL: a held claim file (its holder's line) and a piece that hashes to its name read clean.
    expect([fault("lock"), fault(`pieces/aa/${pieceName(piece)}`)]).toEqual([false, false]);
    expect([fault("pieces/aa/bb"), fault("locks/aa/cc")], "a piece under another name, and a lock note that holds bytes").toEqual([true, true]);
    expect(s.outside.map((o) => o.file)).toEqual([`hives/${id}/a-key-a-hand-dropped`]);
  });
  test("RED: a floor record whose file stops inside the seal's magic reads torn and a fault, never bare — CONTROL: its cleartext reads bare", async () => {
    await foundCustody({ io, homes, slots: [TEST_SLOT] });
    const cut = S_SEAL_MAGIC.subarray(0, 8);
    writeFileSync(join(homes.identity, ".vessel-key.json"), cut, { mode: 0o600 });
    expect(Array.from(readFileSync(join(homes.identity, ".vessel-key.json")))).toEqual(Array.from(cut));
    const s = await custodyStatus({ io, homes });
    expect(s.entries.find((r) => r.record === "vessel-key")).toMatchObject({ reading: "torn", custody: "floor", fault: true });
    writeFileSync(join(homes.identity, ".vessel-key.json"), "{}", { mode: 0o600 });
    const control = await custodyStatus({ io, homes });
    expect(control.entries.find((r) => r.record === "vessel-key")).toMatchObject({ reading: "bare", custody: "floor", fault: false });
  });
  test("RED (sweep): a floor record under another house seal reads as a fault", async () => {
    await foundCustody({ io, homes, slots: [TEST_SLOT] });
    const file = join(homes.identity, ".vessel-key.json");
    writeFileSync(file, new TextEncoder().encode("lares-xy-seal\u0001"), { mode: 0o600 });
    expect((await custodyStatus({ io, homes })).entries.find((r) => r.record === "vessel-key")).toMatchObject({ reading: "unopenable", fault: true });
  });
  test("an unfounded home reads the tree absent", async () => {
    expect((await custodyStatus({ io, homes })).tree).toEqual({ reading: "absent" });
  });
});

describe("runInit seals custody from birth", () => {
  const GENESIS = join(import.meta.dirname, "..", "..", "..", "genesis");
  test("RED: no route refuses before the first byte — CONTROL: a route leaves s-slots.bin and a sealed custody root; a face record standing with no tree refuses", async () => {
    if (!existsSync(join(GENESIS, "seed.json"))) throw new Error("no built genesis — run `pnpm --filter @lararium/node build:genesis`");
    const r = mkdtempSync(join(tmpdir(), "lar-found-seals-"));
    try {
      const storage = join(r, "hearth", "vessel");
      const genesis = join(r, "genesis");
      cpSync(GENESIS, genesis, { recursive: true, filter: (s) => !s.endsWith("social-bootstrap.json") });
      mkdirSync(storage, { recursive: true });

      const noRoute = await withLarRoot(r, async () => {
        const before = hashes(larIdentityDir());
        let refused: unknown = null;
        try { await direct(runInit)({ storageDir: storage, genesisDir: genesis, custody: { slots: [] } }); }
        catch (e) { refused = e; }
        return { refused, same: JSON.stringify(hashes(larIdentityDir())) === JSON.stringify(before) && !existsSync(join(storage, "social-bootstrap.json")), idHome: larIdentityDir() };
      });
      expect(noRoute.refused).toBeInstanceOf(CustodyFoundingRefused);
      expect(noRoute.same).toBe(true);
      expect(existsSync(join(noRoute.idHome, "s-slots.bin"))).toBe(false);

      const idHome = await withLarRoot(r, async () => {
        await foundDirect({ storageDir: storage, genesisDir: genesis });
        return larIdentityDir();
      });
      expect(existsSync(join(idHome, "s-slots.bin"))).toBe(true);
      const sealed = readFileSync(join(idHome, "gate-root.bin"));
      expect(Array.from(sealed.subarray(0, S_SEAL_MAGIC.length))).toEqual(Array.from(S_SEAL_MAGIC));

      const live = await withLarRoot(r, async () => {
        const h = { identity: larIdentityDir(), storage, seal: larSealHome() };
        const c = new FsCustodyIo(h);
        const right = await unlockCustody({ io: c, homes: h, credentials: [passphrase(TEST_PASSPHRASE)] });
        const snapshot = hashes(r);
        const wrong = await unlockCustody({ io: c, homes: h, credentials: [passphrase("not the route")] });
        return { right: right.reading, wrong: wrong.reading, intact: JSON.stringify(hashes(r)) === JSON.stringify(snapshot) };
      });
      expect(live).toEqual({ right: "opens", wrong: "no-slot-opens", intact: true });

      // A tree already standing needs no new route: a re-seed with none runs and leaves the tree's bytes alone.
      const treeBefore = readFileSync(join(idHome, "s-slots.bin"));
      await withLarRoot(r, () => direct(runInit)({ storageDir: storage, genesisDir: genesis, force: true, custody: { slots: [] } }));
      expect(readFileSync(join(idHome, "s-slots.bin")).equals(treeBefore)).toBe(true);

      // A founding over cleartext identity output with no slot tree refuses and moves no byte.
      const old = mkdtempSync(join(tmpdir(), "lar-found-old-"));
      try {
        const oStorage = join(old, "hearth", "vessel");
        const oGenesis = join(old, "genesis");
        cpSync(genesis, oGenesis, { recursive: true });
        mkdirSync(oStorage, { recursive: true });
        const oldHome = await withLarRoot(old, async () => larIdentityDir());
        mkdirSync(oldHome, { recursive: true });
        const standing = join(oldHome, "faces", "ab".repeat(16), "anchors-h0.json");
        mkdirSync(dirname(standing), { recursive: true });
        writeFileSync(standing, '{"personaGroupId":"00"}', { mode: 0o600 });
        const before = hashes(oldHome);
        const err = await withLarRoot(old, async () => {
          try { await foundDirect({ storageDir: oStorage, genesisDir: oGenesis }); return null; } catch (e) { return e; }
        });
        expect(err).toBeInstanceOf(OccupiedStoreRefusal);
        expect(hashes(oldHome)).toEqual(before);   // the store's own adapter-id marker aside, no identity byte moved
      } finally { rmSync(old, { recursive: true, force: true }); }
    } finally { rmSync(r, { recursive: true, force: true }); }
  });
});
