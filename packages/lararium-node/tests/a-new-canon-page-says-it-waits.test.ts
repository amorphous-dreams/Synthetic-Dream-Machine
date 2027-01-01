/**
 * A PAGE SAVED IN THE CHECKOUT AND NEVER ADDED TO GIT reaches no floor. The pass that leaves it out says so, names the file and
 * the act, and takes the words back once git tracks the page. An ignored file, and a file that frames no page, say nothing.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, expect, test } from "vitest";
import { frameCarrier } from "@lararium/memetic-frame";
import { checkoutFloorPorts, checkoutFloorStands, cutCheckoutFloor, untrackedWords, type CheckoutFloorCut } from "../src/checkout-floor.js";
import { untrackedCanonPages } from "../src/genesis-floor.js";

const trees: string[] = [];
afterEach(() => { for (const tree of trees.splice(0)) rmSync(tree, { recursive: true, force: true }); });

const FIRST = "bags/lararium/ha.ka.ba/lararium/api/first-page.mem", NEW = "bags/lararium/ha.ka.ba/lararium/api/new-page.mem";
const page = (file: string): string => {
  const uri = `lar:///${file.slice("bags/lararium/".length, -".mem".length)}`;
  return frameCarrier({ head: { uri }, body: ["```toml meta", `title = "${uri}"`, 'type  = "text/memetic-wikitext+tiddlywiki"', "```", "", "<<~ ahu slot=`#/head`>>", "", "words", "", "<<~/ahu>>"].join("\n") } as never);
};

function checkout() {
  const tree = mkdtempSync(join(tmpdir(), "new-canon-page-")); trees.push(tree);
  const git = (...args: string[]): void => { execFileSync("git", args, { cwd: tree, stdio: "pipe" }); };
  const lay = (file: string, text: string): void => { mkdirSync(dirname(join(tree, file)), { recursive: true }); writeFileSync(join(tree, file), text); };
  git("init", "-q");
  lay(".gitignore", "*.scratch.mem\n"); lay(FIRST, page(FIRST)); git("add", ".");
  const said: (string | null)[] = []; let standing: CheckoutFloorCut | null = null;
  const ports = checkoutFloorPorts({
    cut: () => cutCheckoutFloor({ repoRoot: tree, casDir: join(tree, ".git/house/cas"), engine: "engine", plugins: "b".repeat(64) }),
    moved: (cut) => { standing = cut; }, stands: () => standing !== null && checkoutFloorStands(tree, standing),
    untracked: () => untrackedCanonPages(tree), waits: (why) => { said.push(why); }, log: () => undefined,
  });
  return { git, lay, ports, said, paths: () => standing?.paths ?? [] };
}

test("a new page says it waits for git, by name, and the words leave once git tracks it", async () => {
  const at = checkout();
  await at.ports.catchUp();
  expect(at.said).toEqual([null]);
  at.lay(NEW, page(NEW));
  await at.ports.wave([NEW]);
  expect(at.said.at(-1)).toContain(`git add ${NEW}`);
  expect(at.paths()).toEqual([FIRST]);
  at.git("add", NEW);
  await at.ports.catchUp();
  expect(at.said.at(-1)).toBeNull();
  expect([...at.paths()].sort()).toEqual([FIRST, NEW]);
});

test("a tracked page that moves still lands, and the page beside it still says it waits", async () => {
  const at = checkout();
  await at.ports.catchUp();
  at.lay(NEW, page(NEW)); at.lay(FIRST, page(FIRST).replace("words", "other words"));
  await at.ports.wave([FIRST, NEW]);
  expect(at.paths()).toEqual([FIRST]);
  expect(at.said.at(-1)).toContain(NEW);
});

test("an ignored page, a plain note and a page outside the floor's bags say nothing", async () => {
  const at = checkout();
  at.lay("bags/lararium/ha.ka.ba/mine.scratch.mem", page(NEW)); at.lay("bags/lararium/ha.ka.ba/note.txt", "a note"); at.lay("elsewhere/page.mem", page(NEW));
  await at.ports.catchUp();
  expect(at.said).toEqual([null]);
});

test("several pages read as one notice, and a list git cannot give says why", async () => {
  expect(untrackedWords(["a.mem", "b.mem", "c.mem"])).toMatch(/a\.mem yet, nor 2 more; `git add`/);
  const said: (string | null)[] = [];
  await checkoutFloorPorts({ cut: () => { throw new Error("unreached"); }, moved: () => undefined, stands: () => true, untracked: () => { throw new Error("git fell"); }, waits: (why) => { said.push(why); }, log: () => undefined }).catchUp();
  expect(said).toEqual([expect.stringContaining("git fell")]);
});

test("a cut that refuses says its own reason, and still names the new page; a reason both share speaks once", async () => {
  const waits = async (untracked: () => readonly string[]): Promise<string | null> => {
    const said: (string | null)[] = [];
    await checkoutFloorPorts({ cut: () => { throw new Error("two carriers wear one title"); }, moved: () => undefined, untracked, waits: (why) => { said.push(why); }, log: () => undefined }).catchUp();
    return said.at(-1)!;
  };
  expect(await waits(() => [NEW])).toBe(`two carriers wear one title; ${untrackedWords([NEW])}`);
  expect(await waits(() => { throw new Error("two carriers wear one title"); })).toBe("two carriers wear one title");
});
