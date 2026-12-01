#!/usr/bin/env node
// The forge's compose-network hand: accept one bounded launch ask and return the cap's receipt.
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { run } from "./summon-launch.mjs";

export async function answer(ask, launch = run) {
  const optional = (value) => value === null || typeof value === "string";
  if (!ask || typeof ask !== "object" || typeof ask.cap !== "string" || typeof ask.prompt !== "string" || typeof ask.cwd !== "string" || !optional(ask.model) || !optional(ask.allowedTools) || !optional(ask.log)) {
    return { ok: false, code: "launch-ask-malformed", message: "launch-ask-malformed: the forge received no complete launch ask; nothing started." };
  }
  const args = ["--cap", ask.cap, "--prompt", ask.prompt, "--cwd", ask.cwd, ...(ask.model === null ? [] : ["--model", ask.model]), ...(ask.allowedTools === null ? [] : ["--allowed-tools", ask.allowedTools]), ...(ask.log === null ? [] : ["--log", ask.log])];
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
