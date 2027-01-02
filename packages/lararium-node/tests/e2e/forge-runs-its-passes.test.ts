/**
 * forge-runs-its-passes — THE ENGINE THE DOORS ANSWER FROM RUNS THE FORGE'S PASSES, on a real founded vessel
 * (lar:///ha.ka.ba/shrine/spirit/pueo/silent.pass.finds-its-voice): the hands lay each host fact through the tiddler door, so the
 * forge wiki's OWN engine (`wiki-engine`) is the one place a fact and the vulcan pass can meet. On the daemon island's plugin set
 * alone, which holds no `lararium-forge`, the pointer names vulcan, the facts stand, and nothing proposes.
 *
 *   F1  RED: the forge's engine holds the plugin its recipe names, and a trunk fact past the house's revision lands the raise page,
 *       a bench fact its proposal, and no pass reads unrun
 *   F2  RED: a wiki opened by its mount and by a door lists the same plugins, its recipe's floor plugin, its offering and its own module
 *       among them, and a second wiki lists neither by either road
 *   F3  RED: a house founded on an older engine, before the forge had a plugin, follows the shipped seed, and both roads hold it
 *   F4  RED: a startup module resting in a wiki runs once in one boot, though the wiki's mount and a door both read it,
 *       since the wiki's own island answers its doors (lar:///ha.ka.ba/course/one-island-one-engine)
 *   F5  RED: a bag named beside a wiki answers from the wiki's island where the island holds it, and from its own store where it does not; an oracle's
 *       shelf read answers from the library's island
 */
import { afterEach, describe, expect, test } from "vitest";
import { createConnection } from "node:net";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { withLarRoot } from "../../../../tests/harness/with-lar-root.js";
import { direct } from "../direct-built.js";
import { TEST_CUSTODY, TEST_PASSPHRASE, TEST_SLOT } from "../found-route.js";
import {
  runInit, runFoundTheFace, foundSeedCharter, openNodeVessel, seatFaceCard, seatFaceRoute, seatWardGatherer,
  FsCustodyIo, makeCustodyHolder, seatCustody, larDataDir, larIdentityDir, larSealHome, loadVesselVerifyingKey,
  casDirForStorage,
} from "../../dist/src/index.js";
import type { NodeVesselResult } from "../../dist/src/open-node-vessel.js";
import { makeUdsSeat, serveUdsFront } from "../../dist/src/uds-channel.js";
import { tapProcessStreams } from "../../dist/src/vessel-log-sink.js";
import { floorVerbsFor } from "../../dist/src/floor-verbs.js";
import { KILO_POINTER, benchFactTitle, proposalTitle } from "../../../lararium-tw5/src/vulcan-pass.js";
import { HOUSE_FACT, RAISE } from "../../../lararium-tw5/src/raise/raise-proposal.js";
import { benchTitleOf, seatWordOf, trunkFactTitle } from "@lararium/mesh/config-defaults";
import { heardTitleOf } from "../../../lararium-tw5/src/talos-pass.js";
import { ORACLE_SPREAD_PARAM, oracleShelfTitle } from "@lararium/mesh/oracle-cast";
import * as ed from "@noble/ed25519";
import { nodeNexusIsland } from "../../dist/src/nexus-standing.js";
import { loadFaceAtomKey } from "../../dist/src/face-keeper.js";
import { loadIdentityAnchors } from "../../dist/src/identity-anchors.js";
import { readFaceAddressSecret } from "../../dist/src/fleet-join-custody.js";
import { faceCatalogDocUrl } from "@lararium/mesh/catalog-view";
import { hearthName } from "@lararium/mesh/hearth-roster";
import { makeCatalogAccessor } from "@lararium/tw5";
import { ENGINE_CORE_ID, tiddlerText, type LarDoc } from "@lararium/mesh/base-doc";
import type { PortIslandToVesselMsg, PortMsg_Answer } from "@lararium/mesh/record-port";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { CORE_FLOOR_PLUGINS, hatWikiId, wikiBagUri, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { hex, sha256HexBytesSync } from "@lararium/mesh/crypto";
import { materializeSharedLarDoc, publicationDocUrl } from "@lararium/mesh/deterministic-doc";
import { GENESIS_FLOOR_TIDDLER, floorManifestBytes, readFloorManifest } from "@lararium/mesh/floor-manifest";
import { floorRequiredBlobIds, genesisOfferorSeed, resolveFloorOffering, signFloorOffering } from "@lararium/mesh/floor-offering";
import { computeEngineCid, computePluginsCid } from "@lararium/mesh/genesis-doc";
import { LARES_LARARIUM_FORGE_PLUGIN_URI, recipeUri } from "@lararium/mesh/lar-uris";
import { writeOfferingAnnounce } from "@lararium/mesh/offering-announce";
import { pluginOfferingCid, signPluginOffering } from "@lararium/mesh/plugin-offering";
import { houseFaceCard } from "../support/test-face-card.js";

seatFaceRoute(async () => [TEST_SLOT]);
seatFaceCard(houseFaceCard);
seatWardGatherer(async () => TEST_SLOT.pins.flatMap((pin) => (pin.kind === "passphrase" ? [{ kind: "passphrase" as const, passphrase: pin.passphrase }] : [])));

const SEAT = { forge: "node", repo: "amorphous-dreams-Synthetic-Dream-Machine" };
const HEAD = "df45987471aa", HOUSE = "354ebcfb2590";

async function unlockTestCustody(): Promise<void> {
  const homes = { identity: larIdentityDir(), storage: larDataDir(), seal: larSealHome() };
  const holder = makeCustodyHolder({ io: new FsCustodyIo(homes), homes });
  seatCustody(holder);
  const opened = await holder.unlock([{ kind: "passphrase", passphrase: TEST_PASSPHRASE }]);
  if (opened.reading !== "opens") throw new Error(`the test route did not open this root's custody: ${opened.reading}`);
  await holder.unlockFaces([{ kind: "passphrase", passphrase: TEST_PASSPHRASE }]);
}

const leaving: Array<() => Promise<void>> = [];
// A lit vessel's teardown stands its islands down (~4s alone); four e2e workers beside it stretch that past vitest's
// 10s hook default, as the companion set on shard 3 read. The hook takes the bound the vessel suites give theirs.
afterEach(async () => { while (leaving.length) await leaving.pop()!(); });

interface Staged { readonly root: string; readonly storageDir: string; readonly genesisDir: string }

const SHIPPED = join(import.meta.dirname, "..", "..", "..", "..", "genesis");

/** Rewrite the shipped genesis at `dir` as one an older engine baked, before the forge had a plugin: another core, and an offering without it. */
async function ageGenesis(dir: string): Promise<void> {
  const read = (cid: string) => new Uint8Array(readFileSync(join(dir, "cas", cid)));
  const rest = (bytes: Uint8Array) => { const cid = sha256HexBytesSync(bytes); writeFileSync(join(dir, "cas", cid), bytes); return cid; };
  const seed = JSON.parse(readFileSync(join(dir, "seed.json"), "utf8")) as { actorSeed: string; blobs: Record<string, { id: string; sha256: string }>; tiddlers: Record<string, { tiddler: { text?: string; cid?: string } }> };
  for (const [title, { tiddler }] of Object.entries(seed.tiddlers)) if (tiddler.text === LARES_LARARIUM_FORGE_PLUGIN_URI) delete seed.tiddlers[title];
  delete seed.blobs[LARES_LARARIUM_FORGE_PLUGIN_URI];
  const floor = seed.tiddlers[GENESIS_FLOOR_TIDDLER]!.tiddler.cid!, shipped = readFloorManifest(read(floor));
  if ("refusal" in shipped) throw new Error(shipped.reason);
  const offered = await resolveFloorOffering(shipped.manifest, async (cid) => read(cid), { required: floorRequiredBlobIds(seed.blobs) });
  if ("refusal" in offered) throw new Error(offered.reason);
  const core = seed.blobs[ENGINE_CORE_ID]!.sha256;
  const olderCore = rest(new Uint8Array([...read(core), ...new TextEncoder().encode("\n// an older bake\n")]));
  const offering = await signFloorOffering({ seed: genesisOfferorSeed(seed.actorSeed), blobs: offered.offering.blobs.filter((b) => b.id !== LARES_LARARIUM_FORGE_PLUGIN_URI) });
  const olderFloor = rest(floorManifestBytes({ ...shipped.manifest, engine: computeEngineCid(olderCore), plugins: rest(offering.bytes) }));
  // Every place the seed names one of the four moved addresses names the older one.
  const moved = [[core, olderCore], [computeEngineCid(core), computeEngineCid(olderCore)], [shipped.manifest.plugins, offering.cid], [floor, olderFloor]] as const;
  writeFileSync(join(dir, "seed.json"), moved.reduce((text, [from, to]) => text.replaceAll(from, to), JSON.stringify(seed)));
}

/** `older`: the house founds on an aged genesis (`ageGenesis`). `checkout`: a checkout of its own carries the `lares` canon, so it reads as a household's. */
async function stageFounded({ older = false, checkout = false } = {}): Promise<Staged> {
  const root = mkdtempSync(join(tmpdir(), "forge-runs-passes-"));
  const genesisDir = join(root, "genesis");
  const storageDir = join(root, "hearth", "vessel");
  cpSync(SHIPPED, genesisDir, { recursive: true });
  if (older) await ageGenesis(genesisDir);
  if (checkout) {
    writeFileSync(join(root, "pnpm-workspace.yaml"), "");
    for (const file of ["meta.mem", "carriage.bag.reads.mem"]) cpSync(join(SHIPPED, "..", "bags", "lararium", file), join(root, "bags", "lararium", file));
  }
  leaving.push(async () => { rmSync(root, { recursive: true, force: true }); });
  await withLarRoot(root, () => direct(runInit)({ storageDir, genesisDir, custody: TEST_CUSTODY, placeFoundingCard: { readBack: async () => {} } }));
  await withLarRoot(root, () => foundSeedCharter({ name: "forge passes founder", readBack: async () => {} }));
  await withLarRoot(root, () => direct(runFoundTheFace)({ storageDir, genesisDir }));
  return { root, storageDir, genesisDir };
}

/** One unlocked composition asking for `wikiId`; the root holds for the vessel's whole life (each island Worker copies the env). */
async function composeLit(at: Staged, wikiId: string, extra: Partial<Parameters<typeof openNodeVessel>[0]> = {}): Promise<{ vessel: NodeVesselResult; face: string; down: () => Promise<void> }> {
  const face = await withLarRoot(at.root, async () => { await unlockTestCustody(); return `0x${await loadFaceAtomKey(0)}`; });
  const previous = process.env["LAR_ROOT"];
  process.env["LAR_ROOT"] = at.root;
  const release = (): void => { if (previous === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = previous; };
  let vessel: NodeVesselResult;
  try {
    vessel = await openNodeVessel({ hostId: "forge-runs-passes", wikiId, storageDir: at.storageDir, genesisDir: at.genesisDir, ...extra });
  } catch (err) { release(); throw err; }
  const secret = await readFaceAddressSecret((await loadIdentityAnchors(0))?.personaGroupId ?? "");
  if (secret !== null) faceSecrets.set(vessel, secret);
  // One door serves every ask of this vessel, so an ask that holds leaves room for the next. A session's ask names the face its door verified.
  const front = serveUdsFront({ claim: vessel.storeClaim });
  front.attach(makeUdsSeat({
    standing: vessel.daemon.standing, answers: vessel.daemon.answers,
    placeVerb: (o) => vessel.daemon.placeVerb(o.requestedBy === face ? { ...o, face: "h0", ordinal: 0 } : o), claim: vessel.storeClaim, repo: vessel.repo,
    floorVerbs: floorVerbsFor(vessel.floorKey === "stands"), wornOrdinal: () => vessel.wornOrdinal(), faceKey: (ordinal) => vessel.faceKey(ordinal), siblingFaceOf: (p) => vessel.siblingFaceOf(p),
  }));
  let gone = false;
  const down = async () => { if (!gone) { gone = true; await front.close(); try { await vessel.teardown(); } finally { release(); } } };
  leaving.push(down);
  return { vessel, face, down };
}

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

let asks = 0;
async function askVerb(at: Staged, vessel: NodeVesselResult, verb: string, args: Record<string, unknown>, { session, ...says }: { seat?: "ai"; session?: string } = {}): Promise<Record<string, unknown>> {
  const requestedBy = session ?? await withLarRoot(at.root, async () => `0x${await loadVesselVerifyingKey()}`);
  return askOverChannel(vessel.storeClaim.socketPath, { verb, args, requestedBy, requestId: `${verb}-forge-${++asks}`, ...says });
}

/** A verb's output, wherever the outcome line carries it. */
const outputOf = (answer: Record<string, unknown>): Record<string, unknown> =>
  ((answer["results"] as { summary?: { output?: Record<string, unknown> } } | undefined)?.summary?.output
    ?? (answer["output"] as Record<string, unknown> | undefined) ?? {});

/** The record's fields in `recipe`, or null where none stands. */
async function fieldsIn(at: Staged, vessel: NodeVesselResult, recipe: string, title: string): Promise<Record<string, unknown> | null> {
  const got = outputOf(await askVerb(at, vessel, "tiddler-get", { recipe, title }));
  const tiddler = got["tiddler"] as { fields?: Record<string, unknown> } | null | undefined;
  return tiddler?.fields ?? null;
}

async function put(at: Staged, vessel: NodeVesselResult, recipe: string, title: string, args: Record<string, unknown>): Promise<void> {
  const answer = await askVerb(at, vessel, "tiddler-put", { recipe, title, ...args });
  expect(answer["status"], `the put of ${title} into ${recipe} lands: ${JSON.stringify(answer).slice(0, 600)}`).toBe("done");
}

/** Read until `pred` holds, or answer the last read at the deadline. */
async function until<T>(read: () => Promise<T>, pred: (v: T) => boolean, ms: number): Promise<T> {
  const deadline = Date.now() + ms;
  let last = await read();
  while (!pred(last) && Date.now() < deadline) { await new Promise((r) => setTimeout(r, 500)); last = await read(); }
  return last;
}

type Ask = (slug: string, filter: string) => Promise<string[]>;
/** The waits a vessel's `onPortMessage` settles, by ask. */
type Answered = Map<string, (answer: PortMsg_Answer) => void>;
const hearing = (answered: Answered) => ({ onPortMessage: (_binding: string, _island: string, msg: PortIslandToVesselMsg) => { if (msg.type === "port:answer") answered.get(msg.askId)?.(msg); } });

/** One filter, two roads: the engine behind the doors answers a verb, and the mounted island answers its record port. */
function roads(at: Staged, vessel: NodeVesselResult, answered: Answered): { byDoor: Ask; byMount: Ask } {
  // A face's wiki stands under that face's own name for it.
  const islandOf = (slug: string): string => hatWikiId(hearthName(vessel.faceKey(0)!), slug);
  const byDoor: Ask = async (slug, filter) => outputOf(await askVerb(at, vessel, "wiki-filter", { recipe: slug, filter }))["titles"] as string[];
  const byMount: Ask = async (slug, filter) => {
    const portId = `${slug}:${filter}`;
    expect(vessel.ports.place(islandOf(slug), "probe", { type: "port:open", portId, wikiUri: islandOf(slug), width: "none", actor: "probe", maxBatchBytes: 65536 })).toEqual({ ok: true });
    const answer = await new Promise<PortMsg_Answer>((resolve) => {
      answered.set(portId, resolve);
      expect(vessel.ports.place(islandOf(slug), "probe", { type: "port:ask", portId, askId: portId, kind: "filter", subject: filter })).toEqual({ ok: true });
    });
    expect(answer.status, JSON.stringify(answer)).toBe("answered");
    return (answer.result as { titles: string[] }).titles;
  };
  return { byDoor, byMount };
}

/** The face's own catalog, which names the wikis it made; its address comes of the face's own secret. */
const faceSecrets = new WeakMap<NodeVesselResult, Uint8Array>();
function faceCatalogOf(vessel: NodeVesselResult): ReturnType<typeof makeCatalogAccessor> {
  const secret = faceSecrets.get(vessel);
  if (secret === undefined) throw new Error("the composed face keeps no address secret");
  return makeCatalogAccessor(vessel.repo, vessel.catalogHandleUrl, faceCatalogDocUrl(secret));
}

/** Rest one module in `slug`'s own canon and load it: outside the herm a wiki runs the code that rests in it, and asks nobody (memory-stage#/promote). */
async function restModule(vessel: NodeVesselResult, slug: string, title: string, fields: Record<string, string>): Promise<void> {
  const canonUrl = tiddlerText((await faceCatalogOf(vessel).handle()).doc()?.tiddlers[wikiBagUri(slug)]);
  await (await vessel.repo.find<LarDoc>(canonUrl as never)).change((d) => { d.tiddlers[title] = storedLarRecord(title, { type: "application/javascript", ...fields }, "probe"); });
  await vessel.repo.flush();
  await vessel.restartWiki(slug, 0);
}

/** Make a wiki by its word; answers the id it runs under, which every raw ask takes. */
async function mints(at: Staged, vessel: NodeVesselResult, word: string): Promise<string> {
  const minted = await askVerb(at, vessel, "init-wiki", { slug: word });
  expect(minted["status"], `the face mints ${word}: ${JSON.stringify(minted).slice(0, 400)}`).toBe("done");
  return String(outputOf(minted)["slug"]);
}

describe("the forge wiki's own engine runs the passes its pointer names, on a real vessel", () => {
  test("F1 RED: the house, trunk and bench facts laid through the door land the raise page and the bench's proposal", async () => {
    const at = await stageFounded();
    const first = await composeLit(at, "lararium");
    const forge = await mints(at, first.vessel, "forge");
    await first.down();

    const engines: string[] = [];
    const untap = tapProcessStreams({ take: (line) => { if (line.includes("[engine] ") && line.includes(`${forge}: `)) engines.push(line); } });
    leaving.push(async () => { untap(); });
    const { vessel } = await composeLit(at, forge);
    await vessel.homeWikiSettled();
    const bench = "/forge/benches/bench-probe";
    await put(at, vessel, forge, KILO_POINTER, { text: "", fields: { passes: "placement talos vulcan" } });
    await put(at, vessel, forge, HOUSE_FACT, { text: "", fields: { ...SEAT, revision: HOUSE } });
    await put(at, vessel, forge, benchFactTitle(bench), { text: "", fields: { bench, readable: "yes", dirty: "yes", body: "none" } });
    await put(at, vessel, forge, trunkFactTitle(SEAT), { text: "", fields: { ...SEAT, head: HEAD, branch: "develop" } });

    const raise = await until(() => fieldsIn(at, vessel, forge, RAISE), (f) => f !== null, 15_000);
    const forgePlugin = outputOf(await askVerb(at, vessel, "wiki-filter", { recipe: forge, filter: "[[lar:///ha.ka.ba/lararium/tw5/modules/forge-passes]is[shadow]]" }));
    expect(forgePlugin["titles"], "the engine holds the plugin the forge's recipe names").toHaveLength(1);
    expect(raise, "the trunk's landing asks one raise").toMatchObject({ breath: "ask", "caused-by": HEAD, revision: HOUSE });
    expect(await fieldsIn(at, vessel, forge, proposalTitle(bench)), "the bench fact earns its proposal").toMatchObject({ subscribable: "keep", why: "uncommitted work" });
    expect(await fieldsIn(at, vessel, forge, "$:/state/lares/kilo/unrun"), "every pass the pointer names runs").toBeNull();
    // TALOS HEARS WHERE THE DOORS ANSWER: a head readied through the door reads heard, and one engine did all of it.
    const branch = "bench/ahi/ahi.crosses.east";
    await put(at, vessel, forge, benchTitleOf(SEAT, branch)!, { text: "", create: true, fields: { ...SEAT, seat: seatWordOf(SEAT), branch, head: "abc1234def", state: "ready", tree: "t1", staged: "t1", build: "0", tests: "0:a.test.ts" } });
    expect(await until(() => fieldsIn(at, vessel, forge, heardTitleOf(SEAT, branch)!), (f) => f !== null, 15_000), "the head reads heard").toMatchObject({ ready: "yes", rev: "abc1234def" });
    expect(engines, engines.join("\n")).toHaveLength(1);
  });

  test("F2 RED: the mount and a door list one set for a wiki, its floor plugin, its offering and its own module in it, and a second wiki lists neither", async () => {
    const OFFERED = "$:/plugins/probe/offered", MODULE = "$:/probe/resting-operator";
    const at = await stageFounded();
    const first = await composeLit(at, "lararium");
    const workshop = await mints(at, first.vessel, "workshop"), notes = await mints(at, first.vessel, "notes");

    // AN OFFERING, announced on the publication board and named by the workshop's recipe alone, written before the workshop opens:
    // a standing mount keeps the recipe it opened on.
    const bytes = new TextEncoder().encode(JSON.stringify({ title: OFFERED, type: "application/json", "plugin-type": "plugin", version: "1.0.0", text: JSON.stringify({ tiddlers: {} }) }));
    const sha256 = sha256HexBytesSync(bytes), seed = new Uint8Array(32).fill(44);
    const casDir = casDirForStorage(at.storageDir);
    mkdirSync(casDir, { recursive: true });
    writeFileSync(join(casDir, sha256), bytes);
    const blobs = [{ id: OFFERED, version: "1.0.0", sha256, provenance: { source: "https://example.invalid/probe", commit: "0000000", path: "probe", licence: "MIT", author: "probe" } }];
    const offering = await signPluginOffering({ offeror: hex(await ed.getPublicKeyAsync(seed)), pluginsCid: computePluginsCid(blobs), blobs }, async (b) => hex(await ed.signAsync(b, seed)));
    const nexus = await withLarRoot(at.root, async () => nodeNexusIsland({ ownVesselKey: await loadVesselVerifyingKey() }));
    (await materializeSharedLarDoc(first.vessel.repo, publicationDocUrl(nexus), "board:publication")).change((d) => writeOfferingAnnounce(d, offering));
    // The mint laid the record in the face's own catalog.
    const catalog = await faceCatalogOf(first.vessel).handle();
    catalog.change((d) => {
      const { tiddler: recipe } = d.tiddlers[recipeUri("catalog", workshop)] as { tiddler: Record<string, unknown> };
      recipe["plugin-offerings"] = pluginOfferingCid(offering);
      recipe["floor-plugins"] = LARES_LARARIUM_FORGE_PLUGIN_URI;
    });

    await first.down();

    const answered: Answered = new Map();
    const { vessel } = await composeLit(at, workshop, hearing(answered));
    await vessel.homeWikiSettled();

    await restModule(vessel, workshop, MODULE, {
      text: "exports.proberests = (source) => { const out = []; source((_t, title) => out.push(title + '-rests')); return out; };",
      "module-type": "filteroperator" });
    for (const slug of [workshop, notes]) await vessel.restartWiki(slug, 0);

    const { byDoor, byMount } = roads(at, vessel, answered);
    const loaded = async (ask: Ask, slug: string) => ({
      plugins: (await ask(slug, "[has[plugin-type]]")).sort(),
      own: await ask(slug, "[[probe]proberests[]]"),
    });
    const mounted = await loaded(byMount, workshop);
    expect(mounted.plugins).toEqual(expect.arrayContaining([LARES_LARARIUM_FORGE_PLUGIN_URI, OFFERED]));
    expect(mounted.own).toEqual(["probe-rests"]);
    expect(await loaded(byDoor, workshop)).toEqual(mounted);
    const other = await loaded(byMount, notes);
    // barrier: both wikis restarted through restartWiki and the notes wiki answered its own filter read, so its plugin set has loaded
    expect(other.plugins).not.toContain(OFFERED);
    expect(other.plugins).not.toContain(LARES_LARARIUM_FORGE_PLUGIN_URI);
    expect(other.own).not.toContain("probe-rests");
    expect(await loaded(byDoor, notes)).toEqual(other);
  });

  test("F3 RED: a house founded on an older engine, before the forge had a plugin, opens the forge with it by its mount and by a door", async () => {
    const at = await stageFounded({ older: true });
    const first = await composeLit(at, "lararium");
    const forge = await mints(at, first.vessel, "forge");
    await first.down();
    // A raise: the image's genesis moves to the shipped one, and the next boot follows it.
    cpSync(SHIPPED, at.genesisDir, { recursive: true });

    const answered: Answered = new Map();
    const { vessel } = await composeLit(at, forge, hearing(answered));
    await vessel.homeWikiSettled();
    const { byDoor, byMount } = roads(at, vessel, answered);
    // The founding record names no forge plugin; only the followed floor carries it.
    const founded = (await vessel.repo.find<LarDoc>(vessel.floorDocUrl as never)).doc()?.blobs ?? {};
    const shipped = (JSON.parse(readFileSync(join(SHIPPED, "seed.json"), "utf8")) as { blobs: Record<string, { sha256: string }> }).blobs;
    expect(founded[ENGINE_CORE_ID]?.sha256).not.toBe(shipped[ENGINE_CORE_ID]!.sha256);
    expect(Object.keys(founded)).not.toContain(LARES_LARARIUM_FORGE_PLUGIN_URI);
    // The first ask at the door opens the forge; its mount answers after.
    const asked = (await byDoor(forge, "[has[plugin-type]]")).sort();
    expect(asked).toContain(LARES_LARARIUM_FORGE_PLUGIN_URI);
    expect((await byMount(forge, "[has[plugin-type]]")).sort()).toEqual(asked);
  });

  test("F4 RED: one boot gives one run of a startup module, with the wiki read by its mount and then by a door", async () => {
    const at = await stageFounded();
    const first = await composeLit(at, "lararium");
    const workshop = await mints(at, first.vessel, "workshop");
    await first.down();
    const resting = await composeLit(at, workshop);
    await resting.vessel.homeWikiSettled();
    // Each run says its own id in the log, and stands a filter operator in its engine that answers that id.
    await restModule(resting.vessel, workshop, "$:/probe/resting-startup", { "module-type": "startup",
      text: `exports.name="probe-startup";exports.after=["lararium-writable"];exports.synchronous=true;exports.startup=function(){var id=Date.now()+"-"+Math.random().toString(36).slice(2);console.warn("[probe] ran "+id);$tw.wiki.getFilterOperators().proberun=function(){return [id];};};` });
    await resting.down();

    const log: string[] = [];
    const untap = tapProcessStreams({ take: (line) => { if (/\[(probe|engine|promote)\]/.test(line)) log.push(line); } });
    leaving.push(async () => { untap(); });
    const answered: Answered = new Map();
    const { vessel } = await composeLit(at, workshop, hearing(answered));
    await vessel.homeWikiSettled();
    const { byDoor, byMount } = roads(at, vessel, answered);
    const runsSaid = () => log.flatMap((line) => /\[probe\] ran (\S+)/.exec(line)?.[1] ?? []);
    /** The run the engine behind one road holds; an island's log line crosses to this process behind its answer, so the log waits for it. */
    const runsBy = async (ask: Ask): Promise<string[]> => {
      const held = await ask(workshop, "[[probe]proberun[]]");
      await until(async () => runsSaid(), (said) => held.every((id) => said.includes(id)), 15_000);
      return held;
    };
    await vessel.restartWiki(workshop, 0);                                               // the face's wiki wakes with nobody asking yet
    const mounted = await runsBy(byMount);
    expect(mounted, log.join("\n")).toHaveLength(1);
    expect(runsSaid(), `the mount alone runs the module once\n${log.join("\n")}`).toEqual(mounted);
    const behindDoor = await runsBy(byDoor);
    expect(runsSaid(), `a door's read runs the module again\n${log.join("\n")}`).toEqual(mounted);
    expect(behindDoor, "the door reads the engine the mount stands").toEqual(mounted);
  });

  test("F5 RED: a seat writes a wiki's own canon in the wiki's island, and house canon beside a wiki refuses toward the herm; an oracle reads its shelf in the library's island; no wiki stands a second engine", async () => {
    const at = await stageFounded({ checkout: true });
    const first = await composeLit(at, "lararium");
    const workshop = await mints(at, first.vessel, "workshop"), library = await mints(at, first.vessel, "library");
    // A wiki nobody wrote in holds no layer yet, and its first read answers.
    expect((await askVerb(at, first.vessel, "tiddler-get", { recipe: "lararium", title: "Nowhere" }))["status"]).toBe("done");
    await first.down();

    const engines: string[] = [];
    const untap = tapProcessStreams({ take: (line) => { if (line.includes("[engine] ") && [workshop, library].some((id) => line.includes(`${id}: `))) engines.push(line); } });
    leaving.push(async () => { untap(); });
    const { vessel } = await composeLit(at, "lararium");
    await vessel.homeWikiSettled();
    const ask = async (verb: string, args: Record<string, unknown>, seat: boolean) => {
      const answer = await askVerb(at, vessel, verb, { because: "canon-copy-up", ...args }, seat ? { seat: "ai" } : {});
      return answer["errorMessage"] ?? outputOf(answer);
    };
    for (const seat of [true, false]) {
      const title = `lar:///ha.ka.ba/probe/by-${seat ? "seat" : "hand"}`, own = { recipe: workshop, bag: workshop, title }, house = { recipe: workshop, bag: "lararium", title };
      expect(await ask("tiddler-put", { ...own, text: "x", create: true }, seat)).toMatchObject({ decision: "put", bag: wikiBagUri(workshop) });
      expect(await ask("tiddler-get", { recipe: workshop, title }, seat)).toMatchObject({ tiddler: { fields: { text: "x" } } });
      // House canon stands in the herm alone, so this wiki holds no such layer: each refusal names the wiki that does.
      for (const [verb, args] of [["tiddler-put", { ...house, text: "x", create: true }], ["tiddler-delete", house], ["tiddler-get", house]] as const)
        expect(await ask(verb, args, seat), verb).toMatch(/^wiki-layer-unstacked: .*lar:\/\/herm\//);
    }
    // A cast landing in another wiki reads its shelf where the library runs: this one stands in the library alone, so the baked pack answers nothing for it.
    await ask("tiddler-put", { recipe: library, title: oracleShelfTitle("probe"), text: "", fields: { method: "die", sides: "6" }, create: true }, false);
    expect(await ask("oracle-cast", { recipe: "default", [ORACLE_SPREAD_PARAM]: "oracle/probe/d6", at: "2026-12-24T00:00:00.000Z", nonce: "one" }, false)).toMatchObject({ band: "answered", decision: "put" });
    expect(engines.map((line) => line.replace(/^.*\[engine\] /, "").trim()).sort()).toEqual([library, workshop].map((id) => `${id}: boots in its own island`).sort());
  });

  /** A fresh house over one home wiki, and its lit face's asks at the door. */
  const freshHouse = async (home: string) => {
    const at = await stageFounded({ checkout: true });
    return { at, ...await litDoor(at, home) };
  };
  const litDoor = async (at: Staged, home: string) => {
    const { vessel, down } = await composeLit(at, home);
    await vessel.homeWikiSettled();
    const ask = async (verb: string, args: Record<string, unknown>) => {
      const answer = await askVerb(at, vessel, verb, args);
      return answer["errorMessage"] ?? outputOf(answer);
    };
    const put = (recipe: string, title: string) => ask("tiddler-put", { recipe, title, text: "x", create: true });
    return { vessel, ask, put, down };
  };

  test("F6 RED: on a fresh house a face's very first write lands in each kind of ordinary wiki", async () => {
    const { at, vessel, put } = await freshHouse("herm"), title = "lar:///ha.ka.ba/probe/first-line";
    expect(await put("lararium", title), "one the house ships").toMatchObject({ decision: "put" });
    const workshop = await mints(at, vessel, "workshop");
    expect(await put(workshop, title), "one this face mints").toMatchObject({ decision: "put" });
    expect(await put("herm", title), "its home").toMatchObject({ decision: "put" });
  });

  test("F7 RED: the first line written into a wiki somebody watches lands in the island that stands, the watch hears it, and the next one lands too", async () => {
    const booted: string[] = [];
    const untap = tapProcessStreams({ take: (line) => { if (/\[engine\] \S*lararium: /.test(line)) booted.push(line); } });
    leaving.push(async () => { untap(); });
    const { ask, put } = await freshHouse("lararium");
    const first = "lar:///ha.ka.ba/probe/first-line", next = "lar:///ha.ka.ba/probe/next-line";
    const watching = ask("filter-watch", { recipe: "lararium", filter: "[prefix[lar:///ha.ka.ba/probe/]]", fields: "text" });
    let ended: unknown;
    void watching.then((said) => { ended = said; });
    const listed = async () => (await ask("wiki-filter", { recipe: "lararium", filter: "[prefix[$:/state/lares/watch/]]" }) as { total?: number }).total;
    while (await listed() !== 1 && ended === undefined) await new Promise((resolve) => setTimeout(resolve, 50));
    expect(ended, "the watch listens").toBeUndefined();
    const standing = booted.length;                                // the wiki the house starts on, and the face's own of that word
    expect(standing).toBeGreaterThan(0);
    expect(await put("lararium", first)).toMatchObject({ decision: "put", bag: wikiSlotUri("lararium", "working"), rested: true, filed: true });
    expect(await watching).toMatchObject({ band: "changed", titles: [first], entries: [{ title: first, fields: { text: "x" } }] });
    expect(await put("lararium", next)).toMatchObject({ decision: "put" });
    expect(await ask("tiddler-get", { recipe: "lararium", title: first })).toMatchObject({ tiddler: { fields: { text: "x" } } });
    expect(booted, `no island starts anew for a write\n${booted.join("\n")}`).toHaveLength(standing);
  });

  test("F8 RED: the first read after a boot answers in each kind of ordinary wiki, over the lines that stand and where none was ever written", async () => {
    const { at, vessel, put, down } = await freshHouse("herm"), title = "lar:///ha.ka.ba/probe/kept-line";
    const workshop = await mints(at, vessel, "workshop"), blank = await mints(at, vessel, "blank");
    for (const recipe of ["lararium", workshop]) expect(await put(recipe, title)).toMatchObject({ decision: "put" });
    await down();
    const { ask } = await litDoor(at, "herm"), filter = "[prefix[lar:///ha.ka.ba/probe/]]";
    expect(await ask("wiki-filter", { recipe: workshop, filter })).toMatchObject({ titles: [title] });
    expect(await ask("wiki-filter", { recipe: "lararium", filter })).toMatchObject({ titles: [title] });
    for (const recipe of ["herm", blank]) expect(await ask("wiki-filter", { recipe, filter })).toMatchObject({ titles: [] });
    expect(await ask("wiki-act", { wiki: workshop, verb: "stand-again", args: {} }), "no door names the vessel's own act").toMatch(/no handler for "stand-again"/);
  });
  test("F9: a founded node house stands the core's kin in every wiki: its home, the house wiki and a fresh mint each list dynaview, dynannotate, text-slicer, sax and markdown, a shadow of each resolving", async () => {
    const { at, vessel, ask } = await freshHouse("herm");
    const blank = await mints(at, vessel, "blank");
    const titles = async (recipe: string, filter: string): Promise<string[]> => (await ask("wiki-filter", { recipe, filter }) as { titles: string[] }).titles;
    for (const recipe of ["herm", "lararium", blank]) {
      expect(await titles(recipe, "[all[tiddlers+shadows]prefix[$:/plugins/tiddlywiki/]has[plugin-type]]"), recipe).toEqual(expect.arrayContaining([...CORE_FLOOR_PLUGINS]));
      expect(await titles(recipe, "[[$:/plugins/tiddlywiki/dynaview/readme]] [[$:/plugins/tiddlywiki/dynannotate/readme]] [[$:/plugins/tiddlywiki/text-slicer/readme]] [[$:/plugins/tiddlywiki/sax/readme]] [[$:/plugins/tiddlywiki/markdown/readme]] +[is[shadow]]"), recipe).toHaveLength(5);
    }
  });
});
