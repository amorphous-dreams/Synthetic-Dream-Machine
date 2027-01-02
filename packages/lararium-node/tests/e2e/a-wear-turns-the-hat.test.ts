/**
 * a-wear-turns-the-hat: WEARING ANOTHER FACE MOVES THE POINTER OVER A STANDING VESSEL, and no moment of it serves one face's
 * documents under the other's proof. A real vessel holds two faces; a peer of another operator calls at its gate.
 *
 *   W1  the vessel turns in place: its Repo, its pool and its daemon door stand on, and each face reads its own page under one title
 *   W2  a peer of another operator, seated at the gate, reads the place's public board and no plane of either face: before, during and
 *       after the wear, on a session that stood and on fresh ones
 *   W3  RED: each ask placed before the wear answers with the page of the face it was made to, or refuses by name
 *   W4  RED: a dress that fails midway leaves no face worn: the peer reads neither face's plane, and the next wears stand
 *   W7  RED: a lit face whose seat turn fails stays worn, the seat goes back to the hat that held it, and no ask reads the wrong face
 *   W5  RED: the documents of the face that left leave the vessel's Repo with it, and turning over and over holds no more than one turn
 *   W6  RED: a folder laid mid-switch takes no watch for the face that leaves, and a worker event that meets the restarting daemon
 *       island drops by name. CONTROL: a folder laid under a worn face takes its watch from the same event
 *
 * Canon: lar:///ha.ka.ba/lares/docs/pono/residency-follows-the-contract#/faces-sit-flat
 */
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createConnection } from "node:net";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { WebSocketServer } from "isomorphic-ws";
import { personaScopedBagIds } from "@lararium/mesh/persona-scope";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { GatePeer } from "./gate-peer.js";
import { nexusAidOf } from "@lararium/mesh/nexus-seal-seed";
import type { GateBundlePin } from "@lararium/mesh/gate-bundle-door";
import { deterministicDocUrl, materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { selvesRecordOf } from "@lararium/mesh/persona-selves";
import { DAEMON_CANON_TITLE_ROOT } from "@lararium/mesh/device-daemon-docs";
import { strangerFace, type CrossingFace } from "../../probes/crossing-synthetic-world.js";
import {
  runFoundHearth, runFoundTheFace, loadIdentityAnchors, openNodeVessel, larBootstrapPath,
  larSealHome, readNexusDoc, writeNexusDoc, seatWardGatherer, seatFaceCard, seatFaceRoute,
  FsCustodyIo, makeCustodyHolder, seatCustody, larDataDir, larIdentityDir, loadVesselVerifyingKey,
} from "../../dist/src/index.js";
import { mountHttpFaceDispatcher } from "../../dist/src/http-face-dispatcher.js";
import { hearthSovereignPin } from "../../dist/src/hearth-sovereign-pin.js";
import { readFaceAddressSecret } from "../../dist/src/fleet-join-custody.js";
import { layerDocUrl, wikiAddressKey } from "@lararium/mesh/layer-address";
import { setMountedFace } from "../../dist/src/node-vessel-identity.js";
import { makeUdsSeat, serveUdsFront } from "../../dist/src/uds-channel.js";
import { bagProjectedEvent } from "../../dist/src/journal-append-gate.js";
import { floorVerbsFor } from "../../dist/src/floor-verbs.js";
import type { NodeVesselResult } from "../../dist/src/open-node-vessel.js";
import { holdLarRoot, withLarRoot } from "../../../../tests/harness/with-lar-root.js";
import { direct } from "../direct-built.js";
import { TEST_CUSTODY, TEST_PASSPHRASE, TEST_SLOT } from "../found-route.js";
import { houseFaceCard } from "../support/test-face-card.js";

seatFaceRoute(async () => [TEST_SLOT]);
seatFaceCard(houseFaceCard);
seatWardGatherer(async () => TEST_SLOT.pins.flatMap((pin) => (pin.kind === "passphrase" ? [{ kind: "passphrase" as const, passphrase: pin.passphrase }] : [])));

const ROOT = mkdtempSync(join(tmpdir(), "a-wear-turns-the-hat-"));
const STORAGE = join(ROOT, "hearth", "vessel"), GENESIS = join(ROOT, "genesis");
const PAGE = "lar:///ha.ka.ba/memory/the-same-title";

describe("a wear turns the hat over a standing vessel", () => {
  let vessel: NodeVesselResult, http: Server, wss: WebSocketServer, url: string, pin: GateBundlePin, nexus: string, requestedBy: string;
  let release = (): void => {};
  let front: ReturnType<typeof serveUdsFront>;
  const groups: string[] = [], planes: string[] = [], layers: string[][] = [];
  const callerFace = (): Promise<CrossingFace> => strangerFace(nexus, "calls at the gate");
  /** A public board resting at the place: what any peer the gate seats may read. */
  let board = "";
  /** Open a fresh session as `face` on every beat until `rest`, and ask each for all of `docs`. No session waits on another, so one
   *  ask left hanging hides no other's bytes. `met` counts the sessions the gate opened; `beside` runs `work` and fails at the first
   *  document that arrives, whatever `work` still waits on. */
  const asking = (face: CrossingFace, docs: readonly string[]): { met(): number; beside(work: () => Promise<void>): Promise<void>; rest(): Promise<string[]> } => {
    const served = new Set<string>(), rounds: Promise<void>[] = [], done = new AbortController();
    let met = 0, leaks!: (why: Error) => void;
    const leaked = new Promise<never>((_, reject) => { leaks = reject; });
    leaked.catch(() => {});
    const round = async (): Promise<void> => {
      const peer = await GatePeer.stand(url, pin, face, DAEMON_BAG_ID);
      try { const doc = await peer.firstOf(docs, done.signal); if (doc !== null) { served.add(doc); leaks(new Error(`the gate served ${doc} to a peer its face never granted`)); } } finally { if (peer.met) met += 1; await peer.leave(); }
    };
    const beats = (async () => { while (!done.signal.aborted && served.size === 0) { rounds.push(round()); await new Promise((r) => setTimeout(r, 250)); } })();
    return { met: () => met, beside: (work) => Promise.race([work(), leaked]), rest: async () => { done.abort(); await beats; await Promise.all(rounds); return [...served]; } };
  };
  /** Wear a face and bring the seat to it: a wear among lit hats moves the pointer alone, and this suite reads the seat's own turn. */
  const wear = async (face: number) => {
    setMountedFace(face);
    const worn = await vessel.wearMounted();
    return "turned" in worn && worn.turned ? vessel.seatWorn() : worn;
  };
  /** One ask over the vessel's own socket, as the command line sends it. */
  let asks = 0;
  const ask = (verb: string, args: Record<string, unknown>): Promise<Record<string, unknown>> => new Promise((resolve, reject) => {
    const sock = createConnection(vessel.storeClaim.socketPath);
    let buf = "";
    sock.setEncoding("utf8");
    sock.on("connect", () => sock.write(JSON.stringify({ verb, args, requestedBy, requestId: `turn-${++asks}` }) + "\n"));
    sock.on("data", (chunk: string) => { buf += chunk; const nl = buf.indexOf("\n"); if (nl !== -1) { sock.end(); resolve(JSON.parse(buf.slice(0, nl)) as Record<string, unknown>); } });
    sock.on("error", reject);
  });
  const call = (params: Record<string, unknown>, verb = "get"): Promise<Record<string, unknown>> => ask("call", { verb, params, surface: "cli" });
  const reads = async (): Promise<string> => JSON.stringify(await call({ title: PAGE }));
  /** The worn face's page says `words`: written where it says otherwise. */
  const stands = async (words: string): Promise<void> => {
    if (!(await reads()).includes(words)) await call({ title: PAGE, text: words }, "put");
    expect(await reads()).toContain(words);
  };

  beforeAll(async () => {
    mkdirSync(STORAGE, { recursive: true });
    cpSync(join(import.meta.dirname, "..", "..", "..", "..", "genesis"), GENESIS, { recursive: true, filter: (src) => !src.endsWith("social-bootstrap.json") });
    release = (await holdLarRoot(ROOT, async () => {
      // The founding act a small house takes: it lands the house canon in the cabal's realm, admits the first face there, and stands on no
      // checkout. The second face holds no admission, and turns beside the first all the same.
      await direct(runFoundHearth)({ storageDir: STORAGE, genesisDir: GENESIS, custody: TEST_CUSTODY, name: "one", readBack: async () => {}, placeFoundingCard: { readBack: async () => {} } });
      const charter = readNexusDoc(larSealHome())!;
      nexus = nexusAidOf(charter)!;
      await direct(runFoundTheFace)({ storageDir: STORAGE, genesisDir: GENESIS, handleIndex: 1, petname: "two" });
      // The gate answers a foreign key only where its Nexus reads open, so the peer's session stands and its grant decides.
      writeNexusDoc(larSealHome(), { ...charter, federationPosture: "open" });
      const homes = { identity: larIdentityDir(), storage: larDataDir(), seal: larSealHome() };
      const holder = makeCustodyHolder({ io: new FsCustodyIo(homes), homes });
      seatCustody(holder);
      await holder.unlock([{ kind: "passphrase", passphrase: TEST_PASSPHRASE }]);
      await holder.unlockFaces([{ kind: "passphrase", passphrase: TEST_PASSPHRASE }]);
      requestedBy = `0x${await loadVesselVerifyingKey()}`;
      setMountedFace(0);
      http = createServer();
      wss = new WebSocketServer({ noServer: true });
      await new Promise<void>((resolve) => http.listen(0, "127.0.0.1", resolve));
      vessel = await openNodeVessel({ hostId: "lararium-node", wikiId: "lararium", storageDir: STORAGE, genesisDir: GENESIS, dispatcher: mountHttpFaceDispatcher(http) });
      pin = await hearthSovereignPin(nexus);
      url = `ws://127.0.0.1:${(http.address() as AddressInfo).port}${pin.route}`;
      front = serveUdsFront({ claim: vessel.storeClaim });
      front.attach(makeUdsSeat({ standing: vessel.daemon.standing, answers: vessel.daemon.answers, placeVerb: (o) => vessel.daemon.placeVerb(o), claim: vessel.storeClaim, repo: vessel.repo, mountOrdinal: () => vessel.mountOrdinal(), wornOrdinal: () => vessel.wornOrdinal(), faceKey: (face) => vessel.faceKey(face), floorVerbs: floorVerbsFor(vessel.floorKey === "stands") }));
      const boot = JSON.parse(readFileSync(larBootstrapPath(), "utf8")) as { entries: Record<string, { text?: string }> };
      const entries = boot.entries;
      for (const face of [0, 1]) {
        const anchors = (await loadIdentityAnchors(face))!;
        groups.push(anchors.personaGroupId);
        const secret = (await readFaceAddressSecret(anchors.personaGroupId))!;
        layers.push((["personal", "working"] as const).map((kind) => layerDocUrl(wikiAddressKey(secret, "daemon"), kind).replace(/^automerge:/, "")));
        planes.push(...Object.values(personaScopedBagIds(anchors.personaGroupId)).flatMap((bag) => (typeof bag === "string" && entries[bag]?.text ? [`${face}|${entries[bag]!.text}`] : [])));
      }
      const at = deterministicDocUrl("wear-control-board");
      board = (await materializeSharedLarDoc(vessel.repo, at, "wear-control-board")).url;
    })).release;
  });
  const documentsOf = (face: number): string[] => planes.flatMap((p) => (p.startsWith(`${face}|`) ? [p.slice(2)] : []));

  afterAll(async () => {
    try { await front?.close(); await vessel?.teardown(); }
    finally {
      release();
      wss?.close();
      await new Promise<void>((resolve) => { if (http) http.close(() => resolve()); else resolve(); });
      rmSync(ROOT, { recursive: true, force: true });
    }
  });

  // Each test opens on the first face, whatever the one before it left worn.
  beforeEach(async () => { if (vessel.mountOrdinal() !== 0) expect(await wear(0)).toEqual({ turned: true }); });

  test("W1: the vessel turns in place, and each face reads its own page under one title", async () => {
    const { repo, pool, daemon } = vessel;
    expect(JSON.stringify(await call({ title: PAGE, text: "written by one" }, "put"))).toContain('"decision":"put"');
    expect(await wear(1)).toEqual({ turned: true });
    expect(vessel.mountOrdinal()).toBe(1);
    expect(await reads(), "the second face reads none of the first's page").not.toContain("written by one");
    expect(JSON.stringify(await call({ title: PAGE, text: "written by two" }, "put"))).toContain('"decision":"put"');
    expect(await wear(0)).toEqual({ turned: true });
    expect(await reads()).toContain("written by one");
    expect([vessel.repo === repo, vessel.pool === pool, vessel.daemon === daemon]).toEqual([true, true, true]);
  });

  test("W2 a peer at the gate reads the place's public board and no plane of either face, before, during or after a wear", async () => {
    const theirs = [...documentsOf(0), ...documentsOf(1)], face = await callerFace();
    expect(documentsOf(1).length, "the second face's documents stand named").toBeGreaterThan(0);
    const standing = await GatePeer.stand(url, pin, face, DAEMON_BAG_ID);
    await standing.readsAtLast(board);
    expect(await standing.firstOf(theirs), "before the wear").toBeNull();
    const during = asking(face, theirs);
    try {
      await during.beside(async () => {
        expect(await wear(1)).toEqual({ turned: true });
        const fresh = await GatePeer.stand(url, pin, face, DAEMON_BAG_ID);
        try { await fresh.readsAtLast(board); expect(await fresh.firstOf(theirs), "a new session after the wear").toBeNull(); }
        finally { await fresh.leave(); }
      });
    } finally {
      const served = await during.rest();
      await standing.leave();
      expect(during.met(), "sessions opened while it asked").toBeGreaterThan(1);
      expect(served, "during the wear and after it").toEqual([]);
    }
    expect(await wear(0)).toEqual({ turned: true });
  });

  test("W3 RED: an ask waiting across the wear answers for the face it was made to, or refuses by name", async () => {
    const waiting = Array.from({ length: 12 }, () => reads());
    const turned = wear(1);
    const answers = await Promise.all(waiting);
    expect(await turned).toEqual({ turned: true });
    for (const answer of answers) {
      expect(answer).not.toContain("written by two");
      expect(answer.includes("written by one") || /daemon-restarting|face-turning|face-not-open|island-down|island-remounted|wiki-grant-unread/.test(answer), answer.slice(0, 400)).toBe(true);
    }
    expect(await reads()).toContain("written by two");
    expect(await wear(0)).toEqual({ turned: true });
  });

  test("W4 RED: a dress that fails midway leaves the herm alone, and the next wears stand", async () => {
    await stands("written by one");
    const path = await withLarRoot(ROOT, async () => larBootstrapPath()), whole = readFileSync(path, "utf8");
    const bagsOf = (face: number) => personaScopedBagIds(groups[face]!);
    type Book = { entries: Record<string, { text: string }> };
    const breaks: Array<[string, (book: Book) => void, RegExp]> = [
      ["a plane its book lacks", (book) => { delete book.entries[bagsOf(1).intents]; }, /TORN/],
      ["the first face's plane named as its own", (book) => { book.entries[bagsOf(1).persona]!.text = book.entries[bagsOf(0).persona]!.text; }, /./],
    ];
    const face = await callerFace();
    const standing = await GatePeer.stand(url, pin, face, DAEMON_BAG_ID);
    await standing.readsAtLast(board);
    // A FACE THAT STANDS DARK TAKES THE SEAT AT ONCE; a lit one would move the pointer alone (W7).
    await vessel.dropFace(1);
    const during = asking(face, [...documentsOf(0), ...documentsOf(1)]);
    try {
      await during.beside(async () => { for (const [what, harm, why] of breaks) {
        const book = JSON.parse(whole) as Book;
        harm(book);
        writeFileSync(path, JSON.stringify(book));
        expect(await wear(1), what).toMatchObject({ turned: false, refused: expect.stringMatching(why) });
        expect(vessel.mountOrdinal(), `${what}: no face stands worn`).toBeNull();
        expect(await reads(), what).not.toMatch(/written by (one|two)/);
        const peer = await GatePeer.stand(url, pin, face, DAEMON_BAG_ID);
        try { expect(await peer.seated(3_000), `${what}: with no face worn, the gate opens no session`).toBe(false); }
        finally { await peer.leave(); }
        expect(standing.ended, `${what}: the session held under the first face ended`).toBeGreaterThan(0);
      } });
    } finally {
      writeFileSync(path, whole);
      const served = await during.rest();
      await standing.leave();
      expect(served, "during a wear that fails, and after it").toEqual([]);
      vessel.releaseFace(1);
    }
    expect(await wear(0)).toEqual({ turned: true });
    expect(await reads()).toContain("written by one");
    expect(await wear(1)).toEqual({ turned: true });
    await stands("written by two");
    expect(await wear(0)).toEqual({ turned: true });
  });

  test("W7 RED: a lit face whose seat turn fails stays worn, and the seat goes back to the hat that held it", async () => {
    await stands("written by one");
    await vi.waitFor(() => { expect(vessel.composedOrdinals()).toEqual([1]); }, { timeout: 60_000 });
    const path = await withLarRoot(ROOT, async () => larBootstrapPath()), whole = readFileSync(path, "utf8");
    const book = JSON.parse(whole) as { entries: Record<string, { text: string }> };
    delete book.entries[personaScopedBagIds(groups[1]!).intents];
    const face = await callerFace();
    const during = asking(face, [...documentsOf(0), ...documentsOf(1)]);
    try {
      await during.beside(async () => {
        setMountedFace(1);
        expect(await vessel.wearMounted()).toEqual({ turned: true });
        expect([vessel.mountOrdinal(), vessel.wornOrdinal()], "the pointer moved alone").toEqual([0, 1]);
        writeFileSync(path, JSON.stringify(book));
        expect(await vessel.seatWorn()).toMatchObject({ turned: false, refused: expect.stringMatching(/TORN/) });
        expect([vessel.mountOrdinal(), vessel.wornOrdinal()], "the seat went back, and the worn face stays worn").toEqual([0, 1]);
        expect(await reads(), "an ask of the worn face never reads the page of the face at the seat").not.toContain("written by one");
      });
    } finally {
      writeFileSync(path, whole);
      expect(await during.rest(), "no plane of either face reached the peer").toEqual([]);
    }
    expect(await wear(0)).toEqual({ turned: true });
    expect(await reads()).toContain("written by one");
  });

  test("W5 RED: the documents of the face that left leave the Repo with it, and four turns hold no more than two", async () => {
    const idOf = (url: string): string => url.replace(/^automerge:/, "");
    const tiddlersHeld = () => Object.entries(vessel.repo.handles).flatMap(([id, handle]) => {
      const h = handle as unknown as { isReady(): boolean; doc(): LarDoc | undefined };
      return h.isReady() ? [{ id, tiddlers: h.doc()?.tiddlers ?? {} }] : [];
    });
    /** Every document `face` owns, by what names it; its catalog and its canon read only while the face stands worn. */
    const ownedBy = (face: number): Record<string, string[]> => {
      const group = groups[face]!, bags = personaScopedBagIds(group);
      const named = tiddlersHeld().flatMap(({ tiddlers }) => Object.entries(tiddlers) as Array<[string, { text?: unknown }]>);
      return {
        planes: documentsOf(face).map(idOf),
        catalog: tiddlersHeld().filter(({ tiddlers }) => bags.identities in tiddlers && bags.sessions in tiddlers).map(({ id }) => id),
        selves: [idOf(selvesRecordOf(group).url)],
        slots: layers[face]!.filter((id) => id in vessel.repo.handles),
        canon: named.flatMap(([title, t]) => title.startsWith(DAEMON_CANON_TITLE_ROOT) ? [idOf(String(t.text))] : []).filter((id) => id in vessel.repo.handles),
      };
    };
    const held = (owned: Record<string, string[]>): string[] => Object.entries(owned).flatMap(([kind, ids]) => ids.filter((id) => id in vessel.repo.handles).map((id) => `${kind} ${id}`));
    const settled = async (face: number): Promise<{ handles: number; parts: number }> => {
      expect(await wear(face)).toEqual({ turned: true });
      await vessel.poolSettled();
      await vessel.homeWikiSettled();
      return { handles: Object.keys(vessel.repo.handles).length, parts: vessel.standingParts().length };
    };
    const first = ownedBy(0);
    // The daemon island opens the face's three layers in its own Repo, so the vessel's Repo never lists them.
    expect(first["slots"], "the daemon wiki's layers stand in their island alone").toEqual([]);
    for (const kind of ["planes", "catalog"]) expect(first[kind]!.length, `the first face's ${kind} stand named`).toBeGreaterThan(0);
    expect(held(first).length, "CONTROL: a worn face's documents stand in the Repo").toBeGreaterThan(5);
    let second = { handles: 0, parts: 0 };
    for (let turn = 1; turn <= 4; turn += 1) {
      await settled(1);
      expect(held(first), `turn ${turn}: what the Repo holds of the face that left`).toEqual([]);
      const back = await settled(0);
      if (turn === 2) second = back;
    }
    expect({ handles: Object.keys(vessel.repo.handles).length, parts: vessel.standingParts().length }).toEqual(second);
  });

  test("W6 RED: a folder laid mid-switch takes no watch for the face that leaves, and an event for the restarting island drops by name", async () => {
    // Each folder belongs to the face that made its wiki: "two" makes tide, "one" makes ebb. An empty wiki lays no folder of its own.
    const ids: Record<string, string> = {};
    for (const [face, slug] of [[1, "tide"], [0, "ebb"]] as const) { await wear(face); ids[slug] = /"slug":"(id-[a-z2-7]{26})"/.exec(JSON.stringify(await ask("init-wiki", { slug })))![1]!; }
    const folderOf = (slug: string): string => join(ROOT, "realms", slug, "wikis", slug);
    const watches = (slug: string): string[] => vessel.standingParts().filter((part) => part.startsWith("the workspace ") && (part.includes(slug) || part.includes(ids[slug]!)));
    const lay = (slug: string): void => {
      mkdirSync(folderOf(slug), { recursive: true });
      const { listenable, payload } = bagProjectedEvent("lar:///probe", { bagId: `lar:///ha.ka.ba/wikis/${ids[slug]}/working`, path: folderOf(slug) });
      vessel.eventBus.enqueueToRing("vm-ring", "worker.event", { wikiId: ids[slug]!, listenable, payload });
    };
    const undressed = (): boolean => !vessel.standingParts().includes("the disk's declared mints");
    const midway: string[][] = [];
    const hearing = vessel.eventBus.subscribe("worker.event", () => { if (undressed()) midway.push(watches("tide")); });
    const said = vi.spyOn(console, "log"), faults = vi.spyOn(console, "error");
    try {
      let turning = true;
      const turned = wear(1).finally(() => { turning = false; });
      while (turning) { if (undressed()) lay("tide"); await new Promise((r) => setTimeout(r, 20)); }
      expect(await turned).toEqual({ turned: true });
      expect(midway.length, "events heard while no face stood dressed").toBeGreaterThan(0);
      expect(midway.flat(), "the watches a folder took while no face stood dressed").toEqual([]);
      expect(said.mock.calls.map(String).filter((line) => line.includes("a worker event dropped")).length, "events that met the restarting island").toBeGreaterThan(0);
      expect(faults.mock.calls.map(String).filter((line) => line.includes("handler error")), "faults thrown into the bus").toEqual([]);
    } finally { hearing.cancel(); said.mockRestore(); faults.mockRestore(); }
    await vessel.poolSettled();
    expect(watches("tide"), "the face now worn watches the folder once").toHaveLength(1);
    // CONTROL: the same event under a worn face arms the folder's watch, and each folder waits for the face that made its wiki.
    expect(await wear(0)).toEqual({ turned: true });
    await vessel.poolSettled();
    expect([watches("tide").length, watches("ebb").length], "worn as one, ebb's folder not laid").toEqual([0, 0]);
    lay("ebb");
    await expect.poll(() => watches("ebb").length).toBe(1);
    expect(await wear(1)).toEqual({ turned: true });
    await vessel.poolSettled();
    expect([watches("tide").length, watches("ebb").length], "worn as two").toEqual([1, 0]);
    expect(await wear(0)).toEqual({ turned: true });
    await vessel.poolSettled();
    expect([watches("tide").length, watches("ebb").length], "worn as one").toEqual([0, 1]);
  });

  test("W9 RED: a canon that will not read refuses the turn in its own words, and the house stays up on the face that wears", async () => {
    await stands("written by one");
    const kept = await withLarRoot(ROOT, async () => join(larSealHome(), "nexus", "kahu-realm", nexus, `${encodeURIComponent("lar:///ha.ka.ba/bags/lararium")}.json`));
    const whole = readFileSync(kept, "utf8");
    await vessel.dropFace(1);
    // A folder where the kept registration rests: the house can neither read the file nor write it again.
    rmSync(kept); mkdirSync(kept);
    try {
      expect(await wear(1)).toMatchObject({ turned: false, refused: expect.stringMatching(/^the house canon did not read for this face/) });
      expect(vessel.mountOrdinal()).toBe(0);
      setMountedFace(0);
      expect(await reads()).toContain("written by one");
    } finally { rmSync(kept, { recursive: true }); writeFileSync(kept, whole); vessel.releaseFace(1); setMountedFace(0); }
    expect(await wear(1)).toEqual({ turned: true });
    expect(await wear(0)).toEqual({ turned: true });
  });

  test("W8 RED: a small house restarted while the admitted face stays locked reads the canon, so that face takes the seat in place once it opens", async () => {
    await front.close();
    await vessel.teardown();
    release();
    release = (await holdLarRoot(ROOT, async () => {
      const homes = { identity: larIdentityDir(), storage: larDataDir(), seal: larSealHome() };
      const holder = makeCustodyHolder({ io: new FsCustodyIo(homes), homes });
      seatCustody(holder);
      const route = [{ kind: "passphrase" as const, passphrase: TEST_PASSPHRASE }];
      await holder.unlock(route);
      await holder.unlockFace({ ordinal: 1 }, route);
      setMountedFace(1);
      vessel = await openNodeVessel({ hostId: "lararium-node", wikiId: "lararium", storageDir: STORAGE, genesisDir: GENESIS });
      expect(vessel.mountOrdinal()).toBe(1);
      expect(await loadIdentityAnchors(0).catch(() => null), "the first face rests locked").toBeNull();
      await holder.unlockFace({ ordinal: 0 }, route);
      expect(await wear(0)).toEqual({ turned: true });
      expect(vessel.mountOrdinal()).toBe(0);
    })).release;
  });
});
