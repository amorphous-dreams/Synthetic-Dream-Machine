#!/usr/bin/env node
/**
 * A docker the shim can call with no docker there: each service of one scratch house runs as a plain process of this host, on the
 * same entry, params and environment the compose file names. `stop` signals the process and waits for the kernel's word on its end, with
 * no deadline (`stop_grace_period: -1s`). It keeps no restart policy, builds nothing, and knows only the calls the shim makes to
 * raise, read and rest a house: any other call refuses, and rests in `unknown.log` for the test to read.
 *
 * `LARES_STAND_IN` names its folder: `house.json` (the house root, the checkout, the genesis, the port), one record for each container, its log.
 * The forge has no hands here: a process that only waits stands in its place.
 */
import { spawn, spawnSync } from "node:child_process";
import { appendFileSync, closeSync, existsSync, mkdirSync, openSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const at = process.env.LARES_STAND_IN;
const { house, root, state, checkout, genesis, port, image, closure } = JSON.parse(readFileSync(join(at, "house.json"), "utf8"));
const args = process.argv.slice(2), asked = args.join(" ");
const refuse = (why) => { appendFileSync(join(at, "unknown.log"), `${why}: ${asked}\n`); console.error(`stand-in docker: ${why}`); process.exit(125); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** The kernel's word: a process that ended and waits for its parent to read it lives no more. */
const lives = (pid) => { try { const stat = readFileSync(`/proc/${pid}/stat`, "utf8"); return stat.slice(stat.lastIndexOf(")") + 2)[0] !== "Z"; } catch { return false; } };

const node = process.execPath, socket = join(at, "pulama.sock");
const base = { PATH: process.env.PATH, HOME: join(at, "inside"), LAR_ROOT: root, LAR_GENESIS: genesis, LAR_PORT: String(port), LARES_HEALTH_PORT: String(port), LAR_ENGINE: "host", LARES_VESSEL_IMAGE: "1" };
const services = {
  lares: { env: { ...base, LAR_PUBLIC_URL: `http://localhost:${port}`, LAR_SAME_ORIGIN: "true", LAR_PULAMA_SOCKET: socket, LAR_KUKULU_OFFER: join(house, "config", "kukulu-offer.json") }, run: [node, "--import", "./tools/test-ward-route.mjs", "packages/lararium-node/dist/src/main.js", "--root", root, "--genesis", genesis] },
  pulama: { env: { ...base, LAR_PULAMA_SOCKET: socket, LAR_PULAMA_HAND: join(at, "hand.sock"), LAR_PULAMA_STATE: state }, run: [node, "packages/lararium-node/dist/src/pulama-main.js", "serve"] },
  "pulama-b": { env: { ...base, LAR_PULAMA_SOCKET: socket, LAR_PULAMA_HAND: join(at, "hand-b.sock"), LAR_PULAMA_STATE: state }, run: [node, "packages/lararium-node/dist/src/pulama-main.js", "serve"] },
  "forge-node": { env: base, run: [node, "-e", "setInterval(() => {}, 1e6); process.on('SIGTERM', () => process.exit(0));"] },
  agathodaemon: { env: base, run: [node, "tools/agathodaemon-hand.mjs"] },
};

const file = (service) => join(at, `${service}.json`);
const read = (service) => { try { return JSON.parse(readFileSync(file(service), "utf8")); } catch { return null; } };
const all = () => readdirSync(at).filter((n) => /^(lares|pulama|pulama-b|forge-node|agathodaemon)\.json$/.test(n)).map((n) => read(n.slice(0, -5))).filter(Boolean);
const byId = (id) => all().find((c) => c.id === id) ?? (console.error(`Error response from daemon: No such container: ${id}`), process.exit(1));
const running = (c) => c !== null && lives(c.pid);

function start(service) {
  const { env, run } = services[service], id = `${service}-${Date.now().toString(16)}`, log = join(at, `${id}.log`);
  mkdirSync(base.HOME, { recursive: true });
  const out = openSync(log, "a");
  const child = spawn(run[0], run.slice(1), { cwd: checkout, env, detached: true, stdio: ["ignore", out, out] });
  closeSync(out); child.unref();
  writeFileSync(file(service), JSON.stringify({ service, id, pid: child.pid, log }));
}
async function stop(service) {
  const c = read(service);
  if (!running(c)) return;
  process.kill(c.pid, "SIGTERM");
  while (lives(c.pid)) await wait(50);
}
async function healthy(service) {
  if (service !== "lares") return;
  while (running(read(service))) {
    if (spawnSync(node, ["-e", `fetch("http://127.0.0.1:${port}/api/health").then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))`]).status === 0) return;
    await wait(500);
  }
  console.error("the vessel ended before it answered"); process.exit(1);
}
/** Run one command where its container stands: this checkout, the container's own environment, and the names the caller hands in. */
function inside(service, names, argv) {
  if (!running(read(service))) { console.error(`service "${service}" is not running`); process.exit(1); }
  const env = { ...services[service].env };
  for (const word of names) { const cut = word.indexOf("="); if (cut > 0) env[word.slice(0, cut)] = word.slice(cut + 1); else if (process.env[word] !== undefined) env[word] = process.env[word]; }
  ran(argv.map((a) => a.replace(/^\/lar\/run\//, `${root}/run/`).replace(/^\/app\/tools\//, `${checkout}/tools/`)), env);
}
function ran(argv, env) {
  const child = spawn(argv[0] === "node" ? node : argv[0], argv.slice(1), { cwd: checkout, env, stdio: "inherit" });
  child.on("exit", (code, signal) => process.exit(code ?? (signal ? 137 : 1)));
}
/** Read the leading options: a name in `named` takes the word after it, any other stands alone. */
function options(words, named) {
  const got = { flags: [], of: {} };
  while (words[0]?.startsWith("-")) { const w = words.shift(); if (named.includes(w)) (got.of[w] ??= []).push(words.shift()); else got.flags.push(w); }
  return got;
}
const reading = (format) => /config-hash/.test(format) ? "one-definition" : /pulama\.closure/.test(format) ? closure : /revision/.test(format) ? "" : /\.Image|\.Id/.test(format) ? image : refuse(`no reading of ${format}`);

async function compose(words) {
  const envFile = options(words, ["--env-file", "-f", "--profile"]).of["--env-file"]?.[0];
  const verb = words.shift();
  if (verb === "config") {
    if (words[0] === "--hash") { for (const s of words[1].split(",")) console.log(`${s} one-definition`); return; }
    const project = /^COMPOSE_PROJECT_NAME=(.+)$/m.exec(existsSync(envFile) ? readFileSync(envFile, "utf8") : "")?.[1];
    console.log(`name: ${project ?? "lares-surface"}`); return;
  }
  const o = options(words, ["--status", "-e", "--filter"]);
  switch (verb) {
    case "ps": {
      const those = all().filter((c) => (words.length === 0 || words.includes(c.service)) && (o.flags.some((f) => f === "-aq" || f === "-a") || running(c)));
      for (const c of those) console.log(o.flags.includes("--services") ? c.service : c.id);
      return;
    }
    case "up": {
      for (const s of words) if (!running(read(s))) start(s);
      if (o.flags.includes("--wait")) for (const s of words) await healthy(s);
      return;
    }
    case "stop": for (const s of words) await stop(s); return;
    case "restart": for (const s of words) { await stop(s); start(s); } return;
    case "rm": for (const s of words) { const c = read(s); if (c !== null && !running(c)) { rmSync(c.log, { force: true }); rmSync(file(s), { force: true }); } } return;
    case "exec": return inside(words.shift(), o.of["-e"] ?? [], words);
    default: return refuse("no such compose call");
  }
}

const verb = args.shift();
if (verb === "stand-in") console.log("stand-in");
else if (verb === "compose") await compose(args);
else if (verb === "image" && args[0] === "ls") { /* no kept image stands beside the one tag */ }
else if (verb === "image" && args[0] === "inspect") { args.shift(); console.log(reading(options(args, ["--format"]).of["--format"][0])); }
else if (verb === "inspect") {
  const f = options(args, ["--format"]).of["--format"]?.[0], c = byId(args[0]);
  // A whole record says the container runs and publishes no port, so the porch's look at a page finds none to open.
  console.log(f ? reading(f) : JSON.stringify([{ Id: c.id, State: { Status: "running" }, Config: { Labels: {}, Env: [] }, NetworkSettings: { Ports: {} } }]));
}
else if (verb === "logs") { options(args, ["--tail"]); process.stdout.write(readFileSync(byId(args[0]).log)); }
else if (verb === "ps") { const o = options(args, ["--filter"]); for (const c of all().filter(running)) console.log(o.flags.includes("-q") ? c.id : `${c.id} ${c.service}`); }
else if (verb === "exec") { const names = options(args, ["-e"]).of["-e"] ?? []; inside(byId(args.shift()).service, names, args); }
else if (verb === "kill") { const sent = /^--signal=(\w+)$/.exec(args[0] ?? "")?.[1] ?? refuse("no such kill"); process.kill(byId(args[1]).pid, `SIG${sent}`); }
else if (verb === "run") { options(args, ["-e"]); args.shift(); ran(args.map((a) => a.replace("/app/genesis", genesis)), { ...base, LAR_ROOT: join(at, "empty") }); }
else refuse("no such call");
