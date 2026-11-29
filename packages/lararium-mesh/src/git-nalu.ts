/**
 * git-nalu — the FOURTH projection-nalu instance: node lararium → git.
 *
 * The engine stays fixed; the SINK carries the capability (projection-nalu.ts). Landings ride three
 * of the five apertures through the three gate engines, literally reused:
 *
 *   head@pulse     a spirit proves its own work and enqueues `lares msg … to=<host>/<owner>/<repo>@<branch>
 *                  about=<branch>@<sha>`; the inbox `[lares.inbox[<target>]]` feeds {@link GitNalu.ingest}.
 *   wave@beat      ACCUMULATE ({@link CaptureNalu}): queued heads, conserved, flush as one wave; the SINK
 *                  offers a bench votum (small tier) and awaits the herm's one answer. Red heads come back
 *                  as a {@link FlushRefusal}; a refused head rests held until its branch's ref moves (the
 *                  Drain law), and past maxRetries dead-letters as a bounce entry.
 *   crest@measure  COALESCE ({@link CoalesceGate}, promise crest): each landed wave marks "the target
 *                  moved"; the crest reads the newest target lazily and offers a whole-tier votum. One
 *                  crest flies at a time; a red crest writes an alert entry and gets fixed forward.
 *   raise@arc      {@link KeyedReconcileGate} keyed by repo: one raise per green crest in flight, a crest
 *                  that greens during a raise runs one more. (raise window + nap read: L5.)
 *
 * THE RESERVE = THE INBOX: an entry no verdict names in `re` stays in the inbox, so a head the hot pool
 * spills simply leaves this engine's memory and the next ingest reads it again. No second WAL file.
 * Clocks pace (the wave cadence), counts decide (depth, ceiling, maxRetries, crest k); no timer retries.
 *
 * Every door rides injected (`GitNaluDoors`): the daemon-face wiki offers vota and writes verdict
 * entries, the herm answers bench vota, the pūlama raises. This module touches no git, no disk, no clock.
 */
import { CaptureNalu, FlushRefusal } from "./capture-nalu.js";
import type { FlushGate } from "./capture-nalu.js";
import { CoalesceGate, KeyedReconcileGate } from "./projection-nalu.js";

/** One stream entry the target's inbox answers: a head asking to land. */
export interface GitInboxEntry {
  /** the entry's own title; verdicts name it in `re`. */
  readonly title: string;
  /** the head's owner (the entry's stream instance); verdicts address it in `to`. */
  readonly owner: string;
  /** `<branch>@<sha>` — the head's branch and the ref it asks to land. */
  readonly about: string;
}

/** A queued head: keyed by its branch; the ref it lands reads lazily from the newest entry. */
export interface GitHead {
  readonly branch: string;
  readonly owner: string;
  /** the entry that first enqueued it. */
  readonly entry: string;
}

/** A head as a votum carries it: the branch at the ref the newest inbox entry names. */
export interface VotumHead {
  readonly branch: string;
  readonly sha: string;
  readonly owner: string;
  readonly entry: string;
}

/** The bench votum the carrier offers and the herm answers once. */
export interface BenchVotum {
  /** `<host>/<owner>/<repo>` */
  readonly repo: string;
  /** the target branch the wave lands on (develop). */
  readonly branch: string;
  /** small: one wave of heads; whole: the crest's full sweep over the target (no heads). */
  readonly tier: "small" | "whole";
  readonly heads: readonly VotumHead[];
}

/** The herm's one answer. `red` names the refused heads' branches; absent on a red answer, every head refuses. */
export interface BenchAnswer {
  readonly green: boolean;
  readonly red?: readonly string[];
  /** the target's sha after a green landing. */
  readonly sha?: string;
  readonly note?: string;
}

export type GitVerdictKind = "landed" | "red" | "bounced" | "crest-green" | "crest-red" | "raised" | "raise-failed";

/** A verdict entry: re= the head's entry, to= its owner (a crest or raise verdict names no head). */
export interface GitVerdict {
  readonly kind: GitVerdictKind;
  readonly repo: string;
  readonly branch: string;
  readonly head?: VotumHead;
  readonly note: string;
}

/** The injected doors: vota out, verdict entries out, the raise. */
export interface GitNaluDoors {
  offer(votum: BenchVotum): Promise<BenchAnswer>;
  verdict(verdict: GitVerdict): void;
  raise(repo: string): Promise<void>;
}

/** The wave gate the git instance runs by default: a wave at 5 heads or one cadence, a ceiling of 8,
 *  a red head retries twice on a moved ref before it bounces. The backoff fields rest unused (retryKey). */
export const GIT_WAVE_GATE: FlushGate = {
  depth: 5,
  maxWaitMs: 60_000,
  maxDepth: 8,
  maxRetries: 2,
  backoffBaseMs: 0,
  backoffMaxMs: 0,
};

export interface GitNaluOptions {
  /** `<host>/<owner>/<repo>` */
  readonly repo: string;
  /** the target branch (develop). */
  readonly branch: string;
  readonly doors: GitNaluDoors;
  readonly gate?: FlushGate;
  /** crest after this many landed waves, or when a landing empties the queue. Default 3. */
  readonly crestK?: number;
  /** the crest's coalesce window (ms). Default 0: the crest waits only on its own flight. */
  readonly crestWindowMs?: number;
  /** timer shore for the crest window (deterministic tests). */
  readonly setTimer?: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  readonly clearTimer?: (h: ReturnType<typeof setTimeout>) => void;
  /** host yield between raises (tests). */
  readonly yieldFn?: () => Promise<void>;
}

/** Split `<branch>@<sha>` at its last `@` (a branch may carry `@` nowhere but the split holds anyway). */
export function parseAbout(about: string): { branch: string; sha: string } | null {
  const at = about.lastIndexOf("@");
  if (at <= 0 || at === about.length - 1) return null;
  return { branch: about.slice(0, at), sha: about.slice(at + 1) };
}

export class GitNalu {
  readonly repo: string;
  readonly branch: string;
  private readonly doors: GitNaluDoors;
  /** branch → the ref the newest entry names: the retryKey reads here. */
  private readonly refs = new Map<string, string>();
  /** branch → its live head (queued, flying or held); a newer entry for it folds into `refs`. */
  private readonly live = new Map<string, GitHead>();
  private readonly seen = new Set<string>();
  private readonly nalu: CaptureNalu<GitHead>;
  private readonly crest: CoalesceGate;
  private readonly raises: KeyedReconcileGate<string>;
  private readonly crestK: number;
  private landedWaves = 0;

  constructor(opts: GitNaluOptions) {
    this.repo = opts.repo;
    this.branch = opts.branch;
    this.doors = opts.doors;
    this.crestK = opts.crestK ?? 3;
    this.nalu = new CaptureNalu<GitHead>(
      {
        flush: (batch) => this.wave(batch),
        // the inbox holds the reserve: a spilled head leaves memory, and the next ingest reads its entry again
        onOverflow: (heads) => { for (const h of heads) this.forget(h); },
        onDeadLetter: (heads) => {
          for (const h of heads) {
            this.doors.verdict({ kind: "bounced", repo: this.repo, branch: this.branch, head: this.votumHead(h), note: "red past its retries: bounced to its owner" });
            this.live.delete(h.branch);
          }
        },
        retryKey: (h) => this.refs.get(h.branch) ?? "",
      },
      opts.gate ?? GIT_WAVE_GATE,
    );
    this.crest = new CoalesceGate({
      windowMs: opts.crestWindowMs ?? 0,
      onFlush: () => this.sweep(),
      ...(opts.setTimer ? { setTimer: opts.setTimer } : {}),
      ...(opts.clearTimer ? { clearTimer: opts.clearTimer } : {}),
    });
    this.raises = new KeyedReconcileGate<string>({
      reconcile: (repo) => this.raise(repo),
      ...(opts.yieldFn ? { yieldFn: opts.yieldFn } : {}),
    });
  }

  /**
   * The SOURCE: read the target's inbox entries (any order, any repeat). A new branch enqueues one head;
   * an entry for a branch already live only moves its ref, so a held head re-admits on the next tick.
   */
  ingest(entries: readonly GitInboxEntry[]): void {
    for (const e of entries) {
      if (this.seen.has(e.title)) continue;
      const about = parseAbout(e.about);
      if (!about) continue;
      this.seen.add(e.title);
      this.refs.set(about.branch, about.sha);
      if (this.live.has(about.branch)) continue;
      const head: GitHead = { branch: about.branch, owner: e.owner, entry: e.title };
      this.live.set(about.branch, head);
      this.nalu.enqueue(head);
    }
  }

  /** One beat: the wave gate crests on depth or cadence. A refusal already wrote its verdicts. */
  async tick(nowMs: number): Promise<number> {
    try {
      return await this.nalu.tick(nowMs);
    } catch {
      return 0;
    }
  }

  /** Observability: the wave's counters, the live heads, the waves landed since the last crest. */
  stats(): { readonly queued: number; readonly held: number; readonly bounced: number; readonly live: number; readonly landedWaves: number } {
    const s = this.nalu.stats();
    return { queued: s.depth, held: s.held, bounced: s.deadLettered, live: this.live.size, landedWaves: this.landedWaves };
  }

  /** Resolve when no raise runs or waits. */
  raisesIdle(): Promise<void> {
    return this.raises.idle();
  }

  dispose(): void {
    this.crest.dispose();
    void this.raises.settle();
  }

  private votumHead(h: GitHead): VotumHead {
    return { branch: h.branch, sha: this.refs.get(h.branch) ?? "", owner: h.owner, entry: h.entry };
  }

  private forget(h: GitHead): void {
    this.live.delete(h.branch);
    this.seen.delete(h.entry);
  }

  /** The wave SINK: one small-tier votum; landed heads leave, red heads refuse by name. */
  private async wave(batch: readonly GitHead[]): Promise<number> {
    const answer = await this.doors.offer({ repo: this.repo, branch: this.branch, tier: "small", heads: batch.map((h) => this.votumHead(h)) });
    const redBranches = answer.green ? new Set<string>() : new Set(answer.red ?? batch.map((h) => h.branch));
    const refused = batch.filter((h) => redBranches.has(h.branch));
    const landed = batch.filter((h) => !redBranches.has(h.branch));
    for (const h of landed) {
      this.doors.verdict({ kind: "landed", repo: this.repo, branch: this.branch, head: this.votumHead(h), note: answer.note ?? `landed on ${this.branch}${answer.sha ? `@${answer.sha}` : ""}` });
      this.live.delete(h.branch);
    }
    for (const h of refused) {
      this.doors.verdict({ kind: "red", repo: this.repo, branch: this.branch, head: this.votumHead(h), note: answer.note ?? "the wave read red: push a fix to re-ride" });
    }
    if (landed.length) {
      this.landedWaves++;
      // crest every k landed waves, or when the landing leaves the queue empty
      if (this.landedWaves >= this.crestK || this.nalu.depth() === 0) {
        this.landedWaves = 0;
        this.crest.mark();
      }
    }
    if (refused.length) throw new FlushRefusal(refused, answer.note ?? "the wave read red");
    return landed.length;
  }

  /** The crest: the whole sweep over the target as it stands now; green marks a raise for the repo. */
  private async sweep(): Promise<void> {
    const answer = await this.doors.offer({ repo: this.repo, branch: this.branch, tier: "whole", heads: [] });
    if (answer.green) {
      this.doors.verdict({ kind: "crest-green", repo: this.repo, branch: this.branch, note: answer.note ?? "the crest reads green" });
      this.raises.mark(this.repo);
    } else {
      this.doors.verdict({ kind: "crest-red", repo: this.repo, branch: this.branch, note: answer.note ?? "the crest reads red: fix forward" });
    }
  }

  private async raise(repo: string): Promise<void> {
    try {
      await this.doors.raise(repo);
      this.doors.verdict({ kind: "raised", repo, branch: this.branch, note: "raised from the green crest" });
    } catch (error) {
      this.doors.verdict({ kind: "raise-failed", repo, branch: this.branch, note: `the raise failed: ${error instanceof Error ? error.message : String(error)}` });
    }
  }
}
