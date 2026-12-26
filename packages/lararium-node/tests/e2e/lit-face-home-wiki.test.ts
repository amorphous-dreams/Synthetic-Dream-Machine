/**
 * lit-face-home-wiki — A LIT FACE LANDS ON ITS OWN HOME WIKI, READ AT LIGHT, END TO END.
 *
 * A face's home preference (`$:/config/lares/home/wiki`, research/pin-mu#S2) rests in that face's own daemon wiki's working
 * layer, so only a face that stands lit reads it; the node vessel reads it once its face lights and activates the wiki it
 * names. The parser stands proven alone (lararium-tw5 home-wiki); these vectors light a real face over a real root.
 *
 *   H1  RED: a founded, unlocked root whose face names a home wiki the face minted composes on the floor wiki's ask and,
 *       once the home read settles, stands on the home wiki, chosen by the home preference.
 *   H2  RED: a home preference naming a wiki no tiddler holds leaves the boot's own wiki active once the read settles: a
 *       refused activation never moves the slot.
 *   H0  CONTROL: a lit face with no home preference stays on the boot's own ask.
 *   M1  the document a face's own put rests in opens in the daemon island alone: the vessel's Repo holds no handle of it, on
 *       the start that writes it and on the next start, which reads it back.
 *
 * Canon: lar:///ha.ka.ba/lares/docs/pono/browser-vessel-lift#/the-slices (slice 5b)
 */
import { afterEach, describe, expect, test } from "vitest";
import * as A from "@automerge/automerge";
import { EventEmitter } from "node:events";
import { createConnection } from "node:net";
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { restDoorOf } from "@lararium/mesh/rest-door";
import { HOME_WIKI_TITLE, homeWikiFilter, HOLD_LIST_TITLE, holdListFilter } from "@lararium/tw5";
import { withLarRoot } from "../../../../tests/harness/with-lar-root.js";
import { direct } from "../direct-store.js";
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
  const root = mkdtempSync(join(tmpdir(), "lit-face-home-"));
  const genesisDir = join(root, "genesis");
  const storageDir = join(root, "hearth", "vessel");
  cpSync(join(import.meta.dirname, "..", "..", "..", "..", "genesis"), genesisDir, { recursive: true });
  leaving.push(async () => { rmSync(root, { recursive: true, force: true }); });
  await withLarRoot(root, () => direct(runInit)({ storageDir, genesisDir, custody: TEST_CUSTODY, placeFoundingCard: { readBack: async () => {} } }));
  await withLarRoot(root, () => foundSeedCharter({ name: "lit face home founder", readBack: async () => {} }));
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
      hostId: "lit-face-home", wikiId, storageDir: at.storageDir, genesisDir: at.genesisDir, wss: new EventEmitter() as never,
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
    floorVerbs: floorVerbsFor(vessel.floorKey === "stands"),
  }));
  try { return await askOverChannel(vessel.storeClaim.socketPath, { verb, args, requestedBy, requestId: `${verb}-${args["slug"] ?? "ask"}-${++asks}` }); }
  finally { await front.close(); }
}

/** Mint `slug` over the composition's served front, as `lares wiki init` asks it. */
async function mintWiki(at: Staged, vessel: NodeVesselResult, slug: string): Promise<void> {
  const minted = await askVerb(at, vessel, "init-wiki", { slug });
  expect(minted["status"], `the face mints its wiki: ${JSON.stringify(minted)}`).toBe("done");
}

/** The face writes one record into its own daemon wiki's working layer through the `call` verb, as `lares put title=…` does. */
async function putRecord(at: Staged, vessel: NodeVesselResult, title: string, text: string): Promise<void> {
  const put = await askVerb(at, vessel, "call", { verb: "put", params: { title, text }, surface: "cli" });
  expect(put["status"], `the face puts ${title}: ${JSON.stringify(put).slice(0, 600)}`).toBe("done");
}
const putHome = (at: Staged, vessel: NodeVesselResult, slug: string): Promise<void> => putRecord(at, vessel, HOME_WIKI_TITLE, homeWikiFilter(slug));
const putHoldList = (at: Staged, vessel: NodeVesselResult, slugs: readonly string[]): Promise<void> => putRecord(at, vessel, HOLD_LIST_TITLE, holdListFilter(slugs));

/** The wikis the worn face holds now, read through the `wiki-active` verb. */
async function heldNow(at: Staged, vessel: NodeVesselResult): Promise<string[]> {
  const answer = await askVerb(at, vessel, "wiki-active", {});
  const held = ((answer["results"] as { summary?: { output?: { held?: unknown } } } | undefined)?.summary?.output?.held
    ?? (answer["output"] as { held?: unknown } | undefined)?.held) as unknown;
  return Array.isArray(held) ? held.map(String) : [];
}

describe("a lit face lands on its own home wiki", () => {
  test("H1 RED: the face's home preference opens its wiki once the face lights", async () => {
    const at = await stageFounded();
    const first = await composeLit(at, "lararium");
    await mintWiki(at, first.vessel, "home-own");
    await putHome(at, first.vessel, "home-own");
    await first.down();
    const { vessel } = await composeLit(at, "lararium");
    await vessel.homeWikiSettled();
    expect(vessel.activeWikiId, "the lit face lands on its home wiki").toBe("home-own");
    expect(vessel.activeWikiSource).toBe("home-preference");
  });

  test("H2 RED: a home preference naming a wiki no tiddler holds leaves the boot's own wiki active", async () => {
    const at = await stageFounded();
    const first = await composeLit(at, "lararium");
    await putHome(at, first.vessel, "no-such-home");
    await first.down();
    const { vessel } = await composeLit(at, "lararium");
    await vessel.homeWikiSettled();
    expect(vessel.activeWikiId, "a refused activation moves no slot").toBe("lararium");
    expect(vessel.activeWikiSource).not.toBe("home-preference");
  });

  test("H0 CONTROL: a lit face with no home preference stays on the boot's own ask", async () => {
    const at = await stageFounded();
    const { vessel } = await composeLit(at, "lararium");
    await vessel.homeWikiSettled();
    expect(vessel.activeWikiId).toBe("lararium");
    expect(vessel.activeWikiSource).not.toBe("home-preference");
  });

  test("M1: the daemon wiki's written document opens in its island, never in the vessel's Repo", async () => {
    const at = await stageFounded();
    const TITLE = "lar:///ha.ka.ba/memory/which-thread-opens-it";
    /** The documents whose bytes, answered by the island that holds them, carry the title. */
    const holding = async (vessel: NodeVesselResult): Promise<string[]> => {
      const door = restDoorOf(vessel.repo as never)!;
      const ids: string[] = [];
      for (const id of door.ledger.documents()) {
        const answer = await door.read(id, "bytes");
        if (answer.refusal !== undefined) continue;
        const doc = A.load<{ tiddlers?: Record<string, unknown> }>(answer.value as Uint8Array);
        if (Object.keys(doc.tiddlers ?? {}).includes(TITLE)) ids.push(id);
      }
      return ids;
    };
    const first = await composeLit(at, "lararium");
    await putRecord(at, first.vessel, TITLE, "held by the island");
    const written = await holding(first.vessel);
    expect(written.length, "CONTROL: an island holds the document the put landed in").toBeGreaterThan(0);
    const opened = (vessel: NodeVesselResult) => written.filter((id) => (vessel.repo.handles as Record<string, unknown>)[id] !== undefined);
    expect(opened(first.vessel), "the vessel's Repo opened the daemon wiki's document as the put landed").toEqual([]);
    await first.down();
    const { vessel } = await composeLit(at, "lararium");
    await vessel.homeWikiSettled();
    expect(await holding(vessel), "the next start's island reads the same document back").toEqual(written);
    expect(opened(vessel), "the vessel's Repo opened the daemon wiki's document at the next start").toEqual([]);
  });

  test("K1 RED: the lit face's close frees its holds at the budget, where its hold list seated them at light", async () => {
    const at = await stageFounded();
    const first = await composeLit(at, "lararium");
    await mintWiki(at, first.vessel, "holds-own");
    await putHoldList(at, first.vessel, ["holds-own"]);
    await first.down();
    const { vessel } = await composeLit(at, "lararium");
    await vessel.homeWikiSettled();
    expect(await heldNow(at, vessel), "the hold list seats its hold at light").toContain("holds-own");
    const ordinal = vessel.mountOrdinal();
    expect(ordinal, "the worn face stands lit").not.toBeNull();
    await vessel.dropFace(ordinal!);
    expect(await heldNow(at, vessel), "the face's close frees every hold it held").toEqual([]);
  });
});
