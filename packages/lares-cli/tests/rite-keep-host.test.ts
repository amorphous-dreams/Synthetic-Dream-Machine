/**
 * rite-keep-host — the keep rite's host half: each owner tree that names an `origin` pushes there (here LOCAL bare repos under
 * the scratch root, `file://`, never any host beyond this machine), this device's sessions go into the operator's backup repo
 * (`devices/` alone; nothing rests under `house/`), and the tessera lands at the cut the vessel spent a return over.
 *
 *   KT1  the full walk: each backed tree's branch lands in its bare remote, the tree with no origin reads unbacked and named
 *        with its cure, one commit carries `devices/<name>-<id8>/` alone into the backup repo, and the landing reads par;
 *   KT2  a push one tree refuses never stops the others: the rest land, the keep exits non-zero and lands nothing; the remote
 *        mended, the rite run again pushes what waits and lands that very tessera;
 *   KT3  `if-due=true` over standing trees and unmoved sessions spends nothing and pushes nothing; a backed tree that moved keeps;
 *   KT4  the guard: a change in the backup repo outside this device's dir (a stray `house/` edit among them) refuses before the
 *        vessel half runs; another device's dir, or this dir under another uuid, refuses the same way;
 *   KT5  with the vessel down the keep names where the lei lives, exits non-zero, and pushes no tree and no session;
 *   KT6  sessions that moved over standing trees spend a return of their own (`begin` at the cut), and ride a return a keep
 *        already spent and never landed;
 *   KT7  `sessions: false` keeps the trees alone: the backup repo takes no commit and no push;
 *   KT8  an upstream another clone moved stands beneath the keep's sessions commit, which names the keep's neutral author;
 *   KT9  a secret-shaped session file stays out of the commit, in place, named with its cure;
 *   KT10 a spent lei refuses first, before the mirror, the scan or the flush; a refill strung inline lets the keep go on once;
 *   KT11 the face the vessel half acted as rides every entry after the cut and the by-hand landing; a code reads once;
 *   KT12 a backed realm whose offerings fold its origin has not heard keeps, even under `if-due=true` over standing trees: the
 *        fold rides `refs/offerings` to the origin and the realm lays `refs/remotes/origin/offerings`, the peer's last-heard fold;
 *   KF3  a keep right after a turn waits for the commit that turn left running, so the push carries the turn's words;
 *   KH8, KH17, KH19 the host's workspace pairs and the secret-shape guard, as before.
 *
 * Real git over scratch repos; the vessel's entries answer from a recorded fake that derives the cut off the same trees.
 */
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { spawnSync } from "node:child_process";
import { EventEmitter } from "node:events";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { OFFERINGS_PEER_REF, foldOfferings, heardOfferingsRef, keepCutOf, keepTreesOf, offerBody, treesStandPushed } from "@lararium/node";
import { riteKeepHost, secretShapes, workspaceFromPairs, type GitAnswer, type KeepHostPorts } from "../src/rite-keep-host.js";
import { KeepRefused } from "../src/rite-keep.js";
import type { ShoreFlushReading } from "../src/shore-core.js";
import { readOrMintDevice, sessionSources, type SessionSources } from "../src/keep-sessions.js";
import { keepSessionsOn } from "../src/keep-config.js";
import { keepPlan } from "../src/commands/rite.js";
import { parseArgs } from "../src/parse-args.js";
import { custodyFrameHandler } from "../../lararium-node/src/custody-frames.js";
import { armFacePoolWatch, sittingsSealed } from "../../lararium-node/src/watch-core.js";
import { commitFile, ownerTree } from "../../lararium-node/tests/support/keep-trees-rig.js";

let scratch: string, gitConfig: string;

/**
 * The four samples the operator's session mirror held where the keep refused (2026-11-19), verbatim as the JSONL bytes read:
 * a grep line, a transcript path, prose after a doubly escaped newline, and the header in discussion with no body. The header
 * splits (`${"-----"}`) so this file names no header itself.
 */
const MIRROR_SAMPLES: readonly string[] = [
  `${"-----"}BEGIN OPENSSH PRIVATE KEY-----\\npackages/lares-cli/src/rite-keep-host.ts:14: *                    A dir another device o`,
  `${"-----"}BEGIN OPENSSH PRIVATE KEY-----\\n-Dream-Machine/51e9b3fb-b3f5-4d7f-85a6-6102d371292f/subagents/agent-a027c23eb9d9a9f13.js`,
  `${"-----"}BEGIN OPENSSH PRIVATE KEY-----\\\\npackages/lares-cli/src/rite-keep-\\nthe key. It's \`~/.claude/projects/…/51e9b3fb…/subage`,
  Array.from({ length: 14 }, () => `${"-----"}BEGIN OPENSSH PRIVATE KEY-----\\\` in discussion with no key body after it`).join(" "),
];

function runGit(dir: string, argv: readonly string[], extraEnv?: Readonly<Record<string, string>>): GitAnswer {
  const env: NodeJS.ProcessEnv = { ...process.env, GIT_CONFIG_GLOBAL: gitConfig, GIT_CONFIG_SYSTEM: "/dev/null" };
  for (const k of ["GIT_DIR", "GIT_WORK_TREE", "GIT_COMMON_DIR", "GIT_INDEX_FILE"]) delete env[k];
  Object.assign(env, extraEnv);
  const r = spawnSync("git", ["-C", dir, ...argv], { encoding: "utf8", env });
  return { code: r.status ?? 1, stdout: r.stdout ?? "", stderr: r.stderr ?? "" };
}
const must = (dir: string, ...argv: string[]): string => {
  const r = runGit(dir, argv);
  expect(r.code, `git ${argv.join(" ")}: ${r.stderr}`).toBe(0);
  return r.stdout.trim();
};

/** A scratch home's Claude Code state, and the sources that read it: the device's sessions as the keep mirrors them. */
function fakeSessions(at: string): { sources: SessionSources; claude: string; put: (rel: string, text: string, ageSec?: number) => void } {
  const home = join(at, "home"), claude = join(home, ".claude");
  const put = (rel: string, text: string, ageSec = 3600): void => {
    const abs = join(claude, ...rel.split("/"));
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, text);
    const when = Date.now() / 1000 - ageSec;
    utimesSync(abs, when, when);
  };
  put("CLAUDE.md", "# the operator's rule\n");
  put("projects/-home-me-proj/memory/MEMORY.md", "# Memory Index\n");
  put("projects/-home-me-proj/aaaa.jsonl", '{"type":"user","text":"an idle transcript"}\n');
  writeFileSync(join(home, ".claude.json"), '{"userID": "u-123", "numStartups": 1}\n');
  writeFileSync(join(at, "machine-id"), "0123456789abcdef0123456789abcdef\n");
  return { sources: { ...sessionSources({ HOME: home, LARES_MACHINE_ID_FILE: join(at, "machine-id") }), hostname: () => "hale", zstd: (src, dest) => { writeFileSync(dest, readFileSync(src)); return true; }, unzstd: (path) => readFileSync(path), unzstdChunks: async function* (path) { yield readFileSync(path); } }, claude, put };
}

/**
 * The house root with three owner trees (`faces/steward` and `realms/herm` backed by bare remotes, `faces/wanderer` with no
 * origin), the backup repo's bare remote and the workspace clone of it, the device's sessions, and the vessel's entries.
 */
function rig(over: { at?: string } = {}) {
  const at = over.at ?? scratch;
  mkdirSync(at, { recursive: true });
  const house = join(at, "house-root");
  const steward = ownerTree(house, "faces/steward", { origin: true });
  const wanderer = ownerTree(house, "faces/wanderer");
  const herm = ownerTree(house, "realms/herm", { origin: true });
  const remote = join(at, "backup.git"), ws = join(at, "workspace");
  const sessions = fakeSessions(at);
  const device = `devices/${readOrMintDevice(sessions.sources).dir}`;
  mkdirSync(remote);
  must(remote, "init", "-q", "--bare");
  must(at, "clone", "-q", remote, ws);
  writeFileSync(join(ws, "README.md"), "the operator's backup repo\n");
  must(ws, "add", "README.md");
  must(ws, "commit", "-q", "-m", "readme");
  must(ws, "push", "-q", "origin", "HEAD:refs/heads/main");
  const calls: string[] = [], said: string[] = [];
  const state = { n: 0, returns: 12, down: false, granted: false, tesserae: [] as { tessera: string; head: string; landed: string | null }[] };
  const spend = (head: string): { tessera: string } | null => {
    if (state.returns <= 0) return null;
    state.returns--;
    const tessera = String(++state.n).repeat(64).slice(0, 64);
    state.tesserae.push({ tessera, head, landed: null });
    return { tessera };
  };
  const ports: KeepHostPorts = {
    sessions: sessions.sources,
    workspaceDir: (name) => { expect(name).toBe("backup"); return ws; },
    trees: () => keepTreesOf(house),
    git: async (dir, argv, env) => runGit(dir, argv, env),
    say: (line) => { said.push(line); },
    entry: async (verb, args) => {
      calls.push(`${verb} ${JSON.stringify(args)}`);
      if (state.down) return { ok: false, code: "rite-entry-unreached", message: "the entry answered no reading (exit 3)" };
      // THE VESSEL DERIVES THE CUT off the very trees the host reads.
      const trees = keepTreesOf(house), cut = keepCutOf(trees);
      if (verb === "begin") {
        if (args["rite"] !== "keep" || args["branch"] !== "backup" || args["head"] !== cut) return { ok: false, code: "rite-tree-differs", message: "the trees derive another cut" };
        const spent = spend(cut);
        return spent === null ? { ok: false, code: "lei-returns-spent", message: "the keep lei holds no return" } : { ok: true, output: { ...spent, rite: "keep", lei: "d".repeat(64), n: state.n } };
      }
      if (verb === "keep-cut") {
        if (state.granted) return { ok: true, output: { kept: false, standing: treesStandPushed(trees), granted: true, cut } };
        if (treesStandPushed(trees)) return { ok: true, output: { kept: false, standing: true, cut } };
        const spent = spend(cut);
        return spent === null ? { ok: false, code: "lei-returns-spent", message: "the keep lei holds no return" } : { ok: true, output: { kept: true, cut, ...spent, lei: "d".repeat(64), n: state.n } };
      }
      if (verb === "receipts") {
        const red = state.tesserae.filter((t) => t.landed === null).map((t) => ({ tessera: t.tessera, rite: "keep", red: "landed-absent", branch: "backup", head: t.head }));
        return { ok: true, output: { conferre: { par: [], red } } };
      }
      const t = state.tesserae.find((x) => x.tessera === args["tessera"]);
      if (!t) return { ok: false, code: "rite-begun-absent", message: "none" };
      t.landed = String(args["head"]);
      return { ok: true, output: { tessera: t.tessera, par: t.head === t.landed } };
    },
  };
  const commits = (): number => Number(must(ws, "rev-list", "--count", "HEAD"));
  const remoteHead = (bare: string): string => runGit(bare, ["rev-parse", "-q", "--verify", "refs/heads/main"]).stdout.trim();
  return { house, steward, wanderer, herm, remote, ws, calls, said, state, ports, commits, remoteHead, sessions, device };
}

beforeEach(() => {
  scratch = mkdtempSync(join(tmpdir(), "lar-keep-host-"));
  gitConfig = join(scratch, "gitconfig");
  writeFileSync(gitConfig, "[user]\n\tname = Keeper\n\temail = keeper@example.invalid\n[init]\n\tdefaultBranch = main\n[commit]\n\tgpgsign = false\n[protocol \"file\"]\n\tallow = always\n");
});
afterEach(() => { rmSync(scratch, { recursive: true, force: true }); });

describe("the keep rite, host half", () => {
  test("KT1 RED: each backed tree's branch lands in its bare remote, the unbacked tree reads named with its cure, the backup repo takes devices/ alone, and the landing reads par", async () => {
    const r = rig();
    const out = await riteKeepHost(r.ports, { workspace: "backup" });
    const { tessera, cut } = out.data as { tessera: string; cut: string };
    expect(out.data, JSON.stringify(out.data)).toMatchObject({ kept: true, committed: true, pushed: true, par: true, unbacked: ["faces/wanderer"], landed: [{ tessera, par: true }] });
    expect(out.code).toBe(0);
    expect(r.remoteHead(r.steward.bare!)).toBe(must(r.steward.dir, "rev-parse", "HEAD"));
    expect(r.remoteHead(r.herm.bare!)).toBe(must(r.herm.dir, "rev-parse", "HEAD"));
    expect(out.data["trees"]).toEqual([{ tree: "faces/steward", pushed: true }, { tree: "realms/herm", pushed: true }]);
    expect(r.said.some((l) => l.includes(`faces/wanderer names no origin, so it stays unbacked; seat its private repo: git -C ${r.wanderer.dir} remote add origin <url>`))).toBe(true);
    // THE BACKUP REPO carries the sessions alone: nothing under house/, one commit naming the cut.
    const tree = must(r.remote, "ls-tree", "-r", "--name-only", "main").split("\n");
    expect(tree.some((p) => p.startsWith("house/"))).toBe(false);
    expect(tree.filter((p) => p !== "README.md").every((p) => p.startsWith(`${r.device}/`)), tree.join(" ")).toBe(true);
    expect(tree).toContain(`${r.device}/config/CLAUDE.md`);
    expect(must(r.remote, "log", "-1", "--format=%s", "main")).toBe(`keep ${cut}`);
    expect(r.calls.map((c) => c.split(" ")[0])).toEqual(["keep-cut", "land"]);
    expect(r.calls[1]).toBe(`land ${JSON.stringify({ tessera, head: cut })}`);
    expect(existsSync(join(r.ws, "house"))).toBe(false);
    // CONTROL: an unchanged second keep spends nothing and pushes nothing.
    r.calls.length = 0;
    const again = await riteKeepHost(r.ports, { workspace: "backup" });
    expect(again).toMatchObject({ code: 0, data: { kept: false, committed: false, pushed: false, trees: [], landed: [], par: true } });
    expect(r.calls.map((c) => c.split(" ")[0])).toEqual(["keep-cut", "receipts"]);
  });

  test("KG1 RED: under a standing lei the trees and the sessions push, and nothing begins or lands; CONTROL: a second keep finds nothing due", async () => {
    const r = rig();
    r.state.granted = true;
    const out = await riteKeepHost(r.ports, { workspace: "backup", ifDue: true });
    expect(out, JSON.stringify(out.data)).toMatchObject({ code: 0, data: { granted: true, kept: false, committed: true, pushed: true, landed: [], par: true, trees: [{ tree: "faces/steward", pushed: true }, { tree: "realms/herm", pushed: true }] } });
    expect(r.remoteHead(r.steward.bare!)).toBe(must(r.steward.dir, "rev-parse", "HEAD"));
    expect(r.remoteHead(r.remote)).toBe(must(r.ws, "rev-parse", "HEAD"));
    expect(r.state.returns).toBe(12);
    expect(r.calls.some((c) => c.startsWith("begin") || c.startsWith("land"))).toBe(false);
    expect((await riteKeepHost(r.ports, { workspace: "backup", ifDue: true })).data).toMatchObject({ due: false, trees: [] });
  });

  test("KT2 RED: a push one tree refuses never stops the others; the keep lands nothing, and the remote mended, lands that very tessera", async () => {
    const r = rig();
    must(r.herm.dir, "remote", "set-url", "origin", `file://${join(scratch, "nowhere.git")}`);
    const out = await riteKeepHost(r.ports, { workspace: "backup", sessions: false });
    const { tessera, cut } = out.data as { tessera: string; cut: string };
    expect(out).toMatchObject({ code: 1, data: { kept: true, stopped: "push", refusal: "keep-push-refused" } });
    expect(out.data["trees"]).toMatchObject([{ tree: "faces/steward", pushed: true }, { tree: "realms/herm", pushed: false }]);
    expect(r.remoteHead(r.steward.bare!)).toBe(must(r.steward.dir, "rev-parse", "HEAD"));
    expect(r.calls.some((c) => c.startsWith("land"))).toBe(false);
    expect(String(out.data["message"])).toContain(`Tessera ${tessera} reads red (landed-absent)`);
    expect(String(out.data["message"])).toContain(`lares rite land tessera=${tessera} head=${cut}`);
    must(r.herm.dir, "remote", "set-url", "origin", r.herm.url!);
    const again = await riteKeepHost(r.ports, { workspace: "backup", sessions: false });
    expect(again.data, JSON.stringify(again.data)).toMatchObject({ kept: true, par: true });
    expect(r.remoteHead(r.herm.bare!)).toBe(must(r.herm.dir, "rev-parse", "HEAD"));
  });

  test("KT3 RED: if-due over standing trees and unmoved sessions spends and pushes nothing; CONTROL: a backed tree that moved keeps", async () => {
    const r = rig();
    expect((await riteKeepHost(r.ports, { workspace: "backup" })).code).toBe(0);
    const argv: string[] = [];
    const watched: KeepHostPorts = { ...r.ports, git: async (dir, a) => { argv.push(a[0]!); return runGit(dir, a); } };
    r.calls.length = 0;
    const idle = await riteKeepHost(watched, { workspace: "backup", ifDue: true });
    expect(idle).toMatchObject({ code: 0, data: { kept: false, due: false } });
    expect(argv.filter((a) => ["fetch", "push", "commit", "rebase"].includes(a))).toEqual([]);
    expect(r.said.at(-1)).toMatch(/every backed tree stands pushed at cut/);
    const before = r.state.n;
    commitFile(r.herm.dir, "wikis/tavern/tavern.tid", "title: tavern\n\nthe tavern\n");
    const moved = await riteKeepHost(watched, { workspace: "backup", ifDue: true });
    expect(moved.data, JSON.stringify(moved.data)).toMatchObject({ kept: true, due: true, par: true, trees: [{ tree: "realms/herm", pushed: true }] });
    expect(r.state.n).toBe(before + 1);
    expect(r.remoteHead(r.herm.bare!)).toBe(must(r.herm.dir, "rev-parse", "HEAD"));
    // A commit in the unbacked tree alone owes nothing.
    commitFile(r.wanderer.dir, "wikis/x/x.tid", "title: x\n\nx\n");
    expect(await riteKeepHost(r.ports, { workspace: "backup", ifDue: true })).toMatchObject({ code: 0, data: { due: false } });
    // The line: if-due alone names no workspace (the CLI reads the configured one); a plain keep still needs one.
    expect(keepPlan(parseArgs(["rite", "keep", "if-due=true"]))).toEqual({ ifDue: true });
    expect(keepPlan(parseArgs(["rite", "keep", "workspace=backup", "sessions=false"]))).toEqual({ workspace: "backup", sessions: false });
    expect(() => keepPlan(parseArgs(["rite", "keep"]))).toThrow();
  });

  test("KT4 RED: a change in the backup repo outside this device's dir refuses before the vessel half runs; another device's dir, or this dir under another uuid, refuses the same way", async () => {
    const r = rig();
    mkdirSync(join(r.ws, "house"));
    writeFileSync(join(r.ws, "house", "manifest.json"), "{}\n");
    const out = await riteKeepHost(r.ports, { workspace: "backup" });
    expect(out).toMatchObject({ code: 1, data: { refusal: "keep-tree-unclean", stopped: "guard", outside: ["house/manifest.json"] } });
    expect(String(out.data["message"])).toContain(`outside ${r.device}/`);
    expect(r.calls).toEqual([]);
    rmSync(join(r.ws, "house"), { recursive: true });
    mkdirSync(join(r.ws, "devices", "another-00000000"), { recursive: true });
    writeFileSync(join(r.ws, "devices", "another-00000000", "note"), "another device's file\n");
    expect(await riteKeepHost(r.ports, { workspace: "backup" })).toMatchObject({ code: 1, data: { refusal: "keep-tree-unclean", outside: ["devices/another-00000000/note"] } });
    rmSync(join(r.ws, "devices", "another-00000000"), { recursive: true });
    mkdirSync(join(r.ws, r.device), { recursive: true });
    writeFileSync(join(r.ws, r.device, "DEVICE.json"), '{"uuid": "00000000-0000-5000-8000-000000000000", "name": "hale"}');
    expect(await riteKeepHost(r.ports, { workspace: "backup" })).toMatchObject({ code: 1, data: { refusal: "keep-device-foreign", stopped: "guard" } });
    expect(r.calls).toEqual([]);
    expect(r.state.returns).toBe(12);
    rmSync(join(r.ws, r.device), { recursive: true });
    expect((await riteKeepHost(r.ports, { workspace: "backup" })).code).toBe(0);
  });

  test("KT5 RED: with the vessel down the keep names where the lei lives, exits non-zero, and pushes no tree and no session", async () => {
    const r = rig();
    const argv: string[] = [];
    const watched: KeepHostPorts = { ...r.ports, git: async (dir, a) => { argv.push(a[0]!); return runGit(dir, a); } };
    r.state.down = true;
    for (const ifDue of [false, true]) {
      const out = await riteKeepHost(watched, { workspace: "backup", ifDue });
      expect(out).toMatchObject({ code: 1, data: { refusal: "rite-entry-unreached", stopped: "keep" } });
      expect(String(out.data["message"])).toContain("the keep lei lives in the vessel; up, then keep");
    }
    expect(argv.filter((a) => ["add", "commit", "fetch", "rebase", "push"].includes(a))).toEqual([]);
    expect(r.remoteHead(r.steward.bare!)).toBe("");
    r.state.down = false;
    expect((await riteKeepHost(r.ports, { workspace: "backup" })).data).toMatchObject({ kept: true, par: true });
  });

  test("KT6 RED: sessions that moved over standing trees spend a return of their own at the cut; a return spent and never landed carries them instead", async () => {
    const r = rig();
    expect((await riteKeepHost(r.ports, { workspace: "backup" })).code).toBe(0);
    expect(r.state.returns).toBe(11);
    r.calls.length = 0;
    r.sessions.put("projects/-home-me-proj/memory/heron.md", "the heron came back\n");
    const out = await riteKeepHost(r.ports, { workspace: "backup" });
    const cut = String(out.data["cut"]);
    expect(out.data, JSON.stringify(out.data)).toMatchObject({ kept: false, committed: true, pushed: true, par: true, sessions: { moved: true, spent: true } });
    expect(r.calls.map((c) => c.split(" ")[0])).toEqual(["keep-cut", "receipts", "begin", "receipts", "land"]);
    expect(r.calls[2]).toBe(`begin ${JSON.stringify({ rite: "keep", branch: "backup", head: cut })}`);
    expect(r.state.returns).toBe(10);
    expect(must(r.remote, "show", "--name-only", "--format=", "main").split("\n")).toEqual([`${r.device}/projects/-home-me-proj/memory/heron.md`]);
    // A RETURN ALREADY SPENT CARRIES THE SESSIONS: a keep whose backup push failed left its tessera owed at the cut.
    const o = rig({ at: join(scratch, "second") });
    must(o.ws, "remote", "set-url", "origin", join(scratch, "nowhere.git"));
    expect(await riteKeepHost(o.ports, { workspace: "backup" })).toMatchObject({ code: 1, data: { refusal: "keep-push-refused", committed: true } });
    const spent = o.state.returns;
    must(o.ws, "remote", "set-url", "origin", o.remote);
    for (const t of [o.steward, o.herm]) must(t.dir, "push", "-q", "origin", "HEAD:refs/heads/main");
    o.sessions.put("projects/-home-me-proj/memory/kite.md", "fly the kite low\n");
    o.calls.length = 0;
    const rode = await riteKeepHost(o.ports, { workspace: "backup" });
    expect(rode.data, JSON.stringify(rode.data)).toMatchObject({ kept: false, committed: true, pushed: true, par: true, sessions: { moved: true, spent: false } });
    expect(o.state.returns).toBe(spent);
    expect(must(o.remote, "show", `main:${o.device}/projects/-home-me-proj/memory/kite.md`)).toBe("fly the kite low");
  });

  test("KT7 RED: sessions=false keeps the trees alone: the backup repo takes no commit and no push; the switch reads the flag, then LARES_KEEP_SESSIONS", async () => {
    const r = rig();
    const n = r.commits();
    const out = await riteKeepHost(r.ports, { workspace: "backup", sessions: false });
    expect(out.data, JSON.stringify(out.data)).toMatchObject({ kept: true, committed: false, pushed: false, par: true });
    expect(out.data["sessions"]).toBeUndefined();
    expect(existsSync(join(r.ws, "devices"))).toBe(false);
    expect(r.commits()).toBe(n);
    expect(r.remoteHead(r.steward.bare!)).toBe(must(r.steward.dir, "rev-parse", "HEAD"));
    expect(keepSessionsOn(undefined, {}, null)).toBe(true);
    expect(keepSessionsOn(undefined, { LARES_KEEP_SESSIONS: "0" }, null)).toBe(false);
    expect(keepSessionsOn(undefined, {}, "LARES_KEEP_SESSIONS=off\n")).toBe(false);
    expect(keepSessionsOn(true, { LARES_KEEP_SESSIONS: "0" }, null)).toBe(true);
  });

  test("concurrent keeps preserve both snapshots and leave a clean workspace", async () => {
    const r = rig();
    let second: Awaited<ReturnType<typeof riteKeepHost>> | undefined;
    let entered = false;
    const firstPorts: KeepHostPorts = { ...r.ports, git: async (dir, args, env) => {
      if (!entered && dir === r.ws && args[0] === "push") {
        entered = true;
        const captured = must(dir, "rev-parse", "HEAD");
        r.sessions.put("projects/-home-me-proj/memory/second.md", "second snapshot\n");
        second = await riteKeepHost(r.ports, { workspace: "backup" });
        return runGit(dir, args.map((arg) => arg.replace(/^HEAD:/, `${captured}:`)), env);
      }
      return runGit(dir, args, env);
    } };
    const first = await riteKeepHost(firstPorts, { workspace: "backup" });
    expect(first.code, JSON.stringify(first.data)).toBe(0);
    expect(second?.code).toBe(0);
    expect(first.code).toBe(0);
    expect(must(r.remote, "show", `main:${r.device}/projects/-home-me-proj/memory/second.md`)).toBe("second snapshot");
    expect(must(r.ws, "status", "--porcelain")).toBe("");
  });

  test("a device file rewritten while the push runs keeps its newer bytes in the workspace, and the next keep carries them", async () => {
    const r = rig();
    const rel = `${r.device}/projects/-home-me-proj/memory/heron.md`;
    r.sessions.put("projects/-home-me-proj/memory/heron.md", "first words\n");
    const ports: KeepHostPorts = { ...r.ports, git: async (dir, args, env) => {
      if (dir === r.ws && args[0] === "push") { writeFileSync(join(r.ws, rel), "newer words\n"); r.sessions.put("projects/-home-me-proj/memory/heron.md", "newer words\n"); }
      return runGit(dir, args, env);
    } };
    expect((await riteKeepHost(ports, { workspace: "backup" })).code).toBe(0);
    expect(must(r.remote, "show", `main:${rel}`)).toBe("first words");
    expect(readFileSync(join(r.ws, rel), "utf8")).toBe("newer words\n");
    expect((await riteKeepHost(r.ports, { workspace: "backup" })).code).toBe(0);
    expect(must(r.remote, "show", `main:${rel}`)).toBe("newer words");
    expect(must(r.ws, "status", "--porcelain")).toBe("");
  });

  test("sessions push preserves an unpushed local commit", async () => {
    const r = rig();
    writeFileSync(join(r.ws, "LOCAL"), "local work\n");
    must(r.ws, "add", "LOCAL");
    must(r.ws, "commit", "-q", "-m", "local work");
    const local = must(r.ws, "rev-parse", "HEAD");
    const out = await riteKeepHost(r.ports, { workspace: "backup" });
    expect(out.code, JSON.stringify(out.data)).toBe(0);
    expect(runGit(r.remote, ["merge-base", "--is-ancestor", local, "main"]).code).toBe(0);
    expect(must(r.remote, "show", "main:LOCAL")).toBe("local work");
    expect(must(r.ws, "status", "--porcelain")).toBe("");
  });

  test("KT8: an upstream another clone moved stands beneath the keep's sessions commit, which names the keep's neutral author; the other clone's commit keeps its own", async () => {
    const r = rig();
    const other = join(scratch, "other");
    must(scratch, "clone", "-q", r.remote, other);
    writeFileSync(join(other, "NOTE"), "another device's note\n");
    must(other, "add", "NOTE");
    must(other, "commit", "-q", "-m", "elsewhere");
    must(other, "push", "-q", "origin", "HEAD:refs/heads/main");
    const out = await riteKeepHost(r.ports, { workspace: "backup" });
    expect(out).toMatchObject({ code: 0, data: { pushed: true, par: true } });
    expect(must(r.remote, "log", "--format=%s", "main").split("\n")).toEqual([`keep ${String(out.data["cut"])}`, "elsewhere", "readme"]);
    const who = must(r.remote, "log", "--format=%an <%ae>|%cn <%ce>", "main").split("\n");
    expect(who[0]).toBe("Lares Keep <keep@lares.invalid>|Lares Keep <keep@lares.invalid>");
    expect(who[1]).toBe("Keeper <keeper@example.invalid>|Keeper <keeper@example.invalid>");
  });

  test("KT9 RED: a secret-shaped session file stays out of the commit, in place and named with its cure; the clean files push", async () => {
    const r = rig();
    r.sessions.put("projects/-home-me-proj/memory/token.md", `the token ${"ghp_"}${"y".repeat(36)}\n`);
    r.sessions.put("projects/-home-me-proj/bbbb.jsonl", `{"type":"user","text":"${"sk-ant-api03-"}${"z".repeat(90)}"}\n`);
    const out = await riteKeepHost(r.ports, { workspace: "backup" });
    expect(out.data, JSON.stringify(out.data)).toMatchObject({ committed: true, pushed: true, par: true });
    const line = r.said.filter((l) => /withheld from the commit/.test(l));
    expect(line).toHaveLength(1);
    expect(line[0]).toContain(`${r.device}/projects/-home-me-proj/memory/token.md (github-token)`);
    expect(line[0]).toContain(`${r.device}/projects/-home-me-proj/sessions/bbbb.jsonl.zst (anthropic-key)`);
    expect(r.said.join("\n")).not.toMatch(/ghp_|sk-ant-|yyyy|zzzz/);
    const tree = must(r.remote, "ls-tree", "-r", "--name-only", "main");
    expect(tree).toContain(`${r.device}/config/CLAUDE.md`);
    expect(tree).not.toContain("token.md");
    expect(existsSync(join(r.ws, r.device, "projects/-home-me-proj/memory/token.md"))).toBe(true);
    commitFile(r.steward.dir, "wikis/steward-notes/more.tid", "title: more\n\nmore\n");
    expect((await riteKeepHost(r.ports, { workspace: "backup" })).code).toBe(0);
  });

  test("KT10 RED: a spent lei refuses first, before the mirror, the scan or the flush; a refill strung inline lets the keep go on once", async () => {
    const r = rig();
    const touched: string[] = [];
    const lei = (standing: boolean): NonNullable<KeepHostPorts["leiShow"]> => async () => ({ ok: true, output: { lei: standing ? { standing: true } : { standing: false, refusal: "returns-spent", after: "a".repeat(64), returns: 12 } } });
    const watched = (standing: boolean): KeepHostPorts => ({ ...r.ports, leiShow: lei(standing), flush: async () => { touched.push("flush"); return null; }, entry: async (verb, args) => { touched.push(`entry:${verb}`); return r.ports.entry(verb, args); } });
    const out = await riteKeepHost(watched(false), { workspace: "backup", face: 0 });
    expect(out).toMatchObject({ code: 1, data: { refusal: "lei-returns-spent" } });
    expect(String(out.data["message"])).toContain("`lares lei kui rite=keep branch=backup returns=12 face=0`");
    expect(touched).toEqual([]);
    expect(existsSync(join(r.ws, r.device))).toBe(false);
    expect((await riteKeepHost(watched(true), { workspace: "backup" })).code).toBe(0);
    expect(touched).toContain("flush");
    // THE REFILL: a vessel half stopped on a spent lei strings what the refusal names, then goes on once.
    const s = rig({ at: join(scratch, "refill") }); const strung = { n: 0 }; const asked: unknown[] = [];
    const spentEntry: KeepHostPorts["entry"] = async (verb, args) => {
      if (verb === "keep-cut" && strung.n === 0) { s.calls.push(`${verb} ${JSON.stringify(args)}`); return { ok: false, code: "lei-returns-spent", message: "no keep lei stands for the workspace \"backup\" (returns-spent); the hand strings one: `lares lei kui rite=keep branch=backup returns=6 face=0`" }; }
      return s.ports.entry(verb, args);
    };
    const yes = await riteKeepHost({ ...s.ports, sessions: null, entry: spentEntry, refill: async (req) => { asked.push(req); strung.n++; return { strung: true, remedy: "unused" }; } }, { workspace: "backup" });
    expect(asked).toEqual([{ rite: "keep", branch: "backup", returns: 6, face: 0 }]);
    expect(yes.code).toBe(0);
  });

  test("KT11 keep-acts-as-the-keep-face: the face the vessel half acted as rides every entry after the cut and the by-hand landing; a code reads once", async () => {
    const r = rig();
    const entry = r.ports.entry;
    const asKeep: KeepHostPorts["entry"] = async (verb, args) => { const a = await entry(verb, args); return verb === "keep-cut" && a.ok ? { ok: true, output: { ...a.output, face: 0, faceBy: "keep" } } : a; };
    must(r.steward.dir, "remote", "set-url", "origin", `file://${join(scratch, "nowhere-face.git")}`);
    const out = await riteKeepHost({ ...r.ports, sessions: null, entry: asKeep }, { workspace: "backup" });
    expect(r.calls[0]).toBe(`keep-cut ${JSON.stringify({ workspace: "backup" })}`);
    expect(out).toMatchObject({ code: 1, data: { stopped: "push", face: 0, faceBy: "keep" } });
    expect(String(out.data["message"])).toContain(`head=${String(out.data["cut"])} face=0`);
    expect(r.said.some((l) => /acting as h0, the keep's face/.test(l))).toBe(true);
    const n = rig({ at: join(scratch, "named") });
    await riteKeepHost({ ...n.ports, sessions: null }, { workspace: "backup", face: 2 });
    expect(n.calls[0]).toBe(`keep-cut ${JSON.stringify({ workspace: "backup", face: 2 })}`);
    const l = rig({ at: join(scratch, "locked") });
    const locked = await riteKeepHost({ ...l.ports, sessions: null, entry: async (verb, args) => (verb === "keep-cut" ? { ok: false, code: "vessel-locked", message: "vessel-locked: run `lares wear`, then run again" } : l.ports.entry(verb, args)) }, { workspace: "backup" });
    expect(locked).toMatchObject({ code: 1, data: { refusal: "vessel-locked" } });
    expect(l.said.find((x) => x.startsWith("keep: vessel-locked"))).toBe("keep: vessel-locked: run `lares wear`, then run again");
  });

  test("KH8 RED: beside the container house the host reads the workspace's directory from LARES_WORKSPACES; a name it never pairs, or a relative dir, refuses by name", () => {
    expect(workspaceFromPairs("backup", "notes=/srv/notes; backup=/srv/house-backup ;")).toBe("/srv/house-backup");
    for (const configured of ["", "notes=/srv/notes", "backup=relative/dir"]) {
      expect(() => workspaceFromPairs("backup", configured), configured).toThrow(KeepRefused);
    }
    try { workspaceFromPairs("backup", ""); } catch (e) { expect((e as KeepRefused).code).toBe("keep-workspace-unnamed-on-host"); }
  });

  test("KH17 a private-key header trips the guard only with key material after it: a header named in prose passes, a header with a base64 body refuses, in real lines, CRLF, escaped \\n and doubly escaped \\\\n", () => {
    const BEGIN = `${"-----"}BEGIN OPENSSH PRIVATE KEY-----`, END = `${"-----"}END OPENSSH PRIVATE KEY-----`;
    const lines = Array.from({ length: 5 }, (_, i) => `b3BlbnNzaC1rZXktdjEAAAAABG5vbmUAAAAEbm9uZQAAAAAAAAABAAAAMwAAAAtzc2gtZWQyNTUxOQ${i}`);
    const header = `${"-----"}BEGIN OPENSSH PRIVATE KEY`;
    // PROSE: the header named in discussion, again and again, with no body after any mention, passes.
    const prose = Array.from({ length: 14 }, (_, i) => `{"type":"assistant","text":"turn ${i}: the guard reads \`${BEGIN}\` in a transcript\\nand no key follows it"}`).join("\n");
    expect(secretShapes(prose)).toEqual([]);
    expect(secretShapes(`the header ${BEGIN} then prose`)).toEqual([]);
    expect(secretShapes(`${BEGIN}\nMIIEvQ\n${END}`)).toEqual([]);
    expect(secretShapes(`${BEGIN}\n${"0123456789abcdef".repeat(2)}\nthe commit, not a key`)).toEqual([]);
    expect(secretShapes(`${BEGIN}\n${END}`)).toEqual([]);
    // MATERIAL: the header, then a base64 body of real length, refuses in every carriage a file meets.
    expect(secretShapes(`${BEGIN}\n${lines.join("\n")}\n${END}\n`)).toEqual([header]);
    expect(secretShapes(`${BEGIN}\r\n${lines.join("\r\n")}\r\n${END}\r\n`)).toEqual([header]);
    expect(secretShapes(`{"text":"${BEGIN}\\n${lines.join("\\n")}\\n${END}\\n"}`)).toEqual([header]);
    expect(secretShapes(`{"text":"{\\"text\\":\\"${BEGIN}\\\\n${lines.join("\\\\n")}\\\\n${END}\\"}"}`)).toEqual([header]);
    expect(secretShapes(`${BEGIN}${lines.join("")}${END}`)).toEqual([header]);
    expect(secretShapes(`  ${BEGIN}\n  ${lines.join("\n  ")}\n  ${END}`)).toEqual([header]);
    // A body with no END line inside the window still reads as material; so does an encrypted PEM with its header fields.
    expect(secretShapes(`${BEGIN}\n${lines.join("\n")}`)).toEqual([header]);
    const rsa = `${"-----"}BEGIN RSA PRIVATE KEY-----\nProc-Type: 4,ENCRYPTED\nDEK-Info: AES-128-CBC,0123456789ABCDEF\n\n${lines.join("\n")}\n${"-----"}END RSA PRIVATE KEY-----`;
    expect(secretShapes(rsa)).toEqual([`${"-----"}BEGIN RSA PRIVATE KEY`]);
    // Prose that mentions the header and a key that stands later both read: the key alone counts.
    expect(secretShapes(`${prose}\n${BEGIN}\n${lines.join("\n")}\n${END}`)).toEqual([header]);
    // The other shapes read as before.
    expect(secretShapes(`token ${"ghp_"}${"x".repeat(36)}`)).toEqual([`${"ghp_"}${"x".repeat(36)}`]);
  });

  test("KH19 a body line reads whole: the operator's four mirror samples pass (a path, prose or a short token after an escaped newline is no key), as do short identifiers and hex digests after a header; real-shaped keys wrapped at 70 and 64 still refuse", () => {
    const BEGIN = `${"-----"}BEGIN OPENSSH PRIVATE KEY-----`, END = `${"-----"}END OPENSSH PRIVATE KEY-----`;
    const header = `${"-----"}BEGIN OPENSSH PRIVATE KEY`;
    // THE FOUR SAMPLES, verbatim as the session mirror held them (JSONL, escaped once or twice).
    for (const sample of MIRROR_SAMPLES) {
      expect(secretShapes(sample), sample).toEqual([]);
      expect(secretShapes(`{"type":"assistant","text":"${sample}"}`), sample).toEqual([]);
      expect(secretShapes(JSON.stringify({ text: sample })), sample).toEqual([]);
      expect(secretShapes(JSON.stringify({ text: JSON.stringify({ text: sample }) })), sample).toEqual([]);
    }
    expect(secretShapes(MIRROR_SAMPLES.join("\n"))).toEqual([]);
    // SHORT TOKENS after a header, each line base64-charactered yet no key line: identifiers, words, a field-shaped prose line.
    expect(secretShapes(`${BEGIN}\\npackages\\nsrc\\nriteKeepHost\\nsecretShapes\\nkeyBodyFollows\\nmirrorSessions\\nsessionSources\\nworkspaceFromPairs`)).toEqual([]);
    expect(secretShapes(`${BEGIN}\\nNote: the header\\nkeyBodyFollowsAgainAndAgainAndAgain\\nsecretShapesOverAndOverAndOver`)).toEqual([]);
    // HEX DIGESTS after a header (commit ids, sha256): long, base64-charactered, and no key.
    expect(secretShapes(`${BEGIN}\n${"e844e0d8b".padEnd(40, "0")}\n${"ab12".repeat(16)}\n${"cd34".repeat(16)}\n`)).toEqual([]);
    // REAL-SHAPED KEYS still refuse: an OpenSSH body wrapped at 70 with a short tail, a PEM body wrapped at 64, in every carriage.
    const b64 = Buffer.from(Array.from({ length: 400 }, (_, i) => (i * 37 + 11) & 255)).toString("base64");
    const wrap = (w: number): string[] => b64.match(new RegExp(`.{1,${w}}`, "g"))!;
    const ssh = wrap(70), pem = wrap(64);
    expect(ssh.at(-1)!.length).toBeLessThan(70);
    expect(secretShapes(`${BEGIN}\n${ssh.join("\n")}\n${END}\n`)).toEqual([header]);
    expect(secretShapes(`{"text":"${BEGIN}\\n${ssh.join("\\n")}\\n${END}\\n"}`)).toEqual([header]);
    expect(secretShapes(`{"text":"{\\"text\\":\\"${BEGIN}\\\\n${ssh.join("\\\\n")}\\\\n${END}\\"}"}`)).toEqual([header]);
    expect(secretShapes(`${"-----"}BEGIN PRIVATE KEY-----\r\n${pem.join("\r\n")}\r\n${"-----"}END PRIVATE KEY-----\r\n`)).toEqual([`${"-----"}BEGIN PRIVATE KEY`]);
    // Two full lines alone carry the minimum; one full line and a tail do too, while a lone short line never starts a run.
    expect(secretShapes(`${BEGIN}\n${ssh[0]}\n${ssh[1]}\n${END}`)).toEqual([header]);
    expect(secretShapes(`${BEGIN}\n${ssh[0]}\nAAAA\n${END}`)).toEqual([header]);
    expect(secretShapes(`${BEGIN}\nAAAA\n${ssh[0]}\n${END}`)).toEqual([]);
  });
});

describe("the keep rite flushes every shore before the cut", () => {
  const reading = (over: Partial<ShoreFlushReading> = {}): ShoreFlushReading => ({
    islands: [
      { island: "daemon", answered: true, written: [{ uri: "lar:///a.b.c/one" }], writtenCount: 1, unwritten: [], unwrittenCount: 0, fileWrites: 1, drained: true },
      { island: "wiki:home", answered: true, written: [], writtenCount: 0, unwritten: [], unwrittenCount: 0, fileWrites: 0, drained: true },
      { island: "wiki:notes", answered: true, written: [{ uri: "lar:///a.b.c/two" }], writtenCount: 1, unwritten: [], unwrittenCount: 0, fileWrites: 1, drained: true },
    ],
    whole: true, ...over,
  });

  test("KF1 RED: the keep asks `lares shore flush` before the vessel half runs and says what every island wrote, a resident wiki beyond the active one among them; no reach gap rides the lines", async () => {
    const r = rig();
    const order: string[] = [];
    const entry = r.ports.entry;
    const out = await riteKeepHost({ ...r.ports, flush: async () => { order.push("flush"); return reading(); }, entry: async (verb, args) => { order.push(verb); return entry(verb, args); } }, { workspace: "backup" });
    expect(out.code).toBe(0);
    expect(order.slice(0, 2)).toEqual(["flush", "keep-cut"]);
    const said = r.said.join("\n");
    expect(said).toMatch(/keep: the shore's flush: daemon wrote 1 owed carrier\(s\)/);
    expect(said).toMatch(/keep: the shore's flush: wiki:notes wrote 1 owed carrier\(s\)/);
    expect(said).not.toMatch(/outside this door's reach|active wiki alone/);
    expect(out.data["shore"]).toMatchObject({ whole: true });
  });

  test("KF2 RED: a flush that leaves carriers unwritten, or answers nothing, names that and the keep goes on as it would", async () => {
    const r = rig();
    const strands = reading({ whole: false, islands: [{ island: "wiki:works", answered: true, written: [], writtenCount: 0, unwritten: [{ state: "failed", uri: "lar:///a.b.c/stuck", why: "its reconcile threw" }], unwrittenCount: 1, fileWrites: 0, drained: true }, { island: "daemon", answered: false, refusal: "unanswered", why: "timed out" }] });
    const out = await riteKeepHost({ ...r.ports, flush: async () => strands }, { workspace: "backup" });
    expect(out.code).toBe(0);
    const said = r.said.join("\n");
    expect(said).toMatch(/keep: the shore's flush: wiki:works wrote 0 owed carrier\(s\); 1 left unwritten: failed lar:\/\/\/a\.b\.c\/stuck \(its reconcile threw\)/);
    expect(said).toMatch(/keep: the shore's flush: daemon did not answer: unanswered: timed out/);
    expect(said).toMatch(/those mirrors stay behind until a flush writes them, and the trees carry what the disk holds/);
    const r2 = rig({ at: join(scratch, "second") });
    const quiet = await riteKeepHost({ ...r2.ports, flush: async () => null }, { workspace: "backup" });
    expect(quiet.code).toBe(0);
    expect(r2.said.join("\n")).toMatch(/keep: the shore's flush answered nothing \(`lares shore flush` reads it\); the keep goes on/);
  });

  test("KF3 RED: a keep right after a turn carries that turn's words: the face's folder still commits as the keep asks, and the push waits for it", async () => {
    const r = rig(), pool = r.steward.dir, gate = join(scratch, "hook-ends"), rel = "bags/daemon/memory/heron.tid";
    must(pool, "config", "user.name", "Keeper");
    must(pool, "config", "user.email", "keeper@example.invalid");
    // The folder's own hook holds its commit open, past the moment the vessel answers what its islands wrote.
    writeFileSync(join(pool, must(pool, "rev-parse", "--git-path", "hooks"), "pre-commit"), `#!/bin/sh\nwhile [ ! -e '${gate}' ]; do sleep 0.05; done\nsleep 0.5\n`, { mode: 0o755 });
    const seat = armFacePoolWatch({ pool, watch: (() => ({ on: () => {}, close: () => {} })) as never, cookie: async () => true, log: () => {}, ports: { catchUp: async () => {}, wave: async () => {} } });
    await seat.armed;
    mkdirSync(dirname(join(pool, rel)), { recursive: true });
    writeFileSync(join(pool, rel), "title: memory/heron\n\nthe words of this turn\n");
    const before = must(pool, "rev-parse", "HEAD");
    await seat.leave("lock");
    expect(must(pool, "rev-parse", "HEAD"), "the turn answered while its commit still runs").toBe(before);
    const door = custodyFrameHandler({
      holder: { isUnlocked: () => false, openedSlot: () => null, attemptsLeft: () => 3, unlockedFaces: () => [] } as never,
      testScratch: false, standing: () => "hearth", recompose: async () => ({ standing: "hearth" }), onLog: () => {}, shoreFlush: async () => ({ islands: [], whole: true }),
    });
    const flush = (): Promise<ShoreFlushReading | null> => new Promise((answer) => {
      const sock = Object.assign(new EventEmitter(), { end: (line: string) => answer((JSON.parse(line) as { reading: ShoreFlushReading }).reading) });
      door({ op: "shore-flush" }, sock as never);
      writeFileSync(gate, "");
    });
    const out = await riteKeepHost({ ...r.ports, flush }, { workspace: "backup" });
    await sittingsSealed();
    expect(out.code, JSON.stringify(out.data)).toBe(0);
    expect(must(r.steward.bare!, "show", `main:${rel}`)).toContain("the words of this turn");
  });

  test("KT12 RED: a realm's fold its origin has not heard rides refs/offerings there, and the realm lays the peer's last-heard fold", async () => {
    const r = rig();
    expect((await riteKeepHost(r.ports, { workspace: "backup", sessions: false })).code).toBe(0);
    offerBody(r.herm.dir, new TextEncoder().encode("an upload waiting for its bag"));
    const fold = foldOfferings(r.herm.dir).commit!;
    const due = await riteKeepHost(r.ports, { workspace: "backup", sessions: false, ifDue: true });
    expect(due.data, JSON.stringify(due.data)).toMatchObject({ due: true, offerings: [{ tree: "realms/herm", pushed: true }] });
    expect(runGit(r.herm.bare!, ["rev-parse", "-q", "--verify", OFFERINGS_PEER_REF]).stdout.trim()).toBe(fold);
    expect(must(r.herm.dir, "rev-parse", heardOfferingsRef("origin"))).toBe(fold);
    // CONTROL: the origin heard this fold, so the next if-due keep owes nothing.
    const idle = await riteKeepHost(r.ports, { workspace: "backup", sessions: false, ifDue: true });
    expect(idle.data).toMatchObject({ kept: false, due: false });
  });
  test("held pins ride the keep, staging stays home, and parentless recuts force the ref", async () => {
    const r = rig();
    expect((await riteKeepHost(r.ports, { workspace: "backup", sessions: false })).code).toBe(0);
    const first = must(r.herm.dir, "rev-parse", "HEAD");
    must(r.herm.dir, "update-ref", "refs/held/bag/one", first);
    must(r.herm.dir, "update-ref", "refs/held/staging/floor", first);
    must(r.herm.dir, "pack-refs", "--all");
    const due = await riteKeepHost(r.ports, { workspace: "backup", sessions: false, ifDue: true });
    expect(due.code).toBe(0);
    expect(due.data).toMatchObject({ due: true, held: [{ tree: "realms/herm", ref: "refs/held/bag/one", pushed: true }] });
    expect(r.said.some((line) => line.includes("1 held ref(s) pushed"))).toBe(true);
    expect(must(r.herm.bare!, "rev-parse", "refs/held/bag/one")).toBe(first);
    expect(runGit(r.herm.bare!, ["rev-parse", "--verify", "refs/held/staging/floor"]).code).not.toBe(0);
    expect((await riteKeepHost(r.ports, { workspace: "backup", sessions: false, ifDue: true })).data).toMatchObject({ due: false });
    const second = must(r.herm.dir, "commit-tree", `${first}^{tree}`, "-m", "parentless recut");
    must(r.herm.dir, "update-ref", "refs/held/bag/one", second);
    expect((await riteKeepHost(r.ports, { workspace: "backup", sessions: false, ifDue: true })).code).toBe(0);
    expect(must(r.herm.bare!, "rev-parse", "refs/held/bag/one")).toBe(second);
    must(r.herm.dir, "update-ref", "-d", "refs/held/bag/one");
    expect(must(r.herm.bare!, "rev-parse", "refs/held/bag/one")).toBe(second);
  });

  test("a refused held ref does not stop another tree carrying its pin", async () => {
    const r = rig();
    expect((await riteKeepHost(r.ports, { workspace: "backup", sessions: false })).code).toBe(0);
    for (const tree of [r.steward, r.herm]) must(tree.dir, "update-ref", "refs/held/test", must(tree.dir, "rev-parse", "HEAD"));
    const git = r.ports.git;
    const ports: KeepHostPorts = { ...r.ports, git: async (dir, args, env) =>
      dir === r.steward.dir && args[0] === "push" && args.some((arg) => arg.endsWith(":refs/held/test"))
        ? { code: 1, stdout: "", stderr: "refused pin" } : git(dir, args, env) };
    const out = await riteKeepHost(ports, { workspace: "backup", sessions: false, ifDue: true });
    expect(out.code).not.toBe(0);
    expect(must(r.herm.bare!, "rev-parse", "refs/held/test")).toBe(must(r.herm.dir, "rev-parse", "HEAD"));
    expect(runGit(r.steward.bare!, ["rev-parse", "--verify", "refs/held/test"]).code).not.toBe(0);
  });

});
