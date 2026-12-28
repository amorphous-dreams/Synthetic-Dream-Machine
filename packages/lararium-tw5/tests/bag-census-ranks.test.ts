/**
 * bag-census-ranks — `bag-census` RANKS THE RECORDS ONE BAG'S HISTORY HOLDS, BY THE LOAD A BOOT PAYS FOR THEM.
 *
 * The verb resolves a bag as `bag-compact` does (a device slot through the vessel state under the face that owns it, every
 * other bag through the catalog), reads its document's change graph and answers the census, read-only
 * (lar:///ha.ka.ba/memory/finding/oom-root-2026-12-17).
 *
 *   B1  a daemon working slot: a stream grown by whole-scalar appends ranks first though a busier record holds more ops; its
 *       versions count whole and its last writer names the stream's modifier; the document moves no head
 *   B2  a catalogued bag resolves through the catalog; `top` cuts the ranking and the totals still count the whole
 *   B3  a slot no seated face names refuses `bag-census-unresolved`; an uncatalogued bag refuses the same
 *   B4  any asker but a person's hand shows a read cap on the bag
 *
 * And `lar:///carriage.bag.ranks` draws that answer on every surface: the call awaits it, the page reads it, no wiki keeps it.
 */
import { beforeAll, describe, expect, test } from "vitest";
import { createRequire } from "node:module";
import type { Repo as RepoType } from "@lararium/mesh/automerge";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { isVerbRefusal } from "@lararium/mesh/verb-refusal";
import { makeBagCensusReactor, CENSUS_UNRESOLVED, type BagCensusAnswer } from "../src/bag-census-handler.js";
import type { CompactSlotPort } from "../src/compaction-handlers.js";
import type { CatalogAccessor } from "../src/catalog-accessor.js";
import { makeWikiRenderReactor } from "../src/tiddler-verbs.js";
import { callRig, refusalOf, type CallRig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

const meshRequire = createRequire(import.meta.resolve("@lararium/mesh"));
const A = meshRequire("@automerge/automerge") as {
  ImmutableString: new (value: string) => unknown;
  getHeads(doc: unknown): string[];
};
const Repo = meshRequire("@automerge/automerge-repo").Repo as new (options: { network: unknown[] }) => RepoType;
const SLOT = wikiSlotUri("daemon", "working");
const BAG = "lar:///ha.ka.ba/bags/probe";
const STREAM = "lar:///ha.ka.ba/shrine/spirit/probe/stream";
const BUSY = "lar:///ha.ka.ba/memory/probe/busy";
const ctx = { asker: "cli" } as never;

/** A slot document: a stream appended 30 times as whole scalars past 16k, and a small record set 200 times. */
function seed(repo: RepoType) {
  const handle = repo.create<LarDoc>(emptyLarDoc());
  let body = "s".repeat(16_385);
  const tiddlers = (d: LarDoc) => d.tiddlers as unknown as Record<string, unknown>;
  for (let i = 0; i <= 30; i++) {
    if (i > 0) body += `\nah ${i} `.padEnd(300, "a");
    const text = body;
    handle.change((d) => { tiddlers(d)[STREAM] = { tiddler: { title: new A.ImmutableString(STREAM), text: new A.ImmutableString(text), modifier: new A.ImmutableString("spirit-ah") } }; });
  }
  for (let i = 0; i < 200; i++) handle.change((d) => { tiddlers(d)[BUSY] = { tiddler: { title: new A.ImmutableString(BUSY), count: new A.ImmutableString(String(i)) } }; });
  return handle;
}

function slotPort(url: string | null): CompactSlotPort {
  return {
    slotOf: (bagUrl) => bagUrl !== SLOT ? null : {
      wikiSlug: "daemon", named: async () => url, mintId: () => "never", announce: () => undefined, rename: async () => undefined,
    },
  };
}
const catalogOf = (map: Record<string, string>) => ({ urlOf: async (bag: string) => map[bag] ?? null }) as unknown as CatalogAccessor;

describe("bag-census ranks the records one bag's history holds", () => {
  test("B1 — a working slot: the scalar-appended stream ranks first, versions whole, last writer named; nothing moves", async () => {
    const repo = new Repo({ network: [] });
    const handle = seed(repo);
    const heads = A.getHeads(handle.doc());
    const census = makeBagCensusReactor({ repo, catalog: catalogOf({}), slots: slotPort(handle.url) });
    const answer = await census({ bagUrl: SLOT }, ctx) as unknown as BagCensusAnswer;
    expect(answer.docUrl).toBe(handle.url);
    const [first] = answer.ranked;
    expect(first!.title).toBe(STREAM);
    expect(first!.textVersions).toBe(31);
    expect(first!.lastWriter["modifier"]).toBe("spirit-ah");
    const busy = answer.ranked.find((r) => r.title === BUSY)!;
    expect(busy.ops).toBeGreaterThan(first!.ops);
    expect(first!.loadBytes).toBeGreaterThan(50 * busy.loadBytes);
    expect(answer.rates.scalarBytesPerChar).toBeGreaterThan(0);
    expect(A.getHeads(handle.doc())).toEqual(heads);
  });

  test("B2 — a catalogued bag resolves through the catalog; `top` cuts the ranking, the totals count the whole", async () => {
    const repo = new Repo({ network: [] });
    const handle = seed(repo);
    const census = makeBagCensusReactor({ repo, catalog: catalogOf({ [BAG]: handle.url }) });
    const whole = await census({ bagUrl: BAG, top: 200 }, ctx) as unknown as BagCensusAnswer;
    const cut = await census({ bagUrl: BAG, top: 1 }, ctx) as unknown as BagCensusAnswer;
    expect(whole.ranked.length).toBeGreaterThan(1);
    expect(cut.ranked).toHaveLength(1);
    expect([whole.unranked, cut.unranked]).toEqual([0, 1]);
    expect(cut.loadBytes).toBe(whole.loadBytes);
    expect(cut.ranked[0]!.title).toBe(STREAM);
  });

  test("B3 — an unnamed slot and an uncatalogued bag refuse bag-census-unresolved", async () => {
    const repo = new Repo({ network: [] });
    for (const [opts, bagUrl] of [[{ slots: slotPort(null) }, SLOT], [{}, SLOT], [{}, BAG]] as const) {
      const census = makeBagCensusReactor({ repo, catalog: catalogOf({}), ...opts });
      const err = await census({ bagUrl }, ctx).catch((e: unknown) => e);
      expect(isVerbRefusal(err) && (err as { reason: string }).reason, `${bagUrl}`).toBe(CENSUS_UNRESOLVED);
    }
  });

  test("B4 — a seat with no read on the bag refuses; one that holds it reads", async () => {
    const repo = new Repo({ network: [] });
    const census = makeBagCensusReactor({ repo, catalog: catalogOf({ [BAG]: seed(repo).url }) });
    const seat = (ok: boolean) => ({ asker: "seat", cap: async (access: string, bag: string) => ({ ok: ok && access === "read" && bag === BAG }) }) as never;
    await expect(census({ bagUrl: BAG }, seat(false))).rejects.toMatchObject({ reason: "cap-denied" });
    expect(await census({ bagUrl: BAG }, seat(true))).toMatchObject({ titles: 2 });
  });
});

const CARD = "lar:///carriage.bag.ranks", OTHER = "lar:///ha.ka.ba/bags/other";

describe.skipIf(wikiSkip)(`the ranks page${skipNote}`, () => {
  let r: CallRig, docUrl: string;
  /** Each bag's document opens when its gate does, so a test settles which of two asks answers first. */
  const gates: Record<string, Promise<void>> = {};
  const page = async (params: Record<string, unknown>, surface = "cli"): Promise<string> => String((await r.on(surface, CARD, params))["human"]);
  beforeAll(async () => {
    r = await callRig({ cards: [CARD] });
    r.table.register("wiki-render", makeWikiRenderReactor(r.opts));
    const repo = new Repo({ network: [] }), other = repo.create<LarDoc>(emptyLarDoc());
    other.change((d) => { (d.tiddlers as unknown as Record<string, unknown>)["lone"] = { tiddler: { title: new A.ImmutableString("lone"), text: new A.ImmutableString("x") } }; });
    docUrl = seed(repo).url;
    const catalog = catalogOf({ [BAG]: docUrl, [OTHER]: other.url });
    r.table.register("bag-census", makeBagCensusReactor({ repo, catalog: { urlOf: async (bag: string) => { await gates[bag]; return await catalog.urlOf(bag); } } as never }));
    r.table.answer(CARD, "bag-census");
  });

  test("every surface draws the same ranking, and a cut says how many it left", async () => {
    const lines = (await page({ "bag-url": BAG })).split("\n");
    expect(lines.slice(0, 2)).toEqual([`bag census: ${BAG}`, `  doc:      ${docUrl}`]);
    expect(lines[2]).toMatch(/^  totals:   2 titles · 23\d changes · \d+ ops · scalar \d+ chars · text \d+ chars · load ~\d+\.\dMB$/);
    expect(lines[3]).toBe("  rank  load      versions  history-chars  changes  ops  body  last-actor  last-writer  title");
    expect(lines[4]).toMatch(new RegExp(`^     1  +\\d+\\.\\dMB  +31  +\\d+  +31  +\\d+  \\d+  [0-9a-f]{8}@\\d{4}-\\d\\d-\\d\\dT\\d\\d:\\d\\d  modifier=spirit-ah  ${STREAM}$`));
    expect(lines[5]).toMatch(new RegExp(`^     2 .*  -  ${BUSY}$`));
    expect(lines.findIndex((line) => line === "  actors:")).toBeGreaterThan(5);
    expect(lines.at(-1)).toMatch(/^    [0-9a-f]{16}  +\d+\.\dMB  \d+ changes  \d+ ops$/);
    for (const surface of ["mcp", "tw5", "console"]) expect((await page({ "bag-url": BAG }, surface)).split("\n"), surface).toEqual(lines);
    const cut = await page({ "bag-url": BAG, top: "1" });
    expect(cut).toContain("1 more title(s) stand unshown");
    expect(cut).not.toContain(BUSY);
  });

  test("two asks at once each draw their own answer, whichever opens first, and no wiki keeps either", async () => {
    const moved: string[] = [], before = r.wiki.filterTiddlers("[all[shadows+tiddlers]]");
    r.wiki.addEventListener("change", (changes: Record<string, unknown>) => moved.push(...Object.keys(changes)));
    let open!: () => void;
    gates[BAG] = new Promise((done) => { open = done; });
    const slow = page({ "bag-url": BAG }), quick = await page({ "bag-url": OTHER });
    open();
    expect(quick).toContain("  lone");
    expect(quick).not.toContain(STREAM);
    expect(await slow).toContain(STREAM);
    expect(await slow).not.toContain("  lone");
    await r.landed();
    expect(moved).toEqual([]);
    expect(r.wiki.filterTiddlers("[all[shadows+tiddlers]]")).toEqual(before);
  });

  test("a bag no catalog names, and a call naming none, refuse by code and draw no page", async () => {
    await expect(page({ "bag-url": "lar:///ha.ka.ba/bags/nowhere" })).rejects.toMatchObject({ reason: CENSUS_UNRESOLVED });
    expect((await refusalOf(page({}))).reason).toBe("param-needed");
  });
});
