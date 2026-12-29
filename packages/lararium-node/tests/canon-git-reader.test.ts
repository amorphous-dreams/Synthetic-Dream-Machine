/** The shelf holds a floor's manifest and indexes alone, and every canon body still reads by its CID, out of the checkout's git. */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { forgetCarrierFiles } from "@lararium/tw5";
import { frameCarrier } from "@lararium/memetic-frame";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { canonGit, type CanonGit } from "../src/canon-git-reader.js";
import { cutCheckoutFloor, readCheckoutFloorCommit, readCheckoutFloorMember, readCheckoutFloorPointer, restampCheckoutFloor } from "../src/checkout-floor.js";

import { heldRederives, holdNamed, houseBodyReader, lackingPagesLine, type HeldHomes } from "../src/held-git.js";

const PAGE = "lar:///ha.ka.ba/lararium/keyhive/event-store";
const words = (says: string): string => frameCarrier({ head: { uri: PAGE }, body: ["```toml meta", `title = "${PAGE}"`, 'type  = "text/memetic-wikitext+tiddlywiki"', "```", "", "<<~ ahu slot=`#/entry`>>", "", says, "", "<<~/ahu>>"].join("\n") } as Parameters<typeof frameCarrier>[0]);
let root = "";
const file = (): string => join(root, "bags/lararium/ha.ka.ba/lararium/keyhive/event-store.mem");
const casDir = (): string => join(root, "house", "cas");
const git = (...args: string[]): string => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", ...args], { encoding: "utf8" }).trim();
const commit = (says: string): string => { writeFileSync(file(), words(says)); git("add", "bags"); git("commit", "-qm", says); return git("rev-parse", "HEAD"); };
const cut = () => { forgetCarrierFiles(root); return cutCheckoutFloor({ repoRoot: root, casDir: casDir(), engine: "engine", plugins: "b".repeat(64) }); };
/** The checkout's git over the floor the pointer names, as the house binds it. */
const canon = (first: () => string | null = () => readCheckoutFloorCommit(casDir())) => canonGit({ checkouts: [root], first, floors: () => [readCheckoutFloorPointer(casDir())], member: (cid) => readCheckoutFloorMember(casDir(), cid) });
/** Drop every body off the shelf; the manifest and the indexes stay. */
const emptyShelf = (keep: readonly string[]): void => {
  const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
  for (const p of walk(casDir())) if (!keep.includes(sha256HexBytesSync(readFileSync(p)))) rmSync(p);
};
beforeEach(() => { root = mkdtempSync(join(tmpdir(), "canon-git-")); mkdirSync(dirname(file()), { recursive: true }); git("init", "-q"); });
afterEach(() => { rmSync(root, { recursive: true, force: true }); forgetCarrierFiles(); });

test("RED: an emptied shelf answers every canon body by its CID, after the page moved on too", () => {
  commit("the first words"); const floor = cut();
  emptyShelf([floor.manifestCid, ...Object.values(floor.manifest.records)]);
  commit("words nobody cut yet");
  const { bodyOf: read, titleOf } = canon();
  const cids = Object.values(floor.bodies);
  expect(cids.length, "control: the page and its section").toBeGreaterThan(1);
  for (const cid of cids) expect(sha256HexBytesSync(read(cid)!)).toBe(cid);
  expect(canon(() => null).bodyOf(floor.bodies[`${PAGE}#/entry`]!), "another commit's words never answer").toBeNull();
  expect(titleOf(floor.bodies[`${PAGE}#/entry`]!)).toBe(`${PAGE}#/entry`);
  expect(read("0".repeat(64))).toBeNull();
});

test("a house with no checkout reads every canon body off the shelf its release packed", () => {
  commit("as shipped");
  const floor = cut(), shelf = join(root, "house", "canon"), pack = fileURLToPath(new URL("../../../tools/canon-shelf.sh", import.meta.url));
  execFileSync("sh", [pack, root, shelf], { encoding: "utf8" });
  emptyShelf([floor.manifestCid, ...Object.values(floor.manifest.records)]);
  rmSync(join(root, "bags"), { recursive: true }); rmSync(join(root, ".git"), { recursive: true });
  const at = (checkouts: readonly string[]) => canonGit({ checkouts, first: () => null, floors: () => [readCheckoutFloorPointer(casDir())], member: (cid) => readCheckoutFloorMember(casDir(), cid) });
  const read = at([shelf]).bodyOf, cids = Object.values(floor.bodies);
  expect(cids.length, "control: the page and its section").toBeGreaterThan(1);
  for (const cid of cids) expect(sha256HexBytesSync(read(cid)!)).toBe(cid);
  expect(at([]).bodyOf(cids[0]!), "control: with no shelf the page stays lacking").toBeNull();
});

test("a floor cut over uncommitted words answers nothing from git, and reads again once the floor moves", () => {
  commit("committed");
  writeFileSync(file(), words("still typing"));
  const loose = cut(), read = canon().bodyOf;
  const slot = `${PAGE}#/entry`;
  expect(read(loose.bodies[slot]!)).toBeNull();
  commit("still typing");
  expect(read(loose.bodies[slot]!)).not.toBeNull();
  commit("said"); const next = cut();
  expect(read(next.bodies[slot]!)).not.toBeNull();
});

test("RED: a seed's pages answer out of the commit that brought its index, long after every page moved on", () => {
  // A release commits its record indexes beside the pages it cut them from; the shipped folder then carries the indexes alone.
  writeFileSync(file(), words("as released")); git("add", "bags");
  const floor = cut(), cas = join(root, "genesis", "cas"); mkdirSync(cas, { recursive: true });
  const members = [floor.manifestCid, ...Object.values(floor.manifest.records)];
  for (const cid of members) writeFileSync(join(cas, cid), readCheckoutFloorMember(casDir(), cid)!);
  git("add", "genesis"); commit("as released"); commit("a later word"); commit("the word today");
  const seed = canonGit({ checkouts: [root], first: () => null, floors: () => [floor.manifestCid], member: (cid) => readCheckoutFloorMember(cas, cid) });
  for (const cid of Object.values(floor.bodies)) expect(sha256HexBytesSync(seed.bodyOf(cid)!)).toBe(cid);
  expect(canonGit({ checkouts: [], first: () => null, floors: () => [floor.manifestCid], member: (cid) => readCheckoutFloorMember(cas, cid) }).bodyOf(Object.values(floor.bodies)[0]!), "a house with no history holds none").toBeNull();
});

test("RED: each cut writes the commit it stood at beside the floor pointer, and a restamp keeps it", () => {
  const at = commit("the first words"), floor = cut();
  expect(readCheckoutFloorPointer(casDir())).toBe(floor.manifestCid);
  expect(readCheckoutFloorCommit(casDir())).toBe(at);
  const other = restampCheckoutFloor(floor, { casDir: casDir(), engine: "another", plugins: "c".repeat(64) });
  expect(readCheckoutFloorPointer(casDir())).toBe(other.manifestCid);
  expect(readCheckoutFloorCommit(casDir()), "other code, the same canon, the same commit").toBe(at);
  // The same canon at a later commit: no member moves, and the pointer names where the words rest now.
  git("commit", "-q", "--allow-empty", "-m", "nothing of canon");
  const again = cut();
  expect(again.written).toBe(0);
  expect(readCheckoutFloorCommit(casDir())).toBe(git("rev-parse", "HEAD"));
});

test("a checkout with no commit yet cuts its floor and names none", () => {
  writeFileSync(file(), words("words")); git("add", "bags");
  const floor = cut();
  expect(readCheckoutFloorPointer(casDir())).toBe(floor.manifestCid);
  expect(readCheckoutFloorCommit(casDir())).toBeNull();
});

describe("the house reads a body in one place, and canon out of git stands among its homes", () => {
  const homes = (own: CanonGit = canon()): HeldHomes => ({ realmRoot: join(root, "realm"), cacheDir: casDir(), canon: own });
  /** A released floor whose pages left the shelf, and the page's words moved on since. */
  const bare = () => {
    commit("the first words"); const floor = cut();
    emptyShelf([floor.manifestCid, ...Object.values(floor.manifest.records)]);
    commit("words nobody cut yet");
    return { floor, cids: Object.values(floor.bodies) };
  };

  test("RED: the one reader answers a page the shelf lost, and the shed never counts on a second cut", () => {
    const { cids } = bare(), read = houseBodyReader(homes()), rederives = heldRederives(homes());
    for (const cid of cids) { expect(sha256HexBytesSync(read(cid)!)).toBe(cid); expect(rederives(cid)).toBe(false); }
    expect(read("0".repeat(64))).toBeNull();
    // A shelved file altered at rest reads as gone, and git answers with the true bytes.
    writeFileSync(join(casDir(), cids[0]!), "other words");
    expect(sha256HexBytesSync(read(cids[0]!)!)).toBe(cids[0]);
  });

  test("RED: the census takes the pages out of the checkout's history, holds them, and names none as lacking", () => {
    const { floor, cids } = bare(), own = homes();
    const reading = holdNamed("floor", floor.manifestCid, [floor.manifestCid], own);
    expect(reading.travelling).toEqual([]);
    expect([...reading.laid].sort()).toEqual([...cids].sort());
    expect(lackingPagesLine([reading], own)).toBeNull();
    // Held once, a page needs no second cut: it reads with the checkout gone.
    emptyShelf([]);
    const alone = houseBodyReader({ realmRoot: own.realmRoot, cacheDir: own.cacheDir });
    for (const cid of cids) expect(sha256HexBytesSync(alone(cid)!)).toBe(cid);
  });

  test("RED: pages nobody holds read as one line, by title and CID, with the cause", () => {
    const { floor } = bare(), own = homes(canonGit({ checkouts: [], first: () => null, floors: () => [floor.manifestCid], member: (cid) => readCheckoutFloorMember(casDir(), cid) }));
    const line = lackingPagesLine([holdNamed("floor", floor.manifestCid, [floor.manifestCid], own)], own)!;
    expect(line.split("\n")).toHaveLength(1);
    expect(line).toContain(`${Object.keys(floor.bodies).length} canon pages have not arrived`);
    expect(line).toContain(`${PAGE} (${floor.bodies[PAGE]})`);
    expect(line).toContain("no git history of the canon stands beside this house");
  });
});
