/**
 * an-added-page-asks-a-pass — SOMEBODY WRITES A CANON PAGE AND RUNS `git add`. No file moved, yet the page just became canon.
 *
 *   A1 RED: the add asks a pass, though no pass ever met git's lock
 *   A2 a `git status` that writes the index again, and an add outside `bags/`, ask nothing; CONTROL: the next canon page asks
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test } from "vitest";
import { checkoutMoves, type CheckoutMoves } from "../src/house-source.js";

let tree = "", watching: CheckoutMoves | null = null;
afterEach(() => { watching?.stop(); rmSync(tree, { recursive: true, force: true }); });
const git = (...args: string[]): void => { execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", ...args], { cwd: tree, stdio: "ignore", env: { PATH: process.env["PATH"] } }); };

/** A checkout with one canon page, watched; `asked()` answers the next ask, and `count` how many came. */
function checkout() {
  tree = mkdtempSync(join(tmpdir(), "added-page-"));
  mkdirSync(join(tree, "bags")); mkdirSync(join(tree, "notes"));
  git("init", "-q"); writeFileSync(join(tree, "bags", "one.mem"), "one"); git("add", "."); git("commit", "-qm", "one");
  const heard: Array<() => void> = [];
  const at = { count: 0, asked: () => new Promise<void>((resolve) => { heard.push(resolve); }) };
  watching = checkoutMoves(tree, () => { at.count++; for (const hear of heard.splice(0)) hear(); });
  return at;
}

test("A1 RED: a quick `git add` of a new page asks a pass", async () => {
  const at = checkout(), asked = at.asked();
  writeFileSync(join(tree, "bags", "two.mem"), "two");
  git("add", "bags/two.mem");
  await asked;
  expect(at.count).toBe(1);
});

test("A2 a look and an add outside canon ask nothing; CONTROL: the next page asks, and its ask comes as the first", async () => {
  const at = checkout(), asked = at.asked(), index = join(tree, ".git", "index");
  utimesSync(join(tree, "bags", "one.mem"), 1, 1);
  const before = statSync(index, { bigint: true }).mtimeNs;
  git("status");
  expect(statSync(index, { bigint: true }).mtimeNs, "CONTROL: the look wrote the index").not.toBe(before);
  writeFileSync(join(tree, "notes", "plain.txt"), "plain"); git("add", "notes/plain.txt");
  writeFileSync(join(tree, "bags", "two.mem"), "two"); git("add", "bags/two.mem");
  await asked;
  expect(at.count).toBe(1);
});
