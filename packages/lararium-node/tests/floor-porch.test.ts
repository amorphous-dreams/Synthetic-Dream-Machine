/**
 * floor-porch.test — W26 slice 4: the Nexus answers a stranger with its floor at the porch, and the stranger verifies it.
 *
 * Over a REAL http server with the vessel's one dispatcher: `GET /floor/<AID>` hands the release entries the publication board
 * carries (each with its charter lineage), and `GET /cas/<cid>` the blobs the HEAD release names. A reader holding the AID
 * alone reads the whole floor across the wire (`readFloorAnswer`), every step verified.
 *
 * CONTROLS draw the one closed door, byte-identical to a path nobody claims: an AID this vessel does not answer for, a wrong
 * method, a private blob in the same CAS, a blob only an UNVERIFIED board entry names, and (on a herm) `/cas` beside the porch.
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { createServer, type Server } from "node:http";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { assembleFloorRelease, openFloorReleaseBody, writeFloorRelease, type FloorRelease } from "@lararium/mesh/floor-release";
import { crossroadsDocUrl, publicationDocUrl, materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { CAS_PACK_ROUTE, casPackAsk, casPackIndex } from "@lararium/mesh/cas-pack";
import { cutFloor, floorCutMembers } from "@lararium/mesh/floor-manifest";
import { readFloorAnswer } from "@lararium/mesh/floor-answer";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { signFloorOffering } from "@lararium/mesh/floor-offering";
import { frameCarrier } from "@lararium/memetic-frame";
import { canonGit } from "../src/canon-git-reader.js";
import { cutCheckoutFloor, readCheckoutFloorCommit, readCheckoutFloorMember } from "../src/checkout-floor.js";
import { houseBodyReader } from "../src/held-git.js";
import { mountHttpFaceDispatcher } from "../src/http-face-dispatcher.js";
import { mountFloorPorch, releasedFloorCids } from "../src/floor-porch.js";
import { hermCasTransit, makeNodeCasResolver, readVerifiedCasBlobFromFs, writeCasEntriesFs } from "../src/node-cas.js";
import { seatedCharter } from "../../lararium-mesh/tests/charter-fixture.js";

const servers: Server[] = [];
const dirs: string[] = [];
afterEach(async () => {
  for (const s of servers.splice(0)) await new Promise<void>((r) => s.close(() => r()));
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

/** `inGit`: every page rests outside the clear folder, where the vessel's own reader still finds it. */
async function rig(opts: { serveCas?: boolean; inGit?: boolean; seeded?: boolean } = {}) {
  const c = await seatedCharter({ seats: 3, threshold: 1 });
  const repo = openRepo({ backend: new MemoryBackend() });
  const casDir = mkdtempSync(join(tmpdir(), "floor-porch-")); dirs.push(casDir);
  // The plugins offering the floor names, its one blob in the same CAS: the porch serves both under the release.
  const pluginBytes = new TextEncoder().encode("plugin bytes");
  const offering = await signFloorOffering({ seed: new Uint8Array(32).fill(3), blobs: [{
    id: "lar:///ha.ka.ba/lararium/plugins/lares/memetic-wikitext", version: "unknown", sha256: sha256HexBytesSync(pluginBytes),
    provenance: { source: "https://example.test", commit: "0".repeat(40), path: "plugin.json", licence: "MIT" },
  }] });
  const pluginCid = offering.offering.blobs[0]!.sha256;
  // One bag per house-canon slug, cut whole; sdm rides beside the system canon and the porch serves it under the release.
  const cut = cutFloor({ engine: "e".repeat(64), plugins: offering.cid, bags: {
    ledger: { "lar:///t/ledger": { tiddler: { title: "lar:///t/ledger", text: "ledger" } } },
    lararium: { "lar:///t/lararium": { tiddler: { title: "lar:///t/lararium", text: "lararium" } } },
    sdm: { "lar:///t/sdm": { tiddler: { title: "lar:///t/sdm", text: "sdm" } } },
  } });
  const { mount, envelopes } = floorCutMembers(cut);
  const { manifestBytes, manifestCid } = cut;
  const [ledger, lararium, sdm] = (["ledger", "lararium", "sdm"] as const).map((slug) => cut.bags[slug]!);
  const secret = new TextEncoder().encode("a private blob this vessel holds");
  const secretCid = sha256HexBytesSync(secret);
  const git = new Map(opts.inGit ? [...envelopes, { cid: secretCid, bytes: secret }].map((m) => [m.cid, m.bytes] as const) : []);
  const read = (cid: string): Uint8Array | null => readVerifiedCasBlobFromFs(cid, casDir) ?? git.get(cid) ?? null;
  writeCasEntriesFs([
    ...mount, ...(opts.inGit ? [] : envelopes), ...(opts.inGit ? [] : [{ cid: secretCid, bytes: secret }]),
    { cid: offering.cid, bytes: offering.bytes }, { cid: pluginCid, bytes: pluginBytes },
  ], casDir);
  const [steward] = await c.signers([0]);
  const release = await assembleFloorRelease({
    body: openFloorReleaseBody({ nexus: c.aid, epoch: c.head.epochCid, prior: null, manifest: manifestCid }),
    lineage: c.chain, manifestBytes, steward: steward!, approvers: [...await c.signers()],
  });
  const named = new Map<string, string>();
  const board = await materializeSharedLarDoc(repo, publicationDocUrl(c.aid), "board:publication");
  const crossroads = await materializeSharedLarDoc(repo, crossroadsDocUrl(c.aid), "board:crossroads");
  const server = createServer(); servers.push(server);
  const dispatcher = mountHttpFaceDispatcher(server);
  const porch = mountFloorPorch({ httpServer: server, dispatcher, repo, nexusPubkey: c.aid, read, serveCas: opts.serveCas ?? true, bases: async () => named, ...(opts.seeded ? { seeded: () => new Set([ledger!.envelopes[0]!.cid]) } : {}) });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const origin = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  return { c, named, board, crossroads, release, read, origin, porch, ids: { ledger: ledger!.index.cid, lararium: lararium!.index.cid, sdm: sdm!.index.cid, ledgerEnvelope: ledger!.envelopes[0]!.cid, floor: [...mount, ...envelopes].map((m) => m.cid), manifest: manifestCid, secret: secretCid, offering: offering.cid, plugin: pluginCid } };
}
const land = (r: Awaited<ReturnType<typeof rig>>, release: FloorRelease) => r.board.change((d) => writeFloorRelease(d, release));
/** One ask for these CIDs, and each body the pack brought, checked. */
async function packOf(origin: string, cids: readonly string[]): Promise<string[]> {
  const res = await fetch(`${origin}${CAS_PACK_ROUTE}`, { method: "POST", body: casPackAsk(cids) });
  expect(res.status).toBe(200);
  const pack = new Uint8Array(await res.arrayBuffer()), index = casPackIndex(pack)!;
  for (const [cid, [start, end]] of index) expect(sha256HexBytesSync(pack.subarray(start, end))).toBe(cid);
  return [...index.keys()];
}
const bodyOf = async (res: Response) => ({ status: res.status, text: await res.text(), cache: res.headers.get("cache-control") });

/** A house on a short seed: its floor names two canon pages, its shelf holds the indexes alone, and `history` says whether the git that cut them stands. */
async function shortSeedRig(history: boolean) {
  const root = mkdtempSync(join(tmpdir(), "floor-porch-canon-")); dirs.push(root);
  const git = (...args: string[]): void => { execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", ...args], { stdio: "ignore" }); };
  git("init", "-q");
  for (const page of ["event-store", "hive"]) {
    const uri = `lar:///ha.ka.ba/lararium/keyhive/${page}`, file = join(root, `bags/lararium/ha.ka.ba/lararium/keyhive/${page}.mem`);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, frameCarrier({ head: { uri }, body: ["```toml meta", `title = "${uri}"`, 'type  = "text/memetic-wikitext+tiddlywiki"', "```", "", "<<~ ahu slot=`#/entry`>>", "", `the words of ${page}`, "", "<<~/ahu>>"].join("\n") } as Parameters<typeof frameCarrier>[0]));
  }
  git("add", "bags"); git("commit", "-qm", "canon");
  const made = join(root, "made", "cas"), casDir = join(root, "house", "cas");
  const floor = cutCheckoutFloor({ repoRoot: root, casDir: made, engine: "engine", plugins: "b".repeat(64) });
  writeCasEntriesFs(floor.mountMembers, casDir);
  const canon = canonGit({ checkouts: history ? [root] : [], first: () => readCheckoutFloorCommit(made), floors: () => [floor.manifestCid], member: (cid) => readCheckoutFloorMember(casDir, cid) });
  const lines: string[] = [], server = createServer(); servers.push(server);
  mountFloorPorch({ httpServer: server, repo: openRepo({ backend: new MemoryBackend() }), nexusPubkey: (await seatedCharter({ seats: 1, threshold: 1 })).aid, serveCas: true, canon,
    read: houseBodyReader({ realmRoot: join(root, "realm"), cacheDir: casDir, canon }), seeded: () => new Set(Object.values(floor.bodies)), onLog: (line) => lines.push(line) });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  return { floor, lines: () => lines.slice(1), origin: `http://127.0.0.1:${(server.address() as { port: number }).port}` };
}

describe("the door over a short seed", () => {
  test("RED: every canon page the seed names and the shelf lacks serves out of the checkout's git, checked", async () => {
    const r = await shortSeedRig(true);
    expect(Object.keys(r.floor.bodies)).toHaveLength(4);
    for (const cid of Object.values(r.floor.bodies)) {
      const res = await fetch(`${r.origin}/cas/${cid}`);
      expect(res.status).toBe(200);
      expect(sha256HexBytesSync(new Uint8Array(await res.arrayBuffer()))).toBe(cid);
    }
    expect(r.lines()).toEqual([]);
  });

  test("RED: one ask brings every one of those pages, and a page nobody holds stays out of the pack", async () => {
    const r = await shortSeedRig(true), pages = Object.values(r.floor.bodies);
    expect(await packOf(r.origin, ["0".repeat(64), ...pages, ...pages])).toEqual([...new Set(pages)]);
    const bare = await shortSeedRig(false);
    expect(await packOf(bare.origin, pages)).toEqual([]);
    expect(bare.lines(), "the house still says which page it lacks").toHaveLength(1);
  });

  test("RED: a house with no history takes every lacking page from a peer in one ask, and keeps asking a peer that sent nothing", async () => {
    const r = await shortSeedRig(true), pages = new Set(Object.values(r.floor.bodies));
    const cidDir = mkdtempSync(join(tmpdir(), "floor-porch-far-")); dirs.push(cidDir);
    const asks: string[] = [], real = globalThis.fetch;
    let dark = true;
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => { asks.push(new URL(url).pathname); if (dark) throw new TypeError("fetch failed"); return real(url, init); });
    try {
      const read = makeNodeCasResolver({ cidDir, corpusCasDir: null, shore: hermCasTransit(r.origin), travelling: { pages, origin: r.origin } });
      const [first] = pages;
      expect(await read(first!)).toBeNull();
      dark = false; asks.length = 0;
      for (const bytes of await Promise.all([...pages].map(async (cid) => [cid, await read(cid)] as const))) expect(sha256HexBytesSync(bytes[1]!)).toBe(bytes[0]);
      expect(asks).toEqual([CAS_PACK_ROUTE]);
      // CONTROL: a CID the census never named still asks for itself.
      expect(await read("0".repeat(64))).toBeNull();
      expect(asks.slice(1)).toEqual([`/cas/${"0".repeat(64)}`]);
    } finally { vi.unstubAllGlobals(); }
  });

  test("RED: a house with no history says once which page it lacks, by title and CID, however many get asked", async () => {
    const r = await shortSeedRig(false), pages = Object.entries(r.floor.bodies);
    for (const [, cid] of [...pages, ...pages]) expect((await fetch(`${r.origin}/cas/${cid}`)).status).toBe(404);
    expect((await fetch(`${r.origin}/cas/${"0".repeat(64)}`)).status, "a stranger's CID draws the door and no line").toBe(404);
    expect(r.lines()).toHaveLength(1);
    expect(r.lines()[0]).toContain(`${pages[0]![0]} (${pages[0]![1]})`);
    expect(r.lines()[0]).toContain("no git history of the canon stands beside this house");
  });
});

describe("the porch answers for the Nexus's floor", () => {
  test("a reader holding the AID alone reads the whole floor across the wire, every step verified", async () => {
    const r = await rig();
    land(r, r.release);
    const answer = await (await fetch(`${r.origin}/floor/${r.c.aid}`)).json();
    const read = await readFloorAnswer({
      nexus: r.c.aid, answer,
      fetchCas: async (cid) => { const res = await fetch(`${r.origin}/cas/${cid}`); return res.status === 200 ? new Uint8Array(await res.arrayBuffer()) : null; },
    });
    expect(read.ok).toBe(true);
    if (read.ok) {
      expect(read.head.cid).toBe(r.release.cid); expect(Object.keys(read.entries["ledger"]!)).toEqual(["lar:///t/ledger"]);
      expect(Object.keys(read.entries["sdm"]!)).toEqual(["lar:///t/sdm"]);
    }
    expect((await fetch(`${r.origin}/cas/${r.ids.sdm}`)).status).toBe(200);
    // the head's blobs serve with the immutable cache header
    expect((await bodyOf(await fetch(`${r.origin}/cas/${r.ids.manifest}`))).cache).toContain("immutable");
  });

  test("a page resting in git alone serves, and the private blob beside it stays shut", async () => {
    const r = await rig({ inGit: true });
    land(r, r.release);
    const page = await fetch(`${r.origin}/cas/${r.ids.ledgerEnvelope}`);
    expect(page.status).toBe(200);
    expect(sha256HexBytesSync(new Uint8Array(await page.arrayBuffer()))).toBe(r.ids.ledgerEnvelope);
    expect((await fetch(`${r.origin}/cas/${r.ids.secret}`)).status).toBe(404);
  });

  test("a house that never released serves the pages its shipped seed names, and no other page of the floor it holds", async () => {
    const r = await rig({ inGit: true, seeded: true });
    const ask = async (cid: string) => (await fetch(`${r.origin}/cas/${cid}`)).status;
    expect(await ask(r.ids.ledgerEnvelope)).toBe(200);
    expect(await packOf(r.origin, [r.ids.secret, r.ids.ledgerEnvelope, r.ids.manifest]), "a pack opens nothing the door shuts").toEqual([r.ids.ledgerEnvelope]);
    expect(await Promise.all([r.ids.ledger, r.ids.lararium, r.ids.sdm, r.ids.manifest, r.ids.secret].map(ask))).toEqual([404, 404, 404, 404, 404]);
  });

  test("CONTROLS: another AID, a wrong method, a private blob, an unclaimed path all draw the SAME closed door", async () => {
    const r = await rig();
    land(r, r.release);
    const shut = await bodyOf(await fetch(`${r.origin}/nowhere`));
    expect(shut).toMatchObject({ status: 404, text: "route unavailable" });
    expect(await bodyOf(await fetch(`${r.origin}/floor/nexus-${"ab".repeat(32)}`))).toEqual(shut);
    expect(await bodyOf(await fetch(`${r.origin}/floor/${r.c.aid}`, { method: "POST" }))).toEqual(shut);
    expect(await bodyOf(await fetch(`${r.origin}/cas/${r.ids.secret}`))).toEqual(shut);                       // in this CAS, named by no release
    expect(await bodyOf(await fetch(`${r.origin}/cas/${"0".repeat(64)}`))).toEqual(shut);
  });

  test("a canon version a live edit names serves as that page alone: a private blob or another page's version stays shut", async () => {
    const r = await rig();
    const ask = async (cid: string) => (await fetch(`${r.origin}/cas/${cid}`)).status;
    expect(await ask(r.ids.ledgerEnvelope)).toBe(404);
    r.named.set(r.ids.ledgerEnvelope, "lar:///t/ledger");
    expect(await ask(r.ids.ledgerEnvelope)).toBe(200);
    r.named.set(r.ids.ledgerEnvelope, "lar:///t/other"); r.named.set(r.ids.secret, "lar:///t/ledger");
    expect([await ask(r.ids.ledgerEnvelope), await ask(r.ids.secret)]).toEqual([404, 404]);
  });

  test("a board entry that names a private blob but verifies as no release opens nothing", async () => {
    const r = await rig();
    // no release lands; a forged entry names the secret as its manifest
    const forged = { ...r.release, body: { ...r.release.body, manifest: r.ids.secret } };
    r.board.change((d) => { d.tiddlers[`$:/lar/floor-release/${r.release.cid}`] = { tiddler: { title: `$:/lar/floor-release/${r.release.cid}`, text: JSON.stringify(forged) } } as never; });
    expect((await releasedFloorCids({ board: r.board.doc(), nexus: r.c.aid, read: r.read })).size).toBe(0);
    expect((await bodyOf(await fetch(`${r.origin}/cas/${r.ids.secret}`))).status).toBe(404);
    // CONTROL: the lawful release names exactly the manifest, each snapshot it keys, its plugins offering and the offering's blob
    land(r, r.release);
    expect([...await releasedFloorCids({ board: r.board.doc(), nexus: r.c.aid, read: r.read })].sort()).toEqual([...r.ids.floor, r.ids.offering, r.ids.plugin].sort());
    expect((await bodyOf(await fetch(`${r.origin}/cas/${r.ids.plugin}`))).status).toBe(200);
  });

  test("a release hand-placed in the mirrored crossroads document answers as no release and opens no blob", async () => {
    const r = await rig();
    r.crossroads.change((d) => writeFloorRelease(d, r.release));
    const answer = await (await fetch(`${r.origin}/floor/${r.c.aid}`)).json() as { releases?: unknown[] };
    expect(answer.releases, "the porch read a release off the crossroads mirror").toEqual([]);
    expect((await bodyOf(await fetch(`${r.origin}/cas/${r.ids.manifest}`))).status).toBe(404);
    // CONTROL: the same release on the publication board answers.
    land(r, r.release);
    expect((await bodyOf(await fetch(`${r.origin}/cas/${r.ids.manifest}`))).status).toBe(200);
  });

  test("a herm's porch (no /cas of its own) answers the floor route and leaves /cas to its bulb face", async () => {
    const r = await rig({ serveCas: false });
    land(r, r.release);
    expect((await fetch(`${r.origin}/floor/${r.c.aid}`)).status).toBe(200);
    expect((await bodyOf(await fetch(`${r.origin}/cas/${r.ids.manifest}`))).status).toBe(404);
    expect((await fetch(`${r.origin}${CAS_PACK_ROUTE}`, { method: "POST", body: r.ids.manifest })).status).toBe(404);
  });

  test("a porch whose island reads as no AID answers no Nexus at all", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const server = createServer(); servers.push(server);
    const dispatcher = mountHttpFaceDispatcher(server);
    mountFloorPorch({ httpServer: server, dispatcher, repo, nexusPubkey: "ab".repeat(32), read: () => null, serveCas: true });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    const origin = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    expect((await fetch(`${origin}/floor/nexus-${"ab".repeat(32)}`)).status).toBe(404);
  });
});
