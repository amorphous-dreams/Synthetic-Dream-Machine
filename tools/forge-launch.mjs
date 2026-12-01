#!/usr/bin/env node
// The forge's compose-network hand: accept one bounded launch ask and return the cap's receipt.
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { execFile } from "node:child_process";
import { access, readdir } from "node:fs/promises";
import { promisify } from "node:util";
import { run, LAUNCH_CAPS } from "./summon-launch.mjs";

const exec = promisify(execFile);
const cures = {
  trust: "docker compose -f docker-compose.surface.yml up -d --build forge",
  ground: "docker compose -f docker-compose.surface.yml up -d --force-recreate forge",
  door: "docker compose -f docker-compose.surface.yml start lares",
  "launch caps": "docker compose -f docker-compose.surface.yml up -d --build forge",
};
const broken = (relation) => ({ ok: false, code: "forge-relation-broken", relation, cure: cures[relation], message: `forge-relation-broken: ${relation} did not answer; nothing started. After checking the house configuration, repair with: ${cures[relation]}` });

// The read crosses the socket: on failure, test that socket before attributing the failure to the hearth.
async function socketAnswers() {
  const { udsAlive } = await import("../packages/lares-cli/dist/src/local-connector.js");
  return udsAlive();
}
const checks = {
  trust: async () => {
    await access("/etc/ssl/certs/ca-certificates.crt");
    await fetch("https://api.openai.com/", { signal: AbortSignal.timeout(4000) });
    return true;
  },
  ground: async () => {
    if ((await readdir(`${process.env.LAR_ROOT || "/lar"}/hearth`)).length === 0) return false;
    try {
      await exec("lares", ["get=lar:///ha.ka.ba/lares/api/noosphere-boot", "aperture=measure"], { timeout: 5000 });
      return true;
    } catch { return await socketAnswers() ? false : "door"; }
  },
  door: socketAnswers,
  "launch caps": async () => {
    for (const { bin } of Object.values(LAUNCH_CAPS)) await exec(bin, ["--version"], { timeout: 4000 });
    return true;
  },
};

export async function readiness(probes = checks) {
  for (const relation of Object.keys(cures)) {
    try {
      const result = await probes[relation]();
      if (result !== true) return broken(result === "door" ? "door" : relation);
    } catch { return broken(relation); }
  }
  return { ok: true };
}

export async function answer(ask, launch = run, probe = readiness) {
  const optional = (value) => value === null || typeof value === "string";
  if (!ask || typeof ask !== "object" || typeof ask.cap !== "string" || typeof ask.prompt !== "string" || typeof ask.cwd !== "string" || !optional(ask.model) || !optional(ask.allowedTools) || !optional(ask.log)) {
    return { ok: false, code: "launch-ask-malformed", message: "launch-ask-malformed: the forge received no complete launch ask; nothing started." };
  }
  const ready = await probe();
  if (!ready.ok) return ready;
  const args = ["--cap", ask.cap, "--prompt", ask.prompt, "--cwd", ask.cwd, ...(ask.model === null ? [] : ["--model", ask.model]), ...(ask.allowedTools === null ? [] : ["--allowed-tools", ask.allowedTools]), ...(ask.log === null ? [] : ["--log", ask.log])];
  let receipt;
  await launch(args, { out: (line) => { receipt = JSON.parse(line); } });
  return receipt ?? { ok: false, code: "launch-cap-failed", message: "launch-cap-failed: the cap answered no receipt; whether a process started stands unknown." };
}

export function handler(req, res) {
  const reply = (status, value) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(value)); };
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

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === "--healthcheck") {
    const result = await readiness();
    console.log(JSON.stringify(result));
    process.exitCode = result.ok ? 0 : 1;
  } else createServer(handler).listen(4789, "0.0.0.0");
}
