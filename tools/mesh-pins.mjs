#!/usr/bin/env node
// mesh-pins — the docker mesh's peer pins, read off each vessel's own founded store, never copied by hand.
//
// Every bootstrap peer in docker-compose.mesh.yml names the PUBLISHER key of the peer it pulls from (`<url>#<vessel
// verifying key hex>`: the key a pulled FLOW-map pointer must verify under, `carriage-caps`; the knock itself rides the
// floor pin the carry join files, never this key), and an entry with no key is refused aloud. Each container founds its
// OWN vessel key at first boot, so the key a peer must pin exists only once that peer has founded. This tool reads it
// there and writes `.mesh-pins.env` (`<SERVICE>_PUBLISHER=<hex>`), which the compose file's pinned entries read.
//
//   node tools/mesh-pins.mjs           read the pins of every pinned service that stands; write .mesh-pins.env
//   node tools/mesh-pins.mjs --up      stand the mesh in PIN ORDER: each wave boots against the pins every earlier
//                                      wave founded (the order derives from the compose file's LAR_STAGE_PEERS), then the
//                                      browser vessels stand against the full set
//   node tools/mesh-pins.mjs --up <service…>
//                                      stand only the named services and the peers they pin, in the same order
//   node tools/mesh-pins.mjs --print   print the pins as `NAME=<hex>` lines and write nothing
//
// The witnesses read the same file: `tools/herm-mesh-witness.mjs` pins each hop it pulls from it.
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const COMPOSE = ["compose", "-f", join(ROOT, "docker-compose.mesh.yml")];
export const PINS_FILE = join(ROOT, ".mesh-pins.env");

/**
 * One product image, named by digest, serves every container of the mesh. `tools/harness-image.sh --resolve` holds
 * the one check: it prints a set LARES_HARNESS_IMAGE that names a digest, refuses one that names none, and builds
 * when the variable stands unset.
 */
function resolveHarnessImage() {
  const result = spawnSync("sh", [join(ROOT, "tools/harness-image.sh"), "--resolve"], { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
  if (result.status !== 0) throw new Error("the harness image did not resolve to a digest (tools/harness-image.sh --resolve)");
  process.env.LARES_HARNESS_IMAGE = result.stdout.trim();
}

/** The services a peer pins, and the variable each one's publisher (vessel) key rides in. */
export const PINNED = [
  { service: "herm-source",  name: "HERM_SOURCE_PUBLISHER" },
  { service: "herm-relay",   name: "HERM_RELAY_PUBLISHER" },
  { service: "herm-relay-2", name: "HERM_RELAY_2_PUBLISHER" },
  { service: "lararium-a",   name: "LARARIUM_A_PUBLISHER" },
  { service: "lararium-b",   name: "LARARIUM_B_PUBLISHER" },
];

const KEY_RE = /^[0-9a-f]{64}$/;
const READ_KEY = `import("/app/packages/lararium-node/dist/src/node-vessel-identity.js").then(async (m) => { process.stdout.write(await m.loadVesselVerifyingKey()); }).catch(() => process.exit(3));`;

/** One service's publisher key (its vessel verifying key) off its own founded store, or null while it has not founded (or does not stand). */
export function publisherKeyOf(service) {
  const r = spawnSync("docker", [...COMPOSE, "exec", "-T", service, "node", "-e", READ_KEY], { encoding: "utf8" });
  const key = (r.stdout ?? "").trim().toLowerCase();
  return r.status === 0 && KEY_RE.test(key) ? key : null;
}

/** Parse a pins file into `{ NAME: hex }`. An absent file reads empty. */
export function readPins(path = PINS_FILE) {
  if (!existsSync(path)) return {};
  const out = {};
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const m = /^([A-Z0-9_]+)=([0-9a-f]{64})$/.exec(line.trim());
    if (m) out[m[1]] = m[2];
  }
  return out;
}

/** The pins file's text — one `NAME=<hex>` line per pin, in the services' order. */
export function pinsText(pins) {
  return PINNED.filter((p) => pins[p.name]).map((p) => `${p.name}=${pins[p.name]}`).join("\n") + "\n";
}

function readAll(prior) {
  const pins = { ...prior };
  for (const { service, name } of PINNED) {
    const key = publisherKeyOf(service);
    if (key) pins[name] = key;
  }
  return pins;
}

/**
 * Follow the logs of the named services. `onLine` hears each chunk the follow prints (a chunk says only "something moved";
 * the caller reads the fact itself), and `ended` resolves once the follow ends: every followed container left, or docker
 * refused the follow. `stop()` ends it from this side.
 */
export function followLogs(services, { since = null, run = (args) => spawn("docker", args, { stdio: ["ignore", "pipe", "pipe"] }) } = {}) {
  return (onLine) => {
    const child = run([...COMPOSE, "logs", "--follow", "--no-color", ...(since ? ["--since", since] : []), ...services]);
    child.stdout?.on("data", () => onLine());
    child.stderr?.on("data", () => onLine());
    const ended = new Promise((settle) => { child.once("error", () => settle()); child.once("close", () => settle()); });
    return { ended, stop: () => { try { child.kill("SIGTERM"); } catch { /* gone */ } } };
  };
}

/** One service's whole log as compose prints it now: the fact a follower's chunk owes a read of. */
export function logOf(service, { run = (args) => spawnSync("docker", args, { encoding: "utf8" }) } = {}) {
  const r = run([...COMPOSE, "logs", "--no-color", service]);
  return `${r.stdout ?? ""}${r.stderr ?? ""}`;
}

/**
 * HOLD A READ ON EVENTS. The follow stands first, then the read runs; each event the follow hears owes one more read
 * (events that land mid-read owe exactly one), and the hold ends when `done(reading)` holds or when the follow ends, with
 * one last read after its end. No attempt count and no clock: a follow that stays open and silent keeps the hold open
 * until the caller's own cancellation. Answers `{ ok, reading, reads }`.
 */
export async function heldRead({ follow, read, done, onReading = () => {} }) {
  let owed = false, over = false;
  let wake = () => {};
  const sub = follow(() => { owed = true; wake(); });
  void sub.ended.then(() => { over = true; wake(); });
  let reads = 0;
  try {
    for (;;) {
      const last = over;
      owed = false;
      const reading = await read();
      reads += 1;
      const ok = Boolean(done(reading));
      onReading(reading, { ok, reads });
      if (ok || last) return { ok, reading, reads };
      if (!owed && !over) await new Promise((settle) => { wake = settle; });
      wake = () => {};
    }
  } finally { sub.stop(); }
}

/** One service's publisher key, held on that service's own log: each line it prints owes one read of its founded store. */
export async function waitForKey(service, { follow = followLogs([service]), keyOf = publisherKeyOf } = {}) {
  const held = await heldRead({ follow, read: () => keyOf(service), done: (key) => key !== null });
  if (held.ok) return held.reading;
  throw new Error(`${service} left before it founded a vessel key — read its logs: docker compose -f docker-compose.mesh.yml logs ${service}`);
}

function up(services) {
  const args = [...COMPOSE, "--env-file", PINS_FILE, "up", "-d", ...services];
  execFileSync("docker", args, { stdio: "inherit" });
}

/**
 * The pins one `LAR_STAGE_PEERS` value names. An outer `${VAR-default}` override reads as its default, the value the mesh
 * stands with. Every entry must end in its pin (`<url>#${NAME-}`); an entry this reader cannot pin throws, because
 * a service planned as pinning nobody boots before the peer it dials has founded.
 */
export function pinsOfPeers(value, where = "LAR_STAGE_PEERS") {
  const outer = /^\$\{[A-Z0-9_]+-(.*)\}$/.exec(value);
  const entries = (outer ? outer[1] : value).split(",").map((e) => e.trim()).filter(Boolean);
  return entries.map((entry) => {
    const pin = /^[^\s#$]+#\$\{([A-Z0-9_]+)-?\}$/.exec(entry);
    if (!pin) throw new Error(`${where}: the peer entry "${entry}" carries no pin this reader reads (<url>#\${NAME-})`);
    return pin[1];
  });
}

/**
 * The publisher keys each compose service pins, read off its `LAR_STAGE_PEERS` default and never listed by hand:
 * `{ service: [pin name…] }` for every service under `services:`. A service that names no `LAR_STAGE_PEERS` maps to
 * `[]`. The reader reads ONE spelling, a double-quoted single-line map entry, which a YAML comment may follow; any
 * other spelling of `LAR_STAGE_PEERS` (single-quoted, bare, a block scalar, a `- LAR_STAGE_PEERS=` list item) throws rather
 * than planning the service as pinning nobody.
 */
export function pinsNeeded(composeText) {
  const out = {};
  let inServices = false;
  let current = null;
  for (const [n, line] of composeText.split("\n").entries()) {
    if (/^\s*#/.test(line)) continue;
    if (/^\S/.test(line)) { inServices = /^services:\s*$/.test(line); current = null; continue; }
    if (!inServices) continue;
    const head = /^  ([a-z0-9-]+):\s*$/.exec(line);
    if (head) { current = head[1]; out[current] = []; continue; }
    if (!current || !/\bLAR_STAGE_PEERS\b/.test(line)) continue;
    const peers = /^\s+LAR_STAGE_PEERS:\s*"([^"]*)"(?:\s+#.*)?\s*$/.exec(line);
    if (!peers) throw new Error(`${current}: LAR_STAGE_PEERS at line ${n + 1} has a spelling this reader cannot read: ${line.trim()}`);
    out[current].push(...pinsOfPeers(peers[1], `${current} LAR_STAGE_PEERS`));
  }
  return out;
}

/**
 * The waves a pinned stand walks. Each wave holds the pinned services whose every pin an earlier wave read.
 * An empty `wanted` names every pinned service; a named service drags in the peers it pins. A name the compose
 * file lacks, a service that founds no pinned key, or a pin no service writes refuses the plan aloud.
 */
export function standPlan(needs, wanted = []) {
  const serviceOf = Object.fromEntries(PINNED.map((p) => [p.name, p.service]));
  for (const s of wanted) {
    if (!(s in needs)) throw new Error(`no compose service named "${s}"`);
    if (!PINNED.some((p) => p.service === s)) throw new Error(`"${s}" founds no publisher key a peer pins`);
  }
  const want = new Set(wanted.length ? wanted : PINNED.map((p) => p.service));
  const queue = [...want];
  while (queue.length) {
    const s = queue.shift();
    for (const pin of needs[s] ?? []) {
      const peer = serviceOf[pin];
      if (!peer) throw new Error(`${s} pins ${pin}, which no pinned service writes`);
      if (!want.has(peer)) { want.add(peer); queue.push(peer); }
    }
  }
  const waves = [];
  const read = new Set();
  let left = PINNED.filter((p) => want.has(p.service));
  while (left.length) {
    const wave = left.filter((p) => (needs[p.service] ?? []).every((pin) => read.has(pin)));
    if (wave.length === 0) throw new Error(`the pins form a cycle: ${left.map((p) => p.service).join(", ")}`);
    waves.push(wave.map((p) => p.service));
    for (const p of wave) read.add(p.name);
    left = left.filter((p) => !wave.includes(p));
  }
  return waves;
}

/**
 * Stand the plan's waves, reading every key of a wave before the next one boots against it. `whole` then
 * stands every remaining service (the browser vessels) against the full pin set.
 */
export async function standInPinOrder(waves, { whole = false, stand = up, keyOf = (service) => waitForKey(service), write = (t) => writeFileSync(PINS_FILE, t) } = {}) {
  write("");
  const pins = {};
  for (const wave of waves) {
    stand(wave);
    for (const s of wave) pins[PINNED.find((p) => p.service === s).name] = await keyOf(s);
    write(pinsText(pins));
  }
  if (whole) stand([]);
  return pins;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = process.argv[2];
  if (arg === "--up") {
    resolveHarnessImage();
    const wanted = process.argv.slice(3);
    const waves = standPlan(pinsNeeded(readFileSync(join(ROOT, "docker-compose.mesh.yml"), "utf8")), wanted);
    const pins = await standInPinOrder(waves, { whole: wanted.length === 0 });
    process.stdout.write(`[mesh-pins] the mesh stands, pinned — ${PINS_FILE}\n${pinsText(pins)}`);
  } else {
    const pins = readAll(arg === "--print" ? {} : readPins());
    if (arg !== "--print") writeFileSync(PINS_FILE, pinsText(pins));
    process.stdout.write(pinsText(pins));
    if (Object.keys(pins).length === 0) { process.stderr.write("[mesh-pins] no pinned service stands founded\n"); process.exit(1); }
  }
}
