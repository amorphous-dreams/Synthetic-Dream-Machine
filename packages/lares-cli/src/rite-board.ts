/**
 * rite-board — THE BOARD THE KUKULU READS FIRST.
 *
 * A raise strands what stands mid-act in the live house: a forge body whose bench runs a lares verb against the house root, a git act
 * the house's own pool or projection holds, a checkout's index.lock a living git still holds. The rite reads these before it
 * spends anything and WAITS, naming each holder; the next read follows a supplied owner event, never a clock. A host that cannot observe
 * an independent holder says so and holds for the person's interrupt and retry. A lock no living process holds answers with its cure and stops the rite, since waiting would never clear it.
 *
 * `readBoard` stays pure over the readers a caller hands it; `liveBoardReaders` reads /proc and the git worktree list.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, readlinkSync } from "node:fs";
import { join, sep } from "node:path";

/** One living process, as the board reads it. */
export interface BoardProc {
  readonly pid: number;
  readonly cwd: string;
  readonly argv: readonly string[];
  /** The LAR_ROOT the process runs under; null where it names none. */
  readonly larRoot: string | null;
  /** The paths the process holds open. */
  readonly holds: readonly string[];
}

/** A bench whose forge body log stands (`.lares/body-<pet>-<bearing>.log`). */
export interface BoardBench { readonly dir: string; readonly holder: string; readonly pet: string }

export interface BoardReaders {
  /** The house root the rite raises (LAR_ROOT). */
  readonly houseRoot: string;
  /** Every bench that holds a forge body log. */
  benches(): readonly BoardBench[];
  procs(): readonly BoardProc[];
  /** The index.lock files that stand now, in the checkout and in the house's own git dirs. */
  locks(): readonly string[];
  /** This process and its parents: never a holder of the rite that reads. */
  readonly selfPids: ReadonlySet<number>;
}

export interface BoardHolder { readonly kind: "seat" | "git-act" | "lock"; readonly who: string; readonly line: string }
export interface StaleLock { readonly path: string; readonly cure: string }
export interface BoardReading { readonly holders: readonly BoardHolder[]; readonly stale: readonly StaleLock[] }

const within = (path: string, dir: string): boolean => path === dir || path.startsWith(dir.endsWith(sep) ? dir : dir + sep);
const base = (p: string): string => p.slice(p.lastIndexOf("/") + 1);
const isGit = (p: BoardProc): boolean => base(p.argv[0] ?? "") === "git";
const isLares = (p: BoardProc): boolean => p.argv.some((a) => /(^|\/)lares(\.mjs)?$/.test(a));

/** What the board holds now. */
export function readBoard(r: BoardReaders): BoardReading {
  const procs = r.procs().filter((p) => !r.selfPids.has(p.pid));
  const holders: BoardHolder[] = [];
  // A SEAT ON THE LIVE HOUSE: a bench whose process runs a lares verb under the house root.
  for (const b of r.benches()) {
    const live = procs.filter((p) => within(p.cwd, b.dir) && isLares(p) && p.larRoot === r.houseRoot);
    if (live.length > 0) holders.push({ kind: "seat", who: b.holder, line: `seat ${b.holder} (${b.pet}) runs \`${(live[0]!.argv.slice(0, 4)).join(" ")}\` (pid ${live[0]!.pid}) against the live house from ${b.dir}` });
  }
  // THE HOUSE'S OWN GIT ACTS: a git process working in the house root (a face or realm pool).
  for (const p of procs) if (isGit(p) && within(p.cwd, r.houseRoot)) holders.push({ kind: "git-act", who: `pid ${p.pid}`, line: `the house's git act \`${p.argv.slice(0, 4).join(" ")}\` (pid ${p.pid}) works in ${p.cwd}` });
  // AN index.lock: a living holder waits; none left answers with its cure.
  const stale: StaleLock[] = [];
  for (const path of r.locks()) {
    const dir = path.replace(/\/index\.lock$/, "");
    const holder = procs.find((p) => p.holds.includes(path) || (isGit(p) && within(p.cwd, dir.replace(/\/\.git(\/.*)?$/, ""))));
    if (holder) holders.push({ kind: "lock", who: `pid ${holder.pid}`, line: `${path} stands, held by pid ${holder.pid} (${holder.argv.slice(0, 3).join(" ")})` });
    else stale.push({ path, cure: `no living process holds ${path}; remove it with \`rm ${path}\` and run the kūkulu again` });
  }
  return { holders, stale };
}

/** One board read per supplied owner event, naming each holder once as it appears; a clear read returns its stale locks. */
export async function waitBoard(read: () => BoardReading | Promise<BoardReading>, say: (line: string) => void, pace: () => Promise<void>): Promise<BoardReading> {
  const said = new Set<string>();
  for (;;) {
    const board = await read();
    if (board.holders.length === 0) return board;
    for (const h of board.holders) if (!said.has(h.line)) { said.add(h.line); say(`kūkulu: the board holds ${h.line}; the rite waits for it to finish`); }
    await pace();
  }
}

const safe = <T>(f: () => T, or: T): T => { try { return f(); } catch { return or; } };

/** The readers over this host: /proc for the living, `git worktree list` for the benches, the checkout's and the house's git dirs for locks. */
export function liveBoardReaders(checkout: string, houseRoot: string): BoardReaders {
  // The rite's own line: this process and every ancestor (the wrapper and the seat's shell hold the rite, never the board).
  const parents = new Set<number>([process.pid]);
  for (let pid = process.ppid; pid > 1 && !parents.has(pid);) {
    parents.add(pid);
    pid = safe(() => Number(/^\d+ \(.*\) \S (\d+)/.exec(readFileSync(`/proc/${pid}/stat`, "utf8"))?.[1] ?? 0), 0);
  }
  return {
    houseRoot,
    selfPids: parents,
    benches: () => {
      const out = safe(() => execFileSync("git", ["-C", checkout, "worktree", "list", "--porcelain"], { encoding: "utf8" }), "");
      const dirs = out.split("\n").filter((l) => l.startsWith("worktree ")).map((l) => l.slice(9));
      const entries: BoardBench[] = [];
      for (const dir of dirs) {
        // The forge's held log opens on `== body start <pet>:<grant>/<bearing> …`: the address names the holder, its head the pet.
        const logs = safe(() => readdirSync(join(dir, ".lares")).filter((n) => /^body-.*\.log$/.test(n)), [] as string[]);
        for (const log of logs) {
          const address = /^== body start (\S+)/m.exec(safe(() => readFileSync(join(dir, ".lares", log), "utf8"), ""))?.[1] ?? "";
          if (address !== "") entries.push({ dir, holder: address, pet: address.replace(/[:/].*$/, "") });
        }
      }
      return entries;
    },
    procs: () => safe(() => readdirSync("/proc").filter((n) => /^\d+$/.test(n)).flatMap((n): BoardProc[] => {
      const pid = Number(n);
      return safe((): BoardProc[] => {
        const cwd = readlinkSync(`/proc/${n}/cwd`);
        const argv = readFileSync(`/proc/${n}/cmdline`, "utf8").split("\0").filter(Boolean);
        const env = safe(() => readFileSync(`/proc/${n}/environ`, "utf8").split("\0"), [] as string[]);
        const larRoot = env.find((e) => e.startsWith("LAR_ROOT="))?.slice(9) ?? null;
        const holds = safe(() => readdirSync(`/proc/${n}/fd`).map((fd) => safe(() => readlinkSync(`/proc/${n}/fd/${fd}`), "")), [] as string[]);
        return [{ pid, cwd, argv, larRoot, holds }];
      }, []);
    }), [] as BoardProc[]),
    locks: () => {
      const found: string[] = [join(checkout, ".git", "index.lock")];
      const wt = join(checkout, ".git", "worktrees");
      for (const d of safe(() => readdirSync(wt), [] as string[])) found.push(join(wt, d, "index.lock"));
      for (const sub of ["faces", "realms", "hearth"]) {
        const dir = join(houseRoot, sub);
        for (const d of safe(() => readdirSync(dir), [] as string[])) found.push(join(dir, d, ".git", "index.lock"));
      }
      return found.filter((p) => existsSync(p));
    },
  };
}
