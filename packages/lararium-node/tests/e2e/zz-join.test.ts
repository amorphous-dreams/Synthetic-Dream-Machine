/**
 * forge-runs-its-passes — THE ENGINE THE DOORS ANSWER FROM RUNS THE FORGE'S PASSES, on a real founded vessel
 * (lar:///ha.ka.ba/shrine/spirit/pueo/silent.pass.finds-its-voice): the hands lay each host fact through the tiddler door, so the
 * forge wiki's OWN engine (`wiki-engine`) is the one place a fact and the vulcan pass can meet. On the daemon island's plugin set
 * alone, which holds no `lararium-forge`, the pointer names vulcan, the facts stand, and nothing proposes.
 *
 *   F1  RED: the forge's engine holds the plugin its recipe names, and a trunk fact past the house's revision lands the raise page,
 *       a bench fact its proposal, and no pass reads unrun
 *   F2  RED: a wiki opened by its mount and by a door lists the same plugins, its recipe's floor plugin, its offering and its promoted module
 *       among them, and a second wiki lists neither by either road
 *   F3  RED: a house founded on an older engine, before the forge had a plugin, follows the shipped seed, and both roads hold it
 *   F4  RED: a startup module approved for a wiki runs once in one boot, though the wiki's mount and a door both read it,
 *       since the wiki's own island answers its doors (lar:///ha.ka.ba/course/one-island-one-engine)
 *   F5  RED: a bag named beside a wiki answers from the wiki's island where the island holds it, and from its own store where it does not
 */
import { afterEach, describe, expect, test } from "vitest";
import { EventEmitter } from "node:events";
import { createConnection } from "node:net";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { withLarRoot } from "../../../../tests/harness/with-lar-root.js";
import { direct } from "../direct-store.js";
import { TEST_CUSTODY, TEST_PASSPHRASE, TEST_SLOT } from "../found-route.js";
import {
  runInit, runFoundTheFace, foundSeedCharter, openNodeVessel, seatFaceRoute, seatWardGatherer,
  FsCustodyIo, makeCustodyHolder, seatCustody, larDataDir, larIdentityDir, larSealHome, loadVesselVerifyingKey,
  casDirForStorage,
} from "../../dist/src/index.js";
import type { NodeVesselResult } from "../../dist/src/open-node-vessel.js";
import { makeUdsSeat, serveUdsFront } from "../../dist/src/uds-channel.js";
import { tapProcessStreams } from "../../dist/src/vessel-log-sink.js";
import { floorVerbsFor } from "../../dist/src/floor-verbs.js";
import { HOUSE_FACT, KILO_POINTER, RAISE, benchFactTitle, proposalTitle } from "../../../lararium-tw5/src/vulcan-pass.js";
import { trunkFactTitle } from "@lararium/mesh/config-defaults";
import * as ed from "@noble/ed25519";
import { runPromoteVerb } from "../../dist/src/commands/promote.js";
import { nodeNexusIsland } from "../../dist/src/nexus-standing.js";
import { loadFaceAtomKey } from "../../dist/src/face-atom-store.js";
import { makeCatalogAccessor } from "@lararium/tw5";
import { ENGINE_CORE_ID, tiddlerText, type LarDoc } from "@lararium/mesh/base-doc";
import type { PortIslandToVesselMsg, PortMsg_Answer } from "@lararium/mesh/record-port";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { wikiBagUri, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { hex, sha256HexBytesSync } from "@lararium/mesh/crypto";
import { materializeSharedLarDoc, publicationDocUrl } from "@lararium/mesh/deterministic-doc";
import { GENESIS_FLOOR_TIDDLER, floorManifestBytes, readFloorManifest } from "@lararium/mesh/floor-manifest";
import { floorRequiredBlobIds, genesisOfferorSeed, resolveFloorOffering, signFloorOffering } from "@lararium/mesh/floor-offering";
import { computeEngineCid, computePluginsCid } from "@lararium/mesh/genesis-doc";
import { LARES_LARARIUM_FORGE_PLUGIN_URI, recipeUri } from "@lararium/mesh/lar-uris";
import { writeOfferingAnnounce } from "@lararium/mesh/offering-announce";
import { pluginOfferingCid, signPluginOffering } from "@lararium/mesh/plugin-offering";

seatFaceRoute(async () => [TEST_SLOT]);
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
afterEach(async () => { while (leaving.length) await leaving.pop()!(); }, 120_000);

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
    for (const file of ["meta.mem", "carriage.bag.reads.mem"]) cpSync(join(SHIPPED, "..", "bags", "lares", file), join(root, "bags", "lares", file));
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
    vessel = await openNodeVessel({ hostId: "forge-runs-passes", wikiId, storageDir: at.storageDir, genesisDir: at.genesisDir, wss: new EventEmitter() as never, ...extra });
  } catch (err) { release(); throw err; }
  // One door serves every ask of this vessel, so an ask that holds leaves room for the next. A session's ask names the face its door verified.
  const front = serveUdsFront({ claim: vessel.storeClaim });
  front.attach(makeUdsSeat({
    standing: vessel.daemon.standing, answers: vessel.daemon.answers,
    placeVerb: (o) => vessel.daemon.placeVerb(o.requestedBy === face ? { ...o, face: "h0", ordinal: 0 } : o), claim: vessel.storeClaim, repo: vessel.repo,
    floorVerbs: floorVerbsFor(vessel.floorKey === "stands"),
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
  const byDoor: Ask = async (slug, filter) => outputOf(await askVerb(at, vessel, "wiki-filter", { recipe: slug, filter }))["titles"] as string[];
  const byMount: Ask = async (slug, filter) => {
    const portId = `${slug}:${filter}`;
    expect(vessel.ports.place(slug, "probe", { type: "port:open", portId, wikiUri: slug, width: "none", actor: "probe", maxRecordBytes: 4096, maxBatchBytes: 65536 })).toEqual({ ok: true });
    const answer = await new Promise<PortMsg_Answer>((resolve) => {
      answered.set(portId, resolve);
      expect(vessel.ports.place(slug, "probe", { type: "port:ask", portId, askId: portId, kind: "filter", subject: filter })).toEqual({ ok: true });
    });
    expect(answer.status, JSON.stringify(answer)).toBe("answered");
    return (answer.result as { titles: string[] }).titles;
  };
  return { byDoor, byMount };
}

/** Promote one module to `slug`: its canon stages the record, a hand's commit reloads the wiki, and the record then leaves, so the promoted copy alone carries the code. */
async function promoteModule(at: Staged, vessel: NodeVesselResult, slug: string, title: string, fields: Record<string, string>): Promise<void> {
  const canonUrl = tiddlerText((await makeCatalogAccessor(vessel.repo, vessel.catalogHandleUrl).handle()).doc()?.tiddlers[wikiBagUri(slug)]);
  const canon = await vessel.repo.find<LarDoc>(canonUrl as never);
  canon.change((d) => { d.tiddlers[title] = storedLarRecord(title, { type: "application/javascript", ...fields }, "probe"); });
  // The store door hands a face's session this same command; the test stands in the vessel's own process and runs it there.
  const promote = (action: "list" | "commit", args: Record<string, unknown> = {}) => runPromoteVerb({
    repo: vessel.repo, catalogUrl: vessel.catalogHandleUrl, action, args: { wiki: slug, ...args }, casDir: casDirForStorage(at.storageDir), restartWiki: vessel.restartWiki });
  const list = await promote("list") as { waiting: Array<{ title: string; digest: string }> };
  const digest = list.waiting.find((w) => w.title === title)?.digest;
  expect(digest, `the module waits for promotion: ${JSON.stringify(list).slice(0, 400)}`).toBeDefined();
  // barrier: the commit verb answered with the promoted digest, so the wiki's reload has resolved
  expect(await promote("commit", { digest }), `${slug} reloads on the commit`).not.toHaveProperty("restart");
  canon.change((d) => { delete d.tiddlers[title]; });
}


import { writeFileSync as wf, appendFileSync } from "node:fs";
const OUT = process.env["ZZ_OUT"]!;
const say = (...a: unknown[]) => appendFileSync(OUT, a.map((x) => typeof x === "string" ? x : JSON.stringify(x)).join(" ").slice(0, 1500) + "\n");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const cap = <T,>(p: Promise<T>, ms = 60000) => Promise.race([p, sleep(ms).then(() => `HANG ${ms}` as const)]);
const canonOf = async (vessel: NodeVesselResult, slug: string) => tiddlerText((await makeCatalogAccessor(vessel.repo, vessel.catalogHandleUrl).handle()).doc()?.tiddlers[wikiBagUri(slug)]);

const house = async (home: string, extra: any = {}) => {
  const at = await stageFounded({ checkout: true });
  const { vessel, face } = await composeLit(at, home, extra);
  await vessel.homeWikiSettled();
  const ask = async (verb: string, args: Record<string, unknown>, who: "face" | "place" | "seat" = "face") => {
    const answer = await askVerb(at, vessel, verb, args, who === "face" ? { session: face } : who === "seat" ? { seat: "ai" } : {});
    return answer["errorMessage"] ?? outputOf(answer);
  };
  return { at, vessel, ask };
};
wf(OUT, "");
const engines = () => { const l: string[] = []; const u = tapProcessStreams({ take: (line) => { if (/\[engine\]|vessel-pool|wiki-activation|fault/.test(line)) l.push(line.trim()); } }); leaving.push(async () => { u(); }); return l; };

test("P1 two first writes at once, with a page open", async () => {
  const log = engines(), heard: any[] = [];
  const { vessel, ask } = await house("lararium", { onPortMessage: (_b: string, i: string, m: any) => { heard.push([i, m.type, m.reason ?? m.status ?? "", m.askId ?? ""]); } });
  say("P1 read", await ask("wiki-filter", { recipe: "lares", filter: "[[x]]" }));
  const open = (id: string) => vessel.ports.place("lares", "probe", { type: "port:open", portId: id, wikiUri: "lares", width: "none", actor: "probe", maxRecordBytes: 4096, maxBatchBytes: 65536 } as never);
  say("port", open("p1"));
  vessel.ports.place("lares", "probe", { type: "port:ask", portId: "p1", askId: "a1", kind: "filter", subject: "[prefix[lar:///ha.ka.ba/zz/]]" } as never);
  await sleep(500);
  const T = (i: number) => `lar:///ha.ka.ba/zz/w${i}`;
  const watch = ask("filter-watch", { recipe: "lares", filter: "[prefix[lar:///ha.ka.ba/zz/]]" });
  await sleep(200);
  const from = Date.now();
  const puts = await cap(Promise.all([0, 1, 2, 3].map((i) => ask("tiddler-put", { recipe: "lares", title: T(i), text: `w${i}`, create: true }))));
  say("puts", Date.now() - from, Array.isArray(puts) ? puts.map((p: any) => typeof p === "string" ? p : [p.decision, p.bag, p.rested, p.restWhy]) : puts);
  say("list", (await ask("wiki-filter", { recipe: "lares", filter: "[prefix[lar:///ha.ka.ba/zz/]]" }) as any).titles);
  say("watch", await cap(watch, 20000));
  vessel.ports.place("lares", "probe", { type: "port:ask", portId: "p1", askId: "a2", kind: "filter", subject: "[prefix[lar:///ha.ka.ba/zz/]]" } as never);
  say("port again", open("p2"));
  say("ask p2", vessel.ports.place("lares", "probe", { type: "port:ask", portId: "p2", askId: "a3", kind: "filter", subject: "[prefix[lar:///ha.ka.ba/zz/]]" } as never));
  await sleep(1500);
  say("heard", heard); say("log", log.filter((l) => /lares|pool|activ/.test(l)).slice(-12).join("\n"));
});

test("P2 who may place layers-join", async () => {
  const log = engines();
  const { vessel, ask } = await house("lararium");
  const canon = await canonOf(vessel, "lararium"), lares = await canonOf(vessel, "lares");
  for (const who of ["face", "place", "seat"] as const) for (const wiki of ["lares", "herm", "lararium"]) {
    for (const args of [{}, { workingUrl: lares }, { personalUrl: vessel.catalogHandleUrl }])
      say("P2", who, wiki, Object.keys(args), await cap(ask("wiki-act", { wiki, verb: "layers-join", args }, who), 30000));
  }
  say("direct", await cap(ask("layers-join", { workingUrl: canon }, "seat"), 20000));
  say("log", log.filter((l) => /pool|activ|fault/.test(l)).slice(-20).join("\n"));
});
