/**
 * floor-user-wiki-refuses — A FLOOR ASKED FOR A USER WIKI STANDS, SERVES ITS FLOOR WIKI, AND NAMES THE ONE THAT WAITS.
 *
 * Before a face lights, every wiki content store rests sealed and the floor catalog names public bags alone (the sealing
 * scope, stable-founding-road#/rulings, 2026-11-06): a user wiki's bag rests on a face's half, so a floor composition can
 * neither load nor rest its documents. And every boot rests at the floor (stable-founding-road#/cold-start): a verb that
 * needs sovereign state refuses at a STANDING floor and names `lares wear`. So the floor never ends its process
 * over a wiki that needs a face, which would leave the operator no unlock door: it refuses THAT wiki by name, mounts its
 * floor wiki (`FLOOR_WIKI`) instead, and names the waiting wiki where the page and the CLI read it; the unlock's composition
 * mounts it.
 *
 *   W1  RED: a floor node (no face founded) asked for a user wiki (`--wiki floor-user`, no floor tiddler) stands on its floor wiki
 *       and names `floor-user` waiting (`wiki-awaits-face`, chosen by the boot's own ask), never mounting it.
 *   W2  RED: a founded node whose daemon document still carries a `bags/daemon/active-wiki` tiddler (the burned boot pointer) reads
 *       it nowhere: the floor stands on its floor wiki and names no wiki waiting (pin migration step 1; research/pin-mu#S2).
 *   W3  CONTROL: the same root after the unlock (the test custody route): the composition stands on its boot ask and names none
 *       waiting; a lit face's home preference selects its wiki at light, never at the boot.
 *   W0  CONTROL: a floor node asked for a floor tiddler's wiki (`FLOOR_WIKI`) boots at the floor and names none waiting.
 *
 * THE VEIL SPLIT (the-veil-ladder#/the-base-model, in-house rulings of 2026-11-12). "A floor" names three states now, and W0-W3
 * read two of them. A LOCKED floor (W2: a founded node before its unlock) and a HERM cannot seal, so each still refuses a
 * wiki that needs a face and mints none. A floor that asks for a wiki NO vessel minted (W1: `floor-user` holds no tiddler) waits
 * the same way: a title with no tiddler in hand classes to the face. The third state stands outside these vectors: an UNLOCKED
 * VEIL (no face, its floor's rest key standing) mints a wiki as the vessel's own (`init-wiki`, the tiddler marked
 * `face-reach = vessel-only`), and that wiki mounts with no face worn. Its proofs rest below this e2e: keyhive
 * veil-floor-verbs G1-G3 (the unlocked veil mints; the locked floor and the herm refuse all four verbs), mesh catalog-view
 * RED VEIL (the marked tiddler rests on the floor's half, so `facelessWikiWaits` mounts it).
 *
 *   W4  an UNLOCKED VEIL (no face founded, the vessel key open by the test custody route) mints a wiki over its own verb
 *       channel (`init-wiki`), stands down, boots again asking for that wiki, and mounts it
 *       with none waiting: the tiddler's `vessel-only` mark carries it across the restart.
 *       No control document stands for it (the place mints none until a face lands, operator ruling 2026-11-09): the veil's
 *       wiki takes its name in the floor's registry, in the place's daemon document, and seals under the floor's rest key
 *       the custody root derives. The vector asks through a served front (`serveUdsFront` over the composition's own claim,
 *       seated with the veil's verbs), as main.ts serves it; `openNodeVessel` claims the socket and serves none itself.
 *
 *   W5  a LIT FACE asked for a wiki its catalog names nowhere (`--wiki gardn`, a typo) names it with its cure and stands
 *       whole on the herm: a boot founds no wiki, so nothing gets minted or filed, and the face's other wikis answer.
 *
 * Canon: lar:///ha.ka.ba/lares/docs/pono/browser-vessel-lift#/the-slices (slice 5b)
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { createConnection } from "node:net";
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { makeCatalogAccessor } from "@lararium/tw5";
import { FLOOR_WIKI } from "@lararium/mesh/catalog-view";
import { holdLarRoot, withLarRoot } from "../../../../tests/harness/with-lar-root.js";
import { direct } from "../direct-built.js";
import { TEST_CUSTODY, TEST_PASSPHRASE, TEST_SLOT } from "../found-route.js";
import {
  runInit, runFoundTheFace, foundSeedCharter, openNodeVessel, seatFaceCard, seatFaceRoute, seatWardGatherer,
  FsCustodyIo, makeCustodyHolder, seatCustody, larDataDir, larIdentityDir, larSealHome, loadVesselVerifyingKey,
} from "../../dist/src/index.js";
import type { NodeOpenPhase, NodeVesselResult } from "../../dist/src/open-node-vessel.js";
import { makeUdsSeat, serveUdsFront } from "../../dist/src/uds-channel.js";
import { askIslandVerb } from "../../src/island-verb-ask.js";
import { floorVerbsFor } from "../../dist/src/floor-verbs.js";
import { houseFaceCard } from "../support/test-face-card.js";

seatFaceRoute(async () => [TEST_SLOT]);
seatFaceCard(houseFaceCard);
seatWardGatherer(async () => TEST_SLOT.pins.flatMap((pin) => (pin.kind === "passphrase" ? [{ kind: "passphrase" as const, passphrase: pin.passphrase }] : [])));

/** A fresh boot's custody (call inside `withLarRoot`): a holder seated over the root's tree, holding no key. */
function lockedCustody() {
  const homes = { identity: larIdentityDir(), storage: larDataDir(), seal: larSealHome() };
  const holder = makeCustodyHolder({ io: new FsCustodyIo(homes), homes });
  seatCustody(holder);
  return holder;
}

/** `lares wear` by the test custody route (call inside `withLarRoot`): the vessel key and its faces open. */
async function unlockTestCustody(): Promise<void> {
  const holder = lockedCustody();
  const opened = await holder.unlock([{ kind: "passphrase", passphrase: TEST_PASSPHRASE }]);
  if (opened.reading !== "opens") throw new Error(`the test route did not open this root's custody: ${opened.reading}`);
  await holder.unlockFaces([{ kind: "passphrase", passphrase: TEST_PASSPHRASE }]);
}

const leaving: Array<() => Promise<void>> = [];
// Each test leaves a whole vessel standing; its teardown outran the 10s hook default on loaded CI runners (three develop runs, one after another).
afterEach(async () => { while (leaving.length) await leaving.pop()!(); vi.restoreAllMocks(); });

interface Staged { readonly root: string; readonly storageDir: string; readonly genesisDir: string }

/** A scratch root, initialized; founded with its face when `founded`. */
async function stage(founded: boolean): Promise<Staged> {
  const root = mkdtempSync(join(tmpdir(), "floor-user-wiki-"));
  const genesisDir = join(root, "genesis");
  const storageDir = join(root, "hearth", "vessel");
  cpSync(join(import.meta.dirname, "..", "..", "..", "..", "genesis"), genesisDir, { recursive: true });
  leaving.push(async () => { rmSync(root, { recursive: true, force: true }); });
  await withLarRoot(root, () => direct(runInit)({ storageDir, genesisDir, custody: TEST_CUSTODY, placeFoundingCard: { readBack: async () => {} } }));
  if (founded) {
    await withLarRoot(root, () => foundSeedCharter({ name: "floor wiki founder", readBack: async () => {} }));
    await withLarRoot(root, () => direct(runFoundTheFace)({ storageDir, genesisDir }));
  }
  return { root, storageDir, genesisDir };
}

/** One composition on a staged root for `wikiId`: at the floor (`sovereign: null`), else as the seated custody opens it. */
async function compose(at: Staged, wikiId: string, floor: boolean): Promise<{ phases: NodeOpenPhase[]; vessel: NodeVesselResult; down: () => Promise<void> }> {
  const phases: NodeOpenPhase[] = [];
  // The root holds for the vessel's whole life: islands spawn after `openNodeVessel` returns and copy the env at their spawn.
  const { value: vessel, release } = await holdLarRoot(at.root, () => openNodeVessel({
    hostId: "floor-user-wiki", wikiId, storageDir: at.storageDir, genesisDir: at.genesisDir, 
    ...(floor ? { sovereign: null } : {}), onPhase: (p) => { phases.push(p); },
  }));
  let gone = false;
  const down = async () => { if (!gone) { gone = true; try { await vessel.teardown(); } finally { release(); } } };
  leaving.push(down);
  return { phases, vessel, down };
}

/** A founded root whose daemon document carries the burned boot pointer's tiddler (`bags/daemon/active-wiki` naming a user wiki), every composition down. */
async function markedRoot(): Promise<Staged> {
  const at = await stage(true);
  const first = await compose(at, FLOOR_WIKI, false);
  await withLarRoot(at.root, () => first.vessel.daemon.composite.put({ tiddler: { title: `${DAEMON_BAG_ID}/active-wiki`, text: "marker-user" } },
    { kind: "lares-verb", requestId: "floor-user-wiki-marker" } as never, { bag: DAEMON_BAG_ID }));
  await first.down();
  return at;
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

type Waiting = { name?: string | undefined; reason?: string | undefined; wikiId?: string | undefined; source?: string | undefined; message?: string | undefined };
/** The waiting wiki the composition names: `absent` where the result carries no such reading at all. */
const waiting = (v: NodeVesselResult): Waiting | null | "absent" => {
  const w = (v as { wikiAwaitsFace?: Waiting | null }).wikiAwaitsFace;
  return w === undefined ? "absent" : w === null ? null : { name: w.name, reason: w.reason, wikiId: w.wikiId, source: w.source, message: w.message };
};

describe("a floor asked for a user wiki stands and names the wiki that waits", () => {
  test("W1 RED: a user wiki asked at the floor waits by name; the floor stands on its own wiki", async () => {
    const { phases, vessel } = await compose(await stage(false), "floor-user", true);
    expect(vessel.activeWikiId, "the floor mounts its floor wiki").toBe(FLOOR_WIKI);
    expect(phases, "the floor wiki mounted").toContain("wiki-ready");
    const w = waiting(vessel);
    expect(w).toMatchObject({ name: "FloorWikiRefusal", reason: "wiki-awaits-face", wikiId: "floor-user", source: "boot-arg" });
    expect((w as Waiting).message, "the line names the wiki and the unlock").toMatch(/floor-user.*awaits your face.*lares wear/);
  });

  test("W2 RED: a stale boot-pointer tiddler names nothing: the floor stands on its own wiki and no wiki waits", async () => {
    const at = await markedRoot();
    // A fresh boot holds no key: the floor composes.
    await withLarRoot(at.root, async () => { lockedCustody(); });
    const { phases, vessel } = await compose(at, FLOOR_WIKI, true);
    expect(vessel.activeWikiId, "the floor mounts its floor wiki").toBe(FLOOR_WIKI);
    expect(phases, "the floor wiki mounted").toContain("wiki-ready");
    expect([null, "absent"], "the burned boot pointer names no waiting wiki").toContain(waiting(vessel));
  });

  test("W5 RED: a lit face asked for a wiki nobody founded stands whole on the herm, its other wikis answering; every stand says so again, and the wiki opens once founded", async () => {
    const at = await stage(true);
    let asked = 0;
    // The one lit face asks, as its session's door hands each ask on.
    const askOf = (vessel: NodeVesselResult) => (verb: string, args: Record<string, unknown>) => askIslandVerb({ answers: vessel.daemon.answers, verb, args, requestedBy: `0x${vessel.faceKey(0)}`, face: "lit:h0", requestId: `w5-${verb}-${++asked}`,
      placeVerb: (o) => vessel.daemon.placeVerb({ ...o, origin: "channel" }) }).answer;
    const page = async (vessel: NodeVesselResult, wiki: string): Promise<void> => {
      const call = (verb: string, params: Record<string, unknown>) => askOf(vessel)("call", { verb, params, surface: "cli" });
      const title = `lar://${wiki}/ha.ka.ba/probe/boat-${asked}`, text = `a boat in ${wiki}`;
      await call("put", { title, text });
      expect(JSON.stringify(await call("get", { title })), `${wiki} answers`).toContain(text);
    };
    const first = await compose(at, "lararium", false);
    await askOf(first.vessel)("init-wiki", { slug: "notes" });
    await first.down();

    const told = vi.spyOn(console, "log");
    let founded = "";
    for (const stand of [1, 2]) {
      const { vessel, down } = await compose(at, "gardn", false);
      expect([vessel.activeWikiId, vessel.activeWikiSource, ...vessel.composedOrdinals()], "the house stands on the herm, its face lit").toEqual([FLOOR_WIKI, "floor", 0]);
      const said = told.mock.calls.map((line) => String(line[0])).filter((line) => line.includes("wiki-awaits-face"));
      expect(said, "each stand names the wiki once, with its cure").toHaveLength(stand);
      expect(said.at(-1)).toContain("lares put title=gardn:lar:/// create=true");
      await page(vessel, "notes");
      const catalog = await makeCatalogAccessor(vessel.repo, vessel.catalogHandleUrl).handle();
      expect(Object.keys(catalog.doc()!.tiddlers).filter((title) => title.includes("gardn")), "nothing gets filed").toEqual([]);
      if (stand === 2) { founded = String((await askOf(vessel)("init-wiki", { slug: "gardn" }) as { slug: string }).slug); await page(vessel, "gardn"); }
      await down();
    }
    const { vessel } = await compose(at, founded, false);
    expect(vessel.activeWikiId, "a house opens on its herm").toBe(FLOOR_WIKI);
    await page(vessel, "gardn");   // and the wiki made since answers its face by name
  });

  test("W3 CONTROL: after the unlock, the boot's own ask mounts and nothing waits", async () => {
    const at = await markedRoot();
    // `lares wear`: the test custody route opens the vessel key and its faces, and the vessel composes again.
    await withLarRoot(at.root, () => unlockTestCustody());
    const { phases, vessel } = await compose(at, FLOOR_WIKI, false);
    expect(vessel.activeWikiId, "the unlock reads no boot pointer").toBe(FLOOR_WIKI);
    expect(phases).toContain("wiki-ready");
    expect([null, "absent"], "nothing waits once the face stands").toContain(waiting(vessel));
  });

  test("W4: an unlocked veil acts in its herm, mints a wiki, restarts, and boots on it with none waiting", async () => {
    const at = await stage(false);
    // `lares wear` on a root that founded no face: the vessel key opens, and no face lights.
    await withLarRoot(at.root, () => unlockTestCustody());
    const first = await compose(at, FLOOR_WIKI, false);
    expect(first.vessel.activeWikiId, "the veil stands on its floor wiki").toBe(FLOOR_WIKI);
    const requestedBy = await withLarRoot(at.root, async () => `0x${await loadVesselVerifyingKey()}`);
    expect(first.vessel.floorKey, "the unlocked veil's floor key stands").toBe("stands");
    // THE SERVED FRONT, as main.ts stands it: the composition's own claim, its daemon's control stand-in and place door, and
    // the verbs a floor answers where its rest key stands.
    const front = serveUdsFront({ claim: first.vessel.storeClaim });
    front.attach(makeUdsSeat({
      standing: first.vessel.daemon.standing, answers: first.vessel.daemon.answers,
      placeVerb: (o) => first.vessel.daemon.placeVerb(o), claim: first.vessel.storeClaim, repo: first.vessel.repo,
      floorVerbs: floorVerbsFor(first.vessel.floorKey === "stands"), wornOrdinal: () => first.vessel.wornOrdinal(), faceKey: (ordinal) => first.vessel.faceKey(ordinal), siblingFaceOf: (p) => first.vessel.siblingFaceOf(p),
    }));
    let own = "";
    try {
      const minted = await askOverChannel(first.vessel.storeClaim.socketPath, { verb: "init-wiki", args: { slug: "veil-own" }, requestedBy, requestId: "w4-init-veil-own" });
      expect(minted["status"], `the veil mints its own wiki: ${JSON.stringify(minted)}`).toBe("done");
      own = /"slug":"([^"]+)"/.exec(JSON.stringify(minted))![1]!;
    } finally { await front.close(); }
    // THE PLACE ACTS IN ITS OWN HERM with no face lit, on the recipe its floor carries: a herm record and a visitor's plain words both land in the working layer every hat of the house shares.
    let asked = 0; // one id per ask: a repeated id replays the first answer
    const ask = (verb: string, args: Record<string, unknown>) => askIslandVerb({ answers: first.vessel.daemon.answers, verb, args, requestedBy, requestId: `w4-${verb}-${++asked}`,
      placeVerb: (o) => first.vessel.daemon.placeVerb({ ...o, origin: "channel" }) }).answer;
    for (const title of ["Visitor", "lar:///ha.ka.ba/herm/floor/gauge/w4"]) {
      await ask("tiddler-put", { recipe: "herm", title, text: "hello", fields: {} });
      // The answer names the layer once the save has drained into it.
      await expect.poll(() => ask("tiddler-get", { recipe: "herm", title }), { timeout: 15_000 }).toMatchObject({ tiddler: { bag: "lar:///ha.ka.ba/wikis/herm/working", fields: { text: "hello" } } });
    }
    await first.down();
    // The restart: the same root, still unlocked, asks for the wiki it minted.
    await withLarRoot(at.root, () => unlockTestCustody());
    const { phases, vessel } = await compose(at, own, false);
    expect(vessel.activeWikiId, "the restart mounts the wiki the veil minted").toBe(own);
    expect(phases).toContain("wiki-ready");
    expect([null, "absent"], "a wiki the vessel minted waits for no face").toContain(waiting(vessel));
  });

  test("W0 CONTROL: a floor tiddler's wiki boots at the floor and names none waiting", async () => {
    const { phases, vessel } = await compose(await stage(false), FLOOR_WIKI, true);
    expect(vessel.activeWikiId).toBe(FLOOR_WIKI);
    expect(phases).toContain("wiki-ready");
    expect([null, "absent"]).toContain(waiting(vessel));
  });
});
