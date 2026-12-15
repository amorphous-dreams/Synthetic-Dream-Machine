import { afterEach, describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { HERM_WIKI_SLUG, wikiBagUri } from "@lararium/mesh/wiki-recipe";
import { type Repo as RepoType } from "@lararium/mesh/automerge";
import { type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { HEARD, TALOS_PASS, talosWakes, RUN, benchBranchOf, talosFeed, talosPass, unreadyWhy, type TalosWiki } from "../src/talos-ears.js";
import { GitNalu } from "../src/talos-gates.js";
import { hearRuns, hearRunsWhileNamed, landWaves, talosGates, RUN_ASK, type RunWiki, type WaveChannel } from "../src/wave-shore.js";
import { composeWikiEngineSource, wikiEngines, type WikiEngineDeps } from "../src/wiki-engine.js";
import { makeTiddlerGetReactor, makeTiddlerPutReactor } from "../src/tiddler-verbs.js";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { KILO_POINTER, passesOf } from "../src/kilo-place.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const FORGE_SLUG = "forge";
const green = { rev: "r1", tree: "t1", staged: "t1", build: "0", tests: "0:a.test.ts 0:b.test.ts", branch: "bench/ahi/ahi.crosses.east" };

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

  it("keeps one heard record per bench, writes nothing for a still pass, and reads no where the run left", () => {
    const held = new Map<string, Record<string, string>>([[`${RUN}ahi`, { title: `${RUN}ahi`, ...green }]]);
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
    expect(held.get(`${HEARD}ahi`)).toMatchObject({ ready: "yes", tree: "t1" });
    held.delete(`${RUN}ahi`);
    talosPass(wiki);
    expect(held.get(`${HEARD}ahi`)).toMatchObject({ ready: "no", why: "no run", rev: "r1", tree: "t1" });
  });
});

describe("Talos's ears read the arm's bench branch", () => {
  it("names a bench branch of the pet's own and refuses another pet's, the burned spirit ref, and a blank", () => {
    expect(benchBranchOf("ahi", "bench/ahi/ahi.crosses.east")).toBe("bench/ahi/ahi.crosses.east");
    expect(benchBranchOf("ahi", "bench/kai/kai.crosses.east")).toBeNull();
    expect(benchBranchOf("ahi", "spirit/ahi")).toBeNull();
    expect(benchBranchOf("ahi", "")).toBeNull();
    expect(benchBranchOf("ahi", undefined)).toBeNull();
  });

  it("queues the head on bench/<pet>/<bearing>, withdraws that ref on a no, and queues nothing for a fact naming no branch", () => {
    const held = new Map<string, Record<string, string>>([[`${HEARD}ahi`, { title: `${HEARD}ahi`, ready: "yes", rev: "r1", branch: "bench/ahi/ahi.crosses.east" }], [`${HEARD}kai`, { title: `${HEARD}kai`, ready: "yes", rev: "r2", branch: "" }]]);
    const wiki: TalosWiki = { get: (t) => held.get(t), put: () => {}, remove: () => {}, titles: (p) => [...held.keys()].filter((t) => t.startsWith(p)) };
    const ingested: string[] = [], withdrawn: string[] = [];
    const gates = { ingest: (entries: readonly { about: string }[]) => { for (const e of entries) ingested.push(e.about); }, withdraw: (b: string) => { withdrawn.push(b); } };
    talosFeed(wiki, gates);
    expect(ingested).toEqual(["bench/ahi/ahi.crosses.east@r1"]);
    held.set(`${HEARD}ahi`, { ...held.get(`${HEARD}ahi`)!, ready: "no" });
    talosFeed(wiki, gates);
    expect(withdrawn).toEqual(["bench/ahi/ahi.crosses.east"]);
  });

  it("keeps the branch the run named on the heard record, through a run that left", () => {
    const held = new Map<string, Record<string, string>>([[`${RUN}ahi`, { title: `${RUN}ahi`, ...green }]]);
    const wiki: TalosWiki = { get: (t) => held.get(t), put: (f) => { held.set(f["title"]!, { ...f }); }, remove: (t) => { held.delete(t); }, titles: (p) => [...held.keys()].filter((t) => t.startsWith(p)) };
    talosPass(wiki);
    expect(held.get(`${HEARD}ahi`)).toMatchObject({ ready: "yes", branch: "bench/ahi/ahi.crosses.east" });
    held.delete(`${RUN}ahi`);
    talosPass(wiki);
    expect(held.get(`${HEARD}ahi`)).toMatchObject({ ready: "no", branch: "bench/ahi/ahi.crosses.east" });
  });
});

describe("talos-ears folds into kilo: the wiki's own pointer wakes the ears, never its slug", () => {
  const pointed = (passes?: string) => {
    const held = new Map<string, Record<string, string>>();
    let hear: ((changes: Record<string, unknown>) => void) | null = null;
    const wiki: RunWiki = {
      getTiddler: (t) => (held.has(t) ? { fields: held.get(t)! } : undefined),
      addTiddler: (f) => { const t = String(f["title"]); held.set(t, f as Record<string, string>); hear?.({ [t]: { modified: true } }); },
      deleteTiddler: (t) => { held.delete(t); hear?.({ [t]: { deleted: true } }); },
      filterTiddlers: (filter) => [...held.keys()].filter((t) => t.startsWith(filter.slice("[prefix[".length, filter.indexOf("]")))),
      addEventListener: (_type, fn) => { hear = fn; },
      removeEventListener: () => { hear = null; },
    };
    if (passes !== undefined) held.set(KILO_POINTER, { title: KILO_POINTER, passes });
    return { held, wiki, heard: () => hear !== null };
  };

  it("reads the pointer's passes, the defaults where it names none, and none where no pointer stands", () => {
    expect([...passesOf({ passes: "placement talos" })]).toEqual(["placement", TALOS_PASS]);
    expect([...passesOf({})]).toEqual(["placement", "proposals"]);
    expect(passesOf(undefined).size).toBe(0);
    expect(talosWakes({ get: () => ({ passes: "placement, talos" }) })).toBe(true);
    expect(talosWakes({ get: () => ({}) })).toBe(false);
  });

  it("opens the channel only while the pointer names talos, whatever the wiki's slug, and closes it when the pass drops", () => {
    const channels: Array<WaveChannel & { closed: boolean }> = [];
    const open = () => { const c = { closed: false, onmessage: null, postMessage: () => {}, close: () => { c.closed = true; } } as WaveChannel & { closed: boolean }; channels.push(c); return c; };
    const bare = pointed("placement");
    const leaveBare = hearRunsWhileNamed(bare.wiki, open, "not-the-forge");
    expect(channels).toHaveLength(0);
    bare.wiki.addTiddler({ title: KILO_POINTER, passes: "placement talos" });
    expect(channels).toHaveLength(1);
    bare.wiki.addTiddler({ title: KILO_POINTER, passes: "placement" });
    expect(channels[0]!.closed).toBe(true);
    leaveBare();
    const forge = pointed("placement talos");
    const leave = hearRunsWhileNamed(forge.wiki, open, FORGE_SLUG);
    expect(channels).toHaveLength(2);
    leave();
    expect(channels[1]!.closed).toBe(true);
    expect(forge.heard()).toBe(false);
  });
});

describe("a heard yes never outlives its evidence", () => {
  const side = () => {
    const held = new Map<string, Record<string, string>>();
    const wiki: RunWiki = {
      getTiddler: (t) => (held.has(t) ? { fields: held.get(t)! } : undefined),
      addTiddler: (f) => { held.set(String(f["title"]), f as Record<string, string>); },
      deleteTiddler: (t) => { held.delete(t); },
      filterTiddlers: (filter) => [...held.keys()].filter((t) => t.startsWith(filter.slice("[prefix[".length, filter.indexOf("]")))),
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    return { held, wiki };
  };
  const channel = (): WaveChannel & { sent: unknown[] } => {
    const sent: unknown[] = [];
    return { sent, onmessage: null, postMessage: (m) => { sent.push(m); }, close: () => {} };
  };

  it("reads no at mount, before any herm answers, and asks once", () => {
    const forge = side();
    forge.held.set(`${RUN}ahi`, { title: `${RUN}ahi`, ...green });
    forge.held.set(`${HEARD}ahi`, { title: `${HEARD}ahi`, ready: "yes", why: "", rev: "r1", tree: "t1" });
    const ear = channel();
    hearRuns(forge.wiki, ear, talosGates(FORGE_SLUG));
    expect(forge.held.get(`${HEARD}ahi`)).toMatchObject({ ready: "no", why: "no run", rev: "r1", tree: "t1" });
    expect(ear.sent).toEqual([RUN_ASK]);
  });

  it("queues a ready head with the gates once, withdraws it on a no, and queues it again on the same rev", () => {
    const doors = { offer: () => Promise.reject(new Error("unasked")), raise: () => Promise.reject(new Error("unasked")), verdict: () => {} };
    const gates = new GitNalu({ repo: "r", branch: "develop", doors, yieldPort: async () => {} });
    const ear = channel();
    hearRuns(side().wiki, ear, gates);
    const run = (fields: Record<string, string>) => ear.onmessage!({ data: { run: `${RUN}ahi`, fields } });
    run(green);
    run({ ...green, tests: "0:c.test.ts" });
    expect(gates.stats()).toMatchObject({ queued: 1, live: 1 });
    run({ ...green, build: "1" });
    expect(gates.stats()).toMatchObject({ queued: 0, live: 0 });
    run(green);
    expect(gates.stats()).toMatchObject({ queued: 1, live: 1 });
  });

  it("drops a copy the herm's roll leaves out when a herm side reopens", () => {
    const forge = side();
    const ear = channel();
    hearRuns(forge.wiki, ear, talosGates(FORGE_SLUG));
    ear.onmessage!({ data: { run: `${RUN}ahi`, fields: green } });
    expect(forge.held.has(`${RUN}ahi`)).toBe(true);
    const herm = channel();
    landWaves(side().wiki, herm);
    for (const data of herm.sent) ear.onmessage!({ data });
    expect(forge.held.has(`${RUN}ahi`)).toBe(false);
  });
});

describe.skipIf(wikiSkip)(`a run put in the herm reaches Talos in the forge wiki${skipNote}`, () => {
  const Repo = createRequire(import.meta.resolve("@lararium/mesh"))("@automerge/automerge-repo").Repo as new (options: { network: unknown[] }) => RepoType;
  const downs: Array<() => Promise<unknown> | unknown> = [];
  afterEach(async () => { for (const down of downs.splice(0).reverse()) await down(); });

  function deps(): WikiEngineDeps {
    const repo = new Repo({ network: [] }); downs.push(() => repo.shutdown());
    const docs = new Map<string, AutomergeDocStore>();
    const store = (bag: string): AutomergeDocStore => docs.get(bag) ?? docs.set(bag, new AutomergeDocStore(repo.create<LarDoc>(emptyLarDoc()), bag)).get(bag)!;
    return {
      boot: async (seedFor) => bootTestWiki({ seed: await seedFor([]) }),
      recipeOf: async (slug) => ({ tiddler: { title: `lar:///ha.ka.ba/recipes/${slug}` } }) as unknown as LarTiddlerRecord,
      slotStore: async (_slug, _kind, bag) => store(bag),
      writeSlot: async () => "working",
      reach: async (_key, bag) => (bag === wikiBagUri(HERM_WIKI_SLUG) || bag === wikiBagUri(FORGE_SLUG) ? store(bag) : null),
    };
  }

  it("carries the fact across, whichever wiki opened first, and a moved tree reads unready", async () => {
    const d = deps();
    const engines = wikiEngines((slug, need) => composeWikiEngineSource(d, slug, need)); downs.push(() => engines.dropAll());
    const opts = { composite: null as never, tw5: null as never, wikis: engines };
    const ctx = (): VerbContext => ({ daemon: {} as never, invocation: { requestId: `r-${Math.random()}` } as VerbContext["invocation"], cap: async () => ({ ok: true }) });
    const put = (fields: Record<string, string>) => makeTiddlerPutReactor(opts)({ recipe: HERM_WIKI_SLUG, title: `${RUN}ahi`, fields }, ctx());
    const heard = () => makeTiddlerGetReactor(opts)({ recipe: FORGE_SLUG, title: `${HEARD}ahi`, aperture: "arc" }, ctx());
    const settle = () => new Promise((resolve) => setTimeout(resolve, 300));

    await put(green);           // the herm holds the run before the forge opens
    // the forge wiki's own kilo pointer names the talos pass; no slug wakes the ears
    await makeTiddlerPutReactor(opts)({ recipe: FORGE_SLUG, title: KILO_POINTER, fields: { passes: "placement talos" } }, ctx());
    await heard().catch(() => {});
    await settle();
    expect(await makeTiddlerGetReactor(opts)({ recipe: FORGE_SLUG, title: `${RUN}ahi`, aperture: "arc" }, ctx())).toMatchObject({ tiddler: { fields: green } });
    expect(await heard()).toMatchObject({ tiddler: { fields: { ready: "yes", tree: "t1" } } });

    await put({ ...green, staged: "t2" });
    await settle();
    expect(await heard()).toMatchObject({ tiddler: { fields: { ready: "no", why: "tree moved" } } });
  }, 60_000);
});
