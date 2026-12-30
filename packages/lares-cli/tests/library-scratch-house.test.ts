/** Exercise an acquire against a founded scratch vessel and its real library wiki. */
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { EventEmitter } from "node:events";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { direct } from "../../lararium-node/tests/direct-store.js";
import { TEST_CUSTODY, TEST_PASSPHRASE, TEST_SLOT } from "../../lararium-node/tests/found-route.js";
import { holdLarRoot } from "../../../tests/harness/with-lar-root.js";
import {
  runInit, runFoundTheFace, foundSeedCharter, openNodeVessel, seatFaceRoute, seatWardGatherer,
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
seatWardGatherer(async () => TEST_SLOT.pins.flatMap((pin) => pin.kind === "passphrase" ? [{ kind: "passphrase" as const, passphrase: pin.passphrase }] : []));
const root = mkdtempSync(join(tmpdir(), "library-door-house-"));
const storageDir = join(root, "hearth", "vessel"), genesisDir = join(root, "genesis");
let release = (): void => {};
let vessel: Awaited<ReturnType<typeof openNodeVessel>>;
let front: ReturnType<typeof serveUdsFront>;

async function stand(): Promise<void> {
  vessel = await openNodeVessel({ hostId: "library-door-scratch", wikiId: "lararium", storageDir, genesisDir, wss: new EventEmitter() as never });
  front = serveUdsFront({ claim: vessel.storeClaim });
  front.attach(makeUdsSeat({ standing: vessel.daemon.standing, answers: vessel.daemon.answers, placeVerb: (o) => vessel.daemon.placeVerb(o), claim: vessel.storeClaim, repo: vessel.repo, floorVerbs: floorVerbsFor(vessel.floorKey === "stands") }));
}
async function down(): Promise<void> { seatHouseAsk(null); await front.close(); await vessel.teardown(); }
async function ask(verb: string, args: Record<string, unknown>) { return readVerbOutcome(await runVerb(verb, args, await vesselDid())); }
async function command(args: string[]): Promise<{ code: number; out: string; err: string }> {
  const out: string[] = [], err: string[] = [];
  const log = vi.spyOn(console, "log").mockImplementation((...v) => { out.push(v.map(String).join(" ")); });
  const error = vi.spyOn(console, "error").mockImplementation((...v) => { err.push(v.map(String).join(" ")); });
  const stdout = vi.spyOn(process.stdout, "write").mockImplementation(((chunk: unknown) => { out.push(String(chunk)); return true; }) as typeof process.stdout.write);
  try { return { code: await dispatch(args), out: out.join("\n"), err: err.join("\n") }; }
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
  const got = await ask("tiddler-get", { recipe: "library", bag: "lar:///ha.ka.ba/bags/library", title });
  expect(got.ok, got.error ?? "").toBe(true);
  expect(JSON.stringify(got.output)).toContain("Catalogue anchor:");
  const drafts = await ask("wiki-filter", { recipe: "library", filter: `[all[tiddlers]prefix[Draft of '${title}]]` });
  expect(drafts.ok, drafts.error ?? "").toBe(true);
  expect(drafts.output["titles"]).toEqual([]);
  const realm = join(root, "realms", "library");
  const head = execFileSync("git", ["-C", realm, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  const second = await command(args);
  expect(second.code, `${second.err}\n${second.out}`).toBe(0);
  expect(JSON.parse(second.out).data.page).toBe("held");
  expect(execFileSync("git", ["-C", realm, "rev-parse", "HEAD"], { encoding: "utf8" }).trim()).toBe(head);
  const verify = await command(["library", "verify", kind]);
  expect(verify.code, `${verify.err}\n${verify.out}`).toBe(0);
  const beforeRaise = readFileSync(page, "utf8");
  const beforeTree = execFileSync("git", ["-C", realm, "rev-parse", "HEAD^{tree}"], { encoding: "utf8" }).trim();
  await down();
  await stand();
  await vessel.homeWikiSettled();
  await vessel.poolSettled();
  expect(readFileSync(page, "utf8")).toBe(beforeRaise);
  const afterRaise = await ask("tiddler-get", { recipe: "library", bag: "lar:///ha.ka.ba/bags/library", title });
  expect(afterRaise.ok, afterRaise.error ?? "").toBe(true);
  expect(JSON.stringify(afterRaise.output)).toContain("Catalogue anchor:");
  const afterDrafts = await ask("wiki-filter", { recipe: "library", filter: `[all[tiddlers]prefix[Draft of '${title}]]` });
  expect(afterDrafts.ok, afterDrafts.error ?? "").toBe(true);
  expect(afterDrafts.output["titles"]).toEqual([]);
  const afterTree = execFileSync("git", ["-C", realm, "rev-parse", "HEAD^{tree}"], { encoding: "utf8" }).trim();
  const afterCommit = execFileSync("git", ["-C", realm, "show", "--format=oneline", "--name-status", "HEAD"], { encoding: "utf8" });
  expect(afterTree, afterCommit).toBe(beforeTree);
  const afterVerify = await command(["library", "verify", kind]);
  expect(afterVerify.code, `${afterVerify.err}\n${afterVerify.out}`).toBe(0);
});
