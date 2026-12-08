import { test } from "node:test";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { run } from "./summon-launch.mjs";
import { deepStrictEqual, equal, ok } from "node:assert";
import { answer, handler, witnessBody, bodyLine, bodyEvidence } from "./forge-launch.mjs";

test("the forge answers its own health probe without launching", () => {
  let status, body;
  handler({ method: "GET", url: "/health" }, { writeHead: (s) => { status = s; }, end: (s) => { body = JSON.parse(s); } });
  equal(status, 200);
  deepStrictEqual(body, { ok: true });
});
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

const quiet = async (receipt) => receipt;
const ask = { cap: "claude-cli", prompt: "wake line", cwd: "/forge/benches/a", model: "model", allowedTools: "Bash", log: null };
test("forge forwards a summon through the seeded cap", async () => {
  const seed = readFileSync(new URL("../bags/lares/ha.ka.ba/lares/api/noosphere-boot.mem", import.meta.url), "utf8");
  const prompt = `wake as test#1: lares spirit om test shrine=lar:///ha.ka.ba/shrine/spirit/test@${"a".repeat(64)} instance=1`;
  const receipt = await answer({ ...ask, prompt }, async (args, deps) => run([...args, "--dry-run"], deps), async () => ({ ok: true }));
  const i = receipt.argv.indexOf("--append-system-prompt");
  equal(createHash("sha256").update(receipt.argv[i + 1]).digest("hex"), createHash("sha256").update(seed).digest("hex"));
});
test("the slim forge image carries the boot seed the summon reads, at the path the launch tool resolves", () => {
  const dockerfile = readFileSync(new URL("../Dockerfile.forge", import.meta.url), "utf8");
  const seat = "bags/lares/ha.ka.ba/lares/api/noosphere-boot.mem";
  const copies = dockerfile.split("\n").filter((line) => /^COPY\b/.test(line) && !line.includes("--from="));
  ok(copies.some((line) => line.includes(`${seat} `) && line.trimEnd().endsWith(`/app/${seat}`)), "Dockerfile.forge copies the seed to /app/" + seat);
});
test("the forge carries every launch field as an argument, and returns the cap receipt", async () => {
  const result = await answer(ask, async (args, deps) => {
    deepStrictEqual(args, ["--cap", "claude-cli", "--prompt", "wake line", "--cwd", "/forge/benches/a", "--model", "model", "--allowed-tools", "Bash"]);
    deps.out(JSON.stringify({ ok: true, pid: 42 }));
  }, async () => ({ ok: true }), undefined, quiet);
  deepStrictEqual(result, { ok: true, pid: 42 });
});
test("malformed asks start nothing; a missing receipt keeps the outcome unknown", async () => {
  let called = false;
  const launch = async () => { called = true; };
  equal((await answer({}, launch, async () => ({ ok: true }))).code, "launch-ask-malformed");
  equal(called, false);
  equal((await answer(ask, launch, async () => ({ ok: true }))).code, "launch-cap-failed");
});

test("readiness names the first broken relation and stops before launch", async () => {
  const { readiness } = await import("./forge-launch.mjs");
  for (const broken of ["trust", "ground", "door", "launch caps"]) {
    const seen = [];
    const checks = Object.fromEntries(["trust", "ground", "door", "launch caps"].map(name => [name, async () => { seen.push(name); return name !== broken; }]));
    const result = await readiness(checks);
    equal(result.code, "forge-relation-broken");
    equal(result.relation, broken);
    equal(typeof result.cure, "string");
    deepStrictEqual(seen, ["trust", "ground", "door", "launch caps"].slice(0, seen.length));
    let launched = false;
    equal((await answer(ask, async () => { launched = true; }, async () => result)).relation, broken);
    equal(launched, false);
  }
});

test("readiness permits a launch only after all four relations answer", async () => {
  const { readiness } = await import("./forge-launch.mjs");
  const checks = Object.fromEntries(["trust", "ground", "door", "launch caps"].map(name => [name, async () => true]));
  deepStrictEqual(await readiness(checks), { ok: true });
});

test("a failed house read can identify the socket as the broken relation", async () => {
  const { readiness } = await import("./forge-launch.mjs");
  const calls = [];
  const result = await readiness({ trust: async () => true, ground: async () => "door", door: async () => { calls.push("door"); return true; }, "launch caps": async () => true });
  equal(result.relation, "door");
  equal(calls.length, 0);
});

test("a thrown probe refuses instead of launching", async () => {
  const { readiness } = await import("./forge-launch.mjs");
  const result = await readiness({ trust: async () => { throw new Error("offline"); } });
  equal(result.relation, "trust");
  equal(result.code, "forge-relation-broken");
});

test("branch benches stay under their root and reject traversal or invalid refs", async () => {
  const { benchPrefix } = await import("./forge-launch.mjs");
  const { throws, notEqual, match } = await import("node:assert/strict");
  match(benchPrefix("spirit/alpha", "/forge/benches"), /^\/forge\/benches\/bench-[0-9a-f]{16}-$/);
  notEqual(benchPrefix("spirit/a-b"), benchPrefix("spirit/a/b"));
  for (const branch of ["develop", "spirit/../escape", "spirit/a//b", "spirit/a.lock", "spirit/-x"]) throws(() => benchPrefix(branch));
});

test("a branch provisions before launch and uses the resulting cwd; refusal starts nothing", async () => {
  const provision = async (branch) => { equal(branch, "spirit/a"); return "/forge/benches/bench-a"; };
  const result = await answer({ ...ask, branch: "spirit/a" }, async (args, deps) => {
    equal(args[args.indexOf("--cwd") + 1], "/forge/benches/bench-a");
    deps.out(JSON.stringify({ ok: true, pid: 42 }));
  }, async () => ({ ok: true }), provision, quiet);
  equal(result.ok, true);
  let called = false;
  const refused = await answer({ ...ask, branch: "spirit/a" }, async () => { called = true; }, async () => ({ ok: true }), async () => { throw new Error("no bench"); });
  equal(refused.code, "launch-bench-refused");
  equal(called, false);
});

test("library mirror cuts exclusive linked benches and fetches without moving held branches", async (t) => {
  const { provisionBench, refreshMirror } = await import("./forge-launch.mjs");
  const { rejects, match, notEqual } = await import("node:assert/strict");
  const root = await mkdtemp(join(tmpdir(), "forge-mirror-test-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const remote = join(root, "remote.git"), source = join(root, "source"), checkout = join(root, "checkout");
  const git = (...args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  git("init", "--bare", remote);
  git("init", "-b", "develop", source);
  git("-C", source, "config", "user.email", "test@example.invalid");
  git("-C", source, "config", "user.name", "test");
  await writeFile(join(source, "file"), "first\n");
  git("-C", source, "add", "file"); git("-C", source, "commit", "-m", "first");
  git("-C", source, "remote", "add", "origin", remote); git("-C", source, "push", "origin", "develop");
  git("clone", "--no-checkout", remote, checkout);
  const benches = join(root, "benches"), repos = join(root, "library", "repos");
  await mkdir(benches);
  const opts = { checkout, repos, benches, provision: async () => {} };
  const bench = await provisionBench("spirit/a", opts);
  const mirror = await refreshMirror(opts);
  equal(git("-C", bench, "rev-parse", "--git-common-dir"), mirror);
  equal(git("-C", mirror, "rev-parse", "--is-bare-repository"), "true");
  const before = git("-C", bench, "rev-parse", "HEAD");
  await mkdir(join(bench, ".lares")); await writeFile(join(bench, ".lares", "seat"), "live");
  await rejects(provisionBench("spirit/a", opts), (error) => { match(error.message, /bench-branch-held/); match(error.message, new RegExp(bench)); match(error.message, /Cure:/); return true; });
  await writeFile(join(source, "file"), "second\n");
  git("-C", source, "commit", "-am", "second"); git("-C", source, "push", "origin", "develop");
  await refreshMirror(opts);
  equal(git("-C", bench, "rev-parse", "HEAD"), before);
  notEqual(git("-C", mirror, "rev-parse", "refs/remotes/origin/develop"), before);
  const other = await provisionBench("spirit/b", opts);
  equal(git("-C", other, "rev-parse", "HEAD"), git("-C", source, "rev-parse", "HEAD"));
  await rejects(provisionBench("spirit/fail", { ...opts, provision: async () => { throw new Error("provision failed"); } }), /provision failed/);
  const recovered = await provisionBench("spirit/fail", opts);
  match(recovered, /bench-/);
});

test("a built branch bench without a seat is adopted, while a seated bench stays exclusive", async (t) => {
  const { provisionBench } = await import("./forge-launch.mjs");
  const { rejects } = await import("node:assert/strict");
  const root = await mkdtemp(join(tmpdir(), "forge-adopt-test-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const remote = join(root, "remote.git"), source = join(root, "source"), checkout = join(root, "checkout");
  const git = (...args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  git("init", "--bare", remote); git("init", "-b", "develop", source);
  git("-C", source, "config", "user.email", "test@example.invalid"); git("-C", source, "config", "user.name", "test");
  await writeFile(join(source, "file"), "first\n"); git("-C", source, "add", "file"); git("-C", source, "commit", "-m", "first");
  git("-C", source, "remote", "add", "origin", remote); git("-C", source, "push", "origin", "develop"); git("clone", "--no-checkout", remote, checkout);
  const benches = join(root, "benches"); await mkdir(benches);
  const opts = { checkout, repos: join(root, "repos"), benches, provision: async (bench) => {
    await mkdir(join(bench, "node_modules")); await writeFile(join(bench, "node_modules", ".modules.yaml"), "x"); await mkdir(join(bench, "dist"));
  } };
  const first = await provisionBench("spirit/adopt", opts);
  equal(await provisionBench("spirit/adopt", opts), first);
  await mkdir(join(first, ".lares")); await writeFile(join(first, ".lares", "seat"), "live");
  await rejects(provisionBench("spirit/adopt", opts), /bench-branch-held/);
});

test("a resumed bench carries the origin's pushed head where the mirror's own branch stands behind it; a diverged branch keeps its own", async (t) => {
  const { provisionBench } = await import("./forge-launch.mjs");
  const root = await mkdtemp(join(tmpdir(), "forge-resume-test-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const remote = join(root, "remote.git"), source = join(root, "source"), checkout = join(root, "checkout");
  const git = (...args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  git("init", "--bare", remote);
  git("init", "-b", "develop", source);
  git("-C", source, "config", "user.email", "test@example.invalid");
  git("-C", source, "config", "user.name", "test");
  await writeFile(join(source, "file"), "first\n");
  git("-C", source, "add", "file"); git("-C", source, "commit", "-m", "first");
  git("-C", source, "remote", "add", "origin", remote); git("-C", source, "push", "origin", "develop");
  git("clone", "--no-checkout", remote, checkout);
  const benches = join(root, "benches");
  await mkdir(benches);
  const opts = { checkout, repos: join(root, "repos"), benches, provision: async () => {} };
  // A refused cut leaves the mirror's spirit/a at develop; a cure then lands on the origin's spirit/a.
  await provisionBench("spirit/a", { ...opts, provision: async () => { throw new Error("refused"); } }).catch(() => {});
  git("-C", source, "checkout", "-b", "spirit/a");
  await writeFile(join(source, "file"), "cure\n");
  git("-C", source, "commit", "-am", "cure"); git("-C", source, "push", "origin", "spirit/a");
  const bench = await provisionBench("spirit/a", opts);
  equal(git("-C", bench, "rev-parse", "HEAD"), git("-C", source, "rev-parse", "HEAD"));
  // A bench's own unpushed work diverges from the origin: the mirror's branch stays as it stood.
  await writeFile(join(bench, "file"), "local\n");
  git("-C", bench, "-c", "user.email=t@e.invalid", "-c", "user.name=t", "commit", "-qam", "local");
  const local = git("-C", bench, "rev-parse", "HEAD");
  git("-C", bench, "checkout", "-q", "--detach");
  await writeFile(join(source, "file"), "other\n");
  git("-C", source, "commit", "-am", "other"); git("-C", source, "push", "origin", "spirit/a");
  git("-C", bench, "worktree", "remove", "--force", bench);
  const again = await provisionBench("spirit/a", opts);
  equal(git("-C", again, "rev-parse", "HEAD"), local);
});

test("a summoned bench holds while its body lives or its summons stands open, reaps after, and its pet's next bench takes the new trunk", async (t) => {
  const { provisionBench, claimHeld } = await import("./forge-launch.mjs");
  const { reap } = await import("./forge-reap.mjs");
  const { rejects } = await import("node:assert/strict");
  const { spawn } = await import("node:child_process");
  const { existsSync } = await import("node:fs");
  const root = await mkdtemp(join(tmpdir(), "forge-cycle-test-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const remote = join(root, "remote.git"), source = join(root, "source"), checkout = join(root, "checkout");
  const git = (...args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  git("init", "--bare", remote); git("init", "-b", "develop", source);
  git("-C", source, "config", "user.email", "test@example.invalid"); git("-C", source, "config", "user.name", "test");
  await writeFile(join(source, ".gitignore"), "/.lares/\n"); git("-C", source, "add", ".gitignore"); git("-C", source, "commit", "-m", "first");
  git("-C", source, "remote", "add", "origin", remote); git("-C", source, "push", "origin", "develop"); git("clone", "--no-checkout", remote, checkout);
  const benches = join(root, "benches"), repos = join(root, "repos"); await mkdir(benches);
  const opts = { checkout, repos, benches, provision: async () => {} };
  const body = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { stdio: "ignore" });
  t.after(() => body.kill());
  const prompt = `wake as throwaway#1: lares spirit om throwaway shrine=lar:///ha.ka.ba/shrine/spirit/throwaway@${"a".repeat(64)} instance=1`;
  const out = await answer({ ...ask, prompt, branch: "spirit/throwaway" }, async (_args, deps) => { deps.out(JSON.stringify({ ok: true, pid: body.pid })); }, async () => ({ ok: true }), (b) => provisionBench(b, opts), async (r) => r);
  const bench = out.bench;
  equal(git("-C", bench, "branch", "--show-current"), "spirit/throwaway");
  await rejects(provisionBench("spirit/throwaway", opts), /a body still works there/);
  const mirror = git("-C", bench, "rev-parse", "--git-common-dir");
  const sweep = (edges) => reap({ cwd: root, sources: [{ repo: mirror, roots: [benches] }], edges: () => edges, held: claimHeld, out: () => {} });
  await sweep([]);
  equal(existsSync(bench), true);
  const exited = new Promise((resolve) => body.once("exit", resolve)); body.kill(); await exited;
  await sweep([{ dir: bench }]);
  equal(existsSync(bench), true);
  await sweep([{ dir: bench, handback: "lar:///done" }]);
  equal(existsSync(bench), false);
  await writeFile(join(source, "file"), "second\n"); git("-C", source, "add", "file"); git("-C", source, "commit", "-m", "second"); git("-C", source, "push", "origin", "develop");
  equal(git("-C", await provisionBench("spirit/throwaway", opts), "rev-parse", "HEAD"), git("-C", source, "rev-parse", "HEAD"));
});

test("the mirror fetches when a watched head moved and rests when none moved", async (t) => {
  const { mirrorNeedsFetch, refreshMirror } = await import("./forge-launch.mjs");
  const { stat } = await import("node:fs/promises");
  equal(mirrorNeedsFetch({ develop: "a" }, { develop: "a" }), false);
  equal(mirrorNeedsFetch({ develop: "b" }, { develop: "a" }), true);
  equal(mirrorNeedsFetch({ develop: "a", "spirit/x": "c" }, { develop: "a" }), true);
  const root = await mkdtemp(join(tmpdir(), "forge-fetch-test-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const remote = join(root, "remote.git"), source = join(root, "source"), checkout = join(root, "checkout");
  const git = (...args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  git("init", "--bare", remote);
  git("init", "-b", "develop", source);
  git("-C", source, "config", "user.email", "test@example.invalid");
  git("-C", source, "config", "user.name", "test");
  await writeFile(join(source, "file"), "first\n");
  git("-C", source, "add", "file"); git("-C", source, "commit", "-m", "first");
  git("-C", source, "remote", "add", "origin", remote); git("-C", source, "push", "origin", "develop");
  git("clone", "--no-checkout", remote, checkout);
  const opts = { checkout, repos: join(root, "repos") };
  const mirror = await refreshMirror(opts);
  const stamp = async () => (await stat(join(mirror, "FETCH_HEAD"))).mtimeMs;
  const first = await stamp();
  await new Promise((done) => setTimeout(done, 20));
  await refreshMirror(opts);
  equal(await stamp(), first);
  await writeFile(join(source, "file"), "second\n");
  git("-C", source, "commit", "-am", "second"); git("-C", source, "push", "origin", "develop");
  await refreshMirror(opts);
  equal(git("-C", mirror, "rev-parse", "refs/remotes/origin/develop"), git("-C", source, "rev-parse", "HEAD"));
});

test("the forge cuts a bench for a branch and answers its path; a refusal names the cause and a missing branch is malformed", async () => {
  const { benchAnswer } = await import("./forge-launch.mjs");
  const cut = [];
  deepStrictEqual(await benchAnswer({ branch: "spirit/ferry" }, async () => ({ ok: true }), async (b) => { cut.push(b); return "/forge/benches/bench-1"; }), { ok: true, bench: "/forge/benches/bench-1" });
  deepStrictEqual(cut, ["spirit/ferry"]);
  const refused = await benchAnswer({ branch: "spirit/ferry" }, async () => ({ ok: true }), async () => { throw new Error("bench-branch-held: spirit/ferry"); });
  equal(refused.code, "launch-bench-refused");
  equal((await benchAnswer({}, async () => ({ ok: true }), async () => "x")).code, "launch-ask-malformed");
  equal((await benchAnswer({ branch: "spirit/ferry" }, async () => ({ ok: false, code: "forge-relation-broken" }), async () => "x")).code, "forge-relation-broken");
});

test("provisioning runs through the image's lares and offline store, never the unbuilt bench's own", async () => {
  const { provisionInvocation, imageLares } = await import("./forge-launch.mjs");
  const none = () => false, some = () => true;
  equal(imageLares({}, "/app/tools", some), "/app/packages/lares-cli/bin/lares.mjs");
  equal(imageLares({}, "/app/tools", none), "/usr/local/bin/lares");
  equal(imageLares({ LARES_BIN: "/x/lares" }, "/app/tools", none), "/x/lares");
  const { args, env } = provisionInvocation("/forge/benches/bench-1", "spirit/a/b", { env: {}, here: "/app/tools", exists: some });
  equal(env.LARES_BIN, "/app/packages/lares-cli/bin/lares.mjs");
  equal(env.pnpm_config_store_dir, "/forge/benches/.pnpm-store");
  equal(env.pnpm_config_cache_dir, "/opt/forge-pnpm-cache");
  equal(env.LARES_BUILD_CACHE, "/forge/benches/.build-cache");
  equal(provisionInvocation("/forge/benches/bench-1", "spirit/a/b", { env: { LARES_BUILD_CACHE: "/x/cache" }, here: "/app/tools", exists: some }).env.LARES_BUILD_CACHE, "/x/cache");
  deepStrictEqual(args.slice(1, 3), ["--holder", "forge-a-b"]);
  equal(args.at(-2), "--existing");
});

test("the forge carries doorsOnly and seatCard to the cap as --doors-only and --seat-card; a malformed pair starts nothing", async () => {
  let seen = null;
  const result = await answer({ ...ask, allowedTools: null, doorsOnly: true, seatCard: "/place/lanai/.lares/seat" }, async (args, deps) => {
    seen = args;
    deps.out(JSON.stringify({ ok: true, pid: 7 }));
  }, async () => ({ ok: true }), undefined, quiet);
  deepStrictEqual(seen, ["--cap", "claude-cli", "--prompt", "wake line", "--cwd", "/forge/benches/a", "--model", "model", "--doors-only", "--seat-card", "/place/lanai/.lares/seat"]);
  equal(result.ok, true);
  let called = false;
  for (const bad of [{ doorsOnly: "yes" }, { seatCard: 5 }]) equal((await answer({ ...ask, ...bad }, async () => { called = true; }, async () => ({ ok: true }))).code, "launch-ask-malformed");
  equal(called, false);
});

test("the forge carries seatCardText as --seat-card-text", async () => {
  let seen = null;
  await answer({ ...ask, allowedTools: null, doorsOnly: true, seatCard: "/home/forge/.lares-places/a/.lares/seat", seatCardText: "abc" }, async (args, deps) => { seen = args; deps.out(JSON.stringify({ ok: true, pid: 7 })); }, async () => ({ ok: true }), undefined, quiet);
  equal(seen.slice(-2).join(" "), "--seat-card-text abc");
  equal((await answer({ ...ask, seatCardText: 5 }, async () => {}, async () => ({ ok: true }))).code, "launch-ask-malformed");
});

// SOURCE OVER REPORT (act 2): the launch answer waits for the body's own first word, and reads `spawned` apart from `running`.
// ONE ENGINE (forge-engine): the wait holds no typed span. It ends on the body's word, the body's end, or the asker leaving;
// a file-change event wakes each read, so no poll interval paces it.
const bell = () => { const rungs = []; return { arm: () => { let ring; const moved = new Promise((r) => { ring = r; rungs.push(r); }); return { moved, stop: () => ring() }; }, ring: () => rungs.splice(0).forEach((r) => r()) }; };
test("a body that ended with no line answers spawned, ended named, never running", async () => {
  const out = await witnessBody({ ok: true, pid: 9, log: "/l/body.log" }, "/forge/benches/a", { ...bell(), evidence: async () => null, ended: async () => true });
  deepStrictEqual(out, { ok: true, pid: 9, log: "/l/body.log", state: "spawned", evidence: null, ended: "body-ended" });
});
test("a body still silent holds the wait until a change event wakes the next read", async () => {
  const b = bell(); let reads = 0; let done = false;
  const pending = witnessBody({ ok: true, pid: 9, log: "/l/body.log" }, "/forge/benches/a", { arm: b.arm, evidence: async () => (++reads < 3 ? null : "log-line"), ended: async () => false }).then((v) => { done = true; return v; });
  await new Promise((r) => setImmediate(r)); equal(done, false); equal(reads, 1);
  b.ring(); await new Promise((r) => setImmediate(r)); equal(done, false); equal(reads, 2);
  b.ring();
  deepStrictEqual(await pending, { ok: true, pid: 9, log: "/l/body.log", state: "running", evidence: "log-line" });
});
test("the asker leaving ends the wait with spawned, asker-left", async () => {
  const b = bell(); const left = new AbortController();
  const pending = witnessBody({ ok: true, pid: 9 }, "/x", { arm: b.arm, evidence: async () => null, ended: async () => false, signal: left.signal });
  await new Promise((r) => setImmediate(r)); left.abort(); b.ring();
  deepStrictEqual(await pending, { ok: true, pid: 9, state: "spawned", evidence: null, ended: "asker-left" });
});
test("a body's first log line or a moved session file answers running, naming the evidence", async () => {
  equal((await witnessBody({ ok: true, pid: 9 }, "/x", { ...bell(), evidence: async () => "session-file", ended: async () => false })).evidence, "session-file");
});
test("the wait keeps no typed span: no clock reads, no sleep, no timeout figure", () => {
  const src = readFileSync(new URL("./forge-launch.mjs", import.meta.url), "utf8");
  ok(!/BODY_WITNESS_MS|pollMs|timeoutMs|setTimeout/.test(src.slice(src.indexOf("export async function witnessBody"), src.indexOf("export async function answer"))));
});
test("a receipt with no pid passes through unwitnessed", async () => {
  deepStrictEqual(await witnessBody({ ok: true, pid: null }, "/x", { evidence: async () => { throw new Error("must not read"); } }), { ok: true, pid: null });
});
test("the launcher's own marks never count as the body's word; a line past them does", () => {
  equal(bodyLine("== body start a#1 cap=x pid=5 at t\n"), false);
  equal(bodyLine("== body start a#1\nhello\n"), true);
  equal(bodyLine(""), false);
});
test("bodyEvidence reads the log first, then the session dir at the launch time", async () => {
  equal(await bodyEvidence({ log: "/l", cwd: "/c", since: 5 }, { readLog: async () => "== body start\nword", sessionMoved: async () => false }), "log-line");
  let asked;
  equal(await bodyEvidence({ log: "/l", cwd: "/home/x/bench", since: 5 }, { readLog: async () => "== body start", sessionMoved: async (dir, at) => { asked = [dir, at]; return true; } }), "session-file");
  ok(asked[0].endsWith("-home-x-bench")); equal(asked[1], 5);
  equal(await bodyEvidence({ log: "/l", cwd: "/c", since: 5 }, { readLog: async () => "", sessionMoved: async () => false }), null);
});
test("answer carries the witness verdict into the launch receipt", async () => {
  const out = await answer(ask, async (args, deps) => { deps.out(JSON.stringify({ ok: true, pid: 3, log: "/l" })); }, async () => ({ ok: true }), undefined, async (r) => ({ ...r, state: "spawned", evidence: null }));
  equal(out.state, "spawned");
});

test("armWatch rings when a file in the watched directory moves, and stop closes the watch", async () => {
  const { armWatch } = await import("./forge-launch.mjs");
  const dir = await mkdtemp(join(tmpdir(), "witness-"));
  try {
    const w = armWatch([dir]);
    await writeFile(join(dir, "body.log"), "word\n");
    await w.moved;
    w.stop();
    const gone = armWatch([join(dir, "absent")]);
    gone.stop();
    await gone.moved;
  } finally { await rm(dir, { recursive: true, force: true }); }
});

// ONE ENGINE (forge-engine): the readiness probes keep no typed timeout; the asker's own leaving ends a probe that never answers.
test("a probe that never answers ends where the asker leaves, naming its relation broken", async () => {
  const { readiness } = await import("./forge-launch.mjs");
  const left = new AbortController();
  const never = ({ signal }) => new Promise((_, reject) => signal.addEventListener("abort", () => reject(new Error("left")), { once: true }));
  const pending = readiness({ trust: never, ground: async () => true, door: async () => true, "launch caps": async () => true }, left.signal);
  left.abort();
  const out = await pending;
  equal(out.code, "forge-relation-broken"); equal(out.relation, "trust");
});
test("the probes keep no typed timeout figure", () => {
  const src = readFileSync(new URL("./forge-launch.mjs", import.meta.url), "utf8");
  const probes = src.slice(src.indexOf("const checks = {"), src.indexOf("export async function readiness"));
  ok(!/timeout|[0-9]{4}/.test(probes.replace(/"launch caps"/g, "")));
});

async function mirrorFixture(t, name) {
  const root = await mkdtemp(join(tmpdir(), `forge-${name}-`));
  t.after(() => rm(root, { recursive: true, force: true }));
  const remote = join(root, "remote.git"), source = join(root, "source"), checkout = join(root, "checkout");
  const git = (...args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  git("init", "--bare", remote); git("init", "-b", "develop", source);
  git("-C", source, "config", "user.email", "test@example.invalid"); git("-C", source, "config", "user.name", "test");
  await writeFile(join(source, "file"), "first\n"); git("-C", source, "add", "file"); git("-C", source, "commit", "-m", "first");
  git("-C", source, "remote", "add", "origin", remote); git("-C", source, "push", "origin", "develop"); git("clone", "--no-checkout", remote, checkout);
  const benches = join(root, "benches"), repos = join(root, "repos"); await mkdir(benches);
  return { root, checkout, benches, repos };
}

test("a retry adopts its own half-made bench and finishes the provisioning", async (t) => {
  const { provisionBench } = await import("./forge-launch.mjs");
  const { rejects, equal } = await import("node:assert/strict");
  const fx = await mirrorFixture(t, "half");
  let calls = 0;
  const opts = { ...fx, provision: async (bench) => {
    calls += 1;
    if (calls === 1) { await mkdir(join(bench, "node_modules")); throw new Error("timed out"); }
    await mkdir(join(bench, "dist"));
  } };
  await rejects(provisionBench("spirit/half", opts), /timed out/);
  // a killed forge leaves the worktree linked: simulate by cutting without cleanup
  const { execFileSync: ex } = await import("node:child_process");
  const mid = await provisionBench("spirit/half2", { ...fx, provision: async () => {} });
  const again = await provisionBench("spirit/half2", { ...fx, provision: async (bench) => { await mkdir(join(bench, "node_modules")); await writeFile(join(bench, "node_modules", ".modules.yaml"), "x"); await mkdir(join(bench, "dist")); } });
  equal(again, mid);
  equal(ex("git", ["-C", again, "status", "--short"], { encoding: "utf8" }).includes(".forge-owner"), false);
});

test("provisioning runs outside the mirror lock, so a second branch cuts while the first installs", async (t) => {
  const { provisionBench } = await import("./forge-launch.mjs");
  const { equal, match } = await import("node:assert/strict");
  const fx = await mirrorFixture(t, "free");
  let release; const gate = new Promise((r) => { release = r; });
  let entered; const inside = new Promise((r) => { entered = r; });
  const slow = provisionBench("spirit/slow", { ...fx, provision: async () => { entered(); await gate; } });
  await inside;
  const quick = await provisionBench("spirit/quick", { ...fx, provision: async () => {} });
  match(quick, /bench-/);
  release();
  match(await slow, /bench-/);
  equal(typeof quick, "string");
});

test("a second ask for a branch still provisioning joins the first and answers the same bench", async (t) => {
  const { provisionBench } = await import("./forge-launch.mjs");
  const { equal } = await import("node:assert/strict");
  const fx = await mirrorFixture(t, "join");
  let release; const gate = new Promise((r) => { release = r; });
  let entered; const inside = new Promise((r) => { entered = r; });
  let runs = 0;
  const opts = { ...fx, provision: async () => { runs += 1; entered(); await gate; } };
  const first = provisionBench("spirit/joined", opts);
  await inside;
  const second = provisionBench("spirit/joined", opts);
  release();
  equal(await second, await first);
  equal(runs, 1);
});

test("a mirror lock left by a dead boot clears; a live peer's lock is waited for, then refused with a cure", async (t) => {
  const { withMirrorLock } = await import("./forge-launch.mjs");
  const { equal, rejects, match } = await import("node:assert/strict");
  const root = await mkdtemp(join(tmpdir(), "forge-lock-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const mirror = join(root, "m.git");
  await mkdir(`${mirror}.lock`); await writeFile(join(`${mirror}.lock`, "owner"), JSON.stringify({ pid: 999999, boot: "another-boot", host: (await import("node:os")).hostname() }));
  equal(await withMirrorLock(mirror, async () => "ran", { boot: "this-boot" }), "ran");
  let inner;
  const holder = withMirrorLock(mirror, () => new Promise((r) => { inner = r; }), { boot: "this-boot" });
  await new Promise((r) => setTimeout(r, 50));
  const waiter = withMirrorLock(mirror, async () => "second", { boot: "this-boot", pollMs: 10 });
  inner(); await holder;
  equal(await waiter, "second");
  let hold;
  const holder2 = withMirrorLock(mirror, () => new Promise((r) => { hold = r; }), { boot: "this-boot" });
  await new Promise((r) => setTimeout(r, 50));
  await rejects(withMirrorLock(mirror, async () => {}, { boot: "this-boot", waitMs: 60, pollMs: 10 }), (e) => { match(e.message, /bench-mirror-busy/); match(e.message, /Cure:/); return true; });
  hold(); await holder2;
});

test("a lock whose pid lives under another boot stays; a dead owner's clears; a slow holder never deletes its successor's lock", async (t) => {
  const { withMirrorLock, ownerRecord } = await import("./forge-launch.mjs");
  const { equal, rejects, match } = await import("node:assert/strict");
  const root = await mkdtemp(join(tmpdir(), "forge-lock2-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const mirror = join(root, "m.git"), lock = `${mirror}.lock`;
  // a live peer process (this test's own pid, another boot, young record) keeps the lock
  await mkdir(lock); await writeFile(join(lock, "owner"), ownerRecord("peer-boot", "h", process.pid));
  await rejects(withMirrorLock(mirror, async () => {}, { boot: "me", host: "h", waitMs: 60, pollMs: 10 }), /bench-mirror-busy/);
  // a dead pid (probe false) clears
  equal(await withMirrorLock(mirror, async () => "ok", { boot: "me", host: "h", probe: () => false }), "ok");
  // a successor replacing the lock mid-work stays when the first holder releases
  await withMirrorLock(mirror, async () => { await rm(lock, { recursive: true }); await mkdir(lock); await writeFile(join(lock, "owner"), ownerRecord("succ", "h", process.pid)); }, { boot: "me", host: "h" });
  match(await readFile(join(lock, "owner"), "utf8"), /succ/);
});

test("a bench its owner still provisions stays held; a dead owner's half-made bench and a bench with no install stamp rebuild", async (t) => {
  const { provisionBench, ownerRecord } = await import("./forge-launch.mjs");
  const { equal, rejects, match } = await import("node:assert/strict");
  const fx = await mirrorFixture(t, "owner");
  // built-looking but no install stamp: rebuilt, not adopted as is
  const first = await provisionBench("spirit/stamp", { ...fx, provision: async (b) => { await mkdir(join(b, "node_modules")); await mkdir(join(b, "dist")); } });
  let rebuilt = 0;
  equal(await provisionBench("spirit/stamp", { ...fx, provision: async () => { rebuilt += 1; } }), first);
  equal(rebuilt, 1);
  // a live foreign owner marker (another process on this host) holds the bench
  await writeFile(join(first, ".forge-owner"), ownerRecord("other-boot", (await import("node:os")).hostname(), process.pid));
  await rejects(provisionBench("spirit/stamp", { ...fx, provision: async () => {} }), (e) => { match(e.message, /bench-branch-held/); match(e.message, /Cure:/); return true; });
  // a dead owner frees it
  const dead = (await import("node:child_process")).spawnSync(process.execPath, ["-e", "0"]);
  await writeFile(join(first, ".forge-owner"), ownerRecord("other-boot", (await import("node:os")).hostname(), dead.pid));
  equal(await provisionBench("spirit/stamp", { ...fx, provision: async () => { rebuilt += 1; } }), first);
  equal(rebuilt, 2);
});

test("launch caps read per body: one answering body keeps the forge healthy, none breaks it", async () => {
  const { readiness } = await import("./forge-launch.mjs");
  const base = { trust: async () => true, ground: async () => true, door: async () => true };
  const some = await readiness({ ...base, "launch caps": async () => ({ "claude-cli": false, "codex-cli": true, "copilot-cli": false }) });
  equal(some.ok, true);
  deepStrictEqual(some.bodies, { "claude-cli": false, "codex-cli": true, "copilot-cli": false });
  const none = await readiness({ ...base, "launch caps": async () => ({ "claude-cli": false, "codex-cli": false }) });
  equal(none.code, "forge-relation-broken");
  equal(none.relation, "launch caps");
});

test("a seat for a silent body refuses by that body's name; a seat for an answering body starts", async () => {
  const probe = async () => ({ ok: true, bodies: { "claude-cli": false, "codex-cli": true } });
  let started = 0;
  const launch = async (args, deps) => { started++; deps.out(JSON.stringify({ ok: true, pid: 1 })); };
  const refused = await answer({ ...ask, cap: "claude-cli" }, launch, probe, undefined, async (r) => r);
  equal(refused.code, "forge-body-broken");
  equal(refused.cap, "claude-cli");
  ok(refused.message.includes("claude"));
  equal(started, 0);
  const seated = await answer({ ...ask, cap: "codex-cli" }, launch, probe, undefined, async (r) => r);
  deepStrictEqual(seated, { ok: true, pid: 1 });
  equal(started, 1);
});

test("a ground broken for the whole hold ends the forge so docker's restart re-binds its mounts; any other reading resets the hold", async () => {
  const { groundWatch, GROUND_HOLD_MS } = await import("./forge-launch.mjs");
  const ground = { ok: false, relation: "ground" };
  const watch = groundWatch();
  equal(watch.note(ground, 0), false);
  equal(watch.note(ground, GROUND_HOLD_MS - 1), false);
  equal(watch.note({ ok: true }, GROUND_HOLD_MS - 1), false);
  equal(watch.note(ground, GROUND_HOLD_MS), false, "an answer cleared the hold, so it starts again");
  equal(watch.note({ ok: false, relation: "door" }, GROUND_HOLD_MS + 5), false, "a silent door names a vessel down, never a pinned ground");
  equal(watch.note(ground, GROUND_HOLD_MS + 6), false);
  equal(watch.note(ground, 2 * GROUND_HOLD_MS + 6), true);
});

test("the forge's server watches its own ground and exits where the hold ends; the compose forge restarts unless stopped", async () => {
  const { watchGround } = await import("./forge-launch.mjs");
  const readings = [{ ok: false, relation: "ground" }, { ok: false, relation: "ground" }];
  let exited = null, clock = 0;
  await watchGround({ probe: async () => readings.shift(), now: () => clock, rest: async () => { clock += 1e9; }, leave: (code) => { exited = code; } });
  equal(exited, 1);
  const compose = readFileSync(new URL("../docker-compose.surface.yml", import.meta.url), "utf8");
  const forge = compose.split("\n  forge:\n")[1].split(/\n  [a-z][a-z-]*:\s*(?:&[^\n]*)?\n/)[0];
  ok(/restart: unless-stopped/.test(forge));
});

test("a read the busy vessel took but has not answered keeps the ground standing; any other failure still reads broken", async () => {
  const { waitExpired } = await import("./forge-launch.mjs");
  equal(waitExpired({ stderr: 'lares get: local verb "tiddler-get" — stopped waiting after 30000ms; outcome unknown.' }), true);
  equal(waitExpired({ stderr: "lares get: hearth-unmounted" }), false);
  equal(waitExpired(new Error("spawn lares ENOENT")), false);
});
