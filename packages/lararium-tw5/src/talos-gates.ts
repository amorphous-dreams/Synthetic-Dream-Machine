/**
 * talos-gates: TALOS JUDGES WHAT LANDS (lar:///ha.ka.ba/forge/talos-sprite). Three apertures over the Nalu seats:
 *
 *   head@pulse     a spirit proves its own work and queues `about=<branch>@<sha>` to the repository branch's inbox.
 *   wave@beat      ACCUMULATE: queued heads, conserved, drain as one wave and offer a small-tier votum. Every head queued
 *                  when a wave starts rides it; heads arriving during its flight ride the next wave after it lands, so no
 *                  clock tunes the gate. A refused head rests held until its branch's ref moves. Disjoint heads ride one
 *                  crest, heads sharing a file crest in sequence, and a red crest lands nothing and splits (its named
 *                  culprits apart, else in halves) until the culprit stands alone.
 *   crest@measure  COALESCE: a landed wave owes a whole-tier sweep, run once the engine reads quiet. One flies at a time.
 *   raise@arc      a finished crest owes a raise, run once no crest stays owed.
 *
 * THE RESERVE = THE INBOX: a spilled head leaves memory and the next ingest reads its entry again. Pure: doors and yield
 * enter as ports, and nothing reads a clock.
 */
import { AccumulateSeat, CoalesceSeat, FlushRefusal, type FlushGate } from "@lararium/mesh/nalu";
import { overlapRounds, pathsOverlap } from "@lararium/mesh/wave-crest";

/** One stream entry the target's inbox answers: a head asking to land. */
export interface GitInboxEntry {
  /** the entry's own title; verdicts name it in `caused-by`. */
  readonly title: string;
  /** the head's owner (the pet whose stream the entry rides); verdicts address it in `to`. */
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
  /** the newest entry naming this branch. */
  readonly entry: string;
  /** every entry naming this branch that no verdict has answered yet; a verdict names them all in `caused-by`. */
  readonly entries: readonly string[];
}

/** The bench votum the carrier offers and the herm answers once. */
export interface BenchVotum {
  /** the forge whose benches the heads ride. */
  readonly forge: string;
  /** the repo the heads land in (@lararium/mesh `repoNameOf`, `<owner>-<repo>`). */
  readonly repo: string;
  /** the target trunk the wave lands on (the forge wiki's entry for the gated repo). */
  readonly branch: string;
  /** small: one wave of heads; whole: the crest's full sweep over the target (no heads). */
  readonly tier: "small" | "whole";
  readonly heads: readonly VotumHead[];
  /** a whole-tier sweep: the target's sha the last landing named, so one sweep msg answers per landed trunk head. */
  readonly at?: string;
  readonly control?: true;
}

/** A gate the forge cannot run: the landing holds for the seat that can, never a silent skip. */
export interface BenchHold {
  /** the gate the forge could not run (`tools/*.test.mjs`). */
  readonly gate: string;
  /** the seat it awaits (the familiar's host seat). */
  readonly seat: string;
}

/** The herm's one answer. `red` names the refused heads' branches; absent on a red answer, every head refuses. A red answer
 *  landed nothing: the heads it leaves unnamed gate again. `held` names a gate only a host seat runs: every head the crest
 *  carried holds for that seat, neither landed nor red. */
export interface BenchAnswer {
  readonly green: boolean;
  readonly red?: readonly string[];
  readonly held?: BenchHold;
  /** the target's sha after a green landing. */
  readonly sha?: string;
  readonly note?: string;
  /**
   * THE CREST LEFT UNANSWERED (talos.ready.crests-whole): the record the offer waited on left the wiki before any hand answered
   * it (a `lares delete`), so it carries no verdict. Every head it carried that still stands live leaves the flight and queues
   * again, gathering whole with the heads queued behind it on the next wave.
   */
  readonly gone?: true;
  readonly base?: string;
}

export type GitVerdictKind = "landed" | "red" | "trunk-red" | "bounced" | "held" | "crest-green" | "crest-red" | "raised" | "raise-failed" | "raise-awaits-hand";

/** A verdict entry: caused-by= the head's entry, to= its owner (a crest or raise verdict names no head). */
export interface GitVerdict {
  readonly kind: GitVerdictKind;
  readonly repo: string;
  readonly branch: string;
  readonly head?: VotumHead;
  readonly note: string;
  /** a head the target already held before any crest carried it (the `contained` door). */
  readonly contained?: boolean;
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
  trunkHead?(): string | undefined;
  /**
   * The paths a head claims: its work record's `touches` (paths or globs) where the record names any, else the files its sha
   * changes against the target (git diff --name-only <target>...<sha>), build-written files left out; undefined where unread.
   * Heads whose claims overlap ({@link pathsOverlap}) crest in sequence. A door left unwired reads every head disjoint.
   */
  touches?(sha: string, branch: string): readonly string[] | undefined;
}

export interface GitNaluOptions {
  /** the forge whose benches these gates land. */
  readonly forge: string;
  /** the repo these gates land (@lararium/mesh `repoNameOf`): one gate per (forge, repo). */
  readonly repo: string;
  /** the target trunk, or its reader, read at each use so an edit to the repo's forge entry turns it with no restart. */
  readonly branch: string | (() => string);
  readonly doors: GitNaluDoors;
  /** the host yield before each wave and between runs. */
  readonly yieldPort: () => Promise<void>;
  /** whether a finished crest owes the house a raise, read as the crest ends: only the repo the house builds from raises it. */
  readonly raises?: () => boolean;
}

/** Split `<branch>@<sha>` at its last `@` (a branch may carry `@` nowhere but the split holds anyway). */
export function parseAbout(about: string): { branch: string; sha: string } | null {
  const at = about.lastIndexOf("@");
  if (at <= 0 || at === about.length - 1) return null;
  return { branch: about.slice(0, at), sha: about.slice(at + 1) };
}

/** THE WAVE GATE: no count bounds it. The inbox holds the reserve, and each retry waits on its branch's ref. */
const WAVE_GATE: FlushGate = { maxDepth: Number.POSITIVE_INFINITY, maxRetries: Number.POSITIVE_INFINITY };

/** The red-alone line a lone culprit bounces with: the gate's own line for that head alone (the door's line keeps its own mark). */
const redAlone = (answer: BenchAnswer): string => {
  const note = answer.note ?? "bounced to its owner";
  return /(?:^| · )red alone: /.test(note) ? note : `red alone: ${note}`;
};

export class GitNalu {
  readonly forge: string;
  readonly repo: string;
  private readonly raises_: () => boolean;
  private readonly trunk: string | (() => string);
  private readonly doors: GitNaluDoors;
  /** branch → the ref the newest entry names: the retryKey reads here. */
  private readonly refs = new Map<string, string>();
  /** branch → the entries naming it that no verdict has answered yet, each with the sha it named (the newest last). */
  private readonly unanswered = new Map<string, Array<{ readonly title: string; readonly sha: string }>>();
  /** branch → its live head (queued, flying or held); a newer entry for it folds into `refs`. */
  private readonly live = new Map<string, GitHead>();
  private readonly seen = new Set<string>();
  private readonly nalu: AccumulateSeat<GitHead>;
  /** the target's sha the newest landing named: the sweep reads the trunk there. */
  private lastSha: string | undefined;
  private generation = 0;
  /** the trunk a control read red, and the generation it read at: no wave gates there again until either moves. */
  private trunkFault: { readonly generation: number; readonly trunk: string | undefined } | undefined;
  private readonly trunkHeld = new Set<string>();
  private controlCache = new Map<string, Promise<BenchAnswer>>();
  private observedTrunk: string | undefined;
  /** heads landed since the nalu stood. */
  private landedCount = 0;
  /** heads held for a host seat since the nalu stood. */
  private heldCount = 0;
  private readonly crest: CoalesceSeat<"crest">;
  private readonly raises: CoalesceSeat<string>;
  private raiseOwed = false;
  private crestOwed = false;
  /** each landing moves this; a crest clears the owed weight only where no landing moved it during its flight. */
  private landings = 0;
  /** a crest marked or flying. */
  private crestFlying = false;
  /** a wave gate flies. */
  private flying = false;
  /** an owed raise stands marked. */
  private raiseAsked = false;
  private crestWaiters: Array<() => void> = [];

  /** The trunk the gates target, read now. */
  get branch(): string { return typeof this.trunk === "function" ? this.trunk() : this.trunk; }

  constructor(opts: GitNaluOptions) {
    this.forge = opts.forge;
    this.repo = opts.repo;
    this.raises_ = opts.raises ?? (() => true);
    this.trunk = opts.branch;
    this.doors = opts.doors;
    const { yieldPort } = opts;
    const report = (error: unknown, at: unknown): void => console.error("[talos-gates] run failed", at, error);
    this.nalu = new AccumulateSeat<GitHead>(
      {
        flush: (batch) => this.flight(batch),
        pick: (waiting) => this.crestOf(waiting),
        // the inbox holds the reserve: a spilled head leaves memory, and the next ingest reads its entry again
        onOverflow: (heads) => { for (const h of heads) this.forget(h); },
        onDeadLetter: (heads) => { for (const h of heads) this.bounceOne(h, "red past its retries: bounced to its owner"); },
        retry: { cause: (h) => `${this.refs.get(h.branch) ?? ""}${this.trunkHeld.has(h.branch) ? `/${this.generation}/${this.doors.trunkHead?.() ?? ""}` : ""}` },
        yieldPort,
        // a red wave already wrote its verdicts; a door that threw wrote none, so it reports
        report: (error, at) => { if (!(error instanceof FlushRefusal)) report(error, at); },
      },
      WAVE_GATE,
    );
    this.crest = new CoalesceSeat<"crest">({
      run: () => this.sweep(),
      yieldPort,
      report,
      // NO WINDOW: the crest starts once the host comes back, and the engine's quiet decides when it is marked
      start: "host-task",
    });
    this.raises = new CoalesceSeat<string>({ run: (repo) => this.raise(repo), yieldPort, report });
  }

  private markCrest(): void {
    if (this.crestFlying) return;
    this.crestFlying = true;
    this.crest.mark("crest");
  }

  /**
   * THE ENGINE'S QUIET: no wave flies, and the hot pool reads drained (or the waves hold). There an owed crest starts; once no
   * crest stays owed, an owed raise starts. Every wave's end and every crest's end call it.
   */
  private breathe(): void {
    if (this.flying || !this.drained()) return;
    if (this.crestOwed) { this.markCrest(); return; }
    if (this.raiseOwed && !this.raiseAsked) {
      this.raiseAsked = true;
      this.raises.mark(this.repo);
    }
  }

  /** The backlog reads drained: the hot pool holds no head. */
  private drained(): boolean {
    return this.nalu.depth() === 0;
  }

  /** Resolve once no wave stands owed or flies (held heads do not hold it). */
  waves(): Promise<void> {
    return this.nalu.rested();
  }

  /**
   * Resolve when no crest flies, no raise runs or waits, and no crest stands owed over a drained backlog. THE SWEEP FOLLOWS
   * THE DRAIN: where heads still queue, an owed crest stays owed; idle never starts a sweep ahead of the backlog.
   */
  async idle(): Promise<void> {
    for (;;) {
      await this.nalu.rested();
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
   * an entry for a branch already live only moves its ref, and that move wakes a held head to ride again.
   */
  ingest(entries: readonly GitInboxEntry[]): void {
    for (const e of entries) {
      if (this.seen.has(e.title)) continue;
      const about = parseAbout(e.about);
      if (!about) continue;
      this.seen.add(e.title);
      this.generation++;
      this.refs.set(about.branch, about.sha);
      this.unanswered.set(about.branch, [...(this.unanswered.get(about.branch) ?? []), { title: e.title, sha: about.sha }]);
      if (this.live.has(about.branch)) { this.nalu.wake(); continue; } // a moved ref: a held head reads its cause again
      const head: GitHead = { branch: about.branch, owner: e.owner, entry: e.title };
      this.live.set(about.branch, head);
      this.nalu.enqueue(head);
    }
  }

  /** A changed trunk reopens held waves. */
  trunkMoved(): void { this.observedTrunk = undefined; this.nalu.wake(); }

  /** A head whose proof left: it drops unanswered, and the same entry may queue it again. */
  withdraw(branch: string): void {
    const h = this.live.get(branch);
    if (!h) return;
    this.nalu.drop((x) => x.branch === branch);
    this.forget(h);
  }

  /** The wave gate: no count and no clock tunes it; `crestOf` picks each wave. */
  gate(): FlushGate {
    return WAVE_GATE;
  }

  /** Observability: the wave's counters, the heads landed and the live heads. */
  stats(): { readonly queued: number; readonly held: number; readonly bounced: number; readonly live: number; readonly landed: number; readonly seated: number } {
    const s = this.nalu.stats();
    return { queued: s.depth, held: s.held, bounced: s.deadLettered, live: this.live.size, landed: this.landedCount, seated: this.heldCount };
  }

  /** Resolve when no raise runs or waits. */
  raisesIdle(): Promise<void> {
    return this.raises.idle();
  }

  dispose(): void {
    this.nalu.close();
    void this.crest.settle();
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
      this.headVerdict("landed", h, `already in ${this.branch}@${at}: nothing to merge`, true);
      this.live.delete(h.branch);
    }
  }

  private votumHead(h: GitHead): VotumHead {
    const entries = (this.unanswered.get(h.branch) ?? []).map((e) => e.title);
    return { branch: h.branch, sha: this.refs.get(h.branch) ?? "", owner: h.owner, entry: entries.at(-1) ?? h.entry, entries: entries.length ? entries : [h.entry] };
  }

  /**
   * A verdict on one head: it names every unanswered entry of the branch, which then leave the inbox. THE VERDICT SPEAKS FOR THE
   * SHA ITS CREST CARRIED (forge-hand.the-crest.reads-the-head-origin-holds): where the branch's ref moved off `carried` while the
   * crest flew, the verdict names `carried` and answers only the entries naming an older sha; the entries naming the new head stay
   * unanswered, and the caller queues the head again at once. Answers whether the ref moved.
   */
  private headVerdict(kind: GitVerdictKind, h: GitHead, note: string, contained = false, carried?: string): boolean {
    const now = this.refs.get(h.branch) ?? "";
    const moved = carried !== undefined && carried !== now;
    const all = this.unanswered.get(h.branch) ?? [];
    const answers = (moved ? all.filter((e) => e.sha !== now) : all).map((e) => e.title);
    const head: VotumHead = { branch: h.branch, sha: moved ? carried : now, owner: h.owner, entry: answers.at(-1) ?? h.entry, entries: answers.length ? answers : [h.entry] };
    this.doors.verdict({ kind, repo: this.repo, branch: this.branch, head, note, ...(contained ? { contained: true } : {}) });
    if (moved) this.unanswered.set(h.branch, all.filter((e) => e.sha === now));
    else this.unanswered.delete(h.branch);
    return moved;
  }

  /** A head answered while its ref moved rides again at its new head; one answered at the head it still names leaves. */
  private answeredAt(h: GitHead, moved: boolean): void {
    if (moved) this.nalu.enqueue(h);
    else this.live.delete(h.branch);
  }

  private bounceOne(h: GitHead, note: string): void {
    this.headVerdict("bounced", h, note);
    this.live.delete(h.branch);
  }

  /** Landed heads leave; their weight owes a crest, which runs once the engine reads quiet. */
  private landedOne(landed: readonly GitHead[], answer: BenchAnswer, carried: ReadonlyMap<string, string>): void {
    for (const h of landed) this.answeredAt(h, this.headVerdict("landed", h, answer.note ?? `landed on ${this.branch}${answer.sha ? `@${answer.sha}` : ""}`, false, carried.get(h.branch)));
    if (landed.length === 0) return;
    if (answer.sha) this.lastSha = answer.sha;
    this.landedCount += landed.length;
    this.landings++;
    this.crestOwed = true;
  }

  /**
   * HOLDS THE UNRUNNABLE: a crest whose gate only a host seat runs holds every head it carried for that seat. Each head answers
   * `held` naming the gate and the seat, and leaves the queue without forgetting its entry, so the same proof never re-asks the
   * forge; a pushed ref (a new entry) rides again, and the seat's landing answers on the crest record itself.
   */
  private heldFor(heads: readonly GitHead[], hold: BenchHold, note: string | undefined, carried: ReadonlyMap<string, string>): void {
    for (const h of heads) this.answeredAt(h, this.headVerdict("held", h, note ?? `held for ${hold.seat}: ${hold.gate} runs only there`, false, carried.get(h.branch)));
    this.heldCount += heads.length;
  }

  /** A crest gone unanswered speaks no verdict: each head it carried that still stands live goes back ahead of those waiting. */
  private regather(heads: readonly GitHead[]): void {
    this.nalu.restore(heads.filter((h) => this.live.get(h.branch) === h));
  }

  private forget(h: GitHead): void {
    this.live.delete(h.branch);
    this.trunkHeld.delete(h.branch);
    for (const title of this.unanswered.get(h.branch)?.map((e) => e.title) ?? [h.entry]) this.seen.delete(title);
    this.unanswered.delete(h.branch);
  }

  /** A red head whose ref moved while its crest flew: the red names the carried sha, and the head queues again. */
  private answeredMoved(h: GitHead, answer: BenchAnswer, carried: ReadonlyMap<string, string>): boolean {
    const was = carried.get(h.branch);
    if (was === undefined || was === (this.refs.get(h.branch) ?? "")) return false;
    this.answeredAt(h, this.headVerdict("red", h, answer.note ?? "the wave read red: push a fix to re-ride", false, was));
    return true;
  }

  /** One small-tier gate. */
  private offerSmall(heads: readonly GitHead[]): Promise<BenchAnswer> {
    const at = this.observedTrunk ?? this.doors.trunkHead?.();
    return this.doors.offer({ forge: this.forge, repo: this.repo, branch: this.branch, tier: "small", heads: heads.map((h) => this.votumHead(h)), ...(at ? { at } : {}) });
  }

  /**
   * THE BACKLOG CREST: every waiting head that shares no file with an earlier one rides at once (overlapRounds' first round). The
   * rest wait in place, and the next wave picks again over everyone then waiting: a head that shares a file crests on top of the
   * earlier one, never passed by a later head on that file, and an arrival in flight rides the very next crest. A head the
   * target already contains brings no commit, so it holds no file from anyone.
   */
  private crestOf(waiting: readonly GitHead[]): readonly GitHead[] {
    const { touches, contained } = this.doors;
    return overlapRounds(waiting, (h) => {
      const sha = this.refs.get(h.branch);
      if (!touches || !sha || contained?.call(this.doors, sha) !== undefined) return undefined;
      return touches.call(this.doors, sha, h.branch);
    }, pathsOverlap)[0] ?? [];
  }

  /**
   * One wave's flight: heads the target already holds answer landed first and leave; the rest ride the wave. Its end reads
   * the engine's quiet, where an owed crest or raise may start.
   */
  private async flight(batch: readonly GitHead[]): Promise<number> {
    this.clearLanded();
    for (const h of batch) this.trunkHeld.delete(h.branch);
    this.flying = true;
    try {
      return await this.wave(batch.filter((h) => this.live.get(h.branch) === h));
    } finally {
      this.flying = false;
      this.breathe();
    }
  }

  /**
   * The wave SINK: one crest gates whole, and a red one splits through the same gate; a moved target keeps the causal retry. A
   * trunk a control read red holds every later crest too, unasked, until the trunk moves or a new head joins.
   */
  private async wave(batch: readonly GitHead[]): Promise<number> {
    const trunkNow = this.doors.trunkHead?.();
    if (this.trunkFault && this.trunkFault.generation === this.generation && this.trunkFault.trunk === trunkNow) {
      for (const h of batch) this.trunkHeld.add(h.branch);
      throw new FlushRefusal(batch, `${this.branch} still reads red`);
    }
    this.trunkFault = undefined;
    const retry: GitHead[] = [];
    let count = 0;
    let trunkRed = false;
    const startGeneration = this.generation;
    const startTrunk = trunkNow;
    const gate = async (heads: readonly GitHead[], isolated: boolean): Promise<void> => {
      // the sha each head rides at, read as the votum forms: a ref that moves during the flight reads different at the answer
      const carried = new Map(heads.map((h) => [h.branch, this.refs.get(h.branch) ?? ""] as const));
      const answer = await this.offerSmall(heads);
      if (answer.gone) return this.regather(heads);
      if (answer.held) return this.heldFor(heads, answer.held, answer.note, carried);
      if (answer.green) {
        this.landedOne(heads, answer, carried);
        count += heads.length;
        return;
      }
      // A REFUSAL LANDS NOTHING: the heads it leaves unnamed stay in hand, and gate again below.
      const redBranches = new Set(answer.red ?? heads.map((h) => h.branch));
      // A REFUSED HEAD WHOSE REF MOVED UNDER ITS CREST rides again at once: the red names the sha the crest carried, and the
      // head at its current ref queues fresh: it never waits on a cause it already reads, nor bisects or bounces for the carried sha.
      const refused = heads.filter((h) => !redBranches.has(h.branch) || !this.answeredMoved(h, answer, carried));
      if (!refused.length) return;
      // The landing door identifies a target that moved under its gate in this line.
      const note = answer.note ?? "";
      const moved = note.includes(`${this.branch} moved from `) && / moved from .+ to .+ under the gate/.test(note);
      if (!moved) {
        const at = answer.base ?? this.doors.trunkHead?.();
        if (!at && this.doors.trunkHead) {
          trunkRed = true;
          retry.push(...refused);
          this.doors.verdict({ kind: "trunk-red", repo: this.repo, branch: this.branch, note: `cannot read ${this.branch}'s head for the trunk control: ${answer.note ?? "landing refused"}` });
          return;
        }
        if (at) {
          let control = this.controlCache.get(at);
          if (!control) {
            control = this.doors.offer({ forge: this.forge, repo: this.repo, branch: this.branch, tier: "small", heads: [], control: true, at });
            this.controlCache.set(at, control);
            control.catch(() => this.controlCache.delete(at));
          }
          const result = await control;
          if (!result.green) {
            if (result.base && !result.base.startsWith(at) && !at.startsWith(result.base)) {
              this.observedTrunk = result.base;
              this.generation++;
            }
            if (result.gone || result.held) this.controlCache.delete(at);
            trunkRed = true;
            for (const h of refused) retry.push(h);
            this.doors.verdict({ kind: "trunk-red", repo: this.repo, branch: this.branch, note: `trunk ${this.branch}@${at}: ${result.note ?? "control refused"}` });
            return;
          }
        }
      }
      if (moved || (!isolated && heads.length === 1)) {
        for (const h of refused) {
          this.headVerdict("red", h, answer.note ?? "the wave read red: push a fix to re-ride");
          retry.push(h);
        }
      } else if (refused.length === 1 && heads.length === 1) {
        // THE CULPRIT STANDS ALONE: only it bounces, carrying its red-alone line
        this.bounceOne(refused[0]!, redAlone(answer));
      } else {
        // THE SPLIT: where the refusal named its culprits, the clean heads gate whole and the culprits after them; where it named
        // none, or every head, THE BISECT halves. The parts gate in turn (a green part lands at once, so the next gates over it),
        // and a red part splits again.
        const clean = refused.filter((h) => !redBranches.has(h.branch));
        const cut = clean.length && clean.length < heads.length ? clean.length : Math.floor(refused.length / 2);
        const order = [...clean, ...refused.filter((h) => redBranches.has(h.branch))];
        for (const part of [order.slice(0, cut), order.slice(cut)]) {
          if (!part.length) continue;
          if (trunkRed) retry.push(...part);
          else await gate(part, true);
        }
      }
    };
    if (batch.length) await gate(batch, false);
    if (retry.length && trunkRed && (this.generation !== startGeneration || this.doors.trunkHead?.() !== startTrunk)) {
      this.regather(retry);
      return count;
    }
    if (trunkRed) {
      this.trunkFault = { generation: startGeneration, trunk: startTrunk };
      for (const h of retry) this.trunkHeld.add(h.branch);
    }
    if (retry.length) throw new FlushRefusal(retry, "the wave read red");
    return count;
  }

  /** The crest: the whole sweep over the target as it stands now; every verdict owes a raise where the repo raises the house. */
  private async sweep(): Promise<void> {
    const landings = this.landings;
    try {
      const answer = await this.doors.offer({ forge: this.forge, repo: this.repo, branch: this.branch, tier: "whole", heads: [], ...(this.lastSha ? { at: this.lastSha } : {}) });
      try {
        if (answer.green) {
          this.doors.verdict({ kind: "crest-green", repo: this.repo, branch: this.branch, note: answer.note ?? "the crest reads green" });
        } else {
          this.doors.verdict({ kind: "crest-red", repo: this.repo, branch: this.branch, note: answer.note ?? "the crest reads red: fix forward" });
        }
      } finally {
        if (this.raises_()) this.raiseOwed = true;
      }
    } finally {
      // a landing during this flight leaves the crest owed: one more runs over it
      if (this.landings === landings) this.crestOwed = false;
      this.crestFlying = false;
      // the owed crest or raise stands marked before idle() wakes, so it never sees a gap between them
      this.breathe();
      const waiters = this.crestWaiters;
      this.crestWaiters = [];
      for (const resolve of waiters) resolve();
    }
  }

  private async raise(repo: string): Promise<void> {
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
    }
  }
}
