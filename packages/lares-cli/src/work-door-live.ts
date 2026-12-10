/**
 * work-door-live — the ports the work door reads through on a live host: git as a child process (read words alone, the
 * pager and external-diff hooks cleared), the bench's files confined beneath the bench, the seat cards off the memory
 * stage, and the forge mirror the forge realm holds (`realms/forge/repos`, kept out of that realm's git).
 *
 * Meme: lar:///ha.ka.ba/kahua/memory/work/work-door
 */
import { execFile } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import { readFile, realpath } from "node:fs/promises";
import { join, sep } from "node:path";
import { larHouseRoot, realmRoot } from "@lararium/node";
import { repoRoot } from "@lararium/mesh/node";
import { readCard, SEAT_STAGE, type SeatCard } from "./seat-card.js";
import { mirrorNameOf, WorkRefusal, type WorkGit, type WorkPorts } from "./work-door.js";

/** The one file a read may carry whole. */
const FILE_CEILING = 8 * 1024 * 1024;

function run(cwd: string, args: readonly string[]): Promise<WorkGit> {
  const env: NodeJS.ProcessEnv = { ...process.env, GIT_PAGER: "cat", GIT_OPTIONAL_LOCKS: "0", GIT_TERMINAL_PROMPT: "0", GIT_CONFIG_NOSYSTEM: "1" };
  delete env["GIT_EXTERNAL_DIFF"];
  return new Promise((resolve) => {
    execFile("git", ["--no-pager", "-C", cwd, ...args], { env, maxBuffer: 64 * 1024 * 1024, encoding: "utf8" }, (error, out, err) => {
      const code = error === null ? 0 : typeof (error as { code?: unknown }).code === "number" ? ((error as { code: number }).code) : 1;
      resolve({ code, out: String(out ?? ""), err: String(err ?? "") });
    });
  });
}

/** The bench's file at a path, its real path confined beneath the bench's real path (a symlink out refuses). */
async function readBenchFile(bench: string, path: string): Promise<string> {
  const root = await realpath(bench);
  let real: string;
  try { real = await realpath(join(root, path)); } catch { throw new WorkRefusal("work-door-path-absent", `the bench holds no file at ${path}. Nothing read.`); }
  if (real !== root && !real.startsWith(root + sep)) throw new WorkRefusal("work-door-path-malformed", `${path} resolves outside the bench. Nothing read.`);
  const st = statSync(real);
  if (!st.isFile()) throw new WorkRefusal("work-door-path-malformed", `${path} names no regular file. Nothing read.`);
  if (st.size > FILE_CEILING) throw new WorkRefusal("work-door-file-too-large", `${path} holds ${st.size} bytes, past the ${FILE_CEILING} this door carries whole. Nothing read.`);
  return readFile(real, "utf8");
}

/** The forge mirror: the one the checkout's origin names, else the only bare repo the forge realm holds. */
async function mirrorDir(): Promise<string | null> {
  const repos = join(realmRoot(larHouseRoot(), "forge"), "repos");
  if (!existsSync(repos)) return null;
  const origin = await run(repoRoot, ["remote", "get-url", "origin"]);
  if (origin.code === 0 && origin.out.trim() !== "") {
    const named = join(repos, mirrorNameOf(origin.out.trim()));
    if (existsSync(named)) return named;
  }
  const held = readdirSync(repos).filter((n) => n.endsWith(".git"));
  return held.length === 1 ? join(repos, held[0]!) : null;
}

/** The ports a live `lares get work=` rides; `listSeatTexts` hands back each seat mirror's card text (the door call lives with the caller). */
export function liveWorkPorts(listSeatTexts: () => Promise<readonly string[]>): WorkPorts {
  return {
    seats: async () => (await listSeatTexts()).map((t) => readCard(t)).filter((c): c is SeatCard => c !== null),
    benchStands: (dir) => { try { return statSync(dir).isDirectory(); } catch { return false; } },
    mirror: mirrorDir,
    git: run,
    readFile: readBenchFile,
  };
}

/** The filter that lists every seat mirror on the memory stage. */
export const SEAT_MIRROR_FILTER = `[prefix[${SEAT_STAGE}]]`;
