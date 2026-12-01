import { afterEach, beforeEach, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { tendMirrors } from "../src/commands/library-tend.js";

let dir: string;
const git = (cwd: string, ...args: string[]) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), "library-tend-")); });
afterEach(() => rmSync(dir, { recursive: true, force: true }));

it("keeps the pinned full tree, then fast-forwards and refuses local edits", () => {
  const source = join(dir, "source"), home = join(dir, "home");
  mkdirSync(source);
  git(source, "init", "-q", "-b", "main");
  git(source, "config", "user.email", "reader@example.test");
  git(source, "config", "user.name", "Reader");
  mkdirSync(join(source, "nested"));
  writeFileSync(join(source, "nested", "one"), "birth\n");
  git(source, "add", "."); git(source, "commit", "-qm", "birth");
  const pin = git(source, "rev-parse", "HEAD");
  writeFileSync(join(source, "nested", "two"), "later\n");
  git(source, "add", "."); git(source, "commit", "-qm", "later");
  const entry = { name: "reader", url: pathToFileURL(source).href, branch: "main", pin };
  expect(tendMirrors(home, [entry], false)[0]?.state).toBe("would-write");
  expect(tendMirrors(home, [entry], true)[0]?.state).toBe("wrote");
  const clone = join(home, "reader");
  expect(git(clone, "rev-parse", "HEAD")).toBe(pin);
  expect(git(clone, "rev-parse", "--is-shallow-repository")).toBe("true");
  expect(readFileSync(join(clone, "nested", "one"), "utf8")).toBe("birth\n");
  expect(tendMirrors(home, [entry], true)[0]?.state).toBe("wrote");
  expect(readFileSync(join(clone, "nested", "two"), "utf8")).toBe("later\n");
  writeFileSync(join(clone, "nested", "one"), "local\n");
  expect(tendMirrors(home, [entry], true)[0]?.state).toBe("unreachable");
  expect(readFileSync(join(clone, "nested", "one"), "utf8")).toBe("local\n");
});
