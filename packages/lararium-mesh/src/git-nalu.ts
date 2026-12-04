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
 *                  Drain law): its owner's push decides each retry, so no count bounces it. The gate derives
 *                  from what the nalu measured ({@link breathingGate}): S, each small gate's span; λ, the heads'
 *                  arrivals. THE BACKLOG CREST: a wave takes every head it holds at once, split only by overlap
 *                  ({@link overlapRounds} over the files each head touches against the target): disjoint heads ride one
 *                  crest; heads sharing a file crest in sequence. A red crest bisects (halves, each gated, recursing on
 *                  the red half) until the culprit stands alone; green halves land, the culprit alone bounces.
 *   crest@measure  COALESCE ({@link CoalesceGate}, promise crest): each landed wave owes a crest ("the
 *                  target moved"); the crest runs once the engine reads QUIET (no wave flies, the hot pool
 *                  drained or held), reads the newest target lazily and offers a whole-tier votum. One crest
 *                  flies at a time; a landing during its flight owes one more. No count decides.
 *   raise@arc      {@link KeyedReconcileGate} keyed by repo: a finished crest owes a raise, which runs once
 *                  the engine reads quiet and no crest stays owed. The raise door (tools/wave.mjs) raises from the open
 *                  house inside the raise window and reads the nap after.
 *
 * THE RESERVE = THE INBOX: an entry no verdict names in `re` stays in the inbox, so a head the hot pool
 * spills simply leaves this engine's memory and the next ingest reads it again. No second WAL file.
 * The clock measures spans (S, λ) and paces; measured spans and counts decide; no timer retries.
 *
 * Every door rides injected (`GitNaluDoors`): the daemon-face wiki offers vota and writes verdict
 * entries, the herm answers bench vota, the pūlama raises. This module touches no git, no disk, no clock.
 */
import { CaptureNalu, FlushRefusal } from "./capture-nalu.js";
import type { FlushGate } from "./capture-nalu.js";
import { breathingGate, GateMeter } from "./gate-tuning.js";
import { overlapRounds, pathsOverlap } from "./wave-crest.js";
import { CoalesceGate, KeyedReconcileGate } from "./projection-nalu.js";

/** One stream entry the target's inbox answers: a head asking to land. */
export interface GitInboxEntry {
  /** the entry's own title; verdicts name it in `re`. */
  readonly title: string;
  /** the head's owner (the entry's stream instance); verdicts address it in `to`. */
  readonly owner: string;
  /** `<branch>@<sha>` — the head's branch and the ref it asks to land. */
  readonly about: string;
  /** the small gate's verdict id the queue line carried (GateFirstInTheForge): the revision its bench proved, if any. */
  readonly verdict?: string;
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
  /** the newest entry naming this branch. */
  readonly entry: string;
  /** every entry naming this branch that no verdict has answered yet; a verdict names them all in `re`. */
  readonly entries: readonly string[];
  /** the newest entry's verdict id, where its bench proved the head before it queued; the bench hand may land that proof. */
  readonly verdict?: string;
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

export type GitVerdictKind = "landed" | "red" | "bounced" | "crest-green" | "crest-red" | "raised" | "raise-failed" | "raise-awaits-hand" | "raise-held";

/**
 * THE CONTROLS every peer calls through one act carrier (lar:///ha.ka.ba/lares/afford/house.wave.steers): each lands as an entry
 * to the repository branch, and the host loop hands it here. `hold`/`resume` pause and resume the waves; `take` crests a wave now;
 * `finish` re-admits a held head now; `alone` reruns one head by itself (green lands it, red bounces it); `bounce` sends a head back
 * to its owner; `raise` raises now; `hold-raise`/`release-raise` keep raises waiting and let the owed one run.
 */
export const GIT_CONTROLS = ["hold", "resume", "take", "finish", "alone", "bounce", "raise", "hold-raise", "release-raise"] as const;
export type GitControl = (typeof GIT_CONTROLS)[number];
export const isGitControl = (word: string): word is GitControl => (GIT_CONTROLS as readonly string[]).includes(word);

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
  /**
   * The one git fact the law asks: answers the target's sha where the target already contains `sha` (git merge-base
   * --is-ancestor), else undefined. A door left unwired judges nothing stale.
   */
  contained?(sha: string): string | undefined;
  /**
   * The paths a head claims: its work record's `touches` (paths or globs) where the record names any, else the files its sha
   * changes against the target (git diff --name-only <target>...<sha>), build-written files left out; undefined where unread.
   * Heads whose claims overlap ({@link pathsOverlap}) crest in sequence. A door left unwired reads every head disjoint.
   */
  touches?(sha: string, branch: string): readonly string[] | undefined;
}

/** What a fresh process needs to resume where the last one stood: the crest its landed weight owed, the raise a finished crest
 *  owed. The host carries these as house preference fields. */
export interface GitNaluState {
  readonly crestOwed: boolean;
  readonly raiseOwed: boolean;
}

export interface GitNaluOptions {
  /** the state a prior process left: an owed crest runs at once; an owed raise rests held until `release-raise` runs it. */
  readonly state?: GitNaluState;
  /** told on each change of the state, so the host writes it to the house. */
  readonly onState?: (state: GitNaluState) => void;
  /** `<host>/<owner>/<repo>` */
  readonly repo: string;
  /** the target branch (develop). */
  readonly branch: string;
  readonly doors: GitNaluDoors;
  /** the clock that measures each gate's span and the heads' arrival rate; it decides nothing alone. Default performance.now. */
  readonly now?: () => number;
  /** timer shore for the crest's turn (deterministic tests). */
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

/** The red-alone line a lone culprit bounces with: the gate's own line for that head alone (the door's line keeps its own mark). */
const redAlone = (answer: BenchAnswer): string => {
  const note = answer.note ?? "bounced to its owner";
  return /(?:^| · )red alone: /.test(note) ? note : `red alone: ${note}`;
};

export class GitNalu {
  readonly repo: string;
  readonly branch: string;
  private readonly doors: GitNaluDoors;
  /** branch → the ref the newest entry names: the retryKey reads here. */
  private readonly refs = new Map<string, string>();
  /** branch → the verdict id the newest entry carried; a newer entry carrying none clears it, so a moved head never reuses it. */
  private readonly verdicts = new Map<string, string>();
  /** branch → the entries naming it that no verdict has answered yet (the newest last). */
  private readonly unanswered = new Map<string, string[]>();
  /** branch → its live head (queued, flying or held); a newer entry for it folds into `refs`. */
  private readonly live = new Map<string, GitHead>();
  private readonly seen = new Set<string>();
  private readonly nalu: CaptureNalu<GitHead>;
  private readonly now: () => number;
  /** S and λ, measured off this nalu's own gates and arrivals. */
  private readonly meter: GateMeter;
  private readonly crest: CoalesceGate;
  private readonly raises: KeyedReconcileGate<string>;
  private held = false;
  /** THE STEP-IN (work/step-in): the declared hand the wave yields to, or null where none stands. */
  private yieldedTo: string | null = null;
  private raiseHeld = false;
  private raiseOwed = false;
  private crestOwed = false;
  /** each landing moves this; a crest clears the owed weight only where no landing moved it during its flight. */
  private landings = 0;
  /** a crest marked or flying. */
  private crestFlying = false;
  /** a wave gate flies (a tick's flush or a lone rerun). */
  private flying = false;
  /** an owed raise stands marked, or parked held. */
  private raiseAsked = false;
  private readonly onState: ((state: GitNaluState) => void) | undefined;
  private crestWaiters: Array<() => void> = [];

  constructor(opts: GitNaluOptions) {
    this.repo = opts.repo;
    this.branch = opts.branch;
    this.doors = opts.doors;
    this.onState = opts.onState;
    // MEASURES only: a span's length and an arrival rate; the gate derives from them
    this.now = opts.now ?? (() => performance.now());
    this.meter = new GateMeter(this.now());
    this.nalu = new CaptureNalu<GitHead>(
      {
        flush: (batch) => this.wave(batch),
        // the inbox holds the reserve: a spilled head leaves memory, and the next ingest reads its entry again
        onOverflow: (heads) => { for (const h of heads) this.forget(h); },
        onDeadLetter: (heads) => { for (const h of heads) this.bounceOne(h, "red past its retries: bounced to its owner"); },
        retryKey: (h) => this.refs.get(h.branch) ?? "",
      },
      breathingGate(null),
    );
    this.crest = new CoalesceGate({
      // NO WINDOW: the crest self-clocks on its own flight, and the engine's quiet decides when it starts
      windowMs: 0,
      onFlush: () => this.sweep(),
      ...(opts.setTimer ? { setTimer: opts.setTimer } : {}),
      ...(opts.clearTimer ? { clearTimer: opts.clearTimer } : {}),
    });
    this.raises = new KeyedReconcileGate<string>({
      reconcile: (repo) => this.raise(repo),
      ...(opts.yieldFn ? { yieldFn: opts.yieldFn } : {}),
    });
    if (opts.state) {
      // an owed raise rests parked held: the host's raise window decides when `release-raise` runs it
      if (opts.state.raiseOwed) { this.raiseHeld = true; this.raiseOwed = true; this.raiseAsked = true; }
      // an owed crest waits for the first tick's quiet: the backlog the inbox holds waves first, and the sweep follows its drain
      this.crestOwed = opts.state.crestOwed;
    }
  }

  /** The state a fresh process resumes from. */
  state(): GitNaluState {
    return { crestOwed: this.crestOwed, raiseOwed: this.raiseOwed };
  }

  private emit(): void {
    this.onState?.(this.state());
  }

  private markCrest(): void {
    if (this.crestFlying) return;
    this.crestFlying = true;
    this.crest.mark();
  }

  /**
   * THE ENGINE'S QUIET: no wave flies, and the hot pool reads drained (or the waves hold). There an owed crest starts; once no
   * crest stays owed, an owed raise starts. Every wave's end, every crest's end and a fresh process call it.
   */
  private breathe(): void {
    if (this.yieldedTo !== null || this.flying || !this.drained()) return;
    if (this.crestOwed) { this.markCrest(); return; }
    if (this.raiseOwed && !this.raiseAsked) {
      this.raiseAsked = true;
      this.raises.mark(this.repo);
    }
  }

  /** The backlog reads drained: the hot pool holds no head, or the waves hold (nothing will drain it). */
  private drained(): boolean {
    return this.held || this.nalu.depth() === 0;
  }

  /**
   * Resolve when no crest flies, no raise runs or waits, and no crest stands owed over a drained backlog: the host may turn its
   * image then. THE SWEEP FOLLOWS THE DRAIN: where heads still queue, an owed crest stays owed (the state carries it to the next
   * image, whose first tick waves the backlog and sweeps once after); idle never starts a sweep ahead of the backlog.
   */
  async idle(): Promise<void> {
    for (;;) {
      // a yielding wave starts nothing: what it owes rides the state to the next image, or runs once the hand steps out
      if (this.yieldedTo !== null) { await this.raises.idle(); return; }
      if (this.crestOwed && (this.crestFlying || this.drained())) {
        const done = new Promise<void>((resolve) => this.crestWaiters.push(resolve));
        if (!this.flying) this.markCrest();
        await done;
      }
      await this.raises.idle();
      if (!this.crestOwed || (!this.crestFlying && !this.drained())) return;
    }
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
      this.meter.arrived(1);
      this.refs.set(about.branch, about.sha);
      if (e.verdict) this.verdicts.set(about.branch, e.verdict);
      else this.verdicts.delete(about.branch);
      this.unanswered.set(about.branch, [...(this.unanswered.get(about.branch) ?? []), e.title]);
      if (this.live.has(about.branch)) continue;
      const head: GitHead = { branch: about.branch, owner: e.owner, entry: e.title };
      this.live.set(about.branch, head);
      this.nalu.enqueue(head);
    }
  }

  /** The wave gate as it stands: derived from what this nalu measured so far (unmeasured: depth 1, no wait). */
  gate(): FlushGate {
    return breathingGate(this.meter.measured(this.now()));
  }

  /** One beat: the wave gate crests on its derived depth or wait (or now, forced). A held nalu runs no wave. A refusal
   *  already wrote its verdicts. */
  async tick(force = false): Promise<number> {
    if (this.yieldedTo !== null) return 0;
    if (this.held) { this.breathe(); return 0; }
    this.clearLanded();
    this.flying = true;
    try {
      this.nalu.setGate(this.gate());
      return await this.nalu.tick(this.now(), force);
    } catch {
      return 0;
    } finally {
      this.flying = false;
      this.breathe();
    }
  }

  /**
   * One control, by its word; `branch` names the head for finish, alone and bounce. Answers one line saying what moved, or
   * throws naming why nothing could (a head no wave holds).
   */
  async control(word: GitControl, opts: { readonly branch?: string; readonly note?: string } = {}): Promise<string> {
    const needHead = (): GitHead => {
      const h = opts.branch ? this.live.get(opts.branch) : undefined;
      if (!h) throw new Error(`${word}: no live head on ${opts.branch ?? "(no branch named)"}; name a branch the wave holds (cure: branch=<branch>)`);
      return h;
    };
    switch (word) {
      case "hold": this.held = true; return "the waves hold";
      case "resume": this.held = false; return "the waves resume";
      case "take": {
        if (this.yieldedTo !== null) return `the wave yields to ${this.yieldedTo}: no wave taken (it resumes once that act ends)`;
        const n = await this.tick(true);
        return this.held ? "the waves hold: no wave taken (resume first)" : `a wave taken: ${n} landed`;
      }
      case "finish": {
        const h = needHead();
        const n = this.nalu.release((x) => x.branch === h.branch);
        return n ? `${h.branch} rejoins the next wave` : `${h.branch} rests queued already`;
      }
      case "alone": {
        const h = needHead();
        this.nalu.drop((x) => x.branch === h.branch);
        this.flying = true;
        try {
          const answer = await this.offerSmall([h]);
          if (answer.green) {
            this.landedOne([h], answer);
            return `${h.branch} landed alone`;
          }
          this.bounceOne(h, redAlone(answer));
          return `${h.branch} red alone: bounced`;
        } finally {
          this.flying = false;
          this.breathe();
        }
      }
      case "bounce": {
        const h = needHead();
        this.nalu.drop((x) => x.branch === h.branch);
        this.bounceOne(h, opts.note ?? "bounced by a peer's control");
        return `${h.branch} bounced`;
      }
      case "raise": this.raiseAsked = true; this.raises.mark(this.repo); return `a raise of ${this.repo} marked`;
      case "hold-raise": this.raiseHeld = true; return "raises hold";
      case "release-raise": {
        this.raiseHeld = false;
        if (this.raiseOwed) { this.raiseAsked = true; this.raises.mark(this.repo); return "raises resume: the owed raise runs"; }
        return "raises resume";
      }
    }
  }

  /**
   * THE STEP-IN: yield to a declared hand (`who` names it), or step back in with null. While it yields no wave, crest or raise
   * starts; an owed crest or raise waits, and runs by itself once the wave steps back in.
   */
  yieldTo(who: string | null): void {
    const was = this.yieldedTo;
    this.yieldedTo = who;
    if (was !== null && who === null) this.breathe();
  }

  /** The hand the wave yields to now, or null. */
  yielding(): string | null {
    return this.yieldedTo;
  }

  /** Whether the waves or the raises hold now (a readable state for the host loop's records). */
  holds(): { readonly waves: boolean; readonly raises: boolean; readonly raiseOwed: boolean } {
    return { waves: this.held, raises: this.raiseHeld, raiseOwed: this.raiseOwed };
  }

  /** Observability: the wave's counters and the live heads. */
  stats(): { readonly queued: number; readonly held: number; readonly bounced: number; readonly live: number } {
    const s = this.nalu.stats();
    return { queued: s.depth, held: s.held, bounced: s.deadLettered, live: this.live.size };
  }

  /** Resolve when no raise runs or waits. */
  raisesIdle(): Promise<void> {
    return this.raises.idle();
  }

  dispose(): void {
    this.crest.dispose();
    void this.raises.settle();
  }

  /**
   * Before a crest forms: a head whose sha the target already contains brings no commit, so it answers landed (naming the
   * target sha) and leaves the queue; the crest takes only heads that bring commits. It counts toward no crest.
   */
  private clearLanded(): void {
    const contained = this.doors.contained;
    if (!contained) return;
    for (const h of [...this.live.values()]) {
      const sha = this.refs.get(h.branch);
      const at = sha ? contained.call(this.doors, sha) : undefined;
      if (at === undefined) continue;
      this.nalu.drop((x) => x.branch === h.branch);
      this.headVerdict("landed", h, `already in ${this.branch}@${at}: nothing to merge`);
      this.live.delete(h.branch);
    }
  }

  private votumHead(h: GitHead): VotumHead {
    const entries = this.unanswered.get(h.branch) ?? [];
    const verdict = this.verdicts.get(h.branch);
    return { branch: h.branch, sha: this.refs.get(h.branch) ?? "", owner: h.owner, entry: entries.at(-1) ?? h.entry, entries: entries.length ? [...entries] : [h.entry], ...(verdict ? { verdict } : {}) };
  }

  /** A verdict on one head: it names every unanswered entry of the branch, which then leave the inbox. */
  private headVerdict(kind: GitVerdictKind, h: GitHead, note: string): void {
    this.doors.verdict({ kind, repo: this.repo, branch: this.branch, head: this.votumHead(h), note });
    this.unanswered.delete(h.branch);
  }

  private bounceOne(h: GitHead, note: string): void {
    this.headVerdict("bounced", h, note);
    this.live.delete(h.branch);
  }

  /** Landed heads leave; their weight owes a crest, which runs once the engine reads quiet. */
  private landedOne(landed: readonly GitHead[], answer: BenchAnswer): void {
    for (const h of landed) {
      this.headVerdict("landed", h, answer.note ?? `landed on ${this.branch}${answer.sha ? `@${answer.sha}` : ""}`);
      this.live.delete(h.branch);
    }
    if (landed.length === 0) return;
    this.landings++;
    this.crestOwed = true;
    this.emit();
  }

  private forget(h: GitHead): void {
    this.live.delete(h.branch);
    for (const title of this.unanswered.get(h.branch) ?? [h.entry]) this.seen.delete(title);
    this.unanswered.delete(h.branch);
  }

  /** One small-tier gate; its span feeds the meter's S. */
  private async offerSmall(heads: readonly GitHead[]): Promise<BenchAnswer> {
    const t0 = this.now();
    try {
      return await this.doors.offer({ repo: this.repo, branch: this.branch, tier: "small", heads: heads.map((h) => this.votumHead(h)) });
    } finally {
      this.meter.ran(this.now() - t0);
    }
  }

  /** The wave SINK: split red batches through the same gate; a moved target keeps the causal retry. */
  private async wave(batch: readonly GitHead[]): Promise<number> {
    const retry: GitHead[] = [];
    let count = 0;
    const gate = async (heads: readonly GitHead[], isolated: boolean): Promise<void> => {
      const answer = await this.offerSmall(heads);
      const redBranches = answer.green ? new Set<string>() : new Set(answer.red ?? heads.map((h) => h.branch));
      const refused = heads.filter((h) => redBranches.has(h.branch));
      const landed = heads.filter((h) => !redBranches.has(h.branch));
      this.landedOne(landed, answer);
      count += landed.length;
      if (!refused.length) return;
      // The landing door identifies a target that moved under its gate in this line.
      const moved = /develop moved from .+ to .+ under the gate/.test(answer.note ?? "");
      if (moved || (!isolated && heads.length === 1)) {
        for (const h of refused) {
          this.headVerdict("red", h, answer.note ?? "the wave read red: push a fix to re-ride");
          retry.push(h);
        }
      } else if (refused.length === 1 && heads.length === 1) {
        // THE CULPRIT STANDS ALONE: only it bounces, carrying its red-alone line
        this.bounceOne(refused[0]!, redAlone(answer));
      } else if (refused.length === 1) {
        await gate(refused, true);
      } else {
        // THE BISECT: halves gate in turn (a green half lands at once, so the next half gates over it); a red half recurses
        const middle = Math.floor(refused.length / 2);
        await gate(refused.slice(0, middle), true);
        await gate(refused.slice(middle), true);
      }
    };
    // THE BACKLOG CREST: every head the wave holds rides at once, split only where heads share a file (overlapRounds):
    // each round gates whole, in order, so a head that shares a file with an earlier one crests on top of it.
    const touches = this.doors.touches;
    const touched = (h: GitHead): readonly string[] | undefined => {
      const sha = this.refs.get(h.branch);
      return touches && sha ? touches.call(this.doors, sha, h.branch) : undefined;
    };
    for (const round of overlapRounds(batch, touched, pathsOverlap)) await gate(round, false);
    if (retry.length) throw new FlushRefusal(retry, "the wave read red");
    return count;
  }

  /** The crest: the whole sweep over the target as it stands now; every verdict owes a raise for the repo. */
  private async sweep(): Promise<void> {
    if (this.yieldedTo !== null) {
      // a crest marked before the step-in waits owed: it flies once the hand steps out
      this.crestFlying = false;
      const waiters = this.crestWaiters;
      this.crestWaiters = [];
      for (const resolve of waiters) resolve();
      return;
    }
    const landings = this.landings;
    try {
      const answer = await this.doors.offer({ repo: this.repo, branch: this.branch, tier: "whole", heads: [] });
      try {
        if (answer.green) {
          this.doors.verdict({ kind: "crest-green", repo: this.repo, branch: this.branch, note: answer.note ?? "the crest reads green" });
        } else {
          this.doors.verdict({ kind: "crest-red", repo: this.repo, branch: this.branch, note: answer.note ?? "the crest reads red: fix forward" });
        }
      } finally {
        this.raiseOwed = true;
      }
    } finally {
      // a landing during this flight leaves the crest owed: one more runs over it
      if (this.landings === landings) this.crestOwed = false;
      this.crestFlying = false;
      this.emit();
      // the owed crest or raise stands marked before idle() wakes, so it never sees a gap between them
      this.breathe();
      const waiters = this.crestWaiters;
      this.crestWaiters = [];
      for (const resolve of waiters) resolve();
    }
  }

  private async raise(repo: string): Promise<void> {
    if (this.yieldedTo !== null) {
      // parked under the step-in: raiseAsked clears, so the wave's own breath marks it again once the hand steps out
      this.raiseOwed = true;
      this.raiseAsked = false;
      this.doors.verdict({ kind: "raise-held", repo, branch: this.branch, note: `the wave yields to ${this.yieldedTo}; the owed raise runs once that act ends` });
      this.emit();
      return;
    }
    if (this.raiseHeld) {
      // parked: raiseAsked stays set, so only release-raise (or raise) marks it again
      this.raiseOwed = true;
      this.doors.verdict({ kind: "raise-held", repo, branch: this.branch, note: "a crest owes a raise; raises hold (release-raise runs it)" });
      this.emit();
      return;
    }
    try {
      await this.doors.raise(repo);
      this.doors.verdict({ kind: "raised", repo, branch: this.branch, note: "raised from the crest" });
    } catch (error) {
      const why = error instanceof Error ? error.message : String(error);
      // A rite that stopped at the hand reads as a hand act waiting, never as a failure: its door carries `awaitsHand` on the fault.
      if (error instanceof Error && (error as Error & { awaitsHand?: unknown }).awaitsHand === true) this.doors.verdict({ kind: "raise-awaits-hand", repo, branch: this.branch, note: `the raise awaits the hand: ${why}` });
      else this.doors.verdict({ kind: "raise-failed", repo, branch: this.branch, note: `the raise failed: ${why}` });
    } finally {
      this.raiseOwed = false;
      this.raiseAsked = false;
      this.emit();
    }
  }
}
