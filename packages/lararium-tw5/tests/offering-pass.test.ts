/**
 * offering-pass — KILO HEARS THE OFFERED RECORDS AND ASKS THE FOLD AT KAIROS (lar:///ha.ka.ba/memory/state/git-cas-owed, step 5).
 *
 *   O1  an offered record alone asks no fold: the pass lays the realm's baseline, heard kairos and all, breathing `rest`
 *   O2  a bag's freeze or the realm's keep moving asks ONE fold for every body offered since, in the one msg shape, and fires it
 *   O3  a wave's crest (a wave record settling at depth 0) asks the fold for each realm holding offered records
 *   O4  the same kairos asks nothing again, so the hand's answer stands; a new kairos with nothing on offer rests
 *   O5  a keep naming bodies still on offer asks the fold with no offered record, so held offerings ride their waves home
 *   O6  kilo wakes the pass only where the pointer names `offering`, on an offered record, a kairos fact or a wave moving
 */
import { describe, expect, it } from "vitest";
import { OFFERING_FOLD, OFFERING_FOLD_EVENT, OFFERING_FROM, OFFERING_PASS, kairosFact, offeredRecord } from "@lararium/mesh/offering-records";
import { offeringPass, type OfferingAsk, type OfferingWiki } from "../src/offering-pass.js";
import { WAVE } from "../src/kilo.js";
import { standKilo, type KiloTw5Wiki } from "../src/modules/kilo.js";
import { KILO_POINTER } from "../src/kilo-place.js";

const A = "a".repeat(64), B = "b".repeat(64);
const offered = (realm: string, cid: string): Record<string, string> => offeredRecord({ realm, cid, size: 3, origin: "shore" })!;
const kairos = (realm: string, kind: "freeze" | "keep", causedBy: string, onOffer = 0): Record<string, string> => kairosFact({ realm, kind, causedBy, onOffer })!;
const wave = (road: string, depth: number, drained: number): Record<string, string> => ({ title: `${WAVE}${road}`, road, family: "coalesce", depth: String(depth), reserve: "0", drops: "0", drained: String(drained) });

function mapWiki(seed: Record<string, string>[] = []): OfferingWiki & { held: Map<string, Record<string, string>>; writes: () => number; set(f: Record<string, string>): void } {
  const held = new Map(seed.map((f) => [f["title"]!, { ...f }]));
  let writes = 0;
  return {
    held, writes: () => writes,
    set: (f) => { held.set(f["title"]!, { ...f }); },
    get: (t) => held.get(t),
    put: (f) => { writes++; held.set(f["title"]!, { ...f }); },
    remove: (t) => { writes++; held.delete(t); },
    titles: (p) => [...held.keys()].filter((t) => t.startsWith(p)).sort(),
  };
}

describe("kilo's offering pass", () => {
  it("O1 — an offered record alone asks no fold; the realm's baseline rests", () => {
    const wiki = mapWiki([offered("library", A), wave("pour", 0, 4)]);
    const asks: OfferingAsk[] = [];
    offeringPass(wiki, (a) => asks.push(a));
    expect(asks).toEqual([]);
    const fold = wiki.get(`${OFFERING_FOLD}library`)!;
    expect(fold["breath"]).toBe("rest");
    expect(fold["heard"]).toBe("crest:pour@4");
  });

  it("O2 — a freeze moving asks one fold for every body offered since, in the one msg shape, and fires it", () => {
    const wiki = mapWiki([offered("library", A)]);
    offeringPass(wiki);
    wiki.set(offered("library", B));
    wiki.set(kairos("library", "freeze", "c0ffee"));
    const asks: OfferingAsk[] = [];
    offeringPass(wiki, (a) => asks.push(a));
    const fold = wiki.get(`${OFFERING_FOLD}library`)!;
    expect(fold).toMatchObject({
      "msg-to": "lar:///ha.ka.ba/realms/library", "msg-from": OFFERING_FROM, "caused-by": "freeze:c0ffee", listenable: "kairos",
      subscribable: "fold", place: "vessel", breath: "ask", realm: "library", cids: `${A} ${B}`,
    });
    expect(asks).toEqual([{ uri: `${OFFERING_FOLD}library`, listenable: OFFERING_FOLD_EVENT, verb: OFFERING_FOLD_EVENT, origin: "content", args: { realm: "library" } }]);
  });

  it("O3 — a wave cresting asks the fold for each realm holding offered records, and only those", () => {
    const wiki = mapWiki([offered("library", A), wave("pour", 2, 4)]);
    offeringPass(wiki);
    wiki.set(wave("pour", 0, 6));
    const asks: OfferingAsk[] = [];
    offeringPass(wiki, (a) => asks.push(a));
    expect(asks.map((a) => a.args.realm)).toEqual(["library"]);
    expect(wiki.get(`${OFFERING_FOLD}library`)!["caused-by"]).toBe("crest:pour@6");
    // a wave still carrying items crests nothing
    wiki.set(wave("pour", 3, 7));
    const later: OfferingAsk[] = [];
    offeringPass(wiki, (a) => later.push(a));
    expect(later).toEqual([]);
  });

  it("O4 — the same kairos asks nothing again, so the answer stands; a kairos with nothing on offer rests", () => {
    const wiki = mapWiki([offered("library", A)]);
    offeringPass(wiki);
    wiki.set(kairos("library", "keep", "cut1"));
    offeringPass(wiki);
    // the hand folds, answers and removes the offered record
    wiki.set({ ...wiki.get(`${OFFERING_FOLD}library`)!, answer: "folded wave 1 abc", breath: "rest" });
    wiki.held.delete(`lar:///ha.ka.ba/herm/offered/library/${A}`);
    const before = wiki.writes();
    const asks: OfferingAsk[] = [];
    offeringPass(wiki, (a) => asks.push(a));
    expect(wiki.writes()).toBe(before);
    expect(wiki.get(`${OFFERING_FOLD}library`)!["answer"]).toBe("folded wave 1 abc");
    wiki.set(kairos("library", "keep", "cut2"));
    offeringPass(wiki, (a) => asks.push(a));
    expect(asks).toEqual([]);
    expect(wiki.get(`${OFFERING_FOLD}library`)!["breath"]).toBe("rest");
  });

  it("O5 — a keep naming bodies still on offer asks the fold with no offered record", () => {
    const wiki = mapWiki([kairos("library", "keep", "cut1", 0)]);
    offeringPass(wiki);
    wiki.set(kairos("library", "keep", "cut2", 2));
    const asks: OfferingAsk[] = [];
    offeringPass(wiki, (a) => asks.push(a));
    expect(asks.map((a) => a.args.realm)).toEqual(["library"]);
    expect(wiki.get(`${OFFERING_FOLD}library`)!["cids"]).toBe("");
  });
});

describe("kilo wakes the offering pass", () => {
  function tw5(seed: Record<string, string>[]): KiloTw5Wiki & { has: (t: string) => boolean; get: (t: string) => Record<string, string> | undefined; fired: unknown[] } {
    const held = new Map(seed.map((f) => [f["title"]!, { ...f }]));
    const fired: unknown[] = [];
    return {
      fired,
      getTiddler: (t) => (held.has(t) ? { fields: held.get(t)! } : undefined),
      addTiddler: (f) => { held.set(String(f["title"]), Object.fromEntries(Object.entries(f).map(([k, v]) => [k, String(v)]))); },
      deleteTiddler: (t) => { held.delete(t); },
      filterTiddlers: (filter) => {
        const m = /^\[prefix\[(.*)\]sort\[title\]\]$/.exec(filter);
        return m ? [...held.keys()].filter((t) => t.startsWith(m[1]!)).sort() : [];
      },
      addEventListener: () => {},
      has: (t) => held.has(t),
      get: (t) => held.get(t),
    };
  }

  it("O6 — a pointer naming offering hears an offered record and a kairos; a pointer naming none writes nothing", () => {
    const rec = offered("library", A);
    const named = tw5([{ title: KILO_POINTER, passes: `pulama ${OFFERING_PASS}` }, rec]);
    const fired: unknown[] = [];
    const hear = standKilo(named, { fold: (a) => fired.push(a) });
    hear({ [rec["title"]!]: { modified: true } });
    expect(named.get(`${OFFERING_FOLD}library`)?.["breath"]).toBe("rest");
    named.addTiddler(kairos("library", "freeze", "c0ffee"));
    hear({ [`$:/state/lares/offering/kairos/library`]: { modified: true } });
    expect(named.get(`${OFFERING_FOLD}library`)?.["breath"]).toBe("ask");
    expect(fired).toHaveLength(1);
    const unnamed = tw5([{ title: KILO_POINTER, passes: "pulama aftermath" }, rec]);
    standKilo(unnamed)({ [rec["title"]!]: { modified: true } });
    expect(unnamed.has(`${OFFERING_FOLD}library`)).toBe(false);
  });
});
