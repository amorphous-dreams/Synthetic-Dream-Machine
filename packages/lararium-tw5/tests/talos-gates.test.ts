/**
 * talos-gates — Talos's judgment (wave, crest, bisect), over fake vota: heads ingest from
 * the inbox keyed by branch, waves offer a small-tier votum, red heads rest held until their ref moves and
 * bounce past their retries, a landed wave marks the crest, a green crest raises once per repo.
 */
import { describe, expect, test } from "vitest";

import * as gates from "../src/talos-gates.js";
import { GitNalu, parseAbout } from "../src/talos-gates.js";
import type { BenchAnswer, BenchVotum, GitInboxEntry, GitVerdict } from "../src/talos-gates.js";

const settle = () => new Promise((r) => setImmediate(r));

/** Fake vota over the gates; `wave()` awaits the drain an ingest owed and answers how many heads landed in it. */
function harness(opts: { contained?: (sha: string) => string | undefined; touches?: (sha: string) => readonly string[] | undefined; answer?: (v: BenchVotum) => BenchAnswer; raise?: (repo: string) => Promise<void> } = {}) {
  const vota: BenchVotum[] = [];
  const verdicts: GitVerdict[] = [];
  const raised: string[] = [];
  const nalu = new GitNalu({
    forge: "node",
    repo: "github.com/o/r",
    branch: "develop",
    yieldPort: async () => {},
    doors: {
      offer: async (v) => { vota.push(v); return (opts.answer ?? (() => ({ green: true, sha: "d1" })))(v); },
      verdict: (v) => verdicts.push(v),
      raise: opts.raise ?? (async (repo) => { raised.push(repo); }),
      ...(opts.contained ? { contained: opts.contained } : {}),
      ...(opts.touches ? { touches: opts.touches } : {}),
    },
  });
  let n = 0;
  const entry = (owner: string, about: string): GitInboxEntry => ({ title: `e${++n}`, owner, about });
  const wave = async (): Promise<number> => { const before = nalu.stats().landed; await nalu.waves(); return nalu.stats().landed - before; };
  return { nalu, vota, verdicts, raised, entry, wave, kinds: () => verdicts.map((v) => `${v.kind}${v.head ? `:${v.head.branch}@${v.head.sha}` : ""}`) };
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
    h.nalu.ingest([h.entry("a", "spirit/a@a1"), h.entry("b", "spirit/b@b1")]);
    expect(await h.wave()).toBe(2);
    expect(h.vota[0]).toMatchObject({ tier: "small", heads: [{ branch: "spirit/a", sha: "a1", owner: "a" }, { branch: "spirit/b", sha: "b1" }] });
    await settle(); await settle();
    await h.nalu.raisesIdle();
    expect(h.vota.map((v) => v.tier)).toEqual(["small", "whole"]);
    expect(h.kinds()).toEqual(["landed:spirit/a@a1", "landed:spirit/b@b1", "crest-green", "raised"]);
    expect(h.raised).toEqual(["github.com/o/r"]);
    expect(h.nalu.stats().live).toBe(0);
  });

  test("a repeated inbox read enqueues nothing twice; a newer entry for a live branch moves its ref only", async () => {
    const h = harness();
    const e1 = h.entry("a", "spirit/a@a1");
    h.nalu.ingest([e1]);
    h.nalu.ingest([e1, h.entry("a", "spirit/a@a2")]);
    expect(h.nalu.stats().queued).toBe(1);
    expect(await h.wave()).toBe(1); // the wave takes what the pool holds
    expect(h.vota[0]!.heads).toEqual([{ branch: "spirit/a", sha: "a2", owner: "a", entry: "e2", entries: ["e1", "e2"] }]);
    // the verdict names every entry the branch carried, so each leaves the inbox
    expect(h.verdicts[0]!.head!.entries).toEqual(["e1", "e2"]);
  });
});

describe("no clock tunes the wave gate: what the pool holds rides, and arrivals during a flight ride the next wave", () => {
  test("no hand-typed gate rides the module, and the gate names no wait", () => {
    expect(gates).not.toHaveProperty("GIT_WAVE_GATE");
    expect(Object.keys(harness().nalu.gate()).sort()).toEqual(["maxDepth", "maxRetries"]);
  });

  test("a backlog rides one wave; heads arriving during its flight ride the next wave once it lands", async () => {
    let release: () => void = () => {};
    let first = true;
    const h = harness({ answer: (v) => (v.tier === "small" && first ? (first = false, new Promise<BenchAnswer>((r) => { release = () => r({ green: true }); }) as unknown as BenchAnswer) : { green: true }) });
    h.nalu.ingest(["a", "b", "c", "d"].map((x) => h.entry(x, `spirit/${x}@${x}1`)));
    await settle();
    h.nalu.ingest(["e", "f"].map((x) => h.entry(x, `spirit/${x}@${x}1`)));
    release();
    await h.nalu.idle();
    expect(h.vota.filter((v) => v.tier === "small").map((v) => v.heads.map((x) => x.branch.slice(7)).join(""))).toEqual(["abcd", "ef"]);
    expect(h.nalu.stats().landed).toBe(6);
  });
});

describe("a backlog crests at once: every family disjoint by touched files rides one crest; overlapping ones follow in sequence", () => {
  test("disjoint heads ride one crest whatever S measured; a head sharing a file with an earlier one crests after it", async () => {
    const touched: Record<string, readonly string[]> = { a1: ["tools/x.mjs"], b1: ["tools/y.mjs"], c1: ["tools/x.mjs"], d1: ["tools/z.mjs"], e1: ["tools/q.mjs"] };
    const h = harness({ touches: (sha) => touched[sha] });
    h.nalu.ingest([h.entry("w", "spirit/w@w1")]);
    await h.wave();
    h.nalu.ingest(["a", "b", "c", "d", "e"].map((x) => h.entry(x, `spirit/${x}@${x}1`)));
    expect(await h.wave()).toBe(5);
    const small = h.vota.filter((v) => v.tier === "small").map((v) => v.heads.map((x) => x.branch.slice(7)).join(""));
    expect(small).toEqual(["w", "abde", "c"]);
  });

  test("claimed globs overlap: a head whose work claims a directory crests after the head whose file it covers", async () => {
    const touched: Record<string, readonly string[]> = { a1: ["pkg/a.ts"], b1: ["other/b.ts"], c1: ["pkg/**"] };
    const h = harness({ touches: (sha) => touched[sha] });
    h.nalu.ingest(["a", "b", "c"].map((x) => h.entry(x, `spirit/${x}@${x}1`)));
    expect(await h.wave()).toBe(3);
    expect(h.vota.filter((v) => v.tier === "small").map((v) => v.heads.map((x) => x.branch.slice(7)).join(""))).toEqual(["ab", "c"]);
  });

  test("no touches door: every head rides one crest", async () => {
    const h = harness();
    h.nalu.ingest(["a", "b", "c", "d", "e", "f"].map((x) => h.entry(x, `spirit/${x}@${x}1`)));
    expect(await h.wave()).toBe(6);
    expect(h.vota.filter((v) => v.tier === "small").map((v) => v.heads.length)).toEqual([6]);
  });
});

// live 2026-12-20: two heads shared a file and took two rounds planned together; five more readied during the first and waited
// out the second, which left carrying one head.
describe("each crest picks over everyone then waiting", () => {
  const crests = (h: ReturnType<typeof harness>): string[] => h.vota.filter((v) => v.tier === "small").map((v) => v.heads.map((x) => x.branch.slice(7)).join(""));

  test("a head that shares a file waits one crest, and the arrivals of that flight ride beside it", async () => {
    const touched: Record<string, readonly string[]> = { a1: ["x"], b1: ["x"], c1: ["y"], d1: ["z"] };
    let first = true;
    const h: ReturnType<typeof harness> = harness({ touches: (sha) => touched[sha], answer: () => {
      if (first) { first = false; h.nalu.ingest([h.entry("c", "spirit/c@c1"), h.entry("d", "spirit/d@d1")]); }
      return { green: true, sha: "d1" };
    } });
    h.nalu.ingest([h.entry("a", "spirit/a@a1"), h.entry("b", "spirit/b@b1")]);
    expect(await h.wave()).toBe(4);
    expect(crests(h)).toEqual(["a", "bcd"]);
  });

  test("no later head on the same file passes one that waits", async () => {
    const touched: Record<string, readonly string[]> = { a1: ["x"], b1: ["x"], c1: ["x"], d1: ["y"] };
    let first = true;
    const h: ReturnType<typeof harness> = harness({ touches: (sha) => touched[sha], answer: () => {
      if (first) { first = false; h.nalu.ingest([h.entry("c", "spirit/c@c1"), h.entry("d", "spirit/d@d1")]); }
      return { green: true, sha: "d1" };
    } });
    h.nalu.ingest([h.entry("a", "spirit/a@a1"), h.entry("b", "spirit/b@b1")]);
    expect(await h.wave()).toBe(4);
    expect(crests(h)).toEqual(["a", "bd", "c"]);
  });

  test("a head the target contains holds no file from anyone", async () => {
    const h = harness({ touches: () => ["x"], contained: (sha) => (sha === "a1" ? "t9" : undefined) });
    h.nalu.ingest([h.entry("a", "spirit/a@a1"), h.entry("b", "spirit/b@b1")]);
    await h.wave();
    expect(crests(h)).toEqual(["b"]);
  });
});

describe("a head the target already contains", () => {
  test("answers landed naming the target sha and leaves the queue; the crest takes only heads that bring commits", async () => {
    const h = harness({ contained: (sha) => (sha.startsWith("old") ? "t9" : undefined) });
    h.nalu.ingest([h.entry("a", "spirit/a@old1"), h.entry("b", "spirit/b@old2"), h.entry("c", "spirit/c@new1"), h.entry("d", "spirit/d@new2")]);
    expect(await h.wave()).toBe(2);
    expect(h.vota[0]!.heads.map((x) => x.branch)).toEqual(["spirit/c", "spirit/d"]);
    expect(h.verdicts[0]).toMatchObject({ kind: "landed", head: { branch: "spirit/a", entries: ["e1"] } });
    expect(h.verdicts[0]!.note).toContain("t9");
    expect(h.kinds().slice(0, 2)).toEqual(["landed:spirit/a@old1", "landed:spirit/b@old2"]);
    expect(h.nalu.stats().live).toBe(0);
  });

  test("a queue of only stale heads offers no votum and marks no crest", async () => {
    const h = harness({ contained: () => "t9" });
    h.nalu.ingest([h.entry("a", "spirit/a@old1")]);
    expect(await h.wave()).toBe(0);
    expect(h.vota).toEqual([]);
    expect(h.kinds()).toEqual(["landed:spirit/a@old1"]);
  });
});

describe("red heads — held until the ref moves (the Drain law), bounced past their retries", () => {
  test("the herm names one red head: the rest land, the red one rests held and re-rides on a pushed fix", async () => {
    let fixed = false;
    const h = harness({ answer: (v) => (v.tier === "whole" || fixed ? { green: true } : { green: false, red: ["spirit/b"], note: "b reads red" }) });
    h.nalu.ingest([h.entry("b", "spirit/b@b1")]);
    expect(await h.wave()).toBe(0);
    expect(h.kinds().slice(0, 1)).toEqual(["red:spirit/b@b1"]);
    expect(h.nalu.stats().held).toBe(1);
    await settle();
    expect(await h.wave()).toBe(0); // no clock and no host turn re-arms it
    expect(h.vota.filter((v) => v.tier === "small")).toHaveLength(1);
    fixed = true;
    h.nalu.ingest([h.entry("b", "spirit/b@b2")]);
    expect(await h.wave()).toBe(1);
    expect(h.kinds()).toContain("landed:spirit/b@b2");
    expect(h.nalu.stats().held).toBe(0);
  });

  test("a red batch splits through the gate and bounces only the isolated bad head", async () => {
    const h = harness({ answer: (v) => v.tier === "whole" || !v.heads.some((x) => x.branch === "spirit/c")
      ? { green: true }
      : { green: false, note: v.heads.length === 1 ? "c assertion failed" : "batch failed" } });
    h.nalu.ingest(["a", "b", "c", "d"].map((x) => h.entry(x, `spirit/${x}@${x}1`)));
    expect(await h.wave()).toBe(3);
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
    // the fake bench hand: a door red names every merged head (no per-head blame), as a host hand answers
    const h = harness({ answer: (v) => v.tier === "whole" || !v.heads.some((x) => x.branch === "spirit/f")
      ? { green: true, sha: "d1" }
      : { green: false, red: v.heads.map((x) => x.branch), note: v.heads.length === 1 ? "FLOOR GATE NOT LANDED: f's test reads red" : "FLOOR GATE NOT LANDED" } });
    h.nalu.ingest(["a", "b", "c", "d", "e", "f", "g", "h"].map((x) => h.entry(x, `spirit/${x}@${x}1`)));
    expect(await h.wave()).toBe(7);
    expect(h.vota.filter((v) => v.tier === "small").map((v) => v.heads.map((x) => x.branch.slice(7)).join(""))).toEqual(["abcdefgh", "abcd", "efgh", "ef", "e", "f", "gh"]);
    const bounced = h.verdicts.filter((v) => v.kind === "bounced");
    expect(bounced.map((v) => [v.head!.branch, v.note])).toEqual([["spirit/f", "red alone: FLOOR GATE NOT LANDED: f's test reads red"]]);
    expect(h.verdicts.filter((v) => v.kind === "landed").map((v) => v.head!.branch.slice(7)).join("")).toBe("abcdegh");
    expect(h.verdicts.filter((v) => v.kind === "red")).toEqual([]);
    expect(h.nalu.stats()).toMatchObject({ held: 0, live: 0, bounced: 0 });
  });

  test("a moved target retains the existing refusal retry instead of splitting", async () => {
    const h = harness({ answer: () => ({ green: false, note: "FLOOR GATE NOT LANDED: develop moved from abc to def under the gate" }) });
    h.nalu.ingest([h.entry("a", "spirit/a@a1"), h.entry("b", "spirit/b@b1")]);
    expect(await h.wave()).toBe(0);
    expect(h.vota).toHaveLength(1);
    expect(h.nalu.stats().held).toBe(2);
  });

  test("a red head re-rides on each pushed fix: its owner's push decides, no count bounces it", async () => {
    const h = harness({ answer: (v) => (v.tier === "whole" ? { green: true } : { green: false }) });
    for (const sha of ["a1", "a2", "a3", "a4"]) {
      h.nalu.ingest([h.entry("a", `spirit/a@${sha}`)]);
      await h.wave();
    }
    expect(h.kinds()).toEqual(["red:spirit/a@a1", "red:spirit/a@a2", "red:spirit/a@a3", "red:spirit/a@a4"]);
    expect(h.nalu.stats()).toMatchObject({ held: 1, live: 1, bounced: 0 });
  });

  test("the hot pool spills nothing: every head the inbox answers queues (the inbox holds the reserve)", () => {
    const h = harness();
    h.nalu.ingest(Array.from({ length: 40 }, (_, i) => h.entry(`x${i}`, `spirit/x${i}@s${i}`)));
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
      forge: "node", repo: "github.com/o/r", branch: "develop", yieldPort: async () => {},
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
    nalu.ingest([entry("a", "spirit/a@a1")]);
    await settle();
    nalu.ingest([entry("b", "spirit/b@b1")]);
    expect(vota).toEqual(["small"]); // a's wave flies; b waits for it to land
    release();
    await nalu.idle();
    expect(vota).toEqual(["small", "small", "whole"]); // b's wave follows a's landing; the crest runs once the pool drained
    expect(nalu.stats().landed).toBe(2);
  });

  test("a landing during a crest's flight owes one more crest; the raise waits for the last and runs once", async () => {
    let releaseCrest: ((a: BenchAnswer) => void) | null = null;
    const h = harness({ answer: (v) => (v.tier === "whole" && !releaseCrest ? (new Promise<BenchAnswer>((r) => { releaseCrest = r; }) as unknown as BenchAnswer) : { green: true }) });
    h.nalu.ingest([h.entry("a", "spirit/a@a1")]);
    await h.wave();
    await settle(); await settle();
    expect(h.vota.map((v) => v.tier)).toEqual(["small", "whole"]);
    h.nalu.ingest([h.entry("b", "spirit/b@b1")]);
    await h.wave(); // b lands while the crest flies
    releaseCrest!({ green: true });
    await h.nalu.idle();
    expect(h.vota.map((v) => v.tier)).toEqual(["small", "whole", "small", "whole"]);
    expect(h.kinds()).toEqual(["landed:spirit/a@a1", "landed:spirit/b@b1", "crest-green", "crest-green", "raised"]);
    expect(h.raised).toEqual(["github.com/o/r"]);
  });

  test("a raise never starts while a wave flies: it follows the engine's quiet", async () => {
    let releaseWave: (() => void) | null = null;
    let releaseCrest: (() => void) | null = null;
    let waves = 0;
    let crests = 0;
    const h = harness({ answer: (v) => {
      if (v.tier === "whole" && ++crests === 1) return new Promise<BenchAnswer>((r) => { releaseCrest = () => r({ green: true }); }) as unknown as BenchAnswer;
      if (v.tier === "small" && ++waves === 2) return new Promise<BenchAnswer>((r) => { releaseWave = () => r({ green: false, red: ["spirit/b"], note: "b red" }); }) as unknown as BenchAnswer;
      return { green: true };
    } });
    h.nalu.ingest([h.entry("a", "spirit/a@a1")]);
    await h.wave();
    await settle();
    expect(releaseCrest).not.toBeNull(); // a's crest flies
    h.nalu.ingest([h.entry("b", "spirit/b@b1")]);
    await settle();
    expect(releaseWave).not.toBeNull(); // b's wave flies beside the crest
    releaseCrest!();
    await settle(); await settle();
    expect(h.kinds()).toEqual(["landed:spirit/a@a1", "crest-green"]);
    expect(h.raised).toEqual([]); // the raise owed waits on the wave in flight
    releaseWave!();
    await h.nalu.waves();
    await h.nalu.idle();
    expect(h.kinds()).toEqual(["landed:spirit/a@a1", "crest-green", "red:spirit/b@b1", "raised"]);
  });

  test("a red crest reports and raises the repo", async () => {
    const h = harness({ answer: (v) => (v.tier === "whole" ? { green: false, note: "sweep red" } : { green: true }) });
    h.nalu.ingest([h.entry("a", "spirit/a@a1")]);
    await h.wave();
    await settle(); await settle();
    await h.nalu.raisesIdle();
    expect(h.kinds()).toEqual(["landed:spirit/a@a1", "crest-red", "raised"]);
    expect(h.raised).toEqual(["github.com/o/r"]);
  });

  test("a failed raise writes raise-failed and the next green crest raises again", async () => {
    let fail = true;
    const h = harness({ raise: async () => { if (fail) throw new Error("kukulu exit 1"); } });
    h.nalu.ingest([h.entry("a", "spirit/a@a1")]);
    await h.wave();
    await settle(); await settle(); await h.nalu.raisesIdle();
    expect(h.kinds()).toContain("raise-failed");
    fail = false;
    h.nalu.ingest([h.entry("b", "spirit/b@b1")]);
    await h.wave();
    await settle(); await settle(); await h.nalu.raisesIdle();
    expect(h.kinds().at(-1)).toBe("raised");
  });

  test("a raise that awaits the hand writes raise-awaits-hand, a hand act named as such, never raise-failed", async () => {
    const h = harness({ raise: async () => { throw Object.assign(new Error("the kukulu awaits hand (light owed)"), { awaitsHand: true }); } });
    h.nalu.ingest([h.entry("a", "spirit/a@a1")]);
    await h.wave();
    await settle(); await settle(); await h.nalu.raisesIdle();
    expect(h.kinds()).toContain("raise-awaits-hand");
    expect(h.kinds()).not.toContain("raise-failed");
    expect(h.verdicts.find((v) => v.kind === "raise-awaits-hand")?.note).toContain("light owed");
  });
});

describe("held — a gate only a host seat runs holds the crest, never a silent skip", () => {
  test("a held answer holds every head it carried, naming the gate and the seat; it owes no crest, and a pushed ref rides again", async () => {
    const hold = { gate: "tools/*.test.mjs", seat: "lar:///ha.ka.ba/lararium/hand/host-seat" };
    let holding = true;
    const h = harness({ answer: () => (holding ? { green: false, held: hold } : { green: true, sha: "d2" }) });
    h.nalu.ingest([h.entry("a", "spirit/a@a1"), h.entry("b", "spirit/b@b1")]);
    expect(await h.wave()).toBe(0);
    await settle(); await settle(); await h.nalu.idle();
    expect(h.kinds()).toEqual(["held:spirit/a@a1", "held:spirit/b@b1"]);
    expect(h.verdicts[0]!.note).toBe("held for lar:///ha.ka.ba/lararium/hand/host-seat: tools/*.test.mjs runs only there");
    expect(h.vota.map((v) => v.tier)).toEqual(["small"]);
    expect(h.nalu.stats()).toMatchObject({ live: 0, queued: 0, held: 0, seated: 2 });
    // the same entry heard again re-asks nothing; a new ref (a pushed fix) rides a fresh crest
    h.nalu.ingest([{ title: "e1", owner: "a", about: "spirit/a@a1" }]);
    expect(h.nalu.stats().queued).toBe(0);
    holding = false;
    h.nalu.ingest([h.entry("a", "spirit/a@a3")]);
    expect(await h.wave()).toBe(1);
  });
});

describe("idle() waits on the crest and the raise it owes", () => {
  test("idle() waits on the crest in flight and the raise it marks, then resolves", async () => {
    let release!: (a: BenchAnswer) => void;
    const h = harness({ answer: (v) => (v.tier === "whole" ? (new Promise<BenchAnswer>((r) => { release = r; }) as unknown as BenchAnswer) : { green: true, sha: "d1" }) });
    h.nalu.ingest([h.entry("a", "spirit/a@a1")]);
    await h.wave();
    let idle = false;
    void h.nalu.idle().then(() => { idle = true; });
    await settle(); await settle();
    expect(h.vota.map((v) => v.tier)).toEqual(["small", "whole"]);
    expect(idle).toBe(false); // the crest flies
    release({ green: true });
    await h.nalu.idle();
    expect(h.kinds()).toEqual(["landed:spirit/a@a1", "crest-green", "raised"]);
  });

  test("idle() counts a crest the landing marked, before its run starts", async () => {
    const h = harness();
    h.nalu.ingest([h.entry("a", "spirit/a@a1")]);
    await h.wave(); // the landing marked the crest; the host has not come back to run it yet
    await h.nalu.idle();
    expect(h.kinds()).toEqual(["landed:spirit/a@a1", "crest-green", "raised"]);
  });
});

describe("the whole-tier sweep runs once the backlog drains, never per crest", () => {
  /** A bench hand whose small gate spans a macrotask, as a spawned door does. */
  const slow = (v: BenchVotum): BenchAnswer => (v.tier === "small" ? (new Promise<BenchAnswer>((r) => setTimeout(() => r({ green: true, sha: "d1" }), 5)) as unknown as BenchAnswer) : { green: true });

  test("a backlog cresting in several rounds (overlap and a bisect) sweeps once, after the last round", async () => {
    const touched: Record<string, readonly string[]> = { a1: ["x"], b1: ["x"], c1: ["y"], d1: ["z"] };
    const h = harness({ touches: (sha) => touched[sha], answer: (v) => (v.tier === "small" && v.heads.some((x) => x.branch === "spirit/d") ? { green: false, red: v.heads.map((x) => x.branch), note: "d red" } : slow(v)) });
    h.nalu.ingest(["a", "b", "c", "d"].map((x) => h.entry(x, `spirit/${x}@${x}1`)));
    expect(await h.wave()).toBe(3);
    await h.nalu.idle();
    const tiers = h.vota.map((v) => (v.tier === "whole" ? "W" : v.heads.map((x) => x.branch.slice(7)).join("")));
    expect(tiers).toEqual(["acd", "a", "cd", "c", "d", "b", "W"]);
  });
});

// THE CREST READS THE HEAD ORIGIN HOLDS (forge-hand.the-crest.reads-the-head-origin-holds): a verdict speaks for the sha its
// crest carried; a branch whose ref moved while that crest flew rides again at once at its new head, never held on the new
// sha as its cause, never bounced or landed in its name.
describe("RED a head whose ref moves while its crest flies rides again at once", () => {
  /** A harness whose first small crest waits until `release(answer)`; every later one answers through `later`. */
  function flying(later: (v: BenchVotum) => BenchAnswer) {
    let release: (a: BenchAnswer) => void = () => {};
    let first = true;
    const h = harness({ answer: (v) => (v.tier === "small" && first ? (first = false, new Promise<BenchAnswer>((r) => { release = r; }) as unknown as BenchAnswer) : later(v)) });
    return { ...h, release: (a: BenchAnswer) => release(a) };
  }

  test("a lone refused head names the sha it carried, and its pushed cure rides the next crest with no further push", async () => {
    const h = flying((v) => (v.tier === "whole" || v.heads.every((x) => x.sha !== "a1") ? { green: true, sha: "d2" } : { green: false, note: "a1 reads red" }));
    h.nalu.ingest([h.entry("a", "spirit/a@a1")]);
    await settle();
    h.nalu.ingest([h.entry("a", "spirit/a@a2")]);
    h.release({ green: false, note: "red: crossing" });
    await h.nalu.idle();
    expect(h.vota.filter((v) => v.tier === "small").map((v) => v.heads.map((x) => `${x.branch}@${x.sha}`))).toEqual([["spirit/a@a1"], ["spirit/a@a2"]]);
    expect(h.kinds().filter((k) => k.includes("spirit/a"))).toEqual(["red:spirit/a@a1", "landed:spirit/a@a2"]);
    expect(h.verdicts[0]!.head!.entries).toEqual(["e1"]);
    expect(h.verdicts.find((v) => v.kind === "landed")!.head!.entries).toEqual(["e2"]);
    expect(h.nalu.stats()).toMatchObject({ held: 0, live: 0 });
  });

  test("an isolated culprit whose ref moved never bounces its cure: the old sha answers, the new one rides", async () => {
    const h = flying((v) => (v.tier === "whole" || v.heads.every((x) => x.sha !== "b1") ? { green: true, sha: "d2" } : { green: false, red: v.heads.map((x) => x.branch) }));
    h.nalu.ingest([h.entry("a", "spirit/a@a1"), h.entry("b", "spirit/b@b1")]);
    await settle();
    h.nalu.ingest([h.entry("b", "spirit/b@b2")]);
    h.release({ green: false, red: ["spirit/a", "spirit/b"], note: "red: crossing" });
    await h.nalu.idle();
    expect(h.kinds().filter((k) => k.includes("spirit/b"))).toEqual(["red:spirit/b@b1", "landed:spirit/b@b2"]);
    expect(h.kinds()).not.toContain("bounced:spirit/b@b2");
    expect(h.kinds()).toContain("landed:spirit/a@a1");
    expect(h.nalu.stats()).toMatchObject({ held: 0, live: 0, bounced: 0 });
  });

  test("a landed crest lands only the sha it carried; the head pushed during its flight rides after", async () => {
    const h = flying(() => ({ green: true, sha: "d3" }));
    h.nalu.ingest([h.entry("a", "spirit/a@a1")]);
    await settle();
    h.nalu.ingest([h.entry("a", "spirit/a@a2")]);
    h.release({ green: true, sha: "d2" });
    await h.nalu.idle();
    expect(h.kinds().filter((k) => k.includes("spirit/a"))).toEqual(["landed:spirit/a@a1", "landed:spirit/a@a2"]);
    expect(h.nalu.stats().live).toBe(0);
  });
});

describe("RED a refusal lands nothing: the heads it leaves unnamed ride on, and each head rides one crest after it", () => {
  /** The land hand: a merge conflict refuses the whole crest naming one branch, and pushes nothing. */
  const seat = (bad: string) => {
    const crests: string[][] = [];
    const landed: string[] = [];
    const verdicts: GitVerdict[] = [];
    let onControl = (): void => {};
    const nalu = new GitNalu({ forge: "node", repo: "r", branch: "develop", yieldPort: async () => {}, doors: {
      trunkHead: () => "t1",
      offer: async (v) => {
        if (v.control) { onControl(); return { green: true }; }
        if (v.tier === "whole") return { green: true };
        const heads = v.heads.map((h) => `${h.branch}@${h.sha}`);
        crests.push(heads);
        if (heads.includes(bad)) return { green: false, red: [bad.split("@")[0]!], base: "t1", note: "conflicts in x" };
        landed.push(...heads);
        return { green: true, sha: "t2" };
      }, verdict: (v) => verdicts.push(v), raise: async () => {},
    } });
    return { nalu, crests, landed, verdicts, onControl: (fn: () => void) => { onControl = fn; } };
  };
  const ask = (about: string): GitInboxEntry => ({ title: about, owner: "o", about });

  test("the clean heads land on the very next crest, and the culprit's cure, pushed meanwhile, rides one crest", async () => {
    const s = seat("om@o1");
    s.onControl(() => s.nalu.ingest([ask("om@o2")]));
    s.nalu.ingest([ask("iris@i1"), ask("om@o1"), ask("lamp@l1")]);
    await s.nalu.waves();
    expect(s.crests).toEqual([["iris@i1", "om@o1", "lamp@l1"], ["iris@i1", "lamp@l1"], ["om@o2"]]);
    expect(s.landed).toEqual(["iris@i1", "lamp@l1", "om@o2"]);
    expect(s.verdicts.filter((v) => v.kind === "landed").map((v) => `${v.head!.branch}@${v.head!.sha}`)).toEqual(s.landed);
    expect(s.nalu.stats()).toMatchObject({ live: 0, held: 0, landed: 3 });
    s.nalu.dispose();
  });

  test("a culprit that stays red bounces alone, and no clean head reads landed before a crest landed it", async () => {
    const s = seat("om@o1");
    s.nalu.ingest([ask("iris@i1"), ask("om@o1"), ask("lamp@l1")]);
    await s.nalu.waves();
    expect(s.landed).toEqual(["iris@i1", "lamp@l1"]);
    expect(s.verdicts.filter((v) => v.head).map((v) => `${v.kind}:${v.head!.branch}`)).toEqual(["landed:iris", "landed:lamp", "bounced:om"]);
    s.nalu.dispose();
  });

  test("a culprit whose ref moved under the crest rides the next wave, and the clean heads gate whole", async () => {
    const s = seat("om@o1");
    const { nalu } = s;
    const was = nalu.ingest.bind(nalu);
    let moved = false;
    const doors = (nalu as unknown as { doors: { offer: (v: BenchVotum) => Promise<BenchAnswer> } }).doors;
    const offer = doors.offer;
    doors.offer = async (v) => { if (!moved) { moved = true; was([ask("om@o2")]); } return offer(v); };
    nalu.ingest([ask("iris@i1"), ask("om@o1"), ask("lamp@l1")]);
    await nalu.waves();
    expect(s.crests).toEqual([["iris@i1", "om@o1", "lamp@l1"], ["iris@i1", "lamp@l1"], ["om@o2"]]);
    expect(nalu.stats()).toMatchObject({ live: 0, held: 0, landed: 3 });
    nalu.dispose();
  });
});

describe("trunk control", () => {
  test("holds a broken trunk's heads together and retries them with a curing arrival", async () => {
    const offered: string[] = [];
    const verdicts: GitVerdict[] = [];
    const nalu = new GitNalu({ forge: "node", repo: "r", branch: "develop", yieldPort: async () => {}, doors: {
      trunkHead: () => "t1",
      offer: async (v) => {
        offered.push(v.control ? `control:${v.at}` : v.tier === "whole" ? "sweep" : v.heads.map(h => h.branch).join(","));
        if (v.control) return { green: false, note: "build broken" };
        if (v.tier === "whole" || v.heads.some(h => h.branch === "cure")) return { green: true, sha: "t2" };
        return { green: false, note: "build broken" };
      }, verdict: v => verdicts.push(v), raise: async () => {},
    } });
    nalu.ingest([{title:"a",owner:"a",about:"a@a1"},{title:"b",owner:"b",about:"b@b1"}]);
    await nalu.waves();
    expect(offered).toEqual(["a,b", "control:t1"]);
    expect(nalu.stats()).toMatchObject({ held: 2, live: 2, landed: 0 });
    expect(verdicts.some(v => v.kind === "bounced")).toBe(false);
    nalu.ingest([{title:"c",owner:"c",about:"cure@c1"}]);
    await nalu.waves();
    expect(offered).toContain("a,b,cure");
    expect(nalu.stats().landed).toBe(3);
    nalu.dispose();
  });

  test("a red trunk holds the heads still waiting on a shared file too: one crest, one control, no further gate", async () => {
    const offered: string[] = [];
    const nalu = new GitNalu({ forge: "node", repo: "r", branch: "develop", yieldPort: async () => {}, doors: {
      trunkHead: () => "t1", touches: (sha) => (sha === "c1" ? ["y"] : ["x"]),
      offer: async (v) => {
        offered.push(v.control ? "control" : v.tier === "whole" ? "sweep" : v.heads.map((h) => h.branch).join(","));
        return v.heads.some((h) => h.branch === "cure") || v.tier === "whole" ? { green: true, sha: "t2" } : { green: false, note: "build broken" };
      }, verdict: () => {}, raise: async () => {},
    } });
    nalu.ingest([{ title: "a", owner: "a", about: "a@a1" }, { title: "b", owner: "b", about: "b@b1" }]);
    await nalu.waves();
    expect(offered).toEqual(["a", "control"]);
    expect(nalu.stats()).toMatchObject({ held: 2, live: 2, queued: 0 });
    nalu.ingest([{ title: "c", owner: "c", about: "cure@c1" }]);
    await nalu.waves();
    expect(offered[2]).toBe("a,cure");
    nalu.dispose();
  });

  test("a green control permits isolation of a real culprit", async () => {
    const offered: string[] = [];
    const verdicts: GitVerdict[] = [];
    const nalu = new GitNalu({ forge: "node", repo: "r", branch: "develop", yieldPort: async () => {}, doors: {
      trunkHead: () => "t1",
      offer: async v => { if (v.control) { offered.push("control"); return {green:true}; } if (v.tier === "whole") return {green:true}; offered.push(v.heads.map(h => h.branch).join(",")); return {green: !v.heads.some(h => h.branch === "bad"), note:"failure"}; },
      verdict: v => verdicts.push(v), raise: async () => {},
    } });
    nalu.ingest(["good", "bad", "other"].map(x => ({title:x,owner:x,about:`${x}@${x}1`})));
    await nalu.waves();
    expect(offered.filter(x => x === "control")).toHaveLength(1);
    expect(verdicts.filter(v => v.kind === "bounced").map(v => v.head?.branch)).toEqual(["bad"]);
    expect(nalu.stats().landed).toBe(2);
    nalu.dispose();
  });
});

test("a changed trunk wakes the waiting crest without another branch push", async () => {
  let trunk = "old";
  const offers: string[] = [];
  const nalu = new GitNalu({ forge: "f", repo: "r", branch: "develop", yieldPort: async () => {}, doors: {
    trunkHead: () => trunk,
    offer: async v => { if (v.control) { offers.push(`control:${v.at}`); return {green:false,note:"broken"}; } if (v.tier === "whole") return {green:true}; offers.push(`${trunk}:${v.heads.length}`); return {green:trunk === "new"}; },
    verdict: () => {}, raise: async () => {},
  } });
  nalu.ingest(["a", "b"].map(x => ({title:x,owner:x,about:`${x}@${x}1`})));
  await nalu.waves();
  expect(nalu.stats().held).toBe(2);
  trunk = "new";
  nalu.trunkMoved();
  await nalu.waves();
  expect(offers).toEqual(["old:2", "control:old", "new:2"]);
  expect(nalu.stats().landed).toBe(2);
  nalu.dispose();
});

test("an arrival while the control flies joins the held heads on the next crest", async () => {
  let release!: (a: BenchAnswer) => void;
  let started!: () => void;
  const entered = new Promise<void>(r => { started = r; });
  const offers: string[] = [];
  const nalu = new GitNalu({ forge: "f", repo: "r", branch: "develop", yieldPort: async () => {}, doors: {
    trunkHead: () => "old",
    offer: async v => { if (v.control) { started(); return new Promise<BenchAnswer>(r => { release = r; }); } if (v.tier === "whole") return {green:true}; const names = v.heads.map(h => h.branch).join(","); offers.push(names); return {green:names.includes("cure")}; },
    verdict: () => {}, raise: async () => {},
  } });
  nalu.ingest(["a", "b"].map(x => ({title:x,owner:x,about:`${x}@${x}1`})));
  await entered;
  nalu.ingest([{title:"c",owner:"c",about:"cure@c1"}]);
  release({green:false,note:"broken"});
  await nalu.waves();
  expect(offers).toEqual(["a,b", "a,b,cure"]);
  expect(nalu.stats().landed).toBe(3);
  nalu.dispose();
});

test("one head at a broken trunk waits for a later curing branch", async () => {
  const offers: string[] = [];
  const nalu = new GitNalu({ forge: "f", repo: "r", branch: "develop", yieldPort: async () => {}, doors: {
    trunkHead: () => "old",
    offer: async v => { if (v.control) return {green:false,note:"broken"}; if (v.tier === "whole") return {green:true}; const names = v.heads.map(h => h.branch).join(","); offers.push(names); return {green:names.includes("cure")}; },
    verdict: () => {}, raise: async () => {},
  } });
  nalu.ingest([{title:"a",owner:"a",about:"a@a1"}]);
  await nalu.waves();
  expect(nalu.stats().held).toBe(1);
  nalu.ingest([{title:"c",owner:"c",about:"cure@c1"}]);
  await nalu.waves();
  expect(offers).toEqual(["a", "a,cure"]);
  expect(nalu.stats().landed).toBe(2);
  nalu.dispose();
});
