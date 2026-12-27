/**
 * binding-reads-the-composition — a slot binding roots in what the vessel composed, never in the keyhive's readiness.
 *
 * Under a face composition an ask that meets the daemon island before its keyhive stands waits on the seat reading (an
 * event) and answers the face's own binding; only the floor composition (no face, a herm-relay's stack) answers the floor.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/island-seeding (#/waves "split")
 */
import { homeOnRepo } from "./face-home-fixture.js";
import { standHermLayers } from "@lararium/mesh/herm-layers";
import type { Repo } from "@lararium/mesh/automerge-repo";
import { memoryRepo } from "./memory-repo.js";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { mintFaceAnchor } from "@lararium/mesh/face-anchor";
import { type AutomergeUrl } from "@lararium/mesh/automerge";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { DAEMON_BAG_ID, SECRET_HOME_ID } from "@lararium/mesh/lar-uris";
import { vesselStateStoreOf } from "@lararium/mesh/vessel-state";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { materializeSharedLarDoc, personaKelBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { personaKelChainForPrefix } from "@lararium/mesh/persona-kel-board";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { daemonSlotTitle } from "@lararium/mesh/device-daemon-docs";
import { KeyhiveProvider, runFoundingCeremony } from "../src/index.js";
import { operatorDaemonOptions } from "../src/operator-daemon-behavior.js";
import { Hive } from "../src/hive.js";
import { serveHives } from "../src/hive-port.js";
import { nameWikiStore } from "@lararium/mesh/wiki-stores";
import { ownLayerUrl } from "./own-layer.js";
import { VesselIslandPoolCore } from "@lararium/mesh/vessel-island-pool-core-door";
import { mkEa, mkTeardownAck } from "@lararium/mesh/island-protocol";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { wikiBagUri } from "@lararium/mesh/wiki-recipe";
import { deterministicDocUrl } from "@lararium/mesh/deterministic-doc";
import { VerbTable } from "@lararium/tw5";
import { makeVesselResidency } from "../../lararium-tw5/src/vessel-residency-wiring.js";
import { testVesselTagDoor } from "../../lararium-mesh/tests/vessel-tag-fixture.js";
import type { DocHandle } from "@lararium/mesh/automerge";
import { tiddlerText } from "@lararium/mesh/base-doc";
import { testFaceCard } from "./test-face-card.js";

/** The next key the test face's inception commits, off a card no test signs with. */
const RECOVERY_KEY = (await testFaceCard(200)).recovery.verifyingKey;

const seed = new Uint8Array(32).fill(37);

type Ceremony = Awaited<ReturnType<typeof runFoundingCeremony>>;
let repo: Repo;
let ceremony: Ceremony;
let verifyingKey: string;
let kel: { prefix: string; chain: NonNullable<ReturnType<typeof personaKelChainForPrefix>> };
let daemonHandle: Awaited<ReturnType<Repo["find"]>>;
let secretHandle: DocHandle<LarDoc>;

beforeAll(async () => {
  repo = memoryRepo();
  const probe = new KeyhiveProvider();
  await probe.init({ seed, eventStore: { put: async () => {}, list: async () => [] } });
  verifyingKey = (await probe.whoami()).replace(/^0x/, "");
  await probe.dispose();
  secretHandle = await repo.create<LarDoc>(emptyLarDoc());
  ceremony = await runFoundingCeremony({ lightHome: homeOnRepo(repo), vesselTag: testVesselTagDoor(1),
    repo, secretHandle, placeVerifyingKey: verifyingKey, vesselDisplayName: "Gate witness",
    binding: { mode: "self-stood", signerSeed: seed, recoveryVerifyingKey: RECOVERY_KEY, circleSeed: new Uint8Array(32).fill(0xc1) }, hearthTrueName: "", nexusPubkey: verifyingKey,
  });
  const board = await materializeSharedLarDoc(repo, personaKelBoardDocUrl(verifyingKey), "board:persona-kel");
  const chain = personaKelChainForPrefix(board.doc(), ceremony.personaKelPrefix);
  if (!chain) throw new Error("the founding seated no persona KEL");
  kel = { prefix: ceremony.personaKelPrefix, chain };
  daemonHandle = await repo.find<LarDoc>(ceremony.daemonUrl as AutomergeUrl);
});

afterAll(async () => { if (repo) await repo.shutdown(); });

async function island(options: { floor?: boolean; floorKey?: "stands"; catalogs?: boolean; hivePort?: MessagePort } = {}) {
  const composite = new CompositeStore();
  const daemonStore = new AutomergeDocStore(daemonHandle as never, DAEMON_BAG_ID);
  composite.addLayer({ bagId: DAEMON_BAG_ID, store: daemonStore, writable: true });
  daemonStore.markSyncComplete();
  // The vessel alone makes the herm's layers, ahead of every island.
  await standHermLayers(repo, daemonHandle as never, verifyingKey);
  const stateHandle = await repo.create<LarDoc>(emptyLarDoc());
  const vesselState = vesselStateStoreOf(stateHandle as never);
  const working = wikiSlotUri("daemon", "working");
  const workingHandle = await repo.create<LarDoc>(emptyLarDoc());
  composite.addLayer({ bagId: working, store: new AutomergeDocStore(workingHandle, working), writable: true, defaultWritable: true });
  const secretStore = new AutomergeDocStore(secretHandle as never, SECRET_HOME_ID);
  secretStore.markSyncComplete();
  // THE COMPOSED CONTEXT holds no engine: any read of the engine or the shore's probes throws by name, so a stand that reached for
  // them before the daemon's TW5 boot fails this fixture.
  const bare = { composite, vesselState, secretStore, repo, recipe: { wikiSlug: "daemon" }, handles: new Map(), post: vi.fn(), ...(options.floorKey ? { floorKey: options.floorKey } : {}),
    ...(options.catalogs ? { catalogUrl: (await repo.create<LarDoc>(emptyLarDoc())).url, faceCatalogUrl: (await repo.create<LarDoc>(emptyLarDoc())).url } : {}) };
  const engineless = new Set(["tw5", "requestDrain", "saveBagOf", "receipt"]);
  const ctx = new Proxy(bare, { get: (target, key, receiver) => {
    if (typeof key === "string" && engineless.has(key)) throw new Error(`the composed context holds no ${key}: custody read the engine`);
    return Reflect.get(target, key, receiver);
  } });
  const daemonAuth = {
    placeVerifyingKey: verifyingKey, registerBags: [DAEMON_BAG_ID], archiveOpens: false,
    ...(options.floor ? {} : {
      personaGroupId: ceremony.personaGroupId, faceAddressSecret: "7a".repeat(32), meshCabalDocIdHex: ceremony.meshCabalDocIdHex,
      signerDid: ceremony.signerDid, personaKel: kel, deviceEdge: ceremony.founderEdge,
      faceAnchor: mintFaceAnchor({ personaGroup: ceremony.personaGroupId, personaKelPrefix: ceremony.personaKelPrefix,
        personaRootDid: ceremony.founderEdge.personaRootDid, edge: ceremony.founderEdge, leaseEpoch: 0 }),
      atom: { seed: Buffer.from(ceremony.atomSeed).toString("hex"), key: ceremony.founderEdge.deviceVerifyingKey },
      veilArchiveBytes: ceremony.veilArchive,
    }),
  };
  const options_ = operatorDaemonOptions({ daemonAuth } as never, { dyadReading: async () => "clear" as const, ...(options.hivePort ? { hivePort: options.hivePort } : {}) });
  const trace = { wikiDocId: "automerge:daemon-wiki", libraryBagDocIds: [] as readonly string[] };
  return {
    stateHandle,
    hear: (fn: (m: { type: string; slugs?: readonly string[]; left?: readonly string[] }) => void) => { bare.post.mockImplementation(fn as never); },
    posts: () => bare.post.mock.calls.map(([m]) => m as { type: string; slugs?: readonly string[] }),
    daemonDoc: () => daemonHandle.doc() as LarDoc,
    bind: (slug: string) => options_.resolveBinding!(ctx as never, `fingerprint-${slug}`, { wikiDocId: `automerge:${slug}-wiki`, libraryBagDocIds: [] }, slug),
    ask: () => options_.resolveBinding!(ctx as never, "fingerprint", trace, "daemon"),
    stand: () => options_.verifierFactory!(ctx as never),
    composed: () => options_.onComposed!(ctx as never),
    ctx, options_,
  };
}

/** One host task: every microtask the island queued has run. A scheduler yield, never a clock that decides. */
const hostTask = () => new Promise<"waits">((resolve) => setImmediate(() => resolve("waits")));

describe("a slot binding reads the composition first (unknown means wait)", () => {
  test("under a face composition, an ask ahead of the keyhive waits and answers the face's own binding once the seat stands", async () => {
    const { ask, stand, stateHandle } = await island();
    const early = ask();
    expect(await Promise.race([early.then(() => "answered" as const, () => "refused" as const), hostTask()])).toBe("waits");

    await stand();
    const answered = await early;
    const late = await ask();
    expect(answered).toEqual(late);                      // one answer, early or late: never the floor's by default
    // The answer names the FACE's device slots, the entries the vessel state holds under the face's group.
    const entries = (stateHandle.doc() as LarDoc).tiddlers;
    expect(answered.workingUrl).toBe(String(tiddlerText(entries[daemonSlotTitle("working", ceremony.personaGroupId)])));
    expect(answered.draftUrl).toBe(String(tiddlerText(entries[daemonSlotTitle("draft", ceremony.personaGroupId)])));
  });

  test("custody stands over the composition: the keyhive, its holder and the seat answer the binding before any engine boots", async () => {
    const { ask, composed, stateHandle } = await island();
    const early = ask();
    expect(await Promise.race([early.then(() => "answered" as const, () => "refused" as const), hostTask()])).toBe("waits");
    // Only the composition laid: no writable marker, no ea, no engine. The binding settles on custody alone.
    composed();
    const answered = await early;
    const entries = (stateHandle.doc() as LarDoc).tiddlers;
    expect(answered.workingUrl).toBe(String(tiddlerText(entries[daemonSlotTitle("working", ceremony.personaGroupId)])));
    expect(answered.draftUrl).toBe(String(tiddlerText(entries[daemonSlotTitle("draft", ceremony.personaGroupId)])));
  });

  test("the herm answers all three layers while its vessel stays locked and its face never stands, and a seat that lands moves none", async () => {
    const { bind, stand, posts } = await island();
    const early = await bind("herm");
    expect([early.workingUrl, early.draftUrl, early.personalUrl].every(Boolean), "the place holds all three").toBe(true);
    expect(await Promise.race([bind("garden").then(() => "answered" as const), hostTask()]), "a face's wiki still waits").toBe("waits");

    await stand();
    expect(await bind("herm"), "the same three, before and after").toEqual(early);
    expect(posts().filter((m) => m.type === "daemon:wiki-seats-moved").flatMap((m) => m.slugs ?? [])).not.toContain("herm");
  });

  test("under the floor composition, an ask answers by the floor's own word with no keyhive to wait on", async () => {
    const { ask } = await island({ floor: true });
    // No verifier stands here: the floor composition names no face, so nothing waits. This island holds no floor key, so the
    // floor's own word refuses by name; either way the ask settles at once.
    const [settled] = await Promise.allSettled([ask()]);
    expect(settled.status === "rejected" ? String(settled.reason) : "answered").toMatch(/floor|answered/);
  });
});

/** The vessel's own wiring, pool and collector over a scripted worker, fed by one daemon island's real answers and posts. */
function vesselOver(slug: string, bind: Awaited<ReturnType<typeof island>>["bind"], hear: Awaited<ReturnType<typeof island>>["hear"]) {
  const grants: Record<string, unknown>[] = [];
  const pool = new VesselIslandPoolCore({
    resolvePluginCids: async () => ({ ok: true as const, pluginCids: [] }),
    host: {
      newDocsChannel: () => { const { port1, port2 } = new MessageChannel(); return { mainPort: port1, docsPort: port2 }; },
      spawnWorker: () => {
        const heard = new Set<(raw: unknown) => void>();
        return {
          post: (raw: unknown) => {
            const m = raw as { type: string; grants?: Record<string, unknown> };
            if (m.type === "manifest") grants.push(m.grants!);
            // A layer the wiki gains joins the standing island: its grants widen where they stand.
            const { gained, requestId } = raw as { gained?: Record<string, unknown>; requestId?: string };
            if (m.type === "wiki:stand-again") {
              Object.assign(grants.at(-1)!, gained);
              queueMicrotask(() => { for (const h of [...heard]) h({ type: "wiki:verb-result", requestId, result: {} }); });
            }
            if (m.type === "manifest" || m.type === "teardown") queueMicrotask(() => { for (const h of [...heard]) h(m.type === "teardown" ? mkTeardownAck() : mkEa(slug)); });
          },
          listen: (h: (raw: unknown) => void) => { heard.add(h); return () => { heard.delete(h); }; },
          onError: () => () => {}, terminate: () => {},
        };
      },
    } as never,
  });
  const url = (name: string) => deterministicDocUrl(`real-event-${name}`);
  const catalog = { tiddlers: { [wikiBagUri(slug)]: storedLarRecord(wikiBagUri(slug), { text: url("canon") }, "lararium-seed") } } as unknown as LarDoc;
  const { wireToPool } = makeVesselResidency(() => pool as never, { wikiActivationCap: 2, wikiHoldBudget: 1 }, { onUndeliverableAlert: () => {} });
  const cap = wireToPool({ pool: pool as never, coreHash: "c0", islandUrl: url("island"), catalogHandle: { doc: () => catalog, url: url("catalog") } as never, daemon: {
    // Every vessel stands a herm unasked (proven in seat-follow-scenario); this rig counts its one wiki's islands alone.
    resolveBinding: (_f: string, _t: unknown, named: string) => named === "herm" ? Promise.reject(new Error("this rig stands no herm")) : bind(named),
    onEvictRequest: () => {}, onResidencyOp: () => {}, onWikiAlert: () => {}, onGrantedVerb: () => {}, daemonHandle: {},
    onWikiSeatsMoved: (fn: (slugs: readonly string[], left: readonly string[]) => void) => hear((m) => { if (m.type === "daemon:wiki-seats-moved") fn(m.slugs ?? [], m.left ?? []); }),
  } as never });
  return { pool, cap, grants };
}

describe("the vessel's kept specs follow the seat this island reads", () => {
  test("the first ask lays every layer and a second changes nothing in the face's records or documents", async () => {
    const { bind, stand, posts, daemonDoc } = await island();
    await stand();
    const stands = () => JSON.stringify([Object.keys(daemonDoc().tiddlers).sort(), Object.keys(repo.handles).sort()]);
    const first = await bind("garden");
    expect(first.personalUrl && first.draftUrl && first.workingUrl).toBeTruthy();
    const before = stands();
    expect(await bind("garden")).toEqual(first);
    expect(stands(), "a second ask lays nothing").toBe(before);
    expect(posts().filter((m) => m.type === "daemon:wiki-seats-moved"), "the vessel already holds the answer it asked for").toEqual([]);
  });

  test("a share another face lands moves the wiki's standing island onto the shared layer, once the hive seats this face there", async () => {
    const open = (fill: number) => Hive.open({ seed: async () => new Uint8Array(32).fill(fill), rest: { read: async () => null, swap: async () => {} } });
    const mine = await open(0x71), owner = await open(0x72), { port1, port2 } = new MessageChannel();
    const home = { hive: mine, backend: { locks: async () => [], holds: async (address: string) => /^[0-9a-f]{64}$/.test(address), news: async () => {}, handed: async () => {} } };
    const shut = serveHives({ place: home, face: (key) => key === ceremony.founderEdge.deviceVerifyingKey ? home : null, begins: () => {}, onDark: () => () => {} }, port1 as unknown as MessagePort);
    const { bind, stand, hear, ctx } = await island({ catalogs: true, hivePort: port2 as unknown as MessagePort });
    await stand();
    const { pool, cap, grants } = vesselOver("orchard", bind, hear);
    expect((await cap.ensureActive("orchard")).ok).toBe(true);
    const own = grants[0]!["workingUrl"], shared = ownLayerUrl("orchard", 0x72);
    expect([own === shared, grants[0]!["writeSlot"]], "the wiki wakes on the face's own layer, and writes it").toEqual([false, undefined]);

    const catalog = await repo.find<LarDoc>((ctx as unknown as { faceCatalogUrl: string }).faceCatalogUrl as AutomergeUrl);
    const lock = await owner.storeBorn(), name = (locks: string[]) => nameWikiStore(catalog, "orchard", shared, "test", { owner: "0x" + "72".repeat(32), locks });
    await name([lock]);
    for (let i = 0; i < 20; i++) await hostTask();
    expect(grants, "a name in the catalog seats nobody").toHaveLength(1);
    await owner.meet(await mine.card()); await mine.meet(await owner.card());
    await owner.seat(lock, mine.id, "read");
    await mine.hear(await owner.eventsFor(mine.id));
    await name([lock, "ee".repeat(32)]);
    await vi.waitFor(() => { expect(grants).toHaveLength(2); expect(pool.has("orchard")).toBe(true); });
    expect([grants[1]!["workingUrl"], grants[1]!["writeSlot"]], "a reader mounts the shared layer and writes its own personal one").toEqual([shared, "personal"]);
    await pool.disposeAll();
    shut(); port1.close(); await mine.close(); await owner.close();
  });

  test("a wiki that wakes before the seat's lift stands on the face's own layers already, so the lift moves no island", async () => {
    // The place stood the wiki at its floor, before any face.
    const floor = await (await island({ floor: true, floorKey: "stands" })).bind("meadow");
    expect(floor.draftUrl && floor.personalUrl).toBeTruthy();
    const { bind, composed, stand, hear } = await island({ floorKey: "stands", catalogs: true });
    // Each layer the lift mints raises a membership act of its own; this test leaves those unheard, so the lift's own word carries it.
    const unheard = vi.spyOn(KeyhiveProvider.prototype, "onMembership").mockReturnValue(() => {});
    composed();   // custody and the seat stand; the lift still waits on the working layer's attach
    const { pool, cap, grants } = vesselOver("meadow", bind, hear);
    expect((await cap.ensureActive("meadow")).ok).toBe(true);
    // The face's own three layers stand from the first moment, never the floor's, so the lift pours into documents the island reads.
    const layers = ["personalUrl", "draftUrl", "workingUrl"] as const, own = { ...grants[0]! };
    for (const layer of layers) expect(own[layer], layer).toEqual(expect.not.stringMatching(floor[layer]!));
    await stand();
    expect(await bind("meadow")).toMatchObject(Object.fromEntries(layers.map((layer) => [layer, own[layer]])));
    expect([grants, pool.has("meadow")], "one island stood throughout, on the layers it woke with").toEqual([[own], true]);
    unheard.mockRestore();
    await pool.disposeAll();
  });

  test("retire-wiki takes the wiki's island down and drops its kept spec through the daemon's own hook", async () => {
    // The face's hive at the vessel: its home here keeps no layer of the wiki yet, so nobody else can sit on one.
    const mine = await Hive.open({ seed: async () => new Uint8Array(32).fill(0x73), rest: { read: async () => null, swap: async () => {} } }), { port1, port2 } = new MessageChannel();
    const home = { hive: mine, backend: { locks: async () => [], holds: async () => false, news: async () => {}, handed: async () => {} } };
    const shut = serveHives({ place: home, face: (key) => key === ceremony.founderEdge.deviceVerifyingKey ? home : null, begins: () => {}, onDark: () => () => {} }, port1 as unknown as MessagePort);
    const { bind, stand, hear, ctx, options_ } = await island({ catalogs: true, hivePort: port2 as unknown as MessagePort });
    await stand();
    const { pool, cap } = vesselOver("willow", bind, hear);
    expect((await cap.ensureActive("willow")).ok).toBe(true);
    // The face's own mint left the wiki's name in its half of the catalog.
    const half = await repo.find<LarDoc>((ctx as unknown as { faceCatalogUrl: string }).faceCatalogUrl as AutomergeUrl);
    await half.change((d) => { d.tiddlers[wikiBagUri("willow")] = storedLarRecord(wikiBagUri("willow"), { text: deterministicDocUrl("willow-canon") }, "test"); });
    const registry = new VerbTable();
    const wired = new Proxy(ctx, { get: (target, key) => key === "tw5" ? {} : Reflect.get(target, key) });   // the verbs wire past the engine boot
    options_.wireWorkerVerbs!(registry, wired as never);
    await registry.get("retire-wiki")!({ slug: "willow" }, { daemon: {}, invocation: { requestId: "retire-1" }, presenter: `0x${ceremony.founderEdge.deviceVerifyingKey}`, asker: "cli", local: true, cap: async () => ({ ok: true }) } as never);
    await vi.waitFor(() => expect(pool.keptWikis()).toEqual([]));
    expect(pool.has("willow")).toBe(false);
    await pool.disposeAll();
    shut(); port1.close(); port2.close(); await mine.close();
  });
});
