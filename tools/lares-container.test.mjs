/**
 * The host shims (lares-container.sh / .ps1) against a fake `docker` that records argv. The fake answers the two
 * questions the shim asks of a vessel: whether one runs (FAKE_RUNNING_ID) and what standing verdict the CLI reads
 * (FAKE_OBSERVE_OUTPUT: named in a followed verb's own report, and printed by `vessel stand --observe`); FAKE_PS_RC,
 * FAKE_EXEC_RC and FAKE_OBSERVE_RC make each of the three fail, FAKE_STANDING_REPORT scripts the report's line, and FAKE_OLD_IMAGE
 * plays an image older than the report (it writes none). Nothing here starts
 * a container: the live proof (found, up, vessel read, ingest, restart, both holder refusals) runs against the
 * real image. This pins the shim's own contract: the verb routing, the refusals by name, the read-only capture
 * binds, and that no argv ever carries the docker socket.
 */
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, readdir, writeFile, chmod, rm, stat } from "node:fs/promises";
import { readFileSync, readdirSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

/** A shim's whole text: the shim and every concern of its own tongue it sources from lares-container.d/, so a read pins the code wherever it moved. */
async function shimText(shim) {
  const text = await readFile(shim, "utf8");
  const tongue = shim.endsWith(".sh") ? ".sh" : ".ps1";
  const dir = join(resolve(shim, ".."), "lares-container.d");
  const parts = (await readdir(dir).catch(() => [])).filter((f) => f.endsWith(tongue)).sort();
  return [text, ...(await Promise.all(parts.map((f) => readFile(join(dir, f), "utf8"))))].join("\n");
}

const ROOT = resolve(import.meta.dirname, "..");
const SH = join(ROOT, "tools/lares-container.sh");
const PS1 = join(ROOT, "tools/lares-container.ps1");
const havePwsh = spawnSync("pwsh", ["-NoProfile", "-Command", "1"]).status === 0;

/**
 * THIS SUITE'S OWN HOST CHAIN, read the way the shim's `host_chain_kind` reads it (hitl-reads-a-hand): every shim this suite
 * runs descends from this process, so where a harness stands above the suite every act the shim runs carries the seat mark.
 * `run` folds that mark out of the recorded calls unless the case sets CLAUDECODE itself or asks for the raw calls
 * (`rawSeat`), so a run inside a harness reads as CI does; the seat-mark cases read the raw calls against this reading.
 */
function suiteChainKind() {
  const named = (n) => { const b = n.slice(n.lastIndexOf("/") + 1); return b === "claude" || b.startsWith("codex"); };
  const read = (path) => { try { return readFileSync(path, "utf8"); } catch { return null; } };
  for (let at = process.pid, n = 0; at > 0; n += 1) {
    if (n >= 64) return "unknown";
    const stat = read(`/proc/${at}/stat`);
    if (stat === null) return "unknown";
    const env = (read(`/proc/${at}/environ`) ?? "").split("\0");
    if (env.some((e) => e === "CLAUDECODE=1" || /^CODEX_SANDBOX(_NETWORK_DISABLED)?=.+/.test(e))) return "ai";
    if (named(stat.slice(stat.indexOf("(") + 1, stat.lastIndexOf(")")))) return "ai";
    if ((read(`/proc/${at}/cmdline`) ?? "").split("\0").slice(0, 2).some((a) => a !== "" && named(a))) return "ai";
    const ppid = Number(stat.slice(stat.lastIndexOf(")") + 2).split(" ")[1]);
    if (!Number.isSafeInteger(ppid)) return "unknown";
    at = ppid;
  }
  return "hand";
}
const SUITE_SEAT = suiteChainKind() !== "hand";
const HAVE_UNSHARE = spawnSync("unshare", ["-U", "--map-current-user", "-p", "-f", "--mount-proc", "true"]).status === 0;

/**
 * THE ENV FILE RESTS AT `~/.lares/lares-surface.env`, outside every bind, the same file `resolveLaresMcp` reads, and
 * never in the clone: a file beside the compose file would sit in the tracked checkout. Every run names a scratch HOME
 * and a scratch house root, so no test reads a real `~/.lares`. `envAt: "clone"` plants the file beside the compose
 * file instead, where the shim must not look. `@HOUSE@` in an env value or an env file names the run's scratch house.
 */
/** The forge's Dockerfile a "forge" checkout plants: one context input, one vessel copy that stays out of its closure. */
const FORGE_DOCKERFILE = "FROM node\nCOPY forge-input.txt /app/\nCOPY --from=vessel /app/genesis ./genesis\n";
/** The closure the forge's own image carries where it was built from that same planted tree. */
async function plantedForgeClosure() {
  const { forgeClosure } = await import("./raise-plan.mjs");
  const at = await mkdtemp(join(tmpdir(), "forge-closure-"));
  try { await writeFile(join(at, "Dockerfile.forge"), FORGE_DOCKERFILE); await writeFile(join(at, "forge-input.txt"), "forge input\n"); return forgeClosure(at); }
  finally { await rm(at, { recursive: true, force: true }); }
}

/** A small tree with a pūlama entry, one module it imports, a workspace package it imports, and a vessel-only module. */
async function plantPulamaTree(root) {
  const put = async (rel, text) => { await mkdir(join(root, rel, ".."), { recursive: true }); await writeFile(join(root, rel), text); };
  await put("packages/lararium-node/package.json", '{"name":"@lararium/node"}\n');
  await put("packages/lararium-node/src/pulama-main.ts", 'import { a } from "./pulama-a.js";\nimport { m } from "@lararium/mesh";\nimport { readFileSync } from "node:fs";\nexport const x = a + m;\n');
  await put("packages/lararium-node/src/pulama-a.ts", "export const a = 1;\n");
  await put("packages/lararium-node/src/main.ts", 'import { a } from "./pulama-a.js";\nexport const vessel = a;\n');
  await put("packages/lararium-mesh/package.json", '{"name":"@lararium/mesh"}\n');
  await put("packages/lararium-mesh/src/index.ts", "export const m = 2;\n");
  await put("packages/lararium-web/package.json", '{"name":"@lararium/web"}\n');
  await put("packages/lararium-web/src/index.ts", "export const w = 3;\n");
}

// A fake host CLI's put arm: the title and the words on stdin append to "$CALL_LOG.puts"; the put answers FAKE_PUT_RC (6, queued).
const PUT_RECORDER = `case "$1" in put) t=""; for a in "$@"; do case "$a" in title=*) t=\${a#title=};; esac; done; { printf '== %s\\n' "$t"; cat; } >> "$CALL_LOG.puts"; exit "\${FAKE_PUT_RC:-6}";; esac\n`;
async function run(shim, argv, { env = {}, envFile, envAt = "hearth", tty, checkout, wornFace, houseFiles = {}, viaHarnessShell = false, rawSeat = false, unfounded = false, hostInput, input, refuseInput = false, hostName = "host.mem", hostSibling, fifo = false, hostCwd = false, origin = false, sync, readFiles = [] } = {}) {
  const dir = await mkdtemp(join(tmpdir(), "lares-container-"));
  try {
    const log = join(dir, "calls.log");
    await writeFile(join(dir, "docker"), `#!/bin/sh\nprintf '%s\\n' "$*" >> "$CALL_LOG"\n[ -z "\${LAR_KUKULU_OFFER:-}" ] || printf 'LAR_KUKULU_OFFER=%s\\n' "$LAR_KUKULU_OFFER" >> "$CALL_LOG"\n` +
      `for a in "$@"; do case "$a" in -f) :;; *override*|/tmp/*) [ -f "$a" ] && cat "$a" >> "$CALL_LOG";; esac; done\n` +
      `case "$*" in "system df "*) printf 'Images|76.5GB\\nBuild Cache|%s\\n' "\${FAKE_BUILD_CACHE:-3.2GB}"; exit 0;; esac\n` +
      `case " $* " in *" down --remove-orphans"*|*" stop "*lares*) : > "$CALL_LOG.down";; esac\n` +
      // WHAT STANDS in the project (`rite down` and `down`'s last line): FAKE_SERVICES, less every service a `stop` named this run.
      `case " $* " in *" ps --services "*) [ "\${FAKE_PS_RC:-0}" = 0 ] || exit "$FAKE_PS_RC"; for s in \${FAKE_SERVICES:-}; do [ -e "$CALL_LOG.stopped.$s" ] || printf '%s\\n' "$s"; done; exit 0;; esac\n` +
      `case " $* " in *" stop "*) took=''; for a in "$@"; do if [ -n "$took" ]; then [ "$a" != "\${FAKE_STOP_FAILS:-}" ] || exit 1; : > "$CALL_LOG.stopped.$a"; fi; [ "$a" != stop ] || took=1; done;; esac\n` +
      // WHAT STANDS in the project (`rite down` and `down`'s last line): FAKE_SERVICES, less every service a `stop` named this run.
      `case " $* " in *" ps --services "*) [ "\${FAKE_PS_RC:-0}" = 0 ] || exit "$FAKE_PS_RC"; for s in \${FAKE_SERVICES:-}; do [ -e "$CALL_LOG.stopped.$s" ] || printf '%s\\n' "$s"; done; exit 0;; esac\n` +
      `case " $* " in *" stop "*) took=''; for a in "$@"; do if [ -n "$took" ]; then [ "$a" != "\${FAKE_STOP_FAILS:-}" ] || exit 1; : > "$CALL_LOG.stopped.$a"; fi; [ "$a" != stop ] || took=1; done;; esac\n` +
      // A same-image restart marks the run: a census after it answers FAKE_CENSUS_AFTER_RESTART where a test names one (a hung vessel that answers again).
      `case " $* " in *" restart lares"*) : > "$CALL_LOG.restarted";; esac\n` +
      `case " $* " in *" ps -q --status running lares "*) printf '%s' "\${FAKE_RUNNING_ID:-}"; exit "\${FAKE_PS_RC:-0}";; esac\n` +
      `case " $* " in *" ps -q --status paused lares "*) printf '%s' "\${FAKE_PAUSED_ID:-}"; exit "\${FAKE_PS_RC:-0}";; esac\n` +
      `case " $* " in *" ps -q --status restarting lares "*) printf '%s' "\${FAKE_RESTARTING_ID:-}"; exit "\${FAKE_PS_RC:-0}";; esac\n` +
      // A STOPPED KEEPER (any state): `ps -aq <keeper>` answers FAKE_PULAMA_STOPPED_ID / FAKE_PULAMA_B_STOPPED_ID, else nothing.
      `case " $* " in *" ps -aq pulama "*) printf '%s' "\${FAKE_PULAMA_STOPPED_ID:-}"; exit 0;; esac\n` +
      `case " $* " in *" ps -aq pulama-b "*) printf '%s' "\${FAKE_PULAMA_B_STOPPED_ID:-}"; exit 0;; esac\n` +
      `case " $* " in *" ps -q --status running pulama "*) printf '%s' "\${FAKE_PULAMA_ID:-}"; exit "\${FAKE_PULAMA_PS_RC:-0}";; esac\n` +
      // THE SUCCESSOR KEEPER (the keeper tally): the second keeper service, and its container's closure label.
      `case " $* " in *" ps -q --status running pulama-b "*) if [ -e "$CALL_LOG.b" ] || [ -n "\${FAKE_PULAMA_B_RUNNING:-}" ]; then [ -e "$CALL_LOG.stopb" ] || printf '%s' "\${FAKE_PULAMA_B_ID:-}"; fi; exit 0;; esac\n` +
      `case " $* " in *" stop pulama-b"*) : > "$CALL_LOG.stopb";; esac\n` +
      `case " $* " in *" exec -T pulama-b node "*"pulama-main.js status"*) printf '%s\\n' "\${FAKE_PULAMA_B_STATUS:-{\\"op\\":\\"status\\",\\"lit\\":false,\\"fire\\":false}}"; exit 0;; esac\n` +
      `case " $* " in *" up -d --force-recreate pulama-b "*) : > "$CALL_LOG.b"; exit 0;; esac\n` +
      `last=''; for a in "$@"; do last=$a; done\n` +
      // THE FORGE (the raise plan): whether one runs (FAKE_FORGE_ID), its image's own closure label, the config hash each container
      // carries and the hash its definition reads now (FAKE_<LARES|FORGE>_HASH, FAKE_<LARES|FORGE>_TARGET_HASH).
      `case " $* " in *" ps -q --status running forge-node "*) printf '%s' "\${FAKE_FORGE_ID:-}"; exit 0;; esac\n` +
      // THE BODIES THE FORGE HOLDS (forge-bodies' liveBodies, piped in on stdin and read inside the forge): the log names the reader
      // the stdin carried; FAKE_FORGE_BODIES answers, or a reader that ran and failed names FAKE_FORGE_BODIES_FAIL as its cause.
      `case " $* " in *" exec -i "*" node --input-type=module - "*) grep -q '^export function liveBodies' && printf 'stdin carried forge-bodies\\n' >> "$CALL_LOG"; ` +
      `if [ -n "\${FAKE_FORGE_BODIES_FAIL:-}" ]; then printf 'forge-bodies: %s\\n' "$FAKE_FORGE_BODIES_FAIL" >&2; exit 1; fi; printf '%s\\n' "\${FAKE_FORGE_BODIES:-}"; exit 0;; esac\n` +
      `case " $* " in *"lares.forge.closure"*) printf '%s\\n' "\${FAKE_FORGE_CLOSURE:-}"; exit 0;; esac\n` +
      `case " $* " in *"com.docker.compose.config-hash"*) if [ -n "\${FAKE_FORGE_ID:-}" ] && [ "$last" = "\${FAKE_FORGE_ID}" ]; then printf '%s\\n' "\${FAKE_FORGE_HASH:-}"; else printf '%s\\n' "\${FAKE_LARES_HASH:-}"; fi; exit 0;; esac\n` +
      `case " $* " in *" config --hash "*) printf 'lares %s\\nforge-node %s\\n' "\${FAKE_LARES_TARGET_HASH:-}" "\${FAKE_FORGE_TARGET_HASH:-}"; exit 0;; esac\n` +
      `case " $* " in *"inspect --format {{.Image}} "*) if [ -n "\${FAKE_FORGE_ID:-}" ] && [ "$last" = "\${FAKE_FORGE_ID}" ]; then printf '%s\\n' "\${FAKE_FORGE_IMAGE:-}"; exit 0; fi;; esac\n` +
      // THE OUTGOING IMAGE (L4): its id and its revision label, one line, before a build moves the tag.
      `case " $* " in *"image inspect --format {{.Id}}|"*) [ -n "\${FAKE_NO_OUTGOING:-}" ] && exit 1; printf '%s|%s\\n' "\${FAKE_IMAGE_ID:-sha256:feedface}" "\${FAKE_OUTGOING_REV:-}"; exit 0;; esac\n` +
      `case " $* " in *"image inspect --format {{.Created}} {{.Id}} "*) printf '%s\\n' "\${FAKE_TAG_INFO:-}" | awk -v t="\${last#*:}" '$1==t{print $2" "$3}'; exit 0;; esac\n` +
      `case " $* " in *" image ls --format {{.Tag}} "*) printf '%s\\n' "\${FAKE_IMAGE_TAGS:-}"; exit 0;; esac\n` +
      // After a down marks the run, the containers run FAKE_RUNNING_IMAGES_AFTER_DOWN where a test names it (a raise frees the images the leaving vessel held).
      `case " $* " in *" ps -q --filter ancestor="*) id=\${last#ancestor=}; ri=\${FAKE_RUNNING_IMAGES:-}; if [ -e "$CALL_LOG.down" ] && [ -n "\${FAKE_RUNNING_IMAGES_AFTER_DOWN+x}" ]; then ri=\${FAKE_RUNNING_IMAGES_AFTER_DOWN}; fi; case " $ri " in *" $id "*) printf 'c1\\n';; esac; exit 0;; esac\n` +
      // THE PŪLAMA'S CODE CLOSURE: the image's label, and the label the running pūlama's container carries.
      `case " $* " in *"lares.pulama.closure"*) case " $* " in *"image inspect"*) printf '%s\\n' "\${FAKE_IMAGE_CLOSURE:-}";; *) if [ -n "\${FAKE_PULAMA_B_ID:-}" ] && [ "$last" = "\${FAKE_PULAMA_B_ID}" ]; then printf '%s\\n' "\${FAKE_IMAGE_CLOSURE:-}"; else printf '%s\\n' "\${FAKE_PULAMA_CLOSURE:-}"; fi;; esac; exit 0;; esac\n` +
      // A KEPT IMAGE (`<repo>:rev-<12 hex>`): its id, where a test names one apart from the tag's; its revision label, where a
      // test names one; none stands otherwise.
      // THE STAGED IMAGE BY DIGEST (rebuild digest=): it stands here where FAKE_STAGED_PRESENT names it, else no image answers.
      `case " $* " in *"image inspect --format {{.Id}} sha256:"*) if [ "$last" = "\${FAKE_STAGED_PRESENT:-}" ]; then printf '%s\\n' "$last"; exit 0; fi; exit 1;; esac\n` +
      `case " $* " in *"image inspect --format {{.Id}} "*":rev-"*) if [ -n "\${FAKE_KEPT_ID:-}" ]; then printf '%s\\n' "\${FAKE_KEPT_ID}"; exit 0; fi;; esac\n` +
      `case " $* " in *"image inspect"*"org.opencontainers.image.revision"*":rev-"*) [ -n "\${FAKE_KEPT_LABEL:-}" ] || exit 1; printf '%s\\n' "\${FAKE_KEPT_LABEL}"; exit 0;; esac\n` +
      // The vessel's own image (FAKE_VESSEL_IMAGE) reads FAKE_VESSEL_REV_LABEL where a test names one; every other image the tag's label.
      `case " $* " in *"image inspect"*"org.opencontainers.image.revision"*) if [ -n "\${FAKE_VESSEL_REV_LABEL:-}" ] && [ "$last" = "\${FAKE_VESSEL_IMAGE:-}" ]; then printf '%s\\n' "\${FAKE_VESSEL_REV_LABEL}"; exit 0; fi;; esac\n` +
      `case " $* " in *"image inspect"*"org.opencontainers.image.revision"*) printf '%s\\n' "\${FAKE_IMAGE_REV_LABEL:-}"; exit 0;; esac\n` +
      `case " $* " in *"image inspect"*) printf '%s\\n' "\${FAKE_IMAGE_ID:-sha256:feedface}"; exit 0;; esac\n` +
      // A container's image: the pūlama's (FAKE_PULAMA_ID) or the vessel's.
      `case " $* " in *"inspect --format {{.Image}} "*) if [ -n "\${FAKE_PULAMA_ID:-}" ] && [ "$last" = "\${FAKE_PULAMA_ID}" ]; then printf '%s\\n' "\${FAKE_PULAMA_IMAGE:-}"; exit "\${FAKE_PULAMA_INSPECT_RC:-0}"; fi; [ "\${FAKE_VESSEL_INSPECT_RC:-0}" = 0 ] || exit "\${FAKE_VESSEL_INSPECT_RC}"; printf '%s\\n' "\${FAKE_VESSEL_IMAGE:-}"; exit 0;; esac\n` +
      // A keep seat reads its route on a pty alone: the fake answers the pūlama's refusal unless the exec forces one, and
      // under one writes as a pty does, the prompt with no newline, then CRLF lines.
      `case " $* " in *" pulama node -e "*) code=''; take=''; for a in "$@"; do if [ -n "$take" ]; then code=$a; take=''; elif [ "$a" = -e ]; then take=1; fi; done; exec node -e "$code";; esac\n` +
      // THE PŪLAMA'S STATUS (lit, the admitted set): lit and admitting nothing unless a test scripts another answer; a light
      // marks the run, and a status after it answers FAKE_PULAMA_STATUS_AFTER where a test names one.
      `case " $* " in *"pulama-main.js light"*) : > "$CALL_LOG.lit"; exit "\${FAKE_EXEC_RC:-0}";; esac\n` +
      // THE HOʻĀLA LEI at the keeper: the stringing (attached), the unstring, and the waking a test scripts (FAKE_HOALA_ANSWER); a
      // waking that answers `woke` marks the run lit, as a light does, so a status after it answers FAKE_PULAMA_STATUS_AFTER.
      `case " $* " in *"pulama-main.js hoala-string"*) case " $* " in *" exec --no-TTY=false pulama "*) ;; *) printf '%s\\n' '[pulama] a hoʻāla lei reads its route from a real terminal alone'; exit 1;; esac; printf '%s\\n' "\${FAKE_HOALA_STRUNG:-{\\"op\\":\\"hoala-string\\",\\"reading\\":\\"strung\\",\\"returns\\":3}}"; exit "\${FAKE_HOALA_STRING_RC:-0}";; esac\n` +
      `case " $* " in *"pulama-main.js hoala-unstring"*) printf '%s\\n' '{"op":"hoala-unstring","reading":"unstrung"}'; exit 0;; esac\n` +
      // THE LEI'S ADMIT (a lit keeper spends a return to admit the reported image): a test scripts its answer; `admitted` marks the run.
      `case " $* " in *"pulama-main.js hoala-admit"*) printf '%s\\n' "\${FAKE_HOALA_ADMIT:-{\\"op\\":\\"hoala-admit\\",\\"reading\\":\\"hoala-lei-absent\\"}}"; case "\${FAKE_HOALA_ADMIT:-}" in *'"admitted"'*) : > "$CALL_LOG.admitted"; exit 0;; esac; exit 1;; esac\n` +
      // A KEEPER STEPPED BACK TO ITS PRIOR IMAGE marks the run; FAKE_HOALA_FAILS_UNTIL_RECREATE names the reading the new code's waking
      // refuses by until then (the new keeper code failing its own check), after which FAKE_HOALA_ANSWER answers.
      `case " $* " in *" up -d --force-recreate pulama "*) : > "$CALL_LOG.recreated"; [ -z "\${LARES_IMAGE:-}" ] || printf 'LARES_IMAGE=%s\\n' "\${LARES_IMAGE}" >> "$CALL_LOG"; exit 0;; esac\n` +
      `case " $* " in *"pulama-main.js hoala "*) if [ -n "\${FAKE_HOALA_FAILS_UNTIL_RECREATE:-}" ] && [ ! -e "$CALL_LOG.recreated" ]; then printf '{"op":"hoala","reading":"%s"}\\n' "\${FAKE_HOALA_FAILS_UNTIL_RECREATE}"; exit 1; fi;; esac\n` +
      `case " $* " in *"pulama-main.js hoala"*) printf '%s\\n' "\${FAKE_HOALA_ANSWER:-{\\"op\\":\\"hoala\\",\\"reading\\":\\"hoala-lei-absent\\"}}"; case "\${FAKE_HOALA_ANSWER:-}" in *'"woke"'*) : > "$CALL_LOG.lit"; exit 0;; esac; exit 1;; esac\n` +
      // THE VESSEL'S DIAL (a bare `lares wear`, the keeper's dial): it opens where a test lets it (FAKE_UNLOCK_NEEDS_LIT: only once the
      // keeper lit in this run), and a dial that landed marks the run, so a custody read after it answers FAKE_CUSTODY_AFTER where a test names one.
      `case " $* " in *" node "*" wear ") if [ -n "\${FAKE_UNLOCK_NEEDS_LIT:-}" ] && [ ! -e "$CALL_LOG.lit" ]; then exit 1; fi; rc="\${FAKE_UNLOCK_RC:-\${FAKE_EXEC_RC:-0}}"; [ "$rc" = 0 ] && : > "$CALL_LOG.unlocked"; exit "$rc";; esac\n` +
      `case " $* " in *"pulama-main.js keeper-offer"*) printf '%s\\n' '{"op":"keeper-offer","reading":"offered","to":"${"ab".repeat(32)}"}'; exit 0;; esac\n` +
      `case " $* " in *"pulama-main.js keeper-vest"*) printf '%s\\n' "\${FAKE_VEST_ANSWER:-}"; exit "\${FAKE_VEST_RC:-0}";; esac\n` +
      `case " $* " in *"pulama-main.js keeper-receive"*) printf '%s\\n' "\${FAKE_RECEIVE_ANSWER:-{\\"reading\\":\\"landed\\"}}"; exit "\${FAKE_RECEIVE_RC:-0}";; esac\n` +
      // A HAND'S ADMIT marks the run, and a status after it answers FAKE_PULAMA_STATUS_ADMITTED where a test names one.
      `case " $* " in *"pulama-main.js admit"*) : > "$CALL_LOG.admitted"; exit "\${FAKE_EXEC_RC:-0}";; esac\n` +
      `case " $* " in *"pulama-main.js status"*) if [ -e "$CALL_LOG.admitted" ] && [ -n "\${FAKE_PULAMA_STATUS_ADMITTED:-}" ]; then printf '%s\\n' "\${FAKE_PULAMA_STATUS_ADMITTED}"; exit 0; fi;; esac\n` +
      // A LIT KEEPER that admitted the image the tag holds, by default: every house stands under its pūlama.
      `case " $* " in *"pulama-main.js status"*) lit="{\\"op\\":\\"status\\",\\"lit\\":true,\\"admitted\\":[\\"\${FAKE_IMAGE_ID:-sha256:feedface}\\"]}"; if [ -e "$CALL_LOG.lit" ] && [ -n "\${FAKE_PULAMA_STATUS_AFTER:-}" ]; then printf '%s\\n' "\${FAKE_PULAMA_STATUS_AFTER}"; else printf '%s\\n' "\${FAKE_PULAMA_STATUS-$lit}"; fi; exit 0;; esac\n` +
      // THE KUKULU LEI on a branch, as the standing vessel's `lei show json=true` answers it (the kūkulu reading reads it).
      `case " $* " in *" lei show rite=kukulu "*) printf '%s\\n' "\${FAKE_LEI_SHOW:-}"; exit 0;; esac\n` +
      `case " $* " in *" nexus publish plugins "*" terms=true "*) printf '%s\\n' "\${FAKE_PUBLISH_TERMS:-}"; exit "\${FAKE_TERMS_RC:-0}";; esac\n` +
      `case " $* " in *"pulama-main.js publish "*) case " $* " in *" exec --no-TTY=false pulama "*) ;; *) printf '%s\\n' '[pulama] an offering reads its route from a real terminal alone'; exit 1;; esac; printf '%s\\r\\n' 'pūlama route, to sign the plugin offering: '; [ -z "\${FAKE_PUBLISH_ANSWER:-}" ] || printf '%s\\n' "\${FAKE_PUBLISH_ANSWER}" | node -e 'let s="";process.stdin.on("data",(d)=>s+=d).on("end",()=>process.stdout.write(JSON.stringify(JSON.parse(s),null,2).split("\\n").join("\\r\\n")+"\\r\\n"))'; exit "\${FAKE_PUBLISH_RC:-0}";; esac\n` +
      // A KAHUA HAND ACT's terms (read on a pty: the preview's digest types back there) and the pūlama's `sign` (attached).
      `case " $* " in *" kahua "*" terms=true "*) case " $* " in *" exec --no-TTY=false "*) ;; *) printf '%s\\n' '[lares kahua] the digest reads on a terminal alone'; exit 1;; esac; printf '%s\\r\\n' 'lift preview — T'; printf '%s\\r\\n' "\${FAKE_KAHUA_TERMS:-}"; exit "\${FAKE_TERMS_RC:-0}";; esac\n` +
      `case " $* " in *"pulama-main.js sign "*) case " $* " in *" exec --no-TTY=false pulama "*) ;; *) printf '%s\\n' '[pulama] a signing reads its route from a real terminal alone'; exit 1;; esac; printf '%s\\r\\n' 'pūlama route, to sign a kahua lift: '; [ -z "\${FAKE_SIGN_ANSWER:-}" ] || printf '%s\\n' "\${FAKE_SIGN_ANSWER}"; exit "\${FAKE_SIGN_RC:-0}";; esac\n` +
      `case " $* " in *" lei terms "*) printf '%s\\n' "\${FAKE_LEI_TERMS:-}"; exit "\${FAKE_TERMS_RC:-0}";; esac\n` +
      `case " $* " in *" rite receipts "*) printf '%s\\n' "\${FAKE_RECEIPTS:-}"; exit "\${FAKE_RECEIPTS_RC:-0}";; esac\n` +
      `case " $* " in *"pulama-main.js lei "*) case " $* " in *" exec --no-TTY=false pulama "*) ;; *) printf '%s\\n' '[pulama] a lei reads its route from a real terminal alone'; exit 1;; esac; printf '%s\\r\\n' 'pūlama route, to kui a push lei: '; [ -z "\${FAKE_LEI_ANSWER:-}" ] || printf '%s\\n' "\${FAKE_LEI_ANSWER}" | node -e 'let s="";process.stdin.on("data",(d)=>s+=d).on("end",()=>process.stdout.write(JSON.stringify(JSON.parse(s),null,2).split("\\n").join("\\r\\n")+"\\r\\n"))'; exit "\${FAKE_LEI_RC:-0}";; esac\n` +
      `case " $* " in *" vessel floor seed "*) [ -z "\${FAKE_SEED_FRAME:-}" ] || printf '%s\\n' "\${FAKE_SEED_FRAME}"; printf '%s\\n' 'rebuild chatter' >&2; exit "\${FAKE_SEED_RC:-0}";; esac\n` +
      `case " $* " in *" observe=true json=true "*) printf '%s\\n' "\${FAKE_OBSERVE_OUTPUT:-}"; exit "\${FAKE_OBSERVE_RC:-0}";; esac\n` +
      `case " $* " in *" intent show "*) printf '%s\\n' "\${FAKE_INTENT_SHOW:-}"; exit 0;; esac\n` +
      `case " $* " in *" vessel census json=true "*) printf '%s\\n' "\${FAKE_CENSUS_JSON:-}"; exit 0;; esac\n` +
      // THE SHORE FLUSH a down runs over a failed carrier marks the run; a census after it answers FAKE_CENSUS_AFTER_FLUSH.
      `case " $* " in *" shore flush "*) : > "$CALL_LOG.flushed"; [ -z "\${FAKE_SHORE_FLUSH:-}" ] || printf '%s\\n' "\${FAKE_SHORE_FLUSH}"; exit "\${FAKE_SHORE_FLUSH_RC:-0}";; esac\n` +
      `case " $* " in *" vessel census "*) if [ -e "$CALL_LOG.flushed" ] && [ -n "\${FAKE_CENSUS_AFTER_FLUSH:-}" ]; then printf '%s\\n' "\${FAKE_CENSUS_AFTER_FLUSH}"; exit "\${FAKE_CENSUS_AFTER_FLUSH_RC:-0}"; fi;; esac\n` +
      // After a stop (a down marks the run), the census answers FAKE_CENSUS_AFTER where a test names one: the new vessel's census.
      `case " $* " in *" vessel census "*) if [ -e "$CALL_LOG.restarted" ] && [ -n "\${FAKE_CENSUS_AFTER_RESTART:-}" ]; then printf '%s\\n' "\${FAKE_CENSUS_AFTER_RESTART}"; exit 0; fi;; esac\n` +
      `case " $* " in *" vessel census "*) if [ -e "$CALL_LOG.down" ] && [ -n "\${FAKE_CENSUS_AFTER:-}" ]; then printf '%s\\n' "\${FAKE_CENSUS_AFTER}"; exit "\${FAKE_CENSUS_AFTER_RC:-0}"; fi; [ -z "\${FAKE_CENSUS_OUTPUT:-}" ] || printf '%s\\n' "\${FAKE_CENSUS_OUTPUT}"; [ -z "\${FAKE_CENSUS_ERR:-}" ] || printf '%s\\n' "\${FAKE_CENSUS_ERR}" >&2; exit "\${FAKE_CENSUS_RC:-0}";; esac\n` +
      `case " $* " in *" vault status json=true "*) if [ -e "$CALL_LOG.unlocked" ] && [ -n "\${FAKE_CUSTODY_AFTER:-}" ]; then printf '%s\\n' "\${FAKE_CUSTODY_AFTER}"; else printf '%s\\n' "\${FAKE_CUSTODY_OUTPUT:-}"; fi; exit 0;; esac\n` +
      `case " $* " in *" ps -q lares "*) printf '%s' "\${FAKE_STOOD_ID:-\${FAKE_RUNNING_ID:-}}"; exit 0;; esac\n` +
      `case " $* " in *"inspect --format"*) printf '%s\\n' "\${FAKE_IMAGE_REV:-}"; exit 0;; esac\n` +
      // A build lists its context (the folder the override names), so a test reads what rode into the image.
      `case " $* " in *" build "*) printf 'GIT_REV=%s\\n' "\${GIT_REV:-}" >> "$CALL_LOG"; for a in "$@"; do if [ -f "$a" ] && grep -q 'context:' "$a"; then ctx=$(sed -n "s/^ *context: '\\\\(.*\\\\)'$/\\\\1/p" "$a" | head -n 1); (cd "$ctx" && find . -type f | LC_ALL=C sort | sed 's/^/CTX /') >> "$CALL_LOG"; for f in "$ctx"/tools/lares-container.*; do [ ! -f "$f" ] || grep -c 'edited' "$f" | sed 's/^/EDITED /' >> "$CALL_LOG"; done; fi; done; exit "\${FAKE_BUILD_RC:-0}";; esac\n` +
      // THE VESSEL'S LOG before a down removes it: stdout and stderr both, as the engine writes them.
      `case " $* " in *" logs --tail "*) printf '%s\\n' "\${FAKE_VESSEL_LOG:-}"; printf '%s\\n' "\${FAKE_VESSEL_LOG_ERR:-}" >&2; exit "\${FAKE_LOGS_RC:-0}";; esac\n` +
      // THE VESSEL'S LIVE LOG (its tmpfs /lar/run/vessel-live.log): one JSON line per event change, as the sink writes them.
      `case " $* " in *" exec "*"/lar/run/vessel-live.log"*) [ -z "\${FAKE_VESSEL_LIVE:-}" ] || printf '%s\\n' "\${FAKE_VESSEL_LIVE}"; exit "\${FAKE_LIVE_RC:-0}";; esac\n` +
      `case " $* " in *" up -d --wait lares "*) [ "\${FAKE_UP_RC:-0}" = 0 ] || printf '%s\\n' 'compose readiness failed' >&2; exit "\${FAKE_UP_RC:-0}";; esac\n` +
      (refuseInput ? `case " $* " in *" put "*|*" hum "*) printf "lares put: usage refusal\\n" >&2; exit 2;; esac\n` : "") +
      `case " $* " in *" put "*" file=- "*|*" spirit "*" file=- "*) cat > "$CALL_LOG.stdin";; esac\n` +
      // A WEAR the vessel answers as a test scripts (its prose and its exit); unscripted, it answers as any exec does.
      `case " $* " in *" wear "*) if [ -n "\${FAKE_WEAR_OUT:-}" ]; then printf '%s\\n' "\${FAKE_WEAR_OUT}" >&2; exit "\${FAKE_WEAR_RC:-0}"; fi;; esac\n` +
      // THE VERB'S OWN PROCESS REPORTS THE STANDING, asked by nothing (`standing-report.ts`): a tagged exec (`-e LARES_EXEC_TAG`) whose
      // verb succeeded writes one line to the house's config bind, config/standing-report.<tag>, as the image's CLI does; the exit
      // stays the verb's own. The line reads FAKE_STANDING_REPORT where a test scripts it, else the verdict the vessel's standing
      // reads (FAKE_OBSERVE_OUTPUT: attach, restand <reason>, unread where none reads or the reading fails). FAKE_OLD_IMAGE plays an
      // image older than the report: it writes none. Each report written logs `REPORT <line>`.
      `case " $* " in *" exec -e LARES_EXEC_TAG "*) rc="\${FAKE_EXEC_RC:-0}"; if [ "$rc" = 0 ] && [ -z "\${FAKE_OLD_IMAGE:-}" ] && [ -n "\${LARES_EXEC_TAG:-}" ]; then ` +
      `house="\${LARES_HOUSE:-}"; if [ -z "$house" ]; then ef=''; prev=''; for a in "$@"; do [ "$prev" = --env-file ] && ef=$a; prev=$a; done; [ -f "$ef" ] && house=$(sed -n 's/^[[:space:]]*LARES_HOUSE=//p' "$ef" | tail -n 1); fi; ` +
      `if [ -n "\${FAKE_STANDING_REPORT:-}" ]; then line=$FAKE_STANDING_REPORT; elif [ "\${FAKE_OBSERVE_RC:-0}" != 0 ]; then line=unread; else case "\${FAKE_OBSERVE_OUTPUT:-}" in ` +
      `*'"standing":{"act":"restand"'*) line="restand $(printf '%s' "$FAKE_OBSERVE_OUTPUT" | sed -n 's/.*"reason":"\\([^"]*\\)".*/\\1/p')";; *'"standing":{"act":"attach"'*) line=attach;; *) line=unread;; esac; fi; ` +
      `if [ -n "$house" ]; then mkdir -p "$house/config" && printf '%s\\n' "$line" > "$house/config/standing-report.$LARES_EXEC_TAG" && printf 'REPORT %s\\n' "$line" >> "$CALL_LOG"; fi; fi; exit "$rc";; esac\n` +
      `case " $* " in *" exec "*) exit "\${FAKE_EXEC_RC:-0}";; esac\n`);
    await chmod(join(dir, "docker"), 0o755);
    // `FAKE_PROCS` stubs the host's process reads (`rite down`): the running raise and the porch keeper. Every other script runs on node.
    if (env.FAKE_PROCS) {
      await writeFile(join(dir, "node"), `#!/bin/sh\ncase "$1" in\n` +
        `*/rite-running.mjs) [ -z "\${FAKE_RAISE:-}" ] || printf '%s\\n' "$FAKE_RAISE"; [ -z "\${FAKE_RAISE_LATE:-}" ] || [ ! -e "$CALL_LOG.porch" ] || printf '%s\\n' "$FAKE_RAISE_LATE"; exit 0;;\n` +
        `*/porch-keeper.mjs) case "$2" in standing) [ -e "$CALL_LOG.porch" ] || printf '%s' "\${FAKE_PORCH_PID:-}";; stop) printf 'PORCH stop\\n' >> "$CALL_LOG"; : > "$CALL_LOG.porch";; esac; exit 0;;\n` +
        `esac\nexec '${process.execPath}' "$@"\n`);
      await chmod(join(dir, "node"), 0o755);
    }
    // The host's own build answers through pnpm: the fake names each call and fails where a test asks it to.
    await writeFile(join(dir, "pnpm"), `#!/bin/sh\nprintf 'PNPM %s\\n' "$*" >> "$CALL_LOG"\nexit "\${FAKE_PNPM_RC:-0}"\n`);
    await chmod(join(dir, "pnpm"), 0o755);
    // THE CI READ (the keeper lei's spend): gh answers the `--jq` line a test scripts, `<run id>:<status>:<conclusion>`.
    await writeFile(join(dir, "gh"), `#!/bin/sh\n[ -z "\${FAKE_NO_GH:-}" ] || exit 127\nprintf 'GH %s\\n' "$*" >> "$CALL_LOG"\nprintf '%s\\n' "\${FAKE_GH_RUN:-}"\nexit "\${FAKE_GH_RC:-0}"\n`);
    await chmod(join(dir, "gh"), 0o755);
    const compose = join(dir, "docker-compose.surface.yml");
    await writeFile(compose, "services: {}\n");
    const house = join(dir, "house");
    // `wornFace` plants the face the shim last saw worn (`config/last-worn-face`), as a prior `wear N` left it.
    if (wornFace !== undefined) { await mkdir(join(house, "config"), { recursive: true }); await writeFile(join(house, "config", "last-worn-face"), `${wornFace}\n`); }
    // `houseFiles` plants files under the house root by relative path (a pūlama's state entries, a pending rebuild).
    // A key or text naming `@HEAD@` / `@TREE@` waits for the scratch checkout (planted below, once its revision reads).
    const afterCheckout = (rel, text) => rel.includes("@HEAD@") || rel.includes("@TREE@") || text.includes("@HEAD@") || text.includes("@TREE@");
    // A FOUNDED HOUSE by default: the floor index names faces h0..h2 founded, so `persona new N` names a face the keeper already
    // founded and routes to the vessel (a test that plants its own index overrides this one).
    await mkdir(join(house, "hearth", "identity"), { recursive: true });
    await writeFile(join(house, "hearth", "identity", "face-index.json"), JSON.stringify({ faces: [{ custodyId: "f0" }, { custodyId: "f1" }, { custodyId: "f2" }] }) + "\n");
    // `unfounded` clears the default identity: a hearth that holds nothing founded (only what houseFiles plants stays).
    if (unfounded) await rm(join(house, "hearth", "identity"), { recursive: true, force: true });
    for (const [rel, text] of Object.entries(houseFiles)) { if (afterCheckout(rel, text)) continue; await mkdir(join(house, rel, ".."), { recursive: true }); await writeFile(join(house, rel), text); }
    const fill = (v) => typeof v === "string" ? v.replaceAll("@HOUSE@", house) : v;
    const home = env.HOME ? fill(env.HOME) : join(dir, "home");
    await mkdir(join(home, ".lares"), { recursive: true });
    if (envFile) await writeFile(join(envAt === "clone" ? dir : join(home, ".lares"), "lares-surface.env"), fill(envFile));
    // `checkout` copies the shim into a scratch repo: "clean" (committed), "dirty" (a tracked change uncommitted) or
    // "none" (no git above it), so the revision the shim reads comes from that repo, never from this checkout.
    let script = shim;
    const gitEnv = {};
    if (checkout) {
      const repo = join(dir, "repo");
      await mkdir(join(repo, "tools"), { recursive: true });
      script = join(repo, "tools", shim === SH ? "lares-container.sh" : "lares-container.ps1");
      await writeFile(script, await readFile(shim, "utf8"));
      {
        const shards = join(repo, "tools", "lares-container.d");
        await mkdir(shards, { recursive: true });
        for (const file of await readdir(join(ROOT, "tools", "lares-container.d")))
          await writeFile(join(shards, file), await readFile(join(ROOT, "tools", "lares-container.d", file)));
      }
      // The closure reader rides beside the shim, as it does in the checkout.
      await writeFile(join(repo, "tools", "pulama-closure.mjs"), await readFile(join(ROOT, "tools", "pulama-closure.mjs"), "utf8"));
      // THE FLOOR's reader rides beside the shim too (mandate/floor-gate-1): an image build reads whether a `lares floor run`
      // ancestor already holds its place (tools/floor-held.mjs) before it asks the floor, as it does in the checkout.
      for (const tool of ["floor-held.mjs", "raise-plan.mjs", "forge-bodies.mjs", "pulama-lei-read.mjs"]) {
        await writeFile(join(repo, "tools", tool), await readFile(join(ROOT, "tools", tool), "utf8"));
      }
      // The shard lander stands in as a refusal: the shim names it, and no test writes a forge.
      await writeFile(join(repo, "tools", "forge-shards.mjs"), "process.exit(1);\n");
      // "pulama": a clean checkout that carries a pūlama entry, so a build reads its code closure.
      if (checkout === "pulama") await plantPulamaTree(repo);
      // "forge": a clean checkout that carries a Dockerfile.forge and its one context input, so a build reads the forge's closure.
      if (checkout === "forge") { await writeFile(join(repo, "Dockerfile.forge"), FORGE_DOCKERFILE); await writeFile(join(repo, "forge-input.txt"), "forge input\n"); }
      gitEnv.GIT_CEILING_DIRECTORIES = dir;
      if (checkout !== "none") {
        const git = (...a) => spawnSync("git", ["-C", repo, "-c", "user.name=t", "-c", "user.email=t@t", ...a], { encoding: "utf8" });
        git("init", "-q"); git("add", "."); git("commit", "-qm", "seed");
        // `origin`: the revision reads as fetched from origin/develop (the keeper lei's reach).
        if (origin) git("update-ref", "refs/remotes/origin/develop", "HEAD");
        // `sync`: what the rite's fast-forward reads (`syncPlan`'s input): a detached head, or a branch following `up` with commits
        // behind it (outside the closure) and ahead of it, and a tracked edit uncommitted.
        if (sync?.branch === "HEAD") git("checkout", "-q", "--detach");
        else if (sync?.upstream) {
          git("branch", "up"); git("branch", "-q", "--set-upstream-to=up");
          for (let n = 0; n < sync.behind; n++) { git("checkout", "-q", "up"); await writeFile(join(repo, `upstream-${n}.txt`), `${n}\n`); git("add", "."); git("commit", "-qm", `up ${n}`); git("checkout", "-q", "-"); }
          for (let n = 0; n < sync.ahead; n++) { await writeFile(join(repo, `local-${n}.txt`), `${n}\n`); git("add", "."); git("commit", "-qm", `local ${n}`); }
          if (sync.dirty) await writeFile(join(repo, "tools", "pulama-closure.mjs"), (await readFile(join(repo, "tools", "pulama-closure.mjs"), "utf8")) + "\n// edited\n");
        }
        // "dirty": a tracked edit uncommitted and an untracked file beside it, neither of which may ride a build.
        if (checkout === "dirty") { await writeFile(script, (await readFile(script, "utf8")) + "\n# edited\n"); await writeFile(join(repo, "stray-untracked.txt"), "never built\n"); }
        // "submodule": a submodule pinned at one commit, whose own checkout has since moved past the pin.
        if (checkout === "submodule") {
          const sub = join(dir, "subsrc");
          await mkdir(sub, { recursive: true });
          const sgit = (cwd, ...a) => spawnSync("git", ["-C", cwd, "-c", "user.name=t", "-c", "user.email=t@t", "-c", "protocol.file.allow=always", ...a], { encoding: "utf8" });
          sgit(sub, "init", "-q"); await writeFile(join(sub, "pinned.txt"), "pinned\n"); sgit(sub, "add", "."); sgit(sub, "commit", "-qm", "pin");
          sgit(repo, "submodule", "add", "-q", sub, "vendor/sub"); sgit(repo, "commit", "-qm", "sub");
          await writeFile(join(repo, "vendor/sub/moved.txt"), "past the pin\n"); sgit(join(repo, "vendor/sub"), "add", "."); sgit(join(repo, "vendor/sub"), "commit", "-qm", "moved");
        }
      }
    }
    // `@HOUSE@` in an argument names the run's scratch house too.
    if (hostInput !== undefined) await writeFile(join(dir, hostName), hostInput);
    if (hostSibling !== undefined) await writeFile(join(dir, hostName === "-x:y" ? "-x" : "a"), hostSibling);
    if (fifo) spawnSync("mkfifo", [join(dir, hostName)]);
    const args = argv.map((a) => fill(a).replaceAll("@HOST_FILE@", join(dir, hostName)));
    const direct = shim === SH ? ["sh", [script, ...args]] : ["pwsh", ["-NoProfile", "-File", script, ...args]];
    // `viaHarnessShell`: a shell carrying the harness mark launches the shim with the mark stripped (`env -u CLAUDECODE`), and
    // `; true` keeps that shell its parent, so only the chain, never the shim's own environment, carries the harness.
    const cmd0 = viaHarnessShell ? ["sh", ["-c", 'env -u CLAUDECODE "$0" "$@"; true', direct[0], ...direct[1]]] : direct;
    // A standing vessel answers a steady verdict unless a test scripts another answer.
    const steady = '{"data":{"standing":{"act":"attach","reason":"steady"}}}';
    // THE HOST'S LARES DOOR (a test names its own LARES_HOST_CLI where it scripts one): this recorder logs each line and keeps
    // each put's words (`file=-` on stdin) under its title, answering FAKE_PUT_RC (6, queued: the house stands dark) for a put.
    const hostCli = join(dir, "hostcli");
    await writeFile(hostCli, `#!/bin/sh\nprintf 'HOSTCLI %s\\n' "$*" >> "$CALL_LOG"\n` + PUT_RECORDER + `exit 0\n`);
    await chmod(hostCli, 0o755);
    const base = { PATH: `${dir}:${process.env.PATH}`, CALL_LOG: log, HOME: home, LARES_COMPOSE_FILE: compose, FAKE_OBSERVE_OUTPUT: steady, LARES_HOST_CLI: hostCli, ...gitEnv };
    // `@HEAD@` (and `@HEAD12@`, its first twelve) in an env value names the scratch checkout's own HEAD.
    const head = checkout && checkout !== "none" ? spawnSync("git", ["-C", join(dir, "repo"), "rev-parse", "HEAD"], { encoding: "utf8" }).stdout.trim() : "";
    const tree = head ? spawnSync("git", ["-C", join(dir, "repo"), "rev-parse", "HEAD^{tree}"], { encoding: "utf8" }).stdout.trim() : "";
    for (const [rel, text] of Object.entries(houseFiles)) {
      if (!afterCheckout(rel, text)) continue;
      const at = (t) => t.replaceAll("@HEAD@", head).replaceAll("@TREE@", tree);
      await mkdir(join(house, at(rel), ".."), { recursive: true }); await writeFile(join(house, at(rel)), at(text));
    }
    const filled = Object.fromEntries(Object.entries(env).map(([k, v]) => [k, typeof v === "string" ? fill(v).replaceAll("@HEAD12@", head.slice(0, 12)).replaceAll("@HEAD@", head) : v]));
    // A run that is no seat case reads as a hand where a harness stands above the suite: the shim runs as pid 1 of a fresh pid
    // namespace, so its own host chain reaches pid 0 with no harness in it (the seat gate of the restand verbs reads that chain).
    const asHand = SUITE_SEAT && HAVE_UNSHARE && !rawSeat && !viaHarnessShell && filled.CLAUDECODE === undefined;
    const cmd = asHand ? ["unshare", ["-U", "--map-current-user", "-p", "-f", "--mount-proc", cmd0[0], ...cmd0[1]]] : cmd0;
    // `tty` names the bytes typed on a pseudo-terminal (`script`), which then carries stdout and stderr as one stream.
    const shellMark = viaHarnessShell ? { CLAUDECODE: "1" } : {};
    const r = tty === undefined
      ? spawnSync(cmd[0], cmd[1], { cwd: hostCwd ? dir : undefined, env: { ...base, ...filled, ...shellMark, PATH: `${dir}:${filled.PATH ?? process.env.PATH}` }, encoding: "utf8", timeout: 30000, input, stdio: [input === undefined ? "ignore" : "pipe", "pipe", "pipe"] })
      : spawnSync("script", ["-qec", [cmd[0], ...cmd[1]].map((a) => `'${a}'`).join(" "), "/dev/null"], { env: { ...base, ...filled, PATH: `${dir}:${filled.PATH ?? process.env.PATH}` }, encoding: "utf8", input: tty });
    let calls = ""; try { calls = await readFile(log, "utf8"); } catch {}
    let received = null; try { received = await readFile(`${log}.stdin`); } catch {}
    if (SUITE_SEAT && !rawSeat && filled.CLAUDECODE === undefined && !viaHarnessShell) calls = calls.replaceAll(" -e CLAUDECODE", "");
    let worn = null; try { worn = (await readFile(join(house, "config", "last-worn-face"), "utf8")).trim(); } catch {}
    const made = {};
    for (const c of ["hearth", "sensoriums", "faces", "realms", "config", "forge", "pulama/socket"]) { try { await readdir(join(house, c)); made[c] = true; } catch { made[c] = false; } }
    let cacheLeft = null; try { cacheLeft = await readdir(join(house, "cache")); } catch {}
    // WHAT THE SHIM RESTED THROUGH THE OUTBOX: each put's words by title, the last put of a title standing.
    const puts = {}; try { for (const block of (await readFile(`${log}.puts`, "utf8")).split(/^== /m).filter(Boolean)) { const at = block.indexOf("\n"); puts[block.slice(0, at)] = block.slice(at + 1); } } catch {}
    const vesselLog = puts["$:/status/lares/vessel-last"] ?? null;
    const read = {}; for (const rel of readFiles) { try { read[rel] = await readFile(join(house, rel), "utf8"); read[`${rel}:mode`] = (await stat(join(house, rel))).mode & 0o777; } catch {} }
    let keepOwed = false; try { await stat(join(house, "run", "keep-owed")); keepOwed = true; } catch {}
    // A standing report outlives no call: the shim reads and removes the one its route asked about, and drops every other.
    let reportsLeft = []; try { reportsLeft = (await readdir(join(house, "config"))).filter((f) => f.startsWith("standing-report.")); } catch {}
    return { ...r, read, calls, received, dir, made, worn, cacheLeft, vesselLog, puts, keepOwed, reportsLeft, house };
  } finally { await rm(dir, { recursive: true, force: true }); }
}

// ATTACHED: under a real pseudo-terminal the shim must NOT add -T, or the founding loses its human-route prompt.
// (Reading `-t 1` inside the `$(tty_flag)` substitution once always read false: stdout there is a pipe.)
const haveScript = spawnSync("script", ["--version"]).status === 0;

for (const [name, shim, skip] of [["sh", SH, false], ["ps1", PS1, !havePwsh]]) {
  test(`${name}: RED a reader's up answers what stands and starts nothing`, { skip }, async () => {
    for (const [running, stands] of [["vessel", /the vessel stands running/], [undefined, /no vessel stands running/]]) {
      for (const argv of [["up"], ["up", "forge"]]) {
        const r = await run(shim, argv, { env: { LARES_HOUSE: "@HOUSE@", LARES_WORKSPACE: "/w", LARES_WORK: "read", ...(running ? { FAKE_RUNNING_ID: running } : {}) } });
        assert.equal(r.status, 0, r.stderr);
        assert.match(r.stdout, /this stream reads only, so it starts nothing/);
        assert.match(r.stdout, stands);
        assert.doesNotMatch(r.calls, / (up -d|down|stop|start|restart|build|exec|run)( |$)/m, r.calls);
      }
    }
  });
}
for (const [name, shim, skip] of [["sh", SH, false], ["ps1", PS1, !havePwsh]]) {
  test(`${name}: a record call refuses by name before docker: it rides the house door from the host CLI`, { skip }, async () => {
    const standing = { LARES_HOUSE: "@HOUSE@", LARES_WORKSPACE: "/w", FAKE_RUNNING_ID: "vessel" };
    for (const wire of [["put", "title=T", "file=@HOST_FILE@"], ["get", "title=T"], ["msg", "note=x"], ["watch", "filter=[[x]]"], ["delete", "title=T"], ["rename", "title=T", "to=U"], ["-"]]) {
      const r = await run(shim, wire, { env: standing, hostInput: "x" });
      assert.equal(r.status, 2, wire.join(" "));
      assert.match(r.stderr, /names a record call, which rides the house door from the host CLI/);
      assert.doesNotMatch(r.calls, / node \S+ /, wire.join(" "));
    }
  });
}
for (const [name, shim, skip] of [["sh", SH, false], ["ps1", PS1, !havePwsh]]) {
  test(`${name}: a spirit verb streams a named host file whole as stdin, and a read verb streams none`, { skip }, async () => {
    const env = { LARES_HOUSE: "@HOUSE@", LARES_WORKSPACE: "/w", FAKE_RUNNING_ID: "vessel" };
    const bytes = Buffer.from("!! Open\n\n* a loop\n", "utf8");
    // hum carries words twice: a stream's return, and a compaction's carry (`end=compaction`).
    for (const wire of [["spirit", "ah", "lares-alpha", "slot=#/open"], ["spirit", "hum", "lares-alpha", "end=compaction"], ["spirit", "hum", "om-wright"]]) {
      const r = await run(shim, [...wire, "file=@HOST_FILE@"], { env, hostInput: bytes });
      assert.equal(r.status, 0, `${wire.join(" ")}: ${r.stderr}`);
      assert.deepEqual(r.received, bytes, wire.join(" "));
      assert.match(r.calls, /file=-/);
    }
    const absent = await run(shim, ["spirit", "ah", "lares-alpha", "slot=#/open", "file=@HOST_FILE@"], { env });
    assert.notEqual(absent.status, 0);
    const read = await run(shim, ["spirit", "hum", "lares-alpha", "fold=#/open"], { env });
    assert.equal(read.received, null);
  });
}
test("sh: RED reset under an AI seat refuses hand-act-only by name before the terminal and the typed word, and the hearth keeps every entry", { skip: !haveScript }, async () => {
  const dir = await mkdtemp(join(tmpdir(), "lares-reset-seat-"));
  try {
    const house = join(dir, "house"), workspace = join(dir, "workspace"), hearth = join(house, "hearth");
    await Promise.all([hearth, workspace].map((path) => mkdir(path, { recursive: true })));
    await writeFile(join(hearth, "entry"), "keep");
    await writeFile(join(dir, "docker"), "#!/bin/sh\nexit 0\n");
    await chmod(join(dir, "docker"), 0o755);
    const env = { PATH: `${dir}:${process.env.PATH}`, HOME: dir, LARES_HOUSE: house, LARES_WORKSPACE: workspace };
    for (const mark of [{ CLAUDECODE: "1" }, { CODEX_SANDBOX: "seatbelt" }, { LARES_SUMMONED: "ferry-read" }]) {
      const r = spawnSync("script", ["-qec", `sh '${SH}' reset`, "/dev/null"], { env: { ...env, ...mark }, input: "re-found\n", encoding: "utf8" });
      assert.equal(r.status, 2, r.stdout);
      assert.match(r.stdout, /reset refused hand-act-only/);
      assert.match(r.stdout, /at their own terminal/);
      assert.doesNotMatch(r.stdout, /Type re-found/);
    }
    assert.deepEqual(await readdir(hearth), ["entry"]);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
// A reset under a harness refuses hand-act-only before its other refusals read, so the two cases below that walk those refusals
// and the clearing itself run where this suite's chain reads a person (CI, the operator's shell); the seat's own refusal runs
// everywhere, its mark carried in the shim's environment.
// THE RESTAND SPENDS THE LEI (course ai-restand-spends-lei): an AI seat's up, down, vessel stop, vessel stand and build refuse
// without a standing kukulu lei (a return left) on the checkout's branch, naming the cure; a hand passes untouched. The seat
// rides the mark in the shim's own environment; the hand control needs a suite chain that reads a person (CI, the operator).
{
  const MOUNT = { LARES_HOUSE: "@HOUSE@", LARES_WORKSPACE: "/w" };
  const AI = { CLAUDECODE: "1", ...MOUNT };
  const leiOf = (...faces) => JSON.stringify({ ok: true, data: { faces: faces.map((lei) => ({ lei })) } });
  const standingLei = { standing: true, returnsLeft: 2 };
  const verbs = [["up"], ["down"], ["vessel", "stop"], ["vessel", "stand"], ["build"]];
  const acted = (calls) => / up -d | down --remove-orphans| stop lares| build /.test(calls);
  for (const argv of verbs) {
    const label = argv.join(" ");
    test(`sh: RED ai-restand-spends-the-lei: ${label} refuses an AI seat with no standing kukulu lei, names the cure, and runs nothing`, async () => {
      // A lei that answered no reading names its read (a lei may stand there whole); an absent or spent one names the hand's string.
      const kui = /lares lei kui rite=kukulu branch=\S+ returns=<n> all=true/, reread = new RegExp(`read it with \`lares lei show rite=kukulu branch=\\S+\`, then run \`${label}\` again`);
      for (const [lei, why, cure] of [[undefined, /answered no reading, so nothing licenses it yet/, reread], [leiOf({ standing: false, refusal: "absent" }), /no standing kukulu lei on \S+ \(absent\)/, kui], [leiOf({ standing: true, returnsLeft: 0 }), /no return left/, kui]]) {
        const r = await run(SH, argv, { checkout: "clean", env: { ...AI, FAKE_RUNNING_ID: "cid", ...(lei ? { FAKE_LEI_SHOW: lei } : {}) }, rawSeat: true });
        assert.equal(r.status, 2, r.stderr);
        assert.match(r.stderr, new RegExp(`${label} refused to an AI seat`));
        assert.match(r.stderr, why);
        assert.match(r.stderr, cure);
        if (cure === reread) assert.doesNotMatch(r.stderr, kui, "a lei unread asks no string");
        assert.equal(acted(r.calls), false, r.calls);
      }
    });
    test(`sh: RED ai-restand-spends-the-lei: ${label} under an AI seat with no vessel standing names that the lei reads nowhere`, async () => {
      const r = await run(SH, argv, { checkout: "clean", env: { ...AI }, houseFiles: { "hearth/identity/face-index.json": "{}" }, rawSeat: true });
      assert.equal(r.status, 2, r.stderr);
      assert.match(r.stderr, new RegExp(`${label} refused to an AI seat`));
      assert.match(r.stderr, /the lei reads nowhere while no vessel stands and the pūlama's records at rest hold none; a hand runs/);
      assert.equal(acted(r.calls), false, r.calls);
    });
  }
  // AN UNFOUNDED HOUSE LICENSES A BUILD, AND ONLY A BUILD: no identity, no nexus, no custody and no keeper record means no house to re-stand;
  // any one of them reads as founded.
  test("sh: unfounded-house-licenses-ai-build: an AI seat builds where the hearth holds nothing founded, and every other verb still refuses", async () => {
    const built = await run(SH, ["build"], { checkout: "clean", env: { ...AI }, unfounded: true, rawSeat: true });
    assert.doesNotMatch(built.stderr, /refused to an AI seat/, built.stderr);
    assert.match(built.stderr, /the hearth holds no founded identity, custody or keeper record/);
    for (const argv of [["up"], ["down"], ["vessel", "stop"], ["vessel", "stand"]]) {
      const r = await run(SH, argv, { checkout: "clean", env: { ...AI }, unfounded: true, rawSeat: true });
      assert.equal(r.status, 2, r.stderr);
      assert.match(r.stderr, new RegExp(`${argv.join(" ")} refused to an AI seat`));
    }
  });
  for (const [what, files] of [["an identity", { "hearth/identity/face-index.json": "{}" }], ["a nexus", { "hearth/nexus/n.json": "{}" }], ["a vessel's custody", { "hearth/vessel/custody/k": "x" }], ["a keeper record", { "hearth/pulama/records/r": "x" }]]) {
    test(`sh: unfounded-house-licenses-ai-build: ${what} in the hearth reads as founded, so an AI build still asks its lei`, async () => {
      const r = await run(SH, ["build"], { checkout: "clean", env: { ...AI }, houseFiles: files, unfounded: true, rawSeat: true });
      assert.equal(r.status, 2, r.stderr);
      assert.match(r.stderr, /build refused to an AI seat/);
    });
  }
  test("sh: ai-restand-spends-the-lei: one standing lei among the vessel's faces licenses an AI seat's vessel stop; the lei is read on the checkout's branch", async () => {
    const r = await run(SH, ["vessel", "stop"], { checkout: "clean", env: { ...AI, FAKE_RUNNING_ID: "cid", FAKE_LEI_SHOW: leiOf({ standing: false, refusal: "absent" }, standingLei) }, rawSeat: true });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.calls, / lei show rite=kukulu branch=\S+ json=true/);
    assert.match(r.calls, / stop lares/);
  });
  test("sh: ai-restand-spends-the-lei: a standing lei lets an AI seat's down, vessel stand and build through their own paths", async () => {
    const lei = { FAKE_RUNNING_ID: "cid", FAKE_LEI_SHOW: leiOf(standingLei) };
    const down = await run(SH, ["down"], { checkout: "clean", env: { ...AI, ...lei, FAKE_CENSUS_OUTPUT: "census: clean" }, rawSeat: true });
    assert.doesNotMatch(down.stderr, /refused to an AI seat/);
    const stand = await run(SH, ["vessel", "stand"], { checkout: "clean", env: { ...AI, ...lei }, rawSeat: true });
    assert.doesNotMatch(stand.stderr, /refused to an AI seat/);
    const build = await run(SH, ["build"], { checkout: "clean", env: { ...AI, ...lei }, rawSeat: true });
    assert.doesNotMatch(build.stderr, /refused to an AI seat/);
  });
  // A LEI READS WHERE IT RESTS WHEN THE VESSEL ANSWERS NOTHING (a hung vessel blocks the build that would cure it): the pūlama's
  // own records on disk (hearth/pulama/records) hold the lei, its returns and its unstringing, and tools/pulama-lei-read.mjs reads them.
  const { signHandStoreAct, handStoreActCid, handStoreLeiRecordTitle, handStoreLeiReturnedTitle, handStoreLeiUnstrungTitle, verifyHandStoreRecord } = await import("../packages/lararium-mesh/dist/hand-store-tiddlers.js");
  const { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } = await import("../packages/lararium-mesh/dist/ed25519-door.js");
  const { HAND_STORE_ACT_DOMAIN } = await import("../packages/lararium-mesh/dist/domains.js");
  const seed = new Uint8Array(32).fill(83);
  const signer = { key: await ed25519VerifyingKeyFromSeed(seed), sign: ed25519SignerFromSeed(seed) };
  const group = "shim-lei-fixture", trust = { hand: (key) => key === signer.key, vessel: (key) => key === signer.key };
  const onDisk = async (body, spent = 0, unstrung = false) => {
    const files = {};
    const rest = (title, act) => {
      const text = JSON.stringify(act);
      // FOUND and VERIFIED before the shim's signature-free fallback reads these same bytes.
      assert.deepEqual(verifyHandStoreRecord(text, title, trust, group), { ok: true, act, cid: handStoreActCid(act) });
      assert.equal(act.body.kind, HAND_STORE_ACT_DOMAIN);
      assert.match(act.body.kind, /\/hand-store-act$/);
      files[`hearth/pulama/records/${createHash("sha256").update(title).digest("hex")}.json`] = JSON.stringify({ title, text });
    };
    for (const branch of ["main", "master"]) {
      const lei = await signHandStoreAct({ act: "lei", group, rite: "kukulu", branch, after: null, reach: "wide", returns: 3, ...body }, signer);
      const cid = handStoreActCid(lei);
      rest(handStoreLeiRecordTitle("kukulu", branch, cid), lei);
      for (let n = 1; n <= spent; n++) rest(handStoreLeiReturnedTitle(cid, n), await signHandStoreAct({ act: "lei-returned", group, branch, head: "a".repeat(40), tree: "b".repeat(40), lei: cid, n }, signer));
      if (unstrung) rest(handStoreLeiUnstrungTitle(cid), await signHandStoreAct({ act: "lei-unstrung", group, rite: "kukulu", branch, lei: cid }, signer));
    }
    return files;
  };
  test("sh: RED lei-reads-where-it-rests: a hung vessel's silent lei read falls to the pūlama's records, and a lei with returns left licenses build", async () => {
    const r = await run(SH, ["build"], { checkout: "clean", env: { ...AI, FAKE_RUNNING_ID: "cid" }, houseFiles: await onDisk({}, 1), rawSeat: true });
    assert.doesNotMatch(r.stderr, /refused to an AI seat/, r.stderr);
  });
  test("sh: RED lei-reads-where-it-rests: with no vessel standing the lei on disk licenses an AI seat's build", async () => {
    const r = await run(SH, ["build"], { checkout: "clean", env: { ...AI }, houseFiles: await onDisk({}, 1), rawSeat: true });
    assert.doesNotMatch(r.stderr, /refused to an AI seat/, r.stderr);
  });
  test("sh: lei-reads-where-it-rests: a spent, unstrung or absent lei on disk refuses by its cause, and runs nothing", async () => {
    const spent = await run(SH, ["build"], { checkout: "clean", env: { ...AI, FAKE_RUNNING_ID: "cid" }, houseFiles: await onDisk({}, 3), rawSeat: true });
    assert.equal(spent.status, 2, spent.stderr);
    assert.match(spent.stderr, /build refused to an AI seat: the kukulu lei on \S+ stands with no return left/);
    const unstrung = await run(SH, ["build"], { checkout: "clean", env: { ...AI, FAKE_RUNNING_ID: "cid" }, houseFiles: await onDisk({}, 0, true), rawSeat: true });
    assert.match(unstrung.stderr, /no standing kukulu lei on \S+ \(unstrung\)/);
    assert.equal(acted(spent.calls) || acted(unstrung.calls), false);
  });
  test("sh: lei-reads-where-it-rests: the vessel's own reading wins over the disk (a spent reading refuses though an entry stands)", async () => {
    const r = await run(SH, ["build"], { checkout: "clean", env: { ...AI, FAKE_RUNNING_ID: "cid", FAKE_LEI_SHOW: leiOf({ standing: true, returnsLeft: 0 }) }, houseFiles: await onDisk({}), rawSeat: true });
    assert.match(r.stderr, /no return left/);
  });
  // A HUNG VESSEL IN DOWN: a census that cannot answer offers a same-image restart; an AI seat the lei licenses takes it and
  // retries the census once, never a bare stop.
  test("sh: RED hung-vessel-down: an AI seat licensed by the lei restarts the vessel on its own image when the census cannot answer, then retries the down", async () => {
    const r = await run(SH, ["down"], { checkout: "clean", env: { ...AI, FAKE_RUNNING_ID: "cid", FAKE_LEI_SHOW: leiOf(standingLei), FAKE_CENSUS_RC: "2", FAKE_CENSUS_AFTER_RESTART: "census: clean" }, rawSeat: true });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stderr, /the census could not answer/);
    assert.match(r.stderr, /same image/);
    assert.ok(r.calls.indexOf(" restart lares") >= 0 && r.calls.indexOf(" restart lares") < r.calls.indexOf("down --remove-orphans"), r.calls);
    assert.doesNotMatch(r.calls, / stop lares/);
  });
  test("sh: hung-vessel-down: a vessel that stays silent after its restart refuses, restarts once, and stops nothing", async () => {
    const r = await run(SH, ["down"], { checkout: "clean", env: { ...AI, FAKE_RUNNING_ID: "cid", FAKE_LEI_SHOW: leiOf(standingLei), FAKE_CENSUS_RC: "2" }, rawSeat: true });
    assert.equal(r.status, 2, r.stderr);
    assert.equal((r.calls.match(/ restart lares/g) ?? []).length, 1, r.calls);
    assert.match(r.stderr, /down refuses: the census could not answer/);
    assert.equal(acted(r.calls) && / down --remove-orphans| stop lares/.test(r.calls), false, r.calls);
  });
  // A FAILED CARRIER IN DOWN: one shore flush cures what the census names, so the down flushes once and reads again.
  test("sh: RED down-flushes-a-failed-carrier: a census naming a failed carrier flushes the shores once and reads again; a cured census stops, an uncured one refuses naming the flush's cause", async () => {
    const CARRIER = "carrier  failed  lar:///ha.ka.ba/lares/docs/pono/mixed-model-swarm  bag lararium  island wiki";
    const base = { ...AI, FAKE_RUNNING_ID: "cid", FAKE_LEI_SHOW: leiOf(standingLei), FAKE_CENSUS_OUTPUT: CARRIER, FAKE_CENSUS_RC: "3", FAKE_SHORE_FLUSH: "wiki:lararium: wrote 1 owed carrier(s) (1 file write(s)); 0 unwritten" };
    const down = (env) => run(SH, ["down"], { checkout: "clean", env: { ...base, ...env }, rawSeat: true });
    const cured = await down({ FAKE_CENSUS_AFTER_FLUSH: "census: clean — no save waits in memory, and no carrier's reconcile failed" });
    assert.equal(cured.status, 0, cured.stderr);
    assert.match(cured.calls, / down --remove-orphans| stop lares/, cured.calls);
    assert.ok(cured.calls.indexOf("shore flush") < cured.calls.lastIndexOf("vessel census json=false"), cured.calls);
    assert.match(cured.stderr, /the shores flush once, then the census reads again\n {2}wiki:lararium: wrote 1 owed carrier\(s\)/);
    assert.doesNotMatch(cured.stderr, /down refuses/);
    const uncured = await down({ FAKE_SHORE_FLUSH: "wiki:lararium: wrote 0 owed carrier(s) (0 file write(s)); 1 unwritten\n  failed lar:///ha.ka.ba/lares/docs/pono/mixed-model-swarm: EACCES", FAKE_SHORE_FLUSH_RC: "4" });
    assert.equal(uncured.status, 2, uncured.stderr);
    assert.doesNotMatch(uncured.calls, / down --remove-orphans| stop lares/, uncured.calls);
    assert.equal(uncured.calls.split("shore flush").length - 1, 1, "the flush runs once per down");
    assert.match(uncured.stderr, /failed lar:\/\/\/ha\.ka\.ba\/lares\/docs\/pono\/mixed-model-swarm: EACCES[\s\S]*the shore flush did not cure it: a carrier stayed unwritten/);
    assert.match(uncured.stderr, /down refuses: the census names content that rests nowhere yet[\s\S]*carrier {2}failed/);
    // A held save alone flushes nothing: the flush answers failed carriers only.
    const held = await down({ FAKE_CENSUS_OUTPUT: "held-save  save-unbooked  doc aaaa1111  3 save(s) in memory  bag (none mapped)" });
    assert.doesNotMatch(held.calls, /shore flush/);
  });
  test("sh: CONTROL hung-vessel-down: a hand's refusal offers the same-image restart first, before any bare stop, and restarts nothing itself", { skip: SUITE_SEAT }, async () => {
    const r = await run(SH, ["down"], { env: { ...MOUNT, FAKE_RUNNING_ID: "cid", FAKE_CENSUS_RC: "2" } });
    assert.equal(r.status, 2, r.stderr);
    assert.match(r.stderr, /same image[^\n]*docker compose[^\n]*restart lares[\s\S]*docker compose[^\n]*stop lares/);
    assert.doesNotMatch(r.calls, / restart lares/);
  });
  test("sh: ai-restand-spends-the-lei: a read verb stays open to an AI seat (vessel stand --observe asks no lei)", async () => {
    const r = await run(SH, ["vessel", "stand", "observe=true", "json=true"], { checkout: "clean", env: { ...AI, FAKE_RUNNING_ID: "cid" }, rawSeat: true });
    assert.doesNotMatch(r.stderr, /refused to an AI seat/);
  });
  test("sh: CONTROL a hand (a chain that reads a person) passes up, down, vessel stop and build with no lei", { skip: SUITE_SEAT }, async () => {
    const stop = await run(SH, ["vessel", "stop"], { checkout: "clean", env: { ...MOUNT, FAKE_RUNNING_ID: "cid" } });
    assert.equal(stop.status, 0, stop.stderr);
    assert.doesNotMatch(stop.stderr, /refused to an AI seat/);
    assert.doesNotMatch(stop.calls, / lei show /);
    for (const argv of [["up"], ["down"], ["build"]]) {
      const r = await run(SH, argv, { checkout: "clean", env: { ...MOUNT } });
      assert.doesNotMatch(r.stderr, /refused to an AI seat/);
    }
  });
}
test("sh: reset clears the hearth alone, after its refusals; sensoriums, faces, realms, config and the env file stay", { skip: !haveScript || SUITE_SEAT }, async () => {
  const dir = await mkdtemp(join(tmpdir(), "lares-reset-"));
  try {
    const house = join(dir, "house"), workspace = join(dir, "workspace"), hearth = join(house, "hearth");
    const kept = ["sensoriums", "faces", "realms", "config"].map((c) => join(house, c));
    await Promise.all([hearth, ...kept, workspace, join(workspace, "nested"), join(dir, ".lares")].map((path) => mkdir(path, { recursive: true })));
    const calls = join(dir, "calls.log");
    await writeFile(join(dir, "docker"), `#!/bin/sh\nprintf '%s\\n' "$*" >> "${calls}"\ncase " $* " in *" ps -q --status running lares "*) printf '%s' "\${FAKE_RUNNING_ID:-}";; *" ps -q --filter volume="*) printf '%s' "\${FAKE_HOLDER_ID:-}";; esac\n`);
    await chmod(join(dir, "docker"), 0o755);
    await writeFile(join(hearth, "entry"), "keep until confirmation");
    await writeFile(join(hearth, ".hidden"), "hidden");
    for (const k of kept) await writeFile(join(k, "keep"), "stays");
    await writeFile(join(dir, ".lares", "lares-surface.env"), "# stays\n");
    const base = { PATH: `${dir}:${process.env.PATH}`, HOME: dir, LARES_HOUSE: house, LARES_WORKSPACE: workspace };
    const reset = (env, input = "re-found\n") => spawnSync("script", ["-qec", `sh '${SH}' reset`, "/dev/null"], { env: { ...base, ...env }, input, encoding: "utf8" });
    const standing = reset({ FAKE_RUNNING_ID: "vessel" });
    assert.equal(standing.status, 2);
    assert.match(standing.stdout, /tools\/lares-container\.sh down first/);
    // The holder check reads the hearth bind, and a running holder of it refuses.
    const held = reset({ FAKE_HOLDER_ID: "founding-run" });
    assert.equal(held.status, 2);
    assert.match(held.stdout, /a running container binds .*hearth: founding-run/);
    assert.match(await readFile(calls, "utf8"), new RegExp(`ps -q --filter volume=${hearth.replaceAll("/", "\\/")}\\b`));
    const parentOfHome = reset({ HOME: join(house, "operator") });
    assert.equal(parentOfHome.status, 2);
    assert.match(parentOfHome.stdout, /containing HOME/);
    for (const unsafe of ["", "/", dir, workspace, join(workspace, "nested"), dir + "/house/../workspace", "relative/house"]) {
      const result = reset({ LARES_HOUSE: unsafe });
      assert.equal(result.status, 2, `${unsafe}: ${result.stdout}`);
    }
    // A house that holds the workspace refuses.
    const holding = reset({ LARES_WORKSPACE: join(house, "faces", "ws") });
    assert.equal(holding.status, 2);
    assert.match(holding.stdout, /containing LARES_WORKSPACE/);
    assert.equal(reset({}, "no\n").status, 2);
    assert.deepEqual((await readdir(hearth)).sort(), [".hidden", "entry"]);
    const done = reset({});
    assert.equal(done.status, 0, done.stdout);
    assert.match(done.stdout, /sensoriums, faces, realms, config, the env file and the image stay/);
    // THE PROMPT SAYS PLAINLY that faces and realms stay, private cleartext memory among them, and that the founding ingests them again.
    assert.match(done.stdout, /faces and realms stay, and with them the private memory of every face in cleartext/);
    // The keep carries that memory off the machine: each tree pushes to its own origin, and a clone carries it to another.
    assert.match(done.stdout, /Each face and realm tree pushes to its own origin at the keep/);
    assert.doesNotMatch(done.stdout, /lares export|import journal/);
    assert.deepEqual(await readdir(hearth), []);
    for (const k of kept) assert.equal(await readFile(join(k, "keep"), "utf8"), "stays");
    assert.equal(await readFile(join(dir, ".lares", "lares-surface.env"), "utf8"), "# stays\n");
  } finally { await rm(dir, { recursive: true, force: true }); }
});
test("sh: reset refuses a hearth that resolves outside the house", { skip: !haveScript || SUITE_SEAT }, async () => {
  const dir = await mkdtemp(join(tmpdir(), "lares-reset-link-"));
  try {
    const house = join(dir, "house"), elsewhere = join(dir, "elsewhere"), workspace = join(dir, "workspace");
    await Promise.all([house, elsewhere, workspace].map((path) => mkdir(path, { recursive: true })));
    await writeFile(join(elsewhere, "precious"), "never cleared");
    spawnSync("ln", ["-s", elsewhere, join(house, "hearth")]);
    await writeFile(join(dir, "docker"), "#!/bin/sh\nexit 0\n");
    await chmod(join(dir, "docker"), 0o755);
    const r = spawnSync("script", ["-qec", `sh '${SH}' reset`, "/dev/null"], { env: { PATH: `${dir}:${process.env.PATH}`, HOME: dir, LARES_HOUSE: house, LARES_WORKSPACE: workspace }, input: "re-found\n", encoding: "utf8" });
    assert.equal(r.status, 2, r.stdout);
    assert.match(r.stdout, /resolves outside LARES_HOUSE/);
    assert.equal(await readFile(join(elsewhere, "precious"), "utf8"), "never cleared");
  } finally { await rm(dir, { recursive: true, force: true }); }
});
test("sh: found under a TTY runs attached inside the keeper, with no -T", { skip: !haveScript }, async () => {
  const dir = await mkdtemp(join(tmpdir(), "lares-container-tty-"));
  try {
    const log = join(dir, "calls.log");
    await writeFile(join(dir, "docker"), `#!/bin/sh\nprintf '%s\\n' "$*" >> "$CALL_LOG"\n`);
    await chmod(join(dir, "docker"), 0o755);
    const compose = join(dir, "docker-compose.surface.yml");
    await writeFile(compose, "services: {}\n");
    spawnSync("script", ["-qec", `sh ${SH} found`, "/dev/null"], {
      env: { PATH: `${dir}:${process.env.PATH}`, CALL_LOG: log, HOME: join(dir, "home"), LARES_COMPOSE_FILE: compose, LARES_HOUSE: join(dir, "house"), LARES_WORKSPACE: "/w" },
      encoding: "utf8",
    });
    // A harness above this suite sends the seat mark on every act (SUITE_SEAT); folded out here as `run` folds it.
    const calls = (await readFile(log, "utf8")).replaceAll(SUITE_SEAT ? " -e CLAUDECODE" : "\u0000", "");
    assert.match(calls, /--profile pulama exec (?:-e \S+ )*pulama node \S+ found skip-build=true root=\/lar genesis=\/app\/genesis\s*$/m);
    assert.doesNotMatch(calls.split("\n").filter((l) => / found /.test(l)).join("\n"), /(^|\s)-T(\s|$)/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

const MOUNTS = { LARES_HOUSE: "@HOUSE@", LARES_WORKSPACE: "/w" };
// A LIT KEEPER STANDING beside the house, its code closure level with the image the tag holds (every house stands under its pūlama).
const KEEPER = { FAKE_PULAMA_ID: "p1", FAKE_PULAMA_IMAGE: "sha256:keeper", FAKE_IMAGE_CLOSURE: "sha256:" + "a".repeat(64), FAKE_PULAMA_CLOSURE: "sha256:" + "a".repeat(64) };
const shims = [["sh", SH], ...(havePwsh ? [["ps1", PS1]] : [])];

for (const [name, shim] of shims) {
  test(`${name}: neither mount standing refuses by name, before docker runs`, async () => {
    const r = await run(shim, ["vessel", "read"]);
    assert.equal(r.status, 2);
    assert.match(r.stderr, /LARES_HOUSE/);
    assert.equal(r.calls, "");
  });

  test(`${name}: a mount named in the hearth's lares-surface.env stands`, async () => {
    const r = await run(shim, ["vessel", "read"], { envFile: "LARES_HOUSE=@HOUSE@\nLARES_WORKSPACE=/w\n" });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.calls, /--env-file \S*\/home\/\.lares\/lares-surface\.env/);
  });

  test(`${name}: an env file beside the compose file goes unread: no hearth file, the mounts refuse by name`, async () => {
    const r = await run(shim, ["vessel", "read"], { envFile: "LARES_HOUSE=@HOUSE@\nLARES_WORKSPACE=/w\n", envAt: "clone" });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /LARES_HOUSE stands in neither the environment nor \S*\/home\/\.lares\/lares-surface\.env/);
    assert.equal(r.calls, "");
  });

  test(`${name}: with no hearth env file and the mounts from the shell, compose is pointed off the checkout's own .env`, async () => {
    const r = await run(shim, ["vessel", "read"], { env: MOUNTS });
    assert.equal(r.status, 0, r.stderr);
    // Compose auto-loads `.env` from the compose file's directory when no --env-file names one; the shim
    // names an empty one so a checkout .env never feeds the vessel's variables.
    assert.match(r.calls, /--env-file \/dev\/null|--env-file NUL/);
  });

  test(`${name}: CONTROL: a hearth env file stays the env file named`, async () => {
    const r = await run(shim, ["vessel", "read"], { envFile: "LARES_HOUSE=@HOUSE@\nLARES_WORKSPACE=/w\n" });
    assert.match(r.calls, /--env-file \S*\/home\/\.lares\/lares-surface\.env/);
    assert.doesNotMatch(r.calls, /--env-file \/dev\/null/);
  });

  test(`${name}: any other argv with a running vessel runs the CLI by exec`, async () => {
    const r = await run(shim, ["vessel", "read", "json=true"], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid" } });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.calls, /compose .*exec (?:-e LARES_EXEC_TAG )?-T lares node packages\/lares-cli\/bin\/lares\.mjs vessel read json=true/);
  });

  test(`${name}: RED a summoned process's stream name (LARES_SUMMONED) crosses into the vessel by name alone, so a verb it runs reads it`, async () => {
    const r = await run(shim, ["spirit", "om", "braid"], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid", LARES_SUMMONED: "braid" } });
    assert.equal(r.status, 0, r.stderr);
    const exec = r.calls.split("\n").find((l) => / exec /.test(l) && / spirit om braid$/.test(l));
    assert.ok(exec, r.calls);
    assert.match(exec, /(^| )-e LARES_SUMMONED( |$)/);
    assert.doesNotMatch(r.calls, /LARES_SUMMONED=braid/, "the value never rides argv");
    const bare = await run(shim, ["spirit", "om", "braid"], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid" } });
    assert.doesNotMatch(bare.calls, /-e LARES_SUMMONED/);
  });

  test(`${name}: display and debug names cross into the vessel by name alone; no value and no other name`, async () => {
    const shown = { NO_COLOR: "1", TERM: "xterm-256color", COLORTERM: "truecolor", LARES_DEBUG: "1", SOME_TOKEN: "s3cret" };
    const r = await run(shim, ["vessel", "read"], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid", ...shown } });
    assert.equal(r.status, 0, r.stderr);
    const exec = r.calls.split("\n").find((l) => / exec /.test(l) && / vessel read$/.test(l));
    assert.ok(exec, r.calls);
    for (const n of ["NO_COLOR", "TERM", "COLORTERM", "LARES_DEBUG"]) assert.match(exec, new RegExp(`(^| )-e ${n}( |$)`));
    assert.doesNotMatch(r.calls, /xterm-256color|truecolor|s3cret|SOME_TOKEN/);
  });

  test(`${name}: a harness mark crosses into the vessel by name, so an AI shell's CLI asks as a seat (#231); an unmarked shell carries none`, async () => {
    const marks = { CLAUDECODE: "1", CODEX_SANDBOX: "seatbelt", CODEX_SANDBOX_NETWORK_DISABLED: "1", LARES_SUMMONED: "ferry-read" };
    const r = await run(shim, ["vessel", "read"], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid", ...marks } });
    assert.equal(r.status, 0, r.stderr);
    const exec = r.calls.split("\n").find((l) => / exec /.test(l) && / vessel read$/.test(l));
    assert.ok(exec, r.calls);
    for (const n of Object.keys(marks)) assert.match(exec, new RegExp(`(^| )-e ${n}( |$)`));
    assert.doesNotMatch(r.calls, /seatbelt/, "the value never rides argv");
    const bare = await run(shim, ["vessel", "read"], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid" } });
    assert.doesNotMatch(bare.calls, /-e (?:CLAUDECODE|CODEX_SANDBOX)/);
  });

  // THE HOST CHAIN CROSSES AS THE MARK (hitl-reads-a-hand): inside the vessel an exec'd process has parent pid 0, so the shim
  // reads its own host chain before any act. A harness shell that strips the mark from the shim it launches still sends the
  // seat mark in on the exec.
  test(`${name}: RED a harness shell that strips the mark still sends -e CLAUDECODE into the vessel`, { skip: name === "ps1" && !havePwsh }, async () => {
    const r = await run(shim, ["sense", "purge", "x", "approve=true"], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid" }, viaHarnessShell: true });
    assert.equal(r.status, 0, r.stderr);
    const exec = r.calls.split("\n").find((l) => / exec /.test(l) && / sense purge x approve=true$/.test(l));
    assert.ok(exec, r.calls);
    assert.match(exec, /(^| )-e CLAUDECODE( |$)/);
  });

  test(`${name}: CONTROL the operator's shell carries the mark only where its own chain reads a harness`, { skip: name === "ps1" && !havePwsh }, async () => {
    const r = await run(shim, ["vessel", "read"], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid" }, rawSeat: true });
    assert.equal(r.status, 0, r.stderr);
    const exec = r.calls.split("\n").find((l) => / exec /.test(l) && / vessel read$/.test(l));
    assert.ok(exec, r.calls);
    if (SUITE_SEAT) assert.match(exec, /(^| )-e CLAUDECODE( |$)/, "this suite runs under a harness, so its shims carry the mark");
    else assert.doesNotMatch(exec, /-e CLAUDECODE/, "an operator's shell with no harness on its chain carries none");
  });

  test(`${name}: an act carries its stop handle: an exec its LARES_EXEC_TAG by name`, async () => {
    const standing = await run(shim, ["vessel", "read"], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid" } });
    assert.match(standing.calls, /exec -e LARES_EXEC_TAG -T lares node \S+ vessel read$/m);
    assert.doesNotMatch(standing.calls, /LARES_EXEC_TAG=/);
  });

  test(`${name}: CONTROL with none of the names set, no -e rides`, async () => {
    const r = await run(shim, ["vessel", "read"], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid" } });
    assert.doesNotMatch(r.calls, /(^| )-e (?!LARES_EXEC_TAG )/m);
  });

  // NO VESSEL, NO SECOND CONTAINER (iris#/outbox, operator ruling 2026-12-18): the content rests on disk, so a dark house raises
  // no container to answer. A `get` answers from the projection at the host bridge; every other verb refuses on Iris's void band
  // with the stand as its cure, the host bridge resting writes and breaths before the shim; and nothing runs beside the store.
  test(`${name}: RED with no vessel standing a verb refuses on band/void with the stand cure, and no container runs`, async () => {
    for (const argv of [["persona", "new", "0", "name=ci-face"], ["persona", "list"], ["oracle", "cast", "q=why"]]) {
      const r = await run(shim, argv, { env: MOUNTS });
      assert.equal(r.status, 3, `${argv.join(" ")}: ${r.stderr}`);
      assert.match(r.stderr, new RegExp(`<<~ has name=\`${argv[0]}\` params=\`band/void refused/vessel-dark ~ `));
      assert.match(r.stderr, /outbox/);
      assert.match(r.stderr, /^<<~ lares vessel stand>>$/m);
      assert.doesNotMatch(r.calls, /offline|\brun\b|compose .*exec/, argv.join(" "));
    }
  });

  test(`${name}: found runs inside the keeper on a terminal; with none it refuses before the keeper stands`, async () => {
    const bare = await run(shim, ["found", "json=true"], { env: MOUNTS });
    assert.equal(bare.status, 2, bare.stderr);
    assert.match(bare.stderr, /the founding reads your route on a terminal inside the pūlama/);
    assert.doesNotMatch(bare.calls, /found skip-build=true/);
    if (!haveScript) return;
    const r = await run(shim, ["found", "json=true"], { env: MOUNTS, tty: "" });
    assert.match(r.calls, /--profile pulama exec (?:-e \S+ )*pulama node \S+ found skip-build=true root=\/lar genesis=\/app\/genesis json=true\s*$/m);
  });

  test(`${name}: a successful exec with a restand verdict restarts and waits healthy`, async () => {
    const r = await run(shim, ["persona", "new", "0", "name=ci-face"], {
      env: { ...MOUNTS, FAKE_RUNNING_ID: "cid", FAKE_OBSERVE_OUTPUT: '{"data":{"standing":{"act":"restand","reason":"face lit"}}}' },
    });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.calls, /restart lares[\s\S]*up -d --wait lares/);
    // The verb's own process reported why (its report's reason); the shim names it and what it does about it.
    assert.match(r.calls, /^REPORT restand face lit$/m);
    assert.match(r.stderr, /lares-container: face lit; restarting the vessel/);
    // ONE CLI PER CALL: the verdict rode the verb's own report, so no second CLI ran to read it, and the report outlived nothing.
    assert.doesNotMatch(r.calls, /observe=true/);
    assert.deepEqual(r.reportsLeft, []);
  });

  // A VESSEL STANDS HOLDING NO KEY. With no pūlama keeping it, no route opens it here: after every act that stands or restarts
  // the vessel the shim names the founding that seats a pūlama, and sends nothing; a vessel that already holds its key draws no line.
  // A LOCKED VESSEL DIALS ITS PŪLAMA: the custody read, then the bare dial (`wear`, detached), never a route.
  const DIALS = /vault status json=true[\s\S]* node \S+ wear$/m;
  test(`${name}: up dials the pūlama when the vessel holds no key`, async () => {
    const r = await run(shim, ["up"], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid", FAKE_CUSTODY_OUTPUT: '{"ok":true,"data":{"door":{"op":"custody","unlocked":false}}}' } });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.calls, /up -d --wait lares[\s\S]*exec (?:-e LARES_EXEC_TAG )?-T lares node \S+ vault status json=true/);
    assert.match(r.calls, DIALS);
  });

  test(`${name}: empty-worn-face-names-no-wear: an empty config/last-worn-face draws no wear 0, on a terminal or off one`, async () => {
    const LOCKED = '{"data":{"door":{"unlocked":false}}}';
    const hint = await run(shim, ["up"], { wornFace: "", env: { ...MOUNTS, FAKE_RUNNING_ID: "cid", FAKE_CUSTODY_OUTPUT: LOCKED } });
    assert.equal(hint.status, 0, hint.stderr);
    assert.match(hint.calls, DIALS);
    assert.doesNotMatch(hint.stderr, /wear 0|wear h0/);
    const attached = await run(shim, ["up"], { wornFace: "", tty: "", env: { ...MOUNTS, FAKE_RUNNING_ID: "cid", FAKE_CUSTODY_OUTPUT: LOCKED } });
    assert.equal(attached.status, 0, attached.stdout);
    assert.match(attached.calls, DIALS);
    assert.doesNotMatch(attached.calls, / wear \d+(?: yes=true)?$/m);
  });

  test(`${name}: wear N routes to the vessel's own wear and, when it lands, remembers the face; a refused wear remembers nothing`, async () => {
    const worn = await run(shim, ["wear", "2"], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid" } });
    assert.equal(worn.status, 0, worn.stderr);
    assert.match(worn.calls, /exec (?:-e LARES_EXEC_TAG )?(?:-T )?lares node \S+ wear 2/);
    assert.equal(worn.worn, "2");
    const refused = await run(shim, ["wear", "3"], { wornFace: 2, env: { ...MOUNTS, FAKE_RUNNING_ID: "cid", FAKE_EXEC_RC: "1" } });
    assert.notEqual(refused.status, 0);
    assert.equal(refused.worn, "2");
  });

  test(`${name}: CONTROL a vessel that holds its key draws no unlock line`, async () => {
    const r = await run(shim, ["up"], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid", FAKE_CUSTODY_OUTPUT: '{"ok":true,"data":{"door":{"op":"custody","unlocked":true}}}' } });
    assert.equal(r.status, 0, r.stderr);
    assert.doesNotMatch(r.stderr, /holding no vessel key/);
  });

  /** The commit the image's label reads against: HEAD alone (a build reads the commit, so changes never ride it). */
  const checkoutRev = () => spawnSync("git", ["-C", ROOT, "rev-parse", "HEAD"], { encoding: "utf8" }).stdout.trim();
  const checkoutDirty = () => spawnSync("git", ["-C", ROOT, "status", "--porcelain", "--untracked-files=no"], { encoding: "utf8" }).stdout.trim() !== "";

  test(`${name}: up warns when the image's revision label differs from HEAD, naming both`, async () => {
    const head = checkoutRev();
    const r = await run(shim, ["up"], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid", FAKE_IMAGE_REV: "0123456789abcdef0123456789abcdef01234567", FAKE_CUSTODY_OUTPUT: '{"data":{"door":{"unlocked":true}}}' } });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stderr, /image names revision 0123456789abcdef0123456789abcdef01234567 and the checkout /);
    if (!checkoutDirty()) {
      assert.ok(r.stderr.includes(head), "the warning names the checkout's head");
      assert.ok(r.stderr.includes(`rebuild with \`tools/lares-container.${name} build\``), "the hint names the shim's build verb, never a bare compose build");
    } else {
      assert.ok(r.stderr.includes(head), "the warning names the checkout's head");
      assert.match(r.stderr, /uncommitted changes no image carries/);
    }
    assert.doesNotMatch(r.stderr, /docker compose -f \S+ build|GIT_REV=/, "no hint names a bare compose build that skips the env file");
    assert.doesNotMatch(r.stderr, /rebuild the image \(`docker compose build`\)/);
  });

  test(`${name}: a label carrying control characters prints without them`, async () => {
    const r = await run(shim, ["up"], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid", FAKE_IMAGE_REV: "\u001b[31mevil\u0085\u009b[0m", FAKE_CUSTODY_OUTPUT: '{"data":{"door":{"unlocked":true}}}' } });
    assert.equal(r.status, 0, r.stderr);
    assert.doesNotMatch(r.stderr, /[\u001b\u0085\u009b]/);
  });

  test(`${name}: CONTROL up stays silent about the revision when the image names the checkout's rev`, async () => {
    const head = checkoutRev();
    const r = await run(shim, ["up"], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid", FAKE_IMAGE_REV: head, FAKE_CUSTODY_OUTPUT: '{"data":{"door":{"unlocked":true}}}' } });
    assert.equal(r.status, 0, r.stderr);
    assert.doesNotMatch(r.stderr, /image names revision/);
    assert.doesNotMatch(r.stderr, /no git checkout/);
  });

  test(`${name}: every stand the shim performs reads the image's revision: the bare vessel stand and a restart warn as up warns`, async () => {
    const stale = "0123456789abcdef0123456789abcdef01234567";
    const unlocked = '{"data":{"door":{"unlocked":true}}}';
    // The bare stand, no vessel standing: the fake's `ps -q` answers the image once the stand ran (FAKE_STOOD_ID).
    const bare = await run(shim, ["vessel", "stand"], { env: { ...MOUNTS, FAKE_STOOD_ID: "cid", FAKE_IMAGE_REV: stale, FAKE_CUSTODY_OUTPUT: unlocked } });
    assert.equal(bare.status, 0, bare.stderr);
    assert.match(bare.stderr, new RegExp(`image names revision ${stale}`), "the bare stand warns");
    const restand = await run(shim, ["vessel", "stand"], {
      env: { ...MOUNTS, FAKE_RUNNING_ID: "cid", FAKE_IMAGE_REV: stale, FAKE_CUSTODY_OUTPUT: unlocked, FAKE_OBSERVE_OUTPUT: '{"data":{"standing":{"act":"restand","reason":"face lit"}}}' },
    });
    assert.equal(restand.status, 0, restand.stderr);
    assert.match(restand.stderr, new RegExp(`image names revision ${stale}`), "a restart warns");
    // CONTROL: an image that names the checkout's rev stays silent on both paths.
    const head = checkoutRev();
    const same = await run(shim, ["vessel", "stand"], { env: { ...MOUNTS, FAKE_STOOD_ID: "cid", FAKE_IMAGE_REV: head, FAKE_CUSTODY_OUTPUT: unlocked } });
    assert.equal(same.status, 0, same.stderr);
    assert.doesNotMatch(same.stderr, /image names revision/);
  });

  test(`${name}: a workspace names a projection target, so a working checkout, a pinned clone and a plain corpus all stand silent; the shim names no canon clone and no dev-install switch`, async () => {
    const places = await mkdtemp(join(tmpdir(), "lares-workspace-places-"));
    try {
      const git = (repo, ...a) => spawnSync("git", ["-C", repo, "-c", "user.name=t", "-c", "user.email=t@t", ...a], { encoding: "utf8" });
      const checkout = join(places, "checkout"), clone = join(places, "clone"), corpus = join(places, "corpus");
      for (const d of [checkout, clone, corpus]) await mkdir(d, { recursive: true });
      git(checkout, "init", "-q"); git(clone, "init", "-q"); git(clone, "config", "lares.canonPin", "develop");
      const stand = (ws) => run(shim, ["up"], { env: { LARES_HOUSE: "@HOUSE@", LARES_WORKSPACE: ws, FAKE_RUNNING_ID: "cid", FAKE_IMAGE_REV: checkoutRev(), FAKE_CUSTODY_OUTPUT: '{"data":{"door":{"unlocked":true}}}', GIT_CEILING_DIRECTORIES: places } });
      for (const ws of [checkout, clone, corpus]) {
        const r = await stand(ws);
        assert.equal(r.status, 0, r.stderr);
        assert.doesNotMatch(r.stderr, /names a working checkout|canon clone|house-canon|dev install/, `${ws} stands with no canon-clone warning`);
      }
      const source = await shimText(shim);
      assert.doesNotMatch(source, /lares\.canonPin|warn_workspace_canon|WarnWorkspaceCanon|HOUSE CANON CLONE/, "the shim carries no canon-clone warning and no dev-install switch");
    } finally { await rm(places, { recursive: true, force: true }); }
  });

  test(`${name}: a restart the shim performs reads the key again and dials the pūlama`, async () => {
    const r = await run(shim, ["persona", "new", "0", "name=ci-face"], {
      env: { ...MOUNTS, FAKE_RUNNING_ID: "cid", FAKE_OBSERVE_OUTPUT: '{"data":{"standing":{"act":"restand","reason":"face lit"}}}' },
    });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.calls, /restart lares[\s\S]*up -d --wait lares[\s\S]*vault status json=true/);
    assert.match(r.calls, DIALS);
  });

  test(`${name}: vault lock routes to the CLI inside the standing vessel`, async () => {
    const r = await run(shim, ["vault", "lock"], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid" } });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.calls, /exec (?:-e LARES_EXEC_TAG )?-T lares node \S+ vault lock/);
  });

  test(`${name}: CONTROL attach verdict does not restart`, async () => {
    const r = await run(shim, ["persona", "list"], {
      env: { ...MOUNTS, FAKE_RUNNING_ID: "cid", FAKE_OBSERVE_OUTPUT: '{"data":{"standing":{"act":"attach","reason":"steady"}}}' },
    });
    assert.equal(r.status, 0, r.stderr);
    assert.doesNotMatch(r.calls, /restart lares/);
  });

  // ONE CLI PER CALL, AND NOTHING ASKS: the verb's own exec carries its argv alone, and the image's CLI REPORTS the standing as it
  // leaves (config/standing-report.<tag>); the shim reads the report, removes it, and the exit stays the verb's own.
  test(`${name}: RED a verb on a new image runs one CLI: its exec carries no standing word, the report reads attach, no observe follows, and no report outlives the call`, async () => {
    const r = await run(shim, ["vessel", "read"], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid" } });
    assert.equal(r.status, 0, r.stderr);
    const execs = r.calls.split("\n").filter((line) => / lares node \S+ vessel read/.test(line));
    assert.equal(execs.length, 1, r.calls);
    assert.match(execs[0], /exec -e LARES_EXEC_TAG (?:-e \S+ )*-T lares node \S+ vessel read$/);
    assert.doesNotMatch(r.calls, /--standing-report/);
    assert.match(r.calls, /^REPORT attach$/m);
    assert.doesNotMatch(r.calls, /observe=true/);
    assert.doesNotMatch(r.calls, /restart lares/);
    assert.doesNotMatch(r.stdout + r.stderr, /standing-report|^attach$/m, "the report never reaches what the call prints");
    assert.deepEqual(r.reportsLeft, []);
  });

  // HOST/IMAGE SKEW BREAKS NO CALL: an image older than the report runs the same exec (no word it could refuse), writes nothing,
  // and the shim takes one observe reading; its absence IS the capability signal.
  test(`${name}: RED an old image (no report) still serves the call: the exec carries no word it could refuse, one observe reading follows, and a restand there still lifts`, async () => {
    const steady = await run(shim, ["bag", "list"], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid", FAKE_OLD_IMAGE: "1" } });
    assert.equal(steady.status, 0, steady.stderr);
    assert.doesNotMatch(steady.calls, /--standing-report|^REPORT /m);
    assert.equal((steady.calls.match(/vessel stand observe=true json=true/g) ?? []).length, 1, steady.calls);
    assert.doesNotMatch(steady.calls, /restart lares/);
    const lifted = await run(shim, ["persona", "new", "0", "name=ci-face"], {
      env: { ...MOUNTS, FAKE_RUNNING_ID: "cid", FAKE_OLD_IMAGE: "1", FAKE_OBSERVE_OUTPUT: '{"data":{"standing":{"act":"restand","reason":"face lit"}}}' },
    });
    assert.equal(lifted.status, 0, lifted.stderr);
    assert.equal((lifted.calls.match(/vessel stand observe=true json=true/g) ?? []).length, 1);
    assert.match(lifted.calls, /vessel stand observe=true json=true[\s\S]*restart lares[\s\S]*up -d --wait lares/);
    assert.match(lifted.stderr, /lares-container: face lit; restarting the vessel/);
  });

  test(`${name}: a verb whose report names no verdict (unread) exits non-zero and says so, with no second CLI`, async () => {
    const r = await run(shim, ["persona", "new", "1", "name=probe"], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid", FAKE_STANDING_REPORT: "unread" } });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /the standing check after it answered no verdict/);
    assert.doesNotMatch(r.calls, /observe=true/);
    assert.doesNotMatch(r.calls, /restart lares/);
    assert.deepEqual(r.reportsLeft, []);
  });

  // THE EXIT STAYS THE VERB'S OWN: a verb that failed keeps its code (no report, no reading), and a verb that succeeded leaves 0
  // through the shim whatever its report says, so no caller ever reads a changed code.
  test(`${name}: RED the exit stays the verb's own: a failed verb keeps its code with no report, and a succeeded one reads 0 under every report`, async () => {
    const failed = await run(shim, ["persona", "new", "1", "name=probe"], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid", FAKE_EXEC_RC: "7" } });
    assert.equal(failed.status, 7);
    assert.doesNotMatch(failed.calls, /^REPORT |observe=true/m);
    for (const report of ["attach", "restand face lit"]) {
      const r = await run(shim, ["persona", "new", "1", "name=probe"], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid", FAKE_STANDING_REPORT: report } });
      assert.equal(r.status, 0, `${report}: ${r.stderr}`);
    }
  });

  test(`${name}: CONTROL a reading the shim takes for itself carries no standing word, and leaves no report behind`, async () => {
    const read = await run(shim, ["vessel", "read"], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid" } });
    assert.equal(read.status, 0, read.stderr);
    assert.doesNotMatch(read.calls, /--standing-report/);
    assert.deepEqual(read.reportsLeft, []);
    const observe = await run(shim, ["vessel", "stand", "observe=true", "json=true"], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid" } });
    assert.equal(observe.status, 0, observe.stderr);
    assert.doesNotMatch(observe.calls, /--standing-report/);
    assert.deepEqual(observe.reportsLeft, []);
  });

  test(`${name}: vessel stand with no service stands and waits healthy`, async () => {
    const r = await run(shim, ["vessel", "stand"], { env: MOUNTS });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.calls, /up -d --wait lares/);
    // The vessel's execs a fresh stand makes: the custody door's read, then the bare dial to its pūlama.
    const execs = r.calls.split("\n").filter((line) => / lares node /.test(line) && /(^| )exec /.test(line));
    assert.match(execs[0], /exec (?:-e LARES_EXEC_TAG )?-T lares node \S+ vault status json=true/);
    assert.match(r.calls, DIALS);
  });

  test(`${name}: vessel stand on a standing vessel whose verdict reads restand restarts it`, async () => {
    const r = await run(shim, ["vessel", "stand"], {
      env: { ...MOUNTS, FAKE_RUNNING_ID: "cid", FAKE_OBSERVE_OUTPUT: '{"data":{"standing":{"act":"restand","reason":"face lit"}}}' },
    });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.calls, /exec (?:-e LARES_EXEC_TAG )?-T lares node \S+ vessel stand observe=true json=true[\s\S]*restart lares[\s\S]*up -d --wait lares/);
    // The acting stand never runs inside the container: the one exec carries --observe.
    assert.doesNotMatch(r.calls, /vessel stand\s*$/m);
  });

  test(`${name}: CONTROL vessel stand on a vessel whose verdict reads attach prints the reading and restarts nothing`, async () => {
    const r = await run(shim, ["vessel", "stand"], {
      env: { ...MOUNTS, FAKE_RUNNING_ID: "cid", FAKE_OBSERVE_OUTPUT: '{"data":{"standing":{"act":"attach","reason":"steady"}}}' },
    });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /"act":"attach"/);
    assert.doesNotMatch(r.calls, /restart lares/);
  });

  test(`${name}: --observe anywhere in a vessel stand argv keeps it a reading`, async () => {
    const r = await run(shim, ["vessel", "stand", "json=true", "observe=true"], {
      env: { ...MOUNTS, FAKE_RUNNING_ID: "cid", FAKE_OBSERVE_OUTPUT: '{"data":{"standing":{"act":"restand","reason":"face lit"}}}' },
    });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.calls, /exec (?:-e LARES_EXEC_TAG )?-T lares node \S+ vessel stand json=true observe=true/);
    assert.doesNotMatch(r.calls, /restart lares/);
  });

  test(`${name}: vessel stand --observe passes through as a reading`, async () => {
    const r = await run(shim, ["vessel", "stand", "observe=true", "json=true"], {
      env: { ...MOUNTS, FAKE_RUNNING_ID: "cid", FAKE_OBSERVE_OUTPUT: '{"data":{"standing":{"act":"attach","reason":"steady"}}}' },
    });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.calls, /exec (?:-e LARES_EXEC_TAG )?-T lares node packages\/lares-cli\/bin\/lares\.mjs vessel stand observe=true json=true/);
    assert.equal((r.calls.match(/observe=true json=true/g) ?? []).length, 1);
    assert.doesNotMatch(r.calls, /restart lares/);
  });

  test(`${name}: a failed state reading refuses, and opens neither door`, async () => {
    const r = await run(shim, ["persona", "list"], { env: { ...MOUNTS, FAKE_PS_RC: "1" } });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /cannot read the vessel's state/);
    assert.doesNotMatch(r.calls, /compose .*exec|run --rm/);
  });

  test(`${name}: a verb the CLI refuses keeps its exit status, and no standing check follows`, async () => {
    const r = await run(shim, ["vessel", "read", "json=true"], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid", FAKE_EXEC_RC: "7" } });
    assert.equal(r.status, 7);
    assert.doesNotMatch(r.calls, /observe=true/);
  });

  test(`${name}: a standing check that fails after a verb landed exits non-zero and says so`, async () => {
    // The image reported nothing (one older than the report), so one reading follows the verb, and that reading fails.
    const r = await run(shim, ["persona", "new", "1", "name=probe"], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid", FAKE_OLD_IMAGE: "1", FAKE_OBSERVE_RC: "1" } });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /the standing check after it answered no verdict/);
    assert.doesNotMatch(r.calls, /restart lares/);
  });

  test(`${name}: a standing check that exits zero and names no verdict never passes as "no lift"`, async () => {
    for (const answer of ["", "not json", '{"data":{}}', '{"data":{"standing":{"act":"dance"}}}']) {
      // Both roads refuse alike: the verb's own report (unread off the same unreadable standing), and the reading after no report.
      for (const road of [{}, { FAKE_OLD_IMAGE: "1" }]) {
        const r = await run(shim, ["persona", "new", "1", "name=probe"], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid", FAKE_OBSERVE_OUTPUT: answer, ...road } });
        assert.equal(r.status, 1, JSON.stringify(answer));
        assert.match(r.stderr, /answered no verdict/);
      }
    }
  });

  test(`${name}: option-bearing host stand routes to the CLI`, async () => {
    const r = await run(shim, ["vessel", "stand", "init=true"], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid" } });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.calls, /exec (?:-e LARES_EXEC_TAG )?-T lares node packages\/lares-cli\/bin\/lares\.mjs vessel stand init=true/);
  });

  test(`${name}: vessel stop stops the container from the host, never from inside it`, async () => {
    const r = await run(shim, ["vessel", "stop"], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid" } });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.calls, /stop lares\s*$/m);
    assert.doesNotMatch(r.calls, /compose .*exec/);
  });

  // THE RELEASE HOLDS THE STORE, SO IT RUNS ONLY WITH THE VESSEL STOPPED: a standing container refuses by name, naming the
  // exact stop, and nothing execs; with the vessel stopped the host CLI rests the ask the next stand acts.
  test(`${name}: vessel release refuses while a vessel stands, naming the stop, and execs nothing`, async () => {
    const r = await run(shim, ["vessel", "release", "4NMNnkMhL8jXrdJ9jamS2rUEaQDq", "keep=true"], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid" } });
    assert.equal(r.status, 2, r.stderr);
    assert.match(r.stderr, /`lares vessel stop`/);
    assert.doesNotMatch(r.calls, /compose .*exec/);
    assert.doesNotMatch(r.calls, /offline/);
  });

  // THE RELEASE ASKS ON THE HOST: the host CLI rests the hand's ask beside the store over `$LARES_HOUSE`, with no container
  // raised and no store byte moved; the vessel's next stand acts it.
  test(`${name}: RED vessel release with no vessel standing runs the host CLI over the house root, and no container runs`, async () => {
    const bin = await mkdtemp(join(tmpdir(), "lares-bin-"));
    try {
      const cli = join(bin, "lares.mjs");
      await writeFile(cli, 'import { appendFileSync } from "node:fs";\nappendFileSync(process.env.CALL_LOG, `HOSTCLI LAR_ROOT=${process.env.LAR_ROOT} ${process.argv.slice(2).join(" ")}\\n`);\n');
      const r = await run(shim, ["vessel", "release", "4NMNnkMhL8jXrdJ9jamS2rUEaQDq", "fresh=true"], { env: { ...MOUNTS, LARES_BIN: cli } });
      assert.equal(r.status, 0, r.stderr);
      assert.match(r.calls, /^HOSTCLI LAR_ROOT=\/\S+ vessel release 4NMNnkMhL8jXrdJ9jamS2rUEaQDq fresh=true$/m);
      assert.doesNotMatch(r.calls, /offline|\brun --rm/);
    } finally { await rm(bin, { recursive: true, force: true }); }
  });

  test(`${name}: RED the offline container road stands burned: no offline service, no lares-offline run`, async () => {
    const text = await shimText(shim);
    assert.doesNotMatch(text, /lares-offline|'offline'|--profile offline|run --profile offline/);
    assert.doesNotMatch(readFileSync(join(ROOT, "docker-compose.surface.yml"), "utf8"), /^  offline:|profiles: \[offline\]/m);
  });

  // THE STEP-IN READ ANSWERS ON A FALLEN VESSEL: a fallen engine answers no standing verdict, so the read asks none; it
  // reads its files inside the container and returns what it read.
  test(`${name}: vessel read on a standing vessel asks no standing verdict after it`, async () => {
    const r = await run(shim, ["vessel", "read"], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid", FAKE_OBSERVE_RC: "1" } });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.calls, /exec (?:-e LARES_EXEC_TAG )?-T lares node packages\/lares-cli\/bin\/lares\.mjs vessel read$/m);
    assert.doesNotMatch(r.calls, /vessel stand observe=true/);
  });

  // THE STEP-IN READ ON THE HOST: where docker reaches no CLI, the shim reads the fall's files under the hearth bind itself.
  const FALLS = JSON.stringify({ falls: [{ life: "a", pid: 7, cause: "wasm-unreachable", path: "boot", since: "2026-11-23T01:00:00.000Z", inFlight: "docInFlight" }] }, null, 2) + "\n";
  const MANIFEST = JSON.stringify({ documentId: "4NMNnkMhL8jXrdJ9jamS2rUEaQDq", status: "torn", quarantinedAt: "2026-11-23T00:00:00.000Z", movedTo: "/lar/x" });
  const RELEASED = JSON.stringify({ documentId: "releasedDoc", status: "torn", quarantinedAt: "2026-11-22T00:00:00.000Z", movedTo: "/lar/y", released: { act: "kept" } });
  const fallen = {
    "hearth/vessel/.engine-falls": FALLS,
    "hearth/vessel/quarantine-torn-snapshots-2026-11-23/4N__MNnk.manifest.json": MANIFEST,
    "hearth/vessel/quarantine-torn-snapshots-2026-11-22/re__leased.manifest.json": RELEASED,
  };
  const hostRead = (r, why) => {
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stderr, why);
    assert.match(r.stdout, /"cause": "wasm-unreachable"/);
    assert.match(r.stdout, /^held in flight: docInFlight$/m);
    assert.match(r.stdout, /^held in quarantine: 4NMNnkMhL8jXrdJ9jamS2rUEaQDq /m);
    assert.doesNotMatch(r.stdout, /releasedDoc/);
    assert.match(r.stdout, /`lares vessel stop`/);
  };

  test(`${name}: vessel read with docker's ps failing reads the falls on the host`, async () => {
    const r = await run(shim, ["vessel", "read"], { env: { ...MOUNTS, FAKE_PS_RC: "1" }, houseFiles: fallen });
    hostRead(r, /docker compose ps failed/);
    assert.doesNotMatch(r.calls, / exec | run /);
  });

  test(`${name}: vessel read with the container mid-restart reads the falls on the host`, async () => {
    const r = await run(shim, ["vessel", "read"], { env: { ...MOUNTS, FAKE_RESTARTING_ID: "cid" }, houseFiles: fallen });
    hostRead(r, /restarts/);
    assert.doesNotMatch(r.calls, / exec | run /);
  });

  test(`${name}: vessel read whose exec docker cannot run (126) reads the falls on the host`, async () => {
    const r = await run(shim, ["vessel", "read"], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid", FAKE_EXEC_RC: "126" }, houseFiles: fallen });
    hostRead(r, /exit 126/);
  });

  test(`${name}: the host read names one line per held id, however many manifests hold it`, async () => {
    const again = JSON.stringify({ documentId: "4NMNnkMhL8jXrdJ9jamS2rUEaQDq", status: "torn", quarantinedAt: "2026-11-23T05:00:00.000Z", movedTo: "/lar/z" });
    const r = await run(shim, ["vessel", "read"], { env: { ...MOUNTS, FAKE_PS_RC: "1" }, houseFiles: { ...fallen, "hearth/vessel/quarantine-torn-snapshots-2026-11-23/4N__MNnk.1.manifest.json": again } });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout.match(/^held in quarantine: 4NMNnkMhL8jXrdJ9jamS2rUEaQDq /gm)?.length, 1, r.stdout);
  });

  test(`${name}: the host read over a house with no store says the store stands absent, never "none resting"`, async () => {
    const r = await run(shim, ["vessel", "read"], { env: { ...MOUNTS, FAKE_PS_RC: "1" } });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /^store absent: \S+\/hearth\/vessel/m);
    assert.doesNotMatch(r.stdout, /none resting/);
  });

  test(`${name}: vessel release refuses while the vessel stands paused, naming the stop`, async () => {
    const r = await run(shim, ["vessel", "release", "4NMNnkMhL8jXrdJ9jamS2rUEaQDq"], { env: { ...MOUNTS, FAKE_PAUSED_ID: "cid" } });
    assert.equal(r.status, 2, r.stderr);
    assert.match(r.stderr, /`lares vessel stop`/);
    assert.doesNotMatch(r.calls, /offline|compose .*exec/);
  });

  test(`${name}: CONTROL a CLI refusal (exit 2) from the read stays the CLI's, and no host read runs`, async () => {
    const r = await run(shim, ["vessel", "read", "nolens"], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid", FAKE_EXEC_RC: "2" }, houseFiles: fallen });
    assert.equal(r.status, 2);
    assert.doesNotMatch(r.stdout, /engine falls/);
  });

  test(`${name}: unknown vessel sub-doors are handed to the CLI`, async () => {
    for (const argv of [["vessel", "clear", "force=true"], ["vessel", "rite", "rebirth"]]) {
      const r = await run(shim, argv, { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid", FAKE_EXEC_RC: "2" } });
      assert.equal(r.status, 2, argv.join(" "));
      assert.match(r.calls, /exec (?:-e LARES_EXEC_TAG )?-T lares node packages\/lares-cli\/bin\/lares\.mjs/);
      assert.doesNotMatch(r.stderr, /no pave or wipe command/);
    }
  });

  test(`${name}: option-bearing vessel stand is validated by the CLI`, async () => {
    const argv = ["vessel", "stand", "restart=true"];
    const r = await run(shim, argv, { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid", FAKE_EXEC_RC: "2" } });
    assert.equal(r.status, 2, argv.join(" "));
    assert.match(r.calls, /exec (?:-e LARES_EXEC_TAG )?-T lares node packages\/lares-cli\/bin\/lares\.mjs vessel stand restart=true\s*$/m);
    assert.doesNotMatch(r.stderr, /takes no option through this shim/);
  });

  test(`${name}: CONTROL another vessel rite still routes to the CLI`, async () => {
    const r = await run(shim, ["vessel", "rite", "quorum"], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid" } });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.calls, /exec (?:-e LARES_EXEC_TAG )?-T lares node \S+ vessel rite quorum/);
  });

  test(`${name}: a capture path holding a quote and a dollar sign rides the override as a literal`, async () => {
    const base = await mkdtemp(join(tmpdir(), "cap-odd-"));
    const odd = join(base, "it's $HOME");
    try {
      await mkdir(odd);
      const r = await run(shim, ["up", `capture=${odd}`], { env: MOUNTS });
      assert.equal(r.status, 0, r.stderr);
      assert.ok(r.calls.includes(`source: '${odd.replaceAll("'", "''").replaceAll("$", "$$$$")}'`), r.calls);
    } finally { await rm(base, { recursive: true, force: true }); }
  });

  test(`${name}: up stands the lares service detached; down removes it`, async () => {
    assert.match((await run(shim, ["up"], { env: MOUNTS })).calls, /up -d --wait lares/);
    assert.match((await run(shim, ["down"], { env: MOUNTS })).calls, /down --remove-orphans/);
  });

  // 2026-12-21: the operator ran `lares down` before a storm and slept the laptop; the pūlama, the forge and the porch keeper ran on unnamed.
  test(`${name}: down-names-what-stands: a down beside a lit pūlama names each service and the porch keeper still standing, and the acts that stop them; an empty house says so`, async () => {
    const { hostname } = await import("node:os");
    // The harness may run the shim in its own pid namespace; pid 1 lives in every one.
    const owner = JSON.stringify({ pid: 1, host: hostname() });
    const r = await run(shim, ["down"], { env: { ...MOUNTS, FAKE_PULAMA_ID: "p1", FAKE_FORGE_ID: "f1", FAKE_SERVICES: "pulama forge-node" }, houseFiles: { "run/porch/keeper.owner": owner } });
    assert.equal(r.status, 0, r.stderr);
    const said = name === "sh" ? "still standing after this down: pulama forge-node the porch keeper; `lares rite down` rests the whole house"
      : "still standing after this down: pulama, forge-node, the porch keeper (host pid 1); to stop the rest: `kill 1`, then `lares pulama down`, then `lares down`";
    assert.ok(r.stderr.includes(said), r.stderr);
    const none = await run(shim, ["down"], { env: { ...MOUNTS }, houseFiles: { "run/porch/keeper.owner": JSON.stringify({ pid: 999999999, host: hostname() }) } });
    assert.match(none.stderr, /lares-container: the whole house stands down/, "a dead keeper's record names nothing");
    assert.doesNotMatch(none.stderr, /still standing/);
  });

  // THE CENSUS BEFORE A STOP (operator ruling R3): a stop never drops content silently.
  const STANDING = { ...MOUNTS, FAKE_RUNNING_ID: "vessel" };
  const CLEAN = "census: clean — no save waits in memory, and no carrier's reconcile failed";
  const ITEMS = "held-save  save-unbooked  doc doc-heron  2 save(s) in memory  bag notes\ncarrier  failed  lar:///ha.ka.ba/notes/pond  bag notes  island wiki";
  const stopped = (calls) => /down --remove-orphans/.test(calls);

  // THE CENSUS AWAITS ITS OWN EXEC: no count of seconds stands over it, so no clock decides what a stop would drop.
  test(`${name}: the census waits on its exec's exit, with no bound, no watch loop and no timed-out reading`, async () => {
    const text = await shimText(shim);
    assert.doesNotMatch(text, /CENSUS_WAIT_SECONDS|CensusWaitSeconds|census_timed_out|TimedOut|no answer within/);
    const at = text.search(/run_census\(\)|function RunCensus/);
    const body = text.slice(at, at + 1600);
    assert.doesNotMatch(body, /sleep |kill -TERM|kill -KILL|\.Kill\(|WaitForExit\(\$/, "the census exec gets no timed kill");
    assert.match(body, /wait "\$census_pid"|\$p\.WaitForExit\(\)/);
  });

  test(`${name}: down over a standing vessel asks the census first, and a clean answer stops it`, async () => {
    const r = await run(shim, ["down", "--timeout", "5"], { env: { ...STANDING, FAKE_CENSUS_OUTPUT: CLEAN } });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.calls, /exec (?:-e LARES_EXEC_TAG )?-T lares node packages\/lares-cli\/bin\/lares\.mjs vessel census json=false/);
    assert.ok(r.calls.indexOf("vessel census") < r.calls.indexOf("down --remove-orphans"), r.calls);
    // down's own flags still pass through.
    assert.match(r.calls, /down --remove-orphans --timeout 5/);
  });

  // AN UNASKED ENTRY NEVER HIDES: down prints each `census: unasked` line (an unnamed document's sync states alone, no content)
  // on a clean census before the stop, and beside the items on a refusal, so the person sees all that memory holds.
  const UNASKED = "census: unasked  doc doc-heads  3 save(s), 6 byte(s), held across 9 later save(s): sync states alone, peers' heads and no change, so a stop drops no content here";
  test(`${name}: down-names-unasked-lines: a clean census beside an unasked entry stops, printing each unasked line`, async () => {
    const r = await run(shim, ["down"], { env: { ...STANDING, FAKE_CENSUS_OUTPUT: CLEAN, FAKE_CENSUS_ERR: UNASKED } });
    assert.equal(r.status, 0, r.stderr);
    assert.ok(stopped(r.calls), r.calls);
    assert.ok(r.stderr.includes(UNASKED), r.stderr);
  });
  test(`${name}: down-names-unasked-lines-on-refusal: a census naming items beside an unasked entry refuses, listing the items and the unasked line`, async () => {
    const r = await run(shim, ["down"], { env: { ...STANDING, FAKE_CENSUS_OUTPUT: ITEMS, FAKE_CENSUS_ERR: `${UNASKED}\ncensus: 2 item(s) rest nowhere yet; a stop now drops them`, FAKE_CENSUS_RC: "3" } });
    assert.notEqual(r.status, 0, r.stderr);
    assert.ok(!stopped(r.calls), r.calls);
    assert.match(r.stderr, /held-save  save-unbooked  doc doc-heron/);
    assert.ok(r.stderr.includes(UNASKED), r.stderr);
  });

  // THE VESSEL'S LOG OUTLIVES THE DOWN, AS AN OUTBOX ENTRY. A down removes the container and its log with it (a captured repro
  // once lost its [wire] lines so), so down reads the last 20000 lines before the stop and, once the vessel stands down, rests
  // them as the tiddler $:/status/lares/vessel-last through the host's `lares put` (the house dark, the put queues in the one
  // outbox), naming it in one line. No drawer rests under run/. A log that cannot be read never blocks the down.
  test(`${name}: down-saves-the-vessel-log: the container's log rests through the outbox as $:/status/lares/vessel-last after the stop, named in one line; no run/ drawer; a refused read still stops`, async () => {
    const r = await run(shim, ["down"], { env: { ...STANDING, FAKE_CENSUS_OUTPUT: CLEAN, FAKE_VESSEL_LOG: "[wire] share verdict landed", FAKE_VESSEL_LOG_ERR: "[wire] stderr side" }, readFiles: ["run/vessel-last.log"] });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.calls, /^logs --tail 20000 vessel$/m);
    assert.ok(r.calls.indexOf("logs --tail") < r.calls.indexOf("down --remove-orphans"), r.calls);
    assert.ok(r.calls.indexOf("down --remove-orphans") < r.calls.indexOf("HOSTCLI put title=$:/status/lares/vessel-last file=-"), r.calls);
    assert.match(r.vesselLog ?? "", /\[wire\] share verdict landed/);
    assert.match(r.vesselLog ?? "", /\[wire\] stderr side/);
    assert.equal(r.read["run/vessel-last.log"], undefined, "no drawer of the shim's own rests under run/");
    assert.match(r.stderr, /lares-container: the vessel's log \(its last 20000 lines\) rests in the house's outbox as \$:\/status\/lares\/vessel-last; it pours at the next lares call/);
    const landed = await run(shim, ["down"], { env: { ...STANDING, FAKE_CENSUS_OUTPUT: CLEAN, FAKE_VESSEL_LOG: "[wire] x", FAKE_PUT_RC: "0" } });
    assert.match(landed.stderr, /the vessel's log \(its last 20000 lines\) landed at \$:\/status\/lares\/vessel-last/);
    const refused = await run(shim, ["down"], { env: { ...STANDING, FAKE_CENSUS_OUTPUT: CLEAN, FAKE_LOGS_RC: "1" } });
    assert.equal(refused.status, 0, refused.stderr);
    assert.match(refused.stderr, /the vessel's log could not be read; the down goes on/);
    assert.match(refused.calls, /down --remove-orphans/);
    assert.doesNotMatch(refused.calls, /HOSTCLI put/, "an unread log rests nothing");
    const none = await run(shim, ["down"], { env: { ...MOUNTS } });
    assert.doesNotMatch(none.calls, /logs --tail/, "no vessel stood, so no log is read");
    assert.doesNotMatch(none.calls, /HOSTCLI put/);
  });

  // THE CLOSING SLICE: where the vessel folds its log into records (its live log, one JSON line per event change), the down
  // rests each event's last line, one per event in the order each last changed, and names it in one line; the raw tail is
  // read only where no live log answers.
  test(`${name}: down-saves-the-closing-slice: the vessel's live log rests through the outbox as one line per event`, async () => {
    const live = [
      '{"key":"a","kind":"sealed-rest/save-unsealed","count":1,"boot":"b1"}',
      '{"key":"b","kind":"faces/skips","count":1,"boot":"b1"}',
      '{"key":"a","kind":"sealed-rest/save-unsealed","count":7,"boot":"b1"}',
    ].join("\n");
    const r = await run(shim, ["down"], { env: { ...STANDING, FAKE_CENSUS_OUTPUT: CLEAN, FAKE_VESSEL_LIVE: live, FAKE_VESSEL_LOG: "[wire] raw line" } });
    assert.equal(r.status, 0, r.stderr);
    const lines = (r.vesselLog ?? "").split("\n").filter((l) => l.trim() !== "");
    assert.deepEqual(lines, ['{"key":"b","kind":"faces/skips","count":1,"boot":"b1"}', '{"key":"a","kind":"sealed-rest/save-unsealed","count":7,"boot":"b1"}']);
    assert.doesNotMatch(r.vesselLog ?? "", /\[wire\] raw line/, "the raw tail stays unread where the live log answers");
    assert.doesNotMatch(r.calls, /^logs --tail/m);
    assert.equal(r.stderr.split("\n").filter((l) => /vessel-last/.test(l)).length, 1, r.stderr);
    assert.match(r.stderr, /lares-container: the vessel's closing slice \(2 event\(s\), one line each\) rests in the house's outbox as \$:\/status\/lares\/vessel-last/);
  });

  // THE STOP'S OWN LINES JOIN THE VESSEL'S WORDS: the closing slice reads while the vessel still stands, so it ends before the
  // stand-down speaks. Under a pūlama the vessel stops, and before its container leaves the down reads its log once more
  // and adds the lines from the LAST `graceful shutdown` line on, as printed, naming their count in one line; the whole
  // rests through the outbox after the removal. CONTROL: a stop that printed no shutdown line adds nothing and says nothing.
  test(`${name}: down-keeps-the-stand-down: the stop's own lines join the vessel's words after the stop, and they rest after the removal`, async () => {
    const underPulama = "LARES_HOUSE=@HOUSE@\nLARES_WORKSPACE=@HOUSE@/ws\n";
    const live = ['{"key":"a","kind":"sealed-rest/save-unsealed","count":7,"boot":"b1"}', '{"key":"b","kind":"faces/skips","count":1,"boot":"b1"}'].join("\n");
    const stop = [
      "[lararium] SIGTERM - graceful shutdown (durable flush; each step names itself as it opens; a second SIGTERM or `lares vessel stop cut=true` cuts a hung one - exit 75)",
      "[lararium] main replica flushed durably (main-flush 12ms)",
      "[sealed-rest] stand-down: 1 document(s) waited as the stop began; 2 save(s) leave unsealed",
      "[sealed-rest] 2 save(s) leave unsealed: 2 rest sealed-pending under the vessel's key (the next boot reads them back), 0 leave in memory alone",
    ];
    const log = ["[lararium] SIGTERM - graceful shutdown (an earlier life of this container)", "[lararium] an earlier life's flush line", "[lararium] phase → live", ...stop].join("\n");
    const fakes = { FAKE_PULAMA_ID: "p1", FAKE_RUNNING_ID: "vessel", FAKE_CENSUS_OUTPUT: CLEAN };
    const r = await run(shim, ["down"], { envFile: underPulama, env: { ...fakes, FAKE_VESSEL_LIVE: live, FAKE_VESSEL_LOG: log } });
    assert.equal(r.status, 0, r.stderr);
    const kept = (r.vesselLog ?? "").split("\n").map((l) => l.trimEnd()).filter((l) => l !== "");
    assert.deepEqual(kept, [...live.split("\n"), ...stop]);
    const at = (re) => r.calls.search(re);
    assert.ok(at(/ stop lares$/m) >= 0 && at(/ stop lares$/m) < at(/^logs --tail 2000 vessel$/m), r.calls);
    assert.ok(at(/^logs --tail 2000 vessel$/m) < at(/ rm -f lares$/m), r.calls);
    assert.ok(at(/ rm -f lares$/m) < at(/^HOSTCLI put title=\$:\/status\/lares\/vessel-last/m), r.calls);
    assert.match(r.stderr, /lares-container: the stop's own lines \(\d+, from its graceful shutdown on\) join the vessel's words/);
    const silent = await run(shim, ["down"], { envFile: underPulama, env: { ...fakes, FAKE_VESSEL_LIVE: live, FAKE_VESSEL_LOG: "[wire] no stop line here" } });
    assert.equal(silent.status, 0, silent.stderr);
    assert.deepEqual((silent.vesselLog ?? "").split("\n").filter((l) => l.trim() !== ""), live.split("\n"));
    assert.doesNotMatch(silent.stderr, /the stop's own lines/);
    assert.match(silent.calls, / rm -f lares$/m);
    // A log that cannot be read after the stop never blocks the removal.
    const refused = await run(shim, ["down"], { envFile: underPulama, env: { ...fakes, FAKE_VESSEL_LIVE: live, FAKE_LOGS_RC: "1" } });
    assert.equal(refused.status, 0, refused.stderr);
    assert.match(refused.calls, / rm -f lares$/m);
  });

  // THE HOUSE KEEPS ITSELF: where a keep workspace stands named, down runs the host's `rite keep if-due=true` while the vessel
  // still stands, before the census; a keep that refuses never blocks the down.
  const KEPT_ENVELOPE = '{"ok":true,"data":{"rite":"keep","due":true,"workspace":"house-backup"}}';
  const fakeHostCli = async (rc) => {
    const d = await mkdtemp(join(tmpdir(), "lares-keep-cli-"));
    const f = join(d, "lares");
    await writeFile(f, `#!/bin/sh\nprintf 'HOSTCLI %s\\n' "$*" >> "$CALL_LOG"\n` + PUT_RECORDER + `${rc === 0 ? `printf '%s\\n' '${KEPT_ENVELOPE}'\n` : ""}exit ${rc}\n`);
    await chmod(f, 0o755);
    return f;
  };
  test(`${name}: down-keeps-the-house-first: a named keep workspace runs rite keep if-due=true before the census`, async () => {
    const cli = await fakeHostCli(0);
    const r = await run(shim, ["down"], { env: { ...STANDING, FAKE_CENSUS_OUTPUT: CLEAN, LARES_KEEP_WORKSPACE: "house-backup", LARES_HOST_CLI: cli } });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.calls, /HOSTCLI rite keep if-due=true json=true/);
    assert.ok(r.calls.indexOf("HOSTCLI rite keep") < r.calls.indexOf("vessel census"), r.calls);
    assert.match(r.stderr, /keeping first \(rite keep if-due=true\)/, "down says up front why it takes the time a keep takes");
  });
  test(`${name}: down-goes-on-past-a-refused-keep: the keep's refusal is named and the down still stops the vessel`, async () => {
    const cli = await fakeHostCli(1);
    const r = await run(shim, ["down"], { env: { ...STANDING, FAKE_CENSUS_OUTPUT: CLEAN, LARES_KEEP_WORKSPACE: "house-backup", LARES_HOST_CLI: cli } });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stderr, /the keep did not complete/);
    assert.match(r.calls, /down --remove-orphans/);
  });
  test(`${name}: keep-leaves-its-words: a refused keep's stderr reaches the terminal and rests as $:/status/lares/keep-last through the host's put; no run/ drawer or fifo stays`, async () => {
    const d = await mkdtemp(join(tmpdir(), "lares-keep-cli-"));
    const cli = join(d, "lares");
    await writeFile(cli, `#!/bin/sh\nprintf 'HOSTCLI %s\\n' "$*" >> "$CALL_LOG"\n` + PUT_RECORDER + `printf '%s\\n' 'keep: lei-returns-spent: the hand strings one' >&2\nexit 1\n`);
    await chmod(cli, 0o755);
    const r = await run(shim, ["down"], { env: { ...STANDING, FAKE_CENSUS_OUTPUT: CLEAN, LARES_KEEP_WORKSPACE: "house-backup", LARES_HOST_CLI: cli, FAKE_PUT_RC: "0" }, readFiles: ["run/keep-last.log"] });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stderr, /lei-returns-spent: the hand strings one/);
    assert.match(r.puts["$:/status/lares/keep-last"] ?? "", /lei-returns-spent: the hand strings one/);
    assert.match(r.stderr, /the keep's words landed at \$:\/status\/lares\/keep-last/);
    assert.ok(r.calls.indexOf("HOSTCLI rite keep") < r.calls.indexOf("HOSTCLI put title=$:/status/lares/keep-last"), r.calls);
    assert.equal(r.read["run/keep-last.log"], undefined, "no drawer of the shim's own rests under run/");
  });
  test(`${name}: CONTROL down with no keep workspace named runs no keep`, async () => {
    const cli = await fakeHostCli(0);
    const r = await run(shim, ["down"], { env: { ...STANDING, FAKE_CENSUS_OUTPUT: CLEAN, LARES_HOST_CLI: cli } });
    assert.equal(r.status, 0, r.stderr);
    assert.doesNotMatch(r.calls, /HOSTCLI rite keep/);
    assert.doesNotMatch(r.stderr, /keeping first/);
  });

  test(`${name}: a census naming items refuses, listing each and the way that lands them, and stops nothing; no word is offered`, async () => {
    const r = await run(shim, ["down"], { env: { ...STANDING, FAKE_CENSUS_OUTPUT: ITEMS, FAKE_CENSUS_RC: "3" } });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /held-save {2}save-unbooked {2}doc doc-heron/);
    assert.match(r.stderr, /carrier {2}failed {2}lar:\/\/\/ha\.ka\.ba\/notes\/pond/);
    assert.match(r.stderr, name === "sh" ? /dial its pūlama and let it settle: `lares wear`, then `lares down` again/ : /dial its pūlama and let it settle: tools\/lares-container\.ps1 wear, then/);
    assert.match(r.stderr, /the vessel stands until what the census names lands/);
    assert.doesNotMatch(r.stderr + r.stdout, /accept-loss|Type /);
    assert.equal(stopped(r.calls), false, r.calls);
  });

  // THE MEASURED CASE: a restand stopped on an unsolicited peer push held unnamed. The push now rests in the vessel's inbox at
  // receipt, so the census reads clean and names it kept; the stop proceeds, naming the entry, and drops nothing.
  const KEPT = "census: kept  save-unnamed  doc 2ieLtAdTzp8jRAwUFaEDx8h3brkj  2 save(s)  bag (none mapped): at rest under the vessel's key, so a stop keeps them and the next boot carries them back";
  test(`${name}: RED down-stops-over-a-kept-push: a census clean beside a kept entry stops the vessel and names the entry`, async () => {
    const r = await run(shim, ["down"], { env: { ...STANDING, FAKE_CENSUS_OUTPUT: CLEAN, FAKE_CENSUS_ERR: KEPT } });
    assert.equal(r.status, 0, r.stderr);
    assert.ok(r.stderr.includes(KEPT), r.stderr);
    assert.doesNotMatch(r.stderr, /refuses/);
    assert.ok(stopped(r.calls), r.calls);
  });

  // THE WAY TO SETTLE READS THE VESSEL'S STATE: faces open and none worn wear one; a key not held dials the pūlama; a worn face waits.
  const NONE_WORN = "census: no face worn (h0, h1, h2 stand open): wear one (`lares wear N`), then down\ncensus: 2 item(s) rest nowhere yet; a stop now drops them";
  const HELD = '{"ok":true,"data":{"door":{"op":"custody","unlocked":true}}}';
  test(`${name}: down-names-the-wear-when-none-worn: faces open and none worn name wear N, never the dial`, async () => {
    const r = await run(shim, ["down"], { env: { ...STANDING, FAKE_CENSUS_OUTPUT: ITEMS, FAKE_CENSUS_ERR: NONE_WORN, FAKE_CENSUS_RC: "3", FAKE_CUSTODY_OUTPUT: HELD } });
    assert.equal(r.status, 2);
    assert.match(r.stderr, name === "sh" ? /wear a face and let it settle \(faces stand open and none worn\): `lares wear 0`, then `lares down` again/ : /wear a face and let it settle: tools\/lares-container\.ps1 wear N \(faces stand open and none worn\), then tools\/lares-container\.ps1 down again/);
    assert.doesNotMatch(r.stderr, /dial its pūlama/);
    assert.equal(stopped(r.calls), false, r.calls);
  });
  test(`${name}: down-waits-on-a-worn-face: a key held under a worn face names the wait alone, never the dial`, async () => {
    const r = await run(shim, ["down"], { env: { ...STANDING, FAKE_CENSUS_OUTPUT: ITEMS, FAKE_CENSUS_ERR: "census: 2 item(s) rest nowhere yet; a stop now drops them", FAKE_CENSUS_RC: "3", FAKE_CUSTODY_OUTPUT: HELD } });
    assert.equal(r.status, 2);
    assert.match(r.stderr, name === "sh" ? /let it settle: give the vessel a moment, then `lares down` again/ : /let it settle: give the vessel a moment, then tools\/lares-container\.ps1 down again/);
    assert.doesNotMatch(r.stderr, /dial its pūlama|wear N/);
  });

  test(`${name}: a census that cannot answer refuses by name, never a silent stop`, async () => {
    const r = await run(shim, ["down"], { env: { ...STANDING, FAKE_CENSUS_RC: "1", FAKE_CENSUS_ERR: "container wedged" } });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /could not answer/);
    assert.match(r.stderr, name === "sh" ? /`lares logs`, then `lares down` again/ : /lares-container\.ps1 logs, then tools\/lares-container\.ps1 down again/);
    assert.match(r.stderr, name === "sh" ? /\(what its memory held reads unknown\): `docker compose[^\n]*stop lares`/ : /docker stop <its container> \(what its memory held reads unknown\)/);
    assert.doesNotMatch(r.stderr, /container wedged/);
    assert.doesNotMatch(r.stderr, /accept-loss/);
    assert.equal(stopped(r.calls), false, r.calls);
    // An exit of zero that names no clean verdict never reads clean.
    const mute = await run(shim, ["down"], { env: { ...STANDING, FAKE_CENSUS_RC: "0" } });
    assert.equal(mute.status, 2);
    assert.equal(stopped(mute.calls), false, mute.calls);
  });

  test(`${name}: a locked hearth's census says dial first, then down, never "could not answer"`, async () => {
    const r = await run(shim, ["down"], { env: { ...STANDING, FAKE_CENSUS_RC: "2", FAKE_CENSUS_ERR: "census: vessel locked: run `lares wear`, then down" }, houseFiles: { "config/last-worn-face": "1\n" } });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /vessel locked: open it on the face it wears, `lares wear 1`, then run `lares down` again/, "closing the house turns no hat");
    assert.doesNotMatch(r.stderr, /could not answer/);
    assert.equal(stopped(r.calls), false, r.calls);
  });

  // L5 (RD4): A MOVED IMAGE NEVER RECREATES SILENTLY. `up`, or a lift, over a vessel whose image differs from the one the
  // tag names runs the down path first: the keep, the census, the refusal of a silent stop.
  const MOVED = { ...STANDING, FAKE_VESSEL_IMAGE: "sha256:old", FAKE_IMAGE_ID: "sha256:new", FAKE_CUSTODY_OUTPUT: HELD };
  test(`${name}: up-on-a-moved-image-runs-the-down-path: the census, then the stop, then the stand on the new image`, async () => {
    const cli = await fakeHostCli(0);
    const r = await run(shim, ["up"], { env: { ...MOVED, FAKE_CENSUS_OUTPUT: CLEAN, LARES_KEEP_WORKSPACE: "house-backup", LARES_HOST_CLI: cli } });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stderr, /the vessel runs image sha256:old, and lares-surface:local stands at sha256:new; the down path runs first \(keep, census\), never a silent recreate/);
    if (name === "sh") assert.doesNotMatch(r.calls, /down --remove-orphans/, "an up over a moved image stops the vessel alone");
    const keep = r.calls.indexOf("HOSTCLI rite keep"), census = r.calls.indexOf("vessel census"), stop = r.calls.search(/down --remove-orphans| stop lares/), up = r.calls.indexOf("up -d --wait lares");
    assert.ok(keep >= 0 && census > keep && stop > census && up > stop, `order keep, census, stop, up:\n${r.calls}`);
  });
  test(`${name}: up-on-a-moved-image-refuses-a-silent-stop: a census naming items stops nothing and stands nothing`, async () => {
    const r = await run(shim, ["up"], { env: { ...MOVED, FAKE_CENSUS_OUTPUT: ITEMS, FAKE_CENSUS_RC: "3" } });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /the vessel stands until what the census names lands/);
    assert.equal(stopped(r.calls), false, r.calls);
    assert.doesNotMatch(r.calls, /up -d --wait lares/);
  });
  test(`${name}: a-lift-on-a-moved-image-runs-the-down-path: a restand verdict over a moved image takes the census, never a bare restart`, async () => {
    const r = await run(shim, ["persona", "new", "0", "name=ci-face"], { env: { ...MOVED, FAKE_CENSUS_OUTPUT: CLEAN, FAKE_OBSERVE_OUTPUT: '{"data":{"standing":{"act":"restand","reason":"face lit"}}}' } });
    assert.equal(r.status, 0, r.stderr);
    assert.doesNotMatch(r.calls, /restart lares/);
    assert.ok(r.calls.indexOf("vessel census") >= 0 && r.calls.indexOf("vessel census") < r.calls.lastIndexOf("up -d --wait lares"), r.calls);
  });
  test(`${name}: CONTROL up over a vessel on the image that stands asks no census`, async () => {
    const r = await run(shim, ["up"], { env: { ...STANDING, FAKE_VESSEL_IMAGE: "sha256:same", FAKE_IMAGE_ID: "sha256:same", FAKE_CUSTODY_OUTPUT: HELD } });
    assert.equal(r.status, 0, r.stderr);
    assert.doesNotMatch(r.calls, /vessel census json=false/, "no stop census: the one census read names the mount");
    assert.equal(stopped(r.calls), false);
  });

  test(`${name}: up translates compose failure after its own error`, async () => {
    const r = await run(shim, ["up"], { env: { ...MOUNTS, FAKE_UP_RC: "1" } });
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /the vessel did not become ready — check tools\/lares-container\.sh logs; if it already runs, run up again/);
  });

  test(`${name}: a ps that fails refuses the stop`, async () => {
    const r = await run(shim, ["down"], { env: { ...MOUNTS, FAKE_PS_RC: "1" } });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /reads unknown/);
    assert.equal(stopped(r.calls), false, r.calls);
  });

  test(`${name}: CONTROL down with no vessel standing asks no census`, async () => {
    const r = await run(shim, ["down"], { env: MOUNTS });
    assert.equal(r.status, 0, r.stderr);
    assert.doesNotMatch(r.calls, /vessel census/);
    assert.ok(stopped(r.calls));
  });

  test(`${name}: on a terminal too, no typed word stops over items or an unanswered census`, { skip: !haveScript }, async () => {
    for (const env of [{ ...STANDING, FAKE_CENSUS_OUTPUT: ITEMS, FAKE_CENSUS_RC: "3" }, { ...STANDING, FAKE_CENSUS_RC: "1" }]) {
      const r = await run(shim, ["down"], { env, tty: "accept-loss\n" });
      assert.notEqual(r.status, 0, r.stdout);
      assert.doesNotMatch(r.stdout, /Type accept-loss/);
      assert.equal(stopped(r.calls), false, r.calls);
    }
  });

  test(`${name}: capture= binds read-only under /capture/<n>; a home directory whole refuses`, async () => {
    const dir = await mkdtemp(join(tmpdir(), "cap-"));
    try {
      const r = await run(shim, ["up", `capture=${dir}`], { env: MOUNTS });
      assert.match(r.calls, /target: \/capture\/1/);
      assert.match(r.calls, /read_only: true/);
      const bad = await run(shim, ["up", "capture=/home"], { env: MOUNTS });
      assert.equal(bad.status, 2);
      assert.match(bad.stderr, /home directory/);
      assert.equal(bad.calls, "");
    } finally { await rm(dir, { recursive: true, force: true }); }
  });

  test(`${name}: workspace= binds read-write under /lar/workspaces/<name>; LARES_WORKSPACES stands on every up`, async () => {
    const dir = await mkdtemp(join(tmpdir(), "ws-"));
    const other = await mkdtemp(join(tmpdir(), "ws2-"));
    try {
      const r = await run(shim, ["up", `workspace=field-notes=${dir}`], { env: { ...MOUNTS, LARES_WORKSPACES: `drafts=${other}` } });
      assert.equal(r.status, 0, r.stderr);
      assert.match(r.calls, /target: \/lar\/workspaces\/field-notes/);
      assert.match(r.calls, /target: \/lar\/workspaces\/drafts/);
      assert.doesNotMatch(r.calls, /workspaces\/field-notes\n\s+read_only/);
      const twice = await run(shim, ["up", `workspace=a=${dir}`, `workspace=a=${other}`], { env: MOUNTS });
      assert.equal(twice.status, 2);
      assert.match(twice.stderr, /binds once/);
      assert.equal(twice.calls, "");
    } finally { await rm(dir, { recursive: true, force: true }); await rm(other, { recursive: true, force: true }); }
  });

  test(`${name}: the forge shares workspace binds while capture stays on the vessel`, { skip: name !== "sh" }, async () => {
    const dir = await mkdtemp(join(tmpdir(), "shared-ws-"));
    try {
      const r = await run(shim, ["up", `capture=${dir}`, `workspace=notes=${dir}`], { env: MOUNTS });
      assert.equal(r.status, 0, r.stderr);
      const [vessel, forge] = r.calls.slice(r.calls.lastIndexOf("up -d --wait lares")).split("  forge-node:\n    volumes:");
      assert.match(vessel, /target: \/capture\/1/);
      assert.match(vessel, /target: \/lar\/workspaces\/notes/);
      assert.match(forge, /target: \/lar\/workspaces\/notes/);
      assert.doesNotMatch(forge, /target: \/capture\/1/);
    } finally { await rm(dir, { recursive: true, force: true }); }
  });

  test(`${name}: a restart keeps every LARES_WORKSPACES bind`, async () => {
    const dir = await mkdtemp(join(tmpdir(), "ws-restart-"));
    try {
      const r = await run(shim, ["persona", "new", "0", "name=ci-face"], {
        env: { ...MOUNTS, LARES_WORKSPACES: `field-notes=${dir}`, FAKE_RUNNING_ID: "cid", FAKE_OBSERVE_OUTPUT: '{"data":{"standing":{"act":"restand","reason":"face lit"}}}' },
      });
      assert.equal(r.status, 0, r.stderr);
      assert.match(r.calls, /restart lares[\s\S]*up -d --wait lares/);
      assert.match(r.calls, /target: \/lar\/workspaces\/field-notes/);
      if (name === "sh") assert.match(r.calls, /  forge-node:\n    volumes:[\s\S]*target: \/lar\/workspaces\/field-notes/);
    } finally { await rm(dir, { recursive: true, force: true }); }
  });

  test(`${name}: a workspace inside the hearth refuses by name, before docker runs; the checkout binds like any directory (rank 4j)`, async () => {
    const inCheckout = await run(shim, ["up", `workspace=tree=${join(ROOT, "tools")}`], { env: { ...MOUNTS, FAKE_RUNNING_ID: "cid", FAKE_OBSERVE_OUTPUT: '{"data":{"standing":{"act":"restand","reason":"face lit"}}}' } });
    assert.equal(inCheckout.status, 0, inCheckout.stderr);
    assert.match(inCheckout.calls, /target: \/lar\/workspaces\/tree/);
    const inHearth = await run(shim, ["up", "workspace=deep=@HOUSE@/hearth"], { env: MOUNTS });
    assert.equal(inHearth.status, 2);
    assert.match(inHearth.stderr, /inside the hearth/);
    assert.equal(inHearth.calls, "");
    const badName = await run(shim, ["up", `workspace=../x=${tmpdir()}`], { env: MOUNTS });
    assert.equal(badName.status, 2);
    assert.match(badName.stderr, /names no workspace/);
  });

  test(`${name}: a relative LARES_HOUSE refuses by name, before docker runs`, async () => {
    const r = await run(shim, ["vessel", "read"], { env: { LARES_HOUSE: "house", LARES_WORKSPACE: "/w" } });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /LARES_HOUSE \(house\) reads relative/);
    assert.equal(r.calls, "");
  });

  test(`${name}: an env file inside one of the house's binds refuses by name, before docker runs`, async () => {
    const inside = await run(shim, ["vessel", "read"], { env: { HOME: "@HOUSE@/config/operator", LARES_HOUSE: "@HOUSE@", LARES_WORKSPACE: "/w" }, envFile: "# names nothing\n" });
    assert.equal(inside.status, 2, inside.stderr);
    assert.match(inside.stderr, /sits inside LARES_HOUSE's config bind/);
    assert.equal(inside.calls, "");
    // CONTROL: an env file beside the house root, in no bind, serves.
    const beside = await run(shim, ["vessel", "read"], { env: { HOME: "@HOUSE@/operator", LARES_HOUSE: "@HOUSE@", LARES_WORKSPACE: "/w" }, envFile: "# names nothing\n" });
    assert.equal(beside.status, 0, beside.stderr);
  });

  test(`${name}: up and found make the house's bound classes before a container stands, and never the pūlama's socket directory (a named volume holds it, out of the host's reach)`, async () => {
    for (const argv of [["up"], ["found"]]) {
      const r = await run(shim, argv, { env: MOUNTS });
      // A founding with no terminal refuses after the classes stand (it reads the route inside the keeper).
      if (argv[0] === "found") assert.match(r.stderr, /the founding reads your route on a terminal/); else assert.equal(r.status, 0, r.stderr);
      assert.deepEqual(r.made, { hearth: true, sensoriums: true, faces: true, realms: true, config: true, forge: true, "pulama/socket": false });
      assert.doesNotMatch(r.stderr, /pulama\/socket/);
    }
    // UNDER ITS PŪLAMA, as every house stands: the shim makes its state directory and still no socket directory.
    const pulama = await run(shim, ["up"], { env: { ...MOUNTS, FAKE_PULAMA_STATUS: '{"op":"status","lit":true,"admitted":["sha256:feedface"],"ended":[]}' } });
    assert.equal(pulama.status, 0, pulama.stderr);
    assert.equal(pulama.made["pulama/socket"], false);
  });

  test(`${name}: a pūlama socket directory standing on the host gets named for the operator to remove, and the shim never removes it`, async () => {
    const r = await run(shim, ["up"], { env: MOUNTS, houseFiles: { "pulama/socket/pulama.sock": "" } });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stderr, /pulama\/socket mounts nowhere.*remove it by hand/);
    assert.equal(r.made["pulama/socket"], true, "the shim leaves the stale directory standing");
  });

  // THE IMAGE BUILDS THROUGH THE SHIM: a bare `docker compose build` reads no env file and fails on LARES_HOUSE.
  // L3 (RD2): IT BUILDS FROM THE COMMIT, unpacked from `git archive` in a scratch folder under the house's cache.
  test(`${name}: build runs compose build through the env file, from the commit's archive in the house's cache, baking that revision`, async () => {
    const r = await run(shim, ["build", "--no-cache"], { envFile: "LARES_HOUSE=@HOUSE@\nLARES_WORKSPACE=/w\n", checkout: "clean" });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.calls, /compose --env-file \S*\/home\/\.lares\/lares-surface\.env -f \S+ -f \S*\/house\/cache\/build-override\.\S+ build --no-cache lares forge-node/);
    assert.match(r.calls, /^GIT_REV=[0-9a-f]{40}$/m, r.calls);
    const stamped = r.calls.match(/^GIT_REV=([0-9a-f]{40})$/m)[1];
    // The override names the scratch context under the house's cache and carries the revision as a build arg.
    assert.match(r.calls, /context: '\S*\/house\/cache\/build\.[^']+'/);
    assert.ok(r.calls.includes(`GIT_REV: '${stamped}'`), r.calls);
    assert.match(r.calls, /^CTX \.\/tools\/lares-container\.(sh|ps1)$/m, "the archive unpacked into the context");
    assert.match(r.stderr, new RegExp(`building the vessel image \\(every package\\) from commit ${stamped.slice(0, 12)}`));
    assert.ok(r.stderr.includes(`stands rebuilt from ${stamped.slice(0, 12)} (revision ${stamped})`), "the done line names the revision it stamped");
    assert.doesNotMatch(r.stderr, /leaves them out/);
    assert.deepEqual(r.cacheLeft, name === "sh" ? ["lock-digests"] : [], "the scratch context and its override leave the cache; the digests of a build that stood rest there");
  });

  test(`${name}: build over a dirty checkout warns, names what it left out, builds from HEAD, and no uncommitted or untracked byte rides the image`, async () => {
    const r = await run(shim, ["build"], { env: MOUNTS, checkout: "dirty" });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.calls, /^GIT_REV=[0-9a-f]{40}$/m, "the label names the commit, never -dirty");
    assert.match(r.stderr, /the checkout holds 2 uncommitted or untracked path\(s\); the image builds from [0-9a-f]{12} and leaves them out/);
    assert.match(r.stderr, /stray-untracked\.txt/);
    assert.match(r.stderr, /lares-container\.(sh|ps1)/);
    assert.doesNotMatch(r.calls, /^CTX \.\/stray-untracked\.txt$/m);
    assert.match(r.calls, /^EDITED 0$/m, "the context carries the committed shim, not the edit");
  });

  test(`${name}: build at=<rev> builds that commit; a name that reads no commit refuses before docker builds`, async () => {
    const r = await run(shim, ["build", "at=HEAD"], { env: MOUNTS, checkout: "clean" });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.calls, /^GIT_REV=[0-9a-f]{40}$/m);
    const bad = await run(shim, ["build", "at=no-such-rev"], { env: MOUNTS, checkout: "clean" });
    assert.equal(bad.status, 2, bad.stderr);
    assert.match(bad.stderr, /build refuses: no-such-rev names no commit/);
    assert.doesNotMatch(bad.calls, / build /);
  });

  test(`${name}: RED a rite that built the host CLI from this head already builds it once; one that built another head builds again`, async (t) => {
    // One fixed date gives every scratch checkout of this test the same commit.
    const dates = ["GIT_AUTHOR_DATE", "GIT_COMMITTER_DATE"], was = dates.map((k) => process.env[k]);
    for (const k of dates) process.env[k] = "2026-12-20T00:00:00Z";
    t.after(() => dates.forEach((k, i) => { if (was[i] === undefined) delete process.env[k]; else process.env[k] = was[i]; }));
    const first = await run(shim, ["build"], { env: MOUNTS, checkout: "clean" });
    assert.equal(first.status, 0, first.stderr);
    const rev = /^GIT_REV=([0-9a-f]{40})$/m.exec(first.calls)[1];
    const again = await run(shim, ["build"], { env: { ...MOUNTS, LARES_RITE_FRESH: rev }, checkout: "clean" });
    assert.equal(again.status, 0, again.stderr);
    assert.equal(/^GIT_REV=([0-9a-f]{40})$/m.exec(again.calls)[1], rev, "the two runs read one commit");
    assert.doesNotMatch(again.calls, /PNPM /);
    assert.match(again.stderr, /the host CLI stands built from \w{12} already/);
    const other = await run(shim, ["build"], { env: { ...MOUNTS, LARES_RITE_FRESH: "0".repeat(40) }, checkout: "clean" });
    assert.match(other.calls, /PNPM --dir \S+ run --silent build:host/);
  });

  test(`${name}: build-builds-the-host: the checkout's own commit builds the host CLI after the image; another commit keeps the host's build and names both; a failed host build refuses by name`, async () => {
    const same = await run(shim, ["build"], { env: MOUNTS, checkout: "submodule" });
    assert.equal(same.status, 0, same.stderr);
    assert.match(same.calls, /PNPM --dir \S+ run --silent build:host/);
    const other = await run(shim, ["build", "at=HEAD~1"], { env: MOUNTS, checkout: "submodule" });
    assert.equal(other.status, 0, other.stderr);
    assert.doesNotMatch(other.calls, /PNPM /);
    assert.match(other.stderr, /the checkout stands at \w{12} and the image carries \w{12}, so the host CLI keeps its own build/);
    const failed = await run(shim, ["build"], { env: { ...MOUNTS, FAKE_PNPM_RC: "1" }, checkout: "clean" });
    assert.notEqual(failed.status, 0);
    assert.match(failed.stderr, /the host CLI build failed \(above\); the image stands built from \w{12}/);
  });

  // THE FORGE STANDS THROUGH A RAISE: a build rebuilds the forge's image
  // only where its own closure (Dockerfile.forge and the context inputs it reads) moved, and the up recreates a container only
  // where its own image or its own service definition moved, naming each container it raises and why.
  test(`${name}: forge-survives-raise: a build whose forge closure stands unmoved builds the vessel alone; a moved closure builds both and labels the forge`, { skip: name !== "sh" }, async () => {
    const closure = await plantedForgeClosure();
    const kept = await run(shim, ["build"], { env: { ...MOUNTS, FAKE_FORGE_CLOSURE: closure }, checkout: "forge" });
    assert.equal(kept.status, 0, kept.stderr);
    assert.match(kept.calls, / build lares$/m, kept.calls);
    assert.doesNotMatch(kept.calls, / build lares forge-node$/m);
    assert.match(kept.stderr, /the forge's own closure stands unmoved \(sha256:[0-9a-f]{12}\); its image keeps/);
    const moved = await run(shim, ["build"], { env: { ...MOUNTS, FAKE_FORGE_CLOSURE: `sha256:${"0".repeat(64)}` }, checkout: "forge" });
    assert.equal(moved.status, 0, moved.stderr);
    assert.match(moved.calls, / build lares forge-node$/m);
    assert.ok(moved.calls.includes(`FORGE_CLOSURE: '${closure}'`), moved.calls);
    assert.match(moved.stderr, /the forge's own closure moved \(sha256:0{12} -> sha256:[0-9a-f]{12}\); the forge builds too/);
    const unread = await run(shim, ["build"], { env: MOUNTS, checkout: "clean" });
    assert.match(unread.calls, / build lares forge-node$/m, "no closure reads, so the forge builds as before");
  });

  test(`${name}: forge-survives-raise: up raises the vessel and leaves a forge on its own image and definition standing, naming each container and why`, { skip: name !== "sh" }, async () => {
    const same = { FAKE_RUNNING_ID: "cid", FAKE_VESSEL_IMAGE: "sha256:feedface", FAKE_FORGE_ID: "fid", FAKE_FORGE_IMAGE: "sha256:feedface", FAKE_LARES_HASH: "h1", FAKE_LARES_TARGET_HASH: "h1", FAKE_FORGE_HASH: "f1", FAKE_FORGE_TARGET_HASH: "f1" };
    // A FORGE THAT STAYS GETS NO QUESTION: one that could answer nothing held the vessel down twelve minutes (2026-12-23).
    const kept = await run(shim, ["up"], { env: { ...MOUNTS, ...same, FAKE_FORGE_BODIES_FAIL: "no answer comes" } });
    assert.equal(kept.status, 0, kept.stderr);
    assert.doesNotMatch(kept.calls, /exec -i fid/, kept.calls);
    assert.match(kept.calls, /up -d --wait lares$/m, kept.calls);
    assert.match(kept.stderr, /raise: forge-node stands: its image unmoved \(feedface\), its service definition unmoved/);
    assert.match(kept.stderr, /raise: lares stands: its image unmoved/);
    assert.match(kept.stderr, /raise: images: unmoved lares, forge-node$/m, "the kukulu names which images moved");
    const moved = await run(shim, ["up"], { env: { ...MOUNTS, ...same, FAKE_FORGE_TARGET_HASH: "f2" } });
    assert.match(moved.calls, /up -d --wait lares forge-node$/m);
    assert.match(moved.stderr, /raise: recreates forge-node: its service definition moved/);
    const absent = await run(shim, ["up"], { env: { ...MOUNTS, ...same, FAKE_FORGE_ID: "" } });
    assert.match(absent.calls, /up -d --wait lares forge-node$/m);
    assert.match(absent.stderr, /raise: creates forge-node: no forge-node container stands/);
  });

  // THE RAISE NEVER ORPHANS A BODY (lar:///ha.ka.ba/memory/state/held-out-map/2026-12-08-forge-rebuild-orphans): the forge's own
  // bench logs, read inside the forge by the kernel's word on each pid, name the bodies working there; a forge that would
  // recreate holds while one works, and recreates on the raise after they exit. THE READER TRAVELS WITH THE RAISE (vulcan-benches):
  // the host checkout's forge-bodies pipes in on stdin, never the running forge's own /checkout; a reader that ran and failed stops
  // the raise with its cause printed, never a silent hold.
  test(`${name}: forge-holds-its-bodies: an up whose forge moved holds the forge while a body works in it, and recreates it once none does`, { skip: name !== "sh" }, async () => {
    const moved = { FAKE_RUNNING_ID: "cid", FAKE_VESSEL_IMAGE: "sha256:feedface", FAKE_FORGE_ID: "fid", FAKE_FORGE_IMAGE: "sha256:feedface", FAKE_LARES_HASH: "h1", FAKE_LARES_TARGET_HASH: "h1", FAKE_FORGE_HASH: "f1", FAKE_FORGE_TARGET_HASH: "f2" };
    const held = await run(shim, ["up"], { env: { ...MOUNTS, ...moved, FAKE_FORGE_BODIES: "bench-aaa" } });
    assert.equal(held.status, 0, held.stderr);
    assert.match(held.calls, /exec -i fid node --input-type=module -$/m, held.calls);
    assert.match(held.calls, /^stdin carried forge-bodies$/m, held.calls);
    assert.doesNotMatch(held.calls, /\/checkout\/tools/, "the raise never asks the running forge's own tree");
    assert.match(held.calls, /up -d --wait lares$/m, held.calls);
    assert.match(held.stderr, /raise: holds forge-node: its service definition moved .*1 live body works in it \(bench-aaa\)/);
    const unread = await run(shim, ["up"], { env: { ...MOUNTS, ...moved, FAKE_FORGE_BODIES_FAIL: "benches unreadable at /forge/benches: EACCES" } });
    assert.notEqual(unread.status, 0, unread.stderr);
    assert.doesNotMatch(unread.calls, / up -d --wait /, unread.calls);
    assert.match(unread.stderr, /raise stops: the live bodies inside the forge \(fid\) read unknown: forge-bodies: benches unreadable at \/forge\/benches: EACCES; nothing raised/);
    const idle = await run(shim, ["up"], { env: { ...MOUNTS, ...moved, FAKE_FORGE_BODIES: "" } });
    assert.match(idle.calls, /up -d --wait lares forge-node$/m, idle.calls);
    assert.match(idle.stderr, /raise: recreates forge-node: its service definition moved/);
  });

  // KUKULU TAKES ONE CYCLE (vulcan-benches): a raise that held the forge names `lares up forge`, which raises the forge alone by
  // the same plan once its bodies hum, touching no vessel (no down path, no keeper, no unlock), so no whole rite runs again for it.
  test(`${name}: forge-finishes-alone: up forge holds while a body works, raises the forge alone once none does, and touches no vessel`, { skip: name !== "sh" }, async () => {
    const moved = { FAKE_RUNNING_ID: "cid", FAKE_VESSEL_IMAGE: "sha256:feedface", FAKE_FORGE_ID: "fid", FAKE_FORGE_IMAGE: "sha256:feedface", FAKE_LARES_HASH: "h1", FAKE_LARES_TARGET_HASH: "h1", FAKE_FORGE_HASH: "f1", FAKE_FORGE_TARGET_HASH: "f2" };
    const held = await run(shim, ["up", "forge"], { env: { ...MOUNTS, ...moved, FAKE_FORGE_BODIES: "bench-aaa" } });
    assert.equal(held.status, 0, held.stderr);
    assert.doesNotMatch(held.calls, / up -d /, held.calls);
    assert.match(held.stderr, /no rite again: lares up forge/);
    assert.match(held.stderr, /up forge: the plan above names no forge to raise; nothing raised/);
    const done = await run(shim, ["up", "forge"], { env: { ...MOUNTS, ...moved, FAKE_FORGE_BODIES: "" } });
    assert.equal(done.status, 0, done.stderr);
    assert.match(done.calls, /up -d --wait --no-deps forge-node$/m, done.calls);
    assert.doesNotMatch(done.calls, /up -d --wait (--no-deps )?lares/m, "the vessel never raises under up forge");
    assert.doesNotMatch(done.calls, / stop lares| rm -f lares/, "no down path runs");
    assert.match(done.stderr, /up forge: the forge raises alone; the vessel stands untouched/);
  });

  // THE FLOOR TAKES IMAGE BUILDS (mandate/floor-gate-1): the compose build asks the work floor through `lares floor run`
  // (floor-in-the-wiki, RED-FIRST; the battery's door burned). A cold clone, whose host CLI stands unbuilt, builds unpaced
  // and says so, since no floor answers there yet.
  if (name === "sh") test(`${name}: build asks the floor through lares floor run around the compose build and prunes the build cache after; an unbuilt host CLI builds unpaced and says so`, async () => {
    const stub = 'import { appendFileSync } from "node:fs"; import { spawnSync } from "node:child_process";\n' +
      'const a = process.argv.slice(2); appendFileSync(process.env.CALL_LOG, `lares ${a.join(" ")}\\n`);\n' +
      'const at = a.indexOf("--"); const r = spawnSync(a[at + 1], a.slice(at + 2), { stdio: "inherit" }); process.exit(r.status ?? 1);\n';
    const asked = await run(shim, ["build"], { env: { ...MOUNTS, LARES_BIN: "@HOUSE@/floor-stub.mjs" }, houseFiles: { "floor-stub.mjs": stub }, checkout: "clean" });
    assert.equal(asked.status, 0, asked.stderr);
    assert.match(asked.stderr, /the image build asks the floor/);
    assert.match(asked.calls, /^lares floor run holder=image-build -- sh -c .* docker compose .*build lares forge-node$/m);
    assert.match(asked.calls, /^compose --env-file .*build lares forge-node$/m);
    // The cache stands whole under its budget: any prune that takes a layer costs the next build every cached step.
    assert.doesNotMatch(asked.calls, /builder prune/);
    assert.match(asked.stderr, /the build cache holds 3G of its \d+G; it stands whole/);
    assert.deepEqual(asked.cacheLeft, ["lock-digests"]);
    // Past it, the whole size counts (docker's own bounds leave shared layers out), only layers this build never used leave,
    // the download mounts stay, and the wire bill's proof leaves with the layers.
    const past = await run(shim, ["build"], { env: { ...MOUNTS, LARES_BIN: "@HOUSE@/floor-stub.mjs", FAKE_BUILD_CACHE: "65.4GB", LARES_BUILD_CACHE_BUDGET_GB: "20" }, houseFiles: { "floor-stub.mjs": stub }, checkout: "clean" });
    assert.equal(past.status, 0, past.stderr);
    assert.match(past.calls, /^builder prune --all --force --filter type=regular --filter until=\d+s$/m);
    assert.match(past.stderr, /held 65G past its 20G/);
    assert.deepEqual(past.cacheLeft, []);
    assert.doesNotMatch(asked.calls, /(^|\s)(rmi|image prune|system prune)(\s|$)/m);
    const cold = await run(shim, ["build"], { env: MOUNTS, checkout: "clean" });
    assert.equal(cold.status, 0, cold.stderr);
    assert.match(cold.stderr, /the host CLI stands unbuilt.*the image builds unpaced/);
    assert.doesNotMatch(cold.calls, /^lares floor run/m);
    assert.match(cold.calls, /GIT_REV=|build lares forge-node/);
  });

  // ONE REVISION, ONE IMAGE (raise-binds-a-vanished-image, live at 65a95e659ec8): two raises of one revision each asked the floor,
  // and the second built again once the first landed, so the tag moved to a fresh digest the first rite's halves never bound.
  if (name === "sh") test(`${name}: a build whose revision the tag took while it waited for the floor builds nothing more and keeps that image; CONTROL: a tag already on the revision before the wait builds as asked`, async () => {
    const stub = 'import { appendFileSync } from "node:fs"; import { spawnSync } from "node:child_process";\n' +
      'const a = process.argv.slice(2); appendFileSync(process.env.CALL_LOG, `lares floor-granted\\n`);\n' +
      'const at = a.indexOf("--"); const env = { ...process.env, FAKE_IMAGE_REV_LABEL: process.env.FAKE_LABEL_AFTER_FLOOR ?? "" };\n' +
      'const r = spawnSync(a[at + 1], a.slice(at + 2), { stdio: "inherit", env }); process.exit(r.status ?? 1);\n';
    const raced = await run(shim, ["build"], { env: { ...MOUNTS, LARES_BIN: "@HOUSE@/floor-stub.mjs", FAKE_LABEL_AFTER_FLOOR: "@HEAD@" }, houseFiles: { "floor-stub.mjs": stub }, checkout: "clean" });
    assert.equal(raced.status, 0, raced.stderr);
    assert.match(raced.calls, /^lares floor-granted$/m);
    assert.doesNotMatch(raced.calls, /^compose .* build /m, raced.calls);
    assert.match(raced.stderr, /lares-surface:local took the image of [0-9a-f]{12} while this build waited for the floor; that image stands, and no second build moves the tag/);
    const deliberate = await run(shim, ["build"], { env: { ...MOUNTS, LARES_BIN: "@HOUSE@/floor-stub.mjs", FAKE_IMAGE_REV_LABEL: "@HEAD@", FAKE_LABEL_AFTER_FLOOR: "@HEAD@" }, houseFiles: { "floor-stub.mjs": stub }, checkout: "clean" });
    assert.equal(deliberate.status, 0, deliberate.stderr);
    assert.match(deliberate.calls, /^compose --env-file .*build lares forge-node$/m);
    assert.doesNotMatch(deliberate.stderr, /while this build waited for the floor/);
  });

  // L4 (RD3): THE OUTGOING IMAGE KEEPS A REVISION TAG, and the standing image plus ONE rollback stand; the rest prune
  // (kīnā raise-images-accumulate: three kept tags plus the pūlama's holds left several GB per raise behind).
  test(`${name}: build tags the outgoing image lares-surface:rev-<short rev> before it moves the tag; an unlabeled one by its id; none standing tags nothing`, async () => {
    const labeled = await run(shim, ["build"], { env: { ...MOUNTS, FAKE_OUTGOING_REV: "0123456789abcdef0123456789abcdef01234567" }, checkout: "clean" });
    assert.equal(labeled.status, 0, labeled.stderr);
    assert.match(labeled.calls, /^tag lares-surface:local lares-surface:rev-0123456789ab$/m);
    assert.ok(labeled.calls.indexOf("tag lares-surface:local") < labeled.calls.indexOf(" build "), labeled.calls);
    assert.match(labeled.stderr, /the outgoing image keeps the tag lares-surface:rev-0123456789ab/);
    const unlabeled = await run(shim, ["build"], { env: { ...MOUNTS, FAKE_IMAGE_ID: "sha256:" + "9a".repeat(32) }, checkout: "clean" });
    assert.match(unlabeled.calls, /^tag lares-surface:local lares-surface:rev-unlabeled-9a9a9a9a9a9a$/m);
    const none = await run(shim, ["build"], { env: { ...MOUNTS, FAKE_NO_OUTGOING: "1" }, checkout: "clean" });
    assert.equal(none.status, 0, none.stderr);
    assert.doesNotMatch(none.calls, /^tag /m);
  });

  test(`${name}: build keeps the standing image's tags and the newest one rollback and prunes the rest, never a hand tag, an image a container runs, or the image the pūlama admitted last`, async () => {
    const id = (c) => "sha256:" + c.repeat(64);
    const tags = ["rev-aaaaaaaaaaaa", "rev-bbbbbbbbbbbb", "rev-cccccccccccc", "rev-dddddddddddd", "rev-eeeeeeeeeeee", "rev-ffffffffffff", "rev-111111111111", "keep-me", "rev-handmade", "local"];
    const info = [
      ["rev-aaaaaaaaaaaa", "2026-11-19T05:00:00Z", id("a")], ["rev-bbbbbbbbbbbb", "2026-11-18T05:00:00Z", id("b")],
      ["rev-cccccccccccc", "2026-11-17T05:00:00Z", id("c")], ["rev-dddddddddddd", "2026-11-16T05:00:00Z", id("d")],
      ["rev-eeeeeeeeeeee", "2026-11-15T05:00:00Z", id("e")], ["rev-ffffffffffff", "2026-11-14T05:00:00Z", id("f")],
      ["rev-111111111111", "2026-11-13T05:00:00Z", id("1")],
      ["keep-me", "2026-01-01T05:00:00Z", id("7")], ["rev-handmade", "2026-01-01T05:00:00Z", id("8")],
    ].map((r) => r.join(" ")).join("\n");
    const admitted = JSON.stringify({ title: "$:/lares/pulama/admitted/" + "0".repeat(64), text: JSON.stringify({ body: { act: "image-admitted", image: id("e") }, sig: "x" }) });
    const r = await run(shim, ["build"], {
      env: { ...MOUNTS, FAKE_IMAGE_ID: id("a"), FAKE_IMAGE_TAGS: tags.join("\n"), FAKE_TAG_INFO: info, FAKE_RUNNING_IMAGES: id("d") },
      checkout: "clean",
      houseFiles: { [`hearth/pulama/records/${"ab".repeat(32)}.json`]: admitted, "hearth/pulama/image": id("1") + "\n" },
    });
    assert.equal(r.status, 0, r.stderr);
    const pruned = [...r.calls.matchAll(/^rmi (\S+)$/gm)].map((m) => m[1]);
    // rev-a rides the standing image and rev-b stands as the one rollback; c and f prune.
    assert.deepEqual(pruned, ["lares-surface:rev-cccccccccccc", "lares-surface:rev-ffffffffffff"], r.calls);
    assert.ok(r.calls.indexOf(" build ") < r.calls.indexOf("rmi "), "the prune follows the build");
    assert.match(r.stderr, /pruned lares-surface:rev-ffffffffffff/);
    assert.match(r.stderr, /keeps lares-surface:rev-dddddddddddd: a container runs it/);
    assert.match(r.stderr, /keeps lares-surface:rev-eeeeeeeeeeee: the pūlama admitted it last/);
    assert.match(r.stderr, /keeps lares-surface:rev-111111111111: the image the pūlama last raised/);
    assert.doesNotMatch(r.calls, /rmi \S*(keep-me|handmade|:local)/);
    assert.doesNotMatch(r.calls, /rmi -f|pulama-main\.js unadmit/, "a prune only untags; the admission record stays");
    // A build that fails prunes nothing.
    const failed = await run(shim, ["build"], { env: { ...MOUNTS, FAKE_BUILD_RC: "1", FAKE_IMAGE_TAGS: tags.join("\n"), FAKE_TAG_INFO: info }, checkout: "clean" });
    assert.notEqual(failed.status, 0);
    assert.doesNotMatch(failed.calls, /^rmi /m);
  });

  // THE PRUNE RUNS ONCE THE RAISE LANDS (kīnā raise-images-accumulate, held in part): at the build the outgoing vessel and the
  // keeper still run their older images, so their holds keep a second rev; once the new vessel stands those holds release, and
  // the landing prune leaves the new standing image plus the one prior image alone.
  test(`${name}: RED rebuild-prunes-after-landing: after a raise only the new standing image and the prior one keep rev tags`, async () => {
    const id = (c) => "sha256:" + c.repeat(64);
    const tags = ["local", "rev-aaaaaaaaaaaa", "rev-bbbbbbbbbbbb"];
    const info = [["rev-aaaaaaaaaaaa", "2026-11-19T05:00:00Z", id("a")], ["rev-bbbbbbbbbbbb", "2026-11-18T05:00:00Z", id("b")]].map((r) => r.join(" ")).join("\n");
    const cli = await fakeHostCli(0);
    const r = await run(shim, ["rebuild"], { checkout: "clean", wornFace: 2, env: { ...KEEPER, ...STANDING, FAKE_CENSUS_OUTPUT: CLEAN, FAKE_CUSTODY_OUTPUT: HELD, FAKE_CENSUS_JSON: '{"ok":true,"data":{"facesLit":[0,2],"worn":2}}', FAKE_IMAGE_REV_LABEL: "0123456789abcdef0123456789abcdef01234567", LARES_HOST_CLI: cli,
      FAKE_IMAGE_ID: id("n"), FAKE_IMAGE_TAGS: tags.join("\n"), FAKE_TAG_INFO: info, FAKE_RUNNING_IMAGES: `${id("a")} ${id("b")}`, FAKE_RUNNING_IMAGES_AFTER_DOWN: id("n") } });
    assert.equal(r.status, 0, r.stderr);
    // At the build the outgoing vessel (a) and the keeper (b) still run; once the raise lands, b releases and prunes.
    assert.match(r.stderr, /keeps lares-surface:rev-bbbbbbbbbbbb: a container runs it/);
    assert.deepEqual([...r.calls.matchAll(/^rmi (\S+)$/gm)].map((m) => m[1]), ["lares-surface:rev-bbbbbbbbbbbb"], r.calls);
    assert.ok(r.calls.search(/up -d --wait lares/) < r.calls.indexOf("rmi "), "the prune follows the landing");
  });

  // THE PŪLAMA'S CODE CLOSURE rides the image as a label, so a vessel-only build keeps the standing pūlama.
  test(`${name}: build labels the image with the pūlama's code closure, read from the archived tree`, async () => {
    const r = await run(shim, ["build"], { env: MOUNTS, checkout: "pulama" });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.calls, /PULAMA_CLOSURE: 'sha256:[0-9a-f]{64}'/, r.calls);
    assert.match(r.stderr, /the pūlama's code closure reads sha256:[0-9a-f]{12}/);
    const bare = await run(shim, ["build"], { env: MOUNTS, checkout: "clean" });
    assert.equal(bare.status, 0, bare.stderr);
    assert.match(bare.calls, /PULAMA_CLOSURE: ''/);
    assert.match(bare.stderr, /no pūlama code closure reads from this tree/);
  });

  test(`${name}: build archives each submodule at its pinned commit, never where its checkout has moved`, async () => {
    const r = await run(shim, ["build"], { env: MOUNTS, checkout: "submodule" });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.calls, /^CTX \.\/vendor\/sub\/pinned\.txt$/m, r.calls);
    assert.doesNotMatch(r.calls, /^CTX \.\/vendor\/sub\/moved\.txt$/m);
  });

  test(`${name}: a build that fails names it, and the scratch context leaves the house's cache`, async () => {
    const r = await run(shim, ["build"], { env: { ...MOUNTS, FAKE_BUILD_RC: "1" }, checkout: "clean" });
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /the build failed/);
    assert.deepEqual(r.cacheLeft, [], "a broken build proves no lock cached");
  });

  test(`${name}: build with no checkout refuses by name, before docker builds`, async () => {
    const r = await run(shim, ["build"], { env: MOUNTS, checkout: "none" });
    assert.equal(r.status, 2, r.stderr);
    assert.match(r.stderr, /build refuses: no git checkout answers/);
    assert.doesNotMatch(r.calls, / build /);
  });

  // L7, FOLDED UNDER `lares rite kukulu`: THE RESTAND makes the image first (the house keeps standing through the build),
  // then walks keep, down (census), up and the last face worn, and names the revision, the worn face and the keep in one
  // closing line. No branch moves.
  test(`${name}: rebuild-walks-the-rite: the build from the commit, then the down path (keep, census), up, the face worn, one closing line`, async () => {
    const cli = await fakeHostCli(0);
    const r = await run(shim, ["rebuild"], { checkout: "clean", wornFace: 2, env: { ...KEEPER, ...STANDING, FAKE_CENSUS_OUTPUT: CLEAN, FAKE_CUSTODY_OUTPUT: HELD, FAKE_CENSUS_JSON: '{"ok":true,"data":{"facesLit":[0,2],"worn":2}}', FAKE_IMAGE_REV_LABEL: "0123456789abcdef0123456789abcdef01234567", LARES_KEEP_WORKSPACE: "house-backup", LARES_HOST_CLI: cli } });
    assert.equal(r.status, 0, r.stderr);
    const keep = r.calls.indexOf("HOSTCLI rite keep if-due=true"), census = r.calls.indexOf("vessel census json=false"), down = r.calls.search(/down --remove-orphans| stop lares/), build = r.calls.indexOf(" build "), up = r.calls.indexOf("up -d --wait lares");
    assert.ok(build >= 0 && keep > build && census > keep && down > census && up > down, `order build, keep, census, down, up:\n${r.calls}`);
    assert.match(r.stderr, /the house stands on revision 0123456789ab, wearing h2; keep: kept \(rite keep if-due=true\)/);
    // THE RAISE FILLS THE FORGE SHARDS AS A PLAIN `up` DOES (up-lands-the-forge-shards).
    assert.match(r.stderr, /the forge shards (?:stay unlanded \(no host node or lares on PATH\)|did not land)/);
    // THE HOST BUILDS FROM THE SAME REVISION: the checkout stands at the commit the image built, so its CLI builds after
    // the image and before the vessel stands, and the line says so.
    const host = r.calls.indexOf("PNPM --dir ");
    assert.ok(host > build && up > host, `order build, host build, up:\n${r.calls}`);
    assert.match(r.calls, /PNPM --dir \S+ run --silent build:host/);
    assert.match(r.stderr, /the host CLI builds from \w{12}, the revision the image carries/);
    assert.doesNotMatch(r.calls, /checkout|switch|pulama-main\.js (lock|light|admit)/, "no branch moves, and the lit pūlama takes no act");
    assert.equal(r.stdout, "", "the restand prints its lines on stderr alone");
  });
  test(`${name}: rebuild-stops-on-a-refused-census: the census naming items refuses, and nothing stands; the image built stays built`, async () => {
    const r = await run(shim, ["rebuild"], { checkout: "clean", env: { ...KEEPER, ...STANDING, FAKE_CENSUS_OUTPUT: ITEMS, FAKE_CENSUS_RC: "3" } });
    assert.equal(r.status, 2);
    assert.doesNotMatch(r.calls, /up -d --wait lares|down --remove-orphans/);
  });
  // KŪKULU SURVIVES A CTRL+C (gate 2): the down path's keep refused `carry-unsettled` over the same census the stop then asked,
  // and the keep never ran again. Now the restand keeps AFTER the raise once the new vessel's census reads clean, and says so.
  const keepTwice = async (first, second) => {
    const d = await mkdtemp(join(tmpdir(), "lares-keep-cli-"));
    const f = join(d, "lares");
    // A keep that kept answers the CLI's envelope naming its workspace, as `rite keep if-due=true json=true` does.
    await writeFile(f, `#!/bin/sh\nprintf 'HOSTCLI %s\\n' "$*" >> "$CALL_LOG"\n${PUT_RECORDER}if [ -e "$CALL_LOG.kept1" ]; then rc=${second}; else : > "$CALL_LOG.kept1"; rc=${first}; fi\n[ "$rc" -ne 0 ] || printf '%s\\n' '${KEPT_ENVELOPE}'\nexit $rc\n`);
    await chmod(f, 0o755);
    return f;
  };
  test(`${name}: rebuild-keeps-after-the-raise: a keep that refused before the down runs again after the up once the census reads clean, and the closing line names it; CONTROL: a keep that kept before the down runs once`, async () => {
    const env = { ...STANDING, FAKE_CENSUS_OUTPUT: CLEAN, FAKE_CUSTODY_OUTPUT: HELD, FAKE_IMAGE_REV_LABEL: "0123456789abcdef0123456789abcdef01234567", LARES_KEEP_WORKSPACE: "house-backup" };
    const r = await run(shim, ["rebuild"], { checkout: "clean", env: { ...KEEPER, ...env, LARES_HOST_CLI: await keepTwice(1, 0) } });
    assert.equal(r.status, 0, r.stderr);
    const lines = r.calls.split("\n");
    const keeps = lines.flatMap((l, i) => (/HOSTCLI rite keep if-due=true/.test(l) ? [i] : []));
    const up = lines.findIndex((l) => /up -d --wait lares/.test(l));
    assert.equal(keeps.length, 2, r.calls);
    assert.ok(keeps[0] < up && keeps[1] > up, `the second keep follows the up:\n${r.calls}`);
    assert.ok(lines.findLastIndex((l) => /vessel census json=false/.test(l)) > up, `the census after the up asks before the keep:\n${r.calls}`);
    assert.match(r.stderr, /a keep rests owed from before this raise; the new vessel's census reads clean, so the keep runs now/);
    assert.match(r.stderr, /keep: kept after the raise \(rite keep if-due=true\)/);
    const once = await run(shim, ["rebuild"], { checkout: "clean", env: { ...KEEPER, ...env, LARES_HOST_CLI: await keepTwice(0, 0) } });
    assert.equal(once.status, 0, once.stderr);
    assert.equal(once.calls.split("\n").filter((l) => /HOSTCLI rite keep/.test(l)).length, 1, once.calls);
    assert.match(once.stderr, /keep: kept \(rite keep if-due=true\)/);
  });
  test(`${name}: rebuild-defers-the-keep-past-an-unsettled-census: a census after the raise that still names items keeps nothing and names the deferral, never silently`, async () => {
    const r = await run(shim, ["rebuild"], { checkout: "clean", env: { ...KEEPER, ...STANDING, FAKE_CENSUS_OUTPUT: CLEAN, FAKE_CENSUS_AFTER: ITEMS, FAKE_CENSUS_AFTER_RC: "3", FAKE_CUSTODY_OUTPUT: HELD, FAKE_IMAGE_REV_LABEL: "0123456789abcdef0123456789abcdef01234567", LARES_KEEP_WORKSPACE: "house-backup", LARES_HOST_CLI: await keepTwice(1, 0) } });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.calls.split("\n").filter((l) => /HOSTCLI rite keep/.test(l)).length, 1, r.calls);
    assert.match(r.stderr, /keep: deferred: the census after the raise still names what rests nowhere yet; `lares rite keep` keeps once it reads clean/);
  });
  test(`${name}: down-names-a-held-saves-only-census-plainly: before the refusal, a census of held saves alone says so (how many, that no carrier or untracked file waits, that the way on lands them); CONTROL: a census with a carrier says nothing of the kind`, async () => {
    const held = "held-save  save-unbooked  doc doc-heron  2 save(s) in memory  bag notes\nheld-save  save-unmapped  doc doc-wren  1 save(s) in memory  bag (none mapped)";
    const r = await run(shim, ["down"], { env: { ...STANDING, FAKE_CENSUS_OUTPUT: held, FAKE_CENSUS_RC: "3" } });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /the census names held saves alone \(2 documents\): each a save the sealed rest keeps in memory alone until a session books it in this vessel; no carrier and no untracked file waits; the way on below lands them/);
    assert.ok(r.stderr.indexOf("held saves alone") < r.stderr.indexOf("The way on:"), r.stderr);
    const mixed = await run(shim, ["down"], { env: { ...STANDING, FAKE_CENSUS_OUTPUT: ITEMS, FAKE_CENSUS_RC: "3" } });
    assert.doesNotMatch(mixed.stderr, /held saves alone/);
  });
  test(`${name}: rebuild-image-names-when-the-offer-rested: an offer naming the image carries its time (UTC) in the reading; CONTROL: none resting names none`, async () => {
    const r = await run(shim, ["rebuild", "image=true"], { checkout: "clean", houseFiles: { "config/kukulu-offer.json": '{"vouch":[{"body":{"image":"sha256:new"}}]}\n' }, env: { ...STANDING, FAKE_IMAGE_ID: "sha256:new", FAKE_VESSEL_IMAGE: "sha256:old" } });
    assert.equal(r.status, 0, r.stderr);
    const reading = JSON.parse(r.stdout.trim().split("\n").at(-1));
    assert.equal(reading.offer, true);
    assert.match(reading.offerAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
  });
  // THE SECOND READ (gate 2): an offer carries an image only by its vouch's own `image` field, never a digest that merely
  // begins another; the keep a down left owed persists across invocations; and under the rite the keep waits for the landing.
  test(`${name}: RED offer-outlives-no-image: an offer resting over another image than the tag holds goes at the stage, named; CONTROL: one over the tag's image stays`, async () => {
    const stale = await run(shim, ["rebuild", "image=true"], { checkout: "clean", readFiles: ["config/kukulu-offer.json"], houseFiles: { "config/kukulu-offer.json": '{"vouch":[{"body":{"image":"sha256:old"}}]}\n' }, env: { ...STANDING, FAKE_IMAGE_ID: "sha256:new", FAKE_VESSEL_IMAGE: "sha256:old" } });
    assert.equal(stale.status, 0, stale.stderr);
    assert.equal(stale.read["config/kukulu-offer.json"], undefined, "the stale offer went");
    assert.match(stale.stderr, /the kūkulu offer that rested vouches for another image than \S+ holds \(sha256:new\); it owned nothing for the next vessel, and it goes/);
    assert.equal(JSON.parse(stale.stdout.trim().split("\n").at(-1)).offer, false);
    const kept = await run(shim, ["rebuild", "image=true"], { checkout: "clean", readFiles: ["config/kukulu-offer.json"], houseFiles: { "config/kukulu-offer.json": '{"vouch":[{"body":{"image":"sha256:new"}}]}\n' }, env: { ...STANDING, FAKE_IMAGE_ID: "sha256:new", FAKE_VESSEL_IMAGE: "sha256:old" } });
    assert.equal(kept.status, 0, kept.stderr);
    assert.match(kept.read["config/kukulu-offer.json"], /sha256:new/);
  });
  test(`${name}: offer-carries-the-image-by-its-field: an offer naming a longer digest that begins with the image's carries none of it`, async () => {
    const r = await run(shim, ["rebuild", "image=true"], { checkout: "clean", houseFiles: { "config/kukulu-offer.json": '{"vouch":[{"body":{"image":"sha256:newer"}}]}\n' }, env: { ...STANDING, FAKE_IMAGE_ID: "sha256:new", FAKE_VESSEL_IMAGE: "sha256:old" } });
    assert.equal(r.status, 0, r.stderr);
    const reading = JSON.parse(r.stdout.trim().split("\n").at(-1));
    assert.equal(reading.offer, false);
    assert.equal("offerAt" in reading, false);
  });
  test(`${name}: keep-owed-persists: a down whose keep refused leaves run/keep-owed; the next raise from a down vessel (a Ctrl+C at the light stopped the last) keeps once the census reads clean and clears the mark; CONTROL: a keep that kept leaves no mark`, async () => {
    const owed = await run(shim, ["down"], { env: { ...STANDING, FAKE_CENSUS_OUTPUT: CLEAN, LARES_KEEP_WORKSPACE: "house-backup", LARES_HOST_CLI: await keepTwice(1, 1) } });
    assert.equal(owed.status, 0, owed.stderr);
    assert.equal(owed.keepOwed, true);
    const later = await run(shim, ["rebuild"], { checkout: "clean", houseFiles: { "run/keep-owed": "" }, env: { ...KEEPER, ...MOUNTS, FAKE_CENSUS_OUTPUT: CLEAN, FAKE_CUSTODY_OUTPUT: HELD, FAKE_IMAGE_REV_LABEL: "0123456789abcdef0123456789abcdef01234567", LARES_KEEP_WORKSPACE: "house-backup", LARES_HOST_CLI: await keepTwice(0, 0) } });
    assert.equal(later.status, 0, later.stderr);
    assert.match(later.calls, /HOSTCLI rite keep if-due=true/);
    assert.match(later.stderr, /keep: kept after the raise \(rite keep if-due=true\)/);
    assert.equal(later.keepOwed, false);
    const kept = await run(shim, ["down"], { env: { ...STANDING, FAKE_CENSUS_OUTPUT: CLEAN, LARES_KEEP_WORKSPACE: "house-backup", LARES_HOST_CLI: await keepTwice(0, 0) } });
    assert.equal(kept.keepOwed, false);
  });
  test(`${name}: keep-after-landing: under the rite (rebuild keep-after-landing=true) the raise keeps nothing after the up and names the keep owed; the keep-owed verb then keeps once the census reads clean and clears the mark, or names the deferral and keeps the mark`, async () => {
    const env = { ...STANDING, FAKE_CENSUS_OUTPUT: CLEAN, FAKE_CUSTODY_OUTPUT: HELD, FAKE_IMAGE_REV_LABEL: "0123456789abcdef0123456789abcdef01234567", LARES_KEEP_WORKSPACE: "house-backup", FAKE_RECEIPTS: '{"ok":true,"data":{"rite":"kukulu","standing":[],"pending":[],"offer":null}}' };
    const r = await run(shim, ["rebuild", "keep-after-landing=true"], { checkout: "clean", env: { ...KEEPER, ...env, LARES_HOST_CLI: await keepTwice(1, 0) } });
    assert.equal(r.status, 0, r.stderr);
    assert.doesNotMatch(r.calls, /HOSTCLI rite keep/, "the house stands before any keep pushes");
    assert.match(r.calls, /vessel census/, "the stop still reads what it would drop");
    assert.match(r.stderr, /keep: owed; it runs after the rite lands its halves/);
    assert.equal(r.keepOwed, true);
    const unnamed = await run(shim, ["rebuild", "keep-after-landing=true"], { checkout: "clean", env: { ...KEEPER, ...env, LARES_KEEP_WORKSPACE: "", LARES_HOST_CLI: await keepTwice(0, 0) } });
    assert.equal(unnamed.status, 0, unnamed.stderr);
    assert.equal(unnamed.keepOwed, false, "a house that names no workspace owes no keep");
    const after = await run(shim, ["keep-owed"], { houseFiles: { "run/keep-owed": "" }, env: { ...env, LARES_HOST_CLI: await keepTwice(0, 0) } });
    assert.equal(after.status, 0, after.stderr);
    assert.match(after.calls, /HOSTCLI rite keep if-due=true/);
    assert.match(after.stderr, /keep: kept after the raise \(rite keep if-due=true\)/);
    assert.equal(after.keepOwed, false);
    const deferred = await run(shim, ["keep-owed"], { houseFiles: { "run/keep-owed": "" }, env: { ...env, FAKE_CENSUS_OUTPUT: ITEMS, FAKE_CENSUS_RC: "3", LARES_HOST_CLI: await keepTwice(0, 0) } });
    assert.equal(deferred.status, 0, deferred.stderr);
    assert.doesNotMatch(deferred.calls, /HOSTCLI rite keep/);
    assert.match(deferred.stderr, /keep: deferred: the census after the raise still names what rests nowhere yet/);
    assert.equal(deferred.keepOwed, true);
    const none = await run(shim, ["keep-owed"], { env: { ...env, LARES_HOST_CLI: await keepTwice(0, 0) } });
    assert.equal(none.status, 0, none.stderr);
    assert.doesNotMatch(none.calls, /HOSTCLI|vessel census/);
  });
  // THE THIRD READ (gate 2): an owed keep waits for the landing. `keep-owed` refuses while any kūkulu half rests unlanded (or the
  // debt reads nowhere), keeping the mark; under the rite the down path keeps nothing while a mark is owed; a raise reports the
  // image its vessel runs.
  test(`${name}: keep-owed-waits-for-the-landing: a half resting unlanded, or a debt read that fails, keeps nothing and keeps the mark; under the rite a down with a mark owed keeps nothing before the landing`, async () => {
    const env = { ...STANDING, FAKE_CENSUS_OUTPUT: CLEAN, FAKE_CUSTODY_OUTPUT: HELD, FAKE_IMAGE_REV_LABEL: "0123456789abcdef0123456789abcdef01234567", LARES_KEEP_WORKSPACE: "house-backup" };
    const pending = '{"ok":true,"data":{"rite":"kukulu","standing":[],"pending":[{"tessera":"' + "c".repeat(64) + '","group":"g","branch":"main","head":"a"}],"offer":null}}';
    for (const extra of [{ FAKE_RECEIPTS: pending }, { FAKE_RECEIPTS: "", FAKE_RECEIPTS_RC: "2" }]) {
      const waits = await run(shim, ["keep-owed"], { houseFiles: { "run/keep-owed": "" }, env: { ...env, ...extra, LARES_HOST_CLI: await keepTwice(0, 0) } });
      assert.equal(waits.status, 0, waits.stderr);
      assert.doesNotMatch(waits.calls, /HOSTCLI rite keep/);
      assert.match(waits.stderr, /keep: owed; a kūkulu half rests unlanded \(or the debt reads nowhere\), so the keep waits for `lares rite kukulu` to land it/);
      assert.equal(waits.keepOwed, true);
    }
    const r = await run(shim, ["rebuild", "keep-after-landing=true"], { checkout: "clean", houseFiles: { "run/keep-owed": "" }, env: { ...KEEPER, ...env, LARES_HOST_CLI: await keepTwice(0, 0) } });
    assert.equal(r.status, 0, r.stderr);
    assert.doesNotMatch(r.calls, /HOSTCLI rite keep/);
    assert.match(r.stderr, /the keep waits for the rite's landing/);
    assert.equal(r.keepOwed, true);
  });
  test(`${name}: keep-owed-names-a-face: the debt read names the face last worn (face 0, the keep's face, where none rests remembered), so a house with several faces open answers; a read that refuses names "wear a face"`, async () => {
    const env = { ...STANDING, FAKE_CENSUS_OUTPUT: CLEAN, FAKE_CUSTODY_OUTPUT: HELD, LARES_KEEP_WORKSPACE: "house-backup", FAKE_RECEIPTS: '{"ok":true,"data":{"pending":[]}}' };
    const none = await run(shim, ["keep-owed"], { houseFiles: { "run/keep-owed": "" }, env: { ...env, LARES_HOST_CLI: await keepTwice(0, 0) } });
    assert.match(none.calls, /rite receipts rite=kukulu face=0 json=true/);
    const worn = await run(shim, ["keep-owed"], { houseFiles: { "run/keep-owed": "", "config/last-worn-face": "2\n" }, env: { ...env, LARES_HOST_CLI: await keepTwice(0, 0) } });
    assert.match(worn.calls, /rite receipts rite=kukulu face=2 json=true/);
    const refused = await run(shim, ["keep-owed"], { houseFiles: { "run/keep-owed": "" }, env: { ...env, FAKE_RECEIPTS: "", FAKE_RECEIPTS_RC: "2", LARES_HOST_CLI: await keepTwice(0, 0) } });
    assert.match(refused.stderr, /the debt read refused \(with several faces open and none worn, wear a face: `lares wear N`\)/);
    assert.equal(refused.keepOwed, true);
  });
  test(`${name}: keep-owed-reads-the-debt-whole (the fourth read): a debt read that exits non-zero waits even where its output names no pending half; a keep that resolves no workspace keeps the mark`, async () => {
    const env = { ...STANDING, FAKE_CENSUS_OUTPUT: CLEAN, FAKE_CUSTODY_OUTPUT: HELD, LARES_KEEP_WORKSPACE: "house-backup" };
    const masked = await run(shim, ["keep-owed"], { houseFiles: { "run/keep-owed": "" }, env: { ...env, FAKE_RECEIPTS: '{"ok":true,"data":{"pending":[]}}', FAKE_RECEIPTS_RC: "2", LARES_HOST_CLI: await keepTwice(0, 0) } });
    assert.doesNotMatch(masked.calls, /HOSTCLI rite keep/);
    assert.equal(masked.keepOwed, true);
    const d = await mkdtemp(join(tmpdir(), "lares-keep-cli-"));
    const none = join(d, "lares");
    await writeFile(none, `#!/bin/sh\nprintf 'HOSTCLI %s\\n' "$*" >> "$CALL_LOG"\n${PUT_RECORDER}printf '%s\\n' '{"ok":true,"data":{"rite":"keep","due":false,"workspace":null,"why":"no keep workspace named"}}'\nexit 0\n`);
    await chmod(none, 0o755);
    const nothing = await run(shim, ["keep-owed"], { houseFiles: { "run/keep-owed": "" }, env: { ...env, FAKE_RECEIPTS: '{"ok":true,"data":{"pending":[]}}', LARES_HOST_CLI: none } });
    assert.match(nothing.calls, /HOSTCLI rite keep if-due=true/);
    assert.equal(nothing.keepOwed, true);
    assert.match(nothing.stderr, /keep: no keep workspace resolved, so nothing kept; the keep stays owed/);
  });
  test(`${name}: keep-clears-on-a-real-keep (the fifth read): a keep that exits zero with no answer, or an answer that reads as no envelope naming its workspace, keeps the mark; CONTROL: the envelope naming the workspace clears it`, async () => {
    const env = { ...STANDING, FAKE_CENSUS_OUTPUT: CLEAN, FAKE_CUSTODY_OUTPUT: HELD, LARES_KEEP_WORKSPACE: "house-backup", FAKE_RECEIPTS: '{"ok":true,"data":{"pending":[]}}' };
    for (const out of ["", "kept, probably", '{"ok":true,"data":{"rite":"keep","workspace":""}}', '{"ok":false,"data":{"workspace":"house-backup"}}', '{"ok":true,"data":{"workspace":"house-backup"', '{"ok":true,"note":"x","data":{"workspace":7},"also":{"workspace":"house-backup"}}', '{"ok":1,"data":{"workspace":"house-backup"}}', '[{"ok":true,"data":{"workspace":"house-backup"}}]', '{"ok":true,"data":{"workspace":"house-backup",},}', '{"ok":true,"n":NaN,"data":{"workspace":"house-backup"}}', '{"ok":true,"data":["house-backup"]}']) {
      const d = await mkdtemp(join(tmpdir(), "lares-keep-cli-"));
      const cli = join(d, "lares");
      await writeFile(cli, `#!/bin/sh\nprintf 'HOSTCLI %s\\n' "$*" >> "$CALL_LOG"\n${PUT_RECORDER}printf '%s\\n' '${out}'\nexit 0\n`);
      await chmod(cli, 0o755);
      const r = await run(shim, ["keep-owed"], { houseFiles: { "run/keep-owed": "" }, env: { ...env, LARES_HOST_CLI: cli } });
      assert.match(r.calls, /HOSTCLI rite keep if-due=true/);
      assert.equal(r.keepOwed, true, JSON.stringify(out));
      assert.match(r.stderr, /keep: the keep answered no envelope naming its workspace, so nothing reads kept; the keep stays owed|keep: no keep workspace resolved/);
    }
    const kept = await run(shim, ["keep-owed"], { houseFiles: { "run/keep-owed": "" }, env: { ...env, LARES_HOST_CLI: await fakeHostCli(0) } });
    assert.equal(kept.keepOwed, false);
  });
  test(`${name}: keep-marks-owed-on-the-first-failed-read (the eighth read): with no mark yet, a keep reply that reads as no real keep WRITES keep-owed; in sh a python3 that answers 127 (absent) names itself and marks the keep owed`, async () => {
    const env = { ...STANDING, FAKE_CENSUS_OUTPUT: CLEAN, LARES_KEEP_WORKSPACE: "house-backup" };
    for (const out of ["", '{"ok":1,"data":{"workspace":"house-backup"}}', '{"ok":true,"data":{"workspace":null}}']) {
      const d = await mkdtemp(join(tmpdir(), "lares-keep-cli-"));
      const cli = join(d, "lares");
      await writeFile(cli, `#!/bin/sh\nprintf 'HOSTCLI %s\\n' "$*" >> "$CALL_LOG"\n${PUT_RECORDER}printf '%s\\n' '${out}'\nexit 0\n`);
      await chmod(cli, 0o755);
      const r = await run(shim, ["down"], { env: { ...env, LARES_HOST_CLI: cli } });
      assert.equal(r.status, 0, r.stderr);
      assert.equal(r.keepOwed, true, JSON.stringify(out));
    }
    if (name === "sh") {
      const d = await mkdtemp(join(tmpdir(), "lares-keep-py-"));
      await writeFile(join(d, "python3"), "#!/bin/sh\nexit 127\n");
      await chmod(join(d, "python3"), 0o755);
      const r = await run(shim, ["down"], { env: { ...env, LARES_HOST_CLI: await fakeHostCli(0), PATH: `${d}:${process.env.PATH}` } });
      assert.equal(r.status, 0, r.stderr);
      assert.equal(r.keepOwed, true);
      assert.match(r.stderr, /python3 answers nowhere on this host, so the keep's answer reads unread; the keep stays owed/);
    }
  });
  test(`${name}: vessel-image-fails-loud (the fourth read): an inspect that fails exits non-zero and prints nothing, never a digest`, async () => {
    const r = await run(shim, ["vessel-image"], { env: { ...STANDING, FAKE_VESSEL_IMAGE: "sha256:" + "ee".repeat(32), FAKE_VESSEL_INSPECT_RC: "1" } });
    assert.notEqual(r.status, 0);
    assert.equal(r.stdout.trim(), "");
  });
  test(`${name}: vessel-image-reads-the-running-image: it prints the image the running vessel runs, by digest; none running prints nothing`, async () => {
    const r = await run(shim, ["vessel-image"], { env: { ...STANDING, FAKE_VESSEL_IMAGE: "sha256:" + "ee".repeat(32) } });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout.trim(), "sha256:" + "ee".repeat(32));
    const none = await run(shim, ["vessel-image"], { env: MOUNTS });
    assert.equal(none.status, 0, none.stderr);
    assert.equal(none.stdout.trim(), "");
  });
  test(`${name}: rebuild-takes-at-or-prior: at=<rev> builds that commit; an unread key, prior=true beside at=, or a stray word, refuses before anything moves`, async () => {
    const at = await run(shim, ["rebuild", "at=HEAD"], { checkout: "clean", env: { ...KEEPER, ...MOUNTS, FAKE_CUSTODY_OUTPUT: HELD } });
    assert.equal(at.status, 0, at.stderr);
    assert.match(at.calls, /^GIT_REV=[0-9a-f]{40}$/m);
    for (const argv of [["rebuild", "resume=true"], ["rebuild", "prior=true", "at=HEAD"], ["rebuild", "now"]]) {
      const bad = await run(shim, argv, { checkout: "clean", env: MOUNTS });
      assert.equal(bad.status, 2, bad.stderr);
      assert.equal(bad.calls, "", bad.calls);
    }
  });
  // THE RESTAND READS WHERE THE HOUSE STANDS: an image the tag holds at the revision builds nothing, and a vessel already on
  // it stays standing (no keep, no census, no down, no up); the closing line still names the house.
  test(`${name}: rebuild-reads-the-house: the image at HEAD builds nothing, and a vessel on it stays standing; CONTROL: a vessel on another image takes the down path and up`, async () => {
    const quiet = await run(shim, ["rebuild"], { checkout: "clean", wornFace: 2, env: { ...KEEPER, ...STANDING, FAKE_IMAGE_REV_LABEL: "@HEAD@", FAKE_IMAGE_ID: "sha256:new", FAKE_VESSEL_IMAGE: "sha256:new", FAKE_CUSTODY_OUTPUT: HELD, FAKE_CENSUS_JSON: '{"ok":true,"data":{"facesLit":[0,2],"worn":2}}' } });
    assert.equal(quiet.status, 0, quiet.stderr);
    assert.doesNotMatch(quiet.calls, / build |vessel census json=false|down --remove-orphans|up -d --wait lares/);
    assert.match(quiet.stderr, /holds the image of \w{12} already; no build/);
    assert.match(quiet.stderr, /the vessel runs sha256:new already and stays standing/);
    assert.match(quiet.stderr, /the house stands on revision \w{12}, wearing h2; keep: the vessel stayed standing, so no keep ran/);
    const moved = await run(shim, ["rebuild"], { checkout: "clean", env: { ...KEEPER, ...STANDING, FAKE_IMAGE_REV_LABEL: "@HEAD@", FAKE_IMAGE_ID: "sha256:new", FAKE_VESSEL_IMAGE: "sha256:old", FAKE_CENSUS_OUTPUT: CLEAN, FAKE_CUSTODY_OUTPUT: HELD } });
    assert.equal(moved.status, 0, moved.stderr);
    assert.doesNotMatch(moved.calls, / build /);
    assert.match(moved.calls, /vessel census json=false[\s\S]*(down --remove-orphans| stop lares)[\s\S]*up -d --wait lares/);
    // THE FORGE STANDS THROUGH A RAISE (forge-survives-raise): the raise stops the vessel alone, never the project.
    if (name === "sh") {
      assert.match(moved.calls, / stop lares\n[\s\S]* rm -f lares\n/);
      assert.doesNotMatch(moved.calls, /down --remove-orphans/);
    }
  });
  // A KEPT IMAGE STANDS AGAIN WITH NO BUILD: a revision whose `rev-<12 hex>` tag still stands takes the tag back (the outgoing
  // image keeps its own tag first), and `prior=true` names the newest kept image the tag does not hold now.
  test(`${name}: rebuild-takes-a-kept-image: a kept rev tag at the revision takes the tag (no build); prior=true reads the newest kept image before the one that stands; none kept refuses before anything moves`, async () => {
    const kept = await run(shim, ["rebuild", "image=true", "at=HEAD"], { checkout: "clean", env: { ...MOUNTS, FAKE_IMAGE_REV_LABEL: "0123456789abcdef0123456789abcdef01234567", FAKE_OUTGOING_REV: "0123456789abcdef0123456789abcdef01234567", FAKE_KEPT_LABEL: "@HEAD@", FAKE_IMAGE_ID: "sha256:new" } });
    assert.equal(kept.status, 0, kept.stderr);
    assert.doesNotMatch(kept.calls, / build /);
    const lines = kept.calls.split("\n");
    const outgoing = lines.findIndex((l) => /^tag lares-surface:local lares-surface:rev-0123456789ab$/.test(l));
    const back = lines.findIndex((l) => /^tag lares-surface:rev-[0-9a-f]{12} lares-surface:local$/.test(l));
    assert.ok(outgoing >= 0 && back > outgoing, `the outgoing image keeps its tag, then the kept one takes the tag:\n${kept.calls}`);
    assert.match(kept.stderr, /now holds the kept image lares-surface:rev-[0-9a-f]{12}; no build/);
    // A KEPT TAG MOVED IS A RAISE LANDED TOO: the tags prune to the standing image and one rollback, after the tag moves.
    const kinfo = "rev-@HEAD12@ 2026-11-19T00:00:00Z sha256:new\nrev-0123456789ab 2026-11-18T00:00:00Z sha256:out\nrev-cccccccccccc 2026-11-10T00:00:00Z sha256:ccc";
    const kprune = await run(shim, ["rebuild", "image=true", "at=HEAD"], { checkout: "clean", env: { ...MOUNTS, FAKE_IMAGE_REV_LABEL: "0123456789abcdef0123456789abcdef01234567", FAKE_OUTGOING_REV: "0123456789abcdef0123456789abcdef01234567", FAKE_KEPT_LABEL: "@HEAD@", FAKE_IMAGE_ID: "sha256:new", FAKE_IMAGE_TAGS: "local\nrev-@HEAD12@\nrev-0123456789ab\nrev-cccccccccccc", FAKE_TAG_INFO: kinfo } });
    assert.equal(kprune.status, 0, kprune.stderr);
    assert.deepEqual([...kprune.calls.matchAll(/^rmi (\S+)$/gm)].map((m) => m[1]), ["lares-surface:rev-cccccccccccc"], kprune.calls);
    assert.ok(kprune.calls.indexOf("lares-surface:local\n") < kprune.calls.indexOf("rmi "), "the prune follows the tag's move");
    const prior = await run(shim, ["rebuild", "image=true", "prior=true"], { checkout: "clean", env: { ...MOUNTS, FAKE_IMAGE_ID: "sha256:new", FAKE_IMAGE_TAGS: "local\nrev-@HEAD12@\nrev-bbbbbbbbbbbb", FAKE_TAG_INFO: "rev-@HEAD12@ 2026-11-19T00:00:00Z sha256:old\nrev-bbbbbbbbbbbb 2026-11-20T00:00:00Z sha256:new", FAKE_KEPT_LABEL: "@HEAD@", FAKE_IMAGE_REV_LABEL: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb" } });
    assert.equal(prior.status, 0, prior.stderr);
    assert.match(prior.calls, /^tag lares-surface:rev-[0-9a-f]{12} lares-surface:local$/m);
    const reading = JSON.parse(prior.stdout.trim().split("\n").at(-1));
    assert.match(reading.revision, /^[0-9a-f]{40}$/);
    assert.equal(reading.how, "kept");
    const none = await run(shim, ["rebuild", "prior=true"], { checkout: "clean", env: { ...MOUNTS, FAKE_IMAGE_TAGS: "local" } });
    assert.equal(none.status, 2);
    assert.match(none.stderr, /rebuild prior=true finds no kept image before the one lares-surface:local holds/);
    assert.doesNotMatch(none.calls, / build |^tag |down --remove-orphans|up -d --wait lares/m);
  });
  test(`${name}: rebuild-image-prints-the-reading: image=true makes the image and prints one JSON line on stdout (where the house stands), moving no vessel`, async () => {
    const r = await run(shim, ["rebuild", "image=true"], { checkout: "clean", env: { ...KEEPER, ...STANDING, FAKE_IMAGE_ID: "sha256:new", FAKE_VESSEL_IMAGE: "sha256:old" } });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.calls, / build /);
    assert.doesNotMatch(r.calls, /vessel census json=false|down --remove-orphans|up -d --wait lares/);
    const out = r.stdout.trim().split("\n");
    assert.equal(out.length, 1, r.stdout);
    const reading = JSON.parse(out[0]);
    assert.match(reading.revision, /^[0-9a-f]{40}$/);
    assert.deepEqual({ ...reading, revision: "R" }, { op: "rebuild-image", revision: "R", image: "sha256:new", how: "built", vessel: "standing", current: false, pulama: "closure-level", lit: true, admitted: true, offer: false });
  });

  test(`${name}: the usage line names build and rebuild`, async () => {
    const r = await run(shim, [], { env: MOUNTS });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /usage: lares-container\.(sh|ps1) [^\n]*\|build\|rebuild\|/);
    assert.match(r.stderr, /build builds the vessel image, every package, from a commit; rebuild is the restand `lares rite kukulu` walks/);
    const head = await readFile(shim, "utf8");
    assert.match(head, /rebuild \[at=<rev> \| prior=true\] \[image=true\]/, "the shim's head names the rebuild verb");
    assert.match(head, /lares rite kukulu/);
    assert.doesNotMatch(head, /rebuild --resume|rebuild-pending/, "no file remembers a half-done run");
  });

  test(`${name}: no argv carries the docker socket`, async () => {
    for (const argv of [["up"], ["found"], ["vessel", "read"]]) {
      assert.doesNotMatch((await run(shim, argv, { env: MOUNTS })).calls, /docker\.sock/);
    }
  });
}

// A LONE SIGNAL TO THE SHIM: docker forwards none to an exec'd process and a killed `compose run` client leaves its
// container running (tests/host-bridge-real-docker.test.ts measured it), so the shim's own stop must run on a TERM,
// HUP or QUIT sent to its pid alone. The fake docker sleeps on the act and logs every call, the stop among them.
async function loneSignal(shim, sig) {
  const dir = await mkdtemp(join(tmpdir(), "lares-container-sig-"));
  try {
    const log = join(dir, "calls.log");
    await writeFile(join(dir, "docker"), `#!/bin/sh\nprintf '%s\\n' "$*" >> "$CALL_LOG"\n` +
      `case " $* " in *" ps -q --status running lares "*) printf '%s' "\${FAKE_RUNNING_ID:-}"; exit 0;; esac\n` +
      `case " $* " in *" sh -c "*|*" stop "*|*" rm -f "*) exit 0;; esac\n` +
      `case " $* " in *" exec "*) echo $$ > "$CALL_LOG.pid"; exec sleep 30;; esac\nexit 0\n`);
    await chmod(join(dir, "docker"), 0o755);
    const compose = join(dir, "docker-compose.surface.yml");
    await writeFile(compose, "services: {}\n");
    const home = join(dir, "home");
    await mkdir(join(home, ".lares"), { recursive: true });
    const env = { PATH: `${dir}:${process.env.PATH}`, CALL_LOG: log, HOME: home, LARES_COMPOSE_FILE: compose,
      LARES_HOUSE: join(dir, "house"), LARES_WORKSPACE: "/w", FAKE_RUNNING_ID: "cid" };
    const cmd = shim === SH ? ["sh", [shim, "persona", "list"]] : ["pwsh", ["-NoProfile", "-File", shim, "persona", "list"]];
    const child = spawn(cmd[0], cmd[1], { env, stdio: "ignore" });
    const ended = new Promise((r) => child.on("exit", (code, signal) => r({ code, signal })));
    let pid = 0;
    for (let i = 0; i < 200 && !pid; i++) {
      try { pid = Number((await readFile(`${log}.pid`, "utf8")).trim()); } catch { await new Promise((r) => setTimeout(r, 50)); }
    }
    assert.ok(pid > 0, "the fake act never started");
    await new Promise((r) => setTimeout(r, 300));
    process.kill(child.pid, sig);
    const exit = await Promise.race([ended, new Promise((r) => setTimeout(() => r({ code: "hung", signal: null }), 20_000))]);
    await new Promise((r) => setTimeout(r, 300));
    let alive = true;
    try { process.kill(pid, 0); } catch { alive = false; }
    if (alive) process.kill(pid, "SIGKILL");
    if (exit.code === "hung") child.kill("SIGKILL");
    return { exit, alive, calls: await readFile(log, "utf8") };
  } finally { await rm(dir, { recursive: true, force: true }); }
}

const CODE = { SIGTERM: 143, SIGHUP: 129, SIGQUIT: 131 };
for (const [name, shim] of shims) {
  for (const sig of ["SIGTERM", "SIGHUP"]) {
    test(`${name}: a lone ${sig} to the shim stops the tagged vessel process and leaves no compose client`, async () => {
      const { exit, alive, calls } = await lone(shim, sig);
      assert.ok(exit.signal === sig || exit.code === CODE[sig], JSON.stringify(exit));
      assert.equal(alive, false, "the fake compose client outlived the shim");
      assert.match(calls, new RegExp(`exec -T lares sh -c .* stop ${sig.slice(3)} [0-9a-f]{16}`));
    });
  }
}
async function lone(shim, sig) { return loneSignal(shim, sig); }

// ── THE PŪLAMA (road L47e): the house's custody holder standing in its own container beside the vessel ──
const PULAMA_ENV = "LARES_HOUSE=@HOUSE@\nLARES_WORKSPACE=@HOUSE@/ws\n";
// A LIT KEEPER THAT ADMITTED THE IMAGE THE TAG HOLDS (sha256:abc123): the boot order's step 3 reads it standing admitted, so an
// `up` with no vessel standing raises one on it (an unadmitted image steps back or stops; see the waking cases below).
const ADMITTED_ABC = { FAKE_PULAMA_STATUS: '{"op":"status","lit":true,"admitted":["sha256:abc123"],"ended":[]}' };
// A CODE CLOSURE by one repeated hex digit, and a house after a kūkulu's build: module scope, since the pūlama cases and the waking
// cases below both read them.
const CL = (h) => "sha256:" + h.repeat(64);
const REBUILT = { FAKE_PULAMA_STATUS: '{"op":"status","lit":true}', FAKE_PULAMA_ID: "p1", FAKE_PULAMA_IMAGE: "sha256:old", FAKE_IMAGE_ID: "sha256:new", FAKE_IMAGE_REV_LABEL: "0123456789abcdef0123456789abcdef01234567", FAKE_CUSTODY_OUTPUT: '{"ok":true,"data":{"door":{"op":"custody","unlocked":true}}}', FAKE_CENSUS_JSON: '{"ok":true,"data":{"facesLit":[0,2],"worn":null}}' };
for (const [name, shim, skip] of [["sh", SH, false], ["ps1", PS1, !havePwsh]]) {
test(`${name}: pulama-mode up stands the pūlama first, reports the image digest to it, then raises the vessel over its socket`, { skip }, async () => {
  const r = await run(shim, ["up"], { envFile: PULAMA_ENV, env: { FAKE_IMAGE_ID: "sha256:abc123", ...ADMITTED_ABC } });
  assert.equal(r.status, 0, r.stderr);
  const lines = r.calls.split("\n");
  const pul = lines.findIndex((l) => /--profile pulama up -d --no-recreate pulama/.test(l));
  const img = lines.findIndex((l) => /exec -T pulama node packages\/lararium-node\/dist\/src\/pulama-main\.js image sha256:abc123/.test(l));
  const ves = lines.findIndex((l) => /up -d --wait lares/.test(l));
  assert.ok(pul >= 0 && img > pul && ves > img, `order pūlama, digest, vessel:\n${r.calls}`);
});
test(`${name}: pulama-mode found runs the founding inside the keeper on the terminal, after the keeper stands and hears the image; no offline run founds`, { skip }, async () => {
  const r = await run(shim, ["found", "hearth=true", "name=pet0", "faces=pet1,pet2"], { envFile: PULAMA_ENV, tty: "", env: { FAKE_IMAGE_ID: "sha256:abc123" } });
  const lines = r.calls.split("\n");
  const pul = lines.findIndex((l) => /--profile pulama up -d --no-recreate pulama/.test(l));
  const img = lines.findIndex((l) => /exec -T pulama node packages\/lararium-node\/dist\/src\/pulama-main\.js image sha256:abc123/.test(l));
  const fnd = lines.findIndex((l) => /--profile pulama exec (?:-e \S+ )*pulama node packages\/lares-cli\/bin\/lares\.mjs found skip-build=true root=\/lar genesis=\/app\/genesis hearth=true name=pet0 faces=pet1,pet2$/.test(l));
  assert.ok(pul >= 0 && img > pul && fnd > img, `order keeper, image, founding:\n${r.calls}`);
  assert.doesNotMatch(r.calls, /offline found/);
  assert.doesNotMatch(lines[fnd], /(^|\s)-T(\s|$)/, "the founding keeps its terminal");
});
test(`${name}: pulama-mode found with no terminal refuses before the keeper stands, and founds nothing`, { skip }, async () => {
  const r = await run(shim, ["found", "hearth=true", "name=pet0"], { envFile: PULAMA_ENV, env: { FAKE_IMAGE_ID: "sha256:abc123" } });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /reads your route on a terminal inside the pūlama/);
  assert.doesNotMatch(r.calls, /lares\.mjs found/);
});
test(`${name}: pulama-mode up reads the image's offered seed one-shot (no house mounted) and reports the whole frame; a read that prints nothing falls back to the bare digest`, { skip }, async () => {
  const frame = '{"digest":"sha256:abc123","seed":"seed bafkseed offered; the founding record reads at boot"}';
  const r = await run(shim, ["up"], { envFile: PULAMA_ENV, env: { FAKE_IMAGE_ID: "sha256:abc123", ...ADMITTED_ABC, FAKE_SEED_FRAME: frame } });
  assert.equal(r.status, 0, r.stderr);
  const read = r.calls.split("\n").find((l) => / vessel floor seed /.test(l));
  assert.ok(read, r.calls);
  assert.match(read, /^run --rm -e LAR_ROOT=\/lar \S+ node packages\/lares-cli\/bin\/lares\.mjs vessel floor seed genesis=\/app\/genesis image=sha256:abc123$/);
  assert.doesNotMatch(read, / -v /, "the one-shot mounts no house");
  assert.ok(r.calls.includes(`pulama-main.js image ${frame}`), `the frame reaches the pūlama whole:\n${r.calls}`);
  const bare = await run(shim, ["up"], { envFile: PULAMA_ENV, env: { FAKE_IMAGE_ID: "sha256:abc123", ...ADMITTED_ABC } });
  assert.equal(bare.status, 0, bare.stderr);
  assert.match(bare.calls, /pulama-main\.js image sha256:abc123$/m);
});
test(`${name}: lei-hand-door-chain: under a pūlama, lei kui reads the terms in the vessel, the pūlama signs on this terminal, and the vessel lands the answer; a refused signing lands nothing`, { skip }, async () => {
  const terms = '{"face":1,"rite":"push","branch":"feature/x","returns":3,"after":null}';
  const answer = '{"op":"lei","reading":"signed","face":1,"record":{"body":{"act":"lei"}}}';
  const r = await run(shim, ["lei", "kui", "rite=push", "branch=feature/x", "returns=3"], { envFile: PULAMA_ENV, tty: "", env: { FAKE_RUNNING_ID: "cid", FAKE_LEI_TERMS: terms, FAKE_LEI_ANSWER: answer } });
  assert.equal(r.status, 0, r.stdout);
  const lines = r.calls.split("\n");
  const read = lines.findIndex((l) => /exec (?:-e \S+ )*-T lares node \S+ lei terms kui rite=push branch=feature\/x returns=3$/.test(l));
  // A captured stdout makes compose drop the pty, so the signing exec forces one: the route reads on the operator's terminal.
  const sign = lines.findIndex((l) => l.includes(`--profile pulama exec --no-TTY=false pulama node packages/lararium-node/dist/src/pulama-main.js lei kui ${terms}`));
  // The pūlama prints its answer as an indented object, as a pty carries it (CRLF): the shim lands the whole object.
  const land = lines.findIndex((l) => l.includes("lei land "));
  assert.ok(land >= 0, r.calls);
  assert.deepEqual(JSON.parse(lines[land].slice(lines[land].indexOf("lei land ") + "lei land ".length)), JSON.parse(answer), "the landed answer reads as the whole signed object");
  assert.ok(read >= 0 && sign > read && land > sign, `order terms, sign (attached), land:\n${r.calls}`);
  const refused = await run(shim, ["lei", "kui", "rite=push", "branch=feature/x"], { envFile: PULAMA_ENV, tty: "", env: { FAKE_RUNNING_ID: "cid", FAKE_LEI_TERMS: terms } });
  assert.notEqual(refused.status, 0);
  assert.match(refused.stdout, /the pūlama signed nothing; nothing lands/);
  assert.doesNotMatch(refused.calls, /lei land/);
  const noTty = await run(shim, ["lei", "kui", "rite=push", "branch=feature/x"], { envFile: PULAMA_ENV, env: { FAKE_RUNNING_ID: "cid", FAKE_LEI_TERMS: terms, FAKE_LEI_ANSWER: answer } });
  assert.notEqual(noTty.status, 0);
  assert.match(noTty.stderr, /lei under a pūlama reads its route on a terminal/);
  const plain = await run(shim, ["lei", "show", "rite=push", "branch=x"], { envFile: PULAMA_ENV, env: { FAKE_RUNNING_ID: "cid" } });
  assert.match(plain.calls, /lares node \S+ lei show rite=push branch=x/);
  assert.doesNotMatch(plain.calls, /pulama-main\.js lei/);
});
test(`${name}: publish-hand-door-chain: under a pūlama, nexus publish plugins --apply reads the terms in the vessel, the pūlama signs the offering on this terminal, and the vessel lands it; a refused signing lands nothing; no pūlama or no --apply routes as before`, { skip }, async () => {
  const terms = '{"face":0,"offering":{"offeror":"aa","pluginsCid":"c","blobs":[]}}';
  const answer = '{"op":"publish","reading":"signed","face":0,"offering":{"kind":"k","sig":"s"}}';
  const argv = ["nexus", "publish", "plugins", "source=offerings/relink", "apply=true"];
  const r = await run(shim, argv, { envFile: PULAMA_ENV, tty: "", env: { FAKE_RUNNING_ID: "cid", FAKE_PUBLISH_TERMS: terms, FAKE_PUBLISH_ANSWER: answer } });
  assert.equal(r.status, 0, r.stdout);
  const lines = r.calls.split("\n");
  // --apply never reaches the vessel: the terms read signs nothing, and the land carries the hand's signature.
  const read = lines.findIndex((l) => /exec (?:-e \S+ )*-T lares node \S+ nexus publish plugins source=offerings\/relink terms=true$/.test(l));
  const sign = lines.findIndex((l) => l.includes(`--profile pulama exec --no-TTY=false pulama node packages/lararium-node/dist/src/pulama-main.js publish ${terms}`));
  const land = lines.findIndex((l) => l.includes(" land="));
  assert.ok(land >= 0, r.calls);
  assert.match(lines[land], /nexus publish plugins source=offerings\/relink land=/);
  assert.deepEqual(JSON.parse(lines[land].slice(lines[land].indexOf(" land=") + " land=".length)), JSON.parse(answer), "the landed answer reads as the whole signed object");
  assert.ok(read >= 0 && sign > read && land > sign, `order terms, sign (attached), land:\n${r.calls}`);
  assert.doesNotMatch(r.calls, /--apply/);
  const refused = await run(shim, argv, { envFile: PULAMA_ENV, tty: "", env: { FAKE_RUNNING_ID: "cid", FAKE_PUBLISH_TERMS: terms } });
  assert.notEqual(refused.status, 0);
  assert.match(refused.stdout, /the pūlama signed nothing; nothing lands/);
  assert.doesNotMatch(refused.calls, / land=/);
  const noTty = await run(shim, argv, { envFile: PULAMA_ENV, env: { FAKE_RUNNING_ID: "cid", FAKE_PUBLISH_TERMS: terms, FAKE_PUBLISH_ANSWER: answer } });
  assert.notEqual(noTty.status, 0);
  assert.match(noTty.stderr, /nexus publish under a pūlama reads its route on a terminal/);
  const read2 = await run(shim, ["nexus", "publish", "plugins", "source=x"], { envFile: PULAMA_ENV, env: { FAKE_RUNNING_ID: "cid" } });
  assert.match(read2.calls, /lares node \S+ nexus publish plugins source=x/);
  assert.doesNotMatch(read2.calls, /pulama-main\.js publish/);
});
test(`${name}: kahua-sign-hand-chain: under a pūlama, kahua lift reads the terms in the vessel on a pty (its digest types back there), the pūlama signs the one record on this terminal, and the vessel lands it; a refused signing lands nothing; no pūlama, or another kahua act, routes as before`, { skip }, async () => {
  const terms = '{"face":1,"kind":"kahua-act","record":{"act":"lift","title":"T"}}';
  const answer = '{"op":"sign","reading":"signed","face":1,"kind":"kahua-act","record":{"body":{"act":"lift"},"signer":"s","sig":"x"}}';
  const argv = ["kahua", "lift", "T", "taint=none"];
  const r = await run(shim, argv, { envFile: PULAMA_ENV, tty: "", env: { FAKE_RUNNING_ID: "cid", FAKE_KAHUA_TERMS: terms, FAKE_SIGN_ANSWER: answer } });
  assert.equal(r.status, 0, r.stdout);
  const lines = r.calls.split("\n");
  const read = lines.findIndex((l) => /exec --no-TTY=false (?:-e \S+ )*lares node \S+ kahua lift T taint=none terms=true$/.test(l));
  const sign = lines.findIndex((l) => l.includes(`--profile pulama exec --no-TTY=false pulama node packages/lararium-node/dist/src/pulama-main.js sign ${terms}`));
  const land = lines.findIndex((l) => l.includes(" land="));
  assert.ok(land >= 0, r.calls);
  assert.match(lines[land], /-T lares node \S+ kahua lift T taint=none land=/);
  assert.deepEqual(JSON.parse(lines[land].slice(lines[land].indexOf(" land=") + " land=".length)), JSON.parse(answer));
  assert.ok(read >= 0 && sign > read && land > sign, `order terms, sign (attached), land:\n${r.calls}`);
  const refused = await run(shim, argv, { envFile: PULAMA_ENV, tty: "", env: { FAKE_RUNNING_ID: "cid", FAKE_KAHUA_TERMS: terms } });
  assert.notEqual(refused.status, 0);
  assert.match(refused.stdout, /the pūlama signed nothing; nothing lands/);
  assert.doesNotMatch(refused.calls, / land=/);
  const nothing = await run(shim, argv, { envFile: PULAMA_ENV, tty: "", env: { FAKE_RUNNING_ID: "cid", FAKE_SIGN_ANSWER: answer } });
  assert.notEqual(nothing.status, 0);
  assert.doesNotMatch(nothing.calls, /pulama-main\.js sign/);
  const noTty = await run(shim, argv, { envFile: PULAMA_ENV, env: { FAKE_RUNNING_ID: "cid", FAKE_KAHUA_TERMS: terms, FAKE_SIGN_ANSWER: answer } });
  assert.notEqual(noTty.status, 0);
  assert.match(noTty.stderr, /kahua lift under a pūlama reads its route on a terminal/);
  const staged = await run(shim, ["kahua", "get", "T"], { envFile: PULAMA_ENV, env: { FAKE_RUNNING_ID: "cid" } });
  assert.match(staged.calls, /lares node \S+ kahua get T/);
  assert.doesNotMatch(staged.calls, /pulama-main\.js sign/);
});
// RE-WEAR AFTER A STAND: the worn face lives in the vessel's process memory, so a re-stand under a pūlama can hold the key
// with faces lit and none worn. The shim reads the mount (the census frame's `worn`), not the key alone, and wears the
// face last worn through it.
const NONE_WORN_JSON = '{"ok":true,"data":{"clean":true,"items":[],"unanswered":[],"facesLit":[0,2],"worn":null}}';
const WORN_JSON = '{"ok":true,"data":{"clean":true,"items":[],"unanswered":[],"facesLit":[0,2],"worn":2}}';
const KEY_HELD = '{"ok":true,"data":{"door":{"op":"custody","unlocked":true}}}';
test(`${name}: rewear-after-up: under a pūlama, a held key with faces lit and none worn wears the face last worn; a worn face draws no wear`, { skip }, async () => {
  const r = await run(shim, ["up"], { envFile: PULAMA_ENV, wornFace: 2, env: { FAKE_RUNNING_ID: "cid", FAKE_CUSTODY_OUTPUT: KEY_HELD, FAKE_CENSUS_JSON: NONE_WORN_JSON } });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.calls, /exec (?:-e \S+ )*-T lares node \S+ vessel census json=true/);
  assert.match(r.calls, /exec (?:-e \S+ )*-T lares node \S+ wear 2 yes=true$/m);
  assert.match(r.stderr, /faces stand lit and none worn; wearing h2, the face last worn/);
  const worn = await run(shim, ["up"], { envFile: PULAMA_ENV, wornFace: 2, env: { FAKE_RUNNING_ID: "cid", FAKE_CUSTODY_OUTPUT: KEY_HELD, FAKE_CENSUS_JSON: WORN_JSON } });
  assert.equal(worn.status, 0, worn.stderr);
  assert.doesNotMatch(worn.calls, / wear 2(?: yes=true)?$/m);
});
test(`${name}: up-pours-every-face: under a pūlama, a held key draws the stand's pour (\`wear pour=true\`) after the wear of the face last worn; a bare wear draws none`, { skip }, async () => {
  const r = await run(shim, ["up"], { envFile: PULAMA_ENV, wornFace: 2, env: { FAKE_RUNNING_ID: "cid", FAKE_CUSTODY_OUTPUT: KEY_HELD, FAKE_CENSUS_JSON: NONE_WORN_JSON } });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.calls, /-T lares node \S+ wear 2 yes=true\n[\s\S]*-T lares node \S+ wear pour=true$/m);
  const bare = await run(shim, ["wear"], { envFile: PULAMA_ENV, wornFace: 1, env: { FAKE_RUNNING_ID: "cid", FAKE_CENSUS_JSON: NONE_WORN_JSON } });
  assert.equal(bare.status, 0, bare.stderr);
  assert.doesNotMatch(bare.calls, / wear pour=true$/m);
});
test(`${name}: up-pours-every-face: a torn pour names the re-pour and the stand still answers 0`, { skip }, async () => {
  const r = await run(shim, ["up"], { envFile: PULAMA_ENV, env: { FAKE_RUNNING_ID: "cid", FAKE_CUSTODY_OUTPUT: KEY_HELD, FAKE_CENSUS_JSON: WORN_JSON, FAKE_WEAR_OUT: "pour: h1 did not land whole", FAKE_WEAR_RC: "1" } });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stderr, /the stand's pour did not land whole \(the lines above name each face\); `lares wear N pour=true` pours one again/);
});
test(`${name}: up-lands-the-forge-shards: a held key draws the shard land after the pour, and with no host lares on PATH the stand names the hand cure and still answers 0`, { skip }, async () => {
  const r = await run(shim, ["up"], { envFile: PULAMA_ENV, env: { FAKE_RUNNING_ID: "cid", FAKE_CUSTODY_OUTPUT: KEY_HELD, FAKE_CENSUS_JSON: WORN_JSON } });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stderr, /the forge shards (?:stay unlanded \(no host node or lares on PATH\)|did not land)[^\n]*node tools\/forge-shards\.mjs land/);
});
test(`${name}: rewear-after-a-bare-wear: under a pūlama, a dial that names no face and leaves none worn wears the face last worn`, { skip }, async () => {
  const r = await run(shim, ["wear"], { envFile: PULAMA_ENV, wornFace: 1, env: { FAKE_RUNNING_ID: "cid", FAKE_CENSUS_JSON: NONE_WORN_JSON } });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.calls, /-T lares node \S+ wear\n[\s\S]*vessel census json=true[\s\S]*-T lares node \S+ wear 1 yes=true$/m);
});
// AN EMPTY MEMORY TELLS THE PŪLAMA NOTHING. A `wear` writes the pūlama's `face.worn`, which it wears again after every
// restart: a house whose config/last-worn-face reads empty sends no `wear 0` (a face it never saw worn), so the vessel's
// own mount stands, and the shim says so.
test(`${name}: empty-worn-face-tells-the-pulama-nothing: a held key over none worn, and a dial under a pūlama, send no wear when no face rests remembered`, { skip }, async () => {
  const held = await run(shim, ["up"], { envFile: PULAMA_ENV, wornFace: "", env: { FAKE_RUNNING_ID: "cid", FAKE_CUSTODY_OUTPUT: KEY_HELD, FAKE_CENSUS_JSON: NONE_WORN_JSON } });
  assert.equal(held.status, 0, held.stderr);
  assert.match(held.calls, /vessel census json=true/);
  assert.doesNotMatch(held.calls, / wear \d+(?: yes=true)?$/m);
  assert.match(held.stderr, /faces stand lit and none worn, and no face rests remembered \(config\/last-worn-face reads empty\); the shim wears none/);
  const shut = await run(shim, ["up"], { envFile: PULAMA_ENV, wornFace: "", env: { FAKE_RUNNING_ID: "cid", FAKE_CUSTODY_OUTPUT: '{"data":{"door":{"unlocked":false}}}' } });
  assert.equal(shut.status, 0, shut.stderr);
  assert.match(shut.calls, /-T lares node \S+ wear$/m);
  assert.doesNotMatch(shut.calls, / wear \d+(?: yes=true)?$/m);
  assert.match(shut.stderr, /no face rests remembered \(config\/last-worn-face reads empty\), so the shim wears none itself; `up`\'s pour wears every lit face and rests on h0, and elsewhere the vessel\'s own mount stands/);
  const bare = await run(shim, ["wear"], { envFile: PULAMA_ENV, env: { FAKE_RUNNING_ID: "cid", FAKE_CENSUS_JSON: NONE_WORN_JSON } });
  assert.equal(bare.status, 0, bare.stderr);
  assert.doesNotMatch(bare.calls, / wear \d+(?: yes=true)?$/m);
});
// THE SHIM'S `yes=true` SPEAKS FOR THE SHORE ALONE. A face whose light refused may hold saves in memory alone, and the wear that
// composes again would drop them: the vessel refuses `saves-held` whatever `yes=true` says, and no word turns it. The shim names
// the refusal truly, with the vessel's own lines and the act that lights the held face.
const SAVES_HELD = "lares wear: wearing h2 composes the vessel again, which would drop them, so nothing moved. face h1 holds 1 save(s) in memory that no seat has sealed (its light refused); recard it at your own terminal, keeping its identity: tools/lares-container.sh pulama recard 1 (the face's own passphrase), then lares vault recard face=1, and its own seat seals them";
test(`${name}: RED shim-wear-never-drops-held-saves: the rebuild's wear carries yes=true alone, and a saves-held refusal reads as itself, naming the held face's cure`, { skip }, async () => {
  const r = await run(shim, ["up"], { envFile: PULAMA_ENV, wornFace: 2, env: { FAKE_RUNNING_ID: "cid", FAKE_CUSTODY_OUTPUT: '{"data":{"door":{"unlocked":false}}}', FAKE_WEAR_OUT: SAVES_HELD, FAKE_WEAR_RC: "1" } });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.calls, /-T lares node \S+ wear 2 yes=true$/m);
  assert.doesNotMatch(r.calls, /accept-loss/);
  assert.match(r.stderr, /h2 did not turn: a face whose light refused holds saves no seat has sealed/);
  assert.match(r.stderr, /lares vault recard face=1/);
  assert.match(r.stderr, /wear h2 after that/);
  assert.doesNotMatch(r.stderr, /accept-loss/);
  assert.doesNotMatch(r.stderr, /stands dark at the pūlama/);
  assert.doesNotMatch(r.stderr, /the shore's flush left records unwritten/);
});
// THE SHIM'S OWN WEARS TURN OVER THE SHORE'S FLUSH. A wear that turns the face flushes every shore first and refuses
// `shore-unwritten` where records stay unwritten; the shim's post-dial wears turn a face that was just opened (no hand
// edited it), so they carry `yes=true`. Should the refusal ever surface, the shim names it truly with the flush's reading,
// never "stands dark at the pūlama".
const SHORE_UNWRITTEN = "lares wear: the shore's flush left records unwritten on the face this wear turns away from; they rest in the store, and their mirrors stay behind until a hand wears that face again:\n  shore: wiki:sdm wrote 0 owed carrier(s); 1 left unwritten: failed lar:///a.b.c/stuck (its reconcile threw)\nturn anyway: lares wear 2 yes=true";
test(`${name}: RED shim-wears-turn-over-the-shore: the post-dial wears carry yes=true, and a shore-unwritten refusal reads as itself with the flush's reading`, { skip }, async () => {
  const shut = await run(shim, ["up"], { envFile: PULAMA_ENV, wornFace: 2, env: { FAKE_RUNNING_ID: "cid", FAKE_CUSTODY_OUTPUT: '{"data":{"door":{"unlocked":false}}}' } });
  assert.equal(shut.status, 0, shut.stderr);
  assert.match(shut.calls, /-T lares node \S+ wear\n[\s\S]*-T lares node \S+ wear 2 yes=true$/m);
  for (const env of [
    { FAKE_RUNNING_ID: "cid", FAKE_CUSTODY_OUTPUT: KEY_HELD, FAKE_CENSUS_JSON: NONE_WORN_JSON },
    { FAKE_RUNNING_ID: "cid", FAKE_CUSTODY_OUTPUT: '{"data":{"door":{"unlocked":false}}}' },
  ]) {
    const r = await run(shim, ["up"], { envFile: PULAMA_ENV, wornFace: 2, env: { ...env, FAKE_WEAR_OUT: SHORE_UNWRITTEN, FAKE_WEAR_RC: "1" } });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stderr, /h2 did not turn: the shore's flush left records unwritten/);
    assert.match(r.stderr, /shore: wiki:sdm wrote 0 owed carrier\(s\); 1 left unwritten: failed lar:\/\/\/a\.b\.c\/stuck/);
    assert.doesNotMatch(r.stderr, /stands dark at the pūlama/);
  }
  const dark = await run(shim, ["up"], { envFile: PULAMA_ENV, wornFace: 2, env: { FAKE_RUNNING_ID: "cid", FAKE_CUSTODY_OUTPUT: KEY_HELD, FAKE_CENSUS_JSON: NONE_WORN_JSON, FAKE_WEAR_OUT: "lares wear: the pūlama lights this vessel h0, and h2 stands outside that set", FAKE_WEAR_RC: "1" } });
  assert.match(dark.stderr, /h2 stands dark at the pūlama, or the vessel serves no such face; light it with `lares pulama light 2`/);
});
test(`${name}: every-house-stands-under-its-pulama: an env file naming only the house and its workspace stands the keeper first and hands the vessel its socket`, { skip }, async () => {
  const r = await run(shim, ["up"], { envFile: "LARES_HOUSE=@HOUSE@\nLARES_WORKSPACE=@HOUSE@/ws\n", env: { FAKE_IMAGE_ID: "sha256:abc123", ...ADMITTED_ABC } });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.calls, /--profile pulama up -d --no-recreate pulama/);
  assert.match(r.calls, /LAR_KUKULU_OFFER=\/lar\/config\/kukulu-offer\.json/);
});
test(`${name}: kukulu-offer-path: pulama mode hands the vessel the offer file's path inside the config bind`, { skip }, async () => {
    const r = await run(shim, ["up"], { envFile: PULAMA_ENV, env: { FAKE_IMAGE_ID: "sha256:abc123", ...ADMITTED_ABC } });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.calls, /LAR_KUKULU_OFFER=\/lar\/config\/kukulu-offer\.json/);
  });
  // ONE COMPOSITION PER RAISE: the vessel reads config/last-worn-face through its config bind and wears that face from its
  // first composition where the pūlama forgot it, so the census reads it worn and the shim sends no second wear; no new env.
  test(`${name}: worn-face-rides-the-config-bind: a raise whose census reads the face worn sends no wear`, { skip }, async () => {
    const r = await run(shim, ["up"], { envFile: PULAMA_ENV, wornFace: 1, env: { FAKE_IMAGE_ID: "sha256:abc123", ...ADMITTED_ABC } });
    assert.equal(r.status, 0, r.stderr);
    const worn = await run(shim, ["up"], { envFile: PULAMA_ENV, wornFace: 1, env: { FAKE_RUNNING_ID: "cid", FAKE_CUSTODY_OUTPUT: KEY_HELD, FAKE_CENSUS_JSON: WORN_JSON } });
    assert.equal(worn.status, 0, worn.stderr);
    assert.doesNotMatch(worn.calls, / wear \d+(?: yes=true)?$/m);
  });
  test(`${name}: down-leaves-pulama-standing: with a pūlama running, down stops and removes the vessel alone`, { skip }, async () => {
  const r = await run(shim, ["down"], { envFile: PULAMA_ENV, env: { FAKE_PULAMA_ID: "p1" } });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.calls, /stop lares/);
  assert.match(r.calls, /rm -f lares/);
  assert.doesNotMatch(r.calls, / down /);
});
test(`${name}: route-stays-out-of-the-vessel: under a pūlama, a stand on a terminal never attaches the vessel's dial`, { skip: skip || !haveScript }, async () => {
  const locked = '{"ok":true,"data":{"door":{"op":"custody","unlocked":false}}}';
  const r = await run(shim, ["up"], { envFile: PULAMA_ENV, tty: "", env: { FAKE_IMAGE_ID: "sha256:abc123", FAKE_RUNNING_ID: "cid", FAKE_CUSTODY_OUTPUT: locked } });
  assert.equal(r.status, 0, r.stdout);
  const dials = r.calls.split("\n").filter((l) => / node \S+ wear$/.test(l));
  assert.ok(dials.length > 0, `the stand ran no dial:\n${r.calls}`);
  for (const line of dials) assert.match(line, / -T /, `a dial reached the vessel attached:\n${line}`);
  const asked = await run(shim, ["wear", "1"], { envFile: PULAMA_ENV, tty: "", env: { FAKE_RUNNING_ID: "cid" } });
  assert.equal(asked.status, 0, asked.stdout);
  assert.match(asked.calls, /exec (?:-e \S+ )*-T lares node \S+ wear 1/);
});
test(`${name}: pulama-admit-reaches-the-hand-door: admit forwards to the pūlama's own verb; with no terminal the sh shim admits by the hoʻāla lei (the rite's pre-raise admit)`, { skip }, async () => {
  if (shim === SH) {
    const lei = await run(shim, ["pulama", "admit"], { envFile: PULAMA_ENV, env: { FAKE_HOALA_ADMIT: '{"op":"hoala-admit","reading":"admitted","admitted":"sha256:feedface","n":1,"of":3,"left":2}' } });
    assert.equal(lei.status, 0, lei.stderr);
    assert.match(lei.calls, /pulama-main\.js image [\s\S]*exec -T pulama node \S+pulama-main\.js hoala-admit$/m);
    assert.doesNotMatch(lei.calls, /pulama-main\.js admit$/m);
    const none = await run(shim, ["pulama", "admit"], { envFile: PULAMA_ENV });
    assert.notEqual(none.status, 0);
    assert.match(none.stderr, /pulama admit: no kukulu lei keeper half stands, so the image \S+ stands unadmitted; admit it by hand on a terminal \(`lares pulama admit`\)/);
  } else {
    const admit = await run(shim, ["pulama", "admit"], { envFile: PULAMA_ENV });
    assert.equal(admit.status, 0, admit.stderr);
    assert.match(admit.calls, /--profile pulama exec (-T )?pulama node packages\/lararium-node\/dist\/src\/pulama-main\.js admit/);
  }
  // ADMIT NAMES NO FACE: a face ordinal after it refuses by name and sends nothing to the keeper.
  const face = await run(shim, ["pulama", "admit", "2"], { envFile: PULAMA_ENV });
  assert.notEqual(face.status, 0);
  assert.match(face.stderr, /pulama admit names no face: it admits the image alone; `pulama light <N>…` lights a face, `pulama lock <N>…` darkens one/);
  assert.doesNotMatch(face.calls, /pulama-main\.js admit/);
  const bad = await run(shim, ["pulama", "burn"], { envFile: PULAMA_ENV });
  assert.match(bad.stderr, /pulama takes down, restand, light \[<N>…\] \[admit=true\], lock \[<N>…\], admit, unadmit <digest>/);
});
test(`${name}: pulama-light-and-lock-reach-faces: light forwards its faces and admit=true to the keeper on this terminal; lock <N…> darkens those faces at the keeper holding the fire; a non-ordinal refuses and sends nothing`, { skip }, async () => {
  const light = await run(shim, ["pulama", "light", "1", "admit=true"], { envFile: PULAMA_ENV });
  assert.equal(light.status, 0, light.stderr);
  assert.match(light.calls, /--profile pulama exec (-T )?pulama node packages\/lararium-node\/dist\/src\/pulama-main\.js light 1 admit=true/);
  const lock = await run(shim, ["pulama", "lock", "1", "2"], { envFile: PULAMA_ENV, env: { FAKE_RUNNING_ID: "cid" } });
  assert.equal(lock.status, 0, lock.stderr);
  assert.match(lock.calls, /--profile pulama exec -T pulama node packages\/lararium-node\/dist\/src\/pulama-main\.js lock 1 2/);
  for (const argv of [["pulama", "light", "admit=yes"], ["pulama", "light", "h1"], ["pulama", "lock", "h1"]]) {
    const bad = await run(shim, argv, { envFile: PULAMA_ENV });
    assert.notEqual(bad.status, 0, argv.join(" "));
    assert.match(bad.stderr, /pulama (light|lock) takes face ordinals/);
    assert.doesNotMatch(bad.calls, /pulama-main\.js (light|lock)/);
  }
});
test(`${name}: pulama-recard-reaches-the-hand-door: recard forwards one face ordinal to the pūlama's own verb; a bare or malformed ordinal refuses and sends nothing`, { skip }, async () => {
  const ok = await run(shim, ["pulama", "recard", "1"], { envFile: PULAMA_ENV });
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.calls, /--profile pulama exec (-T )?pulama node packages\/lararium-node\/dist\/src\/pulama-main\.js recard 1/);
  for (const argv of [["pulama", "recard"], ["pulama", "recard", "one"]]) {
    const bad = await run(shim, argv, { envFile: PULAMA_ENV });
    assert.notEqual(bad.status, 0);
    assert.match(bad.stderr, /pulama recard takes one face ordinal \(a number\)/);
    assert.doesNotMatch(bad.calls, /recard/);
  }
});
test(`${name}: pulama-backup-reaches-the-hand-door: backup forwards one face ordinal to the pūlama's own verb, then the vessel's cut names config/face-N.bundle; a bare or malformed ordinal refuses and sends nothing`, { skip }, async () => {
  const ok = await run(shim, ["pulama", "backup", "1"], { envFile: PULAMA_ENV });
  assert.match(ok.calls, /--profile pulama exec (-T )?pulama node packages\/lararium-node\/dist\/src\/pulama-main\.js backup 1/);
  assert.match(ok.calls, /vault backup face=1 out=\/lar\/config\/face-1\.bundle/);
  for (const argv of [["pulama", "backup"], ["pulama", "backup", "one"]]) {
    const bad = await run(shim, argv, { envFile: PULAMA_ENV });
    assert.notEqual(bad.status, 0);
    assert.match(bad.stderr, /pulama backup takes one face ordinal \(a number\)/);
    assert.doesNotMatch(bad.calls, /backup/);
  }
});
test(`${name}: pulama-unadmit-reaches-the-hand-door: unadmit forwards one image digest to the pūlama's own verb; a bare or malformed digest refuses and sends nothing`, { skip }, async () => {
  const digest = "sha256:" + "ab".repeat(32);
  const ok = await run(shim, ["pulama", "unadmit", digest], { envFile: PULAMA_ENV });
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.calls, new RegExp(`--profile pulama exec (-T )?pulama node packages/lararium-node/dist/src/pulama-main\\.js unadmit ${digest}`));
  for (const argv of [["pulama", "unadmit"], ["pulama", "unadmit", "not-a-digest"]]) {
    const bad = await run(shim, argv, { envFile: PULAMA_ENV });
    assert.notEqual(bad.status, 0);
    assert.match(bad.stderr, /pulama unadmit takes one image digest \(sha256:<64 hex>\)/);
    assert.doesNotMatch(bad.calls, /unadmit/);
  }
});
test(`${name}: down-reads-the-pulama: a running pūlama keeps the hearth lit through down`, { skip }, async () => {
  const r = await run(shim, ["down"], { envFile: "LARES_HOUSE=@HOUSE@\nLARES_WORKSPACE=@HOUSE@/ws\n", env: { FAKE_PULAMA_ID: "p1" } });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.calls, /stop lares/);
  assert.doesNotMatch(r.calls, / down /);
});
test(`${name}: down-refuses-a-pulama-unknown: a failed ps for the pūlama stops nothing`, { skip }, async () => {
  const r = await run(shim, ["down"], { envFile: PULAMA_ENV, env: { FAKE_PULAMA_PS_RC: "1" } });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /whether the pūlama stands reads unknown/);
  assert.doesNotMatch(r.calls, / down |stop lares/);
});
test(`${name}: down-carries-its-options-beside-a-pulama: the vessel's stop takes down's options`, { skip }, async () => {
  const r = await run(shim, ["down", "--timeout", "5"], { envFile: PULAMA_ENV, env: { FAKE_PULAMA_ID: "p1" } });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.calls, /stop --timeout 5 lares/);
});
test(`${name}: pulama-skew-names-the-old-image: up and pulama status name a pūlama running another image than the one that stands, and point at pulama restand; one image names nothing`, { skip }, async () => {
  const skewed = { FAKE_IMAGE_ID: "sha256:new", FAKE_PULAMA_ID: "p1", FAKE_PULAMA_IMAGE: "sha256:old", FAKE_PULAMA_STATUS: '{"op":"status","lit":true,"admitted":["sha256:new"],"ended":[]}' };
  const up = await run(shim, ["up"], { envFile: PULAMA_ENV, env: skewed });
  assert.equal(up.status, 0, up.stderr);
  assert.match(up.calls, /inspect --format \{\{\.Image\}\} p1/);
  assert.match(up.stderr, /the pūlama runs image sha256:old, and lares-surface:local stands at sha256:new/);
  assert.match(up.stderr, /pulama restand/);
  const status = await run(shim, ["pulama", "status"], { envFile: PULAMA_ENV, env: skewed });
  assert.equal(status.status, 0, status.stderr);
  assert.match(status.stderr, /the pūlama runs image sha256:old, and lares-surface:local stands at sha256:new/);
  assert.match(status.calls, /pulama-main\.js status/);
  // L6: ONE LINE NAMES THE PŪLAMA'S IMAGE BESIDE THE VESSEL'S, level as well as skewed; it names no restand when level.
  const level = { FAKE_IMAGE_ID: "sha256:new", FAKE_PULAMA_ID: "p1", FAKE_PULAMA_IMAGE: "sha256:new", FAKE_PULAMA_STATUS: '{"op":"status","lit":true,"admitted":["sha256:new"],"ended":[]}' };
  for (const argv of [["up"], ["pulama", "status"]]) {
    const r = await run(shim, argv, { envFile: PULAMA_ENV, env: level });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stderr, /the pūlama runs image sha256:new, and lares-surface:local stands at the same sha256:new$/m);
    assert.doesNotMatch(r.stderr, /stands at( \(|$)/m, "the level line names the id the tag stands at, never an empty one");
    assert.doesNotMatch(r.stderr, /pulama restand/);
  }
  // A vessel standing joins the line by its own image.
  const beside = await run(shim, ["pulama", "status"], { envFile: PULAMA_ENV, env: { ...skewed, FAKE_RUNNING_ID: "cid", FAKE_VESSEL_IMAGE: "sha256:mid" } });
  assert.match(beside.stderr, /the pūlama runs image sha256:old, and lares-surface:local stands at sha256:new \(the vessel runs sha256:mid\)/);
  const levelUp = await run(shim, ["up"], { envFile: PULAMA_ENV, env: { ...level, FAKE_RUNNING_ID: "cid", FAKE_VESSEL_IMAGE: "sha256:new", FAKE_CUSTODY_OUTPUT: '{"data":{"door":{"unlocked":true}}}' } });
  assert.match(levelUp.stderr, /the pūlama runs image sha256:new, and lares-surface:local stands at the same sha256:new \(the vessel runs sha256:new\)/);
  assert.ok(levelUp.calls.indexOf("up -d --wait lares") < levelUp.calls.lastIndexOf("inspect --format {{.Image}} p1"), "up names the images once the vessel stands");
  // No pūlama running, or a pūlama inspect that fails, names nothing and never blocks the act.
  const none = await run(shim, ["pulama", "status"], { envFile: PULAMA_ENV, env: { FAKE_IMAGE_ID: "sha256:new" } });
  assert.doesNotMatch(none.stderr, /the pūlama runs image/);
  const blind = await run(shim, ["pulama", "status"], { envFile: PULAMA_ENV, env: { ...skewed, FAKE_PULAMA_INSPECT_RC: "1" } });
  assert.equal(blind.status, 0, blind.stderr);
  assert.doesNotMatch(blind.stderr, /the pūlama runs image/);
});
test(`${name}: pulama-skew-reads-the-closure: a pūlama on an older image whose code closure matches the new image's stands as lit, no restand named; a moved or unlabeled closure names the restand`, { skip }, async () => {
  const c = (h) => "sha256:" + h.repeat(64);
  const same = { FAKE_IMAGE_ID: "sha256:new", FAKE_PULAMA_ID: "p1", FAKE_PULAMA_IMAGE: "sha256:old", FAKE_IMAGE_CLOSURE: c("a"), FAKE_PULAMA_CLOSURE: c("a"), FAKE_PULAMA_STATUS: '{"op":"status","lit":true,"admitted":["sha256:new"],"ended":[]}' };
  for (const argv of [["up"], ["pulama", "status"]]) {
    const r = await run(shim, argv, { envFile: PULAMA_ENV, env: same });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stderr, /the pūlama runs image sha256:old, and lares-surface:local stands at sha256:new; its code closure reads the same \(sha256:aaaaaaaaaaaa\), so it stands lit and owes no restand/);
    assert.doesNotMatch(r.stderr, /pulama restand/);
  }
  const moved = await run(shim, ["pulama", "status"], { envFile: PULAMA_ENV, env: { ...same, FAKE_IMAGE_CLOSURE: c("b") } });
  assert.match(moved.stderr, /its code closure moved[\s\S]*pulama restand/);
  const unlabeled = await run(shim, ["pulama", "status"], { envFile: PULAMA_ENV, env: { ...same, FAKE_PULAMA_CLOSURE: "" } });
  assert.match(unlabeled.stderr, /pulama restand/);
});
// L7 UNDER A PŪLAMA, FOLDED UNDER `lares rite kukulu`: the restand reads the pūlama each run. A moved closure re-stands it,
// and where no hoʻāla lei wakes it the run stops and names the one light door; a lit pūlama on a closure that stands stays lit;
// the admit asks the route only where no admission and no kūkulu offer carries the image; with no terminal, an admit owed stops
// the run before anything moves, and a day that owes neither flows through.
const OFFER = { "config/kukulu-offer.json": '{"lei":[],"unstrung":[],"vouch":[{"body":{"image":"sha256:new"}}]}\n' };
const ADMITTED = '{"op":"status","lit":true,"admitted":["sha256:new"],"ended":[]}';
test(`${name}: rebuild-names-the-light-door-after-a-moved-closure: on a terminal, build, down, pulama restand, then the run stops naming \`lares pulama light admit=true\`; it asks no route of its own`, { skip: skip || !haveScript }, async () => {
  const r = await run(shim, ["rebuild"], { envFile: PULAMA_ENV, tty: "", checkout: "clean", wornFace: 2, env: { ...REBUILT, FAKE_IMAGE_CLOSURE: CL("b"), FAKE_PULAMA_CLOSURE: CL("a") } });
  assert.notEqual(r.status, 0, r.stdout);
  const lines = r.calls.split("\n");
  const at = (re) => lines.findIndex((l) => re.test(l));
  const build = at(/ build /), stop = at(/ stop lares$|down --remove-orphans/), lock = at(/pulama-main\.js lock$/), recreate = at(/up -d --force-recreate pulama/);
  assert.ok(build >= 0 && stop > build && lock > stop && recreate > lock, `order build, down, lock, recreate:\n${r.calls}`);
  assert.equal(at(/pulama-main\.js light/), -1, `the rebuild asks no route:\n${r.calls}`);
  assert.equal(at(/up -d --wait lares/), -1, `no vessel stands on a dark keeper:\n${r.calls}`);
  assert.match(r.stdout + r.stderr, /the keeper stands dark \(the pūlama's code closure moved[^)]*\): light it with `lares pulama light admit=true` on a terminal, then `lares rite kukulu` picks up from here/);
});
test(`${name}: RED F7 the-light-door-lands-only-its-own-commit: a hand's light whose reported closure differs from the live commit's lands nothing (the commit stays for its own rite); CONTROL: a light on the committed closure lands struck`, { skip: skip || !haveScript }, async () => {
  const after = (pending, closure) => `{"op":"status","lit":true,"admitted":["sha256:new"],"ended":[],"closure":"${closure}","keeper":{"successor":"${pending}"}}`;
  const other = await run(shim, ["pulama", "light", "admit=true"], { envFile: PULAMA_ENV, tty: "", env: { FAKE_PULAMA_STATUS_AFTER: after(CL("c"), CL("b")) } });
  assert.equal(other.status, 0, other.stdout + other.stderr);
  assert.doesNotMatch(other.calls, /pulama-main\.js keeper-land/);
  assert.match(other.stdout + other.stderr, /stays for its own rite/);
  const own = await run(shim, ["pulama", "light", "admit=true"], { envFile: PULAMA_ENV, tty: "", env: { FAKE_PULAMA_STATUS_AFTER: after(CL("b"), CL("b")) } });
  assert.equal(own.status, 0, own.stdout + own.stderr);
  assert.match(own.calls, /pulama-main\.js light admit=true[\s\S]*pulama-main\.js keeper-land/);
});
test(`${name}: RED the-light-door-strikes-no-scheduled-fire: no handed run falls due (operator ruling, 2026-12-19), so a hand's light with no live commit lands nothing`, { skip: skip || !haveScript }, async () => {
  const after = `{"op":"status","lit":true,"admitted":["sha256:new"],"ended":[],"closure":"${CL("b")}","keeper":{"v":60}}`;
  const r = await run(shim, ["pulama", "light"], { envFile: PULAMA_ENV, tty: "", env: { FAKE_PULAMA_STATUS_AFTER: after } });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.calls, /pulama-main\.js light/);
  assert.doesNotMatch(r.calls, /pulama-main\.js keeper-land/);
});
const VEST_TO = "cd".repeat(32);
const VESTS = { ...REBUILT, FAKE_IMAGE_CLOSURE: CL("b"), FAKE_PULAMA_CLOSURE: CL("a"), FAKE_PULAMA_B_ID: "p2", FAKE_PULAMA_B_RUNNING: "1", FAKE_PULAMA_STATUS: `{"op":"status","lit":true,"admitted":["sha256:new"],"keeper":{"successor":"${CL("b")}"},"vestReady":"${CL("b")}","fire":true}`, FAKE_VEST_ANSWER: '{"op":"keeper-vest","reading":"vested","slot":{"body":{"act":"keeper-slot"},"signer":"s","sig":"g"}}' };
const RITE_OFFER = { "config/kukulu-offer.json": '{"lei":[],"unstrung":[],"vouch":[{"body":{"image":"sha256:new"}}]}\n' };
test(`${name}: RED keeper-stand-stands-the-successor: the rite's step before its offer stands pulama-b beside the lit keeper, reports its image and closure, and prints the key it offers`, { skip }, async () => {
  const r = await run(shim, ["keeper-stand"], { envFile: PULAMA_ENV, env: { ...VESTS, FAKE_PULAMA_B_RUNNING: "" } });
  assert.equal(r.status, 0, r.stderr);
  const lines = r.calls.split("\n");
  const at = (re) => lines.findIndex((l) => re.test(l));
  const stand = at(/up -d --force-recreate pulama-b/), image = at(/exec -T pulama-b node \S+ image sha256:new$/), closure = at(/exec -T pulama-b node \S+ closure sha256:b{64}$/), offer = at(/exec -T pulama-b node \S+ keeper-offer$/);
  assert.ok(stand >= 0 && image > stand && closure > image && offer > closure, `order:\n${r.calls}`);
  assert.deepEqual(JSON.parse(r.stdout.trim().split("\n").at(-1)), { op: "keeper-stand", to: "ab".repeat(32), closure: CL("b"), svc: "pulama-b" });
});
test(`${name}: RED rebuild-hands-the-living-fire: with the rite's move (keeper-to=) the lit keeper vests to the standing successor over the rite's offer, BEFORE the down; then the old keeper locks and stops, and the successor takes the fire; no route, no light`, { skip }, async () => {
  const r = await run(shim, ["rebuild", `keeper-to=${VEST_TO}`], { envFile: PULAMA_ENV, checkout: "clean", wornFace: 2, houseFiles: RITE_OFFER, env: VESTS });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const lines = r.calls.split("\n");
  const at = (re) => lines.findIndex((l) => re.test(l));
  const vest = at(/exec -T pulama node \S+ keeper-vest \{"to":"(cd){32}","closure":"sha256:b{64}","offer":\{"lei":\[\],"unstrung":\[\],"vouch":/), receive = at(/exec -T pulama-b node \S+ keeper-receive \{"slot":/), down = at(/ stop lares$|down --remove-orphans/), lock = at(/exec -T pulama node \S+ lock$/), stop = at(/ stop pulama$/), take = at(/exec -T pulama-b node \S+ take-fire$/), up = at(/up -d --wait lares/);
  assert.ok(vest >= 0 && receive > vest && down > receive && lock > down && stop > lock && take > stop && up > take, `order:\n${r.calls}`);
  assert.equal(at(/pulama-main\.js light/), -1, "a handed fire asks no route");
  assert.equal(at(/up -d --force-recreate pulama/), -1, "no keeper is recreated: the rite stood the successor");
  assert.match(r.stderr.replace(/\s+/g, " "), /the keeper pair reads par; the successor \(pulama-b\) stands lit by vest, and asked no route/);
});
test(`${name}: CONTROL rebuild-without-the-rite's-move-names-the-light-door: a vest-ready reading with no keeper-to= stops the standing successor, re-stands the keeper and names \`lares pulama light\`; no vest frame goes, and no route rides the rebuild`, { skip }, async () => {
  const r = await run(shim, ["rebuild"], { envFile: PULAMA_ENV, tty: "", checkout: "clean", wornFace: 2, env: VESTS });
  assert.notEqual(r.status, 0, r.stdout);
  assert.doesNotMatch(r.calls, /keeper-vest|pulama-main\.js light/);
  assert.match(r.calls, / stop pulama-b/);
  assert.match(r.stdout + r.stderr, /light it with `lares pulama light( admit=true)?` on a terminal/);
});
test(`${name}: CONTROL rebuild-red-vest-leaves-the-old-fire: a refused vest (closure-differs) stops the successor, names the cure that runs, and moves nothing: no down, no lock, no take-fire`, { skip }, async () => {
  const r = await run(shim, ["rebuild", `keeper-to=${VEST_TO}`], { envFile: PULAMA_ENV, checkout: "clean", wornFace: 2, houseFiles: RITE_OFFER, env: { ...VESTS, FAKE_VEST_RC: "1", FAKE_VEST_ANSWER: '{"op":"keeper-vest","reading":"closure-differs"}' } });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr.replace(/\s+/g, " "), /the lit keeper refused the vest \(closure-differs\); the successor stopped and the old fire still burns, the vessel as it stood\. The cure that runs from here: `lares rite kukulu` on a terminal/);
  assert.match(r.calls, / stop pulama-b/);
  assert.doesNotMatch(r.calls, /keeper-receive|take-fire|pulama-main\.js lock|down --remove-orphans/);
});
test(`${name}: CONTROL rebuild-red-pair-locks-the-successor: a receive that reads the pair red stops the successor, and the old keeper stays lit and serving`, { skip }, async () => {
  const r = await run(shim, ["rebuild", `keeper-to=${VEST_TO}`], { envFile: PULAMA_ENV, checkout: "clean", wornFace: 2, houseFiles: RITE_OFFER, env: { ...VESTS, FAKE_RECEIVE_RC: "1", FAKE_RECEIVE_ANSWER: '{"op":"keeper-receive","reading":"faces-short"}' } });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr.replace(/\s+/g, " "), /the successor read the keeper pair red \(faces-short\) and locked; the old keeper passes the fire and writes nothing; the successor stopped/);
  assert.doesNotMatch(r.calls, /take-fire|pulama-main\.js lock/);
});
test(`${name}: RED keeper-settle-finishes-or-unwinds: two keepers with the successor lit and the holder passing finish (lock, stop, take-fire); a successor unlit and no move this run stops; one lit keeper holding no socket takes the fire`, { skip }, async () => {
  const two = { ...REBUILT, FAKE_PULAMA_B_ID: "p2", FAKE_PULAMA_B_RUNNING: "1", FAKE_IMAGE_REV_LABEL: "@HEAD@", FAKE_IMAGE_ID: "sha256:new", FAKE_PULAMA_IMAGE: "sha256:new", FAKE_PULAMA_STATUS: ADMITTED.replace("}", ',"fire":true,"passing":true}') };
  const finish = await run(shim, ["pulama", "take-fire"], { envFile: PULAMA_ENV, env: { ...two, FAKE_PULAMA_B_STATUS: '{"op":"status","lit":true,"fire":false}' } });
  assert.equal(finish.status, 0, finish.stderr);
  assert.match(finish.calls, /exec -T pulama node \S+ lock\n[\s\S]* stop pulama\n[\s\S]*exec -T pulama-b node \S+ take-fire/);
  const unwind = await run(shim, ["pulama", "take-fire"], { envFile: PULAMA_ENV, env: two });
  assert.equal(unwind.status, 0, unwind.stderr);
  assert.match(unwind.calls, / stop pulama-b/);
  assert.doesNotMatch(unwind.calls, /take-fire|pulama-main\.js lock/);
  // F5: the fire-holder restarted unlit (its passing lost with it) beside a successor that stands lit and landed par: the lit
  // successor takes the fire; the unlit holder never wins it.
  const restarted = await run(shim, ["pulama", "take-fire"], { envFile: PULAMA_ENV, env: { ...two, FAKE_PULAMA_STATUS: '{"op":"status","lit":false,"fire":true}', FAKE_PULAMA_B_STATUS: '{"op":"status","lit":true,"fire":false,"keeper":{"last":"par"}}' } });
  assert.equal(restarted.status, 0, restarted.stderr);
  assert.match(restarted.calls, /exec -T pulama-b node \S+ take-fire/);
  assert.doesNotMatch(restarted.calls, / stop pulama-b/);
  const alone = await run(shim, ["pulama", "take-fire"], { envFile: PULAMA_ENV, env: { ...REBUILT, FAKE_PULAMA_STATUS: '{"op":"status","lit":true,"fire":false}' } });
  assert.equal(alone.status, 0, alone.stderr);
  assert.match(alone.calls, /exec -T pulama node \S+ take-fire/);
});
test(`${name}: RED the fire's keeper serves: with two keepers running the verbs reach the one whose status holds the fire, and the operator's lock reaches both`, { skip }, async () => {
  const both = { ...REBUILT, FAKE_PULAMA_B_ID: "p2", FAKE_PULAMA_B_RUNNING: "1", FAKE_PULAMA_B_STATUS: '{"op":"status","lit":true,"fire":true}' };
  const status = await run(shim, ["pulama", "tessera"], { envFile: PULAMA_ENV, env: both });
  assert.match(status.calls, /exec (-T )?pulama-b node \S+ tessera/);
  const lock = await run(shim, ["pulama", "lock"], { envFile: PULAMA_ENV, env: both });
  assert.equal(lock.status, 0, lock.stderr);
  assert.match(lock.calls, /exec -T pulama node \S+ lock\n[\s\S]*exec -T pulama-b node \S+ lock/);
});
test(`${name}: rebuild-image-names-the-keeper: a moved closure a live commit names reads keeper vests; CONTROL: no commit names no keeper`, { skip }, async () => {
  const vests = await run(shim, ["rebuild", "image=true"], { envFile: PULAMA_ENV, checkout: "clean", env: VESTS });
  assert.match(vests.stdout, /"keeper":"vests"/);
  const none = await run(shim, ["rebuild", "image=true"], { envFile: PULAMA_ENV, checkout: "clean", env: { ...VESTS, FAKE_PULAMA_STATUS: '{"op":"status","lit":true}' } });
  assert.doesNotMatch(none.stdout, /"keeper"/);
});
test(`${name}: pulama-name-successor-reads-a-terminal: with no terminal the successor naming refuses and names the lares verb; nothing reaches the pūlama`, { skip }, async () => {
  const r = await run(shim, ["pulama", "name-successor"], { envFile: PULAMA_ENV, checkout: "clean" });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /pulama name-successor reads your route on a terminal; run `lares pulama name-successor` on one \(no successor named\)/);
  assert.doesNotMatch(r.calls, /name-successor/);
});
test(`${name}: RED name-successor-lei-guards-the-spend: with no terminal and no route, a revision unreachable from origin/develop, an image label that differs from D′, and a face of two devices each refuse by name and send nothing to the pūlama; the bench verdict READS and never runs: a green one resting over the tree rides whole, a red or missing one rides as annotation, and each sends one name-successor-lei frame naming D′, the branch, the revision, the CI run as annotation and one device; a device count read nowhere reads one`, { skip: skip || shim !== SH }, async () => {
  const LEI = { ...REBUILT, FAKE_INTENT_SHOW: '{"devices":1}', FAKE_GH_RUN: "77:completed:success" };
  const spend = (env, origin = true, houseFiles = {}) => run(shim, ["pulama", "name-successor", "HEAD", "lei=develop"], { envFile: PULAMA_ENV, checkout: "pulama", origin, houseFiles, env: { ...LEI, ...env } });
  const quiet = (r) => assert.doesNotMatch(r.calls, /name-successor-lei/);
  const frameOf = (r) => JSON.parse(r.calls.match(/exec -T pulama node \S+ name-successor-lei (\{.*\})/)?.[1] ?? "null");
  const far = await spend({ FAKE_IMAGE_CLOSURE: CL("b") }, false);
  assert.notEqual(far.status, 0);
  assert.match(far.stderr, /\(keeper-lei-unreachable\)[\s\S]*lares pulama name-successor/);
  quiet(far);
  const label = await spend({ FAKE_IMAGE_CLOSURE: CL("b") });
  assert.notEqual(label.status, 0);
  const d = label.stderr.match(/reads (sha256:[0-9a-f]{64}) \(keeper-lei-image-differs\)/)?.[1];
  assert.ok(d, label.stderr);
  quiet(label);
  const two = await spend({ FAKE_IMAGE_CLOSURE: d, FAKE_INTENT_SHOW: '{"devices":2}' });
  assert.notEqual(two.status, 0);
  assert.match(two.stderr, /\(keeper-lei-cosign-owed\)[\s\S]*lares pulama name-successor/);
  quiet(two);
  // THE RITE RUNS NO SUITE: a missing verdict annotates and the frame goes.
  const none = await spend({ FAKE_IMAGE_CLOSURE: d });
  assert.equal(none.status, 0, none.stderr);
  assert.match(none.stderr.replace(/\s+/g, " "), /\(keeper-lei-bench-unread\); an annotation, never a gate/);
  assert.equal(frameOf(none)?.bench, null);
  const RED = { "cache/bench/@HEAD@.json": JSON.stringify({ kind: "lares-bench-verdict", v: 1, rev: "@HEAD@", tree: "@TREE@", code: 1, line: "BENCH GATE REFUSES: build (exit 1) · 4 s", steps: [{ name: "build", code: 1, secs: 4 }], secs: 4 }) };
  const red = await spend({ FAKE_IMAGE_CLOSURE: d }, true, RED);
  assert.equal(red.status, 0, red.stderr);
  assert.match(red.stderr.replace(/\s+/g, " "), /BENCH GATE REFUSES: build \(exit 1\)[\s\S]*\(keeper-lei-bench-red\); an annotation, never a gate/);
  assert.equal(frameOf(red)?.bench?.code, 1);
  const GREEN = { "cache/bench/@HEAD@.json": JSON.stringify({ kind: "lares-bench-verdict", v: 1, rev: "@HEAD@", tree: "@TREE@", code: 0, line: "BENCH GATE GREEN at x · 4 steps · 4 s", steps: [{ name: "build", code: 0, secs: 4 }], secs: 4 }) };
  const green = await spend({ FAKE_IMAGE_CLOSURE: d }, true, GREEN);
  assert.equal(green.status, 0, green.stderr);
  const f = frameOf(green);
  assert.ok(f, green.calls);
  assert.deepEqual({ ...f, rev: "r", tree: "t", bench: "v" }, { next: d, branch: "develop", rev: "r", tree: "t", recheck: "same", image: d, bench: "v", ci: "77:completed:success", devices: 1 });
  assert.match(f.rev, /^[0-9a-f]{40}$/);
  assert.deepEqual({ kind: f.bench.kind, rev: f.bench.rev, tree: f.bench.tree, code: f.bench.code }, { kind: "lares-bench-verdict", rev: f.rev, tree: f.tree, code: 0 });
  assert.match(green.stderr, /bench verdict sha256:[0-9a-f]{64} green/);
  // A DEVICE COUNT READ NOWHERE (the vessel locked or down) reads one device, annotated, and the frame goes.
  const unread = await spend({ FAKE_IMAGE_CLOSURE: d, FAKE_INTENT_SHOW: "" });
  assert.equal(unread.status, 0, unread.stderr);
  assert.match(unread.stderr, /read no device count for every lit face; the commit reads one device \(unknown, annotated here\)/);
  assert.equal(frameOf(unread)?.devices, 1);
});
test(`${name}: RED web2-annotates-never-decides (ruling 2026-11-25): a red CI run prints loudly and still sends the frame, an unreachable gh reads unread and blocks nothing, and no gh on the PATH blocks nothing; the local verdict alone decides`, { skip: skip || shim !== SH }, async () => {
  const LEI = { ...REBUILT, FAKE_INTENT_SHOW: '{"devices":1}' };
  const first = await run(shim, ["pulama", "name-successor", "HEAD", "lei=develop"], { envFile: PULAMA_ENV, checkout: "pulama", origin: true, env: { ...LEI, FAKE_IMAGE_CLOSURE: CL("b") } });
  const d = first.stderr.match(/reads (sha256:[0-9a-f]{64}) \(keeper-lei-image-differs\)/)?.[1];
  assert.ok(d, first.stderr);
  const frameOf = (r) => JSON.parse(r.calls.match(/exec -T pulama node \S+ name-successor-lei (\{.*\})/)?.[1] ?? "null");
  const spend = (env) => run(shim, ["pulama", "name-successor", "HEAD", "lei=develop"], { envFile: PULAMA_ENV, checkout: "pulama", origin: true, env: { ...LEI, FAKE_IMAGE_CLOSURE: d, ...env } });
  const redCi = await spend({ FAKE_GH_RUN: "77:completed:failure" });
  assert.equal(redCi.status, 0, redCi.stderr);
  assert.match(redCi.stderr, /CI RED[\s\S]*77:completed:failure[\s\S]*annotation, never a gate/);
  assert.equal(frameOf(redCi)?.ci, "77:completed:failure");
  const down = await spend({ FAKE_GH_RC: "1", FAKE_GH_RUN: "" });
  assert.equal(down.status, 0, down.stderr);
  assert.equal(frameOf(down)?.ci, "unread");
  const noGh = await spend({ FAKE_NO_GH: "1" });
  assert.equal(noGh.status, 0, noGh.stderr);
  assert.equal(frameOf(noGh)?.ci, "unread");
  assert.doesNotMatch(noGh.calls, /^GH /m);
});
test(`${name}: RED name-successor-lei-stays-internal: the rite's own step refuses a person at a terminal and names the rite; nothing reaches the pūlama`, { skip: skip || shim !== SH || !haveScript }, async () => {
  const r = await run(shim, ["pulama", "name-successor", "HEAD", "lei=develop"], { envFile: PULAMA_ENV, checkout: "pulama", origin: true, tty: "", env: { ...REBUILT } });
  assert.notEqual(r.status, 0);
  assert.match(r.stdout, /the rite's own step[\s\S]*lares rite kukulu/);
  assert.doesNotMatch(r.calls, /name-successor-lei/);
});
test(`${name}: RED rebuild-image-names-the-keeper-lei: a moved closure the keeper's lei could spend on reads keeper lei, a stale live commit too; CONTROL: a live, current hand commit reads no lei`, { skip: skip || shim !== SH }, async () => {
  const lei = await run(shim, ["rebuild", "image=true"], { envFile: PULAMA_ENV, checkout: "clean", env: { ...VESTS, FAKE_PULAMA_STATUS: '{"op":"status","lit":true,"keeper":{"v":1},"keeperLei":{"left":3,"floor":true},"leiReady":true}' } });
  assert.match(lei.stdout, /"keeper":"lei"/);
  const pending = await run(shim, ["rebuild", "image=true"], { envFile: PULAMA_ENV, checkout: "clean", env: { ...VESTS, FAKE_PULAMA_STATUS: `{"op":"status","lit":true,"keeper":{"successor":"${CL("c")}"},"leiReady":true}` } });
  assert.doesNotMatch(pending.stdout, /"keeper":"lei"/);
  // A STALE live commit (the pūlama reads `staleSuccessor`) binds nothing current: the lei supersedes it, so the reading names lei.
  const stale = await run(shim, ["rebuild", "image=true"], { envFile: PULAMA_ENV, checkout: "clean", env: { ...VESTS, FAKE_PULAMA_STATUS: `{"op":"status","lit":true,"keeper":{"successor":"${CL("c")}","staleSuccessor":true,"staleSuccessorWhy":"self-successor"},"leiReady":true}` } });
  assert.match(stale.stdout, /"keeper":"lei"/);
});
test(`${name}: rebuild-stops-before-the-down-with-no-terminal: a moved closure, an unlit pūlama (named to its one light door), or an image neither admitted nor offered names the hand act and moves nothing`, { skip }, async () => {
  for (const [env, why] of [
    [{ ...REBUILT, FAKE_IMAGE_CLOSURE: CL("b"), FAKE_PULAMA_CLOSURE: CL("a") }, /the pūlama's code closure moved, and its light reads your route on a terminal; your hand: lares rite kukulu on a terminal/],
    [{ ...REBUILT, FAKE_IMAGE_CLOSURE: CL("a"), FAKE_PULAMA_CLOSURE: CL("a"), FAKE_PULAMA_STATUS: '{"op":"status","lit":false}' }, /the pūlama stands unlit; light it with `lares pulama light admit=true` on a terminal, then `lares rite kukulu` picks up from here/],
    [{ ...REBUILT, FAKE_IMAGE_CLOSURE: CL("a"), FAKE_PULAMA_CLOSURE: CL("a") }, /the pūlama has not admitted this image and no kūkulu offer carries it[\s\S]*your hand: lares rite kukulu on a terminal/],
  ]) {
    const r = await run(shim, ["rebuild"], { envFile: PULAMA_ENV, checkout: "clean", env: { ...env, FAKE_RUNNING_ID: "vessel" } });
    assert.equal(r.status, 2, r.stderr);
    assert.match(r.stderr, /rebuild stops before anything moves/);
    assert.match(r.stderr, why);
    assert.doesNotMatch(r.calls, / stop lares|down --remove-orphans|--force-recreate|pulama-main\.js (lock|light|admit)|up -d --wait lares| node \S+ wear$/m);
  }
});
test(`${name}: rebuild-flows-with-no-terminal-where-no-route-is-owed: a kūkulu offer naming the image, or an admission of it, raises the vessel with no admit; unlock and wear run detached`, { skip }, async () => {
  for (const [houseFiles, env] of [[OFFER, {}], [{}, { FAKE_PULAMA_STATUS: ADMITTED }]]) {
    const r = await run(shim, ["rebuild"], { envFile: PULAMA_ENV, checkout: "clean", wornFace: 2, houseFiles, env: { ...REBUILT, ...env, FAKE_IMAGE_CLOSURE: CL("a"), FAKE_PULAMA_CLOSURE: CL("a") } });
    assert.equal(r.status, 0, r.stderr);
    assert.doesNotMatch(r.calls, /--force-recreate|pulama-main\.js (lock|light|admit)/);
    assert.match(r.calls, /up -d --wait lares[\s\S]* node \S+ wear\n[\s\S]* wear 2/);
    assert.match(r.stderr, /the house stands on revision 0123456789ab, wearing h2/);
  }
});
// A CTRL+C AT THE ADMIT (gate 2) leaves the vessel standing on the image at the floor, the image unadmitted and no offer carrying
// it. The next run reads that house: the vessel stays, and the admit it never took is owed again, never a bare unlock that fails.
const FLOOR = '{"ok":true,"data":{"door":{"op":"custody","unlocked":false}}}';
test(`${name}: rebuild-owes-the-admit-a-ctrl-c-left: a vessel on the image at the floor, the image neither admitted nor offered, owes the admit (no terminal: the hand act, nothing moves); CONTROL: a vessel that holds its key, or an offer naming the image, owes none`, { skip }, async () => {
  const stays = { ...REBUILT, FAKE_IMAGE_REV_LABEL: "@HEAD@", FAKE_RUNNING_ID: "vessel", FAKE_VESSEL_IMAGE: "sha256:new", FAKE_IMAGE_CLOSURE: CL("a"), FAKE_PULAMA_CLOSURE: CL("a") };
  const r = await run(shim, ["rebuild"], { envFile: PULAMA_ENV, checkout: "clean", env: { ...stays, FAKE_CUSTODY_OUTPUT: FLOOR } });
  assert.equal(r.status, 2, r.stderr);
  assert.match(r.stderr, /rebuild stops before anything moves: the pūlama has not admitted this image and no kūkulu offer carries it[\s\S]*your hand: lares rite kukulu on a terminal/);
  assert.doesNotMatch(r.calls, /down --remove-orphans|up -d --wait lares|pulama-main\.js admit/);
  for (const [env, houseFiles] of [[{}, {}], [{ FAKE_CUSTODY_OUTPUT: FLOOR }, OFFER]]) {
    const ok = await run(shim, ["rebuild"], { envFile: PULAMA_ENV, checkout: "clean", houseFiles, env: { ...stays, ...env } });
    assert.equal(ok.status, 0, ok.stderr);
    assert.doesNotMatch(ok.calls, /pulama-main\.js admit/);
    assert.match(ok.stderr, /the vessel runs sha256:new already and stays standing/);
  }
});
test(`${name}: rebuild-owes-the-admit-a-ctrl-c-left, on a terminal: the stayed vessel's admit runs attached, then the unlock`, { skip: skip || !haveScript }, async () => {
  const r = await run(shim, ["rebuild"], { envFile: PULAMA_ENV, tty: "", checkout: "clean", env: { ...REBUILT, FAKE_IMAGE_REV_LABEL: "@HEAD@", FAKE_RUNNING_ID: "vessel", FAKE_VESSEL_IMAGE: "sha256:new", FAKE_IMAGE_CLOSURE: CL("a"), FAKE_PULAMA_CLOSURE: CL("a"), FAKE_CUSTODY_OUTPUT: FLOOR } });
  const lines = r.calls.split("\n");
  const admit = lines.findIndex((l) => /pulama-main\.js admit$/.test(l)), unlock = lines.findIndex((l) => / node \S+ wear$/.test(l));
  assert.ok(admit >= 0 && unlock > admit, `order admit, unlock:\n${r.calls}`);
  assert.doesNotMatch(r.calls, /down --remove-orphans|up -d --wait lares/);
});
test(`${name}: rebuild-keeps-a-lit-pulama-on-a-vessel-only-build: no restand, no light; up, the pūlama's admit on this terminal, the last face worn, one closing line`, { skip: skip || !haveScript }, async () => {
  const r = await run(shim, ["rebuild"], { envFile: PULAMA_ENV, tty: "", checkout: "clean", wornFace: 2, env: { ...REBUILT, FAKE_IMAGE_CLOSURE: CL("a"), FAKE_PULAMA_CLOSURE: CL("a") } });
  assert.equal(r.status, 0, r.stdout);
  assert.doesNotMatch(r.calls, /--force-recreate|pulama-main\.js (lock|light)/);
  const lines = r.calls.split("\n");
  const up = lines.findIndex((l) => /up -d --wait lares/.test(l));
  const admit = lines.findIndex((l) => /pulama-main\.js admit$/.test(l));
  const unlock = lines.findIndex((l) => / node \S+ wear$/.test(l));
  const wear = lines.findIndex((l) => / wear 2 yes=true$/.test(l));
  assert.ok(up >= 0 && admit > up && unlock > admit && wear > unlock, `order up, admit, unlock, wear:\n${r.calls}`);
  assert.doesNotMatch(lines[admit], / -T /, "the admit reads the route on this terminal");
  assert.match(lines[unlock], / -T /, "the vessel's dial reads nothing");
  assert.match(r.stdout, /the house stands on revision 0123456789ab, wearing h2; keep: /);
});
test(`${name}: rebuild-picks-up-where-the-house-stands: after a stop, the image at HEAD builds nothing; a pūlama re-stood but unlit stops the run before anything moves, naming the one light door; once lit, the next run raises up, admit, wear`, { skip: skip || !haveScript }, async () => {
  const resumed = { ...REBUILT, FAKE_IMAGE_REV_LABEL: "@HEAD@", FAKE_PULAMA_IMAGE: "sha256:new" };
  const dark = await run(shim, ["rebuild"], { envFile: PULAMA_ENV, tty: "", checkout: "clean", wornFace: 2, env: { ...resumed, FAKE_PULAMA_STATUS: '{"op":"status","lit":false}' } });
  assert.notEqual(dark.status, 0);
  assert.match(dark.stdout + dark.stderr, /rebuild stops before anything moves: the pūlama stands unlit; light it with `lares pulama light admit=true` on a terminal, then `lares rite kukulu` picks up from here/);
  assert.doesNotMatch(dark.calls, / build |--force-recreate|pulama-main\.js (lock|light|admit)|up -d --wait lares/);
  const lit = await run(shim, ["rebuild"], { envFile: PULAMA_ENV, tty: "", checkout: "clean", wornFace: 2, env: resumed });
  assert.equal(lit.status, 0, lit.stdout);
  assert.doesNotMatch(lit.calls, / build |--force-recreate|pulama-main\.js (lock|light)/);
  assert.match(lit.calls, /up -d --wait lares[\s\S]*pulama-main\.js admit[\s\S]* wear 2/);
});
test(`${name}: rebuild-reads-the-pulama-into-the-reading: image=true names the pūlama's closure, whether it stands lit, whether it admitted the image, and whether a kūkulu offer carries it`, { skip }, async () => {
  const r = await run(shim, ["rebuild", "image=true"], { envFile: PULAMA_ENV, checkout: "clean", houseFiles: OFFER, env: { ...REBUILT, FAKE_IMAGE_CLOSURE: CL("a"), FAKE_PULAMA_CLOSURE: CL("a"), FAKE_PULAMA_STATUS: ADMITTED } });
  assert.equal(r.status, 0, r.stderr);
  const reading = JSON.parse(r.stdout.trim().split("\n").at(-1));
  assert.deepEqual({ pulama: reading.pulama, lit: reading.lit, admitted: reading.admitted, offer: reading.offer, vessel: reading.vessel }, { pulama: "closure-level", lit: true, admitted: true, offer: true, vessel: "down" });
  const moved = await run(shim, ["rebuild", "image=true"], { envFile: PULAMA_ENV, checkout: "clean", env: { ...REBUILT, FAKE_IMAGE_CLOSURE: CL("b"), FAKE_PULAMA_CLOSURE: CL("a") } });
  assert.equal(JSON.parse(moved.stdout.trim().split("\n").at(-1)).pulama, "moved");
});
test(`${name}: pulama-restand-recreates-on-the-current-image: it locks a running pūlama, recreates it with --force-recreate, and names it unlit (\`lares pulama light admit=true\` lights it and admits under the same route); it never lights or admits`, { skip }, async () => {
  const r = await run(shim, ["pulama", "restand"], { envFile: PULAMA_ENV, env: { FAKE_PULAMA_ID: "p1", FAKE_IMAGE_ID: "sha256:new" } });
  assert.equal(r.status, 0, r.stderr);
  const lines = r.calls.split("\n");
  const lock = lines.findIndex((l) => /--profile pulama exec -T pulama node packages\/lararium-node\/dist\/src\/pulama-main\.js lock$/.test(l));
  const recreate = lines.findIndex((l) => /--profile pulama up -d --force-recreate pulama$/.test(l));
  assert.ok(lock >= 0 && recreate > lock, `order lock, recreate:\n${r.calls}`);
  assert.doesNotMatch(r.calls, /--no-recreate/);
  assert.doesNotMatch(r.calls, /pulama-main\.js (light|admit|image)/, "restand reads no route and reports no image");
  assert.match(r.stderr, /stands unlit on sha256:new/);
  assert.match(r.stderr, /`lares pulama light admit=true` on a terminal lights it by your route and admits the image under the same proof/);
  assert.doesNotMatch(r.calls, /pulama-main\.js (light|admit)/);
  // A pūlama that stands stopped holds no key: nothing to lock, and it recreates.
  const stopped = await run(shim, ["pulama", "restand"], { envFile: PULAMA_ENV, env: { FAKE_IMAGE_ID: "sha256:new" } });
  assert.equal(stopped.status, 0, stopped.stderr);
  assert.doesNotMatch(stopped.calls, /pulama-main\.js lock/);
  assert.match(stopped.calls, /--profile pulama up -d --force-recreate pulama/);
});
test(`${name}: pulama-restand-refuses-beside-a-vessel: a standing vessel, an unknown vessel or pūlama, an argument, or a refused lock recreate nothing`, { skip }, async () => {
  const standing = await run(shim, ["pulama", "restand"], { envFile: PULAMA_ENV, env: { FAKE_RUNNING_ID: "cid", FAKE_PULAMA_ID: "p1" } });
  assert.notEqual(standing.status, 0);
  assert.match(standing.stderr, /pulama restand refuses while the lares vessel stands; run `?(tools\/lares-container\.(sh|ps1) )?down`? first/);
  const unknown = await run(shim, ["pulama", "restand"], { envFile: PULAMA_ENV, env: { FAKE_PS_RC: "1", FAKE_PULAMA_ID: "p1" } });
  assert.notEqual(unknown.status, 0);
  assert.match(unknown.stderr, /pulama restand refuses: .*reads unknown/);
  const pUnknown = await run(shim, ["pulama", "restand"], { envFile: PULAMA_ENV, env: { FAKE_PULAMA_PS_RC: "1" } });
  assert.notEqual(pUnknown.status, 0);
  assert.match(pUnknown.stderr, /pulama restand refuses: .*reads unknown/);
  const extra = await run(shim, ["pulama", "restand", "now"], { envFile: PULAMA_ENV });
  assert.notEqual(extra.status, 0);
  assert.match(extra.stderr, /pulama restand takes no arguments/);
  const refused = await run(shim, ["pulama", "restand"], { envFile: PULAMA_ENV, env: { FAKE_PULAMA_ID: "p1", FAKE_EXEC_RC: "1" } });
  assert.notEqual(refused.status, 0);
  assert.match(refused.stderr, /the pūlama refused the lock; nothing recreated/);
  for (const r of [standing, unknown, pUnknown, extra, refused]) {
    assert.doesNotMatch(r.calls, /--force-recreate/);
    assert.doesNotMatch(r.calls, /pulama-main\.js (light|admit)/);
  }
});
// A STOPPED KEEPER NEVER REVIVES: `--no-recreate` restarts a stopped container as it stood, old image and old mounts, so the stand
// removes a stopped keeper before it stands one; a lit keeper stays lit, and `pulama down` removes what it stops.
const LEI_STANDS = { FAKE_RUNNING_ID: "cid", FAKE_LEI_SHOW: JSON.stringify({ ok: true, data: { faces: [{ lei: { standing: true, returnsLeft: 2 } }] } }) };
test(`${name}: stopped-keeper-never-revives: the stand removes a stopped keeper before it stands one, and a lit keeper stays untouched`, { skip }, async () => {
  const stopped = await run(shim, ["up"], { envFile: PULAMA_ENV, env: { ...LEI_STANDS, FAKE_PULAMA_STOPPED_ID: "old" } });
  assert.match(stopped.stderr, /the pulama keeper stands stopped; removing it/);
  assert.match(stopped.calls, /--profile pulama rm -f pulama\n[\s\S]*--profile pulama up -d --no-recreate/);
  const lit = await run(shim, ["up"], { envFile: PULAMA_ENV, env: { ...LEI_STANDS, ...KEEPER, FAKE_PULAMA_STOPPED_ID: "p1" } });
  assert.doesNotMatch(lit.calls, /--profile pulama rm /);
  const none = await run(shim, ["up"], { envFile: PULAMA_ENV, env: LEI_STANDS });
  assert.doesNotMatch(none.calls, /--profile pulama rm /);
});
test(`${name}: pulama down stops every keeper, and the burnt verbs (up, keeper-land) answer the usage: up stands and lights the keeper`, { skip }, async () => {
  for (const burnt of [["up"], ["keeper-land"]]) {
    const r = await run(shim, ["pulama", ...burnt], { envFile: PULAMA_ENV });
    assert.equal(r.status, 2, `pulama ${burnt.join(" ")}: ${r.stderr}`);
    assert.match(r.stderr, /pulama takes down, restand, light/);
    assert.doesNotMatch(r.calls, /pulama-main\.js (light|keeper-land)|--profile pulama up /);
  }
  const down = await run(shim, ["pulama", "down"], { envFile: PULAMA_ENV });
  assert.equal(down.status, 0, down.stderr);
  assert.match(down.calls, /--profile pulama stop pulama/);
  assert.match(down.calls, /--profile pulama rm -f pulama pulama-b/, "down removes the keepers it stops, so no stopped one waits to revive");
  const early = await run(shim, ["pulama", "down"], { envFile: PULAMA_ENV, env: { FAKE_RUNNING_ID: "vessel" } });
  assert.equal(early.status, 2, "a vessel locks once its keeper leaves, so the keeper goes last");
  assert.match(early.stderr, name === "sh" ? /the vessel still stands, and it locks once its keeper leaves; run `lares rite down`, which closes the vessel first and the keeper last/ : /run `lares down` first, then `lares pulama down`/);
  assert.doesNotMatch(early.calls, /--profile pulama (stop|rm)/);
  const bad = await run(shim, ["pulama", "burn"], { envFile: PULAMA_ENV });
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /pulama takes/);
});
test(`${name}: pulama rekey reaches the pūlama's hand verb for one slot, and a malformed slot refuses before any exec`, { skip }, async () => {
  for (const slot of ["vessel", "2"]) {
    const r = await run(shim, ["pulama", "rekey", slot], { envFile: PULAMA_ENV });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.calls, new RegExp(`--profile pulama exec (-T )?pulama node packages/lararium-node/dist/src/pulama-main\\.js rekey ${slot}$`, "m"));
  }
  for (const argv of [["pulama", "rekey"], ["pulama", "rekey", "h2"], ["pulama", "rekey", "vessel", "2"]]) {
    const bad = await run(shim, argv, { envFile: PULAMA_ENV });
    assert.notEqual(bad.status, 0);
    assert.match(bad.stderr, /pulama rekey takes one slot: vessel, or a face ordinal/);
    assert.doesNotMatch(bad.calls, /pulama-main\.js rekey/);
  }
});
test(`${name}: up-names-the-light-door-for-a-dark-keeper: on a terminal or none, the keeper stays dark, no route gets asked, and up names \`lares pulama light admit=true\``, { skip }, async () => {
  const DARK = { FAKE_RUNNING_ID: "cid", FAKE_PULAMA_ID: "pid", FAKE_PULAMA_STATUS: '{"op":"status","lit":false}' };
  const none = await run(shim, ["up"], { envFile: PULAMA_ENV, env: DARK });
  assert.doesNotMatch(none.calls, /pulama-main\.js light/, "no terminal: no route asked");
  assert.match(none.stderr, /the keeper stays dark: [\s\S]*the keeper lights by your route at one door: `lares pulama light admit=true` on a terminal or glass, gated by your password/);
  if (!haveScript || (SUITE_SEAT && !HAVE_UNSHARE)) return;
  const hand = await run(shim, ["up"], { envFile: PULAMA_ENV, tty: "", env: DARK });
  assert.doesNotMatch(hand.calls, /pulama-main\.js light/, "a terminal asks no route here either");
  assert.match(hand.stdout + hand.stderr, /`lares pulama light admit=true` on a terminal or glass, gated by your password/);
});
}

// THE CLOSURE NAMES ITS MEMBERS IN ONE ORDER (course pulama-unblur): `--list` prints each `<sha256>  <path>` it hashes, sorted by
// path, the same lines on every read, and the digest hashes exactly those lines.
test("pulama-closure: --list names every member it hashes, sorted by path and the same on each read, and the digest hashes those lines", async () => {
  const dir = await mkdtemp(join(tmpdir(), "pulama-closure-"));
  try {
    await plantPulamaTree(dir);
    const read = (...a) => { const r = spawnSync("node", [join(ROOT, "tools/pulama-closure.mjs"), dir, ...a], { encoding: "utf8" }); assert.equal(r.status, 0, r.stderr); return r.stdout; };
    const list = read("--list");
    assert.equal(read("--list"), list, "two reads name the same members");
    const paths = list.trim().split("\n").map((l) => l.replace(/^[0-9a-f]{64}  /, ""));
    assert.deepEqual(paths, [...paths].sort(), "members print sorted by path");
    assert.deepEqual(paths, ["packages/lararium-mesh/package.json", "packages/lararium-mesh/src/index.ts", "packages/lararium-node/package.json", "packages/lararium-node/src/pulama-a.ts", "packages/lararium-node/src/pulama-main.ts"]);
    assert.equal(read().trim(), `sha256:${createHash("sha256").update(list).digest("hex")}`);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

// A PULL REQUEST NAMES WHETHER IT MOVES THE CLOSURE (course pulama-unblur): tools/pulama-closure-moves.mjs reads two revisions of a
// checkout and prints `yes` with the members that moved, `no`, or `unread`; every reading exits 0, informational in CI.
test("pulama-closure-moves: a commit the pūlama never reaches reads no; one it reaches reads yes and names the member; an unknown revision reads unread; all exit 0", async () => {
  const dir = await mkdtemp(join(tmpdir(), "pulama-closure-moves-"));
  try {
    await plantPulamaTree(dir);
    const git = (...a) => spawnSync("git", ["-C", dir, "-c", "user.name=t", "-c", "user.email=t@t", ...a], { encoding: "utf8" });
    git("init", "-q"); git("add", "."); git("commit", "-qm", "seed");
    await writeFile(join(dir, "packages/lararium-node/src/main.ts"), "export const vessel = 9;\n");
    git("commit", "-qam", "vessel only");
    await writeFile(join(dir, "packages/lararium-node/src/pulama-a.ts"), "export const a = 9;\n");
    git("commit", "-qam", "pulama");
    const moves = (...a) => spawnSync("node", [join(ROOT, "tools/pulama-closure-moves.mjs"), ...a], { cwd: dir, encoding: "utf8", env: { ...process.env, GIT_CEILING_DIRECTORIES: tmpdir() } });
    const no = moves("HEAD~2", "HEAD~1");
    assert.equal(no.status, 0, no.stderr);
    assert.match(no.stdout, /^moves the pūlama closure: no \(sha256:[0-9a-f]{12}\)$/m);
    const yes = moves("HEAD~1", "HEAD");
    assert.equal(yes.status, 0, yes.stderr);
    assert.match(yes.stdout, /^moves the pūlama closure: yes \(sha256:[0-9a-f]{12} -> sha256:[0-9a-f]{12}\)/m);
    assert.match(yes.stdout, /^- `packages\/lararium-node\/src\/pulama-a\.ts` moves$/m);
    assert.doesNotMatch(yes.stdout, /main\.ts/);
    const unread = moves("no-such-rev", "HEAD");
    assert.equal(unread.status, 0);
    assert.match(unread.stdout, /^moves the pūlama closure: unread \(no-such-rev: /m);
    assert.equal(moves().status, 2);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

// THE KŪKULU READING (course pulama-unblur): `pulama status` names, from the checkout's closure against the running pūlama's, the
// pūlama's status and the kukulu lei on the checkout's branch, whether the next kūkulu runs alone or needs a hand. One table
// (packages/lares-cli/tests/fixtures/kukulu-hand.json) welds this line to rite-kukulu.ts `kukuluHand` and to the rite itself.
test("sh: pulama-status-names-the-kukulu-reading: each entry of the shared table reads its one line behind `pulama status`", async () => {
  const table = JSON.parse(await readFile(join(ROOT, "packages/lares-cli/tests/fixtures/kukulu-hand.json"), "utf8"));
  const planted = await mkdtemp(join(tmpdir(), "pulama-closure-"));
  let mine;
  try { await plantPulamaTree(planted); mine = spawnSync("node", [join(ROOT, "tools/pulama-closure.mjs"), planted], { encoding: "utf8" }).stdout.trim(); }
  finally { await rm(planted, { recursive: true, force: true }); }
  const leiShow = { true: { standing: true, returnsLeft: 3 }, absent: { refusal: "absent" }, "returns-spent": { standing: true, returnsLeft: 0 } };
  for (const entry of table.entries) {
    const f = { vessel: "standing", current: false, keeper: null, ...entry.facts };
    // `admitted` and `offer` name the image the tag holds where it carries the head (its revision label), whatever the vessel runs;
    // `kept`: the tag holds an older revision, and a kept image `rev-<head12>` carries the head's, so they name that one.
    const himg = f.kept ? "sha256:kept" : "sha256:new";
    const status = { op: "status", ...(f.lit === null ? {} : { lit: f.lit }), ...(f.keeper === "vests" ? { vestReady: mine } : {}), ...(f.keeper === "lei" ? { leiReady: true } : {}), ...(f.admitted ? { admitted: [himg] } : {}) };
    const env = {
      FAKE_IMAGE_ID: "sha256:new", FAKE_IMAGE_REV_LABEL: (f.admitted || f.offer) && !f.kept ? "@HEAD@" : "e".repeat(40),
      ...(f.kept ? { FAKE_KEPT_ID: himg, FAKE_KEPT_LABEL: "@HEAD@" } : {}),
      ...(f.pulama === "absent" ? {} : { FAKE_PULAMA_ID: "p1", FAKE_PULAMA_IMAGE: "sha256:old", FAKE_PULAMA_CLOSURE: f.pulama === "level" ? mine : `sha256:${"b".repeat(64)}`, FAKE_PULAMA_STATUS: JSON.stringify(status) }),
      ...(f.vessel === "standing" ? { FAKE_RUNNING_ID: "cid", FAKE_VESSEL_IMAGE: "sha256:vimg", FAKE_VESSEL_REV_LABEL: f.current ? "@HEAD@" : "f".repeat(40) } : {}),
      ...(f.lei === null ? {} : { FAKE_LEI_SHOW: JSON.stringify({ ok: true, data: { lei: leiShow[String(f.lei)] } }) }),
    };
    const houseFiles = f.offer ? { "config/kukulu-offer.json": `{"faces":[{"image":"${himg}"}]}\n` } : {};
    const r = await run(SH, ["pulama", "status"], { envFile: PULAMA_ENV, checkout: "pulama", env, houseFiles, ...(f.sync ? { sync: f.sync } : {}) });
    assert.equal(r.status, 0, `${entry.name}: ${r.stderr}`);
    const said = /^lares-container: kūkulu at [0-9a-f]{12}: (.*?)(?: · closure (sha256:[0-9a-f]{12}) · pūlama (\S+))?$/m.exec(r.stderr);
    assert.ok(said, `${entry.name}: no kūkulu line in ${r.stderr}`);
    assert.equal(said[1], entry.line, `${entry.name}\nCALLS ${r.calls}`);
    // A sync that stops names no closure: the rite stops before any image.
    const stops = entry.line.includes("the rite stops at the sync") || entry.line.endsWith("stands detached");
    if (stops) {
      assert.equal(said[2], undefined, entry.name);
      assert.doesNotMatch(r.calls, /lei show/, `${entry.name}: a sync that stops reads no lei (a detached head names no branch)`);
    } else assert.equal(said[2], mine.slice(0, 19), `${entry.name}: the line names the checkout's closure`);
    if (f.lei !== null && f.vessel === "standing" && !stops) assert.match(r.calls, /exec -T lares node \S+ lei show rite=kukulu branch=\S+ json=true/, entry.name);
  }
  // No closure reads (a checkout with no pūlama entry): the line says so, and the status still answers.
  const bare = await run(SH, ["pulama", "status"], { envFile: PULAMA_ENV, checkout: "clean", env: { FAKE_PULAMA_ID: "p1" } });
  assert.equal(bare.status, 0, bare.stderr);
  assert.match(bare.stderr, /^lares-container: kūkulu at [0-9a-f]{12}: reads unknown: the checkout's pūlama closure reads nowhere/m);
  assert.match(bare.calls, /pulama-main\.js status/);
});

// THE PŪLAMA'S CODE CLOSURE (tools/pulama-closure.mjs): a vessel-only change keeps the digest; a change the pūlama reaches moves it.
test("pulama-closure: a vessel-only change keeps the digest; a module the entry imports, or a workspace package it imports, moves it", async () => {
  const dir = await mkdtemp(join(tmpdir(), "pulama-closure-"));
  try {
    await plantPulamaTree(dir);
    const digest = () => { const r = spawnSync("node", [join(ROOT, "tools/pulama-closure.mjs"), dir], { encoding: "utf8" }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
    const first = digest();
    assert.match(first, /^sha256:[0-9a-f]{64}$/);
    await writeFile(join(dir, "packages/lararium-node/src/main.ts"), "export const vessel = 99;\n");
    await writeFile(join(dir, "packages/lararium-web/src/index.ts"), "export const w = 99;\n");
    assert.equal(digest(), first, "the vessel's own code and a package the pūlama never imports leave the closure");
    await writeFile(join(dir, "packages/lararium-node/src/pulama-a.ts"), "export const a = 2;\n");
    const moved = digest();
    assert.notEqual(moved, first, "a module the entry imports moves it");
    await writeFile(join(dir, "packages/lararium-mesh/src/index.ts"), "export const m = 3;\n");
    assert.notEqual(digest(), moved, "a workspace package the entry imports moves it");
    const list = spawnSync("node", [join(ROOT, "tools/pulama-closure.mjs"), dir, "--list"], { encoding: "utf8" }).stdout;
    assert.match(list, /  packages\/lararium-node\/src\/pulama-main\.ts$/m);
    assert.doesNotMatch(list, /  packages\/lararium-node\/src\/main\.ts$/m, "the vessel's entry rides outside the closure");
    const none = spawnSync("node", [join(ROOT, "tools/pulama-closure.mjs"), tmpdir()], { encoding: "utf8" });
    assert.notEqual(none.status, 0);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

// THE LABEL MOVES WHEN WHAT THE PŪLAMA RUNS MOVES: comments, the package modules it never imports, and the lock's other
// dependencies leave it; code it runs and a dependency it loads move it.
test("pulama-closure: comments, an unreached module of a reached package, an unreached package and an unloaded dependency keep the digest; code it runs and a loaded dependency move it", async () => {
  const dir = await mkdtemp(join(tmpdir(), "pulama-closure-"));
  try {
    await plantPulamaTree(dir);
    const put = async (rel, text) => { await mkdir(join(dir, rel, ".."), { recursive: true }); await writeFile(join(dir, rel), text); };
    await put("packages/lararium-mesh/package.json", '{"name":"@lararium/mesh","exports":{".":{"import":"./dist/index.js"}}}\n');
    await put("packages/lararium-mesh/src/index.ts", 'import { l } from "left-pad";\n// the mesh barrel\nexport const m = l + 2; // two\nexport const re = /a\\/\\//.test("a//") ? `x ${1} // not a comment` : "// kept";\n');
    await put("packages/lararium-mesh/src/unused.ts", "export const u = 1;\n");
    await put("packages/lararium-node/package.json", '{"name":"@lararium/node","dependencies":{"@lararium/mesh":"workspace:*"}}\n');
    const lock = (leftPad, other) => `lockfileVersion: '9.0'\n\nimporters:\n\n  .:\n    devDependencies:\n      other:\n        specifier: ${other}\n        version: ${other}\n\n  packages/lararium-mesh:\n    dependencies:\n      left-pad:\n        specifier: ${leftPad}\n        version: ${leftPad}\n\npackages:\n\n  left-pad@${leftPad}:\n    resolution: {integrity: sha512-a}\n\n  other@${other}:\n    resolution: {integrity: sha512-b}\n\nsnapshots:\n\n  left-pad@${leftPad}: {}\n\n  other@${other}: {}\n`;
    await put("pnpm-lock.yaml", lock("1.0.0", "2.0.0"));
    const digest = () => { const r = spawnSync("node", [join(ROOT, "tools/pulama-closure.mjs"), dir], { encoding: "utf8" }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
    const first = digest();
    await put("packages/lararium-mesh/src/index.ts", 'import { l } from "left-pad";\n/* a longer note\n   over two lines */\nexport const m = l + 2;\nexport const re = /a\\/\\//.test("a//") ? `x ${1} // not a comment` : "// kept"; // trailing\n');
    assert.equal(digest(), first, "a comment-only edit in a reached file keeps the label");
    await put("packages/lararium-mesh/src/unused.ts", "export const u = 99;\n");
    assert.equal(digest(), first, "an edit in a module of a reached package that nothing the pūlama imports reads keeps the label");
    await put("packages/lararium-web/src/index.ts", "export const w = 99;\n");
    await put("pnpm-lock.yaml", lock("1.0.0", "3.0.0"));
    assert.equal(digest(), first, "an edit in a package the pūlama never imports, and a lock change in a dependency it never loads, keep the label");
    await put("packages/lararium-mesh/src/index.ts", 'import { l } from "left-pad";\nexport const m = l + 3;\nexport const re = /a\\/\\//.test("a//") ? `x ${1} // not a comment` : "// kept";\n');
    const ran = digest();
    assert.notEqual(ran, first, "an edit to code the pūlama runs moves the label");
    await put("packages/lararium-mesh/src/index.ts", 'import { l } from "left-pad";\nexport const m = l + 3;\nexport const re = /a\\/\\//.test("a//") ? `x ${1} // not a comment` : "// moved";\n');
    assert.notEqual(digest(), ran, "a string that holds `//` is code, never a comment");
    await put("pnpm-lock.yaml", lock("1.1.0", "3.0.0"));
    assert.notEqual(digest(), ran, "a lock change to a dependency the pūlama loads moves the label");
  } finally { await rm(dir, { recursive: true, force: true }); }
});

// THE SOURCE PARAMS: a spirit verb names its host file as `file=`, as the call shape's put names `file=` (above).
for (const [name, shim, skip] of [["sh", SH, false], ["ps1", PS1, !havePwsh]]) {
  const env = { LARES_HOUSE: "@HOUSE@", LARES_WORKSPACE: "/w", FAKE_RUNNING_ID: "vessel" };
  const wire = ["spirit", "hum", "om-wright"];
  const bytes = Buffer.from("one\r\ntwo\r\n\r\n");
  test(`${name}: a spirit verb carries file= host bytes`, { skip }, async () => {
    const r = await run(shim, [...wire, "file=@HOST_FILE@"], { env, hostInput: bytes });
    assert.equal(r.status, 0, r.stderr); assert.deepEqual(r.received, bytes); assert.match(r.calls, /file=-/);
  });
  for (const [label, params, hostInput] of [["missing file", ["file=@HOST_FILE@"]], ["empty file", ["file="]], ["two files", ["file=@HOST_FILE@", "file=@HOST_FILE@"], bytes]]) {
    test(`${name}: a spirit verb refuses ${label} before docker`, { skip }, async () => {
      const r = await run(shim, [...wire, ...params], { env, hostInput });
      assert.notEqual(r.status, 0); assert.equal(r.calls, "");
    });
  }
  test(`${name}: a spirit verb passes stdin and leaves a text value alone`, { skip }, async () => {
    const piped = await run(shim, [...wire, "file=-"], { env, input: bytes });
    // A run that never reached its exec (a refusal, a spawn timeout under load) names itself here, never as a bare null below.
    assert.equal(piped.status, 0, `${piped.stderr}${piped.error ? ` (${piped.error.message})` : ""}${piped.signal ? ` (signal ${piped.signal})` : ""}`);
    assert.deepEqual(piped.received, bytes);
    const value = await run(shim, [...wire, "text=file=x", "note=file=y"], { env });
    assert.equal(value.status, 0, value.stderr); assert.equal(value.received, null);
    const slotted = await run(shim, ["spirit", "ah", "lares-alpha", "text=--note", "slot=#/a", "file=@HOST_FILE@"], { env, hostInput: bytes });
    assert.equal(slotted.status, 0, slotted.stderr); assert.deepEqual(slotted.received, bytes);
    assert.match(slotted.calls, /file=-/);
  });
}


for (const [name, shim, skip] of [["sh", SH, false], ["ps1", PS1, !havePwsh]]) {
  const env = { LARES_HOUSE: "@HOUSE@", LARES_WORKSPACE: "/w", FAKE_RUNNING_ID: "vessel" };
  const wire = ["spirit", "hum", "om-wright"];
  test(`${name}: a vessel refusal survives an unread host stream`, { skip }, async () => {
    for (const size of [10, 1024 * 1024]) {
      const r = await run(shim, [...wire, "file=@HOST_FILE@"], { env, hostInput: Buffer.alloc(size), refuseInput: true });
      assert.equal(r.status, 2, r.stderr); assert.match(r.stderr, /usage refusal/); assert.doesNotMatch(r.calls, / stop INT /);
    }
  });
  test(`${name}: non-regular host sources refuse before docker`, { skip }, async () => {
    for (const [path, fifo] of [["@HOST_FILE@", true], ["/dev/zero", false], ["/proc/self/stat", false]]) {
      const r = await run(shim, [...wire, `file=${path}`], { env, fifo });
      assert.equal(r.status, 2, r.stderr); assert.match(r.stderr, /cannot read host file/); assert.equal(r.calls, "");
    }
  });
  test(`${name}: param and verb spelling keep case`, { skip }, async () => {
    for (const args of [[...wire, "FILE=@HOST_FILE@"], ["SPIRIT", "hum", "om-wright", "file=@HOST_FILE@"]]) {
      const r = await run(shim, args, { env, hostInput: "host" });
      assert.equal(r.status, 0, r.stderr); assert.equal(r.received, null); assert.match(r.calls, /host\.mem/);
    }
  });
  test(`${name}: a file= source carries a newline in its path`, { skip: skip || name === "ps1" }, async () => {
    const r = await run(shim, [...wire, "file=@HOST_FILE@"], { env, hostName: "a\nb", hostInput: "host" });
    assert.equal(r.status, 0, r.stderr); assert.deepEqual(r.received, Buffer.from("host"));
  });
  test(`${name}: end of options leaves a spirit verb's later sources untouched`, { skip }, async () => {
    const r = await run(shim, ["spirit", "hum", "om-wright", "--", "file=@HOST_FILE@"], { env, hostInput: "host" });
    assert.equal(r.status, 0, r.stderr); assert.equal(r.received, null); assert.match(r.calls, /-- file=.*host\.mem/);
  });
}


for (const [name, shim, skip] of [["sh", SH, false], ["ps1", PS1, !havePwsh]]) {
  test(`${name}: a colon followed by dashes stays in the named file path`, { skip }, async () => {
    const r = await run(shim, ["spirit", "hum", "om-wright", "file=@HOST_FILE@"], { env: { LARES_HOUSE: "@HOUSE@", LARES_WORKSPACE: "/w", FAKE_RUNNING_ID: "vessel" }, hostName: "x:--y", hostInput: "named" });
    assert.equal(r.status, 0, r.stderr); assert.deepEqual(r.received, Buffer.from("named"));
  });
}
for (const [name, shim, skip] of [["sh", SH, false], ["ps1", PS1, !havePwsh]]) {
  const env = { LARES_HOUSE: "@HOUSE@", LARES_WORKSPACE: "/w", FAKE_RUNNING_ID: "vessel" };
  test(`${name}: dash-prefixed source paths preserve the host file or refuse before docker`, { skip }, async () => {
    const lines = [["spirit", "hum", "om-wright", "file=-x:y"], ["spirit", "ah", "lares-alpha", "slot=#/a", "file=-x:y"]];
    for (const line of lines) {
      const r = await run(shim, line, { env, hostCwd: true, hostName: "-x:y", hostInput: "right", hostSibling: "wrong" });
      if (name === "ps1") {
        assert.notEqual(r.status, 0, line.join(" ")); assert.match(r.stderr, /path starts with \.\//); assert.equal(r.calls, "");
      } else {
        assert.equal(r.status, 0, r.stderr); assert.deepEqual(r.received, Buffer.from("right"), line.join(" "));
      }
    }
  });
  test(`${name}: a spirit verb's stdin source passes through`, { skip }, async () => {
    const r = await run(shim, ["spirit", "ah", "lares-alpha", "slot=#/a", "file=-"], { env, input: "stdin bytes" });
    assert.equal(r.status, 0, r.stderr); assert.deepEqual(r.received, Buffer.from("stdin bytes"));
  });
}

test("the hand verbs the shims send to the pūlama stay the names it dispatches (name-successor, name-successor-lei)", async () => {
  const { readFileSync } = await import("node:fs");
  const { handVerbExit } = await import("../packages/lararium-node/dist/src/pulama-verbs.js");
  const sh = readFileSync(new URL("./lares-container.sh", import.meta.url), "utf8");
  const ps = readFileSync(new URL("./lares-container.ps1", import.meta.url), "utf8");
  // The pūlama knows each op as an act that must land: its landing reading exits 0 and a refusal exits 1 (an op it never
  // dispatches exits 0 on any reading, so a renamed op reads red here).
  for (const op of ["name-successor", "name-successor-lei"]) {
    assert.equal(handVerbExit(op, { reading: "named" }), 0, `the pūlama lands ${op} on "named"`);
    assert.equal(handVerbExit(op, { reading: "pulama-locked" }), 1, `the pūlama dispatches ${op}`);
  }
  assert.match(sh, /node "\$PULAMA_MAIN" name-successor "/);
  assert.match(sh, /node "\$PULAMA_MAIN" name-successor-lei "/);
  assert.match(ps, /\$PulamaMain, 'name-successor'/);
});

// ── THE WAKING (`lares rite hoala`, hoʻāla) AND THE HOʻĀLA LEI: the boot order, keeper first ──
// The sh shim alone carries these (the ps1 twin owes the same walk). A case that reads a HAND runs as one where a harness stands
// above the suite only through `run`'s fresh pid namespace, so it skips where that namespace cannot stand.
{
  const shim = SH;
  const handless = SUITE_SEAT && !HAVE_UNSHARE;
  const DARK = '{"op":"status","lit":false}';
  const litAdmitting = (...ids) => `{"op":"status","lit":true,"admitted":[${ids.map((i) => `"${i}"`).join(",")}],"ended":[]}`;
  const LOCKED = '{"ok":true,"data":{"door":{"op":"custody","unlocked":false}}}';
  const HELD = '{"ok":true,"data":{"door":{"op":"custody","unlocked":true}}}';
  const WORN = '{"ok":true,"data":{"clean":true,"items":[],"unanswered":[],"facesLit":[0,2],"worn":2}}';
  const WOKE = '{"op":"hoala","reading":"woke","n":1,"of":3,"left":2}';
  /** After a host restart: the vessel came back attached and locked, the keeper came back dark, on the image it admitted. */
  const RESTARTED = { FAKE_RUNNING_ID: "cid", FAKE_PULAMA_ID: "pid", FAKE_PULAMA_STATUS: DARK, FAKE_PULAMA_STATUS_AFTER: litAdmitting("sha256:feedface"), FAKE_CUSTODY_OUTPUT: LOCKED, FAKE_CUSTODY_AFTER: HELD, FAKE_UNLOCK_NEEDS_LIT: "1", FAKE_CENSUS_JSON: WORN };
  const verdict = (r) => (r.stdout.match(/^lares-container: hoala: .*$/m) ?? [""])[0];

  test("sh: RED hoala-wakes-by-the-lei: a restart with a hoʻāla lei standing -> the keeper lit with no route and no terminal, one return spent, the vessel opened by the keeper's dial, one verdict line", async () => {
    const r = await run(shim, ["rite", "hoala"], { envFile: PULAMA_ENV, env: { ...RESTARTED, FAKE_HOALA_ANSWER: WOKE } });
    assert.equal(r.status, 0, r.stderr);
    const lines = r.calls.split("\n");
    const keeper = lines.findIndex((l) => /--profile pulama up -d --no-recreate pulama/.test(l));
    const wake = lines.findIndex((l) => /exec -T pulama node \S+pulama-main\.js hoala$/.test(l));
    const dial = lines.findIndex((l) => /-T lares node \S+ wear$/.test(l));
    assert.ok(keeper >= 0 && wake > keeper && dial > wake, `order keeper, waking, dial:\n${r.calls}`);
    assert.equal(lines.filter((l) => /pulama-main\.js hoala$/.test(l)).length, 1, "one return spent, by one waking");
    assert.doesNotMatch(r.calls, /pulama-main\.js light/, "no route was asked");
    assert.doesNotMatch(r.calls, / build |restart lares/, "the waking builds no image and restarts no vessel that opens");
    assert.match(r.stderr, /the keeper stands lit again by the kukulu lei keeper half: one return spent, 2 left; it asked no route and left one receipt/);
    assert.equal(verdict(r), "lares-container: hoala: found the keeper dark, the vessel locked; did lit the keeper by the kukulu lei keeper half (2 return(s) left), opened the vessel by the keeper's dial; now the keeper lit, the vessel unlocked, faces open: h0, h2, wearing h2");
  });

  test("sh: RED hoala-a-seat-spends-through-the-start-path: an AI seat's hoala wakes by the lei and dials, as a hand's does", async () => {
    const r = await run(shim, ["rite", "hoala"], { envFile: PULAMA_ENV, rawSeat: true, env: { ...RESTARTED, FAKE_HOALA_ANSWER: WOKE, CLAUDECODE: "1" } });
    assert.equal(r.status, 0, r.stderr);
    assert.match(verdict(r), /did lit the keeper by the kukulu lei keeper half \(2 return\(s\) left\), opened the vessel by the keeper's dial/);
    assert.doesNotMatch(r.calls, /pulama-main\.js light/);
  });

  for (const [reading, why] of [["hoala-returns-spent", "the returns of the kukulu lei keeper half lie spent"], ["hoala-lei-unstrung", "the kukulu lei keeper half stands unstrung"], ["hoala-lei-absent", "no kukulu lei keeper half stands"]]) {
    test(`sh: RED hoala-stops-at-the-locked-floor (${reading}): with no terminal the keeper stays dark, no route reads, no try spends, and the verdict names the hand's one act and the re-string cure`, async () => {
      const r = await run(shim, ["rite", "hoala"], { envFile: PULAMA_ENV, env: { ...RESTARTED, FAKE_HOALA_ANSWER: `{"op":"hoala","reading":"${reading}"}` } });
      assert.equal(r.status, 1, r.stderr);
      assert.doesNotMatch(r.calls, /pulama-main\.js light/, "no terminal: no route asked");
      assert.doesNotMatch(r.calls, / node \S+ wear$/m, "a dark keeper draws no dial, so no unlock try spends");
      assert.doesNotMatch(r.calls, /up -d --wait lares|restart lares/);
      const v = verdict(r);
      assert.ok(v.includes(`found the keeper dark; did nothing; now the keeper stays dark and the vessel at the locked floor: ${why}, and the keeper lights by your route at one door: \`lares pulama light admit=true\` on a terminal`), v);
      assert.match(v, /lares lei kui rite=kukulu returns=<n> all=true/);
    });
  }

  // A MOVED KEEPER CODE STOPS NOTHING: the lei's return wakes it, and the prior closure stays the rollback.
  const LEI_AT = (closure) => `{"op":"status","lit":false,"hoala":{"lei":"${"1e".repeat(32)}","returns":3,"left":3,"closure":"${closure}","faces":[0],"verified":false}}`;
  test("sh: RED hoala-wakes-across-a-moved-closure: the keeper's code moved since the stringing + a lei with returns -> woke under the NEW closure, one return spent, no route, and the verdict names the prior closure as the rollback", async () => {
    const r = await run(shim, ["rite", "hoala"], { envFile: PULAMA_ENV, env: { ...RESTARTED, FAKE_PULAMA_STATUS: LEI_AT(CL("a")), FAKE_PULAMA_CLOSURE: CL("b"), FAKE_HOALA_ANSWER: WOKE } });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.calls.split("\n").filter((l) => /pulama-main\.js hoala$/.test(l)).length, 1, "one return spent");
    assert.doesNotMatch(r.calls, /pulama-main\.js light|--force-recreate/, "no route asked and no step back: the new code woke");
    assert.match(r.stderr, /the keeper woke under its NEW code closure sha256:bbbbbbbbbbbb by the lei; the prior closure sha256:aaaaaaaaaaaa stays the rollback \(its image keeps its revision tag: `lares rite kukulu rollback=true`\)/);
    assert.equal(verdict(r), "lares-container: hoala: found the keeper dark, the keeper's code moved, the vessel locked; did lit the keeper under its new code by the kukulu lei keeper half (2 return(s) left; rollback: the prior closure sha256:aaaaaaaaaaaa stays tagged, `lares rite kukulu rollback=true`), opened the vessel by the keeper's dial; now the keeper lit, the vessel unlocked, faces open: h0, h2, wearing h2");
  });
  test("sh: RED hoala-steps-back-when-the-new-code-fails: the new keeper code fails its own waking -> the keeper steps back to the kept image of the prior closure and wakes there by the same lei, named in the verdict; no route asked. With no kept image of that closure, the verdict names the failure and the missing rollback", async () => {
    const env = { ...RESTARTED, FAKE_PULAMA_STATUS: LEI_AT(CL("a")), FAKE_PULAMA_CLOSURE: CL("b"), FAKE_IMAGE_CLOSURE: CL("a"), FAKE_IMAGE_TAGS: "local\nrev-0123456789ab", FAKE_HOALA_FAILS_UNTIL_RECREATE: "hoala-slot-unsigned", FAKE_HOALA_ANSWER: WOKE };
    const r = await run(shim, ["rite", "hoala"], { envFile: PULAMA_ENV, env });
    assert.equal(r.status, 0, r.stderr);
    const lines = r.calls.split("\n");
    assert.equal(lines.filter((l) => /pulama-main\.js hoala$/.test(l)).length, 2, "the new code's waking, then the prior keeper's");
    assert.equal(lines.filter((l) => /--profile pulama up -d --force-recreate pulama$/.test(l)).length, 1, r.calls);
    // The fake logs each call, then the pūlama mode's LAR_KUKULU_OFFER export and every file the call names under the scratch
    // dir (the env file, the compose file), then the recreate's own LARES_IMAGE, before any next call's line.
    assert.match(r.calls, /--force-recreate pulama\n(?:(?!compose |LARES_IMAGE=)[^\n]*\n)*LARES_IMAGE=lares-surface:rev-0123456789ab\n/, "the prior keeper image stands for that recreate");
    assert.doesNotMatch(r.calls, /pulama-main\.js light/);
    assert.match(r.stderr, /the new keeper code failed its waking \(hoala-slot-unsigned\) and locked, keeping what rests; the keeper steps back to the prior closure sha256:aaaaaaaaaaaa on lares-surface:rev-0123456789ab/);
    assert.equal(verdict(r), "lares-container: hoala: found the keeper dark, the new keeper code failing its waking, the vessel locked; did stepped the keeper back to the prior closure on lares-surface:rev-0123456789ab and lit it there by the kukulu lei keeper half (2 return(s) left), opened the vessel by the keeper's dial; now the keeper lit, the vessel unlocked, faces open: h0, h2, wearing h2");
    const none = await run(shim, ["rite", "hoala"], { envFile: PULAMA_ENV, env: { ...env, FAKE_IMAGE_TAGS: "local" } });
    assert.equal(none.status, 1, none.stderr);
    assert.doesNotMatch(none.calls, /--force-recreate|pulama-main\.js light/);
    assert.match(verdict(none), /the keeper stays dark and the vessel at the locked floor: the new keeper code failed its waking \(hoala-slot-unsigned\), and no kept image carries the prior keeper closure sha256:aaaaaaaaaaaa to step back to/);
  });
  test("sh: RED hoala-names-the-light-door: a hand at a terminal with no lei -> no route asked; the keeper stays dark and the rite names `lares pulama light admit=true`", { skip: !haveScript || handless }, async () => {
    const r = await run(shim, ["rite", "hoala"], { envFile: PULAMA_ENV, tty: "", env: { ...RESTARTED } });
    assert.notEqual(r.status, 0, r.stdout);
    assert.doesNotMatch(r.calls, /pulama-main\.js light/, r.calls);
    assert.match(r.stdout + r.stderr, /the keeper stays dark and the vessel at the locked floor: [\s\S]*`lares pulama light admit=true` on a terminal/);
  });

  test("sh: RED hoala-on-a-house-awake: keeper lit and vessel unlocked -> a status line, and nothing lights, dials, stops or restarts", async () => {
    const r = await run(shim, ["rite", "hoala"], { envFile: PULAMA_ENV, env: { FAKE_RUNNING_ID: "cid", FAKE_PULAMA_ID: "pid", FAKE_CUSTODY_OUTPUT: HELD, FAKE_CENSUS_JSON: WORN } });
    assert.equal(r.status, 0, r.stderr);
    assert.doesNotMatch(r.calls, /pulama-main\.js (hoala|light)| node \S+ wear$|restart lares|up -d --wait lares| stop | tag /m);
    assert.equal(verdict(r), "lares-container: hoala: found the house standing awake; did nothing; now the keeper lit, the vessel unlocked, faces open: h0, h2, wearing h2");
  });

  test("sh: RED hoala-a-fresh-boot-once: a vessel that stays shut under a lit keeper restarts once and dials again; a seat with no lei return does the same (a locked vessel bears no data), and the house never waits on a hand to wake", { skip: handless }, async () => {
    const SHUT = { FAKE_RUNNING_ID: "cid", FAKE_PULAMA_ID: "pid", FAKE_PULAMA_STATUS: litAdmitting("sha256:feedface"), FAKE_CUSTODY_OUTPUT: LOCKED, FAKE_UNLOCK_RC: "1" };
    const r = await run(shim, ["rite", "hoala"], { envFile: PULAMA_ENV, env: SHUT });
    assert.equal(r.status, 1, r.stderr);
    assert.equal(r.calls.split("\n").filter((l) => / restart lares$/.test(l)).length, 1, r.calls);
    assert.equal(r.calls.split("\n").filter((l) => / node \S+ wear$/.test(l)).length, 2, "one dial, one fresh boot, one more dial");
    assert.match(verdict(r), /found the vessel locked; did nothing; now the keeper stands lit and the vessel stays at the locked floor after a fresh boot/);
    const seat = await run(shim, ["rite", "hoala"], { envFile: PULAMA_ENV, rawSeat: true, env: { ...SHUT, CLAUDECODE: "1" } });
    assert.equal(seat.status, 1, seat.stderr);
    assert.equal(seat.calls.split("\n").filter((l) => / restart lares$/.test(l)).length, 1, seat.calls);
    assert.doesNotMatch(verdict(seat), /the house waits on a hand/);
    assert.match(verdict(seat), /now the keeper stands lit and the vessel stays at the locked floor after a fresh boot/);
  });

  // THE IMAGE LAYER: a tag left on a build no gate passed.
  const UNGATED = { FAKE_PULAMA_ID: "pid", FAKE_IMAGE_ID: "sha256:ungated", FAKE_KEPT_ID: "sha256:admitted0", FAKE_IMAGE_TAGS: "local\nrev-0123456789ab", FAKE_PULAMA_STATUS: litAdmitting("sha256:admitted0"), FAKE_CUSTODY_OUTPUT: HELD, FAKE_CENSUS_JSON: WORN };
  test("sh: RED up-steps-back-to-the-admitted-image: with no vessel standing, a tag on an image the lit keeper never admitted steps back to the admitted image kept here, names both, and the ungated build keeps its revision tag", { skip: handless }, async () => {
    const r = await run(shim, ["up"], { envFile: PULAMA_ENV, env: UNGATED });
    assert.equal(r.status, 0, r.stderr);
    const lines = r.calls.split("\n");
    const kept = lines.findIndex((l) => /^tag lares-surface:local lares-surface:rev-unlabeled-ungated$/.test(l));
    const back = lines.findIndex((l) => /^tag lares-surface:rev-0123456789ab lares-surface:local$/.test(l));
    const up = lines.findIndex((l) => /up -d --wait lares/.test(l));
    assert.ok(kept >= 0 && back > kept && up > back, `order keep the ungated tag, step back, stand:\n${r.calls}`);
    assert.match(r.stderr, /lares-surface:local held sha256:ungated, an image the pūlama never admitted[\s\S]*the tag steps back to the admitted image lares-surface:rev-0123456789ab \(sha256:admitted0\), and the unadmitted build keeps its revision tag: `lares rite kukulu` raises it through its gate/);
  });
  test("sh: RED up-names-the-unadmitted-image: with no admitted image kept, up stops BEFORE a vessel starts and names the image and the two acts that admit one", { skip: handless }, async () => {
    const r = await run(shim, ["up"], { envFile: PULAMA_ENV, env: { ...UNGATED, FAKE_IMAGE_TAGS: "local", FAKE_KEPT_ID: "" } });
    assert.equal(r.status, 2, r.stderr);
    assert.doesNotMatch(r.calls, /up -d --wait lares/);
    assert.match(r.stderr, /up stops before a vessel starts: lares-surface:local holds sha256:ungated, an image the pūlama never admitted and no kūkulu offer carries, and no admitted image stands kept here; admit it by hand on a terminal \(`lares pulama admit`\), or raise it through its gate \(`lares rite kukulu`\); no standing lei covers the admit \(no kukulu lei keeper half stands: lares lei kui rite=kukulu returns=<n> all=true\) \(nothing started\)/);
    // CONTROL: an image the keeper admitted stands with no step and no stop.
    const ok = await run(shim, ["up"], { envFile: PULAMA_ENV, env: { ...UNGATED, FAKE_PULAMA_STATUS: litAdmitting("sha256:ungated") } });
    assert.equal(ok.status, 0, ok.stderr);
    assert.doesNotMatch(ok.calls, /^tag /m);
    assert.match(ok.calls, /up -d --wait lares/);
  });
  test("sh: RED hoala-reads-the-image-layer: keeper lit, the tag on an unadmitted image, no admitted image kept -> the rite starts nothing and its verdict names the admit and the kūkulu", async () => {
    const r = await run(shim, ["rite", "hoala"], { envFile: PULAMA_ENV, env: { ...UNGATED, FAKE_IMAGE_TAGS: "local", FAKE_KEPT_ID: "" } });
    assert.equal(r.status, 1, r.stderr);
    assert.doesNotMatch(r.calls, /up -d --wait lares/);
    assert.match(verdict(r), /found the tag on an image the keeper never admitted; did nothing; now nothing started: lares-surface:local holds sha256:ungated, an image the pūlama never admitted[\s\S]*`lares pulama admit`[\s\S]*`lares rite kukulu`/);
    // NO LEI COVERS IT, so the hand's admit gets named, with why the lei stood aside; a lei whose returns lie spent reads the same way.
    assert.match(verdict(r), /no standing lei covers the admit \(no kukulu lei keeper half stands: lares lei kui rite=kukulu returns=<n> all=true\)/);
    assert.equal(r.calls.split("\n").filter((l) => /pulama-main\.js hoala-admit$/.test(l)).length, 1, "the lei was asked once, and answered none stands");
    assert.doesNotMatch(r.calls, /pulama-main\.js admit$/m, "no terminal: the hand's admit gets named, never run");
    const spent = await run(shim, ["rite", "hoala"], { envFile: PULAMA_ENV, env: { ...UNGATED, FAKE_IMAGE_TAGS: "local", FAKE_KEPT_ID: "", FAKE_HOALA_ADMIT: '{"op":"hoala-admit","reading":"hoala-returns-spent"}' } });
    assert.equal(spent.status, 1, spent.stderr);
    assert.match(verdict(spent), /`lares pulama admit`[\s\S]*no standing lei covers the admit \(the returns of the kukulu lei keeper half lie spent: lares lei kui rite=kukulu returns=<n> all=true\)/);
  });
  test("sh: RED hoala-admits-under-the-lei: a standing hoʻāla lei with a return left + an unadmitted image -> admitted under the lei with no prompt and no terminal, one return spent, the receipt named, the vessel opened; a seat's run does the same; the lei comes before any step back", async () => {
    const ADMITS = '{"op":"hoala-admit","reading":"admitted","admitted":"sha256:ungated","n":1,"of":3,"left":2,"receipt":"r1"}';
    const env = { ...UNGATED, FAKE_RUNNING_ID: "cid", FAKE_VESSEL_IMAGE: "sha256:ungated", FAKE_PULAMA_STATUS: litAdmitting(), FAKE_PULAMA_STATUS_ADMITTED: litAdmitting("sha256:ungated"), FAKE_CUSTODY_OUTPUT: LOCKED, FAKE_CUSTODY_AFTER: HELD, FAKE_HOALA_ADMIT: ADMITS };
    for (const seat of [false, true]) {
      const r = await run(shim, ["rite", "hoala"], { envFile: PULAMA_ENV, rawSeat: seat, env: { ...env, ...(seat ? { CLAUDECODE: "1" } : {}) } });
      assert.equal(r.status, 0, r.stderr);
      const lines = r.calls.split("\n");
      assert.equal(lines.filter((l) => /exec -T pulama node \S+pulama-main\.js hoala-admit$/.test(l)).length, 1, "one return spent, by one admit");
      assert.doesNotMatch(r.calls, /pulama-main\.js (admit|light)( |$)/m, "no hand was asked");
      assert.doesNotMatch(r.calls, /^tag /m, "the lei admits the standing image; nothing steps back");
      assert.doesNotMatch(r.calls, /restart lares| stop lares/, "the vessel that runs the image stays standing");
      assert.ok(lines.findIndex((l) => /hoala-admit$/.test(l)) < lines.findIndex((l) => / node \S+ wear$/.test(l)), r.calls);
      assert.match(r.stderr, /the pūlama admitted sha256:ungated under the kukulu lei keeper half: one return spent, 2 left; it asked no route and left one receipt/);
      assert.equal(verdict(r), "lares-container: hoala: found the tag on an image the keeper never admitted, the vessel locked; did admitted it under the kukulu lei keeper half (2 return(s) left), opened the vessel by the keeper's dial; now the keeper lit, the vessel unlocked, faces open: h0, h2, wearing h2");
    }
    // `up` walks the same step: with no vessel standing, the lei admits the image the tag names and the vessel stands on it.
    if (!handless) {
      const up = await run(shim, ["up"], { envFile: PULAMA_ENV, env: { ...UNGATED, FAKE_PULAMA_STATUS: litAdmitting(), FAKE_HOALA_ADMIT: ADMITS } });
      assert.equal(up.status, 0, up.stderr);
      assert.match(up.calls, /pulama-main\.js hoala-admit\n[\s\S]*up -d --wait lares/);
      assert.doesNotMatch(up.calls, /^tag /m);
    }
  });
  test("sh: RED hoala-admits-by-the-hand: keeper lit, the tag on an unadmitted image, none admitted kept, a hand at a terminal -> ONE admit (the keeper reads the route), then the vessel stands; a seat never reaches it", { skip: !haveScript || handless }, async () => {
    const env = { ...UNGATED, FAKE_IMAGE_TAGS: "local", FAKE_KEPT_ID: "", FAKE_PULAMA_STATUS_ADMITTED: litAdmitting("sha256:ungated") };
    const r = await run(shim, ["rite", "hoala"], { envFile: PULAMA_ENV, tty: "", env });
    assert.equal(r.status, 0, r.stdout);
    assert.equal(r.calls.split("\n").filter((l) => /exec pulama node \S+pulama-main\.js admit$/.test(l)).length, 1, r.calls);
    assert.match(r.calls, /pulama-main\.js admit\n[\s\S]*up -d --wait lares/);
    assert.match(r.stdout, /hoala: found the tag on an image the keeper never admitted, no vessel standing; did admitted the image by your route, stood the vessel; now the keeper lit, the vessel unlocked/);
    const seat = await run(shim, ["rite", "hoala"], { envFile: PULAMA_ENV, rawSeat: true, env: { ...env, CLAUDECODE: "1" } });
    assert.equal(seat.status, 1);
    assert.doesNotMatch(seat.calls, /pulama-main\.js admit|up -d --wait lares/);
  });
  test("sh: RED a red bench verdict annotates, never steps the tag back: the frame goes to the keeper and the tag stays on the build the rite raised", { skip: handless }, async () => {
    const LEI = { ...REBUILT, FAKE_INTENT_SHOW: '{"devices":1}', FAKE_GH_RUN: "77:completed:success" };
    const spend = (env, houseFiles = {}) => run(shim, ["pulama", "name-successor", "HEAD", "lei=develop"], { envFile: PULAMA_ENV, checkout: "pulama", origin: true, houseFiles, env: { ...LEI, ...env } });
    const label = await spend({ FAKE_IMAGE_CLOSURE: CL("b") });
    const d = label.stderr.match(/reads (sha256:[0-9a-f]{64}) \(keeper-lei-image-differs\)/)?.[1];
    assert.ok(d, label.stderr);
    const RED = { "cache/bench/@HEAD@.json": JSON.stringify({ kind: "lares-bench-verdict", v: 1, rev: "@HEAD@", tree: "@TREE@", code: 1, line: "BENCH GATE REFUSES: build (exit 1) · 4 s", steps: [{ name: "build", code: 1, secs: 4 }], secs: 4 }) };
    const red = await spend({ FAKE_IMAGE_CLOSURE: d, FAKE_KEPT_ID: "sha256:admitted0", FAKE_IMAGE_TAGS: "local\nrev-0123456789ab", FAKE_PULAMA_STATUS: litAdmitting("sha256:admitted0") }, RED);
    assert.equal(red.status, 0, red.stderr);
    assert.doesNotMatch(red.calls, /^tag lares-surface:rev-0123456789ab lares-surface:local$/m);
    assert.match(red.calls, /name-successor-lei/);
    assert.doesNotMatch(red.calls, /hoala-admit/);
  });

  // THE DIAL NEVER SPENDS A TRY ON A SILENT KEEPER.
  test("sh: RED wear-over-a-dark-keeper-falls-through: a bare `wear` whose dial found no session wakes the keeper by the lei and dials once more; with no lei and no terminal it names the keeper's light, and no route enters the vessel", async () => {
    const r = await run(shim, ["wear"], { envFile: PULAMA_ENV, env: { ...RESTARTED, FAKE_HOALA_ANSWER: WOKE } });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.calls, / node \S+ wear\n[\s\S]*pulama-main\.js hoala\n[\s\S]* node \S+ wear(?:\n|$)/);
    assert.doesNotMatch(r.calls, /pulama-main\.js light/);
    assert.doesNotMatch(r.calls, /exec (?:-e \S+ )*lares node \S+ wear$/m, "the vessel's dial runs detached under a pūlama: no prompt, so no route and no try");
    const dark = await run(shim, ["wear"], { envFile: PULAMA_ENV, env: { ...RESTARTED } });
    assert.notEqual(dark.status, 0);
    assert.equal(dark.calls.split("\n").filter((l) => / node \S+ wear$/.test(l)).length, 1, "one dial, no retry against a keeper still dark");
    assert.match(dark.stderr, /the keeper stays dark: no kukulu lei keeper half stands, and the keeper lights by your route at one door: `lares pulama light admit=true` on a terminal/);
  });
  test("sh: RED wear-over-a-dark-keeper-names-the-light-door: on a hand's terminal with no lei, the wear asks no route; it dials once and names `lares pulama light admit=true`", { skip: !haveScript || handless }, async () => {
    const r = await run(shim, ["wear"], { envFile: PULAMA_ENV, tty: "", env: { ...RESTARTED } });
    assert.notEqual(r.status, 0, r.stdout);
    assert.doesNotMatch(r.calls, /pulama-main\.js light/, r.calls);
    assert.match(r.stdout + r.stderr, /the keeper stays dark: [\s\S]*`lares pulama light admit=true` on a terminal/);
  });

  // ONE KUKULU LEI (operator ruling, 2026-12-03 late): the kukulu lei carries every raise ocap; its keeper half (the sealed restart
  // slot) strings and unstrings WITH it, and the hoʻāla lei's own verbs stand burned.
  test("sh: RED one-lei-burns-the-hoala-verbs: kui, unstring and show of rite=hoala refuse by name, naming the kukulu lei, and reach no keeper, for a hand and a seat alike", async () => {
    for (const seat of [{ tty: "" }, { rawSeat: true, env: { CLAUDECODE: "1" } }]) {
      for (const act of [["kui", "rite=hoala", "returns=3"], ["unstring", "rite=hoala"], ["show", "rite=hoala"]]) {
        const r = await run(shim, ["lei", ...act], { envFile: PULAMA_ENV, ...seat, env: { FAKE_RUNNING_ID: "cid", FAKE_PULAMA_ID: "pid", ...(seat.env ?? {}) } });
        assert.equal(r.status, 2, r.stderr);
        assert.match(`${r.stdout}${r.stderr}`, /the hoʻāla lei folded into the kukulu lei: its keeper half strings and unstrings with it: lares lei (kui|unstring|show) rite=kukulu/);
        assert.doesNotMatch(r.calls, /pulama-main\.js/);
      }
    }
  });
  // ONE PROOF (operator 2026-12-04: "it did ask for my password twice and that's friction"): ONE pūlama exec reads the route once
  // and strings both halves of the kukulu lei under it (`lei kui '<terms>' keeper=<returns>`); no second `hoala-string` exec.
  test("sh: RED one-proof-strings-both-halves: under a pūlama on a hand's terminal, lei kui rite=kukulu runs ONE pūlama exec that names the keeper half's returns, names the custody before the route, lands the vessel half and says one route, both halves strung; unstring ends both; a refused vessel half strings no keeper half", { skip: !haveScript || handless }, async () => {
    const terms = '{"face":1,"rite":"kukulu","branch":"main","returns":3,"after":null}';
    const answer = '{"op":"lei","reading":"signed","face":1,"record":{"body":{"act":"lei"}},"keeper":{"op":"hoala-string","reading":"strung","returns":3}}';
    const env = { FAKE_RUNNING_ID: "cid", FAKE_PULAMA_ID: "pid", FAKE_LEI_TERMS: terms, FAKE_LEI_ANSWER: answer };
    const r = await run(shim, ["lei", "kui", "rite=kukulu", "branch=main", "returns=3", "all=true"], { envFile: PULAMA_ENV, tty: "", env });
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`);
    const lines = r.calls.split("\n");
    const sign = lines.filter((l) => /pulama-main\.js lei kui /.test(l));
    assert.equal(sign.length, 1, `one pūlama exec signs:\n${r.calls}`);
    assert.match(sign[0], /--profile pulama exec --no-TTY=false pulama node \S+pulama-main\.js lei kui \S+ keeper=3$/);
    assert.doesNotMatch(r.calls, /pulama-main\.js hoala-string/);
    assert.ok(lines.findIndex((l) => l.includes("lei land ")) > lines.indexOf(sign[0]), `the vessel half lands after the one signing:\n${r.calls}`);
    assert.match(r.stdout, /the kukulu lei's keeper half rests the keys this keeper holds on THIS machine[\s\S]*`lares lei unstring rite=kukulu` destroys both at once[\s\S]*pūlama route[\s\S]*one route, both halves strung/);
    // A YES confirms the keeper's count, and no returns= rides the rite's own count.
    const yes = await run(shim, ["lei", "kui", "rite=kukulu", "branch=main", "all=true", "yes=true"], { envFile: PULAMA_ENV, tty: "", env });
    assert.match(yes.calls, /pulama-main\.js lei kui \S+ keeper=6 yes=true$/m);
    // A KEEPER HALF ITS DOOR REFUSED: the vessel half lands, the shim names the refusal and exits non-zero.
    const kept = await run(shim, ["lei", "kui", "rite=kukulu", "branch=main", "returns=3", "all=true"], { envFile: PULAMA_ENV, tty: "", env: { ...env, FAKE_LEI_ANSWER: answer.replace('"reading":"strung"', '"reading":"hoala-device-unseated"') } });
    assert.notEqual(kept.status, 0);
    assert.match(kept.calls, /lei land /);
    assert.match(`${kept.stdout}${kept.stderr}`, /the vessel half stands strung; the keeper half refused \(hoala-device-unseated\)/);
    const refused = await run(shim, ["lei", "kui", "rite=kukulu", "branch=main", "returns=3", "all=true"], { envFile: PULAMA_ENV, tty: "", env: { ...env, FAKE_LEI_ANSWER: "" } });
    assert.notEqual(refused.status, 0);
    assert.doesNotMatch(refused.calls, /pulama-main\.js hoala-(string|unstring)|lei land /);
    // A VESSEL HALF THAT LANDS NOTHING UNDOES THE KEEPER HALF the one signing strung, so no keeper half outlives its vessel half.
    const unlanded = await run(shim, ["lei", "kui", "rite=kukulu", "branch=main", "returns=3", "all=true"], { envFile: PULAMA_ENV, tty: "", env: { ...env, FAKE_EXEC_RC: "1" } });
    assert.notEqual(unlanded.status, 0);
    assert.match(unlanded.calls, /lei land [\s\S]*exec -T pulama node \S+pulama-main\.js hoala-unstring$/m);
    const un = await run(shim, ["lei", "unstring", "rite=kukulu", "branch=main", "all=true"], { envFile: PULAMA_ENV, tty: "", env });
    assert.match(un.calls, /exec -T pulama node \S+pulama-main\.js hoala-unstring$/m);
  });

  // THE DOWN ASKS ONLY OVER WHAT A STOP WOULD DROP.
  const VESSEL = { LARES_HOUSE: "@HOUSE@", LARES_WORKSPACE: "@HOUSE@/ws", FAKE_RUNNING_ID: "cid" };
  const stopped = (calls) => /(^| )(down --remove-orphans|stop lares)( |$)/m.test(calls);
  const SINCE_BOOT = "census: clean — the vessel stood locked since it booted: no key opened in this life, so no act wrote, no save waits in memory and no carrier or shore owes a write";
  test("sh: RED down-locked-since-boot-asks-nothing: a vessel that stood locked since it booted stops with no prompt, one line naming why, and its keep skips by name instead of failing", async () => {
    const cliDir = await mkdtemp(join(tmpdir(), "lares-keep-cli-"));
    try {
      const cli = join(cliDir, "lares"), ran = join(cliDir, "ran");
      // The recorder marks a keep alone: the down's own put (the vessel's words through the outbox) still rides this CLI.
      await writeFile(cli, `#!/bin/sh\n[ "$1" = put ] && exit 6\n: > "${ran}"\nexit 1\n`); await chmod(cli, 0o755);
      const r = await run(shim, ["down"], { env: { ...VESSEL, FAKE_CENSUS_OUTPUT: SINCE_BOOT, FAKE_CUSTODY_OUTPUT: LOCKED, LARES_KEEP_WORKSPACE: "house-backup", LARES_HOST_CLI: cli } });
      assert.equal(r.status, 0, r.stderr);
      assert.equal(stopped(r.calls), true, r.calls);
      assert.doesNotMatch(r.stderr, /accept-loss|down refuses/);
      assert.match(r.stderr, /down asks nothing: the vessel stood locked since it booted, so no act wrote and nothing waits in memory to drop/);
      assert.match(r.stderr, /the keep skips a locked vessel/);
      await assert.rejects(stat(ran), "the keep never ran over a vessel read locked");
    } finally { await rm(cliDir, { recursive: true, force: true }); }
  });
  test("sh: RED down-with-held-saves-lists-them: a census naming held saves refuses, lists each item with its count of saves, and no typed word stops it", { skip: !haveScript }, async () => {
    const ITEMS = "held-save  save-unbooked  doc aaaa1111  3 save(s) in memory  bag (none mapped)\nheld-save  save-unsealed  doc bbbb2222  1 save(s) in memory  bag wiki:sdm";
    const env = { ...VESSEL, FAKE_CENSUS_OUTPUT: ITEMS, FAKE_CENSUS_ERR: "census: 2 item(s) rest nowhere yet; a stop now drops them", FAKE_CENSUS_RC: "3", FAKE_CUSTODY_OUTPUT: LOCKED };
    const r = await run(shim, ["down"], { env });
    assert.equal(r.status, 2);
    assert.equal(stopped(r.calls), false, r.calls);
    assert.match(r.stderr, /the census names content that rests nowhere yet, and a stop now drops it:\n {2}held-save {2}save-unbooked {2}doc aaaa1111 {2}3 save\(s\) in memory[\s\S]*\n {2}held-save {2}save-unsealed {2}doc bbbb2222 {2}1 save\(s\) in memory/);
    assert.match(r.stderr, /the census names held saves alone \(2 documents\)/);
    const typed = await run(shim, ["down"], { env, tty: "accept-loss\n" });
    assert.equal(stopped(typed.calls), false, typed.calls);
  });
  test("sh: RED down-over-an-unread-census-refuses: a locked vessel whose key opened in this life, and a census that cannot answer, each read UNREAD and refuse, naming the way on; neither assumes a loss or a clean stop", async () => {
    const opened = await run(shim, ["down"], { env: { ...VESSEL, FAKE_CENSUS_RC: "2", FAKE_CENSUS_ERR: "census: vessel locked: run `lares wear`, then down", FAKE_CUSTODY_OUTPUT: LOCKED } });
    assert.equal(opened.status, 2);
    assert.equal(stopped(opened.calls), false, opened.calls);
    assert.match(opened.stderr, /what the locked vessel holds reads unread \(its key opened in this life, or its image predates the locked census\)/);
    assert.match(opened.stderr, /down refuses: vessel locked: open it on the face it wears, `lares wear`, then run `lares down` again/);
    assert.doesNotMatch(opened.stderr, /accept-loss/);
    const silent = await run(shim, ["down"], { env: { ...VESSEL, FAKE_CENSUS_RC: "1" } });
    assert.equal(silent.status, 2);
    assert.equal(stopped(silent.calls), false, silent.calls);
    assert.match(silent.stderr, /the census could not answer \(the census exec ended with status 1\), so what a stop would drop reads unknown/);
  });
}

// ── THE QUOTING GATE ─────────────────────────────────────────────────────────────────────────────────────────────────
// Two shipped breaks slipped past every bench run: a backtick inside a double-quoted sh string runs as command
// substitution (a die message that ran `docker rm -f`, a failure line that re-ran the forge-shards land), and a backtick
// inside a PowerShell double-quoted string reads as an escape (a lone `u broke the whole ps1 parse). Review never caught
// either; these cases do, each red naming the file, line and text. The sh gate reads the file with a house scanner (so it
// holds where shellcheck stands absent) and, where shellcheck stands, runs its backtick-substitution and quote rules as well.
// CI's shim cell (e2e-shards.yml, "Catfood surface controls") runs on ubuntu-latest, whose image carries both shellcheck
// and pwsh, so there the ps1 parse check and shellcheck run for real; a host without either skips that half only.

/** Lines where the shell would read a backtick as command substitution: outside single quotes, comments and `\`` escapes. */
function shBackticks(src) {
  const hits = new Set(); const lines = src.split("\n"); let line = 1; const stack = ["top"]; let heredoc = null;
  const hit = (at) => hits.add(at);
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (heredoc && c === "\n") {
      let j = i + 1; let at = line + 1; let closed = false;
      while (j <= src.length) {
        const e = src.indexOf("\n", j); const ln = src.slice(j, e < 0 ? src.length : e);
        if ((heredoc.dash ? ln.replace(/^\t+/, "") : ln) === heredoc.tag) { closed = true; break; }
        if (!heredoc.quoted && /(^|[^\\])`/.test(ln)) hit(at);
        if (e < 0) break;
        j = e + 1; at += 1;
      }
      line = at; i = closed ? j - 1 : src.length; heredoc = null;
      continue;
    }
    if (c === "\n") line += 1;
    const x = stack[stack.length - 1];
    if (x === "dq") {
      if (c === "\\") { i += 1; if (src[i] === "\n") line += 1; } else if (c === '"') stack.pop();
      else if (c === "`") hit(line);
      else if (c === "$" && src[i + 1] === "(") { stack.push("cmd"); i += 1; }
      continue;
    }
    if (c === "\\") { i += 1; if (src[i] === "\n") line += 1; } else if (c === "'") {
      const e = src.indexOf("'", i + 1); if (e < 0) break;
      line += src.slice(i + 1, e).split("\n").length - 1; i = e;
    } else if (c === '"') stack.push("dq");
    else if (c === "#" && (i === 0 || /[\s;|&(]/.test(src[i - 1]))) { const e = src.indexOf("\n", i); i = e < 0 ? src.length : e - 1; }
    else if (c === "`") hit(line);
    else if (c === "$" && src[i + 1] === "(") { stack.push("cmd"); i += 1; }
    else if (c === ")" && x === "cmd") stack.pop();
    else if (c === "<" && src[i + 1] === "<" && src[i + 2] !== "<") {
      const m = /^<<(-?)\s*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\2/.exec(src.slice(i, i + 80));
      if (m) { heredoc = { dash: m[1] === "-", quoted: m[2] !== "", tag: m[3] }; i += m[0].length - 1; }
    }
  }
  return [...hits].sort((a, b) => a - b).map((n) => `${n}: ${lines[n - 1]?.trim()}`);
}

/** Lines where a PowerShell double-quoted string holds a backtick escape that fails the parse: `u not followed by `{`. */
function ps1BadEscapes(src) {
  const hits = new Set(); const lines = src.split("\n"); let line = 1; const stack = ["top"];
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === "\n") line += 1;
    const x = stack[stack.length - 1];
    if (x === "dq") {
      if (c === "`") { if (src[i + 1] === "u" && src[i + 2] !== "{") hits.add(line); if (src[i + 1] === "\n") line += 1; i += 1; }
      else if (c === '"') { if (src[i + 1] === '"') i += 1; else stack.pop(); }
      else if (c === "$" && src[i + 1] === "(") { stack.push("cmd"); i += 1; }
      continue;
    }
    if (c === "`") { i += 1; if (src[i] === "\n") line += 1; }
    else if (c === "@" && (src[i + 1] === "'" || src[i + 1] === '"') && src[i + 2] === "\n") {
      const close = src[i + 1] + "@"; const e = src.indexOf("\n" + close, i + 3);
      if (e < 0) break;
      const body = src.slice(i, e + 1); line += body.split("\n").length - 1; i = e + close.length;
    } else if (c === "'") {
      for (i += 1; i < src.length; i += 1) { if (src[i] === "\n") line += 1; if (src[i] === "'") { if (src[i + 1] === "'") i += 1; else break; } }
    } else if (c === '"') stack.push("dq");
    else if (c === "<" && src[i + 1] === "#") { const e = src.indexOf("#>", i + 2); if (e < 0) break; line += src.slice(i, e).split("\n").length - 1; i = e + 1; }
    else if (c === "#") { const e = src.indexOf("\n", i); i = e < 0 ? src.length : e - 1; }
    else if (c === ")" && x === "cmd") stack.pop();
  }
  return [...hits].sort((a, b) => a - b).map((n) => `${n}: ${lines[n - 1]?.trim()}`);
}

test("quoting gate: the scanners read the shipped breaks red and the escaped forms clean", () => {
  assert.equal(shBackticks('die "run `docker rm -f x`"\n').length, 1, "a backtick in a double-quoted die runs as command substitution");
  assert.equal(shBackticks('printf "%s\\n" "retry `node tools/forge-shards.mjs land`"\n').length, 1);
  assert.equal(shBackticks('x=$(echo "a `b`")\n').length, 1, "inside $( ), a double-quoted backtick still runs");
  assert.equal(shBackticks("cat <<EOF\nrun `x`\nEOF\n").length, 1, "an unquoted heredoc expands its backticks");
  assert.deepEqual(shBackticks("die 'run `x`'\n"), [], "single quotes hold a backtick whole");
  assert.deepEqual(shBackticks('die "run \\`x\\`"\n'), [], "an escaped backtick prints");
  assert.deepEqual(shBackticks("cat <<'EOF'\nrun `x`\nEOF\n# a `comment`\necho ok\n"), [], "a quoted heredoc and a comment hold backticks whole");
  assert.equal(shBackticks("cat <<'EOF'\n`x`\nEOF\necho `y`\n")[0].startsWith("4:"), true, "the line number survives a heredoc");
  assert.equal(ps1BadEscapes('Die "the `u break"\n').length, 1, "`u without a brace fails the ps1 parse");
  assert.equal(ps1BadEscapes('$a = "x`n$($b -join "`n")"\n').length, 0);
  assert.equal(ps1BadEscapes("$a = 'a `u b'\n# \"`u\"\n").length, 0, "a single-quoted string and a comment hold it whole");
  assert.equal(ps1BadEscapes('Add-Type @\'\n"`u"\n\'@\n$x = "`u{1F600}"\n').length, 0, "a here-string body and a braced `u{..} stay clean");
});

test("quoting gate: no backtick in lares-container.sh runs as command substitution", () => {
  const hits = shBackticks(readFileSync(SH, "utf8"));
  assert.deepEqual(hits, [], `tools/lares-container.sh holds a backtick the shell runs (escape it as \\\` or single-quote the span):\n${hits.map((h) => `  line ${h}`).join("\n")}`);
});

const haveShellcheck = spawnSync("shellcheck", ["--version"]).status === 0;
test("quoting gate: shellcheck's backtick-substitution and quote rules read lares-container.sh clean", { skip: !haveShellcheck && "shellcheck stands absent here; the house scanner above holds the same reach" }, () => {
  const r = spawnSync("shellcheck", ["--format=gcc", "--include=SC2006,SC1078,SC1079", SH], { encoding: "utf8" });
  assert.equal(r.status, 0, `shellcheck names the quoting break:\n${r.stdout}${r.stderr}`);
});

test("quoting gate: no PowerShell double-quoted string in lares-container.ps1 holds an escape that breaks the parse", () => {
  const hits = ps1BadEscapes(readFileSync(PS1, "utf8"));
  assert.deepEqual(hits, [], `tools/lares-container.ps1 holds a \`u the parser rejects (double the backtick, or single-quote the span):\n${hits.map((h) => `  line ${h}`).join("\n")}`);
});

test("quoting gate: pwsh parses lares-container.ps1 with no error", { skip: !havePwsh && "pwsh stands absent here; CI's ubuntu-latest runner carries it" }, () => {
  const script = "$e = $null; $t = $null; [void][System.Management.Automation.Language.Parser]::ParseFile('" + PS1.replaceAll("'", "''") + "', [ref]$t, [ref]$e); foreach ($x in $e) { '{0}:{1}: {2}' -f $x.Extent.File, $x.Extent.StartLineNumber, $x.Message }; if ($e.Count -gt 0) { exit 1 }";
  // `-Command` binds no trailing argument to $args, so the path rides inside the script, single-quoted.
  const r = spawnSync("pwsh", ["-NoProfile", "-Command", script], { encoding: "utf8" });
  assert.equal(r.status, 0, `the ps1 parse fails at:\n${r.stdout}${r.stderr}`);
});

// Each PowerShell shard the ps1 dot-sources from lares-container.d/ parses on its own, as the shim does.
const PS1_SHARDS = readdirSync(join(ROOT, "tools", "lares-container.d")).filter((f) => f.endsWith(".ps1")).sort();
for (const shard of PS1_SHARDS) {
  test(`quoting gate: no PowerShell double-quoted string in lares-container.d/${shard} holds an escape that breaks the parse`, () => {
    const hits = ps1BadEscapes(readFileSync(join(ROOT, "tools", "lares-container.d", shard), "utf8"));
    assert.deepEqual(hits, [], `tools/lares-container.d/${shard} holds a \`u the parser rejects (double the backtick, or single-quote the span):\n${hits.map((h) => `  line ${h}`).join("\n")}`);
  });
  test(`quoting gate: pwsh parses lares-container.d/${shard} with no error`, { skip: !havePwsh && "pwsh stands absent here; CI's ubuntu-latest runner carries it" }, () => {
    const file = join(ROOT, "tools", "lares-container.d", shard);
    const script = "$e = $null; $t = $null; [void][System.Management.Automation.Language.Parser]::ParseFile('" + file.replaceAll("'", "''") + "', [ref]$t, [ref]$e); foreach ($x in $e) { '{0}:{1}: {2}' -f $x.Extent.File, $x.Extent.StartLineNumber, $x.Message }; if ($e.Count -gt 0) { exit 1 }";
    const r = spawnSync("pwsh", ["-NoProfile", "-Command", script], { encoding: "utf8" });
    assert.equal(r.status, 0, `the ${shard} parse fails at:\n${r.stdout}${r.stderr}`);
  });
}

// THE RITE STAYS WHOLE (vulcan.keeps.the-rite-whole): the raise holds the digest the begun halves bind, and the rite's own restand
// with no terminal takes the same-image restart an AI seat takes where the census cannot answer.
{
  const STANDING = { ...MOUNTS, FAKE_RUNNING_ID: "vessel" };
  const CLEAN = "census: clean — no save waits in memory, and no carrier's reconcile failed";
  const HELD = '{"ok":true,"data":{"door":{"op":"custody","unlocked":true}}}';
  const STAGED = "sha256:" + "b".repeat(64);
  const fakeHostCli = async (rc) => {
    const d = await mkdtemp(join(tmpdir(), "lares-whole-cli-"));
    const f = join(d, "lares");
    await writeFile(f, `#!/bin/sh\nprintf 'HOSTCLI %s\\n' "$*" >> "$CALL_LOG"\n${PUT_RECORDER}exit ${rc}\n`);
    await chmod(f, 0o755);
    return f;
  };
  const walk = { ...KEEPER, ...STANDING, FAKE_CENSUS_OUTPUT: CLEAN, FAKE_CUSTODY_OUTPUT: HELD, FAKE_IMAGE_REV_LABEL: "@HEAD@", LARES_KEEP_WORKSPACE: "house-backup" };
  test("sh: RED rebuild-holds-the-staged-digest: the tag moved to another image of the same revision and the staged image stands nowhere: the rebuild stops before anything moves, naming both digests", async () => {
    const r = await run(SH, ["rebuild", `digest=${STAGED}`], { checkout: "clean", env: { ...walk } });
    assert.equal(r.status, 2, r.stderr);
    assert.match(r.stderr, new RegExp(`rebuild stops before anything moves: the begun halves bind ${STAGED} \\(the image the stage read for \\w{12}\\), and lares-surface:local now holds sha256:feedface`));
    assert.doesNotMatch(r.calls, /vessel census|down --remove-orphans| stop lares|up -d --wait lares|(^|\s)tag /, r.calls);
  });
  test("sh: RED rebuild-holds-the-staged-digest: where the staged image still stands with the revision's label, the tag returns to it before the down; CONTROL: a tag on the staged digest moves nothing", async () => {
    const cli = await fakeHostCli(0);
    const r = await run(SH, ["rebuild", `digest=${STAGED}`], { checkout: "clean", env: { ...walk, FAKE_STAGED_PRESENT: STAGED, LARES_HOST_CLI: cli } });
    const tag = r.calls.search(new RegExp(`(^|\\s)tag ${STAGED} lares-surface:local`)), census = r.calls.indexOf("vessel census json=false");
    assert.ok(tag >= 0 && (census < 0 || tag < census), `the tag returns before the down:\n${r.calls}`);
    assert.match(r.stderr, new RegExp(`lares-surface:local moved to sha256:feedface since the stage; the tag returns to ${STAGED}`));
    const same = await run(SH, ["rebuild", `digest=${STAGED}`], { checkout: "clean", env: { ...walk, FAKE_IMAGE_ID: STAGED, LARES_HOST_CLI: cli } });
    assert.doesNotMatch(same.calls, /(^|\s)tag sha256:/);
    assert.doesNotMatch(same.stderr, /since the stage|begun halves bind/);
    const bad = await run(SH, ["rebuild", "digest=feedface"], { checkout: "clean", env: { ...walk } });
    assert.equal(bad.status, 2);
    assert.match(bad.stderr, /rebuild digest= wants the image the begun halves bind/);
  });
  // THE DIGEST SPLIT AT ITS ROOT (vulcan.roots.the-digest-split): the raise hand's rite runs from the release cut before its own
  // stage, so a rite may pass no `digest=`; the shim itself records the stage's digest and holds it through the stand.
  test("sh: RED stage-records-its-digest: `rebuild image=true` writes the revision and the digest it read at run/kukulu-stage", async () => {
    const r = await run(SH, ["rebuild", "image=true"], { checkout: "clean", readFiles: ["run/kukulu-stage"], env: { ...walk, FAKE_IMAGE_ID: STAGED } });
    assert.equal(r.status, 0, r.stderr);
    const reading = JSON.parse(r.stdout.trim().split("\n").at(-1));
    assert.equal(reading.image, STAGED);
    assert.equal(r.read["run/kukulu-stage"], `${reading.revision} ${STAGED}\n`);
  });
  test("sh: RED raise-holds-the-recorded-digest: a raise naming no digest= (a rite from an older release) holds the one its stage recorded for the revision; CONTROL: a mark for another revision holds nothing", async () => {
    const cli = await fakeHostCli(0);
    const r = await run(SH, ["rebuild"], { checkout: "clean", houseFiles: { "run/kukulu-stage": `@HEAD@ ${STAGED}\n` }, env: { ...walk, FAKE_STAGED_PRESENT: STAGED, LARES_HOST_CLI: cli } });
    assert.match(r.stderr, new RegExp(`the stage of \\w{12} recorded ${STAGED}; the raise holds it \\(no digest= named\\)`));
    const tag = r.calls.search(new RegExp(`(^|\\s)tag ${STAGED} lares-surface:local`)), census = r.calls.indexOf("vessel census json=false");
    assert.ok(tag >= 0 && (census < 0 || tag < census), `the tag returns before the down:\n${r.calls}`);
    const gone = await run(SH, ["rebuild"], { checkout: "clean", houseFiles: { "run/kukulu-stage": `@HEAD@ ${STAGED}\n` }, env: { ...walk } });
    assert.equal(gone.status, 2, gone.stderr);
    assert.match(gone.stderr, new RegExp(`rebuild stops before anything moves: the begun halves bind ${STAGED}`));
    const other = await run(SH, ["rebuild"], { checkout: "clean", houseFiles: { "run/kukulu-stage": `${"0".repeat(40)} ${STAGED}\n` }, env: { ...walk, FAKE_STAGED_PRESENT: STAGED, LARES_HOST_CLI: cli } });
    assert.doesNotMatch(other.stderr, /recorded sha256|begun halves bind/);
    assert.doesNotMatch(other.calls, /(^|\s)tag sha256:/);
  });
  test("sh: RED raise-holds-at-the-up: the held digest returns right before the vessel composes, after the down and the keeper's restand, and a vessel risen on another digest says both", async () => {
    const cli = await fakeHostCli(0);
    const r = await run(SH, ["rebuild", `digest=${STAGED}`], { checkout: "clean", env: { ...walk, FAKE_STAGED_PRESENT: STAGED, FAKE_VESSEL_IMAGE: "sha256:older", LARES_HOST_CLI: cli } });
    const tags = [...r.calls.matchAll(new RegExp(`(^|\\s)tag ${STAGED} lares-surface:local`, "g"))].map((m) => m.index);
    const up = r.calls.search(/ up -d --wait [^\n]*lares/);
    assert.ok(up >= 0, `the vessel composed:\n${r.stderr}\n${r.calls}`);
    assert.ok(tags.some((t) => t < up && t > r.calls.indexOf("vessel census json=false")), `a hold rides between the down and the up:\n${r.calls}`);
    assert.match(r.stderr, /lares-surface:local moved to sha256:feedface at the vessel's up; the tag returns to/);
    assert.match(r.stderr, new RegExp(`the vessel rose on sha256:older, not the staged ${STAGED} the begun halves bind`));
  });
  test("sh: RED held-digest-steps-back-nowhere: under a held digest the keeper's rollback never steps the vessel's tag back to an older admitted image", async () => {
    const text = await shimText(SH);
    const body = text.slice(text.indexOf("admitted_image_or_name() {"), text.indexOf("\n}\n", text.indexOf("admitted_image_or_name() {")));
    const guard = body.indexOf('[ -n "$R_DIGEST" ] && [ "$ia_digest" = "$R_DIGEST" ]'), loop = body.indexOf("for ia_t in $ia_tags");
    assert.ok(guard > 0 && loop > 0 && guard < loop, "the held digest guards the step-back loop");
  });
  test("sh: RED rebuild-restarts-a-silent-census-with-no-terminal: the rite's restand from a hand's seat with no terminal restarts the vessel on its own image once and reads the census again, as an AI seat does", { skip: SUITE_SEAT && !HAVE_UNSHARE }, async () => {
    const cli = await fakeHostCli(0);
    const r = await run(SH, ["rebuild"], { checkout: "clean", env: { ...walk, FAKE_CENSUS_OUTPUT: "", FAKE_CENSUS_RC: "2", FAKE_CENSUS_AFTER_RESTART: CLEAN, LARES_HOST_CLI: cli } });
    assert.doesNotMatch(r.stderr, /down refuses: the census could not answer/, r.stderr);
    const restart = r.calls.indexOf(" restart lares"), down = r.calls.search(/down --remove-orphans| stop lares/);
    assert.ok(restart >= 0 && down > restart, `one same-image restart, then the down:\n${r.calls}`);
    assert.equal((r.calls.match(/ restart lares/g) ?? []).length, 1);
  });
}

// `lares rite down` (kīnā one-word-rests-the-house): the one word that rests the whole house, from any half-closed state.
{
  const UP = "lares forge-node pulama";
  const rest = (services, env = {}, extra = {}) => run(SH, ["rite", "down"], {
    env: { ...MOUNTS, FAKE_PROCS: "1", FAKE_SERVICES: services, FAKE_RUNNING_ID: services.split(" ").includes("lares") ? "vessel" : "",
      FAKE_PULAMA_ID: services.split(" ").includes("pulama") ? "p1" : "", FAKE_CENSUS_OUTPUT: "census: clean — no save waits in memory", ...env }, ...extra });
  // Every stop the walk ran, in order.
  const stops = (calls) => calls.split("\n").flatMap((line) => line === "PORCH stop" ? ["porch"] : / down --remove-orphans/.test(line) ? ["project"] : / stop /.test(line) ? [line.slice(line.indexOf(" stop ") + 6)] : []);
  const RESTS = /lares-container: rite down: the whole house rests; safe to shut down\n/;

  test("sh: rite down on a standing house stops the porch keeper, the vessel (census first), the forge, then the key keeper", async () => {
    const r = await rest(UP, { FAKE_PORCH_PID: "4242" });
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(stops(r.calls), ["porch", "lares", "forge-node", "pulama pulama-b"], r.calls);
    assert.ok(r.calls.indexOf("vessel census") < r.calls.indexOf(" stop lares"), r.calls);
    assert.match(r.stderr, RESTS);
    assert.doesNotMatch(r.stderr, /the raise stops the vessel alone/);
    assert.doesNotMatch(r.calls, / wear| pulama-main\.js light/, "no hat turns and nothing asks a password");
  });

  for (const [what, services, env, want] of [
    ["the porch keeper alone", "", { FAKE_PORCH_PID: "4242" }, ["porch"]],
    ["the forge alone", "forge-node", {}, ["forge-node"]],
    ["the key keeper alone", "pulama", {}, ["pulama pulama-b"]],
    ["the forge and the key keeper, as a bare down leaves them", "forge-node pulama", {}, ["forge-node", "pulama pulama-b"]],
    ["the vessel and the key keeper", "lares pulama", {}, ["lares", "pulama pulama-b"]],
    ["the vessel and the forge", "lares forge-node", {}, ["lares", "forge-node"]],
    ["an opt-in service beside the key keeper", "herm pulama", {}, ["herm", "pulama pulama-b"]],
  ]) {
    test(`sh: rite down from a half-closed house (${what}) stops only what stands`, async () => {
      const r = await rest(services, env);
      assert.equal(r.status, 0, r.stderr);
      assert.deepEqual(stops(r.calls), want, r.calls);
      assert.match(r.stderr, RESTS);
    });
  }

  test("sh: rite down refuses an AI seat that no lei licenses, and stops nothing", async () => {
    const r = await rest(UP, { CLAUDECODE: "1", FAKE_PORCH_PID: "4242" }, { checkout: "clean", rawSeat: true });
    assert.equal(r.status, 2, r.stderr);
    assert.match(r.stderr, /lares rite down refused to an AI seat/);
    assert.deepEqual(stops(r.calls), [], r.calls);
  });

  test("sh: rite down on a dark house says it already rests and touches nothing", async () => {
    const r = await rest("");
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stderr, /rite down: the house already rests\n/);
    assert.deepEqual(stops(r.calls), [], r.calls);
    assert.doesNotMatch(r.calls, / exec | rm | up /);
  });

  test("sh: rite down names a running raise and stops nothing; one that started before the porch keeper left stops the walk there", async () => {
    const r = await rest(UP, { FAKE_PORCH_PID: "4242", FAKE_RAISE: "pid 7: lares rite kukulu" });
    assert.equal(r.status, 1, r.stderr);
    assert.match(r.stderr, /a raise \(pid 7: lares rite kukulu\) still stands: it must end first; then run `lares rite down` again/);
    assert.deepEqual(stops(r.calls), [], r.calls);
    const late = await rest(UP, { FAKE_PORCH_PID: "4242", FAKE_RAISE_LATE: "pid 8: lares rite kukulu" });
    assert.equal(late.status, 1, late.stderr);
    assert.deepEqual(stops(late.calls), ["porch"], late.calls);
    assert.match(late.stderr, /a raise \(pid 8[^\n]*then run `lares rite down` again/);
  });

  test("sh: rite down over a vessel that lost its key keeper keeps the forge standing and hands a line that pastes", async () => {
    const r = await rest("lares forge-node", { FAKE_CENSUS_OUTPUT: "", FAKE_CENSUS_ERR: "census: vessel locked: open it", FAKE_CENSUS_RC: "3" }, { wornFace: 1 });
    assert.equal(r.status, 1, r.stderr);
    assert.match(r.stderr, /vessel locked: open it on the face it wears, `lares wear 1`, then run `lares rite down` again/);
    assert.match(r.stderr, /rite down: the vessel still stands: down refuses: vessel locked[^\n]*; then run `lares rite down` again/);
    assert.deepEqual(stops(r.calls), [], r.calls);
  });

  test("sh: rite down over content a stop would drop stops neither the forge nor the key keeper", async () => {
    const r = await rest(UP, { FAKE_PORCH_PID: "4242", FAKE_CENSUS_OUTPUT: "held-save  save-unbooked  doc x", FAKE_CENSUS_RC: "3" });
    assert.equal(r.status, 1, r.stderr);
    assert.deepEqual(stops(r.calls), ["porch"], r.calls);
    assert.match(r.stderr, /`lares wear`, then `lares rite down` again/);
    assert.doesNotMatch(r.stderr, /tools\/lares-container\.sh/);
    assert.match(r.stderr, /rite down: the vessel still stands: down refuses/);
  });

  test("sh: rite down stops the walk at a stop that fails, the key keeper standing", async () => {
    const r = await rest(UP, { FAKE_STOP_FAILS: "forge-node" });
    assert.equal(r.status, 1, r.stderr);
    assert.match(r.stderr, /forge-node still stands: its stop failed \(above\); then run `lares rite down` again/);
    assert.ok(!r.calls.includes("stop pulama"), r.calls);
    assert.doesNotMatch(r.stderr, RESTS);
  });

  test("sh: rite down stops nothing where docker reads nothing, or the vessel stands paused", async () => {
    const blind = await rest(UP, { FAKE_PS_RC: "1", FAKE_PORCH_PID: "4242" });
    assert.equal(blind.status, 2, blind.stderr);
    assert.match(blind.stderr, /cannot read what stands[^\n]*nothing stopped/);
    assert.deepEqual(stops(blind.calls), [], blind.calls);
    const paused = await rest(UP, { FAKE_RUNNING_ID: "" });
    assert.equal(paused.status, 1, paused.stderr);
    assert.match(paused.stderr, /the vessel still stands: it reads paused or restarting[^\n]*unpause lares/);
    assert.deepEqual(stops(paused.calls), [], paused.calls);
  });
}
