import { FIXTURE_WARD, fixtureWardDialog } from "./browser-custody-fixture.js";
import { placeSeed } from "./browser-place-seed.fixture.js";
/**
 * BROWSER CUSTODY: a passphrase seals the place tree's records (the device seed and the walk records), each face keeps its own
 * tree, and a mistyped passphrase destroys nothing.
 *
 * Everything runs for real over the page's IndexedDB and WebCrypto; each vector stands on its own disposable store
 * (a fresh random idbName). `foundHalted()` founds a real vessel through `openBrowserVessel` and halts it at the
 * catalog; the fixture binds the place tree and stands the founder face. A "locked" keystore models a fresh page:
 * `lockBrowserCustody` drops the key from this page's memory. A census reads every keystore record (key -> bytes or JSON) so a
 * refusal can prove it wrote nothing. The place sample records are `walk/main` and `walk/a`, each holding a walk record.
 *
 *   BC1  THE RECORD LAW: `isCustodyRecord` names the device seed and the walk records; face records and handle records answer false;
 *        `sealedCarrierOf` names the keystore carrier and its `sealed/` path for a place record and throws for any other.
 *   BC2  THE SEAL: one slot binds, every place record moves to `sealed/<record>` under the house magic and its clear record
 *        leaves; `catalog-url` and every other record stand as they stood; the page stays unlocked. The status reads
 *        clear before (the control), sealed after; a second seal refuses `already-sealed`.
 *   BC3  an EMPTY keystore seals: the slot stands before any mint, and a mint made after it rests sealed.
 *   BC4  SEALED AND LOCKED: every reader refuses `sealed-locked` by name and nothing mints (the census stands);
 *        every writer refuses the same way and the sealed record stays byte-identical. Control: unlocked, they read.
 *   BC5  THE REFUSAL: a wrong passphrase answers `no-slot-opens` and the census stands identical; the right one then
 *        opens the slot the seal bound (the control: the refusal measured the passphrase).
 *   BC6  a clear with a wrong passphrase answers `no-slot-opens`, never asks through the confirm door, and the
 *        census stands identical.
 *   BC7  THE CONFIRM DOOR: the first ask parks and the act abandons with nothing written; the confirmed re-run
 *        clears, and every clear record comes back equal. Control: an answer of "no" leaves the keystore sealed.
 *   BC8  WHILE UNLOCKED a save re-seals: the sealed record changes, still opens to the new record after a lock and an
 *        unlock, and no clear record appears.
 *   BC9  a clear place record beside the tree refuses `unsettled` naming the record; nothing is deleted.
 *   BC10 SLOTS: a second slot binds while unlocked and either passphrase opens; unbinding the first answers a
 *        rotation offer and its passphrase then opens nothing; the last slot never unbinds; a bind while locked
 *        refuses `sealed-locked`.
 *   BC11 THE SIDECAR LAW through the port: `browserKeystoreCustodyIo` is a mesh `CustodyIo` over the keystore. A
 *        sidecar that does not read back lands nothing (control: the same write through the honest port lands and
 *        opens), and the carrier the mesh writer sealed reads back through the browser reader once unlocked.
 *   BC12 THE REOPEN: a founded vessel locks, its boot refuses `sealed-locked` before the catalog with the
 *        keystore untouched; unlocked, the founded face's records read and the same boot reaches the catalog
 *        with no clear place record returned and no face record under the place tree (a founding halted before its bootstrap
 *        runs again over a fresh founder face). The halted face stands named in the index, so its ward at h0 has a LIVE owner:
 *        the rerun refuses `ward-owned-by-another-face` and the ward, its owner record and its roster line stand untouched (the
 *        control for BC12b; canon X0b owes the resume of the halted face).
 *   BC12b A FOUNDING TORN BEFORE ITS CEREMONY NAMED THE FACE, read after a reload, leaves a ward whose owner tree stands in no
 *        index and no seat: the next founding sweeps it with its roster line and founds over ONE ward at h0, owned by the new
 *        founder's tree, with no record naming the torn tree. Control: BC12 (a live owner's ward survives the founding).
 *   BC13 THE SETTLE ARMS: a clear record beside the tree EQUAL to its sealed value settles on the next unlock and leaves;
 *        a DIFFERENT one stays unsettled with its why, and both records stand byte-identical. Control: before the
 *        unlock, the reader names the planted record unsettled.
 *   BC14 a locked keystore sealed EMPTY refuses the seed read and the mint `sealed-locked`; the census and the
 *        continuity record stand. Control: unlocked, the same mint lands.
 *   BC15 THE REFUSAL READINGS: a sealed record with no tree reads `torn-without-tree` (status `unreadable`); a garbage
 *        tree reads `tree-unreadable`; another vessel's frame in a sealed record reads `record-unopened`. Each writes
 *        nothing. Controls: each keystore read clear or opened before its fault was planted.
 *   BC16 A PAPER ROUTE: a 2-of-3 paper slot seals; any two sheets open; one sheet, or a passphrase, does not.
 *   BC17 THE DOOR'S LITERAL TRUE: a door answering a truthy non-boolean parks, writing nothing. Control: literal
 *        true clears.
 *   BC18 A NEWER SEAL BETWEEN PARK AND CONFIRM: the confirmed clear re-opens and carries the newer walk record into the
 *        clear. The newer value lands between passes through the confirm door.
 *   BC19 THE ACT LOCK: a confirmed clear holds record doors through each clear/sealed handoff; a burst of readers
 *        answers the device seed and walk record while the writer pauses before removing the first sealed carrier.
 *   BC20 THE STANDING CARRIER: a torn replacement sidecar leaves the sealed bytes intact and the old value opens.
 *   BC21 THE FREE QUESTION: the clear asks its confirm door with the act lock free, so a waiting person holds no record door.
 *   BC22 a persona-root mint needs a worn face whose tree stands bound: with no worn face it refuses `face-absent`, with an
 *        unbound one `no-custody-slot`, and a handle other than 0 refuses `face-names-a-handle`; no keystore byte changes.
 *   BC22b the ward mint names its face: a face the session does not wear refuses `face-not-worn`, a worn face locked on this
 *        thread `face-locked`, both before any ward binds; CONTROL: the worn founder face mints.
 *   BC24 a locked face refuses its root `face-locked` before reading; unlock returns the same seed.
 *   BC27 a fresh schema stands the present stores and rests no worn-face pointer.
 *   BC28 the worn face is session state of one tab: it rests in no store; BC28b one held root reads as the face worn.
 *   BC29 every face-secret family refuses `no-custody-slot` with no face tree, rests under its face's own tree once it
 *        binds and never under `sealed/`; the `walk` family seals under the place tree and refuses `sealed-locked` locked.
 *   BC30 one custody act reads, decides and writes two walk records; a thrown decision leaves its second record unwritten.
 *   BC31 handle spellings refuse `face-names-a-handle` at the record door; `refuseSharedTreeFaceRecords` refuses `face-record-shared`
 *        on a raw planted `veil-archive-g<G>` record.
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/browser-custody
 */
import { describe, expect, test, vi } from "vitest";
import { bindSlot, confirmPaperPin, decodeSlotTree, draftPaperPin, nobleKdf } from "@lararium/mesh/keyslot-door";
import { commitSlotTree, openSealedCarrier, writeSealedCarrier, SEALING_SUFFIX, type CustodyIo } from "@lararium/mesh/sealed-writer";
import { mintTreeKey } from "@lararium/mesh/tree-key-door";
import { BootHalted } from "./wire-vessel-rig.js";
import { bindSyntheticBrowserCustodySlot, bindSyntheticFace, foundedGroupOf } from "./browser-custody-fixture.js";
import { wornFaceTreeOf } from "../src/browser-ward-tree.js";
import { wardRootTreeOf } from "../src/ward-core.js";
import { FaceCustodyRefused, listFace, lockFaceCustody, nameFace, standUnnamedFace, unlockFaceCustody } from "../src/browser-face-custody.js";
import { readBrowserVesselFaces, openBrowserVessel } from "../src/open-browser-vessel.js";
import {
  readBrowserIdentityContinuity, generateOrLoadBrowserVesselIdentity,
  loadBrowserPersonaRootSeed, listBrowserPersonaRoots, openVesselIdb, idbGet, idbPut, idbKeys, makeBrowserIdbPersonaVault, forgetWornFaceOfTab,
  browserPersonaRootHeld, faceOfVessel, wearFaceOfVessel,
} from "../src/browser-vessel-identity.js";
import { landTestBrowserRoot } from "./support/test-face-root.js";
import { vesselLockName } from "../src/vessel-lock.js";
import {
  BrowserCustodyRefused, CLEAR_CUSTODY_QUESTION, CUSTODY_TREE_RECORD, refuseSharedTreeFaceRecords, SEALED_RECORD_PREFIX,
  bindBrowserCustodySlot, browserKeystoreCustodyIo, clearBrowserCustody, isCustodyRecord, lockBrowserCustody,
  readBrowserCustody, readKeystoreRecord, sealBrowserKeystore, sealedCarrierOf, unbindBrowserCustodySlot, unlockBrowserCustody,
  withCustodyRecords, writeKeystoreRecord,
  type BrowserCustodyRefusalReading, type ConfirmDoor,
} from "../src/browser-custody.js";
import { vesselOptions } from "./vessel-options.js";
import { testCardAsk } from "./test-face-card.js";

const STORE = "keystore";
const MAGIC = new TextEncoder().encode("lares-s-seal");
const PASS = { kind: "passphrase", passphrase: "the hearth keeps its fire" } as const;
const WRONG = { kind: "passphrase", passphrase: "wrong" } as const;
const FIXTURE_PASS = { kind: "passphrase", passphrase: "browser fixture custody slot" } as const;
/** A valid walk record: the minimal shape the mesh's `isWalkRecord` holds. */
const walkRecord = (): { nexusAid: string } => ({ nexusAid: `nexus-${hex(randomBytes(8))}` });
const loadMainWalk = (idbName: string) => readKeystoreRecord(idbName, "walk/main");
const saveMainWalk = (idbName: string, record: unknown) => writeKeystoreRecord(idbName, "walk/main", record);
const requireMainWalk = async (idbName: string) => {
  const held = await loadMainWalk(idbName);
  if (!held) throw new Error("main walk absent");
  return held;
};
const CUSTODY_RECORDS = ["secret-home", "walk/a", "walk/main"] as const;

interface PersistedKey { readonly verifyingKey: string; readonly signingKey: string }

const hex = (b: Uint8Array): string => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
const randomBytes = (n: number): Uint8Array => crypto.getRandomValues(new Uint8Array(n));
const startsWithMagic = (v: unknown): boolean =>
  v instanceof Uint8Array && v.byteLength > MAGIC.byteLength && MAGIC.every((b, i) => v[i] === b);

async function recordOf(idbName: string, record: string): Promise<unknown> {
  const idb = await openVesselIdb(idbName);
  try { return await idbGet<unknown>(idb, STORE, record); } finally { idb.close(); }
}

/** The vessel key, clear in bootstrap beside its place KEL: outside custody. */
async function vesselKeyOf(idbName: string): Promise<unknown> {
  const idb = await openVesselIdb(idbName);
  try { return await idbGet<unknown>(idb, "bootstrap", "vessel-key"); } finally { idb.close(); }
}

async function plant(idbName: string, record: string, value: unknown): Promise<void> {
  const idb = await openVesselIdb(idbName);
  try { await idbPut(idb, STORE, record, value); } finally { idb.close(); }
}

/** Every keystore record as it rests: key -> `bytes:<hex>` for bytes, its JSON otherwise. */
async function census(idbName: string): Promise<Record<string, string>> {
  const idb = await openVesselIdb(idbName);
  try {
    const out: Record<string, string> = {};
    for (const key of (await idbKeys(idb, STORE)).sort()) {
      const v = await idbGet<unknown>(idb, STORE, key);
      out[key] = v instanceof Uint8Array ? `bytes:${hex(v)}` : `json:${JSON.stringify(v)}`;
    }
    return out;
  } finally { idb.close(); }
}

/** What a promise settles to: its refusal, or null when it resolved. */
/** Every ward record and its bytes, for a before/after read. */
async function wardCensus(idbName: string): Promise<Record<string, string>> {
  const io = browserKeystoreCustodyIo(idbName);
  const out: Record<string, string> = {};
  for (const r of (await io.list()).filter((p) => p.startsWith("ward/")).sort()) out[r] = hex((await io.read(r)) ?? new Uint8Array());
  return out;
}

const settleOf = (p: Promise<unknown>): Promise<unknown> => p.then(() => null, (e: unknown) => e);

async function expectRefused(p: Promise<unknown>, reading: BrowserCustodyRefusalReading, record?: string): Promise<void> {
  const e = await settleOf(p);
  expect(e, `expected BrowserCustodyRefused(${reading}); got ${String(e)}`).toBeInstanceOf(BrowserCustodyRefused);
  expect((e as BrowserCustodyRefused).reading, String(e)).toBe(reading);
  if (record !== undefined) expect((e as BrowserCustodyRefused).record, String(e)).toBe(record);
}

/** A custody-only store: a place key, three clear place records planted before the seal (as a place clear leaves them), and a public
 *  catalog record. */
async function plantedVessel(tag: string) {
  const idbName = `custody-${tag}-${crypto.randomUUID()}`;
  await generateOrLoadBrowserVesselIdentity(idbName);
  const main = walkRecord();
  const side = walkRecord();
  await plant(idbName, "walk/main", main);
  await plant(idbName, "walk/a", side);
  await plant(idbName, "catalog-url", "automerge:planted-catalog");
  const floor = randomBytes(32);
  await plant(idbName, "secret-home", floor);
  const key = (await vesselKeyOf(idbName)) as PersistedKey;
  const seed = await placeSeed(idbName);
  return { idbName, main, side, floor, key, seed };
}

/** Bind a founding slot, then found a browser vessel and halt once its catalog stands. */
async function foundHalted(): Promise<string> {
  const idbName = `custody-found-${crypto.randomUUID()}`;
  await generateOrLoadBrowserVesselIdentity(idbName);
  await bindSyntheticBrowserCustodySlot(idbName);
  const opts = vesselOptions({
    idbName, askWardRoute: fixtureWardDialog, foundFace: true, faceCard: testCardAsk, faceName: "gecko",
    onPhase: (phase: string) => { if (phase === "catalog-ready") throw new BootHalted(); },
  });
  await expect(openBrowserVessel(opts)).rejects.toBeInstanceOf(BootHalted);
  return idbName;
}

/**
 * A fresh page lets go of the vessel's Web Lock. A halted boot holds it for this page's life, so the test hands it
 * back by taking it over and releasing it at once; the vessel code under test never steals.
 *
 * This covers a PRE-EXISTING leak, owned by another lane: a refused or halted boot keeps the vessel Web Lock for the
 * page's life (`open-browser-vessel.ts` takes it through `holdVesselLock` and never releases it on a throw).
 */
async function pageLetsGo(idbName: string): Promise<void> {
  await navigator.locks.request(vesselLockName(idbName), { steal: true }, async () => { /* released at once */ });
}

/**
 * TiddlyWiki's `$tw.utils.confirm`, parked. The first ask parks (returns false). Once answered yes, the next ask
 * returns true once; once answered no, the next ask records the refusal and withdraws the question (returns false).
 * `outcomes` records what each ask met, so a "no" is told apart from a fresh park.
 */
function parkedDoor() {
  const asked: string[] = [];
  const outcomes: ("parked" | "yes" | "no")[] = [];
  let answer: boolean | null = null;
  const door: ConfirmDoor = (question) => {
    asked.push(question);
    if (answer === true) { answer = null; outcomes.push("yes"); return true; }
    if (answer === false) { answer = null; outcomes.push("no"); return false; }
    outcomes.push("parked");
    return false;
  };
  return { door, asked, outcomes, answerYes: () => { answer = true; }, answerNo: () => { answer = false; } };
}

describe("browser custody seals the place tree's device seed and walk records", () => {
  test("BC32 NO PLACE RECORD WRITES BEFORE THE PLACE TREE BINDS: each refuses `no-custody-slot` and rests nowhere; CONTROL: the bound tree takes it, sealed", async () => {
    const idbName = `custody-unbound-${crypto.randomUUID()}`;
    const address = randomBytes(72);
    await expectRefused(writeKeystoreRecord(idbName, "secret-home", address), "no-custody-slot");
    expect(await recordOf(idbName, "secret-home")).toBeUndefined();
    await expectRefused(writeKeystoreRecord(idbName, "walk/" + "cd".repeat(32), { nexusAid: "nexus.synthetic" }), "no-custody-slot");
    await sealBrowserKeystore(idbName, PASS);
    await writeKeystoreRecord(idbName, "secret-home", address);
    expect(await recordOf(idbName, "secret-home")).toBeUndefined();
    expect(startsWithMagic(await recordOf(idbName, "sealed/secret-home"))).toBe(true);
    expect(await readKeystoreRecord(idbName, "secret-home")).toEqual(address);
    lockBrowserCustody(idbName);
    await expectRefused(readKeystoreRecord(idbName, "secret-home"), "sealed-locked", "secret-home");
  });

  test("BC29 every face-secret family refuses without its face tree, then rests under that tree and never under sealed/", async () => {
    const idbName = `custody-secret-families-${crypto.randomUUID()}`;
    const pending = { offer: { kind: "fleet-join-offer" }, request: { kind: "fleet-join-request" }, sealSecret: "ab".repeat(32), archive: "a2VwdC1hcmNoaXZl" };
    const faceRecords: Array<[string, unknown]> = [
      ["nexus-key/group/nexus.synthetic", randomBytes(32)],
      ["vessel-face-key/group|nexus.synthetic|" + "ab".repeat(32), randomBytes(32)],
      ["face-address-secret/group", randomBytes(32)],
      ["fleet-join-pending/group", pending],
    ];
    const walk: [string, unknown] = ["walk/" + "cd".repeat(32), { nexusAid: "nexus.synthetic" }];
    const noSlot = async (record: string, value: unknown) => {
      const e = await settleOf(writeKeystoreRecord(idbName, record, value));
      expect(e, record).toBeInstanceOf(FaceCustodyRefused);
      expect((e as FaceCustodyRefused).reading, record).toBe("no-custody-slot");
    };
    for (const [record, value] of faceRecords) {
      await noSlot(record, value);
      expect(await recordOf(idbName, record)).toBeUndefined();
    }
    // The place family refuses by its own name before the place tree binds.
    await expectRefused(writeKeystoreRecord(idbName, walk[0], walk[1]), "no-custody-slot", walk[0]);
    expect(await recordOf(idbName, walk[0])).toBeUndefined();
    await sealBrowserKeystore(idbName, PASS);
    // The place tree stands; the face records still refuse until their own tree binds.
    for (const [record, value] of faceRecords) await noSlot(record, value);
    await bindSyntheticFace(idbName, "group");
    for (const [record, value] of faceRecords) {
      await writeKeystoreRecord(idbName, record, value);
      expect(await readKeystoreRecord(idbName, record)).toEqual(value);
      expect(await recordOf(idbName, record)).toBeUndefined();
      expect(await recordOf(idbName, `sealed/${record}`), `${record} never rests under the place tree`).toBeUndefined();
    }
    expect(Object.keys(await census(idbName)).filter((k) => k.startsWith(SEALED_RECORD_PREFIX)), "no face record rests under the place tree").toEqual([]);
    // The walk family seals under the place tree.
    await writeKeystoreRecord(idbName, walk[0], walk[1]);
    expect(await readKeystoreRecord(idbName, walk[0])).toEqual(walk[1]);
    expect(await recordOf(idbName, walk[0])).toBeUndefined();
    expect(startsWithMagic(await recordOf(idbName, `sealed/${walk[0]}`))).toBe(true);
    lockBrowserCustody(idbName);
    await expectRefused(readKeystoreRecord(idbName, walk[0]), "sealed-locked", walk[0]);
    lockFaceCustody(idbName, "group");
    for (const [record] of faceRecords) {
      const e = await settleOf(readKeystoreRecord(idbName, record));
      expect(e, record).toBeInstanceOf(FaceCustodyRefused);
      expect((e as FaceCustodyRefused).reading, record).toBe("face-locked");
    }
    expect((await unlockBrowserCustody(idbName, [PASS])).reading).toBe("opens");
    expect((await unlockFaceCustody(idbName, "group", [FIXTURE_PASS])).reading).toBe("opens");
    for (const [record, value] of [...faceRecords, walk]) expect(await readKeystoreRecord(idbName, record)).toEqual(value);
  });

  test("BC30 one custody act reads, decides and writes two records; a thrown decision leaves its second record unwritten", async () => {
    const idbName = `custody-many-records-${crypto.randomUUID()}`;
    await sealBrowserKeystore(idbName, PASS);
    const a = "walk/one";
    const b = "walk/two";
    const c = "walk/three";
    const d = "walk/four";
    const first = walkRecord();
    await withCustodyRecords(idbName, async (records) => {
      expect(await records.read(a)).toBeUndefined();
      await records.write(a, first);
      expect(await records.read(b)).toBeUndefined();
      await records.write(b, walkRecord());
    });
    expect(await readKeystoreRecord(idbName, a)).toEqual(first);
    expect(await readKeystoreRecord(idbName, b)).toMatchObject({ nexusAid: expect.any(String) });
    // CONTROL: the first write in a body reaches its carrier before a later decision throws.
    await expect(withCustodyRecords(idbName, async (records) => {
      await records.write(c, walkRecord());
      if (await records.read(c)) throw new Error("decision refused");
      await records.write(d, walkRecord());
    })).rejects.toThrow("decision refused");
    expect(await readKeystoreRecord(idbName, c)).toMatchObject({ nexusAid: expect.any(String) });
    expect(await readKeystoreRecord(idbName, d)).toBeUndefined();
  });

  test("BC1 the record law: the place records have sealed carriers; face records, handle records and ward records have none", () => {
    for (const record of ["secret-home", "persona-root-roster", "walk/main", "walk/a", "walk/" + "ab".repeat(32)]) expect(isCustodyRecord(record), record).toBe(true);
    for (const record of [
      "veil-archive-ggroup-main", "face-atom/group", "face-anchor/group", "face-address-secret/group", "vessel-face-tag/group", "fleet-join-pending/group", "promoted/group",
      "kapae/group", "face-root/group", "vessel-face-key/group|nexus|key", "nexus-key/group/aid",
      "persona-root-h0", "nexus-key/h0/aid", "vessel-face-key/nexus|key", "keyhive-archive", "ward/h0/persona-root", `ward/root/${"f".repeat(32)}/persona-root`,
      "catalog-url", "veil-archive-h0", "veil-archive-g", "persona-root-hx", "sealed/secret-home", "custody-slots", "vessel-key", "secret-home2", "walk/", "walk", "",
    ]) expect(isCustodyRecord(record), record).toBe(false);
    // A face root rests under its ward: the custody carrier law names it by its refusal, never as a sealed carrier.
    for (const record of ["persona-root-h0", "persona-root-h12", "face-root/group", `ward/root/${"f".repeat(32)}/slots`, `ward/root/${"f".repeat(32)}/persona-root`]) {
      expect(() => sealedCarrierOf(record), record).toThrow(/ward-needs-fresh-unlock/);
    }
    expect(sealedCarrierOf("walk/main")).toEqual({ name: "browser-keystore/walk/main", path: "sealed/walk/main" });
    expect(sealedCarrierOf("secret-home").path).toBe(`${SEALED_RECORD_PREFIX}secret-home`);
    expect(() => sealedCarrierOf("vessel-key"), "the vessel key rests outside custody").toThrow();
    expect(() => sealedCarrierOf("veil-archive-ggroup-main")).toThrow();
    expect(() => sealedCarrierOf("persona-root-h0")).toThrow();
  });

  test("BC31 handle spellings refuse face-names-a-handle at the record door; a face record standing raw in the shared keystore refuses face-record-shared", async () => {
    const idbName = `custody-handles-${crypto.randomUUID()}`;
    await sealBrowserKeystore(idbName, PASS);
    for (const record of ["nexus-key/h0/aid", "vessel-face-key/nexus|key", "keyhive-archive"]) {
      await expectRefused(readKeystoreRecord(idbName, record), "face-names-a-handle", record);
      await expectRefused(writeKeystoreRecord(idbName, record, randomBytes(32)), "face-names-a-handle", record);
    }
    // A root's handle spelling names its ward: every door refuses it there first, by the ward's own name.
    for (const record of ["persona-root-h0", "persona-root-h3"]) {
      await expect(readKeystoreRecord(idbName, record), record).rejects.toMatchObject({ reading: "ward-needs-fresh-unlock" });
      await expect(writeKeystoreRecord(idbName, record, randomBytes(32)), record).rejects.toMatchObject({ reading: "ward-needs-fresh-unlock" });
    }
    // CONTROL: a clean keystore passes the shared-tree check.
    await refuseSharedTreeFaceRecords(idbName);
    await plant(idbName, "veil-archive-ggroup-main", randomBytes(16));
    const before = await census(idbName);
    await expectRefused(refuseSharedTreeFaceRecords(idbName), "face-record-shared", "veil-archive-ggroup-main");
    expect(await census(idbName), "the refusal wrote nothing").toEqual(before);
  });

  test("BC2 the seal moves every custody record into its sealed carrier and leaves the rest standing", async () => {
    const v = await plantedVessel("seal");
    await plant(v.idbName, "other-record", { kept: true });
    // CONTROL: before any seal the keystore reads clear and every custody record stands in the clear.
    expect(await readBrowserCustody(v.idbName)).toEqual({ reading: "clear" });
    const before = await census(v.idbName);
    for (const record of CUSTODY_RECORDS) expect(before[record], record).toBeDefined();

    const { slot, sealed } = await sealBrowserKeystore(v.idbName, PASS);
    expect(typeof slot).toBe("string");
    expect([...sealed].sort()).toEqual([...CUSTODY_RECORDS]);

    const after = await census(v.idbName);
    for (const record of CUSTODY_RECORDS) {
      expect(after[record], `the clear ${record} record left`).toBeUndefined();
      expect(startsWithMagic(await recordOf(v.idbName, `sealed/${record}`)), `sealed/${record} bears the house magic`).toBe(true);
    }
    const tree = await recordOf(v.idbName, CUSTODY_TREE_RECORD);
    expect(tree).toBeInstanceOf(Uint8Array);
    const reading = decodeSlotTree(tree as Uint8Array);
    expect(reading.reading).toBe("readable");
    if (reading.reading === "readable") expect(reading.tree.slots.map((s) => s.id)).toEqual([slot]);
    expect(after["catalog-url"]).toBe(before["catalog-url"]);
    expect(after["other-record"]).toBe(before["other-record"]);
    expect(Object.keys(after).sort()).toEqual(
      ["catalog-url", CUSTODY_TREE_RECORD, "other-record", ...CUSTODY_RECORDS.map((r) => `sealed/${r}`)].sort(),
    );

    // The page stays unlocked: the readers answer the bytes they held.
    expect(await readBrowserCustody(v.idbName)).toEqual({ reading: "sealed", unlocked: true, slots: [{ id: slot, t: 1, kinds: ["passphrase"] }] });
    expect(hex(await placeSeed(v.idbName))).toBe(hex(v.seed));
    expect(await loadMainWalk(v.idbName)).toEqual(v.main);

    await expectRefused(sealBrowserKeystore(v.idbName, PASS), "already-sealed");
    expect(await census(v.idbName), "a refused second seal writes nothing").toEqual(after);

    lockBrowserCustody(v.idbName);
    expect(await readBrowserCustody(v.idbName)).toEqual({ reading: "sealed", unlocked: false, slots: [{ id: slot, t: 1, kinds: ["passphrase"] }] });
  });

  test("BC3 an empty keystore seals, and a vessel key minted after it rests clear in bootstrap, outside custody", async () => {
    const idbName = `custody-empty-${crypto.randomUUID()}`;
    expect(await readBrowserCustody(idbName)).toEqual({ reading: "clear" });
    const { slot, sealed } = await sealBrowserKeystore(idbName, PASS);
    expect(sealed).toEqual([]);
    expect(Object.keys(await census(idbName))).toEqual([CUSTODY_TREE_RECORD]);
    expect(await readBrowserCustody(idbName)).toEqual({ reading: "sealed", unlocked: true, slots: [{ id: slot, t: 1, kinds: ["passphrase"] }] });

    // The vessel key rests outside custody, as a node's `.vessel-key.json` does: no keystore record, sealed or clear.
    await generateOrLoadBrowserVesselIdentity(idbName);
    expect(await recordOf(idbName, "vessel-key"), "no keystore record").toBeUndefined();
    expect(await recordOf(idbName, "sealed/vessel-key"), "no sealed record").toBeUndefined();
    const seed = await placeSeed(idbName);
    expect(seed.byteLength).toBe(32);
    lockBrowserCustody(idbName);
    expect(hex(await placeSeed(idbName)), "the vessel key reads while the place stands locked").toBe(hex(seed));
    expect(await unlockBrowserCustody(idbName, [PASS])).toMatchObject({ reading: "opens", slot });
  });

  test("BC4 sealed and locked, every reader and writer refuses sealed-locked and nothing mints or moves", async () => {
    const v = await plantedVessel("locked");
    await sealBrowserKeystore(v.idbName, PASS);
    // CONTROL: unlocked, the same readers read.
    expect(hex(await placeSeed(v.idbName))).toBe(hex(v.seed));
    expect(await readKeystoreRecord(v.idbName, "walk/a")).toEqual(v.side);

    lockBrowserCustody(v.idbName);
    const before = await census(v.idbName);
    await expectRefused(readKeystoreRecord(v.idbName, "secret-home"), "sealed-locked");
    await expectRefused(loadMainWalk(v.idbName), "sealed-locked");
    await expectRefused(readKeystoreRecord(v.idbName, "walk/a"), "sealed-locked");
    await expectRefused(requireMainWalk(v.idbName), "sealed-locked");
    // The vessel key rests outside custody: it reads while the place stands locked, and its load mints nothing.
    expect(hex(await placeSeed(v.idbName))).toBe(hex(v.seed));
    expect(await generateOrLoadBrowserVesselIdentity(v.idbName)).toMatchObject({ verifyingKey: v.key.verifyingKey });
    expect(await census(v.idbName), "no reader minted or wrote").toEqual(before);

    await expectRefused(saveMainWalk(v.idbName, walkRecord()), "sealed-locked");
    await expectRefused(writeKeystoreRecord(v.idbName, "walk/a", walkRecord()), "sealed-locked");
    const after = await census(v.idbName);
    expect(after["sealed/walk/main"]).toBe(before["sealed/walk/main"]);
    expect(after["sealed/walk/a"]).toBe(before["sealed/walk/a"]);
    expect(after, "no writer landed a record").toEqual(before);
  });

  test("BC5 THE REFUSAL: a wrong passphrase opens nothing and destroys nothing; the right one opens", async () => {
    const v = await plantedVessel("refusal");
    const { slot } = await sealBrowserKeystore(v.idbName, PASS);
    lockBrowserCustody(v.idbName);
    const before = await census(v.idbName);

    expect(await unlockBrowserCustody(v.idbName, [WRONG])).toMatchObject({ reading: "no-slot-opens" });
    expect(await census(v.idbName), "the wrong passphrase destroyed nothing").toEqual(before);
    await expectRefused(loadMainWalk(v.idbName), "sealed-locked");

    // CONTROL: the right passphrase opens the slot the seal bound, so the refusal measured the passphrase.
    expect(await unlockBrowserCustody(v.idbName, [PASS])).toMatchObject({ reading: "opens", slot });
    expect(await loadMainWalk(v.idbName)).toEqual(v.main);
    expect(hex(await placeSeed(v.idbName))).toBe(hex(v.seed));
    expect(await census(v.idbName)).toEqual(before);
  });

  test("BC6 a clear with a wrong passphrase opens nothing, asks nothing and writes nothing", async () => {
    const v = await plantedVessel("clear-wrong");
    await sealBrowserKeystore(v.idbName, PASS);
    lockBrowserCustody(v.idbName);
    const before = await census(v.idbName);
    let asks = 0;
    const door: ConfirmDoor = () => { asks += 1; return true; };
    expect(await clearBrowserCustody(v.idbName, [WRONG], door)).toMatchObject({ reading: "no-slot-opens" });
    expect(asks, "the door never asked").toBe(0);
    expect(await census(v.idbName)).toEqual(before);
    expect((await readBrowserCustody(v.idbName)).reading).toBe("sealed");
  });

  test("BC7 THE CONFIRM DOOR: the first ask parks and abandons; the confirmed re-run clears every record back", async () => {
    const v = await plantedVessel("clear");
    await sealBrowserKeystore(v.idbName, PASS);
    lockBrowserCustody(v.idbName);
    const sealedCensus = await census(v.idbName);

    // CONTROL: the human answers "no"; the door keeps returning false and the keystore stays sealed.
    const refused = parkedDoor();
    expect(await clearBrowserCustody(v.idbName, [PASS], refused.door)).toEqual({ reading: "asks", question: CLEAR_CUSTODY_QUESTION });
    refused.answerNo();
    expect(await clearBrowserCustody(v.idbName, [PASS], refused.door)).toEqual({ reading: "asks", question: CLEAR_CUSTODY_QUESTION });
    expect(refused.outcomes, "the second ask met the person's no, not a fresh park").toEqual(["parked", "no"]);
    expect(await census(v.idbName), "a refused clear writes nothing").toEqual(sealedCensus);
    expect((await readBrowserCustody(v.idbName)).reading).toBe("sealed");

    // The first ask parks: the act abandons and writes nothing.
    const door = parkedDoor();
    expect(await clearBrowserCustody(v.idbName, [PASS], door.door)).toEqual({ reading: "asks", question: CLEAR_CUSTODY_QUESTION });
    expect(door.asked).toEqual([CLEAR_CUSTODY_QUESTION]);
    expect(await census(v.idbName), "the parked ask wrote nothing").toEqual(sealedCensus);
    expect((await readBrowserCustody(v.idbName)).reading).toBe("sealed");

    // The human answers yes; the handler runs again and the door returns true once.
    door.answerYes();
    const cleared = await clearBrowserCustody(v.idbName, [PASS], door.door);
    expect(door.outcomes).toEqual(["parked", "yes"]);
    expect(cleared.reading).toBe("cleared");
    if (cleared.reading === "cleared") expect([...cleared.cleared].sort()).toEqual([...CUSTODY_RECORDS]);

    const after = await census(v.idbName);
    expect(after[CUSTODY_TREE_RECORD], "the slot tree left").toBeUndefined();
    expect(Object.keys(after).filter((k) => k.startsWith(SEALED_RECORD_PREFIX)), "no sealed record stands").toEqual([]);
    expect(await recordOf(v.idbName, "secret-home")).toEqual(v.floor);
    expect(await vesselKeyOf(v.idbName), "the vessel key never left bootstrap").toEqual(v.key);
    expect(await recordOf(v.idbName, "walk/main")).toEqual(v.main);
    expect(await recordOf(v.idbName, "walk/a")).toEqual(v.side);
    expect(after["catalog-url"]).toBe(sealedCensus["catalog-url"]);
    expect(await readBrowserCustody(v.idbName)).toEqual({ reading: "clear" });
    expect(hex(await placeSeed(v.idbName))).toBe(hex(v.seed));
  });

  test("BC8 while unlocked a save re-seals, opens to the new bytes, and lands no clear record", async () => {
    const v = await plantedVessel("reseal");
    await sealBrowserKeystore(v.idbName, PASS);
    const standing = (await census(v.idbName))["sealed/walk/main"];
    const next = walkRecord();
    await saveMainWalk(v.idbName, next);
    const after = await census(v.idbName);
    expect(after["sealed/walk/main"], "the sealed record moved").not.toBe(standing);
    expect(startsWithMagic(await recordOf(v.idbName, "sealed/walk/main"))).toBe(true);
    expect(after["walk/main"], "no clear record appeared").toBeUndefined();
    expect(await loadMainWalk(v.idbName)).toEqual(next);

    // The new bytes rest under the key, not in this page's memory: a fresh unlock reads them.
    lockBrowserCustody(v.idbName);
    await unlockBrowserCustody(v.idbName, [PASS]);
    expect(await loadMainWalk(v.idbName)).toEqual(next);
  });

  test("BC9 a clear custody record beside the tree refuses unsettled by name and nothing is deleted", async () => {
    const v = await plantedVessel("unsettled");
    await sealBrowserKeystore(v.idbName, PASS);
    // CONTROL: settled, the reader reads.
    expect(await loadMainWalk(v.idbName)).toEqual(v.main);

    await plant(v.idbName, "walk/main", walkRecord());
    const before = await census(v.idbName);
    await expectRefused(loadMainWalk(v.idbName), "unsettled", "walk/main");
    expect(await census(v.idbName), "nothing was deleted").toEqual(before);
  });

  test("BC10 slots bind and unbind: either passphrase opens, an unbound one opens nothing, the last one stays", async () => {
    const v = await plantedVessel("slots");
    const second = { kind: "passphrase", passphrase: "second" } as const;
    const { slot: first } = await sealBrowserKeystore(v.idbName, PASS);

    lockBrowserCustody(v.idbName);
    await expectRefused(bindBrowserCustodySlot(v.idbName, second), "sealed-locked");
    const lockedStatus = await readBrowserCustody(v.idbName);
    expect(lockedStatus.reading === "sealed" ? lockedStatus.slots.length : -1, "a refused bind bound nothing").toBe(1);
    expect(await unlockBrowserCustody(v.idbName, [PASS])).toMatchObject({ reading: "opens", slot: first });

    const { slot: other } = await bindBrowserCustodySlot(v.idbName, second);
    expect(other).not.toBe(first);
    const both = await readBrowserCustody(v.idbName);
    expect(both.reading === "sealed" ? both.slots.map((s) => s.id).sort() : []).toEqual([first, other].sort());

    lockBrowserCustody(v.idbName);
    expect(await unlockBrowserCustody(v.idbName, [second])).toMatchObject({ reading: "opens", slot: other });
    lockBrowserCustody(v.idbName);
    expect(await unlockBrowserCustody(v.idbName, [PASS])).toMatchObject({ reading: "opens", slot: first });
    expect(await loadMainWalk(v.idbName)).toEqual(v.main);

    const { rotationOffer } = await unbindBrowserCustodySlot(v.idbName, first);
    expect(typeof rotationOffer).toBe("string");
    expect(rotationOffer.length).toBeGreaterThan(0);
    lockBrowserCustody(v.idbName);
    expect(await unlockBrowserCustody(v.idbName, [PASS])).toMatchObject({ reading: "no-slot-opens" });
    expect(await unlockBrowserCustody(v.idbName, [second])).toMatchObject({ reading: "opens", slot: other });

    await expect(unbindBrowserCustodySlot(v.idbName, other)).rejects.toThrow();
    const last = await readBrowserCustody(v.idbName);
    expect(last.reading === "sealed" ? last.slots.map((s) => s.id) : []).toEqual([other]);
    lockBrowserCustody(v.idbName);
    expect(await unlockBrowserCustody(v.idbName, [second]), "the last slot still opens").toMatchObject({ reading: "opens", slot: other });
    expect(hex(await placeSeed(v.idbName))).toBe(hex(v.seed));
  });

  test("BC11 the sidecar law through the keystore port: a sidecar that does not read back lands nothing", async () => {
    const idbName = `custody-port-${crypto.randomUUID()}`;
    const io = browserKeystoreCustodyIo(idbName);

    // The port's own shape over the keystore.
    expect(await io.read("port-probe")).toBeNull();
    await io.write("port-probe", Uint8Array.of(1, 2, 3));
    expect(Array.from((await io.read("port-probe"))!)).toEqual([1, 2, 3]);
    await io.rename("port-probe", "port-probe-moved");
    expect(await io.read("port-probe")).toBeNull();
    expect((await io.list())).toContain("port-probe-moved");
    await io.remove("port-probe-moved");
    await io.remove("port-probe-moved");   // nothing standing is no fault
    expect(await io.read("port-probe-moved")).toBeNull();
    expect(await io.exclusive(async () => 7)).toBe(7);

    // A tree key of the test's own, bound under a tree the mesh writer commits through the port. The vessel's own tree key is
    // unreachable from the public surface, and none is needed: the law under test is the port's.
    const treeKey = mintTreeKey();
    const tree = await bindSlot(null, treeKey, { t: 1, pins: [{ kind: "passphrase", passphrase: "port" }] }, nobleKdf);
    const carrier = sealedCarrierOf("walk/main");
    await commitSlotTree({ io, path: CUSTODY_TREE_RECORD, expected: null, treeKey, tree, carriers: [carrier] });
    expect(await recordOf(idbName, CUSTODY_TREE_RECORD)).toBeInstanceOf(Uint8Array);

    const flipping: CustodyIo = {
      read: (p) => io.read(p), rename: (a, b) => io.rename(a, b), remove: (p) => io.remove(p),
      list: () => io.list(), exclusive: (fn) => io.exclusive(fn),
      write: (p, bytes) => {
        if (!p.endsWith(SEALING_SUFFIX)) return io.write(p, bytes);
        const torn = new Uint8Array(bytes);
        torn[torn.length - 1] = torn[torn.length - 1]! ^ 0xff;
        return io.write(p, torn);
      },
    };
    const record = walkRecord();
    const plaintext = new TextEncoder().encode(JSON.stringify(record));
    await expect(writeSealedCarrier({ io: flipping, treeKey, treePath: CUSTODY_TREE_RECORD, carrier, plaintext }))
      .rejects.toThrow(/did not read back/);
    expect(await io.read(carrier.path), "nothing landed at the carrier").toBeNull();
    expect(await io.read(`${carrier.path}${SEALING_SUFFIX}`), "the torn sidecar left").toBeNull();
    expect(await recordOf(idbName, "walk/main"), "no clear record either").toBeUndefined();

    // CONTROL: the same write through the honest port lands, at the keystore record the carrier names, and opens.
    await writeSealedCarrier({ io, treeKey, treePath: CUSTODY_TREE_RECORD, carrier, plaintext });
    expect(startsWithMagic(await recordOf(idbName, carrier.path))).toBe(true);
    const opened = await openSealedCarrier({ io, treeKey, carrier });
    expect(opened.reading).toBe("opens");
    if (opened.reading === "opens") expect(hex(opened.plaintext)).toBe(hex(plaintext));

    // The browser reader opens what the mesh writer sealed, once its passphrase unlocks this page.
    await expectRefused(loadMainWalk(idbName), "sealed-locked");
    expect(await unlockBrowserCustody(idbName, [{ kind: "passphrase", passphrase: "port" }])).toMatchObject({ reading: "opens" });
    expect(await loadMainWalk(idbName)).toEqual(record);
  });

  test("BC12 THE REOPEN: a sealed, locked vessel refuses its boot; unlocked, it reads its bytes and boots", async () => {
    const idbName = await foundHalted();
    const seed = await placeSeed(idbName);
    const group = await foundedGroupOf(idbName);
    const atom = (await readKeystoreRecord(idbName, `face-atom/${group}`)) as Uint8Array;
    expect(atom.byteLength, "the founded face rests its atom seed under its own tree").toBeGreaterThan(0);

    const standing = await readBrowserCustody(idbName);
    expect(standing.reading).toBe("sealed");
    const slot = standing.reading === "sealed" ? standing.slots[0]!.id : "";
    lockBrowserCustody(idbName);
    const lockedCensus = await census(idbName);

    // The locked boot refuses before its catalog and writes nothing into the keystore.
    await pageLetsGo(idbName);
    const lockedPhases: string[] = [];
    await expectRefused(
      openBrowserVessel(vesselOptions({ idbName, onPhase: (p: string) => { lockedPhases.push(p); if (p === "catalog-ready") throw new BootHalted(); } })),
      "sealed-locked",
    );
    expect(lockedPhases, "the refusal lands before the catalog").not.toContain("catalog-ready");
    expect(await census(idbName), "the refused boot minted and wrote nothing").toEqual(lockedCensus);

    expect(await unlockBrowserCustody(idbName, [FIXTURE_PASS])).toMatchObject({ reading: "opens", slot });
    expect(hex(await placeSeed(idbName))).toBe(hex(seed));
    expect(await readKeystoreRecord(idbName, `face-atom/${group}`)).toEqual(atom);

    // The same boot, unlocked, opens its bytes. A founding that halted once its face stood keeps that face: the boot record names it. A
    // face founded beside it takes a ward of its own: the halted face's ward stands byte-equal, and neither record names the other. CONTROL for BC12b: the halted face stands named in the index (a live tree), so the founding's sweep leaves its ward whole.
    const haltedWard = await wardCensus(idbName);
    const haltedTrees = [...new Set(Object.keys(haltedWard).map(wardRootTreeOf).filter((t) => t !== null))];
    expect(haltedTrees, "the halted founding's ward files under its face's tree").toHaveLength(1);
    expect(await readBrowserVesselFaces(idbName), "the halted founding left its face standing").toEqual([group]);
    await pageLetsGo(idbName);
    await bindSyntheticBrowserCustodySlot(idbName);
    const phases: string[] = [];
    const reboot = await settleOf(openBrowserVessel(vesselOptions({
      idbName, foundFace: { beside: [group] }, faceCard: testCardAsk, faceName: "moth", askWardRoute: fixtureWardDialog, onPhase: (p: string) => { phases.push(p); if (p === "catalog-ready") throw new BootHalted(); },
    })));
    expect(reboot, String(reboot)).toBeInstanceOf(BootHalted);
    const after = await wardCensus(idbName);
    for (const [record, bytes] of Object.entries(haltedWard)) expect(after[record], `CONTROL: ${record} survives the second founding byte-equal`).toBe(bytes);
    const trees = [...new Set(Object.keys(after).map(wardRootTreeOf).filter((t) => t !== null))];
    expect(trees, "the second founding stands a ward of its own").toHaveLength(2);
    expect(hex(await placeSeed(idbName)), "the same identity stood").toBe(hex(seed));
  });

  test("BC12b RED a founding torn before its ceremony named the face re-founds after a reload over one ward and no orphan record", async () => {
    const idbName = `custody-torn-${crypto.randomUUID()}`;
    await generateOrLoadBrowserVesselIdentity(idbName);
    // THE TORN FOUNDING: the founder face stood unnamed and its root minted under its ward; the ceremony never named the face.
    const torn = await bindSyntheticBrowserCustodySlot(idbName);
    await landTestBrowserRoot(idbName, 0, FIXTURE_WARD, torn);
    const tornTree = await wornFaceTreeOf(idbName);
    expect(tornTree, "the torn ward files under the unnamed founder's tree").not.toBeNull();
    expect(Object.keys(await wardCensus(idbName)).map(wardRootTreeOf), "the torn mint's records name that tree").toContain(tornTree);
    expect(await listBrowserPersonaRoots(idbName), "the torn mint left its roster line").toHaveLength(1);
    // THE RELOAD: this thread's seat of the unnamed face and the place unlock leave with the page; no index names the tree.
    lockFaceCustody(idbName, torn);
    lockBrowserCustody(idbName);
    await unlockBrowserCustody(idbName, [FIXTURE_PASS]);
    await pageLetsGo(idbName);
    await bindSyntheticBrowserCustodySlot(idbName);
    const reboot = await settleOf(openBrowserVessel(vesselOptions({
      idbName, foundFace: true, faceCard: testCardAsk, faceName: "gecko", askWardRoute: fixtureWardDialog, onPhase: (p: string) => { if (p === "catalog-ready") throw new BootHalted(); },
    })));
    expect(reboot, String(reboot)).toBeInstanceOf(BootHalted);
    const trees = [...new Set(Object.keys(await wardCensus(idbName)).map(wardRootTreeOf).filter((t) => t !== null))];
    expect(trees, "one ward stands").toHaveLength(1);
    expect(trees[0], "a fresh founder's tree files it, never the torn one").not.toBe(tornTree);
    expect(await listBrowserPersonaRoots(idbName), "one roster line stands").toHaveLength(1);
  });

  test("BC13 the settle arms: an equal clear record settles on unlock; a different one stays unsettled, both records intact", async () => {
    const v = await plantedVessel("settle");
    await sealBrowserKeystore(v.idbName, PASS);
    lockBrowserCustody(v.idbName);
    const sealedArchive = (await census(v.idbName))["sealed/walk/main"];

    // EQUAL: the clear records match what the seal holds.
    await plant(v.idbName, "walk/main", { ...v.main });
    await plant(v.idbName, "secret-home", Uint8Array.from(v.floor));
    await expectRefused(loadMainWalk(v.idbName), "unsettled", "walk/main");   // CONTROL: the plant is seen
    const eq = await unlockBrowserCustody(v.idbName, [PASS]);
    expect(eq.reading).toBe("opens");
    if (eq.reading === "opens") {
      expect([...eq.settled].sort()).toEqual(["secret-home", "walk/main"]);
      expect(eq.unsettled).toEqual([]);
    }
    expect(await recordOf(v.idbName, "walk/main"), "the equal clear record left").toBeUndefined();
    expect(await recordOf(v.idbName, "secret-home"), "the equal secret-home record left").toBeUndefined();
    expect((await census(v.idbName))["sealed/walk/main"], "the seal it met stays").toBe(sealedArchive);
    expect(await loadMainWalk(v.idbName)).toEqual(v.main);

    // DIFFERENT: nothing chooses between two values.
    lockBrowserCustody(v.idbName);
    await plant(v.idbName, "walk/main", walkRecord());
    const before = await census(v.idbName);
    const diff = await unlockBrowserCustody(v.idbName, [PASS]);
    expect(diff.reading).toBe("opens");
    if (diff.reading === "opens") {
      expect(diff.settled).toEqual([]);
      expect(diff.unsettled.map((u) => u.record)).toEqual(["walk/main"]);
      expect(typeof diff.unsettled[0]!.why).toBe("string");
      expect(diff.unsettled[0]!.why.length).toBeGreaterThan(0);
    }
    expect(await census(v.idbName), "both records stand byte-identical").toEqual(before);
    await expectRefused(loadMainWalk(v.idbName), "unsettled", "walk/main");
  });

  test("BC14 a locked, empty-sealed keystore refuses the vessel key's mint; nothing moves", async () => {
    const idbName = `custody-empty-locked-${crypto.randomUUID()}`;
    await sealBrowserKeystore(idbName, PASS);
    lockBrowserCustody(idbName);
    const before = await census(idbName);
    const markerBefore = await readBrowserIdentityContinuity(idbName);

    await expect(placeSeed(idbName), "no vessel key stands").rejects.toThrow(/vessel-key absent/);
    await expectRefused(generateOrLoadBrowserVesselIdentity(idbName), "sealed-locked");
    expect(await census(idbName), "no mint landed").toEqual(before);
    expect(await readBrowserIdentityContinuity(idbName), "the continuity record stands").toBe(markerBefore);

    // CONTROL: unlocked, the same mint lands, clear in bootstrap.
    await unlockBrowserCustody(idbName, [PASS]);
    await generateOrLoadBrowserVesselIdentity(idbName);
    expect(await vesselKeyOf(idbName)).toMatchObject({ signingKey: expect.any(String) });
    expect(await readBrowserIdentityContinuity(idbName)).toBe("founded");
  });

  test("BC15 the refusal readings: torn-without-tree, tree-unreadable, record-unopened, each writing nothing", async () => {
    const other = await plantedVessel("other");
    await sealBrowserKeystore(other.idbName, { kind: "passphrase", passphrase: "another vessel" });
    const foreignFrame = (await recordOf(other.idbName, "sealed/walk/main")) as Uint8Array;
    expect(startsWithMagic(foreignFrame)).toBe(true);

    // torn-without-tree: a sealed record and no tree.
    const torn = `custody-torn-${crypto.randomUUID()}`;
    expect(await loadMainWalk(torn)).toBeUndefined();   // CONTROL: before the plant, it reads absent
    expect(await readBrowserCustody(torn)).toEqual({ reading: "clear" });
    await plant(torn, "sealed/walk/main", new Uint8Array(foreignFrame));
    const tornBefore = await census(torn);
    await expectRefused(loadMainWalk(torn), "torn-without-tree", "walk/main");
    await expectRefused(saveMainWalk(torn, walkRecord()), "torn-without-tree", "walk/main");
    expect((await readBrowserCustody(torn)).reading).toBe("unreadable");
    expect(await census(torn)).toEqual(tornBefore);

    // tree-unreadable: garbage bytes at the tree record.
    const garbage = `custody-garbage-${crypto.randomUUID()}`;
    expect(await readBrowserCustody(garbage)).toEqual({ reading: "clear" });   // CONTROL
    await plant(garbage, CUSTODY_TREE_RECORD, Uint8Array.of(0xde, 0xad, 0xbe, 0xef));
    const garbageBefore = await census(garbage);
    await expectRefused(loadMainWalk(garbage), "tree-unreadable");
    await expectRefused(readKeystoreRecord(garbage, "secret-home"), "tree-unreadable");
    await expectRefused(saveMainWalk(garbage, walkRecord()), "tree-unreadable");
    expect((await readBrowserCustody(garbage)).reading).toBe("unreadable");
    expect(await census(garbage)).toEqual(garbageBefore);

    // record-unopened: another vessel's frame in this vessel's sealed record, read while unlocked.
    const v = await plantedVessel("unopened");
    await sealBrowserKeystore(v.idbName, PASS);
    expect(await loadMainWalk(v.idbName)).toEqual(v.main);   // CONTROL: its own frame opens
    await plant(v.idbName, "sealed/walk/main", new Uint8Array(foreignFrame));
    const unopenedBefore = await census(v.idbName);
    await expectRefused(loadMainWalk(v.idbName), "record-unopened", "walk/main");
    expect(await census(v.idbName)).toEqual(unopenedBefore);
    expect(await readKeystoreRecord(v.idbName, "walk/a"), "the other records still open").toEqual(v.side);
  });

  test("BC16 a paper route: two of three sheets open the slot; one sheet or a passphrase does not", async () => {
    const v = await plantedVessel("paper");
    const draft = draftPaperPin({ threshold: 2, count: 3 });
    confirmPaperPin(draft, draft.sheets);   // the person types every sheet back
    const [a, b, c] = draft.sheets as [string, string, string];
    const { slot } = await sealBrowserKeystore(v.idbName, { kind: "paper", sheets: [a, b] });
    expect(await readBrowserCustody(v.idbName)).toEqual({ reading: "sealed", unlocked: true, slots: [{ id: slot, t: 1, kinds: ["paper"] }] });
    lockBrowserCustody(v.idbName);
    const before = await census(v.idbName);

    expect(await unlockBrowserCustody(v.idbName, [WRONG])).toMatchObject({ reading: "no-slot-opens" });
    expect(await unlockBrowserCustody(v.idbName, [{ kind: "paper", sheets: [c] }])).toMatchObject({ reading: "no-slot-opens" });
    expect(await census(v.idbName)).toEqual(before);
    await expectRefused(readKeystoreRecord(v.idbName, "secret-home"), "sealed-locked");

    expect(await unlockBrowserCustody(v.idbName, [{ kind: "paper", sheets: [b, c] }])).toMatchObject({ reading: "opens", slot });
    expect(await readKeystoreRecord(v.idbName, "secret-home")).toEqual(v.floor);
    expect(await loadMainWalk(v.idbName)).toEqual(v.main);
  });

  test("BC17 the door's literal true: a truthy non-boolean parks and writes nothing", async () => {
    const v = await plantedVessel("truthy");
    await sealBrowserKeystore(v.idbName, PASS);
    lockBrowserCustody(v.idbName);
    const before = await census(v.idbName);
    for (const truthy of [1, "yes", {}, Promise.resolve(true)]) {
      const door = (() => truthy) as unknown as ConfirmDoor;
      expect(await clearBrowserCustody(v.idbName, [PASS], door), String(truthy)).toEqual({ reading: "asks", question: CLEAR_CUSTODY_QUESTION });
      expect(await census(v.idbName), `${String(truthy)} wrote nothing`).toEqual(before);
    }
    expect((await readBrowserCustody(v.idbName)).reading).toBe("sealed");

    // CONTROL: literal true clears.
    expect((await clearBrowserCustody(v.idbName, [PASS], () => true)).reading).toBe("cleared");
    expect(await readBrowserCustody(v.idbName)).toEqual({ reading: "clear" });
  });

  test("BC18 a newer seal between the park and the confirm: the clear carries the newer bytes", async () => {
    const v = await plantedVessel("newer");
    await sealBrowserKeystore(v.idbName, PASS);   // the page stays unlocked
    const door = parkedDoor();
    expect(await clearBrowserCustody(v.idbName, [PASS], door.door)).toEqual({ reading: "asks", question: CLEAR_CUSTODY_QUESTION });

    // While the question parks, this page re-seals a newer walk record.
    const newer = walkRecord();
    await saveMainWalk(v.idbName, newer);
    expect(await loadMainWalk(v.idbName)).toEqual(newer);

    door.answerYes();
    const cleared = await clearBrowserCustody(v.idbName, [PASS], door.door);
    expect(cleared.reading).toBe("cleared");
    expect(await recordOf(v.idbName, "walk/main"), "the newer record rests in the clear").toEqual(newer);
    expect(await recordOf(v.idbName, "walk/a")).toEqual(v.side);
    expect(await readBrowserCustody(v.idbName)).toEqual({ reading: "clear" });
  });

  test("BC19 a clear holds the record doors until each value rests in the clear", async () => {
    const v = await plantedVessel("clear-race");
    await sealBrowserKeystore(v.idbName, PASS);
    await unlockBrowserCustody(v.idbName, [PASS]);

    // Hold the mesh writer at the first removal after the clear record lands. Readers meet the handoff while it stands.
    const request = navigator.locks.request.bind(navigator.locks);
    let release!: () => void;
    let reached!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const parked = new Promise<void>((resolve) => { reached = resolve; });
    let held = false;
    const spy = vi.spyOn(navigator.locks, "request").mockImplementation((async (
      name: string, options: LockOptions, callback: (lock: Lock | null) => unknown,
    ) => {
      if (!held && name === `lares:custody:${v.idbName}` && await recordOf(v.idbName, "walk/main") !== undefined) {
        held = true;
        reached();
        await gate;
      }
      return request(name, options, callback);
    }) as LockManager["request"]);

    let clearing: Promise<unknown> | undefined;
    try {
      clearing = clearBrowserCustody(v.idbName, [PASS], () => true);
      await parked;
      const reads: Promise<unknown>[] = [];
      let settledEarly = 0;
      const track = (read: Promise<unknown>) => { read.then(() => { settledEarly++; }, () => { settledEarly++; }); return read; };
      for (let i = 0; i < 25; i++) {
        reads.push(track(readKeystoreRecord(v.idbName, "secret-home")));
        reads.push(track(readKeystoreRecord(v.idbName, "walk/main")));
        if (i % 5 === 4) await new Promise<void>((resolve) => setTimeout(resolve, 0));
      }
      await new Promise<void>((resolve) => setTimeout(resolve, 50));
      // The readers WAIT: none settles while the clear stands midway.
      expect(settledEarly, "a read settled while the clear stood midway").toBe(0);
      release();
      expect(await clearing).toMatchObject({ reading: "cleared" });
      const answers = await Promise.allSettled(reads);
      for (let i = 0; i < answers.length; i++) {
        const answer = answers[i]!;
        expect(answer.status, `read ${i} refused during the clear`).toBe("fulfilled");
        if (answer.status === "fulfilled") expect(answer.value).toEqual(i % 2 === 0 ? v.floor : v.main);
      }
    } finally {
      release();
      spy.mockRestore();
      await clearing?.catch(() => undefined);
    }
  });

  test("BC20 a torn replacement sidecar leaves the standing sealed value byte-identical", async () => {
    const idbName = `custody-replace-${crypto.randomUUID()}`;
    const io = browserKeystoreCustodyIo(idbName);
    const treeKey = mintTreeKey();
    const tree = await bindSlot(null, treeKey, { t: 1, pins: [{ kind: "passphrase", passphrase: "replace" }] }, nobleKdf);
    const carrier = sealedCarrierOf("walk/main");
    await commitSlotTree({ io, path: CUSTODY_TREE_RECORD, expected: null, treeKey, tree, carriers: [carrier] });
    const a = walkRecord();
    await writeSealedCarrier({ io, treeKey, treePath: CUSTODY_TREE_RECORD, carrier, plaintext: new TextEncoder().encode(JSON.stringify(a)) });
    const before = (await io.read(carrier.path))!;

    const flipping: CustodyIo = {
      read: (p) => io.read(p), rename: (a, b) => io.rename(a, b), remove: (p) => io.remove(p),
      list: () => io.list(), exclusive: (fn) => io.exclusive(fn),
      write: (p, bytes) => {
        if (!p.endsWith(SEALING_SUFFIX)) return io.write(p, bytes);
        const torn = new Uint8Array(bytes);
        torn[torn.length - 1] = torn[torn.length - 1]! ^ 0xff;
        return io.write(p, torn);
      },
    };
    const b = walkRecord();
    await expect(writeSealedCarrier({ io: flipping, treeKey, treePath: CUSTODY_TREE_RECORD, carrier, plaintext: new TextEncoder().encode(JSON.stringify(b)) }))
      .rejects.toThrow(/did not read back/);
    expect(hex((await io.read(carrier.path))!), "the standing seal keeps its exact bytes").toBe(hex(before));
    expect(await io.read(`${carrier.path}${SEALING_SUFFIX}`), "the torn sidecar left").toBeNull();
    expect(await unlockBrowserCustody(idbName, [{ kind: "passphrase", passphrase: "replace" }])).toMatchObject({ reading: "opens" });
    expect(await readKeystoreRecord(idbName, "walk/main")).toEqual(a);
  });

  test("BC21 the clear asks its question with the act lock free", async () => {
    const v = await plantedVessel("clear-question");
    await sealBrowserKeystore(v.idbName, PASS);
    await unlockBrowserCustody(v.idbName, [PASS]);
    let free: Promise<boolean> | undefined;
    const door: ConfirmDoor = () => {
      // A door that waits on a person must hold no other tab's record doors: the act lock stands free while it asks.
      free = navigator.locks.request(`lares:custody-act:${v.idbName}`, { mode: "exclusive", ifAvailable: true }, (lock) => lock !== null) as Promise<boolean>;
      return true;
    };
    expect(await clearBrowserCustody(v.idbName, [PASS], door)).toMatchObject({ reading: "cleared" });
    expect(await free, "the act lock stood free while the door asked").toBe(true);
    // CONTROL: the same probe from inside a held act lock reads it taken.
    const taken = await navigator.locks.request(`lares:custody-act:${v.idbName}`, { mode: "exclusive" }, () =>
      navigator.locks.request(`lares:custody-act:${v.idbName}`, { mode: "exclusive", ifAvailable: true }, (lock) => lock !== null));
    expect(taken).toBe(false);
  });

  test("BC22 a root mint needs a worn face with a bound tree and changes no keystore byte", async () => {
    const v = await plantedVessel("root-no-slot");
    // CONTROL: the device key minted before any slot was bound.
    expect(v.key.signingKey).toBeDefined();
    await sealBrowserKeystore(v.idbName, PASS);
    const before = await census(v.idbName);
    // THE WARD MINT'S FACE GATE: a sealed place tree alone mints no root; the mint asks the face this vessel wears.
    const faceAbsent = await settleOf(landTestBrowserRoot(v.idbName, 0, FIXTURE_WARD));
    expect(faceAbsent, String(faceAbsent)).toBeInstanceOf(FaceCustodyRefused);
    expect((faceAbsent as FaceCustodyRefused).reading).toBe("face-absent");
    // A worn face whose tree does not stand refuses by name.
    wearFaceOfVessel(v.idbName, "group-no-tree");
    const noTree = await settleOf(landTestBrowserRoot(v.idbName, 0, FIXTURE_WARD));
    expect(noTree, String(noTree)).toBeInstanceOf(FaceCustodyRefused);
    expect((noTree as FaceCustodyRefused).reading).toBe("no-custody-slot");
    await expectRefused(landTestBrowserRoot(v.idbName, 1, FIXTURE_WARD), "face-names-a-handle");
    expect(await census(v.idbName)).toEqual(before);
    expect(await listBrowserPersonaRoots(v.idbName)).toEqual([]);
  });

  test("BC22c a second face makes its own root while the house goes on wearing the first", async () => {
    const v = await plantedVessel("root-beside");
    await sealBrowserKeystore(v.idbName, PASS);
    const first = await bindSyntheticBrowserCustodySlot(v.idbName);
    wearFaceOfVessel(v.idbName, first);
    await landTestBrowserRoot(v.idbName, 0, FIXTURE_WARD, first);
    await nameFace(v.idbName, first, "group-first");
    await listFace(v.idbName, "group-first");
    wearFaceOfVessel(v.idbName, "group-first");
    const kept = await loadBrowserPersonaRootSeed(v.idbName, 0, FIXTURE_WARD);
    const { face: making } = await standUnnamedFace(v.idbName, PASS);
    expect(await browserPersonaRootHeld(v.idbName, 0, making)).toBe(false);
    await landTestBrowserRoot(v.idbName, 0, FIXTURE_WARD, making);
    expect(await browserPersonaRootHeld(v.idbName, 0, making)).toBe(true);
    expect(faceOfVessel(v.idbName)).toBe("group-first");
    expect(await loadBrowserPersonaRootSeed(v.idbName, 0, FIXTURE_WARD)).toEqual(kept);
    expect(await loadBrowserPersonaRootSeed(v.idbName, 0, FIXTURE_WARD, making)).not.toEqual(kept);
  });

  test("BC22b a root mint names the face it mints for: a face the session does not wear refuses, the founder face mints (CONTROL)", async () => {
    const v = await plantedVessel("root-unworn");
    await sealBrowserKeystore(v.idbName, PASS);
    const founder = await bindSyntheticBrowserCustodySlot(v.idbName, "group-beside");
    const before = await census(v.idbName);
    // A face whose tree stands, but the session wears another: the ward mint refuses before any ward binds.
    const unworn = await settleOf(landTestBrowserRoot(v.idbName, 0, FIXTURE_WARD, "group-beside"));
    expect(unworn, String(unworn)).toBeInstanceOf(FaceCustodyRefused);
    expect((unworn as FaceCustodyRefused).reading).toBe("face-not-worn");
    // A worn face this thread holds no key for (locked) refuses before the ward binds.
    wearFaceOfVessel(v.idbName, "group-beside");
    lockFaceCustody(v.idbName, "group-beside");
    const locked = await settleOf(landTestBrowserRoot(v.idbName, 0, FIXTURE_WARD, "group-beside"));
    expect(locked, String(locked)).toBeInstanceOf(FaceCustodyRefused);
    expect((locked as FaceCustodyRefused).reading).toBe("face-locked");
    expect(await census(v.idbName)).toEqual(before);
    expect(await listBrowserPersonaRoots(v.idbName)).toEqual([]);
    // CONTROL: the founder face, worn and open, mints under its ward.
    wearFaceOfVessel(v.idbName, founder);
    const minted = await settleOf(landTestBrowserRoot(v.idbName, 0, FIXTURE_WARD, founder));
    expect(minted, String(minted)).not.toBeInstanceOf(Error);
    expect(await listBrowserPersonaRoots(v.idbName)).toEqual([0]);
  });

  test("BC23 a bound slot keeps the roster in its sealed carrier and the root under its face's ward alone", async () => {
    const v = await plantedVessel("root-sealed");
    await sealBrowserKeystore(v.idbName, PASS);
    await bindSyntheticBrowserCustodySlot(v.idbName);
    // CONTROL: an unlocked slot already opens the device seed.
    expect(await placeSeed(v.idbName)).toEqual(v.seed);
    expect((await landTestBrowserRoot(v.idbName, 0, FIXTURE_WARD)).created).toBe(true);
    expect(await listBrowserPersonaRoots(v.idbName)).toEqual([0]);
    expect(await recordOf(v.idbName, "persona-root-roster")).toBeUndefined();
    expect(startsWithMagic(await recordOf(v.idbName, "sealed/persona-root-roster"))).toBe(true);
    for (const record of ["persona-root-h0", "sealed/persona-root-h0"]) expect(await recordOf(v.idbName, record), record).toBeUndefined();
    expect(startsWithMagic(await recordOf(v.idbName, `ward/root/${await wornFaceTreeOf(v.idbName)}/persona-root`)), "the root is no tree-key seal").toBe(false);
    expect(new TextDecoder().decode((await recordOf(v.idbName, `ward/root/${await wornFaceTreeOf(v.idbName)}/persona-root`) as Uint8Array).subarray(0, 15))).toBe("lares-ward-seal");
  });

  test("BC24 a locked keystore refuses the root's roster before any ward opens, and unlock returns its seed under the ward route", async () => {
    const v = await plantedVessel("root-locked");
    await sealBrowserKeystore(v.idbName, PASS);
    await bindSyntheticBrowserCustodySlot(v.idbName);
    await landTestBrowserRoot(v.idbName, 0, FIXTURE_WARD);
    const seed = await loadBrowserPersonaRootSeed(v.idbName, 0, FIXTURE_WARD);
    // CONTROL: the unlocked root reads the same seed twice.
    expect(await loadBrowserPersonaRootSeed(v.idbName, 0, FIXTURE_WARD)).toEqual(seed);
    lockBrowserCustody(v.idbName);
    const before = await census(v.idbName);
    await expectRefused(loadBrowserPersonaRootSeed(v.idbName, 0, FIXTURE_WARD), "sealed-locked", "persona-root-roster");
    expect(await census(v.idbName)).toEqual(before);
    expect((await unlockBrowserCustody(v.idbName, [PASS])).reading).toBe("opens");
    expect(await loadBrowserPersonaRootSeed(v.idbName, 0, FIXTURE_WARD)).toEqual(seed);
  });

  test("BC25 a confirmed clear returns the roster to its clear record and leaves the root under its ward, byte for byte", async () => {
    const v = await plantedVessel("root-clear");
    await sealBrowserKeystore(v.idbName, PASS);
    await bindSyntheticBrowserCustodySlot(v.idbName);
    const root = await landTestBrowserRoot(v.idbName, 0, FIXTURE_WARD);
    const seed = await loadBrowserPersonaRootSeed(v.idbName, 0, FIXTURE_WARD);
    const warded = await recordOf(v.idbName, `ward/root/${await wornFaceTreeOf(v.idbName)}/persona-root`);
    // CONTROL: before clear the roster stands sealed.
    expect(startsWithMagic(await recordOf(v.idbName, "sealed/persona-root-roster"))).toBe(true);
    expect((await clearBrowserCustody(v.idbName, [PASS], () => true)).reading).toBe("cleared");
    expect(await recordOf(v.idbName, "persona-root-roster")).toEqual({ roots: [{ tree: await wornFaceTreeOf(v.idbName), verifyingKey: root.verifyingKey }] });
    expect(await recordOf(v.idbName, "sealed/persona-root-roster")).toBeUndefined();
    for (const record of ["persona-root-h0", "sealed/persona-root-h0"]) expect(await recordOf(v.idbName, record), record).toBeUndefined();
    expect(await recordOf(v.idbName, `ward/root/${await wornFaceTreeOf(v.idbName)}/persona-root`)).toEqual(warded);
    expect(await loadBrowserPersonaRootSeed(v.idbName, 0, FIXTURE_WARD)).toEqual(seed);
  });

  test("BC27 a fresh schema stands the present stores and rests no worn-face pointer", async () => {
    const idbName = `custody-schema-${crypto.randomUUID()}`;
    const db = await openVesselIdb(idbName);
    try {
      for (const store of ["keystore", "bootstrap", "anchors", "anchor-roster", "fleet-join"]) expect(db.objectStoreNames.contains(store)).toBe(true);   // CONTROL
      expect(db.objectStoreNames.contains("active-persona")).toBe(false);
    } finally { db.close(); }
  });

  test("BC28 the worn face is session state of one tab: it rests in no store", async () => {
    const idbName = `custody-worn-session-${crypto.randomUUID()}`;
    await bindSyntheticBrowserCustodySlot(idbName);
    await landTestBrowserRoot(idbName, 0, FIXTURE_WARD);
    const vault = await makeBrowserIdbPersonaVault(idbName);
    await vault.selector.save!(0);
    expect(await vault.selector.load()).toBe(0);
    const db = await openVesselIdb(idbName);
    try { expect(db.objectStoreNames.contains("active-persona")).toBe(false); } finally { db.close(); }
    forgetWornFaceOfTab(idbName);                                              // the tab reloads
    expect(await vault.selector.load(), "one root held is the face worn again").toBe(0);
  });

  test("BC28b CONTROL: one root held is the face worn", async () => {
    const idbName = `custody-worn-one-root-${crypto.randomUUID()}`;
    await bindSyntheticBrowserCustodySlot(idbName);
    expect(await (await makeBrowserIdbPersonaVault(idbName)).selector.load(), "no root held, none worn").toBeUndefined();
    await landTestBrowserRoot(idbName, 0, FIXTURE_WARD);
    expect(await (await makeBrowserIdbPersonaVault(idbName)).selector.load()).toBe(0);
  });
});

describe("the ward refuses a passkey path to a warded root (line 7, S2)", () => {
  test("RED: a PRF seed wrap refuses over a face whose own tree stands `ward-passkey-refused`; CONTROL: a face with no tree keeps the opt-in wrap door", async () => {
    const { writeBrowserSeedWrap } = await import("../src/browser-vessel-identity.js");
    const { bindFirstFaceSlot } = await import("../src/browser-face-custody.js");
    const idbName = `lares:wrap-${globalThis.crypto.randomUUID()}`;
    const warded = `pg-wrap-${globalThis.crypto.randomUUID()}`;
    await bindFirstFaceSlot(idbName, warded, { kind: "passphrase", passphrase: "a warded face" });
    const wrap = { keyClass: "relation", info: "x", nonce: "00", wrapped: "00" } as never;
    await expect(writeBrowserSeedWrap(idbName, warded, wrap)).rejects.toThrow(/ward-passkey-refused/);
    await expect(writeBrowserSeedWrap(idbName, `pg-wrap-${globalThis.crypto.randomUUID()}`, wrap)).resolves.toBeUndefined();
  });
});

describe("the ward beside a clear keystore (line 7, S2b custody read)", () => {
  test("RED: after a clear-password the keystore reads clear while a ward stands, and a PRF wrap refuses `seed-wrap-beside-ward`; CONTROL: a clear keystore with no ward record takes the wrap", async () => {
    const { writeBrowserSeedWrap } = await import("../src/browser-vessel-identity.js");
    const v = await plantedVessel("wrap-beside-ward");
    await sealBrowserKeystore(v.idbName, PASS);
    await bindSyntheticBrowserCustodySlot(v.idbName);
    await landTestBrowserRoot(v.idbName, 0, FIXTURE_WARD);
    expect((await clearBrowserCustody(v.idbName, [PASS], () => true)).reading).toBe("cleared");
    expect((await readBrowserCustody(v.idbName)).reading).toBe("clear");
    const wrap = { keyClass: "relation", info: "x", nonce: "00", wrapped: "00" } as never;
    await expect(writeBrowserSeedWrap(v.idbName, "group-wrap", wrap)).rejects.toThrow(/seed-wrap-beside-ward/);
    const bare = `lares:wrap-bare-${globalThis.crypto.randomUUID()}`;
    await expect(writeBrowserSeedWrap(bare, "group-wrap", wrap)).resolves.toBeUndefined();
  });
});
