/**
 * rite-keep-host — the keep rite's host half: each owner tree that names an `origin` pushes there, this device's Claude Code
 * sessions go into the operator's backup repo, and the tessera lands at the cut the vessel spent a return over.
 *
 * git runs on the host, so the pushes, and the commit belong here, as kūkulu's shim verbs do. The rite runs in one
 * order:
 *
 *   1. the guard     the workspace (a clone of the operator's private backup repo) stands as a repo at its top, on a branch
 *                    with a remote, and nothing in it stands changed outside this device's `devices/<name>-<id8>/`. A guard
 *                    that refuses spends nothing and pushes nothing
 *   2. the sessions  ON THE HOST: this device's sessions mirror into `devices/<name>-<id8>/` (`./keep-sessions.ts`), and the
 *                    secret scan reads the mirror, a compressed transcript by its own bytes; a secret-shaped file stays out of
 *                    the commit, in place
 *   3. keep-cut      first the shore's flush (`lares shore flush`, through the bridge), then IN THE VESSEL the vessel half
 *                    (`rite-keep.ts`): the lei's return at the cut across the backed trees, the guest half
 *   4. the return    sessions that moved over standing trees spend a return of their own (`rite begin` at the cut, IN THE
 *                    VESSEL), unless a keep tessera already waits unlanded at that cut
 *   5. the sessions' push  `git add devices/<name>-<id8>`, ONE commit `keep <cut>` under the keep's own neutral name
 *                    ({@link KEEP_AUTHOR}), fetch, the commit built on the upstream tip from a private index, one push (again on the new tip where the tip moved). The backup repo carries devices/ alone
 *   6. the trees     each owner tree that names an `origin` and holds a commit its tracking ref lacks pushes its branch there;
 *                    a realm whose offerings fold (`refs/offerings`) its origin never heard pushes the fold there too (under
 *                    `refs/lares/offerings`, since a remote refuses a one-level ref) and lays
 *                    `refs/remotes/origin/offerings`, the peer's last-heard fold the realm's sync window reads; a tree that names
 *                    none reads UNBACKED and the keep names the cure; a push one tree refuses never stops the others
 *   7. rite-land     IN THE VESSEL, once every backed tree and the sessions stand pushed: land each keep tessera owed at the cut
 *
 * NO PUSH WITHOUT A SPENT RETURN. The keep lei lives in the vessel's store, so with the vessel down the vessel half answers
 * nothing: the rite names that (`the keep lei lives in the vessel; up, then keep`), exits non-zero, and pushes nothing.
 * `sessions: false` (`sessions=false`, or LARES_KEEP_SESSIONS=0 in the house config, `./keep-config.ts`) keeps the trees alone.
 *
 * A PUSH THAT FAILS leaves the tessera red (`landed-absent`) and names the cure: mend the remote and run the rite again; the
 * next run pushes what waits and lands every keep tessera owed at that cut.
 *
 * `if-due=true` (the call `down` makes, and the session-end hook's): every backed tree standing pushed, no keep tessera owed and
 * no session file moved, the keep stops after the vessel half: no fetch, no push, no landing, nothing spent (`due: false`).
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/seat-harness
 */
import { existsSync, lstatSync, realpathSync, statSync, rmSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { join, sep } from "node:path";
import { repoRoot } from "@lararium/mesh/node";
import { OFFERINGS_PEER_REF, heardOfferingsRef, larHearthHome, larWorkspacesHome, treeOwesPush, type KeepTree } from "@lararium/node";
import { fileChunks, secretShapesStreamed } from "./secret-scan-stream.js";
import { configuredKeepSessions } from "./keep-config.js";
import { DEVICES_DIR, SessionsRefused, mirrorSessions, readDevice, readOrMintDevice, sessionSources, type KeepDevice, type SessionSources } from "./keep-sessions.js";
import { KeepRefused, RITE_KEEP, codedMessage, keepFaceLine, keepLeiGate, keepLineName } from "./rite-keep.js";
import { RETURNS_SPENT, type RefillPort, type RiteVerbAnswer } from "./rite-kukulu.js";
import type { ShoreFlushReading } from "./shore-core.js";

// THE SECRET-SHAPE SCAN has one owner, `@lararium/mesh` (`secret-shapes.ts`): the keep's guard and the house alert's read
// redaction read the same list, so a shape added once guards both.
export {
  KEEP_SECRET_PATTERN,
  KEEP_KEY_HEADER,
  KEEP_KEY_BODY_MIN,
  KEEP_KEY_BODY_LINES,
  KEEP_KEY_LINE_MIN,
  KEEP_SECRET_ALLOW,
  secretShapes,
} from "@lararium/mesh/secret-shapes";

/**
 * THE KEEP'S OWN NAME ON ITS COMMITS: a keep's remote crosses to another machine, so its commits carry this fixed neutral author
 * and committer, never the host's ambient git identity (a name and an address that tie the sessions to one human's account). The
 * commit names it, through `-c` and the author env, so no config of the host's speaks in either.
 */
export const KEEP_AUTHOR = { name: "Lares Keep", email: "keep@lares.invalid" } as const;
const KEEP_IDENTITY: readonly string[] = ["-c", `user.name=${KEEP_AUTHOR.name}`, "-c", `user.email=${KEEP_AUTHOR.email}`];

export interface GitAnswer { readonly code: number; readonly stdout: string; readonly stderr: string }

export interface KeepHostPorts {
  /** The workspace's directory as THIS machine reads it; throws a refusal by name where none stands. */
  workspaceDir(name: string): string;
  /** One vessel entry: the vessel half (`keep-cut`), a return at the standing cut (`begin`), conferre's read (`receipts`), or a landing (`land`). */
  entry(verb: "keep-cut" | "begin" | "receipts" | "land", args: Record<string, unknown>): Promise<RiteVerbAnswer>;
  /**
   * Where this device's Claude Code sessions stand (`./keep-sessions.ts`); null keeps none. Left unseated, the house config
   * decides (`configuredKeepSessions`) and the sources read this process's own environment.
   */
  readonly sessions?: SessionSources | null;
  /**
   * The keep line as `lares lei show rite=keep branch=<name> [face=N] json=true` reads it (one `{ lei }`, or `{ faces }`),
   * asked FIRST, so a spent lei refuses in seconds, before the mirror, the scan or the flush. Absent, the vessel half decides alone.
   */
  leiShow?(branch: string, face?: number): Promise<RiteVerbAnswer>;
  /** The owner trees as the host's disk holds them (`keepTreesOf` over the host's house root). */
  trees(): readonly KeepTree[];
  /** git in `dir`; never throws. */
  git(dir: string, argv: readonly string[], env?: Readonly<Record<string, string>>): Promise<GitAnswer>;
  say(line: string): void;
  /** Where a spent keep lei is offered its refill inline (a real terminal); absent, the refusal stands and names the plain line. */
  refill?: RefillPort;
  /**
   * The shore's flush before the cut, through the hand door (`lares shore flush`): every island that mounts a disk shore. Null
   * where the door answered no reading; absent, the keep asks none.
   */
  flush?: () => Promise<ShoreFlushReading | null>;
}

/** The keep's lines over the shore's flush: what each island wrote or left. */
export function keepFlushLines(reading: ShoreFlushReading | null): string[] {
  if (reading === null) return ["keep: the shore's flush answered nothing (`lares shore flush` reads it); the keep goes on"];
  const lines = reading.islands.map((p) => !p.answered
    ? `keep: the shore's flush: ${p.island} did not answer: ${p.refusal}: ${p.why}`
    : `keep: the shore's flush: ${p.island} wrote ${p.writtenCount} owed carrier(s)${p.unwrittenCount > 0 ? `; ${p.unwrittenCount} left unwritten: ${p.unwritten.map((u) => `${String(u["state"])} ${String(u["uri"])} (${String(u["why"])})`).join("; ")}` : ""}`);
  if (reading.islands.length === 0) lines.push("keep: the shore's flush: no island mounts a disk shore");
  if (!reading.whole) lines.push("keep: those mirrors stay behind until a flush writes them, and the trees carry what the disk holds; the keep goes on");
  return lines;
}

export interface KeepHostOptions {
  readonly workspace: string; readonly face?: number; readonly ifDue?: boolean;
  /** `sessions=true` / `sessions=false`: whether the device's sessions ride this keep; unnamed, the ports and the house config decide. */
  readonly sessions?: boolean;
}
export interface KeepHostOutcome { readonly code: number; readonly data: Record<string, unknown> }

/** A refusal the host half raises by name; the message carries the cure. */
class HostRefused extends Error {
  constructor(readonly code: string, message: string, readonly extra: Record<string, unknown> = {}) { super(codedMessage(code, message)); }
}

/** A secret-shaped match by its FAMILY name alone: no character of the secret itself ever prints (a secret never transcludes). */
function shapeFamily(raw: string): string {
  if (raw.startsWith("sk-ant-")) return "anthropic-key";
  if (/^gh[pousr]_/.test(raw) || raw.startsWith("github_pat_")) return "github-token";
  if (raw.startsWith("AKIA")) return "aws-access-key";
  if (raw.startsWith("xox")) return "slack-token";
  if (/PRIVATE KEY/.test(raw)) return "private-key";
  if (/secret_access_key|SecretAccessKey/i.test(raw)) return "aws-secret-key";
  return "secret-shaped";
}

const under = (path: string, place: string): boolean => path === place || path.startsWith(`${place}/`);

/** The paths `git status` names as changed, staged or untracked: both names of a rename or a copy. */
function changedPaths(porcelainZ: string): string[] {
  const parts = porcelainZ.split("\0").filter((p) => p !== "");
  const out: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    const entry = parts[i]!, xy = entry.slice(0, 2);
    out.push(entry.slice(3));
    if (xy.includes("R") || xy.includes("C")) out.push(parts[++i] ?? "");
  }
  return out;
}

/**
 * The directory one workspace name binds to in a LARES_WORKSPACES value (`;`-separated `<name>=<dir>` pairs, as the shim reads
 * them), or a refusal by name: the host half finds the very directory the shim binds at `/lar/workspaces/<name>`.
 */
export function workspaceFromPairs(name: string, configured: string): string {
  for (const pair of configured.split(";")) {
    const at = pair.indexOf("=");
    if (at > 0 && pair.slice(0, at).trim() === name) {
      const dir = pair.slice(at + 1).trim();
      if (dir.startsWith("/")) return dir;
    }
  }
  throw new KeepRefused("keep-workspace-unnamed-on-host", `LARES_WORKSPACES names no directory for the workspace "${name}" on this host; name it there (\`${name}=<dir>\`, in the environment or ~/.lares/lares-surface.env)`);
}

const within = (child: string, parent: string): boolean => child === parent || child.startsWith(parent.endsWith(sep) ? parent : parent + sep);
const real = (p: string): string | null => { try { return realpathSync(p); } catch { return null; } };

/**
 * The bound directory a workspace name resolves to under a named house root (`<root>/workspaces/<name>`), or a refusal by name:
 * the grammar, the binding, then where it resolves. The sessions it holds stay out of the hearth and out of the checkout.
 */
export function keepWorkspaceDir(name: string): string {
  keepLineName(name);
  const bound = join(larWorkspacesHome(), name);
  const dir = real(bound);
  if (dir === null || !lstatSync(dir).isDirectory()) throw new KeepRefused("keep-workspace-unbound", `the workspace "${name}" stands unbound (no directory at ${bound}); bind it at \`up\` (\`workspace=${name}=<dir>\`, or LARES_WORKSPACES)`);
  const hearth = real(larHearthHome()) ?? larHearthHome(), checkout = real(repoRoot) ?? repoRoot;
  if (within(dir, hearth)) throw new KeepRefused("keep-workspace-refused", `the workspace "${name}" resolves inside the hearth (${dir})`);
  if (within(dir, checkout)) throw new KeepRefused("keep-workspace-refused", `the workspace "${name}" resolves inside the checkout (${dir}); the sessions it holds never rest in a tracked tree`);
  return dir;
}

/**
 * The entry codes that read as no vessel answering at all: the entry reached nothing (`rite-entry-unreached`), or reached a store
 * with no standing daemon. The keep lei rests in that vessel's store, so none of these spends a return.
 */
export const KEEP_VESSEL_UNREACHED: ReadonlySet<string> = new Set(["rite-entry-unreached", "hand-store-no-daemon", "daemon-unreachable"]);
export const KEEP_VESSEL_DOWN = "the keep lei lives in the vessel; up, then keep";


export async function riteKeepHost(ports: KeepHostPorts, opts: KeepHostOptions): Promise<KeepHostOutcome> {
  const name = opts.workspace;
  const base: Record<string, unknown> = { rite: RITE_KEEP, workspace: name };
  // THE FACE: the one the line names rides the cut; naming none, the vessel half acts as the keep's face and names it, and
  // every entry after the cut rides the face the cut acted as.
  let face: { face?: number } = opts.face === undefined ? {} : { face: opts.face };
  let stage = "guard";
  try {
    const dir = ports.workspaceDir(name);
    // THE DEVICE'S SESSIONS: on unless the line, the ports or the house config say otherwise. The identity reads (or mints)
    // before the guard, so the guard knows the one device dir it allows.
    const sessionsOn = opts.sessions ?? (ports.sessions !== undefined ? ports.sessions !== null : configuredKeepSessions());
    const sources = ports.sessions === null ? null : (ports.sessions ?? sessionSources());
    let device: KeepDevice | null = null;
    if (sources !== null) { if (sessionsOn) device = readOrMintDevice(sources); else { try { device = readDevice(sources); } catch { device = null; } } }
    // Where the mirror rests, the device dir stands as this keep's; where it does not, the dir counts only if the workspace already holds it.
    const devRel = device === null || (!sessionsOn && !existsSync(join(dir, DEVICES_DIR, device.dir))) ? null : `${DEVICES_DIR}/${device.dir}`;
    const allowed = devRel === null ? "nothing" : `${devRel}/`;
    const git = async (argv: readonly string[], refusal?: string, at: string = dir): Promise<string> => {
      const r = await ports.git(at, argv);
      if (r.code !== 0 && refusal !== undefined) throw new HostRefused(refusal, `git ${argv.join(" ")} answered ${r.code}: ${r.stderr.trim() || r.stdout.trim()}`);
      return r.code === 0 ? r.stdout.trim() : "";
    };

    // ── 1. THE GUARD, before anything spends ──────────────────────────────────────────────────────────────────
    const top = await ports.git(dir, ["rev-parse", "--show-toplevel"]);
    if (top.code !== 0) throw new HostRefused("keep-workspace-not-a-repo", `the workspace "${name}" (${dir}) holds no git repo; clone the operator's private backup repo there`);
    const branch = await git(["symbolic-ref", "-q", "--short", "HEAD"]);
    if (branch === "") throw new HostRefused("keep-workspace-detached", `the workspace "${name}" stands on no branch; check one out (git -C ${dir} switch <branch>)`);
    const remote = (await git(["config", "--get", `branch.${branch}.remote`])) || "origin";
    if ((await ports.git(dir, ["remote", "get-url", remote])).code !== 0) throw new HostRefused("keep-remote-absent", `the workspace "${name}" names no remote "${remote}" for ${branch}; add the operator's repo (git -C ${dir} remote add ${remote} <url>)`);
    // The status reads raw: its first column may stand blank (` M <path>`), and a trim would eat it and the path's first letter.
    const outside = async (): Promise<string[]> => {
      const st = await ports.git(dir, ["status", "--porcelain=v1", "-z", "--untracked-files=all"]);
      if (st.code !== 0) throw new HostRefused("keep-status-unread", `git status answered ${st.code}: ${st.stderr.trim() || st.stdout.trim()}`);
      return changedPaths(st.stdout).filter((p) => !(devRel !== null && under(p, devRel)));
    };
    const before = await outside();
    if (before.length > 0) throw new HostRefused("keep-tree-unclean", `the workspace "${name}" holds changes outside ${allowed} (${before.slice(0, 5).join(", ")}${before.length > 5 ? ", …" : ""}); commit or clear them first, since a keep commits ${allowed} alone`, { outside: before });

    // ── 1b. THE KEEP LEI, before the mirror, the scan and the flush spend their minutes ────────────────────────
    if (ports.leiShow) {
      let spent = keepLeiGate(await ports.leiShow(name, opts.face), name, opts.face);
      if (spent !== null && ports.refill) {
        // A SPENT KEEP LEI OFFERS ITS OWN REFILL on a terminal; the keep goes on once strung.
        const returns = /\breturns=(\d+)/.exec(spent.message)?.[1], at = /\bface=(\d+)/.exec(spent.message)?.[1];
        const again = await ports.refill({ rite: "keep", branch: name, ...(returns ? { returns: Number(returns) } : {}), ...(at ? { face: Number(at) } : opts.face !== undefined ? { face: opts.face } : {}) });
        if (again.strung) spent = keepLeiGate(await ports.leiShow(name, opts.face), name, opts.face);
      }
      if (spent !== null) throw new HostRefused(spent.code, spent.message);
    }

    // ── 2. THE SESSIONS, on the host, before anything spends ──────────────────────────────────────────────────
    let sessionsMoved = false;
    // THE WITHHELD: a device file that reads secret-shaped stays out of the commit, in place; the rest of the keep goes on.
    const withheld: string[] = [];
    if (sources !== null && device !== null && devRel !== null) {
      if (sessionsOn) {
        // The keep a moment asks (`if-due=true`: a stop, a session's end) finds the grown transcripts by length; a keep by hand reads every byte.
        const mirrored = mirrorSessions(sources, dir, device, { byLength: opts.ifDue === true });
        for (const f of mirrored.unpacked) ports.say(`keep: the transcript ${f} did not compress; it waits for the next keep`);
      }
      // A compressed transcript reads by the bytes it unpacks to; a file that left, or a nested repo's own dir, reads as none.
      // EVERY FILE READS BY WINDOW, never whole (`secretShapesStreamed`): a transcript may unpack past the string cap.
      const hits: { rel: string; shape: string }[] = [];
      for (const rel of (await git(["ls-files", "-mo", "--exclude-standard", "-z", "--", devRel], "keep-status-unread")).split("\0").filter((p) => p !== "")) {
        const abs = join(dir, rel);
        try { if (!statSync(abs).isFile()) continue; } catch { continue; }
        const shapes = await secretShapesStreamed(rel.endsWith(".zst") ? sources.unzstdChunks(abs) : fileChunks(abs));
        if (shapes.length > 0) hits.push({ rel, shape: shapeFamily(shapes[0]!) });
      }
      for (const h of hits) withheld.push(h.rel);
      if (hits.length > 0) {
        const named = hits.slice(0, 8).map((h) => `${h.rel} (${h.shape})`).join(", ") + (hits.length > 8 ? `, … (${hits.length} files)` : "");
        ports.say(`keep: withheld from the commit, secret-shaped, left in place: ${named}; clear each at its source under ${sources.claudeHome} (the mirror follows), and a later keep carries it`);
      }
      const st = await ports.git(dir, ["status", "--porcelain=v1", "-z", "--untracked-files=all", "--", devRel]);
      if (st.code !== 0) throw new HostRefused("keep-status-unread", `git status answered ${st.code}: ${st.stderr.trim() || st.stdout.trim()}`);
      sessionsMoved = changedPaths(st.stdout).some((p) => !withheld.includes(p));
      base["sessions"] = { device: devRel, moved: sessionsMoved, ...(withheld.length > 0 ? { withheld } : {}) };
    }

    // ── 3. THE VESSEL HALF ────────────────────────────────────────────────────────────────────────────────────
    stage = "keep";
    if (ports.flush) {
      const flushed = await ports.flush();
      for (const line of keepFlushLines(flushed)) ports.say(line);
      if (flushed !== null) base["shore"] = flushed;
    }
    const cutEntry = (): Promise<RiteVerbAnswer> => ports.entry("keep-cut", { workspace: name, ...face });
    let cutRead = await cutEntry();
    if (!cutRead.ok && cutRead.code === RETURNS_SPENT && ports.refill) {
      // A SPENT KEEP LEI OFFERS ITS OWN REFILL on a terminal (the returns and the face the refusal names), then the keep goes on once.
      const returns = /\breturns=(\d+)/.exec(cutRead.message)?.[1], at = /\bface=(\d+)/.exec(cutRead.message)?.[1];
      const again = await ports.refill({ rite: "keep", branch: name, ...(returns ? { returns: Number(returns) } : {}), ...(at ? { face: Number(at) } : face.face !== undefined ? { face: face.face } : {}) });
      if (again.strung) cutRead = await cutEntry();
    }
    if (!cutRead.ok) throw new HostRefused(cutRead.code, KEEP_VESSEL_UNREACHED.has(cutRead.code) ? `${KEEP_VESSEL_DOWN} (${cutRead.message}). No return spent, and nothing pushes${sessionsMoved ? `; the sessions rest mirrored in ${devRel!}/ for the keep that follows` : ""}` : cutRead.message);
    const actedAs = cutRead.output["face"];
    if (typeof actedAs === "number" && Number.isSafeInteger(actedAs)) {
      face = { face: actedAs };
      const by = cutRead.output["faceBy"] === "keep" ? "keep" : "named";
      Object.assign(base, { face: actedAs, faceBy: by });
      if (by === "keep") ports.say(`keep: ${keepFaceLine(actedAs)}`);
    } else if (opts.face !== undefined) Object.assign(base, { face: opts.face, faceBy: "named" });
    const kept = cutRead.output["kept"] === true;
    const cut = String(cutRead.output["cut"]);
    const tessera = kept ? String(cutRead.output["tessera"]) : null;
    Object.assign(base, { cut, kept, ...(tessera !== null ? { tessera } : {}) });
    const rides = typeof cutRead.output["owed"] === "string" ? cutRead.output["owed"] : null;
    const granted = cutRead.output["granted"] === true;
    if (granted) base["granted"] = true;
    ports.say(granted ? `keep: the standing keep lei carries cut ${cut.slice(0, 16)}; nothing spent` : kept ? `keep: the vessel spent a return at cut ${cut.slice(0, 16)} (tessera ${tessera})` : rides !== null ? `keep: tessera ${rides} already spent a return at cut ${cut.slice(0, 16)}; this keep pushes and lands it` : `keep: every backed tree already stands pushed at cut ${cut.slice(0, 16)}; the vessel spent nothing`);

    // THE TREES as the host's disk holds them: each that names an origin pushes; each that names none reads unbacked.
    const trees = ports.trees();
    const unbacked = trees.filter((t) => t.origin === null);
    base["unbacked"] = unbacked.map((t) => t.rel);
    for (const t of unbacked) ports.say(`keep: ${t.rel} names no origin, so it stays unbacked; seat its private repo: git -C ${t.dir} remote add origin <url>`);
    const owing = trees.filter((t) => t.origin !== null && treeOwesPush(t));

    /** The keep tesserae conferre reads begun and never landed at this workspace and cut: each names a return already spent. */
    const owedAt = async (): Promise<string[]> => {
      const read = await ports.entry("receipts", { ...face });
      if (!read.ok) throw new HostRefused(read.code, read.message);
      const red = ((read.output["conferre"] as { red?: { tessera: string; rite: string | null; red?: string; branch?: string; head?: string }[] } | undefined)?.red ?? []);
      return red.filter((t) => t.rite === RITE_KEEP && t.red === "landed-absent" && t.branch === name && t.head === cut).map((t) => t.tessera);
    };

    // ── IF DUE: standing trees, unmoved sessions and nothing owed stop here ─────────────────────────────────────
    if (opts.ifDue === true) {
      const due = kept || sessionsMoved || owing.length > 0 || (await owedAt()).length > 0;
      base["due"] = due;
      if (!due) {
        ports.say(`keep: every backed tree stands pushed at cut ${cut.slice(0, 16)}${devRel !== null ? `, and no session file moved under ${devRel}/` : ""}; nothing spent or pushed`);
        return { code: 0, data: { ...base, committed: false, pushed: false, trees: [], landed: [], par: true } };
      }
    }

    // ── 4. THE RETURN the sessions ride where the cut spent none ──────────────────────────────────────────────
    if (granted && sessionsMoved) base["sessions"] = { device: devRel, moved: true, spent: false };
    if (!kept && !granted && sessionsMoved) {
      stage = "sessions";
      const waits = await owedAt();
      if (waits.length > 0) {
        base["sessions"] = { device: devRel, moved: true, spent: false, rides: waits[0] };
        ports.say(`keep: the sessions moved over standing trees; they ride the return tessera ${waits[0]!} spent and never landed`);
      } else {
        const begun = await ports.entry("begin", { rite: RITE_KEEP, branch: name, head: cut, ...face });
        if (!begun.ok) throw new HostRefused(begun.code, `${KEEP_VESSEL_UNREACHED.has(begun.code) ? `${KEEP_VESSEL_DOWN} (${begun.message})` : begun.message}. The sessions rest mirrored in ${devRel!}/ with no return spent, so nothing commits or pushes; with a keep lei holding a return (\`lares lei show rite=${RITE_KEEP} branch=${name}\`), run the rite again`);
        base["sessions"] = { device: devRel, moved: true, spent: true, tessera: String(begun.output["tessera"]) };
        ports.say(`keep: the sessions moved over standing trees; a return spent for them (tessera ${String(begun.output["tessera"])})`);
      }
    }

    // ── 5. THE SESSIONS' PUSH ────────────────────────────────────────────────────────────────────────────────
    stage = "commit";
    let staged = false, ahead = false;
    if (devRel !== null) {
      const gitDir = await git(["rev-parse", "--absolute-git-dir"], "keep-commit-refused");
      const index = join(gitDir, `keep-index-${randomUUID()}`);
      const env = { GIT_INDEX_FILE: index };
      const kept = [devRel, ...withheld.map((w) => `:(exclude,literal)${w}`)];
      base["committed"] = false;
      const indexed = async (args: readonly string[]): Promise<string> => {
        const result = await ports.git(dir, args, env);
        if (result.code !== 0) throw new HostRefused("keep-commit-refused", `git ${args.join(" ")} answered ${result.code}: ${result.stderr.trim()}`);
        return result.stdout.trim();
      };
      try {
        stage = "push";
        const upstream = `refs/remotes/${remote}/${branch}`;
        const local = await git(["rev-parse", "HEAD"], "keep-push-refused");
        // The device tree as it stands, committed on `parent` from the private index; a tree equal to its parent makes no commit.
        const commitOn = async (parent: string): Promise<string> => {
          await indexed(["read-tree", parent]);
          await indexed(["add", "-A", "--", ...kept]);
          const tree = await indexed(["write-tree"]);
          if (tree === await git(["rev-parse", `${parent}^{tree}`], "keep-commit-refused")) return parent;
          const made = await ports.git(dir, [...KEEP_IDENTITY, "commit-tree", tree, "-p", parent, "-m", `keep ${cut}`], { GIT_AUTHOR_NAME: KEEP_AUTHOR.name, GIT_AUTHOR_EMAIL: KEEP_AUTHOR.email });
          if (made.code !== 0) throw new HostRefused("keep-commit-refused", made.stderr.trim());
          staged = true;
          base["committed"] = true;
          return made.stdout.trim();
        };
        // The local branch follows `commit` by fast-forward alone. The shared index takes the device files first, so git reads them
        // as the commit's own; a file that moved since refuses the step, its bytes rest in the workspace, and the next keep takes them.
        const follow = async (commit: string): Promise<void> => {
          if ((await ports.git(dir, ["merge-base", "--is-ancestor", "HEAD", commit])).code !== 0) return;
          await ports.git(dir, ["add", "-A", "--", ...kept]);
          if ((await ports.git(dir, ["merge", "--ff-only", "-q", commit])).code !== 0) await ports.git(dir, ["reset", "-q", "--", devRel]);
        };
        for (;;) {
          const fetched = await ports.git(dir, ["fetch", "-q", remote]);
          if (fetched.code !== 0) {
            // The remote answers nothing: the keep commits on the local branch, and the next keep carries that commit out.
            await follow(await commitOn(local));
            throw new HostRefused("keep-push-refused", `git fetch answered ${fetched.code}: ${fetched.stderr.trim()}`);
          }
          const tip = await git(["rev-parse", "--verify", "-q", upstream]);
          let parent = tip || local;
          if (tip && (await ports.git(dir, ["merge-base", "--is-ancestor", local, tip])).code !== 0) {
            if ((await ports.git(dir, ["merge-base", "--is-ancestor", tip, local])).code === 0) parent = local;
            else {
              const merged = await ports.git(dir, ["merge-tree", "--write-tree", tip, local]);
              if (merged.code !== 0) throw new HostRefused("keep-rebase-refused", `local history conflicts with ${remote}/${branch}: ${merged.stderr.trim()}`);
              parent = await git([...KEEP_IDENTITY, "commit-tree", merged.stdout.trim(), "-p", tip, "-p", local, "-m", "keep local history"], "keep-commit-refused");
            }
          }
          const commit = await commitOn(parent);
          if (commit !== tip) {
            const push = await ports.git(dir, ["push", "-q", remote, `${commit}:refs/heads/${branch}`]);
            if (push.code !== 0) {
              await git(["fetch", "-q", remote], "keep-push-refused");
              const now = await git(["rev-parse", "--verify", "-q", upstream]);
              if (now !== tip) continue;
              throw new HostRefused("keep-push-refused", `git push answered ${push.code}: ${push.stderr.trim() || push.stdout.trim()}`);
            }
            ahead = true;
          }
          await follow(commit);
          break;
        }
      } finally { rmSync(index, { force: true }); rmSync(`${index}.lock`, { force: true }); }
    }
    Object.assign(base, { committed: staged, pushed: ahead });

    // ── 6. THE TREES: each backed tree whose tracking ref lacks its commit pushes its branch to its origin ───────
    stage = "push";
    const pushedTrees: { tree: string; pushed: boolean; refusal?: string }[] = [];
    const refusalOf = (r: GitAnswer): string => (r.stderr.trim() || r.stdout.trim()).split("\n")[0] ?? `git push answered ${r.code}`;
    const pushedFolds: { tree: string; pushed: boolean; refusal?: string }[] = [];
    const pushedHeld: { tree: string; ref: string; pushed: boolean; refusal?: string }[] = [];
    for (const t of owing) {
      if (t.head !== null && t.pushed !== t.head) {
        if (t.branch === null) pushedTrees.push({ tree: t.rel, pushed: false, refusal: "the tree stands on no branch" });
        else {
          const r = await ports.git(t.dir, ["push", "-q", "origin", `HEAD:refs/heads/${t.branch}`]);
          pushedTrees.push(r.code === 0 ? { tree: t.rel, pushed: true } : { tree: t.rel, pushed: false, refusal: refusalOf(r) });
        }
      }
      for (const held of t.held ?? []) {
        if (held.oid === held.heard) continue;
        const r = await ports.git(t.dir, ["push", "-q", "origin", `+${held.oid}:${held.ref}`]);
        const heard = r.code === 0 ? await ports.git(t.dir, ["update-ref", `refs/lares/keep-held/${held.ref.slice("refs/held/".length)}`, held.oid]) : r;
        pushedHeld.push(heard.code === 0 ? { tree: t.rel, ref: held.ref, pushed: true } : { tree: t.rel, ref: held.ref, pushed: false, refusal: refusalOf(heard) });
      }
      // THE OFFERINGS FOLD rides beside the branch: each fold re-cuts parentless, so the push forces the one ref, and the realm then
      // lays the fold its origin heard, which its sync window reads as that peer's last-heard wave.
      if (t.offerings !== null && t.offeringsHeard !== t.offerings) {
        const r = await ports.git(t.dir, ["push", "-q", "origin", `+${t.offerings}:${OFFERINGS_PEER_REF}`]);
        const heard = r.code === 0 ? await ports.git(t.dir, ["update-ref", heardOfferingsRef("origin"), t.offerings]) : r;
        pushedFolds.push(heard.code === 0 ? { tree: t.rel, pushed: true } : { tree: t.rel, pushed: false, refusal: refusalOf(heard) });
      }
    }
    base["trees"] = pushedTrees;
    if (pushedHeld.length > 0) base["held"] = pushedHeld;
    for (const p of pushedHeld) ports.say(p.pushed ? `keep: ${p.tree} carried ${p.ref} to its origin` : `keep: ${p.tree} did not carry ${p.ref} (${p.refusal!}); the other trees went on`);
    pushedTrees.push(...pushedHeld.filter((p) => !p.pushed));
    if (pushedFolds.length > 0) base["offerings"] = pushedFolds;
    for (const p of pushedFolds) ports.say(p.pushed ? `keep: ${p.tree} carried its offerings fold to its origin` : `keep: ${p.tree} did not carry its offerings fold (${p.refusal!}); the other trees went on`);
    pushedTrees.push(...pushedFolds.filter((p) => !p.pushed));
    for (const p of pushedTrees) ports.say(p.pushed ? `keep: ${p.tree} pushed to its origin` : `keep: ${p.tree} did not push (${p.refusal!}); the other trees went on`);
    const refusedTrees = pushedTrees.filter((p) => !p.pushed);
    if (refusedTrees.length > 0) throw new HostRefused("keep-push-refused", `${refusedTrees.length} tree(s) did not push: ${refusedTrees.map((p) => `${p.tree} (${p.refusal!})`).join("; ")}; no landing writes`);

    // ── 7. LAND at the cut ─────────────────────────────────────────────────────────────────────────────────────
    stage = "land";
    const owed = tessera !== null ? [tessera] : await owedAt();
    const landed: { tessera: string; par: boolean }[] = [];
    for (const t of owed) {
      const l = await ports.entry("land", { tessera: t, head: cut, ...face });
      if (!l.ok) throw new HostRefused(l.code, `the landing of tessera ${t} refused: ${l.message}`, { landed });
      landed.push({ tessera: t, par: l.output["par"] === true });
    }
    const par = landed.every((l) => l.par);
    ports.say(!staged && !ahead && pushedTrees.length === 0 && pushedHeld.length === 0 && landed.length === 0 ? `keep: every backed tree already stands pushed at cut ${cut.slice(0, 16)}; nothing committed, pushed or landed`
      : `keep: ${staged ? "sessions committed, " : ""}${ahead ? `pushed to ${remote}/${branch}, ` : ""}${pushedTrees.length} tree(s) pushed, ${pushedHeld.filter((p) => p.pushed).length} held ref(s) pushed, ${landed.length} tessera${landed.length === 1 ? "" : "e"} landed${par ? "; conferre reads par" : "; conferre reads red"}`);
    return { code: par ? 0 : 1, data: { ...base, landed, par } };
  } catch (err) {
    if (!(err instanceof HostRefused) && !(err instanceof KeepRefused) && !(err instanceof SessionsRefused)) throw err;
    const extra = err instanceof HostRefused ? err.extra : {};
    const t = base["tessera"] as string | undefined, cut = base["cut"] as string | undefined;
    // THE LANDING NAMES ITS FACE: the half rests under the face the cut acted as (the keep's face where none was named), so a
    // terminal wearing another face lands it only by naming that face.
    const at = typeof base["face"] === "number" ? ` face=${base["face"]}` : "";
    const cure = stage === "push" || stage === "land"
      ? ` ${t !== undefined ? `Tessera ${t} reads red (landed-absent)` : base["granted"] === true ? "Nothing was spent" : "Any tessera the keep owes reads red"}: mend the remote and run \`lares rite keep workspace=${name}\` again (it pushes what waits${base["granted"] === true ? "" : " and lands it"})${t !== undefined && cut !== undefined ? `, or by hand: git push, then \`lares rite land tessera=${t} head=${cut}${at}\`` : ""}.`
      : stage === "commit" && (base["sessions"] as { tessera?: string } | undefined)?.tessera !== undefined ? ` The return the sessions spent stays spent, and tessera ${(base["sessions"] as { tessera: string }).tessera} reads red until a keep lands it.` : "";
    const message = `${err.message}${cure}`;
    ports.say(`keep: ${message}`);
    return { code: 1, data: { ...base, ...extra, stopped: stage, refusal: err.code, message } };
  }
}
