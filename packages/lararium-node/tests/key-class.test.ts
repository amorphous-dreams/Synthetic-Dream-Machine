/**
 * key-class.test — EVERY KEY NAMES ITS CLASS in the one custody reading (`custodyStatus`, printed by `vault status`).
 *
 * The vocabulary stands closed in mesh (`device-minted` · `seed` · `cloud-synced` · `relation`). The custody status
 * reads each standing file ONCE and carries three facts on that one line, and none answers for another:
 *   `keyClass` — what kind of secret the file holds, off its record of the carrier table;
 *   `custody`  — which custody key holds it (`floor` · `floor-plain` · `hot` · `cold`), off the same record;
 *   `reading`  — what the bytes standing there read as.
 * Three records read `seed` and their face records rest `face-cold`; a sweep keyed on the class alone could not tell a sealed root
 * from a bare one, so the reading rides beside the class and a sealed record that reads anything but `sealed`
 * reads as a fault.
 */
import { describe, test, expect } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { isKeyClass } from "@lararium/mesh/key-class";
import { carrierTable, type CustodyHomes } from "../src/vault-carriers.js";
import { FsCustodyIo } from "../src/custody-io.js";
import { custodyStatus, foundCustody, type CustodyStatusEntry } from "../src/custody-session.js";

function scratch(): { homes: CustodyHomes; drop: () => void } {
  const base = mkdtempSync(join(tmpdir(), "lar-key-class-"));
  const homes = { identity: join(base, "identity"), storage: join(base, "storage"), seal: join(base, "seal") };
  mkdirSync(homes.identity, { recursive: true });
  return { homes, drop: () => rmSync(base, { recursive: true, force: true }) };
}

async function recordsOf(homes: CustodyHomes, files: Record<string, string | Uint8Array>): Promise<Map<string, CustodyStatusEntry>> {
  for (const [name, body] of Object.entries(files)) { mkdirSync(dirname(join(homes.identity, name)), { recursive: true }); writeFileSync(join(homes.identity, name), body); }
  const status = await custodyStatus({ io: new FsCustodyIo(homes), homes });
  return new Map(status.entries.map((r) => [r.name, r]));
}

describe("custody ⊥ secret-kind — one reading names both axes", () => {
  const SOWN = {
    ".vessel-key.json": "{}", [`faces/${"ab".repeat(16)}/veil-archive-g${"a".repeat(64)}.bin`]: "x",
    [`faces/${"ab".repeat(16)}/.persona-group-root-h0.json`]: "{}", [`faces/${"ab".repeat(16)}/recovery-device-share-h0.bin`]: "x",
    [`faces/${"ab".repeat(16)}/ward-slots.bin`]: "x",
  };

  test("each key names its class and its custody off the one carrier table", async () => {
    const v = scratch();
    try {
      const records = await recordsOf(v.homes, SOWN);
      expect(Object.fromEntries([...records].map(([name, r]) => [name, `${r.keyClass ?? "-"} ${r.custody}`]))).toEqual({
        "vessel-key": "device-minted floor", [`veil-archive-g${"a".repeat(64)}`]: "device-minted face-hot",
        "persona-root-h0": "seed ward-cold", "recovery-device-share-h0": "seed face-cold", "ward-slots": "- floor",
      });
      for (const r of records.values()) expect(r.keyClass === null || isKeyClass(r.keyClass), r.name).toBe(true);
      expect([...records.values()].some((r) => r.keyClass === "cloud-synced")).toBe(false);
    } finally { v.drop(); }
  });

  test("RED: three seeds share a class and a custody, and the READING tells a sealed one from a bare one", async () => {
    const v = scratch();
    try {
      const io = new FsCustodyIo(v.homes);
      await foundCustody({ io, homes: v.homes, slots: [{ t: 1, pins: [{ kind: "passphrase", passphrase: "census-test-route" }] }] });
      const records = await recordsOf(v.homes, { [`faces/${"ab".repeat(16)}/.persona-group-root-h0.json`]: "{}", [`faces/${"ab".repeat(16)}/recovery-device-share-h0.bin`]: "x" });
      expect(records.get("gate-root")).toMatchObject({ keyClass: "device-minted", custody: "hot", reading: "sealed", fault: false });
      expect(records.get("persona-root-h0")).toMatchObject({ keyClass: "seed", custody: "ward-cold", reading: "bare", fault: true });
      expect(records.get("recovery-device-share-h0")).toMatchObject({ keyClass: "seed", custody: "face-cold", reading: "bare", fault: true });
      // CONTROL: the floor's own key reads bare by law, and no fault.
      const floor = await recordsOf(v.homes, { ".vessel-key.json": "{}" });
      expect(floor.get("vessel-key")).toMatchObject({ custody: "floor", reading: "bare", fault: false });
    } finally { v.drop(); }
  });

  test("an FCK frame that stands DAMAGED reads `torn` and a fault, never bare by law", async () => {
    const v = scratch();
    try {
      const records = await recordsOf(v.homes, {
        [`faces/${"ab".repeat(16)}/recovery-device-share-h0.bin`]: Buffer.concat([Buffer.from("lares-fck-seal"), Buffer.from([1, 2, 3])]),
        [`faces/${"ab".repeat(16)}/recovery-device-share-h1.bin`]: "x",
      });
      expect(records.get("recovery-device-share-h0")).toMatchObject({ reading: "torn", fault: true, bare: null });
      expect(records.get("recovery-device-share-h1")).toMatchObject({ reading: "bare", fault: true, bare: null });
    } finally { v.drop(); }
  });

  test("CONTROL: a GAP in the handle numbering throws nothing and drops nobody", async () => {
    const v = scratch();
    try {
      const records = await recordsOf(v.homes, { [`faces/${"ab".repeat(16)}/recovery-device-share-h0.bin`]: "x", [`faces/${"ab".repeat(16)}/recovery-device-share-h3.bin`]: "x", [`faces/${"ab".repeat(16)}/.persona-group-root-h3.json`]: "{}" });
      expect([...records.keys()].sort()).toEqual(["persona-root-h3", "recovery-device-share-h0", "recovery-device-share-h3"]);
    } finally { v.drop(); }
  });
});

const RELATION_RECORDS = ["admissions", "enroll-pending", "face-address-secret", "face-join-record", "fleet-join-pending", "grant-pending"];

describe("the relation class — a secret only the other party re-issues", () => {
  // The persona admit's three records, and the fleet-join door's three: the face's address secret and the grants the
  // root re-issues, and a join's seal secret its answer alone consumes.
  test("the six relation records read `relation` and hot", async () => {
    const v = scratch();
    try {
      const records = await recordsOf(v.homes, {
        ".persona-enroll-pending.json": "{}", ".persona-grant-pending.json": "{}", ".persona-admissions.json": "{}",
        [`faces/${"ab".repeat(16)}/face-address-secret-g${"5e".repeat(32)}.bin`]: "x", [`faces/${"ab".repeat(16)}/fleet-join-pending-g${"6e".repeat(32)}.json`]: "{}", [`faces/${"ab".repeat(16)}/face-join-record-g${"6f".repeat(32)}.json`]: "{}",
      });
      // A record the table names by a digest reads under its name with that digest.
      expect([...records.values()].map((r) => r.record).sort()).toEqual(RELATION_RECORDS);
      for (const r of records.values()) expect(r, r.name).toMatchObject({ keyClass: "relation", custody: ["face-address-secret", "face-join-record", "fleet-join-pending"].includes(r.record) ? "face-hot" : "hot" });
    } finally { v.drop(); }
  });

  test("CONTROL: a non-relation face-hot record (the handle-book) names no key class", async () => {
    const v = scratch();
    try {
      expect((await recordsOf(v.homes, { [`faces/${"ab".repeat(16)}/.handle-book-h0.json`]: "{}" })).get("handle-book-h0")?.keyClass).toBeNull();
    } finally { v.drop(); }
  });

  test("the table names exactly the six relation records", () => {
    expect(carrierTable().filter((r) => r.keyClass === "relation").map((r) => r.record).sort()).toEqual(RELATION_RECORDS);
  });
});
