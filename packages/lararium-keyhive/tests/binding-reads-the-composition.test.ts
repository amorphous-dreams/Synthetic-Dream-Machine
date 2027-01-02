/**
 * binding-reads-the-composition — a slot binding roots in what the vessel composed, never in the keyhive's readiness.
 *
 * Under a face composition an ask that meets the daemon island before its keyhive stands waits on the seat reading (an
 * event) and answers the face's own binding; only the floor composition (no face, a herm-relay's stack) answers the floor.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/island-seeding (#/waves "split")
 */
import { addressOfDocument } from "@lararium/mesh/automerge-repo";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { wikiLayers } from "@lararium/mesh/layer-address";
import { faceHomeOver } from "../src/face-home.js";
import { openFaceBook } from "../src/face-book.js";
import { userIdOf } from "@lararium/mesh/user-id";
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
import { runFoundingCeremony } from "../src/index.js";
import { ed25519VerifyingKeyFromSeed } from "@lararium/mesh/ed25519-door";
import { faceVotums } from "../src/face-votums.js";
import { faceHand } from "../src/face-hand.js";
import { hivesOverPort } from "../src/hive-port.js";
import { operatorDaemonOptions } from "../src/operator-daemon-behavior.js";
import { faceHivePort } from "./face-hive-port.js";
import { Hive } from "../src/hive.js";
import { nameWikiStore } from "@lararium/mesh/wiki-stores";
import { ownFaceLayerUrl, ownLayerUrl } from "./own-layer.js";
import { VesselIslandPoolCore } from "@lararium/mesh/vessel-island-pool-core-door";
import { mkEa, mkTeardownAck } from "@lararium/mesh/island-protocol";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { daemonFaceCanonBag, hatWikiId, wikiBagUri, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { buildIntent } from "@lararium/mesh/intent-issue";
import { intentId, landIntent } from "@lararium/mesh/intent-entry";
import { faceIntentVerbs } from "@lararium/mesh/intent-verbs";
import { personaBagIdFor, personaSiblingBagIds } from "@lararium/mesh/persona-scope";
import { makeCatalogAccessor } from "@lararium/tw5";
import { hearthName } from "@lararium/mesh/hearth-roster";
import { deterministicDocUrl } from "@lararium/mesh/deterministic-doc";
import { VerbTable, layIslandComposition, standLayersOf, type GrantedVerbRoad } from "@lararium/tw5";
import { answerWikiIslandAsks, turnRepoReach } from "@lararium/mesh/repo-wear";
import { makeVesselResidency } from "../../lararium-tw5/src/vessel-residency-wiring.js";
import { testVesselTagDoor } from "../../lararium-mesh/tests/vessel-tag-fixture.js";
import type { DocHandle } from "@lararium/mesh/automerge";
import { standVesselBindings } from "../../lararium-browser/src/vessel-bindings.js";
import type { PortHomes } from "../src/hive-port.js";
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
  verifyingKey = await ed25519VerifyingKeyFromSeed(seed);
  secretHandle = await repo.create<LarDoc>(emptyLarDoc());
  ceremony = await runFoundingCeremony({ lightHome: homeOnRepo(repo), vesselTag: testVesselTagDoor(1),
    repo, secretHandle, placeVerifyingKey: verifyingKey,     binding: { signerSeed: seed, recoveryVerifyingKey: RECOVERY_KEY, circleSeed: new Uint8Array(32).fill(0xc1) }, hearthTrueName: "", nexusPubkey: verifyingKey,
  });
  const board = await materializeSharedLarDoc(repo, personaKelBoardDocUrl(verifyingKey), "board:persona-kel");
  const chain = personaKelChainForPrefix(board.doc(), ceremony.personaKelPrefix);
  if (!chain) throw new Error("the founding seated no persona KEL");
  kel = { prefix: ceremony.personaKelPrefix, chain };
  daemonHandle = await repo.find<LarDoc>(ceremony.daemonUrl as AutomergeUrl);
});

afterAll(async () => { if (repo) await repo.shutdown(); });

/** The worn face's hive as its founding left it, behind a vessel's port. */
const wornHive = (holds?: (address: string) => boolean) => faceHivePort({ ...(holds ? { holds } : {}), atom: { seed: Buffer.from(ceremony.atomSeed).toString("hex"), key: ceremony.founderEdge.deviceVerifyingKey }, group: ceremony.personaGroupId, archive: ceremony.veilArchive });

async function island(options: { floor?: boolean; floorKey?: "stands"; catalogs?: boolean; hivePort?: MessagePort; secret?: number } = {}) {
  const composite = new CompositeStore();
  const daemonStore = new AutomergeDocStore(daemonHandle as never, DAEMON_BAG_ID);
  composite.addLayer({ bagId: DAEMON_BAG_ID, store: daemonStore, writable: true });
  daemonStore.markSyncComplete();
  // The vessel alone makes the herm's layers, ahead of every island.
  await standHermLayers(repo, daemonHandle as never, verifyingKey);
  const stateHandle = await repo.create<LarDoc>(emptyLarDoc());
  const vesselState = vesselStateStoreOf(stateHandle as never);
  const secretStore = new AutomergeDocStore(secretHandle as never, SECRET_HOME_ID);
  secretStore.markSyncComplete();
  const handles = new Map<string, DocHandle<LarDoc>>();
  // THE COMPOSED CONTEXT holds no engine: any read of the engine or the shore's probes throws by name, so a stand that reached for
  // them before the daemon's TW5 boot fails this fixture.
  const bare = { composite, vesselState, secretStore, repo, recipe: { wikiSlug: "daemon" }, handles, standLayers: standLayersOf(layIslandComposition({ composite, recipe: { wikiSlug: "daemon" }, ready: [] }), handles), post: vi.fn(), ...(options.floorKey ? { floorKey: options.floorKey } : {}),
    ...(options.catalogs ? { catalogUrl: (await repo.create<LarDoc>(emptyLarDoc())).url, faceCatalogUrl: (await repo.create<LarDoc>(emptyLarDoc())).url } : {}) };
  const engineless = new Set(["tw5", "requestDrain", "saveBagOf", "receipt"]);
  const ctx = new Proxy(bare, { get: (target, key, receiver) => {
    if (typeof key === "string" && engineless.has(key)) throw new Error(`the composed context holds no ${key}: custody read the engine`);
    return Reflect.get(target, key, receiver);
  } });
  const daemonAuth = {
    placeVerifyingKey: verifyingKey, registerBags: [DAEMON_BAG_ID], archiveOpens: false,
    ...(options.floor ? {} : {
      personaGroupId: ceremony.personaGroupId, faceAddressSecret: (options.secret ?? 0x7a).toString(16).repeat(32), meshCabalDocIdHex: ceremony.meshCabalDocIdHex,
      signerDid: ceremony.signerDid, personaKel: kel, deviceEdge: ceremony.founderEdge,
      faceAnchor: mintFaceAnchor({ personaGroup: ceremony.personaGroupId, personaKelPrefix: ceremony.personaKelPrefix,
        personaRootDid: ceremony.founderEdge.personaRootDid, edge: ceremony.founderEdge, leaseEpoch: 0 }),
      atom: { key: ceremony.founderEdge.deviceVerifyingKey },
      veilArchiveBytes: ceremony.veilArchive,
    }),
  };
  // The worn face's own hive stands at the vessel, grown from its atom seed, unless the test hands its own port.
  const hivePort = options.hivePort ?? (options.floor ? undefined : (await wornHive()).port);
  const options_ = operatorDaemonOptions({ daemonAuth } as never, { dyadReading: async () => "clear" as const, ...(hivePort ? { hivePort } : {}) });
  const trace = { wikiDocId: "automerge:daemon-wiki", libraryBagDocIds: [] as readonly string[] };
  return {
    hear: (fn: (m: { type: string; slugs?: readonly string[]; left?: readonly string[] }) => void) => { bare.post.mockImplementation(fn as never); },
    posts: () => bare.post.mock.calls.map(([m]) => m as { type: string; slugs?: readonly string[] }),
    daemonDoc: () => daemonHandle.doc() as LarDoc,
    bind: (slug: string) => options_.resolveBinding!(ctx as never, `fingerprint-${slug}`, { wikiDocId: `automerge:${slug}-wiki`, libraryBagDocIds: [] }, slug),
    ask: () => options_.resolveBinding!(ctx as never, "fingerprint", trace, "daemon"),
    stand: () => options_.verifierFactory!(ctx as never),
    composed: () => options_.onComposed!(ctx as never),
    ctx, options_, daemonAuth,
    // The verbs wire past the engine boot.
    verbs: (registry: VerbTable): void => { options_.wireWorkerVerbs!(registry, new Proxy(ctx, { get: (target, key) => key === "tw5" ? {} : Reflect.get(target, key) }) as never); },
  };
}

/** A browser's vessel (`vessel-bindings`): it answers each binding itself and runs no daemon island; the rig lends its documents alone. */
async function browserVessel(rig: { port: MessagePort; homes: PortHomes }, secret?: number) {
  const at = await island({ catalogs: true, hivePort: rig.port, ...(secret ? { secret } : {}) });
  const { catalogUrl, faceCatalogUrl } = at.ctx as unknown as { catalogUrl: string; faceCatalogUrl: string };
  const daemonAuth = { ...at.daemonAuth, handleIndex: 0 }, told: { wikiSlug: string; cause: unknown }[] = [];
  const vessel = standVesselBindings({
    repo, auth: daemonAuth as never, daemon: daemonHandle as never, secretHome: secretHandle, hives: rig.homes, dyadReading: async () => "clear" as const, fileSlot: () => {},
    grants: { catalogUrl, faceCatalogUrl, floorUrl: null, floorKey: "stands" },
  });
  vessel.shores.onWikiAlert((wikiSlug, _message, cause) => { told.push({ wikiSlug, cause }); });
  let post: (m: { type: string; slugs?: readonly string[]; left?: readonly string[] }) => void = () => {};
  vessel.shores.onWikiSeatsMoved((slugs, left) => post({ type: "daemon:wiki-seats-moved", slugs, left }));
  return {
    ctx: at.ctx, daemonAuth, vessel, told, verbs: (registry: VerbTable): void => vessel.verbs(registry),
    bind: (slug: string) => vessel.shores.resolveBinding(`fingerprint-${slug}`, { wikiDocId: `automerge:${slug}-wiki`, libraryBagDocIds: [] }, slug),
    stand: async () => { vessel.stand(); },
    hear: (fn: typeof post) => { post = fn; },
  };
}
/** The two places a vessel's bindings stand: a node's daemon island, a browser's vessel worker. */
const PLACES = [["the daemon island", (rig: Awaited<ReturnType<typeof wornHive>>) => island({ catalogs: true, hivePort: rig.port })], ["the vessel worker", (rig: Awaited<ReturnType<typeof wornHive>>) => browserVessel(rig)]] as const;

/** One host task: every microtask the island queued has run. A scheduler yield, never a clock that decides. */
const hostTask = () => new Promise<"waits">((resolve) => setImmediate(() => resolve("waits")));

describe("a slot binding reads the composition first (unknown means wait)", () => {
  test("under a face composition, an ask ahead of the keyhive waits and answers the face's own binding once the seat stands", async () => {
    const { ask, stand } = await island();
    const early = ask();
    expect(await Promise.race([early.then(() => "answered" as const, () => "refused" as const), hostTask()])).toBe("waits");

    await stand();
    const answered = await early;
    const late = await ask();
    expect(answered).toEqual(late);                      // one answer, early or late: never the floor's by default
    // The answer names the FACE's own layers, at the addresses its private name computes; the vessel state names none.
    expect([answered.personalUrl, answered.workingUrl]).toEqual([ownFaceLayerUrl("daemon", "personal", 0x7a), ownLayerUrl("daemon", 0x7a)]);
  });

  test("custody stands over the composition: the keyhive, its holder and the seat answer the binding before any engine boots", async () => {
    const { ask, composed } = await island();
    const early = ask();
    expect(await Promise.race([early.then(() => "answered" as const, () => "refused" as const), hostTask()])).toBe("waits");
    // Only the composition laid: no writable marker, no ea, no engine. The binding settles on custody alone.
    composed();
    const answered = await early;
    expect([answered.personalUrl, answered.workingUrl]).toEqual([ownFaceLayerUrl("daemon", "personal", 0x7a), ownLayerUrl("daemon", 0x7a)]);
  });

  test("the herm answers both its layers while its vessel stays locked and its face never stands, and a seat that lands moves none", async () => {
    const { bind, stand, posts } = await island();
    const early = await bind("herm");
    expect([early.workingUrl, early.personalUrl].every(Boolean), "the place holds both").toBe(true);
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

test("RED a wiki verb run at the browser's vessel says what it moved: a founded wiki to the vessel's own listeners, a moved recipe to the live wiki", async () => {
  let rests = true;
  // The face's founding opened its book of names, so a making has a page to rest.
  const name = () => new Uint8Array(32).fill(0x7a), book = documentIdOfUrl(wikiLayers(name(), "daemon").personal)!;
  await openFaceBook(faceHomeOver(repo, { begins: () => {}, holds: async () => false }), name);
  const { vessel, told, stand } = await browserVessel(await wornHive((address) => rests || address === addressOfDocument(book)));
  await stand();
  rests = false;   // what the wiki verbs begin rests nowhere yet
  const table = new VerbTable(), founded: string[] = [];
  vessel.verbs(table);
  vessel.shores.onWikiSeatsMoved((_slugs, _left, made) => { founded.push(...made); });
  const run = (action: string, args: Record<string, unknown>) => table.get(action)!(args, { invocation: { requestId: "r1", action, args }, asker: "cli" } as never);
  expect(await run("init-wiki", { slug: "orchard" })).toMatchObject({ status: "minted" });
  const [orchard] = founded; expect(founded).toEqual([expect.stringMatching(/^id-/)]);
  expect(await run("add-bag", { slug: orchard, bagUrl: "lar:///ha.ka.ba/bags/pears" })).toMatchObject({ status: "added" });
  expect(told).toEqual([{ wikiSlug: orchard, cause: "add-bag" }]);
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
    expect(first.personalUrl && first.workingUrl).toBeTruthy();
    const before = stands();
    expect(await bind("garden")).toEqual(first);
    expect(stands(), "a second ask lays nothing").toBe(before);
    expect(posts().filter((m) => m.type === "daemon:wiki-seats-moved"), "the vessel already holds the answer it asked for").toEqual([]);
  });

  test.each(PLACES)("bound at %s, a share another face lands moves the wiki's standing island onto the shared layer, once the hive seats this face there", async (_at, place) => {
    const open = (fill: number) => Hive.open({ seed: async () => new Uint8Array(32).fill(fill), rest: { read: async () => null, swap: async () => {} } });
    const rig = await wornHive(), mine = rig.hives.get(ceremony.founderEdge.deviceVerifyingKey)!, owner = await open(0x72);
    const { bind, stand, hear, ctx } = await place(rig);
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
    rig.shut(); await mine.close(); await owner.close();
  });

  test("a wiki that wakes before the seat's lift stands on the face's own layers already, so the lift moves no island", async () => {
    // The place stood the wiki at its floor, before any face.
    const floor = await (await island({ floor: true, floorKey: "stands" })).bind("meadow");
    expect(floor.personalUrl).toBeTruthy();
    const { bind, composed, stand, hear } = await island({ floorKey: "stands", catalogs: true });
    composed();   // custody and the seat stand; the lift still waits on the working layer's attach
    const { pool, cap, grants } = vesselOver("meadow", bind, hear);
    expect((await cap.ensureActive("meadow")).ok).toBe(true);
    // The face's own layers stand from the first moment, never the floor's, so the lift pours into documents the island reads.
    const layers = ["personalUrl", "workingUrl"] as const, own = { ...grants[0]! };
    for (const layer of layers) expect(own[layer], layer).toEqual(expect.not.stringMatching(floor[layer]!));
    await stand();
    expect(await bind("meadow")).toMatchObject(Object.fromEntries(layers.map((layer) => [layer, own[layer]])));
    expect([grants, pool.has("meadow")], "one island stood throughout, on the layers it woke with").toEqual([[own], true]);
    await pool.disposeAll();
  });

  test("the vessel worker answers a wiki's layers itself, with no island standing", async () => {
    const rig = await wornHive(), at = await browserVessel(rig);
    at.vessel.stand();
    const bound = await at.bind("garden");
    expect([bound.personalUrl, bound.workingUrl]).toEqual([ownFaceLayerUrl("garden", "personal", 0x7a), ownLayerUrl("garden", 0x7a)]);
    expect(bound.userId, "the wiki's engine hears whom the face signs as").toBe(userIdOf("7a".repeat(32), "garden"));
    expect(await at.vessel.userIds(ceremony.founderEdge.deviceVerifyingKey, ["daemon", "garden", "herm"])).toEqual({ daemon: userIdOf("7a".repeat(32), "daemon"), garden: bound.userId });
    at.vessel.stop(); rig.shut();
  });

  test("a call signs by the presenter its door settled: the worn face by its id in each wiki, a stranger, the herm and an unbound claim by none", async () => {
    const at = await island({ catalogs: true });
    await at.stand();
    const mine = ceremony.founderEdge.deviceVerifyingKey, signs = (presenter: string, bound: boolean, slug: string) => at.options_.signsAs!(at.ctx as never, presenter, bound, slug);
    expect([await signs(mine, true, "garden"), await signs(mine, false, "daemon"), await signs(mine, true, "herm")]).toEqual([userIdOf("7a".repeat(32), "garden"), userIdOf("7a".repeat(32), "daemon"), null]);
    expect([await signs(`0x${"5e".repeat(32)}`, true, "garden"), await signs(`0x${"5e".repeat(32)}`, false, "garden")]).toEqual([null, null]);
  });

  test("the vessel worker begins the worn face's own daemon wiki where its layers never stood, and names a face beside it by its canon", async () => {
    const beside = { handleIndex: 7, personaGroupId: "0x" + "9c".repeat(32), faceRelation: "9d9d9d9d-9d9d-4d9d-9d9d-9d9d9d9d9d9d", faceAddressSecret: "9e".repeat(32), atom: { key: "9f".repeat(32) } };
    const rig = await wornHive(), other = await faceHivePort({ atom: { seed: "91".repeat(32), key: beside.atom.key }, holds: () => false });
    let seated = false;
    const hiveBeside = other.hives.get(beside.atom.key)!, know = vi.spyOn(hiveBeside, "knows").mockImplementation(async () => seated);
    const news = new Set<() => void>(); vi.spyOn(hiveBeside, "onMoved").mockImplementation((hear) => { news.add(hear); return () => { news.delete(hear); }; });
    const homes = { ...rig.homes, face: (key: string) => rig.homes.face(key) ?? other.homes.face(key) };
    const { vessel, bind } = await browserVessel({ port: rig.port, homes }, 0x5b), layers = [ownFaceLayerUrl("daemon", "personal", 0x5b), ownLayerUrl("daemon", 0x5b)];
    const held = () => layers.map((url) => Object.hasOwn(repo.handles, url.replace("automerge:", "")));
    expect(held(), "no layer of this face stood here").toEqual([false, false]);
    vessel.stand();
    const bound = await bind("daemon");
    expect([bound.personalUrl, bound.workingUrl]).toEqual(layers);
    expect(held()).toEqual([true, true]);

    const wiki = hatWikiId(hearthName(beside.atom.key));
    await expect(bind(wiki), "a face that stands shut").rejects.toThrow(/face-not-open/);
    vessel.lit(beside as never);
    expect((await bind(wiki)).hat).toMatchObject({ hearth: hearthName(beside.atom.key), canonBag: daemonFaceCanonBag(beside.faceRelation) });
    const seen = await bind(wiki);
    expect([seen.personalUrl, seen.workingUrl], "a look begins nothing").toEqual([null, null]);
    const opens = () => vessel.pageSeat.resolveBinding("fingerprint", { wikiDocId: "automerge:daemon-wiki", libraryBagDocIds: [] }, wiki);
    await expect(opens(), "a face its circle never seated here").rejects.toThrow(/face-unseated/);
    const heard = vi.fn(), stopped = vi.fn();
    vessel.onSeated(beside.atom.key, heard); vessel.onSeated(beside.atom.key, stopped)();
    expect(await vessel.seated(beside.atom.key)).toBe(false);
    expect(heard).not.toHaveBeenCalled();
    seated = true;
    for (const hear of [...news]) hear();
    await expect.poll(() => heard.mock.calls.length, { message: "the seat's own news tells whoever waited" }).toBe(1);
    expect(stopped).not.toHaveBeenCalled();
    const page = await opens();
    expect([page.personalUrl, page.workingUrl], "the face's own page begins them").toEqual([ownFaceLayerUrl("daemon", "personal", 0x9e), ownLayerUrl("daemon", 0x9e)]);
    expect(page.hat).toEqual(seen.hat);
    expect(await repo.find<LarDoc>(page.workingUrl as AutomergeUrl).then((layer) => layer.isReady())).toBe(true);
    await vessel.dark(beside.atom.key);
    await expect(bind(wiki)).rejects.toThrow(/face-not-open/);
    vessel.stop(); rig.shut(); other.shut(); know.mockRestore();
  });

  test("RED pages in an unworn face's own folder here begin its daemon layers as its wiki wakes, at the address every device of that face computes; CONTROL: an empty folder, or a face its circle never seated, begins none", async () => {
    const diskMirrors = [{ bagId: wikiSlotUri("daemon", "working"), mirrorRoot: "/house/faces/ben/wikis/daemon", scope: "daemon" }];
    const ben = { handleIndex: 7, personaGroupId: "0x" + "7c".repeat(32), faceRelation: "7d7d7d7d-7d7d-4d7d-9d7d-7d7d7d7d7d7d", faceAddressSecret: "7e".repeat(32), atom: { key: "7f".repeat(32) }, diskMirrors };
    const rig = await wornHive(), other = await faceHivePort({ atom: { seed: "71".repeat(32), key: ben.atom.key }, holds: () => false });
    let seated = false;
    const know = vi.spyOn(other.hives.get(ben.atom.key)!, "knows").mockImplementation(async () => seated);
    const { vessel, bind } = await browserVessel({ port: rig.port, homes: { ...rig.homes, face: (key: string) => rig.homes.face(key) ?? other.homes.face(key) } }, 0x5b), wiki = hatWikiId(hearthName(ben.atom.key));
    vessel.stand();
    const own = ownLayerUrl("daemon", 0x7e).replace("automerge:", ""), begun = () => Object.hasOwn(repo.handles, own);
    vessel.lit({ ...ben, folderHolds: true } as never);
    expect([(await bind(wiki)).workingUrl, begun()], "its circle seated nobody here").toEqual([null, false]);
    await vessel.dark(ben.atom.key); vessel.lit({ ...ben, folderHolds: false } as never);
    seated = true;
    expect([(await bind(wiki)).workingUrl, begun()], "an empty folder").toEqual([null, false]);
    await vessel.dark(ben.atom.key); vessel.lit({ ...ben, folderHolds: true } as never);
    const woke = await bind(wiki);
    expect([woke.personalUrl, woke.workingUrl]).toEqual([ownFaceLayerUrl("daemon", "personal", 0x7e), ownLayerUrl("daemon", 0x7e)]);
    expect(woke.hat, "no wear seated it, so its first wear still takes the seat").toMatchObject({ unseated: true, diskMirrors });
    vessel.stop(); rig.shut(); other.shut(); know.mockRestore();
  });

  test("RED a page's call runs in the worn face's own daemon wiki, and what that wiki asks for runs as the caller, under the reach of that call, until the call ends", async () => {
    const rig = await wornHive(), { vessel, bind } = await browserVessel(rig), key = ceremony.founderEdge.deviceVerifyingKey;
    vessel.stand();
    await bind("daemon");
    const placed: Parameters<GrantedVerbRoad>[0][] = [], house: { presenter?: string; asker?: string }[] = [], rest: string[] = [];
    let inside: (verb: Parameters<GrantedVerbRoad>[0]) => Promise<Record<string, unknown>> = async () => ({});
    const registry = new VerbTable();
    registry.register("share-list", async (_args, ctx) => { house.push({ presenter: ctx.presenter!, asker: ctx.asker! }); return { shares: [] }; });
    const calls = vessel.calls({
      registry, wake: async () => {},
      place: async (verb) => { placed.push(verb); return verb.verb === "call" ? inside(verb) : { ran: verb.verb }; },
      rest: async (verb) => { rest.push(verb); return { rested: verb }; },
    });
    /** The island's half of the ask, over the vessel's one answerer. */
    let hear: (msg: unknown) => void = () => {}, seq = 0;
    const answers = new Map<string, (msg: { result?: Record<string, unknown>; refusal?: string }) => void>();
    const unhear = answerWikiIslandAsks({ post: (msg) => answers.get((msg as { requestId: string }).requestId)?.(msg as never), listen: (cb) => { hear = cb; return () => {}; } }, repo);
    const ask = (call: string, verb: string, args: Record<string, unknown>) => new Promise<{ result?: Record<string, unknown>; refusal?: string }>((done) => {
      const requestId = `ask-${++seq}`; answers.set(requestId, done); hear({ type: "wiki:call-ask", requestId, call, verb, args });
    });

    let named = "";
    inside = async ({ grant }) => {
      named = grant.ask!.call!;
      return { list: await ask(named, "share-list", {}), herm: await ask(named, "tiddler-get", { recipe: "herm", title: "x" }), self: await ask(named, "call", {}), visit: await ask(named, "tiddler-get", { title: "x", target: 7 }), other: await ask(named, "seat-duties", {}), wrote: await ask(named, "tiddler-put", { recipe: "herm", title: "x", text: "y" }) };
    };
    const answer = await calls.call(key, "", { verb: "list", params: {} }, { hand: "cli" });
    // The grant opens the face's own daemon wiki, which no catalog names.
    expect(placed[0]).toMatchObject({ verb: "call", requestedBy: `0x${key}`, asker: "cli", grant: { wiki: "daemon", face: { group: ceremony.personaGroupId } } });
    expect(answer).toMatchObject({ list: { result: { shares: [] } }, herm: { result: { ran: "tiddler-get" } }, self: { refusal: "call-nested" }, visit: { refusal: "face-not-open" }, other: { result: { rested: "seat-duties" } }, wrote: { result: { ran: "tiddler-put" } } });
    expect(house).toEqual([{ presenter: `0x${key}`, asker: "cli" }]);
    expect(placed[1]).toMatchObject({ verb: "tiddler-get", requestedBy: `0x${key}`, asker: "cli", grant: { wiki: "herm" } });
    expect(rest).toEqual(["seat-duties"]);
    // WHOM THE FACE SIGNS AS crosses with an ask that may sign, and a place's wiki hears the id from home. A plain read carries none.
    expect(placed.slice(0, 3).map(({ grant }) => [grant.wiki, grant.ask?.signsAs])).toEqual([["daemon", userIdOf("7a".repeat(32), "daemon")], ["herm", undefined], ["herm", userIdOf("7a".repeat(32), "daemon")]]);

    expect((await ask(named, "share-list", {})).refusal, "the call ended, and its name with it").toBe("call-closed");
    expect((await ask("never-placed", "share-list", {})).refusal).toBe("call-closed");
    inside = async ({ grant }) => { turnRepoReach(repo, key); return { late: await ask(grant.ask!.call!, "share-list", {}) }; };
    expect(await calls.call(key, "", {}), "the face's reach turned while its call ran").toMatchObject({ late: { refusal: "wiki-grant-stale" } });
    expect(house).toHaveLength(1);

    // A PRESS takes the same road with no call around it: the house's own verb runs here, a record's read in the wiki that holds it.
    expect(await calls.run(key, "share-list", {})).toEqual({ shares: [] });
    expect(await calls.run(key, "tiddler-get", { recipe: "default", title: "x" })).toEqual({ ran: "tiddler-get" });
    expect(placed.at(-1)).toMatchObject({ grant: { wiki: "daemon", face: { group: ceremony.personaGroupId } } });
    await expect(calls.run("ab".repeat(32), "tiddler-get", { title: "x" }), "a face this house never lit").rejects.toMatchObject({ reason: "content-mounted-only" });
    unhear(); vessel.stop(); rig.shut();
  });

  test("RED the worn face's vow pays at the vessel, once, after the wiki it needs comes back; a second shore over the plane pays nothing", async () => {
    const rig = await wornHive(), at = await browserVessel(rig), { vessel, ctx, daemonAuth } = at, group = ceremony.personaGroupId;
    const { catalogUrl, faceCatalogUrl } = ctx as unknown as { catalogUrl: string; faceCatalogUrl: string };
    // A door reads its face's lineage off the board the manifest names.
    (daemonAuth as { personaKel?: object }).personaKel = { ...kel, board: personaKelBoardDocUrl(verifyingKey) };
    const personaBag = personaBagIdFor(group), intentsBag = personaSiblingBagIds(personaBag)!.intents;
    const plane = await repo.create<LarDoc>(emptyLarDoc()), planes: Record<string, string> = { [personaBag]: ceremony.personaUrl, [intentsBag]: plane.url };
    for (const url of [catalogUrl, faceCatalogUrl]) (await repo.find<LarDoc>(url as AutomergeUrl)).change((doc) => {
      for (const [bag, text] of Object.entries(planes)) doc.tiddlers[bag] = storedLarRecord(bag, { text }, "test");
    });
    vessel.stand();
    const ran: string[] = [];
    let away = true;
    vessel.calls({ registry: new VerbTable(), wake: async () => {}, place: async () => ({}),
      rest: async (verb) => { if (away) throw new Error("the engine left"); ran.push(verb); return { text: "Sweetmorn" }; } });

    // A second shore over the same plane and face, which runs no verb: it reads what the vessel paid.
    const paid = vi.fn(async () => ({})), key = ceremony.founderEdge.deviceVerifyingKey, hives = await wornHive(), hiveAt = hivesOverPort(hives.port), doorOf = async (atom: string) => hiveAt(atom), stops: (() => void)[] = [];
    const seats = faceVotums<{ repo: Repo }>({ auth: daemonAuth as never, siblings: () => new Map(), callingFace: () => null as never, signsAs: async () => null, doorOf: doorOf as never, dyadReading: async () => "clear" as const,
      handOf: (atom) => faceHand(atom, () => doorOf(atom) as never), petOf: () => null, stands: () => true, runs: () => false, run: paid, edits: async () => ({ ok: true }), wornWrites: async () => true, laneOf: async () => null,
      hold: (_key, pending) => pending, onStop: (stop) => { stops.push(stop); }, log: (line) => { console.log(`[seats] ${line}`); } });
    let seated!: (door: { outcomeNow(id: string): Promise<{ status: string }> }) => void;
    const seat = new Promise<Parameters<typeof seated>[0]>((settle) => { seated = settle; });
    seats.doors.serve();
    await seats.standWorn({ repo }, { group, edge: ceremony.founderEdge as never, catalog: makeCatalogAccessor(repo, catalogUrl, faceCatalogUrl), onDaemonChange: () => {} }, new Map(), ({ door }) => { seated(door); return () => {}; });
    const reads = await seat;

    const signer = faceHand(key, () => doorOf(key) as never);
    const vow = await buildIntent({ group, signer, verb: "ddate", args: { today: { year: 2026, month: 12, day: 29 } }, nonce: "", audience: { mode: "pinned", atom: key }, verbs: faceIntentVerbs() });
    await landIntent(plane, vow);
    const id = intentId(vow.body as never);
    await vi.waitFor(async () => expect(await reads.outcomeNow(id)).toMatchObject({ status: "owed" }));
    expect(ran, "no engine answered, so the vow stays open").toEqual([]);
    away = false;
    vessel.heed();
    await vi.waitFor(async () => expect(await reads.outcomeNow(id)).toMatchObject({ status: "landed" }), { timeout: 10_000 });
    vessel.heed(); await seats.flush(); await hostTask();
    expect(ran, "one vow, one run").toEqual(["ddate"]);
    expect(paid, "the shore that seats alone").not.toHaveBeenCalled();
    for (const stop of stops) stop();
    vessel.stop(); hives.shut(); rig.shut();
  });

  test.each(PLACES)("bound at %s, retire-wiki takes the wiki's island down and drops its kept spec through the daemon's own hook", async (_at, place) => {
    // The face's hive at the vessel: its home here keeps no layer of the wiki yet, so nobody else can sit on one.
    const rig = await wornHive(() => false), mine = rig.hives.get(ceremony.founderEdge.deviceVerifyingKey)!;
    const { bind, stand, hear, ctx, verbs } = await place(rig);
    await stand();
    const { pool, cap } = vesselOver("willow", bind, hear);
    expect((await cap.ensureActive("willow")).ok).toBe(true);
    // The face's own mint left the wiki's name in its half of the catalog.
    const half = await repo.find<LarDoc>((ctx as unknown as { faceCatalogUrl: string }).faceCatalogUrl as AutomergeUrl);
    await half.change((d) => { d.tiddlers[wikiBagUri("willow")] = storedLarRecord(wikiBagUri("willow"), { text: deterministicDocUrl("willow-canon") }, "test"); });
    const registry = new VerbTable();
    verbs(registry);
    await registry.get("retire-wiki")!({ slug: "willow" }, { daemon: {}, invocation: { requestId: "retire-1" }, presenter: `0x${ceremony.founderEdge.deviceVerifyingKey}`, asker: "cli", local: true, cap: async () => ({ ok: true }) } as never);
    await vi.waitFor(() => expect(pool.keptWikis()).toEqual([]));
    expect(pool.has("willow")).toBe(false);
    await pool.disposeAll();
    rig.shut(); await mine.close();
  });
});
