/**
 * queue-gate — GATE FIRST IN THE FORGE (lar:///ha.ka.ba/kahua/memory/work/gate-first; the integrity GateFirstInTheForge in
 * lar:///ha.ka.ba/kahua/memory/research/wave-gate-lessons-2026-12-03). A queue line, `lares msg … to=<host>/<owner>/<repo>@<branch>
 * about=<branch>@<sha>`, sent from a seated bench runs the small gate over that head in the bench first:
 *
 *   node <bench>/tools/door.mjs <sha> tier=small holder=<pet>:<gesture>
 *
 * The door hands itself to `lares floor run` under the seat's floor holder, so the floor's ledger shows whose proof runs. A red
 * head never queues: the refusal names the red step and its red-alone line, and the cure reruns the same gate. A green head
 * queues with the gate's verdict id (the revision the door wrote its verdict over, `$LARES_HOUSE/cache/bench/<rev>.json`) as
 * the entry's `verdict` field, so the wave can land that proof without gating an unchanged head again (tools/bench-hand.mjs).
 *
 * A cardless call (no seat card above the cwd), and any msg that asks the wave for nothing (a thought, a dry carry, an inbox
 * read, a control word), runs no gate. The module spawns through an injected `run`, so a test hands it a fake gate.
 */
import { basename, join } from "node:path";
import type { SeatStamp } from "./seat-card.js";

/** A queue line's ask: the repository branch it addresses and the head it names. */
export interface QueueAsk { readonly address: string; readonly branch: string; readonly sha: string }

/** One spawn, its stdout and stderr joined into one log. */
export type QueueRun = (cmd: string, args: readonly string[], opts: { readonly cwd: string }) => Promise<{ readonly status: number; readonly log: string }>;

/** What the queue reads off the door's log. */
export interface DoorRead {
  readonly green: boolean;
  /** the door's last FLOOR GATE line ("" where none printed). */
  readonly line: string;
  /** the red steps, as the BENCH GATE line names them ("" where none). */
  readonly red: string;
  /** the red-alone line: each real red's first assertion ("" where none). */
  readonly redAlone: string;
  /** the verdict id: the 40-hex revision the door wrote its verdict over, null where it wrote none. */
  readonly verdict: string | null;
}

export type QueueGated = { readonly argv: string[]; readonly said: string[] } | { readonly refused: string[]; readonly code: number };

/** Mirrors `isRepoAddress` in @lararium/tw5 stream-entries: `<host>/<owner>/<repo>@<branch>`. */
const REPO_BRANCH = /^[a-z0-9-]+(?:\.[a-z0-9-]+)+(?::[0-9]+)?(?:\/[A-Za-z0-9._-]+){2,}@[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)*$/;
const SHA = /^[0-9a-f]{7,40}$/;

const valueOf = (argv: readonly string[], key: string): string | undefined => argv.slice(1).find((t) => t.startsWith(`${key}=`))?.slice(key.length + 1);

/** The ask a msg carries where it queues a head on a repository branch; null for every other msg and every other verb. */
export function queueAskOf(argv: readonly string[]): QueueAsk | null {
  if (argv[0] !== "msg") return null;
  // a dry carry walks the landing and lands nothing; an inbox read or a retract queues nothing either
  if (valueOf(argv, "mu") !== undefined || valueOf(argv, "dry") !== undefined) return null;
  const to = valueOf(argv, "to")?.trim() ?? "";
  if (!REPO_BRANCH.test(to)) return null;
  if (/^control\s/.test(valueOf(argv, "note")?.trim() ?? "")) return null;
  const about = valueOf(argv, "about")?.trim() ?? "";
  const at = about.lastIndexOf("@");
  if (at <= 0) return null;
  const sha = about.slice(at + 1);
  return SHA.test(sha) ? { address: to, branch: about.slice(0, at), sha } : null;
}

/** The door's log read: green only where the exit reads 0 AND a green line stands behind it. */
export function doorReadOf(log: string, status: number): DoorRead {
  const lines = log.split("\n").map((l) => l.trim());
  const line = lines.filter((l) => l.startsWith("FLOOR GATE ")).at(-1) ?? "";
  const bench = lines.filter((l) => l.startsWith("BENCH GATE ")).at(-1) ?? "";
  const written = lines.map((l) => /^door: verdict over [0-9a-f]+ written to (\S+)\.json$/.exec(l)).filter((m) => m !== null).at(-1);
  const id = written ? basename(written[1]!) : "";
  const red = /^BENCH GATE REFUSES: (.*?) · \d+ s(?: · |$)/.exec(bench)?.[1] ?? "";
  const redAlone = /(?:^| · )red alone: (.*)$/.exec(bench)?.[1] ?? /(?:^| · )red alone: (.*)$/.exec(line)?.[1] ?? "";
  const green = status === 0 && (/^FLOOR GATE HOLDS: green\b/.test(line) || /^FLOOR GATE LANDED\b/.test(line)) && !/^BENCH GATE REFUSES/.test(bench);
  return { green, line, red, redAlone, verdict: /^[0-9a-f]{40}$/.test(id) ? id : null };
}

/**
 * THE GATE BEFORE THE QUEUE. Answers the argv to forward (a green head's carrying `verdict=<id>`) and the lines to say, or the
 * refusal and its exit code.
 */
export async function gateQueue(o: {
  readonly argv: readonly string[];
  readonly stamp: SeatStamp;
  readonly bench: string;
  readonly run: QueueRun;
  readonly node?: string;
  readonly exists: (path: string) => boolean;
}): Promise<QueueGated> {
  const ask = queueAskOf(o.argv);
  if (ask === null || "nobody" in o.stamp) return { argv: [...o.argv], said: [] };
  const head = `${ask.branch}@${ask.sha.slice(0, 9)}`;
  const door = join(o.bench, "tools", "door.mjs");
  if (!o.exists(door)) return { argv: [...o.argv], said: [`lares: no tools/door.mjs stands in ${o.bench}, so ${head} queues ungated (the wave gates it)`] };
  const words = [ask.sha, "tier=small", `holder=${o.stamp.holder}`];
  const r = await o.run(o.node ?? process.execPath, [door, ...words], { cwd: o.bench });
  const read = doorReadOf(r.log, r.status);
  if (!read.green) {
    return {
      code: 1,
      refused: [
        `lares: queue-red: the small gate refused ${head} in this bench, so nothing queued for ${ask.address}`,
        `red: ${read.red || read.line || `the door exited ${r.status} and printed no gate line`}`,
        ...(read.redAlone ? [`red alone: ${read.redAlone}`] : []),
        `cure: true the red, commit and push, then send the queue line again (the same gate alone: node tools/door.mjs ${words.join(" ")})`,
      ],
    };
  }
  const bare = o.argv.filter((t, i) => i === 0 || !t.startsWith("verdict="));
  if (read.verdict === null) return { argv: bare, said: [`lares: the small gate reads green at ${head} and wrote no verdict (no LARES_HOUSE named), so the entry carries none; the wave gates it again`] };
  return { argv: [...bare, `verdict=${read.verdict}`], said: [`lares: the small gate reads green at ${head}; the entry carries verdict ${read.verdict.slice(0, 12)}`] };
}
