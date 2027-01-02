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
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import {
  runInit, runFoundTheFace, foundSeedCharter, openNodeVessel, larSealHome, seatWardGatherer, seatFaceRoute,
  FsCustodyIo, makeCustodyHolder, seatCustody, seatFaceCard, larDataDir, larIdentityDir, loadVesselVerifyingKey,
} from "../../dist/src/index.js";
import { mountHttpFaceDispatcher } from "../../dist/src/http-face-dispatcher.js";
import { setMountedFace } from "../../dist/src/node-vessel-identity.js";
import { makeUdsSeat, serveUdsFront } from "../../dist/src/uds-channel.js";
import { floorVerbsFor } from "../../dist/src/floor-verbs.js";
import type { NodeVesselResult } from "../../dist/src/open-node-vessel.js";
import { holdLarRoot } from "../../../../tests/harness/with-lar-root.js";
import { direct } from "../direct-built.js";
import { TEST_CUSTODY, TEST_PASSPHRASE, TEST_SLOT } from "../found-route.js";
import { houseFaceCard } from "../support/test-face-card.js";

seatFaceRoute(async () => [TEST_SLOT]);
seatFaceCard(houseFaceCard);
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
  let vessel: NodeVesselResult, http: Server, requestedBy: string;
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
    const answer = await call({ filter: `[all[tiddlers]prefix[Draft of '${of}]]`, fields: "title,lar-conflict-fields" }) as { results?: { summary?: { output?: { entries?: unknown } } } };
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
      await new Promise<void>((resolve) => http.listen(0, "127.0.0.1", resolve));
      vessel = await openNodeVessel({ hostId: "lararium-node", wikiId: "lararium", storageDir: STORAGE, genesisDir: GENESIS, dispatcher: mountHttpFaceDispatcher(http) });
      front = serveUdsFront({ claim: vessel.storeClaim });
      front.attach(makeUdsSeat({ standing: vessel.daemon.standing, answers: vessel.daemon.answers, placeVerb: (o) => vessel.daemon.placeVerb(o), claim: vessel.storeClaim, repo: vessel.repo, floorVerbs: floorVerbsFor(vessel.floorKey === "stands"), wornOrdinal: () => vessel.wornOrdinal(), faceKey: (ordinal) => vessel.faceKey(ordinal), siblingFaceOf: (p) => vessel.siblingFaceOf(p), }));
    })).release;
  });

  afterAll(async () => {
    try { await front?.close(); await vessel?.teardown(); }
    finally {
      release();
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

  test("H4: a file that takes another page's title over a standing page stays as the hand left it, both pages stand, and an alert says why", async () => {
    const from = PAGE.replace("edited", "moved"), copy = PAGE.replace("edited", "copied");
    const file = fileUnder(join(ROOT, "faces"), "copied-by-hand.mem")!;
    const saved = readFileSync(file, "utf8").replaceAll("copied-by-hand", "moved-by-hand").replace("second by hand", "a stranger's words");
    writeFileSync(file, saved);
    await until(async () => JSON.stringify(await call({ filter: "[tag[$:/tags/Alert]]", fields: "title,text" })), `the title inside names ${from}`);
    await vessel.poolSettled();
    expect(readFileSync(file, "utf8"), "nothing writes over the hand's words").toBe(saved);
    expect([await drafts(copy), await drafts(from)], "no draft carries them").toEqual([[], []]);
    for (const page of [copy, from]) expect(await said(`${page}#/two`)).toContain("second by hand");
    // The hand writes the page's own title inside: the words land, and the alert leaves.
    writeFileSync(file, saved.replaceAll("moved-by-hand", "copied-by-hand"));
    await until(() => said(`${copy}#/two`), "a stranger's words");
    await vessel.poolSettled();
    expect(JSON.stringify(await call({ filter: "[tag[$:/tags/Alert]]", fields: "title" }))).not.toContain("refused-file");
  });

  test("H5: a page keeps the title inside its file and the file a person made; edits flow both ways and no second file forms", async () => {
    const folder = dirname(fileUnder(join(ROOT, "faces"), "moved-by-hand.mem")!), title = "Groceries for Luau", file = join(folder, "shopping.tid");
    const files = (): string[] => (readdirSync(join(ROOT, "faces"), { recursive: true }) as string[]).filter((f) => /shopping|Groceries/.test(f));
    writeFileSync(file, `title: ${title}\ntype: text/vnd.tiddlywiki\n\npoi and lomi\n`);
    await until(() => said(title), "poi and lomi");
    await vessel.poolSettled();
    expect(files()).toHaveLength(1);
    writeFileSync(file, readFileSync(file, "utf8").replace("poi and lomi", "poi, lomi and haupia"));
    await until(() => said(title), "haupia");
    await vessel.poolSettled();
    await call({ title, text: "poi, lomi, haupia and kalua" }, "put");
    await until(() => readFileSync(file, "utf8"), "kalua");
    await vessel.poolSettled();
    expect(files()).toHaveLength(1);
    expect(await drafts(title)).toEqual([]);
  });

  test("H6: a copy that states a standing page's title waits as the hand left it, and the page stands", async () => {
    const folder = dirname(fileUnder(join(ROOT, "faces"), "shopping.tid")!), copy = join(folder, "older.tid"), words = "title: Groceries for Luau\ntype: text/vnd.tiddlywiki\n\nolder words\n";
    writeFileSync(copy, words);
    await vessel.poolSettled();
    await call({ title: "Groceries for Luau", text: "poi alone" }, "put");
    await until(() => readFileSync(join(folder, "shopping.tid"), "utf8"), "poi alone");
    expect(readFileSync(copy, "utf8")).toBe(words);
    expect(await said("Groceries for Luau")).not.toContain("older words");
  });

  test("H7: two files that claim one new title: one founds the page, the other waits whole, and neither loses a word", async () => {
    const folder = dirname(fileUnder(join(ROOT, "faces"), "shopping.tid")!), title = "Tide table", of = (n: string): string => join(folder, n);
    const page = (words: string): string => `title: ${title}\ntype: text/vnd.tiddlywiki\n\n${words}\n`;
    writeFileSync(of("tide-a.tid"), page("high at six")); writeFileSync(of("tide-b.tid"), page("high at nine"));
    await until(() => said(title), "high at");
    await vessel.poolSettled();
    await call({ title, text: "high at noon" }, "put");
    await until(async () => ["tide-a.tid", "tide-b.tid"].map((n) => readFileSync(of(n), "utf8")).join(), "high at noon");
    const both = ["tide-a.tid", "tide-b.tid"].map((n) => readFileSync(of(n), "utf8")).join();
    expect(both, "the waiting file keeps its own words").toMatch(/high at (six|nine)/);
    expect((readdirSync(join(ROOT, "faces"), { recursive: true }) as string[]).filter((f) => /Tide table/.test(f))).toEqual([]);
  });

  test("H8: a page's file renamed by hand keeps the page and stays at its new name; a delete in the wiki takes the file along", async () => {
    const old = fileUnder(join(ROOT, "faces"), "shopping.tid")!, folder = dirname(old), file = join(folder, "market.tid"), title = "Groceries for Luau";
    rmSync(join(folder, "older.tid"));
    renameSync(old, file);
    await vessel.poolSettled();
    await call({ title, text: "poi for ten" }, "put");
    await until(() => readFileSync(file, "utf8"), "poi for ten");
    await vessel.poolSettled();
    expect([existsSync(old), existsSync(file)]).toEqual([false, true]);
    expect(await drafts(title)).toEqual([]);
    await call({ title }, "delete");
    await until(() => String(existsSync(file)), "false");
  });

  test("H9: a title changed inside a standing file: the file waits as the hand left it, the page stands, and an alert says why", async () => {
    const folder = dirname(fileUnder(join(ROOT, "faces"), "moved-by-hand.mem")!), file = join(folder, "birds.tid"), alerts = async (): Promise<string> => JSON.stringify(await call({ filter: "[tag[$:/tags/Alert]]", fields: "title,text" }));
    writeFileSync(file, "title: Shore birds\ntype: text/vnd.tiddlywiki\n\nulili\n");
    await until(() => said("Shore birds"), "ulili");
    await vessel.poolSettled();
    const saved = readFileSync(file, "utf8").replace("title: Shore birds", "title: Sea birds");
    writeFileSync(file, saved);
    await until(alerts, "Sea birds");
    expect(readFileSync(file, "utf8")).toBe(saved);
    expect(await said("Shore birds")).toContain("ulili");
  });

  test("H10: one page in a .json file keeps every word and one file; a file that parses as no JSON stands whole", async () => {
    const folder = dirname(fileUnder(join(ROOT, "faces"), "moved-by-hand.mem")!), title = "Moon table";
    const files = (): string[] => (readdirSync(folder) as string[]).filter((f) => /moon|Moon|torn/.test(f)).sort();
    writeFileSync(join(folder, "moon.json"), JSON.stringify([{ title, text: "full on friday", mood: "calm" }]));
    writeFileSync(join(folder, "torn.json"), "{ not json at all");
    await until(() => said(title), "full on friday");
    await vessel.poolSettled();
    await call({ title, text: "new on monday" }, "put");
    await until(async () => files().map((f) => readFileSync(join(folder, f), "utf8")).join(), "new on monday");
    await vessel.poolSettled();
    expect(files()).toEqual(["moon.tid", "torn.json"]);
    expect(readFileSync(join(folder, "torn.json"), "utf8")).toBe("{ not json at all");
    expect(await said(title)).toContain("calm");
    expect(await drafts(title)).toEqual([]);
  });
});
