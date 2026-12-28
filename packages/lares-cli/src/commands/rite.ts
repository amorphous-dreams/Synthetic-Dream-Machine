/**
 * `lares rite hoala | down | kukulu | keep | tend | begin | land | receipts` — the rite door.
 *
 *   hoala, down  the host shim's own walks, which wake the house and rest it (`tools/lares-container.sh rite …`)
 *   kukulu     (kūkulu) on the HOST: the one verb that raises the house again around its hearth. Fast-forwards the checkout
 *              where it stands clean and behind, has the host shim make the image and read where the house stands, spends
 *              each face's kukulu lei where one stands (no prompt), then the shim's restand (the pūlama's light and admit on
 *              this terminal only where the day owes them), then lands the rite (`../rite-kukulu.ts`). `rollback= [<rev>]`
 *              stands the image that ran before, or an older revision's, with no checkout move
 *   keep       on the HOST: carry the house off the machine. Guards the bound workspace (the operator's backup repo, which holds
 *              this device's sessions), runs `keep-cut` in the vessel, pushes the sessions, pushes each owner tree to its own
 *              `origin` (a tree with none reads unbacked), and lands the tessera at the cut (`workspace=<name>`,
 *              `../rite-keep-host.ts`); `if-due=true` keeps only where a backed tree or the sessions moved (or a keep still
 *              waits for its push or landing), and with no `workspace=` reads the configured keep workspace
 *              (`../keep-config.ts`): the one call `down` makes
 *   tend       on the HOST: align every harness seat in one dry-by-default pass over `home tend` and `repo tend` (`./rite-tend.ts`);
 *              `yes=true` writes, `json=true` answers one envelope
 *   mempalace  on the HOST: stand the guest MemPalace at `~/.mempalace` and seat its Claude hooks (`./rite-mempalace.ts`);
 *              dry by default, `yes=true` writes, `json=true` answers one envelope
 *   keep-cut   IN THE VESSEL: the keep's vessel half: read the cut across the owner trees each `origin` backs and spend a return
 *              of the keep lei strung for that workspace at it (`../rite-keep.ts`); every backed tree standing pushed spends
 *              nothing
 *   begin      `rite-begin` in the vessel: derive the head's tree, return the rite's lei (a kūkulu: each lit face's own),
 *              rest the guest half of the tessera
 *   land       `rite-land` in the vessel that stands after: rest the host half, naming the begun half and the head.
 *              `land abandon=true tessera=<id>` (`rite-abandon`) sets a stale begun half down instead, under the lei of the
 *              half's rite on its line, as the begin and the landing ride it (the vessel refuses where no lei stands, naming
 *              `lares lei kui`): it spends nothing, records no par, and frees the face to begin fresh; conferre reads the half
 *              abandoned
 *   receipts   `rite-receipts`: every half that verifies (`data.receipts`) and conferre's read of them (`data.conferre`)
 *   offer      `rite-offer` in the STANDING vessel, between the build and the lowering: gather every lit face's line, sign one
 *              vouch per face over the image the host built, and rest the offer the next vessel carries to the pūlama
 *
 * The lei carries the grant: the hand strung it (`lares lei kui rite=kukulu …`, `rite=keep branch=<workspace> …`), and any
 * seat holding the line may spend it, land what it began, and set a begun half down.
 * Meme: lar:///ha.ka.ba/lares/docs/pono/seat-harness
 */
import { sendCustodyFrame } from "../custody-door.js";
import { execFile, spawn } from "node:child_process";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { createInterface } from "node:readline";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { builtRoot, repoRoot } from "@lararium/mesh/node";
import { helpLines } from "../command-help.js";
import type { ParsedArgs } from "../parse-args.js";
import { emitAnswer, exitFor, refuseUsage } from "../render.js";
import { INTERRUPTED, priorImageRef, riteKukulu, type PermanentMark, syncPlan, type PriorImage, type RefillPort, type RefillReq, type RitePorts, type RiteVerbAnswer, type StandingAnswer, type StageTarget, type StandReading, type SyncAnswer } from "../rite-kukulu.js";
import { markPathOf, readMarkAt, writeMarkAt } from "../rite-kukulu-mark.js";
import { DOOR_LOOK_PACE_MS, restOnDoor } from "../door-wait.js";
import { liveBoardReaders, readBoard } from "../rite-board.js";
import { buildHost, FRESH_ENV, freshRite, type FreshDeps } from "../rite-fresh.js";
import { foundingRecordFromStatus, hostSeedOfferPort } from "../seed-offered.js";
import { storeFailure, storeVerb } from "../store-door.js";
import { breathOf } from "../vessel-readiness-wait.js";
import { KeepRefused, keepFaceLine, riteKeep, type KeepPorts } from "../rite-keep.js";
import { houseFaces } from "../custody-door.js";
import { keepWorkspaceDir, riteKeepHost, workspaceFromPairs, type GitAnswer, type KeepHostPorts } from "../rite-keep-host.js";
import type { ShoreFlushReading } from "../shore-core.js";
import { envValue, VESSEL_IMAGE_ENV, surfaceEnvPath } from "../surface-env.js";
import { seatHouseDoor } from "../house-door.js";
import { bridgeEnv } from "../host-bridge.js";
import { configuredKeepWorkspace } from "../keep-config.js";
import { riteTend } from "./rite-tend.js";
import { guestPendingLine, riteMempalace } from "./rite-mempalace.js";
import { keepTreesOf, larHouseRoot } from "@lararium/node";
import { RITE_VERBS } from "../door-verbs.js";
import { faceWho } from "@lararium/mesh/face-who";

export class RiteUsage extends Error {}

export type RiteVerb = "rite-begin" | "rite-land" | "rite-abandon" | "rite-receipts" | "rite-offer";
export interface RitePlan { readonly verb: RiteVerb; readonly args: Record<string, unknown> }

/** The host sub-verb's two spellings. */

/** hoʻāla stands and wakes containers, so the host shim walks it (`tools/lares-container.sh rite hoala`); no CLI entry answers it. */
const HOALA_IN_THE_SHIM = "hoala runs in the host shim, which stands and wakes the keeper and the vessel: run `lares rite hoala` on the host with LAR_ROOT unset (the shim answers it), and it plans no single entry";

const DOWN_IN_THE_SHIM = "down runs in the host shim, which stops the house's containers: run `lares rite down` on the host with LAR_ROOT unset (the shim answers it), and it plans no single entry";

export const isKukulu = (word: string | undefined): boolean => word === "kukulu" || word === "kūkulu";

/** One vessel sub-verb's store entry and args, or a `RiteUsage` naming what the line lacks. */
export function ritePlan(args: ParsedArgs): RitePlan {
  const act = args.positional[0];
  // Each flag reads by its own literal name, so the accepts law walks them.
  const word = (raw: string | undefined): string | undefined => (typeof raw === "string" && raw.trim() !== "" ? raw.trim() : undefined);
  const faceWord = word(args.options["face"]);
  if (faceWord !== undefined && !/^(?:0|[1-9][0-9]*)$/.test(faceWord)) throw new RiteUsage("face= takes a whole persona index from 0");
  const face = faceWord === undefined ? {} : { face: Number(faceWord) };
  const head = word(args.options["head"]);
  // A kūkulu's begin and landing name the image the host made, so a landing over another image never reads par.
  const imageWord = word(args.options["image"]);
  const image = imageWord === undefined ? {} : { image: imageWord };
  if (act === "receipts") {
    // `rite=kukulu` reads every lit face's begun halves resting unlanded (`branch=` narrows them to its line).
    const rite = word(args.options["rite"]), branch = word(args.options["branch"]);
    return { verb: "rite-receipts", args: { ...(rite === undefined ? {} : { rite }), ...(branch === undefined ? {} : { branch }), ...face } };
  }
  if (act === "begin") {
    const rite = word(args.options["rite"]), branch = word(args.options["branch"]);
    if (rite === undefined || branch === undefined || head === undefined) throw new RiteUsage("begin names its rite, its branch and its head: rite=kukulu branch=<name> head=<commit> (a keep's head names the cut across its backed trees)");
    const staged = word(args.options["staging"]);
    // THE HALVES A KŪKULU SUPERSEDES (comma-joined tesserae): the vessel sets each down as its own face before it begins.
    const supersedes = word(args.options["supersedes"]);
    return { verb: "rite-begin", args: { rite, branch, head, ...(staged === undefined ? {} : { staged }), ...image, ...face, ...(supersedes === undefined ? {} : { supersedes }) } };
  }
  if (act === "offer") {
    const branch = word(args.options["branch"]), image = word(args.options["image"]);
    if (branch === undefined || head === undefined || image === undefined) throw new RiteUsage("offer names its branch, its head and the image the host built: branch=<name> head=<commit> image=<digest>");
    // THE KEEPER MOVE rides the offer as the vessel reads it (`keeperTo`, `keeperNext`): both or neither, each in its own shape.
    const keeperTo = word(args.options["keeper-to"]), keeperNext = word(args.options["keeper-next"]);
    if ((keeperTo === undefined) !== (keeperNext === undefined) || (keeperTo !== undefined && (!/^[0-9a-f]{64}$/.test(keeperTo) || !/^sha256:[0-9a-f]{64}$/.test(keeperNext ?? "")))) {
      throw new RiteUsage("a keeper move names the successor's key and the committed closure together: keeper-to=<64 hex> keeper-next=sha256:<64 hex>, as `keeper-stand` printed them (or neither, and the offer carries no move)");
    }
    // THE BASE: the hash of the resting offer this line read (`rite receipts rite=kukulu` answers it as `offerBase`); an
    // overwrite without it refuses `conflict`.
    const base = word(args.options["base"]);
    return { verb: "rite-offer", args: { branch, head, image, ...face, ...(keeperTo === undefined ? {} : { keeperTo, keeperNext }), ...(base === undefined ? {} : { base }) } };
  }
  if (act === "land" && args.flags["abandon"] === true) {
    // THE HAND SETS A STALE HALF DOWN: it names the tessera and no head, since it records no landing.
    const tessera = word(args.options["tessera"]);
    if (tessera === undefined || head !== undefined || imageWord !== undefined) throw new RiteUsage("land abandon=true names the tessera it sets down and no head or image (it records no landing): abandon=true tessera=<id> [face=N]");
    return { verb: "rite-abandon", args: { tessera, ...face } };
  }
  if (act === "land") {
    const tessera = word(args.options["tessera"]);
    // THE BEGUN HALF NAMES WHAT LANDS: a head= or image= named here must match it, or the vessel refuses `rite-land-differs`.
    if (tessera === undefined) throw new RiteUsage("land names its tessera: tessera=<id> (a head= or image= must match what the half began at)");
    return { verb: "rite-land", args: { tessera, ...(head === undefined ? {} : { head }), ...image, ...face } };
  }
  throw new RiteUsage(isKukulu(act) ? "kukulu runs on the host and plans no single entry" : act === "hoala" ? HOALA_IN_THE_SHIM : act === "down" ? DOWN_IN_THE_SHIM : act === "keep" || act === "keep-cut" || act === "tend" || act === "mempalace" ? `${act} runs several entries and plans no single one` : `name a sub-verb: ${RITE_VERBS.join(", ")}`);
}

/** What a `rite keep` line names, or a `RiteUsage` naming what it lacks. */
export function keepPlan(args: ParsedArgs): { readonly workspace?: string; readonly face?: number; readonly ifDue?: true; readonly sessions?: boolean } {
  const word = (raw: string | undefined): string | undefined => (typeof raw === "string" && raw.trim() !== "" ? raw.trim() : undefined);
  const workspace = word(args.options["workspace"]), faceWord = word(args.options["face"]);
  // `if-due=true` (keep alone) may leave the workspace to the house config (`../keep-config.ts`); every other line names it.
  const ifDue = args.positional[0] === "keep" && args.flags["if-due"] === true;
  if (workspace === undefined && !ifDue) throw new RiteUsage("keep names the workspace its lei strings for and its sessions rest in: workspace=<name> (or `keep if-due=true`, which reads LARES_KEEP_WORKSPACE)");
  if (faceWord !== undefined && !/^(?:0|[1-9][0-9]*)$/.test(faceWord)) throw new RiteUsage("face= takes a whole persona index from 0");
  // `sessions=true` / `sessions=false` (keep alone); with neither, the host half reads LARES_KEEP_SESSIONS and keeps them.
  const sessions = args.positional[0] === "keep" && typeof args.flags["sessions"] === "boolean" ? args.flags["sessions"] : undefined;
  return { ...(workspace !== undefined ? { workspace } : {}), ...(faceWord !== undefined ? { face: Number(faceWord) } : {}), ...(ifDue ? { ifDue: true as const } : {}), ...(sessions !== undefined ? { sessions } : {}) };
}

/** The keep's live ports: the vessel's entries through the store door, and the owner trees under the vessel's house root. */
const KEEP_PORTS: KeepPorts = {
  entry: async (verb, entryArgs) => {
    try { return { ok: true, output: (await storeVerb(verb, entryArgs)).output }; }
    catch (err) { const failure = storeFailure(err); return { ok: false, code: failure.code, message: failure.message }; }
  },
  // A KEEP NAMING NO FACE ACTS AS THE KEEP'S FACE, read over the faces the house holds (the custody door's census, open and shut).
  houseFaces: async () => houseFaces(),
  trees: () => keepTreesOf(larHouseRoot()),
};

/** The vessel half alone (`rite keep-cut`): the cut across the backed trees, the return and the guest half, with no git. */
async function runKeepCut(args: ParsedArgs): Promise<number> {
  let plan: ReturnType<typeof keepPlan> & { readonly workspace: string };
  try {
    const read = keepPlan(args);
    // keep-cut takes no `if-due=true`, so its line always names the workspace.
    if (read.workspace === undefined) throw new RiteUsage("keep-cut names the workspace its lei strings for: workspace=<name>");
    plan = { ...read, workspace: read.workspace };
  }
  catch (err) {
    if (err instanceof RiteUsage) return refuseUsage(args, "rite", helpLines("rite"), err.message);
    throw err;
  }
  try {
    const out = await riteKeep(KEEP_PORTS, plan);
    const landLine = out.kept ? `lares rite land tessera=${out.tessera} head=${out.cut}${out.face !== undefined ? ` face=${out.face}` : ""}` : "";
    emitAnswer(args, { ok: true, data: out, human: () => {
      if (out.faceBy === "keep" && out.face !== undefined) console.log(`keep: ${keepFaceLine(out.face)}`);
      for (const rel of out.unbacked) console.log(`keep: ${rel} names no origin, so it stays unbacked`);
      if (!out.kept) { console.log(out.standing ? `keep: every backed tree stands pushed at cut ${out.cut.slice(0, 16)}; nothing spent` : out.granted === true ? `keep: the standing keep lei carries cut ${out.cut.slice(0, 16)}; nothing spent, and the host half pushes what moved` : `keep: tessera ${out.owed} already spent a return at cut ${out.cut.slice(0, 16)}; the host half pushes and lands it, and nothing new spends`); return; }
      console.log(`keep: cut ${out.cut.slice(0, 16)} over ${out.trees.join(", ") || "(no backed tree)"}, return ${out.n} of the keep lei spent`);
      console.log(`keep: the host half pushes each backed tree, then lands the rite: ${landLine}`);
    } }, out.kept ? `keep: cut ${out.cut.slice(0, 16)}, return ${out.n} of the keep lei spent; land it: ${landLine}` : out.standing ? `keep: every backed tree stands pushed at cut ${out.cut.slice(0, 16)}; nothing spent` : out.granted === true ? `keep: the standing keep lei carries cut ${out.cut.slice(0, 16)}; nothing spent` : `keep: tessera ${out.owed} rides again at cut ${out.cut.slice(0, 16)}; nothing spent`);
    return 0;
  } catch (err) {
    if (!(err instanceof KeepRefused)) throw err;
    emitAnswer(args, { ok: false, error: { code: err.code, message: err.message }, human: () => console.error(`lares rite keep-cut: ${err.message}`) }, `lares rite keep-cut: ${err.message}`);
    return exitFor(err.code);
  }
}

async function runRiteVerb(args: ParsedArgs, plan: RitePlan): Promise<number> {
  try {
    const { output } = await storeVerb(plan.verb, plan.args);
    emitAnswer(args, { ok: true, data: output, human: () => console.log(JSON.stringify(output)) }, `lares rite ${plan.verb}: done`);
    return 0;
  } catch (err) {
    const failure = storeFailure(err);
    emitAnswer(args, { ok: false, error: failure, human: () => console.error(`lares rite: ${failure.message}`) }, `lares rite: ${failure.message}`);
    return exitFor(failure.code);
  }
}

/** The checkout every entry reads; `BIN` names this CLI's own bin, in the tree it was built into. */
const CHECKOUT = repoRoot;
const BIN = join(builtRoot,"packages", "lares-cli", "bin", "lares.mjs");

const git = (argv: readonly string[]): Promise<string> => new Promise((resolve, reject) => {
  const env = { ...process.env };
  for (const k of ["GIT_DIR", "GIT_WORK_TREE", "GIT_COMMON_DIR", "GIT_INDEX_FILE"]) delete env[k];
  execFile("git", ["-C", CHECKOUT, ...argv], { encoding: "utf8", env }, (err, stdout) => (err ? reject(new Error(`git ${argv.join(" ")}: ${err.message}`)) : resolve(stdout.trim())));
});

/** One line of this CLI again, answered as an entry: the bridge forwards it into the vessel where a container house stands. */
const cliVerb = (line: readonly string[]): Promise<RiteVerbAnswer> => new Promise<RiteVerbAnswer>((resolve) => {
  const child = spawn(process.execPath, [BIN, ...line, "json=true"], { stdio: ["inherit", "pipe", "inherit"] });
  let text = "";
  child.stdout.setEncoding("utf8").on("data", (chunk: string) => { text += chunk; });
  child.once("error", (err) => resolve({ ok: false, code: "rite-entry-unreached", message: err.message }));
  child.once("close", (code) => {
    let answer: { ok?: boolean; data?: Record<string, unknown>; error?: { code?: string; message?: string } } | null = null;
    try { answer = JSON.parse(text.trim().split("\n").at(-1) ?? ""); } catch { answer = null; }
    if (answer?.ok === true && answer.data) resolve({ ok: true, output: answer.data });
    else resolve({ ok: false, code: answer?.error?.code ?? "rite-entry-unreached", message: answer?.error?.message ?? `the entry answered no reading (exit ${code ?? "none"})` });
  });
});

/**
 * The shore's flush through the existing hand door (`lares shore flush json=true`, forwarded into the vessel by the bridge): its
 * reading rides the envelope's `data` whether every island wrote (exit 0) or one fell short (3, 4); null where no reading came.
 */
const shoreFlushEntry = (): Promise<ShoreFlushReading | null> => new Promise((resolve) => {
  const child = spawn(process.execPath, [BIN, "shore", "flush", "json=true"], { stdio: ["ignore", "pipe", "inherit"] });
  let text = "";
  child.stdout.setEncoding("utf8").on("data", (chunk: string) => { text += chunk; });
  child.once("error", () => resolve(null));
  child.once("close", () => {
    try {
      const data = (JSON.parse(text.trim().split("\n").at(-1) ?? "") as { data?: { islands?: unknown } }).data;
      resolve(data !== undefined && Array.isArray(data.islands) ? data as unknown as ShoreFlushReading : null);
    } catch { resolve(null); }
  });
});

/** One shim read: its last stdout line, trimmed, or null where it answers nothing or fails. */
const shimRead = (shim: string, argv: readonly string[]): Promise<string | null> => new Promise((resolve) => {
  execFile(shim, [...argv], { encoding: "utf8" }, (err, stdout) => {
    const line = (stdout ?? "").trim().split("\n").at(-1)?.trim() ?? "";
    resolve(err || line === "" ? null : line);
  });
});

/** Entry args as flags: `true` rides as a bare flag, every other value as the next word. */
/** An entry's args as the CLI line that plans them back: a camelCase key crosses as its kebab flag (`keeperTo` -> `keeper-to=`). */
const flagsOf = (entryArgs: Record<string, unknown>): string[] => Object.entries(entryArgs).map(([k, v]) => `${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}=${v === true ? "true" : String(v)}`);

/**
 * One shim line on this terminal; the answer carries its exit code (a spawn that never ran reads as a failure). A CTRL+C reaches
 * the shim, which shares this terminal's foreground group and stops what it started; this process holds SIGINT until the shim
 * ends, so the rite still says where the house stands, and a shim ended by the signal answers `INTERRUPTED`.
 */
const runShim = (shim: string, argv: readonly string[]): Promise<number> => new Promise((resolve) => {
  const hold = (): void => {};
  process.on("SIGINT", hold);
  const child = spawn(shim, [...argv], { stdio: "inherit" });
  child.once("error", () => { process.off("SIGINT", hold); resolve(127); });
  child.once("close", (code, signal) => { process.off("SIGINT", hold); resolve(signal === "SIGINT" ? INTERRUPTED : code ?? 1); });
});

/** The shim's image step (`rebuild image=`): its lines show on this terminal, and its last stdout line carries the reading. */
const stageShim = (shim: string, target: StageTarget): Promise<{ code: number; reading: StandReading | null }> => new Promise((resolve) => {
  const child = spawn(shim, ["rebuild", "image=true", "prior" in target ? "prior=true" : `at=${target.at}`], { stdio: ["inherit", "pipe", "inherit"] });
  let text = "";
  child.stdout.setEncoding("utf8").on("data", (chunk: string) => { text += chunk; });
  child.once("error", () => resolve({ code: 127, reading: null }));
  child.once("close", (code) => {
    let reading: StandReading | null = null;
    try { const r = JSON.parse(text.trim().split("\n").at(-1) ?? "") as StandReading & { op?: unknown }; reading = r.op === "rebuild-image" ? r : null; } catch { reading = null; }
    resolve({ code: code ?? 1, reading });
  });
});

/**
 * THE CHECKOUT'S FAST-FORWARD: fetch, then `git merge --ff-only` on the checkout's own branch only where the tree stands clean
 * and behind its upstream (`syncPlan`). It never switches a branch, never stashes, and never merges anything but a
 * fast-forward. A fetch that fails goes on at the last fetch and says so.
 */
/**
 * CHANGES THE UPSTREAM ALREADY CARRIES stop no raise: the tracked paths that differ from HEAD, where the index holds none of them and
 * every one reads byte-equal to the upstream's own. A raise's host build re-stamped one canon file whose stamp the landing had left
 * behind; develop landed that same stamp, and the file then stopped every raise after it (live, 2026-12-20, 94117d3a3d and
 * f24df1481d). Empty where any path holds bytes of its own: those wait for a hand.
 */
async function carriedChanges(dir: string): Promise<string[]> {
  const listed = await gitIn(dir, ["diff", "--name-only", "-z", "--ignore-submodules=all"]);
  const paths = listed.code === 0 ? listed.stdout.split("\0").filter((p) => p !== "") : [];
  if (paths.length === 0) return [];
  if ((await gitIn(dir, ["diff", "--cached", "--quiet", "--ignore-submodules=all"])).code !== 0) return [];
  return (await gitIn(dir, ["--literal-pathspecs", "diff", "--quiet", "--ignore-submodules=all", "@{upstream}", "--", ...paths])).code === 0 ? paths : [];
}

export async function syncCheckout(dir: string): Promise<SyncAnswer> {
  const out = async (argv: readonly string[]): Promise<string | null> => { const r = await gitIn(dir, argv); return r.code === 0 ? r.stdout.trim() : null; };
  const branch = (await out(["rev-parse", "--abbrev-ref", "HEAD"])) ?? "HEAD";
  const upstream = branch === "HEAD" ? null : await out(["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{upstream}"]);
  let fetched = "";
  if (upstream !== null) {
    const f = await gitIn(dir, ["fetch", "--quiet"]);
    if (f.code !== 0) fetched = `the fetch failed (${f.stderr.trim().split("\n").at(-1) || `exit ${f.code}`}), so the checkout reads its last fetch; `;
  }
  const counts = upstream === null ? null : await out(["rev-list", "--left-right", "--count", "HEAD...@{upstream}"]);
  const [ahead = 0, behind = 0] = (counts ?? "0 0").split(/\s+/).map(Number);
  let dirty = ((await out(["status", "--porcelain", "--untracked-files=no", "--ignore-submodules=all"])) ?? "") !== "";
  if (dirty && upstream !== null && ahead === 0 && behind > 0) {
    const carried = await carriedChanges(dir);
    // The fast-forward lays these very bytes again, so setting them back to HEAD first loses none.
    if (carried.length > 0 && (await gitIn(dir, ["--literal-pathspecs", "checkout", "--quiet", "--", ...carried])).code === 0) {
      dirty = false;
      fetched += `${carried.join(", ")} already read as ${upstream} carries ${carried.length === 1 ? "it" : "them"}; `;
    }
  }
  if (dirty && upstream !== null && ahead === 0 && behind > 0) {
    // An edit on a file the fast-forward never touches rides through it untouched (git's own --ff-only rule), so it stops nothing.
    const edited = ((await out(["diff", "--name-only", "HEAD"])) ?? "").split("\n").filter(Boolean);
    const moved = new Set(((await out(["diff", "--name-only", "HEAD", "@{upstream}"])) ?? "").split("\n").filter(Boolean));
    if (edited.length > 0 && edited.every((f) => !moved.has(f))) {
      dirty = false;
      fetched += `${edited.join(", ")} rest${edited.length === 1 ? "s" : ""} untouched by the fast-forward and keep${edited.length === 1 ? "s" : ""} ${edited.length === 1 ? "its" : "their"} edit; `;
    }
  }
  const plan = syncPlan({ branch, upstream, ahead, behind, dirty });
  if (plan.act !== "fast-forward") {
    if (plan.act !== "stand") return { ok: false, line: fetched + plan.line };
    const kept = await keepPins(dir);
    return { ok: kept.ok, line: fetched + plan.line + kept.line + (kept.ok ? await heldWork(dir) : "") };
  }
  const from = (await out(["rev-parse", "HEAD"])) ?? "";
  const merged = await gitIn(dir, ["merge", "--ff-only", "--quiet", "@{upstream}"]);
  if (merged.code !== 0) return { ok: false, line: `${fetched}the fast-forward of ${branch} to ${upstream} refused (${merged.stderr.trim().split("\n").at(-1) || `exit ${merged.code}`}); nothing moved` };
  const to = (await out(["rev-parse", "HEAD"])) ?? "";
  const kept = await keepPins(dir);
  return { ok: kept.ok, line: `${fetched}${branch} fast-forwarded ${behind} commit(s) from ${upstream}: ${from.slice(0, 12)}..${to.slice(0, 12)}${kept.line}${kept.ok ? await heldWork(dir) : ""}` };
}

/**
 * WORK HELD AT A PIN. The superproject's clean reading (`--ignore-submodules=all`) passes a submodule whose pin did not move yet
 * holds local or untracked work, so the answer names each such submodule: it never blocks, and nothing it holds is touched. The
 * returned line (empty where none holds work) leads with `; `. A submodule the pins step stopped on never reaches here.
 */
async function heldWork(dir: string): Promise<string> {
  const listed = await gitIn(dir, ["submodule", "status", "--recursive"]);
  if (listed.code !== 0) return "";
  const held: string[] = [];
  for (const l of listed.stdout.split("\n")) {
    const m = /^([ +\-U])([0-9a-f]{40}) (\S+)/.exec(l);
    if (!m || m[1] === "-") continue;
    const status = await gitIn(join(dir, m[3]!), ["status", "--porcelain"]);
    if (status.code === 0 && status.stdout.trim() !== "") held.push(m[3]!);
  }
  if (held.length === 0) return "";
  return held.length === 1
    ? `; submodule ${held[0]} holds local or untracked changes at its pin, left as it stands`
    : `; submodules ${held.join(", ")} hold local or untracked changes at their pins, left as they stand`;
}

/**
 * THE SUBMODULES' PINS: each submodule sits at the commit the superproject records, never a newer one (`git submodule update
 * --init --recursive`, no `--remote`). A submodule that must move yet holds local or untracked changes stops the rite with
 * one line naming it, and its work stays. The returned line (empty where every pin already held) leads with `; ` and names
 * each submodule that moved, from..to in short shas.
 */
async function keepPins(dir: string): Promise<{ readonly ok: boolean; readonly line: string }> {
  const read = async (): Promise<{ code: number; entries: { mark: string; sha: string; path: string }[] }> => {
    const r = await gitIn(dir, ["submodule", "status", "--recursive"]);
    const entries = r.stdout.split("\n").flatMap((l) => { const m = /^([ +\-U])([0-9a-f]{40}) (\S+)/.exec(l); return m ? [{ mark: m[1]!, sha: m[2]!, path: m[3]! }] : []; });
    return { code: r.code, entries };
  };
  const before = await read();
  const owing = before.entries.filter((r) => r.mark !== " ");
  if (before.code !== 0 || owing.length === 0) return { ok: true, line: "" };
  const conflicted = owing.find((r) => r.mark === "U");
  if (conflicted) return { ok: false, line: `; submodule ${conflicted.path} stands in a merge conflict, so no submodule moved; settle it by hand, then run it again` };
  for (const r of owing.filter((x) => x.mark === "+")) {
    const status = await gitIn(join(dir, r.path), ["status", "--porcelain"]);
    if (status.code === 0 && status.stdout.trim() !== "") return { ok: false, line: `; submodule ${r.path} holds local or untracked changes, so it stays as it stands and no submodule moved; commit or set them aside by hand, then run it again` };
  }
  const updated = await gitIn(dir, ["submodule", "update", "--init", "--recursive"]);
  if (updated.code !== 0) return { ok: false, line: `; the submodule update refused (${updated.stderr.trim().split("\n").at(-1) || `exit ${updated.code}`}); the submodules stand as they stood` };
  const after = new Map((await read()).entries.map((r) => [r.path, r.sha] as const));
  const moved = owing.flatMap((r) => { const now = after.get(r.path) ?? r.sha; return r.mark === "-" ? [`${r.path} initialised at ${now.slice(0, 12)}`] : now === r.sha ? [] : [`${r.path} ${r.sha.slice(0, 12)}..${now.slice(0, 12)}`]; });
  return { ok: true, line: moved.length > 0 ? `; submodules kept at their pins: ${moved.join(", ")}` : "" };
}

/**
 * One vessel entry as the host's CLI line. The begin and the offer gather every lit face in the vessel, so they name none;
 * each landing names the face its tessera began under in its own arguments.
 */
export const hostEntryLine = (verb: "rite-begin" | "rite-land" | "rite-abandon" | "rite-offer" | "rite-receipts", entryArgs: Record<string, unknown>): string[] =>
  verb === "rite-abandon" ? ["rite", "land", "abandon=true", ...flagsOf(entryArgs)] : ["rite", verb.slice("rite-".length), ...flagsOf(entryArgs)];

/**
 * The standing read's CLI line: it always names a face, the operator's where one is named, else face 0 (the keep's face), so a
 * house with several faces open never reads it as `FaceNotNamed`.
 */
export const standingEntryLine = (branch: string, face?: number): string[] => hostEntryLine("rite-receipts", { rite: "kukulu", branch, face: face ?? 0 });

/**
 * THE BEGIN THAT STANDS, from the vessel's `rite receipts rite=kukulu` answer: its `standing` entries (each naming its face and
 * ordinal), its raw `pending` debt, the resting `offer` and that offer's `offerBase`. An answer missing any of the four refuses
 * `kukulu-standing-unshaped`: the rite reads the debt whole or not at all.
 */
export function standingOf(output: Record<string, unknown>, branch: string): StandingAnswer {
  const entries = (v: unknown): Array<Record<string, unknown>> => (Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => typeof x === "object" && x !== null) : []);
  const image = (r: Record<string, unknown>): { image?: string } => (typeof r["image"] === "string" ? { image: r["image"] } : {});
  const missing = [
    ...(Array.isArray(output["standing"]) ? [] : ["standing"]),
    ...(Array.isArray(output["pending"]) ? [] : ["pending"]),
    ...(Array.isArray(output["offer"]) || output["offer"] === null ? [] : ["offer"]),
    ...(typeof output["offerBase"] === "string" || output["offerBase"] === null ? [] : ["offerBase"]),
  ];
  if (missing.length > 0) {
    return { ok: false, code: STANDING_UNSHAPED, message: `${STANDING_UNSHAPED}: the vessel's kūkulu receipts on ${branch} name no ${missing.join(", ")}; raise the vessel on this checkout's image and read it again (\`lares rite receipts rite=kukulu branch=${branch}\`)` };
  }
  const begins = entries(output["standing"]).map((s) => ({ face: String(s["face"]), ...(Number.isSafeInteger(s["ordinal"]) ? { ordinal: s["ordinal"] as number } : {}), tessera: String(s["tessera"]), head: String(s["head"]), ...image(s) }));
  const pending = entries(output["pending"]).map((p) => ({ tessera: String(p["tessera"]), group: String(p["group"]), head: String(p["head"]), ...image(p), ...(typeof p["face"] === "string" ? { face: p["face"] } : {}) }));
  const offer = Array.isArray(output["offer"]) ? entries(output["offer"]).map((v) => ({ ...(typeof v["face"] === "string" ? { face: v["face"] } : {}), group: String(v["group"]), branch: String(v["branch"]), head: String(v["head"]), image: String(v["image"]) })) : null;
  return { ok: true, begins, pending, offer, offerBase: output["offerBase"] as string | null };
}

/** The refusal a standing answer missing one of its four readings answers. */
export const STANDING_UNSHAPED = "kukulu-standing-unshaped";

/**
 * The founding record beside the seed the image offers, through the host's one seed read (`../seed-offered.ts`, the read
 * `lares vessel floor seed` prints): the seed from this checkout's genesis dir (the shim builds the image from this clean
 * checkout, and the image carries that dir at `/app/genesis`), the record's digests from the vessel's own floor status (it
 * answers them charter-free). Null where either does not read. Reads only.
 */
const hostSeedOffer = hostSeedOfferPort({
  genesisDir: join(CHECKOUT, "genesis"),
  record: async () => {
    const status = await cliVerb(["vessel", "floor", "status"]);
    return status.ok ? foundingRecordFromStatus(status.output, "the vessel's floor status names no founding record") : { unread: status.message };
  },
});

/** The words of a spent line's refill: `lares lei kui` with the spent lei's own returns and the face (or every open face), naming no cid. */
export const refillArgs = (req: RefillReq, returns: number | null): string[] =>
  ["lei", "kui", `rite=${req.rite}`, `branch=${req.branch}`, `returns=${returns === null ? "<n>" : String(returns)}`, ...(req.face !== undefined ? [`face=${req.face}`] : req.all === true ? ["all=true"] : [])];

/** The returns the spent line carried, read off `lei show` (one face's `lei`, or the first spent face's); null where none reads. */
async function spentReturns(req: RefillReq): Promise<number | null> {
  const shown = await cliVerb(["lei", "show", `rite=${req.rite}`, `branch=${req.branch}`, ...(req.face !== undefined ? [`face=${req.face}`] : [])]);
  if (!shown.ok) return null;
  const lines = Array.isArray(shown.output["faces"]) ? (shown.output["faces"] as Array<{ lei?: { returns?: unknown } }>).map((f) => f.lei) : [shown.output["lei"] as { returns?: unknown } | undefined];
  const found = lines.find((l) => typeof l?.returns === "number");
  return found ? Number(found.returns) : null;
}

/**
 * Whether a kukulu lei stands on the line with a return left, read off `lei show` (one face's `lei`, or any lit face's); null
 * where the line reads no answer (no vessel stands, or the door refused), so the rite goes on as it did.
 */
async function hostLeiStands(branch: string, face?: number): Promise<boolean | string | null> {
  const shown = await cliVerb(["lei", "show", "rite=kukulu", `branch=${branch}`, ...(face !== undefined ? [`face=${face}`] : [])]);
  return shown.ok ? leiReading(shown.output) : null;
}

/** The fewest returns any lit face's standing kukulu lei holds left on the line; null where none reads. */
async function hostLeiLeft(branch: string, face?: number): Promise<number | null> {
  const shown = await cliVerb(["lei", "show", "rite=kukulu", `branch=${branch}`, ...(face !== undefined ? [`face=${face}`] : [])]);
  return shown.ok ? leiLeftOf(shown.output) : null;
}

/** The returns left a `lei show` answer names: the fewest across the faces whose lei stands; null where none stands. */
export function leiLeftOf(output: Record<string, unknown>): number | null {
  const lines = Array.isArray(output["faces"]) ? (output["faces"] as Array<{ lei?: unknown }>).map((f) => f.lei) : [output["lei"]];
  const left = lines.flatMap((l) => (typeof l === "object" && l !== null && (l as { standing?: unknown }).standing === true && Number.isSafeInteger((l as { returnsLeft?: unknown }).returnsLeft) ? [(l as { returnsLeft: number }).returnsLeft] : []));
  return left.length === 0 ? null : Math.min(...left);
}

/** One `lei show` answer read into what the rite needs: see `hostLeiStands`. */
export function leiReading(output: Record<string, unknown>): boolean | string | null {
  const lines = Array.isArray(output["faces"]) ? (output["faces"] as Array<{ lei?: unknown }>).map((f) => f.lei) : [output["lei"]];
  const read = lines.filter((l): l is { standing?: unknown; returnsLeft?: unknown; refusal?: unknown } => typeof l === "object" && l !== null);
  if (read.length === 0) return null;
  if (read.some((l) => l.standing === true && Number(l.returnsLeft ?? 0) > 0)) return true;
  // None stands with a return left: carry the refusal code through. Only where every face reads `absent` does the line read absent;
  // else the first cause that is not absence names the line (a spent or forked line is not an unstrung one).
  const causes = read.map((l) => (l.standing === true ? "returns-spent" : typeof l.refusal === "string" ? l.refusal : null));
  if (causes.every((c) => c === null)) return null;
  return causes.find((c) => c !== null && c !== "absent") ?? "absent";
}

/**
 * THE INLINE REFILL: a rite stopped on a spent lei asks the person at a real terminal (stdin and stdout both) whether to string the
 * same returns again under their route, then runs the checkout shim's own `lei kui` (the hand door, under a pūlama or none). A pipe or
 * an AI seat is asked nothing and reads the plain line.
 */
export function hostRefill(ask: (q: string) => Promise<boolean>, run: (argv: readonly string[]) => Promise<number>, tty: () => boolean, readReturns: (req: RefillReq) => Promise<number | null> = spentReturns): RefillPort {
  return async (req) => {
    const returns = req.returns ?? await readReturns(req);
    const argv = refillArgs(req, returns);
    const remedy = `lares ${argv.join(" ")}`;
    if (returns === null || !tty()) return { strung: false, remedy };
    const question = req.absent === true
      ? `no ${req.rite} lei stands on ${req.branch}; string a ${req.rite} lei (${returns} returns ${req.all === true ? "per lit face" : `as ${faceWho(Number(req.face))}`}) under this passphrase?`
      : `the ${req.rite} lei for ${req.branch} is spent; string ${returns} more under your route?`;
    if (!(await ask(question))) return { strung: false, remedy };
    return { strung: (await run(argv)) === 0, remedy };
  };
}

const liveRefill: RefillPort = hostRefill(
  // A CTRL+C at the refill's question reads as no: nothing strung, nothing spent, and the refusal names the plain line.
  (q) => new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stderr });
    rl.once("SIGINT", () => { rl.close(); process.stderr.write("\n"); resolve(false); });
    rl.question(`${q} [y/N] `, (a) => { rl.close(); resolve(/^y(es)?$/i.test(a.trim())); });
  }),
  (argv) => new Promise((resolve) => { const c = spawn(join(CHECKOUT, "tools", "lares-container.sh"), [...argv], { stdio: "inherit" }); c.once("error", () => resolve(127)); c.once("close", (code) => resolve(code ?? 1)); }),
  () => process.stdin.isTTY === true && process.stdout.isTTY === true,
);

/**
 * The image the vessel stands from at the rite's start, read from the docker CLI (reads only): the image ref the shim reads
 * (`LARES_IMAGE`, else `lares-surface:local`), its revision label and id. Null where docker answers nothing.
 */
const readPriorImage = (): Promise<PriorImage | null> => new Promise((resolve) => {
  const ref = (process.env["LARES_IMAGE"] ?? "").trim() || "lares-surface:local";
  execFile("docker", ["image", "inspect", "--format", '{{.Id}}|{{ index .Config.Labels "org.opencontainers.image.revision" }}', ref], { encoding: "utf8" }, (err, stdout) => {
    if (err) return resolve(null);
    const [id = "", revision = ""] = stdout.trim().split("|");
    resolve(id === "" ? null : priorImageRef(ref, revision.replace(/[^0-9a-z-]/g, ""), id));
  });
});

/**
 * Whether an image stands on this host by its digest, read as the shim and the running container read it (`{{.Id}}`): true where
 * the inspect names that digest, false where the daemon answers "No such image", null where the read fails any other way.
 */
export const readImageStands = (digest: string): Promise<boolean | null> => new Promise((resolve) => {
  execFile("docker", ["image", "inspect", "--format", "{{.Id}}", digest], { encoding: "utf8" }, (err, stdout, stderr) => {
    if (!err) return resolve(stdout.trim() === digest);
    resolve(/no such image/i.test(String(stderr)) ? false : null);
  });
});

/** THE PERMANENT MARK's file: `$LARES_HOUSE/config/kukulu-permanent.json` (the house config bind, /lar/config in the vessel); null where no house names one. */
export function permanentMarkPath(env: Readonly<Record<string, string | undefined>> = process.env): string | null {
  const envFile = surfaceEnvPath(env);
  let text: string | null = null;
  try { text = envFile === null ? null : readFileSync(envFile, "utf8"); } catch { text = null; }
  const house = envValue("LARES_HOUSE", env, text);
  return house.startsWith("/") ? markPathOf(house) : null;
}

/** The permanent mark as this house's file holds it (`../rite-kukulu-mark.ts`); null where none rests or none reads. */
export const readPermanentMark = (path: string | null = permanentMarkPath()): PermanentMark | null => readMarkAt(path);

/** Write this house's permanent mark whole; a house none names refuses, naming the cure. */
export function writePermanentMark(mark: PermanentMark, path: string | null = permanentMarkPath()): void {
  if (path === null) throw new Error("no LARES_HOUSE names the house config, so the mark rests nowhere: set LARES_HOUSE in ~/.lares/lares-surface.env");
  writeMarkAt(path, mark);
}

/** The build stamp a tree carries: the source digest its dist was built from (tools/stamp-build.mjs); null where none stands. */
export function stampOf(tree: string): string | null {
  try { return readFileSync(join(tree, "node_modules", ".lares-build", "source-digest"), "utf8").trim() || null; } catch { return null; }
}

/**
 * THE FRESH STEP'S HOST HANDS (`../rite-fresh.ts`): the stamp this process's own tree carries against the checkout's source digest,
 * `pnpm run build:host` in the checkout (its words on stderr, so the answer the hand reads stays the last stdout line), the release
 * `cli/current` names, and the same rite line again from the tree stamped for the head.
 */
function hostFreshDeps(say: (line: string) => void): FreshDeps {
  return {
    handedFor: (process.env[FRESH_ENV] ?? "").trim(),
    running: builtRoot,
    checkout: CHECKOUT,
    digest: async () => {
      const tool = join(CHECKOUT, "tools", "stamp-build.mjs");
      if (!existsSync(tool)) return null;
      const { sourceDigest } = await import(pathToFileURL(tool).href) as { sourceDigest(dir: string): string };
      return sourceDigest(join(CHECKOUT, "packages"));
    },
    stampOf,
    // `CI` keeps the install from stopping at a prompt no hand answers.
    build: () => buildHost(CHECKOUT, (args) => new Promise((resolve) => {
      const child = spawn("pnpm", [...args], { stdio: ["ignore", 2, 2], env: { ...process.env, CI: "true" } });
      child.once("error", () => resolve(127));
      child.once("close", (code) => resolve(code ?? 1));
    })),
    release: () => {
      const house = hostHouseRoot();
      if (!house.startsWith("/")) return null;
      try { return realpathSync(join(house, "cli", "current")); } catch { return null; }
    },
    reexec: (tree, head) => new Promise((resolve) => {
      // The fresh run answers on this process's own stdio; a Ctrl+C reaches it on the terminal, and this one waits for its end.
      const hold = (): void => {};
      process.on("SIGINT", hold);
      const child = spawn(process.execPath, [join(tree, "packages", "lares-cli", "bin", "lares.mjs"), ...process.argv.slice(2)], { stdio: "inherit", env: { ...process.env, [FRESH_ENV]: head } });
      const done = (code: number): void => { process.off("SIGINT", hold); resolve(code); };
      child.once("error", () => done(127));
      child.once("close", (code, signal) => done(code ?? (signal === "SIGINT" ? INTERRUPTED : 1)));
    }),
    say,
  };
}

/** The host's ports: git in this checkout, this CLI again for a vessel entry (the bridge forwards it), and the checkout's shim. */
function hostPorts(shim: string, say: (line: string) => void): RitePorts {
  return {
    refill: liveRefill,
    leiStands: hostLeiStands,
    leiLeft: hostLeiLeft,
    prior: readPriorImage,
    board: async () => { const r = liveBoardReaders(CHECKOUT, process.env["LAR_ROOT"] ?? ""); return readBoard(r.houseRoot === "" ? { ...r, houseRoot: "\0" } : r); },
    seedOffer: (head) => hostSeedOffer(head).catch(() => null),   // a read-only line never stops the rite
    sync: () => syncCheckout(CHECKOUT),
    fresh: (head) => freshRite(head, hostFreshDeps(say)),
    checkout: async () => ({ head: await git(["rev-parse", "HEAD"]), branch: await git(["rev-parse", "--abbrev-ref", "HEAD"]) }),
    stage: (target) => stageShim(shim, target),
    raise: (revision, keeper, digest) => runShim(shim, ["rebuild", `at=${revision}`, "keep-after-landing=true", ...(keeper ? [`keeper-to=${keeper.to}`] : []), ...(digest ? [`digest=${digest}`] : [])]),
    // THE KEEPER MOVE: the shim stands the successor and prints one JSON line naming its key and closure.
    keeperStand: async () => {
      const line = await shimRead(shim, ["keeper-stand"]);
      try {
        const read = JSON.parse(line ?? "null") as { to?: unknown; closure?: unknown } | null;
        return read !== null && typeof read.to === "string" && /^[0-9a-f]{64}$/.test(read.to) && typeof read.closure === "string" && /^sha256:[0-9a-f]{64}$/.test(read.closure) ? { to: read.to, closure: read.closure } : null;
      } catch { return null; }
    },
    // THE COMMIT THE KUKULU LEI LICENSES: the shim's guards, then the keeper rests it; its lines name any refusal.
    keeperLeiSpend: async (revision, branch) => (await runShim(shim, ["pulama", "name-successor", revision, `lei=${branch}`])) === 0,
    // THE PRE-RAISE IMAGE ADMISSION (trust in the image alone, never a face): with no terminal the shim's `pulama admit` admits the tag's image under the kukulu lei's keeper half, on this raise's one return.
    admitByLei: async () => (await runShim(shim, ["pulama", "admit"])) === 0,
    tty: () => process.stdin.isTTY === true && process.stdout.isTTY === true,
    entry: (verb, entryArgs) => cliVerb(hostEntryLine(verb, entryArgs)),
    standing: async (branch, face) => {
      // THE RITE STANDS ON THE HOST WITH LAR_ROOT UNSET, so its custody ask rides the house door the bridge seats (house-door.ts),
      // never a socket path derived from a root this process names none of; a door that refuses leaves the standing read to name it.
      const seated = await seatHouseDoor({
        argv: ["rite", "kukulu"],
        composeFile: process.env["LARES_COMPOSE_FILE"]?.trim() || join(CHECKOUT, "docker-compose.surface.yml"),
        house: hostHouseRoot(),
        env: bridgeEnv(),
      });
      if (!("refused" in seated)) await sendCustodyFrame({ op: "custody" });
      const read = await cliVerb(standingEntryLine(branch, face));
      return read.ok ? standingOf(read.output, branch) : read;
    },
    ranImage: () => shimRead(shim, ["vessel-image"]),
    imageStands: readImageStands,
    // The vessel's breath remains diagnostic; custody completion supplies readiness.
    breath: async () => { const read = await cliVerb(["vessel", "breath"]); return read.ok ? breathOf(read.output) : null; },
    // Another program's git sends no notice as it leaves, so the rite looks again after a pause: the board it reads decides, never the pause.
    pace: () => restOnDoor(DOOR_LOOK_PACE_MS, ""),
    // THE PERMANENT MARK: written at par, read by the next run's supersede.
    markPermanent: async (mark) => writePermanentMark(mark),
    permanent: async () => readPermanentMark(),
    // THE KEEP AFTER THE LANDING: the raise defers the keep a down left owed (`keep-after-landing=true`), and the rite runs it here.
    keepOwed: () => runShim(shim, ["keep-owed"]),
    // THE LAG AFTER THE RAISE: read in the vessel that stands; a household's canon follows the head through the vessel's floor cut.
    floorCard: async () => { const read = await cliVerb(["vessel", "floor", "status"]); const card = read.ok ? read.output["card"] as { title?: unknown } | undefined : undefined; return typeof card?.title === "string" ? { title: card.title } : null; },
    // THE READ-BACK: a get of one known title; the answer names the tiddler, or null where the face holds none.
    say,
  };
}

/** git in one directory, clear of any hook's own git env; never throws. */
const gitIn = (dir: string, argv: readonly string[], extraEnv?: Readonly<Record<string, string>>): Promise<GitAnswer> => new Promise((resolve) => {
  const env = { ...process.env };
  for (const k of ["GIT_DIR", "GIT_WORK_TREE", "GIT_COMMON_DIR", "GIT_INDEX_FILE"]) delete env[k];
  Object.assign(env, extraEnv);
  execFile("git", ["-C", dir, ...argv], { encoding: "utf8", env, maxBuffer: 256 * 1024 * 1024 }, (err, stdout, stderr) => {
    const code = err === null ? 0 : typeof (err as { code?: unknown }).code === "number" ? (err as { code: number }).code : 1;
    resolve({ code, stdout, stderr });
  });
});

/**
 * The workspace's directory as the host reads it: under a named house root, the one the vessel half reads too
 * (`<root>/workspaces/<name>`); beside the container house, the pair LARES_WORKSPACES names (the environment, else the
 * operator's surface env file), the same pairs the shim binds at `/lar/workspaces/<name>`.
 */
function hostWorkspaceDir(name: string): string {
  if ((process.env["LAR_ROOT"] ?? "").trim() !== "") return keepWorkspaceDir(name);
  const envFile = surfaceEnvPath(process.env);
  let text: string | null = null;
  try { text = envFile === null ? null : readFileSync(envFile, "utf8"); } catch { text = null; }
  return workspaceFromPairs(name, envValue("LARES_WORKSPACES", process.env, text));
}

/**
 * The house root as the host reads it: under a named house root, that root; beside the container house, the LARES_HOUSE the
 * shim binds (the environment, else the operator's surface env file).
 */
function hostHouseRoot(): string {
  if ((process.env["LAR_ROOT"] ?? "").trim() !== "") return larHouseRoot();
  const envFile = surfaceEnvPath(process.env);
  let text: string | null = null;
  try { text = envFile === null ? null : readFileSync(envFile, "utf8"); } catch { text = null; }
  return envValue("LARES_HOUSE", process.env, text);
}

/** The whole keep rite on the host (`rite keep`): the guard, the vessel half as an entry, the sessions' push, each tree's push, then the landing. */
async function runKeepHost(args: ParsedArgs): Promise<number> {
  let plan: ReturnType<typeof keepPlan>;
  try { plan = keepPlan(args); }
  catch (err) {
    if (err instanceof RiteUsage) return refuseUsage(args, "rite", helpLines("rite"), err.message);
    throw err;
  }
  if ((process.env[VESSEL_IMAGE_ENV] ?? "").trim() !== "") {
    const message = "keep-host-half-in-vessel: the keep's host half commits and pushes the workspace and the owner trees with the host's git; run `lares rite keep` on the host, where the bridge reaches the vessel half (`lares rite keep-cut`) as an entry";
    emitAnswer(args, { ok: false, error: { code: "keep-host-half-in-vessel", message }, human: () => console.error(`lares rite: ${message}`) }, `lares rite: ${message}`);
    return 2;
  }
  // `if-due=true` with no workspace named reads the house config's keep workspace; a config naming none keeps nothing, and says so.
  const workspace = plan.workspace ?? configuredKeepWorkspace();
  if (workspace === null) {
    const data = { rite: "keep", due: false, workspace: null, why: "no keep workspace named (LARES_KEEP_WORKSPACE, or one LARES_WORKSPACES pair)" };
    emitAnswer(args, { ok: true, data, human: () => console.error(`keep: ${data.why}; nothing kept`) }, `keep: ${data.why}; nothing kept`);
    return 0;
  }
  const ports: KeepHostPorts = {
    workspaceDir: hostWorkspaceDir,
    entry: (verb, entryArgs) => cliVerb(["rite", verb, ...flagsOf(entryArgs)]),
    leiShow: (branch, face) => cliVerb(["lei", "show", "rite=keep", `branch=${branch}`, ...(face !== undefined ? [`face=${face}`] : [])]),
    // THE TREES as the host's disk holds them; a house root the host reads nowhere holds none, and the keep names none unbacked.
    trees: () => { const root = hostHouseRoot(); return root === "" ? [] : keepTreesOf(root); },
    git: gitIn,
    say: (line) => console.error(line),
    // THE SHORE'S FLUSH BEFORE THE CUT rides the hand door that stands (daemon and active wiki alone); no reach widens for it.
    flush: shoreFlushEntry,
    // The down path's `if-due=true` keep asks nobody; a keep the operator runs by hand offers a spent lei's refill.
    ...(plan.ifDue === true ? {} : { refill: liveRefill }),
  };
  const out = await riteKeepHost(ports, { ...plan, workspace });
  const refusal = String(out.data["refusal"] ?? "keep-stopped");
  const keepSaid = String(out.data["message"] ?? "the keep rite did not complete");
  emitAnswer(args, out.code === 0
    ? { ok: true, data: out.data, human: () => console.log(JSON.stringify(out.data)) }
    : { ok: false, data: out.data, error: { code: refusal, message: keepSaid }, human: () => console.log(JSON.stringify(out.data)) },
  out.code === 0 ? "lares rite keep: kept" : `lares rite keep: ${keepSaid}`);
  return out.code === 0 ? 0 : exitFor(refusal);
}

/**
 * `rollback=` alone stands the image that ran before; `rollback=<rev>` an older revision's image (its kept tag, or a build
 * from that commit with no checkout move). Absent, the rite runs forward.
 */
export function rollbackOf(args: ParsedArgs): { readonly rollback?: true | string } {
  const word = typeof args.options["rollback"] === "string" ? args.options["rollback"].trim() : undefined;
  if (word !== undefined && word !== "") {
    if (!/^[A-Za-z0-9._/@^~][A-Za-z0-9._/@^~-]*$/.test(word)) throw new RiteUsage("rollback= takes a revision (a commit, or a kept image's 12 hex), or nothing for the image that ran before");
    return { rollback: word };
  }
  // `rollback` takes a value (its carrier states no `kind/switch`), so `rollback=true` refuses at the dispatcher; the empty word names the image before.
  return word === "" ? { rollback: true } : {};
}

export async function cmdRite(args: ParsedArgs): Promise<number> {
  if (isKukulu(args.positional[0])) {
    // THE RITE NEEDS THE CONTAINER HOUSE: the shim rebuilds an image and raises a container, and a native house holds neither.
    // The same two files the host bridge reads: the checkout's shim, and the operator's surface env.
    const shim = join(CHECKOUT, "tools", "lares-container.sh"), envFile = join(homedir(), ".lares", "lares-surface.env");
    if ((process.env["LAR_ROOT"] ?? "").trim() !== "" || !existsSync(shim) || !existsSync(envFile)) {
      const message = "rite-needs-the-container-house: kūkulu rebuilds the vessel's image and raises its container through the host shim; run it on the host, with LAR_ROOT unset, where ~/.lares/lares-surface.env and tools/lares-container.sh stand";
      emitAnswer(args, { ok: false, error: { code: "rite-needs-the-container-house", message }, human: () => console.error(`lares rite: ${message}`) }, `lares rite: ${message}`);
      return 2;
    }
    const branch = typeof args.options["branch"] === "string" && args.options["branch"].trim() !== "" ? args.options["branch"].trim() : undefined;
    const faceWord = typeof args.options["face"] === "string" ? args.options["face"].trim() : undefined;
    if (faceWord !== undefined && !/^(?:0|[1-9][0-9]*)$/.test(faceWord)) throw new RiteUsage("face= takes a whole persona index from 0");
    const rite = () => riteKukulu(hostPorts(shim, (line) => console.error(line)), { ...(branch === undefined ? {} : { branch }), ...(faceWord === undefined ? {} : { face: Number(faceWord) }), ...rollbackOf(args) });
    // kūkulu's own begun/resume record keeps a second hand from spending the same intent twice; no wave lock wraps it.
    const out = await rite();
    // THE RITE HANDED TO THE HEAD'S CODE: the fresh run already spoke its answer on this stdio, so this one speaks none after it.
    if (out.data["handed"] === true) return out.code;
    const kukuluMessage = "the kūkulu rite did not complete; the lines above name where it stopped";
    const settled = out.data["awaits"] === "hand" ? `lares rite kukulu: the house waits on your hand: ${String(out.data["hand"])} on a terminal` : out.data["awaits"] === "unlock" ? "lares rite kukulu: the house stands; the landing waits on the unlock" : "lares rite kukulu: the house stands";
    emitAnswer(args, out.code === 0
      ? { ok: true, data: out.data, human: () => console.log(JSON.stringify(out.data)) }
      : { ok: false, data: out.data, error: { code: String(out.data["refusal"] ?? `rite-stopped-at-${String(out.data["stopped"] ?? "landing")}`), message: kukuluMessage }, human: () => console.log(JSON.stringify(out.data)) },
    out.code === 0 ? settled : `lares rite kukulu: ${kukuluMessage}`);
    // One read-only line where the guest MemPalace reads pending, on stderr so the rite's answer stays whole.
    const pending = out.code === 0 ? guestPendingLine() : null;
    if (pending !== null) console.error(pending);
    return out.code;
  }
  const sub = args.positional[0];
  if (sub === "keep") return runKeepHost(args);
  if (sub === "keep-cut") return runKeepCut(args);
  if (sub === "tend") return riteTend(args);
  if (sub === "mempalace") return riteMempalace(args);
  let plan: RitePlan;
  try { plan = ritePlan(args); }
  catch (err) {
    if (err instanceof RiteUsage) return refuseUsage(args, "rite", helpLines("rite"), err.message);
    throw err;
  }
  return runRiteVerb(args, plan);
}
