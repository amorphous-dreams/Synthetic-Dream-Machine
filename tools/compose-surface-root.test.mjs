/**
 * THE HOUSE PROJECTS UNDER ITS OWN ROOT, NEVER THE CHECKOUT.
 *
 * The daemon's house-minted and private mirrors project under `<LAR_ROOT>/faces` and `<LAR_ROOT>/realms` (`lararium-node`
 * `larFacesHome`, `larRealmsHome`), and canon-sourced bags write back to `LAR_BAGS`. This pins the wiring of
 * `docker-compose.surface.yml`:
 *
 *   · `LAR_ROOT` reads `/lar`, the house root, and every service command that names `--root` names `/lar` too;
 *   · no service command names `/workspace` (or a path under it) as its root;
 *   · every vessel volume list (each list that binds the checkout at /workspace: the anchor, and any service that lists its
 *     own and so replaces the anchor's whole) binds the house's five classes from one host root, LARES_HOUSE: hearth,
 *     sensoriums, faces, realms and config; no list binds a top-level library (the library rests as a realm, under realms);
 *   · the canon SOURCE reads the checkout through `LAR_BAGS=/workspace/bags`, and genesis rides the image
 *     (`LAR_GENESIS=/app/genesis`);
 *   · the mirrors split by origin (operator ruling, 2026-11-01): a bag whose source stands under `LAR_BAGS` projects back
 *     there, and the wiki it composes to `/workspace/wikis` (the tree `LAR_WIKIS` names for the CLI's ingest and cas
 *     reads); the house's private planes and every bag with no source project under `/lar/faces` or `/lar/realms`.
 *
 * A text scan over the compose file (no YAML parser stands in the workspace); the control below plants the /workspace wiring
 * and reads it red, so the scan cannot pass by finding nothing.
 */
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, renameSync, symlinkSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { join, resolve } from "node:path";
import { test } from "node:test";

const ROOT = resolve(import.meta.dirname, "..");
const COMPOSE = join(ROOT, "docker-compose.surface.yml");

/** Each `command: [ ... ]` flow array in the file, as its argv, with the line it stands on. */
export function composeCommands(text) {
  const out = [];
  text.split("\n").forEach((line, i) => {
    const m = /^\s*command:\s*(\[.*\])\s*$/.exec(line);
    if (!m) return;
    out.push({ line: i + 1, argv: JSON.parse(m[1]) });
  });
  return out;
}

/**
 * Each `volumes:` list in the file, as the text it holds, with the line its key stands on. A service that lists its own
 * volumes replaces the anchor's list whole (a YAML merge never concatenates a sequence), so every vessel list reads alone.
 */
/** The list items a compose text anchors (`- &name` and the indented lines under it), as name -> item lines with the
 *  anchor mark dropped, so an alias (`- *name`) reads as the bind it stands for. */
export function composeVolumeAnchors(text) {
  const anchors = new Map();
  const lines = text.split("\n");
  lines.forEach((line, i) => {
    const m = /^(\s*)- &([\w-]+)\s*$/.exec(line);
    if (!m) return;
    const indent = m[1].length;
    const item = [];
    for (let j = i + 1; j < lines.length; j++) {
      const next = lines[j];
      if (next.trim() !== "" && /^\s*/.exec(next)[0].length <= indent) break;
      item.push(next);
    }
    anchors.set(m[2], item);
  });
  return anchors;
}

export function composeVolumeLists(text) {
  const out = [];
  const anchors = composeVolumeAnchors(text);
  const expand = (line) => {
    const a = /^(\s*)- \*([\w-]+)\s*$/.exec(line);
    return a && anchors.has(a[2]) ? [`${a[1]}-`, ...anchors.get(a[2])] : [line];
  };
  const lines = text.split("\n");
  lines.forEach((line, i) => {
    const m = /^(\s*)volumes:\s*$/.exec(line);
    if (!m) return;
    const indent = m[1].length;
    const body = [];
    for (let j = i + 1; j < lines.length; j++) {
      const next = lines[j];
      if (next.trim() !== "" && !next.trim().startsWith("#") && /^\s*/.exec(next)[0].length <= indent) break;
      body.push(...expand(next));
    }
    out.push({ line: i + 1, body: body.join("\n") });
  });
  return out;
}

/** The roots a compose text stands its daemons on, and every refusal the house law reads in it. */
export function readComposeRoots(text) {
  const refusals = [];
  const roots = [];
  for (const { line, argv } of composeCommands(text)) {
    const i = argv.indexOf("--root");
    if (i === -1) continue;
    const root = argv[i + 1];
    roots.push({ line, root });
    if (root !== "/lar") refusals.push(`line ${line}: --root ${root} (the house root reads /lar)`);
    if (root === "/workspace" || String(root).startsWith("/workspace/")) refusals.push(`line ${line}: --root ${root} writes the projection into the checkout`);
  }
  if (!/^\s*LAR_ROOT:\s*\/lar\s*$/m.test(text)) refusals.push("LAR_ROOT does not read /lar");
  const vessels = composeVolumeLists(text).filter(({ body }) => /^\s*target: \/workspace\s*$/m.test(body));
  if (vessels.length === 0) refusals.push("no volume list binds the checkout at /workspace (no vessel reads)");
  for (const { line, body } of vessels) {
    for (const cls of ["hearth", "sensoriums", "faces", "realms", "config"]) {
      const bind = new RegExp(`source: \\$\\{LARES_HOUSE:\\?[^}]*\\}/${cls}\\s*\\n\\s*target: /lar/${cls}\\s*$`, "m");
      if (!bind.test(body)) refusals.push(`line ${line}: the ${cls} class does not bind LARES_HOUSE/${cls} at /lar/${cls}`);
    }
  }
  if (!/^\s*LAR_BAGS:\s*\/workspace\/bags\s*$/m.test(text)) refusals.push("LAR_BAGS does not read /workspace/bags (the canon source)");
  if (!/^\s*LAR_WIKIS:\s*\/workspace\/wikis\s*$/m.test(text)) refusals.push("LAR_WIKIS does not read /workspace/wikis (the canon-composed wikis' projection)");
  if (!/^\s*LAR_GENESIS:\s*\/app\/genesis\s*$/m.test(text)) refusals.push("LAR_GENESIS does not read /app/genesis");
  return { roots, refusals };
}

test("every daemon the surface compose stands roots at the house root /lar, never the checkout", () => {
  const { roots, refusals } = readComposeRoots(readFileSync(COMPOSE, "utf8"));
  assert.ok(roots.length >= 2, `expected the lares and herm services to name --root; read ${JSON.stringify(roots)}`);
  assert.deepEqual(refusals, []);
});

test("CONTROL: a --root /workspace wiring reads red", () => {
  const planted = readFileSync(COMPOSE, "utf8").replace(/"--root", "\/lar"/g, '"--root", "/workspace"');
  const { refusals } = readComposeRoots(planted);
  assert.ok(refusals.some((r) => /writes the projection into the checkout/.test(r)), JSON.stringify(refusals));
});

test("CONTROL: a compose that binds one state mount in place of the house's four classes reads red", () => {
  const planted = readFileSync(COMPOSE, "utf8").replace(/\/faces\n(\s*)target: \/lar\/faces/, "/elsewhere\n$1target: /lar/faces");
  const { refusals } = readComposeRoots(planted);
  assert.ok(refusals.some((r) => /faces class/.test(r)), JSON.stringify(refusals));
});

test("CONTROL: a service whose own volume list drops a class reads red, though the anchor still binds it", () => {
  const text = readFileSync(COMPOSE, "utf8");
  const at = text.indexOf("\n  lares:\n");
  assert.ok(at > 0, "the lares service stands in the compose file");
  // The house binds ride anchors (`&house-config`); the service lists `- *house-config`. Dropping that alias from the
  // lares service's own list plants the fault while the anchor still stands.
  const planted = text.slice(0, at) + text.slice(at).replace(/\n\s*- \*house-config\n/, "\n");
  assert.notEqual(planted, text, "the plant changed the lares service's own volume list");
  const { refusals } = readComposeRoots(planted);
  assert.ok(refusals.some((r) => /config class/.test(r)), JSON.stringify(refusals));
});

/**
 * The `environment:` map one top-level service lists itself (its own keys, never the anchor's merge), as name -> raw value.
 * A text scan, as above: the service block runs from its two-space key to the next key at that indent.
 */
export function serviceEnvironment(text, service) {
  const lines = text.split("\n");
  const start = lines.findIndex((l) => l === `  ${service}:`);
  if (start < 0) return null;
  const out = {};
  let inEnv = false, envIndent = -1;
  for (let j = start + 1; j < lines.length; j++) {
    const line = lines[j];
    if (line.trim() === "" || line.trim().startsWith("#")) continue;
    const indent = /^\s*/.exec(line)[0].length;
    if (indent <= 2) break;
    if (/^\s*environment:\s*$/.test(line)) { inEnv = true; envIndent = indent; continue; }
    if (inEnv && indent <= envIndent) inEnv = false;
    if (!inEnv) continue;
    const m = /^\s*([A-Z_][A-Z0-9_]*):\s*(.*)$/.exec(line);
    if (m) out[m[1]] = m[2].trim();
  }
  return out;
}

/** The names the CLI's keep rule reads (`keepWorkspaceName` in packages/lares-cli/src/keep-config.ts), from its source. */
function keepRuleNames() {
  const src = readFileSync(join(ROOT, "packages", "lares-cli", "src", "keep-config.ts"), "utf8");
  const body = /export function keepWorkspaceName[\s\S]*?\n}\n/.exec(src)?.[0] ?? "";
  const consts = Object.fromEntries([...src.matchAll(/export const ([A-Z_]+) = "([A-Z_]+)";/g)].map((m) => [m[1], m[2]]));
  return [...body.matchAll(/envValue\(\s*("([A-Z_]+)"|([A-Z_]+))/g)].map((m) => m[2] ?? consts[m[3]]).filter(Boolean);
}

test("the keep rule reaches the vessel: the standing vessel carries every name the keep rule reads, interpolated from the shim's environment and its --env-file", () => {
  // The keep rite runs inside the vessel (HOME=/lar/cache, no surface env file there) and reads the keep lei only where
  // `configuredKeepWorkspace()` names a workspace; the shim's `-e` set crosses display names alone, so the compose carries them.
  const names = keepRuleNames();
  assert.deepEqual([...names].sort(), ["LARES_KEEP_WORKSPACE", "LARES_WORKSPACES"], "the keep rule reads the names this test expects");
  const env = serviceEnvironment(readFileSync(COMPOSE, "utf8"), "lares");
  assert.ok(env, "the compose names a lares service");
  for (const name of names) assert.equal(env[name], `\${${name}:-}`, `the lares service carries ${name} from the operator's config`);
});

test("CONTROL: a lares service that carries no keep name reads red", () => {
  const env = serviceEnvironment("services:\n  lares:\n    environment:\n      <<: *roots\n      LAR_PORT: ${LAR_PORT:-}\n  herm:\n    environment:\n      LARES_KEEP_WORKSPACE: ${LARES_KEEP_WORKSPACE:-}\n", "lares");
  assert.deepEqual(env, { LAR_PORT: "${LAR_PORT:-}" });
});

/**
 * THE PŪLAMA'S SOCKET REACHES NO HOST PATH. The vessel and the pūlama meet at `/pulama/socket`, and that directory rides one
 * named Docker volume the two services share, never a bind of the host house: a host process running as the operator's uid
 * (an AI session among them) that holds no Docker reaches no socket file there. The image pre-creates the mount point owned
 * by the runtime user, so the volume's first mount copies that owner and mode in.
 *
 * Each volume entry one top-level service lists itself, as `{ type, source, target }`.
 */
export function serviceVolumes(text, service) {
  const lines = text.split("\n");
  // A service may open an anchor (`  pulama: &pulama-keeper`) or stand as an alias of one (`  pulama-b: *pulama-keeper`):
  // an alias reads the volumes of the stanza its anchor opens.
  const head = lines.find((l) => new RegExp(`^  ${service}:(\\s+[&*][\\w-]+)?\\s*$`).test(l));
  if (head === undefined) return null;
  const alias = /^\s+\S+:\s+\*([\w-]+)\s*$/.exec(head)?.[1];
  const start = alias === undefined ? lines.indexOf(head) : lines.findIndex((l) => new RegExp(`^  [\\w.-]+:\\s+&${alias}\\s*$`).test(l));
  if (start < 0) return null;
  const out = [];
  let inVolumes = false, volIndent = -1, entry = null;
  for (let j = start + 1; j < lines.length; j++) {
    const line = lines[j];
    if (line.trim() === "" || line.trim().startsWith("#")) continue;
    const indent = /^\s*/.exec(line)[0].length;
    if (indent <= 2) break;
    if (/^\s*volumes:\s*$/.test(line)) { inVolumes = true; volIndent = indent; continue; }
    if (inVolumes && indent <= volIndent && !/^\s*-/.test(line)) inVolumes = false;
    if (!inVolumes) continue;
    const item = /^\s*-\s*(.*)$/.exec(line);
    if (item) { entry = {}; out.push(entry); }
    const m = /^\s*(?:-\s*)?(type|source|target):\s*(.*)$/.exec(line);
    if (m && entry) entry[m[1]] = m[2].trim();
  }
  return out;
}

/** The top-level named volumes the compose declares. */
export function topLevelVolumes(text) {
  const lines = text.split("\n");
  const start = lines.findIndex((l) => l === "volumes:");
  if (start < 0) return [];
  const out = [];
  for (let j = start + 1; j < lines.length; j++) {
    const line = lines[j];
    if (line.trim() === "" || line.trim().startsWith("#")) continue;
    if (!/^\s/.test(line)) break;
    const m = /^  ([A-Za-z0-9_.-]+):/.exec(line);
    if (m) out.push(m[1]);
  }
  return out;
}

export const PULAMA_SOCKET_VOLUME = "lares-pulama-socket";

/** Every refusal the socket law reads in a compose text and the Dockerfile beside it. */
export function readPulamaSocketMount(text, dockerfile) {
  const refusals = [];
  if (/source:[^\n]*\/pulama\/socket\s*\n\s*target: \/pulama\/socket/.test(text)) refusals.push("a host path binds at /pulama/socket");
  // `pulama-b`, the keeper's successor, stands over the same socket volume where the compose names it.
  const services = ["lares", "pulama", ...(serviceVolumes(text, "pulama-b") ? ["pulama-b"] : [])];
  for (const service of services) {
    const vols = serviceVolumes(text, service);
    if (!vols) { refusals.push(`no ${service} service stands`); continue; }
    const at = vols.filter((v) => v.target === "/pulama/socket");
    if (at.length !== 1) { refusals.push(`${service} mounts /pulama/socket ${at.length} times`); continue; }
    if (at[0].type !== "volume") refusals.push(`${service} mounts /pulama/socket as ${at[0].type}, not the named volume`);
    if (at[0].source !== PULAMA_SOCKET_VOLUME) refusals.push(`${service} mounts ${at[0].source} at /pulama/socket, not ${PULAMA_SOCKET_VOLUME}`);
  }
  if (!topLevelVolumes(text).includes(PULAMA_SOCKET_VOLUME)) refusals.push(`the compose declares no top-level ${PULAMA_SOCKET_VOLUME}`);
  for (const service of ["herm"]) {
    if ((serviceVolumes(text, service) ?? []).some((v) => v.target === "/pulama/socket")) refusals.push(`${service} mounts the pūlama's socket`);
  }
  const made = /^RUN mkdir -p [^\n]*\\?[\s\S]*?(?=\n[A-Z]+ |\n#|\n\n)/m.exec(dockerfile)?.[0] ?? "";
  if (!/mkdir -p[^\n]*\s\/pulama\/socket(\s|$)/.test(made)) refusals.push("the image does not pre-create /pulama/socket");
  if (!/chown node:node[^\n]*\s\/pulama\/socket(\s|$)/.test(made)) refusals.push("the image does not hand /pulama/socket to the runtime user");
  if (!/chmod 1777[^\n]*\s\/pulama\/socket(\s|$)/.test(made)) refusals.push("the image does not open /pulama/socket to whatever uid compose names (sticky, 1777)");
  return refusals;
}

const DOCKERFILE = join(ROOT, "Dockerfile");

test("the pūlama's socket rides one named volume the vessel and the pūlama share, binds no host path, and the image pre-creates its mount point for the runtime user", () => {
  assert.deepEqual(readPulamaSocketMount(readFileSync(COMPOSE, "utf8"), readFileSync(DOCKERFILE, "utf8")), []);
});

test("CONTROL: a successor keeper that leaves the shared stanza and binds a host path at /pulama/socket reads red", () => {
  const planted = readFileSync(COMPOSE, "utf8").replace(
    "  pulama-b: *pulama-keeper",
    "  pulama-b:\n    image: x\n    volumes:\n      - type: bind\n        source: /srv/pulama/socket\n        target: /pulama/socket");
  assert.notEqual(planted, readFileSync(COMPOSE, "utf8"), "the plant found the successor's alias line");
  assert.ok(readPulamaSocketMount(planted, readFileSync(DOCKERFILE, "utf8")).some((r) => r.startsWith("pulama-b mounts")), "the successor's bind reads red");
});

test("CONTROL: a host bind of /pulama/socket reads red", () => {
  const planted = readFileSync(COMPOSE, "utf8").replace(
    /- type: volume\n(\s*)source: lares-pulama-socket\n(\s*)target: \/pulama\/socket/,
    "- type: bind\n$1source: ${LARES_HOUSE:?set LARES_HOUSE}/pulama/socket\n$2target: /pulama/socket");
  const refusals = readPulamaSocketMount(planted, readFileSync(DOCKERFILE, "utf8"));
  assert.ok(refusals.some((r) => /host path binds/.test(r)), JSON.stringify(refusals));
  assert.ok(refusals.some((r) => /as bind, not the named volume/.test(r)), JSON.stringify(refusals));
});

test("CONTROL: an image that leaves the mount point to the engine reads red", () => {
  const planted = readFileSync(DOCKERFILE, "utf8").replaceAll(" /pulama/socket", "");
  const refusals = readPulamaSocketMount(readFileSync(COMPOSE, "utf8"), planted);
  assert.ok(refusals.some((r) => /does not pre-create/.test(r)), JSON.stringify(refusals));
});


test("the forge shares the vessel door and carries its benches, checkout and household mounts", () => {
  const text = readFileSync(COMPOSE, "utf8");
  const service = (name) => text.split(`\n  ${name}:\n`)[1].split(/\n  [a-z][a-z-]*:\s*(?:&[^\n]*)?\n/)[0];
  const vessel = service("lares"), forge = service("forge-node");
  for (const block of [vessel, forge]) assert.match(block, /source: lares-rendezvous\s+target: \/tmp\/lares-\$\{LARES_UID:-1000\}\n/);
  assert.match(forge, /\/forge\/benches\s+target: \/forge\/benches/);
  assert.match(forge, /target: \/checkout\s+read_only: true/);
  for (const target of ["/home/forge/.codex", "/home/forge/.gitconfig", "/home/forge/.ssh", "/lar/run/ssh"]) assert.ok(forge.includes(`target: ${target}`), target);
  for (const option of ["init: true", "mem_limit:", "cpus:", "pids_limit:"]) assert.ok(forge.includes(option), option);
  // A bind of the socket itself stops the forge at its next start once a login ends (tools/forge-key-witness.sh shows the fall).
  assert.match(forge, /source: \$\{LARES_HOUSE:\?[^}]*\}\/run\/ssh\s+target: \/lar\/run\/ssh\s+read_only: true/);
  assert.match(forge, /SSH_AUTH_SOCK: \/lar\/run\/ssh\/agent\.sock\n/);
  assert.doesNotMatch(text, /\$\{SSH_AUTH_SOCK/, "no compose line reads the login's own socket");
});

// THE DOOR HOLDS SOCKETS, NEVER SCRATCH (kīnā door-tmp-never-clears): the shared volume narrows to the rendezvous dir and
// rides a tmpfs, so a spirit's /tmp scratch lands on its own container (the vessel's tmpfs, the forge's layer a raise renews)
// and no scratch outlives the house standing down.
test("the door volume narrows to the rendezvous dir on a tmpfs, so no spirit scratch lands on it", () => {
  const text = readFileSync(COMPOSE, "utf8");
  const service = (name) => text.split(`\n  ${name}:\n`)[1].split(/\n  [a-z][a-z-]*:\s*(?:&[^\n]*)?\n/)[0];
  for (const block of [service("lares"), service("forge-node")]) assert.doesNotMatch(block, /source: lares-[a-z-]+\s+target: \/tmp\n/);
  assert.match(service("lares"), /tmpfs:\n(?:\s+- [^\n]+\n)*\s+- \/tmp:mode=1777/);
  const volumes = text.split("\nvolumes:\n")[1];
  assert.match(volumes, /\n  lares-rendezvous:\n    driver_opts:\n      type: tmpfs\n      device: tmpfs\n      o: "uid=\$\{LARES_UID:-1000\},gid=\$\{LARES_GID:-1000\},mode=0700"\n/);
  assert.doesNotMatch(volumes, /\n  lares-door:\n/);
});

test("the forge borrows the house's lares CLI tree from the read-only checkout bind, so its build reads no vessel image", () => {
  const text = readFileSync(COMPOSE, "utf8");
  const forge = text.split("\n  forge-node:\n")[1].split(/\n  [a-z][a-z-]*:\s*(?:&[^\n]*)?\n/)[0];
  assert.doesNotMatch(forge, /additional_contexts|service:lares/, "the forge build holds no vessel context");
  assert.match(forge, /source: \$\{LARES_FORGE_CHECKOUT:-\.\}\s+target: \/checkout\s+read_only: true/);
  assert.doesNotMatch(readFileSync(COMPOSE, "utf8"), /LARES_FORGE_REBUILD/);
});

test("the forge borrows the host's claude-code and codex: read-only binds, compose variables with probed defaults, no installs", () => {
  const text = readFileSync(COMPOSE, "utf8");
  const forge = text.split("\n  forge-node:\n")[1].split(/\n  [a-z][a-z-]*:\s*(?:&[^\n]*)?\n/)[0];
  assert.match(forge, /source: \$\{LARES_HOST_CLAUDE_BIN:-\$\{HOME\}\/\.local\/bin\/claude\}\s+target: \/opt\/host-claude\/bin\/claude\s+read_only: true\s+bind: \{ create_host_path: false \}/);
  assert.match(forge, /source: \$\{LARES_HOST_NODE_MODULES_DIR:-\$\{HOME\}\/\.nvm\/versions\/node\/v[\d.]+\/lib\/node_modules\}\s+target: \/opt\/host-node-modules\s+read_only: true\s+bind: \{ create_host_path: false \}/);
  assert.match(forge, /PATH: \/opt\/host-claude\/bin:/);
  const dockerfile = readFileSync(DOCKERFILE.replace(/Dockerfile$/, "Dockerfile.forge"), "utf8");
  assert.doesNotMatch(dockerfile, /npm install -g.*(?:@anthropic-ai\/claude-code|@openai\/codex)/);
  assert.match(dockerfile, /\/opt\/host-node-modules\/@openai\/codex\/bin\/codex\.js/);
});

test("the forge borrows the host's copilot CLI read-only, and its chatter home binds writable so its sessions rest on the host", () => {
  const text = readFileSync(COMPOSE, "utf8");
  const forge = text.split("\n  forge-node:\n")[1].split(/\n  [a-z][a-z-]*:\s*(?:&[^\n]*)?\n/)[0];
  assert.match(forge, /source: \$\{HOME\}\/\.copilot\s+target: \/home\/forge\/\.copilot\n/);
  const dockerfile = readFileSync(DOCKERFILE.replace(/Dockerfile$/, "Dockerfile.forge"), "utf8");
  assert.doesNotMatch(dockerfile, /npm install -g.*@github\/copilot/);
  assert.match(dockerfile, /\/opt\/host-node-modules\/@github\/copilot\/npm-loader\.js/);
});

test("the forge meets the one venv: the host's ~/.venv binds read-only at the forge's HOME/.venv, refusing a missing source, over the image's own python3 (lar:///iris.seat.stands-everywhere)", () => {
  const text = readFileSync(COMPOSE, "utf8");
  const forge = text.split("\n  forge-node:\n")[1].split(/\n  [a-z][a-z-]*:\s*(?:&[^\n]*)?\n/)[0];
  assert.match(forge, /HOME: \/home\/forge/);
  assert.match(forge, /- type: bind\n\s+source: \$\{HOME\}\/\.venv\n\s+target: \/home\/forge\/\.venv\n\s+read_only: true\n\s+bind: \{ create_host_path: false \}\n/);
  // The venv's `home` names the interpreter it rides: the forge's final stage lays Ubuntu's python3 (the host's 3.12) from apt.
  const finalStage = readFileSync(DOCKERFILE.replace(/Dockerfile$/, "Dockerfile.forge"), "utf8").split(/^FROM /m).pop();
  assert.match(finalStage, /apt-get install -y --no-install-recommends [^\n]*\bpython3\b/);
});

test("the forge user's home and its .cache stand in the image, owned by the uid:gid compose runs the forge as, so a borrowed CLI unpacks into ~/.cache", () => {
  const text = readFileSync(COMPOSE, "utf8");
  const forge = text.split("\n  forge-node:\n")[1].split(/\n  [a-z][a-z-]*:\s*(?:&[^\n]*)?\n/)[0];
  assert.match(forge, /user: "\$\{LARES_UID:-1000\}:\$\{LARES_GID:-1000\}"/, "compose runs the forge as the default 1000:1000");
  assert.match(forge, /HOME: \/home\/forge/, "compose names /home/forge the forge's home");
  const dockerfile = readFileSync(DOCKERFILE.replace(/Dockerfile$/, "Dockerfile.forge"), "utf8");
  const finalStage = dockerfile.split(/^FROM /m).pop();
  assert.match(finalStage, /mkdir -p \/home\/forge\/\.cache\s*\\?\s*&&\s*chown -R 1000:1000 \/home\/forge/, "the image creates /home/forge/.cache and hands it to 1000:1000");
});

test("the forge's final stage stands on Ubuntu 24.04 by digest: the host's glibc, git from the git-core PPA at 2.48 or later, Node 24 from nodejs.org", () => {
  const dockerfile = readFileSync(DOCKERFILE.replace(/Dockerfile$/, "Dockerfile.forge"), "utf8");
  const finalStage = dockerfile.split(/^FROM /m).pop();
  assert.match(finalStage, /^\$\{FORGE_BASE_IMAGE\}/, "the final stage builds FROM the Ubuntu base arg");
  assert.match(dockerfile, /ARG FORGE_BASE_IMAGE=ubuntu:24\.04@sha256:[0-9a-f]{64}/, "the Ubuntu base rides a pinned digest");
  assert.match(finalStage, /ppa\.launchpadcontent\.net\/git-core\/ppa/, "git comes from the git-core PPA");
  // THE FORGE'S NODE FOLLOWS THE CHECKOUT'S FLOOR: the pin's major reads against package.json engines.node, never a number here.
  const floor = /(\d+)/.exec(JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).engines.node)?.[1];
  const pin = /^ARG FORGE_NODE_VERSION=(\d+)\.\d+\.\d+$/m.exec(dockerfile);
  assert.ok(pin, "the forge pins one whole Node release");
  assert.equal(pin[1], floor, "the forge's Node pin names the major the checkout's engines.node floor names");
  assert.match(finalStage, /https:\/\/nodejs\.org\/dist\/v\$\{FORGE_NODE_VERSION\}\/node-v\$\{FORGE_NODE_VERSION\}-linux-x64\.tar\.xz/, "Node 24 comes from nodejs.org");
  assert.match(finalStage, /sha256sum -c/, "the node tarball checks against a pinned digest");
  assert.match(finalStage, /useradd[^\n]*--uid 1000[^\n]*node|useradd[^\n]*node[^\n]*--uid 1000/, "the runtime user node keeps uid 1000");
  assert.doesNotMatch(finalStage, /\$\{NODE_IMAGE\}/, "the final stage no longer inherits the Debian node image");
  for (const deb of ["openssh-client", "time", "util-linux", "ca-certificates"]) assert.match(finalStage, new RegExp(deb), `the forge keeps the ${deb} deb`);
});

test("the forge binds the host's $LARES_HOUSE/lock writable at /lar/lock, so a forge gate and a host hand lock one file", () => {
  const text = readFileSync(COMPOSE, "utf8");
  const forge = text.slice(text.indexOf("\n  forge-node:\n"));
  const bind = /source: \$\{LARES_HOUSE:\?[^}]*\}\/lock\s*\n\s*target: \/lar\/lock\s*\n/.exec(forge);
  assert.ok(bind, "the forge service binds LARES_HOUSE/lock at /lar/lock");
  assert.doesNotMatch(bind[0], /read_only/, "the lock bind stays writable for the forge user");
  const ewer = /source: \$\{LARES_HOUSE:\?[^}]*\}\/run\/ewer\s*\n\s*target: \/lar\/run\/ewer\s*\n/.exec(forge);
  assert.ok(ewer, "the forge service binds LARES_HOUSE/run/ewer at /lar/run/ewer, where a body's seat listens");
  assert.doesNotMatch(ewer[0], /read_only/, "the ewer's run dir stays writable");
  const tray = /source: \$\{LARES_HOUSE:\?[^}]*\}\/run\/forge-outbox\s*\n\s*target: \/lar\/run\/outbox\s*\n/.exec(forge);
  assert.ok(tray, "the forge's letter tray rests on the host's disk, so a recreated forge keeps its letters");
  assert.doesNotMatch(forge, /target: \/home\/forge\/\.lares\s*\n/, "no whole house folder crosses into the forge's home");
});

// Exercise the lookup shape across npm's package-directory replacement without requiring Docker.
test("parent-mounted CLI paths follow package replacement", () => {
  const root = mkdtempSync(join(tmpdir(), "forge-parent-bind-"));
  try {
    const modules = join(root, "node_modules");
    for (const [scope, name, entry] of [["@openai", "codex", "bin/codex.js"], ["@github", "copilot", "npm-loader.js"]]) {
      const pkg = join(modules, scope, name), script = join(pkg, entry);
      mkdirSync(resolve(script, ".."), { recursive: true });
      writeFileSync(script, "console.log('old')\n");
      const link = join(root, name);
      symlinkSync(script, link);
      assert.equal(execFileSync(process.execPath, [link], { encoding: "utf8" }).trim(), "old");
      renameSync(pkg, `${pkg}.old`);
      mkdirSync(resolve(script, ".."), { recursive: true });
      writeFileSync(script, "console.log('new')\n");
      assert.equal(execFileSync(process.execPath, [link], { encoding: "utf8" }).trim(), "new");
    }
  } finally { rmSync(root, { recursive: true, force: true }); }
});

/**
 * EVERY IMAGE VOLUME MEETS A MOUNT. The vessel image declares a VOLUME at each class an unmounted run must never write into
 * its layers; Docker mints a fresh anonymous volume for each declared path a container leaves unmounted, and a recreate
 * leaves the prior one dangling. So each service running that image (its own `image:`, the `<<: *vessel` merge, or an alias
 * of a stanza that carries one) meets every declared VOLUME with a bind, a named volume or a tmpfs.
 *
 * One stanza's body lines, with the alias of an anchored stanza (`pulama-b: *pulama-keeper`) read through to that stanza.
 */
function stanzaBody(text, name) {
  const lines = text.split("\n");
  let i = lines.findIndex((l) => new RegExp(`^(  )?${name}:(\\s+[&*][\\w-]+)?\\s*$`).test(l));
  if (i < 0) return null;
  const alias = /:\s+\*([\w-]+)\s*$/.exec(lines[i])?.[1];
  if (alias !== undefined) i = lines.findIndex((l) => new RegExp(`^\\s*[\\w.-]+:\\s+&${alias}\\s*$`).test(l));
  const indent = /^\s*/.exec(lines[i])[0].length;
  const body = [];
  for (let j = i + 1; j < lines.length; j++) {
    const l = lines[j];
    if (l.trim() === "" || l.trim().startsWith("#")) continue;
    if (/^\s*/.exec(l)[0].length <= indent) break;
    body.push(l);
  }
  return body;
}

/** The lines one key of a stanza body holds beneath it, or null where the body names no such key. */
function keyLines(body, key) {
  const keyIndent = /^\s*/.exec(body[0] ?? "")[0].length;
  const at = body.findIndex((l) => /^\s*/.exec(l)[0].length === keyIndent && new RegExp(`^\\s*${key}:`).test(l));
  if (at < 0) return null;
  const out = [];
  for (let j = at + 1; j < body.length && /^\s*/.exec(body[j])[0].length > keyIndent; j++) out.push(body[j]);
  return out;
}

/** Every path one service mounts (volume and bind targets, `*anchor` volume items, tmpfs paths), with the image it runs. */
export function serviceMounts(text, service) {
  const body = stanzaBody(text, service);
  if (body === null) return null;
  const merged = /^\s*<<:\s*\*([\w-]+)\s*$/m.exec(body.join("\n"))?.[1];
  const anchorName = merged === undefined ? undefined : new RegExp(`^([\\w.-]+):\\s+&${merged}\\s*$`, "m").exec(text)?.[1];
  const base = anchorName === undefined ? null : stanzaBody(text, anchorName);
  const own = (key) => keyLines(body, key) ?? (base ? keyLines(base, key) : null) ?? [];
  const image = /^\s*image:\s*(.*)$/m.exec([...body, ...(base ?? [])].join("\n"))?.[1]?.trim() ?? null;
  const targets = [];
  for (const line of own("volumes")) {
    const target = /^\s*(?:-\s*)?target:\s*(\S+)/.exec(line)?.[1];
    if (target) { targets.push(target); continue; }
    const ref = /^\s*-\s*\*([\w-]+)\s*$/.exec(line)?.[1];
    if (ref) {
      const rest = text.slice(text.search(new RegExp(`-\\s*&${ref}\\s*\\n`)));
      const t = /\n\s*target:\s*(\S+)/.exec(rest)?.[1];
      if (t) targets.push(t);
      continue;
    }
    const short = /^\s*-\s*["']?[^\s:"']+:(\/[^\s:"']*)/.exec(line)?.[1];
    if (short) targets.push(short);
  }
  for (const line of own("tmpfs")) {
    const path = /^\s*-\s*["']?(\/[^\s:"']*)/.exec(line)?.[1];
    if (path) targets.push(path);
  }
  return { image, targets };
}

/** The paths the Dockerfile's VOLUME instructions declare. */
export function imageVolumes(dockerfile) {
  return [...dockerfile.matchAll(/^VOLUME\s+(.+)$/gm)].flatMap((m) =>
    m[1].trim().startsWith("[") ? JSON.parse(m[1]) : m[1].trim().split(/\s+/));
}

/** Each unmet image VOLUME, as `<service> leaves <path>`, across every surface service that runs the vessel image. */
export function unmetImageVolumes(text, dockerfile) {
  const lines = text.split("\n").filter((l) => l.trim() !== "" && !l.trim().startsWith("#"));
  const services = keyLines(lines.slice(lines.indexOf("services:")), "services")
    .map((l) => /^  ([\w.-]+):/.exec(l)?.[1]).filter(Boolean);
  const declared = imageVolumes(dockerfile);
  const unmet = [];
  for (const service of services) {
    const mounts = serviceMounts(text, service);
    if (!mounts?.image?.includes("LARES_IMAGE")) continue;
    for (const path of declared) if (!mounts.targets.includes(path)) unmet.push(`${service} leaves ${path}`);
  }
  return unmet;
}

test("no service running the vessel image leaves an image VOLUME unmounted, so a recreate mints no anonymous volume", () => {
  const text = readFileSync(COMPOSE, "utf8");
  const reached = ["lares", "pulama", "pulama-b", "herm"].filter((s) => serviceMounts(text, s)?.image?.includes("LARES_IMAGE"));
  assert.deepEqual(reached, ["lares", "pulama", "pulama-b", "herm"], "the scan reads every service that runs the vessel image");
  assert.ok(imageVolumes(readFileSync(DOCKERFILE, "utf8")).length > 0, "the scan reads the image's VOLUME lines");
  assert.deepEqual(unmetImageVolumes(text, readFileSync(DOCKERFILE, "utf8")), []);
});

test("CONTROL: an image VOLUME no service mounts reads red in every service running the image", () => {
  const planted = readFileSync(DOCKERFILE, "utf8").replace("VOLUME /workspace", "VOLUME /workspace\nVOLUME /lar/library");
  assert.deepEqual(unmetImageVolumes(readFileSync(COMPOSE, "utf8"), planted).filter((u) => u.endsWith("/lar/library")),
    ["lares leaves /lar/library", "pulama leaves /lar/library", "pulama-b leaves /lar/library", "herm leaves /lar/library"]);
});

/** Whether the image states a mode on /lar that lets any uid cross it, after its owner is set. */
const rootCrosses = (text) => /chown node:node \/lar [^\n]*\n && chmod 0?755 \/lar /.test(text);

// Live evidence (2026-12-23): a build step made /lar 0700 for uid 1000, so a vessel under any other LARES_UID read EACCES at its own hearth.
test("the image lets any LARES_UID cross /lar to its bound classes; CONTROL: an owner with no stated mode reads red", () => {
  const text = readFileSync(DOCKERFILE, "utf8");
  assert.ok(rootCrosses(text));
  assert.equal(rootCrosses(text.replace(/ && chmod 0755 \/lar [^\n]*\n/, "")), false);
});
