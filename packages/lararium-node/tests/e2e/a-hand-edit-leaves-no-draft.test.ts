/**
 * a-hand-edit-leaves-no-draft: ONE SAVED FILE ENTERS THE HOUSE ONCE. A real vessel holds one face, its folder watched; a hand saves
 * a file there, and two readers hear it: the folder's wave and the file writer's own reading before it draws.
 *
 *   H1  the edited words stand in each tiddler the file holds, and no draft stands beside them
 *   H2  a file moved to another name takes its tiddlers along, and no draft of the whole file stands beside them
 *   H3  a file copied under another name founds a page of its own, and the page it came from stands as it stood
 *   H4  a file that takes another page's title over a standing page waits as a draft that says why
 *
 * Canon: lar:///ha.ka.ba/lararium/api/disk-projection
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { createConnection } from "node:net";
import { createServer, type Server } from "node:http";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { WebSocketServer } from "isomorphic-ws";
import {
  runInit, runFoundTheFace, foundSeedCharter, openNodeVessel, larSealHome, seatWardGatherer, seatFaceRoute,
  FsCustodyIo, makeCustodyHolder, seatCustody, larDataDir, larIdentityDir, loadVesselVerifyingKey,
} from "../../dist/src/index.js";
import { mountHttpFaceDispatcher } from "../../dist/src/http-face-dispatcher.js";
import { setMountedFace } from "../../dist/src/node-vessel-identity.js";
import { makeUdsSeat, serveUdsFront } from "../../dist/src/uds-channel.js";
import { floorVerbsFor } from "../../dist/src/floor-verbs.js";
import type { NodeVesselResult } from "../../dist/src/open-node-vessel.js";
import { holdLarRoot } from "../../../../tests/harness/with-lar-root.js";
import { direct } from "../direct-store.js";
import { TEST_CUSTODY, TEST_PASSPHRASE, TEST_SLOT } from "../found-route.js";

seatFaceRoute(async () => [TEST_SLOT]);
seatWardGatherer(async () => TEST_SLOT.pins.flatMap((pin) => (pin.kind === "passphrase" ? [{ kind: "passphrase" as const, passphrase: pin.passphrase }] : [])));

const ROOT = mkdtempSync(join(tmpdir(), "a-hand-edit-"));
const STORAGE = join(ROOT, "hearth", "vessel"), GENESIS = join(ROOT, "genesis");
const PAGE = "lar:///ha.ka.ba/memory/edited-by-hand";
const WORDS = "root words\n\n<<~ ahu slot=`#/one`>>\n\nfirst section\n\n<<~/ahu>>\n\n<<~ ahu slot=`#/two`>>\n\nsecond section\n\n<<~/ahu>>\n";

/** Wait on the words themselves: no span of time fails the read, and the stranded guard names a wait that never ends. */
const until = async (read: () => string | Promise<string>, words: string): Promise<void> => {
  while (!(await read()).includes(words)) await new Promise((resolve) => setTimeout(resolve, 25));
};

describe("a hand saves a file in a face's folder", () => {
  let vessel: NodeVesselResult, http: Server, wss: WebSocketServer, requestedBy: string;
  let release = (): void => {};
  let front: ReturnType<typeof serveUdsFront>;
  let asks = 0;
  /** One call over the vessel's own socket, as the command line sends it. */
  const call = (params: Record<string, unknown>, verb = "get"): Promise<Record<string, unknown>> => new Promise((resolve, reject) => {
    const sock = createConnection(vessel.storeClaim.socketPath);
    let buf = "";
    sock.setEncoding("utf8");
    sock.on("connect", () => sock.write(JSON.stringify({ verb: "call", args: { verb, params, surface: "cli" }, requestedBy, requestId: `hand-${++asks}` }) + "\n"));
    sock.on("data", (chunk: string) => { buf += chunk; const nl = buf.indexOf("\n"); if (nl !== -1) { sock.end(); resolve(JSON.parse(buf.slice(0, nl)) as Record<string, unknown>); } });
    sock.on("error", reject);
  });
  const said = async (title: string): Promise<string> => JSON.stringify(await call({ title }));
  const drafts = async (of = PAGE): Promise<unknown> => {
    const answer = await call({ filter: `[all[tiddlers]prefix[Draft of '${of}]]`, fields: "title,lar-conflict-fields,lar-conflict-why" }) as { results?: { summary?: { output?: { entries?: unknown } } } };
    return answer.results?.summary?.output?.entries;
  };
  const fileUnder = (dir: string, name = "edited-by-hand.mem"): string | undefined => existsSync(dir)
    ? (readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.endsWith(name)).map((f) => join(dir, f))[0] : undefined;

  beforeAll(async () => {
    mkdirSync(STORAGE, { recursive: true });
    cpSync(join(import.meta.dirname, "..", "..", "..", "..", "genesis"), GENESIS, { recursive: true, filter: (src) => !src.endsWith("social-bootstrap.json") });
    release = (await holdLarRoot(ROOT, async () => {
      await direct(runInit)({ storageDir: STORAGE, genesisDir: GENESIS, custody: TEST_CUSTODY, placeFoundingCard: { readBack: async () => {} } });
      await foundSeedCharter({ name: "one hat", readBack: async () => {} });
      await direct(runFoundTheFace)({ storageDir: STORAGE, genesisDir: GENESIS, handleIndex: 0, petname: "one" });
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
      front = serveUdsFront({ claim: vessel.storeClaim });
      front.attach(makeUdsSeat({ standing: vessel.daemon.standing, answers: vessel.daemon.answers, placeVerb: (o) => vessel.daemon.placeVerb(o), claim: vessel.storeClaim, repo: vessel.repo, floorVerbs: floorVerbsFor(vessel.floorKey === "stands") }));
    })).release;
  });

  afterAll(async () => {
    try { await front?.close(); await vessel?.teardown(); }
    finally {
      release();
      wss?.close();
      await new Promise<void>((resolve) => { if (http) http.close(() => resolve()); else resolve(); });
      rmSync(ROOT, { recursive: true, force: true });
    }
  });

  test("H1: the words stand in each tiddler the file holds, and no draft stands beside them", async () => {
    await vessel.poolSettled();
    await call({ title: PAGE, text: WORDS, create: true, fields: { type: "text/memetic-wikitext+tiddlywiki", mood: "calm" } }, "put");
    await until(() => fileUnder(join(ROOT, "faces")) ?? "", ".mem");
    const file = fileUnder(join(ROOT, "faces"))!;
    for (const [was, now, at] of [["first section", "first by hand", "#/one"], ["second section", "second by hand", "#/two"]] as const) {
      await until(() => readFileSync(file, "utf8"), was);
      writeFileSync(file, readFileSync(file, "utf8").replace(was, now));
      await until(() => said(PAGE + at), now);
      await vessel.poolSettled();
      expect(await drafts(), `after ${at}`).toEqual([]);
    }
  });

  test("H2: a file moved to another name takes its tiddlers along, and no draft stands beside them", async () => {
    const file = fileUnder(join(ROOT, "faces"))!, moved = PAGE.replace("edited-by-hand", "moved-by-hand");
    renameSync(file, file.replace("edited-by-hand", "moved-by-hand"));
    await until(() => said(`${moved}#/two`), "second by hand");
    await vessel.poolSettled();
    await until(() => readFileSync(file.replace("edited-by-hand", "moved-by-hand"), "utf8"), moved);
    expect(await drafts(moved)).toEqual([]);
  });

  test("H3: a file copied under another name founds a page of its own, and says its own title", async () => {
    const from = PAGE.replace("edited", "moved"), copy = PAGE.replace("edited", "copied");
    const source = fileUnder(join(ROOT, "faces"), "moved-by-hand.mem")!, file = source.replace("moved-by-hand", "copied-by-hand"), before = readFileSync(source, "utf8");
    copyFileSync(source, file);
    await until(() => said(`${copy}#/two`), "second by hand");
    await vessel.poolSettled();
    await until(() => readFileSync(file, "utf8"), copy);
    expect(readFileSync(file, "utf8")).not.toContain(from);
    expect(readFileSync(source, "utf8")).toBe(before);
    expect(await said(`${from}#/two`)).toContain("second by hand");
    expect([await drafts(copy), await drafts(from)]).toEqual([[], []]);
  });

  test("H4: a file that takes another page's title over a standing page waits as a draft that says why", async () => {
    const from = PAGE.replace("edited", "moved"), copy = PAGE.replace("edited", "copied");
    const file = fileUnder(join(ROOT, "faces"), "copied-by-hand.mem")!;
    writeFileSync(file, readFileSync(file, "utf8").replaceAll("copied-by-hand", "moved-by-hand").replace("second by hand", "a stranger's words"));
    await until(async () => JSON.stringify(await drafts(copy)), `the title inside names ${from}`);
    // The words stand as a draft of the one section they changed, never as a whole raw file: a hand takes it like any other draft.
    const waiting = await drafts(copy) as Array<{ title: string }>;
    expect(waiting.map((d) => d.title)).toEqual([expect.stringContaining(`Draft of '${copy}#/two'`)]);
    expect(await said(waiting[0]!.title)).toContain("a stranger's words");
    expect(await said(waiting[0]!.title)).not.toContain("<<^ code");
    expect(await said(`${copy}#/two`)).toContain("second by hand");
    expect(await said(`${from}#/two`)).toContain("second by hand");
  });
});
