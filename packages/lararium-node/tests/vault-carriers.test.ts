/**
 * vault-carriers.test — THE ONE CARRIER TABLE names every carrier at rest, by home, by class and by writer,
 * and the census reads the table rather than a second list.
 *
 * Eight custody classes: `floor` (outside the S key, the floor's own key material), `floor-plain` (plain bytes the
 * floor reads, or public by construction), `serving` (under SK), `hot` (S-sealed, opened at unlock), `cold`
 * (S-sealed, opened per act) `outbox` (under the outbox key the S key wraps in its own hot record), `face-hot` and `face-cold` (under a face key). Records span identity, storage, and seal; hosting rests in face directories under identity.
 */
import { describe, test, expect } from "vitest";
import { createHash } from "node:crypto";
import { chmodSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import {
  CUSTODY_CLASSES, carrierTable, carrierCensus, outsideTheTable, sSealedCarriers, rotateNodeKey, sSlotsPath,
  type CustodyHomes, type CustodyClass,
} from "../src/vault-carriers.js";
import { custodyRootCarrier } from "../src/custody-root.js";
import { bindSlot, openTreeKey, decodeSlotTree } from "@lararium/mesh/keyslot-door";
import {
  commitSlotTree,
  openSealedCarrier,
  writeSealedCarrier,
  CensusRefusal,
  TreeKeyRefusal,
  type SealedCarrier,
} from "@lararium/mesh/sealed-writer";
import { mintTreeKey, type TreeKey } from "@lararium/mesh/tree-key-door";
import { openOutboxParcel, readOutboxKey, restDigest, sealOutboxParcel } from "@lararium/mesh/sealed-store-rest";
import { ScratchCustodyIo, scratchHomes } from "./custody-io-fixture.js";
import { seatScratchCustody } from "./custody-seat-fixture.js";
import { openOutboxKey, outboxKeyFile } from "../src/outbox-key.js";
import { handleRecordPathIn } from "./face-paths.js";
import { readFckCarrier } from "@lararium/mesh/fck-envelope";
import { nativeKdf } from "@lararium/mesh/node";

const HOST = "0123456789abcdef0123456789abcdef";

/** A sown path's first segment names its home on disk: `identity`, `vessel` (storage) or `nexus` (seal). */
function homeOf(segment: string): keyof CustodyHomes {
  return segment === "identity" ? "identity" : segment === "vessel" ? "storage" : "seal";
}

function sow(homes: CustodyHomes, files: Record<string, string>): void {
  for (const [rel, body] of Object.entries(files)) {
    const [home, ...rest] = rel.split("/");
    const path = join(homes[homeOf(home!)], ...rest);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, body);
  }
}

function freshHomes(): { homes: CustodyHomes; root: string } {
  const root = mkdtempSync(join(tmpdir(), "lar-carriers-"));
  const homes = { identity: join(root, "identity"), storage: join(root, "vessel"), seal: join(root, "nexus") };
  return { homes, root };
}

/** Every file and its bytes under `root`, hashed — the reader's write-nothing witness. */
function treeHash(root: string): string {
  const h = createHash("sha256");
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir).sort()) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) { h.update(`d:${p}\n`); walk(p); }
      else h.update(`f:${p}:`).update(readFileSync(p)).update("\n");
    }
  };
  walk(root);
  return h.digest("hex");
}

const CUSTODY_ID = "cd".repeat(16);

/** A home holding one file per record the table names, spelled the way each writer spells it. */
const SOWN: Record<string, string> = {
  "identity/.vessel-key.json":           "{}",
  "identity/relay-gate-seed.hex": "ab".repeat(32) + "\n",
  "identity/.vessel-kel.json":           "{}",
  "identity/.vessel-rotating.json":    "{}",
  "identity/s-slots.bin":                      "slots",
  "identity/sk-slots.bin":                      "serving",
  "identity/gate-root.bin":                  "root",
  "identity/intent-relay-key.bin": "k".repeat(32),
  "identity/intent-relay-faces.json": '{"faces":[]}',
  "identity/secret-home.json": "x",
  [`identity/faces/${CUSTODY_ID}/outbox-key-h0.bin`]: "x",
  [`identity/faces/${CUSTODY_ID}/veil-archive-g${"a".repeat(64)}.bin`]: "x",
  [`identity/faces/${CUSTODY_ID}/veil-archive-g${"a".repeat(64)}.bin.prev`]: "x",
  [`identity/faces/${CUSTODY_ID}/veil-archive-g${"a".repeat(64)}.bin.mismatch-${"c".repeat(16)}`]: "x",
  [`identity/faces/${CUSTODY_ID}/veil-lift-g${"a".repeat(64)}.json`]: "x",
  [`identity/faces/${CUSTODY_ID}/face-atom-g${"a".repeat(64)}.bin`]: "x",
  [`identity/faces/${CUSTODY_ID}/face-anchor-g${"a".repeat(64)}.json`]: "x",
  [`identity/faces/${CUSTODY_ID}/face-atom-ask-${"b".repeat(64)}.bin`]: "x",
  [`identity/faces/${CUSTODY_ID}/promoted-g${"a".repeat(64)}.bin`]: "x",
  [`identity/faces/${CUSTODY_ID}/kapae-g${"a".repeat(64)}.bin`]: "x",
  [`identity/faces/${CUSTODY_ID}/face-owner.bin`]: "x",
  [`identity/faces/${CUSTODY_ID}/face-ward-key.bin`]: "x",
  [`identity/faces/${CUSTODY_ID}/fk-slots.bin`]: "tree",
  [`identity/faces/${CUSTODY_ID}/ward-slots.bin`]: "ward tree",
  "identity/face-index.json":                    "{}",
  [`identity/faces/${CUSTODY_ID}/.persona-group-root-h0.json`]: "{}",
  [`identity/faces/${CUSTODY_ID}/recovery-device-share-h0.bin`]:      "x",
  [`identity/faces/${CUSTODY_ID}/face-proof-key-h0-${"ab".repeat(16)}.bin`]: "x",
  [`identity/faces/${CUSTODY_ID}/seat-key-h0-${"9e".repeat(16)}.bin`]:       "x",
  [`identity/faces/${CUSTODY_ID}/cadence-key-h0-${"7c".repeat(16)}.bin`]: "x",
  [`identity/faces/${CUSTODY_ID}/.restore-pending-h0.json`]: "x",
  [`identity/faces/${CUSTODY_ID}/vessel-face-key-h0-${"cd".repeat(16)}.bin`]: "x",
  [`identity/faces/${CUSTODY_ID}/face-address-secret-g${"5e".repeat(32)}.bin`]: "x",
  [`identity/faces/${CUSTODY_ID}/fleet-join-pending-g${"6e".repeat(32)}.json`]: "{}",
  [`identity/faces/${CUSTODY_ID}/face-join-record-g${"6f".repeat(32)}.json`]: "{}",
  [`identity/faces/${CUSTODY_ID}/vessel-face-tag-g${"7a".repeat(32)}.bin`]: "x",
  [`identity/faces/${CUSTODY_ID}/vessel-face-tag-ask-${"7b".repeat(32)}.bin`]: "x",
  "identity/switch-acts.json":                 "[]",
  "identity/mailbox.json":                     "{}",
  "identity/hand-records.json":               "{}",
  "identity/.persona-enroll-pending.json":      "{}",
  "identity/.persona-grant-pending.json":       "{}",
  "identity/.persona-admissions.json":          "{}",
  [`identity/faces/${CUSTODY_ID}/anchors-h0.json`]:                   "{}",
  [`identity/faces/${CUSTODY_ID}/.persona-roster-h0.json`]: "{}",
  [`identity/faces/${CUSTODY_ID}/.persona-petnames-h0.json`]: "{}",
  [`identity/faces/${CUSTODY_ID}/.persona-declarations-h0.json`]: "{}",
  [`identity/faces/${CUSTODY_ID}/.persona-public-handles-h0.json`]: "{}",
  [`identity/faces/${CUSTODY_ID}/.handle-book-h0.json`]: "{}",
  [`identity/faces/${CUSTODY_ID}/recovery-contact-set-h0.json`]:              "{}",
  [`identity/faces/${CUSTODY_ID}/face-provisional-h0.json`]:          "{}",
  [`identity/faces/${CUSTODY_ID}/hosting-h0/${HOST}/state.json`]:        "{}",
  [`identity/faces/${CUSTODY_ID}/hosting-h0/${HOST}/spent-bafyepoch`]:   "n a b\n",
  [`identity/faces/${CUSTODY_ID}/hosting-h0/${HOST}/carry/guest/record.json`]: "{}",
  [`identity/faces/${CUSTODY_ID}/hosting-h0/${HOST}/carry/guest/blobs/abc`]:   "sealed",
  [`identity/faces/${CUSTODY_ID}/walk-h0-${HOST}.json`]: "{}",
  [`identity/faces/${CUSTODY_ID}/gate-memory-h0-${"ef".repeat(32)}.bin`]: "x",
  "vessel/sealed/lockbox/aa.bb-cc":             "x",
  "vessel/sealed/own/notes":                    "x",
  "vessel/sealed/outbox/aa.bb":                 "x",
  [`vessel/sealed/keyhive-chunks/${"ab".repeat(8)}/${"cd".repeat(16)}`]: "x",
  "nexus/founding-roster.mem":                  "charter",
  "nexus/carried/AID1/founding-roster.mem":     "charter",
  "nexus/nexus/carriage-consent/AID1.json":     "{}",
  "nexus/nexus/carriage-admit/AID1.json":       "{}",
  "nexus/nexus/key-line/AID1.json":             "[]",
  "nexus/transition-pending.json":              "{}",
  "nexus/transitions.json":                     "[]",
  [`identity/faces/${CUSTODY_ID}/cofound-h0-${"5a".repeat(32)}.json`]: "{}",
};

/** The ruled class of every record (refound K7, K12, K15 and the custody plan's hot and cold lists). */
const RULED: Record<string, CustodyClass> = {
  "vessel-key": "floor", "relay-gate-seed": "floor", "vessel-kel": "floor", "vessel-rotating": "floor", "s-slots": "floor", "sk-slots": "floor",
  "charter": "floor-plain", "carried-charter": "floor-plain",
  "carriage-consent": "floor-plain", "carriage-admit": "floor-plain", "nexus-key-line": "floor-plain",
  // The sealed store's rests hold no secret in the clear, and a blind carrier may hold every one (sealed-store#/the-store).
  "sealed-rest": "floor-plain", "sealed-own": "floor-plain", "sealed-chunk": "floor-plain",
  // The outbox's parcels rest under the outbox key, which its face key seals in a face-hot record.
  "sealed-outbox": "outbox", "outbox-key": "face-hot",
  "gate-root": "hot", "veil-archive": "face-hot", "veil-archive-prev": "face-hot", "veil-archive-aside": "face-hot", "veil-lift": "face-hot", "face-anchor": "face-hot", "face-atom": "face-hot", "face-atom-ask": "face-hot", "promoted": "face-hot", "kapae-local": "face-hot", "face-owner": "face-hot", "face-ward-key": "face-hot",
  "fk-slots": "floor", "face-index": "floor-plain",
  // A session switch's acts name two faces together, so they rest sealed on this vessel and in no document.
  "switch-acts": "hot", "mailbox": "hot", "hand-store-records": "hot", "enroll-pending": "hot", "grant-pending": "hot", "recovery-contact-set": "face-hot", "admissions": "hot", "anchors": "face-hot",
  "persona-roster": "face-hot", "persona-petnames": "face-hot", "persona-declarations": "face-hot",
  "public-handles": "face-hot", "handle-book": "face-hot",
  "hosting-state": "face-hot", "hosting-spent": "face-hot", "hosting-carry": "face-hot", "walk": "face-hot", "gate-memory": "face-hot",
  "transition-pending": "floor-plain", "transitions": "floor-plain",
  // The face root seed rests under the face's WARD key, which stays sealed while custody stands unlocked (seat-harness#/the-ward).
  "persona-root": "ward-cold", "ward-slots": "floor", "device-share": "face-cold",
  // The face proof's two records, as its library rules them (`FACE_PROOF_CUSTODY_RECORDS`, mesh `face-authority`).
  "vessel-face-key": "face-hot", "face-proof-key": "face-cold", "face-provisional": "face-hot",
  // The fleet-join door's three records: a face's address secret, a join half done, and the joined face's record.
  "face-address-secret": "face-hot", "fleet-join-pending": "face-hot", "face-join-record": "face-hot",
  // A face's random tag secret, under its group and while its founding's ask names it.
  "vessel-face-tag": "face-hot", "vessel-face-tag-ask": "face-hot",
  // A seat's own key: it opens for one signature (kahu#/seed-and-nexus).
  "seat-key": "face-cold",
  // A hearth's own cadence key and its next key: they open for one act (kahu#/contract, engine cadence ruling).
  "cadence-key": "face-cold",
  "intent-relay-key": "cold", "intent-relay-faces": "hot",
  // The vessel's secret home's address: opened at unlock, the home's rest maps by it (placement over patterns).
  "secret-home": "hot",
  // One joint founding's record: public material and the judged image, read at each joint signature.
  "cofound": "face-hot",
  // A restore's own commit record: one act writes it, one act removes it (custody#/the-restore).
  "restore-pending": "face-cold",
};

describe("the carrier table", () => {
  test("RED — the cold next key rests on the card alone, so no record names a next-key seed and a file spelled like one answers to no record", () => {
    const { homes, root } = freshHomes();
    try {
      sow(homes, { "identity/.vessel-next.json": "{}", "identity/.vessel-kel.json": "{}" });
      expect(carrierTable().map((r) => r.record)).not.toContain("vessel-next");
      const census = carrierCensus(homes);
      expect(census.filter((e) => e.file.startsWith(".vessel-next"))).toEqual([]);
      expect(census.filter((e) => e.file === ".vessel-kel.json").map((e) => e.record)).toEqual(["vessel-kel"]);   // control
    } finally { rmSync(root, { recursive: true, force: true }); }
  });

  test("every record reads its ruled class, and the table names no record the ruling does not", () => {
    const table = carrierTable();
    expect(Object.fromEntries(table.map((r) => [r.record, r.custody]))).toEqual(RULED);
    for (const name of ["transition-pending", "transitions"])
      expect(table.find((r) => r.record === name)).toMatchObject({ target: { classes: ["F"] }, custody: "floor-plain", keyClass: null });
    expect(table.filter((r) => r.custody === "cold").map((r) => r.record)).toEqual(["intent-relay-key"]);
    expect(new Set(table.map((r) => r.record)).size).toBe(table.length);
    for (const r of table) {
      expect(CUSTODY_CLASSES).toContain(r.custody);
      expect(r.writer.length).toBeGreaterThan(0);
    }
  });

  test("records span the three homes: hosting, carry and walk under identity faces; charters, consents and admits under seal", () => {
    const { homes, root } = freshHomes();
    try {
      sow(homes, SOWN);
      const census = carrierCensus(homes);
      const at = (home: string, file: string) => census.find((e) => e.home === home && e.file === file);
      expect(at("identity", `faces/${CUSTODY_ID}/hosting-h0/${HOST}/state.json`)?.record).toBe("hosting-state");
      expect(at("identity", `faces/${CUSTODY_ID}/hosting-h0/${HOST}/spent-bafyepoch`)?.record).toBe("hosting-spent");
      expect(at("identity", `faces/${CUSTODY_ID}/hosting-h0/${HOST}/carry/guest/record.json`)?.record).toBe("hosting-carry");
      expect(at("identity", `faces/${CUSTODY_ID}/hosting-h0/${HOST}/carry/guest/blobs/abc`)?.record).toBe("hosting-carry");
      expect(at("identity", `faces/${CUSTODY_ID}/walk-h0-${HOST}.json`)).toMatchObject({ record: "walk", custody: "face-hot", face: 0 });
      expect(at("identity", `faces/${CUSTODY_ID}/gate-memory-h0-${"ef".repeat(32)}.bin`)).toMatchObject({ record: "gate-memory", custody: "face-hot", face: 0 });
      expect(at("identity", `faces/${CUSTODY_ID}/outbox-key-h0.bin`)).toMatchObject({ record: "outbox-key", custody: "face-hot", face: 0 });
      expect(at("seal", "founding-roster.mem")?.record).toBe("charter");
      expect(at("seal", "carried/AID1/founding-roster.mem")?.record).toBe("carried-charter");
      expect(at("seal", "nexus/carriage-consent/AID1.json")?.record).toBe("carriage-consent");
      expect(at("seal", "nexus/carriage-admit/AID1.json")?.record).toBe("carriage-admit");
      expect(at("seal", "nexus/key-line/AID1.json")?.record).toBe("nexus-key-line");
      expect(at("seal", "transition-pending.json")).toMatchObject({ record: "transition-pending", custody: "floor-plain" });
      expect(at("seal", "transitions.json")).toMatchObject({ record: "transitions", custody: "floor-plain" });
      expect(at("identity", `faces/${CUSTODY_ID}/cofound-h0-${"5a".repeat(32)}.json`)).toMatchObject({ record: "cofound", custody: "face-hot", face: 0 });
      expect(at("identity", `faces/${CUSTODY_ID}/cadence-key-h0-${"7c".repeat(16)}.bin`)).toMatchObject({ record: "cadence-key", custody: "face-cold", face: 0, keyClass: "device-minted" });
      expect(at("identity", `faces/${CUSTODY_ID}/veil-archive-g${"a".repeat(64)}.bin`)).toMatchObject({ record: "veil-archive", face: `group:${"a".repeat(64)}`, bare: null });
      expect(at("identity", `faces/${CUSTODY_ID}/veil-archive-g${"a".repeat(64)}.bin.prev`)).toMatchObject({ record: "veil-archive-prev", face: `group:${"a".repeat(64)}`, custody: "face-hot", bare: null });
      expect(at("identity", `faces/${CUSTODY_ID}/veil-archive-g${"a".repeat(64)}.bin.mismatch-${"c".repeat(16)}`)).toMatchObject({ record: "veil-archive-aside", face: `group:${"a".repeat(64)}`, custody: "face-hot", bare: null });
      expect(at("identity", `faces/${CUSTODY_ID}/veil-lift-g${"a".repeat(64)}.json`)).toMatchObject({ record: "veil-lift", face: `group:${"a".repeat(64)}`, custody: "face-hot", bare: null });
      expect(at("identity", `faces/${CUSTODY_ID}/face-atom-g${"a".repeat(64)}.bin`)).toMatchObject({ record: "face-atom", face: `group:${"a".repeat(64)}`, bare: null });
      expect(at("identity", `faces/${CUSTODY_ID}/face-atom-ask-${"b".repeat(64)}.bin`)).toMatchObject({ record: "face-atom-ask", face: `custodyId:${CUSTODY_ID}`, bare: null });
      expect(at("storage", "sealed/lockbox/aa.bb-cc")?.record).toBe("sealed-rest");
      expect(at("storage", "sealed/own/notes")?.record).toBe("sealed-own");
      expect(at("storage", "sealed/outbox/aa.bb")?.record).toBe("sealed-outbox");
      // A rest record's names derive from their bytes, and the record carries the check; the notes' names do not.
      expect(at("storage", "sealed/lockbox/aa.bb-cc")?.holds).not.toBeNull();
      expect(at("storage", "sealed/outbox/aa.bb")?.holds).not.toBeNull();
      expect(at("storage", "sealed/own/notes")?.holds).toBeNull();
      expect(at("storage", `sealed/keyhive-chunks/${"ab".repeat(8)}/${"cd".repeat(16)}`)?.record).toBe("sealed-chunk");
      expect(at("identity", `faces/${CUSTODY_ID}/anchors-h0.json`)).toMatchObject({ record: "anchors", face: 0 });
      expect(census.every((entry) => entry.face === "vessel" || typeof entry.face === "number" || entry.face.startsWith("group:") || entry.face.startsWith("custodyId:"))).toBe(true);
      // Every sown file lands on exactly one record, and every record stands in the sowing.
      expect(census.length).toBe(Object.keys(SOWN).length);
      expect(new Set(census.map((e) => e.record))).toEqual(new Set(Object.keys(RULED)));
      for (const e of census) expect(e.custody).toBe(RULED[e.record]);
    } finally { rmSync(root, { recursive: true, force: true }); }
  });

  test("each sown file matches exactly ONE record — the table stays disjoint", () => {
    const table = carrierTable();
    for (const rel of Object.keys(SOWN)) {
      const [home, ...rest] = rel.split("/");
      const key = homeOf(home!);
      const path = rest.join("/");
      const hits = table.filter((r) => r.home === key && r.match.test(path));
      expect(hits.map((r) => r.record), path).toHaveLength(1);
    }
  });

  test("CONTROL: a file no record names stays out of the census, and the store's own chunks are never walked", () => {
    const { homes, root } = freshHomes();
    try {
      sow(homes, {
        "identity/notes.txt": "x",
        "vessel/3f/2a/snapshot/chunk": "automerge",
        "vessel/social-bootstrap.json": "{}",
        [`identity/faces/${CUSTODY_ID}/hosting-h0/not-a-digest/state.json`]: "{}",
        "vessel/sealed/no-such-kind/name": "x",
        "vessel/sealed/lockbox/.hidden": "x",
        "vessel/sealed/lockbox/-dash": "x",
        "vessel/sealed/lockbox/TMP-00aa": "x",
        "nexus/elsewhere/founding-roster.mem": "x",
      });
      expect(carrierCensus(homes)).toEqual([]);
    } finally { rmSync(root, { recursive: true, force: true }); }
  });

  test("CONTROL: absent homes census to nothing and fault nothing", () => {
    const { homes, root } = freshHomes();
    try { expect(carrierCensus(homes)).toEqual([]); } finally { rmSync(root, { recursive: true, force: true }); }
  });

  test("the census reads; it writes nothing in any home", () => {
    const { homes, root } = freshHomes();
    try {
      sow(homes, SOWN);
      const before = treeHash(root);
      carrierCensus(homes);
      sSealedCarriers(homes);
      expect(treeHash(root)).toBe(before);
    } finally { rmSync(root, { recursive: true, force: true }); }
  });

});

describe("the S key rotation reads its carriers from the table", { timeout: 30_000 }, () => {
  const right = { kind: "passphrase", passphrase: "the hearth remembers" } as const;
  const text = (v: string): Uint8Array => new TextEncoder().encode(v);
  const str = (b: Uint8Array): string => new TextDecoder().decode(b);

  /** A founded scratch vessel with two S-sealed identity carriers, written through the one writer. */
  async function founded(): Promise<{ io: ScratchCustodyIo; homes: CustodyHomes; treeKey: TreeKey; drop: () => void; sealed: SealedCarrier[] }> {
    const { homes, drop } = scratchHomes();
    const io = new ScratchCustodyIo(homes);
    const treeKey = mintTreeKey();
    const treePath = sSlotsPath(homes.identity);
    await commitSlotTree({ io, path: treePath, expected: null, treeKey, tree: await bindSlot(null, treeKey, { t: 1, pins: [right] }, nativeKdf), carriers: sSealedCarriers(homes) });
    const sealed: SealedCarrier[] = [
      custodyRootCarrier(homes.identity),
      { name: "identity/.persona-enroll-pending.json", path: join(homes.identity, ".persona-enroll-pending.json"), keyClass: "relation" },
    ];
    for (const c of sealed) await writeSealedCarrier({ io, treeKey, treePath, carrier: c, plaintext: text(`${c.name}-v1`) });
    sow(homes, { "nexus/transition-pending.json": "{}", "nexus/transitions.json": "[]" });
    return { io, homes, treeKey, drop, sealed };
  }

  test("every hot and cold carrier standing names its S-sealed carrier by home and file; plain records stay out", async () => {
    const v = await founded();
    try {
      sow(v.homes, { "identity/.vessel-key.json": "{}", "vessel/sealed/lockbox/aa.bb": "x" });
      const carriers = sSealedCarriers(v.homes);
      expect(carriers.map((c) => c.name).sort()).toEqual(v.sealed.map((c) => c.name).sort());
      expect(carriers.some((c) => c.name.includes("/hosting-h"))).toBe(false); // hosting belongs to a face key
      expect(carriers.find((c) => c.name === "identity/gate-root.bin")).toEqual(custodyRootCarrier(v.homes.identity));
      expect(carriers.some((c) => c.name.startsWith("seal/transition"))).toBe(false);
    } finally { v.drop(); }
  });

  test("CONTROL (P5-2): rotation re-seals S key carriers and preserves plain seal records", async () => {
    const v = await founded();
    try {
      const plainBefore = ["transition-pending.json", "transitions.json"].map((file) => readFileSync(join(v.homes.seal, file)));
      const newTreeKey = mintTreeKey();
      await rotateNodeKey({ io: v.io, homes: v.homes, oldTreeKey: v.treeKey, newTreeKey, slots: [{ t: 1, pins: [right] }] });
      const tree = decodeSlotTree(await v.io.read(sSlotsPath(v.homes.identity)));
      const o = tree.reading === "readable" ? await openTreeKey(tree.tree, [right], nativeKdf) : null;
      expect(o?.reading).toBe("opens");
      for (const c of v.sealed) {
        const r = await openSealedCarrier({ io: v.io, treeKey: (o as { treeKey: TreeKey }).treeKey, carrier: c });
        expect(r.reading === "opens" && str(r.plaintext), c.name).toBe(`${c.name}-v1`);
      }
      for (const [i, file] of ["transition-pending.json", "transitions.json"].entries())
        expect(readFileSync(join(v.homes.seal, file)).equals(plainBefore[i]!)).toBe(true);
    } finally { v.drop(); }
  });

  test("RED (the outbox): S key rotation leaves the face-sealed key and parcel byte-identical; the face still opens both", async () => {
    const v = await seatScratchCustody("carrier-outbox");
    try {
      const outboxKey = await openOutboxKey(0);
      const keyPath = handleRecordPathIn(v.homes.identity, outboxKeyFile(0));
      const keyBefore = readFileSync(keyPath);
      expect(readFckCarrier(keyBefore)).toBe("sealed");
      const parcel = sealOutboxParcel(outboxKey, "reader-one", text("a parcel"));
      const parcelPath = join(v.homes.storage, "sealed", "outbox", `${"ab".repeat(16)}.${restDigest(parcel)}`);
      mkdirSync(dirname(parcelPath), { recursive: true });
      writeFileSync(parcelPath, parcel);
      const names = sSealedCarriers(v.homes).map((c) => c.name);
      expect(names.some((n) => n.endsWith(`/${outboxKeyFile(0)}`))).toBe(false);
      expect(names.some((n) => n.includes("sealed/outbox"))).toBe(false);
      await rotateNodeKey({ io: v.io, homes: v.homes, oldTreeKey: v.treeKey, newTreeKey: mintTreeKey(), slots: [{ t: 1, pins: [right] }] });
      expect(readFileSync(keyPath).equals(keyBefore)).toBe(true);
      expect(Array.from(readFileSync(parcelPath))).toEqual(Array.from(parcel));
      expect(Array.from(await openOutboxKey(0))).toEqual(Array.from(outboxKey));
      expect(openOutboxParcel(readOutboxKey(await openOutboxKey(0))!, readFileSync(parcelPath))?.reader).toBe("reader-one");
    } finally { await v.drop(); }
  });

  test("RED (P5-2): a S-sealed file no record names refuses the rotation before any write, and every carrier still opens", async () => {
    const v = await founded();
    try {
      const stray: SealedCarrier = { name: "identity/stray.bin", path: join(v.homes.identity, "stray.bin") };
      await writeSealedCarrier({ io: v.io, treeKey: v.treeKey, treePath: sSlotsPath(v.homes.identity), carrier: stray, plaintext: text("x") });
      const before = treeHash(v.homes.identity);
      const err = await rotateNodeKey({ io: v.io, homes: v.homes, oldTreeKey: v.treeKey, newTreeKey: mintTreeKey(), slots: [{ t: 1, pins: [right] }] })
        .catch((e: unknown) => e);
      expect(err).toBeInstanceOf(CensusRefusal);
      expect((err as CensusRefusal).uncovered).toEqual([stray.path]);
      expect(treeHash(v.homes.identity)).toBe(before);
      for (const c of v.sealed) expect((await openSealedCarrier({ io: v.io, treeKey: v.treeKey, carrier: c })).reading).toBe("opens");
    } finally { v.drop(); }
  });

  test("RED (P5-1): a stranger S key rotates nothing", async () => {
    const v = await founded();
    try {
      await expect(rotateNodeKey({ io: v.io, homes: v.homes, oldTreeKey: mintTreeKey(), newTreeKey: mintTreeKey(), slots: [{ t: 1, pins: [right] }] }))
        .rejects.toBeInstanceOf(TreeKeyRefusal);
      for (const c of v.sealed) expect((await openSealedCarrier({ io: v.io, treeKey: v.treeKey, carrier: c })).reading).toBe("opens");
    } finally { v.drop(); }
  });
});

describe("a record that rests outside the vessel key names its law", () => {
  test("RED: every floor and floor-plain record states why it rests bare; CONTROL: no serving, hot, cold or outbox record states one", () => {
    for (const r of carrierTable()) {
      if (r.custody === "floor" || r.custody === "floor-plain") expect(typeof r.bare === "string" && r.bare.length > 20, r.record).toBe(true);
      else expect(r.bare, r.record).toBeNull();
    }
    const { homes, root } = freshHomes();
    try {
      sow(homes, SOWN);
      for (const e of carrierCensus(homes)) expect(e.bare === null, e.file).toBe(e.custody === "serving" || e.custody === "hot" || e.custody === "cold" || e.custody === "outbox" || e.custody === "face-hot" || e.custody === "face-cold" || e.custody === "ward-cold");
    } finally { rmSync(root, { recursive: true, force: true }); }
  });
});

describe("the census names every private file outside the table", () => {
  /** Sow one file per record, then set every sown file owner-only, the mode each real writer leaves. */
  function sownOwnerOnly(homes: CustodyHomes): void {
    sow(homes, SOWN);
    for (const e of carrierCensus(homes)) chmodSync(e.path, 0o600);
  }

  test("CONTROL: a home that holds one owner-only file per record, beside the document store's own chunks, names nothing", () => {
    const { homes, root } = freshHomes();
    try {
      sownOwnerOnly(homes);
      sow(homes, { "vessel/3f/2a/snapshot/chunk": "automerge", "vessel/social-bootstrap.json": "{}", "identity/notes.txt": "x" });
      expect(carrierCensus(homes).length).toBe(Object.keys(SOWN).length);
      expect(outsideTheTable(homes)).toEqual([]);
    } finally { rmSync(root, { recursive: true, force: true }); }
  });

  test("RED: an owner-only file no record names reads `owner-only`, in any home and at any depth", () => {
    const { homes, root } = freshHomes();
    try {
      sownOwnerOnly(homes);
      sow(homes, { "identity/side-key.json": "{}", "vessel/deep/er/secret.bin": "x", "nexus/elsewhere/key.json": "{}" });
      for (const rel of ["identity/side-key.json", "vessel/deep/er/secret.bin", "nexus/elsewhere/key.json"]) {
        const [home, ...rest] = rel.split("/");
        chmodSync(join(homes[homeOf(home!)], ...rest), 0o600);
      }
      expect(outsideTheTable(homes).map((o) => [o.home, o.file, o.why])).toEqual([
        ["identity", "side-key.json", "owner-only"],
        ["storage", "deep/er/secret.bin", "owner-only"],
        ["seal", "elsewhere/key.json", "owner-only"],
      ]);
    } finally { rmSync(root, { recursive: true, force: true }); }
  });

  test("RED: a file under the vessel key's seal that no record names reads `s-seal`, whatever its mode", async () => {
    const { homes, drop } = scratchHomes();
    try {
      const io = new ScratchCustodyIo(homes);
      const treeKey = mintTreeKey();
      const treePath = sSlotsPath(homes.identity);
      await commitSlotTree({ io, path: treePath, expected: null, treeKey, tree: await bindSlot(null, treeKey, { t: 1, pins: [{ kind: "passphrase", passphrase: "the hearth remembers" }] }, nativeKdf), carriers: sSealedCarriers(homes) });
      const stray: SealedCarrier = { name: "storage/stray.bin", path: join(homes.storage, "stray.bin") };
      await writeSealedCarrier({ io, treeKey, treePath, carrier: stray, plaintext: new TextEncoder().encode("x") });
      chmodSync(stray.path, 0o644);
      expect(outsideTheTable(homes).map((o) => [o.home, o.file, o.why])).toEqual([["storage", "stray.bin", "s-seal"]]);
    } finally { drop(); }
  });

  test("RED: a sidecar left standing reads `sidecar`: the sealed writer's two, and a rest's temporary file", () => {
    const { homes, root } = freshHomes();
    try {
      sownOwnerOnly(homes);
      sow(homes, { "identity/gate-root.bin.s-sealing": "x", [`identity/faces/${CUSTODY_ID}/hosting-h0/${HOST}/state.json.s-rotating`]: "x", "vessel/sealed/lockbox/TMP-00aa": "x" });
      expect(outsideTheTable(homes).map((o) => [o.home, o.file, o.why])).toEqual([
        ["identity", `faces/${CUSTODY_ID}/hosting-h0/${HOST}/state.json.s-rotating`, "sidecar"],
        ["identity", "gate-root.bin.s-sealing", "sidecar"],
        ["storage", "sealed/lockbox/TMP-00aa", "sidecar"],
      ]);
    } finally { rmSync(root, { recursive: true, force: true }); }
  });

  test("the reading writes nothing, and absent homes name nothing", () => {
    const { homes, root } = freshHomes();
    try {
      expect(outsideTheTable(homes)).toEqual([]);
      sownOwnerOnly(homes);
      const before = treeHash(root);
      outsideTheTable(homes);
      expect(treeHash(root)).toBe(before);
    } finally { rmSync(root, { recursive: true, force: true }); }
  });
});

describe("the ward's records (record 7, S2)", () => {
  const W_CUSTODY_ID = "5a".repeat(16);
  test("RED: the ward tree is a floor record that names why it rests outside every key, and the face root rests ward-cold; CONTROL: the other face-cold records stay face-cold", () => {
    const ward = carrierTable().find((r) => r.record === "ward-slots");
    expect(ward).toMatchObject({ home: "identity", custody: "floor", keyClass: null });
    expect(typeof ward!.bare === "string" && ward!.bare.length > 20).toBe(true);
    expect(ward!.match.test(`faces/${W_CUSTODY_ID}/ward-slots.bin`)).toBe(true);
    expect(carrierTable().find((r) => r.record === "persona-root")!.custody).toBe("ward-cold");
    expect((CUSTODY_CLASSES as readonly string[]).includes("ward-cold")).toBe(true);
    for (const record of ["face-proof-key", "seat-key", "cadence-key", "restore-pending", "device-share"]) expect(carrierTable().find((r) => r.record === record)!.custody, record).toBe("face-cold");
  });

  test("RED: the census faults an FCK-framed root where a warded one belongs; CONTROL: a ward-framed root reads sealed and faults nothing", async () => {
    const { custodyStatus } = await import("../src/custody-session.js");
    const { sealUnderFck } = await import("@lararium/mesh/fck");
    const { sealUnderWard } = await import("@lararium/mesh/ward-slots");
    const { mintTreeKey: mint } = await import("@lararium/mesh/tree-key-door");
    const seat = await seatScratchCustody("ward-census");
    try {
      const file = `faces/${W_CUSTODY_ID}/.persona-group-root-h0.json`;
      const path = join(seat.homes.identity, file);
      mkdirSync(dirname(path), { recursive: true });
      const carrier = { name: "identity/.persona-group-root-h0.json", path, kind: "persona-root", ref: "identity/.persona-group-root-h0.json", owner: W_CUSTODY_ID, store: "lares-vessel" };
      writeFileSync(path, sealUnderFck(mint(), carrier, new Uint8Array([1])));
      const fck = (await custodyStatus({ io: seat.io, homes: seat.homes })).entries.find((r) => r.file === file)!;
      expect(fck).toMatchObject({ record: "persona-root", custody: "ward-cold", fault: true });
      writeFileSync(path, sealUnderWard(mint(), carrier, new Uint8Array([1])));
      const warded = (await custodyStatus({ io: seat.io, homes: seat.homes })).entries.find((r) => r.file === file)!;
      expect(warded).toMatchObject({ record: "persona-root", reading: "sealed", fault: false });
    } finally { await seat.drop(); }
  });
});
