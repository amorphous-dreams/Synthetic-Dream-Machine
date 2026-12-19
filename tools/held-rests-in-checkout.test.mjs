// held-rests-in-checkout — the migration that re-expresses each floor, founding and staging hold cut before
// lar:///iris.canon-floor.rests-in-checkout-git, so every body develop's history carries rests in the checkout's git and only the
// library-only bodies stay copied. It must be able to fail, so this test stands a scratch house whose old holds copied WHOLE:
//
//   H1  `--dry` reads only: every ref keeps its commit, every copy keeps its object, and the reading names per ref the bodies
//       that rest in the checkout, the ones that stay copied and the bytes the release frees.
//   H2  the write re-cuts each ref over its library-only bodies, naming each `rests-in <commit>` and keeping its stager lines;
//       the cure's own reader (`heldBlobReader` with the checkout) reads every body back, hashed to its cid; the released copies
//       leave the realm's git; a body only a bench commit carries, or a body the checkout holds under other bytes, stays copied.
//   H3  a second run finds nothing to move (idempotent by content).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { heldBlobReader, heldEntries, heldRestsIn, heldStagers, holdInGit } from "../packages/lararium-node/dist/src/held-git.js";
import { listGitRefs } from "../packages/lararium-node/dist/src/git-tree-reader.js";

const repo = fileURLToPath(new URL("../", import.meta.url));
const tool = join(repo, "tools/held-rests-in-checkout.mjs");

const cid = (bytes) => createHash("sha256").update(bytes).digest("hex");
const body = (text) => { const bytes = new Uint8Array(Buffer.from(text, "utf8")); return { cid: cid(bytes), bytes }; };
const sh = (cwd, args, env = {}) => {
  const r = spawnSync("git", args, { cwd, encoding: "utf8", env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1",
    GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t.invalid", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t.invalid", ...env } });
  assert.equal(r.status, 0, `git ${args.join(" ")}: ${r.stderr}`);
  return r.stdout.trim();
};
const exists = (cwd, oid) => spawnSync("git", ["cat-file", "-e", oid], { cwd }).status === 0;

/** A checkout whose develop carried `history` then baked it out for `tip`; a bench branch carries `bench`; `forged` rides under a lying name. */
function standCheckout(root, { history, tip, bench, forged }) {
  const co = join(root, "checkout");
  mkdirSync(join(co, "genesis", "cas"), { recursive: true });
  sh(co, ["init", "-q", "-b", "develop"]);
  const put = (b) => writeFileSync(join(co, "genesis", "cas", b.cid), b.bytes);
  for (const b of history) put(b);
  sh(co, ["add", "-A"]); sh(co, ["commit", "-q", "-m", "carry history"]);
  const old = sh(co, ["rev-parse", "HEAD"]);
  for (const b of history) rmSync(join(co, "genesis", "cas", b.cid));
  for (const b of tip) put(b);
  writeFileSync(join(co, "genesis", "cas", forged.cid), "other bytes under the forged name");
  sh(co, ["add", "-A"]); sh(co, ["commit", "-q", "-m", "bake prunes history"]);
  const head = sh(co, ["rev-parse", "HEAD"]);
  sh(co, ["checkout", "-q", "-b", "bench/x"]);
  put(bench);
  sh(co, ["add", "-A"]); sh(co, ["commit", "-q", "-m", "bench only"]);
  sh(co, ["checkout", "-q", "develop"]);
  return { co, old, head };
}

function run(args, env = {}) {
  return spawnSync(process.execPath, [tool, ...args], { cwd: repo, encoding: "utf8", env: { ...process.env, ...env } });
}

test("old holds re-express: develop's bodies rest in the checkout, the rest stays copied, the copies release", () => {
  const root = mkdtempSync(join(tmpdir(), "held-rests-"));
  try {
    const history = [body("engine v1"), body("plugin v1")];
    const tip = [body("engine v2"), body("index v2")];
    const bench = body("bench-only member");
    const libraryOnly = body("a peer's floor member");
    const forged = body("the real bytes of the forged name");
    const { co, old, head } = standCheckout(root, { history, tip, bench, forged });
    const realm = join(root, "realms", "library");
    mkdirSync(realm, { recursive: true });
    // THE COPYING HOLDS: each carries its whole closure copied into the library realm.
    const floor = "refs/held/floor/" + "a".repeat(64), founding = "refs/held/founding/" + "b".repeat(64), staging = "refs/held/staging/" + "c".repeat(64);
    holdInGit(realm, floor, [...history, ...tip, bench, libraryOnly, forged]);
    holdInGit(realm, founding, [history[0], tip[0]]);
    holdInGit(realm, staging, [tip[1], libraryOnly], new Map(), ["pid 1 start 2 boot b ns 3"]);
    const before = listGitRefs(realm, "refs/held");
    const copies = new Map([...heldEntries(realm, floor), ...heldEntries(realm, founding), ...heldEntries(realm, staging)]);

    // H1 — the dry run reads only, and names what it would move.
    const dry = run(["--dry", `realm=${realm}`, `checkout=${co}`]);
    assert.equal(dry.status, 0, dry.stderr + dry.stdout);
    assert.deepEqual(listGitRefs(realm, "refs/held"), before, "a dry run moves no ref");
    for (const oid of copies.values()) assert.ok(exists(realm, oid), "a dry run releases no object");
    assert.match(dry.stdout, new RegExp(`${floor} .*rests-in=4 .*stays-copied=3 `));
    assert.match(dry.stdout, new RegExp(`${founding} .*rests-in=2 .*stays-copied=0 `));
    assert.match(dry.stdout, new RegExp(`${staging} .*rests-in=1 .*stays-copied=1 `));
    assert.match(dry.stdout, /TOTAL refs=3 .*rests-in=4 .*stays-copied=3 .*released=4 /);

    // H2 — the write.
    const wet = run([`realm=${realm}`, `checkout=${co}`]);
    assert.equal(wet.status, 0, wet.stderr + wet.stdout);
    const copiedNow = (ref) => [...heldEntries(realm, ref).keys()].sort();
    assert.deepEqual(copiedNow(floor), [bench.cid, libraryOnly.cid, forged.cid].sort(), "a bench-only, a library-only and a forged body stay copied");
    assert.deepEqual(copiedNow(founding), []);
    assert.deepEqual(copiedNow(staging), [libraryOnly.cid]);
    assert.deepEqual(heldRestsIn(realm, floor), [old, head].sort());
    assert.deepEqual(heldRestsIn(realm, founding), [old, head].sort());
    assert.deepEqual(heldRestsIn(realm, staging), [head]);
    assert.deepEqual(heldStagers(realm, staging), ["pid 1 start 2 boot b ns 3"], "a re-cut keeps the stagers its commit named");
    const read = heldBlobReader(realm, co);
    for (const b of [...history, ...tip, bench, libraryOnly, forged]) {
      const got = read(b.cid);
      assert.ok(got !== null && cid(got) === b.cid, `the cure's reader reads ${b.cid} back`);
    }
    for (const b of [...history, ...tip]) assert.ok(!exists(realm, copies.get(b.cid)), "a rested body's copy leaves the realm's git");
    for (const b of [bench, libraryOnly, forged]) assert.ok(exists(realm, copies.get(b.cid)), "a copied body stays");

    // H3 — idempotent by content.
    const again = run(["--dry", `realm=${realm}`, `checkout=${co}`]);
    assert.equal(again.status, 0, again.stderr);
    assert.match(again.stdout, /TOTAL refs=3 .*rests-in=0 .*released=0 /);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
