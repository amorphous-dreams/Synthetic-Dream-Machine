/** Measure canon movement from a bounded projection Git history, then publish herm rows.
 * Run after building: node packages/lares-cli/dist/churn-gauge.js [landings] [repository]
 */
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { liveResidueHouse } from "./residue-gauge.js";

export const CHURN_ROOT = "lar:///ha.ka.ba/herm/churn";
export interface ChurnRow { readonly title: string; readonly revisions: number }
export interface ChurnHouse { put(title: string, fields: Record<string, string>): Promise<boolean> }

/** Count a carrier at most once per landing. Only current tracked carriers enter the population. */
export function measureChurn(files: ReadonlyMap<string, string>, log: string, landings: number): ChurnRow[] {
  if (!Number.isSafeInteger(landings) || landings < 1) throw new Error("landings must be a positive integer");
  const titles = new Map<string, string>();
  for (const [path, text] of files) {
    const title = /^\s*title\s*=\s*"([^"]+)"/m.exec(text)?.[1] ?? /<<\^\s+code=`&#x0001;`[^>]*\bto=`([^`]+)`/.exec(text)?.[1];
    if (title && title.startsWith("lar:")) titles.set(path, title);
  }
  const counts = new Map<string, number>();
  let seen = new Set<string>();
  let records = 0;
  const tokens = log.split("\0");
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]!.replace(/^\n/, "");
    if (token === "LANDING") { if (++records > landings) break; seen = new Set(); i++; continue; }
    const title = titles.get(token);
    if (records && title && !seen.has(title)) { seen.add(title); counts.set(title, (counts.get(title) ?? 0) + 1); }
  }
  return [...new Set(titles.values())].sort().map(title => ({ title, revisions: counts.get(title) ?? 0 }));
}

export async function writeChurn(house: ChurnHouse, rows: readonly ChurnRow[], landings: number, head: string): Promise<void> {
  for (const row of rows) {
    if (!await house.put(`${CHURN_ROOT}/${encodeURIComponent(row.title)}`, { meme: row.title, revisions: String(row.revisions), landings: String(landings), head, "memory-kind": "working" })) throw new Error(`could not write churn row for ${row.title}`);
  }
  if (!await house.put(`${CHURN_ROOT}/snapshot`, { head, landings: String(landings), "memory-kind": "working" })) throw new Error("could not publish churn snapshot");
}

export async function runChurn(repo: string, landings: number): Promise<number> {
  if (!Number.isSafeInteger(landings) || landings < 1) throw new Error("landings must be a positive integer");
  const git = (...args: string[]) => execFileSync("git", args, { cwd: repo, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const head = git("rev-parse", "HEAD").trim();
  const paths = git("ls-tree", "-r", "--name-only", "-z", head, "--", "bags").split("\0").filter(p => p.endsWith(".mem"));
  // Read the committed projection, not potentially dirty worktree bytes.
  const files = new Map(paths.map(path => [path, git("show", `${head}:${path}`)]));
  const log = git("log", `-${landings}`, "--format=%x00LANDING%x00%H%x00", "--name-only", "-z", "--no-renames", head, "--", "bags");
  const rows = measureChurn(files, log, landings);
  await writeChurn(liveResidueHouse([process.execPath, fileURLToPath(new URL("../bin/lares.mjs", import.meta.url))]), rows, landings, head);
  return rows.length;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runChurn(resolve(process.argv[3] ?? "."), Number(process.argv[2] ?? 100)).then(n => console.log(`Measured ${n} canon memes`)).catch(e => { console.error(e); process.exitCode = 1; });
}
