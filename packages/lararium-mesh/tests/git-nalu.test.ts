/**
 * git-nalu — the fourth projection-nalu instance (node lararium → git), over fake vota: heads ingest from
 * the inbox keyed by branch, waves offer a small-tier votum, red heads rest held until their ref moves and
 * bounce past their retries, a landed wave marks the crest, a green crest raises once per repo.
 */
import { describe, expect, test } from "vitest";

import { GitNalu, parseAbout } from "../src/index.js";
import type { BenchAnswer, BenchVotum, FlushGate, GitInboxEntry, GitNaluState, GitVerdict } from "../src/index.js";

const GATE: FlushGate = { depth: 1, maxWaitMs: 60_000, maxDepth: 8, maxRetries: 1, backoffBaseMs: 0, backoffMaxMs: 0 };

const settle = () => new Promise((r) => setTimeout(r, 0));

function harness(opts: { contained?: (sha: string) => string | undefined; answer?: (v: BenchVotum) => BenchAnswer; raise?: (repo: string) => Promise<void>; crestK?: number; gate?: FlushGate; state?: GitNaluState; onState?: (s: GitNaluState) => void } = {}) {
  const vota: BenchVotum[] = [];
  const verdicts: GitVerdict[] = [];
  const raised: string[] = [];
  const nalu = new GitNalu({
    repo: "github.com/o/r",
    branch: "develop",
    gate: opts.gate ?? GATE,
    crestK: opts.crestK ?? 1,
    ...(opts.state ? { state: opts.state } : {}),
    ...(opts.onState ? { onState: opts.onState } : {}),
    yieldFn: async () => {},
    doors: {
      offer: async (v) => { vota.push(v); return (opts.answer ?? (() => ({ green: true, sha: "d1" })))(v); },
      verdict: (v) => verdicts.push(v),
      raise: opts.raise ?? (async (repo) => { raised.push(repo); }),
      ...(opts.contained ? { contained: opts.contained } : {}),
    },
  });
  let n = 0;
  const entry = (owner: string, about: string): GitInboxEntry => ({ title: `e${++n}`, owner, about });
  return { nalu, vota, verdicts, raised, entry, kinds: () => verdicts.map((v) => `${v.kind}${v.head ? `:${v.head.branch}@${v.head.sha}` : ""}`) };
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
    expect(await h.nalu.tick(0)).toBe(2);
    expect(h.vota[0]).toMatchObject({ tier: "small", heads: [{ branch: "spirit/a", sha: "a1", owner: "a#1" }, { branch: "spirit/b", sha: "b1" }] });
    await settle(); await settle();
    await h.nalu.raisesIdle();
    expect(h.vota.map((v) => v.tier)).toEqual(["small", "whole"]);
    expect(h.kinds()).toEqual(["landed:spirit/a@a1", "landed:spirit/b@b1", "crest-green", "raised"]);
    expect(h.raised).toEqual(["github.com/o/r"]);
    expect(h.nalu.stats().live).toBe(0);
  });

  test("a repeated inbox read enqueues nothing twice; a newer entry for a live branch moves its ref only", async () => {
    const h = harness({ gate: { ...GATE, depth: 5 } });
    const e1 = h.entry("a#1", "spirit/a@a1");
    h.nalu.ingest([e1]);
    h.nalu.ingest([e1, h.entry("a#1", "spirit/a@a2")]);
    expect(h.nalu.stats().queued).toBe(1);
    expect(await h.nalu.tick(60_000)).toBe(1); // the cadence crests a shallow queue
    expect(h.vota[0]!.heads).toEqual([{ branch: "spirit/a", sha: "a2", owner: "a#1", entry: "e2", entries: ["e1", "e2"] }]);
    // the verdict names every entry the branch carried, so each leaves the inbox
    expect(h.verdicts[0]!.head!.entries).toEqual(["e1", "e2"]);
  });
});

describe("a head the target already contains", () => {
  test("answers landed naming the target sha and leaves the queue; the crest takes only heads that bring commits", async () => {
    const h = harness({ gate: { ...GATE, depth: 2 }, contained: (sha) => (sha.startsWith("old") ? "t9" : undefined) });
    h.nalu.ingest([h.entry("a#1", "spirit/a@old1"), h.entry("b#1", "spirit/b@old2"), h.entry("c#1", "spirit/c@new1"), h.entry("d#1", "spirit/d@new2")]);
    expect(await h.nalu.tick(0)).toBe(2);
    expect(h.vota[0]!.heads.map((x) => x.branch)).toEqual(["spirit/c", "spirit/d"]);
    expect(h.verdicts[0]).toMatchObject({ kind: "landed", head: { branch: "spirit/a", entries: ["e1"] } });
    expect(h.verdicts[0]!.note).toContain("t9");
    expect(h.kinds().slice(0, 2)).toEqual(["landed:spirit/a@old1", "landed:spirit/b@old2"]);
    expect(h.nalu.stats().live).toBe(0);
  });

  test("a queue of only stale heads offers no votum and marks no crest", async () => {
    const h = harness({ contained: () => "t9" });
    h.nalu.ingest([h.entry("a#1", "spirit/a@old1")]);
    expect(await h.nalu.tick(0, true)).toBe(0);
    expect(h.vota).toEqual([]);
    expect(h.kinds()).toEqual(["landed:spirit/a@old1"]);
  });
});

describe("red heads — held until the ref moves (the Drain law), bounced past their retries", () => {
  test("the herm names one red head: the rest land, the red one rests held and re-rides on a pushed fix", async () => {
    let fixed = false;
    const h = harness({ answer: (v) => (v.tier === "whole" || fixed ? { green: true } : { green: false, red: ["spirit/b"], note: "b reads red" }) });
    h.nalu.ingest([h.entry("b#1", "spirit/b@b1")]);
    expect(await h.nalu.tick(0)).toBe(0);
    expect(h.kinds().slice(0, 1)).toEqual(["red:spirit/b@b1"]);
    expect(h.nalu.stats().held).toBe(1);
    expect(await h.nalu.tick(1e9)).toBe(0); // no clock re-arms it
    fixed = true;
    h.nalu.ingest([h.entry("b#1", "spirit/b@b2")]);
    expect(await h.nalu.tick(1e9 + 1)).toBe(1);
    expect(h.kinds()).toContain("landed:spirit/b@b2");
    expect(h.nalu.stats().held).toBe(0);
  });

  test("a red batch splits through the gate and bounces only the isolated bad head", async () => {
    const h = harness({ answer: (v) => v.tier === "whole" || !v.heads.some((x) => x.branch === "spirit/c")
      ? { green: true }
      : { green: false, note: v.heads.length === 1 ? "c assertion failed" : "batch failed" } });
    h.nalu.ingest(["a", "b", "c", "d"].map((x) => h.entry(`${x}#1`, `spirit/${x}@${x}1`)));
    expect(await h.nalu.tick(0)).toBe(3);
    expect(h.vota.filter((v) => v.tier === "small").map((v) => v.heads.map((x) => x.branch))).toEqual([
      ["spirit/a", "spirit/b", "spirit/c", "spirit/d"], ["spirit/a", "spirit/b"],
      ["spirit/c", "spirit/d"], ["spirit/c"], ["spirit/d"],
    ]);
    expect(h.verdicts.filter((v) => v.head).map((v) => [v.kind, v.head!.branch, v.note])).toEqual([
      ["landed", "spirit/a", "landed on develop"], ["landed", "spirit/b", "landed on develop"],
      ["bounced", "spirit/c", "c assertion failed"], ["landed", "spirit/d", "landed on develop"],
    ]);
    expect(h.nalu.stats()).toMatchObject({ held: 0, live: 0 });
  });

  test("a moved target retains the existing refusal retry instead of splitting", async () => {
    const h = harness({ answer: () => ({ green: false, note: "FLOOR GATE NOT LANDED: develop moved from abc to def under the gate" }) });
    h.nalu.ingest([h.entry("a#1", "spirit/a@a1"), h.entry("b#1", "spirit/b@b1")]);
    expect(await h.nalu.tick(0)).toBe(0);
    expect(h.vota).toHaveLength(1);
    expect(h.nalu.stats().held).toBe(2);
  });

  test("a head that reads red past maxRetries bounces with an entry to its owner", async () => {
    const h = harness({ answer: (v) => (v.tier === "whole" ? { green: true } : { green: false }) });
    h.nalu.ingest([h.entry("a#1", "spirit/a@a1")]);
    await h.nalu.tick(0);
    h.nalu.ingest([h.entry("a#1", "spirit/a@a2")]);
    await h.nalu.tick(1);
    expect(h.kinds()).toEqual(["red:spirit/a@a1", "red:spirit/a@a2", "bounced:spirit/a@a2"]);
    expect(h.verdicts.at(-1)!.head!.owner).toBe("a#1");
    expect(h.nalu.stats()).toMatchObject({ held: 0, live: 0 });
    // a later entry for the bounced branch enqueues a fresh head
    h.nalu.ingest([h.entry("a#1", "spirit/a@a3")]);
    expect(h.nalu.stats().queued).toBe(1);
  });

  test("a spilled head leaves memory and the next inbox read takes it again (the inbox holds the reserve)", async () => {
    const h = harness({ gate: { ...GATE, depth: 5, maxDepth: 1 } });
    const a = h.entry("a#1", "spirit/a@a1"), b = h.entry("b#1", "spirit/b@b1");
    h.nalu.ingest([a, b]);
    expect(h.nalu.stats()).toMatchObject({ queued: 1, live: 1 });
    expect(await h.nalu.tick(60_000)).toBe(1);
    h.nalu.ingest([a, b]); // the inbox still answers b: no verdict named it
    expect(h.nalu.stats()).toMatchObject({ queued: 1, live: 1 });
  });
});

describe("crest and raise", () => {
  test("crest k: a landing that leaves heads queued crests only at the k-th landed wave", async () => {
    let release: () => void = () => {};
    let first = true;
    const vota: string[] = [];
    const h = harness({ crestK: 2 });
    // hold the first wave's answer open so a head arrives during its flight
    const nalu = new GitNalu({
      repo: "github.com/o/r", branch: "develop", gate: GATE, crestK: 2, yieldFn: async () => {},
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
    nalu.ingest([h.entry("a#1", "spirit/a@a1")]);
    const flight = nalu.tick(0);
    await settle();
    nalu.ingest([h.entry("b#1", "spirit/b@b1")]);
    release();
    expect(await flight).toBe(1);
    await settle();
    expect(vota).toEqual(["small"]); // one landed wave, a head still queued: no crest yet
    expect(await nalu.tick(1)).toBe(1);
    await settle();
    expect(vota).toEqual(["small", "small", "whole"]); // the k-th landed wave crests
  });

  test("a red crest reports and raises the repo", async () => {
    const h = harness({ answer: (v) => (v.tier === "whole" ? { green: false, note: "sweep red" } : { green: true }) });
    h.nalu.ingest([h.entry("a#1", "spirit/a@a1")]);
    await h.nalu.tick(0);
    await settle(); await settle();
    await h.nalu.raisesIdle();
    expect(h.kinds()).toEqual(["landed:spirit/a@a1", "crest-red", "raised"]);
    expect(h.raised).toEqual(["github.com/o/r"]);
  });

  test("a failed raise writes raise-failed and the next green crest raises again", async () => {
    let fail = true;
    const h = harness({ raise: async () => { if (fail) throw new Error("kukulu exit 1"); } });
    h.nalu.ingest([h.entry("a#1", "spirit/a@a1")]);
    await h.nalu.tick(0);
    await settle(); await settle(); await h.nalu.raisesIdle();
    expect(h.kinds()).toContain("raise-failed");
    fail = false;
    h.nalu.ingest([h.entry("b#1", "spirit/b@b1")]);
    await h.nalu.tick(1);
    await settle(); await settle(); await h.nalu.raisesIdle();
    expect(h.kinds().at(-1)).toBe("raised");
  });
});

describe("the controls — one word each, any peer (house.wave.steers)", () => {
  test("hold stops the waves, take crests a shallow queue now, resume lets the cadence run", async () => {
    const h = harness({ gate: { ...GATE, depth: 5 } });
    h.nalu.ingest([h.entry("a#1", "spirit/a@a1")]);
    expect(await h.nalu.control("hold")).toBe("the waves hold");
    expect(await h.nalu.tick(1e9)).toBe(0);
    expect(await h.nalu.control("take")).toMatch(/no wave taken/);
    expect(await h.nalu.control("resume")).toBe("the waves resume");
    expect(await h.nalu.control("take", { nowMs: 1 })).toBe("a wave taken: 1 landed");
    expect(h.nalu.holds()).toEqual({ waves: false, raises: false, raiseOwed: false });
  });

  test("finish re-admits a held head before its ref moves; bounce sends one back; a head no wave holds refuses with its cure", async () => {
    let red = true;
    const h = harness({ answer: (v) => (v.tier === "whole" || !red ? { green: true } : { green: false }) });
    h.nalu.ingest([h.entry("a#1", "spirit/a@a1")]);
    await h.nalu.tick(0);
    h.nalu.ingest([h.entry("b#1", "spirit/b@b1")]);
    await h.nalu.tick(1);
    expect(h.nalu.stats().held).toBe(2);
    red = false;
    expect(await h.nalu.control("finish", { branch: "spirit/a" })).toBe("spirit/a rejoins the next wave");
    expect(await h.nalu.tick(1)).toBe(1);
    expect(await h.nalu.control("bounce", { branch: "spirit/b", note: "stale" })).toBe("spirit/b bounced");
    expect(h.verdicts.at(-1)).toMatchObject({ kind: "bounced", note: "stale", head: { branch: "spirit/b" } });
    expect(h.nalu.stats()).toMatchObject({ held: 0, live: 0 });
    await expect(h.nalu.control("bounce", { branch: "spirit/z" })).rejects.toThrow(/cure: branch=<branch>/);
  });

  test("alone reruns one head by itself: green lands it, red bounces it", async () => {
    let alone = false;
    const h = harness({ answer: (v) => (v.tier === "whole" ? { green: true } : { green: alone && v.heads[0]!.branch === "spirit/a" }) });
    h.nalu.ingest([h.entry("a#1", "spirit/a@a1")]);
    await h.nalu.tick(0);
    h.nalu.ingest([h.entry("b#1", "spirit/b@b1")]);
    await h.nalu.tick(1); // each head rests held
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
    await h.nalu.tick(0);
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
    await h.nalu.tick(0);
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
    await h.nalu.tick(0); // the landing marked the crest; no timer has run yet
    await h.nalu.idle();
    expect(h.kinds()).toEqual(["landed:spirit/a@a1", "crest-green", "raised"]);
  });

  test("onState reports the owed crest, then the owed raise, then neither", async () => {
    const seen: GitNaluState[] = [];
    const h = harness({ onState: (s) => seen.push({ ...s }) });
    h.nalu.ingest([h.entry("a#1", "spirit/a@a1")]);
    await h.nalu.tick(0);
    await h.nalu.idle();
    expect(seen.map((s) => `${s.crestOwed ? "crest" : "-"}/${s.raiseOwed ? "raise" : "-"}`)).toEqual(["crest/-", "-/raise", "-/-"]);
    expect(seen.at(-1)).toEqual({ crestOwed: false, landedSinceCrest: 0, raiseOwed: false });
  });

  test("a fresh nalu holding crestOwed runs the crest with no head ingested, then raises", async () => {
    const h = harness({ state: { crestOwed: true, landedSinceCrest: 0, raiseOwed: false } });
    await h.nalu.idle();
    expect(h.vota.map((v) => v.tier)).toEqual(["whole"]);
    expect(h.kinds()).toEqual(["crest-green", "raised"]);
  });

  test("a fresh nalu holding raiseOwed rests its raise held until release-raise runs it", async () => {
    const h = harness({ state: { crestOwed: false, landedSinceCrest: 0, raiseOwed: true } });
    await h.nalu.idle();
    expect(h.raised).toEqual([]);
    expect(h.nalu.holds()).toMatchObject({ raises: true, raiseOwed: true });
    await h.nalu.control("release-raise");
    await h.nalu.idle();
    expect(h.raised).toEqual(["github.com/o/r"]);
  });

  test("the landed-since-crest count restores from the state", () => {
    const h = harness({ state: { crestOwed: false, landedSinceCrest: 2, raiseOwed: false } });
    expect(h.nalu.stats().landedWaves).toBe(2);
  });
});
