/**
 * harness/instance — the ONE instance-targeting layer every e2e test uses.
 *
 * Two modes, selected by LAR_TARGET (the env contract: lares-cli/src/env.ts):
 *
 *   staged (default) — the harness OWNS the instance: ephemeral root under
 *     os.tmpdir(), random port, `lares found` on a marked scratch root → daemon boot → await
 *     `phase → live` → tests run → daemon killed, root deleted. QA isolation
 *     by construction; every run starts from genesis.
 *
 *   live — the harness ATTACHES to a running lararium (LAR_ROOT + LAR_PORT
 *     required). It NEVER resets, never stops, never deletes — read-and-gesture
 *     only. Tests that mutate or assume genesis state MUST guard on
 *     `instance.mode === "staged"`.
 *
 * The harness drives the REAL `lares` CLI binary with the instance's env —
 * the same surface an operator's hands touch (lar:///ha.ka.ba/lararium/docs/test-architecture:
 * exercise the live model, not fixtures).
 */

import { pathToFileURL } from "node:url";
import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:net";
import { HERM_SHORE_TITLE, configFileName } from "../../packages/lararium-mesh/src/config-defaults.js";
import { rendezvousPath } from "../../packages/lararium-mesh/src/rendezvous-path.js";
import { ed25519VerifyingKeyFromSeed } from "../../packages/lararium-mesh/src/ed25519-door.js";
import { randomBytes } from "node:crypto";
import { mkdtempSync, mkdirSync, rmSync, existsSync, cpSync, readFileSync, readdirSync, writeFileSync, appendFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import type { DeviceDelegationTiddler } from "../../packages/lararium-mesh/src/device-delegation.js";
import { FACE_PLANES, faceRoot, realmRoot, REALM_PLANES } from "../../packages/lararium-node/src/bag-paths.js";
import { realmPlacement } from "../../packages/lararium-node/src/realm-labels.js";
import { vesselCasCacheDir } from "../../packages/lararium-node/src/vessel-homes.js";
import { offeredBlobReader } from "../../packages/lararium-node/src/offering.js";

/**
 * Remove a staged root, and WAIT OUT THE DAEMON'S LAST WRITES.
 *
 * A kill is a signal, never a barrier: the child is still flushing its store when the parent reaches for the
 * directory, so a plain recursive remove races the exit and throws `ENOTEMPTY` — the tree emptied, then the
 * daemon wrote one more file into it. Measured on the whole-set run: a joined pair read red on
 * `ENOTEMPTY, Directory not empty: …/lares-staged-pin-B-…`, a teardown fault reported as a suite failure.
 *
 * `maxRetries` is node's own answer to exactly this (it retries `EBUSY`/`EMFILE`/`ENFILE`/`ENOTEMPTY`/`EPERM`
 * with a linear backoff), so the cure adds no loop of ours to drift. `force` still swallows an absent path, so
 * a root already gone costs nothing.
 * `LAR_KEEP_LOGS=<dir>` copies the root's vessel log there first, so a red run leaves its daemon's words behind.
 */
function removeStagedRoot(root: string): void {
  const keep = process.env["LAR_KEEP_LOGS"], log = join(root, "run", "vessel-live.log");
  if (keep && existsSync(log)) { mkdirSync(keep, { recursive: true }); cpSync(log, join(keep, `${basename(root)}.log`)); }
  rmSync(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
}
import { markTestScratch, unlockTestCustody } from "./test-door.js";
import { basename, join } from "node:path";
import { tmpdir } from "node:os";

const REPO_ROOT = new URL("../..", import.meta.url).pathname;
const CLI_BIN   = join(REPO_ROOT, "packages/lares-cli/dist/src/bin/lares.js");
const TEST_WARD_ROUTE = pathToFileURL(join(REPO_ROOT, "tools/test-ward-route.mjs")).href;
const NODE_MAIN = join(REPO_ROOT, "packages/lararium-node/dist/src/main.js");
const NODE_CWD  = join(REPO_ROOT, "packages/lararium-node");

export interface CliResult {
  readonly code:   number;
  readonly stdout: string;
  readonly stderr: string;
  /** Last JSON object on stdout when json=true was passed (null when none parsed). */
  readonly json:   Record<string, unknown> | null;
}

export interface LarInstance {
  readonly mode: "staged" | "live";
  readonly root: string;
  readonly port: number;
  /** Daemon stdout+stderr captured so far (staged mode only). */
  readonly bootLog: () => string;
  /** Each `phase → <name>` line the daemon printed, stamped with monotonic ms since the founding began. */
  readonly bootPhases: () => readonly BootPhase[];
  /** Run the real lares CLI against THIS instance. */
  readonly cli: (args: readonly string[]) => Promise<CliResult>;
  /** Staged: kill daemon + delete root. Live: no-op (never touch a live hearth). */
  readonly stop: () => Promise<void>;
  /**
   * Staged: kill the daemon but PRESERVE the root — for reboot vectors that
   * boot a second daemon on the same fed store. Live: no-op.
   */
  readonly stopDaemonOnly: () => Promise<void>;
  /** Staged: the plug pulled. The daemon dies this instant, with no word to it and no flush; the root stays. Live: no-op. */
  readonly cutDaemon: () => Promise<void>;
}

/** One boot phase, stamped on a monotonic clock — elapsed ms from the start of this vessel's founding. */
export interface BootPhase {
  readonly phase: string;
  readonly ms: number;
}

/**
 * Stop a child and WAIT FOR ITS EXIT — never a fixed pause.
 *
 * A kill is a signal, not a barrier. The daemon's SIGTERM path flushes its stores durably and then exits, and
 * how long that takes depends on what it wrote. A fixed sleep after the signal races that flush: a re-stand on
 * the same root meets a store the dying process still holds, and a teardown removes a tree it is still writing.
 * The child's own `exit` event is the barrier. A child that outlives `graceMs` (the daemon's own shutdown
 * budget is 6 s) meets SIGKILL, and the wait still ends on its exit.
 */
export async function stopChild(child: ChildProcess, graceMs = 15_000): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const exited = new Promise<void>((resolve) => child.once("exit", () => resolve()));
  child.kill("SIGTERM");
  let timer: ReturnType<typeof setTimeout> | undefined;
  const outlived = await Promise.race([
    exited.then(() => false),
    new Promise<boolean>((resolve) => { timer = setTimeout(() => resolve(true), graceMs); }),
  ]);
  clearTimeout(timer);
  if (outlived) {
    child.kill("SIGKILL");
    await exited;
  }
}

/**
 * Append one record to this run's boot-phase timeline (`<LAR_E2E_RUN_DIR>/boot-phases.jsonl`), beside the JSON
 * report the e2e config writes. A run with no run directory named keeps its timeline on the instance alone.
 */
function recordTimeline(record: Record<string, unknown>): void {
  const dir = process.env["LAR_E2E_RUN_DIR"];
  if (!dir) return;
  try { appendFileSync(join(dir, "boot-phases.jsonl"), `${JSON.stringify(record)}\n`); } catch { /* a measurement, never a fault */ }
}

/** The real lares CLI under ONE instance's env pair — the same door `LarInstance.cli` opens. */
export function cliFor(env: Record<string, string>): (args: readonly string[]) => Promise<CliResult> {
  return (args) => runCli(env, args);
}

/**
 * A founding seals custody from birth and gathers its human route from a TTY alone, so a scripted harness names the
 * route EXPLICITLY: before `found` it stages the scratch root and its marker, and the CLI it spawns loads
 * tools/test-ward-route.mjs, which seats the published test route on the founding's own seams. The product carries no bypass for this.
 */
function markScratchFor(env: Record<string, string>, args: readonly string[]): void {
  if (args[0] !== "found") return;
  const at = args.findIndex((a) => a.startsWith("root="));
  const named = at < 0 ? undefined : args[at]!.slice("root=".length);
  const root = named ?? env["LAR_ROOT"] ?? process.env["LAR_ROOT"];
  if (!root) return;
  stageGenesis(root);
  markTestScratch(root);   // the founding seals its own custody at birth through the harness route
}

/** The marks an AI harness sets in its shells (`HARNESS_SEAT_MARKS` in the CLI). The staged CLI stands as the operator's hand, so a run under a harness reads as CI does. */
const HARNESS_SEAT_MARK_NAMES = ["CLAUDECODE", "CODEX_SANDBOX", "CODEX_SANDBOX_NETWORK_DISABLED", "LARES_SUMMONED"] as const;
const handEnv = (env: Record<string, string>): NodeJS.ProcessEnv => {
  const out: NodeJS.ProcessEnv = { ...process.env, ...env };
  for (const mark of HARNESS_SEAT_MARK_NAMES) delete out[mark];
  return out;
};

function runCli(env: Record<string, string>, args: readonly string[]): Promise<CliResult> {
  markScratchFor(env, args);
  return new Promise((resolve) => {
    // The harness hands its staged CLI the test ward route explicitly (the product binary never answers one from a file).
    const child = spawn(process.execPath, ["--import", TEST_WARD_ROUTE, CLI_BIN, ...args], {
      env: handEnv(env),
      cwd: REPO_ROOT,
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => { stdout += String(d); });
    child.stderr.on("data", (d) => { stderr += String(d); });
    child.on("close", (code) => {
      let json: Record<string, unknown> | null = null;
      for (const line of stdout.trim().split("\n").reverse()) {
        try { json = JSON.parse(line) as Record<string, unknown>; break; } catch { /* not json */ }
      }
      resolve({ code: code ?? -1, stdout, stderr, json });
    });
  });
}

/**
 * A herm relay port the rig stands, PINNED: its gate seed chosen here, so the relay's address carries its gate key
 * in its fragment (`ws://127.0.0.1:<port>#<gate key>`), the address a sibling pins. The herm takes the seed as
 * test-only direct relay standing.
 */
export async function pinnedCarriageRelay(port: number): Promise<{ readonly url: string; readonly seedHex: string; readonly gatePubKey: string }> {
  const seed = new Uint8Array(randomBytes(32));
  const gatePubKey = await ed25519VerifyingKeyFromSeed(seed);
  return { url: `ws://127.0.0.1:${port}#${gatePubKey}`, seedHex: Buffer.from(seed).toString("hex"), gatePubKey };
}

/** An OS-assigned free port (bind :0 → read the assigned port → close). Collision-
 *  FREE at that instant. Tiny TOCTOU before the daemon binds; acceptable for tests. */
export function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = createServer();
    srv.unref();
    srv.once("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      const p = typeof addr === "object" && addr ? addr.port : 0;
      srv.close(() => (p ? resolve(p) : reject(new Error("freePort: no port assigned"))));
    });
  });
}

/**
 * A LIVENESS RETRY, never a correctness decision. `freePort()` binds :0, reads the port and closes it, and only then does the daemon bind
 * it: anything (another test's daemon, an outbound socket's ephemeral port) can take it in between. When an attempt dies naming
 * "already in use", the next attempt stands on a fresh port, bounded, each retry named in the log. Any other failure, and a port the
 * caller fixed, is final.
 */
export async function standOnFreePort<T>(
  attempt: (port: number) => Promise<T>,
  opts: { readonly port?: number; readonly first?: number; readonly tries?: number; readonly pick?: () => Promise<number>; readonly say?: (line: string) => void } = {},
): Promise<{ readonly value: T; readonly port: number; readonly retries: number }> {
  const tries = opts.port === undefined ? (opts.tries ?? 3) : 1;
  const pick = opts.pick ?? freePort;
  const say = opts.say ?? ((line: string) => console.warn(line));
  let port = opts.port ?? opts.first ?? await pick();
  for (let n = 1; ; n++) {
    try { return { value: await attempt(port), port, retries: n - 1 }; }
    catch (error) {
      const text = error instanceof Error ? error.message : String(error);
      if (n >= tries || !/already in use/i.test(text)) throw error;
      const next = await pick();
      say(`[harness] port ${port} was taken before the daemon bound it; standing again on ${next} (try ${n + 1} of ${tries})`);
      port = next;
    }
  }
}

/** Write house settings into a root's config home, one `.tid` each, where a person would edit them. */
export function seatSettings(root: string, settings: Readonly<Record<string, string>>): void {
  for (const [title, text] of Object.entries(settings)) {
    mkdirSync(join(root, "config"), { recursive: true });
    writeFileSync(join(root, "config", configFileName(title)), `title: ${title}\n\n${text}\n`);
  }
}

/**
 * Where a staged root is minted. `LAR_STAGE_DIR` names it; else the OS temp dir. A run beside an
 * operator's live hearth stages under its own directory so nothing it mints sits next to the hearth's.
 */
export function stageDir(): string {
  const named = process.env["LAR_STAGE_DIR"];
  if (named) { mkdirSync(named, { recursive: true }); return named; }
  return tmpdir();
}

/** Copy the run's seed (`stage-seed.ts`; the tracked one where no run cut any) into an isolated root before its founding rite. */
export function stageGenesis(root: string): void {
  const target = join(root, "genesis");
  if (existsSync(join(target, "seed.json")) && existsSync(join(target, "cas"))) return;
  cpSync(process.env["LAR_STAGED_SEED"] || join(REPO_ROOT, "genesis"), target, { recursive: true });
}

/** How a staged vessel is founded and stood — the defaults are the hearth every suite inherits. */
export interface StageOptions {
  /** A name for the root, so two vessels in one run read apart on disk (`lares-staged-<tag>-`). */
  readonly tag?: string;
  /** A root already minted — for a vessel whose rite ran before it stands. Deleted at `stop` like any other. */
  readonly root?: string;
  /** A port already chosen — so a rite that names this vessel's dial (`--sync-url`) can run before it stands. */
  readonly port?: number;
  /**
   * The founding rite, run before the daemon stands. Defaults to the Stable founding act on the marked scratch root
   * (`found hearth=true`: the place, persona zero, the seed charter, the face). A suite standing a JOINER or a
   * HERM performs its own rite here against the same root and env the daemon will then read.
   */
  readonly found?: (cli: (args: readonly string[]) => Promise<CliResult>, root: string) => Promise<void>;
  /** Extra environment the DAEMON stands with (a peer to dial, a gate to bind to). The CLI env stays the pair. */
  readonly daemonEnv?: Record<string, string>;
  /** House settings (`$:/config/lares/…` title to text) the daemon stands with, written into the config home as a person would. */
  readonly settings?: Readonly<Record<string, string>>;
  /**
   * Leave the vessel's custody LOCKED once it stands. By default the harness unlocks every staged vessel through
   * the test door the moment its daemon answers; a suite that measures the floor, or performs its own unlock
   * walk, asks for the lock here.
   */
  readonly locked?: boolean;
}

/**
 * Unlock a staged vessel a suite stood by its own hand. A vessel stands holding no vessel key; this opens it
 * through the test door and returns once the daemon has composed again. A root holding no custody tree has nothing
 * to unlock. Any other refusal throws, naming the door's answer.
 */
export function unlockStaged(root: string): void {
  // The door answers rc 3 while no daemon holds the root's rendezvous name yet: a stand a suite just asked for may
  // still open its claim. The wait COUNTS looks (a short pause between them) and never compares a clock.
  let last = unlockTestCustody(root);
  for (let look = 0; last.code === 3 && look < UNLOCK_LOOKS; look++) {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250);
    last = unlockTestCustody(root);
  }
  const { code, answer, stderr } = last;
  if (code !== 0 && answer?.["reading"] !== "tree-absent") {
    throw new Error(`staged vessel never unlocked (door rc ${code}): ${JSON.stringify(answer)} ${stderr.slice(-400)}`);
  }
}

/** How many looks `unlockStaged` gives a daemon that does not answer yet. */
const UNLOCK_LOOKS = 240;

/**
 * The cold-key card each staged hearth's founding printed, by root. On a staged root the read-back stands in and the
 * founding's JSON answer carries the card's code; a rite that grows the quorum reveals it to roll the seed charter.
 * Test roots alone: a live card never rests anywhere but on its paper.
 */
const hearthCards = new Map<string, string>();
/** Persona zero's PersonaGroup id by staged root: the group the founding admitted to the Kahu cabal. */
const hearthGroups = new Map<string, string>();

/** Persona zero's PersonaGroup id on a staged hearth `foundStagedHearth` founded; a root it never founded throws by name. */
export function stagedHearthRelation(root: string): string {
  // Persona zero's label (`config/face-labels/<F>.json`, handle 0); the toml index burned with the reorg.
  const dir = join(root, "config", "face-labels");
  const relation = readdirSync(dir).filter((n) => n.endsWith(".json"))
    .map((n) => JSON.parse(readFileSync(join(dir, n), "utf8")) as { relation?: unknown; handleIndex?: unknown })
    .find((l) => l.handleIndex === 0 && typeof l.relation === "string")?.relation as string | undefined;
  if (!relation) throw new Error("no face label names persona zero's relation");
  return relation;
}

export function stagedHearthGroup(root: string): string {
  const group = hearthGroups.get(root);
  if (!group) throw new Error(`no staged hearth founding answered a PersonaGroup id for ${root}`);
  return group;
}

/**
 * Persona zero's face root on a staged hearth, `<root>/faces/<pet name>`: the pet name its founding labelled
 * (`config/face-labels/<F>.json`, outside `faces/`).
 */
export function stagedFaceRoot(root: string): string {
  const relation = stagedHearthRelation(root);
  const label = JSON.parse(readFileSync(join(root, "config", "face-labels", `${relation}.json`), "utf8")) as { petname?: unknown };
  if (typeof label.petname !== "string") throw new Error(`the face label of ${relation} names no pet name`);
  return faceRoot(root, label.petname);
}

/** Where a staged hearth's daemon wiki (bag `wikis/daemon/working`) projects on disk: the face
 *  root's `wikis/daemon/`, `<root>/faces/<pet name>/wikis/daemon`. */
export function daemonWikiDir(root: string): string {
  return join(stagedFaceRoot(root), FACE_PLANES.wiki);
}

/** Where persona zero's own words in a house wiki project on disk, beside its daemon wiki: `<root>/faces/<pet name>/wikis/<slug>`. */
export function faceWikiDir(root: string, slug: string): string {
  return join(daemonWikiDir(root), "..", slug);
}

/**
 * Where a staged vessel's working layer of a wiki projects on disk when its canon stands under no canon source: the ONE
 * folder `<root>/realms/<realm pet name>/wikis/<slug>`, whichever seated writer wears (cabal-realm#/the-working-layer).
 * The realm labels name the pet name; before any label stands, the realm's default pet name, its slug.
 */
export function wikiWorkspaceDir(root: string, slug: string): string {
  const projections = root;
  return join(realmPlacement(projections).wikisBase(slug) ?? join(realmRoot(projections, slug), REALM_PLANES.wikis), slug);
}

/** Where a staged vessel's canon bag of a minted wiki projects on disk: `<root>/realms/<realm pet name>/bags/<slug>`,
 *  the realm's default pet name (its slug) before any label stands. */
export function wikiCanonBagDir(root: string, slug: string): string {
  const projections = root;
  return join(realmPlacement(projections).bagsBase(slug) ?? join(realmRoot(projections, slug), REALM_PLANES.bags), slug);
}

/**
 * THE STABLE FOUNDING ACT on a staged root: the place, persona zero under `name`, its one-seat seed charter and the
 * face that binds its AID, in one CLI act. Answers the card's code (the stand-in printed it into the JSON answer).
 */
export async function foundStagedHearth(cli: (args: readonly string[]) => Promise<CliResult>, root: string, name: string, faces: readonly string[] = []): Promise<string> {
  // THE FACES BESIDE PERSONA ZERO found in this one act (`faces=`), under the founding's one route.
  const found = await cli(["found", "hearth=true", `name=${name}`, ...(faces.length > 0 ? [`faces=${faces.join(",")}`] : []), `root=${root}`, "skip-build=true", "json=true"]);
  if (found.code !== 0) throw new Error(`staged hearth founding failed (${found.code}):\n${found.stdout.slice(-400)}\n${found.stderr.slice(-800)}`);
  const data = (found.json?.["data"] ?? {}) as { cards?: Array<{ code?: string }> };
  const code = data.cards?.[0]?.code ?? "";
  if (!code) throw new Error(`staged hearth founding printed no card code (the read-back stand-in answers it on a staged root):\n${found.stdout.slice(-600)}`);
  hearthCards.set(root, code);
  const group = ((found.json?.["data"] ?? {}) as { personaGroupId?: string }).personaGroupId;
  if (group) hearthGroups.set(root, group);
  return code;
}

/** The kahu faces a staged hearth founds beside persona zero (`found hearth=true faces=…`), one per chair `growStagedQuorum` seats. */
export const STAGED_KAHU_FACES: readonly string[] = ["kahu-1", "kahu-2", "kahu-3"];

/**
 * GROW A STAGED HEARTH'S QUORUM by the roll its seed charter armed: each handle stands for a chair on a face of its
 * own (h1, h2, …) beside the seed chair persona zero holds, then the seed card reveals and `seal rotate` rolls the
 * charter to every chair that stands, under a majority rule. The AID the founding minted stays the hearth's name.
 *
 * It runs on the STANDING, UNLOCKED vessel, through its door: no client process opens the vessel key (eb185f0db), and a
 * new face founds with the hearth (`foundStagedHearth(…, STAGED_KAHU_FACES)`), so `persona new i … seat=true` names an
 * existing face and seats its chair.
 */
export async function growStagedQuorum(cli: (args: readonly string[]) => Promise<CliResult>, root: string, handles: readonly string[]): Promise<void> {
  const code = hearthCards.get(root);
  if (!code) throw new Error(`no staged hearth card stands for ${root}: found it with foundStagedHearth first`);
  let i = 1;
  for (const handle of handles) {
    const k = await cli(["persona", "new", String(i), `name=kahu-${i}`, `handle=${handle}`, "seat=true"]);
    if (k.code !== 0) throw new Error(`kahu ${i} failed (${k.code})\n${k.stderr.slice(-800)}`);
    i += 1;
  }
  const chairs = handles.length + 1;
  // The founding face (persona zero, the seed chair's holder) acts the roll: several faces stand open now, and a command
  // acts as the face it names.
  const roll = await cli(["nexus", "seal", "rotate", `cold-key=${code}`, `threshold=${String(Math.floor(chairs / 2) + 1)}`, "json=true"]);
  if (roll.code !== 0) throw new Error(`seal rotate failed (${roll.code})\n${roll.stdout.slice(-400)}\n${roll.stderr.slice(-800)}`);
  const next = ((roll.json?.["data"] ?? {}) as { cards?: Array<{ code?: string }> }).cards?.map((c) => c.code ?? "").filter((c) => c.length > 0) ?? [];
  hearthCards.set(root, next.join(","));
  // A counted Kahu admission binds the charter epoch that signed it, so the roll leaves persona zero's group unadmitted
  // under the new roster. The chairs stand on this vessel: they re-admit the group, as any rolled quorum must.
  const group = hearthGroups.get(root);
  if (group) {
    const admit = await cli(["nexus", "cabal", "admit", group.replace(/^0x/, ""), "json=true"]);
    if (admit.code !== 0) throw new Error(`the rolled quorum could not re-admit persona zero's group (${admit.code})\n${admit.stdout.slice(-400)}\n${admit.stderr.slice(-600)}`);
  }
}

/** The default rite: the Stable founding act. */
async function foundHearth(cli: (args: readonly string[]) => Promise<CliResult>, root: string): Promise<void> {
  await foundStagedHearth(cli, root, "staged");
}

/** Stand ONE staged vessel under its own root and port. `targetInstance` calls this with the defaults. */
export async function openStaged(opts: StageOptions = {}): Promise<LarInstance> {
  const root = opts.root ?? mkdtempSync(join(stageDir(), `lares-staged-${opts.tag ? `${opts.tag}-` : ""}`));
  stageGenesis(root);
  // OS-assigned free port — each staged island its own port, collision-free (causal-island isolation).
  let port = opts.port ?? await freePort();
  // The staged root's own seed, by name: a forge container exports the house's `LAR_GENESIS`, which would win over the root's.
  const env  = { LAR_ROOT: root, LAR_PORT: String(port), LAR_GENESIS: join(root, "genesis") };
  const cli  = (args: readonly string[]) => runCli(env, args);
  // ONE MONOTONIC ORIGIN for every stamp this vessel carries. The timeline is a measurement read by a human
  // deciding where boot time goes; it decides nothing, and it never reads a wall clock.
  const t0 = performance.now();
  const since = (): number => Math.round(performance.now() - t0);

  try {
    await (opts.found ?? foundHearth)(cli, root);
  } catch (err) {
    // A root the caller handed in stays the caller's to remove, here as at a failed unlock below.
    if (opts.root === undefined) removeStagedRoot(root);
    throw err;
  }
  const foundMs = since();

  // Boot the daemon from dist; capture its log; await `phase → live`. Each `phase →` line is stamped as it
  // arrives; the log itself stays byte-whole, because suites read it.
  let log = "";
  let partial = "";
  const phases: BootPhase[] = [];
  let stepAt = performance.now();
  const capture = (d: unknown): void => {
    const text = String(d);
    log += text;
    const lines = (partial + text).split("\n");
    partial = lines.pop() ?? "";
    for (const line of lines) {
      const m = /phase → (\S+)/.exec(line);
      if (m) phases.push({ phase: m[1]!, ms: since() });
      if (line.trim() !== "" && !line.includes("still awaits")) stepAt = performance.now();
    }
  };
  const standDaemon = async (atPort: number): Promise<ChildProcess> => {
    seatSettings(root, opts.settings ?? {});
    log = ""; partial = ""; phases.length = 0;
    env.LAR_PORT = String(atPort);
    const child: ChildProcess = spawn(process.execPath, ["--import", TEST_WARD_ROUTE, NODE_MAIN, "--root", root, "--port", String(atPort)], {
      cwd: NODE_CWD,
      env: { ...process.env, ...env, ...(opts.daemonEnv ?? {}) },
    });
    child.stdout?.on("data", capture);
    child.stderr?.on("data", capture);
    // A waking house that still takes steps keeps its wait: only two minutes with no new step (a "still awaits" line tells of none) ends it.
    stepAt = performance.now();
    try {
      await new Promise<void>((resolve, reject) => {
        const poll = setInterval(() => {
          if (log.includes("phase → live")) { clearInterval(poll); resolve(); }
          else if (child.exitCode !== null) { clearInterval(poll); reject(new Error(`staged daemon exited ${child.exitCode} before live:\n${log.slice(-6000)}`)); }
          else if (performance.now() - stepAt > 120_000) { clearInterval(poll); reject(new Error(`staged daemon took no new step for 120s before live:\n${log.slice(-800)}`)); }
        }, 250);
      });
    } catch (error) { await stopChild(child); throw error; }
    return child;
  };
  const stood = await standOnFreePort(standDaemon, opts.port === undefined ? { first: port } : { port: opts.port });
  const daemon: ChildProcess = stood.value;
  port = stood.port;
  const name = root.split("/").pop() ?? root;
  recordTimeline({ vessel: name, event: "live", foundMs, phases });

  // THE UNLOCK. A vessel stands holding no vessel key; the harness opens it through the test door (the marked
  // root's published route) the moment the daemon answers. The door returns once the daemon has composed again
  // with what the key opens, so a suite meets the vessel in the standing it will keep. A root that holds no
  // custody tree has nothing to unlock and stands as it stood.
  if (!opts.locked) {
    try {
      unlockStaged(root);
    } catch (err) {
      // THE DAEMON'S OWN WORDS RIDE THE REFUSAL. The looks above hold this process's event loop, so the daemon's
      // pipe and its exit both wait unread until a turn passes: give one, then say how the daemon stands and what
      // it last said. A door that reads "no daemon answers" names a symptom; the log names the fault.
      await new Promise((r) => setTimeout(r, 500));
      const stands = daemon.exitCode !== null ? `exited ${daemon.exitCode}`
        : daemon.signalCode !== null ? `died on ${daemon.signalCode}` : "still stands";
      await stopChild(daemon);
      // A root the caller handed in stays the caller's to remove: its own teardown owns it, and a suite that reads
      // what a founding left there still finds it.
      if (opts.root === undefined) removeStagedRoot(root);
      const why = err instanceof Error ? err.message : String(err);
      throw new Error(`${why}\n  the daemon ${stands}; its log ends:\n${log.slice(-6000)}`);
    }
    // The door's looks held this process's event loop, so the recomposed daemon's log still waits unread in its pipe: give
    // the loop a turn, so a suite that reads `bootLog()` at once meets the unlocked composition's lines and not the floor's.
    await new Promise((r) => setTimeout(r, 300));
    recordTimeline({ vessel: name, event: "unlocked", unlockMs: since() });
  }

  const halt = async (removeRoot: boolean): Promise<void> => {
    const from = since();
    await stopChild(daemon);
    recordTimeline({ vessel: name, event: removeRoot ? "stop" : "stop-daemon-only", stopMs: since() - from });
    if (removeRoot) removeStagedRoot(root);
  };

  return {
    mode: "staged",
    root,
    port,
    bootLog: () => log,
    bootPhases: () => phases,
    cli,
    stop: () => halt(true),
    stopDaemonOnly: () => halt(false),
    cutDaemon: async () => {
      const gone = new Promise<void>((resolve) => { if (daemon.exitCode !== null || daemon.signalCode !== null) resolve(); else daemon.once("exit", () => resolve()); });
      daemon.kill("SIGKILL");
      await gone;
    },
  };
}

function attachLive(): LarInstance {
  const root = process.env["LAR_ROOT"];
  const port = Number(process.env["LAR_PORT"] ?? 8080);
  if (!root) throw new Error("LAR_TARGET=live requires LAR_ROOT (and usually LAR_PORT) to name the instance");
  // A FOUNDED vessel proves itself by its own address book, which lives with the store it addresses —
  // never in genesis/, where only the shared seed rides. Under LAR_ROOT the store sites at
  // <root>/hearth/vessel, the hearth class of the house root LAR_ROOT names.
  if (!existsSync(join(root, "hearth", "vessel", "social-bootstrap.json"))) {
    throw new Error(`LAR_TARGET=live: no social bootstrap at ${root}/hearth/vessel — has this root been founded?`);
  }
  const env = { LAR_ROOT: root, LAR_PORT: String(port) };
  return {
    mode: "live",
    root,
    port,
    bootLog: () => "",                 // a live hearth's log belongs to its operator
    bootPhases: () => [],
    cli: (args) => runCli(env, args),
    stop: async () => { /* NEVER stop, reset, or delete a live instance */ },
    stopDaemonOnly: async () => { /* NEVER touch a live hearth's daemon */ },
    cutDaemon: async () => { /* NEVER touch a live hearth's daemon */ },
  };
}

/**
 * Whether this run stands its own vessel (the default) rather than attaching to a live hearth (`LAR_TARGET=live`).
 * Read at import, so a suite declares its mode at collection: a vector that only means something against an owned,
 * mutable instance sits in `describe.skipIf(!stagedTarget)` and reads SKIPPED beside a live hearth — an early
 * `return` inside the body would read GREEN having asserted nothing (tools/e2e-harness-law.test.mjs refuses it).
 */
export const stagedTarget: boolean = process.env["LAR_TARGET"] !== "live";

/** Target an instance per LAR_TARGET: "live" attaches; anything else stages. */
export async function targetInstance(): Promise<LarInstance> {
  return stagedTarget ? openStaged() : attachLive();
}

/**
 * The vessel's Automerge STORE on disk — the one path a raw-storage read may open.
 *
 * It rides in the hearth (`<root>/hearth/vessel`), beside the identity and the seal, under the house root a staged
 * vessel names; the staged root starts from a fresh scratch directory, so it reads as the real house with a different
 * prefix.
 *
 * NAME THE ADDRESS EXACTLY. A wrong path here does not fail loudly — it opens an absent directory, finds
 * no chunks, and reports the document "unavailable", which reads as a replication fault.
 */
/**
 * The rendezvous socket a staged instance's daemon binds — DERIVED, never hunted.
 *
 * ── WHY THIS EXISTS ─────────────────────────────────────────────────────────────────────────────
 * Two suites walked the instance ROOT looking for a file named `lares.sock`, and the rendezvous is
 * neither there nor called that: `rendezvousPath` mints `/tmp/lares-<uid>/<sha256(root)[0..12]>.sock`
 * so the whole path stays a fixed 40 bytes however deep a root runs, and so two roots on one machine
 * stay apart. The hunt returned nothing, every vector downstream failed on an empty string, and
 * NINE e2e reds read as broken civic ceremonies when the ceremonies were never reached.
 *
 * Both sides of a rendezvous MUST derive it from one function — the CLI's own connector says so, and
 * `rendezvous-parity-witness` gates the TS and python spellings against each other. A harness that
 * greps for a filename is a third spelling nobody gated.
 *
 * Returns the DIRECTORY, which is what `invokeLocal({ dataDir })` wants: the connector re-derives the
 * socket from the root, so handing it the instance root is the honest answer.
 */
export function rendezvousSocket(instance: LarInstance): string {
  // THE DIGEST IS OVER THE SUBSTRATE DIR, NOT THE INSTANCE ROOT. `local-connector` derives
  // `rendezvousPath({ root: dataDir ?? larDataDir() })`, and `larDataDir()` resolves to
  // `<LAR_ROOT>/hearth/vessel` — so hashing the bare root names a socket nothing ever binds.
  return rendezvousPath({ root: vesselStorageDir(instance), uid: process.getuid?.() ?? 0 });
}

/**
 * Wait until this instance's daemon SERVES its rendezvous — its verb channel has taken the store's claim over.
 *
 * A vessel binds the name before its Repo opens (`claimStore`) and holds callers there until its channel serves, so a
 * name standing says only that a vessel holds the store. A staged daemon names the moment its channel serves in its
 * own log; a live hearth already serves. Every boot rests at the floor and serves its channel there, before a person
 * unlocks, so that line stands ahead of the hearth's own banner: a caller that needs the gate key a joinee dials waits
 * for it by `awaitOwnGateKey`, never by this.
 */
export async function awaitRendezvous(instance: LarInstance, timeoutMs = 60_000): Promise<boolean> {
  const sock = rendezvousSocket(instance);
  const deadline = performance.now() + timeoutMs;
  const serves = (): boolean => instance.mode !== "staged" || instance.bootLog().includes("uds verb-channel on");
  for (;;) {
    if (existsSync(sock) && serves()) return true;
    if (performance.now() > deadline) return false;
    await new Promise((r) => setTimeout(r, 250));
  }
}

export function vesselStorageDir(instance: Pick<LarInstance, "root">): string {
  return join(instance.root, "hearth", "vessel");
}

/**
 * The vessel's CAS cache, the dir its CLI stager writes and its worker reads first: `<hearth>/vessel/replica/cas`
 * (`vesselCasCacheDir`, replica-fated). A rebuild drops it whole, so a witness that asks where a body RESTS reads
 * `offeredOn` beside it.
 */
export function vesselCasDir(instance: LarInstance): string {
  return vesselCasCacheDir(vesselStorageDir(instance));
}

/**
 * Whether some realm under the instance's house root holds `cid` on offer in its git (`refs/offered/<cid>` or the
 * `refs/offerings` fold), re-hashed to the cid: the road a staged or received body rests on before the cache takes it.
 */
export function offeredOn(instance: LarInstance, cid: string): boolean {
  return offeredBlobReader(join(instance.root, "realms"))(cid) !== null;
}

type StagedAct<T> = (repo: import("../../packages/lararium-mesh/src/automerge-repo.js").Repo) => Promise<T>;
async function stagedAtRest<T>(instance: Pick<LarInstance, "mode" | "root">, how: "actAtRest" | "readCopyAtRest", act: StagedAct<T>, face?: number): Promise<T> {
  if (instance.mode !== "staged") throw new Error(`${how}: a live hearth's store opens under its operator's route alone`);
  const { withLarRoot } = await import("./with-lar-root.js");
  const { seatStagedCustody } = await import("./test-door.js");
  const rest = await import("../../packages/lararium-node/tests/resting-repo.js");
  return withLarRoot(instance.root, async () => {
    const seat = face === undefined ? null : await seatStagedCustody(instance.root);
    try { return await rest[how](vesselStorageDir(instance), act, face); }
    finally { await seat?.drop(); }
  });
}

/**
 * Read a STAGED vessel's documents off its own store, under its own root: the place's hive, and face `face`'s homes too when
 * named (custody opens under the test route for that read). The read rides a copy, so the vessel may stand meanwhile.
 */
export const readStagedAtRest = <T>(instance: Pick<LarInstance, "mode" | "root">, act: StagedAct<T>, face?: number): Promise<T> => stagedAtRest(instance, "readCopyAtRest", act, face);

/** Write into a STAGED vessel's own store while its daemon rests. */
export const writeStagedAtRest = <T>(instance: Pick<LarInstance, "mode" | "root">, act: StagedAct<T>, face?: number): Promise<T> => stagedAtRest(instance, "actAtRest", act, face);

/** Read a `key: automerge:...` line from the staged boot log (e.g. "lararium", "catalog"). */
export function bootDocUrl(instance: LarInstance, key: string): string | null {
  const m = instance.bootLog().match(new RegExp(`${key}:\\s+(automerge:[A-Za-z0-9]+)`));
  return m?.[1] ?? null;
}

// ── THE FLEET — a Herm at the crossroads, a founder A, a same-operator joiner C ─────────────────────────────
//
// The three-vessel shape basket-one #/the-fetch-door names: a HERM stands its relay port and the public read-face
// (`/bulb/…` · `/cas/<cid>`); A founds a hearth; C joins A's face by the fleet-join door (the rite `fleet-join`
// proves) and dials A's `/ws` for the CRDT (Socket A); both name the Herm's read-face as their public shore
// (`$:/config/lares/mesh/herm-shore`), the one door a missing byte is fetched through. The Herm lights NO face — `found` founds a PLACE, and a place with no face
// stands at the waking floor as a Herm by class.

export interface StagedFleet {
  readonly herm: LarInstance;
  readonly A:    LarInstance;
  readonly C:    LarInstance;
  /** The Herm's public read-face (`http://127.0.0.1:<port>`) — `/cas/<cid>` answers here. */
  readonly hermShore: string;
  /** What C's `fleet join land` said. */
  readonly admitted: CliResult;
  /** Every line of the carriage crossing (export · import · carry-for · carry · mint · public registration). */
  readonly crossing: string;
  /** Tear all three down (C · A · Herm), deleting every staged root. A vessel already stopped is skipped. */
  readonly stop: () => Promise<void>;
}

/** Stand the fleet. Throws (and tears down what stood) when any of the three never reaches live. */
export async function openStagedFleet(opts: { readonly bookSlug: string; readonly tag?: string }): Promise<StagedFleet> {
  const tag = opts.tag ? `${opts.tag}-` : "";
  const bookSlug = opts.bookSlug;
  const [portHerm, portRelay] = await Promise.all([freePort(), freePort()]);
  const hermShore = `http://127.0.0.1:${portHerm}`;
  const stood: LarInstance[] = [];
  let pairRef: StagedJoinee | null = null;
  // C · A (through the pair's own stop, which also deletes C's staged root) · then the Herm.
  const teardown = async (): Promise<void> => {
    if (pairRef) { await pairRef.stop(); pairRef = null; }
    for (const v of stood.reverse()) await v.stop();
  };
  const hermEnv = { LAR_RECIPE: "herm", LAR_HERM_RELAY_PORT: String(portRelay) };
  const hermFound = async (cli: (a: readonly string[]) => Promise<CliResult>, root: string): Promise<void> => {
    const found = await cli(["found", `root=${root}`, "skip-build=true"]);
    if (found.code !== 0) throw new Error(`herm: founding failed (${found.code})\n${found.stderr.slice(-800)}`);
  };
  const crossing: string[] = [];
  try {
    // The Herm: a place, no face; the relay port on its own port; the read-face on `portHerm`.
    let herm = await openStaged({ tag: `${tag}herm`, port: portHerm, daemonEnv: hermEnv, found: hermFound });
    stood.push(herm);

    // A founds (seating a founding quorum, so a charter exists to carry FOR); C founds a place under its own root
    // and joins A's face through the fleet-join door, A's answer naming its dial — the joinee rite, one door, with
    // both hearths naming the Herm's shore.
    const pair = await openStagedJoinee({
      tag: `${tag}fleet`,
      settings: { [HERM_SHORE_TITLE]: hermShore },
      facesA: STAGED_KAHU_FACES,
      afterA: async (standingA) => {
        // The seed charter grows to three chairs by the roll its founding armed; its AID stays A's hearth.
        await growStagedQuorum(standingA.cli, standingA.root, ["Kahu Alpha", "Kahu Beta", "Kahu Gamma"]);
      },
      // ── THE CARRIAGE CROSSING, run while A stands live and C has not yet booted ──────────────────────
      // A Herm holds no face by class (`personaSlotCeiling("herm") === 0`), so it enters a Nexus by the
      // CARRIER relation and never the member one: A's charter crosses by `seal export`/`seal import`, the
      // place signs "I carry for this Nexus" with its OWN vessel key (`nexus carry-for` — no persona read),
      // and A's quorum seats that seal with the place's floor pin claim (`nexus carry <key> --carrier <hex> --floor-pin <file>`). The Herm dials no hearth;
      // A mints a user book and registers it at PUBLIC, the tier the carrier leg reads.
      beforeB: async (A) => {
        const exp = await A.cli(["nexus", "seal", "export", "json=false"]);
        crossing.push(`A nexus seal export → ${exp.code} (${exp.stdout.length} chars)`);
        if (exp.code !== 0 || !exp.stdout.trim()) throw new Error(`fleet: A exported no charter (${exp.code})\n${exp.stderr.slice(-600)}`);
        const charter = join(herm.root, "a-charter.mem");
        writeFileSync(charter, exp.stdout, "utf8");
        const imp = await herm.cli(["nexus", "seal", "import", charter, "json=true"]);
        crossing.push(`herm nexus seal import → ${imp.code}: ${imp.stdout.trim().slice(0, 160)}`);
        if (imp.code !== 0) throw new Error(`fleet: the Herm refused the charter (${imp.code})\n${imp.stderr.slice(-600)}`);
        const carryFor = await herm.cli(["nexus", "carry-for", "json=true"]);
        crossing.push(`herm nexus carry-for → ${carryFor.code}: ${carryFor.stdout.trim().slice(0, 160)}`);
        const cf = (carryFor.json?.["data"] ?? carryFor.json ?? {}) as Record<string, unknown>;
        const nym = typeof cf["nym"] === "string" ? cf["nym"] : "";
        const sig = typeof cf["carrierSig"] === "string" ? cf["carrierSig"] : "";
        if (!nym || !sig) throw new Error(`fleet: carry-for minted no seal\n${carryFor.stdout}\n${carryFor.stderr.slice(-600)}`);
        // The carry lands WITH the place's floor pin claim and the KEL records that fold to its head (W14): the file `carry-for` printed.
        const claimFile = join(herm.root, "floor-pin.json");
        writeFileSync(claimFile, JSON.stringify({ floorPin: cf["floorPin"], placeKel: cf["placeKel"] }), "utf8");
        const carry = await A.cli(["nexus", "carry", nym, `carrier=${sig}`, `floor-pin=${claimFile}`, "json=true"]);
        crossing.push(`A nexus carry ${nym.slice(0, 12)}… → ${carry.code}: ${carry.stdout.trim().slice(0, 160)}`);
        if (carry.code !== 0) throw new Error(`fleet: A refused the carrier seal (${carry.code})\n${carry.stderr.slice(-600)}`);
        // `nexus carry` runs as a `nexus-contract` door record against A's standing vessel, which fires the SAME
        // `afterRoll` hook every board write fires.

        // A herm dials no hearth (lar:///ha.ka.ba/lararium/node/carry-bundle): it stands once and says so on its own
        // log, and the legs that need the herm to reach A assert that it does not.
        crossing.push(`herm dial: ${herm.bootLog().includes("a herm dials no hearth") ? "a herm dials no hearth (said)" : "NO herm dial line"}`);

        const minted = await A.cli(["put", `title=${bookSlug}:lar:///`, "create=true", "json=true"]);
        crossing.push(`A makes the wiki ${bookSlug} → ${minted.code}: ${minted.stdout.trim().slice(0, 200)}`);
        if (minted.code !== 0) throw new Error(`fleet: A minted no user book ${bookSlug} (${minted.code})\n${minted.stderr.slice(-600)}`);
        // The book registers at PUBLIC — the tier the carrier leg reads, and the only one it reads.
        const reg = await A.cli(["nexus", "realm-bag", bookSlug, "tier=public", "json=true"]);
        crossing.push(`A nexus realm-bag ${bookSlug} --tier public → ${reg.code}: ${reg.stdout.trim().slice(0, 200)}`);
        if (reg.code !== 0) throw new Error(`fleet: A registered no public book ${bookSlug} (${reg.code})\n${reg.stderr.slice(-600)}`);
      },
    });
    pairRef = pair;
    if (!pair.B) throw new Error(`C never stood: ${pair.joinGate ?? "(no line)"}`);
    const A = pair.A, C = pair.B, admitted = pair.admitted;
    return { herm, A, C, hermShore, admitted, crossing: crossing.join("\n  "), stop: teardown };
  } catch (err) {
    await teardown();
    throw err;
  }
}

/**
 * The gate key a vessel's OWN `/ws` gate stands behind, read off its boot log: the `[lararium] gate key:` line a
 * hearth prints once it composes. A vessel that also stands a herm relay port (`LAR_HERM_RELAY_PORT`) prints a
 * second key under `[herm]   gate key:`, the RELAY's, and prints it first, because every boot rests at the floor
 * before the unlock composes the hearth. The relay's key names no hearth: the reader names the hearth's line and
 * never the first `gate key:` in the log.
 */
export function ownGateKey(bootLog: string): string | null {
  return /^\[lararium\] gate key: ([0-9a-f]{64})$/m.exec(bootLog)?.[1] ?? null;
}

/**
 * A staged hearth's own gate key, once its log names it. The hearth prints the line a beat after it composes, so
 * the read looks until the line stands, inside its own budget, and a hearth that never names a key throws by name:
 * a joiner never boots dialing an empty or a borrowed gate.
 */
export async function awaitOwnGateKey(instance: LarInstance, timeoutMs = 60_000): Promise<string> {
  const deadline = performance.now() + timeoutMs;
  for (;;) {
    const key = ownGateKey(instance.bootLog());
    if (key) return key;
    if (performance.now() > deadline) throw new Error(`the hearth's log named no gate key of its own:\n${instance.bootLog().slice(-800)}`);
    await new Promise((r) => setTimeout(r, 250));
  }
}

// ── THE JOINEE RITE — one door, four suites ─────────────────────────────────────────────────────
/**
 * A founds and signs; B mints under its own root and founds by the payload; B boots dialing A by the PIN its
 * edge carries. One spelling of the rite, here.
 */
export interface JoineeOptions {
  /** Tag prefix for the two roots (`<tag>A-` · `<tag>B-`). */
  readonly tag?: string;
  /** House settings both daemons stand with (a herm shore). */
  readonly settings?: Readonly<Record<string, string>>;
  /** Env both daemons carry. */
  readonly daemonEnv?: Record<string, string>;
  /** Env A alone carries (e.g. `LAR_HERM_RELAY_PORT`). */
  readonly daemonEnvA?: Record<string, string>;
  /**
   * The one document A's fleet-join answer names for B to ask for after its Socket A crossing (`--doc-url`). By default
   * the answer names A's lares wiki document; a board-level witness may name A's deterministic Crossroads document
   * instead. Read when A answers, after `riteA`. This changes only the requested read, never the admission or gate
   * relation.
   */
  readonly joinDocUrl?: string | (() => string | null | Promise<string | null>);
  /** Changes A's copy of the seed before its founding reads it (an older seed, say); B founds by the same copy. */
  readonly seedA?: (root: string) => void;
  /** A's own rite BEYOND the Stable founding act, run while NO daemon stands: an in-process act on A's root alone (a
   *  staged nexus key, `mintStagedNexusKey`). A CLI act that opens the vessel key rides `afterA`, never here (eb185f0db). */
  readonly riteA?: (cli: (args: readonly string[]) => Promise<CliResult>, root: string) => Promise<void>;
  /** The faces A's founding founds beside persona zero (`found hearth=true faces=…`): a face a suite acts as later. */
  readonly facesA?: readonly string[];
  /** A's acts once it stands UNLOCKED and before its offer, through its own door: where a suite grows the seed charter
   *  to a founding quorum (`growStagedQuorum`), names a face, or publishes. */
  readonly afterA?: (A: LarInstance) => Promise<void>;
  /** What A's answer names for B's dial. B dials by the pin its landing wrote (the hearth's sync url and full sovereign
   *  gate pin, off A's signed answer). `"pin+doc"` also names a document for B to ask for (`joinDocUrl`, A's lares wiki
   *  document by default), which B's landing keeps beside the pin; `"pin"` names none. Default `"pin+doc"`. */
  readonly dial?: "pin+doc" | "pin";
  /** Runs once A stands live and before B boots — the place a suite lands a record on A first. */
  readonly beforeB?: (A: LarInstance) => Promise<void>;
  /** Boot B at all? A suite measuring a founding alone passes false. Default true. */
  readonly bootB?: boolean;
  /** Runs once the answer stands on disk and before B lands it (a suite's tamper vector). */
  readonly beforeLand?: (cliB: (args: readonly string[]) => Promise<CliResult>, files: FleetJoinFiles) => Promise<void>;
}

/** Where the fleet-join door's three files rest under B's root. */
export interface FleetJoinFiles { readonly offer: string; readonly request: string; readonly answer: string }
/**
 * A STAGED face's own device edge, COMPLETE (the root's half plus the atom's countersignature): it rests in the face's
 * identity anchors under custody (pin step 6 burned the daemon doc's singular self-edge record), read in this process under
 * the test route, as `joinedFaceCard` reads the card. A live hearth's custody stays its operator's: the read refuses one.
 */
export async function faceDeviceEdge(instance: Pick<LarInstance, "mode" | "root">, handleIndex = 0): Promise<DeviceDelegationTiddler> {
  if (instance.mode !== "staged") throw new Error("faceDeviceEdge: a live hearth's custody opens under its operator's route alone, never the test route");
  const { withLarRoot } = await import("./with-lar-root.js");
  const { seatStagedCustody } = await import("./test-door.js");
  const { loadIdentityAnchors } = await import("../../packages/lararium-node/src/identity-anchors.js");
  return withLarRoot(instance.root, async () => {
    const seat = await seatStagedCustody(instance.root);
    try {
      const anchors = await loadIdentityAnchors(handleIndex);
      if (!anchors?.deviceEdge) throw new Error(`faceDeviceEdge: ${instance.root} anchors no device edge for face ${handleIndex}`);
      return anchors.deviceEdge;
    } finally { await seat.drop(); }
  });
}
/**
 * The device edge B's join carried, COMPLETE: the root's half in the fleet-join answer plus B's own atom countersignature,
 * which B's landing keeps in its face's anchors. A summons that presents the root's half alone refuses for the missing countersignature.
 */
export async function joinedDeviceEdge(pair: Pick<StagedJoinee, "B">): Promise<unknown> {
  if (!pair.B) throw new Error("joinedDeviceEdge: B never stood, so no countersigned edge rests in its anchors");
  return faceDeviceEdge(pair.B);
}
/**
 * The contact card of B's face atom: the card a summons presents, which must name the key B's countersigned edge
 * licenses (the atom), never the place card B's `.vessel-card` rests as. Read in this process under the test route.
 */
export async function joinedFaceCard(pair: Pick<StagedJoinee, "rootB">): Promise<string> {
  const { withLarRoot } = await import("./with-lar-root.js");
  const { seatStagedCustody } = await import("./test-door.js");
  const { loadLeafIdentity } = await import("../../packages/lararium-node/src/leaf-identity.js");
  const { loadIdentityAnchors } = await import("../../packages/lararium-node/src/identity-anchors.js");
  return withLarRoot(pair.rootB, async () => {
    const seat = await seatStagedCustody(pair.rootB);
    try {
      const anchors = await loadIdentityAnchors(0);
      if (!anchors) throw new Error("joinedFaceCard: B holds no anchors for face 0");
      return (await loadLeafIdentity({ handleIndex: 0, personaGroupId: anchors.personaGroupId })).contactCard;
    } finally { await seat.drop(); }
  });
}
export interface StagedJoinee {
  readonly A: LarInstance;
  /** null when B never reached live (its boot line rides in `joinGate`) or `bootB: false`. */
  readonly B: LarInstance | null;
  readonly rootB: string;
  readonly portA: number;
  readonly portB: number;
  /** What B's `fleet join land` said. */
  readonly admitted: CliResult;
  /** The fleet-join door's three files. */
  readonly fleet: FleetJoinFiles;
  /** The line B's daemon died on, when it did. */
  readonly joinGate: string | null;
  /** A's gate key, off its own boot log, and A's lares wiki doc url. */
  readonly gateA: string;
  readonly laresA: string;
  readonly stop: () => Promise<void>;
}

/** A vessel's lares wiki document url, off its registry at `dataDir`; "" when it holds none. */
/** A's lares document off A's own catalog, asked as A's place (the content fence admits the mounted face alone). */
async function laresDocAt(instance: LarInstance): Promise<string> {
  const { invokeLocal } = await import("../../packages/lares-cli/src/local-connector.js");
  const { vesselDid } = await import("../../packages/lares-cli/src/env.js");
  const prior = process.env["LAR_ROOT"];
  process.env["LAR_ROOT"] = instance.root;
  let place: string;
  try { place = await vesselDid(); }
  finally { if (prior === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = prior; }
  const wl = await invokeLocal("list-wikis", {}, place, { dataDir: vesselStorageDir(instance) }) as
    { results?: { summary?: { output?: { wikis?: Array<{ slug: string; automergeUrl: string | null }> } } } };
  return wl.results?.summary?.output?.wikis?.find((w) => w.slug === "lararium")?.automergeUrl ?? "";
}

/** Another device joins the face `A` founded, by the three files, and boots dialing A. The caller stops it. */
export async function joinAnotherDevice(A: LarInstance, tag: string): Promise<LarInstance> {
  const port = await freePort(), root = mkdtempSync(join(stageDir(), `lares-staged-${tag}-`));
  try {
    stageGenesis(root);
    markTestScratch(root);
    cpSync(join(A.root, "genesis"), join(root, "genesis"), { recursive: true });
    const did = async (who: string, run: Promise<CliResult>): Promise<void> => { const { code, stderr } = await run; if (code !== 0) throw new Error(`${tag}: ${who} failed (${code})\n${stderr.slice(-2500)}`); };
    const cli = cliFor({ LAR_ROOT: root, LAR_PORT: String(port), LAR_GENESIS: join(root, "genesis") }), file = (name: string): string => join(root, `fleet-${name}.json`);
    const place = await openStaged({ tag, root, port, found: () => did("found", cli(["found", "skip-build=true"])) });
    try {
      await did("offer", A.cli(["fleet", "join", "offer", `out=${file("offer")}`]));
      await did("request", cli(["fleet", "join", "request", file("offer"), `out=${file("request")}`]));
      await did("answer", A.cli(["fleet", "join", "answer", file("request"), `sync-url=ws://127.0.0.1:${A.port}/ws`, `out=${file("answer")}`]));
      await did("land", cli(["fleet", "join", "land", file("answer")]));
    } finally { await place.stopDaemonOnly(); }
    return await openStaged({ tag, root, port, found: async () => {} });
  } catch (error) { removeStagedRoot(root); throw error; }
}

export async function openStagedJoinee(opts: JoineeOptions = {}): Promise<StagedJoinee> {
  const tag = opts.tag ? `${opts.tag}-` : "";
  const [portA, portB] = await Promise.all([freePort(), freePort()]);
  const rootB = mkdtempSync(join(stageDir(), `lares-staged-${tag}B-`));
  stageGenesis(rootB);
  // B's place founds its custody at birth under the harness route, so no custody gets seeded first.
  markTestScratch(rootB);
  const cliB  = cliFor({ LAR_ROOT: rootB, LAR_PORT: String(portB), LAR_GENESIS: join(rootB, "genesis") });
  let admitted: CliResult | null = null;
  let fleet: FleetJoinFiles | null = null;
  const stood: LarInstance[] = [];
  const stop = async (): Promise<void> => {
    for (const v of stood.reverse()) await v.stop();
    if (existsSync(rootB)) removeStagedRoot(rootB);
  };
  try {
    // THE FLEET-JOIN DOOR RIDES BOTH STANDING VESSELS: no client process opens a vessel key (eb185f0db), so A's offer and
    // answer ride A's door, and the joinee's request and land ride B's (`fleet join` refuses `vessel-absent` otherwise).
    const A = await openStaged({
      tag: `${tag}A`, port: portA, settings: opts.settings ?? {}, daemonEnv: { ...(opts.daemonEnv ?? {}), ...(opts.daemonEnvA ?? {}) },
      found: async (cliA, rootA) => {
        opts.seedA?.(rootA);
        await foundStagedHearth(cliA, rootA, "alpha", opts.facesA ?? []);
        await opts.riteA?.(cliA, rootA);
        // B founds by A's genesis, copied whole: the land reads the hearth true-name off `<root>/genesis`, and A's
        // founding derived it (an internal rite step re-derives it).
        cpSync(join(rootA, "genesis"), join(rootB, "genesis"), { recursive: true });
      },
    });
    stood.push(A);
    if (!(await awaitRendezvous(A))) throw new Error(`A reached live but bound no rendezvous:\n${A.bootLog().slice(-800)}`);
    await opts.afterA?.(A);

    // A's gate key off A's own log, A's lares doc off A's registry.
    const gateA = await awaitOwnGateKey(A);
    const laresA = await laresDocAt(A);
    // B stands as a place first, so its own custody holds the keys it mints for the face; then the three files cross by
    // hand (`offer` on A, `request` on B, `answer` on A) and B lands the answer.
    const files = { offer: join(rootB, "fleet-offer.json"), request: join(rootB, "fleet-request.json"), answer: join(rootB, "fleet-answer.json") };
    const placeB = await openStaged({
      tag: `${tag}B`, root: rootB, port: portB, settings: opts.settings ?? {}, daemonEnv: { ...(opts.daemonEnv ?? {}) },
      found: async () => {
        const place = await cliB(["found", "skip-build=true"]);
        if (place.code !== 0) throw new Error(`B: found (a place) failed (${place.code})\n${place.stderr.slice(-2500)}`);
      },
    });
    let placeStands = true;
    try {
      const offer = await A.cli(["fleet", "join", "offer", `out=${files.offer}`]);
      if (offer.code !== 0) throw new Error(`A: fleet join offer failed (${offer.code})\n${offer.stderr.slice(-2500)}`);
      const request = await cliB(["fleet", "join", "request", files.offer, `out=${files.request}`]);
      if (request.code !== 0) throw new Error(`B: fleet join request failed (${request.code})\n${request.stderr.slice(-2500)}`);
      fleet = files;
      // A answers through its own door, naming the document B asks for, and B lands the answer through its own.
      const requestedDoc = (opts.dial ?? "pin+doc") === "pin+doc"
        ? (typeof opts.joinDocUrl === "function" ? await opts.joinDocUrl() : opts.joinDocUrl ?? laresA)
        : null;
      const answer = await A.cli(["fleet", "join", "answer", files.request, `sync-url=ws://127.0.0.1:${portA}/ws`,
        ...(requestedDoc ? [`doc-url=${requestedDoc}`] : []), `out=${files.answer}`]);
      if (answer.code !== 0) throw new Error(`A: fleet join answer failed (${answer.code})\n${answer.stderr.slice(-2500)}`);
      await opts.beforeLand?.(cliB, files);
      admitted = await cliB(["fleet", "join", "land", files.answer]);
      // The place stands down; B boots again below as the joined vessel, dialing A by the pin its landing wrote.
      await placeB.stopDaemonOnly();
      placeStands = false;
    } finally {
      if (placeStands) await placeB.stopDaemonOnly();
    }
    await opts.beforeB?.(A);

    let B: LarInstance | null = null, joinGate: string | null = null;
    if (opts.bootB !== false) {
      try {
        B = await openStaged({
          tag: `${tag}B`, root: rootB, port: portB, found: async () => { /* founded by A's edge above */ },
          settings: opts.settings ?? {}, daemonEnv: { ...(opts.daemonEnv ?? {}) },
        });
        stood.push(B);
        if (!(await awaitRendezvous(B))) throw new Error(`B reached live but bound no rendezvous:\n${B.bootLog().slice(-800)}`);
      } catch (err) {
        const text = err instanceof Error ? err.message : String(err);
        // A stand that never unlocked carries the daemon's log tail: keep it whole, since one matched line would hide the fault.
        // The first line matching `nexus-join` can be the harmless "gate pin(s) filed" banner that hides the daemon's
        // real refusal: a fatal/ANERGIZED line wins, and an exit keeps its log tail whole.
        joinGate = /never unlocked|exited \d+ before live/.test(text)
          ? text.slice(-6500).trim()
          : (text.split("\n").find((l) => /fatal|ANERGIZED/.test(l)) ?? text.split("\n").find((l) => /nexus-join/.test(l)) ?? text.slice(-300)).trim();
        if (B) { await B.stop(); stood.pop(); }
        B = null;
      }
    }
    return { A, B, rootB, portA, portB, admitted: admitted!, fleet: fleet!, joinGate, gateA, laresA, stop };
  } catch (err) {
    await stop();
    throw err;
  }
}
