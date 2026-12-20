/**
 * rite-fresh — THE RITE READS THE HEAD IT RAISES (vulcan.runs.the-fresh-rite).
 *
 * Live, 2026-12-17: the raise hand ran `lares rite kukulu` from the release cut at the PRIOR raise (the stage's build_host cuts the
 * next one only after the rite's own sync), so each rite cure governed the raise after the one that landed it. The cure: right
 * after the sync, a rite whose code was built from other source than the head holds builds the host CLI from the head and runs the
 * same rite again from the tree stamped for it, answering that run; the fresh run hands over no more.
 *
 * Every port answers from a FAKE.
 */
import { describe, expect, it } from "vitest";
import { buildHost, freshRite, type FreshDeps } from "../src/rite-fresh.js";
import { riteKukulu, type RitePorts, type StandReading } from "../src/rite-kukulu.js";

const HEAD = "c".repeat(40), OLD = "digest-of-the-prior-raise", NEW = "digest-of-the-head";
const RELEASE = "/house/cli/0123abcd", CHECKOUT = "/checkout", PRIOR = "/house/cli/old-release";

/** A host whose running code was cut at the prior raise; the build stamps the head's digest onto the trees `stamps` names. */
function host(over: Partial<FreshDeps> & { readonly cuts?: boolean; readonly buildCode?: number } = {}) {
  const stamps = new Map<string, string>([[PRIOR, OLD], [CHECKOUT, OLD]]);
  const said: string[] = [], ran: { tree: string; head: string }[] = [];
  let builds = 0;
  const deps: FreshDeps = {
    handedFor: "",
    running: PRIOR,
    checkout: CHECKOUT,
    digest: async () => NEW,
    stampOf: (t) => stamps.get(t) ?? null,
    build: async () => {
      builds++;
      if ((over.buildCode ?? 0) !== 0) return over.buildCode!;
      stamps.set(CHECKOUT, NEW);
      if (over.cuts !== false) stamps.set(RELEASE, NEW);
      return 0;
    },
    release: () => (over.cuts === false ? PRIOR : RELEASE),
    reexec: async (tree, head) => { ran.push({ tree, head }); return 0; },
    say: (l) => { said.push(l); },
    ...over,
  };
  return { deps, said, ran, builds: () => builds };
}

describe("freshRite: the rite hands a raise to code built from the head it raises", () => {
  it("RED: code built before the head builds the host CLI and runs the same rite again from the release just cut, carrying the head", async () => {
    const h = host();
    const a = await freshRite(HEAD, h.deps);
    expect(h.builds()).toBe(1);
    expect(h.ran).toEqual([{ tree: RELEASE, head: HEAD }]);
    expect(a).toMatchObject({ act: "handed", code: 0, root: RELEASE });
    expect(h.said.join("\n")).toMatch(/came from other source than cccccccccccc holds/);
  });

  it("a checkout that cuts no release (a linked worktree) runs again from its own build", async () => {
    const h = host({ cuts: false });
    const a = await freshRite(HEAD, h.deps);
    expect(h.ran).toEqual([{ tree: CHECKOUT, head: HEAD }]);
    expect(a).toMatchObject({ act: "handed", root: CHECKOUT });
  });

  it("the fresh run (LARES_RITE_FRESH names the head) never hands over again: one hand-over per head", async () => {
    const h = host({ handedFor: HEAD });
    expect(await freshRite(HEAD, h.deps)).toBeNull();
    expect(h.builds()).toBe(0);
    expect(h.ran).toEqual([]);
  });

  it("CONTROL: code built from the bytes the head holds runs on here, building nothing", async () => {
    const h = host({ running: RELEASE, stampOf: () => NEW });
    expect(await freshRite(HEAD, h.deps)).toBeNull();
    expect(h.builds()).toBe(0);
  });

  it("a digest that reads nowhere runs on (an unknown never ends a rite that could run)", async () => {
    const h = host({ digest: async () => null });
    expect(await freshRite(HEAD, h.deps)).toBeNull();
    expect(h.builds()).toBe(0);
  });

  it("a build that fails stops, and runs nothing again", async () => {
    const h = host({ buildCode: 2 });
    const a = await freshRite(HEAD, h.deps);
    expect(a).toMatchObject({ act: "stop" });
    expect(h.ran).toEqual([]);
  });

  it("a build that leaves no tree stamped for the head stops rather than run older code", async () => {
    const h = host({ build: async () => 0 });
    const a = await freshRite(HEAD, h.deps);
    expect(a).toMatchObject({ act: "stop" });
    expect(h.ran).toEqual([]);
  });

  it("RED (live 2026-12-18, 4841db167f): a build that rewrites outputs the digest reads (dist-plugin json, generated ts) hands over to the release it stamped, read against the digest AFTER the build", async () => {
    // The checkout holds the PRIOR raise's build outputs until the build rewrites them, so the digest moves across the build: the
    // stamp names the bytes the build left, never the bytes it began from.
    let built = false;
    const h = host({ digest: async () => (built ? NEW : "digest-before-the-build-rewrites-its-outputs") });
    const build = h.deps.build;
    const a = await freshRite(HEAD, { ...h.deps, build: async () => { const code = await build(); built = true; return code; } });
    expect(a).toMatchObject({ act: "handed", root: RELEASE });
    expect(h.ran).toEqual([{ tree: RELEASE, head: HEAD }]);
  });

  it("a digest that reads nowhere after the build stops rather than run unread code", async () => {
    let built = false;
    const h = host({ digest: async () => (built ? null : NEW) });
    const build = h.deps.build;
    const a = await freshRite(HEAD, { ...h.deps, build: async () => { const code = await build(); built = true; return code; } });
    expect(a).toMatchObject({ act: "stop" });
    expect(h.ran).toEqual([]);
  });

  it("the fresh run's exit is the answer (a Ctrl+C, a refusal)", async () => {
    const h = host({ reexec: async () => 130 });
    expect(await freshRite(HEAD, h.deps)).toMatchObject({ act: "handed", code: 130 });
  });
});

const READING: StandReading = { revision: HEAD, image: "sha256:" + "ab".repeat(32), how: "built", vessel: "standing", current: false, pulama: "level", lit: true, admitted: true, offer: false };

function rite(fresh: RitePorts["fresh"]) {
  const timeline: string[] = [];
  const ports: RitePorts = {
    sync: async () => { timeline.push("SYNC"); return { ok: true, line: "main fast-forwarded" }; },
    checkout: async () => ({ head: HEAD, branch: "main" }),
    stage: async () => { timeline.push("STAGE"); return { code: 0, reading: READING }; },
    raise: async () => { timeline.push("RAISE"); return 0; },
    tty: () => false,
    entry: async () => ({ ok: false, code: "lei-absent", message: "no lei" }),
    say: (line) => { timeline.push(line); },
    ...(fresh ? { fresh: async (head: string) => { timeline.push(`FRESH ${head.slice(0, 4)}`); return fresh(head); } } : {}),
  };
  return { ports, timeline };
}

describe("riteKukulu: the fresh step stands after the sync and before the stage", () => {
  it("RED: a rite handed to the head's code stages nothing itself and answers the fresh run's exit, speaking no step-in after it", async () => {
    const r = rite(async () => ({ act: "handed", code: 3, root: RELEASE, line: "ran again from the head" }));
    const out = await riteKukulu(r.ports, {});
    expect(r.timeline.indexOf("SYNC")).toBeLessThan(r.timeline.indexOf("FRESH cccc"));
    expect(r.timeline).not.toContain("STAGE");
    expect(r.timeline).not.toContain("RAISE");
    expect(out.code).toBe(3);
    expect(out.data).toMatchObject({ handed: true, head: HEAD });
    expect(r.timeline.some((l) => /step-in/.test(l))).toBe(false);
  });

  it("a stop ends the rite at the sync phase before anything spends, by name", async () => {
    const r = rite(async () => ({ act: "stop", line: "the host CLI built from the head failed" }));
    const out = await riteKukulu(r.ports, {});
    expect(r.timeline).not.toContain("STAGE");
    expect(out.code).toBe(1);
    expect(out.data).toMatchObject({ refusal: "kukulu-release-unbuilt", stopped: "checkout", begun: false });
    expect(r.timeline.some((l) => /phase 1-sync/.test(l))).toBe(true);
  });

  it("CONTROL: a rite already standing for the head runs on through the stage and the raise", async () => {
    const r = rite(async () => null);
    await riteKukulu(r.ports, {});
    expect(r.timeline.indexOf("FRESH cccc")).toBeLessThan(r.timeline.indexOf("STAGE"));
    expect(r.timeline).toContain("RAISE");
  });

  it("a rollback reads no fresh step (it moves no checkout and raises no head)", async () => {
    const r = rite(async () => ({ act: "stop", line: "never" }));
    await riteKukulu(r.ports, { rollback: true });
    expect(r.timeline.some((l) => l.startsWith("FRESH"))).toBe(false);
    expect(r.timeline).toContain("STAGE");
  });
});

describe("the host build", () => {
  it("installs to the lockfile before it builds", async () => {
    const ran: string[] = [];
    expect(await buildHost("/c", async (args) => { ran.push(args.slice(2).join(" ")); return 0; })).toBe(0);
    expect(ran).toEqual(["install --frozen-lockfile --silent", "run --silent build:host"]);
  });
  it("a failed install ends the build there", async () => {
    let calls = 0;
    expect(await buildHost("/c", async () => { calls += 1; return 7; })).toBe(7);
    expect(calls).toBe(1);
  });
});
