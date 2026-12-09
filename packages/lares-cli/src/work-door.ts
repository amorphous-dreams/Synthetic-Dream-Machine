/**
 * work-door — the read-only door a reader on the lanai sees the writer's code through
 * (lar:///ha.ka.ba/kahua/memory/work/work-door; carrier lar:///engine.work.reads).
 *
 * One ask names one subject: a seat (its work slug, instance tag or session) or a pushed branch. A seat answers its bench's
 * diff against the base it cut from, or one file's content at a path; where the bench stands beyond this reader's reach the
 * seat's pushed branch answers through the library mirror instead, and the answer says `via: mirror`. A branch answers through
 * the mirror alone (`<library>/repos/<name>-<id>.git`, the bare clone the forge keeps; tools/forge-launch.mjs `mirrorPath`).
 *
 * THE DOOR WRITES NOTHING, by construction. An ask refuses any write-shaped arg by name before a read runs; every git word
 * passes the READ_GIT allow-list (`diff show merge-base rev-parse cat-file ls-files`), with no output flag, no config override
 * and no external diff or textconv program; a ref or a path that could carry a git option or climb out of the bench refuses
 * malformed. The git runner and the file reader ride ports a suite seams.
 */
import { createHash } from "node:crypto";
import { basename } from "node:path";
import { seatNamed, type SeatCard } from "./seat-card.js";

/** The args a read takes; every other name refuses. */
export const WORK_ARGS = ["seat", "branch", "path", "against", "max-bytes"] as const;
/** Names a write door takes (put, delete, rename and the affordances that move a record): refused by their own code. */
const WRITE_SHAPED = new Set(["text", "append", "fields", "create", "family", "way", "to", "unset", "tag-add", "tag-remove", "tags", "file", "base", "with", "replace", "set", "force", "delete", "put", "rename", "mu", "recipe", "bag"]);

/** The git words the door runs: reads alone. */
export const READ_GIT: ReadonlySet<string> = new Set(["diff", "show", "merge-base", "rev-parse", "cat-file", "ls-files"]);

export const DEFAULT_MAX_BYTES = 200_000;
const DEFAULT_BASES = ["origin/develop", "develop"] as const;

/** A refusal with the house's code leading its message. */
export class WorkRefusal extends Error {
  constructor(readonly code: string, message: string) { super(`${code}: ${message}`); this.name = "WorkRefusal"; }
}

export interface WorkAsk {
  readonly seat?: string;
  readonly branch?: string;
  readonly path?: string;
  readonly against?: string;
  readonly maxBytes: number;
}

export interface WorkGit { readonly code: number; readonly out: string; readonly err: string }

/** The reads the door needs: a suite names its own; the live ports stand in `work-door-live.ts`. */
export interface WorkPorts {
  /** Every seat card the memory stage mirrors. */
  readonly seats: () => Promise<readonly SeatCard[]>;
  /** True where the bench directory stands within this reader's reach. */
  readonly benchStands: (dir: string) => boolean;
  /** The library mirror's directory, or null where none stands. */
  readonly mirror: () => Promise<string | null>;
  /** One git word in a directory (the read allow-list stands before this runs). */
  readonly git: (cwd: string, args: readonly string[]) => Promise<WorkGit>;
  /** One file's content in a bench, its path confined beneath the bench. */
  readonly readFile: (bench: string, path: string) => Promise<string>;
}

export interface WorkAnswer {
  readonly kind: "diff" | "file";
  readonly via: "bench" | "mirror";
  readonly seat?: string;
  readonly branch: string;
  readonly base: string;
  readonly baseSha: string;
  readonly headSha: string;
  readonly path?: string;
  readonly text: string;
  readonly bytes: number;
  readonly truncated: boolean;
  /** Bench diffs only: tracked files a bench holds that no commit carries yet (untracked, never ignored). */
  readonly untracked?: readonly string[];
}

const REF = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/;
const SEAT_WORD = /^[A-Za-z0-9][A-Za-z0-9._:#@/-]*$/;

function refOf(word: string, label: string): string {
  if (!REF.test(word) || word.includes("..") || word.includes("//") || word.endsWith("/") || word.endsWith(".") || word.split("/").some((p) => p.endsWith(".lock"))) {
    throw new WorkRefusal("work-door-ref-malformed", `${label} names a git ref of letters, digits and . _ / - alone (got "${word}"). Nothing read.`);
  }
  return word;
}

function pathOf(word: string): string {
  if (word === "" || word.startsWith("/") || word.startsWith("-") || word.includes("\0") || word.includes("\\") || word.split("/").some((p) => p === ".." || p === "")) {
    throw new WorkRefusal("work-door-path-malformed", `path names a file beneath the repository root (no leading / or -, no .. segment, no empty segment; got ${JSON.stringify(word)}). Nothing read.`);
  }
  return word;
}

/** Read one ask off a call's named params: a write-shaped name, an unknown one, or a malformed value refuses before any read. */
export function askOf(params: Readonly<Record<string, unknown>>): WorkAsk {
  for (const key of Object.keys(params)) {
    if (WRITE_SHAPED.has(key)) throw new WorkRefusal("work-door-write-shaped", `\`${key}\` shapes a write, and this door reads only: it takes ${WORK_ARGS.join(" · ")}. Nothing read.`);
    if (!(WORK_ARGS as readonly string[]).includes(key)) throw new WorkRefusal("work-door-arg-unknown", `this door takes no \`${key}\`: it takes ${WORK_ARGS.join(" · ")}. Nothing read.`);
  }
  const word = (key: string): string | undefined => {
    const raw = params[key];
    if (raw === undefined || raw === null) return undefined;
    const text = String(raw).trim();
    return text === "" ? undefined : text;
  };
  const seat = word("seat"), branch = word("branch");
  if (seat === undefined && branch === undefined) throw new WorkRefusal("work-door-subject-unnamed", "name a subject: `seat=<work slug or session>` or `branch=<pushed branch>`. Nothing read.");
  if (seat !== undefined && branch !== undefined) throw new WorkRefusal("work-door-subject-doubled", "name one subject, `seat=` or `branch=`, never both. Nothing read.");
  if (seat !== undefined && !SEAT_WORD.test(seat)) throw new WorkRefusal("work-door-seat-malformed", `seat names a work slug, an instance tag or a session address (got "${seat}"). Nothing read.`);
  const path = word("path"), against = word("against"), cap = word("max-bytes");
  let maxBytes = DEFAULT_MAX_BYTES;
  if (cap !== undefined) {
    if (!/^[0-9]+$/.test(cap) || Number(cap) < 1) throw new WorkRefusal("work-door-max-bytes-malformed", `max-bytes takes a count of at least 1 (got "${cap}"). Nothing read.`);
    maxBytes = Number(cap);
  }
  return {
    ...(seat !== undefined ? { seat } : {}),
    ...(branch !== undefined ? { branch: refOf(branch, "branch") } : {}),
    ...(path !== undefined ? { path: pathOf(path) } : {}),
    ...(against !== undefined ? { against: refOf(against, "against") } : {}),
    maxBytes,
  };
}

/** The mirror directory's name for an origin, as the forge spells it: `<name>-<first 12 hex of sha256(origin)>.git`. */
export function mirrorNameOf(origin: string): string {
  const name = basename(origin.replace(/\/+$/, "")).replace(/\.git$/, "").replace(/[^a-zA-Z0-9._-]/g, "-") || "repo";
  return `${name}-${createHash("sha256").update(origin).digest("hex").slice(0, 12)}.git`;
}

/**
 * The seat a word names (work slug, address, session, pet): a session or address that names one seat wins, else the first card
 * the word reads as. A seat keys on pet + bearing, never a counter, so a `#<n>` names none (spirit-names-lose-the-hash).
 */
export function seatOf(cards: readonly SeatCard[], word: string): SeatCard | null {
  if (word.includes("#")) return null;
  const exact = cards.find((c) => c.session === word || word.startsWith(`lar://${c.pet}:`) && seatNamed(c, word));
  return exact ?? cards.find((c) => seatNamed(c, word) || c.work === word || c.work.endsWith(`/${word}`) || c.pet === word) ?? null;
}

async function git(ports: WorkPorts, cwd: string, args: readonly string[]): Promise<WorkGit> {
  if (!READ_GIT.has(args[0] ?? "")) throw new WorkRefusal("work-door-write-shaped", `this door runs git ${[...READ_GIT].join(" · ")} alone, never git ${args[0] ?? ""}. Nothing read.`);
  if (args.some((a) => a === "-c" || a.startsWith("--output") || a === "--exec-path" || a.startsWith("--ext-diff"))) throw new WorkRefusal("work-door-write-shaped", "a git option that writes or runs a program never rides this door. Nothing read.");
  return ports.git(cwd, args);
}

const cap = (text: string, max: number): { text: string; bytes: number; truncated: boolean } => {
  const bytes = Buffer.byteLength(text);
  return bytes <= max ? { text, bytes, truncated: false } : { text: Buffer.from(text).subarray(0, max).toString(), bytes, truncated: true };
};

/** The first of `refs` a directory resolves to a commit: its name and sha, or null. */
async function resolve(ports: WorkPorts, cwd: string, refs: readonly string[]): Promise<{ ref: string; sha: string } | null> {
  for (const ref of refs) {
    const r = await git(ports, cwd, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]);
    if (r.code === 0 && r.out.trim() !== "") return { ref, sha: r.out.trim() };
  }
  return null;
}

/** One ask's answer: the diff or the file, from the seat's bench or the library mirror. */
export async function readWork(ask: WorkAsk, ports: WorkPorts): Promise<WorkAnswer> {
  let seat: SeatCard | null = null;
  let branch = ask.branch ?? "";
  if (ask.seat !== undefined) {
    seat = seatOf(await ports.seats(), ask.seat);
    if (seat === null) throw new WorkRefusal("work-door-seat-unknown", `no seat card on the memory stage names "${ask.seat}"; name the work slug (\`lares spirit seat\` mirrors each card at seat/<pet>/<ha>). Nothing read.`);
    branch = seat.branch;
  }
  const shape = (over: Omit<WorkAnswer, "seat" | "branch" | "bytes" | "truncated" | "text" | "path"> & { text: string; path?: string; untracked?: readonly string[] }): WorkAnswer => {
    const c = cap(over.text, ask.maxBytes);
    return { ...over, ...(seat !== null ? { seat: seat.session } : {}), branch, ...c };
  };

  if (seat !== null && ports.benchStands(seat.bench)) {
    const bench = seat.bench;
    const base = await resolve(ports, bench, ask.against !== undefined ? [ask.against] : DEFAULT_BASES);
    if (base === null) throw new WorkRefusal("work-door-base-absent", `the bench holds none of ${(ask.against !== undefined ? [ask.against] : [...DEFAULT_BASES]).join(" · ")} to read against; name \`against=<ref>\`. Nothing read.`);
    const mb = await git(ports, bench, ["merge-base", "HEAD", base.ref]);
    const baseSha = mb.code === 0 && mb.out.trim() !== "" ? mb.out.trim() : base.sha;
    const head = await git(ports, bench, ["rev-parse", "HEAD"]);
    const headSha = head.out.trim();
    if (ask.path !== undefined) return shape({ kind: "file", via: "bench", base: base.ref, baseSha, headSha, path: ask.path, text: await ports.readFile(bench, ask.path) });
    const d = await git(ports, bench, ["diff", "--no-ext-diff", "--no-textconv", "--no-color", baseSha]);
    if (d.code !== 0) throw new WorkRefusal("work-door-diff-failed", `git diff answered ${d.code}: ${d.err.trim()}. Nothing read.`);
    const others = await git(ports, bench, ["ls-files", "--others", "--exclude-standard"]);
    const untracked = others.code === 0 ? others.out.split("\n").filter((l) => l !== "") : [];
    return shape({ kind: "diff", via: "bench", base: base.ref, baseSha, headSha, text: d.out, untracked });
  }

  const dir = await ports.mirror();
  if (dir === null) {
    throw new WorkRefusal("work-door-mirror-absent", `${seat !== null ? `the bench ${seat.bench} stands beyond this reader and ` : ""}no library mirror stands (the forge keeps <library>/repos/<name>-<id>.git); push the branch and refresh the mirror (\`node tools/forge-launch.mjs\` provisions it), or read from the bench's own host. Nothing read.`);
  }
  const head = await resolve(ports, dir, [`refs/remotes/origin/${branch}`, `refs/heads/${branch}`]);
  if (head === null) throw new WorkRefusal("work-door-branch-absent", `the mirror holds no ${branch}; push it (\`git push origin ${branch}\`), then ask once the mirror refreshes. Nothing read.`);
  const againstRefs = ask.against !== undefined ? [`refs/remotes/origin/${ask.against}`, `refs/heads/${ask.against}`] : ["refs/remotes/origin/develop", "refs/heads/develop"];
  const base = await resolve(ports, dir, againstRefs);
  if (base === null) throw new WorkRefusal("work-door-base-absent", `the mirror holds none of ${againstRefs.join(" · ")} to read against; name \`against=<branch>\`. Nothing read.`);
  const mb = await git(ports, dir, ["merge-base", head.ref, base.ref]);
  const baseSha = mb.code === 0 && mb.out.trim() !== "" ? mb.out.trim() : base.sha;
  const label = base.ref.replace(/^refs\/(remotes\/)?/, "");
  if (ask.path !== undefined) {
    const f = await git(ports, dir, ["show", "--no-textconv", `${head.ref}:${ask.path}`]);
    if (f.code !== 0) throw new WorkRefusal("work-door-path-absent", `${branch} holds no file at ${ask.path} (${f.err.trim()}). Nothing read.`);
    return shape({ kind: "file", via: "mirror", base: label, baseSha, headSha: head.sha, path: ask.path, text: f.out });
  }
  const d = await git(ports, dir, ["diff", "--no-ext-diff", "--no-textconv", "--no-color", baseSha, head.sha]);
  if (d.code !== 0) throw new WorkRefusal("work-door-diff-failed", `git diff answered ${d.code}: ${d.err.trim()}. Nothing read.`);
  return shape({ kind: "diff", via: "mirror", base: label, baseSha, headSha: head.sha, text: d.out });
}
