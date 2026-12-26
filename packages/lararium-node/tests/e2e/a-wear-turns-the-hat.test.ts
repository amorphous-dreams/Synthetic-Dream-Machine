/**
 * a-wear-turns-the-hat: WEARING ANOTHER FACE MOVES THE POINTER OVER A STANDING VESSEL, and no moment of it serves one face's
 * documents under the other's proof. A real vessel holds two faces; a peer of another operator holds a grant the first face signed.
 *
 *   W1  the vessel turns in place: its Repo, its pool and its daemon door stand on, and each face reads its own page under one title
 *   W2  RED: the peer that reads the first face's plane by its grant asks for the second face's documents before, during and after the
 *       wear, on a session that stood and on a fresh one, and gets none. CONTROL: with the first face worn again it reads that plane
 *   W3  RED: each ask placed before the wear answers with the page of the face it was made to, or refuses by name
 *   W4  RED: a dress that fails midway leaves no face worn: the peer reads neither face's plane, and the next wears stand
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
import { Repo, type AutomergeUrl } from "@automerge/automerge-repo";
import { personaScopedBagIds } from "@lararium/mesh/persona-scope";
import { ed25519SignerFromSeed } from "@lararium/mesh/ed25519-door";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { LarWSClientAdapter } from "@lararium/mesh/lar-ws-client-adapter";
import { hearthPinIndex } from "@lararium/mesh/admit-gate-pin";
import { nexusAidOf } from "@lararium/mesh/nexus-seal-seed";
import type { GateBundlePin } from "@lararium/mesh/gate-bundle-door";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { selvesRecordOf } from "@lararium/mesh/persona-selves";
import { DAEMON_CANON_TITLE_ROOT, DAEMON_SLOT_TITLE_ROOT } from "@lararium/mesh/device-daemon-docs";
import { signFaceGrantRecord, faceGrantTitle } from "@lararium/keyhive";
import { makeCatalogAccessor } from "@lararium/tw5";
import { strangerFace, type CrossingFace } from "../../probes/crossing-synthetic-world.js";
import {
  runInit, runFoundTheFace, foundSeedCharter, loadIdentityAnchors, openNodeVessel, larBootstrapPath,
  larSealHome, readNexusDoc, writeNexusDoc, seatWardGatherer, seatFaceCard, seatFaceRoute,
  FsCustodyIo, makeCustodyHolder, seatCustody, larDataDir, larIdentityDir, loadVesselVerifyingKey,
} from "../../dist/src/index.js";
import { mountHttpFaceDispatcher } from "../../dist/src/http-face-dispatcher.js";
import { hearthSovereignPin } from "../../dist/src/hearth-sovereign-pin.js";
import { setMountedFace } from "../../dist/src/node-vessel-identity.js";
import { loadFaceAtomOfGroup } from "../../dist/src/face-atom-store.js";
import { makeUdsSeat, serveUdsFront } from "../../dist/src/uds-channel.js";
import { bagProjectedEvent } from "../../dist/src/journal-append-gate.js";
import { nameRealm, placeInRealm } from "../../dist/src/realm-labels.js";
import { floorVerbsFor } from "../../dist/src/floor-verbs.js";
import type { NodeVesselResult } from "../../dist/src/open-node-vessel.js";
import { holdLarRoot, withLarRoot } from "../../../../tests/harness/with-lar-root.js";
import { direct } from "../direct-store.js";
import { TEST_CUSTODY, TEST_PASSPHRASE, TEST_SLOT } from "../found-route.js";
import { houseFaceCard } from "../support/test-face-card.js";

seatFaceRoute(async () => [TEST_SLOT]);
seatFaceCard(houseFaceCard);
seatWardGatherer(async () => TEST_SLOT.pins.flatMap((pin) => (pin.kind === "passphrase" ? [{ kind: "passphrase" as const, passphrase: pin.passphrase }] : [])));

const ROOT = mkdtempSync(join(tmpdir(), "a-wear-turns-the-hat-"));
const STORAGE = join(ROOT, "hearth", "vessel"), GENESIS = join(ROOT, "genesis");
const PAGE = "lar:///ha.ka.ba/memory/the-same-title";

/** One peer's reach at the gate: its Repo asks for documents by url, and `holds` names each one whose bytes arrived. */
class Peer {
  readonly #client: LarWSClientAdapter;
  readonly #repo: Repo;
  readonly #got = new Set<string>();
  /** How many of this peer's sessions the vessel ended. */
  ended = 0;
  #met = false;
  constructor(url: string, pin: GateBundlePin, face: CrossingFace) {
    const pins = hearthPinIndex();
    pins.put("hearth", pin);
    this.#client = new LarWSClientAdapter({ url, pins, hearth: "hearth", nexus: pin.nexus, audience: DAEMON_BAG_ID,
      presentation: { certificate: face.certificate, signer: face.signer, arm: face.arm, history: face.history } });
    this.#client.on("peer-candidate", () => { this.#met = true; });
    this.#client.on("peer-disconnected", () => { this.ended += 1; });
    this.#repo = new Repo({ network: [this.#client] });
  }
  /** Ask once for `url`; true where its bytes arrived, false where the gate answered it holds none. */
  async reads(url: string, signal?: AbortSignal): Promise<boolean> {
    try { const h = await this.#repo.find<LarDoc>(url as AutomergeUrl, signal ? { signal } : {}); if (h.isReady() && h.doc()) this.#got.add(url); } catch { /* unavailable */ }
    return this.#got.has(url);
  }
  /** Ask for all of `urls` at once: the first whose bytes arrive, or null once each was answered none. No silent ask hides another's bytes. */
  async firstOf(urls: readonly string[], until?: AbortSignal): Promise<string | null> {
    const done = new AbortController();
    until?.addEventListener("abort", () => done.abort());
    try { return await Promise.any(urls.map(async (url) => { if (await this.reads(url, done.signal)) return url; throw new Error("answered none"); })); }
    catch { return null; }
    finally { done.abort(); }
  }
  /** Whether the gate opened a session to this peer: a line that never opened refuses nothing. */
  get met(): boolean { return this.#met; }
  /** Ask over and over until its bytes arrive. */
  async readsAtLast(url: string): Promise<void> { while (!await this.reads(url)) await new Promise((r) => setTimeout(r, 100)); }
  async leave(): Promise<void> { this.#client.disconnect(); await this.#repo.shutdown(); }
}

describe("a wear turns the hat over a standing vessel", () => {
  let vessel: NodeVesselResult, http: Server, wss: WebSocketServer, url: string, pin: GateBundlePin, nexus: string, requestedBy: string;
  let release = (): void => {};
  let front: ReturnType<typeof serveUdsFront>;
  const groups: string[] = [], planes: string[] = [];
  const holderFace = (): Promise<CrossingFace> => strangerFace(nexus, "holds a grant of the first face");
  /** The face `from` grants `to` its persona plane; answers that plane's address. */
  const grants = async (from: number, to: CrossingFace): Promise<string> => {
    const group = groups[from]!, bag = personaScopedBagIds(group).persona;
    const anchors = (await loadIdentityAnchors(from))!, seed = (await loadFaceAtomOfGroup(group))!;
    const joineeAgentIdHex = `0x${to.certificate.scope.faceKey}`;
    const rec = await signFaceGrantRecord({ kind: "face-join-grant", groupId: group, joineeAgentIdHex, founderCard: "test-founder-card", capEvents: [], reKeyed: false, serial: 1, reSealed: [], founderEdge: anchors.deviceEdge! }, ed25519SignerFromSeed(seed));
    const catalog = makeCatalogAccessor(vessel.repo, vessel.catalogHandleUrl);
    await (await catalog.homeStoreOf!(bag))!.put({ tiddler: { title: faceGrantTitle(group, joineeAgentIdHex), text: JSON.stringify(rec), kind: "face-join-grant" }, meta: { authority: "test-mint" } }, { kind: "lares-verb", requestId: `grant-${from}` });
    return (await catalog.urlOf(bag))!;
  };
  /** Open a fresh session as `face` on every beat until `rest`, and ask each for all of `docs`. No session waits on another, so one
   *  ask left hanging hides no other's bytes. `met` counts the sessions the gate opened; `beside` runs `work` and fails at the first
   *  document that arrives, whatever `work` still waits on. */
  const asking = (face: CrossingFace, docs: readonly string[]): { met(): number; beside(work: () => Promise<void>): Promise<void>; rest(): Promise<string[]> } => {
    const served = new Set<string>(), rounds: Promise<void>[] = [], done = new AbortController();
    let met = 0, leaks!: (why: Error) => void;
    const leaked = new Promise<never>((_, reject) => { leaks = reject; });
    leaked.catch(() => {});
    const round = async (): Promise<void> => {
      const peer = new Peer(url, pin, face);
      try { const doc = await peer.firstOf(docs, done.signal); if (doc !== null) { served.add(doc); leaks(new Error(`the gate served ${doc} to a peer its face never granted`)); } } finally { if (peer.met) met += 1; await peer.leave(); }
    };
    const beats = (async () => { while (!done.signal.aborted && served.size === 0) { rounds.push(round()); await new Promise((r) => setTimeout(r, 250)); } })();
    return { met: () => met, beside: (work) => Promise.race([work(), leaked]), rest: async () => { done.abort(); await beats; await Promise.all(rounds); return [...served]; } };
  };
  const wear = (face: number) => { setMountedFace(face); return vessel.wearMounted(); };
  /** One call over the vessel's own socket, as the command line sends it. */
  let asks = 0;
  const call = (params: Record<string, unknown>, verb = "get"): Promise<Record<string, unknown>> => new Promise((resolve, reject) => {
    const sock = createConnection(vessel.storeClaim.socketPath);
    let buf = "";
    sock.setEncoding("utf8");
    sock.on("connect", () => sock.write(JSON.stringify({ verb: "call", args: { verb, params, surface: "cli" }, requestedBy, requestId: `turn-${++asks}` }) + "\n"));
    sock.on("data", (chunk: string) => { buf += chunk; const nl = buf.indexOf("\n"); if (nl !== -1) { sock.end(); resolve(JSON.parse(buf.slice(0, nl)) as Record<string, unknown>); } });
    sock.on("error", reject);
  });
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
      await direct(runInit)({ storageDir: STORAGE, genesisDir: GENESIS, custody: TEST_CUSTODY, placeFoundingCard: { readBack: async () => {} } });
      await foundSeedCharter({ name: "two hats", readBack: async () => {} });
      const charter = readNexusDoc(larSealHome())!;
      nexus = nexusAidOf(charter)!;
      for (const [handleIndex, petname] of [[0, "one"], [1, "two"]] as const) await direct(runFoundTheFace)({ storageDir: STORAGE, genesisDir: GENESIS, handleIndex, petname });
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
      vessel = await openNodeVessel({ hostId: "lararium-node", wikiId: "lararium", storageDir: STORAGE, genesisDir: GENESIS, wss, dispatcher: mountHttpFaceDispatcher(http) });
      pin = await hearthSovereignPin(nexus);
      url = `ws://127.0.0.1:${(http.address() as AddressInfo).port}${pin.route}`;
      front = serveUdsFront({ claim: vessel.storeClaim });
      front.attach(makeUdsSeat({ standing: vessel.daemon.standing, answers: vessel.daemon.answers, placeVerb: (o) => vessel.daemon.placeVerb(o), claim: vessel.storeClaim, repo: vessel.repo, floorVerbs: floorVerbsFor(vessel.floorKey === "stands") }));
      const boot = JSON.parse(readFileSync(larBootstrapPath(), "utf8")) as { entries: Record<string, { text?: string }> };
      const entries = boot.entries;
      for (const face of [0, 1]) {
        const anchors = (await loadIdentityAnchors(face))!;
        groups.push(anchors.personaGroupId);
        planes.push(...Object.values(personaScopedBagIds(anchors.personaGroupId)).flatMap((bag) => (typeof bag === "string" && entries[bag]?.text ? [`${face}|${entries[bag]!.text}`] : [])));
      }
      // THE FIRST FACE GRANTS THE PEER ITS PLANE, as its own join publishes a grant.
      planeOf0 = await grants(0, await holderFace());
    })).release;
  });
  let planeOf0 = "";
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

  test("W2 RED: a peer contracted with the first face gets no document of the second, before, during or after; CONTROL: a peer the second face grants does", async () => {
    const second = documentsOf(1);
    expect(second.length, "the second face's documents stand named").toBeGreaterThan(0);
    const face = await holderFace();
    const standing = new Peer(url, pin, face);
    await standing.readsAtLast(planeOf0);
    expect(await standing.firstOf(second), "before the wear").toBeNull();
    const endedBefore = standing.ended, during = asking(face, second);
    const granted: Peer[] = [];
    try {
      await during.beside(async () => {
      expect(await wear(1)).toEqual({ turned: true });
      expect(standing.ended, "the session the peer held under the first face ended with that face's reach").toBeGreaterThan(endedBefore);
      // CONTROL: the second face's plane crosses this same gate, to the peer it granted.
      const other = await strangerFace(nexus, "holds a grant of the second face"), planeOf1 = await grants(1, other);
      expect(second).toContain(planeOf1);
      granted.push(new Peer(url, pin, other));
      await granted[0]!.readsAtLast(planeOf1);
      const fresh = new Peer(url, pin, face);
      // The first face's grant opens nothing under the second face's proof either.
      try { expect(await fresh.firstOf([...second, planeOf0]), "a new session after the wear").toBeNull(); expect(fresh.met, "the gate opened that session").toBe(true); }
      finally { await fresh.leave(); }
      });
    } finally {
      const served = await during.rest();
      await standing.leave();
      for (const peer of granted) await peer.leave();
      expect(during.met(), "sessions opened while it asked").toBeGreaterThan(1);
      expect(served, "during the wear and after it").toEqual([]);
    }
    expect(await wear(0)).toEqual({ turned: true });
    const again = new Peer(url, pin, face);
    try { await again.readsAtLast(planeOf0); } finally { await again.leave(); }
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
    const face = await holderFace();
    const standing = new Peer(url, pin, face);
    await standing.readsAtLast(planeOf0);
    const during = asking(face, documentsOf(1));
    try {
      await during.beside(async () => { for (const [what, harm, why] of breaks) {
        const book = JSON.parse(whole) as Book;
        harm(book);
        writeFileSync(path, JSON.stringify(book));
        expect(await wear(1), what).toMatchObject({ turned: false, refused: expect.stringMatching(why) });
        expect(vessel.mountOrdinal(), `${what}: no face stands worn`).toBeNull();
        expect(await reads(), what).not.toMatch(/written by (one|two)/);
        const peer = new Peer(url, pin, face);
        try { expect(await peer.firstOf([...documentsOf(1), planeOf0]), what).toBeNull(); expect(peer.met, `${what}: with no face worn, the gate opens no session`).toBe(false); }
        finally { await peer.leave(); }
        expect(standing.ended, `${what}: the session held under the first face ended`).toBeGreaterThan(0);
      } });
    } finally {
      writeFileSync(path, whole);
      const served = await during.rest();
      await standing.leave();
      expect(served, "during a wear that fails, and after it").toEqual([]);
    }
    expect(await wear(0)).toEqual({ turned: true });
    expect(await reads()).toContain("written by one");
    expect(await wear(1)).toEqual({ turned: true });
    await stands("written by two");
    expect(await wear(0)).toEqual({ turned: true });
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
        catalog: tiddlersHeld().filter(({ tiddlers }) => bags.circles in tiddlers && bags.sessions in tiddlers).map(({ id }) => id),
        selves: [idOf(selvesRecordOf(group).url)],
        slots: named.flatMap(([title, t]) => title.startsWith(DAEMON_SLOT_TITLE_ROOT) && title.endsWith(`/${encodeURIComponent(group)}`) ? [idOf(String(t.text))] : []),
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
    for (const kind of ["planes", "catalog", "slots"]) expect(first[kind]!.length, `the first face's ${kind} stand named`).toBeGreaterThan(0);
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
    for (const slug of ["tide", "ebb"]) { nameRealm(ROOT, slug); placeInRealm(ROOT, slug, { slug, id: null }); }
    const folderOf = (slug: string): string => join(ROOT, "realms", slug, "wikis", slug);
    const watches = (slug: string): string[] => vessel.standingParts().filter((part) => part.startsWith("the workspace ") && part.includes(slug));
    const lay = (slug: string): void => {
      mkdirSync(folderOf(slug), { recursive: true });
      const { listenable, payload } = bagProjectedEvent("lar:///probe", { bagId: `lar:///ha.ka.ba/wikis/${slug}/working`, path: folderOf(slug) });
      vessel.eventBus.enqueueToRing("vm-ring", "worker.event", { wikiId: slug, listenable, payload });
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
    // CONTROL: the same event under a worn face arms the folder's watch.
    expect(watches("ebb")).toEqual([]);
    lay("ebb");
    await expect.poll(() => watches("ebb").length).toBe(1);
    expect(await wear(0)).toEqual({ turned: true });
    await vessel.poolSettled();
    expect([watches("tide").length, watches("ebb").length], "each folder keeps one watch after another turn").toEqual([1, 1]);
  });
});
