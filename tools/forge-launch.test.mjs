import { test } from "node:test";
import { readFileSync, rmSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { run } from "./summon-launch.mjs";
import { deepStrictEqual, equal, ok, rejects } from "node:assert";
import { answer, pushOwed, claimBench } from "./forge-launch.mjs";

test("the forge opens no port: no HTTP server stands in its source, and the summons road names no forge address", () => {
  const src = readFileSync(new URL("./forge-launch.mjs", import.meta.url), "utf8");
  ok(!/node:http|createServer|listen\(|4789/.test(src));
  const cli = readFileSync(new URL("../packages/lares-cli/src/commands/spirit-summon.ts", import.meta.url), "utf8");
  ok(!/4789|\/launch`|\/bench`|node:http/.test(cli));
});
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

const quiet = async (receipt) => receipt;
const ask = { cap: "claude-cli", prompt: "wake line", cwd: "/forge/benches/a", model: "model", log: null };
test("pushOwed retries only an unclaimed, non-live bench that holds the owed ref", async () => {
  const { mkdtemp, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const root = await mkdtemp(join(tmpdir(), "owed-launch-"));
  const claimed = join(root, "claimed");
  await (await import("node:fs/promises")).mkdir(claimed);
  claimBench(claimed);
  const entries = [{ bench: "/b/owed", branch: "bench/p/owed.push" }, { bench: "/b/ordinary", branch: "bench/p/no.mark" }, { bench: claimed, branch: "bench/p/claimed" }, { bench: "/b/live", branch: "bench/p/live" }];
  const called = [];
  try {
    await pushOwed({
      mirrors: async () => [{ mirror: "/m" }], benches: async () => entries,
      live: async bench => bench === "/b/live", git: async args => { if (args[1] !== "/b/owed") throw Error("no owed ref"); return "abc\n"; },
      readies: async item => { called.push(item); return { why: "readied" }; }, say: () => {},
    });
    deepStrictEqual(called, [{ bench: "/b/owed", branch: "bench/p/owed.push" }]);
  } finally { await rm(root, { recursive: true, force: true }); }
});
test("forgeSweep runs owed pushes beside its other work only when the key reads ready", async () => {
  const { forgeSweep } = await import("./forge-launch.mjs");
  const seen = [];
  const sweep = key => forgeSweep({ reap: async () => {}, hear: async () => seen.push("hear"), readyPushed: async () => seen.push("walk"), pushOwed: async () => seen.push("owed"), pushes: () => key === "ready", attend: () => {} });
  await sweep("none")();
  deepStrictEqual(seen, ["hear", "walk"]);
  seen.length = 0;
  await sweep("ready")();
  deepStrictEqual(seen.sort(), ["hear", "owed", "walk"]);
});
test("forge forwards a summon through the seeded cap", async () => {
  const seed = readFileSync(new URL("../bags/lararium/ha.ka.ba/lares/api/noosphere-boot.mem", import.meta.url), "utf8");
  const prompt = "lares spirit om test stream=lar:///ha.ka.ba/shrine/spirit/test/test.stream.runs";
  const receipt = await answer({ ...ask, prompt }, async (args, deps) => run([...args, "dry-run=true"], deps), async () => ({ ok: true }));
  const i = receipt.argv.indexOf("--append-system-prompt");
  equal(createHash("sha256").update(receipt.argv[i + 1].slice(0, seed.length)).digest("hex"), createHash("sha256").update(seed).digest("hex"));
});
// THE FORGE BAKES NO HOUSE CODE (forge.outlives.the-raise): its entry, every tool it imports and the boot seed ride the read-only
// checkout bind through /app links, so a tool change moves no image and a raise leaves the forge standing.
test("the forge image bakes no house code: /app/tools and /app/bags link into the checkout, and no context COPY lands under /app", () => {
  const dockerfile = readFileSync(new URL("../Dockerfile.forge", import.meta.url), "utf8");
  const copies = dockerfile.split("\n").filter((line) => /^COPY\b/.test(line) && !line.includes("--from="));
  ok(!copies.some((line) => /\s\/app\//.test(line)), `no build-context COPY lands under /app: ${copies.join(" | ")}`);
  ok(/ln -s \/checkout\/tools \/app\/tools/.test(dockerfile), "the forge's tools link into the checkout");
  ok(/ln -s \/checkout\/bags \/app\/bags/.test(dockerfile), "the boot seed's bags link into the checkout");
  ok(/ln -s \/checkout\/packages \/app\/packages/.test(dockerfile), "the CLI tree links into the checkout");
});
test("the forge's entry closure resolves inside the linked roots of the checkout (a missing one crash-loops the forge at boot)", async () => {
  const { existsSync } = await import("node:fs");
  const { dirname: dir, relative, resolve: res } = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const root = res(dir(fileURLToPath(import.meta.url)), "..");
  const linked = ["tools", "bags", "packages", "genesis"];
  const seen = new Set(), queue = [res(root, "tools/forge-launch.mjs")];
  while (queue.length) {
    const file = queue.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    const rel = relative(root, file);
    ok(linked.includes(rel.split("/")[0]), `${rel} resolves inside a root the forge links into /checkout`);
    // a built tree (dist/) stands where the host's build:host cuts it, never in a fresh bench
    if (rel.includes("/dist/")) continue;
    ok(existsSync(file), `${rel} stands in the checkout`);
    if (!/\.(m?js|ts)$/.test(file)) continue;
    const src = readFileSync(file, "utf8");
    for (const [, spec] of src.matchAll(/(?:\bfrom\s+|\bimport\s*\(\s*)["'](\.{1,2}\/[^"']+)["']/g)) queue.push(res(dir(file), spec));
  }
  ok(seen.has(res(root, "tools/summon-launch.mjs")) && seen.has(res(root, "packages/lararium-mesh/src/owner-lives.ts")), "the crawl reaches the entry's tools and sources");
  ok(existsSync(res(root, "bags/lararium/ha.ka.ba/lares/api/noosphere-boot.mem")), "the boot seed the summon reads stands under the linked bags");
});
test("the forge carries every launch field as an argument, and returns the cap receipt", async () => {
  const result = await answer(ask, async (args, deps) => {
    deepStrictEqual(args, ["cap=claude-cli", "prompt=wake line", "cwd=/forge/benches/a", "model=model"]);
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
  for (const broken of ["ground", "door", "launch caps"]) {
    const seen = [];
    const checks = Object.fromEntries(["ground", "door", "launch caps"].map(name => [name, async () => { seen.push(name); return name !== broken; }]));
    const result = await readiness(checks);
    equal(result.code, "forge-relation-broken");
    equal(result.relation, broken);
    equal(typeof result.cure, "string");
    deepStrictEqual(seen, ["ground", "door", "launch caps"].slice(0, seen.length));
    let launched = false;
    equal((await answer(ask, async () => { launched = true; }, async () => result)).relation, broken);
    equal(launched, false);
  }
});

test("readiness permits a launch only after all three relations answer", async () => {
  const { readiness } = await import("./forge-launch.mjs");
  const checks = Object.fromEntries(["ground", "door", "launch caps"].map(name => [name, async () => true]));
  deepStrictEqual(await readiness(checks), { ok: true });
});

test("a failed house read can identify the socket as the broken relation", async () => {
  const { readiness } = await import("./forge-launch.mjs");
  const calls = [];
  const result = await readiness({ ground: async () => "door", door: async () => { calls.push("door"); return true; }, "launch caps": async () => true });
  equal(result.relation, "door");
  equal(calls.length, 0);
});

test("a thrown probe refuses instead of launching", async () => {
  const { readiness } = await import("./forge-launch.mjs");
  const result = await readiness({ ground: async () => { throw new Error("shore unread"); } });
  equal(result.relation, "ground");
  equal(result.code, "forge-relation-broken");
});

test("branch benches stay under their root and reject traversal or invalid refs", async () => {
  const { benchPrefix } = await import("./forge-launch.mjs");
  const { throws, notEqual, match } = await import("node:assert/strict");
  match(benchPrefix("bench/alpha", "/forge/benches"), /^\/forge\/benches\/bench-[0-9a-f]{16}-$/);
  notEqual(benchPrefix("bench/a-b"), benchPrefix("bench/a/b"));
  for (const branch of ["develop", "bench/../escape", "bench/a//b", "bench/a.lock", "bench/-x"]) throws(() => benchPrefix(branch));
});

test("a branch provisions before launch and uses the resulting cwd; refusal starts nothing", async () => {
  const provision = async (branch) => { equal(branch, "bench/a"); return "/forge/benches/bench-a"; };
  const result = await answer({ ...ask, branch: "bench/a" }, async (args, deps) => {
    equal(args.find((a) => a.startsWith("cwd=")), "cwd=/forge/benches/bench-a");
    deps.out(JSON.stringify({ ok: true, pid: 42 }));
  }, async () => ({ ok: true }), provision, quiet);
  equal(result.ok, true);
  let called = false;
  const refused = await answer({ ...ask, branch: "bench/a" }, async () => { called = true; }, async () => ({ ok: true }), async () => { throw new Error("no bench"); });
  equal(refused.code, "launch-bench-refused");
  equal(called, false);
});

test("a doors-only wake takes no bench: it starts at the forge's home with its log there, and a branch it names cuts nothing", async () => {
  let cut = false, seen = null;
  const home = { ...ask, cwd: "/home/forge", prompt: "lares spirit om kukui stream=lar:///ha.ka.ba/shrine/spirit/kukui/lines.sail.owed", branch: "bench/kukui/lines.sail.owed", doorsOnly: true };
  const result = await answer(home, async (args, deps) => { seen = args; deps.out(JSON.stringify({ ok: true, pid: 9 })); }, async () => ({ ok: true }), async () => { cut = true; return "/forge/benches/x"; }, quiet);
  equal(result.ok, true);
  equal(cut, false, "no bench cut");
  equal(seen.find((a) => a.startsWith("cwd=")), "cwd=/home/forge");
  equal(seen.find((a) => a.startsWith("log=")), "log=/home/forge/.lares/body-kukui-lines_sail_owed.log");
});

test("a bench cut on a line stands on that line's trunk, and a branch with work off the seat's trunk refuses the line's name", async (t) => {
  const { provisionBench } = await import("./forge-launch.mjs"), { rejects } = await import("node:assert/strict");
  const root = await mkdtemp(join(tmpdir(), "forge-line-cut-")); t.after(() => rm(root, { recursive: true, force: true }));
  const remote = join(root, "remote.git"), source = join(root, "source"), checkout = join(root, "checkout"), benches = join(root, "benches");
  const git = (...args) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  const lands = (at, branch, word) => { git("-C", source, "checkout", "-q", ...(at ? ["-b", branch, at] : [branch])); git("-C", source, "commit", "-q", "--allow-empty", "-m", word); git("-C", source, "push", "-q", "origin", branch); return git("-C", source, "rev-parse", "HEAD"); };
  git("init", "-q", "--bare", remote); git("init", "-q", "-b", "develop", source); git("-C", source, "remote", "add", "origin", remote);
  git("-C", source, "commit", "-q", "--allow-empty", "-m", "root"); lands(null, "develop", "first"); const line = lands("develop", "found", "the line's own"); lands("develop", "bench/p/off.the.line", "work off develop");
  git("clone", "-q", "--no-checkout", remote, checkout); await mkdir(benches);
  const opts = { checkout, repos: join(root, "repos"), benches, trunk: async () => "develop", lines: async () => [{ line: "founding", trunk: "found" }], line: "founding", provision: async () => {} };
  equal(git("-C", await provisionBench("bench/p/on.the.line", opts), "rev-parse", "HEAD"), line);
  await rejects(provisionBench("bench/p/off.the.line", opts), /bench-line-missed: .* would land on develop/);
  equal(typeof await provisionBench("bench/p/off.the.line", { ...opts, line: undefined }), "string", "the same branch stands on the seat's own trunk");
  await rejects(provisionBench("bench/p/off.the.line", opts), /bench-line-missed/, "a bench already standing refuses the same");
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
  const benches = join(root, "benches"), repos = join(root, "realms", "forge", "repos");
  await mkdir(benches);
  const opts = { checkout, repos, benches, trunk: () => "develop", provision: async () => {} };
  const bench = await provisionBench("bench/a", opts);
  const mirror = await refreshMirror(opts);
  equal(git("-C", bench, "rev-parse", "--git-common-dir"), mirror);
  equal(git("-C", mirror, "rev-parse", "--is-bare-repository"), "true");
  const before = git("-C", bench, "rev-parse", "HEAD");
  await mkdir(join(bench, ".lares")); await writeFile(join(bench, ".lares", "body-a-a_works_here.log"), `== body start a:writer/a.works.here cap=claude-cli pid=${process.pid}\n`);
  await rejects(provisionBench("bench/a", opts), (error) => { match(error.message, /bench-branch-held/); match(error.message, new RegExp(bench)); match(error.message, /Cure:/); equal(error.held, true); return true; });
  // Real git takes the instance sub-branch beside its pet branch (a slash form would collide with the ref itself).
  const sub = await provisionBench("bench/a.00013", { ...opts, from: "bench/a" });
  notEqual(sub, bench);
  equal(git("-C", sub, "rev-parse", "HEAD"), before);
  await writeFile(join(source, "file"), "second\n");
  git("-C", source, "commit", "-am", "second"); git("-C", source, "push", "origin", "develop");
  await refreshMirror(opts);
  equal(git("-C", bench, "rev-parse", "HEAD"), before);
  notEqual(git("-C", mirror, "rev-parse", "refs/remotes/origin/develop"), before);
  const other = await provisionBench("bench/b", opts);
  equal(git("-C", other, "rev-parse", "HEAD"), git("-C", source, "rev-parse", "HEAD"));
  await rejects(provisionBench("bench/fail", { ...opts, provision: async () => { throw new Error("provision failed"); } }), /provision failed/);
  const recovered = await provisionBench("bench/fail", opts);
  // A provisioning failure that also unlinks the bench from git still reads as itself, never as the cleanup's refusal.
  const unlinked = async (bench) => { rmSync(join(bench, ".git"), { force: true }); throw new Error("provision unlinked"); };
  await rejects(provisionBench("bench/unlinked", { ...opts, provision: unlinked }), /provision unlinked/);
  match(await provisionBench("bench/unlinked", opts), /bench-/);
  match(recovered, /bench-/);
});

test("THE TRUNK READS EACH REPO'S ENTRY: a fresh bench cuts from the trunk its checkout's (forge, repo) names", async (t) => {
  const { provisionBench } = await import("./forge-launch.mjs");
  const root = await mkdtemp(join(tmpdir(), "forge-trunk-test-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const remote = join(root, "remote.git"), source = join(root, "source"), checkout = join(root, "checkout");
  const git = (...args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  git("init", "--bare", remote); git("init", "-b", "main", source);
  git("-C", source, "config", "user.email", "test@example.invalid"); git("-C", source, "config", "user.name", "test");
  await writeFile(join(source, "file"), "first\n"); git("-C", source, "add", "file"); git("-C", source, "commit", "-m", "first");
  git("-C", source, "remote", "add", "origin", remote); git("-C", source, "push", "origin", "main"); git("clone", "--no-checkout", remote, checkout);
  const benches = join(root, "benches"); await mkdir(benches);
  const seats = [];
  const bench = await provisionBench("bench/main", { checkout, repos: join(root, "repos"), benches, trunk: (at) => { seats.push(at); return "main"; }, provision: async () => {} });
  equal(git("-C", bench, "rev-parse", "HEAD"), git("-C", source, "rev-parse", "main"));
  const { NODE_FORGE, repoNameOf } = await import("../packages/lararium-mesh/src/config-defaults.ts");
  deepStrictEqual(seats, [{ forge: NODE_FORGE, repo: repoNameOf(remote) }], "the cut asks the trunk of the repo the checkout's origin names, on the node forge");
});

test("a built branch bench with no body is adopted, while a bench whose body lives stays exclusive", async (t) => {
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
  const opts = { checkout, repos: join(root, "repos"), benches, trunk: () => "develop", provision: async (bench) => {
    await mkdir(join(bench, "node_modules")); await writeFile(join(bench, "node_modules", ".modules.yaml"), "x"); await mkdir(join(bench, "packages", "lares-cli", "dist"), { recursive: true });
  } };
  const first = await provisionBench("bench/adopt", opts);
  equal(await provisionBench("bench/adopt", opts), first);
  await mkdir(join(first, ".lares")); await writeFile(join(first, ".lares", "body-adopt-adopt_works_here.log"), `== body start adopt:writer/adopt.works.here cap=claude-cli pid=${process.pid}\n`);
  await rejects(provisionBench("bench/adopt", opts), /bench-branch-held/);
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
  const opts = { checkout, repos: join(root, "repos"), benches, trunk: () => "develop", provision: async () => {} };
  // A refused cut leaves the mirror's bench/a at develop; a cure then lands on the origin's bench/a.
  await provisionBench("bench/a", { ...opts, provision: async () => { throw new Error("refused"); } }).catch(() => {});
  git("-C", source, "checkout", "-b", "bench/a");
  await writeFile(join(source, "file"), "cure\n");
  git("-C", source, "commit", "-am", "cure"); git("-C", source, "push", "origin", "bench/a");
  const bench = await provisionBench("bench/a", opts);
  equal(git("-C", bench, "rev-parse", "HEAD"), git("-C", source, "rev-parse", "HEAD"));
  // A bench's own unpushed work diverges from the origin: the mirror's branch stays as it stood.
  await writeFile(join(bench, "file"), "local\n");
  git("-C", bench, "-c", "user.email=t@e.invalid", "-c", "user.name=t", "commit", "-qam", "local");
  const local = git("-C", bench, "rev-parse", "HEAD");
  git("-C", bench, "checkout", "-q", "--detach");
  await writeFile(join(source, "file"), "other\n");
  git("-C", source, "commit", "-am", "other"); git("-C", source, "push", "origin", "bench/a");
  git("-C", bench, "worktree", "remove", "--force", bench);
  const again = await provisionBench("bench/a", opts);
  equal(git("-C", again, "rev-parse", "HEAD"), local);
});

test("a summoned bench holds while its body lives or its summons stands open, reaps after, and its pet's next bench takes the new trunk", async (t) => {
  const { provisionBench, claimHeld } = await import("./forge-launch.mjs");
  const { reap, seedStreams } = await import("./forge-reap.mjs");
  const { memoryWiki } = await import("../packages/lararium-tw5/src/vulcan-pass.ts");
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
  const opts = { checkout, repos, benches, trunk: () => "develop", provision: async () => {} };
  const body = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { stdio: "ignore" });
  t.after(() => body.kill());
  const prompt = "lares spirit om throwaway stream=lar:///ha.ka.ba/shrine/spirit/throwaway/throwaway.stream.runs";
  // As the real launch does, the body's start line opens the log the forge names in the bench.
  const out = await answer({ ...ask, prompt, branch: "bench/throwaway" }, async (args, deps) => { const log = args.find((a) => a.startsWith("log=")).slice("log=".length); await mkdir(join(log, ".."), { recursive: true }); await writeFile(log, `== body start throwaway:writer/throwaway.stream.runs cap=claude-cli pid=${body.pid}\n`); deps.out(JSON.stringify({ ok: true, pid: body.pid })); }, async () => ({ ok: true }), (b) => provisionBench(b, opts), async (r) => r);
  const bench = out.bench;
  equal(git("-C", bench, "branch", "--show-current"), "bench/throwaway");
  await rejects(provisionBench("bench/throwaway", opts), /a body still works there/);
  const mirror = git("-C", bench, "rev-parse", "--git-common-dir");
  // Vulcan's records rest in one wiki the test holds across its sweeps: the default reads (and writes) the host's house through the
  // lares CLI, which a CI runner lacks ("every bench kept") and an operator's host must never take a throwaway bench's facts into.
  const vulcan = memoryWiki();
  const sweep = (edges) => reap({ cwd: root, trunks: async () => ({ trunk: "develop", lines: [] }), sources: [{ repo: mirror, roots: [benches] }], edges: () => edges, held: claimHeld, house: (streams) => seedStreams(vulcan, streams), out: () => {} });
  await sweep([]);
  equal(existsSync(bench), true);
  const exited = new Promise((resolve) => body.once("exit", resolve)); body.kill(); await exited;
  await sweep([{ dir: bench }]);
  equal(existsSync(bench), true);
  await sweep([{ dir: bench, returned: "lar:///done" }]);
  equal(existsSync(bench), false);
  await writeFile(join(source, "file"), "second\n"); git("-C", source, "add", "file"); git("-C", source, "commit", "-m", "second"); git("-C", source, "push", "origin", "develop");
  equal(git("-C", await provisionBench("bench/throwaway", opts), "rev-parse", "HEAD"), git("-C", source, "rev-parse", "HEAD"));
});

test("the mirror fetches when a watched head moved and rests when none moved", async (t) => {
  const { mirrorNeedsFetch, refreshMirror } = await import("./forge-launch.mjs");
  const { stat } = await import("node:fs/promises");
  equal(mirrorNeedsFetch({ develop: "a" }, { develop: "a" }), false);
  equal(mirrorNeedsFetch({ develop: "b" }, { develop: "a" }), true);
  equal(mirrorNeedsFetch({ develop: "a", "bench/x": "c" }, { develop: "a" }), true);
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
  const opts = { checkout, repos: join(root, "repos"), trunk: () => "develop" };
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

test("provisioning runs through the image's lares and offline store, never the unbuilt bench's own", async () => {
  const { provisionInvocation, imageLares } = await import("./forge-launch.mjs");
  const none = () => false, some = () => true;
  equal(imageLares({}, "/app/tools", some), "/app/packages/lares-cli/bin/lares.mjs");
  equal(imageLares({}, "/app/tools", none), "/usr/local/bin/lares");
  equal(imageLares({ LARES_BIN: "/x/lares" }, "/app/tools", none), "/x/lares");
  const { args, env } = provisionInvocation("/forge/benches/bench-1", "bench/a/b", { env: {}, here: "/app/tools", exists: some });
  equal(env.LARES_BIN, "/app/packages/lares-cli/bin/lares.mjs");
  equal(env.pnpm_config_store_dir, "/forge/benches/.pnpm-store");
  equal(env.pnpm_config_cache_dir, "/opt/forge-pnpm-cache");
  equal(env.LARES_BUILD_CACHE, "/forge/benches/.build-cache");
  equal(provisionInvocation("/forge/benches/bench-1", "bench/a/b", { env: { LARES_BUILD_CACHE: "/x/cache" }, here: "/app/tools", exists: some }).env.LARES_BUILD_CACHE, "/x/cache");
  deepStrictEqual(args.slice(1, 3), ["--holder", "forge-a-b"]);
  equal(args.at(-2), "--existing");
});

test("the forge carries doorsOnly to the cap as doors-only=true; a malformed one starts nothing", async () => {
  let seen = null;
  const result = await answer({ ...ask, doorsOnly: true }, async (args, deps) => {
    seen = args;
    deps.out(JSON.stringify({ ok: true, pid: 7 }));
  }, async () => ({ ok: true }), undefined, quiet);
  deepStrictEqual(seen, ["cap=claude-cli", "prompt=wake line", "cwd=/forge/benches/a", "model=model", "doors-only=true"]);
  equal(result.ok, true);
  let called = false;
  for (const bad of [{ doorsOnly: "yes" }]) equal((await answer({ ...ask, ...bad }, async () => { called = true; }, async () => ({ ok: true }))).code, "launch-ask-malformed");
  equal(called, false);
});

// ONE ENGINE (forge-engine): the readiness probes keep no typed timeout; the asker's own leaving ends a probe that never answers.
test("a probe that never answers ends where the asker leaves, naming its relation broken", async () => {
  const { readiness } = await import("./forge-launch.mjs");
  const left = new AbortController();
  const never = ({ signal }) => new Promise((_, reject) => signal.addEventListener("abort", () => reject(new Error("left")), { once: true }));
  const pending = readiness({ ground: never, door: async () => true, "launch caps": async () => true }, left.signal);
  left.abort();
  const out = await pending;
  equal(out.code, "forge-relation-broken"); equal(out.relation, "ground");
});
test("the probes keep no typed timeout figure", () => {
  const src = readFileSync(new URL("./forge-launch.mjs", import.meta.url), "utf8");
  const probes = src.slice(src.indexOf("const checks = {"), src.indexOf("export function readiness("));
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
  return { root, checkout, benches, repos, trunk: () => "develop" };
}

test("a retry adopts its own half-made bench and finishes the provisioning", async (t) => {
  const { provisionBench } = await import("./forge-launch.mjs");
  const { rejects, equal } = await import("node:assert/strict");
  const fx = await mirrorFixture(t, "half");
  let calls = 0;
  const opts = { ...fx, provision: async (bench) => {
    calls += 1;
    if (calls === 1) { await mkdir(join(bench, "node_modules")); throw new Error("timed out"); }
    await mkdir(join(bench, "packages", "lares-cli", "dist"), { recursive: true });
  } };
  await rejects(provisionBench("bench/half", opts), /timed out/);
  // a killed forge leaves the worktree linked: simulate by cutting without cleanup
  const { execFileSync: ex } = await import("node:child_process");
  const mid = await provisionBench("bench/half2", { ...fx, provision: async () => {} });
  const again = await provisionBench("bench/half2", { ...fx, provision: async (bench) => { await mkdir(join(bench, "node_modules")); await writeFile(join(bench, "node_modules", ".modules.yaml"), "x"); await mkdir(join(bench, "packages", "lares-cli", "dist"), { recursive: true }); } });
  equal(again, mid);
  equal(ex("git", ["-C", again, "status", "--short"], { encoding: "utf8" }).includes(".forge-owner"), false);
});

test("THE BUILD'S COLOUR NEVER REFUSES A WAKE: a red build wakes its body with the red's own words on the om; a failed install still refuses", async (t) => {
  const { provisionBench, benchRed, answer: wake } = await import("./forge-launch.mjs");
  const { answerFields } = await import("../packages/lararium-tw5/src/breath/breath-answers.ts");
  const fx = await mirrorFixture(t, "own-red");
  const words = "bench-build-failed: @lares/cli stood red: error TS2379";
  const red = { ...fx, provision: async () => { throw new Error(words); } };
  // A first wake on a red trunk, no commit of its own: the bench stands and the body wakes to the red.
  const bench = await provisionBench("bench/own", red);
  equal(benchRed(bench), words);
  // A second wake takes the same bench: uncommitted work of its own stays under the next body's hand.
  await writeFile(join(bench, "file"), "half a cure\n");
  equal(await provisionBench("bench/own", red), bench);
  equal(readFileSync(join(bench, "file"), "utf8"), "half a cure\n");
  // The om the forge answers carries the red's words, so the body reads them on its own stream.
  const receipt = await wake({ ...ask, branch: "bench/own" }, async (_args, deps) => { deps.out(JSON.stringify({ ok: true, pid: 42 })); }, async () => ({ ok: true }), (branch) => provisionBench(branch, red), quiet);
  equal(receipt.bench, bench);
  ok(answerFields({ ask }, receipt).why.includes("TS2379"));
  // A build that reads green again clears the words.
  const green = async (b) => { await mkdir(join(b, "node_modules"), { recursive: true }); await writeFile(join(b, "node_modules", ".modules.yaml"), "x"); await mkdir(join(b, "packages", "lares-cli", "dist"), { recursive: true }); };
  equal(await provisionBench("bench/own", { ...fx, provision: green }), bench);
  equal(benchRed(bench), null);
  await rejects(provisionBench("bench/other", { ...fx, provision: async () => { throw new Error("bench-install-failed: the store lacks a package"); } }), /bench-install-failed/);
});

test("A BEARING FINDS ITS BENCH BY THE NAME THE FORGE GAVE IT: a bench whose head detached wakes again with its work, and no second bench gets cut", async (t) => {
  const { provisionBench } = await import("./forge-launch.mjs");
  const fx = await mirrorFixture(t, "detached");
  const built = async (b) => { await mkdir(join(b, "node_modules"), { recursive: true }); await writeFile(join(b, "node_modules", ".modules.yaml"), "x"); await mkdir(join(b, "packages", "lares-cli", "dist"), { recursive: true }); };
  const bench = await provisionBench("bench/pet/head.comes.loose", { ...fx, provision: built });
  execFileSync("git", ["-C", bench, "checkout", "-q", "--detach"]);
  await writeFile(join(bench, "file"), "work no commit holds\n");
  equal(await provisionBench("bench/pet/head.comes.loose", { ...fx, provision: built }), bench);
  equal(readFileSync(join(bench, "file"), "utf8"), "work no commit holds\n");
  // Another hand pushes newer work to the branch while the bench rests: the next wake takes it, and never over an unsaved file.
  const origin = execFileSync("git", ["-C", bench, "remote", "get-url", "origin"], { encoding: "utf8" }).trim();
  const git = (...args) => execFileSync("git", ["-C", bench, "-c", "user.email=test@example.invalid", "-c", "user.name=test", ...args], { encoding: "utf8" }).trim();
  const pushed = async (name) => {
    const blob = execFileSync("git", ["-C", bench, "hash-object", "-w", "--stdin"], { input: `newer ${name}\n`, encoding: "utf8" }).trim();
    const kept = git("ls-tree", "HEAD").split("\n").filter((l) => !l.endsWith(`\t${name}`)).join("\n");
    const tree = execFileSync("git", ["-C", bench, "mktree"], { input: `${kept}\n100644 blob ${blob}\t${name}\n`, encoding: "utf8" }).trim();
    const commit = git("commit-tree", tree, "-p", "HEAD", "-m", `newer ${name}`);
    git("push", "-q", origin, `${commit}:refs/heads/bench/pet/head.comes.loose`);
    return commit;
  };
  const newer = await pushed("other");
  equal(await provisionBench("bench/pet/head.comes.loose", { ...fx, provision: built }), bench);
  equal(git("rev-parse", "HEAD"), newer);
  await pushed("file");
  equal(await provisionBench("bench/pet/head.comes.loose", { ...fx, provision: built }), bench);
  equal(git("rev-parse", "HEAD"), newer);
  equal(readFileSync(join(bench, "file"), "utf8"), "work no commit holds\n");
});

test("A BENCH WHOSE DIRECTORY LEFT HOLDS NO BRANCH: the next wake cuts a fresh bench on the same branch, its commits whole", async (t) => {
  const { provisionBench } = await import("./forge-launch.mjs");
  const fx = await mirrorFixture(t, "vanished");
  const built = async (b) => { await mkdir(join(b, "node_modules"), { recursive: true }); await writeFile(join(b, "node_modules", ".modules.yaml"), "x"); await mkdir(join(b, "packages", "lares-cli", "dist"), { recursive: true }); };
  const first = await provisionBench("bench/pet/dir.leaves.whole", { ...fx, provision: built });
  execFileSync("git", ["-C", first, "-c", "user.email=test@example.invalid", "-c", "user.name=test", "commit", "-q", "--allow-empty", "-m", "work"]);
  const head = execFileSync("git", ["-C", first, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  await rm(first, { recursive: true, force: true });
  const second = await provisionBench("bench/pet/dir.leaves.whole", { ...fx, provision: built });
  ok(second !== first);
  equal(execFileSync("git", ["-C", second, "rev-parse", "HEAD"], { encoding: "utf8" }).trim(), head);
  equal(execFileSync("git", ["-C", second, "rev-parse", "--abbrev-ref", "HEAD"], { encoding: "utf8" }).trim(), "bench/pet/dir.leaves.whole");
});

test("a failed setup speaks its own words, the floor's record aside", async () => {
  const { setupWords } = await import("./forge-launch.mjs");
  equal(setupWords({ message: "node exited 1", stderr: "noise\nbench-build-failed: @lares/cli stood red: $ tsc\nerror TS2379\nfloor: RED run=1\n" }), "bench-build-failed: @lares/cli stood red: $ tsc\nerror TS2379");
  equal(setupWords({ message: "node exited 1", stderr: "" }), "node exited 1");
});

test("provisioning runs outside the mirror lock, so a second branch cuts while the first installs", async (t) => {
  const { provisionBench } = await import("./forge-launch.mjs");
  const { equal, match } = await import("node:assert/strict");
  const fx = await mirrorFixture(t, "free");
  let release; const gate = new Promise((r) => { release = r; });
  let entered; const inside = new Promise((r) => { entered = r; });
  const slow = provisionBench("bench/slow", { ...fx, provision: async () => { entered(); await gate; } });
  await inside;
  const quick = await provisionBench("bench/quick", { ...fx, provision: async () => {} });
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
  const first = provisionBench("bench/joined", opts);
  await inside;
  const second = provisionBench("bench/joined", opts);
  release();
  equal(await second, await first);
  equal(runs, 1);
});

// NO CLOCK DECIDES WHO HOLDS AN ACT (FORGE-LAUNCH READS HALF PONO, item 1): an owner record names pid, the kernel's start tick and
// the host; the same pid under another start tick reads dead, a foreign host names a forge container a raise or a reboot already
// replaced, and no age clears anything.
test("owner liveness reads the kernel's word, never an age: a recycled pid and a replaced container read dead, an unreadable record stays", async () => {
  const { ownerLives } = await import("./forge-launch.mjs");
  const { ownerRecord } = await import("./shore-hand.mjs");
  const { processLives, startOf } = await import("../packages/lararium-mesh/src/owner-lives.ts");
  const { hostname } = await import("node:os");
  const me = JSON.parse(ownerRecord("h", process.pid));
  equal(me.start, startOf(process.pid));
  equal(ownerLives(ownerRecord("h", process.pid), { host: "h" }), true);
  equal(ownerLives(JSON.stringify({ pid: process.pid, start: "1", host: "h" }), { host: "h" }), false, "a recycled pid under another start tick reads dead");
  equal(ownerLives(JSON.stringify({ pid: 999999999, start: null, host: "h" }), { host: "h" }), false);
  equal(ownerLives(JSON.stringify({ pid: process.pid, start: startOf(process.pid), host: "elsewhere" }), { host: "h", probe: () => { throw new Error("probed"); } }), false, "a replaced forge container holds nothing, whatever pid its record names");
  equal(ownerLives("half-written", { host: "h" }), true);
  equal(processLives(process.pid, startOf(process.pid)), true);
  equal(typeof hostname(), "string");
  const src = readFileSync(new URL("./forge-launch.mjs", import.meta.url), "utf8");
  ok(!/STALE_MS|ageOf|mtimeMs|randomUUID\(\)}`;\s*$/m.test(src.slice(src.indexOf("const HOST"), src.indexOf("// The mirror lock"))));
});

test("a mirror lock left by a dead owner clears; a live peer's lock holds its waiter with no deadline, names its holder once, and frees the waiter on its release", async (t) => {
  const { withMirrorLock } = await import("./forge-launch.mjs");
  const { equal, match, deepEqual } = await import("node:assert/strict");
  const root = await mkdtemp(join(tmpdir(), "forge-lock-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const mirror = join(root, "m.git");
  await mkdir(`${mirror}.lock`); await writeFile(join(`${mirror}.lock`, "owner"), JSON.stringify({ pid: 999999999, start: null, host: "h" }));
  equal(await withMirrorLock(mirror, async () => "ran", { host: "h" }), "ran");
  // The pace stands far past the test's life: only the lock's own file event can move the waiter. The peer lives in another
  // process (pid 4243, the probe reads it live); a sibling act of this very image waits under its own name (the test below).
  await mkdir(`${mirror}.lock`); await writeFile(join(`${mirror}.lock`, "owner"), `${JSON.stringify({ pid: 4243, start: "9", host: "h" })}#a-peer`);
  const said = [];
  let settled = false;
  const waiter = withMirrorLock(mirror, async () => "second", { host: "h", paceMs: 600_000, probe: () => true, say: (line) => said.push(line) }).finally(() => { settled = true; });
  await new Promise((r) => setTimeout(r, 300));
  equal(settled, false, "a live holder's lock refuses no waiter by elapsed time");
  equal(said.length, 1, "the waiter names its holder once");
  match(said[0], /waits on its holder \(pid 4243, start tick 9, host h\)/);
  await rm(`${mirror}.lock`, { recursive: true, force: true });
  equal(await waiter, "second", "the holder's release moves the waiter, by the lock's own event");
  deepEqual(said.length, 1);
});

// Live evidence (2026-12-23): a reboot replaced the forge container while its lock stood; every bench and crest then waited on
// `pid 7, host ebe92bafaff8`, a container already gone, and the forge landed nothing.
test("a lock a replaced forge container left clears at the next take, naming no holder", async (t) => {
  const { withMirrorLock } = await import("./forge-launch.mjs");
  const { equal, deepEqual } = await import("node:assert/strict");
  const root = await mkdtemp(join(tmpdir(), "forge-lock-replaced-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const mirror = join(root, "m.git"), said = [];
  await mkdir(`${mirror}.lock`); await writeFile(join(`${mirror}.lock`, "owner"), `${JSON.stringify({ pid: 7, start: "17863059", host: "ebe92bafaff8" })}#gone`);
  const late = new Promise((r) => setTimeout(r, 2_000, "still waiting").unref());
  equal(await Promise.race([withMirrorLock(mirror, async () => "ran", { host: "78361949b8b1", say: (line) => said.push(line) }), late]), "ran");
  deepEqual(said, []);
});

test("a sibling act of this one image waits its turn under its own name, once per mirror: it never names its own image a holder", async (t) => {
  const { withMirrorLock } = await import("./forge-launch.mjs");
  const { equal, match, doesNotMatch } = await import("node:assert/strict");
  const root = await mkdtemp(join(tmpdir(), "forge-lock-turn-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const mirror = join(root, "m.git");
  const said = [];
  // Live evidence (forge log 2026-12-18): every sibling take logged `waits on its holder (pid 7 …)`, pid 7 the forge itself.
  for (const round of [1, 2, 3]) {
    let inner;
    const holder = withMirrorLock(mirror, () => new Promise((r) => { inner = r; }), { host: "h" });
    await new Promise((r) => setTimeout(r, 30));
    const waiter = withMirrorLock(mirror, async () => round, { host: "h", paceMs: 600_000, say: (line) => said.push(line) });
    await new Promise((r) => setTimeout(r, 30));
    inner(); await holder;
    equal(await waiter, round, "the sibling's release moves the waiter");
  }
  equal(said.length, 1, "a sibling wait names itself once per mirror, never once per take");
  match(said[0], /^bench-mirror-turn: /);
  doesNotMatch(said[0], /waits on its holder/);
});

test("a holder that dies holding the lock frees the waiter at the next read of the kernel's word; no clock refuses", async (t) => {
  const { withMirrorLock } = await import("./forge-launch.mjs");
  const { equal } = await import("node:assert/strict");
  const root = await mkdtemp(join(tmpdir(), "forge-lock-dies-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const mirror = join(root, "m.git");
  await mkdir(`${mirror}.lock`); await writeFile(join(`${mirror}.lock`, "owner"), JSON.stringify({ pid: 4242, start: "7", host: "h" }));
  let alive = true;
  const waiter = withMirrorLock(mirror, async () => "after", { host: "h", paceMs: 20, say: () => {}, probe: () => alive });
  await new Promise((r) => setTimeout(r, 100));
  alive = false;
  equal(await waiter, "after");
});

test("the mirror lock's wait carries no deadline: no waitMs, no poll, no busy refusal stands in its source", () => {
  const src = readFileSync(new URL("./forge-launch.mjs", import.meta.url), "utf8");
  const body = src.slice(src.indexOf("export async function withMirrorLock"), src.indexOf("// Decision: the mirror fetches"));
  ok(!/waitMs|pollMs|deadline|Date\.now|bench-mirror-busy/.test(body), body);
});

test("the hold never waits on itself: a lock its own process's prior image left (same pid, start tick, host; a word this image never took) clears, and a nested take re-enters", async (t) => {
  const { withMirrorLock } = await import("./forge-launch.mjs");
  const { ownerRecord } = await import("./shore-hand.mjs");
  const { equal } = await import("node:assert/strict");
  const root = await mkdtemp(join(tmpdir(), "forge-lock-self-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const mirror = join(root, "m.git");
  // An execve keeps the pid and the start tick, so the image before it reads alive by the kernel's word; its lock words carry a nonce no image now holds.
  await mkdir(`${mirror}.lock`); await writeFile(join(`${mirror}.lock`, "owner"), `${ownerRecord("h")}#an-image-before-the-execve`);
  const said = [];
  equal(await withMirrorLock(mirror, async () => "ran", { host: "h", paceMs: 600_000, say: (line) => said.push(line) }), "ran", "a prior image's lock never holds its own process");
  equal(said.length, 0, "the self-wait never names itself as a holder");
  equal(await withMirrorLock(mirror, () => withMirrorLock(mirror, async () => "inner", { host: "h", paceMs: 600_000 }), { host: "h", paceMs: 600_000 }), "inner", "a take nested inside its own hold re-enters");
});

test("the launcher re-execs only once its mirror holds drain and its git children end: no hold crosses an execve, no git child turns zombie under it", async (t) => {
  const { withMirrorLock, mirrorHoldsDrain, liveGitChildren } = await import("./forge-launch.mjs");
  const { equal, ok: truthy } = await import("node:assert/strict");
  const { spawn } = await import("node:child_process");
  const root = await mkdtemp(join(tmpdir(), "forge-lock-exec-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const mirror = join(root, "m.git");
  let inner;
  const holder = withMirrorLock(mirror, () => new Promise((r) => { inner = r; }), { host: "h" });
  await new Promise((r) => setTimeout(r, 50));
  let drained = false;
  const drain = mirrorHoldsDrain({ paceMs: 20 }).then(() => { drained = true; });
  await new Promise((r) => setTimeout(r, 100));
  equal(drained, false, "a held mirror lock holds the re-exec");
  inner(); await holder; await drain;
  equal(drained, true, "the release opens the re-exec");
  const git = spawn("git", ["hash-object", "--stdin"], { stdio: ["pipe", "ignore", "ignore"] });
  await new Promise((r) => git.once("spawn", r));
  truthy(liveGitChildren().includes(git.pid), "a running git child reads live under the launcher");
  let quiet = false;
  const quieted = mirrorHoldsDrain({ paceMs: 20 }).then(() => { quiet = true; });
  await new Promise((r) => setTimeout(r, 100));
  equal(quiet, false, "a running git child holds the re-exec");
  git.stdin.end(); await new Promise((r) => git.once("exit", r)); await quieted;
  equal(liveGitChildren().includes(git.pid), false);
});

test("the drain names a child that stays, once, and waits for its end however many looks it takes", async () => {
  const { mirrorHoldsDrain } = await import("./forge-launch.mjs");
  const lines = [];
  let looks = 0;
  await mirrorHoldsDrain({ paceMs: 1, children: () => (++looks < 40 ? [{ pid: 43210, command: "node slow-worker.mjs", start: "1" }] : []), say: line => lines.push(line) });
  equal(looks, 40);
  // A walk that starts a fresh read at every look never holds the drain past the children it began with.
  let pid = 1;
  await mirrorHoldsDrain({ paceMs: 1, children: () => [{ pid: ++pid, command: "node lares.mjs get", start: "2" }, ...(pid < 9 ? [{ pid: 1, command: "git fetch", start: "1" }] : [])], say: () => {} });
  equal(pid, 9, "the first child's end ends the drain");
  equal(lines.length, 1);
  ok(lines[0].includes("43210") && lines[0].includes("node slow-worker.mjs"));
});

test("a re-exec waits for a short node child and leaves no zombie", async (t) => {
  const { spawn } = await import("node:child_process");
  const root = await mkdtemp(join(tmpdir(), "forge-reexec-child-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const script = join(root, "parent.mjs");
  const launcher = new URL("./forge-launch.mjs", import.meta.url).href;
  await writeFile(script, `import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { mirrorHoldsDrain } from ${JSON.stringify(launcher)};
if (!process.env.REEXEC_CHILD) {
  // clockless: E — the child exits on its own; the delay only makes it overlap the drain.
  const child = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 300)'], { stdio: 'ignore' });
  await new Promise(r => child.once('spawn', r));
  await mirrorHoldsDrain({ paceMs: 10 });
  process.execve(process.execPath, [process.execPath, process.argv[1]], { ...process.env, REEXEC_CHILD: String(child.pid) });
} else {
  // clockless: E — give an undrained child time to exit before inspecting the kernel's state.
  await new Promise(r => setTimeout(r, 500));
  let state = 'gone'; try { state = readFileSync('/proc/' + process.env.REEXEC_CHILD + '/stat', 'utf8').split(') ')[1][0]; } catch {}
  console.log(state);
}`);
  const child = spawn(process.execPath, [script], { stdio: ["ignore", "pipe", "pipe"] });
  let out = "", err = ""; child.stdout.on("data", b => out += b); child.stderr.on("data", b => err += b);
  const code = await new Promise(r => child.on("close", r));
  equal(code, 0, err);
  equal(out.trim(), "gone", `child state after re-exec: ${out} ${err}`);
});

test("a child an earlier image left rests a zombie no handle reaps, and the next drain ends all the same", async (t) => {
  const { spawn } = await import("node:child_process");
  const root = await mkdtemp(join(tmpdir(), "forge-reexec-left-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const script = join(root, "parent.mjs");
  await writeFile(script, `import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
if (!process.env.LEFT_CHILD) {
  const child = spawn(process.execPath, ['-e', 'process.stdin.resume(); process.stdin.on("end", () => process.exit())'], { stdio: ['pipe', 'ignore', 'ignore'] });
  await new Promise(r => child.once('spawn', r));
  process.execve(process.execPath, [process.execPath, process.argv[1]], { ...process.env, LEFT_CHILD: String(child.pid) });
} else {
  const { mirrorHoldsDrain } = await import(${JSON.stringify(new URL("./forge-launch.mjs", import.meta.url).href)});
  const state = () => { try { return readFileSync('/proc/' + process.env.LEFT_CHILD + '/stat', 'utf8').split(') ')[1][0]; } catch { return 'gone'; } };
  while (state() !== 'Z' && state() !== 'gone') await new Promise(r => setImmediate(r));
  await mirrorHoldsDrain({ paceMs: 1 });
  console.log(state());
}`);
  const child = spawn(process.execPath, [script], { stdio: ["ignore", "pipe", "pipe"], timeout: 20_000 });
  let out = "", err = ""; child.stdout.on("data", (b) => out += b); child.stderr.on("data", (b) => err += b);
  equal(await new Promise((r) => child.on("close", r)), 0, err);
  equal(out.trim(), "Z", err);
});

test("a running wake supervisor becomes an orphan and does not hold the drain", async (t) => {
  const { mirrorHoldsDrain, childProcesses } = await import("./forge-launch.mjs");
  const { fork } = await import("node:child_process");
  const root = await mkdtemp(join(tmpdir(), "forge-supervisor-parent-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const worker = join(root, "worker.mjs"), pidFile = join(root, "pid"), doneFile = join(root, "done");
  const supervisor = new URL("./forge-wake-supervisor.mjs", import.meta.url).href;
  await writeFile(worker, `import { writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { runSupervisor } from ${JSON.stringify(supervisor)};
process.once('message', ({ open }) => {
  writeFileSync(open.pidFile, String(process.pid));
  void runSupervisor(open, { pin: open.pin, act: async (_open, _put, { hold }) => {
    // clockless: E — the body ends by itself after the bridge has exited.
    const body = spawn(process.execPath, ['-e', 'setTimeout(() => process.exit(7), 1000)'], { stdio: 'ignore' });
    const code = await new Promise(resolve => body.once('exit', resolve));
    writeFileSync(open.doneFile, String(code));
    hold()();
  }});
});`);
  const bridge = fork(new URL("./forge-wake-supervisor.mjs", import.meta.url), ["--bridge", worker], { stdio: ["ignore", "ignore", "pipe", "ipc"] });
  let err = ""; bridge.stderr.on("data", b => err += b);
  const ready = new Promise((resolve, reject) => { bridge.once("message", resolve); bridge.once("error", reject); });
  const closed = new Promise(resolve => bridge.once("exit", (code, signal) => resolve({ code, signal })));
  bridge.send({ open: { pidFile, doneFile, pin: root, title: "fixture" } });
  await ready;
  const pid = Number(await readFile(pidFile, "utf8"));
  let completed = false;
  t.after(() => { if (!completed) try { process.kill(pid, "SIGTERM"); } catch {} });
  deepStrictEqual(await closed, { code: 0, signal: null }, err);
  equal(childProcesses().some(child => child.pid === pid), false);
  const status = await readFile(`/proc/${pid}/status`, "utf8");
  ok(!status.includes(`PPid:\t${process.pid}\n`), status);
  let named = [];
  await mirrorHoldsDrain({ paceMs: 1, say: line => named.push(line) });
  equal(named.some(line => line.includes(String(pid))), false);
  let result;
  for (let n = 0; n < 200; n++) {
    try { result = await readFile(doneFile, "utf8"); break; } catch (error) { if (error.code !== "ENOENT") throw error; }
    // clockless: E — pace observations of the fixture's exit record.
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  equal(result, "7", "the reparented supervisor hears the body's exit");
  completed = true;
});

test("a slow holder never deletes its successor's lock, and a lock lands whole with its owner", async (t) => {
  const { withMirrorLock } = await import("./forge-launch.mjs");
  const { ownerRecord } = await import("./shore-hand.mjs");
  const { match } = await import("node:assert/strict");
  const root = await mkdtemp(join(tmpdir(), "forge-lock2-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const mirror = join(root, "m.git"), lock = `${mirror}.lock`;
  await withMirrorLock(mirror, async () => {
    match(await readFile(join(lock, "owner"), "utf8"), /"start"/);
    await rm(lock, { recursive: true }); await mkdir(lock); await writeFile(join(lock, "owner"), `${ownerRecord("h", process.pid)}#succ`);
  }, { host: "h" });
  match(await readFile(join(lock, "owner"), "utf8"), /succ/);
});


test("a bench its owner still provisions stays held; a dead owner's half-made bench and a bench with no install stamp rebuild", async (t) => {
  const { provisionBench } = await import("./forge-launch.mjs");
  const { ownerRecord } = await import("./shore-hand.mjs");
  const { equal, rejects, match } = await import("node:assert/strict");
  const fx = await mirrorFixture(t, "owner");
  // built-looking but no install stamp: rebuilt, not adopted as is
  const first = await provisionBench("bench/stamp", { ...fx, provision: async (b) => { await mkdir(join(b, "node_modules")); await mkdir(join(b, "packages", "lares-cli", "dist"), { recursive: true }); } });
  let rebuilt = 0;
  equal(await provisionBench("bench/stamp", { ...fx, provision: async () => { rebuilt += 1; } }), first);
  equal(rebuilt, 1);
  // a live foreign owner marker (another process on this host) holds the bench
  await writeFile(join(first, ".forge-owner"), ownerRecord((await import("node:os")).hostname(), process.pid));
  await rejects(provisionBench("bench/stamp", { ...fx, provision: async () => {} }), (e) => { match(e.message, /bench-branch-held/); match(e.message, /Cure:/); return true; });
  // a dead owner frees it
  const dead = (await import("node:child_process")).spawnSync(process.execPath, ["-e", "0"]);
  await writeFile(join(first, ".forge-owner"), ownerRecord((await import("node:os")).hostname(), dead.pid, null));
  equal(await provisionBench("bench/stamp", { ...fx, provision: async () => { rebuilt += 1; } }), first);
  equal(rebuilt, 2);
});

test("launch caps read per body: a forge with no hands stands healthy, and a summons there refuses by the cap's name", async () => {
  const { readiness } = await import("./forge-launch.mjs");
  const base = { ground: async () => true, door: async () => true };
  const some = await readiness({ ...base, "launch caps": async () => ({ "claude-cli": false, "codex-cli": true, "copilot-cli": false }) });
  equal(some.ok, true);
  deepStrictEqual(some.bodies, { "claude-cli": false, "codex-cli": true, "copilot-cli": false });
  // HEALTH READS THE FORGE AND ITS DOOR, NEVER A HAND (operator ruling 2026-12-18): a scratch forge with no login and no binary
  // stands healthy, its bodies map naming each lack, as a dark forge never blocks.
  const lacks = { "claude-cli": "no login rests at /home/forge/.claude/.credentials.json", "codex-cli": "`codex` resolves on no PATH entry of the forge", "copilot-cli": "`copilot` resolves on no PATH entry of the forge" };
  const none = await readiness({ ...base, "launch caps": async () => lacks });
  equal(none.ok, true);
  deepStrictEqual(none.bodies, lacks);
  let started = 0;
  const refused = await answer({ ...ask, cap: "codex-cli" }, async () => { started++; }, async () => none, undefined, async (r) => r);
  equal(refused.code, "forge-body-broken");
  equal(refused.cap, "codex-cli");
  ok(refused.message.includes("`codex` resolves on no PATH entry"), refused.message);
  equal(started, 0);
});

test("a wake for a silent body refuses by that body's name; a wake for an answering body starts", async () => {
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

test("while the door stands absent the forge waits silent: one line, no ground probe, no reconcile, however many reads", async () => {
  const { doorKeeper } = await import("./forge-launch.mjs");
  const said = []; let probes = 0, wakes = 0, open = false;
  const door = doorKeeper({ alive: async () => open, ground: async () => { probes++; return { ok: true }; }, wake: async () => { wakes++; }, say: (line) => said.push(line) });
  for (let i = 0; i < 5; i++) await door.read();
  equal(said.length, 1, said.join(" | "));
  ok(said[0].includes("door stands absent"));
  equal(probes, 0); equal(wakes, 0);
  open = true;
  await door.read({ stood: true });
  equal(probes, 1, "the return reads the ground once");
  equal(wakes, 1, "and reconciles once");
  await door.read();
  equal(wakes, 1, "a door that stays up wakes nothing more");
  await door.read({ stood: true });
  equal(wakes, 2, "a socket that stood anew (a rude kill and return) reconciles again");
});

test("a ground broken under an answering door names itself once with its cure and waits for the next door event; no exit", async () => {
  const { doorKeeper } = await import("./forge-launch.mjs");
  const said = []; let wakes = 0;
  const readings = [{ ok: false, relation: "ground", cure: "up -d --force-recreate forge-node" }, { ok: false, relation: "ground", cure: "up -d --force-recreate forge-node" }, { ok: true }];
  const door = doorKeeper({ alive: async () => true, ground: async () => readings.shift(), wake: async () => { wakes++; }, record: async () => {}, say: (line) => said.push(line) });
  await door.read(); await door.read({ stood: true });
  equal(said.length, 1); ok(said[0].includes("ground stands broken") && said[0].includes("force-recreate"));
  equal(wakes, 0);
  await door.read({ stood: true });
  equal(wakes, 1);
  equal(door.up, true);
});

test("a sweep runs only where the door answers; an absent door turns it into one silent-after-once door read", async () => {
  const { doorKeeper } = await import("./forge-launch.mjs");
  const said = []; let swept = 0, open = false;
  const door = doorKeeper({ alive: async () => open, ground: async () => ({ ok: true }), wake: async () => {}, say: (line) => said.push(line) });
  for (let i = 0; i < 3; i++) equal(await door.sweep(async () => { swept++; }), false);
  await new Promise((r) => setImmediate(r));
  equal(swept, 0, "no reap shells lares against an absent door");
  equal(said.length, 1);
  open = true;
  await door.sweep(async () => { swept++; });
  equal(swept, 1);
});

test("the door watch hears the socket name move in its rendezvous dir, and waits on the parent until that dir stands", async (t) => {
  const { watchDoor } = await import("./forge-launch.mjs");
  const root = await mkdtemp(join(tmpdir(), "forge-door-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const dir = join(root, "lares-1000"), socket = join(dir, "abc.sock");
  let heard = 0;
  const watcher = watchDoor(socket, () => { heard++; });
  t.after(() => watcher.close());
  const until = async (n) => { for (let i = 0; i < 200 && heard < n; i++) await new Promise((r) => setTimeout(r, 10)); };
  await mkdir(dir);
  await until(1);
  ok(heard >= 1, "the rendezvous dir standing wakes a door read");
  const before = heard;
  await writeFile(join(dir, "other.json"), "{}");
  await writeFile(socket, "");
  await until(before + 1);
  ok(heard > before, "the socket's own name wakes a door read");
});

test("the forge holds no clock of its own: no ground hold, no timed rest, no self-exit", () => {
  const source = readFileSync(new URL("./forge-launch.mjs", import.meta.url), "utf8");
  ok(!/GROUND_HOLD_MS|watchGround|groundWatch|process\.exit\(/.test(source));
  ok(!/rest\(30_000\)/.test(source));
});

// THE SMITHY WEARS ONLY ITS OWN ROOM (operator, 2026-12-08): the forge binds the door volume, the lock, the library mirrors, its
// benches and ONE projection, the forge realm whole; no hearth, no sensoriums, no config, no other projection, and no port.
test("the compose forge binds no hearth, no sensoriums, no config, no library, no face and no realm but realms/forge, and opens no port", () => {
  const compose = readFileSync(new URL("../docker-compose.surface.yml", import.meta.url), "utf8");
  const forge = compose.split("\n  forge-node:\n")[1].split(/\n  [a-z][a-z-]*:\s*(?:&[^\n]*)?\n/)[0];
  for (const anchor of ["*house-hearth", "*house-sensoriums", "*house-config", "*house-faces", "*house-realms", "*house-library"]) ok(!forge.includes(anchor), `the forge binds ${anchor}`);
  ok(!/target: \/lar\/(hearth|sensoriums|config|library)\b/.test(forge), "the forge names a house target by hand");
  const owners = [...forge.matchAll(/target: (\/lar\/(?:faces|realms)\S*)/g)].map((m) => m[1]);
  deepStrictEqual(owners, ["/lar/realms/forge"]);
  ok(/source: \$\{LARES_HOUSE:\?[^}]*\}\/realms\/forge\n/.test(forge), "the realm binds from the house's own realms/");
  ok(/target: \/lar\/lock\b/.test(forge) && /target: \/forge\/benches\b/.test(forge) && /source: lares-rendezvous\n\s+target: \/tmp\/lares-\$\{LARES_UID:-1000\}\n/.test(forge));
  ok(!/\bports:|4789/.test(forge), "the forge opens a port");
  // Spirits have network (vulcan-benches): a Codex body's danger-full-access (summon-launch.test) holds the network the forge
  // holds, so the forge service never walls it off.
  ok(!/network_mode:\s*none/.test(forge), "the forge holds no network");
});

/** A stream's wake line on the bearing `<pet>.crosses.<term>`: no `#<n>`, the bearing tells two streams of one pet apart. */
const wakeOf = (pet, term) => `lares spirit om ${pet} stream=lar:///ha.ka.ba/shrine/spirit/${pet}/${pet}.crosses.${term}`;
const started = async (_args, deps) => { deps.out(JSON.stringify({ ok: true, pid: 42 })); };

test("each worker arm cuts its own bearing's bench branch; a bench another body holds refuses by name and starts nothing", async () => {
  const asked = [];
  const cut = async (branch, opts) => {
    asked.push([branch, opts?.from]);
    if (branch === "bench/ferry/ferry.crosses.west") throw Object.assign(new Error("bench-branch-held: bench/ferry/ferry.crosses.west"), { held: true });
    return `/nowhere/${branch.replaceAll("/", "-")}`;
  };
  const east = await answer({ ...ask, prompt: wakeOf("ferry", "east"), branch: "bench/ferry/ferry.crosses.east" }, started, async () => ({ ok: true }), cut, quiet);
  equal(east.branch, "bench/ferry/ferry.crosses.east");
  const held = await answer({ ...ask, prompt: wakeOf("ferry", "west"), branch: "bench/ferry/ferry.crosses.west" }, started, async () => ({ ok: true }), cut, quiet);
  equal(held.code, "launch-bench-refused");
  deepStrictEqual(asked, [["bench/ferry/ferry.crosses.east", undefined], ["bench/ferry/ferry.crosses.west", undefined]]);
});

test("a read the busy vessel took but has not answered keeps the ground standing; any other failure still reads broken", async () => {
  const { waitExpired } = await import("./forge-launch.mjs");
  equal(waitExpired({ stderr: 'lares get: local verb "tiddler-get" — stopped waiting after 30000ms; outcome unknown.' }), true);
  equal(waitExpired({ stderr: "lares get: hearth-unmounted" }), false);
  equal(waitExpired(new Error("spawn lares ENOENT")), false);
});

// ── THE SHORE IS THE DOOR: asks land as records in the forge wiki, the forge reads them off its projection and answers by put ──
const edgeTid = (fields) => `${Object.entries(fields).map(([k, v]) => `${k}: ${v}`).join("\n")}\n\n`;
// THE SUMMONS IS THE STREAM (wake.burns.into-the-stream): the stream tiddler carries the msg fields and its breath, and rests in the forge wiki.
const EAST = "lar:///ha.ka.ba/shrine/spirit/ferry/ferry.crosses.east";
const EAST_FILE = "ha.ka.ba/shrine/spirit/ferry/ferry.crosses.east.tid";
const wakeMsg = { title: EAST, "msg-to": "lar://forge/ha.ka.ba/shrine/spirit/ferry/ferry.crosses.east", "msg-from": "hand", "caused-by": "hand@0123456789abcdef", listenable: "summons", subscribable: "om", place: "forge-node", breath: "ask", asked: "2026-12-09T00:00:00.000Z", cap: "claude-cli", cwd: "/home/forge", branch: "bench/ferry" };
/** The line the forge speaks for a stream resting in its own wiki: the address crosses as `lar://forge/…`. */
const forgeLineOf = (pet, term) => wakeOf(pet, term).replace("stream=lar:///", "stream=lar://forge/");

test("a wake launches its Claude body with every tool admitted", async () => {
  const { askOf } = await import("./forge-launch.mjs");
  const { tidFields } = await import("./shore-hand.mjs");
  for (const wake of [wakeMsg]) {
    const open = askOf(tidFields(edgeTid(wake)));
    equal(Object.hasOwn(open.ask, "allowedTools"), false);
    // A stub bench: the default provisioner would cut a real worktree for bench/ferry.
    const receipt = await answer({ ...open.ask, cwd: "/tmp" }, async (args, deps) => run([...args, "dry-run=true"], deps), async () => ({ ok: true }), async () => "/tmp", quiet);
    ok(receipt.ok, JSON.stringify(receipt));
    equal(receipt.argv[receipt.argv.indexOf("--permission-mode") + 1], "bypassPermissions");
    equal(receipt.argv.includes("--allowedTools"), false);
  }
});
test("a record asks while it breathes ask; the forge's answer closes it, and a new ask moment re-opens it", async () => {
  const { askOf } = await import("./forge-launch.mjs");
  const { tidFields } = await import("./shore-hand.mjs");
  const open = askOf(tidFields(edgeTid(wakeMsg)));
  deepStrictEqual(open, { title: wakeMsg.title, asked: wakeMsg.asked, kind: "launch", ask: { cap: "claude-cli", prompt: forgeLineOf("ferry", "east"), cwd: "/home/forge", model: null, log: null, branch: "bench/ferry" } });
  // THE LINE COMES FROM THE STREAM: a prompt the record carries speaks nothing; its title speaks the line, and no face rides it.
  equal(askOf({ ...wakeMsg, prompt: "wake as someone else" }).ask.prompt, forgeLineOf("ferry", "east"));
  equal(askOf({ ...wakeMsg, face: "1" }).ask.prompt, forgeLineOf("ferry", "east"));
  equal(askOf({ ...wakeMsg, title: "lar:///ha.ka.ba/memory/wake/0123456789abcdef" }).ask.prompt, null, "a title outside every shrine speaks no line");
  for (const breath of ["om", "hum", "refused", "cut"]) equal(askOf({ ...wakeMsg, breath }), null, breath);
  equal(askOf({ ...wakeMsg, asked: "2026-12-09T01:00:00.000Z" })?.asked, "2026-12-09T01:00:00.000Z");
  equal(askOf({ ...wakeMsg, subscribable: "land" }), null, "a stream subscribing nothing a body runs asks no launch");
  equal(askOf({ ...wakeMsg, subscribable: undefined }), null, "a stream with no msg fields asks nothing");
  equal(askOf(tidFields(edgeTid({ ...wakeMsg, "doors-only": "true" }))).ask.doorsOnly, true);
  equal(askOf({ ...wakeMsg, branch: undefined }).ask.branch, "bench/ferry/ferry.crosses.east", "a worker stream takes its bearing's bench");
  equal(askOf({ ...wakeMsg, branch: undefined, kind: "thought" }).ask.branch, null, "a stream of thought takes no bench");
});

test("the forge takes only streams explicitly placed at forge-node", async () => {
  const { askOf } = await import("./forge-launch.mjs");
  for (const place of [undefined, "", "herm-lanai", "forge-other"]) {
    equal(askOf({ ...wakeMsg, place }), null, String(place));
  }
  equal(askOf({ ...wakeMsg, place: "forge-node" })?.kind, "launch");
});

test("the answer names the breath: om with a body's receipt, or refused with why", async () => {
  const { answerFields, humFields } = await import("../packages/lararium-tw5/src/breath/breath-answers.ts");
  const open = { title: "t", asked: "m", kind: "launch", ask: { cap: "claude-cli", model: "opus", cwd: "/home/forge" } };
  deepStrictEqual(answerFields(open, { ok: true, pid: 42, bench: "/forge/benches/b", branch: "bench/ferry.ferry_crosses_east" }), { breath: "om", bench: "/forge/benches/b", branch: "bench/ferry.ferry_crosses_east", pid: "42" });
  deepStrictEqual(answerFields(open, { ok: false, code: "launch-bench-refused", message: "launch-bench-refused:  held" }), { breath: "refused", refused: "launch-bench-refused", why: "launch-bench-refused: held" });
  deepStrictEqual(humFields(0, null), { breath: "hum", exit: "code=0 signal=none" });
});

test("a refusal's residue burns at the next answer: om and hum unset refused and why in the same put, a refusal keeps its own", async () => {
  const { answerPutArgs } = await import("./shore-hand.mjs");
  const { answerFields, humFields, residueUnset } = await import("../packages/lararium-tw5/src/breath/breath-answers.ts");
  const open = { title: "t", asked: "m", kind: "launch", ask: { cwd: "/home/forge" } };
  const om = answerFields(open, { ok: true, pid: 42, bench: "/forge/benches/b" });
  deepStrictEqual(residueUnset(om), ["refused", "why"]);
  deepStrictEqual(residueUnset(humFields(0, null)), ["refused", "why", "wires", "stood"], "the launcher's om laid the wires; a body's end takes them up");
  // A hum that names its own why (the porch's spawn error) keeps it, and burns only the refusal.
  deepStrictEqual(residueUnset({ ...humFields(1, null), why: "spawn ENOENT" }), ["refused", "wires", "stood"]);
  deepStrictEqual(residueUnset(answerFields(open, { ok: false, code: "x", message: "y" })), ["wires", "stood"], "a launch that started nobody leaves no wire laid");
  deepStrictEqual(residueUnset({ breath: "ask" }), []);
  deepStrictEqual(answerPutArgs("t", "forge", om), ["put", "title=lar://forge/#t", `fields=${JSON.stringify(om)}`, "unset=refused,why"]);
  deepStrictEqual(answerPutArgs("t", "forge", { breath: "refused", refused: "x", why: "y" }), ["put", "title=lar://forge/#t", `fields=${JSON.stringify({ breath: "refused", refused: "x", why: "y" })}`, "unset=wires,stood"]);
});

test("the keeper reads every record breathing ask off the shore, acts once per ask moment, and frees a title the shore stops showing", async (t) => {
  const { forgeKeeper, openAsks, asksMoved } = await import("./forge-launch.mjs");
  const shore = await mkdtemp(join(tmpdir(), "forge-shore-"));
  t.after(() => rm(shore, { recursive: true, force: true }));
  await mkdir(join(shore, "ha.ka.ba/shrine/spirit/ferry"), { recursive: true });
  await mkdir(join(shore, "ha.ka.ba/memory/summons"), { recursive: true });
  await mkdir(join(shore, "ha.ka.ba/forge/synthetic-dream-machine"), { recursive: true });
  const file = join(shore, EAST_FILE);
  await writeFile(file, edgeTid(wakeMsg));
  // The shrine's root and a stream with no msg fields rest beside it and ask nothing.
  await writeFile(join(shore, "ha.ka.ba/shrine/spirit/ferry.tid"), edgeTid({ title: "lar:///ha.ka.ba/shrine/spirit/ferry", breath: "ask" }));
  await writeFile(join(shore, "ha.ka.ba/shrine/spirit/ferry/notes.tid"), edgeTid({ title: "lar:///ha.ka.ba/shrine/spirit/ferry/notes", breath: "ask" }));
  await writeFile(join(shore, "ha.ka.ba/forge/synthetic-dream-machine.tid"), edgeTid({ title: "lar:///ha.ka.ba/forge/synthetic-dream-machine", tags: "wake", breath: "ask" }));
  await writeFile(join(shore, "ha.ka.ba/memory/summons/x.tid"), edgeTid({ ...wakeMsg, title: "lar:///ha.ka.ba/memory/summons/x" }));
  deepStrictEqual((await openAsks(shore)).map((a) => a.title), [wakeMsg.title], "a record outside the ask places never reads as an ask");
  const acted = [];
  const keeper = forgeKeeper({ shore, act: async (ask) => { acted.push(`${ask.title}@${ask.asked}`); }, sweep: async () => {}, say: () => {} });
  await keeper.reconcile(); await keeper.reconcile();
  await new Promise((r) => setImmediate(r));
  deepStrictEqual(acted, [`${wakeMsg.title}@${wakeMsg.asked}`], "a lagging render never acts twice");
  await writeFile(file, edgeTid({ ...wakeMsg, breath: "om" }));
  await keeper.reconcile();
  equal(keeper.taken.size, 0);
  await writeFile(file, edgeTid({ ...wakeMsg, asked: "2026-12-09T02:00:00.000Z" }));
  await keeper.reconcile(); await new Promise((r) => setImmediate(r));
  deepStrictEqual(acted, [`${wakeMsg.title}@${wakeMsg.asked}`, `${wakeMsg.title}@2026-12-09T02:00:00.000Z`]);
  equal(asksMoved(EAST_FILE), true);
  equal(asksMoved("ha.ka.ba/memory/wake/0123456789abcdef.tid"), false, "the wake shore burned");
  equal(asksMoved("ha.ka.ba/memory/summons/0123456789abcdef.tid"), false);
  equal(asksMoved("ha.ka.ba/forge/synthetic-dream-machine/shard/tools/x.tid"), false);
});

test("the shore refreshes key state before each pass: land waits for ready while launch remains admitted", async () => {
  const { forgeKeeper } = await import("./forge-launch.mjs");
  let key = "empty", refreshes = 0;
  const asks = [
    { title: "land", asked: "1", kind: "land" },
    { title: "launch", asked: "1", kind: "launch" },
  ];
  const acted = [];
  const keeper = forgeKeeper({
    records: async () => asks,
    select: (ask) => ask,
    refresh: () => { if (++refreshes === 2) key = "ready"; },
    admits: (ask) => ask.kind !== "land" || key === "ready" || key === "unset",
    act: async (ask) => { acted.push(ask.kind); },
    sweep: async () => {}, say: () => {},
  });
  await keeper.reconcile();
  deepStrictEqual(acted, ["launch"], "the empty key leaves only the landing untaken");
  await keeper.reconcile();
  deepStrictEqual(acted, ["launch", "land"], "the next pass refreshes first and takes the landing");
});

test("an ask that lands with no file event answers at the door's return: the return runs the keeper's reconcile", async (t) => {
  const { forgeKeeper, doorKeeper } = await import("./forge-launch.mjs");
  const shore = await mkdtemp(join(tmpdir(), "forge-shore-"));
  t.after(() => rm(shore, { recursive: true, force: true }));
  await mkdir(join(shore, "ha.ka.ba/shrine/spirit/ferry"), { recursive: true });
  const acted = [];
  const said = [];
  const keeper = forgeKeeper({ shore, act: async (ask) => { acted.push(ask.title); }, sweep: async () => {}, say: (line) => said.push(line) });
  await keeper.reconcile();
  deepStrictEqual(acted, [], "the boot pass reads an empty shore");
  // The wake lands while the door stands down and no watch hears it: only the door's return reads it.
  await writeFile(join(shore, EAST_FILE), edgeTid(wakeMsg));
  let open = false;
  const door = doorKeeper({ alive: async () => open, ground: async () => ({ ok: true }), wake: () => keeper.reconcile(), say: () => {} });
  await door.read();
  deepStrictEqual(acted, []);
  open = true;
  await door.read({ stood: true });
  await keeper.reconcile(); await new Promise((r) => setImmediate(r));
  deepStrictEqual(acted, [wakeMsg.title], "the return read the stranded ask once, and a later pass never acts twice");
  deepStrictEqual(said, [`${wakeMsg.title}: taken (asked ${wakeMsg.asked})`], "the take names itself once");
});

test("a word to a maker reads told only once the msg door took it; words it refuses rest under one pause whatever wakes the keeper, then go again together", async (t) => {
  const { actOn, forgeKeeper } = await import("./forge-launch.mjs");
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const settle = async (keeper) => { await keeper.reconcile(); await new Promise((r) => setImmediate(r)); };
  const sent = [], puts = [], word = (title) => ({ title, breath: "ask", asked: "same", subscribable: "tell", place: "forge-node", "msg-to": `lar:///ha.ka.ba/shrine/spirit/${title}`, "caused-by": "run", note: "red" });
  let shut = true;
  const keeper = forgeKeeper({ records: async () => ["one", "two"].filter((title) => !puts.some((p) => p[0] === title)).map(word), supervised: async () => new Set(), sweep: async () => {}, say: () => {},
    put: async (...answer) => { puts.push(answer); },
    act: (open, put) => actOn(open, put, { say: () => {}, carry: async (ask) => { sent.push(ask); if (shut) throw new Error("the house stands down"); } }) });
  await settle(keeper); await settle(keeper);
  deepStrictEqual(sent, ["one", "two"].map((to) => ({ to, cause: "run", note: "red" })), "a wake inside the pause sends nothing again");
  deepStrictEqual(puts, []);
  shut = false;
  t.mock.timers.tick(4 * 60 * 1000); await settle(keeper); await settle(keeper);
  equal(sent.length, 4);
  deepStrictEqual(puts, [["one", { breath: "told" }], ["two", { breath: "told" }]]);
});

test("an answer put that fails stays owed: the keeper names its cause, and each pass puts it again until the shore shows it", async (t) => {
  const { forgeKeeper } = await import("./forge-launch.mjs");
  const shore = await mkdtemp(join(tmpdir(), "forge-shore-"));
  t.after(() => rm(shore, { recursive: true, force: true }));
  await mkdir(join(shore, "ha.ka.ba/shrine/spirit/ferry"), { recursive: true });
  const file = join(shore, EAST_FILE);
  await writeFile(file, edgeTid(wakeMsg));
  const puts = [], said = [];
  let refuse = true;
  const put = async (title, fields) => { puts.push({ ...fields }); if (refuse) throw Object.assign(new Error("Command failed: lares put"), { stderr: "lares put: house-down: no vessel answered\n" }); };
  const act = async (ask, land) => { await land(ask.title, { breath: "om", bench: "/forge/benches/b" }); await land(ask.title, { breath: "hum", exit: "code=0 signal=none" }); };
  const keeper = forgeKeeper({ shore, act, put, sweep: async () => {}, say: (line) => said.push(line) });
  const settle = async () => { for (let i = 0; i < 4; i++) await new Promise((r) => setImmediate(r)); };
  await keeper.reconcile(); await settle();
  ok(said.some((line) => line.includes("house-down: no vessel answered") && line.includes("owed")), `the refusal names its cause: ${said.join(" | ")}`);
  deepStrictEqual(keeper.owed.get(wakeMsg.title), { breath: "hum", bench: "/forge/benches/b", exit: "code=0 signal=none" }, "the owed answer merges, the hum over the om");
  refuse = false;
  await keeper.reconcile(); await settle();
  deepStrictEqual(puts.at(-1), { breath: "hum", bench: "/forge/benches/b", exit: "code=0 signal=none" }, "the next pass puts the whole owed answer again");
  equal(keeper.owed.size, 0, "a put that lands clears the debt");
  await writeFile(file, edgeTid({ ...wakeMsg, breath: "hum", bench: "/forge/benches/b", exit: "code=0 signal=none" }));
  const before = puts.length;
  await keeper.reconcile(); await settle();
  equal(puts.length, before, "nothing owed, nothing put");
});

test("an act answers on the record's own breath, and the child's end hums after the answer", async () => {
  const { actOn } = await import("./forge-launch.mjs");
  const puts = [];
  let exited;
  const launch = async (_args, deps) => { exited = deps.exited; deps.out(JSON.stringify({ ok: true, pid: 7 })); };
  const open = { title: "lar:///ha.ka.ba/shrine/spirit/ferry/ferry.crosses.2", asked: "m", kind: "launch", ask: { cap: "claude-cli", prompt: forgeLineOf("ferry", 2), cwd: "/home/forge", model: null, log: null, branch: null } };
  await actOn(open, async (title, fields) => { puts.push([title, fields]); }, { launch, probe: async () => ({ ok: true }), steps: async () => null, standing: async () => ({}) });
  exited(0, null);
  for (let i = 0; i < 4; i++) await new Promise((r) => setImmediate(r));
  deepStrictEqual(puts.map(([, f]) => f.breath), ["om", "hum"]);
  equal(puts[1][1].exit, "code=0 signal=none");
});

test("a body that ends clean without its own hum: the forge marks the end and hums nothing for it, its words reach the house through its own hum alone", async () => {
  const { actOn } = await import("./forge-launch.mjs");
  const title = "lar:///ha.ka.ba/shrine/spirit/ferry/ferry.crosses.2";
  const open = { title, asked: "m", kind: "launch", ask: { cap: "claude-cli", prompt: forgeLineOf("ferry", 2), cwd: "/home/forge", model: null, log: "/forge/benches/b/.lares/body-ferry.log", branch: null } };
  const order = [];
  let exited;
  const launch = async (_args, deps) => { exited = deps.exited; deps.out(JSON.stringify({ ok: true, pid: 7 })); };
  const done = new Promise((resolve) => {
    void actOn(open, async (_t, fields) => { order.push(fields.breath); }, { launch, probe: async () => ({ ok: true }), steps: async () => null, standing: async () => ({ title, breath: "om" }), rests: async () => { order.push("rest"); resolve(); } });
  });
  await new Promise((r) => setImmediate(r));
  exited(0, null);
  await done;
  deepStrictEqual(order, ["om", "hum", "rest"], "the end lands one field put and rests; no hum rides for the body");
});

test("a shore of many asks dials the ground once: concurrent readiness shares one probe in flight, and the next pass probes anew", async () => {
  const { readiness } = await import("./forge-launch.mjs");
  let grounds = 0;
  let release;
  const gate = new Promise((r) => { release = r; });
  const probes = { ground: async () => { grounds += 1; await gate; return true; }, door: async () => true, "launch caps": async () => ({ claude: true }) };
  const flights = Array.from({ length: 28 }, () => readiness(probes));
  release();
  const results = await Promise.all(flights);
  deepStrictEqual(grounds, 1);
  deepStrictEqual(results[27], { ok: true, bodies: { claude: true } });
  await readiness(probes);
  deepStrictEqual(grounds, 2);
});

test("a launch its child already ended reads closed even where its answer put never landed, so a boot never re-spawns a body that ran", async () => {
  const { askOf } = await import("./forge-launch.mjs");
  const base = { ...wakeMsg, asked: "m" };
  // The exit hums on the record whether or not the om answer landed.
  deepStrictEqual(askOf({ ...base, breath: "hum", exit: "code=0 signal=none" }), null);
  deepStrictEqual(askOf(base)?.kind, "launch");
});

// No suite reads a live house: this fixture supplies a whole card.
const DARK_CARD = { read: async () => ({ stdout: JSON.stringify({ ok: true, data: { card: {}, text: "test card" } }) }) };

test("the forge's launch hands the card its launcher read, whole, in the body's turn; the one-line ask is unchanged", async (t) => {
  const { EventEmitter } = await import("node:events");
  const bench = await mkdtemp(join(tmpdir(), "bench-card-"));
  t.after(() => rm(bench, { recursive: true, force: true }));
  const text = "! Waking card ~ ember\n\nthe orders, whole";
  const lit = { read: async () => ({ error: null, stdout: `${JSON.stringify({ ok: true, data: { card: { uri: "lar:///ha.ka.ba/lares/templates/waking-card" }, text } })}\n` }), looks: 1, pace: 0, sleep: async () => {} };
  let argv, turn, env;
  const spawn = (_bin, a, opts) => { argv = a; turn = readFileSync(opts.stdio[0], "utf8"); env = opts.env; const child = new EventEmitter(); child.pid = 78; child.unref = () => {}; queueMicrotask(() => child.emit("spawn")); return child; };
  const prompt = wakeOf("ember", "north");
  const result = await answer({ ...ask, prompt, branch: "bench/ember" }, (args, deps) => run(args, { ...deps, spawn, holdsDir: () => true, card: lit }), async () => ({ ok: true }), async () => bench, quiet);
  equal(result.ok, true);
  ok(turn.includes(text), "the card rides the turn whole");
  equal(turn.split("\n").at(-1), prompt, "the ask stays one line, last");
  equal(env.LARES_CARD_HANDED, "1", "the launch marks the handed card beside LARES_SUMMONED");
  ok(argv.some((a) => a === prompt) === false, "no second copy of the line rides alone");
});

// A body hummed silent (wake 63e98dd00b07d2ac): the launch found no log for a forge-cut bench, wired the child's stdout to /dev/null, and only the forge's own start mark landed. The bench's log takes the stream.
test("a body in a forge-cut bench streams into its bench log, which closes on its exit", async (t) => {
  const { EventEmitter } = await import("node:events");
  const bench = await mkdtemp(join(tmpdir(), "bench-log-"));
  t.after(() => rm(bench, { recursive: true, force: true }));
  let child, stdio;
  const spawn = (_bin, _argv, opts) => { stdio = opts.stdio; child = new EventEmitter(); child.pid = 77; child.unref = () => {}; queueMicrotask(() => child.emit("spawn")); return child; };
  const result = await answer({ ...ask, prompt: wakeOf("ember", "north"), branch: "bench/ember" }, (args, deps) => run(args, { ...deps, spawn, holdsDir: () => true, card: DARK_CARD }), async () => ({ ok: true }), async () => bench, quiet);
  equal(result.ok, true);
  equal(typeof stdio[1], "number", "the body's stdout takes the bench log, never /dev/null");
  child.emit("exit", 0, null);
  const lines = (await readFile(join(bench, ".lares", "body-ember-ember_crosses_north.log"), "utf8")).trim().split("\n");
  deepStrictEqual(lines, ["== body start ember/ember.crosses.north cap=claude-cli pid=77", "== body exit ember/ember.crosses.north code=0 signal=none"]);
});

test("a hand act the forge asks lands as one named record per relation: the door keeper puts it once, a refused wake puts it beside its refusal", async () => {
  const { doorKeeper, handActOf, recordHandAct, actOn } = await import("./forge-launch.mjs");
  const broken = { ok: false, code: "forge-relation-broken", relation: "launch caps", cure: "docker compose up -d --build forge-node" };
  equal(handActOf({ ok: true }), null);
  const act = handActOf(broken);
  equal(act.title, "lar:///ha.ka.ba/memory/forge/hand-acts/launch-caps");
  deepStrictEqual(act.fields, { kind: "hand-act", asker: "vulcan-sprite", relation: "launch caps", cure: broken.cure, state: "asked" });

  const puts = []; const readings = [broken, broken, { ok: true }];
  const door = doorKeeper({ alive: async () => true, ground: async () => readings.shift(), wake: async () => {}, record: (r) => { puts.push(r.relation); return Promise.resolve(); }, say: () => {} });
  await door.read(); await door.read({ stood: true });
  deepStrictEqual(puts, ["launch caps"], "the same broken reading names its hand act once");

  const said = [];
  equal(await recordHandAct(broken, async () => { throw new Error("door down"); }, (l) => said.push(l)), false);
  ok(said[0].includes("did not land") && said[0].includes("door down"));

  const landed = [];
  await actOn({ title: "t", ask: ask }, async (title, fields) => { landed.push([title, fields.kind ?? fields.breath]); }, { probe: async () => broken });
  deepStrictEqual(landed, [["t", "refused"], [act.title, "hand-act"]]);
});

test("the forge passes the stream's address to the launch cap, absolute where it crosses: the forge realm leads it (wake.burns.into-the-stream)", async () => {
  const { actOn } = await import("./forge-launch.mjs");
  const title = EAST;
  let passed;
  await actOn({ title, kind: "launch", ask }, async () => {}, {
    launch: async (args, deps) => { passed = args; deps.out(JSON.stringify({ ok: true })); },
    probe: async () => ({ ok: true }),
  });
  ok(passed.includes(`breath=lar://forge/${title.slice("lar:///".length)}`), passed.join(" "));
});

test("the keeper's open-ask read and Talos's crest tag stand as one: Vulcan's pass names the tag and the place the land hand reads", async () => {
  const { CREST_TAG } = await import("./talos-land.mjs");
  const pass = await import("../packages/lararium-tw5/src/vulcan-pass.ts");
  const { askOf, ASK_DIRS } = await import("./forge-launch.mjs");
  equal(pass.CREST_TAG, CREST_TAG);
  // the talos pass writes at the same CREST (packages/lararium-tw5/tests/talos-pass.test.ts holds the two equal)
  // a crest stands as a stream of Talos's shrine, `<shrine>/crest-<key>`, so its file lands in the shrine's dir on the shore
  ok(ASK_DIRS.includes(pass.CREST.slice("lar:///".length, pass.CREST.lastIndexOf("/"))), "the shore reads where the pass writes");
  // The keeper reads every ask through the pass; a crest passes through whole, and a record asking nothing reads null in both.
  const crest = { title: `${pass.CREST}x`, breath: "ask", asked: "1", tags: CREST_TAG, subscribable: "land", "caused-by": "bench/kahakaha/x@abc1234" };
  deepStrictEqual(askOf(crest), pass.askOf(crest));
  equal(askOf({ title: "lar:///ha.ka.ba/memory/wake/x", breath: "hum", tags: "wake" }), null);
});

// ── THE PROBES UNDER THE BREATH (probes.rethink.under-the-breath, 2026-12-16) ───────────────────────────────────────────────
test("no probe waits on a web2 service: trust burned, and the probes fetch nothing", async () => {
  const src = readFileSync(new URL("./forge-launch.mjs", import.meta.url), "utf8");
  const probes = src.slice(src.indexOf("const checks = {"), src.indexOf("export function readiness("));
  ok(!/fetch\(|https?:\/\//.test(probes), "a probe dials no website");
  const { readiness } = await import("./forge-launch.mjs");
  const seen = [];
  const result = await readiness({ trust: async () => { seen.push("trust"); return false; }, ground: async () => true, door: async () => true, "launch caps": async () => true });
  deepStrictEqual(result, { ok: true });
  deepStrictEqual(seen, [], "no trust relation stands to read");
});

test("each cap reads its own ground: the binary on PATH and its login, never a spawn and never a vendor", async () => {
  const { capGround } = await import("./summon-launch.mjs");
  const runs = (path) => path === "/bin/claude" || path === "/bin/codex" || path === "/bin/copilot";
  const env = { PATH: "/nowhere:/bin", HOME: "/h" };
  equal(capGround("claude-cli", { env, runs, stands: (f) => f === "/h/.claude/.credentials.json" }), true);
  equal(capGround("claude-cli", { env: { ...env, CLAUDE_CONFIG_DIR: "/c" }, runs, stands: (f) => f === "/c/.credentials.json" }), true);
  ok(String(capGround("claude-cli", { env, runs, stands: () => false })).includes("/h/.claude/.credentials.json"));
  equal(capGround("claude-cli", { env: { ...env, ANTHROPIC_API_KEY: "k" }, runs, stands: () => false }), true, "a token in the env stands for the file");
  equal(capGround("codex-cli", { env, runs, stands: (f) => f === "/h/.codex/auth.json" }), true);
  ok(String(capGround("codex-cli", { env: { ...env, CODEX_HOME: "/x" }, runs, stands: () => false })).includes("/x/auth.json"));
  equal(capGround("copilot-cli", { env, runs, stands: () => false }), true, "copilot's login rests in no file the forge reads: the binary alone");
  ok(String(capGround("claude-cli", { env: { ...env, PATH: "/nowhere" }, runs, stands: () => true })).includes("`claude` resolves on no PATH entry"));
  ok(String(capGround("nope", { env, runs })).includes("no cap nope"));
});

test("a groundless body refuses by its name and its why before any bench is cut", async () => {
  const probe = async () => ({ ok: true, bodies: { "claude-cli": "no login rests at /h/.claude/.credentials.json", "codex-cli": true } });
  let cut = 0, started = 0;
  const refused = await answer({ ...ask, cap: "claude-cli", branch: "bench/ferry/a.b.c" }, async () => { started++; }, probe, async () => { cut++; return "/b"; });
  equal(refused.code, "forge-body-broken");
  ok(refused.message.includes("no login rests at /h/.claude/.credentials.json"), refused.message);
  equal(cut, 0); equal(started, 0);
});

test("a body that ends failing and never returned lands refused with its why; a returned or clean end hums", async () => {
  const { bodyDied, diedFields, residueUnset } = await import("../packages/lararium-tw5/src/breath/breath-answers.ts");
  equal(bodyDied(1, null, {}), true);
  equal(bodyDied(null, "SIGKILL", undefined), true);
  equal(bodyDied(1, null, { returned: "2026-12-16T00:00:00.000Z" }), false, "a body that hummed its words ended as itself");
  equal(bodyDied(0, null, {}), false);
  const fields = diedFields(1, null, "Not logged in", "/b/.lares/body.log");
  deepStrictEqual({ breath: fields.breath, refused: fields.refused, exit: fields.exit }, { breath: "refused", refused: "forge-body-died", exit: "code=1 signal=none" });
  ok(fields.why.includes("Its log: /b/.lares/body.log") && fields.why.includes("the log's last words: Not logged in"), fields.why);
  const broke = diedFields(1, null, "ERROR: Your workspace is out of credits. Add credits to continue.");
  equal(broke.refused, "helper-pool-empty");
  ok(broke.why.includes("no credits left") && broke.why.includes("Add credits to continue"), broke.why);
  deepStrictEqual(residueUnset(fields), ["wires", "stood"], "a refusal takes up the wires alone; its own words burn at the next om or hum");
});

test("a body that ends clean and landed no ah of its own reads refused; one new step under its stream reads as work", async () => {
  const { actOn } = await import("./forge-launch.mjs");
  const { bodySilent, silentFields } = await import("../packages/lararium-tw5/src/breath/breath-answers.ts");
  const { wakeSteps } = await import("../packages/lares-cli/.claude-plugin/hooks/lares-hum-core.mjs");
  const woke = { stood: "aa11 bb22" };
  equal(bodySilent(0, null, woke, wakeSteps(woke, ["aa11", "bb22"])), true, "every step standing now stood before the body");
  equal(bodySilent(0, null, woke, wakeSteps(woke, ["aa11", "bb22", "cc33"])), false, "a wake that landed an ah carried something");
  equal(bodySilent(0, null, { stood: "none" }, wakeSteps({ stood: "none" }, [])), true, "a first wake that landed nothing");
  equal(bodySilent(0, null, { ...woke, returned: "2026-12-17T00:00:00Z" }, wakeSteps({ ...woke, returned: "2026-12-17T00:00:00Z" }, ["aa11", "bb22"])), false, "a return names its own end");
  equal(bodySilent(0, null, {}, wakeSteps({}, [])), false, "a stream that names no steps claims nothing");
  equal(bodySilent(0, null, woke, wakeSteps(woke, null)), false, "steps nobody read claim nothing");
  equal(bodySilent(1, null, woke, wakeSteps(woke, ["aa11", "bb22"])), false, "a failing end reads died, not silent");
  const fields = silentFields(0, null, "no door answered", "/b/.lares/body.log");
  deepStrictEqual({ breath: fields.breath, refused: fields.refused, exit: fields.exit }, { breath: "refused", refused: "forge-body-silent", exit: "code=0 signal=none" });
  ok(fields.why.includes("refused: no door") && fields.why.includes("the log's last words: no door answered"), fields.why);
  // Through actOn: the om names what stood before the body started, and the end reads the difference.
  const title = "lar:///ha.ka.ba/shrine/spirit/ferry/ferry.crosses.2";
  const walk = async (landed) => {
    const under = ["aa11"], puts = []; let exited;
    const launch = async (_args, deps) => { exited = deps.exited; under.push(...landed); deps.out(JSON.stringify({ ok: true, pid: 7 })); };
    const open = { title, asked: "m", kind: "launch", ask: { cap: "codex-cli", prompt: forgeLineOf("ferry", 2), cwd: "/home/forge", model: null, log: null, branch: null } };
    const rested = new Promise((resolve) => {
      void actOn(open, async (_t, f) => { puts.push(f); }, { launch, probe: async () => ({ ok: true }), standing: async () => ({ title, breath: "om", stood: puts[0].stood }), steps: async () => [...under], rests: async () => { resolve(); } }).then(() => exited(0, null));
    });
    await rested;
    return puts;
  };
  const silent = await walk([]);
  deepStrictEqual([silent.map((f) => f.breath), silent[0].stood, silent[1].refused], [["om", "refused"], "aa11", "forge-body-silent"]);
  const spoke = await walk(["cc33"]);
  deepStrictEqual([spoke.map((f) => f.breath), spoke[0].stood], [["om", "hum"], "aa11"], "an ah landed before the om's own put still counts as this wake's");
});

test("cap=seat cuts and names the bench, starts nothing, and leaves the stream holding it (one road for every helper)", async () => {
  const { actOn, claimHeld } = await import("./forge-launch.mjs");
  const title = "lar:///ha.ka.ba/shrine/spirit/ferry/ferry.crosses.2", branch = "bench/ferry/ferry.crosses.2";
  const ask = { cap: "seat", prompt: forgeLineOf("ferry", 2), cwd: "/home/forge", model: null, log: null, branch };
  const puts = [], cut = []; let started = 0;
  const hands = { launch: async () => { started++; }, probe: async () => ({ ok: true }), provision: async (b) => { cut.push(b); return "/b/seat"; } };
  await actOn({ title, asked: "m", kind: "launch", ask }, async (_t, f) => { puts.push(f); }, hands);
  deepStrictEqual(puts, [{ breath: "om", bench: "/b/seat", branch }]);
  deepStrictEqual([cut, started, claimHeld("/b/seat", { starts: 0 })], [[branch], 0, false]);
  // CONTROL: a stream with no branch asks for no bench, so nothing gets cut and the stream says why.
  puts.length = 0;
  await actOn({ title, asked: "m", kind: "launch", ask: { ...ask, branch: null } }, async (_t, f) => { puts.push(f); }, hands);
  deepStrictEqual([puts[0].breath, puts[0].refused, cut.length], ["refused", "launch-bench-unasked", 1]);
});

test("a reaped bench's body words still read afterwards: a clean end with no return lands its log's tail and blanks the burning log (forge-hand.the-body.leaves-its.words)", async (t) => {
  const { actOn } = await import("./forge-launch.mjs");
  const bench = await mkdtemp(join(tmpdir(), "forge-words-"));
  t.after(() => rm(bench, { recursive: true, force: true }));
  const log = join(bench, ".lares", "body-ferry-ferry_crosses_2.log");
  await mkdir(join(bench, ".lares"));
  await writeFile(log, "== body start ferry\nERROR: model gpt-6-luna refused\n== body exit code=0 signal=none\n");
  const title = "lar:///ha.ka.ba/shrine/spirit/ferry/ferry.crosses.2";
  // The incident's stream: its steps stand unread, so nothing gets claimed and the end hums.
  const text = "the orders, as the hand sent them";
  let exited; const puts = [];
  const launch = async (_args, deps) => { exited = deps.exited; deps.out(JSON.stringify({ ok: true, pid: 7, log })); };
  const open = { title, asked: "m", kind: "launch", ask: { cap: "codex-cli", prompt: forgeLineOf("ferry", 2), cwd: "/home/forge", model: null, log: null, branch: null } };
  const done = new Promise((resolve) => {
    void actOn(open, async (_t, f) => { puts.push(f); }, { launch, probe: async () => ({ ok: true }), steps: async () => null, standing: async () => ({ title, breath: "om", text }), rests: async () => { resolve(); } });
  });
  await new Promise((r) => setTimeout(r, 10));
  exited(0, null);
  await done;
  // The reap burns the bench; the words stand on the stream.
  await rm(bench, { recursive: true, force: true });
  deepStrictEqual(puts.map((f) => f.breath), ["om", "hum"]);
  ok(String(puts[1].why ?? "").includes("model gpt-6-luna refused"), JSON.stringify(puts[1]));
  equal(puts[1].log, "", "the log burns with its bench, so the stream's wire to it blanks (a re-arm never writes into a burned bench)");
  // A body that returned keeps its own words; its hum carries no tail.
  const puts2 = [];
  const done2 = new Promise((resolve) => {
    void actOn(open, async (_t, f) => { puts2.push(f); }, { launch, probe: async () => ({ ok: true }), steps: async () => null, standing: async () => ({ title, breath: "om", text, returned: "r" }), tail: async () => "never read", rests: async () => { resolve(); } });
  });
  await new Promise((r) => setTimeout(r, 10));
  exited(0, null);
  await done2;
  equal(puts2[1].why, undefined);
});

test("a fake cap that exits 1 at once lands refused with its why on its own stream, through the real launch", async (t) => {
  const { actOn } = await import("./forge-launch.mjs");
  const root = await mkdtemp(join(tmpdir(), "forge-dies-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const bin = join(root, "bin");
  await mkdir(bin);
  await writeFile(join(bin, "claude"), "#!/bin/sh\necho 'Not logged in · Please run /login' >&2\nexit 1\n", { mode: 0o755 });
  const PATH = process.env.PATH;
  process.env.PATH = `${bin}:${PATH}`;
  t.after(() => { process.env.PATH = PATH; });
  const title = "lar:///ha.ka.ba/shrine/spirit/ferry/ferry.crosses.2";
  const log = join(root, "body.log");
  const open = { title, asked: "m", kind: "launch", ask: { cap: "claude-cli", prompt: forgeLineOf("ferry", 2), cwd: root, model: null, log, branch: null } };
  const puts = [];
  const done = new Promise((resolve) => {
    void actOn(open, async (_t, fields) => { puts.push(fields); if (fields.breath !== "om") resolve(); }, { probe: async () => ({ ok: true }), steps: async () => null, standing: async () => ({ title, breath: "om" }), launch: (args, deps) => run(args, { ...deps, card: DARK_CARD }) });
  });
  await done;
  deepStrictEqual(puts.map((f) => f.breath), ["om", "refused"]);
  equal(puts[1].refused, "forge-body-died");
  equal(puts[1].exit, "code=1 signal=none");
  ok(puts[1].why.includes("Not logged in"), puts[1].why);
});

// ── agathodaemon.folds.at-landing: the forge's answer to a body's end is the stream's rest, its residue's kairos ─────────────────
test("a stream that rests burns its home twin, and folds where its landing came while it breathed", async () => {
  const { streamRests } = await import("./forge-launch.mjs");
  const title = "lar:///ha.ka.ba/shrine/spirit/ferry/ferry.crosses.2";
  const twins = [], folded = [];
  const twin = async (t) => { twins.push(t); return true; };
  const folds = () => ({
    read: async () => ({ fields: { title, breath: "hum", text: "hum · ferry.crosses.2: crossed" }, hash: "sha256-x" }),
    kulana: async (pet, line) => { folded.push([pet, line]); }, rest: async () => "c0ffee1234", burn: async () => {}, twin, mark: async () => {},
  });
  deepStrictEqual(await streamRests(title, { title, breath: "om" }, { twin, folds }), { folded: false });
  deepStrictEqual(twins, [title], "a rest with no landing burns the twin alone");
  deepStrictEqual(folded, []);
  deepStrictEqual(await streamRests(title, { title, breath: "om", landed: "abc1234" }, { twin, folds }), { folded: true });
  equal(folded.length, 1);
  ok(folded[0][1].includes("landed abc1234") && folded[0][1].includes("ferry.crosses.2: crossed"));
});

test("the child's end fires the rest after its answer lands, whether it hummed or died", async () => {
  const { actOn } = await import("./forge-launch.mjs");
  const title = "lar:///ha.ka.ba/shrine/spirit/ferry/ferry.crosses.2";
  for (const [code, breath] of [[0, "hum"], [1, "refused"]]) {
    const order = [];
    let exited;
    const launch = async (_args, deps) => { exited = deps.exited; deps.out(JSON.stringify({ ok: true, pid: 7 })); };
    const open = { title, asked: "m", kind: "launch", ask: { cap: "claude-cli", prompt: forgeLineOf("ferry", 2), cwd: "/home/forge", model: null, log: null, branch: null } };
    let rested;
    const done = new Promise((resolve) => { rested = resolve; });
    await actOn(open, async (_t, fields) => { order.push(fields.breath); }, {
      launch, probe: async () => ({ ok: true }), steps: async () => null, standing: async () => ({ title, breath: "om", landed: "abc1234" }), tail: async () => "",
      rests: async (t, stands) => { order.push(`rest:${t === title}:${stands.landed}`); rested(); },
    });
    exited(code, null);
    await done;
    deepStrictEqual(order, code === 0 ? ["om", "hum", "rest:true:abc1234"] : ["om", "refused", "rest:true:abc1234"]);
  }
});

// THE DOOR RIDES THROUGH THE VESSEL'S RESTART (forge.outlives.the-raise): a wake read while the vessel reboots under a raise once
// refused `forge-relation-broken` at once; it now waits for the socket's return within a bound and names the wait.
test("a wake whose door reads gone waits for the socket's return, reads again, starts, and names the wait on its stream", async () => {
  const { rideDoor } = await import("./forge-launch.mjs");
  const { answerFields } = await import("../packages/lararium-tw5/src/breath/breath-answers.ts");
  const reads = [];
  const probe = async () => { reads.push("read"); return reads.length === 1 ? { ok: false, code: "forge-relation-broken", relation: "door", cure: "c", message: "forge-relation-broken: door did not answer; nothing started." } : { ok: true }; };
  const said = [];
  const riding = rideDoor(probe, { wait: async () => ({ returned: true, waitedMs: 14_200 }), say: (l) => said.push(l) });
  const launch = async (args, deps) => { deps.out(JSON.stringify({ ok: true, pid: 7 })); };
  const receipt = await answer(ask, launch, riding);
  equal(receipt.ok, true);
  equal(reads.length, 2, "the door's return reads the house again");
  deepStrictEqual(receipt.doorWait, { returned: true, waitedMs: 14_200, seconds: 14 });
  equal(answerFields({ ask }, receipt)["door-waited"], "14s");
  ok(said.some((l) => /waits for its return/.test(l)) && said.some((l) => /returned after 14s/.test(l)), "the wait speaks its lines");
});

test("a caller that stops waiting sees its refusal; other broken relations never wait", async () => {
  const { rideDoor } = await import("./forge-launch.mjs");
  const { answerFields } = await import("../packages/lararium-tw5/src/breath/breath-answers.ts");
  const door = { ok: false, code: "forge-relation-broken", relation: "door", cure: "c", message: "forge-relation-broken: door did not answer; nothing started." };
  let launched = false;
  const gone = await answer(ask, async () => { launched = true; }, rideDoor(async () => door, { wait: async () => ({ returned: false, waitedMs: 180_000 }), say: () => {} }));
  equal(launched, false);
  equal(gone.code, "forge-relation-broken"); equal(gone.relation, "door");
  ok(/caller stopped waiting for the vessel's socket to return/.test(gone.message));
  ok(/caller stopped waiting/.test(answerFields({ ask }, gone).why));
  let waited = false;
  const ground = { ...door, relation: "ground" };
  const out = await rideDoor(async () => ground, { wait: async () => { waited = true; return { returned: true, waitedMs: 0 }; }, say: () => {} })();
  equal(out, ground); equal(waited, false, "only the door's absence waits");
});

test("the door waits through a long raise, and the asker can leave", async () => {
  const { waitDoorReturn } = await import("./forge-launch.mjs");
  let t = 0; const dials = [];
  const sleep = async (ms) => { t += ms; };
  const back = await waitDoorReturn({ alive: async () => { dials.push(t); return t >= 6_000; }, pace: 2_000, sleep, now: () => t });
  deepStrictEqual(back, { returned: true, dials: 4, waitedMs: 6_000 }); deepStrictEqual(dials, [0, 2_000, 4_000, 6_000]);
  let count = 0;
  const long = await waitDoorReturn({ alive: async () => ++count > 100, pace: 2_000, sleep });
  equal(long.returned, true); equal(count, 101);
  const left = new AbortController(); left.abort();
  equal((await waitDoorReturn({ alive: async () => false, signal: left.signal, sleep })).returned, false);
});

test("the forge's wakes ride the door: actOn's probe defaults to the riding readiness", () => {
  const src = readFileSync(new URL("./forge-launch.mjs", import.meta.url), "utf8");
  ok(/export async function actOn\(open, put = putAnswer, \{ launch = run, probe = wakeReadiness,/.test(src));
  ok(/export const wakeReadiness = rideDoor\(readiness\)/.test(src));
});

test("RED Talos's hands stand over the crest's seat: the mirror its entry's origin names, refreshed on that seat's trunk", async (t) => {
  const { talosHandsHere } = await import("./forge-launch.mjs");
  const { forgeRepoTitle } = await import("../packages/lararium-mesh/src/config-defaults.ts");
  const root = await mkdtemp(join(tmpdir(), "forge-seat-hands-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const git = (...args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  const remote = join(root, "tw5.git"), source = join(root, "source");
  git("init", "--bare", remote); git("init", "-b", "lares", source);
  git("-C", source, "config", "user.email", "test@example.invalid"); git("-C", source, "config", "user.name", "test");
  await writeFile(join(source, "file"), "first\n"); git("-C", source, "add", "file"); git("-C", source, "commit", "-m", "first");
  git("-C", source, "remote", "add", "origin", remote); git("-C", source, "push", "origin", "lares");
  const at = { forge: "node", repo: "amorphous-dreams-TiddlyWiki5" };
  const read = async (title) => (title === forgeRepoTitle(at) ? { trunk: "lares", origin: remote } : null);
  const repos = join(root, "repos"), benches = join(root, "benches"); await mkdir(benches);
  const hands = await talosHandsHere(at, { repos, benches, read });
  equal(hands.mirror, join(repos, `${at.repo}.git`), "one mirror per seat, named by its repo");
  await hands.refresh("lares");
  equal(git("-C", hands.mirror, "rev-parse", "refs/remotes/origin/lares"), git("-C", source, "rev-parse", "lares"), "the mirror clones the seat's origin");
  equal(await hands.trunk(at), "lares");
  const { rejects } = await import("node:assert/strict");
  await rejects(talosHandsHere({ forge: "node", repo: "nobody-nothing" }, { repos, benches, read }), /names its origin/);
});

test("RED a bench cuts off a trunk holding `/`: the mirror's refspecs carry it whole and the bench stands on its tip", async (t) => {
  const { provisionBench } = await import("./forge-launch.mjs");
  const TRUNK = "dev/sdm-integration";
  const root = await mkdtemp(join(tmpdir(), "forge-slash-trunk-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const remote = join(root, "remote.git"), source = join(root, "source"), checkout = join(root, "checkout");
  const git = (...args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  git("init", "--bare", remote); git("init", "-b", TRUNK, source);
  git("-C", source, "config", "user.email", "test@example.invalid"); git("-C", source, "config", "user.name", "test");
  await writeFile(join(source, "file"), "first\n"); git("-C", source, "add", "file"); git("-C", source, "commit", "-m", "first");
  git("-C", source, "remote", "add", "origin", remote); git("-C", source, "push", "origin", TRUNK); git("clone", "--no-checkout", remote, checkout);
  const benches = join(root, "benches"); await mkdir(benches);
  const read = [];
  const bench = await provisionBench("bench/ahi/slash.cuts", { checkout, repos: join(root, "repos"), benches, trunk: (at) => { read.push(at); return TRUNK; }, provision: async () => {} });
  equal(git("-C", bench, "rev-parse", "HEAD"), git("-C", source, "rev-parse", TRUNK), "the bench stands on the slashed trunk's tip");
  equal(git("-C", bench, "rev-parse", "--abbrev-ref", "HEAD"), "bench/ahi/slash.cuts");
  equal(read.length, 1);
});

// A land act whose hands throw before the walk starts (the forge entry's read, the mirror's seat) answers on the crest itself, so
// the crest never keeps breathing `ask` behind a refusal only the forge's log names (talos.land.reads-its-bench, 2026-12-18).
test("RED a land act whose hands throw answers fault on the crest, naming why", async () => {
  const { actOn } = await import("./forge-launch.mjs");
  const puts = [];
  const title = "lar:///ha.ka.ba/shrine/sprite/talos/crest-0123456789abcdef";
  const open = { title, asked: "a", kind: "land", ask: { heads: [{ branch: "bench/ahi/a.b", sha: "0123456" }], target: "develop", forge: "node", repo: "r" } };
  await actOn(open, async (t, fields) => { puts.push([t, fields]); }, { talos: async () => { throw new Error("ENOENT: no such file or directory, open '/checkout/x.tid'"); } });
  equal(puts.length, 1);
  equal(puts[0][0], title);
  equal(puts[0][1].breath, "fault");
  ok(/talos-hand-broken: .*x\.tid/.test(puts[0][1].why), puts[0][1].why);
});

test("RED every wake fetches each mirror and readies its pushed bench heads; a bench a live body works holds its head for that body's end", async () => {
  const { pushedReadying } = await import("./forge-launch.mjs");
  const AT = { forge: "node", repo: "r" }, seen = [];
  const walkOnce = pushedReadying({
    mirrors: async () => [{ at: AT, mirror: "/m/r.git" }], shed: async () => [],
    fetch: async (mirror) => { seen.push(`fetch ${mirror}`); },
    benches: async () => [{ bench: "/b/lua", branch: "bench/lua/body.breathes" }, { bench: "/b/ahi", branch: "bench/ahi/body.hummed" }],
    live: (bench) => bench === "/b/lua",
    walk: async (at, { mirror, held, records, lift }) => { seen.push(`walk ${at.repo} ${mirror} lua:${await held("bench/lua/body.breathes")} ahi:${await held("bench/ahi/body.hummed")} kai:${await held("bench/kai/host.pushed")} records:${(await records()).map((r) => r.title).join(",")}`); await lift({ title: "t" }); return [{ readied: true, why: "readied" }, { branch: "bench/kai/set.by", rev: "0123456789ab", readied: false, why: "set aside" }, { readied: false, lifted: true, why: "lifted" }]; },
    records: async (at) => [{ title: `t-${at.repo}` }],
    lift: async (record) => { seen.push(`lift ${record.title}`); },
    readying: async (at, state) => { seen.push(`readying ${at.forge}/${at.repo} ${state}`); },
    say: (line) => seen.push(line),
  });
  await walkOnce();
  deepStrictEqual(seen, ["fetch /m/r.git", "readying node/r walking", "walk r /m/r.git lua:true ahi:false kai:false records:t-r", "lift t", "readied", "r: bench/kai/set.by@0123456789 stays: set aside", "lifted", "readying node/r rested"]);
});

test("a head that stays behind says why once, and again only when its head or its reason moves", async () => {
  const { pushedReadying } = await import("./forge-launch.mjs");
  const seen = []; let rev = "0123456789ab";
  const walkOnce = pushedReadying({
    mirrors: async () => [{ at: { forge: "node", repo: "r" }, mirror: "/m/r.git" }], shed: async () => [], fetch: async () => {}, benches: async () => [], live: () => false,
    walk: async () => [{ branch: "bench/lua/body.breathes", rev, readied: false, why: "a live body holds its bench; its end readies it" }],
    records: async () => [], lift: async () => {}, readying: async () => {}, say: (line) => seen.push(line),
  });
  await walkOnce(); await walkOnce(); rev = "ba9876543210"; await walkOnce();
  deepStrictEqual(seen, ["0123456789", "ba98765432"].map((r) => `r: bench/lua/body.breathes@${r} stays: a live body holds its bench; its end readies it`));
});

test("RED THE FORGE WAITS FOR ITS ISLANDS: a walk whose wiki read answers the house stood down names its wait once and walks again, paced, until the wiki reads", async () => {
  const { pushedReadying } = await import("./forge-launch.mjs");
  const AT = { forge: "node", repo: "r" }, seen = [], paces = [];
  let downFor = 3, walked = false;
  const walkOnce = pushedReadying({
    mirrors: async () => [{ at: AT, mirror: "/m/r.git" }], shed: async () => [],
    fetch: async () => {}, benches: async () => [], live: () => false, records: async () => [], lift: async () => {},
    walk: async () => {
      if (downFor-- > 0) throw new Error("the forge wiki did not answer $:/config/lares/forge/node/repo/r: the house stands down (no projection under /lar/faces or /lar/realms holds $:/config/lares/forge/node/repo/r, and the house stands down)");
      walked = true; return [{ readied: true, why: "readied" }];
    },
    readying: async () => {},
    sleep: async (ms) => { paces.push(ms); },
    say: (line) => seen.push(line),
  });
  await walkOnce();
  // The paced re-walks ride their own chain (the sweep that woke the first walk never waits on the house's islands).
  for (let turn = 0; turn < 100 && !(walked && seen.length >= 3); turn++) await new Promise((resolve) => setImmediate(resolve));
  deepStrictEqual(paces, [1000, 1000, 1000]);
  equal(seen.filter((line) => /stands down/.test(line)).length, 1, seen.join("\n"));
  ok(/^r: the forge wiki stands down/.test(seen[0]), seen[0]);
  ok(!seen.some((line) => /readied nothing/.test(line)), seen.join("\n"));
  deepStrictEqual(seen.slice(1), ["readied", "r: the forge wiki reads after 3 waits; the pushed walk resumes"]);
});

// THE READERS WAIT THROUGH A RESTAND (lar:///vulcan.the-readers.wait-through-a-restand): Talos's crest pass and the trunk hearing
// read the forge wiki on the same shared wait the pushed walk rides (forge-config.mjs `waitsThroughRestand`), so a restand window
// never reads as a bench refusal nor as a refused hearing.
const STOOD_DOWN = (title) => new Error(`the forge wiki did not answer ${title}: the house stands down (no projection holds ${title}, and the house stands down)`);

test("RED Talos's crest pass waits through a restand: its origin and era reads wait paced until the wiki reads, never refusing the bench", async () => {
  const { talosHandsHere } = await import("./forge-launch.mjs");
  const { TALOS_ERA_TITLE, forgeRepoTitle } = await import("./forge-config.mjs");
  const at = { forge: "node", repo: "r" }, seen = [], paces = [], down = new Map([[forgeRepoTitle(at), 2], [TALOS_ERA_TITLE, 3]]);
  const read = async (title) => {
    const left = down.get(title) ?? 0;
    if (left > 0) { down.set(title, left - 1); throw STOOD_DOWN(title); }
    return title === TALOS_ERA_TITLE ? { text: "beta" } : { trunk: "develop", origin: "/nowhere/r.git" };
  };
  const hands = await talosHandsHere(at, { repos: "/nowhere/repos", benches: "/nowhere/benches", read, sleep: async (ms) => { paces.push(ms); }, say: (line) => seen.push(line) });
  equal(await hands.era(), "beta");
  equal(await hands.trunk(at), "develop");
  deepStrictEqual(paces, [1000, 1000, 1000, 1000, 1000]);
  ok(!seen.some((line) => /refused|talos-hand-broken/.test(line)), seen.join("\n"));
  deepStrictEqual(seen.map((line) => line.replace(/;.*$/, "")), [
    `${forgeRepoTitle(at)}: the forge wiki stands down or did not answer`,
    `${forgeRepoTitle(at)}: the forge wiki reads after 2 waits`,
    `${TALOS_ERA_TITLE}: the forge wiki stands down or did not answer`,
    `${TALOS_ERA_TITLE}: the forge wiki reads after 3 waits`,
  ]);
});

test("RED the trunk hearing waits through a restand: a stood-down trunk-fact read waits paced, then the hearing folds, never refusing", async () => {
  const { trunkHearing } = await import("./forge-launch.mjs");
  const at = { forge: "node", repo: "r" }, seen = [], paces = [], folded = [];
  let downFor = 2;
  const hear = trunkHearing({
    mirrors: async () => [{ at, mirror: "/m/r.git" }],
    house: async () => ({ forge: "node", repo: "the-house" }),
    read: async (title) => { if (downFor-- > 0) throw STOOD_DOWN(title); return /trunk/.test(title) ? { head: "a".repeat(40) } : null; },
    put: async () => {},
    folding: async (seat, head) => { folded.push(head); return { folded: ["s"], waits: [], broke: [] }; },
    sleep: async (ms) => { paces.push(ms); },
    say: (line) => seen.push(line),
  });
  await hear();
  deepStrictEqual(paces, [1000, 1000]);
  deepStrictEqual(folded, ["a".repeat(40)]);
  ok(!seen.some((line) => /refused/.test(line)), seen.join("\n"));
  equal(seen.filter((line) => /stands down/.test(line)).length, 1, seen.join("\n"));
  ok(seen.some((line) => /reads after 2 waits; the trunk hearing resumes$/.test(line)), seen.join("\n"));
});

test("RED THE BURST RIDES WHOLE: a walk that throws still rests its seat's readying record, and the record's argv names the seat", async () => {
  const { pushedReadying } = await import("./forge-launch.mjs");
  const { readyingArgsOf } = await import("./talos-land.mjs");
  const AT = { forge: "node", repo: "r" }, seen = [];
  const walkOnce = pushedReadying({
    mirrors: async () => [{ at: AT, mirror: "/m/r.git" }], shed: async () => [],
    fetch: async () => {}, benches: async () => [], live: () => false, records: async () => [], lift: async () => {},
    walk: async () => { throw new Error("the mirror broke"); },
    readying: async (at, state) => { seen.push(state); },
    say: (line) => seen.push(line),
  });
  await walkOnce();
  deepStrictEqual(seen, ["walking", "rested", "r: the pushed benches readied nothing (the mirror broke)"]);
  deepStrictEqual(readyingArgsOf(AT, "walking"), ["put", "title=lar://forge/#$%3A/state/lares/talos/readying/node/r", `fields=${JSON.stringify({ state: "walking", forge: "node", repo: "r" })}`]);
});

// THE HEARD PUSH SURVIVES THE STAND-DOWN (forge-hand.heard.survives-the-stand-down): live, 2026-12-19, two pushes push-heard laid
// sat unreadied while the trunk hearing waited (a restand's paced reads, then a mirror lock its own image held), since the sweep ran
// the pushed walk only after the hearing settled. The walk reads by the heads the mirror holds, so it never waits on the hearing.
test("RED a pushed record's sweep walks the pushed benches while the trunk hearing still waits", async () => {
  const { forgeSweep } = await import("./forge-launch.mjs");
  const seen = [];
  let heard; const hearing = new Promise((resolve) => { heard = resolve; });
  const sweep = forgeSweep({
    reap: async () => { seen.push("reap"); },
    hear: () => { seen.push("hear"); return hearing; },
    readyPushed: async () => { seen.push("walk"); return []; },
    attend: () => { seen.push("attend"); },
  });
  const swept = sweep();
  for (let turn = 0; turn < 20; turn++) await new Promise((resolve) => setImmediate(resolve));
  deepStrictEqual(seen, ["reap", "hear", "walk"]);
  heard(); await swept;
  deepStrictEqual(seen, ["reap", "hear", "walk", "attend"]);
});

test("RED a hearing or a walk that refuses leaves the other's word standing, and the pin still attends", async () => {
  const { forgeSweep } = await import("./forge-launch.mjs");
  const seen = [];
  await forgeSweep({
    reap: async () => {},
    hear: async () => { throw new Error("the hearing broke"); },
    readyPushed: async () => { seen.push("walk"); },
    attend: () => { seen.push("attend"); },
    say: (line) => seen.push(line),
  })();
  deepStrictEqual(seen, ["walk", "the sweep's hand refused: the hearing broke", "attend"]);
});

test("RED THE BACKLOG SHEDS AT RESUME: each seat's first walk in a forge process sheds before it readies, and never again", async () => {
  const { pushedReadying } = await import("./forge-launch.mjs");
  const AT = { forge: "node", repo: "r" }, seen = [];
  const walkOnce = pushedReadying({
    mirrors: async () => [{ at: AT, mirror: "/m/r.git" }],
    shed: async (at, mirror) => { seen.push(`shed ${at.repo} ${mirror}`); return [{ branch: "bench/a/b", shed: true, why: "bench/a/b shed" }, { branch: "bench/c/d", shed: false, why: "stays" }]; },
    fetch: async () => { seen.push("fetch"); }, benches: async () => [], live: () => false, records: async () => [], lift: async () => {},
    walk: async () => { seen.push("walk"); return []; },
    readying: async () => {},
    say: (line) => seen.push(line),
  });
  await walkOnce();
  await walkOnce();
  deepStrictEqual(seen, ["fetch", "shed r /m/r.git", "bench/a/b shed", "walk", "fetch", "walk"]);
});

// THE RAISE WAKES THE FORGE (forge-hand.the-raise.wakes-the-forge). Live, 2026-12-19 08:07:27: the door answered again, and the
// pushed walk's first readying put met a vessel whose standing named no place yet; the forge holds no key of its own, so the CLI
// queued the put (`queued: the door answered nothing (no vessel key under /lar/hearth/vessel …)`) and the walk read "readied
// nothing" for every seat. That answer names the vessel re-standing: the walk waits on the readers' one wait and walks again.
test("RED a readying put the CLI queued while the vessel re-stands (no vessel key named) waits through the restand and walks again", async () => {
  const { pushedReadying } = await import("./forge-launch.mjs");
  const AT = { forge: "node", repo: "r" }, seen = [];
  let queuedFor = 2, walked = false;
  const walkOnce = pushedReadying({
    mirrors: async () => [{ at: AT, mirror: "/m/r.git" }], shed: async () => [],
    fetch: async () => {}, benches: async () => [], live: () => false, records: async () => [], lift: async () => {},
    walk: async () => { walked = true; return [{ readied: true, why: "readied" }]; },
    readying: async () => {
      if (queuedFor-- > 0) throw new Error("Command failed: lares put title=$:/state/lares/talos/readying/node/r recipe=forge fields={\"state\":\"walking\"}\nlares put: queued: the door answered nothing (no vessel key under /lar/hearth/vessel — run `lares found` (or point LAR_ROOT at an initialized instance)); the write queued in the outbox at /lar/x; it pours when a hand next reaches the door (the next lares call)");
    },
    sleep: async () => {},
    say: (line) => seen.push(line),
  });
  await walkOnce();
  for (let turn = 0; turn < 100 && !walked; turn++) await new Promise((resolve) => setImmediate(resolve));
  ok(walked, seen.join("\n"));
  ok(!seen.some((line) => /readied nothing/.test(line)), seen.join("\n"));
});

test("a bench's trunk read waits out a house mid-raise, and a real refusal still throws at once (launch-bench-refused, 2026-12-20)", async () => {
  const { rejects } = await import("node:assert/strict");
  const { trunkAcrossRestand } = await import("./forge-launch.mjs");
  const at = { forge: "node", repo: "amorphous-dreams-Synthetic-Dream-Machine" };
  let reads = 0;
  const hands = { sleep: async () => {}, say: () => {} };
  const trunk = await trunkAcrossRestand(at, { ...hands, read: async () => { if (++reads < 4) throw new Error("the forge wiki did not answer x: the house stands down"); return null; } });
  equal(reads, 4);
  equal(typeof trunk === "string" && trunk.length > 0, true);
  reads = 0;
  await rejects(trunkAcrossRestand(at, { ...hands, read: async () => { reads++; throw new Error("the forge wiki refused x: cap-denied"); } }), /cap-denied/);
  equal(reads, 1);
});

test("the supervisor holds a dropped answer through a long raise and names a refusal", async () => {
  const { putWhenHouseReturns } = await import("./forge-wake-supervisor.mjs");
  let reads = 0, rests = 0; const old = console.error; console.error = () => {};
  try {
    await putWhenHouseReturns("x", {}, async () => { if (++reads <= 100) throw Object.assign(new Error("dark"), { code: 3 }); }, async () => { rests++; });
    equal(reads, 101); equal(rests, 100);
    await (await import("node:assert/strict")).rejects(putWhenHouseReturns("x", {}, async () => { throw new Error("cap denied"); }, async () => {}), /cap denied/);
  } finally { console.error = old; }
});

test("a login agent that never answers holds the landing back and no other ask", async () => {
  const { forgeKeeper } = await import("./forge-launch.mjs"), { keyWatch } = await import("./forge-key.mjs");
  let answers, heard;
  const word = new Promise((resolve) => { answers = resolve; }), moved = new Promise((resolve) => { heard = resolve; });
  const key = keyWatch({ read: () => word, changed: heard }), acted = [];
  const keeper = forgeKeeper({
    records: async () => [{ title: "land", asked: "1", kind: "land" }, { title: "launch", asked: "1", kind: "launch" }],
    select: (ask) => ask, refresh: key.look, admits: (ask) => ask.kind !== "land" || key.pushes(),
    act: async (ask) => { acted.push(ask.kind); }, sweep: async () => {}, say: () => {},
  });
  await keeper.reconcile();
  deepStrictEqual(acted, ["launch"], "the pass went on without the agent's word");
  answers("ready");
  await moved;
  await keeper.reconcile();
  deepStrictEqual(acted, ["launch", "land"], "the landing goes once the agent answers");
});
