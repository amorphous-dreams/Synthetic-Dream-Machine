/**
 * a-wear-turns-the-hat: WEARING ANOTHER FACE MOVES THE POINTER OVER A STANDING VESSEL, and no moment of it serves one face's
 * documents under the other's proof. A real vessel holds two lit faces and nobody sits; a peer of another operator calls at its gate.
 * Each wear runs the ladder `lares wear` runs (`face-turn`), so a refusal puts back whatever that door puts back.
 *
 *   W1  the vessel stands on: its Repo, its pool and its daemon door, and each face reads its own page under one title
 *   W2  a peer of another operator, seated at the gate, reads the place's public board and no plane of either face: before, during and
 *       after the wear, on a session that stood and on fresh ones
 *   W3  RED: each ask placed before the wear answers with the page of the face it was made to, or refuses by name
 *   W4  RED: a face whose own book reads torn does not light: the wear refuses in words, the face worn before stays worn and answers, the
 *       mount and the vessel name the same face, and the peer reads neither face's plane meanwhile
 *   W5  RED: the documents of a face that locks leave the vessel's Repo with it, and locking over and over holds no more than one lock
 *   W6  (open) a laid folder takes one watch, for the face whose wiki it holds
 *   W9  RED: a canon that will not read parts no face from its pages: whatever the wear answers, one face stands worn and reads its own
 *   W8  RED: a house restarted with one face locked wears the other, and wears the first once it opens
 *
 * Canon: lar:///ha.ka.ba/lares/docs/pono/residency-follows-the-contract#/faces-sit-flat
 */
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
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
import { clearDaemonMount, daemonMountState, mountedFaceOrdinal, restoreDaemonMount, setMountedFace } from "../../dist/src/node-vessel-identity.js";
import { faceTurnLadder } from "@lararium/mesh/face-turn";
import { makeUdsSeat, serveUdsFront } from "../../dist/src/uds-channel.js";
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
  let holder!: ReturnType<typeof makeCustodyHolder>;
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
  /** Wear a face by the ladder the wear door runs: it names the mount, asks the vessel, and puts the mount back where the vessel refuses. */
  const ladder = (): ((face: number) => Promise<Record<string, unknown>>) => {
    let byOpening = false;
    const turns = faceTurnLadder({
      isUnlocked: () => holder.isUnlocked(), faceStanding: (ordinal) => holder.faceStanding({ ordinal }),
      mount: { worn: mountedFaceOrdinal, read: daemonMountState, set: setMountedFace, restore: restoreDaemonMount, clear: clearDaemonMount,
        byOpening: () => byOpening, setByOpening: (value) => { byOpening = value; } },
      recompose: async () => {
        const out = await vessel.wearMounted();
        return { standing: "the vessel", ...("turned" in out && out.turned ? {} : { refused: "refused" in out ? out.refused : JSON.stringify(out) }) };
      },
      standing: () => "the vessel", onLog: (line) => console.log(line),
    });
    return async (face) => await turns(face) as unknown as Record<string, unknown>;
  };
  const wear = (face: number): Promise<Record<string, unknown>> => ladder()(face);
  const wears = async (face: number): Promise<void> => {
    const out = await wear(face);
    expect(out["switchRefused"] ?? out["refused"], JSON.stringify(out).slice(0, 400)).toBeUndefined();
    expect(wornBoth(), "the mount and the vessel name one face").toEqual([face, face]);
  };
  /** Who wears, as the mount says it and as the vessel says it. */
  const wornBoth = (): Array<number | null | undefined> => [mountedFaceOrdinal(), vessel.wornOrdinal()];
  /** Lock a face's life and open it again, as the lock door and the next light do. */
  const opens = async (face: number): Promise<void> => { vessel.releaseFace(face); expect(await vessel.lightFace(face)).toBe("lit"); };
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

  /** Serve the vessel's door, where every ask below knocks. */
  const attach = (): void => {
    front = serveUdsFront({ claim: vessel.storeClaim });
    front.attach(makeUdsSeat({ standing: vessel.daemon.standing, answers: vessel.daemon.answers, placeVerb: (o) => vessel.daemon.placeVerb(o), claim: vessel.storeClaim, repo: vessel.repo, composedOrdinals: () => vessel.composedOrdinals(), faceLife: vessel.faceLife, siblingFaceOf: (p) => vessel.siblingFaceOf(p), peerKind: async () => "hand", wornOrdinal: () => vessel.wornOrdinal(), faceKey: (face) => vessel.faceKey(face), floorVerbs: floorVerbsFor(vessel.floorKey === "stands") }));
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
      holder = makeCustodyHolder({ io: new FsCustodyIo(homes), homes });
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
      attach();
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
  beforeEach(async () => { await wears(0); });

  test("W1: the vessel turns in place, and each face reads its own page under one title", async () => {
    const { repo, pool, daemon } = vessel;
    expect(JSON.stringify(await call({ title: PAGE, text: "written by one" }, "put"))).toContain('"decision":"put"');
    await wears(1);
    expect(await reads(), "the second face reads none of the first's page").not.toContain("written by one");
    expect(JSON.stringify(await call({ title: PAGE, text: "written by two" }, "put"))).toContain('"decision":"put"');
    await wears(0);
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
        // A wear takes a moment now, so the pointer keeps moving until the peer has opened several sessions beside it.
        for (let turn = 1; turn < 40 && during.met() < 4; turn += 1) await wears(turn % 2);
        await wears(1);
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
    await wears(0);
  });

  test("W3 RED: an ask that names its face reads that face across the wear; one that names none reads one face whole and says whose", async () => {
    await stands("written by one");
    await wears(1);
    await stands("written by two");
    await wears(0);
    const named = Array.from({ length: 6 }, () => ask("call", { verb: "get", params: { title: PAGE }, surface: "cli", face: 0 }));
    const bare = Array.from({ length: 6 }, () => call({ title: PAGE }));
    const turned = wears(1);
    for (const answer of await Promise.all(named)) expect(JSON.stringify(answer), "named before the wear").toContain("written by one");
    for (const answer of await Promise.all(bare)) {
      const said = JSON.stringify(answer), whose = (["one", "two"] as const).filter((who) => said.includes(`written by ${who}`));
      expect(whose, said.slice(0, 400)).toHaveLength(1);
      expect(said, "the answer names the face that read").toContain(`"face":${whose[0] === "one" ? 0 : 1}`);
    }
    await turned;
    expect(await reads()).toContain("written by two");
  });

  test("W4 RED: a face whose book reads torn refuses the wear in words, and the face worn before stays worn", async () => {
    await stands("written by one");
    const path = await withLarRoot(ROOT, async () => larBootstrapPath()), whole = readFileSync(path, "utf8");
    const bagsOf = (face: number) => personaScopedBagIds(groups[face]!);
    type Book = { entries: Record<string, { text: string }> };
    const breaks: Array<[string, (book: Book) => void]> = [
      ["a plane its book lacks", (book) => { delete book.entries[bagsOf(1).intents]; }],
      ["the first face's plane named as its own", (book) => { book.entries[bagsOf(1).persona]!.text = book.entries[bagsOf(0).persona]!.text; }],
    ];
    const during = asking(await callerFace(), [...documentsOf(0), ...documentsOf(1)]);
    try {
      await during.beside(async () => { for (const [what, harm] of breaks) {
        await vessel.dropFace(1);
        const book = JSON.parse(whole) as Book;
        harm(book);
        writeFileSync(path, JSON.stringify(book));
        vessel.releaseFace(1);
        const out = await wear(1);
        console.log(`[measured] ${what}: the wear answers ${JSON.stringify(out).slice(0, 400)}`);
        expect(out, what).toMatchObject({ switchRefused: expect.stringMatching(/./), wornAgain: 0 });
        expect(wornBoth(), `${what}: the mount and the vessel still name the face worn before`).toEqual([0, 0]);
        expect(await reads(), what).toContain("written by one");
      } });
    } finally {
      writeFileSync(path, whole);
      expect(await during.rest(), "during a wear that fails, and after it").toEqual([]);
    }
    await opens(1);
    await wears(1);
    await stands("written by two");
  });

  test("W5 RED: the documents of a face that locks leave the Repo with it, and four locks hold no more than two", async () => {
    const idOf = (url: string): string => url.replace(/^automerge:/, "");
    const tiddlersHeld = () => Object.entries(vessel.repo.handles).flatMap(([id, handle]) => {
      const h = handle as unknown as { isReady(): boolean; doc(): LarDoc | undefined };
      return h.isReady() ? [{ id, tiddlers: h.doc()?.tiddlers ?? {} }] : [];
    });
    /** Every document `face` owns, by what names it; its catalog and its canon read only while the face stands lit. */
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
    /** The second face wears while the first locks and opens again; what the Repo holds then. */
    const settled = async (): Promise<{ handles: number; parts: number }> => {
      await vessel.poolSettled();
      await vessel.homeWikiSettled();
      return { handles: Object.keys(vessel.repo.handles).length, parts: vessel.standingParts().length };
    };
    const first = ownedBy(0);
    // Each face's documents stand in that face's own workers, so the vessel's Repo may hold few of them or none: the lock ends the workers.
    expect(first["planes"]!.length, "the first face's planes stand named").toBeGreaterThan(0);
    expect(vessel.composedOrdinals(), "CONTROL: a lit face runs").toContain(0);
    console.log(`[measured] of a lit face the vessel's Repo holds ${held(first).length} documents`);
    await wears(1);
    let second = { handles: 0, parts: 0 };
    for (let turn = 1; turn <= 4; turn += 1) {
      await vessel.dropFace(0);
      await settled();
      expect(held(first), `lock ${turn}: what the Repo holds of the face that locked`).toEqual([]);
      expect(vessel.composedOrdinals(), `lock ${turn}: a locked face runs nothing`).not.toContain(0);
      await opens(0);
      const back = await settled();
      if (turn === 2) second = back;
    }
    expect(await settled()).toEqual(second);
  });

  // Who watches a lit face's other wikis while another face wears changes now (house.forges.forgetting); the walk takes it up once that settles.
  test.todo("W6 RED: a laid folder takes one watch, for the face whose wiki it holds");

  test("W9 RED: a canon that will not read leaves one face worn, and that face reads its own page", async () => {
    await stands("written by one");
    const kept = await withLarRoot(ROOT, async () => join(larSealHome(), "nexus", "kahu-realm", nexus, `${encodeURIComponent("lar:///ha.ka.ba/bags/lararium")}.json`));
    const whole = readFileSync(kept, "utf8");
    await vessel.dropFace(1);
    // A folder where the kept registration rests: the house can neither read the file nor write it again.
    rmSync(kept); mkdirSync(kept);
    try {
      vessel.releaseFace(1);
      const out = await wear(1), worn = vessel.wornOrdinal()!;
      console.log(`[measured] with the canon unreadable the wear answers ${JSON.stringify(out).slice(0, 400)}`);
      expect(wornBoth(), "the mount and the vessel name one face").toEqual([worn, worn]);
      const said = await reads();
      expect(said).toContain(worn === 0 ? "written by one" : "written by two");
      expect(said).not.toContain(worn === 0 ? "written by two" : "written by one");
    } finally { rmSync(kept, { recursive: true }); writeFileSync(kept, whole); }
    await opens(1);
    await wears(1);
    await wears(0);
  });

  test("W8 RED: a house restarted with one face locked wears the other, and wears the first once it opens", async () => {
    await stands("written by one");
    await front.close();
    await vessel.teardown();
    release();
    release = (await holdLarRoot(ROOT, async () => {
      const homes = { identity: larIdentityDir(), storage: larDataDir(), seal: larSealHome() };
      holder = makeCustodyHolder({ io: new FsCustodyIo(homes), homes });
      seatCustody(holder);
      const route = [{ kind: "passphrase" as const, passphrase: TEST_PASSPHRASE }];
      await holder.unlock(route);
      await holder.unlockFace({ ordinal: 1 }, route);
      setMountedFace(1);
      vessel = await openNodeVessel({ hostId: "lararium-node", wikiId: "lararium", storageDir: STORAGE, genesisDir: GENESIS });
      attach();
      expect([vessel.wornOrdinal(), vessel.mountOrdinal()], "worn, and nobody sits").toEqual([1, null]);
      expect(await reads()).not.toContain("written by one");
      expect(await loadIdentityAnchors(0).catch(() => null), "the first face rests locked").toBeNull();
      await holder.unlockFace({ ordinal: 0 }, route);
      await wears(0);
      expect(await reads()).toContain("written by one");
      expect(vessel.mountOrdinal(), "nobody sits").toBeNull();
    })).release;
  });
});
