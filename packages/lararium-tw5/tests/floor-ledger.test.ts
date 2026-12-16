/**
 * floor-ledger — the floor's ledger moves in the wiki (lar:///ha.ka.ba/memory/work/floor-in-the-wiki #/design §2, §4,
 * §5): an ask judged into a hold, a crowded ask waiting with its reason, a nested ask inside its ancestor's hold, a finished
 * run folded into `last/<holder>`, a gone gate swept, a hold leaving waking the waiters oldest first; and the startup module's
 * hearer runs one pass per change and stands only on the node island. RED-FIRST: written by floor-in-the-wiki#2.
 */
import { describe, expect, test } from "vitest";
import { ASK_PREFIX, FLOOR_CONFIG, HOLD_PREFIX, READMIT_STATE, floorPass, lastTitle, passAsk, readmit, type Fields, type LedgerWiki } from "../src/floor-ledger.js";
import { ledgerWikiOf, type FloorTw5Wiki } from "../src/floor-wiki.js";
import { standKilo, type KiloTw5Wiki } from "../src/modules/kilo.js";
import { KILO_POINTER } from "../src/kilo-place.js";

const G = 1024 ** 3;

function mapWiki(): LedgerWiki & { readonly m: Map<string, Fields> } {
  const m = new Map<string, Fields>();
  return {
    m,
    get: (t) => m.get(t),
    put: (f) => { m.set(f["title"]!, f); },
    remove: (t) => { m.delete(t); },
    titles: (p) => [...m.keys()].filter((t) => t.startsWith(p)).sort(),
  };
}

const ask = (key: string, over: Record<string, string> = {}): Fields => ({
  title: `${ASK_PREFIX}${key}`, holder: "h", command: "pnpm build", "budget-bytes": String(4 * G), "c-free": String(100 * G),
  load: "0", cores: "8", ancestry: "", gone: "", asked: "1", ...over,
});

describe("the ledger's moves", () => {
  test("a lone ask admits: a hold stands with its free0, the ask reads admitted", () => {
    const w = mapWiki();
    w.put(ask("1-1"));
    expect(passAsk(w, `${ASK_PREFIX}1-1`)).toBe("admitted");
    expect(w.get(`${HOLD_PREFIX}1-1`)).toMatchObject({ holder: "h", free0: String(100 * G), gate: "1-1" });
    expect(w.get(`${ASK_PREFIX}1-1`)).toMatchObject({ status: "admitted", judged: "1", arrival: "1" });
    expect(passAsk(w, `${ASK_PREFIX}1-1`)).toBeNull();
  });

  test("a crowded ask waits naming the reason; a nested ask answers inside its ancestor's hold", () => {
    const w = mapWiki();
    w.put(ask("1-1", { "c-free": String(42 * G) })); passAsk(w, `${ASK_PREFIX}1-1`);
    w.put(ask("2-2", { "c-free": String(42 * G) }));
    expect(passAsk(w, `${ASK_PREFIX}2-2`)).toBe("waiting");
    expect(w.get(`${ASK_PREFIX}2-2`)?.["reason"]).toMatch(/past the 35\.00G floor/);
    w.put(ask("3-3", { ancestry: "9-9 1-1" }));
    expect(passAsk(w, `${ASK_PREFIX}3-3`)).toBe("inside");
    expect(w.get(`${ASK_PREFIX}3-3`)?.["inside-of"]).toBe("1-1");
    expect(w.get(`${HOLD_PREFIX}3-3`)).toBeUndefined();
  });

  test("a load waiter engages the band: a fresh ask inside it waits too, and both re-admit once the load falls below its lower edge", () => {
    const w = mapWiki();
    w.put(ask("1-1")); passAsk(w, `${ASK_PREFIX}1-1`);
    w.put(ask("2-2", { load: "8.5" }));
    expect(passAsk(w, `${ASK_PREFIX}2-2`)).toBe("waiting");
    expect(w.get(`${ASK_PREFIX}2-2`)?.["waits-on"]).toBe("load");
    w.put(ask("3-3", { load: "7.5" })); // under the 8 cores, inside the band
    expect(passAsk(w, `${ASK_PREFIX}3-3`)).toBe("waiting");
    w.put(ask("2-2", { load: "5.9", asked: "2" }));
    expect(passAsk(w, `${ASK_PREFIX}2-2`)).toBe("admitted");
  });

  test("the config record shadows the defaults", () => {
    const w = mapWiki();
    w.put({ title: FLOOR_CONFIG, "disk-min-c-gb": "40" });
    w.put(ask("1-1", { "c-free": String(46 * G) })); passAsk(w, `${ASK_PREFIX}1-1`);
    w.put(ask("2-2", { "c-free": String(46 * G) }));
    // 46 - 4 - 4 = 38: the default 35G floor would admit it, the shadowed 40G floor holds it waiting.
    expect(passAsk(w, `${ASK_PREFIX}2-2`)).toBe("waiting");
    expect(w.get(`${ASK_PREFIX}2-2`)?.["reason"]).toMatch(/past the 40\.00G floor/);
  });

  test("a finished run folds into last/<holder> and leaves no hold or ask; a hold leaving wakes the waiters oldest first", () => {
    const w = mapWiki();
    w.put(ask("1-1", { holder: "lares-alpha#00001", "c-free": String(42 * G) })); passAsk(w, `${ASK_PREFIX}1-1`);
    w.put(ask("3-3", { "c-free": String(42 * G) })); passAsk(w, `${ASK_PREFIX}3-3`);
    w.put(ask("2-2", { "c-free": String(42 * G) })); passAsk(w, `${ASK_PREFIX}2-2`);
    w.put({ ...w.get(`${ASK_PREFIX}1-1`)!, done: "1", code: "0", verdict: "GREEN", "wrote-bytes": "10", "c-drop-bytes": "20" });
    floorPass(w, [`${ASK_PREFIX}1-1`]);
    expect(w.get(`${HOLD_PREFIX}1-1`)).toBeUndefined();
    expect(w.get(`${ASK_PREFIX}1-1`)).toBeUndefined();
    expect(w.get(lastTitle("lares-alpha#00001"))).toMatchObject({ verdict: "GREEN", code: "0", "c-drop-bytes": "20", command: "pnpm build" });
    expect(lastTitle("lares-alpha#00001")).toMatch(/last\/lares-alpha%2300001$/);
    expect(w.get(`${ASK_PREFIX}3-3`)?.["readmit"]).toBe("1");
    expect(w.get(`${ASK_PREFIX}2-2`)?.["readmit"]).toBe("1");
    expect(readmit(w)).toEqual([`${ASK_PREFIX}3-3`, `${ASK_PREFIX}2-2`]);
  });

  test("a waiter re-asking with fresh facts judges again and admits once the bytes free", () => {
    const w = mapWiki();
    w.put(ask("1-1", { "c-free": String(42 * G) })); passAsk(w, `${ASK_PREFIX}1-1`);
    w.put(ask("2-2", { "c-free": String(42 * G) })); passAsk(w, `${ASK_PREFIX}2-2`);
    w.put({ ...w.get(`${ASK_PREFIX}2-2`)!, "c-free": String(60 * G), asked: "2" });
    expect(passAsk(w, `${ASK_PREFIX}2-2`)).toBe("admitted");
  });

  test("a gone gate's hold sweeps at the next ask, its last/ reading GONE", () => {
    const w = mapWiki();
    w.put(ask("1-1", { holder: "lost" })); passAsk(w, `${ASK_PREFIX}1-1`);
    w.put(ask("2-2", { gone: "1-1" }));
    expect(passAsk(w, `${ASK_PREFIX}2-2`)).toBe("admitted");
    expect(w.get(`${HOLD_PREFIX}1-1`)).toBeUndefined();
    expect(w.get(lastTitle("lost"))?.["verdict"]).toBe("GONE");
  });
});

describe("kilo's floor pass", () => {
  function fakeTw5(): FloorTw5Wiki & { fire(titles: string[]): void; readonly store: Map<string, Record<string, unknown>> } {
    const store = new Map<string, Record<string, unknown>>();
    const hearers: ((c: Record<string, unknown>) => void)[] = [];
    return {
      store,
      getTiddler: (t) => (store.has(t) ? { fields: store.get(t)! } : undefined),
      addTiddler: (f) => { store.set(String(f["title"]), f); },
      deleteTiddler: (t) => { store.delete(t); },
      filterTiddlers: (f) => { const p = /^\[prefix\[(.*)\]sort\[title\]\]$/.exec(f)?.[1]; return p === undefined ? [] : [...store.keys()].filter((t) => t.startsWith(p)).sort(); },
      addEventListener: (_type, fn) => { hearers.push(fn); },
      fire: (titles) => { for (const h of hearers) h(Object.fromEntries(titles.map((t) => [t, { modified: true }]))); },
    };
  }

  const stand = (tw: FloorTw5Wiki, judge = true) => standKilo(tw as unknown as KiloTw5Wiki, { floorJudge: () => judge });
  test("a change to an ask judges it; a change elsewhere moves nothing; the readmit counter wakes the waiters", () => {
    const tw = fakeTw5();
    tw.store.set(KILO_POINTER, { title: KILO_POINTER, kumu: "kilo", passes: "floor" });
    stand(tw);
    tw.addTiddler({ ...ask("1-1", { "c-free": String(42 * G) }) });
    tw.fire([`${ASK_PREFIX}1-1`, "$:/StoryList"]);
    expect(tw.store.get(`${HOLD_PREFIX}1-1`)).toBeDefined();
    tw.addTiddler({ ...ask("2-2", { "c-free": String(42 * G) }) });
    tw.fire([`${ASK_PREFIX}2-2`]);
    expect(tw.store.get(`${ASK_PREFIX}2-2`)?.["status"]).toBe("waiting");
    tw.fire([READMIT_STATE]);
    expect(tw.store.get(`${ASK_PREFIX}2-2`)?.["readmit"]).toBe("1");
    expect(ledgerWikiOf(tw).titles(HOLD_PREFIX)).toEqual([`${HOLD_PREFIX}1-1`]);
  });
  // kilo#/passes: the pointer names the pass and the grant picks the one judge; either alone judges nothing.
  test("a pointer naming floor with no grant, or a grant with a pointer naming no floor, leaves an ask unjudged", () => {
    for (const [passes, judge] of [["floor", false], ["placement", true]] as const) {
      const tw = fakeTw5();
      tw.store.set(KILO_POINTER, { title: KILO_POINTER, kumu: "kilo", passes });
      stand(tw, judge);
      tw.addTiddler({ ...ask("1-1", { "c-free": String(42 * G) }) });
      tw.fire([`${ASK_PREFIX}1-1`]);
      expect(tw.store.get(`${ASK_PREFIX}1-1`)?.["status"]).toBeUndefined();
      expect(tw.store.get(`${HOLD_PREFIX}1-1`)).toBeUndefined();
    }
  });
});
