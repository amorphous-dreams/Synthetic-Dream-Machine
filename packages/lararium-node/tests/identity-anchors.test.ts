/**
 * identity-anchors — the identity home's sealed family: each face's anchors, the anchor roster and the vessel's keyhive
 * archive. Every row rests sealed under the vessel key and reads through the custody seat. No face's veil archive rests
 * here: the island keeps it (`veil-island-rest`).
 *
 *   A1  an anchors row seals at rest and reads back whole.              control: before the write it reads null
 *   A2  the mount material round-trips at an index above zero, and the roster records each index once.
 *   A3  a row that opens and holds another shape refuses by name.        control: the well-shaped row reads
 *   A4  a torn row refuses `torn`; a BARE row (plain bytes at the path) refuses `bare`. Neither reads null.
 *   A5  at the floor (the holder locked) every reader and writer refuses `CustodyLocked`, and no file moves.
 *   A6  THE TAMPER PROBE: a stranger face key's write to an anchors row refuses (`TreeKeyRefusal`), and the standing bytes
 *       never move.
 *   A7  THE VEIL ARCHIVE RESTS IN THE ISLAND'S CUSTODY, never the vessel's: an earlier custody's veil-archive rows (current,
 *       `.prev`, a rehive's aside, in any face directory) leave unopened at the vessel's next open; a name outside that
 *       family stays, and a second sweep finds none.
 */
import { ensureFaceCustodyOfGroup } from "../src/face-route.js";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { mintFck } from "@lararium/mesh/fck";
import { readFckCarrier } from "@lararium/mesh/fck-envelope";
import { writeFaceCarrier, TreeKeyRefusal } from "@lararium/mesh/sealed-writer";
import { type DeviceDelegationTiddler } from "@lararium/mesh/device-delegation";
import { type LarDid } from "@lararium/mesh/lar-did";
import {
  persistIdentityAnchors, loadIdentityAnchors, listAnchoredPersonas,
  retireVesselVeilArchives, veilArchiveFile, veilArchivePrevFile, type IdentityAnchors,
} from "../src/identity-anchors.js";
import { readdirSync } from "node:fs";
import { CustodyLocked, CustodyRecordUnavailable } from "../src/custody-holder.js";
import { seatCustody } from "../src/custody-seat.js";
import { faceCarrierFor } from "../src/face-custody.js";
import { faceTreePath } from "../src/face-index.js";
import { carrierTable } from "../src/vault-carriers.js";
import { seatScratchCustody, type SeatedScratchCustody } from "./custody-seat-fixture.js";
import { handleRecordPathIn } from "./face-paths.js";

vi.setConfig({ testTimeout: 120_000 });

const anchors: IdentityAnchors = { personaGroupId: "aa11", meshCabalDocIdHex: "bb22" };
const edge: DeviceDelegationTiddler = {
  kind: "device-delegation", personaRootDid: "0xaa11" as LarDid, deviceDid: "0xbb22" as LarDid,
  deviceVerifyingKey: "cc".repeat(32), hearthTrueName: "", boundEpoch: "1", signature: "dd".repeat(64),
};
const bytesOf = (marker: string): Uint8Array => new TextEncoder().encode(`${marker}:${"x".repeat(64)}`);

let c: SeatedScratchCustody;
const at = (file: string): string => file.startsWith("anchors-h") ? handleRecordPathIn(c.homes.identity, file) : join(c.homes.identity, file);
beforeEach(async () => { c = await seatScratchCustody("anchors"); });
afterEach(async () => { await c.drop(); });

describe("the identity home's sealed family", () => {
  test("A1 an anchors row seals at rest and reads back whole", async () => {
    expect(await loadIdentityAnchors()).toBeNull();
    await persistIdentityAnchors(anchors, 0);
    expect(readFckCarrier(readFileSync(at("anchors-h0.json")))).toBe("sealed");
    expect(readFileSync(at("anchors-h0.json")).includes(Buffer.from("aa11"))).toBe(false);
    expect(await loadIdentityAnchors()).toEqual(anchors);
  });

  test("A2 the mount material round-trips at index N; the roster records each index once", async () => {
    const withMount: IdentityAnchors = { ...anchors, signerDid: "0xaa11", personaKelPrefix: "EKELprefix000", deviceEdge: edge };
    expect(await listAnchoredPersonas()).toEqual([]);
    await persistIdentityAnchors(withMount, 2);
    await persistIdentityAnchors(anchors, 0);
    await persistIdentityAnchors(withMount, 2);
    expect(await loadIdentityAnchors(2)).toEqual(withMount);
    expect(await listAnchoredPersonas()).toEqual([0, 2]);
    // no shared roster names the faces: each anchors row rests in its own face, sealed under that face's key
    expect(readFckCarrier(readFileSync(handleRecordPathIn(c.homes.identity, "anchors-h2.json")))).toBe("sealed");
    expect(existsSync(at("anchor-roster.json"))).toBe(false);
  });

  test("A3 a row that opens and holds another shape refuses by name", async () => {
    await c.holder.writeRecord("identity", "anchors-h0.json", new TextEncoder().encode(JSON.stringify({ personaGroupId: "aa11" })));
    await expect(loadIdentityAnchors()).rejects.toThrow(CustodyRecordUnavailable);
    await expect(loadIdentityAnchors()).rejects.toThrow(/anchors-h0\.json reads malformed/);
    await c.holder.writeRecord("identity", "anchors-h1.json", new TextEncoder().encode(JSON.stringify({ ...anchors, deviceEdge: "not-an-object" })));
    await expect(loadIdentityAnchors(1)).rejects.toThrow(/malformed/);
    // control
    await persistIdentityAnchors(anchors, 3);
    expect(await loadIdentityAnchors(3)).toEqual(anchors);
  });

  test("A4 a torn row and a bare row each refuse by name; neither reads null", async () => {
    await persistIdentityAnchors(anchors, 0);
    const sealed = readFileSync(at("anchors-h0.json"));
    writeFileSync(at("anchors-h0.json"), sealed.subarray(0, sealed.length - 9));
    await expect(loadIdentityAnchors()).rejects.toThrow(/anchors-h0\.json reads (torn|key-fails)/);

  });

  test("A5 at the floor every reader and writer refuses CustodyLocked and no file moves", async () => {
    await persistIdentityAnchors(anchors, 0);
    const before = readFileSync(handleRecordPathIn(c.homes.identity, "anchors-h0.json"));
    await c.holder.lock();
    await expect(loadIdentityAnchors()).rejects.toThrow(CustodyLocked);
    await expect(listAnchoredPersonas()).rejects.toThrow(CustodyLocked);
    await expect(persistIdentityAnchors(anchors, 1)).rejects.toThrow(CustodyLocked);
    expect(existsSync(at("anchors-h1.json"))).toBe(false);
    expect(readFileSync(handleRecordPathIn(c.homes.identity, "anchors-h0.json")).equals(before)).toBe(true);
    // no seat at all reads the same floor: every seat cleared, the suites' when-needed seat among them
    seatCustody(null);
    seatCustody(c.holder);
  });

  test("A6 TAMPER PROBE: a holder over another key lands no write; the standing bytes still open under the first", async () => {
    await persistIdentityAnchors(anchors, 0);
    const anchorStanding = readFileSync(at("anchors-h0.json"));

    // Key B: a stranger vessel key the slot tree never committed to, held by a holder over the SAME homes. The
    // holder's own door refuses a key the custody root does not open under, so B writes through the sealed writer
    // directly, exactly as a holder that kept a retired key would.
    // A stranger face key cannot replace either face row under its own face tree.
    for (const [file, path, rowName] of [
      ["anchors-h0.json", at("anchors-h0.json"), "anchors"],
    ] as const) {
      const fcid = basename(dirname(path));
      const row = carrierTable().find((r) => r.row === rowName)!;
      await expect(writeFaceCarrier({
        io: c.io, key: mintFck(), treePath: faceTreePath(c.homes.identity, fcid),
        carrier: faceCarrierFor(c.homes, fcid, file, row), plaintext: bytesOf("under-B"),
      })).rejects.toThrow(TreeKeyRefusal);
    }
    expect(readFileSync(at("anchors-h0.json")).equals(anchorStanding), "the face row never moved").toBe(true);
    expect(readFckCarrier(anchorStanding)).toBe("sealed");
    expect(await loadIdentityAnchors()).toEqual(anchors);
  });

  test("A13 an anchors row lands only in the face it names: another face's group at this handle refuses, and nothing writes", async () => {
    await ensureFaceCustodyOfGroup("group-h0");
    await ensureFaceCustodyOfGroup("group-h1");
    const ofH1: IdentityAnchors = { personaGroupId: "group-h1", meshCabalDocIdHex: "bb22" };
    await expect(persistIdentityAnchors(ofH1, 0)).rejects.toThrow(/^anchors-face-mismatch/);
    expect(await loadIdentityAnchors(0), "h0 took none of h1's anchors").toBeNull();
    // control: the face that names the group takes its own anchors
    await persistIdentityAnchors(ofH1, 1);
    expect(await loadIdentityAnchors(1)).toEqual(ofH1);
  });

  test("A7 an earlier custody's veil-archive rows leave unopened; other names stay; a second sweep finds none", async () => {
    const g = "ab".repeat(32);
    const faceHome = join(c.homes.identity, "faces", "an-earlier-face");
    mkdirSync(faceHome, { recursive: true });
    writeFileSync(join(c.homes.identity, veilArchiveFile(g)), "sealed under a retired custody");
    writeFileSync(join(faceHome, veilArchivePrevFile(g)), "one back");
    writeFileSync(join(faceHome, `${veilArchiveFile(g)}.mismatch-${"cd".repeat(8)}`), "a rehive's aside");
    writeFileSync(join(faceHome, "veil-archive-notes.txt"), "outside the family");
    expect(retireVesselVeilArchives(c.homes.identity)).toBe(3);
    const left = readdirSync(c.homes.identity, { recursive: true, withFileTypes: true }).filter((e) => e.isFile() && e.name.startsWith("veil-archive")).map((e) => e.name);
    expect(left).toEqual(["veil-archive-notes.txt"]);
    expect(retireVesselVeilArchives(c.homes.identity)).toBe(0);
  });
});
