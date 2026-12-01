#!/usr/bin/env node
// The forge's compose-network hand: accept one bounded launch ask and return the cap's receipt.
import { createServer } from "node:http";
import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { run } from "./summon-launch.mjs";

const exec = promisify(execFile);

// Hash the whole branch: slashes never become paths and similarly named branches stay distinct.
export function benchPrefix(branch, root = "/forge/benches") {
  if (typeof branch !== "string" || !/^spirit\/[a-z0-9][a-z0-9._/-]*$/.test(branch) || branch.includes("..") || branch.includes("//") || branch.endsWith("/") || branch.endsWith(".") || branch.includes("@{") || branch.split("/").some((part) => part.endsWith(".lock"))) throw new Error("branch must name a valid spirit/<name> branch");
  return join(root, `bench-${createHash("sha256").update(branch).digest("hex").slice(0, 16)}-`);
}

export async function provisionBench(branch) {
  const prefix = benchPrefix(branch);
  const bench = await mkdtemp(prefix);
  try {
    // Clone into the empty directory: the shared object store stays read-only in /checkout.
    await exec("git", ["clone", "--shared", "/checkout", bench]);
    let exists = true;
    try { await exec("git", ["-C", bench, "show-ref", "--verify", "--quiet", `refs/remotes/origin/${branch}`]); }
    catch (error) { if (error.code === 1) exists = false; else throw error; }
    await exec("git", ["-C", bench, "checkout", ...(exists ? ["-B", branch, `origin/${branch}`] : ["-b", branch])]);
    const origin = (await exec("git", ["-C", "/checkout", "remote", "get-url", "origin"])).stdout.trim();
    await exec("git", ["-C", bench, "remote", "set-url", "origin", origin]);
    await exec(process.execPath, [join(bench, "tools/bench-run.mjs"), "--holder", `forge-${branch.slice(7).replaceAll("/", "-")}`, "--", process.execPath, join(bench, "tools/provision-worktree.mjs"), "--existing", bench], { maxBuffer: 16 * 1024 * 1024 });
    return bench;
  } catch (error) {
    await rm(bench, { recursive: true, force: true });
    throw error;
  }
}

export async function answer(ask, launch = run, provision = provisionBench) {
  const optional = (value) => value === null || typeof value === "string";
  if (!ask || typeof ask !== "object" || typeof ask.cap !== "string" || typeof ask.prompt !== "string" || typeof ask.cwd !== "string" || !optional(ask.model) || !optional(ask.allowedTools) || !optional(ask.log) || !(ask.branch === undefined || optional(ask.branch))) {
    return { ok: false, code: "launch-ask-malformed", message: "launch-ask-malformed: the forge received no complete launch ask; nothing started." };
  }
  let cwd = ask.cwd;
  if (ask.branch != null) {
    try { cwd = await provision(ask.branch); }
    catch (error) { return { ok: false, code: "launch-bench-refused", message: `launch-bench-refused: ${error.message}; nothing started.` }; }
  }
  const args = ["--cap", ask.cap, "--prompt", ask.prompt, "--cwd", cwd, ...(ask.model === null ? [] : ["--model", ask.model]), ...(ask.allowedTools === null ? [] : ["--allowed-tools", ask.allowedTools]), ...(ask.log === null ? [] : ["--log", ask.log])];
  let receipt;
  await launch(args, { out: (line) => { receipt = JSON.parse(line); } });
  return receipt ?? { ok: false, code: "launch-cap-failed", message: "launch-cap-failed: the cap answered no receipt; whether a process started stands unknown." };
}

export function handler(req, res) {
  const reply = (status, value) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(value)); };
  if (req.method === "GET" && req.url === "/health") { reply(200, { ok: true }); return; }
  if (req.method !== "POST" || req.url !== "/launch") { reply(404, { error: "not found" }); return; }
  let body = "";
  req.setEncoding("utf8");
  req.on("data", (chunk) => { body += chunk; if (body.length > 65536) req.destroy(); });
  req.on("end", async () => {
    let ask;
    try { ask = JSON.parse(body); } catch { reply(400, { ok: false, code: "launch-ask-malformed", message: "launch-ask-malformed: invalid JSON; nothing started." }); return; }
    try { reply(200, await answer(ask)); }
    catch { reply(500, { ok: false, code: "launch-cap-failed", message: "launch-cap-failed: the forge lost the receipt; whether a process started stands unknown." }); }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) createServer(handler).listen(4789, "0.0.0.0");
