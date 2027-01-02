/**
 * workspace-sitting-seam — A SHARED WIKI'S WORKSPACE COMMITS WHAT ITS OWN SITTING MADE, END TO END.
 *
 * A wiki island's projector writes the wiki's working layer into its workspace folder through a queue, and the teardown's
 * shore flush drains that queue. The workspace's commit seam runs after the flush (`the workspaces' sitting seams`), its
 * watch hushed in the producers phase, so the sitting that put a record commits its file, and the next sitting's close reads
 * nothing-moved. A seam that ran ahead of the flush left what the queue still owed for the next sitting to commit.
 *
 *   S1  RED: a realm wiki the disk declares takes a batch of puts in sitting one; that sitting's close leaves its folder
 *       clean in the realm root's tree, and sitting two's close commits nothing.
 *
 * Canon: lar:///close.ends.promptly/seam-after-shore (the face pool's cure, this shape's first landing)
 */
import { afterEach, describe, expect, test } from "vitest";
import { createConnection } from "node:net";
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { withLarRoot } from "../../../../tests/harness/with-lar-root.js";
import { direct } from "../direct-built.js";
import { TEST_CUSTODY, TEST_PASSPHRASE, TEST_SLOT } from "../found-route.js";
import {
  runInit, runFoundTheFace, foundSeedCharter, openNodeVessel, seatFaceCard, seatFaceRoute, seatWardGatherer,
  FsCustodyIo, makeCustodyHolder, seatCustody, larDataDir, larIdentityDir, larSealHome, loadVesselVerifyingKey,
} from "../../dist/src/index.js";
import type { NodeVesselResult } from "../../dist/src/open-node-vessel.js";
import { makeUdsSeat, serveUdsFront } from "../../dist/src/uds-channel.js";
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

interface Staged { readonly root: string; readonly storageDir: string; readonly genesisDir: string }

/** A scratch root, initialized and founded with its face. */
async function stageFounded(): Promise<Staged> {
  const root = mkdtempSync(join(tmpdir(), "workspace-sitting-seam-"));
  const genesisDir = join(root, "genesis");
  const storageDir = join(root, "hearth", "vessel");
  cpSync(join(import.meta.dirname, "..", "..", "..", "..", "genesis"), genesisDir, { recursive: true });
  leaving.push(async () => { rmSync(root, { recursive: true, force: true }); });
  await withLarRoot(root, () => direct(runInit)({ storageDir, genesisDir, custody: TEST_CUSTODY, placeFoundingCard: { readBack: async () => {} } }));
  await withLarRoot(root, () => foundSeedCharter({ name: "workspace seam founder", readBack: async () => {} }));
  await withLarRoot(root, () => direct(runFoundTheFace)({ storageDir, genesisDir }));
  return { root, storageDir, genesisDir };
}

/**
 * One unlocked composition on the staged root asking for `wikiId`: its face lights as it composes.
 *
 * THE ROOT HOLDS FOR THE VESSEL'S WHOLE LIFE, as a real vessel's process holds `LAR_ROOT` from its start to its stand-down:
 * each island Worker copies the env at its spawn, and the home read (`homeWikiRead`) spawns the home wiki's island after
 * `openNodeVessel` returns, once the daemon's working layer mounts. A window that closed at the return let that island wake
 * with no root (`HouseRootUnnamed` at its manifest), a race any slower mount loses.
 */
async function composeLit(at: Staged, wikiId: string): Promise<{ vessel: NodeVesselResult; down: () => Promise<void> }> {
  await withLarRoot(at.root, () => unlockTestCustody());
  const previous = process.env["LAR_ROOT"];
  process.env["LAR_ROOT"] = at.root;
  const release = (): void => { if (previous === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = previous; };
  let vessel: NodeVesselResult;
  try {
    vessel = await openNodeVessel({
      hostId: "workspace-sitting-seam", wikiId, storageDir: at.storageDir, genesisDir: at.genesisDir, 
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

const WS = "seam-own";
/** Enough puts that the island's projector still owes files when the teardown starts. */
const BATCH = 30;
const git = (cwd: string, ...args: string[]): string => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();

describe("a shared wiki's workspace commits what its own sitting made", () => {
  test("S1 RED: the sitting that put the records commits their files; the next close commits nothing", async () => {
    const at = await stageFounded();
    const realm = join(at.root, "realms", "lararium");
    const leaf = join(realm, "wikis", WS);
    // The disk declares the wiki: the pour mints it, places it in the realm whose folder holds it, and arms its workspace watch.
    mkdirSync(leaf, { recursive: true });
    writeFileSync(join(leaf, "Seed.tid"), "title: Seed\n\nthe disk declares this wiki\n");

    const first = await composeLit(at, "lararium");
    const poured = await first.vessel.poolSettled();
    expect(poured.leaves.find((l) => l.leaf === `realms/lararium/wikis/${WS}`), `the workspace pours: ${JSON.stringify(poured)}`).toMatchObject({ reading: { refused: [] } });
    const puts = await Promise.all(Array.from({ length: BATCH }, (_, i) => askVerb(at, first.vessel, "call",
      { verb: "put", params: { title: `lar://${WS}/#Sitting%20Edit%20${i}`, text: `sitting one made this, ${i}` }, surface: "cli" })));
    expect(puts.map((p) => p["status"])).toEqual(Array.from({ length: BATCH }, () => "done"));
    // The folder keeps the person's word, and the history names the wiki by the id it got at the pour.
    const listed = (JSON.parse(JSON.stringify(await askVerb(at, first.vessel, "list-wikis", {}))) as { results: { summary: { output: { wikis: { slug: string; called?: string }[] } } } }).results.summary.output.wikis;
    const wiki = listed.find((one) => one.called === WS)?.slug;
    expect(wiki, JSON.stringify(listed)).toMatch(/^id-/);
    const page = await askVerb(at, first.vessel, "call", { verb: "put", params: { title: "lar:///ha.ka.ba/memory/a-face-page", text: "the worn face made this" }, surface: "cli" });
    expect(page["status"], JSON.stringify(page)).toBe("done");
    await first.down();

    expect(git(realm, "status", "--porcelain", "--", `wikis/${WS}`), "sitting one's close commits every file its puts wrote").toBe("");
    expect(git(realm, "ls-files", "--", `wikis/${WS}`).split("\n").filter((f) => f.includes("Sitting Edit"))).toHaveLength(BATCH);
    const sealed = git(realm, "rev-parse", "HEAD");
    expect(git(realm, "log", "-1", "--format=%B", "--", `wikis/${WS}`), "the close names the history its files say, so the next start looks at what moved").toMatch(new RegExp(`^Lares-Settled: \\S*${wiki}\\S* `, "m"));

    // The worn face's folder names its daemon wiki's history the same way, though that layer joined a wiki already awake.
    const pool = join(at.root, "faces", readdirSync(join(at.root, "faces"))[0]!);
    expect(git(pool, "log", "-1", "--format=%B", "--", "wikis/daemon")).toMatch(/^Lares-Settled: \S*\/wikis\/daemon\/personal /m);

    const second = await composeLit(at, "lararium");
    await second.vessel.poolSettled();
    await second.down();
    expect(git(realm, "rev-parse", "HEAD"), "sitting two made nothing, and its close commits nothing").toBe(sealed);
  });
});
