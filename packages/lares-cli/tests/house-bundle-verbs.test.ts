/**
 * `lares export` · `lares import` — the operator's authored memory carried across a re-founding, as content.
 *
 *   C1  export -> re-found (a fresh face with the same pet-name, a new relation and a new grant) -> import --apply:
 *       every working row reads back by content key in the new face's wiki, the memory row among them; each kahua head
 *       lands once, signed under the new grant; drafts and consented temp land beside the new face's folder.
 *   C2  a second import of the same bundle lands nothing, journal or no journal.
 *   C3  the bundle holds no sensorium file and nothing from bags/daemon; the manifest counts
 *       what the daemon bag leaves behind; faces key by pet-name and no face relation rides the bundle.
 *   C4  a tampered byte, an unlisted file or an unsafe path refuses before any write.
 *   C5  a dest inside the house root or the workspace refuses; an unsettled census refuses unless --accept-omissions
 *       names the bundle partial, and then the manifest records each omission.
 *   C6  a bundle face with no matching pet-name refuses by name; two faces sharing a pet-name refuse, on either side.
 *   C7  a diverged id stands off (working through the gate, kahua by body digest) and never overwrites.
 *   C8  preview writes nothing; a re-declare row replays as fresh acts on an unnamed face.
 */
import { plantKeptSeat } from "./support/kept-seat.js";
import { checkHouseTeardown } from "./support/check-house-teardown.js";
import { closeScratch, openScratch, type Scratch } from "../../lararium-node/tests/support/scratch-fixture.js";
import { describe, test, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdirSync, mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync, readdirSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { createHash } from "node:crypto";
import { repoRoot } from "@lararium/mesh/node";
import { kapaeShadowBody, SyncedTree } from "@lararium/node";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { daemonFaceCanonBag } from "@lararium/mesh/wiki-recipe";
import { scanFiles } from "../src/ingest-core.js";
import { houseExport, houseImport, bundleJournalPath, BundleRefused, faceStageRead, type BundleDoors, type BundleVesselFace } from "../src/commands/house-bundle.js";
import { BundleVerifyRefused, MANIFEST_FILE, openBundle, readBundleSeat, verifyBundle } from "../src/bundle-manifest.js";
import { openKeepSeat } from "../src/keep-seat.js";
import { TEST_ROUTE_PASSPHRASE } from "../src/offline-custody.js";
import type { CensusReading } from "../src/commands/census.js";
import type { BundleKahuaHead } from "../src/bundle-manifest.js";

// A restore opens the keep seat at the remote cost (`support/kept-seat.ts`): a case takes seconds, not milliseconds.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

const F1 = "11111111-1111-4111-8111-111111111111";
const F2 = "22222222-2222-4222-8222-222222222222";
const sha = (s: string): string => createHash("sha256").update(s).digest("hex");
const MEMORY = "lar:///ha.ka.ba/kahua/memory/heron";
const NOTE = "lar:///ha.ka.ba/notes/pond";

/** A vessel the doors reach: faces, the worn face's daemon working records, each face's kahua stage. */
class FakeVessel {
  faces: BundleVesselFace[];
  records = new Map<string, string>();
  bagRecords = new Map<string, Map<string, string>>();
  kapae = new Set<string>();
  lifts: Array<{ face: number; title: string; text: string; signer: string; parent: string | null }> = [];
  stage = new Map<number, BundleKahuaHead[]>();
  ingestCalls = 0;
  waves: Array<Parameters<BundleDoors["ingest"]>[0]> = [];
  inWikiBags: string[] = [];
  held = new Set<string>(["garden"]);
  mints: string[] = [];
  acts: string[] = [];
  census: CensusReading = { clean: true, items: [], unanswered: [] };
  constructor(faces: Array<Partial<BundleVesselFace> & { handleIndex: number }>, readonly grant: string) {
    this.faces = faces.map((f) => ({ petname: null, relation: null, handle: null, seat: false, chair: null, kahua: [], ...f }));
    for (const f of this.faces) this.stage.set(f.handleIndex, [...(f.kahua ?? [])]);
  }
  doors(): BundleDoors {
    return {
      census: async () => this.census,
      faces: async () => this.faces.map((f) => ({ ...f, kahua: [...(this.stage.get(f.handleIndex) ?? [])] })),
      tempConsented: () => ["daemon"],
      rename: async (i, petname) => { this.acts.push(`rename h${i} ${petname}`); this.faces = this.faces.map((f) => (f.handleIndex === i ? { ...f, petname } : f)); },
      declareHandle: async (i, handle) => { this.acts.push(`handle h${i} ${handle}`); this.faces = this.faces.map((f) => (f.handleIndex === i ? { ...f, handle } : f)); },
      standSeat: async (i, chair) => { this.acts.push(`seat h${i} ${chair}`); this.faces = this.faces.map((f) => (f.handleIndex === i ? { ...f, seat: true, chair } : f)); },
      heldSlugs: async () => new Set(this.held),
      mintBag: async (bag) => { this.mints.push(bag); this.held.add(bag.slice(bag.lastIndexOf("/") + 1)); },
      ingest: async (wave) => {
        this.waves.push(wave);
        const { toBag, candidates, kapae, inWiki, wiki } = wave;
        this.ingestCalls++;
        if (inWiki === true) this.inWikiBags.push(`${toBag} in ${wiki}`);
        const store = toBag === "lar:///ha.ka.ba/wikis/daemon/working" ? this.records : (this.bagRecords.get(toBag) ?? this.bagRecords.set(toBag, new Map()).get(toBag)!);
        const landed: string[] = [], conflicts: Array<{ uri: string; why: string }> = [];
        for (const c of candidates) {
          const held = store.get(c.uri);
          if (held === undefined || held === c.text) { store.set(c.uri, c.text); landed.push(c.uri); }
          else conflicts.push({ uri: c.uri, why: "no-base" });
        }
        for (const t of kapae) this.kapae.add(t);
        return { landed, conflicts, refused: [], unanswered: [], kapaeRaised: [...kapae], kapaeRefused: [] };
      },
      kahuaLift: async (face, lift) => {
        const cid = sha(`${this.grant}:${lift.title}:${lift.text}:${this.lifts.length}`);
        this.lifts.push({ face, title: lift.title, text: lift.text, signer: this.grant, parent: lift.parent });
        this.stage.get(face)!.push({ title: lift.title, cid, text: lift.text, fields: { ...lift.fields }, taint: [...lift.taint], sources: [...lift.sources] });
        return { cid };
      },
    };
  }
}

let house: Scratch;
let root: string, out: string;
const put = (rel: string, text: string): void => { const p = join(root, ...rel.split("/")); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, text); };
const tid = (title: string, text: string): string => `title: ${title}\ntype: text/vnd.tiddlywiki\n\n${text}\n`;
const head = (title: string, text: string, cid: string): BundleKahuaHead => ({ title, cid, text, fields: { tags: "memory" }, taint: [], sources: [{ title: NOTE, revision: "r1" }] });

/** The face root "hearth-one"'s pet name makes, under the projections root. */
const FACE = "projections/faces/hearth-one";

/** The house as the old founding left it: a worn face's working folder, stage, drafts, temp, a minted bag, and what never travels. */
function seedHouse(): void {
  put(`${FACE}/wikis/daemon/ha.ka.ba/kahua/memory/heron.tid`, tid(MEMORY, "remember the heron"));
  put(`${FACE}/wikis/daemon/ha.ka.ba/notes/pond.tid`, tid(NOTE, "the pond at dusk"));
  put(`${FACE}/wikis/daemon/ha.ka.ba/notes/gone.kapae`, kapaeShadowBody("lar:///ha.ka.ba/notes/gone"));
  put(`${FACE}/recovery/daemon/draft-one.tid`, tid("draft one", "half a thought"));
  put(`${FACE}/wikis/daemon/temp/scratch.tid`, tid("scratch", "a passing note"));
  put(`${FACE}/bags/kahua/ha.ka.ba/kahua/memory/heron.tid`, tid(MEMORY, "remember the heron"));
  put("projections/realms/garden/bags/garden/ha.ka.ba/garden/rose.tid", tid("lar:///ha.ka.ba/garden/rose", "a rose"));
  put("sensoriums/memory/persistence/testimony.ndjson", "{\"witness\":1}\n");
  put("hearth/vessel/store.bin", "old keys");
}

const oldVessel = (): FakeVessel => new FakeVessel([{ handleIndex: 0, petname: "hearth-one", relation: F1, handle: "Heron", seat: true, chair: "east", kahua: [head(MEMORY, "remember the heron", sha("old-cid-1"))] }], "old-grant");
/** A re-founding: the hearth cleared, persona zero founded fresh under the same pet-name, a new relation and grant. The face root
 *  leaves too, as a tear-out with no surviving projections leaves it: the bundle alone carries the face's memory back (a root
 *  that survives lays through the lay, `seed-mirrors.test.ts`). */
function refound(over: Partial<BundleVesselFace> = {}): FakeVessel {
  rmSync(join(root, "hearth"), { recursive: true, force: true });
  rmSync(join(root, FACE), { recursive: true, force: true });
  return new FakeVessel([{ handleIndex: 0, petname: "hearth-one", relation: F2, ...over }], "new-grant");
}

beforeEach(async () => {
  house = openScratch({ gitConfig: "private" });
  root = house.root;
  writeFileSync(join(root, ".lar-test-scratch"), "house bundle suite\n");
  await plantKeptSeat(root);
  out = join(house.home, "export", "bundle");
  mkdirSync(dirname(out));
  seedHouse();
});
afterEach(() => { closeScratch(house); });

checkHouseTeardown();

describe("the house bundle verbs", () => {
  test("★ an import over unseeded disk canon refuses by name and names the seed; a preview reads on ★", async () => {
    await houseExport(out, { acceptOmissions: false, doors: oldVessel().doors() });
    const after = refound();
    const guarded = { ...after.doors(), unseeded: () => ["sdm", "crossroads"] };
    await expect(houseImport(out, { apply: true, doors: guarded })).rejects.toThrow(/carry-canon-unseeded|stands unlaid.*lares vessel lay apply=true/);
    expect(after.waves).toEqual([]);
    await expect(houseImport(out, { apply: false, doors: guarded })).resolves.toMatchObject({ applied: false });
    // CONTROL: seeded canon (nothing unseeded) imports.
    await expect(houseImport(out, { apply: true, doors: { ...after.doors(), unseeded: () => [] } })).resolves.toMatchObject({ applied: true });
  });

  test("apply restores wave files to their mirror before ingest, including shadows", async () => {
    put("projections/realms/pond/wikis/pond/ha.ka.ba/notes/gone.kapae", kapaeShadowBody("lar:///ha.ka.ba/notes/gone"));
    await houseExport(out, { acceptOmissions: false, doors: oldVessel().doors() });
    const after = refound();
    rmSync(join(root, "projections/realms/garden/bags/garden"), { recursive: true });
    rmSync(join(root, "projections/realms/pond/wikis/pond"), { recursive: true });
    await houseImport(out, { apply: true, doors: after.doors() });
    const mirror = join(root, "projections/realms/garden/bags/garden");
    const wave = after.waves.find((w) => w.toBag === "lar:///ha.ka.ba/bags/garden")!;
    expect(wave.source).toBe(mirror);
    expect(readFileSync(join(mirror, "ha.ka.ba/garden/rose.tid"), "utf8")).toBe(tid("lar:///ha.ka.ba/garden/rose", "a rose"));
    expect(readFileSync(join(root, "projections/realms/pond/wikis/pond/ha.ka.ba/notes/gone.kapae"), "utf8")).toBe(kapaeShadowBody("lar:///ha.ka.ba/notes/gone"));
    expect(after.waves.find((w) => w.wiki === "pond")?.kapae).toContain("lar:///ha.ka.ba/notes/gone");
  });

  test("face working shadows and canon land in target face mirrors", async () => {
    const gone = "lar:///ha.ka.ba/memory/gone", canon = "lar:///ha.ka.ba/memory/canon";
    put(`${FACE}/wikis/daemon/ha.ka.ba/memory/gone.kapae`, kapaeShadowBody(gone));
    put(`${FACE}/bags/daemon/ha.ka.ba/memory/canon.tid`, tid(canon, "canon memory"));
    const { manifest } = await houseExport(out, { acceptOmissions: false, doors: oldVessel().doors() });
    expect(manifest.rows.some((r) => r.layer === "kapae" && r.title === gone)).toBe(true);
    expect(manifest.rows.some((r) => r.layer === "daemon-canon" && r.title === canon)).toBe(true);
    const after = refound();
    const result = await houseImport(out, { apply: true, doors: after.doors() });
    expect(after.kapae.has(gone)).toBe(true);
    expect(result.tallies.kapae.landed).toBe(2);
    expect(after.bagRecords.get(daemonFaceCanonBag(F2))?.get(canon)).toBe(tid(canon, "canon memory"));
    expect(result.tallies.faceCanon.landed).toBe(1);
    expect(after.waves.find((w) => w.toBag === daemonFaceCanonBag(F2))?.source).toBe(join(root, `${FACE}/bags/daemon`));
    expect(after.waves.find((w) => w.toBag === "lar:///ha.ka.ba/wikis/daemon/working")?.source).toBe(join(root, `${FACE}/wikis/daemon`));
    expect(readFileSync(join(root, `${FACE}/wikis/daemon/ha.ka.ba/memory/gone.kapae`), "utf8")).toBe(kapaeShadowBody(gone));
  });

  test("a mirror file holding a different record is left as it stands, and the row rides on to INGEST's three-way gate — no byte-drift conflict", async () => {
    await houseExport(out, { acceptOmissions: false, doors: oldVessel().doors() });
    const after = refound();
    const path = join(root, "projections/realms/garden/bags/garden/ha.ka.ba/garden/rose.tid");
    writeFileSync(path, tid("lar:///ha.ka.ba/garden/rose", "another rose"));
    after.bagRecords.set("lar:///ha.ka.ba/bags/garden", new Map([["lar:///ha.ka.ba/garden/rose", tid("lar:///ha.ka.ba/garden/rose", "another rose")]]));
    const result = await houseImport(out, { apply: true, doors: after.doors() });
    expect(readFileSync(path, "utf8")).toBe(tid("lar:///ha.ka.ba/garden/rose", "another rose"));           // nothing wrote over it
    expect(after.waves.flatMap((w) => w.candidates).some((c) => c.uri === "lar:///ha.ka.ba/garden/rose")).toBe(true);
    // INGEST decided: the records here say something else, so the gate stands it off (never the bytes alone).
    expect(result.tallies.bag.stoodOff).toEqual(["lar:///ha.ka.ba/garden/rose (no-base)"]);
  });

  test("G2 — a mirror file holding the SAME record in another framing reads already landed: no conflict, no wave", async () => {
    await houseExport(out, { acceptOmissions: false, doors: oldVessel().doors() });
    const after = refound();
    const path = join(root, "projections/realms/garden/bags/garden/ha.ka.ba/garden/rose.tid");
    // The same fields in another order and without the projector's trailing newline: one record, other bytes.
    writeFileSync(path, "type: text/vnd.tiddlywiki\ntitle: lar:///ha.ka.ba/garden/rose\n\na rose");
    const preview = await houseImport(out, { apply: false, doors: after.doors() });
    expect(preview.tallies.bag).toMatchObject({ already: 1, planned: 0, stoodOff: [] });
    const result = await houseImport(out, { apply: true, doors: after.doors() });
    expect(result.tallies.bag).toMatchObject({ already: 1, landed: 0, stoodOff: [], refused: [] });
    expect(after.waves.flatMap((w) => w.candidates).some((c) => c.uri === "lar:///ha.ka.ba/garden/rose")).toBe(false);
  });

  test("G3 — the preview counts `already` for rows the mirror holds byte for byte, and names an unseeded canon as a warning", async () => {
    await houseExport(out, { acceptOmissions: false, doors: oldVessel().doors() });
    const after = refound();
    // The garden mirror still holds the rose the bundle carries, byte for byte.
    const preview = await houseImport(out, { apply: false, doors: { ...after.doors(), unseeded: () => ["sdm"] } });
    expect(preview.tallies.bag).toMatchObject({ already: 1, planned: 0 });
    expect(preview.warnings).toEqual([expect.stringMatching(/^carry-canon-unseeded: the canon of sdm stands unlaid[\s\S]*lares vessel lay apply=true/)]);
    expect(after.waves).toEqual([]);
    // CONTROL: the apply still refuses by name.
    await expect(houseImport(out, { apply: true, doors: { ...after.doors(), unseeded: () => ["sdm"] } })).rejects.toThrow(/carry-canon-unseeded/);
  });

  test("G1 — the journal keys by the bundle AND the target faces: the same bundle walked onto fresh faces after a re-founding imports afresh", async () => {
    await houseExport(out, { acceptOmissions: false, doors: oldVessel().doors() });
    const first = refound();
    await houseImport(out, { apply: true, doors: first.doors() });
    expect(first.records.has(NOTE)).toBe(true);
    const manifest = JSON.parse(readFileSync(join(out, MANIFEST_FILE), "utf8")) as { bundleId: string };
    expect(existsSync(bundleJournalPath(manifest.bundleId, [F2]))).toBe(true);
    // reset -> found again: config (and its journal) stays; the face stands on a fresh relation with an empty mirror.
    const F3 = "33333333-3333-4333-8333-333333333333";
    rmSync(join(root, "projections/realms/garden/bags/garden"), { recursive: true, force: true });
    const second = refound({ relation: F3 });
    const again = await houseImport(out, { apply: true, doors: second.doors() });
    expect(second.records.has(NOTE)).toBe(true);
    expect(second.records.has(MEMORY)).toBe(true);
    expect(again.tallies.working.landed).toBeGreaterThan(0);
    expect(bundleJournalPath(manifest.bundleId, [F3])).not.toBe(bundleJournalPath(manifest.bundleId, [F2]));
  });

  test("the journal prevents repeated mirror writes and candidates", async () => {
    await houseExport(out, { acceptOmissions: false, doors: oldVessel().doors() });
    const after = refound();
    await houseImport(out, { apply: true, doors: after.doors() });
    const path = join(root, "projections/realms/garden/bags/garden/ha.ka.ba/garden/rose.tid");
    const before = readFileSync(path);
    const calls = after.waves.length;
    const { mtimeMs } = (await import("node:fs")).statSync(path);
    await houseImport(out, { apply: true, doors: after.doors() });
    expect(readFileSync(path)).toEqual(before);
    expect((await import("node:fs")).statSync(path).mtimeMs).toBe(mtimeMs);
    expect(after.waves.slice(calls).flatMap((w) => w.candidates)).toEqual([]);
  });
  test("C1 — the bundle follows active mirrors: kahua heads, drafts and temp land under the new face", async () => {
    const before = oldVessel();
    const { manifest } = await houseExport(out, { acceptOmissions: false, doors: before.doors() });
    expect(manifest.counts.working).toBeGreaterThan(0);

    const after = refound();
    const result = await houseImport(out, { apply: true, doors: after.doors() });
    expect(result.faceMap).toEqual({ "hearth-one": 0 });
    expect(after.records.has(MEMORY)).toBe(true);
    expect(after.records.has(NOTE)).toBe(true);
    expect([...after.kapae]).toEqual(["lar:///ha.ka.ba/notes/gone"]);
    // The garden mirror survived the re-founding holding the rose byte for byte, and this vessel holds the garden: an equal
    // record reads already landed (the seed laid it), so no wave carries it (G2/G3). A bag this import mints rides (C11).
    expect(result.tallies.bag).toMatchObject({ already: 1, landed: 0 });
    expect(after.waves.flatMap((w) => w.candidates).some((c) => c.uri === "lar:///ha.ka.ba/garden/rose")).toBe(false);
    expect(after.lifts).toEqual([{ face: 0, title: MEMORY, text: "remember the heron", signer: "new-grant", parent: null }]);
    expect(readFileSync(join(root, `${FACE}/recovery/daemon/draft-one.tid`), "utf8")).toBe(tid("draft one", "half a thought"));
    expect(readFileSync(join(root, `${FACE}/wikis/daemon/temp/scratch.tid`), "utf8")).toBe(tid("scratch", "a passing note"));
    // The re-declare list replayed what the fresh face did not hold yet: the Handle and the chair.
    expect(after.acts).toEqual(["handle h0 Heron", "seat h0 east"]);
    expect(Object.values(result.tallies).every((t) => t.refused.length === 0 && t.stoodOff.length === 0)).toBe(true);
  });

  test("C2 — a second import of the same bundle lands nothing, and without its journal still lands nothing new", async () => {
    await houseExport(out, { acceptOmissions: false, doors: oldVessel().doors() });
    const after = refound();
    await houseImport(out, { apply: true, doors: after.doors() });
    const records = new Map(after.records), lifts = after.lifts.length, calls = after.ingestCalls;
    const again = await houseImport(out, { apply: true, doors: after.doors() });
    expect(after.ingestCalls).toBe(calls);
    expect(after.lifts.length).toBe(lifts);
    expect(Object.values(again.tallies).every((t) => t.landed === 0 && t.planned === 0)).toBe(true);
    expect(after.acts).toEqual(["handle h0 Heron", "seat h0 east"]);

    const manifest = JSON.parse(readFileSync(join(out, MANIFEST_FILE), "utf8")) as { bundleId: string };
    rmSync(bundleJournalPath(manifest.bundleId, [F2]));
    await houseImport(out, { apply: true, doors: after.doors() });
    expect(after.records).toEqual(records);
    expect(after.lifts.length).toBe(lifts);
    expect(after.stage.get(0)!.filter((h) => h.title === MEMORY)).toHaveLength(1);
  });

  test("C3 — the bundle excludes sensoriums and daemon control files; faces key by pet-name", async () => {
    const { manifest } = await houseExport(out, { acceptOmissions: false, doors: oldVessel().doors() });
    for (const f of manifest.files) expect(f.path).not.toMatch(/sensorium|bags\/daemon|hearth/);
    const bundleText = manifest.files.map((f) => readFileSync(join(out, ...f.path.split("/")), "utf8")).join("\n") + readFileSync(join(out, MANIFEST_FILE), "utf8");
    expect(bundleText).not.toContain(F1);
    expect(manifest.faces).toEqual([{ key: "f0", petname: "hearth-one" }]);
    expect(manifest.omissions.some((o) => o.kind === "daemon-bag")).toBe(false);
    expect(manifest.counts).toMatchObject({ working: 2, kapae: 1, draft: 1, temp: 1, "kahua-carrier": 1, "kahua-head": 1, bag: 1 });
    expect(manifest.tempBytes["lar:///ha.ka.ba/wikis/daemon/temp"]).toBe(tid("scratch", "a passing note").length);
    // The re-declare list rests sealed to the keep pair; the steward's route opens the seat the bundle carries, then the roster.
    const verified = verifyBundle(out);
    const opening = await openKeepSeat(readBundleSeat(verified), [{ kind: "passphrase", passphrase: TEST_ROUTE_PASSPHRASE }]);
    if (opening.reading !== "opens") throw new Error(`the keep seat opened nothing: ${opening.reading}`);
    const redeclare = openBundle(verified, opening.secret).redeclare;
    expect(redeclare.faces).toEqual([{ face: "f0", handleIndex: 0, petname: "hearth-one", handle: "Heron", seat: true, chair: "east" }]);
  });

  test("C4 — a tampered byte, an unlisted file or an unsafe path refuses before any write", async () => {
    await houseExport(out, { acceptOmissions: false, doors: oldVessel().doors() });
    const target = join(out, "bags/garden/ha.ka.ba/garden/rose.tid");
    const good = readFileSync(target, "utf8");
    writeFileSync(target, good.replace("rose", "dawn"));
    const after = refound();
    await expect(houseImport(out, { apply: true, doors: after.doors() })).rejects.toThrow(/bundle-hash-mismatch/);
    expect(after.ingestCalls + after.lifts.length + after.acts.length).toBe(0);
    expect(existsSync(join(root, FACE))).toBe(false);
    writeFileSync(target, good);

    writeFileSync(join(out, "faces/f0/stray.tid"), "slipped in");
    await expect(houseImport(out, { apply: true, doors: after.doors() })).rejects.toThrow(/bundle-unlisted-file/);
    rmSync(join(out, "faces/f0/stray.tid"));

    const m = JSON.parse(readFileSync(join(out, MANIFEST_FILE), "utf8"));
    m.files[0].path = `../${m.files[0].path}`;
    writeFileSync(join(out, MANIFEST_FILE), JSON.stringify(m));
    await expect(houseImport(out, { apply: true, doors: after.doors() })).rejects.toBeInstanceOf(BundleVerifyRefused);
    expect(after.ingestCalls + after.lifts.length + after.acts.length).toBe(0);
  });

  test("C5 — a dest inside the house or the workspace refuses; an unsettled census refuses unless the export names itself partial", async () => {
    const v = oldVessel();
    await expect(houseExport(join(root, "backup"), { acceptOmissions: false, doors: v.doors() })).rejects.toThrow(/carry-dest-inside-house/);
    await expect(houseExport(join(repoRoot, "tmp-house-bundle"), { acceptOmissions: false, doors: v.doors() })).rejects.toThrow(/carry-dest-inside-workspace/);
    expect(existsSync(join(repoRoot, "tmp-house-bundle"))).toBe(false);
    symlinkSync(root, join(dirname(out), "house-link"));
    await expect(houseExport(join(dirname(out), "house-link", "backup"), { acceptOmissions: false, doors: v.doors() })).rejects.toThrow(/carry-dest-inside-house/);
    rmSync(join(dirname(out), "house-link"));
    v.census = { clean: false, items: [{ kind: "carrier", state: "pending", uri: NOTE, bagId: "daemon", island: "daemon" }, { kind: "held-save", refusal: "save-unbooked", documentId: "doc-1", saves: 1, bagId: null }], unanswered: [] };
    await expect(houseExport(out, { acceptOmissions: false, doors: v.doors() })).rejects.toThrow(/carry-unsettled[\s\S]*pending/);
    expect(existsSync(out)).toBe(false);
    expect(readdirSync(dirname(out))).toEqual([]);
    const { manifest } = await houseExport(out, { acceptOmissions: true, doors: v.doors() });
    expect(manifest.omissions.find((o) => o.kind === "unsettled-carriers")?.count).toBe(1);
    expect(manifest.omissions.find((o) => o.kind === "held-saves")?.count).toBe(1);
    await expect(houseExport(out, { acceptOmissions: true, doors: v.doors() })).rejects.toThrow(/carry-dest-stands/);
  });

  test("C5b RED — an unasked row (sync states alone) never refuses the export, yet the manifest names it as an omission by kind and count, never by document", async () => {
    const v = oldVessel();
    v.census = { clean: true, items: [], unanswered: [], unasked: [{ documentId: "doc-a-peer-pushed", saves: 2, bytes: 300, heldAcross: 4 }] };
    const { manifest } = await houseExport(out, { acceptOmissions: false, doors: v.doors() });
    expect(manifest.omissions.filter((o) => o.kind === "unasked-saves")).toEqual([{ kind: "unasked-saves", detail: expect.stringContaining("sync states alone"), count: 1 }]);
    expect(JSON.stringify(manifest)).not.toContain("doc-a-peer-pushed");
  });

  test("C6 — no matching pet-name refuses by name; duplicate pet-names refuse on either side", async () => {
    await houseExport(out, { acceptOmissions: false, doors: oldVessel().doors() });
    const stranger = refound({ petname: "someone-else" });
    await expect(houseImport(out, { apply: true, doors: stranger.doors() })).rejects.toThrow(/carry-face-unmatched[\s\S]*hearth-one/);
    expect(stranger.ingestCalls + stranger.lifts.length + stranger.acts.length).toBe(0);

    const twins = new FakeVessel([{ handleIndex: 0, petname: "hearth-one", relation: F2 }, { handleIndex: 1, petname: "hearth-one", relation: "33333333-3333-4333-8333-333333333333" }], "g");
    await expect(houseImport(out, { apply: true, doors: twins.doors() })).rejects.toThrow(/carry-face-duplicate-petname/);

    const out2 = join(dirname(out), "bundle-two");
    const twinsOld = new FakeVessel([{ handleIndex: 0, petname: "same", relation: F1 }, { handleIndex: 1, petname: "same", relation: "33333333-3333-4333-8333-333333333333" }], "g");
    await expect(houseExport(out2, { acceptOmissions: false, doors: twinsOld.doors() })).rejects.toThrow(/carry-face-duplicate-petname/);
    // An unnamed face makes no root, so its stage alone shows it carries memory.
    const unnamed = new FakeVessel([{ handleIndex: 0, petname: null, relation: F1, kahua: [head(MEMORY, "remember the heron", sha("u"))] }], "g");
    await expect(houseExport(out2, { acceptOmissions: false, doors: unnamed.doors() })).rejects.toThrow(/carry-face-unnamed/);
  });

  test("C7 — a diverged id stands off and never overwrites, in the wiki and on the stage", async () => {
    await houseExport(out, { acceptOmissions: false, doors: oldVessel().doors() });
    const after = refound({ kahua: [head(MEMORY, "a different heron", sha("x"))] });
    after.records.set(NOTE, tid(NOTE, "the pond rewritten"));
    put(`${FACE}/recovery/daemon/draft-one.tid`, "someone else's draft");
    const result = await houseImport(out, { apply: true, doors: after.doors() });
    expect(after.records.get(NOTE)).toBe(tid(NOTE, "the pond rewritten"));
    expect(result.tallies.working.stoodOff.join()).toContain(NOTE);
    expect(result.tallies.kahua.stoodOff.join()).toContain(MEMORY);
    expect(after.lifts).toEqual([]);
    expect(result.tallies.draft.stoodOff).toHaveLength(1);
    expect(readFileSync(join(root, `${FACE}/recovery/daemon/draft-one.tid`), "utf8")).toBe("someone else's draft");
  });

  test("C8 — preview writes nothing; an unnamed face at the bundle's index takes the pet-name as a fresh act", async () => {
    await houseExport(out, { acceptOmissions: false, doors: oldVessel().doors() });
    const after = refound({ petname: null });
    const preview = await houseImport(out, { apply: false, doors: after.doors() });
    expect(preview.redeclare).toEqual(['h0: pet-name "hearth-one"', 'h0: Handle "Heron"', 'h0: stands for the chair "east"']);
    expect(preview.tallies.working.planned).toBeGreaterThan(0);
    expect(preview.tallies.kahua.planned).toBe(1);
    expect(after.ingestCalls + after.lifts.length + after.acts.length).toBe(0);
    expect(existsSync(join(root, FACE))).toBe(false);
    expect(existsSync(join(root, "config", "carry-journal"))).toBe(false);
    await houseImport(out, { apply: true, doors: after.doors() });
    expect(after.acts[0]).toBe("rename h0 hearth-one");
    expect(after.records.has(MEMORY)).toBe(true);
  });

  test("C10 — files under bags/daemon have no bundle grant", async () => {
    const STAGE = "lar:///ha.ka.ba/kahua/memory/stage-note";
    put("projections/bags/daemon/ha.ka.ba/kahua/memory/stage-note.tid", tid(STAGE, "a committed memory"));
    put("projections/bags/daemon/ha.ka.ba/bags/persona/group-secret/abc.tid", tid("lar:///ha.ka.ba/bags/persona/group-secret/abc", "sealed"));
    const { manifest } = await houseExport(out, { acceptOmissions: false, doors: oldVessel().doors() });
    expect(manifest.rows.some((r) => r.layer === "daemon-canon")).toBe(false);
    expect(manifest.files.some((f) => f.path.startsWith("daemon/canon/"))).toBe(false);
    expect(manifest.files.some((f) => f.path.includes("persona"))).toBe(false);
    expect(manifest.omissions.some((o) => o.kind === "daemon-bag")).toBe(false);
    const after = refound();
    const result = await houseImport(out, { apply: true, doors: after.doors() });
    expect(after.bagRecords.get(DAEMON_BAG_ID)?.get(STAGE)).toBeUndefined();
    const calls = after.ingestCalls;
    await houseImport(out, { apply: true, doors: after.doors() });
    expect(after.ingestCalls).toBe(calls);
  });

  test("C11 — every other wiki's working rows travel; a slug the fresh vessel lacks mints first, named in the preview", async () => {
    const PAGE = "lar:///ha.ka.ba/notes/field-page";
    put("projections/realms/field-notes/wikis/field-notes/ha.ka.ba/notes/field-page.tid", tid(PAGE, "a field note"));
    put(`${FACE}/recovery/field-notes/half.tid`, tid("half", "a draft"));
    const { manifest } = await houseExport(out, { acceptOmissions: false, doors: oldVessel().doors() });
    expect(manifest.rows.filter((r) => r.layer === "wiki-working").map((r) => [r.bag, r.title])).toEqual([["lar:///ha.ka.ba/wikis/field-notes/working", PAGE]]);
    const after = refound();
    after.held = new Set();
    const preview = await houseImport(out, { apply: false, doors: after.doors() });
    expect(preview.minted).toEqual(["lar:///ha.ka.ba/bags/field-notes", "lar:///ha.ka.ba/bags/garden"]);
    expect(after.mints).toEqual([]);
    await houseImport(out, { apply: true, doors: after.doors() });
    expect(after.mints).toEqual(["lar:///ha.ka.ba/bags/field-notes", "lar:///ha.ka.ba/bags/garden"]);
    expect(after.bagRecords.get("lar:///ha.ka.ba/wikis/field-notes/working")?.get(PAGE)).toBe(tid(PAGE, "a field note"));
    expect(after.inWikiBags).toEqual(["lar:///ha.ka.ba/wikis/field-notes/working in field-notes"]);
    expect(readFileSync(join(root, `${FACE}/recovery/field-notes/half.tid`), "utf8")).toBe(tid("half", "a draft"));
    expect(existsSync(join(root, "projections/realms/field-notes/wikis/field-notes/recovery")), "a draft never rests under the shared working layer").toBe(false);
  });

  test("carry-keeps-a-free-titled-record — a record whose title owns no lar: address carries under the title its own file states", async () => {
    put(`${FACE}/wikis/daemon/plain note.tid`, tid("plain note", "a free note"));
    // CONTROL: a file whose own title names a lar: address its siting does not derive stays skipped, never re-addressed.
    put(`${FACE}/wikis/daemon/stray.tid`, tid("lar:///ha.ka.ba/notes/elsewhere", "misplaced"));
    const { manifest } = await houseExport(out, { acceptOmissions: false, doors: oldVessel().doors() });
    expect(manifest.rows.find((r) => r.path === "faces/f0/working/plain note.tid")?.title).toBe("plain note");
    expect(manifest.rows.find((r) => r.path === "faces/f0/working/stray.tid")?.title).toBeNull();
    const after = refound();
    const result = await houseImport(out, { apply: true, doors: after.doors() });
    expect(after.records.get("plain note")).toBe(tid("plain note", "a free note"));
    expect(after.records.get(MEMORY)).toBe(tid(MEMORY, "remember the heron"));
    expect(result.skipped.map((s) => s.slice(s.lastIndexOf("/") + 1))).toEqual(["stray.tid"]);
    expect(after.records.has("lar:///ha.ka.ba/notes/elsewhere")).toBe(false);
  });

  test("carry-mints-an-empty-shared-wiki — every wiki the catalog holds carries, a wiki with no page and its share row among them", async () => {
    const shares = [{ slug: "quiet", kind: "wiki" as const, read: "hearth-one", write: "", owner: "hearth-one" }];
    const before = oldVessel();
    const { manifest } = await houseExport(out, { acceptOmissions: false, doors: { ...before.doors(), shareRows: { read: () => shares, write: () => {} }, userWikis: async () => ["quiet", "unshared"] } });
    expect(manifest.files.some((f) => f.path.startsWith("wikis/quiet/"))).toBe(false);
    const after = refound();
    after.held = new Set(["garden"]);
    const wikiMints: string[] = [];
    let written: readonly unknown[] = [];
    const doors = { ...after.doors(), mintWiki: async (slug: string) => { wikiMints.push(slug); after.held.add(slug); }, shareRows: { read: () => [], write: (rows: readonly unknown[]) => { written = rows; } } };
    const preview = await houseImport(out, { apply: false, doors });
    expect(preview.minted).toEqual(["lar:///ha.ka.ba/bags/quiet", "lar:///ha.ka.ba/bags/unshared"]);
    expect(wikiMints).toEqual([]);
    const result = await houseImport(out, { apply: true, doors });
    expect(result.minted).toEqual(["lar:///ha.ka.ba/bags/quiet", "lar:///ha.ka.ba/bags/unshared"]);
    expect(wikiMints).toEqual(["quiet", "unshared"]);
    expect(written).toEqual(shares);
    // CONTROL: a wiki the vessel already holds mints nothing again.
    expect(after.mints).toEqual([]);
  });

  test("carry-mints-no-wiki-another-face-stood — a wiki whose working layer another face's realm binds mints nothing under a face that holds no writer's seat: it waits by name, and the share landing alone hands that face what its rows grant", async () => {
    const before = oldVessel();
    await houseExport(out, { acceptOmissions: false, doors: { ...before.doors(), shareRows: { read: () => [], write: () => {} }, userWikis: async () => ["quiet", "unshared"] } });
    const after = refound();
    after.held = new Set(["garden"]);
    const wikiMints: string[] = [];
    // `quiet` stands bound under the owner face's realm (it imported first); this face holds no seat there, so it writes `personal`.
    const doors = { ...after.doors(), mintWiki: async (slug: string) => { wikiMints.push(slug); after.held.add(slug); }, shareRows: { read: () => [], write: () => {} },
      benchSeat: async (slug: string) => ({ bound: slug === "quiet", writeSlot: "personal" as const }) };
    const result = await houseImport(out, { apply: true, doors });
    expect(result.minted).toEqual(["lar:///ha.ka.ba/bags/unshared"]);
    expect(wikiMints).toEqual(["unshared"]);
    expect(result.benchWaiting).toContainEqual({ slug: "quiet", why: "writer" });
  });

  test("C12 — the manifest lists the library's collections by index digest; no original enters the bundle", async () => {
    put("library/books/index.mem", "the books index\n");
    put("library/books/abc123/moby-dick.txt", "Call me Ishmael.");
    const { manifest } = await houseExport(out, { acceptOmissions: false, doors: oldVessel().doors() });
    expect(manifest.library).toEqual([{ collection: "books", indexSha256: sha("the books index\n") }]);
    expect(manifest.files.some((f) => f.path.includes("moby") || f.path.includes("library"))).toBe(false);
  });

  test("C13 — source title does not select the bag that receives a carry wave", () => {
    const dir = mkdtempSync(join(tmpdir(), "lar-withheld-"));
    const files = ["h/ha.ka.ba/bags/daemon/outcomes/o1.tid", "h/ha.ka.ba/bags/persona/binding/signer-did.tid", "h/ha.ka.ba/kahua/memory/m.tid"].map((r) => {
      const p = join(dir, ...r.split("/")); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, "x\n"); return p;
    });
    const titles = [
      "lar:///ha.ka.ba/bags/daemon/outcomes/o1", "lar:///ha.ka.ba/bags/persona/binding/signer-did", "lar:///ha.ka.ba/kahua/memory/m",
    ];
    const titleOf = (_r: string, f: string) => `lar:///${f.slice(join(dir, "h").length + 1).replace(/\.tid$/, "")}`;
    const selected = scanFiles(dir, files, "lar:///ha.ka.ba/bags/garden", new SyncedTree(null), titleOf);
    expect(selected.rows.map((r) => r.uri)).toEqual(titles);
    const other = scanFiles(dir, files, "lar:///ha.ka.ba/bags/crossroads", new SyncedTree(null), titleOf);
    expect(other.rows.map((r) => r.uri)).toEqual(titles);
    rmSync(dir, { recursive: true, force: true });
  });

  test("C14 — after a re-founding a root whose pet name no face carries stays; the next export names it and the exact next step", async () => {
    // reset -> found: projections stay (survive-refound), and the new face wears another pet name, so nothing claims hearth-one's root.
    rmSync(join(root, "hearth"), { recursive: true, force: true });
    const after = new FakeVessel([{ handleIndex: 0, petname: "someone-else", relation: F2 }], "new-grant");
    put("projections/faces/someone-else/wikis/daemon/ha.ka.ba/notes/new.tid", tid("lar:///ha.ka.ba/notes/new", "after"));
    const refused = await houseExport(out, { acceptOmissions: false, doors: after.doors() }).then(() => null, (e: Error) => e);
    expect(refused).toBeInstanceOf(BundleRefused);
    expect((refused as BundleRefused).code).toBe("carry-unclaimed-face-folder");
    const msg = (refused as Error).message;
    expect(msg).toContain(join(root, FACE));
    expect(msg).not.toContain("someone-else");
    // the next step, in the order a person runs it
    expect(msg).toMatch(/move its root out of the house root/);
    expect(msg).toMatch(/accept-omissions=true/);
  });

  test("C14b — a lit, non-worn face whose stage read answers `unread` beside its proved relation claims its root; its standing heads stay behind by count, never the root", async () => {
    // h1 stands lit beside the worn h0 under F2; its fold would not load here, so the vessel answered the relation it proved h1 under.
    const read = faceStageRead({ items: [], relation: F2, stage: "unread", unread: "face-not-held: h1", mount: 0, mounted: false });
    expect(read).toMatchObject({ relation: F2, kahua: null, mounted: false });
    expect(read.kahuaRefusal).toMatch(/face-not-held/);
    const vessel = oldVessel();
    const lit: BundleVesselFace = { handleIndex: 1, petname: "joshua-fontany-referee", handle: null, seat: false, chair: null, ...read };
    put("projections/faces/joshua-fontany-referee/wikis/daemon/ha.ka.ba/notes/referee.tid", tid("lar:///ha.ka.ba/notes/referee", "the referee's note"));
    const doors = vessel.doors();
    const both: BundleDoors = { ...doors, faces: async () => [...(await doors.faces()), lit] };
    const { manifest, unreadFaces } = await houseExport(out, { acceptOmissions: false, doors: both });
    expect(manifest.omissions.map((o) => o.kind)).not.toContain("unclaimed-face-folders");
    expect(manifest.omissions).toContainEqual(expect.objectContaining({ kind: "face-unread", count: 1 }));
    // Its files travel, so only its live heads stay behind; the house's own terminal names the face by handle index, the manifest never.
    expect(manifest.omissions.find((o) => o.kind === "face-unread")?.detail).toMatch(/standing heads stay behind/);
    expect(manifest.files.some((f) => f.path.includes("notes/referee"))).toBe(true);
    expect(unreadFaces).toEqual([1]);
    expect(readFileSync(join(out, MANIFEST_FILE), "utf8")).not.toMatch(/\bh1\b/);
    const { cmdExport } = await import("../src/commands/export.js");
    const said: string[] = [];
    const log = console.log;
    console.log = (...a: unknown[]) => { said.push(a.join(" ")); };
    try { expect(await cmdExport({ command: "export", positional: [`${out}-terminal`], flags: { json: false } } as never, both)).toBe(0); }
    finally { console.log = log; }
    expect(said.join("\n")).toMatch(/left behind: face-unread/);
    expect(said.join("\n")).toMatch(/standing heads left behind for h1\b/);
    // CONTROL: a whole read keeps its heads and names no refusal.
    expect(faceStageRead({ items: [], relation: F1, mount: 0, mounted: true })).toEqual({ relation: F1, kahua: [], mounted: true });
  });

  test("C15 — an import onto a face that pins no relation because the vessel stands locked or down says: run up and vault unlock first", async () => {
    await houseExport(out, { acceptOmissions: false, doors: oldVessel().doors() });
    const locked = refound({ relation: null, kahuaRefusal: "vessel-locked: open the vessel key", kahuaRefusalCode: "vessel-locked" });
    await expect(houseImport(out, { apply: true, doors: locked.doors() })).rejects.toThrow(/carry-face-unworn[\s\S]*run up and vault unlock first[\s\S]*lares vault unlock/);
    // CONTROL: a face that read whole and pins no relation keeps the stand-wearing-it cure, and never names the unlock.
    const bare = refound({ relation: null });
    const e = await houseImport(out, { apply: true, doors: bare.doors() }).then(() => null, (x: Error) => x);
    expect(e?.message).toMatch(/carry-face-unworn/);
    expect(e?.message).not.toMatch(/vault unlock/);
  });

  test("C16 — export's closing line says the bundle rests unencrypted", async () => {
    const { cmdExport } = await import("../src/commands/export.js");
    const said: string[] = [];
    const log = console.log;
    console.log = (...a: unknown[]) => { said.push(a.join(" ")); };
    try {
      const code = await cmdExport({ command: "export", positional: [out], flags: { json: false } } as never, oldVessel().doors());
      expect(code).toBe(0);
    } finally { console.log = log; }
    expect(said.at(-1)).toMatch(/rests unencrypted/);
    expect(said.at(-1)).toContain(out);
  });

  test("C17 — the house's config home takes a bundle (a reset keeps it, and the container binds it to the host); every other house class refuses", async () => {
    const v = oldVessel();
    await expect(houseExport(join(root, "projections", "carry"), { acceptOmissions: false, doors: v.doors() })).rejects.toThrow(/carry-dest-inside-house/);
    await expect(houseExport(join(root, "hearth", "carry"), { acceptOmissions: false, doors: v.doors() })).rejects.toThrow(/carry-dest-inside-house/);
    const dest = join(root, "config", "carry", "bundle-one");
    const { manifest } = await houseExport(dest, { acceptOmissions: false, doors: v.doors() });
    expect(manifest.files.some((f) => f.path.includes("carry/bundle-one"))).toBe(false);
    const after = refound();
    await houseImport(dest, { apply: true, doors: after.doors() });
    expect([...after.records.keys()]).toContain(MEMORY);
  });

  test("C18 — a bound workspace takes a bundle only for the act that names it (the keep rite): a bare export there still refuses, and the named workspace opens no other house class", async () => {
    const v = oldVessel();
    const workspace = join(root, "workspaces", "backup");
    mkdirSync(workspace, { recursive: true });
    const dest = join(workspace, "house");
    await expect(houseExport(dest, { acceptOmissions: false, doors: v.doors() })).rejects.toThrow(/carry-dest-inside-house/);
    expect(existsSync(dest)).toBe(false);
    await expect(houseExport(join(root, "projections", "carry"), { acceptOmissions: false, doors: v.doors(), workspace })).rejects.toThrow(/carry-dest-inside-house/);
    await expect(houseExport(join(root, "workspaces", "other", "house"), { acceptOmissions: false, doors: v.doors(), workspace })).rejects.toThrow(/carry-dest-inside-house/);
    const { manifest } = await houseExport(dest, { acceptOmissions: false, doors: v.doors(), workspace });
    expect(JSON.parse(readFileSync(join(dest, MANIFEST_FILE), "utf8")).bundleId).toBe(manifest.bundleId);
    expect(readdirSync(workspace)).toEqual(["house"]);          // the staging dir left nothing beside the bundle
    // CONTROL: the bundle a workspace holds imports as any other.
    const after = refound();
    await houseImport(dest, { apply: true, doors: after.doors() });
    expect([...after.records.keys()]).toContain(MEMORY);
  });

  test("C9 — the refusal classes carry their codes", () => {
    expect(new BundleRefused("carry-x", "why").message).toBe("carry-x: why");
  });
});
