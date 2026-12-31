import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { test } from "node:test";

const SCRIPT = new URL("./house-agent.sh", import.meta.url).pathname;
const run = (args, env = {}) => spawnSync("bash", [SCRIPT, ...args], { encoding: "utf8", env: { ...process.env, ...env } });

test("house agent keeps one socket, repairs a stale socket, refuses unsafe inputs, and reports key state", async (t) => {
  const house = await mkdtemp(join(tmpdir(), "house-agent-"));
  const sock = join(house, "run/ssh/agent.sock");
  const agents = [];
  const daemonPids = new Set();
  const stop = (agent) => { try { process.kill(agent.pid, "SIGTERM"); } catch {} };
  const houseAgentPids = () => {
    const out = spawnSync("ps", ["-eo", "pid=,args="], { encoding: "utf8" }).stdout;
    return out.split("\n").flatMap((line) => {
      const match = line.trim().match(/^(\d+) ssh-agent -a (.+)$/);
      return match && match[2] === sock ? [Number(match[1])] : [];
    });
  };
  // Every agent on this house's socket ends with the test, whichever step started it and however the test ends.
  t.after(async () => { for (const agent of agents) stop(agent); for (const pid of new Set([...daemonPids, ...houseAgentPids()])) { try { process.kill(pid, "SIGTERM"); } catch {} } await rm(house, { recursive: true, force: true }); });
  const ensure = () => run(["ensure", `house=${house}`]);
  const startAgent = () => {
    const p = spawn("ssh-agent", ["-D", "-a", sock], { stdio: "ignore" }); agents.push(p);
    return p;
  };
  const waitSocket = async () => {
    for (let i = 0; i < 100; i++) { try { if ((await stat(sock)).isSocket()) return; } catch {} await new Promise((r) => setTimeout(r, 10)); }
    assert.fail("ssh-agent did not create its socket");
  };
  assert.equal((await stat(join(house, "run")).catch(() => null)), null, "start without a socket");
  let r = run(["status", `house=${house}`]); assert.match(r.stdout, /no login key yet/);
  assert.equal((await stat(join(house, "run")).catch(() => null)), null, "a look makes nothing");
  r = ensure(); assert.equal(r.status, 0, r.stderr); await waitSocket();
  const startedPid = houseAgentPids()[0]; assert.ok(startedPid, "ensure starts a real ssh-agent");
  daemonPids.add(startedPid);
  const first = await stat(sock);
  r = ensure(); assert.equal(r.status, 0, r.stderr); assert.equal((await stat(sock)).ino, first.ino, "ensure preserves the live socket");
  process.kill(startedPid, "SIGTERM"); await new Promise((r) => setTimeout(r, 30));
  r = ensure(); assert.equal(r.status, 0, r.stderr); await waitSocket();
  const replacementPid = houseAgentPids()[0]; assert.ok(replacementPid); daemonPids.add(replacementPid);
  assert.notEqual(replacementPid, startedPid, "ensure starts a replacement agent");
  assert.equal(run(["status", `house=${house}`]).status, 0);
  process.kill(replacementPid, "SIGTERM"); await new Promise((r) => setTimeout(r, 30));
  await rm(sock, { force: true }); await writeFile(sock, "keep me");
  r = ensure(); assert.notEqual(r.status, 0); assert.equal(await (await import("node:fs/promises")).readFile(sock, "utf8"), "keep me");
  assert.notEqual(run(["ensure"]).status, 0, "house is required");
  const longHouse = join(tmpdir(), "x".repeat(91)); assert.ok(Buffer.byteLength(join(longHouse, "run/ssh/agent.sock")) > 100);
  assert.notEqual(run(["ensure", `house=${longHouse}`]).status, 0, "long socket path is refused");
  await rm(sock); r = run(["status", `house=${house}`]); assert.match(r.stdout + r.stderr, /no login key yet/);
  r = run(["env", `house=${house}`]); assert.equal(r.status, 0, r.stderr); assert.equal(r.stdout.trim(), `export SSH_AUTH_SOCK='${sock}'`);
  for (const pid of houseAgentPids()) daemonPids.add(pid);
  r = run(["status", `house=${house}`]); assert.match(r.stdout + r.stderr, /no login key yet/);
  const p = startAgent(); await waitSocket();
  r = run(["status", `house=${house}`]); assert.match(r.stdout + r.stderr, /no login key yet/);
  const key = join(house, "k"); assert.equal(spawnSync("ssh-keygen", ["-q", "-t", "ed25519", "-N", "", "-f", key]).status, 0);
  assert.equal(spawnSync("ssh-add", [key], { env: { ...process.env, SSH_AUTH_SOCK: sock }, stdio: "ignore" }).status, 0);
  r = run(["status", `house=${house}`]); assert.match(r.stdout + r.stderr, /key stands/);
  stop(p);
});

test("ensure refuses a silent agent without removing its socket", async (t) => {
  const house = await mkdtemp(join(tmpdir(), "house-agent-silent-"));
  const sock = join(house, "run/ssh/agent.sock");
  await mkdir(join(house, "run/ssh"), { recursive: true });
  const agent = spawn("ssh-agent", ["-D", "-a", sock], { stdio: "ignore" });
  t.after(async () => { try { process.kill(agent.pid, "SIGTERM"); } catch {} await rm(house, { recursive: true, force: true }); });
  for (let i = 0; i < 100; i++) { try { if ((await stat(sock)).isSocket()) break; } catch {} await new Promise((r) => setTimeout(r, 10)); }
  const before = await stat(sock);
  const bin = join(house, "bin"); await mkdir(bin);
  const silent = join(bin, "ssh-add"); await writeFile(silent, "#!/bin/sh\nsleep 30\n"); await (await import("node:fs/promises")).chmod(silent, 0o755);
  const r = run(["ensure", `house=${house}`], { PATH: `${bin}:${process.env.PATH}` });
  assert.notEqual(r.status, 0);
  assert.equal((r.stderr.match(/agent does not answer/g) ?? []).length, 1, r.stderr);
  assert.match(run(["status", `house=${house}`], { PATH: `${bin}:${process.env.PATH}` }).stdout, /does not answer/);
  assert.equal((await stat(sock)).ino, before.ino, "silent agent socket remains in place");
});
