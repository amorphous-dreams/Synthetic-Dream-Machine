// house-keep — the keep rite over two real houses: each owner tree pushes to its own origin, and a brand-new house founds over
// fresh clones of those origins and reads par.
//
//   H1  a standing scratch house holds memory in its steward's daemon wiki; a restart's close commits each owner tree
//       (`faces/<pet>/`, `realms/<pet>/`). Each tree takes a bare `file://` origin under the scratch dir, never GitHub, and a
//       clone of a bare backup repo stands bound as the workspace `backup`. With no keep lei the vessel half refuses by the
//       lei's own name.
//   H2  the hand strings a keep lei of two returns; the vessel half (`rite keep-cut`) derives the cut across the backed trees
//       and spends one return, and the wake's conferre reads the tessera red (`landed-absent`): cut, never pushed. A second
//       cut over the unmoved trees rides that same tessera and spends nothing.
//   H3  the host half (`rite keep`): a change outside `devices/` in the workspace refuses; a tree whose origin breaks refuses
//       `keep-push-refused` by name while every other tree pushes, and the tessera stays red; the origin mended, the keep
//       pushes what waits and lands the tessera at the cut, par. Each origin then holds its tree's head, the workspace carries
//       `devices/` and no `house/`, and a tree with no origin reads unbacked by name and never stops the rest. A keep after
//       that commits nothing and spends nothing, and `if-due=true` over the unmoved house keeps nothing.
//   H4  THE RESTORE DRILL (founding runbook 11a): the kept house goes down after its census; a brand-new scratch house clones
//       each origin into its own `faces/` and `realms/` (the library realm among them), copies `config/`, founds under the same pet-name, and
//       `census-drill` reads par against the census taken before the down.
//
// Each house stands under its own marked scratch LAR_ROOT through the test custody doors; no LAR_BAGS, no docker, and every
// remote a bare repo under the scratch dir.
import "./test-ward-env.mjs";   // the CLI processes this test spawns take the harness's explicit routes
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { unlockTestCustody } from "./unlock-test-custody.mjs";
import { daemonStood } from "./daemon-stood.mjs";
import { HARNESS_SEAT_MARKS } from "../packages/lares-cli/dist/src/local-connector.js";

// THE DRILL'S HOUSES STAND ON THE OPERATOR'S HAND: a harness shell's marks (`HARNESS_SEAT_MARKS`) would make each spawned
// `lares` line the AI seat, and its `lei kui` refuses `lei-needs-hand`. The test plays the operator, so the marks clear here.
for (const mark of HARNESS_SEAT_MARKS) delete process.env[mark];
// NO PŪLAMA KEEPS A DRILL HOUSE: no socket rides the env, and a drill's scratch root holds no pūlama records.
process.env.LAR_PULAMA_SOCKET = "";

const repo = fileURLToPath(new URL("../", import.meta.url));
const cli = join(repo, "packages/lares-cli/dist/src/bin/lares.js");
const nodeMain = join(repo, "packages/lararium-node/dist/src/main.js");
const tool = join(repo, "tools/census-drill.mjs");
const { keepTreesOf } = await import(pathToFileURL(join(repo, "packages/lararium-node/dist/src/index.js")).href);

const freePort = () => new Promise((resolve) => {
  const s = createServer();
  s.listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => resolve(port)); });
});

/**
 * One scratch house: a marked root, founded under `name` (its custody sealed at birth by the harness route), standing and
 * unlocked. `seed(root)` lays owner trees into the root before the founding, as a restore lays its clones.
 */
async function standHouse(tag, name, seed = () => {}) {
  const root = mkdtempSync(join(tmpdir(), `lares-house-keep-${tag}-`));
  for (const script of ["test-scratch-marker.mjs"]) {
    const r = spawnSync(process.execPath, [join(repo, "tools", script), root], { encoding: "utf8", env: { ...process.env, LAR_ROOT: root } });
    assert.equal(r.status, 0, `${script}: ${r.stderr}`);
  }
  cpSync(join(repo, "genesis"), join(root, "genesis"), { recursive: true });
  seed(root);
  const port = await freePort();
  // THE DEVICE'S SESSIONS the keep mirrors read a scratch Claude home under this root, never the runner's own.
  const claudeHome = join(root, "claude-home");
  mkdirSync(join(claudeHome, "projects", "-scratch-proj", "memory"), { recursive: true });
  writeFileSync(join(claudeHome, "CLAUDE.md"), "# a scratch rule\n");
  writeFileSync(join(claudeHome, "projects", "-scratch-proj", "memory", "MEMORY.md"), "# Memory Index\n");
  writeFileSync(join(root, "claude.json"), '{"userID": "u-scratch", "numStartups": 1}\n');
  writeFileSync(join(root, "machine-id"), `${tag}0123456789abcdef0123456789ab`.slice(0, 32) + "\n");
  const env = { ...process.env, LAR_ROOT: root, LAR_PORT: String(port), LAR_SAME_ORIGIN: "true", CLAUDE_HOME: claudeHome, CLAUDE_JSON: join(root, "claude.json"), XDG_CONFIG_HOME: join(root, "xdg-config"), LARES_MACHINE_ID_FILE: join(root, "machine-id") };
  delete env.LARES_KEEP_SESSIONS;
  // THE TREES' PRE-COMMIT HOOK CALLS `lares surface check` off PATH, as an operator's shell carries it; a runner with no
  // `lares` installed (CI) gets this checkout's CLI there, so the commit seams commit as they do on a seated host.
  const bin = join(root, "bin");
  mkdirSync(bin, { recursive: true });
  writeFileSync(join(bin, "lares"), `#!/bin/sh\nexec '${process.execPath}' '${cli}' "$@"\n`, { mode: 0o755 });
  env.PATH = `${bin}:${process.env.PATH ?? ""}`;
  const lares = (args) => spawnSync(process.execPath, [cli, ...args], { cwd: repo, encoding: "utf8", env });
  const found = lares(["found", "hearth=true", `name=${name}`, `root=${root}`, "skip-build=true"]);
  assert.equal(found.status, 0, `found ${tag}: ${found.stdout}${found.stderr}`);
  let child = null;
  let log = "";
  const boot = async () => {
    const mark = log.length;
    child = spawn(process.execPath, [nodeMain, "--root", root, "--port", String(port)], { cwd: join(repo, "packages/lararium-node"), env });
    child.stdout.on("data", (d) => { log += String(d); });
    child.stderr.on("data", (d) => { log += String(d); });
    await new Promise((resolve, reject) => {
      const poll = setInterval(() => {
        if (daemonStood(log.slice(mark))) { clearInterval(poll); resolve(); }
        else if (child.exitCode !== null) { clearInterval(poll); reject(new Error(`${tag} daemon exited ${child.exitCode} before live:\n${log.slice(-3000)}`)); }
      }, 200);
    });
    const a = await unlockTestCustody(root, "unlock", 0);
    assert.ok(a?.held === true || a?.reading === "opens" || a?.reading === "already-unlocked", `${tag} unlock: ${JSON.stringify(a)}`);
  };
  const stop = () => new Promise((resolve) => {
    if (child === null || child.exitCode !== null) return resolve();
    child.once("exit", () => resolve());
    child.kill("SIGTERM");
  });
  await boot();
  const must = (args) => { const r = lares(args); assert.equal(r.status, 0, `${tag}: lares ${args.join(" ")}\n${r.stdout}\n${r.stderr}`); return r; };
  /** The last JSON line a `json=true` call printed. */
  const answer = (r) => { try { return JSON.parse(r.stdout.trim().split("\n").pop()); } catch { assert.fail(`no JSON answer:\n${r.stdout}\n${r.stderr}`); } };
  /** The sitting closes (its commit seams commit each owner tree) and a new one stands. */
  const restart = async () => { await stop(); await boot(); };
  return { root, port, lares, must, answer, stop, restart, claudeHome, log: () => log };
}

const memeText = (uri, body, meta = "") => {
  const path = uri.slice("lar:///".length);
  return `<<^ code=\`&#x0001;\` from=\`?\` to=\`${uri}\`>>\n<<^ code=\`&#x0002;\`>>\n\n\`\`\`toml meta\nuri-path = "${path}"\n${meta}\`\`\`\n\n! ${path.split("/").pop()}\n\n${body}\n\n<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;
};
const HERON = "lar:///ha.ka.ba/memory/state/heron";
const POND = "lar:///ha.ka.ba/memory/reference/pond";
const KITE = "lar:///ha.ka.ba/memory/feedback/kite";
const FREE = "plain note";

/** git in one directory, clear of any hook's own git env, under a scratch identity. */
const git = (dir, ...args) => {
  const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_SYSTEM: "/dev/null" };
  for (const k of ["GIT_DIR", "GIT_WORK_TREE", "GIT_COMMON_DIR", "GIT_INDEX_FILE"]) delete env[k];
  const r = spawnSync("git", ["-C", dir, "-c", "user.name=Keeper", "-c", "user.email=keeper@example.invalid", "-c", "init.defaultBranch=main", "-c", "commit.gpgsign=false", "-c", "protocol.file.allow=always", ...args], { encoding: "utf8", env });
  assert.equal(r.status, 0, `git ${args.join(" ")}: ${r.stderr}`);
  return r.stdout.trim();
};
/** A bare repo under the scratch dir, and its `file://` url. */
const bareRemote = (scratch, name) => {
  const dir = join(scratch, "remotes", `${name}.git`);
  mkdirSync(dir, { recursive: true });
  git(dir, "init", "-q", "--bare");
  return pathToFileURL(dir).href;
};

test("the keep pushes each owner tree to its own origin under a lei, names the tree with none, and a brand-new house founds over fresh clones to par", { timeout: 900_000 }, async () => {
  const scratch = mkdtempSync(join(tmpdir(), "lares-house-keep-files-"));
  const houses = [];
  // The host half's git (in the CLI the test spawns) commits under a scratch identity, never the operator's own config.
  const gitConfig = join(scratch, "gitconfig");
  writeFileSync(gitConfig, "[user]\n\tname = Keeper\n\temail = keeper@example.invalid\n[init]\n\tdefaultBranch = main\n[commit]\n\tgpgsign = false\n[protocol \"file\"]\n\tallow = always\n");
  const priorGit = { global: process.env.GIT_CONFIG_GLOBAL, system: process.env.GIT_CONFIG_SYSTEM };
  process.env.GIT_CONFIG_GLOBAL = gitConfig;
  process.env.GIT_CONFIG_SYSTEM = "/dev/null";
  try {
    const old = await standHouse("old", "steward");
    houses.push(old);
    for (const [uri, body, meta] of [[HERON, "remember the heron", `tags = "stage/index"\ndescription = "the heron"\n`], [POND, "the pond at dusk", ""], [KITE, "fly the kite low", ""]]) {
      const file = join(scratch, `${uri.split("/").pop()}.mem`);
      writeFileSync(file, memeText(uri, body, meta));
      old.must(["put", `title=${uri}`, `file=${file}`, "json=true"]);
    }
    old.must(["put", `title=${FREE}`, "text=a free-titled note", "json=true"]);
    // THE SITTING CLOSES: the commit seams commit each owner tree, so the keep has heads to push.
    await old.restart();
    const trees = keepTreesOf(old.root);
    const steward = trees.find((t) => t.rel === "faces/steward");
    assert.ok(steward !== undefined, `the steward's tree stands: ${trees.map((t) => t.rel).join(" ")}`);
    assert.notEqual(steward.head, null, "the restart's seam committed the steward's tree");

    // ── H1: each tree takes its own origin; the workspace binds a clone of the backup repo; no lei, no keep ──────────
    const origins = new Map();
    for (const t of trees) {
      const url = bareRemote(scratch, t.rel.replace("/", "-"));
      git(t.dir, "remote", "add", "origin", url);
      origins.set(t.rel, url);
    }
    const backup = bareRemote(scratch, "backup");
    const workspace = join(old.root, "workspaces", "backup");
    mkdirSync(join(old.root, "workspaces"), { recursive: true });
    git(scratch, "clone", "-q", backup, workspace);
    git(workspace, "commit", "-q", "--allow-empty", "-m", "the sessions ride here");
    git(workspace, "push", "-q", "-u", "origin", "HEAD:refs/heads/main");
    const bare = old.lares(["rite", "keep-cut", "workspace=backup", "json=true"]);
    assert.notEqual(bare.status, 0, bare.stdout);
    assert.equal(old.answer(bare).error?.code, "lei-absent", bare.stdout);
    const line = (rite) => old.answer(old.must(["lei", "show", `rite=${rite}`, "branch=backup", "json=true"])).data.lei;

    // ── H2: the hand strings the lei; the cut spends one return, and a second cut rides it ──────────────────────
    const strung = old.lares(["lei", "kui", "rite=keep", "branch=backup", "returns=2", "json=true"]);
    assert.equal(strung.status, 0, `lei kui: ${strung.stdout}${strung.stderr}`);
    assert.deepEqual({ standing: line("keep").standing, returnsLeft: line("keep").returnsLeft }, { standing: true, returnsLeft: 2 });
    const kept = old.answer(old.must(["rite", "keep-cut", "workspace=backup", "json=true"])).data;
    assert.equal(kept.kept, true, JSON.stringify(kept));
    assert.match(kept.cut, /^[0-9a-f]{64}$/);
    assert.ok(kept.trees.includes("faces/steward"), JSON.stringify(kept));
    assert.deepEqual(kept.unbacked, []);
    assert.equal(line("keep").returnsLeft, 1, "one return spent");
    const redNow = () => old.answer(old.must(["rite", "receipts", "json=true"])).data.conferre.red.map((t) => `${t.rite} ${t.tessera} ${t.red}`);
    assert.deepEqual(redNow(), [`keep ${kept.tessera} landed-absent`], "cut and not yet pushed reads red by name");
    const again = old.answer(old.must(["rite", "keep-cut", "workspace=backup", "json=true"])).data;
    assert.deepEqual({ kept: again.kept, owed: again.owed, cut: again.cut }, { kept: false, owed: kept.tessera, cut: kept.cut }, JSON.stringify(again));
    assert.equal(line("keep").returnsLeft, 1, "a second cut at the same trees spends nothing");

    // ── H3: the host half: guard, push each tree, land ───────────────────────────────────────────────────────────
    const keep = () => old.lares(["rite", "keep", "workspace=backup", "json=true"]);
    const refusalOf = (r) => { assert.notEqual(r.status, 0, r.stdout); const a = old.answer(r); return a.error?.code ?? a.data?.refusal; };
    writeFileSync(join(workspace, "stray.txt"), "the operator's own note\n");
    assert.equal(refusalOf(keep()), "keep-tree-unclean", "a change outside devices/ refuses");
    rmSync(join(workspace, "stray.txt"));
    git(steward.dir, "remote", "set-url", "origin", pathToFileURL(join(scratch, "nowhere.git")).href);
    const broken = keep();
    assert.equal(refusalOf(broken), "keep-push-refused");
    assert.match(JSON.stringify(old.answer(broken)), /faces\/steward/, "the refused push names its tree");
    for (const t of trees.filter((x) => x.rel !== "faces/steward" && x.head !== null)) {
      assert.equal(git(t.dir, "rev-parse", `refs/remotes/origin/${t.branch}`), t.head, `${t.rel} pushed beside the refused tree`);
    }
    assert.deepEqual(redNow(), [`keep ${kept.tessera} landed-absent`], "a refused push lands nothing");
    git(steward.dir, "remote", "set-url", "origin", origins.get("faces/steward"));
    const cured = old.answer(old.must(["rite", "keep", "workspace=backup", "json=true"])).data;
    assert.equal(cured.par, true, JSON.stringify(cured));
    assert.deepEqual(cured.landed.map((l) => l.tessera), [kept.tessera], JSON.stringify(cured));
    assert.equal(cured.cut, kept.cut, "the tessera lands at the cut the vessel derived");
    assert.equal(line("keep").returnsLeft, 1, "the mended keep rode the return already spent");
    for (const t of keepTreesOf(old.root)) {
      if (t.head === null) continue;
      assert.equal(git(fileURLToPath(origins.get(t.rel)), "rev-parse", `refs/heads/${t.branch}`), t.head, `${t.rel}'s origin holds its head`);
    }
    // THE WORKSPACE CARRIES devices/ ALONE: the sessions ride there, and nothing lands under house/.
    const carried = git(fileURLToPath(backup), "ls-tree", "-r", "--name-only", "main").split("\n").filter(Boolean);
    assert.ok(carried.length > 0 && carried.every((p) => p.startsWith("devices/")), carried.join(" "));
    assert.doesNotMatch(git(fileURLToPath(backup), "show", `main:${cured.sessions.device}/config/claude.json`), /u-scratch/);
    assert.deepEqual(redNow(), []);
    // Unmoved: nothing commits, nothing spends, and if-due keeps nothing.
    const still = old.answer(old.must(["rite", "keep", "workspace=backup", "json=true"])).data;
    assert.deepEqual({ committed: still.committed, landed: still.landed }, { committed: false, landed: [] }, JSON.stringify(still));
    assert.equal(line("keep").returnsLeft, 1, "an unmoved keep spends nothing");
    const idle = old.answer(old.must(["rite", "keep", "if-due=true", "workspace=backup", "json=true"])).data;
    assert.equal(idle.due, false, JSON.stringify(idle));
    // A TREE WITH NO ORIGIN reads unbacked by name, and never stops the keep.
    const stray = join(old.root, "realms", "stray");
    mkdirSync(stray, { recursive: true });
    git(stray, "init", "-q");
    writeFileSync(join(stray, "README"), "a tree no origin backs\n");
    git(stray, "add", "README");
    git(stray, "commit", "-q", "-m", "stray");
    const named = old.answer(old.must(["rite", "keep", "workspace=backup", "sessions=false", "json=true"])).data;
    assert.ok(named.unbacked.includes("realms/stray"), JSON.stringify(named));
    rmSync(stray, { recursive: true, force: true });

    // ── the census before the down ───────────────────────────────────────────────────────────────────────────────
    const snapshot = join(scratch, "census-old.json");
    const taken = spawnSync(process.execPath, [tool, "census", "--root", old.root, "--port", String(old.port), "--label", "old", "--out", snapshot], { cwd: repo, encoding: "utf8", env: process.env });
    assert.equal(taken.status, 0, taken.stderr);
    const oldRoot = old.root;
    await old.stop();

    // ── H4: THE RESTORE DRILL: fresh clones of each origin, a brand-new founding, par ────────────────────────────
    const fresh = await standHouse("new", "steward", (root) => {
      for (const [rel, url] of origins) git(scratch, "clone", "-q", url, join(root, rel));
      for (const dir of ["config"]) if (existsSync(join(oldRoot, dir))) cpSync(join(oldRoot, dir), join(root, dir), { recursive: true });
      // THE IDENTITY-BOUND CONFIG leaves before the founding (founding runbook #/fresh-state); the share file and the consent stay.
      for (const rel of ["last-worn-face", "kukulu-permanent.json", "face-labels", "kahua-index.toml"]) rmSync(join(root, "config", rel), { recursive: true, force: true });
      for (const f of existsSync(join(root, "config")) ? readdirSync(join(root, "config")) : []) if (f.startsWith("standing-report.")) rmSync(join(root, "config", f), { force: true });
    });
    houses.push(fresh);
    assert.ok(readdirSync(join(fresh.root, "faces", "steward")).includes(".git"), "the steward's tree came back as a clone");
    const r = spawnSync(process.execPath, [tool, "--old", snapshot, "--new", fresh.root, "--new-port", String(fresh.port), "--json"], { cwd: repo, encoding: "utf8", env: process.env, maxBuffer: 256 * 1024 * 1024 });
    let receipt = null;
    try { receipt = JSON.parse(r.stdout); } catch { assert.fail(`the witness answered no receipt (exit ${r.status}):\n${r.stdout.slice(0, 2000)}\n${r.stderr.slice(-3000)}`); }
    assert.equal(receipt.verdict, "par", JSON.stringify(receipt.differences, null, 1));
    assert.equal(r.status, 0);
    assert.ok(receipt.counts.memes >= 3, `the reading saw the carried memes: ${JSON.stringify(receipt.counts)}`);
    assert.ok(receipt.counts.plain >= 1, `the reading saw the free-titled record: ${JSON.stringify(receipt.counts)}`);
  } finally {
    for (const [k, v] of [["GIT_CONFIG_GLOBAL", priorGit.global], ["GIT_CONFIG_SYSTEM", priorGit.system]]) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
    for (const h of houses) await h.stop();
    for (const h of houses) rmSync(h.root, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
    rmSync(scratch, { recursive: true, force: true });
  }
});
