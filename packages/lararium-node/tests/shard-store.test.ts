/**
 * shard-store — a forge shard's text reads from the checkout's git at the commit its manifest names, and nowhere else.
 */
import { afterEach, beforeEach, expect, test } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { niUriSha256FromHex, sha256HexBytesSync } from "@lararium/mesh/crypto";
import { shardBlobReader } from "../src/shard-store.js";

let root: string, checkout: string;
const lay = (path: string, text: string): void => { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, text); };
const git = (...args: string[]): string => execFileSync("git", ["-C", checkout, "-c", "user.name=t", "-c", "user.email=t@t", ...args], { encoding: "utf8" }).trim();
const cidOf = (text: string): string => sha256HexBytesSync(Buffer.from(text));
/** The manifest as the forge wiki projects it: `head`, then one `<path> <ni address> <size>` line per file. */
const pin = (head: string, text: string): void => lay(join(root, "realms/forge/wikis/forge/ha.ka.ba/forge/sdm/manifest.tid"),
  `head: ${head}\ntags: forge manifest\n\ntools/a.mjs ${niUriSha256FromHex(cidOf(text))} ${text.length}\n`);

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "shard-store-")); checkout = join(root, "checkout");
  lay(join(root, "config/realm-labels/forge.json"), JSON.stringify({ schema: "lar-realm-label", petName: "forge", realms: [{ slug: "forge", id: null }], bags: ["forge"] }));
  lay(join(checkout, "tools/a.mjs"), "one\n");
  git("init", "-q"); git("add", "."); git("commit", "-qm", "one", "--no-gpg-sign");
});
afterEach(() => { rmSync(root, { recursive: true, force: true }); });

test("a shard reads at the manifest's commit, never from the working tree; a cid the manifest left, or bytes that hash otherwise, answer null", () => {
  const read = shardBlobReader(join(root, "realms"), checkout), first = git("rev-parse", "HEAD");
  expect(read(cidOf("one\n"))).toBeNull();                               // no manifest stands yet
  pin(first, "one\n");
  lay(join(checkout, "tools/a.mjs"), "two\n");
  expect(Buffer.from(read(cidOf("one\n"))!).toString()).toBe("one\n");   // the file on disk already moved on
  pin(first, "two\n");
  expect(read(cidOf("two\n"))).toBeNull();                               // the line names bytes this commit does not hold
  git("commit", "-qam", "two", "--no-gpg-sign"); pin(git("rev-parse", "HEAD"), "two\n");
  expect(Buffer.from(read(cidOf("two\n"))!).toString()).toBe("two\n");
  expect(read(cidOf("one\n"))).toBeNull();                               // the standing manifest names it nowhere
  pin("f".repeat(40), "two\n");
  expect(read(cidOf("two\n"))).toBeNull();                               // the checkout holds no such commit
});
