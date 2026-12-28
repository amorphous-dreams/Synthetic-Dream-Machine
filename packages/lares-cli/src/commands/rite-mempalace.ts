/**
 * `lares rite mempalace` — the guest MemPalace stands at `~/.mempalace` and takes each Claude session live through upstream's own
 * hook command (lar:///ha.ka.ba/lararium/api/mempalace-integration).
 *
 * DRY by default, in `rite tend`'s shape; `yes=true` writes each entry that differs, and nothing where the library, the place or the
 * settings refuse. `fresh=true` moves `~/.mempalace` aside and stands it again, holding one aside at most (a fresh that fails restores what it found),
 * and `backfill=<days>` mines each recent Claude session file where it lies, one call per file. The rite never runs `mempalace init`, which writes into the checkout it names: it writes the config itself.
 * It reads six things, one entry each (the hooks one entry per event): the library at the
 * pin · the place · the settings · the embedding model files · the Claude hook entries · a report of what the guest holds.
 *
 * Exit: 0 aligned · 3 this run wrote · 1 a dry read finds entries it would write, or an entry refuses
 * (`rite-mempalace-refused`) · 4 a piece stands unreachable (`rite-mempalace-unreachable`) · 2 usage.
 *
 * Meme: lar:///rite.mempalace.stands
 */
import { spawnSync } from "node:child_process";
import { closeSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, readSync, readdirSync, realpathSync, renameSync, rmSync, statSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { atomicWriteFileSync, resolveMempalaceExe } from "@lararium/node";
import { repoRoot } from "@lararium/mesh/node";
import { EXIT, Ledger, read, tend, type Item, type Entry } from "../reality-tunnel/engine.js";
import { hostLocker, radiusLock } from "../reality-tunnel/lock.js";
import { homeItems } from "../reality-tunnel/catalog.js";
import { homeLedgerDir, hostHouseRoot } from "../reality-tunnel/places.js";
import { quiescePalace } from "./mempalace.js";
import { mempalaceScripts } from "../mempalace-scripts.js";
import { installMempalaceIntegration } from "../integration-check.js";
import { linkMempalaceBins } from "../link-bin.js";
import { hookPauseState, pauseHooks, resumeHooks } from "../hook-pause.js";
import { emit } from "../render.js";
import type { ParsedArgs } from "../parse-args.js";

export type GuestState = "aligned" | "would-write" | "wrote" | "refused" | "unreachable" | "absent";

export interface GuestEntry {
  readonly id: string;
  readonly state: GuestState;
  readonly detail: string;
  readonly cure?: string;
}

/** What a run stands on. A suite names every one of them, so no run of a test reaches the real home. */
export interface MempalacePorts {
  /** The home the guest stands under. */
  readonly home: string;
  readonly env: NodeJS.ProcessEnv;
  /** The checkout, whose `mempalace/` submodule names the pin. */
  readonly repo: string;
  /** The mempalace console script. */
  readonly exe: string;
  /** The guest's Claude hook entries and the ledger a tend records them in. */
  readonly hooks: () => { items: Item[]; ledger: Ledger };
  /** Fetch the MiniLM files under this home; absent asks the library's own interpreter. */
  readonly fetchModel?: () => { ok: boolean; detail: string };
  /** Hold the hooks and drain whatever holds the guest; the answer gives the hold back, or names why the guest still stands held. */
  readonly quiet?: () => Promise<{ release: () => void } | { held: string }>;
  /** The clock the backfill's cutoff and the aside's name read. */
  readonly now?: () => Date;
  /** Install the pinned library from the checkout's submodule; the answer names the console script that stands afterwards. Absent, a
   *  missing library reads unreachable and the run writes nothing (a suite installs nothing). */
  readonly install?: () => { ok: boolean; detail: string; exe?: string };
}

/** The variables that aim upstream at another config or palace; the hook core holds the same list. */
export const PALACE_ENV = ["MEMPALACE_CONFIG_DIR", "MEMPALACE_PALACE_PATH", "MEMPALACE_PALACE", "MEMPAL_PALACE_PATH"] as const;

/** The variables that aim embedding, mining or storage away from this machine's guest; the hook core holds the same list. */
export const AIM_ENV = [
  "MEMPALACE_EMBEDDING_API_URL", "MEMPALACE_EMBEDDING_API_MODEL", "MEMPALACE_EMBEDDING_MODEL", "MEMPAL_DIR",
  "MEMPALACE_BACKEND", "MEMPALACE_BACKEND_EXPLICIT", "MEMPALACE_QDRANT_URL", "MEMPALACE_MILVUS_URI",
  "MEMPALACE_PGVECTOR_DSN", "MEMPALACE_PGVECTOR_DSN_FILE", "MEMPALACE_DAEMON_STATE_ROOT",
] as const;

export const GUEST_HOOK_PREFIX = "claude.mempalace-";

export const livePorts = (): MempalacePorts => ({
  home: homedir(),
  env: process.env,
  repo: repoRoot,
  exe: resolveMempalaceExe(),
  hooks: () => ({
    // The guest lives in this home alone: a Windows profile's harness would run these scripts where no palace stands.
    items: homeItems({ repo: repoRoot, homes: { native: homedir(), windows: null }, claudeCli: false }).filter((i) => i.id.startsWith(GUEST_HOOK_PREFIX) && i.id.endsWith("-hook")),
    ledger: new Ledger(homeLedgerDir()),
  }),
  install: liveInstall,
});

/** `lares mempalace install`'s own steps (submodule, pip, the console links), answered as one verdict. */
function liveInstall(): { ok: boolean; detail: string; exe?: string } {
  const steps = installMempalaceIntegration();
  const failed = steps.filter((s) => !s.ok);
  if (failed.length > 0) return { ok: false, detail: `${failed[0]!.step}: ${failed[0]!.detail}`.slice(0, 200) };
  const links = linkMempalaceBins().filter((b) => !b.ok);
  if (links.length > 0) return { ok: false, detail: links[0]!.detail.slice(0, 200) };
  return { ok: true, detail: "", exe: resolveMempalaceExe() };
}

export const guestDir = (home: string): string => join(home, ".mempalace");
export const guestConfigPath = (home: string): string => join(guestDir(home), "config.json");
export const modelDir = (home: string): string => join(home, ".cache", "chroma", "onnx_models", "all-MiniLM-L6-v2", "onnx");

const BOOT_SEED = "bags/lararium/ha.ka.ba/lares/api/noosphere-boot.mem";
const CANON_TOPICS = ["turn frame", "personas", "l-prime", "ooda-ha", "lar uri", "oracle", "stance", "mu tools", "drift-ward", "aperture"] as const;

/** Persona names follow the boot seed's personas slot, with its three routing names omitted. */
export function guestPersonaNames(seed: string): string[] {
  const slot = /ahu slot=`#\/personas`\s*>([\s\S]*?)(?=<<~ ahu slot=|$)/.exec(seed)?.[1] ?? "";
  return [...new Set([...slot.matchAll(/persona name=`([^`]+)`/g)].map((m) => m[1]!).filter((name) => !["Default", "Named", "Mask"].includes(name)))];
}

const seedPath = (repo: string): string => join(repo, BOOT_SEED);
const namesPath = (home: string): string => join(guestDir(home), "known_entities.json");
const stagedSeedPath = (root: string): string => join(root, "cache", "guest-wings", "lararium-canon", "noosphere-boot.md");

function readNames(path: string): { value: Record<string, unknown> | null } | { broken: string } {
  if (!existsSync(path)) return { value: null };
  try {
    const value = JSON.parse(readFileSync(path, "utf8")) as unknown;
    return value !== null && typeof value === "object" && !Array.isArray(value)
      ? { value: value as Record<string, unknown> } : { broken: "holds JSON that is not an object" };
  } catch { return { broken: "holds bytes that do not read as JSON" }; }
}

function mergeNames(current: Record<string, unknown> | null, personas: readonly string[]): Record<string, unknown> {
  const next = { ...(current ?? {}) };
  const oldPersonas = Array.isArray(next["agent_personas"]) ? next["agent_personas"] as unknown[] : [];
  next["agent_personas"] = [...new Set([...oldPersonas, ...personas])];
  const wings = next["topics_by_wing"] !== null && typeof next["topics_by_wing"] === "object" && !Array.isArray(next["topics_by_wing"])
    ? { ...(next["topics_by_wing"] as Record<string, unknown>) } : {};
  const oldTopics = Array.isArray(wings["lararium_canon"]) ? wings["lararium_canon"] as unknown[] : [];
  wings["lararium_canon"] = [...new Set([...oldTopics, ...CANON_TOPICS])];
  next["topics_by_wing"] = wings;
  return next;
}

function readNamesEntry(p: MempalacePorts): GuestEntry {
  const source = seedPath(p.repo), parsed = readNames(namesPath(p.home));
  if ("broken" in parsed) return { id: "names", state: "refused", detail: `${namesPath(p.home)} ${parsed.broken}; the rite changes none of its bytes`, cure: `mend ${namesPath(p.home)} by hand` };
  const held = parsed.value;
  const wings = held?.["topics_by_wing"];
  if ((held !== null && held !== undefined && "agent_personas" in held && !Array.isArray(held["agent_personas"]))
    || (wings !== undefined && (wings === null || typeof wings !== "object" || Array.isArray(wings)))
    || (wings !== undefined && typeof wings === "object" && wings !== null && "lararium_canon" in wings && !Array.isArray((wings as Record<string, unknown>)["lararium_canon"]))) {
    return { id: "names", state: "refused", detail: `${namesPath(p.home)} holds a non-list value where canon lists would merge; the rite preserves it`, cure: `mend the canon list values in ${namesPath(p.home)} by hand` };
  }
  try {
    const want = mergeNames(parsed.value, guestPersonaNames(readFileSync(source, "utf8")));
    if (parsed.value !== null && JSON.stringify(want) === JSON.stringify(parsed.value)) return { id: "names", state: "aligned", detail: `${namesPath(p.home)} holds the seed's Persona names and canon topics` };
    return { id: "names", state: "would-write", detail: `${namesPath(p.home)} lacks seed Persona names or canon topics` };
  } catch { return { id: "names", state: "unreachable", detail: `the boot seed stands unread at ${source}`, cure: "restore the checkout's boot seed" }; }
}

function readSeedEntry(p: MempalacePorts): GuestEntry {
  let root: string;
  try { root = hostHouseRoot(p.env); } catch { return { id: "seed", state: "unreachable", detail: "no house root answers for the staged boot seed", cure: "set LAR_ROOT or name LARES_HOUSE in ~/.lares/lares-surface.env" }; }
  const source = seedPath(p.repo), target = stagedSeedPath(root);
  try {
    const bytes = readFileSync(source);
    if (existsSync(target) && readFileSync(target).equals(bytes)) return { id: "seed", state: "aligned", detail: `${target} matches the checkout boot seed` };
    return { id: "seed", state: "would-write", detail: `${target} differs from the checkout boot seed` };
  } catch { return { id: "seed", state: "unreachable", detail: `the boot seed stands unread at ${source}`, cure: "restore the checkout's boot seed" }; }
}

const CURE_RITE = "lares rite mempalace yes=true";
const CURE_INSTALL = "lares mempalace install";

/** The version the checkout's submodule pins, or null where it stands unread. */
export function pinnedVersion(repo: string): string | null {
  try { return /__version__\s*=\s*"([^"]+)"/.exec(readFileSync(join(repo, "mempalace", "mempalace", "version.py"), "utf8"))?.[1] ?? null; }
  catch { return null; }
}

function readLibrary(p: MempalacePorts): GuestEntry {
  const pin = pinnedVersion(p.repo);
  if (pin === null) return { id: "library", state: "unreachable", detail: "the checkout's mempalace submodule stands unread, so no pin names a version", cure: "git submodule update --init mempalace" };
  // clockless: H — a `--version` answer comes from the library's own start; nothing else waits on it.
  const r = spawnSync(p.exe, ["--version"], { encoding: "utf8", env: p.env as NodeJS.ProcessEnv });
  const got = r.status === 0 ? /\d+\.\d+\.\d+[\w.+-]*/.exec(`${r.stdout}${r.stderr}`)?.[0] ?? null : null;
  if (got === null) return { id: "library", state: "unreachable", detail: `no mempalace answers at ${p.exe}`, cure: CURE_INSTALL };
  if (got !== pin) return { id: "library", state: "unreachable", detail: `mempalace ${got} answers at ${p.exe}; the checkout pins ${pin}`, cure: CURE_INSTALL };
  const scripts = mempalaceScripts(p.repo);
  if (scripts === null || scripts.length === 0) return { id: "library", state: "unreachable", detail: "the pin's console scripts stand unread", cure: "git submodule update --init mempalace" };
  const candidate = p.exe.includes("/") || p.exe.includes("\\") ? p.exe : (p.env["PATH"] ?? "").split(process.platform === "win32" ? ";" : ":").map((d) => join(d, p.exe)).find(existsSync) ?? p.exe;
  let bin: string;
  try { bin = dirname(realpathSync(candidate)); } catch { bin = dirname(candidate); }
  const missing = scripts.filter((name) => !existsSync(join(bin, process.platform === "win32" ? `${name}.exe` : name)));
  if (missing.length > 0) return { id: "library", state: "unreachable", detail: `missing console scripts beside ${p.exe}: ${missing.join(", ")}`, cure: CURE_INSTALL };
  return { id: "library", state: "aligned", detail: `mempalace ${got} at ${p.exe}` };
}

const expand = (home: string, word: string): string => resolve(word === "~" ? home : word.startsWith("~/") ? join(home, word.slice(2)) : word);

/** The config's bytes as an object, `null` where none stands, or the reason they read as no object. */
export function readConfig(home: string): { config: Record<string, unknown> | null } | { broken: string } {
  const path = guestConfigPath(home);
  if (!existsSync(path)) return { config: null };
  try {
    const v = JSON.parse(readFileSync(path, "utf8")) as unknown;
    if (v === null || typeof v !== "object" || Array.isArray(v)) return { broken: "holds JSON that is not an object" };
    return { config: v as Record<string, unknown> };
  } catch { return { broken: "holds bytes that do not read as JSON" }; }
}

function readPlace(p: MempalacePorts): GuestEntry {
  const dir = guestDir(p.home), palace = join(dir, "palace");
  const away: string[] = [];
  for (const name of PALACE_ENV) {
    const word = p.env[name]?.trim();
    if (!word) continue;
    const want = name === "MEMPALACE_CONFIG_DIR" ? dir : palace;
    if (expand(p.home, word) !== want) away.push(`${name}=${word}`);
  }
  if (away.length > 0) return { id: "place", state: "refused", detail: `${away.join(", ")} aims the library away from ${dir}`, cure: `unset ${away.map((a) => a.split("=")[0]).join(" ")}` };
  const cfg = readConfig(p.home);
  const named = "config" in cfg ? cfg.config?.["palace_path"] : undefined;
  if (typeof named === "string" && expand(p.home, named) !== palace) return { id: "place", state: "refused", detail: `${guestConfigPath(p.home)} names palace_path ${named}, away from ${palace}`, cure: `take palace_path out of ${guestConfigPath(p.home)}` };
  const xdg = join(p.home, ".config", "mempalace", "config.json");
  return { id: "place", state: "aligned", detail: existsSync(xdg) ? `${dir}; the upstream config at ${xdg} stands aside once ${guestConfigPath(p.home)} stands` : dir };
}

/** The keys this rite holds, set over whatever else the operator's config carries. */
export function wantedConfig(current: Record<string, unknown> | null): Record<string, unknown> {
  const next: Record<string, unknown> = { ...(current ?? {}) };
  const hooks = next["hooks"] !== null && typeof next["hooks"] === "object" ? next["hooks"] as Record<string, unknown> : {};
  next["hooks"] = { ...hooks, auto_save: true, silent_save: true };
  next["embedding_model"] = "minilm";
  delete next["embedding_api_url"];
  return next;
}

const truthy = (word: string): boolean => ["1", "true", "yes", "on"].includes(word.trim().toLowerCase());

/** The variables that override the config this rite writes. */
function envOverrides(p: MempalacePorts): string[] {
  const over: string[] = [];
  const save = p.env["MEMPALACE_HOOKS_AUTO_SAVE"]?.trim();
  if (save && !truthy(save)) over.push("MEMPALACE_HOOKS_AUTO_SAVE");
  const model = p.env["MEMPALACE_EMBEDDING_MODEL"]?.trim();
  if (model && model.toLowerCase() !== "minilm") over.push("MEMPALACE_EMBEDDING_MODEL");
  if (p.env["MEMPALACE_EMBEDDING_API_URL"]?.trim()) over.push("MEMPALACE_EMBEDDING_API_URL");
  return over;
}

function readSettings(p: MempalacePorts): GuestEntry {
  const path = guestConfigPath(p.home);
  const over = envOverrides(p);
  if (over.length > 0) return { id: "settings", state: "refused", detail: `${over.join(", ")} in the environment overrides the config`, cure: `unset ${over.join(" ")}` };
  const cfg = readConfig(p.home);
  if ("broken" in cfg) return { id: "settings", state: "refused", detail: `${path} ${cfg.broken}; the rite changes none of its bytes`, cure: `mend ${path} by hand` };
  if (cfg.config === null) return { id: "settings", state: "would-write", detail: `${path} stands absent` };
  const want = wantedConfig(cfg.config);
  if (JSON.stringify(want) === JSON.stringify(cfg.config)) return { id: "settings", state: "aligned", detail: "auto_save and silent_save true, minilm, no embedding API address" };
  return { id: "settings", state: "would-write", detail: `${path} differs on auto_save, silent_save, embedding_model or embedding_api_url` };
}

function readModel(p: MempalacePorts): GuestEntry {
  const dir = modelDir(p.home);
  const full = ["model.onnx", "tokenizer.json"].every((f) => { try { return statSync(join(dir, f)).size > 0; } catch { return false; } });
  return full ? { id: "model", state: "aligned", detail: `MiniLM files at ${dir}` }
    : { id: "model", state: "would-write", detail: `MiniLM files stand absent at ${dir}; the first fetch takes about 167 MB` };
}

const hookState = (s: Entry["state"]): GuestState => s === "drift" ? "would-write" : s === "foreign" ? "refused" : s;

function readHooks(p: MempalacePorts): GuestEntry[] {
  const { items, ledger } = p.hooks();
  if (items.length === 0) return [{ id: "hooks", state: "refused", detail: "the reality-tunnel catalog declares no guest hook entry, so no Claude session reaches the guest", cure: "land the catalog's claude.mempalace-* entries" }];
  return read(items, ledger).map((e) => {
    const state = hookState(e.state);
    return { id: e.id, state, detail: e.detail, ...(state === "refused" ? { cure: `read the bytes at ${e.path}; the house changes none it does not own` } : {}) };
  });
}

/** What the guest holds, read off its files alone: no library command runs against the store. */
function readReport(p: MempalacePorts): GuestEntry {
  const at = (f: string): { size: number; when: string } | null => { try { const s = statSync(f); return { size: s.size, when: s.mtime.toISOString() }; } catch { return null; } };
  const store = at(join(guestDir(p.home), "palace", "chroma.sqlite3"));
  const log = at(join(guestDir(p.home), "hook_state", "hook.log"));
  const held = store === null ? "no drawers filed yet" : `palace store ${store.size} bytes, last changed ${store.when}`;
  return { id: "report", state: "aligned", detail: `${held}; ${log === null ? "no hook has logged" : `hook log last written ${log.when}`}` };
}

/** The six readings, in order. */
export function readGuest(p: MempalacePorts): GuestEntry[] {
  return [readLibrary(p), readPlace(p), readSettings(p), readNamesEntry(p), readSeedEntry(p), readModel(p), ...readHooks(p), readReport(p)];
}

/** The interpreter a console script's first line names, or null where the line names no python. */
function interpreterOf(exe: string): string[] | null {
  let first: string;
  try { first = readFileSync(exe, "utf8").split("\n", 1)[0] ?? ""; } catch { return null; }
  if (!first.startsWith("#!")) return null;
  const words = first.slice(2).trim().split(/\s+/);
  return words.some((w) => /(^|\/)python[\w.]*$/.test(w)) ? words : null;
}

/** The environment a library call takes: this home, and nothing that aims it elsewhere. */
function guestEnv(p: MempalacePorts): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...p.env, HOME: p.home, PYTHONSAFEPATH: "1" };
  for (const name of [...PALACE_ENV, ...AIM_ENV]) delete env[name];
  return env;
}

/** The library's own embedder, run once, so the files its first use fetches stand before a hook ever needs them. */
export function fetchModel(p: MempalacePorts): { ok: boolean; detail: string } {
  const words = interpreterOf(p.exe);
  if (words === null) return { ok: false, detail: `${p.exe} names no python interpreter, so the rite cannot fetch the model` };
  const env = guestEnv(p);
  const cwd = mkdtempSync(join(tmpdir(), "lar-model-"));
  try {
    // clockless: H — one download of about 167 MB, at the network's own pace.
    const r = spawnSync(words[0]!, [...words.slice(1), "-c", 'from mempalace.embedding import get_embedding_function as ef; ef(model="minilm")(["warm"])'], { env, cwd, encoding: "utf8" });
    return r.status === 0 ? { ok: true, detail: "" } : { ok: false, detail: String(r.stderr || r.error?.message || `exit ${r.status}`).trim().split("\n").at(-1)!.slice(0, 200) };
  } finally { rmSync(cwd, { recursive: true, force: true }); }
}

/** Set the held keys over the config's own, through a temp beside it; a config already holding them keeps its bytes. */
function writeSettings(home: string): void {
  const cfg = readConfig(home);
  if ("broken" in cfg) return;
  mkdirSync(guestDir(home), { recursive: true, mode: 0o700 });
  atomicWriteFileSync(guestConfigPath(home), JSON.stringify(wantedConfig(cfg.config), null, 2) + "\n");
}

function writeNames(p: MempalacePorts): void {
  const source = readFileSync(seedPath(p.repo), "utf8"), path = namesPath(p.home), current = readNames(path);
  if ("broken" in current) return;
  mkdirSync(guestDir(p.home), { recursive: true, mode: 0o700 });
  atomicWriteFileSync(path, JSON.stringify(mergeNames(current.value, guestPersonaNames(source)), null, 2) + "\n");
}

function writeSeed(p: MempalacePorts): void {
  const root = hostHouseRoot(p.env), target = stagedSeedPath(root);
  mkdirSync(dirname(target), { recursive: true });
  const bytes = readFileSync(seedPath(p.repo));
  if (!existsSync(target) || !readFileSync(target).equals(bytes)) atomicWriteFileSync(target, bytes);
}

/**
 * Write every entry that reads `would-write`, then read the guest again. A refusal or an unreachable piece among the library,
 * the place and the settings holds every write, since each of those decides where the rest would land.
 */
export async function writeGuest(p: MempalacePorts): Promise<{ entries: GuestEntry[]; wrote: number }> {
  let before = readGuest(p);
  // A library that stands absent or off the pin installs first, from the checkout's own submodule; every later entry reads after it.
  let installed = false;
  if (p.install !== undefined && before.some((e) => e.id === "library" && e.state === "unreachable" && e.cure === CURE_INSTALL)) {
    const r = p.install();
    if (r.ok) { p = { ...p, exe: r.exe ?? p.exe }; before = readGuest(p); installed = before.some((e) => e.id === "library" && e.state === "aligned"); }
    else before = before.map((e) => e.id === "library" ? { ...e, detail: `${e.detail}; the install failed: ${r.detail}` } : e);
  }
  // An unread seed or an unnamed house root stops only the names and the staged seed: the library, settings, model and hooks still stand.
  const gate = before.filter((e) => ["library", "place", "settings"].includes(e.id) && (e.state === "refused" || e.state === "unreachable"));
  if (gate.length > 0) return { entries: before, wrote: 0 };
  const would = new Set(before.filter((e) => e.state === "would-write").map((e) => e.id));
  if (installed) would.add("library");
  const failed = new Map<string, string>();
  if (would.has("settings")) writeSettings(p.home);
  if (would.has("names")) writeNames(p);
  if (would.has("seed")) {
    try { writeSeed(p); } catch (err) { failed.set("seed", err instanceof Error ? err.message : String(err)); }
  }
  if (would.has("model")) { const r = (p.fetchModel ?? (() => fetchModel(p)))(); if (!r.ok) failed.set("model", r.detail); }
  const { items, ledger } = p.hooks();
  if (items.length > 0 && before.some((e) => e.id.startsWith(GUEST_HOOK_PREFIX) && e.state === "would-write")) {
    const res = await tend(items, ledger, { lock: hostLocker, radiusLock });
    for (const f of res.failed) failed.set(f.id, f.detail);
  }
  let wrote = 0;
  const entries = readGuest(p).map((e): GuestEntry => {
    const why = failed.get(e.id);
    if (why !== undefined) return { id: e.id, state: "unreachable", detail: why, cure: `${why}; mend it, then run: ${CURE_RITE}` };
    if (would.has(e.id) && e.state === "aligned") { wrote++; return { ...e, state: "wrote" }; }
    return e;
  });
  return { entries, wrote };
}

/** The live hold: the hook lever first, so nothing mints a holder, then every holder of the guest drained. A lever another hand
 *  already raised stays raised. */
export async function liveQuiet(home: string): Promise<{ release: () => void } | { held: string }> {
  // The host's house root: LAR_ROOT, else the shim's LARES_HOUSE, as the hook wrappers read it.
  const root = hostHouseRoot();
  const was = hookPauseState(root).paused;
  if (!was) pauseHooks("rite-mempalace", root);
  const release = (): void => { if (!was) resumeHooks(root); };
  const r = await quiescePalace({ palaceScope: guestDir(home), manageHooks: false });
  if (r.quiet) return { release };
  release();
  return { held: `pid ${r.holdersLeft.map((h) => h.pid).join(", ")} still holds the guest` };
}

/** An aside the rite named: `.mempalace.aside-<ISO stamp>`. A tree a hand renamed carries another shape and stays. */
const ASIDE = /^\.mempalace\.aside-\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-\d{3}Z$/;

/** Remove every aside but `keep` (else the newest by stamp), and answer what left and what stayed stuck. */
function pruneAsides(home: string, keep: string | null): { removed: number; stuck: string[] } {
  const asides = readdirSync(home).filter((n) => ASIDE.test(n)).sort();
  const kept = keep ?? asides.at(-1);
  let removed = 0;
  const stuck: string[] = [];
  for (const name of asides) {
    if (name === kept) continue;
    try { rmSync(join(home, name), { recursive: true, force: true }); removed++; }
    catch { stuck.push(join(home, name)); }
  }
  return { removed, stuck };
}

/** A refusal or an unreachable piece leaves the new guest unstood. A catalog that declares no guest hook (`hooks`) names a
 *  missing declaration and fails no write, so it leaves the guest standing. */
const unstood = (e: GuestEntry): boolean => e.id !== "hooks" && (e.state === "refused" || e.state === "unreachable");

/**
 * `fresh=true`: move `~/.mempalace` aside and stand it again. Once the new guest stands, one aside stays: the newest, and
 * every older one leaves. A fresh that fails removes what it stood and returns the set-aside guest, asides untouched.
 */
export async function freshGuest(p: MempalacePorts): Promise<{ entries: GuestEntry[]; wrote: number }> {
  const before = readGuest(p);
  const gate = before.filter((e) => ["library", "place"].includes(e.id) && (e.state === "refused" || e.state === "unreachable"));
  if (gate.length > 0 || envOverrides(p).length > 0) return { entries: before, wrote: 0 };
  const hold = await (p.quiet ?? (() => liveQuiet(p.home)))();
  if ("held" in hold) return { entries: [...before, { id: "fresh", state: "unreachable", detail: hold.held, cure: "lares mempalace status" }], wrote: 0 };
  try {
    const dir = guestDir(p.home);
    let to: string | null = null;
    if (existsSync(dir)) {
      to = `${dir}.aside-${(p.now ?? (() => new Date()))().toISOString().replace(/[:.]/g, "-")}`;
      renameSync(dir, to);
    }
    const restore = (): void => {
      rmSync(dir, { recursive: true, force: true });
      if (to !== null) renameSync(to, dir);
    };
    let done: { entries: GuestEntry[]; wrote: number };
    try { done = await writeGuest(p); }
    catch (err) { restore(); throw err; }
    if (done.entries.some(unstood)) {
      restore();
      // The guest's own writes left with its tree; the model files and the hook entries already written stay.
      const entries = done.entries.map((e): GuestEntry => e.id === "settings" && e.state === "wrote" ? { ...e, state: "would-write" } : e);
      const detail = to === null ? "the new guest did not stand, so the rite removed it" : `the new guest did not stand, so the old guest rests at ${dir} again and every aside stays`;
      return { entries: [{ id: "fresh", state: "absent", detail }, ...entries], wrote: entries.filter((e) => e.state === "wrote").length };
    }
    const { removed, stuck } = pruneAsides(p.home, to === null ? null : basename(to));
    const said = [
      to === null ? null : `the old guest rests at ${to}, the one aside the rite holds`,
      removed > 0 ? `removed ${removed} older aside(s)` : null,
      stuck.length > 0 ? `could not remove ${stuck.join(", ")}` : null,
    ].filter((w) => w !== null);
    if (said.length === 0) return done;
    return { entries: [{ id: "fresh", state: "wrote", detail: said.join("; ") }, ...done.entries], wrote: done.wrote + 1 };
  } finally { hold.release(); }
}

/** The last entry time a session file records for itself, read from its tail; null where no line carries one. */
export function lastEntryTime(path: string): number | null {
  const fd = openSync(path, "r");
  try {
    const size = statSync(path).size;
    for (let want = 64 * 1024; ; want *= 4) {
      const n = Math.min(want, size);
      const buf = Buffer.alloc(n);
      readSync(fd, buf, 0, n, size - n);
      // The first line of a partial read starts mid-entry, so it answers nothing.
      const lines = buf.toString("utf8").split("\n").slice(n < size ? 1 : 0);
      for (let i = lines.length - 1; i >= 0; i--) {
        try {
          const t = Date.parse((JSON.parse(lines[i]!) as { timestamp?: string }).timestamp ?? "");
          if (!Number.isNaN(t)) return t;
        } catch { /* a blank or torn line carries no time */ }
      }
      if (n >= size) return null;
    }
  } finally { closeSync(fd); }
}

/** Each session file, by its real path, whose own last entry falls inside `days`. Subagent files rest a level deeper and stay out. */
export function recentSessions(home: string, env: NodeJS.ProcessEnv, days: number, now: Date): { files: string[]; undated: number } {
  const root = join(env["CLAUDE_CONFIG_DIR"]?.trim() || join(home, ".claude"), "projects");
  const names = (dir: string): string[] => { try { return readdirSync(dir).sort(); } catch { return []; } };
  const files = new Set<string>();
  let undated = 0;
  for (const project of names(root)) {
    for (const name of names(join(root, project))) {
      if (!name.endsWith(".jsonl")) continue;
      let real: string;
      try { real = realpathSync(join(root, project, name)); if (!statSync(real).isFile()) continue; } catch { continue; }
      const last = lastEntryTime(real);
      if (last === null) undated++;
      else if (now.getTime() - last <= days * 86_400_000) files.add(real);
    }
  }
  return { files: [...files], undated };
}

/** The wing upstream's own hook would file each session under, asked of the library's interpreter; a file it cannot answer
 *  for mines under the library's default. */
function wingsOf(p: MempalacePorts, files: readonly string[]): string[] {
  const words = interpreterOf(p.exe);
  if (words === null || files.length === 0) return [];
  const code = "import json,sys\nfrom mempalace.hooks_cli import _project_wing\nprint(json.dumps([_project_wing(f) for f in json.load(sys.stdin)]))";
  const r = spawnSync(words[0]!, [...words.slice(1), "-c", code], { env: guestEnv(p), input: JSON.stringify(files), encoding: "utf8", cwd: tmpdir() });
  try { const v = JSON.parse(r.stdout) as unknown; return Array.isArray(v) ? v.map(String) : []; } catch { return []; }
}

/** `backfill=<days>`: mine each recent session file where it lies, one call per file. Dry names the count and mines nothing. */
export function backfill(p: MempalacePorts, days: number, yes: boolean): GuestEntry {
  const { files, undated } = recentSessions(p.home, p.env, days, (p.now ?? (() => new Date()))());
  const tail = undated > 0 ? `; ${undated} file(s) carry no entry time and stay out` : "";
  if (!yes) return { id: "backfill", state: files.length > 0 ? "would-write" : "aligned", detail: `${files.length} session file(s) from the last ${days} day(s) would mine${tail}` };
  const wings = wingsOf(p, files);
  let drawers = 0;
  const failed: string[] = [];
  files.forEach((file, i) => {
    const wing = wings[i] ? ["--wing", wings[i]!] : [];
    // clockless: H — one mine at the library's own pace; the palace lock takes them in turn.
    const r = spawnSync(p.exe, ["mine", file, "--mode", "convos", ...wing], { env: guestEnv(p), encoding: "utf8", cwd: tmpdir(), maxBuffer: 64 * 1024 * 1024 });
    if (r.status !== 0) failed.push(file);
    else drawers += Number(/Drawers filed: (\d+)/.exec(r.stdout)?.[1] ?? 0);
  });
  if (failed.length > 0) return { id: "backfill", state: "unreachable", detail: `${failed.length} of ${files.length} session file(s) did not mine, first ${failed[0]}${tail}`, cure: `run: lares rite mempalace backfill=${days} yes=true again; a filed session skips` };
  return { id: "backfill", state: drawers > 0 ? "wrote" : "aligned", detail: `${files.length} session file(s) mined, ${drawers} drawer(s) filed${tail}` };
}

export interface GuestReport { readonly entries: GuestEntry[]; readonly wrote: number; readonly code: number; readonly refusal?: { code: string; message: string } }

export function judge(entries: GuestEntry[], wrote: number): GuestReport {
  const unreachable = entries.filter((r) => r.state === "unreachable"), refused = entries.filter((r) => r.state === "refused");
  const named = (list: GuestEntry[]): string => `${list.map((r) => r.id).join(", ")}; cure: ${list[0]!.cure ?? CURE_RITE}`;
  if (unreachable.length > 0) return { entries, wrote, code: EXIT.unreachable, refusal: { code: "rite-mempalace-unreachable", message: `${unreachable.length} entry(s) stand unreachable: ${named(unreachable)}` } };
  if (refused.length > 0) return { entries, wrote, code: EXIT.drift, refusal: { code: "rite-mempalace-refused", message: `${refused.length} entry(s) refuse: ${named(refused)}` } };
  if (wrote > 0) return { entries, wrote, code: EXIT.foreign };
  if (entries.some((r) => r.state === "would-write")) return { entries, wrote, code: EXIT.drift };
  return { entries, wrote, code: EXIT.aligned };
}

/** The one line another rite prints where this one reads pending; null where it holds, refuses or cannot be read. Writes nothing. */
export function guestPendingLine(portsOf: () => MempalacePorts = livePorts): string | null {
  try {
    const entries = readGuest(portsOf());
    if (entries.some((e) => e.state === "refused" || e.state === "unreachable")) return null;
    const n = entries.filter((e) => e.state === "would-write").length;
    return n === 0 ? null : `lares rite mempalace reads pending: ${n} entry(s) would write; read them: lares rite mempalace`;
  } catch { return null; }
}

export function guestLines(entries: readonly GuestEntry[]): string[] {
  const out: string[] = [];
  for (const r of entries) {
    out.push(`${r.state.replace("-", " ").padEnd(11)} ${r.id} · ${r.detail}`);
    if (r.cure !== undefined) out.push(`            cure: ${r.cure}`);
  }
  return out;
}

/** `lares rite mempalace [yes=true] [fresh=true] [backfill=<days>] [json=true]` */
export async function riteMempalace(args: ParsedArgs, portsOf: () => MempalacePorts = livePorts): Promise<number> {
  const yes = args.flags["yes"] === true, fresh = args.flags["fresh"] === true;
  const word = args.options["backfill"]?.trim();
  if (word !== undefined && !/^[1-9][0-9]*$/.test(word)) {
    const message = `backfill=${word} names no count of days; cure: lares rite mempalace backfill=7`;
    emit(args, { ok: false, error: { code: "usage", message }, human: () => console.error(`lares rite mempalace: ${message}`) });
    return EXIT.usage;
  }
  const ports = portsOf();
  let done: { entries: GuestEntry[]; wrote: number };
  if (yes) done = fresh ? await freshGuest(ports) : await writeGuest(ports);
  else {
    const entries = readGuest(ports);
    if (fresh) entries.unshift({ id: "fresh", state: "would-write", detail: `${guestDir(ports.home)} would move aside and stand again; once it stands, only the newest aside stays` });
    done = { entries, wrote: 0 };
  }
  // A backfill mines into a guest that stands, the same reading a fresh takes.
  if (word !== undefined && !done.entries.some(unstood)) {
    const mined = backfill(ports, Number(word), yes);
    done = { entries: [...done.entries, mined], wrote: done.wrote + (mined.state === "wrote" ? 1 : 0) };
  }
  const report = judge(done.entries, done.wrote);
  emit(args, {
    ok: report.code === EXIT.aligned || report.code === EXIT.foreign,
    data: { rite: "mempalace", mode: yes ? "write" : "dry", wrote: report.wrote, entries: report.entries, exit: report.code },
    ...(report.refusal === undefined ? {} : { error: report.refusal }),
    human: () => {
      for (const l of guestLines(report.entries)) console.log(l);
      const would = report.entries.filter((r) => r.state === "would-write").length;
      if (report.wrote > 0) console.log(`rite mempalace: wrote ${report.wrote} entry(s)`);
      else if (!yes && would > 0) console.log(`rite mempalace: dry; ${would} entry(s) would write; run: ${CURE_RITE}`);
      else if (report.refusal === undefined) console.log("rite mempalace: every entry holds; nothing written");
      if (report.refusal !== undefined) console.error(`lares rite mempalace: ${report.refusal.code}: ${report.refusal.message}`);
    },
  });
  return report.code;
}
