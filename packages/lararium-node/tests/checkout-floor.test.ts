/**
 * THE HOUSE'S OWN FLOOR, CUT FROM ITS CHECKOUT (floor-design §3, §14 Q4, §17 C0.2): the cut rests every record's envelope under
 * its CID in `<floor>/cas/`, names each bag's record index, and moves the pointer whole; a cut over unmoved canon
 * writes nothing and leaves the pointer; a moved carrier moves its envelope CID and the pointer.
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

let fixtureFiles: string[] = [];
vi.mock("@lararium/tw5", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@lararium/tw5")>();
  return { ...actual, carrierFiles: () => [...fixtureFiles] };
});
import { forgetCarrierFiles } from "@lararium/tw5";
import { frameCarrier } from "@lararium/memetic-frame";
import { readFloorIndex, readFloorManifest } from "@lararium/mesh/floor-manifest";
import { openFloorEnvelope } from "@lararium/mesh/floor-envelope";
import { cutGenesisFloor } from "../src/genesis-floor.js";
import { CheckoutMovedMidCut, lastVerifiedCheckoutFloor, checkoutFloorPorts, checkoutFloorStands, cutCheckoutFloor, readCheckoutFloorMember, readCheckoutFloorPointer, type CheckoutFloorCut } from "../src/checkout-floor.js";

/** A fixture carrier framed by the house's own frame hand (`frameCarrier`), never canon bytes read off the checkout. */
const carrierOf = (uri: string, body: string): string => frameCarrier({ head: { uri }, body: ["```toml meta", `title = "${uri}"`, 'type  = "text/memetic-wikitext+tiddlywiki"', "```", "", "<<~ ahu slot=`#/head`>>", "", body, "", "<<~/ahu>>"].join("\n") });
const A = "lar:///ha.ka.ba/lares/ref/RFC-2119";
const realA = carrierOf(A, "A reference meme.");
const realC = carrierOf("lar:///ha.ka.ba/lararium/keyhive/event-store", "The keyhive's event store.");
let root = "";
afterEach(() => { if (root) rmSync(root, { recursive: true, force: true }); root = ""; fixtureFiles = []; forgetCarrierFiles(); });

function place(bag: string, source: string): string {
  const title = /^```toml meta\n[\s\S]*?^title\s*=\s*"([^"]+)"/m.exec(source)![1]!;
  const rel = `bags/${bag}/${title.slice("lar:///".length)}.mem`;
  mkdirSync(join(root, rel, ".."), { recursive: true });
  writeFileSync(join(root, rel), source);
  return rel;
}

function fixture(): { repoRoot: string; floorDir: string } {
  root = mkdtempSync(join(tmpdir(), "checkout-floor-"));
  fixtureFiles = [place("lararium", realA), place("lararium", realC)];
  forgetCarrierFiles(root);
  return { repoRoot: root, floorDir: join(root, "house", "cache", "floor") };
}

const code = { engine: "engine", plugins: "b".repeat(64) };

describe("the checkout floor cut", () => {
  test("rests each record's envelope under the CID its bag's record index names, and the pointer names the manifest", () => {
    const { repoRoot, floorDir } = fixture();
    const staged: string[] = [];
    expect(() => cutCheckoutFloor({ repoRoot, floorDir, ...code, stage: () => { throw new Error("staging refused"); } })).toThrow(/staging refused/);
    expect(readCheckoutFloorPointer(floorDir), "a staging fault never moves the pointer").toBeNull();
    const cut = cutCheckoutFloor({ repoRoot, floorDir, ...code, stage: (members) => { staged.push(...members.map((m) => m.cid)); } });
    expect(staged).toEqual(expect.arrayContaining([cut.manifestCid, cut.bodies[A]!]));
    expect(cut.moved).toBe(true);
    expect(readCheckoutFloorPointer(floorDir)).toBe(cut.manifestCid);
    const manifest = readFloorManifest(readCheckoutFloorMember(floorDir, cut.manifestCid)!);
    expect("manifest" in manifest && manifest.manifest.engine).toBe("engine");
    const named = cut.manifest.records["lararium"]!;
    const index = readFloorIndex(readCheckoutFloorMember(floorDir, named)!, named);
    if ("refusal" in index) throw new Error(index.reason);
    const cid = index.index[A]!.cid;
    expect(cid).toBe(cut.bodies[A]);
    const record = openFloorEnvelope(readCheckoutFloorMember(floorDir, cid)!, cid);
    expect(record.tiddler.title).toBe(A);
  });

  test("G1: build, boot and release cut one tree to one manifest: identical envelopes and indexes; an engine move changes the manifest and no record", () => {
    const { repoRoot } = fixture();
    // The build (`floor-cache=<dir>`) and the boot both call `cutCheckoutFloor`, each into its own house; the release bake calls `cutGenesisFloor`.
    const build = cutCheckoutFloor({ repoRoot, floorDir: join(root, "build-house", "floor"), ...code });
    const boot = cutCheckoutFloor({ repoRoot, floorDir: join(root, "boot-house", "floor"), ...code });
    const release = cutGenesisFloor({ repoRoot, ...code });
    expect(boot.manifestCid).toBe(build.manifestCid);
    expect(release.manifestCid).toBe(build.manifestCid);
    expect(release.manifest.records).toEqual(build.manifest.records);
    for (const cid of Object.values(build.bodies)) {
      expect(readCheckoutFloorMember(join(root, "boot-house", "floor"), cid)).toEqual(readCheckoutFloorMember(join(root, "build-house", "floor"), cid));
    }
    const moved = cutGenesisFloor({ repoRoot, engine: "engine-two", plugins: code.plugins });
    expect(moved.manifestCid).not.toBe(release.manifestCid);
    expect(moved.manifest.records).toEqual(release.manifest.records);
  });

  test("G4: a refused recut keeps the last verified checkout floor, read whole and staged; a gone envelope or no cut names why and stands none", async () => {
    const { repoRoot, floorDir } = fixture();
    expect(await lastVerifiedCheckoutFloor(floorDir)).toMatchObject({ cid: null, reason: expect.stringMatching(/no checkout floor cut/) });
    const cut = cutCheckoutFloor({ repoRoot, floorDir, ...code });
    // A torn carrier refuses the recut and leaves the pointer on the last verified floor.
    writeFileSync(join(repoRoot, fixtureFiles[0]!), realA.replace("RFC", "RFC "));
    forgetCarrierFiles(root);
    expect(() => cutCheckoutFloor({ repoRoot, floorDir, ...code })).toThrow(/torn/);
    expect(readCheckoutFloorPointer(floorDir)).toBe(cut.manifestCid);
    const staged: string[] = [];
    expect(await lastVerifiedCheckoutFloor(floorDir, (members) => staged.push(...members.map((m) => m.cid)))).toEqual({ cid: cut.manifestCid });
    expect(staged).toEqual(expect.arrayContaining([cut.manifestCid, cut.bodies[A]!]));
    rmSync(join(floorDir, "cas", cut.bodies[A]!));
    expect(await lastVerifiedCheckoutFloor(floorDir)).toMatchObject({ cid: null, reason: expect.stringMatching(/floor-envelope-pending/) });
  });

  test("a cut over unmoved canon writes no member and keeps the pointer; a moved carrier moves its CID and the pointer", () => {
    const { repoRoot, floorDir } = fixture();
    const first = cutCheckoutFloor({ repoRoot, floorDir, ...code });
    forgetCarrierFiles(root);
    const again = cutCheckoutFloor({ repoRoot, floorDir, ...code });
    expect(again).toMatchObject({ manifestCid: first.manifestCid, written: 0, moved: false });
    writeFileSync(join(root, fixtureFiles[0]!), realA.replace("A reference meme.", "A reference meme, moved."));
    forgetCarrierFiles(root);
    const moved = cutCheckoutFloor({ repoRoot, floorDir, ...code });
    expect(moved.moved).toBe(true);
    // The carrier's records whose bytes moved name new CIDs; every other record keeps its own.
    const shifted = Object.keys(moved.bodies).filter((t) => moved.bodies[t] !== first.bodies[t]);
    expect(shifted.length).toBeGreaterThan(0);
    expect(shifted.length).toBeLessThan(Object.keys(moved.bodies).length);
    expect(readCheckoutFloorPointer(floorDir)).toBe(moved.manifestCid);
    // The prior floor's members still rest: a reader holding the old manifest finishes its read.
    expect(readCheckoutFloorMember(floorDir, first.manifestCid)).not.toBeNull();
    // A corrupt member at rest never reads as verified, and the next cut rewrites it.
    writeFileSync(join(floorDir, "cas", moved.manifestCid), "corrupt");
    expect(readCheckoutFloorMember(floorDir, moved.manifestCid)).toBeNull();
    forgetCarrierFiles(root);
    expect(cutCheckoutFloor({ repoRoot, floorDir, ...code }).written).toBe(1);
    expect(readCheckoutFloorMember(floorDir, moved.manifestCid)).not.toBeNull();
  });

  test("C0b: a hint asks the checkout first: an unmoved one cuts nothing, a moved carrier reaches one, a refused cut keeps the floor", async () => {
    const { repoRoot, floorDir } = fixture();
    const moves: CheckoutFloorCut[] = [];
    const lines: string[] = [];
    let refuse = false, cuts = 0;
    const ports = checkoutFloorPorts({
      cut: () => { cuts += 1; if (refuse) throw new Error("torn frame"); forgetCarrierFiles(root); return cutCheckoutFloor({ repoRoot, floorDir, ...code }); },
      moved: (cut) => { moves.push(cut); },
      stands: () => moves.length > 0 && checkoutFloorStands(repoRoot, moves.at(-1)!),
      log: (line) => lines.push(line),
    });
    await ports.catchUp();
    expect(moves).toHaveLength(1);
    await ports.wave([join(root, fixtureFiles[0]!)]);
    expect([moves.length, cuts], "the standing cut answers for an unmoved checkout").toEqual([1, 1]);
    writeFileSync(join(root, fixtureFiles[0]!), realA.replace("A reference meme.", "A reference meme, pulled."));
    await ports.wave([join(root, fixtureFiles[0]!)]);
    expect(moves).toHaveLength(2);
    expect(readCheckoutFloorPointer(floorDir)).toBe(moves[1]!.manifestCid);
    refuse = true;
    writeFileSync(join(root, fixtureFiles[0]!), realA.replace("A reference meme.", "A reference meme, torn."));
    await ports.wave([join(root, fixtureFiles[0]!)]);
    expect(moves).toHaveLength(2);
    expect(lines.some((l) => l.includes("torn frame"))).toBe(true);
    expect(readCheckoutFloorPointer(floorDir)).toBe(moves[1]!.manifestCid);
  });
  test("G8: a known carrier that loses its frame refuses the cut; a withdrawn one leaves the floor and names itself", async () => {
    const { repoRoot, floorDir } = fixture();
    const first = cutCheckoutFloor({ repoRoot, floorDir, ...code });
    expect(first.paths).toEqual([...fixtureFiles].sort());
    writeFileSync(join(root, fixtureFiles[0]!), "no frame here\n");
    expect(() => cutCheckoutFloor({ repoRoot, floorDir, ...code, known: first.paths })).toThrow(/no longer declares/);
    expect(readCheckoutFloorPointer(floorDir)).toBe(first.manifestCid);
    // Gone from disk and from the tracked walk: the entries withdraw and the floor moves.
    const [gone, kept] = fixtureFiles as [string, string];
    rmSync(join(root, gone));
    fixtureFiles = [kept];
    const lines: string[] = [];
    const moves: CheckoutFloorCut[] = [];
    const ports = checkoutFloorPorts({ cut: (known) => cutCheckoutFloor({ repoRoot, floorDir, ...code, ...(known ? { known } : {}) }), moved: (cut) => { moves.push(cut); }, known: first.paths, log: (line) => lines.push(line) });
    await ports.catchUp();
    expect(moves).toHaveLength(1);
    expect(moves[0]!.paths).toEqual([kept]);
    expect(lines.some((line) => line.includes("withdrew") && line.includes(gone))).toBe(true);
  });

  test("G8: a carrier moving between the read and the publication keeps the pointer; the hints read afresh and converge, one pass at a time", async () => {
    const { repoRoot, floorDir } = fixture();
    const first = cutCheckoutFloor({ repoRoot, floorDir, ...code });
    const racing = realA.replace("A reference meme.", "A reference meme, mid-cut.");
    expect(() => cutCheckoutFloor({ repoRoot, floorDir, ...code, stage: () => { writeFileSync(join(root, fixtureFiles[0]!), racing); } })).toThrow(CheckoutMovedMidCut);
    expect(readCheckoutFloorPointer(floorDir)).toBe(first.manifestCid);
    writeFileSync(join(root, fixtureFiles[0]!), realA);
    let live = 0;
    let most = 0;
    let raced = false;
    const moves: CheckoutFloorCut[] = [];
    const ports = checkoutFloorPorts({
      cut: (known) => {
        live += 1; most = Math.max(most, live);
        try {
          return cutCheckoutFloor({ repoRoot, floorDir, ...code, ...(known ? { known } : {}), stage: () => { if (!raced) { raced = true; writeFileSync(join(root, fixtureFiles[0]!), racing); } } });
        } finally { live -= 1; }
      },
      moved: async (cut) => { moves.push(cut); await Promise.resolve(); },
      known: first.paths,
    });
    await Promise.all([ports.wave([]), ports.wave([]), ports.catchUp()]);
    expect(most).toBe(1);
    expect(moves).toHaveLength(1);
    expect(readCheckoutFloorPointer(floorDir)).toBe(moves[0]!.manifestCid);
    expect(cutCheckoutFloor({ repoRoot, floorDir, ...code }).moved).toBe(false);
  });
});
