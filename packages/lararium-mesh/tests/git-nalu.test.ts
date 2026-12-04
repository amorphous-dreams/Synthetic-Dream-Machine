/**
 * git-nalu — the fourth projection-nalu instance (node lararium → git), over fake vota: heads ingest from
 * the inbox keyed by branch, waves offer a small-tier votum, red heads rest held until their ref moves and
 * bounce past their retries, a landed wave marks the crest, a green crest raises once per repo.
 */
import { describe, expect, test } from "vitest";

import * as mesh from "../src/index.js";
import { GitNalu, parseAbout } from "../src/index.js";
import type { BenchAnswer, BenchVotum, GitInboxEntry, GitNaluState, GitVerdict } from "../src/index.js";

const settle = () => new Promise((r) => setTimeout(r, 0));

/** A fake clock the test moves by hand; each small-tier offer advances it by `cost(votum)` (the gate's span, which the nalu measures). */
function harness(opts: { contained?: (sha: string) => string | undefined; touches?: (sha: string) => readonly string[] | undefined; answer?: (v: BenchVotum) => BenchAnswer; raise?: (repo: string) => Promise<void>; state?: GitNaluState; onState?: (s: GitNaluState) => void; cost?: (v: BenchVotum) => number } = {}) {
  const clock = { t: 0 };
  const vota: BenchVotum[] = [];
  const verdicts: GitVerdict[] = [];
  const raised: string[] = [];
  const nalu = new GitNalu({
    repo: "github.com/o/r",
    branch: "develop",
    now: () => clock.t,
    ...(opts.state ? { state: opts.state } : {}),
    ...(opts.onState ? { onState: opts.onState } : {}),
    yieldFn: async () => {},
    doors: {
      offer: async (v) => { vota.push(v); if (v.tier === "small") clock.t += opts.cost?.(v) ?? 0; return (opts.answer ?? (() => ({ green: true, sha: "d1" })))(v); },
      verdict: (v) => verdicts.push(v),
      raise: opts.raise ?? (async (repo) => { raised.push(repo); }),
      ...(opts.contained ? { contained: opts.contained } : {}),
      ...(opts.touches ? { touches: opts.touches } : {}),
    },
  });
  let n = 0;
  const entry = (owner: string, about: string): GitInboxEntry => ({ title: `e${++n}`, owner, about });
  return { nalu, clock, vota, verdicts, raised, entry, kinds: () => verdicts.map((v) => `${v.kind}${v.head ? `:${v.head.branch}@${v.head.sha}` : ""}`) };
}

describe("parseAbout", () => {
  test("splits <branch>@<sha> at the last @, refuses a bare word", () => {
    expect(parseAbout("spirit/x@abc")).toEqual({ branch: "spirit/x", sha: "abc" });
    expect(parseAbout("nosha")).toBeNull();
    expect(parseAbout("b@")).toBeNull();
  });
});

describe("the wave — heads keyed by branch, one small-tier votum", () => {
  test("a green wave lands its heads, marks the crest, and a green crest raises the repo once", async () => {
    const h = harness();
    h.nalu.ingest([h.entry("a#1", "spirit/a@a1"), h.entry("b#1", "spirit/b@b1")]);
    expect(await h.nalu.tick()).toBe(2);
    expect(h.vota[0]).toMatchObject({ tier: "small", heads: [{ branch: "spirit/a", sha: "a1", owner: "a#1" }, { branch: "spirit/b", sha: "b1" }] });
    await settle(); await settle();
    await h.nalu.raisesIdle();
    expect(h.vota.map((v) => v.tier)).toEqual(["small", "whole"]);
    expect(h.kinds()).toEqual(["landed:spirit/a@a1", "landed:spirit/b@b1", "crest-green", "raised"]);
    expect(h.raised).toEqual(["github.com/o/r"]);
    expect(h.nalu.stats().live).toBe(0);
  });

  test("a repeated inbox read enqueues nothing twice; a newer entry for a live branch moves its ref only", async () => {
    const h = harness();
    const e1 = h.entry("a#1", "spirit/a@a1");
    h.nalu.ingest([e1]);
    h.nalu.ingest([e1, h.entry("a#1", "spirit/a@a2")]);
    expect(h.nalu.stats().queued).toBe(1);
    expect(await h.nalu.tick()).toBe(1); // an unmeasured gate crests what it holds
    expect(h.vota[0]!.heads).toEqual([{ branch: "spirit/a", sha: "a2", owner: "a#1", entry: "e2", entries: ["e1", "e2"] }]);
    // the verdict names every entry the branch carried, so each leaves the inbox
    expect(h.verdicts[0]!.head!.entries).toEqual(["e1", "e2"]);
  });
});

describe("a queue entry's verdict rides the votum (GateFirstInTheForge)", () => {
  test("the newest entry's verdict id rides its head; a newer entry carrying none clears it, so a moved head never reuses an old proof", async () => {
    const h = harness();
    const rev = "f".repeat(40);
    h.nalu.ingest([{ ...h.entry("a#1", "spirit/a@a1"), verdict: rev }, h.entry("b#1", "spirit/b@b1")]);
    await h.nalu.tick();
    expect(h.vota[0]!.heads).toEqual([
      { branch: "spirit/a", sha: "a1", owner: "a#1", entry: "e1", entries: ["e1"], verdict: rev },
      { branch: "spirit/b", sha: "b1", owner: "b#1", entry: "e2", entries: ["e2"] },
    ]);
    const g = harness({ answer: () => ({ green: false, red: ["spirit/a"] }) });
    g.nalu.ingest([{ ...g.entry("a#1", "spirit/a@a1"), verdict: rev }]);
    await g.nalu.tick();
    g.nalu.ingest([g.entry("a#1", "spirit/a@a2")]);
    await g.nalu.tick(true);
    expect(g.vota.at(-1)!.heads[0]).not.toHaveProperty("verdict");
  });
});

describe("the wave gate derives from what the nalu measured (gate-tuning), never a hand-typed number", () => {
  test("no hand-typed gate rides the module", () => {
    expect(mesh).not.toHaveProperty("GIT_WAVE_GATE");
  });

  test("an unmeasured nalu crests what it holds at once; that wave measures S, and λ reads off the heads' arrivals", async () => {
    const h = harness({ cost: () => 1000 });
    expect(h.nalu.gate()).toMatchObject({ depth: 1, maxWaitMs: 0 });
    h.nalu.ingest(["a", "b", "c", "d"].map((x) => h.entry(`${x}#1`, `spirit/${x}@${x}1`)));
    expect(await h.nalu.tick()).toBe(4);
    // S = 1000 ms; λ = 4 heads / 1000 ms → depth √(2·0.004·1000) = √8 → 3; the wait = S
    expect(h.nalu.gate()).toMatchObject({ depth: 3, maxWaitMs: 1000 });
  });

  test("a shallow queue holds inside the derived wait and crests once it reaches the derived depth", async () => {
    let cost = 1000;
    const h = harness({ cost: () => cost });
    h.nalu.ingest(["a", "b", "c", "d"].map((x) => h.entry(`${x}#1`, `spirit/${x}@${x}1`)));
    await h.nalu.tick(); // t 0 → 1000: S = 1000
    cost = 10;
    h.nalu.ingest([h.entry("e#1", "spirit/e@e1")]);
    expect(await h.nalu.tick()).toBe(1); // a full wait passed since the last wave began: it crests
    // t = 1010: S = 505; λ = 6 / 1010 → depth √(2·λ·S) = √6 → 2; the last wave began at 1000, so the wait runs to 1505
    h.nalu.ingest([h.entry("f#1", "spirit/f@f1")]);
    expect(await h.nalu.tick()).toBe(0); // one head, inside the wait: it holds
    expect(h.vota.filter((v) => v.tier === "small")).toHaveLength(2);
    h.clock.t = 1200; // λ = 7 / 1200 → depth √(2·λ·505) ≈ 2.4 → 2, still inside the wait
    h.nalu.ingest([h.entry("g#1", "spirit/g@g1")]);
    expect(await h.nalu.tick()).toBe(2); // the derived depth crests it
  });
});

describe("a backlog crests at once: every family disjoint by touched files rides one crest; overlapping ones follow in sequence", () => {
  test("disjoint heads ride one crest whatever S measured; a head sharing a file with an earlier one crests after it", async () => {
    const touched: Record<string, readonly string[]> = { a1: ["tools/x.mjs"], b1: ["tools/y.mjs"], c1: ["tools/x.mjs"], d1: ["tools/z.mjs"], e1: ["tools/q.mjs"] };
    const h = harness({ cost: () => 100, touches: (sha) => touched[sha] });
    // a slow red wave first: under the old slice servo it would shrink the next wave's depth
    h.nalu.ingest([h.entry("w#1", "spirit/w@w1")]);
    await h.nalu.tick();
    h.nalu.ingest(["a", "b", "c", "d", "e"].map((x) => h.entry(`${x}#1`, `spirit/${x}@${x}1`)));
    expect(await h.nalu.tick(true)).toBe(5);
    const small = h.vota.filter((v) => v.tier === "small").map((v) => v.heads.map((x) => x.branch.slice(7)).join(""));
    expect(small).toEqual(["w", "abde", "c"]);
  });

  test("claimed globs overlap: a head whose work claims a directory crests after the head whose file it covers", async () => {
    const touched: Record<string, readonly string[]> = { a1: ["pkg/a.ts"], b1: ["other/b.ts"], c1: ["pkg/**"] };
    const h = harness({ cost: () => 100, touches: (sha) => touched[sha] });
    h.nalu.ingest(["a", "b", "c"].map((x) => h.entry(`${x}#1`, `spirit/${x}@${x}1`)));
    expect(await h.nalu.tick(true)).toBe(3);
    expect(h.vota.filter((v) => v.tier === "small").map((v) => v.heads.map((x) => x.branch.slice(7)).join(""))).toEqual(["ab", "c"]);
  });

  test("no touches door: every head rides one crest", async () => {
    const h = harness({ cost: () => 100 });
    h.nalu.ingest(["a", "b", "c", "d", "e", "f"].map((x) => h.entry(`${x}#1`, `spirit/${x}@${x}1`)));
    expect(await h.nalu.tick()).toBe(6);
    expect(h.vota.filter((v) => v.tier === "small").map((v) => v.heads.length)).toEqual([6]);
  });
});

describe("a head the target already contains", () => {
  test("answers landed naming the target sha and leaves the queue; the crest takes only heads that bring commits", async () => {
    const h = harness({ contained: (sha) => (sha.startsWith("old") ? "t9" : undefined) });
    h.nalu.ingest([h.entry("a#1", "spirit/a@old1"), h.entry("b#1", "spirit/b@old2"), h.entry("c#1", "spirit/c@new1"), h.entry("d#1", "spirit/d@new2")]);
    expect(await h.nalu.tick()).toBe(2);
    expect(h.vota[0]!.heads.map((x) => x.branch)).toEqual(["spirit/c", "spirit/d"]);
    expect(h.verdicts[0]).toMatchObject({ kind: "landed", head: { branch: "spirit/a", entries: ["e1"] } });
    expect(h.verdicts[0]!.note).toContain("t9");
    expect(h.kinds().slice(0, 2)).toEqual(["landed:spirit/a@old1", "landed:spirit/b@old2"]);
    expect(h.nalu.stats().live).toBe(0);
  });

  test("a queue of only stale heads offers no votum and marks no crest", async () => {
    const h = harness({ contained: () => "t9" });
    h.nalu.ingest([h.entry("a#1", "spirit/a@old1")]);
    expect(await h.nalu.tick(true)).toBe(0);
    expect(h.vota).toEqual([]);
    expect(h.kinds()).toEqual(["landed:spirit/a@old1"]);
  });
});

describe("red heads — held until the ref moves (the Drain law), bounced past their retries", () => {
  test("the herm names one red head: the rest land, the red one rests held and re-rides on a pushed fix", async () => {
    let fixed = false;
    const h = harness({ answer: (v) => (v.tier === "whole" || fixed ? { green: true } : { green: false, red: ["spirit/b"], note: "b reads red" }) });
    h.nalu.ingest([h.entry("b#1", "spirit/b@b1")]);
    expect(await h.nalu.tick()).toBe(0);
    expect(h.kinds().slice(0, 1)).toEqual(["red:spirit/b@b1"]);
    expect(h.nalu.stats().held).toBe(1);
    expect(await h.nalu.tick()).toBe(0); // no clock re-arms it
    fixed = true;
    h.nalu.ingest([h.entry("b#1", "spirit/b@b2")]);
    expect(await h.nalu.tick()).toBe(1);
    expect(h.kinds()).toContain("landed:spirit/b@b2");
    expect(h.nalu.stats().held).toBe(0);
  });

  test("a red batch splits through the gate and bounces only the isolated bad head", async () => {
    const h = harness({ answer: (v) => v.tier === "whole" || !v.heads.some((x) => x.branch === "spirit/c")
      ? { green: true }
      : { green: false, note: v.heads.length === 1 ? "c assertion failed" : "batch failed" } });
    h.nalu.ingest(["a", "b", "c", "d"].map((x) => h.entry(`${x}#1`, `spirit/${x}@${x}1`)));
    expect(await h.nalu.tick()).toBe(3);
    expect(h.vota.filter((v) => v.tier === "small").map((v) => v.heads.map((x) => x.branch))).toEqual([
      ["spirit/a", "spirit/b", "spirit/c", "spirit/d"], ["spirit/a", "spirit/b"],
      ["spirit/c", "spirit/d"], ["spirit/c"], ["spirit/d"],
    ]);
    expect(h.verdicts.filter((v) => v.head).map((v) => [v.kind, v.head!.branch, v.note])).toEqual([
      ["landed", "spirit/a", "landed on develop"], ["landed", "spirit/b", "landed on develop"],
      ["bounced", "spirit/c", "red alone: c assertion failed"], ["landed", "spirit/d", "landed on develop"],
    ]);
    expect(h.nalu.stats()).toMatchObject({ held: 0, live: 0 });
  });

  test("a red crest bisects: halves gate in turn, the red half recurses until its culprit stands alone; green halves land, the culprit alone bounces", async () => {
    // the fake bench hand: a door red names every merged head (no per-head blame), as tools/bench-hand.mjs answers
    const h = harness({ answer: (v) => v.tier === "whole" || !v.heads.some((x) => x.branch === "spirit/f")
      ? { green: true, sha: "d1" }
      : { green: false, red: v.heads.map((x) => x.branch), note: v.heads.length === 1 ? "FLOOR GATE NOT LANDED: f's test reads red" : "FLOOR GATE NOT LANDED" } });
    h.nalu.ingest(["a", "b", "c", "d", "e", "f", "g", "h"].map((x) => h.entry(`${x}#1`, `spirit/${x}@${x}1`)));
    expect(await h.nalu.tick()).toBe(7);
    expect(h.vota.filter((v) => v.tier === "small").map((v) => v.heads.map((x) => x.branch.slice(7)).join(""))).toEqual(["abcdefgh", "abcd", "efgh", "ef", "e", "f", "gh"]);
    const bounced = h.verdicts.filter((v) => v.kind === "bounced");
    expect(bounced.map((v) => [v.head!.branch, v.note])).toEqual([["spirit/f", "red alone: FLOOR GATE NOT LANDED: f's test reads red"]]);
    expect(h.verdicts.filter((v) => v.kind === "landed").map((v) => v.head!.branch.slice(7)).join("")).toBe("abcdegh");
    expect(h.verdicts.filter((v) => v.kind === "red")).toEqual([]);
    expect(h.nalu.stats()).toMatchObject({ held: 0, live: 0, bounced: 0 });
  });

  test("a moved target retains the existing refusal retry instead of splitting", async () => {
    const h = harness({ answer: () => ({ green: false, note: "FLOOR GATE NOT LANDED: develop moved from abc to def under the gate" }) });
    h.nalu.ingest([h.entry("a#1", "spirit/a@a1"), h.entry("b#1", "spirit/b@b1")]);
    expect(await h.nalu.tick()).toBe(0);
    expect(h.vota).toHaveLength(1);
    expect(h.nalu.stats().held).toBe(2);
  });

  test("a red head re-rides on each pushed fix: its owner's push decides, no count bounces it", async () => {
    const h = harness({ answer: (v) => (v.tier === "whole" ? { green: true } : { green: false }) });
    for (const sha of ["a1", "a2", "a3", "a4"]) {
      h.nalu.ingest([h.entry("a#1", `spirit/a@${sha}`)]);
      await h.nalu.tick();
    }
    expect(h.kinds()).toEqual(["red:spirit/a@a1", "red:spirit/a@a2", "red:spirit/a@a3", "red:spirit/a@a4"]);
    expect(h.nalu.stats()).toMatchObject({ held: 1, live: 1, bounced: 0 });
  });

  test("the hot pool spills nothing: every head the inbox answers queues (the inbox holds the reserve)", () => {
    const h = harness();
    h.nalu.ingest(Array.from({ length: 40 }, (_, i) => h.entry(`x${i}#1`, `spirit/x${i}@s${i}`)));
    expect(h.nalu.stats()).toMatchObject({ queued: 40, live: 40 });
  });
});

describe("crest and raise", () => {
  test("no crest count rides the module: a landing owes a crest, and the crest runs once the engine reads quiet", async () => {
    let release: () => void = () => {};
    let first = true;
    const vota: string[] = [];
    let n = 0;
    const entry = (owner: string, about: string): GitInboxEntry => ({ title: `q${++n}`, owner, about });
    // hold the first wave's answer open so a head arrives during its flight
    const nalu = new GitNalu({
      repo: "github.com/o/r", branch: "develop", yieldFn: async () => {},
      doors: {
        offer: async (v) => {
          vota.push(v.tier);
          if (first && v.tier === "small") { first = false; await new Promise<void>((r) => { release = r; }); }
          return { green: true };
        },
        verdict: () => {},
        raise: async () => {},
      },
    });
    expect(nalu.state()).toEqual({ crestOwed: false, raiseOwed: false });
    nalu.ingest([entry("a#1", "spirit/a@a1")]);
    const flight = nalu.tick();
    await settle();
    nalu.ingest([entry("b#1", "spirit/b@b1")]);
    release();
    expect(await flight).toBe(1);
    await settle();
    expect(vota).toEqual(["small"]); // a landed wave, a head still queued: the crest stays owed, not run
    expect(nalu.state().crestOwed).toBe(true);
    expect(await nalu.tick()).toBe(1);
    await settle();
    expect(vota).toEqual(["small", "small", "whole"]); // the pool drained: the engine reads quiet and the crest runs
  });

  test("a landing during a crest's flight owes one more crest; the raise waits for the last and runs once", async () => {
    let releaseCrest: ((a: BenchAnswer) => void) | null = null;
    const h = harness({ answer: (v) => (v.tier === "whole" && !releaseCrest ? (new Promise<BenchAnswer>((r) => { releaseCrest = r; }) as unknown as BenchAnswer) : { green: true }) });
    h.nalu.ingest([h.entry("a#1", "spirit/a@a1")]);
    await h.nalu.tick();
    await settle(); await settle();
    expect(h.vota.map((v) => v.tier)).toEqual(["small", "whole"]);
    h.nalu.ingest([h.entry("b#1", "spirit/b@b1")]);
    await h.nalu.tick(); // b lands while the crest flies
    releaseCrest!({ green: true });
    await h.nalu.idle();
    expect(h.vota.map((v) => v.tier)).toEqual(["small", "whole", "small", "whole"]);
    expect(h.kinds()).toEqual(["landed:spirit/a@a1", "landed:spirit/b@b1", "crest-green", "crest-green", "raised"]);
    expect(h.raised).toEqual(["github.com/o/r"]);
  });

  test("a raise never starts while a wave flies: it follows the engine's quiet", async () => {
    let releaseWave: (() => void) | null = null;
    let waves = 0;
    const h = harness({ answer: (v) => {
      if (v.tier === "small" && ++waves === 2) return new Promise<BenchAnswer>((r) => { releaseWave = () => r({ green: false, red: ["spirit/b"], note: "b red" }); }) as unknown as BenchAnswer;
      return { green: true };
    } });
    h.nalu.ingest([h.entry("a#1", "spirit/a@a1")]);
    await h.nalu.tick();
    h.nalu.ingest([h.entry("b#1", "spirit/b@b1")]);
    const flight = h.nalu.tick(); // b's wave flies; a's crest runs meanwhile
    await settle(); await settle(); await settle();
    expect(h.kinds()).toEqual(["landed:spirit/a@a1", "crest-green"]);
    expect(h.raised).toEqual([]); // the raise owed waits on the wave in flight
    releaseWave!();
    await flight;
    await h.nalu.idle();
    expect(h.kinds()).toEqual(["landed:spirit/a@a1", "crest-green", "red:spirit/b@b1", "raised"]);
  });

  test("a red crest reports and raises the repo", async () => {
    const h = harness({ answer: (v) => (v.tier === "whole" ? { green: false, note: "sweep red" } : { green: true }) });
    h.nalu.ingest([h.entry("a#1", "spirit/a@a1")]);
    await h.nalu.tick();
    await settle(); await settle();
    await h.nalu.raisesIdle();
    expect(h.kinds()).toEqual(["landed:spirit/a@a1", "crest-red", "raised"]);
    expect(h.raised).toEqual(["github.com/o/r"]);
  });

  test("a failed raise writes raise-failed and the next green crest raises again", async () => {
    let fail = true;
    const h = harness({ raise: async () => { if (fail) throw new Error("kukulu exit 1"); } });
    h.nalu.ingest([h.entry("a#1", "spirit/a@a1")]);
    await h.nalu.tick();
    await settle(); await settle(); await h.nalu.raisesIdle();
    expect(h.kinds()).toContain("raise-failed");
    fail = false;
    h.nalu.ingest([h.entry("b#1", "spirit/b@b1")]);
    await h.nalu.tick();
    await settle(); await settle(); await h.nalu.raisesIdle();
    expect(h.kinds().at(-1)).toBe("raised");
  });

  test("a raise that awaits the hand writes raise-awaits-hand, a hand act named as such, never raise-failed", async () => {
    const h = harness({ raise: async () => { throw Object.assign(new Error("the kukulu awaits hand (struck fire owed)"), { awaitsHand: true }); } });
    h.nalu.ingest([h.entry("a#1", "spirit/a@a1")]);
    await h.nalu.tick();
    await settle(); await settle(); await h.nalu.raisesIdle();
    expect(h.kinds()).toContain("raise-awaits-hand");
    expect(h.kinds()).not.toContain("raise-failed");
    expect(h.verdicts.find((v) => v.kind === "raise-awaits-hand")?.note).toContain("struck fire owed");
  });
});

describe("the step-in — the wave yields to a declared hand and resumes by itself (work/step-in)", () => {
  test("while it yields no wave runs, take refuses by name, and freeing it lets the gate run again", async () => {
    const h = harness();
    h.nalu.ingest([h.entry("a#1", "spirit/a@a1")]);
    h.nalu.yieldTo("the operator's lares rite kukulu (pid 42)");
    expect(h.nalu.yielding()).toBe("the operator's lares rite kukulu (pid 42)");
    expect(await h.nalu.tick()).toBe(0);
    expect(await h.nalu.control("take")).toMatch(/yields to the operator's lares rite kukulu/);
    expect(h.vota).toEqual([]);
    h.nalu.yieldTo(null);
    expect(h.nalu.yielding()).toBeNull();
    expect(await h.nalu.tick()).toBe(1);
  });

  test("an owed crest and raise wait while it yields, and run by themselves once it ends", async () => {
    const h = harness({ state: { crestOwed: true, raiseOwed: false } });
    h.nalu.yieldTo("a hand");
    await settle(); await settle();
    await h.nalu.idle();
    expect(h.vota).toEqual([]);
    expect(h.raised).toEqual([]);
    h.nalu.yieldTo(null);
    await h.nalu.idle();
    expect(h.kinds()).toEqual(["crest-green", "raised"]);
  });

  test("a crest or raise marked before the step-in parks owed and runs once the hand steps out", async () => {
    const h = harness();
    h.nalu.ingest([h.entry("a#1", "spirit/a@a1")]);
    expect(await h.nalu.tick()).toBe(1);
    h.nalu.yieldTo("a hand");
    await settle(); await settle(); await settle();
    await h.nalu.idle();
    expect(h.raised).toEqual([]);
    expect(h.nalu.state().crestOwed || h.nalu.holds().raiseOwed).toBe(true);
    h.nalu.yieldTo(null);
    await h.nalu.idle();
    expect(h.raised).toEqual(["github.com/o/r"]);
  });
});

describe("the controls — one word each, any peer (house.wave.steers)", () => {
  test("hold stops the waves, take crests a queue now, resume lets the gate run", async () => {
    const h = harness();
    h.nalu.ingest([h.entry("a#1", "spirit/a@a1")]);
    expect(await h.nalu.control("hold")).toBe("the waves hold");
    expect(await h.nalu.tick()).toBe(0);
    expect(await h.nalu.control("take")).toMatch(/no wave taken/);
    expect(await h.nalu.control("resume")).toBe("the waves resume");
    expect(await h.nalu.control("take")).toBe("a wave taken: 1 landed");
    expect(h.nalu.holds()).toEqual({ waves: false, raises: false, raiseOwed: false });
  });

  test("finish re-admits a held head before its ref moves; bounce sends one back; a head no wave holds refuses with its cure", async () => {
    let red = true;
    const h = harness({ answer: (v) => (v.tier === "whole" || !red ? { green: true } : { green: false }) });
    h.nalu.ingest([h.entry("a#1", "spirit/a@a1")]);
    await h.nalu.tick();
    h.nalu.ingest([h.entry("b#1", "spirit/b@b1")]);
    await h.nalu.tick();
    expect(h.nalu.stats().held).toBe(2);
    red = false;
    expect(await h.nalu.control("finish", { branch: "spirit/a" })).toBe("spirit/a rejoins the next wave");
    expect(await h.nalu.tick()).toBe(1);
    expect(await h.nalu.control("bounce", { branch: "spirit/b", note: "stale" })).toBe("spirit/b bounced");
    expect(h.verdicts.at(-1)).toMatchObject({ kind: "bounced", note: "stale", head: { branch: "spirit/b" } });
    expect(h.nalu.stats()).toMatchObject({ held: 0, live: 0 });
    await expect(h.nalu.control("bounce", { branch: "spirit/z" })).rejects.toThrow(/cure: branch=<branch>/);
  });

  test("alone reruns one head by itself: green lands it, red bounces it", async () => {
    let alone = false;
    const h = harness({ answer: (v) => (v.tier === "whole" ? { green: true } : { green: alone && v.heads[0]!.branch === "spirit/a" }) });
    h.nalu.ingest([h.entry("a#1", "spirit/a@a1")]);
    await h.nalu.tick();
    h.nalu.ingest([h.entry("b#1", "spirit/b@b1")]);
    await h.nalu.tick(); // each head rests held
    alone = true;
    expect(await h.nalu.control("alone", { branch: "spirit/a" })).toBe("spirit/a landed alone");
    expect(await h.nalu.control("alone", { branch: "spirit/b" })).toBe("spirit/b red alone: bounced");
    expect(h.vota.filter((v) => v.tier === "small").map((v) => v.heads.map((x) => x.branch))).toEqual([["spirit/a"], ["spirit/b"], ["spirit/a"], ["spirit/b"]]);
    expect(h.nalu.stats()).toMatchObject({ held: 0, live: 0 });
  });

  test("hold-raise keeps a green crest's raise owed; release-raise runs it; raise marks one now", async () => {
    const h = harness();
    await h.nalu.control("hold-raise");
    h.nalu.ingest([h.entry("a#1", "spirit/a@a1")]);
    await h.nalu.tick();
    await settle(); await settle(); await h.nalu.raisesIdle();
    expect(h.kinds()).toEqual(["landed:spirit/a@a1", "crest-green", "raise-held"]);
    expect(h.raised).toEqual([]);
    expect(await h.nalu.control("release-raise")).toBe("raises resume: the owed raise runs");
    await settle(); await h.nalu.raisesIdle();
    expect(h.raised).toEqual(["github.com/o/r"]);
    await h.nalu.control("raise");
    await settle(); await h.nalu.raisesIdle();
    expect(h.raised).toEqual(["github.com/o/r", "github.com/o/r"]);
  });
});

describe("the wave keeps its crest across a re-exec", () => {
  test("idle() waits on the crest in flight and the raise it marks, then resolves", async () => {
    let release!: (a: BenchAnswer) => void;
    const h = harness({ answer: (v) => (v.tier === "whole" ? (new Promise<BenchAnswer>((r) => { release = r; }) as unknown as BenchAnswer) : { green: true, sha: "d1" }) });
    h.nalu.ingest([h.entry("a#1", "spirit/a@a1")]);
    await h.nalu.tick();
    let idle = false;
    void h.nalu.idle().then(() => { idle = true; });
    await settle(); await settle();
    expect(h.vota.map((v) => v.tier)).toEqual(["small", "whole"]);
    expect(idle).toBe(false); // the crest flies: the host must not turn its image
    release({ green: true });
    await h.nalu.idle();
    expect(h.kinds()).toEqual(["landed:spirit/a@a1", "crest-green", "raised"]);
  });

  test("idle() counts a crest marked this tick, before its timer fires", async () => {
    const h = harness();
    h.nalu.ingest([h.entry("a#1", "spirit/a@a1")]);
    await h.nalu.tick(); // the landing marked the crest; no timer has run yet
    await h.nalu.idle();
    expect(h.kinds()).toEqual(["landed:spirit/a@a1", "crest-green", "raised"]);
  });

  test("onState reports the owed crest, then the owed raise, then neither", async () => {
    const seen: GitNaluState[] = [];
    const h = harness({ onState: (s) => seen.push({ ...s }) });
    h.nalu.ingest([h.entry("a#1", "spirit/a@a1")]);
    await h.nalu.tick();
    await h.nalu.idle();
    expect(seen.map((s) => `${s.crestOwed ? "crest" : "-"}/${s.raiseOwed ? "raise" : "-"}`)).toEqual(["crest/-", "-/raise", "-/-"]);
    expect(seen.at(-1)).toEqual({ crestOwed: false, raiseOwed: false });
  });

  test("a fresh nalu holding crestOwed runs the crest with no head ingested, then raises", async () => {
    const h = harness({ state: { crestOwed: true, raiseOwed: false } });
    await h.nalu.idle();
    expect(h.vota.map((v) => v.tier)).toEqual(["whole"]);
    expect(h.kinds()).toEqual(["crest-green", "raised"]);
  });

  test("a fresh nalu holding raiseOwed rests its raise held until release-raise runs it", async () => {
    const h = harness({ state: { crestOwed: false, raiseOwed: true } });
    await h.nalu.idle();
    expect(h.raised).toEqual([]);
    expect(h.nalu.holds()).toMatchObject({ raises: true, raiseOwed: true });
    await h.nalu.control("release-raise");
    await h.nalu.idle();
    expect(h.raised).toEqual(["github.com/o/r"]);
  });

  test("idle() leaves an owed crest owed while heads still queue: the state carries it, and the sweep waits for the drain", async () => {
    const h = harness();
    const seen: GitNaluState[] = [];
    const g = new GitNalu({ repo: "github.com/o/r", branch: "develop", yieldFn: async () => {}, state: { crestOwed: true, raiseOwed: false }, onState: (st) => seen.push({ ...st }),
      doors: { offer: async (v) => { h.vota.push(v); return { green: true }; }, verdict: (v) => h.verdicts.push(v), raise: async () => {} } });
    g.ingest([h.entry("c#1", "spirit/c@c1")]);
    await g.idle();
    await settle(); await settle();
    expect(h.vota).toEqual([]);
    expect(g.state().crestOwed).toBe(true);
    expect(await g.tick()).toBe(1);
    await g.idle();
    expect(h.vota.map((v) => v.tier)).toEqual(["small", "whole"]);
    expect(g.state().crestOwed).toBe(false);
  });
});

describe("the whole-tier sweep runs once the backlog drains, never per crest", () => {
  /** A bench hand whose small gate spans a macrotask, as a spawned door does. */
  const slow = (v: BenchVotum): BenchAnswer => (v.tier === "small" ? (new Promise<BenchAnswer>((r) => setTimeout(() => r({ green: true, sha: "d1" }), 5)) as unknown as BenchAnswer) : { green: true });

  test("a fresh nalu holding crestOwed waves its backlog first, then sweeps once", async () => {
    const h = harness({ state: { crestOwed: true, raiseOwed: false }, answer: slow });
    await settle();
    h.nalu.ingest(["a", "b"].map((x) => h.entry(`${x}#1`, `spirit/${x}@${x}1`)));
    expect(await h.nalu.tick()).toBe(2);
    await h.nalu.idle();
    expect(h.vota.map((v) => v.tier)).toEqual(["small", "whole"]);
  });

  test("a backlog cresting in several rounds (overlap and a bisect) sweeps once, after the last round", async () => {
    const touched: Record<string, readonly string[]> = { a1: ["x"], b1: ["x"], c1: ["y"], d1: ["z"] };
    const h = harness({ touches: (sha) => touched[sha], answer: (v) => (v.tier === "small" && v.heads.some((x) => x.branch === "spirit/d") ? { green: false, red: v.heads.map((x) => x.branch), note: "d red" } : slow(v)) });
    h.nalu.ingest(["a", "b", "c", "d"].map((x) => h.entry(`${x}#1`, `spirit/${x}@${x}1`)));
    expect(await h.nalu.tick()).toBe(3);
    await h.nalu.idle();
    const tiers = h.vota.map((v) => (v.tier === "whole" ? "W" : v.heads.map((x) => x.branch.slice(7)).join("")));
    expect(tiers).toEqual(["acd", "a", "cd", "c", "d", "b", "W"]);
  });
});
