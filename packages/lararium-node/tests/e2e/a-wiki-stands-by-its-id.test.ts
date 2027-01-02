/**
 * a-wiki-stands-by-its-id: a founded house gives each wiki a person makes an id, and the word they chose rests in their own book.
 *
 * One vessel over a real scratch root, its face lit by a passphrase: it makes a wiki, rests, stands once more, and hears the same word.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import { afterEach, describe, expect, test } from "vitest";
import { createConnection } from "node:net";
import { cpSync, mkdtempSync, rmSync } from "node:fs";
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
  const root = mkdtempSync(join(tmpdir(), "wiki-by-id-"));
  const genesisDir = join(root, "genesis");
  const storageDir = join(root, "hearth", "vessel");
  cpSync(join(import.meta.dirname, "..", "..", "..", "..", "genesis"), genesisDir, { recursive: true });
  leaving.push(async () => { rmSync(root, { recursive: true, force: true }); });
  await withLarRoot(root, () => direct(runInit)({ storageDir, genesisDir, custody: TEST_CUSTODY, placeFoundingCard: { readBack: async () => {} } }));
  await withLarRoot(root, () => foundSeedCharter({ name: "wiki by id founder", readBack: async () => {} }));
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
async function composeLit(at: Staged, wikiId: string): Promise<{ vessel: NodeVesselResult; down: () => Promise<void> }> {
  await withLarRoot(at.root, () => unlockTestCustody());
  const previous = process.env["LAR_ROOT"];
  process.env["LAR_ROOT"] = at.root;
  const release = (): void => { if (previous === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = previous; };
  let vessel: NodeVesselResult;
  try {
    vessel = await openNodeVessel({
      hostId: "wiki-by-id", wikiId, storageDir: at.storageDir, genesisDir: at.genesisDir, 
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

/** Make a wiki over the served front, and hear what the house made. */
async function makeWiki(at: Staged, vessel: NodeVesselResult, word: string): Promise<Record<string, unknown>> {
  const answer = await askVerb(at, vessel, "init-wiki", { slug: word });
  expect(answer["status"], JSON.stringify(answer).slice(0, 600)).toBe("done");
  return ((answer["results"] as { summary?: { output?: Record<string, unknown> } } | undefined)?.summary?.output ?? answer["output"]) as Record<string, unknown>;
}

describe("a wiki stands by its id", () => {
  test("a wiki made by a word runs under an id, and a house that rested finds the same one by the word", async () => {
    const at = await stageFounded(), first = await composeLit(at, "lararium");
    const made = await makeWiki(at, first.vessel, "garden");
    expect(made).toMatchObject({ status: "minted", slug: expect.stringMatching(/^id-[a-z2-7]{26}$/) });
    await first.down();
    const { vessel } = await composeLit(at, "lararium");
    expect(await makeWiki(at, vessel, "garden"), "the word leads to the wiki already made").toMatchObject({ status: "already-exists", slug: made["slug"], wikiDocUrl: made["wikiDocUrl"] });
    expect((await makeWiki(at, vessel, "orchard"))["slug"], "another word makes another wiki").not.toBe(made["slug"]);
  });

  test("a page put and read by the wiki's word lands in the wiki that stands by the id", async () => {
    const at = await stageFounded(), { vessel } = await composeLit(at, "lararium"), made = await makeWiki(at, vessel, "garden");
    const call = (verb: string, params: Record<string, unknown>) => askVerb(at, vessel, "call", { verb, params, surface: "cli" });
    const put = await call("put", { title: "lar://garden/ha.ka.ba/seeds", text: "three beds of taro" }); expect(put["status"], JSON.stringify(put).slice(0, 700)).toBe("done");
    for (const word of ["garden", String(made["slug"])]) expect(JSON.stringify(await call("get", { title: `lar://${word}/ha.ka.ba/seeds` })), word).toContain("three beds of taro");
  });
});
