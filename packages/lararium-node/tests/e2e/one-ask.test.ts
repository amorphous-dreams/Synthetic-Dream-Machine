/**
 * one-ask — ONE ASK VISITS EVERY WIKI ON A REAL VESSEL (lar:///ha.ka.ba/memory/forge/design/one-ask-visits-every-wiki): a founded, lit
 * vessel with several wikis takes `lares get filter='[all[wikis]] :visit[search[boat]]'` as the CLI and the MCP seat place it, through
 * the one `call` verb, and answers from each wiki in its own engine, under the address each record reads back by.
 */
import { afterEach, describe, expect, test } from "vitest";
import { EventEmitter } from "node:events";
import { createConnection } from "node:net";
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { withLarRoot } from "../../../../tests/harness/with-lar-root.js";
import { direct } from "../direct-store.js";
import { TEST_CUSTODY, TEST_PASSPHRASE, TEST_SLOT } from "../found-route.js";
import {
  runInit, runFoundTheFace, foundSeedCharter, openNodeVessel, seatFaceRoute, seatWardGatherer,
  FsCustodyIo, makeCustodyHolder, seatCustody, larDataDir, larIdentityDir, larSealHome, loadVesselVerifyingKey,
} from "../../dist/src/index.js";
import type { NodeVesselResult } from "../../dist/src/open-node-vessel.js";
import { makeUdsSeat, serveUdsFront } from "../../dist/src/uds-channel.js";
import { floorVerbsFor } from "../../dist/src/floor-verbs.js";

seatFaceRoute(async () => [TEST_SLOT]);
seatWardGatherer(async () => TEST_SLOT.pins.flatMap((pin) => (pin.kind === "passphrase" ? [{ kind: "passphrase" as const, passphrase: pin.passphrase }] : [])));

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

async function stageFounded(): Promise<Staged> {
  const root = mkdtempSync(join(tmpdir(), "one-ask-"));
  const genesisDir = join(root, "genesis");
  const storageDir = join(root, "hearth", "vessel");
  cpSync(join(import.meta.dirname, "..", "..", "..", "..", "genesis"), genesisDir, { recursive: true });
  leaving.push(async () => { rmSync(root, { recursive: true, force: true }); });
  await withLarRoot(root, () => direct(runInit)({ storageDir, genesisDir, custody: TEST_CUSTODY, placeFoundingCard: { readBack: async () => {} } }));
  await withLarRoot(root, () => foundSeedCharter({ name: "one ask founder", readBack: async () => {} }));
  await withLarRoot(root, () => direct(runFoundTheFace)({ storageDir, genesisDir }));
  return { root, storageDir, genesisDir };
}

/** One unlocked composition asking for `wikiId`; the root holds for the vessel's whole life (each island Worker copies the env). */
async function composeLit(at: Staged, wikiId: string): Promise<{ vessel: NodeVesselResult; down: () => Promise<void> }> {
  await withLarRoot(at.root, () => unlockTestCustody());
  const previous = process.env["LAR_ROOT"];
  process.env["LAR_ROOT"] = at.root;
  const release = (): void => { if (previous === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = previous; };
  let vessel: NodeVesselResult;
  try {
    vessel = await openNodeVessel({ hostId: "one-ask", wikiId, storageDir: at.storageDir, genesisDir: at.genesisDir, wss: new EventEmitter() as never });
  } catch (err) { release(); throw err; }
  let gone = false;
  const down = async () => { if (!gone) { gone = true; try { await vessel.teardown(); } finally { release(); } } };
  leaving.push(down);
  return { vessel, down };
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
async function askVerb(at: Staged, vessel: NodeVesselResult, verb: string, args: Record<string, unknown>): Promise<Record<string, unknown>> {
  const requestedBy = await withLarRoot(at.root, async () => `0x${await loadVesselVerifyingKey()}`);
  const front = serveUdsFront({ claim: vessel.storeClaim });
  front.attach(makeUdsSeat({
    standing: vessel.daemon.standing, answers: vessel.daemon.answers,
    placeVerb: (o) => vessel.daemon.placeVerb(o), claim: vessel.storeClaim, repo: vessel.repo,
    floorVerbs: floorVerbsFor(vessel.floorKey === "stands"),
  }));
  try { return await askOverChannel(vessel.storeClaim.socketPath, { verb, args, requestedBy, requestId: `${verb}-ask-${++asks}` }); }
  finally { await front.close(); }
}

/** A verb's output, wherever the outcome line carries it. */
const outputOf = (answer: Record<string, unknown>): Record<string, unknown> =>
  ((answer["results"] as { summary?: { output?: Record<string, unknown> } } | undefined)?.summary?.output
    ?? (answer["output"] as Record<string, unknown> | undefined) ?? {});


describe("one ask visits every wiki, on a real vessel", () => {
  test("the call answers from each wiki under an address that reads back, a card reads, and a slip refuses by name", async () => {
    const at = await stageFounded();
    const first = await composeLit(at, "lares");
    const slugs = ["harbor", "notes", "quay", "yard"];
    for (const slug of slugs) {
      const minted = await askVerb(at, first.vessel, "init-wiki", { slug });
      expect(minted["status"], `the face mints ${slug}: ${JSON.stringify(minted).slice(0, 400)}`).toBe("done");
    }
    await first.down();

    const { vessel } = await composeLit(at, "notes");
    await vessel.homeWikiSettled();
    const call = async (verb: string, params: Record<string, unknown>) => askVerb(at, vessel, "call", { verb, params, surface: "cli" });
    const words = "the zephyrboat rides at anchor";
    for (const place of ["", ...slugs]) {
      const put = await call("put", { title: `lar://${place}/ha.ka.ba/probe/boats/${place || "home"}`, text: words });
      expect(put["status"], `${place}: ${JSON.stringify(put).slice(0, 600)}`).toBe("done");
    }

    const listed = outputOf(await call("get", { filter: "[all[wikis]]", fields: "wiki,realm,face" }));
    const cards = listed["entries"] as { title: string; fields: Record<string, string> }[];
    expect(cards.map((card) => card.fields["wiki"])).toEqual(expect.arrayContaining(["daemon", ...slugs]));

    const ask = async (filter: string) => { const t = performance.now(); const raw = await call("get", { filter }); return { raw, out: outputOf(raw), ms: performance.now() - t }; };
    const cold = await ask("[all[wikis]] :visit[search[zephyrboat]]");
    const titles = (cold.out["titles"] ?? []) as string[];
    expect(cold.out["visited"], JSON.stringify(cold.raw).slice(0, 800)).toMatchObject({ asked: cards.length, failed: [], unsearched: ["personal", "draft", "temp"] });
    expect(titles).toHaveLength(slugs.length + 1);
    expect((cold.out["visited"] as { found: { total: number }[] }).found.map((one) => one.total), "each wiki counts its own one").toEqual(titles.map(() => 1));
    for (const address of titles) {
      const got = outputOf(await call("get", { title: address }));
      expect((got["tiddler"] as { fields: Record<string, string> } | undefined)?.fields["text"], address).toBe(words);
    }
    // THE HOUSE'S CANON ANSWERS A SEARCH: `lares` lies under every wiki, and the herm lays `lararium` over it.
    const LARES = "lar:///ha.ka.ba/lares/api/pono/lar-uri", LARARIUM = "lar:///ha.ka.ba/lararium/mesh/founding-runbook";
    const holds = async (wiki: string, title: string) =>
      JSON.stringify((await ask(`[[lar:///ha.ka.ba/wikis/${wiki}]] :visit[search:title:literal[${title.split("/").pop()}]]`)).out["titles"] ?? []).includes(title.slice("lar:///".length));
    for (const wiki of ["herm", ...slugs]) expect(await holds(wiki, LARES), `${wiki} finds lares canon`).toBe(true);
    expect(await holds("herm", LARARIUM), "the herm finds lararium canon").toBe(true);
    expect(await holds("notes", LARARIUM), "a plain wiki stacks no lararium").toBe(false);
    // Asked of every wiki at once, canon answers one time, under the realm of the herm that holds it, and that address reads back.
    for (const title of [LARES, LARARIUM]) {
      const all = (await ask(`[all[wikis]] :visit[all[tiddlers]field:title[${title}]]`)).out["titles"];
      expect(all, title).toEqual([`herm:${title}`]);
      expect((outputOf(await call("get", { title: `herm:${title}` }))["tiddler"] as { fields: Record<string, string> } | undefined)?.fields["title"], title).toBe(title);
    }
    // TiddlyWiki's own docs ship in the herm: a search finds a page there once, and its address reads back.
    const docs = (await ask("[all[wikis]] :visit[all[tiddlers]field:title[ListWidget]]")).out["titles"] as string[];
    expect(docs).toHaveLength(1);
    expect(docs[0]).toMatch(/herm.*#ListWidget$/);
    expect((outputOf(await call("get", { title: docs[0] }))["tiddler"] as { fields: Record<string, string> } | undefined)?.fields["title"]).toBe("ListWidget");
    const six = cards.slice(0, 6).map((card) => `[[${card.title}]]`).join(" ");
    const warm: number[] = [];
    for (let i = 0; i < 5; i++) warm.push((await ask(`${six} :visit[search[zephyrboat]]`)).ms);
    console.log(`[one-ask] ${cards.length} wikis cold ${Math.round(cold.ms)} ms; 6 wikis warm ${warm.map((ms) => Math.round(ms)).join(" ")} ms`);

    const card = outputOf(await call("get", { title: "lar:///ha.ka.ba/wikis/notes" }));
    expect((card["tiddler"] as { fields: Record<string, string> }).fields).toMatchObject({ wiki: "notes", "writable-bag": "lar:///ha.ka.ba/wikis/notes/working" });
    expect(JSON.stringify(await call("get", { filter: "[all[wikkis]] :visit[search[zephyrboat]]" }))).toContain("visit-no-wikis");
    expect(JSON.stringify(await call("put", { title: "lar:///ha.ka.ba/wikis/notes", text: "mine" }))).toContain("wiki-card-derived");
  }, 900_000);
});
