/** Exercise an acquire against a founded scratch vessel and its real library wiki. */
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { direct } from "../../lararium-node/tests/direct-built.js";
import { TEST_CUSTODY, TEST_PASSPHRASE, TEST_SLOT } from "../../lararium-node/tests/found-route.js";
import { houseFaceCard } from "../../lararium-node/tests/support/test-face-card.js";
import { holdLarRoot } from "../../../tests/harness/with-lar-root.js";
import {
  runInit, runFoundTheFace, foundSeedCharter, openNodeVessel, seatFaceCard, seatFaceRoute, seatWardGatherer,
  FsCustodyIo, makeCustodyHolder, seatCustody, larDataDir, larIdentityDir, larSealHome,
} from "../../lararium-node/dist/src/index.js";
import { makeUdsSeat, serveUdsFront } from "../../lararium-node/dist/src/uds-channel.js";
import { floorVerbsFor } from "../../lararium-node/dist/src/floor-verbs.js";
import { dispatch } from "../src/bin/lares.js";
import { runVerb } from "../src/verb-call.js";
import { readVerbOutcome } from "../src/verb-result.js";
import { vesselDid } from "../src/env.js";
import { seatHouseAsk } from "../src/house-door.js";

seatFaceRoute(async () => [TEST_SLOT]);
seatFaceCard(houseFaceCard);
seatWardGatherer(async () => TEST_SLOT.pins.flatMap((pin) => pin.kind === "passphrase" ? [{ kind: "passphrase" as const, passphrase: pin.passphrase }] : []));
const root = mkdtempSync(join(tmpdir(), "library-door-house-"));
const storageDir = join(root, "hearth", "vessel"), genesisDir = join(root, "genesis");
/** The library's canon bag and its id, as its making answered them. */
let bag = "", wiki = "";
let release = (): void => {};
let vessel: Awaited<ReturnType<typeof openNodeVessel>>;
let front: ReturnType<typeof serveUdsFront>;

async function stand(): Promise<void> {
  vessel = await openNodeVessel({ hostId: "library-door-scratch", wikiId: "lararium", storageDir, genesisDir });
  front = serveUdsFront({ claim: vessel.storeClaim });
  front.attach(makeUdsSeat({ standing: vessel.daemon.standing, answers: vessel.daemon.answers, placeVerb: (o) => vessel.daemon.placeVerb(o), claim: vessel.storeClaim, repo: vessel.repo, floorVerbs: floorVerbsFor(vessel.floorKey === "stands"), wornOrdinal: () => vessel.wornOrdinal(), faceKey: (ordinal) => vessel.faceKey(ordinal), siblingFaceOf: (p) => vessel.siblingFaceOf(p) }));
}
async function down(): Promise<void> { seatHouseAsk(null); await front.close(); await vessel.teardown(); }
async function ask(verb: string, args: Record<string, unknown>) { return readVerbOutcome(await runVerb(verb, args, await vesselDid())); }
/** Run one line; `json` holds the act's own answer, apart from what the standing house logs beside it. */
async function command(args: string[]): Promise<{ code: number; out: string; err: string; json: string }> {
  const out: string[] = [], err: string[] = [];
  const log = vi.spyOn(console, "log").mockImplementation((...v) => { out.push(v.map(String).join(" ")); });
  const error = vi.spyOn(console, "error").mockImplementation((...v) => { err.push(v.map(String).join(" ")); });
  const stdout = vi.spyOn(process.stdout, "write").mockImplementation(((chunk: unknown) => { out.push(String(chunk)); return true; }) as typeof process.stdout.write);
  try { return { code: await dispatch(args), out: out.join("\n"), err: err.join("\n"), json: out.find((said) => said.startsWith("{")) ?? "" }; }
  finally { log.mockRestore(); error.mockRestore(); stdout.mockRestore(); }
}

beforeAll(async () => {
  cpSync(join(import.meta.dirname, "..", "..", "..", "genesis"), genesisDir, { recursive: true });
  mkdirSync(storageDir, { recursive: true });
  release = (await holdLarRoot(root, async () => {
    await direct(runInit)({ storageDir, genesisDir, custody: TEST_CUSTODY, placeFoundingCard: { readBack: async () => {} } });
    await foundSeedCharter({ name: "scratch library", readBack: async () => {} });
    await direct(runFoundTheFace)({ storageDir, genesisDir });
    const homes = { identity: larIdentityDir(), storage: larDataDir(), seal: larSealHome() };
    const holder = makeCustodyHolder({ io: new FsCustodyIo(homes), homes });
    seatCustody(holder);
    await holder.unlock([{ kind: "passphrase", passphrase: TEST_PASSPHRASE }]);
    await holder.unlockFaces([{ kind: "passphrase", passphrase: TEST_PASSPHRASE }]);
    await stand();
    const made = await ask("init-wiki", { slug: "library" });
    if (!made.ok) throw new Error(made.error ?? "library wiki refused");
    bag = String(made.output["canonBag"]); wiki = String(made.output["slug"]);
    await down();
    const realm = join(root, "realms", "library");
    mkdirSync(join(realm, "bags", "library"), { recursive: true });
    if (!existsSync(join(realm, ".git"))) execFileSync("git", ["-C", realm, "init", "-q", "-b", "main"]);
    for (const [key, value] of [["user.name", "scratch"], ["user.email", "scratch@example.invalid"]]) execFileSync("git", ["-C", realm, "config", "--local", key!, value!]);
    await stand();
    await vessel.homeWikiSettled();
  })).release;
});

afterAll(async () => {
  try { if (front && vessel) await down(); }
  finally { release(); rmSync(root, { recursive: true, force: true }); }
});

test("an acquire lands body, catalogue and page once with no draft", async () => {
  const source = join(root, "incoming.txt"), kind = "scratch/books", title = `lar:///ha.ka.ba/lares/library/${kind}`;
  writeFileSync(source, "scratch body");
  const args = ["library", "acquire", source, `to=${kind}`, "keep=true", "json=true"];
  const first = await command(args);
  expect(first.code, `${first.err}\n${first.out}`).toBe(0);
  const body = join(root, "realms", "library", "shelves", kind, "incoming.txt");
  const catalogue = join(root, "realms", "library", "catalogues", `${kind}.json`);
  const page = join(root, "realms", "library", "bags", "library", "ha.ka.ba", "lares", "library", `${kind}.mem`);
  expect(readFileSync(body, "utf8")).toBe("scratch body");
  expect(JSON.parse(readFileSync(catalogue, "utf8"))).toHaveProperty("tiddlers");
  expect(existsSync(page)).toBe(true);
  const got = await ask("tiddler-get", { recipe: wiki, bag, title });
  expect(got.ok, got.error ?? "").toBe(true);
  expect(JSON.stringify(got.output)).toContain("Catalogue anchor:");
  // The wiki's own record says it lays shelves, so the body's entry stands in the library and a person finds it there.
  const entries = async () => (await ask("wiki-filter", { recipe: "library", filter: `[all[shadows]tag[${title}]] [all[shadows]has[shelf-refused]]` })).output["titles"];
  await expect.poll(entries, { timeout: 30_000 }).toEqual(["lar:///scratch.books.incoming"]);
  const drafts = await ask("wiki-filter", { recipe: "library", filter: `[all[tiddlers]prefix[Draft of '${title}]]` });
  expect(drafts.ok, drafts.error ?? "").toBe(true);
  expect(drafts.output["titles"]).toEqual([]);
  const realm = join(root, "realms", "library");
  const head = execFileSync("git", ["-C", realm, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  const second = await command(args);
  expect(second.code, `${second.err}\n${second.out}`).toBe(0);
  expect(JSON.parse(second.json).data.page).toBe("held");
  expect(execFileSync("git", ["-C", realm, "rev-parse", "HEAD"], { encoding: "utf8" }).trim()).toBe(head);
  const verify = await command(["library", "verify", kind]);
  expect(verify.code, `${verify.err}\n${verify.out}`).toBe(0);
});

test("a move, a rename and the all-shelf tend write through the door, and a second run and a raise leave the realm's git clean", async () => {
  const realm = join(root, "realms", "library");
  const git = (...args: string[]): string => execFileSync("git", ["-C", realm, ...args], { encoding: "utf8" }).trim();
  const titleOf = (kind: string): string => `lar:///ha.ka.ba/lares/library/${kind}`;
  const pageOf = (kind: string): string => join(realm, "bags", "library", "ha.ka.ba", "lares", "library", `${kind}.mem`);
  const runs = async (...args: string[]): Promise<Record<string, unknown>> => {
    const out = await command(["library", ...args, "json=true"]);
    expect(out.code, `${out.err}\n${out.out}`).toBe(0);
    return JSON.parse(out.json).data as Record<string, unknown>;
  };
  const inBag = async (kind: string): Promise<unknown> => (await ask("tiddler-get", { recipe: wiki, bag, title: titleOf(kind) })).output["tiddler"] ?? null;
  for (const name of ["one.txt", "two.txt"]) {
    writeFileSync(join(root, name), name);
    await runs("acquire", join(root, name), "to=moving/from");
  }

  // One body leaves, the shelf stays; then the rest leaves, and the emptied shelf's record goes with it.
  expect((await runs("move", "moving/from", "to=moving/to", "body=one.txt"))["pages"]).toEqual({ "moving/to": "moved", "moving/from": "moved" });
  expect(git("status", "--porcelain")).toBe("");
  expect((await runs("move", "moving/from", "to=moving/to"))["pages"]).toEqual({ "moving/to": "moved", "moving/from": "removed" });
  expect((await runs("move", "moving/to", "body=two.txt", "as=three.txt"))["pages"]).toEqual({ "moving/to": "moved" });
  expect(await inBag("moving/from")).toBeNull();
  expect(await inBag("moving/to")).not.toBeNull();
  expect([existsSync(pageOf("moving/from")), existsSync(pageOf("moving/from").replace(/mem$/, "kapae"))]).toEqual([false, false]);
  const hidden = await ask("wiki-filter", { recipe: "library", filter: "[all[tiddlers]prefix[Draft of ']]" });
  expect(hidden.output["titles"]).toEqual([]);
  expect(git("status", "--porcelain")).toBe("");

  // The tend holds every page: no record moves, no commit rises.
  const pages = Object.values((await runs("index"))["pages"] as Record<string, string>);
  expect(pages.length).toBeGreaterThan(0);
  const head = git("rev-parse", "HEAD");
  expect(new Set(Object.values((await runs("index"))["pages"] as Record<string, string>))).toEqual(new Set(["held"]));
  expect([git("status", "--porcelain"), git("rev-parse", "HEAD")]).toEqual(["", head]);

  // A raise tends the shelves and draws the pages; neither moves a byte. The house's own closing commit records its settle and changes no file.
  await down();
  await stand();
  await vessel.homeWikiSettled();
  expect(git("status", "--porcelain")).toBe("");
  expect(new Set(Object.values((await runs("index"))["pages"] as Record<string, string>))).toEqual(new Set(["held"]));
  expect([git("status", "--porcelain"), git("diff", "--name-only", head, "HEAD")]).toEqual(["", ""]);
  expect(git("log", "--format=%s", `${head}..HEAD`)).not.toMatch(/library\.(tends|index|moves)/);
  expect(await inBag("moving/from")).toBeNull();
});
