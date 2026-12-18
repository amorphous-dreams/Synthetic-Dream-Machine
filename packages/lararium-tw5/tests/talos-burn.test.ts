import { describe, expect, it } from "vitest";
import { burnLive, burnPlanOf, crestLands, DRY_LIST, gemsOf, GEMS, KULANA, landedHeadsOf, WOULD_BURN, type BurnWiki } from "../src/talos-burn.js";
import { benchTitleOf } from "@lararium/mesh/config-defaults";
import { CREST, heardTitleOf } from "../src/talos-pass.js";
import { BENCH_FACT, PROPOSAL } from "../src/vulcan-pass.js";
import { hearRuns, type RunWiki } from "../src/wave-shore.js";
import { GitNalu } from "../src/talos-gates.js";
import { bootTestWiki, wikiSkip, skipNote } from "./test-wiki.js";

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
const R = { forge: "node", repo: "r" };
/** The crest's seat's bench record and heard mark for a branch. */
const RUN = (branch = BRANCH): string => benchTitleOf(R, branch)!;
const HEARD = (branch = BRANCH): string => heardTitleOf(R, branch)!;
const crest = (over: F = {}): F => ({ title: `${CREST}k1`, tags: "crest", breath: "landed", landed: "f00dfeed00", "caused-by": `${BRANCH}@${SHA}`, ...R, ...over });
const world = (over: { crest?: F; stream?: F; kulana?: string } = {}): F[] => [
  over.crest ?? crest(),
  { title: RUN(), head: SHA, state: "ready", seat: "node/r", ...R, branch: BRANCH, build: "0" },
  { title: HEARD(), rev: SHA, branch: BRANCH, ready: "yes" },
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
  it("RED dry by default: the list rides the burn's own record, the crest never moves, and nothing burns", () => {
    const w = memory(world());
    const before = new Map(w.store);
    expect(crestLands(w, [`${CREST}k1`])).toEqual([`${CREST}k1`]);
    expect(w.get(`${CREST}k1`), "one writer per crest: the burn never writes the crest the land hand answers").toEqual(before.get(`${CREST}k1`));
    expect(w.get(DRY_LIST)!["crest"]).toBe(`${CREST}k1`);
    const list = w.get(DRY_LIST)![WOULD_BURN]!;
    for (const t of [RUN(), HEARD(), `${BENCH_FACT}b1`, `${PROPOSAL}b1`, `${CREST}k1`]) expect(list).toContain(`burn ${t}`);
    expect(list).not.toContain(`${BENCH_FACT}b2`);
    expect(list).toContain(`strip ${STREAM} (bench msg-to pid)`);
    expect(list).toContain(`lift 1 gem line to ${GEMS}ari`);
    expect(list, "RED the run fact rests in the forge alone: no herm burns").not.toContain("herm burns");
    for (const [t, f] of before) expect(w.get(t)).toEqual(f);
    // converges: the same list writes nothing again
    const again = w.get(DRY_LIST);
    crestLands(w, [`${CREST}k1`]);
    expect(w.get(DRY_LIST)).toBe(again);
  });

  it("live: burns the families, the run fact among them, keeps the words and lifts the gems", () => {
    const w = memory(world({ kulana: "!! Where Talos stands\nburn: live\n" }));
    crestLands(w, [`${CREST}k1`]);
    for (const t of [RUN(), HEARD(), `${BENCH_FACT}b1`, `${PROPOSAL}b1`, `${CREST}k1`]) expect(w.get(t)).toBeUndefined();
    expect(w.get(`${BENCH_FACT}b2`)).toBeDefined();
    expect(w.get(STREAM)).toEqual({ title: STREAM, breath: "hum", shrine: "lar:///ha.ka.ba/shrine/spirit/ari", text: "the work\n* gem: the shore keeps one bench per arm\nmore words" });
    expect(w.get(`${GEMS}ari`)!["text"]).toBe("* tide.turns.home · the shore keeps one bench per arm");
  });

  it("keeps a newer push's records and a breathing body's summons", () => {
    const newer = "1111111222222233333334444444555555566666";
    const w = memory(world({ kulana: "burn: live", stream: { title: STREAM, breath: "om", pid: "7", text: "gem: still lifts" } }));
    w.put({ title: RUN(), head: newer, state: "ready", ...R, branch: BRANCH, build: "0" });
    w.put({ title: HEARD(), rev: newer, branch: BRANCH, ready: "yes" });
    const plan = burnPlanOf(w, `${CREST}k1`);
    expect(plan.breathing).toEqual([STREAM]);
    crestLands(w, [`${CREST}k1`]);
    expect(w.get(RUN())!["head"]).toBe(newer);
    expect(w.get(HEARD())!["rev"]).toBe(newer);
    expect(w.get(STREAM)!["pid"]).toBe("7");
    expect(w.get(`${GEMS}ari`)!["text"]).toBe("* tide.turns.home · still lifts");
  });

  it("burns only the crest's own seat's ready record: a kapae record, or the same bench name on another repo, stays", () => {
    const other = { forge: "node", repo: "another-repo" };
    const w = memory(world({ kulana: "burn: live" }));
    w.put({ title: benchTitleOf(other, BRANCH)!, head: SHA, state: "ready", ...other, branch: BRANCH });
    crestLands(w, [`${CREST}k1`]);
    expect(w.get(RUN())).toBeUndefined();
    expect(w.get(benchTitleOf(other, BRANCH)!), "another repo's record keeps its own landing").toBeDefined();
    const set = memory(world({ kulana: "burn: live" }));
    set.put({ ...set.get(RUN())!, state: "kapae", why: "set down", by: "the operator" });
    crestLands(set, [`${CREST}k1`]);
    expect(set.get(RUN()), "a kapae record lifts only when its branch leaves the mirror").toBeDefined();
  });

  it("RED lifts a gem once, and the next landing's list replaces the last, no older crest moving", () => {
    const w = memory(world());
    w.put({ title: `${GEMS}ari`, text: "* tide.turns.home · the shore keeps one bench per arm" });
    const old = { title: `${CREST}old`, breath: "landed", "caused-by": "" };
    w.put(old);
    w.put({ title: DRY_LIST, crest: `${CREST}old`, [WOULD_BURN]: "burn x" });
    crestLands(w, [`${CREST}k1`]);
    expect(w.get(`${CREST}old`)).toEqual(old);
    expect(w.get(DRY_LIST)!["crest"]).toBe(`${CREST}k1`);
    expect(w.get(DRY_LIST)![WOULD_BURN]).not.toContain("lift");
  });

  it("RED live: the last dry list burns with the landing, and no answered crest takes a write", () => {
    const w = memory(world({ kulana: "burn: live" }));
    w.put({ title: DRY_LIST, crest: `${CREST}old`, [WOULD_BURN]: "burn x" });
    crestLands(w, [`${CREST}k1`]);
    expect(w.get(DRY_LIST)).toBeUndefined();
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
    expect(w.get(DRY_LIST)![WOULD_BURN]).toContain(`burn ${CREST}red`);
    expect(w.get(`${CREST}red`)).toBeDefined();
  });

  it("fires on nothing that has not landed", () => {
    const w = memory(world({ crest: crest({ breath: "ask" }) }));
    expect(crestLands(w, [`${CREST}k1`, RUN()])).toEqual([]);
    expect(w.get(DRY_LIST)).toBeUndefined();
  });
});

// ── the burn fires off the forge wiki's own change: the land hand's answer moves the crest ──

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

describe("the forge hears the land hand's answer", () => {
  it("kilo's talos pass fires the burn when the land hand's answer moves the crest, the forge's run fact with it", () => {
    const forge = tw([...world({ kulana: "burn: live" }).filter((f) => !f["title"]!.startsWith(CREST)), crest({ breath: "ask" })]);
    const gates = new GitNalu({ forge: "node", repo: "r", branch: "develop", doors: { offer: () => new Promise(() => {}), raise: () => Promise.resolve(), verdict: () => {} }, yieldPort: () => Promise.resolve() });
    const deaf = hearRuns(forge.wiki, () => gates, { hear: () => {} });
    forge.wiki.addTiddler({ ...crest() });
    expect(forge.held.has(`${CREST}k1`)).toBe(false);
    expect(forge.held.has(HEARD())).toBe(false);
    expect(forge.held.has(RUN())).toBe(false);
    deaf();
  });
});

// ── a landing converges: two landed crests never trade the dry list back and forth (live: a forge worker pegged a core) ──

describe.skipIf(wikiSkip)(`a landing converges over a TW5 wiki${skipNote}`, () => {
  it("RED one crest moving to landed settles in one pass, the burn writing no crest, and only the newest landing names the dry list", async () => {
    const engine = await bootTestWiki();
    const wiki = engine.wiki as unknown as RunWiki;
    const other = "bench/bo/sea.reads.far";
    const seed = [
      // an older landing, already holding its dry list; a whole-tier sweep landed on the trunk; one crest still flying
      crest({ title: `${CREST}older`, "caused-by": `${other}@${SHA}` }),
      { title: DRY_LIST, crest: `${CREST}older`, [WOULD_BURN]: `burn ${RUN(other)}` },
      crest({ title: `${CREST}sweep`, "caused-by": `develop@${SHA}`, subscribable: "sweep" }),
      crest({ title: `${CREST}red`, breath: "refused", "caused-by": `${other}@${SHA}` }),
      ...world({ crest: crest({ breath: "ask" }) }),
    ];
    for (const f of seed) wiki.addTiddler(f);
    await new Promise((r) => setImmediate(r));
    const crestWrites: string[] = [];
    const add = wiki.addTiddler.bind(wiki);
    wiki.addTiddler = (f) => { if (String(f["title"]).startsWith(CREST)) crestWrites.push(String(f["title"])); add(f); };
    let passes = 0;
    const gates = new GitNalu({ forge: "node", repo: "r", branch: "develop", doors: { offer: () => new Promise(() => {}), raise: () => Promise.resolve(), verdict: () => {} }, yieldPort: () => Promise.resolve() });
    let deaf: (() => void) | null = null;
    // a pass that never settles chains on nextTick and starves every timer, so the ear leaves past the bound
    deaf = hearRuns(wiki, () => gates, { hear: (moved) => { if (moved.length && ++passes > 40) { deaf?.(); deaf = null; } } });
    crestWrites.length = 0;
    wiki.addTiddler(crest());
    for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
    deaf?.();
    expect(passes, `passes ${passes}, crest writes ${crestWrites.length}: ${crestWrites.slice(0, 8).join(", ")}`).toBe(1);
    expect(crestWrites, "one writer per crest: the land hand's answer alone moves a crest; the burn writes none").toEqual([`${CREST}k1`]);
    expect(wiki.getTiddler(DRY_LIST)?.fields["crest"]).toBe(`${CREST}k1`);
    expect(wiki.getTiddler(DRY_LIST)?.fields[WOULD_BURN]).toContain(`burn ${RUN()}`);
    for (const t of [`${CREST}k1`, `${CREST}older`, `${CREST}sweep`]) expect(wiki.getTiddler(t)?.fields[WOULD_BURN]).toBeUndefined();
  });

  it("a second pass over unchanged inputs writes nothing", () => {
    const w = memory(world());
    w.put(crest({ title: `${CREST}older`, "caused-by": `bench/bo/x@${SHA}` }));
    crestLands(w, [`${CREST}k1`]);
    const after = JSON.stringify([...w.store]);
    crestLands(w, [`${CREST}k1`]);
    expect(JSON.stringify([...w.store])).toBe(after);
  });
});

describe("the crest root reads one way", () => {
  it("the forge's ask read and the pass name one crest root", async () => {
    const { CREST: ROOT, CREST_FILTER } = await import("../src/vulcan-pass.js");
    expect(ROOT).toBe(CREST);
    expect(CREST_FILTER).toBe(`[prefix[${CREST}]!is[draft]]`);
  });
});
