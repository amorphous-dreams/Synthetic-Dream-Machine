/** The shelf holds a floor's manifest and indexes alone, and every canon body still reads by its CID, out of the checkout's git. */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { forgetCarrierFiles } from "@lararium/tw5";
import { frameCarrier } from "@lararium/memetic-frame";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { canonGitReader } from "../src/canon-git-reader.js";
import { cutCheckoutFloor, readCheckoutFloorCommit, readCheckoutFloorPointer, restampCheckoutFloor } from "../src/checkout-floor.js";

const PAGE = "lar:///ha.ka.ba/lararium/keyhive/event-store";
const words = (says: string): string => frameCarrier({ head: { uri: PAGE }, body: ["```toml meta", `title = "${PAGE}"`, 'type  = "text/memetic-wikitext+tiddlywiki"', "```", "", "<<~ ahu slot=`#/entry`>>", "", says, "", "<<~/ahu>>"].join("\n") } as Parameters<typeof frameCarrier>[0]);
let root = "";
const file = (): string => join(root, "bags/lararium/ha.ka.ba/lararium/keyhive/event-store.mem");
const casDir = (): string => join(root, "house", "cas");
const git = (...args: string[]): string => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", ...args], { encoding: "utf8" }).trim();
const commit = (says: string): string => { writeFileSync(file(), words(says)); git("add", "bags"); git("commit", "-qm", says); return git("rev-parse", "HEAD"); };
const cut = () => { forgetCarrierFiles(root); return cutCheckoutFloor({ repoRoot: root, casDir: casDir(), engine: "engine", plugins: "b".repeat(64) }); };
/** Drop every body off the shelf; the manifest and the indexes stay. */
const emptyShelf = (keep: readonly string[]): void => {
  const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
  for (const p of walk(casDir())) if (!keep.includes(sha256HexBytesSync(readFileSync(p)))) rmSync(p);
};
beforeEach(() => { root = mkdtempSync(join(tmpdir(), "canon-git-")); mkdirSync(dirname(file()), { recursive: true }); git("init", "-q"); });
afterEach(() => { rmSync(root, { recursive: true, force: true }); forgetCarrierFiles(); });

test("RED: an emptied shelf answers every canon body by its CID, after the page moved on too", () => {
  const at = commit("the first words"), floor = cut();
  emptyShelf([floor.manifestCid, ...Object.values(floor.manifest.records)]);
  const head = commit("words nobody cut yet");
  const read = canonGitReader({ casDir: casDir(), checkout: root, commits: () => [at, head] });
  const cids = Object.values(floor.bodies);
  expect(cids.length, "control: the page and its section").toBeGreaterThan(1);
  for (const cid of cids) expect(sha256HexBytesSync(read(cid)!)).toBe(cid);
  expect(canonGitReader({ casDir: casDir(), checkout: root, commits: () => [head] })(floor.bodies[`${PAGE}#/entry`]!), "another commit's words never answer").toBeNull();
  expect(read("0".repeat(64))).toBeNull();
});

test("a floor cut over uncommitted words answers nothing from git, and reads again once the floor moves", () => {
  const at = commit("committed");
  writeFileSync(file(), words("still typing"));
  const loose = cut(), read = canonGitReader({ casDir: casDir(), checkout: root, commits: () => [at, git("rev-parse", "HEAD")] });
  const slot = `${PAGE}#/entry`;
  expect(read(loose.bodies[slot]!)).toBeNull();
  commit("still typing");
  expect(read(loose.bodies[slot]!)).not.toBeNull();
  commit("said"); const next = cut();
  expect(read(next.bodies[slot]!)).not.toBeNull();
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
