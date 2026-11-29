/**
 * git-nalu — the fourth projection-nalu instance (node lararium → git), over fake vota: heads ingest from
 * the inbox keyed by branch, waves offer a small-tier votum, red heads rest held until their ref moves and
 * bounce past their retries, a landed wave marks the crest, a green crest raises once per repo.
 */
import { describe, expect, test } from "vitest";

import { GitNalu, parseAbout } from "../src/index.js";
import type { BenchAnswer, BenchVotum, FlushGate, GitInboxEntry, GitVerdict } from "../src/index.js";

const GATE: FlushGate = { depth: 1, maxWaitMs: 60_000, maxDepth: 8, maxRetries: 1, backoffBaseMs: 0, backoffMaxMs: 0 };

const settle = () => new Promise((r) => setTimeout(r, 0));

function harness(opts: { answer?: (v: BenchVotum) => BenchAnswer; raise?: (repo: string) => Promise<void>; crestK?: number; gate?: FlushGate } = {}) {
  const vota: BenchVotum[] = [];
  const verdicts: GitVerdict[] = [];
  const raised: string[] = [];
  const nalu = new GitNalu({
    repo: "github.com/o/r",
    branch: "develop",
    gate: opts.gate ?? GATE,
    crestK: opts.crestK ?? 1,
    yieldFn: async () => {},
    doors: {
      offer: async (v) => { vota.push(v); return (opts.answer ?? (() => ({ green: true, sha: "d1" })))(v); },
      verdict: (v) => verdicts.push(v),
      raise: opts.raise ?? (async (repo) => { raised.push(repo); }),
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
    expect(h.vota[0]!.heads).toEqual([{ branch: "spirit/a", sha: "a2", owner: "a#1", entry: "e1" }]);
  });
});

describe("red heads — held until the ref moves (the Drain law), bounced past their retries", () => {
  test("the herm names one red head: the rest land, the red one rests held and re-rides on a pushed fix", async () => {
    let fixed = false;
    const h = harness({ answer: (v) => (v.tier === "whole" || fixed ? { green: true } : { green: false, red: ["spirit/b"], note: "b reads red" }) });
    h.nalu.ingest([h.entry("a#1", "spirit/a@a1"), h.entry("b#1", "spirit/b@b1")]);
    expect(await h.nalu.tick(0)).toBe(0);
    expect(h.kinds().slice(0, 2)).toEqual(["landed:spirit/a@a1", "red:spirit/b@b1"]);
    expect(h.nalu.stats().held).toBe(1);
    expect(await h.nalu.tick(1e9)).toBe(0); // no clock re-arms it
    fixed = true;
    h.nalu.ingest([h.entry("b#1", "spirit/b@b2")]);
    expect(await h.nalu.tick(1e9 + 1)).toBe(1);
    expect(h.kinds()).toContain("landed:spirit/b@b2");
    expect(h.nalu.stats().held).toBe(0);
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

  test("a red crest writes an alert entry and raises nothing", async () => {
    const h = harness({ answer: (v) => (v.tier === "whole" ? { green: false, note: "sweep red" } : { green: true }) });
    h.nalu.ingest([h.entry("a#1", "spirit/a@a1")]);
    await h.nalu.tick(0);
    await settle(); await settle();
    expect(h.kinds()).toEqual(["landed:spirit/a@a1", "crest-red"]);
    expect(h.raised).toEqual([]);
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
