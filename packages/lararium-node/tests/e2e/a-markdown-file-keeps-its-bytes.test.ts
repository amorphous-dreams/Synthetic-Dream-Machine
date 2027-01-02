/**
 * a-markdown-file-keeps-its-bytes: A MARKDOWN FILE WITH A FRONT-MATTER BLOCK KEEPS EVERY BYTE NOBODY TOUCHED. A real vessel watches one
 * face's folder; the file gets edited on disk, edited in the wiki, and renamed, with a `.meta` beside it and without one.
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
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

const ROOT = mkdtempSync(join(tmpdir(), "a-markdown-file-"));
const STORAGE = join(ROOT, "hearth", "vessel"), GENESIS = join(ROOT, "genesis");
const PAGE = "lar:///ha.ka.ba/memory/edited-by-hand";
const WORDS = "root words\n\n<<~ ahu slot=`#/one`>>\n\nfirst section\n\n<<~/ahu>>\n\n<<~ ahu slot=`#/two`>>\n\nsecond section\n\n<<~/ahu>>\n";

/** Wait on the words themselves: no span of time fails the read, and the stranded guard names a wait that never ends. */
const until = async (read: () => string | Promise<string>, words: string): Promise<void> => {
  while (!(await read()).includes(words)) await new Promise((resolve) => setTimeout(resolve, 25));
};

describe("a Markdown file in a face's folder", () => {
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

  const within = { timeout: 20_000, interval: 50 };
  let folder = "";
  const bytes = (file: string): string | null => existsSync(file) ? readFileSync(file, "utf8") : null;
  const settled = async (): Promise<void> => { await vessel.poolSettled(); await vessel.poolSettled(); };

  test("a page stands, so the folder does", async () => {
    await vessel.poolSettled();
    await call({ title: PAGE, text: WORDS, create: true, fields: { type: "text/memetic-wikitext+tiddlywiki" } }, "put");
    await until(() => fileUnder(join(ROOT, "faces")) ?? "", ".mem");
    folder = dirname(fileUnder(join(ROOT, "faces"))!);
    await settled();
  });

  const FRONT = "---\ntitle: Another Name\nlayout:   old_site   # two spaces\ntags: [b, a]\n---\n\n# Chapter\n\nWords by the shore.\n\n\n* one  \n* two\n";
  const SHAPES: Record<string, string> = {
    plain: FRONT,
    "no last newline": FRONT.trimEnd(),
    "windows lines": FRONT.replaceAll("\n", "\r\n"),
    "a byte order mark": `\ufeff${FRONT}`,
    "blank edges": `\n\n${FRONT}\n\n`,
  };
  for (const [n, [shape, words]] of Object.entries(SHAPES).entries()) for (const meta of [false, true]) test(`${shape}, ${meta ? "with" : "without"} a .meta`, async () => {
    const name = `shore-${n}-${meta ? "meta" : "bare"}`, file = join(folder, `${name}.md`), at = `lar:///ha.ka.ba/memory/${name}`;
    // The .meta a person wrote: their own order, and a field the house never heard of.
    const beside = `title: ${at}\ncaption: The Shore\nauthor: Someone\ntype: text/x-markdown\nbook: one`;
    if (meta) writeFileSync(`${file}.meta`, beside);
    writeFileSync(file, words);
    await expect.poll(() => said(at), within).toContain("Words by the shore");
    await settled();
    expect.soft(bytes(file), "found").toBe(words);
    if (meta) expect.soft(bytes(`${file}.meta`), "the .meta, found").toBe(beside);

    const onDisk = words.replace("by the shore", "by the reef");
    writeFileSync(file, onDisk);
    await expect.poll(() => said(at), within).toContain("by the reef");
    await settled();
    expect.soft(bytes(file), "edited on disk").toBe(onDisk);

    const inWiki = onDisk.replace("by the reef", "by the river");
    expect.soft(JSON.stringify(await call({ title: at, text: inWiki }, "put"))).not.toContain('"refusal"');
    await expect.poll(() => bytes(file), within).toContain("by the river");
    await settled();
    expect.soft(bytes(file), "edited in the wiki").toBe(inWiki);
    if (meta) expect.soft(bytes(`${file}.meta`) ?? "", "the .meta keeps its words").toMatch(/caption: The Shore[^]*|book: one/);

    const moved = file.replace("shore-", "moved-");
    if (existsSync(`${file}.meta`)) renameSync(`${file}.meta`, `${moved}.meta`);
    renameSync(file, moved);
    await settled();
    expect.soft([bytes(moved), bytes(file)], "renamed").toEqual([inWiki, null]);
    expect.soft((readdirSync(join(ROOT, "faces"), { recursive: true }) as string[]).filter((f) => f.includes(`${n}-${meta ? "meta" : "bare"}`)).length, "one file, and its .meta").toBeLessThanOrEqual(2);
    expect.soft((await said(at)) + (await said(at.replace("shore-", "moved-")))).toContain("by the river");
  });

  /** Found on disk and settled: the page stands, and its file stands as its person left it. */
  const found = async (name: string, words: string | Buffer, beside: string | null, says: string) => {
    const file = join(folder, `${name}.md`), at = `lar:///ha.ka.ba/memory/${name}`;
    if (beside !== null) writeFileSync(`${file}.meta`, `title: ${at}\n${beside}`);
    writeFileSync(file, words);
    await expect.poll(() => said(at), within).toContain(says);
    await settled();
    return { file, at };
  };

  test("the .meta keeps the lines nobody touched when the wiki edits the text", async () => {
    const beside = "caption: The Shore\nauthor: Someone\ntype: text/x-markdown\nbook: one\n", { file, at } = await found("lines-of-the-meta", FRONT, beside, "by the shore");
    const before = bytes(`${file}.meta`)!;
    await call({ title: at, text: FRONT.replace("by the shore", "by the river") }, "put");
    await expect.poll(() => bytes(file), within).toContain("by the river");
    await settled();
    const after = bytes(`${file}.meta`)!, stamps = /^(created|creator|modified|modifier): /;
    expect(after.split("\n").filter((line) => line !== "" && !stamps.test(line))).toEqual(before.split("\n").filter((line) => line !== ""));
  });

  for (const meta of [false, true]) test(`a tag added in the wiki leaves the file's text whole, ${meta ? "with" : "without"} a .meta`, async () => {
    const { file, at } = await found(`tagged-${meta}`, FRONT.replaceAll("\n", "\r\n"), meta ? "type: text/x-markdown\nbook: one\n" : null, "by the shore");
    await call({ title: at, fields: { tags: "tide" } }, "put");
    await expect.poll(() => bytes(`${file}.meta`) ?? "", within).toContain("tide");
    await settled();
    expect(bytes(file)).toBe(FRONT.replaceAll("\n", "\r\n"));
  });

  for (const meta of [false, true]) test(`a page renamed in the wiki takes its file's bytes along, ${meta ? "with" : "without"} a .meta`, async () => {
    const { file, at } = await found(`old-name-${meta}`, FRONT, meta ? "type: text/x-markdown\nbook: one\n" : null, "by the shore"), to = at.replace("old-name", "new-name");
    expect(JSON.stringify(await call({ title: at, to }, "rename"))).not.toContain('"refusal"');
    await expect.poll(() => bytes(file.replace("old-name", "new-name")), within).toBe(FRONT);
    await settled();
    expect(bytes(file)).toBeNull();
  });

  test("a file whose bytes read as no UTF-8 keeps them", async () => {
    const file = join(folder, "latin.md"), words = Buffer.from(FRONT.replace("by the shore", "caf\u00e9 by the shore"), "latin1");
    writeFileSync(file, words);
    await settled();
    expect(readFileSync(file).equals(words)).toBe(true);
    await call({ title: "lar:///ha.ka.ba/memory/latin", fields: { tags: "tide" } }, "put").catch(() => {});
    await settled();
    expect(readFileSync(file).equals(words)).toBe(true);
  });

  test("a file past the inline size keeps every byte through a disk edit and a wiki tag", async () => {
    const words = FRONT + "A long line of the tide, told again.\n".repeat(12_000), file = join(folder, "long.md"), at = "lar:///ha.ka.ba/memory/long";
    writeFileSync(file, words); await settled();
    expect(bytes(file) === words, "found").toBe(true);
    const next = words.replace("by the shore", "by the reef");
    writeFileSync(file, next); await settled();
    expect(bytes(file) === next, "edited on disk").toBe(true);
    await call({ title: at, fields: { tags: "tide" } }, "put"); await settled();
    expect(bytes(file) === next, "tagged in the wiki").toBe(true);
  });

  for (const first of ["the disk", "the wiki"]) test(`disk and wiki edit two lines apart, ${first} first, and no line of either gets lost`, async () => {
    const { file, at } = await found(`both-hands-${first.slice(4)}`, FRONT, "type: text/x-markdown\nbook: one\n", "by the shore");
    const base = /"base":"(heads:[^"]+)"/.exec(await said(at))![1]!, reef = (): void => { writeFileSync(file, FRONT.replace("by the shore", "by the reef")); };
    if (first === "the disk") reef();
    const wiki = call({ title: at, text: FRONT.replace("* two", "* two from the wiki"), base }, "put");
    if (first === "the wiki") reef();
    await wiki; await settled();
    const all = async (): Promise<string> => `${bytes(file)}${await said(at)}${JSON.stringify(await call({ filter: `[all[tiddlers]field:draft.of[${at}]]`, fields: "title,text" }))}`;
    await expect.poll(all, within).toContain("by the reef");
    await expect.poll(all, within).toContain("two from the wiki");
  });
});
