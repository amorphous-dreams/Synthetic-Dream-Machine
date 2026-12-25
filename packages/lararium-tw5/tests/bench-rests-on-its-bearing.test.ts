/**
 * bench-rests-on-its-bearing — Talos hears each bench in the stream child its branch names (`<child>#/bench/<forge>/<repo>`,
 * mantle.holds.intent, the operator 2026-12-18), gathers a pet's children, and crests the pet once its shrine reads formed:
 * every bench slot the pet holds on that seat reads ready or set aside. A kapae on the slot sets that head aside by the same act.
 *
 * Meme: lar:///ha.ka.ba/shrine/sprite/talos#/kulana
 */
import { beforeAll, describe, expect, it, test } from "vitest";
import { UNFOLD_RANKS, WAKING_CARD_URI, benchCardOf, wakingCardCall } from "@lararium/mesh/spirit-unfold";
import type { TW5Engine } from "../src/tw5-vm.js";
import { bootTestWiki, houseCanon, GLOBAL_IMPORT, skipNote, wikiSkip } from "./test-wiki.js";
import { HOUSE_REPO, NODE_FORGE, benchTitleOf, seatWordOf } from "@lararium/mesh/config-defaults";
import { benchSlotsOf, heardTitleOf, shrineFormed, talosFeed, talosPass, type TalosWiki } from "../src/talos-pass.js";

// The canon template seeds the wiki through the house's own canon walk, as the sibling waking-card suites seed it; the suite asserts on the rendered card.
const SEAT = { forge: NODE_FORGE, repo: HOUSE_REPO };
const slot = (branch: string, head: string, fields: Record<string, string> = {}): Record<string, string> => ({
  title: benchTitleOf(SEAT, branch)!, seat: seatWordOf(SEAT), ...SEAT, branch, head, state: "ready", why: "", by: "", tree: "t", staged: "t", build: "landing", tests: "", touches: "", tier: "small", ...fields,
});
const wikiOf = (...records: Record<string, string>[]): { wiki: TalosWiki; held: Map<string, Record<string, string>> } => {
  const held = new Map(records.map((r) => [r["title"]!, { ...r }]));
  return {
    held,
    wiki: {
      get: (t) => held.get(t),
      put: (f) => { held.set(f["title"]!, { ...f }); },
      remove: (t) => { held.delete(t); },
      titles: (p) => [...held.keys()].filter((t) => t.startsWith(p)).sort(),
    },
  };
};
const gatesSpy = () => {
  const ingested: string[] = [], withdrawn: string[] = [];
  return { ingested, withdrawn, gates: () => ({ ingest: (es: readonly { readonly about: string }[]) => { ingested.push(...es.map((e) => e.about)); }, withdraw: (b: string) => { withdrawn.push(b); } }) };
};

describe("RED Talos hears the bench where it rests on its bearing", () => {
  it("lists the bench slots under every shrine, never the streams or their entries", () => {
    const { wiki } = wikiOf(
      slot("bench/ahi/a.b.c", "abc1234"),
      { title: "lar:///ha.ka.ba/shrine/spirit/ahi/a.b.c", text: "words" },
      { title: "lar:///ha.ka.ba/shrine/spirit/ahi/a.b.c/ah/0123abcd", text: "an ah" },
    );
    expect(benchSlotsOf(wiki)).toEqual([benchTitleOf(SEAT, "bench/ahi/a.b.c")]);
  });

  it("hears a ready slot as yes and a kapae on the same slot as a set-aside, by the same act", () => {
    const { wiki, held } = wikiOf(slot("bench/ahi/a.b.c", "abc1234"));
    talosPass(wiki);
    expect(held.get(heardTitleOf(SEAT, "bench/ahi/a.b.c")!)).toMatchObject({ ready: "yes", rev: "abc1234", branch: "bench/ahi/a.b.c" });
    wiki.put({ ...held.get(benchTitleOf(SEAT, "bench/ahi/a.b.c")!)!, state: "kapae", why: "a ruling retired it", by: "lar:///ha.ka.ba/memory/rulings/x" });
    talosPass(wiki);
    expect(held.get(heardTitleOf(SEAT, "bench/ahi/a.b.c")!)).toMatchObject({ ready: "no", why: "set aside by lar:///ha.ka.ba/memory/rulings/x: a ruling retired it" });
  });
});

describe("RED Talos gathers by pet and crests a pet once its shrine reads formed", () => {
  it("holds a pet's ready heads off the gates while a sibling bearing on the seat reads unready", () => {
    const { wiki } = wikiOf(slot("bench/ahi/a.b.c", "abc1234"), slot("bench/ahi/d.e.f", "def5678", { staged: "t2" }), slot("bench/kai/g.h.i", "0a1b2c3"));
    expect(shrineFormed(wiki, "ahi", SEAT)).toBe(false);
    expect(shrineFormed(wiki, "kai", SEAT)).toBe(true);
    talosPass(wiki);
    const spy = gatesSpy();
    talosFeed(wiki, spy.gates);
    expect(spy.ingested, "another pet's formed shrine crests alone").toEqual(["bench/kai/g.h.i@0a1b2c3"]);
  });

  it("queues every ready head of the pet together once the shrine reads formed; a kapae sibling stands aside and blocks nothing", () => {
    const { wiki, held } = wikiOf(slot("bench/ahi/a.b.c", "abc1234"), slot("bench/ahi/d.e.f", "def5678", { staged: "t2" }), slot("bench/ahi/x.y.z", "fff0000", { state: "kapae", why: "dropped", by: "the operator" }));
    talosPass(wiki);
    wiki.put({ ...held.get(benchTitleOf(SEAT, "bench/ahi/d.e.f")!)!, staged: "t" });
    expect(shrineFormed(wiki, "ahi", SEAT)).toBe(true);
    talosPass(wiki);
    const spy = gatesSpy();
    talosFeed(wiki, spy.gates);
    expect(spy.ingested.sort()).toEqual(["bench/ahi/a.b.c@abc1234", "bench/ahi/d.e.f@def5678"]);
    expect(spy.withdrawn).toEqual(["bench/ahi/x.y.z"]);
  });
});

// THE CARD SHOWS THE BENCH: om reads the woken stream's #/bench slots across the realm (recipe=forge), folds them to the card's
// band (@lararium/mesh `benchCardOf`) and hands the card the lines; the card names them beside the branch its bench rides.
describe.skipIf(wikiSkip)(`RED the waking card shows the stream's #/bench at its band${skipNote}`, () => {
  const PET = "mantle-fixture", STREAM = `lar:///ha.ka.ba/shrine/spirit/${PET}/bench.rests.on-its-bearing`;
  const BRANCH = `bench/${PET}/bench.rests.on-its-bearing`;
  let e: TW5Engine;
  beforeAll(async () => {
    e = await bootTestWiki({ tiddlers: [
      ...houseCanon(WAKING_CARD_URI),
      { title: `lar:///ha.ka.ba/shrine/spirit/${PET}`, text: "" },
      { title: STREAM, breath: "om", text: "words" },
    ] });
  }, 60_000);
  const render = (aperture: (typeof UNFOLD_RANKS)[number], bench: string | null): string =>
    e.wiki.renderText("text/plain", "text/vnd.tiddlywiki", GLOBAL_IMPORT + wakingCardCall(PET, aperture, null, { stream: { at: STREAM, words: "words" }, bench })!);
  const facts = [slot(BRANCH, "405e1f86ff624bb6f42f16a5d79e78cae5d287d1", { touches: "a.ts b.ts" })];

  test("each band carries the bench lines om folded to it", () => {
    for (const rank of UNFOLD_RANKS) {
      const lines = benchCardOf(facts, rank)!;
      expect(render(rank, lines), rank).toContain(`your bench (#/bench, the forge's facts on ${BRANCH}): ${lines.split("\n")[0]}`);
    }
    expect(render("beat", benchCardOf(facts, "beat"))).toContain("405e1f86ff");
    expect(render("pulse", benchCardOf(facts, "pulse"))).not.toContain("405e1f86ff");
  });

  test("a mind the forge started reads that its commits land at its end, and the hold that keeps one back; a reader and a bench laid for no mind read neither", () => {
    const land = (stream: Record<string, string>): string => e.wiki.renderText("text/plain", "text/vnd.tiddlywiki", GLOBAL_IMPORT + wakingCardCall(PET, "measure", null, { stream: { at: `lar://forge/${STREAM.slice(7)}`, words: "words", ...stream } })!);
    const card = land({ work: "change", model: "claude-opus-5-6" }), slotTitle = benchTitleOf(SEAT, BRANCH)!;
    expect(card).toContain("its commits land when it ends. Not finished? Set your head aside: it's kept on origin, and lands when you or the next stream commits further.");
    expect(card).toContain(`lares put 'title=lar://forge/${slotTitle.replace(/^lar:\/\/[^/]*\//, "")}' 'fields={"state":"kapae","head":"<full sha>","by":"${PET}","why":"<what still lacks>"}'`);
    for (const other of [land({ work: "read", model: "claude-opus-5-6" }), land({ work: "change" }), land({})]) expect(other).not.toContain("Set your head aside");
  });

  test("a stream with no bench slot names the read that shows one", () => {
    expect(render("measure", null)).toContain(`your bench (#/bench): the forge writes its facts here once the bench's head pushes: lares get title=lar://forge/ filter='[prefix[${STREAM}#/bench/]]'`);
  });
});
