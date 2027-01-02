/**
 * a-short-seed-stands — A HOUSE FOUNDS FROM A SEED THAT CARRIES CANON'S TITLES AND ITS DOORS, AND NO OTHER PAGE.
 *
 * The seed's record indexes name every canon title with its fields and the CID of its page; the engine, the
 * plugins and the pages of each affordance card ride whole, since a door's words live in its card.
 * With no checkout beside it and no history of the canon to read (`canonCheckouts`), the house stands on what arrived and names what still travels.
 *
 *   T1  RED: founding, lighting and mounting over such a seed stand; a write lands in the face's own wiki; a canon title reads as
 *       "not arrived yet", never as a page with no words and never as a title nobody holds.
 *   T2  a peer the house names (`$:/config/lares/mesh/herm-shore`) fills it at the next start: one ask brings every lacking page, the page reads
 *       whole, and the bytes stay in the house after the peer leaves.
 *   T3  CONTROL: a seed that lacks a plugin's bytes refuses to stand.
 */
import { afterEach, describe, expect, test } from "vitest";
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { createConnection, type AddressInfo } from "node:net";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { text } from "node:stream/consumers";
import { fileURLToPath } from "node:url";
import { CAS_PACK_ROUTE, casPackHeader, readCasPackAsk } from "@lararium/mesh/cas-pack";
import { readFloorIndex } from "@lararium/mesh/floor-manifest";
import { HERM_SHORE_TITLE } from "@lararium/mesh/config-defaults";
import { seatSettings } from "../../../../tests/harness/instance.js";
import { withLarRoot } from "../../../../tests/harness/with-lar-root.js";
import { direct } from "../direct-built.js";
import { TEST_CUSTODY, TEST_PASSPHRASE, TEST_SLOT } from "../found-route.js";
import {
  runInit, runFoundTheFace, foundSeedCharter, openNodeVessel, seatFaceCard, seatFaceRoute, seatWardGatherer,
  FsCustodyIo, makeCustodyHolder, seatCustody, larDataDir, larIdentityDir, larSealHome, loadVesselVerifyingKey,
} from "../../dist/src/index.js";
import type { NodeVesselResult } from "../../dist/src/open-node-vessel.js";
import { makeUdsSeat, serveUdsFront } from "../../dist/src/uds-channel.js";
import { houseCanonGit } from "../../dist/src/canon-git-reader.js";
import { floorVerbsFor } from "../../dist/src/floor-verbs.js";
import { houseFaceCard } from "../support/test-face-card.js";

seatFaceRoute(async () => [TEST_SLOT]);
seatFaceCard(houseFaceCard);
seatWardGatherer(async () => TEST_SLOT.pins.flatMap((pin) => (pin.kind === "passphrase" ? [{ kind: "passphrase" as const, passphrase: pin.passphrase }] : [])));

/** `lares wear` by the test custody route (call inside `withLarRoot`): the vessel key and its faces open. */
async function unlockTestCustody(): Promise<void> {
  const homes = { identity: larIdentityDir(), storage: larDataDir(), seal: larSealHome() };
  const holder = makeCustodyHolder({ io: new FsCustodyIo(homes), homes });
  seatCustody(holder);
  const opened = await holder.unlock([{ kind: "passphrase", passphrase: TEST_PASSPHRASE }]);
  if (opened.reading !== "opens") throw new Error(`the test route did not open this root's custody: ${opened.reading}`);
  await holder.unlockFaces([{ kind: "passphrase", passphrase: TEST_PASSPHRASE }]);
}

const leaving: Array<() => Promise<void>> = [];
afterEach(async () => { while (leaving.length) await leaving.pop()!(); });

const GENESIS = join(import.meta.dirname, "..", "..", "..", "..", "genesis");
type Blob = { readonly id: string; readonly sha256: string; readonly kind?: string };
const seedBlobs = (): Blob[] => Object.values((JSON.parse(readFileSync(join(GENESIS, "seed.json"), "utf8")) as { blobs: Record<string, Blob> }).blobs);
type Titled = { readonly title: string; readonly cid: string; readonly door: boolean };
/** Every page the seed's record indexes name; `door` where its meme wears the affordance tag, since a door's words live in its card. */
const pagesOf = (): Titled[] => seedBlobs().filter((b) => /^floor-.*\.index$/.test(b.id)).flatMap((b) => {
  const read = readFloorIndex(new Uint8Array(readFileSync(join(GENESIS, "cas", b.sha256))), b.sha256);
  if ("refusal" in read) throw new Error(read.reason);
  const rootOf = (title: string): string => title.split("#")[0]!;
  const tagged = ([title, entry]: [string, { fields: Readonly<Record<string, unknown>> }]): boolean => title === rootOf(title) && [entry.fields["tags"]].flat().includes("lar:///ha.ka.ba/lares/api");
  const doors = new Set(Object.entries(read.index).filter(tagged).map(([title]) => title));
  return Object.entries(read.index).map(([title, entry]) => ({ title, cid: entry.cid, door: doors.has(rootOf(title)) }));
});

interface Staged { readonly root: string; readonly storageDir: string; readonly genesisDir: string }

/** A scratch root, initialized and founded with its face. */
async function stageFounded(lacking: readonly string[]): Promise<Staged> {
  const root = mkdtempSync(join(tmpdir(), "short-seed-"));
  const genesisDir = join(root, "genesis");
  const storageDir = join(root, "hearth", "vessel");
  const out = new Set(lacking);
  cpSync(GENESIS, genesisDir, { recursive: true, filter: (from) => !out.has(basename(from)) });
  // No checkout beside this house: its bags folder rests in the scratch root, where no workspace file stands.
  const bags = join(root, "bags"), before = process.env["LAR_BAGS"];
  mkdirSync(bags);
  process.env["LAR_BAGS"] = bags;
  leaving.push(async () => { if (before === undefined) delete process.env["LAR_BAGS"]; else process.env["LAR_BAGS"] = before; });
  leaving.push(async () => { rmSync(root, { recursive: true, force: true }); });
  await withLarRoot(root, () => direct(runInit)({ storageDir, genesisDir, custody: TEST_CUSTODY, placeFoundingCard: { readBack: async () => {} } }));
  await withLarRoot(root, () => foundSeedCharter({ name: "short seed founder", readBack: async () => {} }));
  await withLarRoot(root, () => direct(runFoundTheFace)({ storageDir, genesisDir }));
  return { root, storageDir, genesisDir };
}

/**
 * One unlocked composition on the staged root asking for `wikiId`: its face lights as it composes.
 *
 * THE ROOT HOLDS FOR THE VESSEL'S WHOLE LIFE, as a real vessel's process holds `LAR_ROOT` from its start to its stand-down:
 * each island Worker copies the env at its spawn, and the home read (`homeWikiRead`) spawns the home wiki's island after
 * `openNodeVessel` returns, once the daemon island answers the read. A window that closed at the return let that island wake
 * with no root (`HouseRootUnnamed` at its manifest), a race any slower read loses.
 */
async function composeLit(at: Staged, wikiId: string, canonCheckouts: readonly string[] = []): Promise<{ vessel: NodeVesselResult; down: () => Promise<void> }> {
  await withLarRoot(at.root, () => unlockTestCustody());
  const previous = process.env["LAR_ROOT"];
  process.env["LAR_ROOT"] = at.root;
  const release = (): void => { if (previous === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = previous; };
  let vessel: NodeVesselResult;
  try {
    vessel = await openNodeVessel({
      hostId: "short-seed", wikiId, storageDir: at.storageDir, genesisDir: at.genesisDir, canonCheckouts,
    });
  } catch (err) { release(); throw err; }
  let gone = false;
  const down = async () => { if (!gone) { gone = true; try { await vessel.teardown(); } finally { release(); } } };
  leaving.push(down);
  return { vessel, down };
}

/** One verb over the vessel's own channel, as the CLI's `call` sends it: a line of JSON in, the outcome's line back. */
function askOverChannel(socketPath: string, inv: Record<string, unknown>): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const sock = createConnection(socketPath);
    let buf = "";
    sock.setEncoding("utf8");
    sock.on("connect", () => sock.write(JSON.stringify(inv) + "\n"));
    sock.on("data", (chunk: string) => {
      buf += chunk;
      const nl = buf.indexOf("\n");
      if (nl !== -1) { sock.end(); resolve(JSON.parse(buf.slice(0, nl)) as Record<string, unknown>); }
    });
    sock.on("error", reject);
  });
}

/** Each ask takes its own request id: the seat's ledger answers a reused id (same verb, same args) from the outcome already
 *  on record and never runs the verb again, so two reads of one verb under one id would both read the first answer. */
let asks = 0;

/** One verb over the composition's served front, as the CLI asks it: the settled outcome's line. */
async function askVerb(at: Staged, vessel: NodeVesselResult, verb: string, args: Record<string, unknown>): Promise<Record<string, unknown>> {
  const requestedBy = await withLarRoot(at.root, async () => `0x${await loadVesselVerifyingKey()}`);
  const front = serveUdsFront({ claim: vessel.storeClaim });
  front.attach(makeUdsSeat({
    standing: vessel.daemon.standing, answers: vessel.daemon.answers,
    placeVerb: (o) => vessel.daemon.placeVerb(o), claim: vessel.storeClaim, repo: vessel.repo,
    floorVerbs: floorVerbsFor(vessel.floorKey === "stands"), wornOrdinal: () => vessel.wornOrdinal(), faceKey: (ordinal) => vessel.faceKey(ordinal), siblingFaceOf: (p) => vessel.siblingFaceOf(p),
  }));
  try { return await askOverChannel(vessel.storeClaim.socketPath, { verb, args, requestedBy, requestId: `${verb}-${args["slug"] ?? "ask"}-${++asks}` }); }
  finally { await front.close(); }
}

const PAGE = "lar:///ha.ka.ba/lares/api/pono/lar-uri";

describe("a house over a seed with canon's titles, its doors and no other page", () => {
  test("T1 RED + T2: it stands, takes a write, names a page that has not arrived, and reads it whole once a peer hands its bytes over", async () => {
    const pages = pagesOf(), keptByADoor = new Set(pages.filter((p) => p.door).map((p) => p.cid));
    expect(keptByADoor.size).toBeGreaterThan(200);
    const at = await stageFounded(pages.filter((p) => !p.door && !keptByADoor.has(p.cid)).map((p) => p.cid));
    const first = await composeLit(at, "lararium");
    const put = await askVerb(at, first.vessel, "call", { verb: "put", params: { title: "lar:///ha.ka.ba/memory/first-words", text: "a word in a young house" }, surface: "cli" });
    expect(put["status"], JSON.stringify(put).slice(0, 600)).toBe("done");
    const read = async (vessel: NodeVesselResult) => JSON.stringify(await askVerb(at, vessel, "tiddler-get", { recipe: "lararium", title: PAGE }));
    const lacking = await read(first.vessel);
    expect(lacking).toContain(`"arriving":"lar:///ha.ka.ba/bags/lararium"`);
    expect(lacking).toContain(`"tiddler":null`);
    await first.down();

    const family = pages.filter((p) => p.title === PAGE || p.title.startsWith(`${PAGE}#`)).map((p) => p.cid);
    expect(family.length).toBeGreaterThan(0);
    const singly: string[] = [], packs: string[][] = [];
    // The peer reads each page as a house does: out of the canon's own git, else out of the whole seed, which ships the pages whose words
    // the canon files left behind since the floor's cut (a thin checkout holds no history to find them in). It reads them all before
    // its door opens, since house and peer share this thread.
    const repo = fileURLToPath(new URL("../../../../", import.meta.url)), canon = houseCanonGit({ casDir: join(at.root, "no-shelf"), genesisDir: GENESIS, checkouts: [repo] });
    const peerHolds = new Map(pages.map((p) => {
      const inSeed = join(GENESIS, "cas", p.cid);
      return [p.cid, canon.bodyOf(p.cid) ?? (existsSync(inSeed) ? new Uint8Array(readFileSync(inSeed)) : undefined)] as const;
    }));
    expect(family.filter((cid) => !peerHolds.get(cid)), "CONTROL: the peer holds the page this house lacks").toEqual([]);
    let answers = false, opens = (): void => {};
    const stood = new Promise<void>((r) => { opens = r; });
    const peer = createServer((req, res) => {
      if (req.url !== CAS_PACK_ROUTE) { singly.push(req.url ?? ""); res.statusCode = 404; res.end(); return; }
      void text(req).then((ask) => {
        packs.push(readCasPackAsk(ask));
        const members = packs.at(-1)!.map((cid) => [cid, peerHolds.get(cid) ?? new Uint8Array()] as const);
        return stood.then(() => { res.write(casPackHeader(members)); for (const [, bytes] of members) res.write(bytes); res.end(); });
      });
    });
    await new Promise<void>((r) => { peer.listen(0, "127.0.0.1", r); });
    const readsWhole = async (): Promise<void> => {
      const again = await composeLit(at, "lararium");
      let whole = await read(again.vessel);
      if (!answers) expect(whole, "a peer that keeps its answer holds no house dark").toContain(`"arriving"`);
      answers = true; opens();
      while (whole.includes(`"arriving"`)) whole = await read(again.vessel);
      expect(whole).toContain(`"text":"`);
      await again.down();
    };
    seatSettings(at.root, { [HERM_SHORE_TITLE]: `http://127.0.0.1:${(peer.address() as AddressInfo).port}` });
    try { await readsWhole(); } finally { peer.closeAllConnections(); await new Promise((r) => { peer.close(r); }); }
    expect([packs.length, singly], "one ask brings every page").toEqual([1, []]);
    for (const cid of family) expect(packs[0]).toContain(cid);
    await readsWhole();
  });

  // The index moves at a release alone. A page edited since keeps its older words in the seed, and the pack answers for every other page.
  test("T4: with no checkout and no peer, it opens every page out of its seed and the canon its release packed", async () => {
    const pages = pagesOf(), doors = new Set(pages.filter((p) => p.door).map((p) => p.cid)), doorless = pages.filter((p) => !doors.has(p.cid));
    const repo = fileURLToPath(new URL("../../../../", import.meta.url)), packed = mkdtempSync(join(tmpdir(), "canon-pack-"));
    leaving.push(async () => rmSync(packed, { recursive: true, force: true }));
    execFileSync("sh", [join(repo, "tools/canon-shelf.sh"), repo, packed]);
    const { bodyOf } = houseCanonGit({ casDir: join(packed, "no-shelf"), genesisDir: GENESIS, checkouts: [packed] });
    const inPack = doorless.filter((p) => bodyOf(p.cid) !== null), held = new Set(inPack.map((p) => p.cid));
    expect(doorless.filter((p) => !held.has(p.cid) && !existsSync(join(GENESIS, "cas", p.cid))).map((p) => p.title), "the seed keeps each page the pack holds no more").toEqual([]);
    expect(inPack.length).toBeGreaterThan(1000);
    expect(inPack.map((p) => p.title), "the page read below comes out of the pack").toContain(PAGE);
    const at = await stageFounded(inPack.map((p) => p.cid)), shelf = [packed];
    const { vessel, down } = await composeLit(at, "lararium", shelf);
    const whole = JSON.stringify(await askVerb(at, vessel, "tiddler-get", { recipe: "lararium", title: PAGE }));
    expect(whole).not.toContain(`"arriving"`);
    expect(whole).toContain(`"text":"`);
    await down();
  });

  test("T3 CONTROL: a seed that lacks a plugin's bytes refuses to stand", async () => {
    const plugin = seedBlobs().find((b) => b.kind === "lararium")!;
    await expect(stageFounded([plugin.sha256]).then((at) => composeLit(at, "lararium"))).rejects.toThrow(plugin.sha256);
  });
});
