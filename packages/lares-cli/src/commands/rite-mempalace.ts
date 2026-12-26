/**
 * `lares rite mempalace` — the guest MemPalace stands at `~/.mempalace` and takes each Claude session live through upstream's own
 * hook command (lar:///ha.ka.ba/lararium/api/mempalace-integration).
 *
 * DRY by default, in `rite tend`'s shape; `yes=true` writes each entry that differs, and nothing where the library, the place or the
 * settings refuse. The rite never runs `mempalace init`, which writes into the checkout it names: it writes the config itself.
 * It reads six things, one entry each (the hooks one entry per event): the library at the
 * pin · the place · the settings · the embedding model files · the Claude hook entries · a report of what the guest holds.
 *
 * Exit: 0 aligned · 3 this run wrote · 1 a dry read finds entries it would write, or an entry refuses
 * (`rite-mempalace-refused`) · 4 a piece stands unreachable (`rite-mempalace-unreachable`) · 2 usage.
 *
 * Meme: lar:///rite.mempalace.stands
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { atomicWriteFileSync, resolveMempalaceExe } from "@lararium/node";
import { repoRoot } from "@lararium/mesh/node";
import { EXIT, Ledger, read, tend, type Item, type Entry } from "../reality-tunnel/engine.js";
import { hostLocker, radiusLock } from "../reality-tunnel/lock.js";
import { homeItems } from "../reality-tunnel/catalog.js";
import { homeLedgerDir } from "../reality-tunnel/places.js";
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
}

/** The variables that aim upstream away from `~/.mempalace`; the hook core drops the same four. */
export const PALACE_ENV = ["MEMPALACE_CONFIG_DIR", "MEMPALACE_PALACE_PATH", "MEMPALACE_PALACE", "MEMPAL_PALACE_PATH"] as const;

export const GUEST_HOOK_PREFIX = "claude.mempalace-";

export const livePorts = (): MempalacePorts => ({
  home: homedir(),
  env: process.env,
  repo: repoRoot,
  exe: resolveMempalaceExe(),
  hooks: () => ({
    // The guest lives in this home alone: a Windows profile's harness would run these scripts where no palace stands.
    items: homeItems({ repo: repoRoot, homes: { native: homedir(), windows: null }, claudeCli: false }).filter((i) => i.id.startsWith(GUEST_HOOK_PREFIX)),
    ledger: new Ledger(homeLedgerDir()),
  }),
});

export const guestDir = (home: string): string => join(home, ".mempalace");
export const guestConfigPath = (home: string): string => join(guestDir(home), "config.json");
export const modelDir = (home: string): string => join(home, ".cache", "chroma", "onnx_models", "all-MiniLM-L6-v2", "onnx");

const CURE_RITE = "lares rite mempalace yes=true";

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
  if (got === null) return { id: "library", state: "unreachable", detail: `no mempalace answers at ${p.exe}`, cure: "lares mempalace install" };
  if (got !== pin) return { id: "library", state: "unreachable", detail: `mempalace ${got} answers at ${p.exe}; the checkout pins ${pin}`, cure: "lares mempalace install" };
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

function readSettings(p: MempalacePorts): GuestEntry {
  const path = guestConfigPath(p.home);
  const over: string[] = [];
  const save = p.env["MEMPALACE_HOOKS_AUTO_SAVE"]?.trim();
  if (save && !truthy(save)) over.push("MEMPALACE_HOOKS_AUTO_SAVE");
  const model = p.env["MEMPALACE_EMBEDDING_MODEL"]?.trim();
  if (model && model.toLowerCase() !== "minilm") over.push("MEMPALACE_EMBEDDING_MODEL");
  if (p.env["MEMPALACE_EMBEDDING_API_URL"]?.trim()) over.push("MEMPALACE_EMBEDDING_API_URL");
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
  return [readLibrary(p), readPlace(p), readSettings(p), readModel(p), ...readHooks(p), readReport(p)];
}

/** The interpreter a console script's first line names, or null where the line names no python. */
function interpreterOf(exe: string): string[] | null {
  let first: string;
  try { first = readFileSync(exe, "utf8").split("\n", 1)[0] ?? ""; } catch { return null; }
  if (!first.startsWith("#!")) return null;
  const words = first.slice(2).trim().split(/\s+/);
  return words.some((w) => /(^|\/)python[\w.]*$/.test(w)) ? words : null;
}

/** The library's own embedder, run once, so the files its first use fetches stand before a hook ever needs them. */
export function fetchModel(p: MempalacePorts): { ok: boolean; detail: string } {
  const words = interpreterOf(p.exe);
  if (words === null) return { ok: false, detail: `${p.exe} names no python interpreter, so the rite cannot fetch the model` };
  const env: NodeJS.ProcessEnv = { ...p.env, HOME: p.home, PYTHONSAFEPATH: "1" };
  for (const name of [...PALACE_ENV, "MEMPALACE_EMBEDDING_MODEL"]) delete env[name];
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

/**
 * Write every entry that reads `would-write`, then read the guest again. A refusal or an unreachable piece among the library,
 * the place and the settings holds every write, since each of those decides where the rest would land.
 */
export async function writeGuest(p: MempalacePorts): Promise<{ entries: GuestEntry[]; wrote: number }> {
  const before = readGuest(p);
  const gate = before.filter((e) => ["library", "place", "settings"].includes(e.id) && (e.state === "refused" || e.state === "unreachable"));
  if (gate.length > 0) return { entries: before, wrote: 0 };
  const would = new Set(before.filter((e) => e.state === "would-write").map((e) => e.id));
  const failed = new Map<string, string>();
  if (would.has("settings")) writeSettings(p.home);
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

export interface GuestReport { readonly entries: GuestEntry[]; readonly wrote: number; readonly code: number; readonly refusal?: { code: string; message: string } }

export function judge(entries: GuestEntry[], wrote: number): GuestReport {
  const unreachable = entries.filter((r) => r.state === "unreachable"), refused = entries.filter((r) => r.state === "refused");
  const named = (rows: GuestEntry[]): string => `${rows.map((r) => r.id).join(", ")}; cure: ${rows[0]!.cure ?? CURE_RITE}`;
  if (unreachable.length > 0) return { entries, wrote, code: EXIT.unreachable, refusal: { code: "rite-mempalace-unreachable", message: `${unreachable.length} entry(s) stand unreachable: ${named(unreachable)}` } };
  if (refused.length > 0) return { entries, wrote, code: EXIT.drift, refusal: { code: "rite-mempalace-refused", message: `${refused.length} entry(s) refuse: ${named(refused)}` } };
  if (wrote > 0) return { entries, wrote, code: EXIT.foreign };
  if (entries.some((r) => r.state === "would-write")) return { entries, wrote, code: EXIT.drift };
  return { entries, wrote, code: EXIT.aligned };
}

export function guestLines(entries: readonly GuestEntry[]): string[] {
  const out: string[] = [];
  for (const r of entries) {
    out.push(`${r.state.replace("-", " ").padEnd(11)} ${r.id} · ${r.detail}`);
    if (r.cure !== undefined) out.push(`            cure: ${r.cure}`);
  }
  return out;
}

/** `lares rite mempalace [yes=true] [json=true]` */
export async function riteMempalace(args: ParsedArgs, portsOf: () => MempalacePorts = livePorts): Promise<number> {
  const yes = args.flags["yes"] === true;
  const ports = portsOf();
  const done = yes ? await writeGuest(ports) : { entries: readGuest(ports), wrote: 0 };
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
