/**
 * integration-check — verify (and, on demand, install) the mempalace integration
 * that `lares vessel stand` depends on. The CHECK is cheap and runs on every stand; the
 * INSTALL is one-time, behind `lares mempalace install`, and touches the foundation.
 *
 * mempalace is a READ-ONLY sidecar submodule; we never edit it, only ensure it's
 * present and runnable so the witness organ is reachable.
 */

import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { repoRoot } from "@lararium/mesh/node";
import { mempalaceHolderPresent, resolveMempalacePython } from "@lararium/mempalace";
import { mempalaceScripts } from "./mempalace-scripts.js";

const MEMPALACE_DIR = join(repoRoot, "mempalace");
const MEMPALACE_PKG = join(repoRoot, "packages", "lararium-mempalace");

/**
 * The Python interpreter that holds mempalace (venv-aware). ONE source of truth:
 * @lararium/mempalace owns the resolver; this re-export keeps `lares vessel stand`'s cheap
 * check on the exact same logic. A second copy kept "in lockstep" would drift.
 */
export const resolvePython = resolveMempalacePython;

export interface IntegrationCheck {
  readonly name: string;
  readonly ok: boolean;
  readonly detail: string;
  /** True where the check fails while a PART of what it probes stands (a source directory that holds
   *  files and lacks its entry): a hand began something here, so the library never reads `absent`. */
  readonly partial?: boolean;
}

/**
 * How the memory library stands on this machine, and what its store holds. The library keeps its own door
 * (`lares mempalace install`) and never rides a founding, so the readings stay apart:
 *
 *   · `absent`: no part of the library stands here: no submodule and no python that holds its deps. An
 *     optional organ nobody installed. The vessel stands whole without it.
 *   · `incomplete`: some part stands and another lacks: an install a hand began and something broke or
 *     stopped. That reads as a fault to cure.
 *   · `installed`: every install check holds and nobody read the store (the node stands down, or the read
 *     failed and `store.note` says why). The word claims files and imports, never memory.
 *   · `installed, empty`: every install check holds and the store holds zero drawers, or no store rests on disk.
 *   · `remembers`: every install check holds and the store opened holding one drawer or more.
 */
export type MempalaceStanding = "absent" | "incomplete" | "installed" | "installed, empty" | "remembers";

/**
 * What the wake read of the content store ({@link readStoreHolds}).
 *
 * `opens` reads true only where a holder opened a store that already rested on disk. `drawers` counts the
 * whole store and `inWing` this project's wing. `storedModel` names the embedder the store's first stamped
 * drawer carries, `runningModel` the one the holder would embed under now; `modelsAgree` reads false only
 * where both stand named and differ. `recent` carries the wing's last drawers for the wake.
 */
export interface StoreHolds {
  readonly opens: boolean;
  readonly store: string;
  readonly wing: string;
  readonly drawers?: number;
  readonly inWing?: number;
  readonly storedModel?: string | null;
  readonly runningModel?: string | null;
  readonly modelsAgree?: boolean;
  readonly recent?: ReadonlyArray<{ readonly room: string; readonly preview: string }>;
  readonly note?: string;
}

export interface IntegrationReport {
  readonly ok: boolean;
  readonly standing: MempalaceStanding;
  readonly checks: readonly IntegrationCheck[];
  /** What the store holds, where the wake read it. */
  readonly store?: StoreHolds;
}

/** The two checks that name the library itself: its source and the python that holds its deps. The
 *  integration package rides the repository, so it says nothing of an install. */
const LIBRARY_CHECKS: ReadonlySet<string> = new Set(["submodule", "holder-deps"]);

/**
 * Read the standing off the checks and the store reading alone: pure, so a stand and a vector read one law.
 * A store reading with no drawer count (no read, or a read that failed) leaves the word at `installed`.
 */
export function mempalaceStanding(checks: readonly IntegrationCheck[], store?: StoreHolds): MempalaceStanding {
  if (checks.every((c) => c.ok)) {
    if (store?.drawers === undefined) return "installed";
    return store.drawers > 0 ? "remembers" : "installed, empty";
  }
  const library = checks.filter((c) => LIBRARY_CHECKS.has(c.name));
  return library.length > 0 && library.every((c) => !c.ok && c.partial !== true) ? "absent" : "incomplete";
}

/** The file a content store rests in: where it lacks, no store has ever landed in that folder. */
const STORE_FILE = "chroma.sqlite3";

/**
 * Open the content store through the daemon's holder and count what it holds.
 *
 * A HOLDER THAT OPENS A FOLDER CREATES A STORE THERE, so the read looks for the store's file first and asks
 * nothing where it lacks: the wake never grows the empty store it would then count. `ask` carries the
 * daemon's `recall` list for one wing (the content holder's census); a refusal or a throw lands in `note`
 * and leaves the counts unsaid.
 */
export async function readStoreHolds(opts: {
  readonly storeDir: string;
  readonly wing: string;
  readonly ask: (wing: string) => Promise<Record<string, unknown>>;
}): Promise<StoreHolds> {
  const { storeDir: store, wing } = opts;
  if (!existsSync(join(store, STORE_FILE))) {
    return { opens: false, store, wing, drawers: 0, inWing: 0, note: `no store rests at ${store}; the wake opened none` };
  }
  let out: Record<string, unknown>;
  try { out = await opts.ask(wing); }
  catch (e) { return { opens: false, store, wing, note: errText(e) }; }
  const drawers = out["total"], inWing = out["inWing"];
  if (typeof drawers !== "number") return { opens: false, store, wing, note: "the holder answered no drawer count" };
  const name = (v: unknown): string | null => (typeof v === "string" && v.length > 0 ? v : null);
  const storedModel = name(out["storedModel"]), runningModel = name(out["runningModel"]);
  const entries = Array.isArray(out["imagines"]) ? (out["imagines"] as Array<Record<string, unknown>>) : [];
  return {
    opens: true,
    store,
    wing,
    drawers,
    inWing: typeof inWing === "number" ? inWing : 0,
    storedModel,
    runningModel,
    modelsAgree: storedModel === null || runningModel === null || storedModel === runningModel,
    recent: entries.map((d) => ({
      room: typeof d["room"] === "string" ? d["room"] : "",
      preview: String(d["content"] ?? "").replace(/\s+/g, " ").trim().slice(0, 140),
    })),
  };
}

/** The standing with its store reading folded in: the report a stand emits once the read answers. */
export function withStore(report: IntegrationReport, store: StoreHolds): IntegrationReport {
  return { ...report, standing: mempalaceStanding(report.checks, store), store };
}

/** The wake's one line for the library, in the words each standing carries. */
export function standingLine(report: IntegrationReport): string {
  const { standing, store } = report;
  if (standing === "absent") return "absent (an optional organ; the vessel stands without it)";
  if (standing === "incomplete") return "incomplete";
  if (store === undefined) return "installed, store unread (the node stands down, so nothing opened it)";
  if (store.drawers === undefined) return `installed, store unread (${store.note ?? "the read gave no count"})`;
  const stored = store.storedModel ?? "none stamped", running = store.runningModel ?? "unread";
  const models = `embedder stored ${stored}, running ${running}${store.modelsAgree === false ? " (THEY DIFFER)" : ""}`;
  if (!store.opens) return `installed, empty: ${store.note}`;
  return standing === "remembers"
    ? `remembers: ${store.drawers} drawers in the store, ${store.inWing ?? 0} in ${store.wing}; ${models}`
    : `installed, empty: the store at ${store.store} opens and holds 0 drawers (0 in ${store.wing}); ${models}`;
}

/**
 * WHAT `ok` MEANS ON A STAND: the vessel stands, no organ a hand installed stands broken, and the stand
 * refused no act its caller asked for. An absent memory library leaves a standing vessel `ok`; a
 * half-installed one does not, neither does a node that fails to answer, and neither does a re-stand the
 * host alone may perform (`refused`): the daemon answers there, and the act asked for did not happen.
 */
export function standOk(nodeUp: boolean, standing: MempalaceStanding, refused = false): boolean {
  return nodeUp && standing !== "incomplete" && !refused;
}

/** The install half, cheap and every-stand-safe: file presence + a light `find_spec` (never a full import).
 *  It opens no store, so its best word reads `installed`; {@link readStoreHolds} carries the store half. */
export function checkMempalaceIntegration(): IntegrationReport {
  const checks: IntegrationCheck[] = [];

  const submoduleOk = mempalaceHolderPresent(MEMPALACE_DIR);
  // A source directory that holds files and lacks its entry names a checkout a hand began: a part stands.
  // An empty directory (a submodule nobody initialized) and no directory at all both read as nothing here.
  const submodulePartial = !submoduleOk && (() => { try { return readdirSync(MEMPALACE_DIR).length > 0; } catch { return false; } })();
  checks.push({
    name: "submodule",
    ok: submoduleOk,
    detail: submoduleOk ? MEMPALACE_DIR : submodulePartial
      ? `${MEMPALACE_DIR} holds files and lacks its entry — \`lares mempalace install\` (submodule + pip)`
      : "absent — `lares mempalace install` (submodule + pip)",
    ...(submodulePartial ? { partial: true } : {}),
  });

  const pkgOk = existsSync(join(MEMPALACE_PKG, "package.json"));
  checks.push({
    name: "integration-package",
    ok: pkgOk,
    detail: pkgOk ? "@lararium/mempalace present" : "absent — the integration package is missing from packages/",
  });

  // find_spec does NOT execute the module (no heavy chromadb import) — stand-cheap.
  const py = resolvePython();
  let holderOk = false;
  let holderDetail = "no python (python3/python/py) on PATH — install Python to reach the holder";
  if (py !== null) {
    try {
      const probe = spawnSync(
        py,
        ["-c", "import importlib.util as u, sys; sys.exit(0 if (u.find_spec('mempalace') and u.find_spec('chromadb')) else 1)"],
        { cwd: MEMPALACE_DIR },
      );
      if (probe.error === undefined) {
        holderOk = probe.status === 0;
        holderDetail = holderOk
          ? `${py} -m mempalace.mcp_server importable`
          : "holder deps absent — `lares mempalace install` (pip install -e ./mempalace)";
      }
    } catch {
      /* leave the not-found default */
    }
  }
  checks.push({ name: "holder-deps", ok: holderOk, detail: holderDetail });

  return { ok: checks.every((c) => c.ok), standing: mempalaceStanding(checks), checks };
}

export interface InstallStep {
  readonly step: string;
  readonly ran: boolean;
  readonly ok: boolean;
  readonly detail: string;
}

/** One-time installs a CLI can perform. Each step is idempotent (no-op if already done). */
export function installMempalaceIntegration(): InstallStep[] {
  const steps: InstallStep[] = [];

  if (!mempalaceHolderPresent(MEMPALACE_DIR)) {
    try {
      execFileSync("git", ["submodule", "update", "--init", "mempalace"], { cwd: repoRoot, stdio: "pipe" });
      steps.push({ step: "submodule-init", ran: true, ok: mempalaceHolderPresent(MEMPALACE_DIR), detail: "git submodule update --init mempalace" });
    } catch (e) {
      steps.push({ step: "submodule-init", ran: true, ok: false, detail: errText(e) });
    }
  } else {
    steps.push({ step: "submodule-init", ran: false, ok: true, detail: "already present" });
  }

  const py = resolvePython();
  if (py === null) {
    steps.push({ step: "pip-install", ran: false, ok: false, detail: "no python (python3/python/py) on PATH — install Python first" });
    return steps;
  }

  let holderOk = false;
  try {
    holderOk =
      spawnSync(py, ["-c", "import importlib.util as u,sys; sys.exit(0 if u.find_spec('chromadb') else 1)"], {
        cwd: MEMPALACE_DIR,
      }).status === 0;
  } catch {
    /* fall through to install */
  }
  const scripts = mempalaceScripts(repoRoot);
  if (scripts === null || scripts.length === 0) {
    steps.push({ step: "pip-install", ran: false, ok: false, detail: "the pin's console scripts stand unread" });
    return steps;
  }
  const scriptsOk = spawnSync(py, ["-c", "import os,sys,sysconfig; d=sysconfig.get_path('scripts'); sys.exit(0 if all(os.path.isfile(os.path.join(d, n + ('.exe' if os.name == 'nt' else ''))) for n in sys.argv[1:]) else 1)", ...scripts], { cwd: MEMPALACE_DIR }).status === 0;
  if (!holderOk || !scriptsOk) {
    try {
      execFileSync(py, ["-m", "pip", "install", "-e", "."], { cwd: MEMPALACE_DIR, stdio: "pipe" });
      steps.push({ step: "pip-install", ran: true, ok: true, detail: `${py} -m pip install -e ./mempalace` });
    } catch (e) {
      steps.push({ step: "pip-install", ran: true, ok: false, detail: errText(e).slice(0, 160) });
    }
  } else {
    steps.push({ step: "pip-install", ran: false, ok: true, detail: "holder deps already importable" });
  }

  return steps;
}

function errText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
