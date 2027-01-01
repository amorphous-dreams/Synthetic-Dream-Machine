/**
 * house-source — WHICH SOURCE A STANDING HOUSE RUNS, so a checkout's new canon waits for the code it calls.
 *
 * A raise moves the checkout first and builds after. The house still standing watches that checkout, and a card that calls a verb
 * its own code lacks would refuse at every door until the raise ends. So the image writes down one digest per package it runs
 * (`node src/house-source.ts <tree>`, before any build step), and the checkout cut asks (`sourceAheadOf`) whether those same
 * packages still read alike in the checkout: alike, its canon goes live at once; moved, the standing floor keeps and the raised
 * house takes canon and code together.
 *
 * Tests, builds and generated files count for nothing. A house with no written digest runs from the tree it reads, so its canon and
 * its code stand together already. Node's own modules alone load here: the image runs this file before anything stands built.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync, watch } from "node:fs";
import { join, relative, resolve, sep } from "node:path";

/** One digest per package folder: `packages/<folder>` -> sha256 hex over its source. */
export type HouseSource = Readonly<Record<string, string>>;

/** The file an image carries beside its `genesis/`. */
export const HOUSE_SOURCE_FILE = "house-source.json";

/** The packages a vessel's process and its doors load; what they depend on joins them. */
const ROOTS = ["@lararium/node", "@lares/cli"];
const HEX64 = /^[0-9a-f]{64}$/;

/** A folder whose files a build reads: the modules, the wikitext the plugins pack, and the packer. */
const holdsSource = (folder: string): boolean => folder === "src" || folder === "plugin-build" || folder.startsWith("tiddlers");

function filesUnder(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const at = join(dir, entry.name);
    if (entry.isDirectory()) return filesUnder(at);
    return entry.isFile() && !entry.name.includes(".generated.") ? [at] : [];
  });
}

/** One package's digest: its `package.json` and every source file, each by its path and bytes. */
function packageSource(dir: string): string {
  const folders = readdirSync(dir).filter((name) => holdsSource(name) && statSync(join(dir, name)).isDirectory()).map((name) => join(dir, name));
  // A build compiles its modules into `tiddlers…/src`, so a built checkout holds files there that the image, digesting before its build, lacks.
  const files = folders.flatMap((folder) => filesUnder(folder)).filter((file) => !/^tiddlers(?:-\w+)*\/src\//.test(relative(dir, file).split(sep).join("/")));
  const lines = [join(dir, "package.json"), ...files].map((file) => `${relative(dir, file).split(sep).join("/")} ${createHash("sha256").update(readFileSync(file)).digest("hex")}`);
  return createHash("sha256").update(lines.sort().join("\n")).digest("hex");
}

/** The digest of every package a vessel runs, read off a source tree. */
export function houseSourceOf(tree: string): HouseSource {
  const cards = new Map<string, { readonly folder: string; readonly needs: readonly string[] }>();
  for (const folder of readdirSync(join(tree, "packages"))) {
    const card = join(tree, "packages", folder, "package.json");
    if (!existsSync(card)) continue;
    const read = JSON.parse(readFileSync(card, "utf8")) as { name?: string; dependencies?: Record<string, string> };
    if (read.name) cards.set(read.name, { folder, needs: Object.keys(read.dependencies ?? {}) });
  }
  const source: Record<string, string> = {}, waiting = [...ROOTS];
  while (waiting.length > 0) {
    const card = cards.get(waiting.pop()!);
    if (!card || Object.hasOwn(source, card.folder)) continue;
    source[card.folder] = packageSource(join(tree, "packages", card.folder));
    waiting.push(...card.needs);
  }
  return source;
}

/** The source this house got built from, or null where nothing wrote it down. A file that names no digests throws. */
export function builtHouseSource(root: string): HouseSource | null {
  const file = join(root, HOUSE_SOURCE_FILE);
  if (!existsSync(file)) return null;
  const read = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
  const entries = Object.entries(read);
  if (entries.length === 0 || entries.some(([, digest]) => typeof digest !== "string" || !HEX64.test(digest))) throw new Error(`[floor] ${file} names no package digests`);
  return read as HouseSource;
}

/** The packages whose source in `tree` reads apart from what the house got built from. */
export function sourceAheadOf(built: HouseSource, tree: string): string[] {
  return Object.keys(built).filter((folder) => {
    const dir = join(tree, "packages", folder);
    return !existsSync(join(dir, "package.json")) || packageSource(dir) !== built[folder];
  });
}

/** The folder git keeps a checkout's index in: `.git` itself, or the one a linked worktree's `.git` file names. */
function gitFolderOf(tree: string): string | null {
  const at = join(tree, ".git");
  if (!existsSync(at)) return null;
  if (statSync(at).isDirectory()) return at;
  const named = /^gitdir: (.+)$/m.exec(readFileSync(at, "utf8"))?.[1];
  return named ? resolve(tree, named.trim()) : null;
}

/** Git at work on a checkout: `moving` while it holds the index, and one word to `settled` each time what it tracks may have moved. */
export interface CheckoutMoves { moving(): boolean; stop(): void }

/** The canon files git tracks in a checkout, or null where git reads no list there. */
function trackedCanon(tree: string): string | null {
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_")));
  try { return execFileSync("git", ["-c", "safe.directory=*", "ls-files", "-z", "--", "bags"], { cwd: tree, env, encoding: "utf8", maxBuffer: 1 << 26, stdio: ["ignore", "pipe", "ignore"] }); } catch { return null; }
}

/**
 * GIT WRITES A CHECKOUT FILE BY FILE, canon before code, and holds `index.lock` the whole while. A cut that reads in between would
 * meet new canon beside old code, so a pass that finds the lock waits, and the lock's own leaving asks the pass again.
 *
 * A `git add` MOVES NO FILE, yet it makes a page canon: the list git tracks under `bags/` changed, and that asks a pass too. A look
 * alone (`git status`) writes the index again with the same list, so it asks nothing.
 */
export function checkoutMoves(tree: string, settled: () => void): CheckoutMoves {
  const git = gitFolderOf(tree);
  if (git === null) return { moving: () => false, stop: () => undefined };
  const lock = join(git, "index.lock");
  let held = false, tracked = trackedCanon(tree);
  const seat = watch(git, (_event, name) => {
    if ((name !== null && name !== "index.lock" && name !== "index") || existsSync(lock)) return;
    const now = trackedCanon(tree), moved = now !== null && now !== tracked;
    if (now !== null) tracked = now;
    if (!held && !moved) return;
    held = false;
    settled();
  });
  seat.on("error", () => undefined);
  return { moving: () => { if (existsSync(lock)) held = true; return held && existsSync(lock); }, stop: () => seat.close() };
}

if (import.meta.main) process.stdout.write(`${JSON.stringify(houseSourceOf(process.argv[2] ?? process.cwd()), null, 2)}\n`);
