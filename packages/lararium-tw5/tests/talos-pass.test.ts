import { RUN as CI_RUN, WORD as CI_WORD } from "../src/talos-ci.js";
import { afterEach, describe, expect, it } from "vitest";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { HERM_WIKI_SLUG, wikiBagUri } from "@lararium/mesh/wiki-recipe";
import { BENCH_KAPAE, BENCH_READY, HOUSE_REPO, NODE_FORGE, TrunkUnnamed, benchKeyOf, benchTitleOf, forgeRepoTitle, readyingTitleOf, READYING_RESTS, READYING_WALKS, landingWordOf, seatWordOf, trunkFactTitle } from "@lararium/mesh/config-defaults";
import { type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { CREST, CREST_TAG, HEARD, HOST_SEAT, LAND_HAND, RAISE_ACT, TALOS_FROM, TALOS_PASS, containedIn, crestAnswerOf, crestDoors, crestMsgOf, gateDoors, touchesOf, writeVerdict, talosWakes, talosWikiOf, setAsideOf, heardTitleOf, petOfBench, talosFeed, talosPass, unreadyWhy, eraOf, LANDING_BUILDS, type TalosTw5Wiki, type TalosWiki } from "../src/talos-pass.js";
import { askOf as openAskOf, CREST as SHORE_CREST, CREST_TAG as SHORE_CREST_TAG } from "../src/vulcan-pass.js";
import { HOUSE_FACT, TRUNK_FACTS, raisePass } from "../src/raise/raise-proposal.js";
import { GitNalu } from "../src/talos-gates.js";
import { hearRuns, hearRunsWhileNamed, talosGates, type RunWiki } from "../src/wave-shore.js";
import { composeWikiEngineSource, wikiEngines, type WikiEngineDeps } from "../src/wiki-engine.js";
import { makeTiddlerGetReactor, makeTiddlerPutReactor } from "../src/tiddler-verbs.js";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { KILO_POINTER, passesOf } from "../src/kilo-place.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const FORGE_SLUG = "forge";
const SEAT = { forge: NODE_FORGE, repo: HOUSE_REPO };
const green = { head: "r1", state: "ready", tree: "t1", staged: "t1", build: "0", tests: "0:a.test.ts 0:b.test.ts", branch: "bench/ahi/ahi.crosses.east", seat: seatWordOf(SEAT), ...SEAT };
/** The bench record and heard mark a branch titles on a seat (the house's own by default). */
const benchOf = (branch: string, at: { forge: string; repo: string } = SEAT): string => benchTitleOf(at, branch)!;
const heardOf = (branch: string, at: { forge: string; repo: string } = SEAT): string => heardTitleOf(at, branch)!;
/** Where a hand lays the seat's trunk: the fact that names the engine that hears. */
const trunkFact = `${TRUNK_FACTS}${SEAT.forge}/${SEAT.repo}`;

describe("ready reads over the run fact", () => {
  it("reads ready only where the build and every named test read 0 over the staged tree", () => {
    expect(unreadyWhy(green)).toBe("");
    expect(unreadyWhy({ ...green, tests: "" })).toBe("");
    expect(unreadyWhy(undefined)).toBe("no run");
    expect(unreadyWhy({ ...green, build: "1" })).toBe("build 1");
    expect(unreadyWhy({ ...green, staged: "t2" })).toBe("tree moved");
    expect(unreadyWhy({ ...green, tests: "0:a.test.ts 10:b.test.ts" })).toBe("test 10:b.test.ts");
    const { tests: _, ...unnamed } = green;
    expect(unreadyWhy(unnamed)).toBe("tests unnamed");
  });

  it("reads a body's end fact ready where the landing builds: its tests ride to CI, only a moved tree reads no", () => {
    const { tests: _, ...ended } = { ...green, build: LANDING_BUILDS };
    expect(unreadyWhy(ended)).toBe("");
    expect(unreadyWhy({ ...ended, tests: "" })).toBe("");
    expect(unreadyWhy({ ...ended, staged: "t2" })).toBe("tree moved");
    expect(unreadyWhy({ ...ended, tree: "" , staged: "" })).toBe("tree moved");
  });

  it("THE ERA JUDGES THE JUDGE: a small-tier run crests in alpha and stays unready in beta, where only a whole-tier run reads ready", () => {
    const small = { ...green, tier: "small" };
    expect(unreadyWhy(small, "alpha")).toBe("");
    expect(unreadyWhy(small, "beta")).toMatch(/beta era reads a whole-tier run; this one ran the small tier/);
    expect(unreadyWhy({ ...green, tier: "whole" }, "beta")).toBe("");
    expect(unreadyWhy({ ...green, tier: "whole", build: "1" }, "beta")).toBe("build 1");
    expect(unreadyWhy(green, "beta")).toMatch(/the unnamed tier/);
    const { tests: _, ...ended } = { ...green, build: LANDING_BUILDS };
    expect(unreadyWhy(ended, "beta")).toMatch(/ran no gate \(landing\)/);
  });

  it("the pass reads the era off the wiki's `$:/config/lares/talos/era`: alpha where it names none, beta where it says so", () => {
    const key = "ahi/ahi.crosses.east";
    const held = new Map<string, Record<string, string>>([[benchOf(`bench/${key}`), { title: benchOf(`bench/${key}`), ...green, tier: "small" }]]);
    const wiki: TalosWiki = {
      get: (t) => held.get(t),
      put: (f) => { held.set(f["title"]!, { ...f }); },
      remove: (t) => { held.delete(t); },
      titles: (p) => [...held.keys()].filter((t) => t.startsWith(p)),
    };
    expect(eraOf(wiki)).toBe("alpha");
    talosPass(wiki);
    expect(held.get(heardOf(`bench/${key}`))).toMatchObject({ ready: "yes" });
    held.set("$:/config/lares/talos/era", { title: "$:/config/lares/talos/era", text: "beta" });
    expect(eraOf(wiki)).toBe("beta");
    talosPass(wiki);
    expect(held.get(heardOf(`bench/${key}`))).toMatchObject({ ready: "no" });
    held.set(benchOf(`bench/${key}`), { title: benchOf(`bench/${key}`), ...green, tier: "whole" });
    talosPass(wiki);
    expect(held.get(heardOf(`bench/${key}`))).toMatchObject({ ready: "yes" });
  });

  it("keeps one heard record per bench, writes nothing for a still pass, and reads no where the run left", () => {
    const held = new Map<string, Record<string, string>>([[benchOf("bench/ahi/ahi.crosses.east"), { title: benchOf("bench/ahi/ahi.crosses.east"), ...green }]]);
    let writes = 0;
    const wiki: TalosWiki = {
      get: (t) => held.get(t),
      put: (f) => { writes++; held.set(f["title"]!, { ...f }); },
      remove: (t) => { held.delete(t); },
      titles: (p) => [...held.keys()].filter((t) => t.startsWith(p)),
    };
    talosPass(wiki);
    talosPass(wiki);
    expect(writes).toBe(1);
    expect(held.get(heardOf("bench/ahi/ahi.crosses.east"))).toMatchObject({ ready: "yes", tree: "t1" });
    held.delete(benchOf("bench/ahi/ahi.crosses.east"));
    talosPass(wiki);
    expect(held.get(heardOf("bench/ahi/ahi.crosses.east"))).toMatchObject({ ready: "no", why: "no run", rev: "r1", tree: "t1" });
  });

  it("keys each bench record on its seat and branch, so two benches of one pet that end close each keep their head (talos.hands.back-whole)", () => {
    expect(benchTitleOf(SEAT, "develop")).toBeNull();
    expect(benchTitleOf(SEAT, "bench/ahi")).toBeNull();
    const east = { ...green, head: "r1", branch: "bench/ahi/ahi.crosses.east" };
    const west = { ...green, head: "r2", tree: "t2", staged: "t2", branch: "bench/ahi/ahi.crosses.west" };
    const held = new Map<string, Record<string, string>>();
    for (const fact of [east, west]) { const title = benchOf(fact.branch); held.set(title, { title, ...fact }); }
    const wiki: TalosWiki = {
      get: (t) => held.get(t),
      put: (f) => { held.set(f["title"]!, { ...f }); },
      remove: (t) => { held.delete(t); },
      titles: (p) => [...held.keys()].filter((t) => t.startsWith(p)).sort(),
    };
    talosPass(wiki);
    expect(held.get(heardOf("bench/ahi/ahi.crosses.east"))).toMatchObject({ ready: "yes", rev: "r1", branch: east.branch });
    expect(held.get(heardOf("bench/ahi/ahi.crosses.west"))).toMatchObject({ ready: "yes", rev: "r2", branch: west.branch });
    const ingested: string[] = [];
    talosFeed(wiki, () => ({ ingest: (offers) => { for (const o of offers) ingested.push(`${o.owner} ${o.about}`); }, withdraw: () => {} }));
    expect(ingested.sort()).toEqual(["ahi bench/ahi/ahi.crosses.east@r1", "ahi bench/ahi/ahi.crosses.west@r2"]);
  });
});

describe("the talos pass reads the arm's bench branch", () => {
  it("reads the pet off a bench branch and none off the burned spirit ref or a blank", () => {
    expect(petOfBench("bench/ahi/ahi.crosses.east")).toBe("ahi");
    expect(petOfBench("spirit/ahi")).toBeNull();
    expect(petOfBench("")).toBeNull();
    expect(petOfBench(undefined)).toBeNull();
  });

  it("queues the head on bench/<pet>/<bearing> with its seat's gates, withdraws that ref there on a no, and queues nothing for a fact naming no branch or no seat", () => {
    const TW5 = { forge: NODE_FORGE, repo: "amorphous-dreams-TiddlyWiki5" };
    const held = new Map<string, Record<string, string>>([
      [heardOf("bench/ahi/ahi.crosses.east"), { title: heardOf("bench/ahi/ahi.crosses.east"), ready: "yes", rev: "r1", branch: "bench/ahi/ahi.crosses.east", ...SEAT }],
      [heardOf("bench/kai/kai.adrift"), { title: heardOf("bench/kai/kai.adrift"), ready: "yes", rev: "r2", branch: "", ...SEAT }],
      [heardOf("bench/lua/lua.reads.tw5"), { title: heardOf("bench/lua/lua.reads.tw5"), ready: "yes", rev: "r3", branch: "bench/lua/lua.reads.tw5", ...TW5 }],
      [heardOf("bench/moe/moe.unseated"), { title: heardOf("bench/moe/moe.unseated"), ready: "yes", rev: "r4", branch: "bench/moe/moe.unseated" }],
    ]);
    const wiki: TalosWiki = { get: (t) => held.get(t), put: () => {}, remove: () => {}, titles: (p) => [...held.keys()].filter((t) => t.startsWith(p)) };
    const by = new Map<string, { ingested: string[]; withdrawn: string[] }>();
    const gatesFor = (at: { forge: string; repo: string }) => {
      const k = `${at.forge}/${at.repo}`;
      const log = by.get(k) ?? by.set(k, { ingested: [], withdrawn: [] }).get(k)!;
      return { ingest: (entries: readonly { about: string }[]) => { for (const e of entries) log.ingested.push(e.about); }, withdraw: (b: string) => { log.withdrawn.push(b); } };
    };
    talosFeed(wiki, gatesFor);
    expect(by.get(`node/${HOUSE_REPO}`)?.ingested).toEqual(["bench/ahi/ahi.crosses.east@r1"]);
    expect(by.get(`node/${TW5.repo}`)?.ingested, "a second repo's head queues with its own gates").toEqual(["bench/lua/lua.reads.tw5@r3"]);
    expect([...by.keys()].sort(), "a fact naming no seat stands no gates").toEqual([`node/${HOUSE_REPO}`, `node/${TW5.repo}`]);
    held.set(heardOf("bench/lua/lua.reads.tw5"), { ...held.get(heardOf("bench/lua/lua.reads.tw5"))!, ready: "no" });
    talosFeed(wiki, gatesFor);
    expect(by.get(`node/${TW5.repo}`)?.withdrawn).toEqual(["bench/lua/lua.reads.tw5"]);
    expect(by.get(`node/${HOUSE_REPO}`)?.withdrawn).toEqual([]);
    expect(unreadyWhy({ ...green, forge: "" })).toBe("names no forge and repo");
  });

  it("queues a line's head with that line's own gates, crests it on that line, and raises nothing", () => {
    const founding = "bench/ahi/founding.work.lands", hot = "bench/ahi/hot.fix.lands";
    const held = new Map<string, Record<string, string>>();
    for (const [branch, line] of [[founding, "founding"], [hot, ""]] as const) held.set(benchOf(branch), { title: benchOf(branch), ...green, branch, head: "abc1234", line });
    const wiki: TalosWiki = { get: (t) => held.get(t), put: (f) => { held.set(f["title"]!, { ...f }); }, remove: (t) => { held.delete(t); }, titles: (p) => [...held.keys()].filter((t) => t.startsWith(p)) };
    talosPass(wiki);
    const by = new Map<string, string[]>();
    talosFeed(wiki, (at) => ({ ingest: (es: readonly { about: string }[]) => { by.set(landingWordOf(at), [...(by.get(landingWordOf(at)) ?? []), ...es.map((e) => e.about)]); }, withdraw: () => {} }));
    expect([...by]).toEqual(expect.arrayContaining([[`node/${HOUSE_REPO}/line/founding`, [`${founding}@abc1234`]], [`node/${HOUSE_REPO}`, [`${hot}@abc1234`]]]));
    const heads = [{ branch: founding, sha: "abc1234", owner: "ahi", entry: "e", entries: ["e"] }];
    const msg = crestMsgOf({ ...SEAT, line: "founding", branch: "found", heads });
    expect(msg).toMatchObject({ line: "founding", target: "found" });
    expect(msg["title"], "one head on two trunks names two crests").not.toBe(crestMsgOf({ ...SEAT, branch: "develop", heads })["title"]);
    expect(openAskOf(msg)?.ask).toMatchObject({ line: "founding", target: "found" });
    // the house raises off its seat's own trunk: a line's landed fact proposes nothing
    held.set(HOUSE_FACT, { title: HOUSE_FACT, revision: "01d01d0", ...SEAT });
    held.set(forgeRepoTitle(SEAT), { title: forgeRepoTitle(SEAT), trunk: "develop" });
    held.set(trunkFactTitle({ ...SEAT, line: "founding" }), { title: trunkFactTitle({ ...SEAT, line: "founding" }), head: "feed123", branch: "found", ...SEAT });
    expect(raisePass(wiki)).toBeNull();
  });

  it("keeps the branch the run named on the heard record, through a run that left", () => {
    const held = new Map<string, Record<string, string>>([[benchOf("bench/ahi/ahi.crosses.east"), { title: benchOf("bench/ahi/ahi.crosses.east"), ...green }]]);
    const wiki: TalosWiki = { get: (t) => held.get(t), put: (f) => { held.set(f["title"]!, { ...f }); }, remove: (t) => { held.delete(t); }, titles: (p) => [...held.keys()].filter((t) => t.startsWith(p)) };
    talosPass(wiki);
    expect(held.get(heardOf("bench/ahi/ahi.crosses.east"))).toMatchObject({ ready: "yes", branch: "bench/ahi/ahi.crosses.east" });
    held.delete(benchOf("bench/ahi/ahi.crosses.east"));
    talosPass(wiki);
    expect(held.get(heardOf("bench/ahi/ahi.crosses.east"))).toMatchObject({ ready: "no", branch: "bench/ahi/ahi.crosses.east" });
  });
});

describe("the talos pass wakes by the wiki's own kilo pointer, never its slug", () => {
  const pointed = (passes?: string) => {
    const held = new Map<string, Record<string, string>>();
    const hears = new Set<(changes: Record<string, unknown>) => void>();
    const tell = (changes: Record<string, unknown>): void => { for (const fn of [...hears]) fn(changes); };
    const wiki: RunWiki = {
      getTiddler: (t) => (held.has(t) ? { fields: held.get(t)! } : undefined),
      addTiddler: (f) => { const t = String(f["title"]); held.set(t, f as Record<string, string>); tell({ [t]: { modified: true } }); },
      deleteTiddler: (t) => { held.delete(t); tell({ [t]: { deleted: true } }); },
      filterTiddlers: (filter) => [...held.keys()].filter((t) => t.startsWith(filter.slice("[prefix[".length, filter.indexOf("]")))),
      addEventListener: (_type, fn) => { hears.add(fn); },
      removeEventListener: (_type, fn) => { hears.delete(fn); },
    };
    if (passes !== undefined) held.set(KILO_POINTER, { title: KILO_POINTER, passes });
    return { held, wiki, heard: () => hears.size > 0 };
  };

  it("reads the pointer's passes, the defaults where it names none, and none where no pointer stands", () => {
    expect([...passesOf({ passes: "placement talos" })]).toEqual(["placement", TALOS_PASS]);
    expect([...passesOf({})]).toEqual(["placement", "proposals"]);
    expect(passesOf(undefined).size).toBe(0);
    expect(talosWakes({ get: () => ({ passes: "placement, talos" }) })).toBe(true);
    expect(talosWakes({ get: () => ({}) })).toBe(false);
  });

  it("RED hears the forge wiki's own run facts only while the pointer names talos and a hand's trunk fact rests here, whatever the wiki's slug, and hears nothing once the pass drops", async () => {
    const run = benchOf("bench/ahi/ahi.crosses.east"), mark = heardOf("bench/ahi/ahi.crosses.east");
    const bare = pointed("placement");
    const leaveBare = hearRunsWhileNamed(bare.wiki);
    bare.wiki.addTiddler({ title: run, ...green });
    expect(bare.held.has(mark), "no pass named, no hearing").toBe(false);
    bare.wiki.addTiddler({ title: KILO_POINTER, passes: "placement talos" });
    expect(bare.held.has(mark), "a copy no hand speaks to (another vessel's, a page's) hears nothing").toBe(false);
    bare.wiki.addTiddler({ title: trunkFact, head: "f00d" });
    expect(bare.held.get(mark), "the fact the wiki already holds reads as the hearing opens").toMatchObject({ ready: "yes" });
    bare.wiki.addTiddler({ title: KILO_POINTER, passes: "placement" });
    bare.wiki.addTiddler({ title: run, ...green, build: "1" });
    expect(bare.held.get(mark)).toMatchObject({ ready: "yes" });
    leaveBare();
    const forge = pointed("placement talos");
    const leave = hearRunsWhileNamed(forge.wiki);
    leave();
    await Promise.resolve();   // a listener leaves the list once the walk has ended
    expect(forge.heard()).toBe(false);
  });
});

describe("the crest road: the talos pass writes each ready crest as one msg, and the land hand's answer comes back as a record", () => {
  const mapWiki = () => {
    const held = new Map<string, Record<string, string>>();
    const wiki: TalosWiki = { get: (t) => held.get(t), put: (f) => { held.set(f["title"]!, { ...f }); }, remove: (t) => { held.delete(t); }, titles: (p) => [...held.keys()].filter((t) => t.startsWith(p)).sort() };
    return { held, wiki };
  };
  const settle = async (until: () => boolean): Promise<void> => {
    for (let i = 0; i < 200 && !until(); i++) await new Promise((r) => setTimeout(r, 2));
  };
  const head = (branch: string, sha: string, owner = branch.split("/")[1]!) => ({ branch, sha, owner, entry: `e-${branch}`, entries: [`e-${branch}`] });

  it("speaks the one msg shape: to the land hand, from the pass, caused by the heads in order, at forge-node", () => {
    const msg = crestMsgOf({ forge: "node", repo: "r", branch: "develop", heads: [head("bench/ahi/a.b.c", "abc1234"), head("bench/kai/d.e.f", "def5678")] });
    expect(msg).toMatchObject({ tags: CREST_TAG, breath: "ask", "msg-to": LAND_HAND, "msg-from": TALOS_FROM, "caused-by": "bench/ahi/a.b.c@abc1234 bench/kai/d.e.f@def5678", listenable: "crest-ready", subscribable: "land", place: "forge-node", target: "develop", owners: "ahi kai" });
    expect(msg["title"]!.startsWith(CREST)).toBe(true);
    // the crest rests as an act stream of Talos's own shrine, and its address fields read msg-to / msg-from alone
    expect(msg["title"]).toMatch(/^lar:\/\/\/ha\.ka\.ba\/shrine\/sprite\/talos\/crest-[0-9a-f]{16}$/);
    expect(Object.keys(msg).filter((k) => k === "to" || k === "from")).toEqual([]);
    // the forge's open-ask read keys on the same place and tag the pass writes
    expect([SHORE_CREST, SHORE_CREST_TAG]).toEqual([CREST, CREST_TAG]);
    expect(msg["asked"]).toBe(msg["title"]!.slice(CREST.length));
    // one per (msg-from, caused-by, msg-to): the same heads name the same msg, another order another
    expect(crestMsgOf({ forge: "node", repo: "r", branch: "develop", heads: [head("bench/ahi/a.b.c", "abc1234"), head("bench/kai/d.e.f", "def5678")] })["title"]).toBe(msg["title"]);
    // RED a fork shares its upstream's shas: one sha in two repos names two crests, each on its own (forge, repo)
    const fork = crestMsgOf({ forge: "node", repo: "x", branch: "develop", heads: [head("bench/ahi/a.b.c", "abc1234"), head("bench/kai/d.e.f", "def5678")] });
    expect(fork["title"]).not.toBe(msg["title"]);
    expect([fork["forge"], fork["repo"]]).toEqual(["node", "x"]);
    // a trunk holding `/` rides the target field whole; the title stays one hashed segment
    const slashed = crestMsgOf({ forge: "node", repo: "amorphous-dreams-mempalace", branch: "dev/sdm-integration", heads: [head("bench/ahi/a.b.c", "abc1234")] });
    expect(slashed["title"]).toMatch(/^lar:\/\/\/ha\.ka\.ba\/shrine\/sprite\/talos\/crest-[0-9a-f]{16}$/);
    expect(slashed["target"]).toBe("dev/sdm-integration");
    expect(crestMsgOf({ forge: "node", repo: "r", branch: "develop", heads: [head("bench/kai/d.e.f", "def5678"), head("bench/ahi/a.b.c", "abc1234")] })["title"]).not.toBe(msg["title"]);
  });

  it("reads the hand's answer: landed green, refused red naming its culprits, held naming its gate and seat, ask and om still waiting", () => {
    expect(crestAnswerOf({ breath: "landed", landed: "f00d" })).toEqual({ green: true, sha: "f00d" });
    expect(crestAnswerOf({ breath: "refused", why: "w", red: "bench/a/b bench/c/d" })).toEqual({ green: false, red: ["bench/a/b", "bench/c/d"], note: "w" });
    expect(crestAnswerOf({ breath: "refused", why: "w" })).toEqual({ green: false, note: "w" });
    expect(crestAnswerOf({ breath: "held", why: "w", gate: "tools/*.test.mjs", seat: "lar:///ha.ka.ba/lararium/hand/host-seat" })).toEqual({ green: false, held: { gate: "tools/*.test.mjs", seat: "lar:///ha.ka.ba/lararium/hand/host-seat" }, note: "w" });
    expect(crestAnswerOf({ breath: "held" })).toMatchObject({ green: false, held: { gate: "a host gate", seat: HOST_SEAT } });
    for (const breath of ["ask", "om"]) expect(crestAnswerOf({ breath })).toBeNull();
    expect(crestAnswerOf(undefined)).toBeNull();
  });

  it("JOINT: a ready head through the pass lands one crest msg, the land plan reads it, and the hand's landed answer lands the head", async () => {
    const { held, wiki } = mapWiki();
    const crests = crestDoors(wiki);
    const verdicts: string[] = [];
    const gates = new GitNalu({ forge: "node", repo: "r", branch: "develop", doors: { offer: (v) => crests.offer(v), raise: async () => {}, verdict: (v) => { verdicts.push(v.kind); } }, yieldPort: () => new Promise((r) => setTimeout(r, 0)) });
    held.set(benchOf("bench/ahi/ahi.crosses.east"), { title: benchOf("bench/ahi/ahi.crosses.east"), ...green, head: "abc1234def" });
    talosPass(wiki);
    talosFeed(wiki, () => gates);
    await settle(() => wiki.titles(CREST).length > 0);
    const titles = wiki.titles(CREST);
    expect(titles).toHaveLength(1);
    const msg = held.get(titles[0]!)!;
    // the forge's open-ask read (Vulcan's pass, the land plan's door) reads the very record the pass wrote
    expect(openAskOf(msg)).toEqual({ title: titles[0], asked: msg["asked"], kind: "land", ask: { heads: [{ branch: "bench/ahi/ahi.crosses.east", sha: "abc1234def" }], target: "develop", forge: "node", repo: "r" } });
    // a pass hearing nothing new writes no second crest
    talosPass(wiki); talosFeed(wiki, () => gates);
    expect(wiki.titles(CREST)).toHaveLength(1);
    // the hand answers on the record; the pass hears it move
    held.set(titles[0]!, { ...msg, breath: "landed", landed: "f00dcafe" });
    crests.hear(titles);
    await gates.waves();
    expect(verdicts).toContain("landed");
    expect(gates.stats().landed).toBe(1);
    gates.dispose();
  });

  it("JOINT: a held answer on the crest resolves the flight held, frees the shore for the next head, and re-asks nothing for the same proof", async () => {
    const { held, wiki } = mapWiki();
    const crests = crestDoors(wiki);
    const verdicts: Array<{ kind: string; note: string }> = [];
    const gates = new GitNalu({ forge: "node", repo: "r", branch: "develop", doors: { offer: (v) => crests.offer(v), raise: async () => {}, verdict: (v) => { verdicts.push({ kind: v.kind, note: v.note }); } }, yieldPort: () => new Promise((r) => setTimeout(r, 0)) });
    held.set(benchOf("bench/ahi/ahi.crosses.east"), { title: benchOf("bench/ahi/ahi.crosses.east"), ...green, head: "abc1234def" });
    talosPass(wiki); talosFeed(wiki, () => gates);
    await settle(() => wiki.titles(CREST).length > 0);
    const [crest] = wiki.titles(CREST);
    held.set(crest!, { ...held.get(crest!)!, breath: "held", gate: "tools/*.test.mjs", seat: HOST_SEAT, why: "the change touches tools/" });
    crests.hear([crest!]);
    await gates.waves();
    expect(verdicts).toEqual([{ kind: "held", note: "the change touches tools/" }]);
    expect(gates.stats()).toMatchObject({ live: 0, seated: 1, landed: 0 });
    // the same proof heard again asks the forge nothing new
    talosPass(wiki); talosFeed(wiki, () => gates);
    await gates.waves();
    expect(wiki.titles(CREST)).toHaveLength(1);
    gates.dispose();
  });

  it("a red crest naming no culprit bisects through the same road: each half lands its own msg", async () => {
    const { held, wiki } = mapWiki();
    const crests = crestDoors(wiki);
    const gates = new GitNalu({ forge: "node", repo: "r", branch: "develop", doors: { offer: (v) => crests.offer(v), raise: async () => {}, verdict: () => {} }, yieldPort: () => new Promise((r) => setTimeout(r, 0)) });
    gates.ingest([{ title: "e1", owner: "ahi", about: "bench/ahi/a.b.c@abc1234" }, { title: "e2", owner: "kai", about: "bench/kai/d.e.f@def5678" }]);
    await settle(() => wiki.titles(CREST).length > 0);
    const [whole] = wiki.titles(CREST);
    expect(held.get(whole!)!["caused-by"]).toBe("bench/ahi/a.b.c@abc1234 bench/kai/d.e.f@def5678");
    held.set(whole!, { ...held.get(whole!)!, breath: "refused", why: "the witness fleet reads red" });
    crests.hear([whole!]);
    await settle(() => wiki.titles(CREST).length > 1);
    const halves = wiki.titles(CREST).filter((t) => t !== whole).map((t) => held.get(t)!["caused-by"]);
    expect(halves).toEqual(["bench/ahi/a.b.c@abc1234"]);
    gates.dispose();
  });

  it("RED the talos pass never opens a land crest that names no head: a refused wave over a known trunk splits, and no headless crest lands", async () => {
    const { held, wiki } = mapWiki();
    const crests = crestDoors(wiki);
    const gates = new GitNalu({ forge: "node", repo: "r", branch: "develop", doors: { offer: (v) => crests.offer(v), raise: async () => {}, verdict: () => {}, trunkHead: () => "abc0000" }, yieldPort: () => new Promise((r) => setTimeout(r, 0)) });
    gates.ingest([{ title: "e1", owner: "ahi", about: "bench/ahi/a.b.c@abc1234" }, { title: "e2", owner: "kai", about: "bench/kai/d.e.f@def5678" }]);
    await settle(() => wiki.titles(CREST).length > 0);
    const [whole] = wiki.titles(CREST);
    held.set(whole!, { ...held.get(whole!)!, breath: "refused", base: "abc0000", why: "the build refused" });
    crests.hear([whole!]);
    await settle(() => wiki.titles(CREST).length > 1);
    const opened = wiki.titles(CREST).map((t) => held.get(t)!);
    expect(opened.filter((f) => !f["caused-by"]).map((f) => f["title"])).toEqual([]);
    expect(opened.map((f) => f["caused-by"]).sort()).toEqual(["bench/ahi/a.b.c@abc1234", "bench/ahi/a.b.c@abc1234 bench/kai/d.e.f@def5678"]);
    await expect(crests.offer({ forge: "node", repo: "r", branch: "develop", heads: [], at: "abc0000" })).rejects.toThrow(/no head/);
    gates.dispose();
  });

  it("a crest already answered answers again from its record: a restart re-offering the same heads re-reads, never re-asks", async () => {
    const { held, wiki } = mapWiki();
    const votum = { forge: "node", repo: "r", branch: "develop", heads: [head("bench/ahi/a.b.c", "abc1234")] };
    const msg = crestMsgOf(votum);
    held.set(msg["title"]!, { ...msg, breath: "landed", landed: "f00d" });
    await expect(crestDoors(wiki).offer(votum)).resolves.toEqual({ green: true, sha: "f00d" });
    expect(held.get(msg["title"]!)!["breath"]).toBe("landed");
  });

  it("RED a crest record that leaves before any answer frees its flight: its still-ready heads gather again, whole, with the heads that queued behind it", async () => {
    const { held, wiki } = mapWiki();
    const crests = crestDoors(wiki);
    const verdicts: string[] = [];
    const gates = new GitNalu({ forge: "node", repo: "r", branch: "develop", doors: { offer: (v) => crests.offer(v), raise: async () => {}, verdict: (v) => { verdicts.push(v.kind); } }, yieldPort: () => new Promise((r) => setTimeout(r, 0)) });
    gates.ingest([{ title: "e1", owner: "ahi", about: "bench/ahi/a.b.c@abc1234" }, { title: "e2", owner: "kai", about: "bench/kai/d.e.f@def5678" }]);
    await settle(() => wiki.titles(CREST).length > 0);
    const [first] = wiki.titles(CREST);
    // a head readied while the first crest flies queues behind it
    gates.ingest([{ title: "e3", owner: "iris", about: "bench/iris/g.h.i@0123abcd" }]);
    // the familiar deletes the crest unanswered (`lares delete`); the record's move reaches the hearing
    held.delete(first!);
    crests.hear([first!]);
    await settle(() => wiki.titles(CREST).length > 0);
    const gathered = wiki.titles(CREST);
    expect(gathered).toHaveLength(1);
    expect(held.get(gathered[0]!)!["caused-by"]!.split(" ").sort()).toEqual(["bench/ahi/a.b.c@abc1234", "bench/iris/g.h.i@0123abcd", "bench/kai/d.e.f@def5678"]);
    // the gone crest spoke no verdict: no head reads red, bounced or landed by it
    expect(verdicts).toEqual([]);
    expect(gates.stats()).toMatchObject({ live: 3, held: 0, bounced: 0, landed: 0 });
    gates.dispose();
  });

  it("a hand fault frees both heads and reoffers the same crest without a push", async () => {
    const { held, wiki } = mapWiki();
    const crests = crestDoors(wiki);
    const verdicts: string[] = [];
    const gates = new GitNalu({ forge: "node", repo: "r", branch: "develop", doors: { offer: (v) => crests.offer(v), raise: async () => {}, verdict: (v) => { verdicts.push(v.kind); } }, yieldPort: () => new Promise((r) => setTimeout(r, 0)) });
    gates.ingest([{ title: "e1", owner: "ahi", about: "bench/ahi/a.b.c@abc1234" }, { title: "e2", owner: "kai", about: "bench/kai/d.e.f@def5678" }]);
    await settle(() => wiki.titles(CREST).length > 0);
    const [title] = wiki.titles(CREST);
    const firstAsk = held.get(title!)!["asked"];
    held.set(title!, { ...held.get(title!)!, breath: "fault", why: "git exit 128" });
    crests.hear([title!]);
    await settle(() => held.get(title!)?.["breath"] === "ask");
    expect(held.get(title!)!["breath"]).toBe("ask");
    expect(held.get(title!)!["asked"]).not.toBe(firstAsk);
    expect(held.get(title!)!["caused-by"]).toBe("bench/ahi/a.b.c@abc1234 bench/kai/d.e.f@def5678");
    expect(verdicts).toEqual([]);
    expect(gates.stats()).toMatchObject({ live: 2, held: 0, bounced: 0, landed: 0 });
    gates.dispose();
  });

  it("RED a head withdrawn while its crest leaves stays out: only the heads still ready gather again", async () => {
    const { held, wiki } = mapWiki();
    const crests = crestDoors(wiki);
    const gates = new GitNalu({ forge: "node", repo: "r", branch: "develop", doors: { offer: (v) => crests.offer(v), raise: async () => {}, verdict: () => {} }, yieldPort: () => new Promise((r) => setTimeout(r, 0)) });
    gates.ingest([{ title: "e1", owner: "ahi", about: "bench/ahi/a.b.c@abc1234" }, { title: "e2", owner: "kai", about: "bench/kai/d.e.f@def5678" }]);
    await settle(() => wiki.titles(CREST).length > 0);
    const [first] = wiki.titles(CREST);
    gates.withdraw("bench/kai/d.e.f");
    held.delete(first!);
    crests.hear([first!]);
    await settle(() => wiki.titles(CREST).length > 0);
    expect(wiki.titles(CREST).map((t) => held.get(t)!["caused-by"])).toEqual(["bench/ahi/a.b.c@abc1234"]);
    expect(gates.stats()).toMatchObject({ live: 1 });
    gates.dispose();
  });

  it("RED hearRunsWhileNamed wires the road: a run fact put in the forge wiki lands a crest msg there, and the answer moving resolves it", async () => {
    // the forge wiki answers the house repo's entry (the plugin ships it as a shadow), so the gates read its trunk
    const entry = forgeRepoTitle({ forge: NODE_FORGE, repo: HOUSE_REPO });
    const held = new Map<string, Record<string, string>>([[KILO_POINTER, { title: KILO_POINTER, passes: "placement talos" }], [entry, { title: entry, trunk: "develop" }], [trunkFact, { title: trunkFact, head: "f00d" }]]);
    const hears = new Set<(changes: Record<string, unknown>) => void>();
    const wiki: RunWiki = {
      getTiddler: (t) => (held.has(t) ? { fields: held.get(t)! } : undefined),
      addTiddler: (f) => { const t = String(f["title"]); held.set(t, { ...(f as Record<string, string>) }); for (const fn of [...hears]) fn({ [t]: { modified: true } }); },
      deleteTiddler: (t) => { held.delete(t); },
      filterTiddlers: (filter) => [...held.keys()].filter((t) => t.startsWith(filter.slice("[prefix[".length, filter.indexOf("]")))).sort(),
      addEventListener: (_type, fn) => { hears.add(fn); },
      removeEventListener: (_type, fn) => { hears.delete(fn); },
    };
    const leave = hearRunsWhileNamed(wiki);
    wiki.addTiddler({ title: benchOf("bench/ahi/ahi.crosses.east"), ...green, head: "abc1234def" });
    const view = talosWikiOf(wiki as unknown as TalosTw5Wiki);
    await settle(() => view.titles(CREST).length > 0);
    const [title] = view.titles(CREST);
    expect(held.get(title!)).toMatchObject({ subscribable: "land", "caused-by": "bench/ahi/ahi.crosses.east@abc1234def", "msg-to": LAND_HAND });
    wiki.addTiddler({ ...held.get(title!)!, breath: "landed", landed: "f00d" });
    await settle(() => held.has(RAISE_ACT));
    expect(view.titles(CREST), "the landing asks the hand for nothing more").toEqual([title]);
    leave();
  });
  it("RED after a restart no trunk fact rests, and the forge's own walk wakes the gates: the head it readied crests once the walk rests", async () => {
    // the forge wiki answers the house repo's entry (the plugin ships it as a shadow), so the gates read its trunk
    const entry = forgeRepoTitle({ forge: NODE_FORGE, repo: HOUSE_REPO });
    const held = new Map<string, Record<string, string>>([[KILO_POINTER, { title: KILO_POINTER, passes: "placement talos" }], [entry, { title: entry, trunk: "develop" }]]);
    const hears = new Set<(changes: Record<string, unknown>) => void>();
    const wiki: RunWiki = {
      getTiddler: (t) => (held.has(t) ? { fields: held.get(t)! } : undefined),
      addTiddler: (f) => { const t = String(f["title"]); held.set(t, { ...(f as Record<string, string>) }); for (const fn of [...hears]) fn({ [t]: { modified: true } }); },
      deleteTiddler: (t) => { held.delete(t); },
      filterTiddlers: (filter) => [...held.keys()].filter((t) => t.startsWith(filter.slice("[prefix[".length, filter.indexOf("]")))).sort(),
      addEventListener: (_type, fn) => { hears.add(fn); },
      removeEventListener: (_type, fn) => { hears.delete(fn); },
    };
    const leave = hearRunsWhileNamed(wiki), view = talosWikiOf(wiki as unknown as TalosTw5Wiki), walk = readyingTitleOf({ forge: NODE_FORGE, repo: HOUSE_REPO });
    wiki.addTiddler({ title: walk, state: READYING_WALKS });
    wiki.addTiddler({ title: benchOf("bench/ahi/ahi.crosses.east"), ...green, head: "abc1234def" });
    await settle(() => false);
    expect(view.titles(CREST), "the burst rides whole: nothing crests while the walk goes on").toEqual([]);
    wiki.addTiddler({ title: walk, state: READYING_RESTS });
    await settle(() => view.titles(CREST).length > 0);
    expect(held.get(view.titles(CREST)[0]!)).toMatchObject({ "caused-by": "bench/ahi/ahi.crosses.east@abc1234def", "msg-to": LAND_HAND });
    expect(held.has(trunkFact), "CONTROL: nobody laid a trunk fact").toBe(false);
    leave();
  });
  it("RED JOINT: ready facts whose crest the familiar deleted unanswered gather into one crest again, with the facts readied after it", async () => {
    const entry = forgeRepoTitle({ forge: NODE_FORGE, repo: HOUSE_REPO });
    const held = new Map<string, Record<string, string>>([[KILO_POINTER, { title: KILO_POINTER, passes: "placement talos" }], [entry, { title: entry, trunk: "develop" }], [trunkFact, { title: trunkFact, head: "f00d" }]]);
    const hears = new Set<(changes: Record<string, unknown>) => void>();
    const tell = (t: string, change: Record<string, unknown>): void => { for (const fn of [...hears]) fn({ [t]: change }); };
    const wiki: RunWiki = {
      getTiddler: (t) => (held.has(t) ? { fields: held.get(t)! } : undefined),
      addTiddler: (f) => { const t = String(f["title"]); held.set(t, { ...(f as Record<string, string>) }); tell(t, { modified: true }); },
      deleteTiddler: (t) => { held.delete(t); tell(t, { deleted: true }); },
      filterTiddlers: (filter) => [...held.keys()].filter((t) => t.startsWith(filter.slice("[prefix[".length, filter.indexOf("]")))).sort(),
      addEventListener: (_type, fn) => { hears.add(fn); },
      removeEventListener: (_type, fn) => { hears.delete(fn); },
    };
    const leave = hearRunsWhileNamed(wiki);
    const view = talosWikiOf(wiki as unknown as TalosTw5Wiki);
    const ready = (key: string, rev: string) => wiki.addTiddler({ title: benchOf(`bench/${key}`), ...green, head: rev, branch: `bench/${key}` });
    ready("ahi/offline.road.burns", "7ecd607053aa");
    await settle(() => view.titles(CREST).length > 0);
    const [gone] = view.titles(CREST);
    ready("iris/the-offering.folds-at-kairos", "58d53e36f6bb");
    wiki.deleteTiddler(gone!);
    await settle(() => view.titles(CREST).length > 0);
    const crests = view.titles(CREST);
    expect(crests).toHaveLength(1);
    expect(held.get(crests[0]!)!["caused-by"]!.split(" ").sort()).toEqual(["bench/ahi/offline.road.burns@7ecd607053aa", "bench/iris/the-offering.folds-at-kairos@58d53e36f6bb"]);
    leave();
  });
});

describe("a heard yes never outlives its evidence", () => {
  const side = () => {
    const held = new Map<string, Record<string, string>>();
    const hears = new Set<(changes: Record<string, unknown>) => void>();
    const tell = (t: string): void => { for (const fn of [...hears]) fn({ [t]: { modified: true } }); };
    const wiki: RunWiki = {
      getTiddler: (t) => (held.has(t) ? { fields: held.get(t)! } : undefined),
      addTiddler: (f) => { held.set(String(f["title"]), f as Record<string, string>); tell(String(f["title"])); },
      deleteTiddler: (t) => { held.delete(t); tell(t); },
      filterTiddlers: (filter) => [...held.keys()].filter((t) => t.startsWith(filter.slice("[prefix[".length, filter.indexOf("]")))),
      addEventListener: (_type, fn) => { hears.add(fn); },
      removeEventListener: (_type, fn) => { hears.delete(fn); },
    };
    return { held, wiki };
  };

  it("RED reads at mount the run facts the forge wiki itself holds: the fact rests there, no herm relays it", () => {
    const forge = side();
    forge.held.set(benchOf("bench/ahi/ahi.crosses.east"), { title: benchOf("bench/ahi/ahi.crosses.east"), ...green });
    forge.held.set(benchOf("bench/kai/gone.before"), { title: benchOf("bench/kai/gone.before"), ...green, branch: "bench/kai/gone.before" });
    forge.held.delete(benchOf("bench/kai/gone.before"));
    forge.held.set(heardOf("bench/kai/gone.before"), { title: heardOf("bench/kai/gone.before"), ready: "yes", why: "", rev: "r1", tree: "t1" });
    hearRuns(forge.wiki, (at) => talosGates(at));
    expect(forge.held.get(heardOf("bench/ahi/ahi.crosses.east"))).toMatchObject({ ready: "yes", rev: "r1", tree: "t1" });
    expect(forge.held.get(heardOf("bench/kai/gone.before")), "a heard yes whose fact left reads no").toMatchObject({ ready: "no", why: "no run" });
  });

  it("the gates target the trunk the forge wiki's entry names for their seat, read live; no entry refuses", () => {
    const forge = side();
    const title = forgeRepoTitle({ forge: NODE_FORGE, repo: HOUSE_REPO });
    const gates = talosGates(SEAT, undefined, talosWikiOf(forge.wiki as unknown as TalosTw5Wiki));
    expect(() => gates.branch).toThrow(TrunkUnnamed);
    forge.held.set(title, { title, trunk: "develop" });
    expect(gates.branch).toBe("develop");
    forge.held.set(title, { title, trunk: "main" });
    expect(gates.branch).toBe("main");
    expect(() => talosGates(SEAT).branch).toThrow(TrunkUnnamed);
    gates.dispose();
  });

  it("queues a ready head with the gates once, withdraws it on a no, and queues it again on the same rev", () => {
    const doors = { offer: () => Promise.reject(new Error("unasked")), raise: () => Promise.reject(new Error("unasked")), verdict: () => {} };
    const gates = new GitNalu({ forge: "node", repo: "r", branch: "develop", doors, yieldPort: async () => {} });
    const forge = side();
    hearRuns(forge.wiki, () => gates);
    const run = (fields: Record<string, string>) => forge.wiki.addTiddler({ title: benchOf("bench/ahi/ahi.crosses.east"), ...fields });
    run(green);
    run({ ...green, tests: "0:c.test.ts" });
    expect(gates.stats()).toMatchObject({ queued: 1, live: 1 });
    run({ ...green, build: "1" });
    expect(gates.stats()).toMatchObject({ queued: 0, live: 0 });
    run(green);
    expect(gates.stats()).toMatchObject({ queued: 1, live: 1 });
  });

  it("RED a bench record set to kapae in place withdraws its head, and a new head overwriting it at ready queues again", () => {
    const doors = { offer: () => Promise.reject(new Error("unasked")), raise: () => Promise.reject(new Error("unasked")), verdict: () => {} };
    const gates = new GitNalu({ forge: "node", repo: "r", branch: "develop", doors, yieldPort: async () => {} });
    const forge = side();
    hearRuns(forge.wiki, () => gates);
    const title = benchOf("bench/ahi/ahi.crosses.east");
    forge.wiki.addTiddler({ title, ...green });
    expect(gates.stats()).toMatchObject({ queued: 1 });
    forge.wiki.addTiddler({ title, ...green, state: "kapae", why: "landed under another commit", by: "talos/the-branch.sets-aside" });
    expect(gates.stats()).toMatchObject({ queued: 0 });
    forge.wiki.addTiddler({ title, ...green, head: "r2", why: "", by: "" });
    expect(gates.stats()).toMatchObject({ queued: 1 });
  });

  it("RED THE BURST RIDES WHOLE: two heads the forge readies in one walk crest together, though each fact lands its own put", async () => {
    const forge = side();
    const view = talosWikiOf(forge.wiki as unknown as TalosTw5Wiki);
    const crests = crestDoors(view);
    const turn = () => new Promise<void>((resolve) => setImmediate(resolve));
    const gates = new GitNalu({ forge: SEAT.forge, repo: SEAT.repo, branch: "develop", doors: { ...gateDoors(view), offer: (v) => crests.offer(v) }, yieldPort: turn });
    hearRuns(forge.wiki, () => gates, crests);
    const walk = readyingTitleOf(SEAT);
    forge.wiki.addTiddler({ title: walk, state: READYING_WALKS });
    forge.wiki.addTiddler({ title: benchOf("bench/ahi/ahi.crosses.east"), ...green });
    for (let i = 0; i < 5; i++) await turn(); // the walk's next put lands turns later, as a `lares put` does
    forge.wiki.addTiddler({ title: benchOf("bench/kai/kai.crosses.west"), ...green, head: "r2", tree: "t2", staged: "t2", branch: "bench/kai/kai.crosses.west" });
    forge.wiki.addTiddler({ title: walk, state: READYING_RESTS });
    for (let i = 0; i < 5; i++) await turn();
    const asked = view.titles(CREST).map((t) => forge.held.get(t)!["caused-by"]);
    expect(asked).toEqual(["bench/ahi/ahi.crosses.east@r1 bench/kai/kai.crosses.west@r2"]);
    gates.dispose();
  });

  it("RED a run fact leaving the forge wiki withdraws its head", () => {
    const doors = { offer: () => Promise.reject(new Error("unasked")), raise: () => Promise.reject(new Error("unasked")), verdict: () => {} };
    const gates = new GitNalu({ forge: "node", repo: "r", branch: "develop", doors, yieldPort: async () => {} });
    const forge = side();
    hearRuns(forge.wiki, () => gates);
    forge.wiki.addTiddler({ title: benchOf("bench/ahi/ahi.crosses.east"), ...green });
    expect(gates.stats()).toMatchObject({ queued: 1 });
    forge.wiki.deleteTiddler(benchOf("bench/ahi/ahi.crosses.east"));
    expect(gates.stats()).toMatchObject({ queued: 0 });
  });
});

// THE BRANCH SETS ASIDE (talos.branch.sets-aside): a bench record at `state=kapae` names the head the house set down (`head`), why
// (`why`) and who (`by`). The pass gathers no head it names, a crest at `ask` carrying that head refuses, and the gates' offer
// forms no crest over it; a different head overwrites the record at `ready`.
describe("RED kapae: a head the house set aside never crests", () => {
  const key = "ahi/ahi.crosses.east";
  const R = { forge: "node", repo: "r" };
  const asideOn = (at: { forge: string; repo: string }) => ({ ...green, title: benchOf(`bench/${key}`, at), seat: seatWordOf(at), ...at, state: "kapae", why: "a measurement retired the patch", by: "lar:///ha.ka.ba/memory/rulings/patch-retired" });
  const aside = asideOn(SEAT);
  const mapWiki = () => {
    const held = new Map<string, Record<string, string>>();
    const wiki: TalosWiki = { get: (t) => held.get(t), put: (f) => { held.set(f["title"]!, { ...f }); }, remove: (t) => { held.delete(t); }, titles: (p) => [...held.keys()].filter((t) => t.startsWith(p)).sort() };
    return { held, wiki };
  };
  const head = (branch: string, sha: string) => ({ branch, sha, owner: branch.split("/")[1]!, entry: `e-${branch}`, entries: [`e-${branch}`] });
  const settle = async (until: () => boolean): Promise<void> => {
    for (let i = 0; i < 200 && !until(); i++) await new Promise((r) => setTimeout(r, 2));
  };

  it("reads the record that names this head, and none for another head, another branch or a branch off bench/", () => {
    const { held, wiki } = mapWiki();
    held.set(aside.title, aside);
    expect(setAsideOf(wiki, SEAT, "bench/ahi/ahi.crosses.east", "r1")).toMatchObject({ head: "r1", by: aside.by });
    expect(setAsideOf(wiki, SEAT, "bench/ahi/ahi.crosses.east", "r2")).toBeUndefined();
    expect(setAsideOf(wiki, SEAT, "bench/kai/ahi.crosses.east", "r1")).toBeUndefined();
    expect(setAsideOf(wiki, SEAT, "develop", "r1")).toBeUndefined();
    held.set(aside.title, { ...aside, state: "ready" });
    expect(setAsideOf(wiki, SEAT, "bench/ahi/ahi.crosses.east", "r1"), "a ready record sets nothing aside").toBeUndefined();
  });

  it("the pass gathers no head a kapae record names, and a pushed head that overwrites it reads ready", () => {
    const { held, wiki } = mapWiki();
    held.set(aside.title, aside);
    talosPass(wiki);
    expect(held.get(heardOf(`bench/${key}`))).toMatchObject({ ready: "no", why: `set aside by ${aside.by}: ${aside.why}`, rev: "r1" });
    held.set(benchOf(`bench/${key}`), { title: benchOf(`bench/${key}`), ...green, head: "r2", why: "", by: "" });
    talosPass(wiki);
    expect(held.get(heardOf(`bench/${key}`))).toMatchObject({ ready: "yes", why: "", rev: "r2" });
  });

  it("a crest at ask carrying a set-aside head refuses naming it, no culprit named so the gates bisect the rest; an answered crest stays", () => {
    const { held, wiki } = mapWiki();
    const both = crestMsgOf({ forge: "node", repo: "r", branch: "develop", heads: [head("bench/kai/d.e.f", "def5678"), head("bench/ahi/ahi.crosses.east", "r1")] });
    const clean = crestMsgOf({ forge: "node", repo: "r", branch: "develop", heads: [head("bench/kai/d.e.f", "def5678")] });
    const landed = { ...crestMsgOf({ forge: "node", repo: "r", branch: "develop", heads: [head("bench/ahi/ahi.crosses.east", "r1"), head("bench/lua/g.h.i", "0123abc")] }), breath: "landed", landed: "f00d" } as Record<string, string>;
    for (const m of [both, clean, landed]) held.set(m["title"]!, m);
    talosPass(wiki);
    expect(held.get(both["title"]!)).toMatchObject({ breath: "ask" });
    const asideR = asideOn(R);
    held.set(asideR.title, asideR);
    talosPass(wiki);
    expect(held.get(both["title"]!)).toMatchObject({ breath: "refused", why: `the crest drops bench/ahi/ahi.crosses.east@r1, set aside by ${aside.by}: ${aside.why}` });
    expect(held.get(both["title"]!)!["red"]).toBeUndefined();
    expect(held.get(clean["title"]!)).toMatchObject({ breath: "ask" });
    expect(held.get(landed["title"]!)).toMatchObject({ breath: "landed" });
  });

  it("JOINT: the gates' offer forms no crest over a set-aside head; the rest crest without it and the set-aside head bounces alone", async () => {
    const { held, wiki } = mapWiki();
    const asideR = asideOn(R);
    held.set(asideR.title, asideR);
    const crests = crestDoors(wiki);
    const verdicts: Array<{ kind: string; branch: string | undefined; note: string }> = [];
    const gates = new GitNalu({ forge: "node", repo: "r", branch: "develop", doors: { offer: (v) => crests.offer(v), raise: async () => {}, verdict: (v) => { verdicts.push({ kind: v.kind, branch: v.head?.branch, note: v.note }); } }, yieldPort: () => new Promise((r) => setTimeout(r, 0)) });
    gates.ingest([{ title: "e1", owner: "kai", about: "bench/kai/d.e.f@def5678" }, { title: "e2", owner: "ahi", about: "bench/ahi/ahi.crosses.east@r1" }]);
    await settle(() => wiki.titles(CREST).length > 0);
    expect(wiki.titles(CREST).map((t) => held.get(t)!["caused-by"])).toEqual(["bench/kai/d.e.f@def5678"]);
    const [crest] = wiki.titles(CREST);
    held.set(crest!, { ...held.get(crest!)!, breath: "landed", landed: "f00d" });
    crests.hear([crest!]);
    await gates.waves();
    expect(wiki.titles(CREST)).toHaveLength(1);
    expect(verdicts.find((v) => v.branch === "bench/ahi/ahi.crosses.east")).toMatchObject({ kind: "bounced", note: expect.stringMatching(/set aside by/) });
    gates.dispose();
  });
});

describe.skipIf(wikiSkip)(`RED a run put in the forge wiki reaches Talos there${skipNote}`, () => {
  const downs: Array<() => Promise<unknown> | unknown> = [];
  afterEach(async () => { for (const down of downs.splice(0).reverse()) await down(); });

  function deps(): WikiEngineDeps {
    const repo = openRepo({ backend: new MemoryBackend() }); downs.push(() => repo.shutdown());
    const docs = new Map<string, AutomergeDocStore>();
    const store = async (bag: string): Promise<AutomergeDocStore> => docs.get(bag) ?? docs.set(bag, new AutomergeDocStore(await repo.create<LarDoc>(emptyLarDoc()), bag)).get(bag)!;
    return {
      boot: () => async (seedFor) => bootTestWiki({ seed: await seedFor([]) }),
      recipeOf: async (slug) => ({ tiddler: { title: `lar:///ha.ka.ba/recipes/${slug}` } }) as unknown as LarTiddlerRecord,
      slotStore: async (_slug, _kind, bag) => await store(bag),
      writeSlot: async () => "working",
      reach: async (_key, bag) => (bag === wikiBagUri(HERM_WIKI_SLUG) || bag === wikiBagUri(FORGE_SLUG) ? await store(bag) : null),
    };
  }

  /** The forge wiki's one engine, heard as its island hears it (`hasWaveShore`), with the trunk fact a hand laid. */
  const hearForge = async (engines: ReturnType<typeof wikiEngines>): Promise<void> => {
    const wiki = (await engines.of(FORGE_SLUG, { write: true }))!.tw5.$tw.wiki as unknown as RunWiki;
    wiki.addTiddler({ title: trunkFact, head: "f00d" });
    downs.push(hearRunsWhileNamed(wiki));
  };

  it("hears the fact the forge wiki holds, and a moved tree reads unready", async () => {
    const d = deps();
    const engines = wikiEngines((slug, need) => composeWikiEngineSource(d, slug, need)); downs.push(() => engines.dropAll());
    const opts = { composite: null as never, tw5: null as never, wikis: engines };
    const ctx = (): VerbContext => ({ daemon: {} as never, invocation: { requestId: `r-${Math.random()}` } as VerbContext["invocation"], cap: async () => ({ ok: true }) });
    const put = (fields: Record<string, string>) => makeTiddlerPutReactor(opts)({ recipe: FORGE_SLUG, title: benchOf("bench/ahi/ahi.crosses.east"), fields }, ctx());
    const heard = () => makeTiddlerGetReactor(opts)({ recipe: FORGE_SLUG, title: heardOf("bench/ahi/ahi.crosses.east"), aperture: "arc" }, ctx());
    const settle = () => new Promise((resolve) => setTimeout(resolve, 300));

    await hearForge(engines);
    await put(green);           // the forge wiki holds the run before its hearing opens
    // the forge wiki's own kilo pointer names the talos pass; no slug wakes the pass
    await makeTiddlerPutReactor(opts)({ recipe: FORGE_SLUG, title: KILO_POINTER, fields: { passes: "placement talos" } }, ctx());
    await heard().catch(() => {});
    await settle();
    expect(await makeTiddlerGetReactor(opts)({ recipe: FORGE_SLUG, title: benchOf("bench/ahi/ahi.crosses.east"), aperture: "arc" }, ctx())).toMatchObject({ tiddler: { fields: green } });
    expect(await heard()).toMatchObject({ tiddler: { fields: { ready: "yes", tree: "t1" } } });

    await put({ ...green, staged: "t2" });
    await settle();
    expect(await heard()).toMatchObject({ tiddler: { fields: { ready: "no", why: "tree moved" } } });
  });

  // THE PLANTED RED: the CI hand's own fields, laid through the put door into a forge wiki running the real pass
  it("a CI run rests on Talos's trail, and only a green trunk turned red sends one word to each stream that landed; a standing red, a run that measured nothing and a branch with no stream send none", async () => {
    const d = deps();
    const engines = wikiEngines((slug, need) => composeWikiEngineSource(d, slug, need)); downs.push(() => engines.dropAll());
    const opts = { composite: null as never, tw5: null as never, wikis: engines };
    const ctx = (): VerbContext => ({ daemon: {} as never, invocation: { requestId: `r-${Math.random()}` } as VerbContext["invocation"], cap: async () => ({ ok: true }) });
    const put = (title: string, fields: Record<string, string>) => makeTiddlerPutReactor(opts)({ recipe: FORGE_SLUG, title, fields }, ctx());
    const get = async (title: string): Promise<Record<string, string> | undefined> => ((await makeTiddlerGetReactor(opts)({ recipe: FORGE_SLUG, title, aperture: "arc" }, ctx()).catch(() => ({}))) as { tiddler?: { fields?: Record<string, string> } | null }).tiddler?.fields;
    const settle = () => new Promise((resolve) => setTimeout(resolve, 300));
    const seat = { ...SEAT, target: "develop", event: "workflow_dispatch", attempt: "1", url: "https://ci/1" };
    const run = (id: string, more: Record<string, string>) => put(`${CI_RUN}${id}-1`, { ...seat, run: id, ...more });
    const cell = (job: string, tests: string[], more = {}) => ({ job, conclusion: "failure", steps: ["Run tests"], tests, ...more });

    await hearForge(engines);
    await put(KILO_POINTER, { passes: "placement talos" });
    const red = (id: string, before: string, landed: string, cells: unknown[]) => run(id, { conclusion: "failure", head: id.repeat(40), before: `${CI_RUN}${before}-1`, landed, jobs: JSON.stringify(cells) });
    const green = (id: string, before: string) => run(id, { conclusion: "success", head: id.repeat(40), before: `${CI_RUN}${before}-1`, landed: "", jobs: "[]" });
    const asked = async (id: string) => Object.fromEntries(await Promise.all(["ahi-one.two.three", "ahi-four.five.six", "kai-one.two.three"].map(async (s) => [s, (await get(`${CI_WORD}${id}-${s}`)) !== undefined])));
    const nobody = { "ahi-one.two.three": false, "ahi-four.five.six": false, "kai-one.two.three": false };

    await run("1", { conclusion: "success", head: "1".repeat(40), jobs: "[]" });
    await settle();

    // green turned red: one word to each stream that landed, none to a branch that names no stream
    const turn = { conclusion: "failure", head: "2".repeat(40), before: `${CI_RUN}1-1`, landed: "bench/ahi/one.two.three@abc bench/kai/one.two.three@def bench/ahi/four.five.six@fed bench/loose@bad",
      jobs: JSON.stringify([cell("Test cell mesh", ["new.test.ts > broke"]), { job: "Test", conclusion: "failure", steps: ["Gate on every cell"] }]) };
    await run("2", turn);
    await settle();
    expect(await asked("2")).toEqual({ "ahi-one.two.three": true, "ahi-four.five.six": true, "kai-one.two.three": true });
    const word = (await get(`${CI_WORD}2-ahi-four.five.six`))!;
    expect(openAskOf({ ...word, title: `${CI_WORD}2-ahi-four.five.six` })).toMatchObject({ kind: "tell", ask: { to: "ahi/four.five.six", cause: `${CI_RUN}2-1` } });
    expect(word["note"]).toContain("newly failing: new.test.ts (broke)");
    expect((await get(`${CI_RUN}2-1`))!["text"], "the words rest on the trail").toContain("newly failing: new.test.ts (broke)");

    // the hand carried the words; the same run laid again finds them told and asks nothing more
    const words = ["ahi-one.two.three", "ahi-four.five.six", "kai-one.two.three"].map((s) => `${CI_WORD}2-${s}`);
    for (const title of words) await put(title, { ...(await get(title))!, breath: "told" });
    await run("2", turn);
    await settle();
    expect(await Promise.all(words.map(async (t) => (await get(t))!["breath"]))).toEqual(["told", "told", "told"]);

    // a red that already stood sends nothing, even where it names something new
    await red("3", "2", "bench/kai/one.two.three@abc", [cell("Test cell mesh", ["new.test.ts > broke", "more.test.ts > broke too"])]);
    await settle();
    expect(await asked("3")).toEqual(nobody);
    expect((await get(`${CI_RUN}3-1`))!["text"]).toContain("newly failing: more.test.ts (broke too); 1 failed before it");

    // green again, then a red that measured nothing: nobody hears, and its benches ride to the run that does measure
    await green("4", "3");
    await red("5", "4", "bench/kai/one.two.three@abc", [{ job: "Test cell mesh", conclusion: "failure", steps: ["Run actions/checkout"] }]);
    await settle();
    expect(await asked("5")).toEqual(nobody);
    await red("6", "5", "bench/ahi/one.two.three@def", [cell("E2E / 1", ["seen.spec.ts > breaks"], { conclusion: "failure" })]);
    await settle();
    expect(await asked("6")).toEqual({ "ahi-one.two.three": true, "ahi-four.five.six": false, "kai-one.two.three": true });

    for (const s of ["ahi-one.two.three", "kai-one.two.three"]) await put(`${CI_WORD}6-${s}`, { ...(await get(`${CI_WORD}6-${s}`))!, breath: "told" });
    await green("7", "6");
    await settle();
    expect([await get(`${CI_RUN}1-1`), await get(`${CI_RUN}2-1`), await get(words[0]!)], "healed runs leave with their words").toEqual([undefined, undefined, undefined]);
    expect((await get(`${CI_RUN}6-1`))!["heard"], "the newest run keeps the one it reads against").toBe("yes");
  });
});

describe("the gates' own doors over the forge wiki: contained, touches, the verdict writes and the raise", () => {
  const mapWiki = () => {
    const held = new Map<string, Record<string, string>>();
    const wiki: TalosWiki = { get: (t) => held.get(t), put: (f) => { held.set(f["title"]!, { ...f }); }, remove: (t) => { held.delete(t); }, titles: (p) => [...held.keys()].filter((t) => t.startsWith(p)).sort() };
    return { held, wiki };
  };
  const settle = async (until: () => boolean): Promise<void> => {
    for (let i = 0; i < 200 && !until(); i++) await new Promise((r) => setTimeout(r, 2));
  };
  const tick = () => new Promise<void>((r) => setTimeout(r, 0));
  const STREAM = "lar:///ha.ka.ba/shrine/spirit/ahi/a.b.c";

  it("CONTAINED reads a head a landed crest carried, never a refused one; TOUCHES reads the heard record's paths at its rev", () => {
    const { held, wiki } = mapWiki();
    held.set(`${CREST}1`, { title: `${CREST}1`, breath: "landed", landed: "f00dcafe00", "caused-by": "bench/ahi/a.b.c@abc1234 bench/kai/d.e.f@def5678" });
    held.set(`${CREST}2`, { title: `${CREST}2`, breath: "refused", "caused-by": "bench/ahi/a.b.c@0badbad" });
    expect(containedIn(wiki, "def5678")).toBe("f00dcafe00");
    expect(containedIn(wiki, "0badbad")).toBeUndefined();
    expect(containedIn(wiki, "abc")).toBeUndefined();
    held.set(heardOf("bench/ahi/a.b.c"), { title: heardOf("bench/ahi/a.b.c"), branch: "bench/ahi/a.b.c", rev: "abc1234", touches: "tools/a.mjs README" });
    held.set(heardOf("bench/kai/d.e.f"), { title: heardOf("bench/kai/d.e.f"), branch: "bench/kai/d.e.f", rev: "def5678", touches: "" });
    expect(touchesOf(wiki, "abc1234", "bench/ahi/a.b.c")).toEqual(["tools/a.mjs", "README"]);
    expect(touchesOf(wiki, "abc9999", "bench/ahi/a.b.c"), "another rev names no paths").toBeUndefined();
    expect(touchesOf(wiki, "def5678", "bench/kai/d.e.f"), "a run naming no path reads unread, so the head rides disjoint").toBeUndefined();
  });

  it("the heard record carries the run fact's touches", () => {
    const { held, wiki } = mapWiki();
    held.set(benchOf("bench/ahi/ahi.crosses.east"), { title: benchOf("bench/ahi/ahi.crosses.east"), ...green, touches: "packages/x/a.ts" });
    talosPass(wiki);
    expect(held.get(heardOf("bench/ahi/ahi.crosses.east"))!["touches"]).toBe("packages/x/a.ts");
  });

  it("the verdict door writes a contained landing and a bounce into the arm's own stream, and nothing for verdicts the hand speaks", () => {
    const { held, wiki } = mapWiki();
    held.set(STREAM, { title: STREAM, text: "orders", breath: "om" });
    const head = { branch: "bench/ahi/a.b.c", sha: "abc1234", owner: "ahi", entry: "e", entries: ["e"] };
    expect(writeVerdict(wiki, { kind: "landed", repo: "r", branch: "develop", head, note: "landed on develop@f00d" }, "06:30"), "the land hand already spoke this one").toBe(false);
    expect(writeVerdict(wiki, { kind: "landed", repo: "r", branch: "develop", head, note: "already in develop@f00d: nothing to merge", contained: true }, "06:30")).toBe(true);
    expect(writeVerdict(wiki, { kind: "bounced", repo: "r", branch: "develop", head, note: "red past its retries: bounced to its owner" }, "06:31")).toBe(true);
    expect(writeVerdict(wiki, { kind: "bounced", repo: "r", branch: "develop", head: { ...head, branch: "bench/kai/no.stream" }, note: "n" }, "06:32"), "no stream rests here").toBe(false);
    expect(held.get(STREAM)!["text"]).toBe("orders\n[06:30] Talos: landed bench/ahi/a.b.c@abc1234: contained, already in develop@f00d: nothing to merge.\n\n[06:31] Talos: bounced bench/ahi/a.b.c@abc1234: red past its retries: bounced to its owner. Cure it on your bench, push, and ask again.\n");
    expect(held.get(STREAM)!["breath"], "the stream's other fields stand").toBe("om");
  });

  it("JOINT: a head a landed crest already carried answers landed through the contained door, writes its line, and lands no new crest", async () => {
    const { held, wiki } = mapWiki();
    held.set(STREAM, { title: STREAM, text: "orders" });
    held.set(`${CREST}old`, { title: `${CREST}old`, breath: "landed", landed: "f00dcafe00", "caused-by": "bench/ahi/a.b.c@abc1234def" });
    const crests = crestDoors(wiki);
    const verdicts: string[] = [];
    const doors = gateDoors(wiki, () => new Date("2026-12-16T06:30:00Z"));
    const gates = new GitNalu({ forge: "node", repo: "r", branch: "develop", doors: { ...doors, offer: (v) => crests.offer(v), verdict: (v) => { verdicts.push(v.kind); doors.verdict(v); } }, yieldPort: tick });
    gates.ingest([{ title: "e1", owner: "ahi", about: "bench/ahi/a.b.c@abc1234def" }]);
    await gates.waves();
    expect(verdicts).toEqual(["landed"]);
    expect(wiki.titles(CREST), "no crest asks the hand again").toEqual([`${CREST}old`]);
    expect(held.get(STREAM)!["text"]).toMatch(/\[06:30\] Talos: landed bench\/ahi\/a\.b\.c@abc1234def: contained, already in develop@f00dcafe00/);
    gates.dispose();
  });

  it("JOINT: heads whose heard records share a path crest in sequence through the touches door; disjoint heads ride one crest", async () => {
    const { held, wiki } = mapWiki();
    const crests = crestDoors(wiki);
    const doors = gateDoors(wiki);
    const gates = new GitNalu({ forge: "node", repo: "r", branch: "develop", doors: { ...doors, offer: (v) => crests.offer(v) }, yieldPort: tick });
    held.set(heardOf("bench/ahi/a.b.c"), { title: heardOf("bench/ahi/a.b.c"), branch: "bench/ahi/a.b.c", rev: "abc1234", touches: "tools/shared.mjs" });
    held.set(heardOf("bench/kai/d.e.f"), { title: heardOf("bench/kai/d.e.f"), branch: "bench/kai/d.e.f", rev: "def5678", touches: "tools/shared.mjs packages/x/b.ts" });
    held.set(heardOf("bench/lei/g.h.i"), { title: heardOf("bench/lei/g.h.i"), branch: "bench/lei/g.h.i", rev: "0123abc", touches: "README" });
    gates.ingest([{ title: "e1", owner: "ahi", about: "bench/ahi/a.b.c@abc1234" }, { title: "e2", owner: "kai", about: "bench/kai/d.e.f@def5678" }, { title: "e3", owner: "lei", about: "bench/lei/g.h.i@0123abc" }]);
    await settle(() => wiki.titles(CREST).length > 0);
    const first = wiki.titles(CREST);
    expect(first.map((t) => held.get(t)!["caused-by"])).toEqual(["bench/ahi/a.b.c@abc1234 bench/lei/g.h.i@0123abc"]);
    held.set(first[0]!, { ...held.get(first[0]!)!, breath: "landed", landed: "f00d" });
    crests.hear(first);
    await settle(() => wiki.titles(CREST).length > 1);
    expect(wiki.titles(CREST).filter((t) => t !== first[0]).map((t) => held.get(t)!["caused-by"]), "the head sharing a file crests on top of the first").toEqual(["bench/kai/d.e.f@def5678"]);
    gates.dispose();
  });

  it("the raise lands the familiar's hand act and awaits the hand", async () => {
    const { held, wiki } = mapWiki();
    // the raise: a hand act lands, and the gates read it as awaiting the hand, never a failure
    const verdicts: Array<{ kind: string }> = [];
    const doors = gateDoors(wiki);
    const gates = new GitNalu({ forge: "node", repo: "r", branch: "develop", doors: { ...doors, offer: async () => ({ green: true, sha: "f00dcafe00" }), verdict: (v) => { verdicts.push({ kind: v.kind }); } }, yieldPort: tick });
    gates.ingest([{ title: "e1", owner: "ahi", about: "bench/ahi/a.b.c@abc1234" }]);
    await gates.idle();
    expect(verdicts.map((v) => v.kind)).toEqual(["landed", "raise-awaits-hand"]);
    expect(held.get(RAISE_ACT)).toMatchObject({ kind: "hand-act", relation: "raise", asker: "talos-sprite", state: "asked", repo: "r" });
    gates.dispose();
  });

  it("RED each seat's gates land on that seat's trunk, and only the seat the house builds from owes the house a raise", async () => {
    const TW5 = { forge: NODE_FORGE, repo: "amorphous-dreams-TiddlyWiki5" };
    const { held, wiki } = mapWiki();
    for (const [at, trunk] of [[SEAT, "develop"], [TW5, "lares"]] as const) held.set(forgeRepoTitle(at), { title: forgeRepoTitle(at), trunk });
    held.set(HOUSE_FACT, { title: HOUSE_FACT, revision: "9f8e7d6c5b", ...SEAT });
    const run = async (at: { forge: string; repo: string }) => {
      const offered: Array<{ forge: string; repo: string; branch: string }> = [];
      const gates = talosGates(at, { offer: async (v) => { offered.push({ forge: v.forge, repo: v.repo, branch: v.branch }); return { green: true, sha: "f00dcafe00" }; } }, wiki);
      gates.ingest([{ title: "e1", owner: "ahi", about: "bench/ahi/a.b.c@abc1234" }]);
      await gates.idle();
      gates.dispose();
      return offered;
    };
    held.delete(RAISE_ACT);
    expect(await run(TW5)).toEqual([{ ...TW5, branch: "lares" }]);
    expect(held.get(RAISE_ACT)).toBeUndefined();
    expect(await run(SEAT)).toEqual([{ ...SEAT, branch: "develop" }]);
    expect(held.get(RAISE_ACT)).toMatchObject({ relation: "raise", repo: HOUSE_REPO });
  });
});

// ONE BENCH, ONE RECORD (talos.bench.one-record, the operator 2026-12-18): a seat's bench branch keeps one record in the forge
// wiki's state plane, its title hashing the seat and the branch, overwritten in place. `state` names `ready` or `kapae`; the
// pass judges a ready record, hears a kapae record's head as set aside, and two seats sharing one bench name keep two records.
describe("RED one bench, one record", () => {
  const TW5 = { forge: NODE_FORGE, repo: "amorphous-dreams-TiddlyWiki5" };
  const branch = "bench/ahi/ahi.crosses.east";
  const mapWiki = () => {
    const held = new Map<string, Record<string, string>>();
    const wiki: TalosWiki = { get: (t) => held.get(t), put: (f) => { held.set(f["title"]!, { ...f }); }, remove: (t) => { held.delete(t); }, titles: (p) => [...held.keys()].filter((t) => t.startsWith(p)).sort() };
    return { held, wiki };
  };
  const record = (at: { forge: string; repo: string }, fields: Record<string, string> = {}) => ({ title: benchTitleOf(at, branch)!, seat: seatWordOf(at), forge: at.forge, repo: at.repo, branch, head: "r1", state: BENCH_READY, tree: "t1", staged: "t1", build: LANDING_BUILDS, tests: "", ...fields });

  it("titles one slot per (seat, branch) in the stream child the branch names; a seat or branch it lacks titles none", () => {
    const here = benchTitleOf(SEAT, branch)!, there = benchTitleOf(TW5, branch)!;
    expect(here).toBe(`lar:///ha.ka.ba/shrine/spirit/ahi/ahi.crosses.east#/bench/${seatWordOf(SEAT)}`);
    expect(here).toBe(benchTitleOf({ ...SEAT }, branch));
    expect(there, "two repos sharing a bench name keep two records").not.toBe(here);
    expect(benchTitleOf(SEAT, "develop")).toBeNull();
    expect(benchTitleOf({ forge: "", repo: HOUSE_REPO }, branch)).toBeNull();
    expect(heardTitleOf(SEAT, branch)).toBe(`${HEARD}${benchKeyOf(SEAT, branch)}`);
  });

  it("the pass judges only a ready record: a kapae record at its head reads set aside, and a record naming no state reads unready", () => {
    const { held, wiki } = mapWiki();
    const r = record(SEAT);
    held.set(r.title, r);
    talosPass(wiki);
    expect(held.get(heardTitleOf(SEAT, branch)!)).toMatchObject({ ready: "yes", rev: "r1", branch, ...SEAT });
    held.set(r.title, { ...r, state: BENCH_KAPAE, why: "a measurement retired the patch", by: "talos/one-bench.one-record" });
    talosPass(wiki);
    expect(held.get(heardTitleOf(SEAT, branch)!)).toMatchObject({ ready: "no", why: "set aside by talos/one-bench.one-record: a measurement retired the patch", rev: "r1" });
    const { state: _, ...stateless } = r;
    held.set(r.title, stateless);
    talosPass(wiki);
    expect(held.get(heardTitleOf(SEAT, branch)!)).toMatchObject({ ready: "no", why: "state unnamed" });
  });

  it("a kapae on one seat's bench sets aside that seat's head alone: the same bench name on another repo still crests", () => {
    const { held, wiki } = mapWiki();
    const aside = record(SEAT, { state: BENCH_KAPAE, why: "set down", by: "the operator" });
    held.set(aside.title, aside);
    expect(setAsideOf(wiki, SEAT, branch, "r1")).toMatchObject({ state: BENCH_KAPAE });
    expect(setAsideOf(wiki, SEAT, branch, "r2"), "another head reads past it").toBeUndefined();
    expect(setAsideOf(wiki, TW5, branch, "r1"), "another seat's same-named bench reads past it").toBeUndefined();
    held.set(record(TW5).title, record(TW5));
    talosPass(wiki);
    expect(held.get(heardTitleOf(TW5, branch)!)).toMatchObject({ ready: "yes" });
    expect(held.get(heardTitleOf(SEAT, branch)!)).toMatchObject({ ready: "no" });
    const head = { branch, sha: "r1", owner: "ahi", entry: "e", entries: ["e"] };
    const tw5Crest = crestMsgOf({ ...TW5, branch: "develop", heads: [head] });
    const houseCrest = crestMsgOf({ ...SEAT, branch: "develop", heads: [head] });
    for (const m of [tw5Crest, houseCrest]) held.set(m["title"]!, m);
    talosPass(wiki);
    expect(held.get(tw5Crest["title"]!)).toMatchObject({ breath: "ask" });
    expect(held.get(houseCrest["title"]!)).toMatchObject({ breath: "refused" });
  });
});

describe("forge-hand.landing.hums-its-lane: a landed crest's heard marks leave with it", () => {
  const live = (held: Map<string, Record<string, string>>): TalosWiki => ({
    get: (t) => held.get(t), put: (f) => { held.set(f["title"]!, { ...f }); }, remove: (t) => { held.delete(t); },
    titles: (p) => [...held.keys()].filter((t) => t.startsWith(p)).sort(),
  });
  const branch = "bench/ahi/ahi.crosses.east";
  const crest = `${CREST}landed-one`;
  const landedCrest = { title: crest, tags: CREST_TAG, breath: "landed", landed: "trunk1", "caused-by": `${branch}@r1`, ...SEAT };

  it("RED a slot still standing at a head a landed crest carried spends its mark: a yes reads no once (the gates withdraw), then it leaves, and no pass writes it again", () => {
    const held = new Map<string, Record<string, string>>([[benchOf(branch), { title: benchOf(branch), ...green }]]);
    const wiki = live(held);
    talosPass(wiki);
    expect(held.get(heardOf(branch))).toMatchObject({ ready: "yes", rev: "r1" });
    held.set(crest, landedCrest);
    talosPass(wiki);
    expect(held.get(heardOf(branch)), "the landed head reads no first, so the gates withdraw it").toMatchObject({ ready: "no", why: expect.stringMatching(/landed/) });
    const withdrawn: string[] = [];
    talosFeed(wiki, () => ({ ingest: () => {}, withdraw: (b) => { withdrawn.push(b); } }));
    expect(withdrawn).toEqual([branch]);
    talosPass(wiki);
    expect(held.has(heardOf(branch)), "a spent mark leaves").toBe(false);
    talosPass(wiki);
    expect(held.has(heardOf(branch)), "a landed slot that still stands (the burn rides dry) writes no mark again").toBe(false);
    expect(held.has(benchOf(branch)), "the slot itself stays the burn's to take").toBe(true);
  });

  it("RED a crest that walked another head than it asked (`walked`, the head origin held) spends the walked head's mark and reads it contained, never the head it asked", () => {
    const held = new Map<string, Record<string, string>>([[benchOf(branch), { title: benchOf(branch), ...green, head: "r2abcde" }]]);
    const wiki = live(held);
    talosPass(wiki);
    expect(held.get(heardOf(branch))).toMatchObject({ ready: "yes", rev: "r2abcde" });
    held.set(crest, { ...landedCrest, walked: `${branch}@r2abcde` });
    talosPass(wiki);
    expect(held.get(heardOf(branch)), "the walked head landed").toMatchObject({ ready: "no", why: expect.stringMatching(/landed/), rev: "r2abcde" });
    expect(containedIn(wiki, "r2abcde")).toBe("trunk1");
  });

  it("RED a mark whose slot left leaves once its head reads landed; a newer head on the same branch hears afresh", () => {
    const held = new Map<string, Record<string, string>>([[heardOf(branch), { title: heardOf(branch), ready: "no", why: "no run", rev: "r1", tree: "t1", branch, touches: "", ...SEAT }], [crest, landedCrest]]);
    const wiki = live(held);
    talosPass(wiki);
    expect(held.has(heardOf(branch))).toBe(false);
    held.set(benchOf(branch), { title: benchOf(branch), ...green, head: "r2" });
    talosPass(wiki);
    expect(held.get(heardOf(branch))).toMatchObject({ ready: "yes", rev: "r2" });
  });

  it("a mark whose slot left and whose head no crest landed keeps reading no, as before", () => {
    const held = new Map<string, Record<string, string>>([[heardOf(branch), { title: heardOf(branch), ready: "yes", why: "", rev: "r1", tree: "t1", branch, touches: "", ...SEAT }]]);
    const wiki = live(held);
    talosPass(wiki);
    talosPass(wiki);
    expect(held.get(heardOf(branch))).toMatchObject({ ready: "no", why: "no run" });
  });
});
