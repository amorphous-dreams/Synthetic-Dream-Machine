import { test } from "node:test";
import { readFileSync } from "node:fs";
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
  const prompt = `wake as test#1: lares spirit om test mandate=lar:///ha.ka.ba/kahua/memory/mandate/test@${"a".repeat(64)}`;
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
  await rejects(provisionBench("spirit/a", opts), (error) => { match(error.message, /bench-branch-held/); match(error.message, new RegExp(bench)); return true; });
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
const clock = () => { let t = 0; return { now: () => t, sleep: async (ms) => { t += ms; } }; };
test("a launch whose body wrote no line within the wait answers spawned, never running", async () => {
  const c = clock();
  const out = await witnessBody({ ok: true, pid: 9, log: "/l/body.log" }, "/forge/benches/a", { ...c, timeoutMs: 1000, evidence: async () => null });
  deepStrictEqual(out, { ok: true, pid: 9, log: "/l/body.log", state: "spawned", evidence: null });
});
test("a body's first log line or a moved session file answers running, naming the evidence", async () => {
  const c = clock(); let reads = 0;
  const out = await witnessBody({ ok: true, pid: 9, log: "/l/body.log" }, "/forge/benches/a", { ...c, timeoutMs: 1000, evidence: async () => (++reads < 3 ? null : "log-line") });
  deepStrictEqual(out, { ok: true, pid: 9, log: "/l/body.log", state: "running", evidence: "log-line" });
  equal((await witnessBody({ ok: true, pid: 9 }, "/x", { ...clock(), evidence: async () => "session-file" })).evidence, "session-file");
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
