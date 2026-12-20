import { describe, expect, it } from "vitest";
import { boardLinesOf, boardText, leiBoardLines, leiBoardVerb, leiKey, PULAMA_BOARD, type LeiShowLine } from "@lararium/mesh/pulama-board";
import { LEI_KAIROS, PULAMA_HAND, PULAMA_LEI, PULAMA_PASS, PULAMA_SHRINE, leiViews, pulamaPass, pulamaWakes, type PulamaWiki } from "../src/pulama-pass.js";
import { standKilo, type KiloTw5Wiki } from "../src/modules/kilo.js";
import { KILO_POINTER } from "../src/kilo-place.js";

const TIP_A = "a".repeat(64), TIP_B = "b".repeat(64);
const show = (...lines: LeiShowLine[]): LeiShowLine[] => lines;
const kukulu: LeiShowLine = { rite: "kukulu", branch: "main", lei: { standing: true, reach: "wide", returnsLeft: 3, after: TIP_A } };
const push: LeiShowLine = { rite: "push", branch: "develop", lei: { standing: true, reach: "head", returnsLeft: 1, after: TIP_B } };

function mapWiki(seed: Record<string, Record<string, string>> = {}): PulamaWiki & { held: Map<string, Record<string, string>>; writes: () => number } {
  const held = new Map(Object.entries(seed).map(([t, f]) => [t, { ...f, title: t }]));
  let writes = 0;
  return {
    held, writes: () => writes,
    get: (t) => held.get(t),
    put: (f) => { writes++; held.set(f["title"]!, { ...f, title: f["title"]! }); },
    remove: (t) => { writes++; held.delete(t); },
    titles: (p) => [...held.keys()].filter((t) => t.startsWith(p)).sort(),
  };
}
const land = (wiki: PulamaWiki, verb: ReturnType<typeof leiBoardVerb>): void => wiki.put(verb.args);

describe("the lei board crosses in house terms", () => {
  it("names only live lei, keyed by a hash: no cid, head or signature crosses", () => {
    const spent: LeiShowLine = { rite: "keep", branch: "x", lei: { standing: true, reach: "wide", returnsLeft: 0, after: TIP_A } };
    const fallen: LeiShowLine = { rite: "push", branch: "y", lei: { standing: false } };
    const lines = leiBoardLines(1, show(kukulu, push, spent, fallen));
    expect(lines.map((l) => `${l.rite}/${l.branch}/${l.reach}/${l.left}`).sort()).toEqual(["kukulu/main/wide/3", "push/develop/head/1"]);
    const verb = leiBoardVerb(1, show(kukulu, push), "lei-kui", "hand");
    expect(verb).toMatchObject({ verb: "tiddler-put", requestedBy: "pulama", args: { title: `${PULAMA_BOARD}h1`, face: "1", "caused-by": "lei-kui", giver: "hand", lent: "2", kairos: "lei-act" } });
    expect(JSON.stringify(verb)).not.toContain(TIP_A);
    expect(boardLinesOf(verb.args["text"])).toEqual(lines);
    // the key hashes the face too: the same line on another face rides its own key
    expect(leiKey(1, "kukulu", "main", TIP_A)).not.toBe(leiKey(2, "kukulu", "main", TIP_A));
  });
});

describe("pulama pass: one view per live lei, burned at its kairos", () => {
  it("stands each live lei's view in the one msg shape, and a still pass writes nothing", () => {
    const wiki = mapWiki();
    land(wiki, leiBoardVerb(1, show(kukulu, push), "lei-kui", "pulama"));
    const titles = pulamaPass(wiki);
    expect(titles).toHaveLength(2);
    const view = wiki.get(`${PULAMA_LEI}${leiKey(1, "kukulu", "main", TIP_A)}`)!;
    expect(view).toMatchObject({ state: "lent", face: "1", rite: "kukulu", branch: "main", reach: "wide", "returns-left": "3", giver: "pulama",
      "msg-from": PULAMA_HAND, "msg-to": PULAMA_SHRINE, listenable: "lei-strung", subscribable: "unstring", place: "pulama-keeper", kairos: LEI_KAIROS });
    expect(view["caused-by"]).toBe(`h1/kukulu/main@${leiKey(1, "kukulu", "main", TIP_A)}`);
    expect(view["yin"]).toMatch(/burns this view/);
    const before = wiki.writes();
    pulamaPass(wiki);
    expect(wiki.writes()).toBe(before);
  });

  it("burns a view when its lei unstrings or spends, and every view when the board leaves", () => {
    const wiki = mapWiki();
    land(wiki, leiBoardVerb(1, show(kukulu, push), "lei-kui", "hand"));
    pulamaPass(wiki);
    // the push lei unstrings: the next board names the kukulu lei alone
    land(wiki, leiBoardVerb(1, show(kukulu, { ...push, lei: { ...push.lei, returnsLeft: 0 } }), "lei-unstring", "hand"));
    pulamaPass(wiki);
    expect(wiki.titles(PULAMA_LEI)).toEqual([`${PULAMA_LEI}${leiKey(1, "kukulu", "main", TIP_A)}`]);
    // a return spends: the view moves in place, never a second record
    land(wiki, leiBoardVerb(1, show({ ...kukulu, lei: { ...kukulu.lei, returnsLeft: 2 } }), "lei-kui", "pulama"));
    pulamaPass(wiki);
    expect(wiki.titles(PULAMA_LEI)).toHaveLength(1);
    // the giver the view first heard stays
    expect(wiki.get(wiki.titles(PULAMA_LEI)[0]!)).toMatchObject({ "returns-left": "2", giver: "hand" });
    wiki.remove(`${PULAMA_BOARD}h1`);
    pulamaPass(wiki);
    expect(wiki.titles(PULAMA_LEI)).toEqual([]);
  });
});

describe("kilo wakes the pulama pass only where its pointer names it", () => {
  function tw5(seed: Record<string, Record<string, string>>): KiloTw5Wiki & { fire: (titles: string[]) => void; has: (t: string) => boolean } {
    const held = new Map(Object.entries(seed).map(([t, f]) => [t, { ...f, title: t }]));
    let listener: (c: Record<string, unknown>) => void = () => {};
    return {
      getTiddler: (t) => (held.has(t) ? { fields: held.get(t)! } : undefined),
      addTiddler: (f) => { held.set(String(f["title"]), { ...Object.fromEntries(Object.entries(f).map(([k, v]) => [k, String(v)])), title: String(f["title"]) }); },
      deleteTiddler: (t) => { held.delete(t); },
      filterTiddlers: (filter) => {
        const m = /^\[prefix\[(.*)\]sort\[title\]\]$/.exec(filter);
        return m ? [...held.keys()].filter((t) => t.startsWith(m[1]!)).sort() : [];
      },
      addEventListener: (_type, fn) => { listener = fn; },
      fire: (titles) => listener(Object.fromEntries(titles.map((t) => [t, { modified: true }]))),
      has: (t) => held.has(t),
    };
  }
  const board = leiBoardVerb(0, show(kukulu), "lei-kui", "hand").args;
  const view = `${PULAMA_LEI}${leiKey(0, "kukulu", "main", TIP_A)}`;

  it("a herm pointer naming pulama derives the view as the board lands", () => {
    const wiki = tw5({ [KILO_POINTER]: { passes: `placement proposals ${PULAMA_PASS}` }, [board["title"]!]: board });
    expect(pulamaWakes({ get: (t) => wiki.getTiddler(t)?.fields as Record<string, string> | undefined })).toBe(true);
    const hear = standKilo(wiki);
    hear({ [board["title"]!]: { modified: true } });
    expect(wiki.has(view)).toBe(true);
  });

  it("a pointer naming no pulama writes no view", () => {
    const wiki = tw5({ [KILO_POINTER]: { passes: "placement talos" }, [board["title"]!]: board });
    const hear = standKilo(wiki);
    hear({ [board["title"]!]: { modified: true } });
    expect(wiki.has(view)).toBe(false);
  });
});

it("a standing keep lei rides the board with no count, and its view says a hand ends it", () => {
  const lines = leiBoardLines(0, [{ rite: "keep", branch: "backup", lei: { standing: true, reach: "standing", returnsLeft: null, after: "a".repeat(64) } }]);
  expect(lines).toMatchObject([{ rite: "keep", reach: "standing", left: null }]);
  expect(boardLinesOf(boardText(lines))).toEqual(lines);
  expect(boardLinesOf(boardText(lines).replace(/-$/, "3"))).toEqual([]);
  const board = { title: `${PULAMA_BOARD}h0`, face: "0", text: boardText(lines) };
  const [view] = [...leiViews({ get: (t) => (t === board.title ? board : undefined), titles: (x) => (board.title.startsWith(x) ? [board.title] : []) }).values()];
  expect(view).toMatchObject({ reach: "standing", "returns-left": "standing" });
  expect(view!["text"]).toContain("until a hand unstrings it");
});
