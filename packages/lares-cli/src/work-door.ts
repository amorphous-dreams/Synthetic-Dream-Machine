/**
 * work-door — the read-only door a reader on the lanai sees the writer's code through
 * (carrier lar:///engine.work.reads).
 *
 * One ask names one subject, a pushed branch (a worker arm's `bench/<pet>/<bearing>`, the-forge#/the-bench): it answers its diff
 * against the base it cut from, or one file's content at a path, through the forge mirror
 * (`<root>/realms/forge/repos/<name>-<id>.git`, the bare clone the forge keeps; tools/forge-launch.mjs `mirrorPath`).
 *
 * THE DOOR WRITES NOTHING, by construction. An ask refuses any write-shaped arg by name before a read runs; every git word
 * passes the READ_GIT allow-list (`diff show merge-base rev-parse cat-file ls-files`), with no output flag, no config override
 * and no external diff or textconv program; a ref or a path that could carry a git option or climb out of the tree refuses
 * malformed. The git runner and the mirror ride ports a suite seams.
 */

/** The args a read takes; every other name refuses. */
export const WORK_ARGS = ["branch", "path", "against", "repo", "max-bytes"] as const;
/** Names a write door takes (put, delete, rename and the affordances that move a record): refused by their own code. */
const WRITE_SHAPED = new Set(["text", "fields", "create", "family", "way", "to", "unset", "tag-add", "tag-remove", "tags", "file", "base", "set", "force", "delete", "put", "rename", "mu", "recipe", "bag"]);

/** The git words the door runs: reads alone. */
export const READ_GIT: ReadonlySet<string> = new Set(["diff", "show", "merge-base", "rev-parse", "cat-file", "ls-files"]);

export const DEFAULT_MAX_BYTES = 200_000;

/** A refusal with the house's code leading its message. */
export class WorkRefusal extends Error {
  constructor(readonly code: string, message: string) { super(`${code}: ${message}`); this.name = "WorkRefusal"; }
}

export interface WorkAsk {
  readonly branch: string;
  readonly path?: string;
  readonly against?: string;
  readonly repo?: string;
  readonly maxBytes: number;
}

export interface WorkGit { readonly code: number; readonly out: string; readonly err: string }

/** The reads the door needs: a suite names its own; the live ports stand in `work-door-live.ts`. */
export interface WorkPorts {
  /** The library mirror's directory for this branch (the one `repo` names, where the ask names one), null where none stands, or the repo names of the several that hold it. */
  readonly mirror: (branch: string, repo?: string) => Promise<string | null | readonly string[]>;
  /** One git word in a directory (the read allow-list stands before this runs). */
  readonly git: (cwd: string, args: readonly string[]) => Promise<WorkGit>;
}

export interface WorkAnswer {
  readonly kind: "diff" | "file";
  readonly via: "mirror";
  readonly branch: string;
  readonly base: string;
  readonly baseSha: string;
  readonly headSha: string;
  readonly path?: string;
  readonly text: string;
  readonly bytes: number;
  readonly truncated: boolean;
}

const REF = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/;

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
  const branch = word("branch");
  if (branch === undefined) throw new WorkRefusal("work-door-subject-unnamed", "name the pushed branch: `work=<branch>` (a worker arm's `bench/<pet>/<bearing>`). Nothing read.");
  const path = word("path"), against = word("against"), repo = word("repo"), cap = word("max-bytes");
  let maxBytes = DEFAULT_MAX_BYTES;
  if (cap !== undefined) {
    if (!/^[0-9]+$/.test(cap) || Number(cap) < 1) throw new WorkRefusal("work-door-max-bytes-malformed", `max-bytes takes a count of at least 1 (got "${cap}"). Nothing read.`);
    maxBytes = Number(cap);
  }
  return {
    branch: refOf(branch, "branch"),
    ...(path !== undefined ? { path: pathOf(path) } : {}),
    ...(against !== undefined ? { against: refOf(against, "against") } : {}),
    ...(repo !== undefined ? { repo: refOf(repo, "repo") } : {}),
    maxBytes,
  };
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

/** One ask's answer: the diff or the file, read off the pushed branch through the forge mirror. */
export async function readWork(ask: WorkAsk, ports: WorkPorts): Promise<WorkAnswer> {
  const branch = ask.branch;
  const shape = (over: Omit<WorkAnswer, "branch" | "bytes" | "truncated" | "text" | "path"> & { text: string; path?: string }): WorkAnswer => {
    const c = cap(over.text, ask.maxBytes);
    return { ...over, branch, ...c };
  };
  const dir = await ports.mirror(branch, ask.repo);
  if (dir !== null && typeof dir !== "string") {
    throw new WorkRefusal("work-door-mirror-unnamed", `${dir.length} repos hold ${branch}; name one: ${dir.map((name) => `repo=${name}`).join(" · ")}. Nothing read.`);
  }
  if (dir === null) {
    throw new WorkRefusal("work-door-mirror-absent", `no forge mirror stands for ${ask.repo === undefined ? branch : `the repo ${ask.repo}`} (the forge keeps <root>/realms/forge/repos/<name>-<id>.git); push the branch and refresh the mirror (\`node tools/forge-launch.mjs\` provisions it) Nothing read.`);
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
