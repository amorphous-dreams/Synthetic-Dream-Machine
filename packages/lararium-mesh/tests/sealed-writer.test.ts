/**
 * sealed-writer.test — THE one writer of tree-key-sealed carriers: a write lands only over bytes the current tree key opens,
 * through a sidecar it reads back and compares before the rename, and a tree key rotation opens every carrier before it
 * writes a single temp.
 *
 * The scenario this answers (`project_sealed_archive_write_holes`): a stand under a mistyped passphrase exported an
 * empty keyhive and SEALED it over the real archive, so no cleartext test caught it. Here a wrong passphrase opens no
 * tree key, a tree key that did not seal the bytes replaces nothing, and every reading a writer meets stays named.
 */
import { describe, test, expect } from "vitest";
import {
  writeSealedCarrier, openSealedCarrier, commitSlotTree, rotateTreeKey, settleRotation, CustodyRefusal,
  SEALING_SUFFIX, ROTATING_SUFFIX, type CustodyIo, type SealedCarrier,
  TreeKeyRefusal, CensusRefusal,
} from "../src/sealed-writer.js";
import { bindSlot, openTreeKey, encodeSlotTree, decodeSlotTree, type SlotTree } from "../src/keyslot.js";
import { mintTreeKey, treeKeyEquals, type TreeKey } from "../src/tree-key.js";
import { nativeKdf } from "../src/node.js";

const text = (s: string): Uint8Array => new TextEncoder().encode(s);
const str = (b: Uint8Array): string => new TextDecoder().decode(b);
const right = { kind: "passphrase", passphrase: "the hearth remembers" } as const;
const wrong = { kind: "passphrase", passphrase: "the hearth remembered" } as const;

/** An in-memory store that records every mutating call. `failWhen` models a CRASH: the matching call faults, and
 *  every call after it faults too until the test revives the store, so no cleanup runs after the fault. */
class MemoryIo implements CustodyIo {
  readonly files = new Map<string, Uint8Array>();
  readonly log: string[] = [];
  failWhen: ((op: string, path: string) => boolean) | null = null;
  crashed = false;
  corruptWrites = false;

  revive(): void { this.failWhen = null; this.crashed = false; }
  private fault(op: string, path: string): void {
    if (this.crashed || this.failWhen?.(op, path)) { this.crashed = true; throw new Error(`injected ${op} fault at ${path}`); }
  }
  async read(path: string): Promise<Uint8Array | null> {
    this.fault("read", path);
    const b = this.files.get(path);
    return b === undefined ? null : Uint8Array.from(b);
  }
  async write(path: string, bytes: Uint8Array): Promise<void> {
    this.fault("write", path);
    this.log.push(`write ${path}`);
    const copy = Uint8Array.from(bytes);
    if (this.corruptWrites) copy[copy.length - 1]! ^= 0xff;
    this.files.set(path, copy);
  }
  async rename(from: string, to: string): Promise<void> {
    this.fault("rename", from);
    this.log.push(`rename ${from} -> ${to}`);
    const b = this.files.get(from);
    if (b === undefined) throw new Error(`no file at ${from}`);
    this.files.set(to, b);
    this.files.delete(from);
  }
  async remove(path: string): Promise<void> {
    this.fault("remove", path);
    this.log.push(`remove ${path}`);
    this.files.delete(path);
  }
  /** One holder at a time: every call queues behind the one before it. */
  private chain: Promise<unknown> = Promise.resolve();
  exclusive<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.chain.then(fn, fn);
    this.chain = run.catch(() => undefined);
    return run;
  }
  async list(): Promise<readonly string[]> { return [...this.files.keys()]; }
  snapshot(): Map<string, string> {
    return new Map([...this.files].map(([k, v]) => [k, Buffer.from(v).toString("hex")]));
  }
}

const TREE = "/id/s-slots.json";
const CARRIERS: SealedCarrier[] = [
  { name: "keyring", path: "/id/keyring.sealed" },
  { name: "walk", path: "/store/walk.sealed" },
  { name: "seat-key", path: "/id/seat-key.sealed" },
];

/** Found a scratch vessel: a passphrase slot over a fresh tree key, and every carrier written through the writer. */
async function found(): Promise<{ io: MemoryIo; treeKey: TreeKey; tree: SlotTree }> {
  const io = new MemoryIo();
  const treeKey = mintTreeKey();
  const tree = await bindSlot(null, treeKey, { t: 1, pins: [right] }, nativeKdf);
  await commitSlotTree({ io, path: TREE, expected: null, treeKey, tree, carriers: CARRIERS });
  for (const c of CARRIERS) await writeSealedCarrier({ io, treeKey, treePath: TREE, carrier: c, plaintext: text(`${c.name}-v1`) });
  io.log.length = 0;
  return { io, treeKey, tree };
}

async function openedTree(io: MemoryIo): Promise<SlotTree> {
  const r = decodeSlotTree(await io.read(TREE));
  if (r.reading !== "readable") throw new Error(`tree reads ${r.reading}`);
  return r.tree;
}

describe("write", () => {
  test("CONTROL: a founded carrier opens under its tree key, and a second write under that tree key replaces it", async () => {
    const { io, treeKey } = await found();
    const o = await openSealedCarrier({ io, treeKey, carrier: CARRIERS[0]! });
    expect(o.reading === "opens" && str(o.plaintext)).toBe("keyring-v1");
    await writeSealedCarrier({ io, treeKey, treePath: TREE, carrier: CARRIERS[0]!, plaintext: text("keyring-v2") });
    const o2 = await openSealedCarrier({ io, treeKey, carrier: CARRIERS[0]! });
    expect(o2.reading === "opens" && str(o2.plaintext)).toBe("keyring-v2");
    expect(io.log).toEqual([
      `write ${CARRIERS[0]!.path}${SEALING_SUFFIX}`,
      `rename ${CARRIERS[0]!.path}${SEALING_SUFFIX} -> ${CARRIERS[0]!.path}`,
    ]);
  });

  test("RED: a wrong passphrase opens no tree key, and a tree key that did not seal the carriers replaces none of them", async () => {
    const { io } = await found();
    const before = io.snapshot();
    expect((await openTreeKey(await openedTree(io), [wrong], nativeKdf)).reading).toBe("no-slot-opens");
    // The floor's confusion, made concrete: a vessel holding the wrong tree key tries to write its fresh state.
    const stray = mintTreeKey();
    for (const c of CARRIERS) {
      await expect(writeSealedCarrier({ io, treeKey: stray, treePath: TREE, carrier: c, plaintext: text("empty") }))
        .rejects.toMatchObject({ name: "TreeKeyRefusal", reading: "tree-key-mismatch" });
    }
    expect(io.snapshot()).toEqual(before);
    expect(io.log).toEqual([]);
  });

  test("RED: a carrier whose magic took a flipped byte reads unopenable and the write refuses", async () => {
    const { io, treeKey } = await found();
    const path = CARRIERS[1]!.path;
    const bytes = (await io.read(path))!;
    bytes[2]! ^= 0x20;
    io.files.set(path, bytes);
    const before = io.snapshot();
    await expect(writeSealedCarrier({ io, treeKey, treePath: TREE, carrier: CARRIERS[1]!, plaintext: text("x") }))
      .rejects.toMatchObject({ reading: "unopenable" });
    expect(io.snapshot()).toEqual(before);
  });

  test("a torn carrier and a bare one each refuse, named apart", async () => {
    const { io, treeKey } = await found();
    const cases: [Uint8Array, string, RegExp][] = [
      [(await io.read(CARRIERS[0]!.path))!.subarray(0, 20), "torn", /backup/],
      [text('{"signingKey":"00"}'), "bare", /cleartext/],
      [Uint8Array.from([0x4c, 0x41, 0x52, 0x4b, 9, 9, 9, 9, 9, 9, 9, 9]), "bare", /cleartext/],   // LARK-led bytes read bare
    ];
    for (const [bytes, reading, says] of cases) {
      io.files.set(CARRIERS[0]!.path, bytes);
      const err = await writeSealedCarrier({ io, treeKey, treePath: TREE, carrier: CARRIERS[0]!, plaintext: text("x") }).catch((e: unknown) => e);
      expect(err).toBeInstanceOf(CustodyRefusal);
      expect((err as CustodyRefusal).reading).toBe(reading);
      expect((err as Error).message).toMatch(says);
      expect(Buffer.from((await io.read(CARRIERS[0]!.path))!).equals(Buffer.from(bytes))).toBe(true);
    }
  });

  test("a sidecar that does not read back as written refuses, leaves the carrier standing and removes the sidecar", async () => {
    const { io, treeKey } = await found();
    const before = io.snapshot();
    io.corruptWrites = true;
    await expect(writeSealedCarrier({ io, treeKey, treePath: TREE, carrier: CARRIERS[0]!, plaintext: text("v2") }))
      .rejects.toThrow(/read back/);
    expect(io.snapshot()).toEqual(before);
  });
});

describe("the slot tree", () => {
  test("a tree commit refuses when the standing tree moved since the caller read it", async () => {
    const { io, treeKey, tree } = await found();
    const grown = await bindSlot(tree, treeKey, { t: 1, pins: [right] }, nativeKdf);
    await expect(commitSlotTree({ io, path: TREE, expected: text("not what stands"), treeKey, tree: grown, carriers: CARRIERS })).rejects.toThrow(/moved/);
    await commitSlotTree({ io, path: TREE, expected: await io.read(TREE), treeKey, tree: grown, carriers: CARRIERS });
    expect((await openedTree(io)).slots.length).toBe(2);
  });
});

describe("rotation", () => {
  test("RED: a rotation whose third carrier does not open under the old tree key writes no temp at all", async () => {
    const { io, treeKey } = await found();
    const third = CARRIERS[2]!.path;
    const b = (await io.read(third))!;
    b[b.length - 1]! ^= 0x01;                                  // the AEAD refuses it under the old tree key
    io.files.set(third, b);
    const before = io.snapshot();
    await expect(rotateTreeKey({ kdf: nativeKdf, io, treePath: TREE, carriers: CARRIERS, oldTreeKey: treeKey, newTreeKey: mintTreeKey(), slots: [{ t: 1, pins: [right] }] }))
      .rejects.toMatchObject({ reading: "key-fails" });
    expect(io.log).toEqual([]);
    expect(io.snapshot()).toEqual(before);
  });

  test("CONTROL: a rotation re-seals every carrier under the new tree key and binds the new tree; the old tree key opens nothing", async () => {
    const { io, treeKey } = await found();
    const newTreeKey = mintTreeKey();
    await rotateTreeKey({ kdf: nativeKdf, io, treePath: TREE, carriers: CARRIERS, oldTreeKey: treeKey, newTreeKey, slots: [{ t: 1, pins: [right] }] });
    const o = await openTreeKey(await openedTree(io), [right], nativeKdf);
    expect(o.reading === "opens" && treeKeyEquals(o.treeKey, newTreeKey)).toBe(true);
    for (const c of CARRIERS) {
      const n = await openSealedCarrier({ io, treeKey: newTreeKey, carrier: c });
      expect(n.reading === "opens" && str(n.plaintext)).toBe(`${c.name}-v1`);
      expect((await openSealedCarrier({ io, treeKey, carrier: c })).reading).toBe("key-fails");
    }
    expect([...io.files.keys()].filter((k) => k.endsWith(SEALING_SUFFIX) || k.endsWith(ROTATING_SUFFIX))).toEqual([]);
    // The tree commits LAST: its rotating sidecar marks every carrier sidecar written and read back.
    expect(io.log.at(-1)).toBe(`rename ${TREE}${ROTATING_SUFFIX} -> ${TREE}`);
  });

  test("a crash inside the commit phase settles forward: every carrier and the tree land under the new tree key", async () => {
    const { io, treeKey } = await found();
    const newTreeKey = mintTreeKey();
    io.failWhen = (op, path) => op === "rename" && path === `${CARRIERS[1]!.path}${ROTATING_SUFFIX}`;
    await expect(rotateTreeKey({ kdf: nativeKdf, io, treePath: TREE, carriers: CARRIERS, oldTreeKey: treeKey, newTreeKey, slots: [{ t: 1, pins: [right] }] })).rejects.toThrow(/injected/);
    io.revive();
    expect(await settleRotation({ io, treePath: TREE, carriers: CARRIERS })).toBe("completed");
    const o = await openTreeKey(await openedTree(io), [right], nativeKdf);
    expect(o.reading === "opens" && treeKeyEquals(o.treeKey, newTreeKey)).toBe(true);
    for (const c of CARRIERS) expect((await openSealedCarrier({ io, treeKey: newTreeKey, carrier: c })).reading).toBe("opens");
  });

  test("a crash before the tree's sidecar stands settles back: every sidecar goes and the old tree key still opens all", async () => {
    const { io, treeKey } = await found();
    const before = io.snapshot();
    io.failWhen = (op, path) => op === "write" && path === `${TREE}${ROTATING_SUFFIX}`;
    await expect(rotateTreeKey({ kdf: nativeKdf, io, treePath: TREE, carriers: CARRIERS, oldTreeKey: treeKey, newTreeKey: mintTreeKey(), slots: [{ t: 1, pins: [right] }] })).rejects.toThrow(/injected/);
    io.revive();
    expect(await settleRotation({ io, treePath: TREE, carriers: CARRIERS })).toBe("discarded");
    expect(io.snapshot()).toEqual(before);
    expect(await settleRotation({ io, treePath: TREE, carriers: CARRIERS })).toBe("clean");
  });

  test("a rotation refuses while an unsettled one stands", async () => {
    const { io, treeKey } = await found();
    io.files.set(`${TREE}${ROTATING_SUFFIX}`, encodeSlotTree(await bindSlot(null, mintTreeKey(), { t: 1, pins: [right] }, nativeKdf)));
    await expect(rotateTreeKey({ kdf: nativeKdf, io, treePath: TREE, carriers: CARRIERS, oldTreeKey: treeKey, newTreeKey: mintTreeKey(), slots: [{ t: 1, pins: [right] }] }))
      .rejects.toThrow(/settle/);
  });

  test("a rotation with no slot to bind refuses before it writes", async () => {
    const { io, treeKey } = await found();
    await expect(rotateTreeKey({ kdf: nativeKdf, io, treePath: TREE, carriers: CARRIERS, oldTreeKey: treeKey, newTreeKey: mintTreeKey(), slots: [] })).rejects.toThrow(/human route/);
    expect(io.log).toEqual([]);
  });
});

/** Every carrier standing in `io` opens under the tree key the standing tree yields to `right`, and reads `want`. */
async function everyCarrierOpens(io: MemoryIo, want: (c: SealedCarrier) => string): Promise<void> {
  const o = await openTreeKey(await openedTree(io), [right], nativeKdf);
  expect(o.reading).toBe("opens");
  if (o.reading !== "opens") return;
  for (const c of CARRIERS) {
    const r = await openSealedCarrier({ io, treeKey: o.treeKey, carrier: c });
    expect(r.reading === "opens" && str(r.plaintext), c.name).toBe(want(c));
  }
}

/** Let every queued microtask and a run of macrotasks pass: an unguarded rival finishes inside this window. */
async function yieldMany(n = 40): Promise<void> {
  for (let i = 0; i < n; i++) await new Promise<void>((r) => setImmediate(r));
}

describe("the tree key in hand proves against the STANDING tree before any byte moves", { timeout: 30_000 }, () => {
  test("RED (P5-1): a rotation under a stranger tree key refuses by name before any write, even over an empty carrier list", async () => {
    const { io } = await found();
    const before = io.snapshot();
    const err = await rotateTreeKey({
      kdf: nativeKdf, io, treePath: TREE, carriers: [], oldTreeKey: mintTreeKey(), newTreeKey: mintTreeKey(),
      slots: [{ t: 1, pins: [{ kind: "passphrase", passphrase: "attacker" }] }],
    }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(TreeKeyRefusal);
    expect((err as TreeKeyRefusal).reading).toBe("tree-key-mismatch");
    expect(io.snapshot()).toEqual(before);
    expect(io.log).toEqual([]);
    await everyCarrierOpens(io, (c) => `${c.name}-v1`);
  });

  test("RED (P5-1): a tree commit over a tree key the standing tree does not commit to refuses", async () => {
    const { io } = await found();
    const before = io.snapshot();
    const stranger = mintTreeKey();
    const foreign = await bindSlot(null, stranger, { t: 1, pins: [{ kind: "passphrase", passphrase: "attacker" }] }, nativeKdf);
    await expect(commitSlotTree({ io, path: TREE, expected: await io.read(TREE), treeKey: stranger, tree: foreign, carriers: CARRIERS }))
      .rejects.toMatchObject({ name: "TreeKeyRefusal", reading: "tree-key-mismatch" });
    expect(io.snapshot()).toEqual(before);
    await everyCarrierOpens(io, (c) => `${c.name}-v1`);
  });

  test("RED (P5-2): a rotation whose carrier list omits a sealed carrier refuses before any write, naming it", async () => {
    const { io, treeKey } = await found();
    const before = io.snapshot();
    const err = await rotateTreeKey({ kdf: nativeKdf, io, treePath: TREE, carriers: [CARRIERS[0]!], oldTreeKey: treeKey, newTreeKey: mintTreeKey(), slots: [{ t: 1, pins: [right] }] })
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(CensusRefusal);
    expect((err as CensusRefusal).uncovered).toEqual([CARRIERS[1]!.path, CARRIERS[2]!.path].sort());
    expect((err as Error).message).toContain(CARRIERS[1]!.path);
    expect(io.snapshot()).toEqual(before);
    expect(io.log).toEqual([]);
    await everyCarrierOpens(io, (c) => `${c.name}-v1`);
  });

  test("RED (P5-8): after a rotation, a holder of the retired tree key founds no absent carrier and replaces no standing one", async () => {
    const { io, treeKey } = await found();
    await rotateTreeKey({ kdf: nativeKdf, io, treePath: TREE, carriers: CARRIERS, oldTreeKey: treeKey, newTreeKey: mintTreeKey(), slots: [{ t: 1, pins: [right] }] });
    const before = io.snapshot();
    io.log.length = 0;
    const fresh: SealedCarrier = { name: "recovery-device-share-h1", path: "/id/recovery-device-share-h1.sealed" };
    for (const carrier of [fresh, CARRIERS[0]!]) {
      await expect(writeSealedCarrier({ io, treeKey, treePath: TREE, carrier, plaintext: text("stale") }))
        .rejects.toMatchObject({ name: "TreeKeyRefusal", reading: "tree-key-mismatch" });
    }
    expect(io.snapshot()).toEqual(before);
    expect(io.log).toEqual([]);
    await everyCarrierOpens(io, (c) => `${c.name}-v1`);
  });

  test("RED: with no slot tree standing, no carrier write lands — no tree key is the vessel's yet", async () => {
    const io = new MemoryIo();
    await expect(writeSealedCarrier({ io, treeKey: mintTreeKey(), treePath: TREE, carrier: CARRIERS[0]!, plaintext: text("x") }))
      .rejects.toMatchObject({ name: "TreeKeyRefusal", reading: "tree-absent" });
    io.files.set(TREE, text("{torn"));
    await expect(writeSealedCarrier({ io, treeKey: mintTreeKey(), treePath: TREE, carrier: CARRIERS[0]!, plaintext: text("x") }))
      .rejects.toMatchObject({ name: "TreeKeyRefusal", reading: "tree-unreadable" });
    expect([...io.files.keys()]).toEqual([TREE]);
  });

  test("RED (P5-3): a write under the old tree key racing a rotation never strands a carrier — one holder spans check to rename", async () => {
    const { io, treeKey } = await found();
    const newTreeKey = mintTreeKey();
    let rotation: Promise<unknown> | null = null;
    const rename = io.rename.bind(io);
    // The stale writer has checked and written its sidecar; a rotation starts before its rename lands.
    io.rename = async (from: string, to: string) => {
      if (rotation === null && from === `${CARRIERS[0]!.path}${SEALING_SUFFIX}`) {
        rotation = rotateTreeKey({ kdf: nativeKdf, io, treePath: TREE, carriers: CARRIERS, oldTreeKey: treeKey, newTreeKey, slots: [{ t: 1, pins: [right] }] })
          .catch((e: unknown) => e);
        await yieldMany();
      }
      return rename(from, to);
    };
    const stale = await writeSealedCarrier({ io, treeKey, treePath: TREE, carrier: CARRIERS[0]!, plaintext: text("keyring-v2") })
      .then(() => "landed", (e: unknown) => (e as Error).name);
    const rotated = await rotation;
    expect(rotated).not.toBeInstanceOf(Error);
    expect(stale).toBe("landed");
    const o = await openTreeKey(await openedTree(io), [right], nativeKdf);
    expect(o.reading === "opens" && treeKeyEquals(o.treeKey, newTreeKey)).toBe(true);
    await everyCarrierOpens(io, (c) => (c === CARRIERS[0] ? "keyring-v2" : `${c.name}-v1`));
  });

  test("CONTROL: the tree key the tree commits to writes, rotates and founds a fresh carrier", async () => {
    const { io, treeKey } = await found();
    const fresh: SealedCarrier = { name: "recovery-device-share-h1", path: "/id/recovery-device-share-h1.sealed" };
    await writeSealedCarrier({ io, treeKey, treePath: TREE, carrier: fresh, plaintext: text("share") });
    const newTreeKey = mintTreeKey();
    await rotateTreeKey({ kdf: nativeKdf, io, treePath: TREE, carriers: [...CARRIERS, fresh], oldTreeKey: treeKey, newTreeKey, slots: [{ t: 1, pins: [right] }] });
    const r = await openSealedCarrier({ io, treeKey: newTreeKey, carrier: fresh });
    expect(r.reading === "opens" && str(r.plaintext)).toBe("share");
    await writeSealedCarrier({ io, treeKey: newTreeKey, treePath: TREE, carrier: CARRIERS[0]!, plaintext: text("keyring-v3") });
    await everyCarrierOpens(io, (c) => (c === CARRIERS[0] ? "keyring-v3" : `${c.name}-v1`));
  });
});
