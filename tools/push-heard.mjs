#!/usr/bin/env node
/**
 * push-heard: THE PUSH SPEAKS TO THE FORGE (lar:///vulcan.the-forge.hears-a-push). A push to origin moves no file on the forge's
 * shore and no door socket, so a bench pushed from the host sat unheard until some other shore write woke the forge's sweep (live,
 * 2026-12-18: three benches waited 27 minutes). The pre-push hook (.githooks/pre-push) hands this tool the push's lines and the
 * push's own pid; the tool waits for that push to end, reads which pushed bench heads origin now holds, and lays ONE record per seat
 * (@lararium/mesh `pushedTitleOf`) through the door. The record projects into Talos's shrine on the forge's shore, the forge's shore
 * watch hears it (forge-launch.mjs `asksMoved`) and sweeps, and the sweep's walk (`pushedReadying`) fetches and readies by the heads
 * its mirror then holds. The record wakes; the heads decide. A push origin refused lays nothing.
 *
 *   <pre-push lines> | node tools/push-heard.mjs remote=<url> pid=<the push's pid>
 */
import { execFile } from "node:child_process";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { NODE_FORGE, isBenchBranch, pushedTitleOf, repoNameOf } from "../packages/lararium-mesh/src/config-defaults.ts";
import { wikiTitle } from "../packages/lararium-mesh/src/wiki-title.ts";

const exec = promisify(execFile);
const ZERO = /^0+$/;

/** The bench heads one push moves, off the pre-push hook's lines (`<local ref> <local sha> <remote ref> <remote sha>`); a delete carries `head: null`. Pure. */
export function benchPushesOf(text) {
  const out = [];
  for (const line of String(text ?? "").split("\n")) {
    const [, local, remote] = line.trim().split(/\s+/);
    if (!remote?.startsWith("refs/heads/")) continue;
    const branch = remote.slice("refs/heads/".length);
    if (!isBenchBranch(branch)) continue;
    out.push({ branch, head: local && !ZERO.test(local) ? local : null });
  }
  return out;
}

/** The record one seat's heard push lays: the seat and each head origin holds, `<branch>@<head>` (`deleted` where it left). Pure. */
export const pushedFieldsOf = (at, pushes) => ({ forge: at.forge, repo: at.repo, heads: pushes.map((p) => `${p.branch}@${p.head ?? "deleted"}`).join(" ") });

/**
 * Wait for the push to end: the hook runs before the push sends, so the record waits on the push's own process. `alive()` reads the
 * kernel's word on that process; `pace()` only spaces the reads, and no deadline gives up.
 */
export async function pushEnds(pid, { alive = processAlive(pid), pace = () => new Promise((r) => {
  // clockless: E — the push's own end, by the kernel's word on its pid, wakes the hand; the pace only re-reads it.
  setTimeout(r, 200);
}) } = {}) {
  while (await alive()) await pace();
}

/** Whether the process stands: its kernel start mark unchanged (a reused pid reads ended), or, without /proc, a signal-0 probe. */
export function processAlive(pid) {
  const startOf = () => { try { return readFileSync(`/proc/${pid}/stat`, "utf8").replace(/^.*\)\s*/, "").split(" ")[19] ?? null; } catch { return null; } };
  const born = startOf();
  return () => {
    if (born !== null) return startOf() === born;
    try { process.kill(pid, 0); return true; } catch (error) { return error?.code === "EPERM"; }
  };
}

/**
 * Hear one push: wait for it to end (`ended`), read origin's heads for its branches (`origin(branches)` -> Map branch -> head), and
 * put the seat's record naming every head origin holds as pushed (a delete where origin holds none). Answers `{ heard, why }`.
 */
export async function hearPush({ pushes, at, ended, origin, put }) {
  if (pushes.length === 0) return { heard: false, why: "the push moved no bench" };
  await ended();
  const holds = await origin(pushes.map((p) => p.branch));
  const landed = pushes.filter((p) => (p.head === null ? !holds.has(p.branch) : holds.get(p.branch) === p.head));
  if (landed.length === 0) return { heard: false, why: `origin holds none of ${pushes.map((p) => p.branch).join(", ")} as pushed` };
  const fields = pushedFieldsOf(at, landed);
  await put(pushedTitleOf(at), fields);
  return { heard: true, why: `${at.forge}/${at.repo}: ${fields.heads}` };
}

/** origin's heads for the branches, one `git ls-remote` against the pushed remote. */
export const originHeads = (remote) => async (branches) => {
  const { stdout } = await exec("git", ["ls-remote", remote, ...branches.map((b) => `refs/heads/${b}`)]);
  return new Map(stdout.split("\n").filter(Boolean).map((line) => { const [sha, ref] = line.split(/\s+/); return [ref.slice("refs/heads/".length), sha]; }));
};

/**
 * THE HOUSE A PUSH SPEAKS TO: the one this machine stands, since the push went to the real origin. A shell that ran tests names a
 * scratch house under the temp dir, and its outbox would swallow the word; a root anywhere else speaks as named. Pure.
 */
export const houseEnv = (env = process.env, { temp = tmpdir(), stands = existsSync } = {}) => {
  const root = (env.LAR_ROOT ?? "").trim();
  return root === temp || root.startsWith(`${temp}/`) ? { ...env, LAR_ROOT: stands("/lar/run") ? "/lar" : "" } : env;
};

/** The door's put, through the `lares` on PATH, into the forge wiki. `LARES_BIN` names a door by hand, which speaks to the root named with it. */
export const putInForge = (env = process.env) => (title, fields) => {
  const bin = (env.LARES_BIN ?? "").trim();
  const args = ["put", `title=${wikiTitle("forge", title)}`, `fields=${JSON.stringify(fields)}`];
  return bin ? exec(process.execPath, [bin, ...args], { env }) : exec("lares", args, { env: houseEnv(env) });
};

if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = Object.fromEntries(process.argv.slice(2).map((s) => { const i = s.indexOf("="); return [s.slice(0, i), s.slice(i + 1)]; }));
  const pid = Number(args.pid);
  const remote = String(args.remote ?? "").trim();
  const pushes = benchPushesOf(readFileSync(0, "utf8"));
  const at = { forge: NODE_FORGE, repo: repoNameOf(remote) };
  if (remote === "" || !Number.isInteger(pid) || pid <= 1) console.error("push-heard: name the pushed remote and the push's pid: remote=<url> pid=<pid>");
  else {
    try {
      const r = await hearPush({ pushes, at, ended: () => pushEnds(pid), origin: originHeads(remote), put: putInForge() });
      console.log(`push-heard: ${r.heard ? "heard" : "nothing heard"}: ${r.why}`);
    } catch (error) {
      console.error(`push-heard: the push's record did not land (${String(error?.stderr || error?.message || error).replace(/\s+/g, " ").slice(0, 300)}); the forge hears it at its next wake`);
      process.exitCode = 1;
    }
  }
}
