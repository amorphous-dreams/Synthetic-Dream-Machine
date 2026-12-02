import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { provisionBench } from "./forge-launch.mjs";
import { subBranch, parseSubBranch, convergeDecision, cutSubBench, convergeSubBench, convergeAll } from "./forge-subbench.mjs";

test("sub-branch names invert and refuse what git cannot hold beside the Spirit's branch", () => {
  assert.equal(subBranch("spirit/forge-boot", 2), "spirit/forge-boot.2");
  assert.deepEqual(parseSubBranch("spirit/forge-boot.2"), { parent: "spirit/forge-boot", k: 2 });
  assert.equal(parseSubBranch("spirit/forge-boot"), null);
  assert.throws(() => subBranch("spirit/a/b", 1));
  assert.throws(() => subBranch("spirit/a", 0));
});

test("the mini-wave decision keeps dirty benches and converges contained or fresh work", () => {
  assert.deepEqual(convergeDecision({ subDirty: true, parentDirty: false, subContained: true })[0], "refused");
  assert.deepEqual(convergeDecision({ subDirty: false, parentDirty: true, subContained: true })[0], "converged");
  assert.deepEqual(convergeDecision({ subDirty: false, parentDirty: true, subContained: false })[0], "refused");
  assert.deepEqual(convergeDecision({ subDirty: false, parentDirty: false, subContained: false })[0], "merge");
});

test("a sub-bench cuts from the Spirit's branch and converges into it, conflicts abort cleanly", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "forge-sub-test-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const remote = join(root, "remote.git"), source = join(root, "source"), checkout = join(root, "checkout");
  const git = (...args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  git("init", "--bare", remote);
  git("init", "-b", "develop", source);
  git("-C", source, "config", "user.email", "t@example.invalid"); git("-C", source, "config", "user.name", "t");
  await writeFile(join(source, "file"), "base\n");
  git("-C", source, "add", "file"); git("-C", source, "commit", "-m", "base");
  git("-C", source, "remote", "add", "origin", remote); git("-C", source, "push", "origin", "develop");
  git("clone", "--no-checkout", remote, checkout);
  const benches = join(root, "benches"); await mkdir(benches);
  const opts = { checkout, repos: join(root, "repos"), benches, provision: async () => {} };
  const commit = async (dir, name, text) => {
    git("-C", dir, "config", "user.email", "t@example.invalid"); git("-C", dir, "config", "user.name", "t");
    await writeFile(join(dir, name), text); git("-C", dir, "add", name); git("-C", dir, "commit", "-m", `${name} ${text}`);
  };
  const parent = await provisionBench("spirit/p", opts);
  await assert.rejects(cutSubBench("spirit/nobody", 1, opts), /sub-bench-parent-absent/);
  const one = await cutSubBench("spirit/p", 1, opts), two = await cutSubBench("spirit/p", 2, opts);
  await commit(parent, "parent", "x\n");
  await commit(one, "one", "1\n");
  await commit(two, "file", "two\n");
  assert.equal(git("-C", one, "rev-parse", "--abbrev-ref", "HEAD"), "spirit/p.1");
  await writeFile(join(one, "dirty"), "x");
  assert.equal((await convergeSubBench("spirit/p", 1, opts)).decision, "refused");
  await rm(join(one, "dirty"));
  assert.equal((await convergeSubBench("spirit/p", 1, opts)).decision, "converged");
  assert.equal(git("-C", parent, "show", "HEAD:one"), "1");
  assert.equal(git("-C", parent, "branch", "--list", "spirit/p.1"), "");
  await commit(parent, "file", "other\n");
  const all = await convergeAll("spirit/p", opts);
  assert.equal(all.ok, false);
  assert.equal(all.results[0].decision, "conflict");
  assert.equal(git("-C", parent, "status", "--porcelain"), "");
  assert.notEqual(git("-C", parent, "branch", "--list", "spirit/p.2"), "");
});
