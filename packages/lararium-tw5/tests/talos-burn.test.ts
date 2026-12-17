import { describe, expect, it } from "vitest";
import { burnLive, burnPlanOf, crestLands, gemsOf, GEMS, KULANA, landedHeadsOf, WOULD_BURN, type BurnWiki, type RunBurn } from "../src/talos-burn.js";
import { CREST, HEARD, RUN } from "../src/talos-pass.js";
import { BENCH_FACT, PROPOSAL } from "../src/vulcan-pass.js";
import { landWaves, hearRuns, type RunWiki, type WaveChannel } from "../src/wave-shore.js";
import { GitNalu } from "../src/talos-gates.js";

type F = Record<string, string>;
function memory(seed: F[] = []): BurnWiki & { store: Map<string, F> } {
  const store = new Map<string, F>(seed.map((f) => [f["title"]!, { ...f }]));
  return {
    store,
    get: (t) => store.get(t),
    put: (f) => { store.set(f["title"]!, { ...f }); },
    remove: (t) => { store.delete(t); },
    titles: (p) => [...store.keys()].filter((t) => t.startsWith(p)).sort(),
  };
}

const SHA = "abcdef1234567890abcdef1234567890abcdef12";
const BRANCH = "bench/ari/tide.turns.home";
const STREAM = "lar:///ha.ka.ba/shrine/spirit/ari/tide.turns.home";
const crest = (over: F = {}): F => ({ title: `${CREST}k1`, tags: "crest", breath: "landed", landed: "f00dfeed00", "caused-by": `${BRANCH}@${SHA}`, ...over });
const world = (over: { crest?: F; stream?: F; kulana?: string } = {}): F[] => [
  over.crest ?? crest(),
  { title: `${RUN}ari/tide.turns.home`, rev: SHA, branch: BRANCH, build: "0" },
  { title: `${HEARD}ari/tide.turns.home`, rev: SHA, branch: BRANCH, ready: "yes" },
  { title: `${BENCH_FACT}b1`, bench: "/forge/benches/b1", branch: BRANCH, head: SHA, landed: "no" },
  { title: `${PROPOSAL}b1`, "msg-to": "/forge/benches/b1", subscribable: "keep" },
  { title: `${BENCH_FACT}b2`, bench: "/forge/benches/b2", branch: "bench/other/x", head: SHA },
  over.stream ?? { title: STREAM, breath: "hum", pid: "42", bench: "/forge/benches/b1", "msg-to": "lar://forge/x", shrine: "lar:///ha.ka.ba/shrine/spirit/ari", text: "the work\n* gem: the shore keeps one bench per arm\nmore words" },
  ...(over.kulana === undefined ? [] : [{ title: KULANA, text: over.kulana }]),
];

describe("the flag and the folds", () => {
  it("reads burn: live only as its own line", () => {
    expect(burnLive(undefined)).toBe(false);
    expect(burnLive("!! Where\nburn: dry\n")).toBe(false);
    expect(burnLive("!! Where\n* ''burn:'' live\nmore")).toBe(true);
    expect(burnLive("burn: live")).toBe(true);
    expect(burnLive("we will burn: live soon")).toBe(false);
  });
  it("lifts only gem-tagged lines", () => {
    expect(gemsOf("a\n* gem: one\n gem: two \ngemstone: no\n# GEM: three")).toEqual(["one", "two", "three"]);
  });
  it("reads heads only from a landed crest", () => {
    expect(landedHeadsOf(crest({ breath: "refused" }))).toEqual([]);
    expect(landedHeadsOf(crest())).toEqual([{ branch: BRANCH, sha: SHA }]);
  });
});

describe("a crest lands: the forge exhales", () => {
  it("dry by default: writes would-burn on the crest and burns nothing", () => {
    const w = memory(world());
    const before = new Map(w.store);
    expect(crestLands(w, [`${CREST}k1`])).toEqual([`${CREST}k1`]);
    const list = w.get(`${CREST}k1`)![WOULD_BURN]!;
    for (const t of [`${RUN}ari/tide.turns.home`, `${HEARD}ari/tide.turns.home`, `${BENCH_FACT}b1`, `${PROPOSAL}b1`, `${CREST}k1`]) expect(list).toContain(`burn ${t}`);
    expect(list).not.toContain(`${BENCH_FACT}b2`);
    expect(list).toContain(`strip ${STREAM} (bench msg-to pid)`);
    expect(list).toContain(`lift 1 gem line to ${GEMS}ari`);
    expect(list).toContain(`herm burns ${RUN}ari/tide.turns.home@${SHA}`);
    for (const [t, f] of before) if (t !== `${CREST}k1`) expect(w.get(t)).toEqual(f);
    // converges: the same list writes nothing again
    const again = w.get(`${CREST}k1`);
    crestLands(w, [`${CREST}k1`]);
    expect(w.get(`${CREST}k1`)).toBe(again);
  });

  it("live: burns the families, keeps the words, lifts the gems, and crosses the run fact to the herm", () => {
    const w = memory(world({ kulana: "!! Where Talos stands\nburn: live\n" }));
    const sent: RunBurn[] = [];
    crestLands(w, [`${CREST}k1`], (c) => sent.push(c));
    for (const t of [`${RUN}ari/tide.turns.home`, `${HEARD}ari/tide.turns.home`, `${BENCH_FACT}b1`, `${PROPOSAL}b1`, `${CREST}k1`]) expect(w.get(t)).toBeUndefined();
    expect(w.get(`${BENCH_FACT}b2`)).toBeDefined();
    expect(w.get(STREAM)).toEqual({ title: STREAM, breath: "hum", shrine: "lar:///ha.ka.ba/shrine/spirit/ari", text: "the work\n* gem: the shore keeps one bench per arm\nmore words" });
    expect(w.get(`${GEMS}ari`)!["text"]).toBe("* tide.turns.home · the shore keeps one bench per arm");
    expect(sent).toEqual([{ burn: `${RUN}ari/tide.turns.home`, rev: SHA }]);
  });

  it("keeps a newer push's records and a breathing body's summons", () => {
    const newer = "1111111222222233333334444444555555566666";
    const w = memory(world({ kulana: "burn: live", stream: { title: STREAM, breath: "om", pid: "7", text: "gem: still lifts" } }));
    w.put({ title: `${RUN}ari/tide.turns.home`, rev: newer, branch: BRANCH, build: "0" });
    w.put({ title: `${HEARD}ari/tide.turns.home`, rev: newer, branch: BRANCH, ready: "yes" });
    const plan = burnPlanOf(w, `${CREST}k1`);
    expect(plan.breathing).toEqual([STREAM]);
    crestLands(w, [`${CREST}k1`]);
    expect(w.get(`${RUN}ari/tide.turns.home`)!["rev"]).toBe(newer);
    expect(w.get(`${HEARD}ari/tide.turns.home`)!["rev"]).toBe(newer);
    expect(w.get(STREAM)!["pid"]).toBe("7");
    expect(w.get(`${GEMS}ari`)!["text"]).toBe("* tide.turns.home · still lifts");
  });

  it("lifts a gem once, and the next landing blanks the last dry list", () => {
    const w = memory(world());
    w.put({ title: `${GEMS}ari`, text: "* tide.turns.home · the shore keeps one bench per arm" });
    w.put({ title: `${CREST}old`, breath: "landed", "caused-by": "", [WOULD_BURN]: "burn x" });
    crestLands(w, [`${CREST}k1`]);
    expect(w.get(`${CREST}old`)![WOULD_BURN]).toBeUndefined();
    expect(w.get(`${CREST}k1`)![WOULD_BURN]).not.toContain("lift");
  });

  it("a later landing on a branch burns the refused and held crests that carried it, and no other", () => {
    const old = "0000000111111122222223333333444444455555";
    const w = memory(world({ kulana: "burn: live" }));
    w.put({ title: `${CREST}red`, breath: "refused", red: `${BRANCH}@${old}`, "caused-by": `${BRANCH}@${old} bench/bo/x@${old}` });
    w.put({ title: `${CREST}held`, breath: "held", gate: "g", seat: "s", "caused-by": `${BRANCH}@${old}` });
    w.put({ title: `${CREST}elsewhere`, breath: "refused", "caused-by": `bench/bo/x@${old}` });
    w.put({ title: `${CREST}flying`, breath: "ask", "caused-by": `${BRANCH}@${old}` });
    expect(burnPlanOf(w, `${CREST}k1`).remove).toEqual(expect.arrayContaining([`${CREST}red`, `${CREST}held`]));
    crestLands(w, [`${CREST}k1`]);
    expect(w.get(`${CREST}red`)).toBeUndefined();
    expect(w.get(`${CREST}held`)).toBeUndefined();
    expect(w.get(`${CREST}elsewhere`)).toBeDefined();
    expect(w.get(`${CREST}flying`)).toBeDefined();
  });

  it("dry, the refused crest rides the landing's would-burn list and stays", () => {
    const w = memory(world());
    w.put({ title: `${CREST}red`, breath: "refused", "caused-by": `${BRANCH}@${SHA}` });
    crestLands(w, [`${CREST}k1`]);
    expect(w.get(`${CREST}k1`)![WOULD_BURN]).toContain(`burn ${CREST}red`);
    expect(w.get(`${CREST}red`)).toBeDefined();
  });

  it("fires on nothing that has not landed", () => {
    const w = memory(world({ crest: crest({ breath: "ask" }) }));
    expect(crestLands(w, [`${CREST}k1`, `${RUN}ari/tide.turns.home`])).toEqual([]);
    expect(w.get(`${CREST}k1`)![WOULD_BURN]).toBeUndefined();
  });
});

// ── the burn crosses the run channel: the herm drops its own fact while it names the landed rev ──

function tw(seed: F[] = []) {
  const held = new Map<string, F>(seed.map((f) => [f["title"]!, { ...f }]));
  const listeners: ((c: Record<string, unknown>) => void)[] = [];
  const fire = (t: string) => { for (const l of [...listeners]) l({ [t]: {} }); };
  const wiki: RunWiki = {
    getTiddler: (t) => (held.has(t) ? { fields: held.get(t)! } : undefined),
    addTiddler: (f) => { held.set(f["title"] as string, { ...(f as F) }); fire(f["title"] as string); },
    deleteTiddler: (t) => { held.delete(t); fire(t); },
    filterTiddlers: (filter) => { const p = /\[prefix\[([^\]]*)\]/.exec(filter)?.[1] ?? ""; return [...held.keys()].filter((t) => t.startsWith(p)).sort(); },
    addEventListener: (_t, fn) => { listeners.push(fn); },
    removeEventListener: (_t, fn) => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); },
  };
  return { held, wiki };
}
function channel(): WaveChannel & { sent: unknown[] } {
  const sent: unknown[] = [];
  return { sent, postMessage: (m) => { sent.push(m); }, onmessage: null, close: () => {} };
}

describe("the herm hears the burn", () => {
  it("drops a run fact naming the landed rev, and keeps one naming another", () => {
    const herm = tw([{ title: `${RUN}ari/tide.turns.home`, rev: SHA, branch: BRANCH }, { title: `${RUN}bo/x`, rev: "9999999aaaa", branch: "bench/bo/x" }]);
    const ch = channel();
    const leave = landWaves(herm.wiki, ch);
    ch.onmessage!({ data: { burn: `${RUN}ari/tide.turns.home`, rev: SHA.slice(0, 10) } });
    ch.onmessage!({ data: { burn: `${RUN}bo/x`, rev: SHA } });
    ch.onmessage!({ data: { burn: "$:/elsewhere", rev: SHA } });
    expect(herm.held.has(`${RUN}ari/tide.turns.home`)).toBe(false);
    expect(herm.held.has(`${RUN}bo/x`)).toBe(true);
    expect(ch.sent).toContainEqual({ run: `${RUN}ari/tide.turns.home` });
    leave();
  });

  it("kilo's talos pass fires the burn when the land hand's answer moves the crest", () => {
    const forge = tw([...world({ kulana: "burn: live" }).filter((f) => !f["title"]!.startsWith(CREST)), crest({ breath: "ask" })]);
    const ch = channel();
    const gates = new GitNalu({ repo: "r", branch: "develop", doors: { offer: () => new Promise(() => {}), raise: () => Promise.resolve(), verdict: () => {} }, yieldPort: () => Promise.resolve() });
    const deaf = hearRuns(forge.wiki, ch, gates, { hear: () => {} });
    forge.wiki.addTiddler({ ...crest() });
    expect(forge.held.has(`${CREST}k1`)).toBe(false);
    expect(forge.held.has(`${HEARD}ari/tide.turns.home`)).toBe(false);
    expect(ch.sent).toContainEqual({ burn: `${RUN}ari/tide.turns.home`, rev: SHA });
    deaf();
  });
});
