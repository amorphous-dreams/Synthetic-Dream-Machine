/**
 * custody-record-remove — the custody seat's removal door: a holder removes only a record its own key opens.
 *
 *   X1  a record the seat's key opens leaves, with any stray sidecar beside it, and the door answers that a record stood;
 *       nothing at the path answers that none stood.                control: a sibling record stays, byte for byte
 *   X2  RED: A WRONG KEY REMOVES NOTHING. A record another vessel sealed, a torn record and bare bytes each refuse
 *       `CustodyRecordUnavailable` naming what stands, and the bytes stay.
 *   X3  RED: a locked seat refuses `CustodyLocked`; a file no carrier record names refuses `CustodyRecordUnknown`; a cold
 *       record refuses this door.
 *   X4  a COLD record's removal reads the record first, under the same hold: a record it declines stays byte for byte, and
 *       the one it accepts leaves.                                   control: with no reading asked, the record leaves
 */
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { afterEach, describe, expect, test } from "vitest";
import { SEALING_SUFFIX } from "@lararium/mesh/sealed-writer";
import { CustodyLocked, CustodyRecordUnavailable, CustodyRecordUnknown } from "../src/custody-holder.js";
import { readCustodyRecord, removeColdCustodyRecord, removeCustodyRecord, writeCustodyRecord } from "../src/custody-seat.js";
import { seatHostingCustody, type SeatedScratchCustody } from "./custody-seat-fixture.js";
import { handleRecordPathIn } from "./face-paths.js";
import { faceFilePathSync } from "../src/face-index.js";

const RECORD = `hosting-h0/${"a".repeat(32)}/spent-${"b".repeat(64)}-n-${"c".repeat(32)}`;
const SIBLING = `hosting-h0/${"a".repeat(32)}/spent-${"b".repeat(64)}-n-${"d".repeat(32)}`;
const text = (s: string): Uint8Array => new TextEncoder().encode(s);

const drops: Array<() => Promise<void>> = [];
afterEach(async () => { for (const drop of drops.splice(0).reverse()) await drop(); });
async function custody(label: string): Promise<SeatedScratchCustody> {
  const c = await seatHostingCustody(label);
  drops.push(() => c.drop());
  return c;
}
const refusal = async (act: Promise<unknown>): Promise<unknown> => act.then((v) => `landed ${String(v)}`, (e: unknown) => e);
const at = (c: SeatedScratchCustody, record: string): string => faceFilePathSync(c.homes.identity, { ordinal: 0 }, record);

describe("the custody seat's removal door", () => {
  test("X1 — a record the key opens leaves with its sidecar; nothing standing answers that none stood", async () => {
    const c = await custody("remove-x1");
    expect(await removeCustodyRecord("identity", RECORD)).toBe(false);                    // nothing stood
    await writeCustodyRecord("identity", RECORD, text("n one two"));
    await writeCustodyRecord("identity", SIBLING, text("n three four"));
    const sibling = readFileSync(at(c, SIBLING));
    writeFileSync(`${at(c, RECORD)}${SEALING_SUFFIX}`, "a write that never committed");
    // A removal that reads the record first leaves a record it declines, and takes the one it accepts, under one hold.
    expect(await removeCustodyRecord("identity", RECORD, (plaintext) => new TextDecoder().decode(plaintext) === "n another record")).toBe(false);
    expect(existsSync(at(c, RECORD))).toBe(true);
    expect(await removeCustodyRecord("identity", RECORD, (plaintext) => new TextDecoder().decode(plaintext) === "n one two")).toBe(true);
    expect(existsSync(at(c, RECORD))).toBe(false);
    expect(existsSync(`${at(c, RECORD)}${SEALING_SUFFIX}`)).toBe(false);
    expect(await readCustodyRecord("identity", RECORD)).toBeNull();
    expect(readFileSync(at(c, SIBLING)).equals(sibling)).toBe(true);               // CONTROL
    expect(await removeCustodyRecord("identity", RECORD)).toBe(false);
  });

  test("X2 — a wrong key removes nothing: another vessel's record, a torn record and bare bytes each refuse and stay", async () => {
    const b = await custody("remove-x2-b");
    const a = await custody("remove-x2-a");
    process.env["LAR_ROOT"] = b.root;
    await writeCustodyRecord("identity", RECORD, text("n one two"));
    process.env["LAR_ROOT"] = a.root;
    await writeCustodyRecord("identity", RECORD, text("n one two"));
    const own = readFileSync(at(a, RECORD));
    copyFileSync(at(b, RECORD), at(a, RECORD));
    const foreign = readFileSync(at(a, RECORD));
    expect(foreign.equals(own)).toBe(false);                                       // two keys, two encodings
    const torn = Buffer.from(own.subarray(0, own.length - 3));
    for (const [standing, reading] of [[foreign, "key-fails"], [torn, /key-fails|torn|unopenable/], [Buffer.from("n one two"), "bare"]] as const) {
      writeFileSync(at(a, RECORD), standing);
      const refused = await refusal(removeCustodyRecord("identity", RECORD));
      expect(refused).toBeInstanceOf(CustodyRecordUnavailable);
      expect((refused as CustodyRecordUnavailable).reading).toMatch(reading);
      expect(readFileSync(at(a, RECORD)).equals(standing)).toBe(true);
    }
    writeFileSync(at(a, RECORD), own);                                                // CONTROL: its own record leaves
    expect(await removeCustodyRecord("identity", RECORD)).toBe(true);
  });

  test("X3 — a locked seat, a file no record names, and a cold record each refuse this door", async () => {
    const c = await custody("remove-x3");
    await writeCustodyRecord("identity", RECORD, text("n one two"));
    expect(await refusal(removeCustodyRecord("identity", "hosting-h0/not-a-record"))).toBeInstanceOf(CustodyRecordUnknown);
    expect(await refusal(removeCustodyRecord("identity", "recovery-device-share-h0.bin"))).toBeInstanceOf(CustodyRecordUnknown);
    await c.holder.lock();
    expect(await refusal(removeCustodyRecord("identity", RECORD))).toBeInstanceOf(CustodyLocked);
    expect(existsSync(at(c, RECORD))).toBe(true);
  });

  test("X4 — a cold record's removal reads the record first: a record it declines stays, and the one it accepts leaves", async () => {
    const c = await custody("remove-x4");
    const COLD = "recovery-device-share-h0.bin";
    await c.holder.writeRecord("identity", COLD, text("a cold share"));
    const cold = handleRecordPathIn(c.homes.identity, COLD);
    const standing = readFileSync(cold);
    const seen: string[] = [];
    expect(await removeColdCustodyRecord("identity", COLD, (plaintext) => { seen.push(new TextDecoder().decode(plaintext)); return false; })).toBe(false);
    expect(seen).toEqual(["a cold share"]);
    expect(readFileSync(cold).equals(standing), "a declined record stays, byte for byte").toBe(true);
    expect(await removeColdCustodyRecord("identity", COLD, (plaintext) => new TextDecoder().decode(plaintext) === "a cold share")).toBe(true);
    expect(existsSync(cold)).toBe(false);
    // control: with no reading asked, a cold record its key opens leaves
    await c.holder.writeRecord("identity", COLD, text("a cold share"));
    expect(await removeColdCustodyRecord("identity", COLD)).toBe(true);
  });
});
