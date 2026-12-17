/**
 * compact-pass — AGATHODAEMON READS THE LOAD BILL AND ASKS THE COMPACTION HAND, BAG BY BAG.
 *
 *   P1  a bag past the line stands ONE proposal in the one msg shape, breathing `ask`, naming the hand's act
 *   P2  a bag under the line, and a document no bag names, stand no proposal; the kulana names each
 *   P3  a sealed bag's proposal stands refused by name (`bag-compact-sealed`) and asks no hand
 *   P4  the same bill writes nothing, and a hand's answer stands; a heavier bill rewrites the proposal and asks again
 *   P5  a proposal leaves once its bag reads under the line (a granted compaction's next boot)
 *   P6  a bag's heaviest document carries its bill
 *   P7  the vessel's book lands one fact per document through its door, latest reading first, and holds what the door refused
 *   P8  kilo wakes the pass only where the pointer names `compact`, on a bill fact moving
 *   P9  a load that raised the engine past the byte line asks the hand under the operation line; a daemon device slot the bill
 *       reads sealed asks the hand (it cuts through its naming in the vessel state), where a sealed catalog bag stands refused
 */
import { describe, expect, it } from "vitest";
import { LOAD_BILL, loadBillBook, loadBillFact, type BillLand } from "@lararium/mesh/load-bill";
import {
  COMPACT_FROM, COMPACT_KULANA, COMPACT_LINE_OPS, COMPACT_PASS, COMPACT_PLACE, COMPACT_PROPOSAL, COMPACT_SEALED,
  COMPACT_LINE_BYTES, DEVICE_SLOT_PREFIX, compactPass, compactProposalTitle, type CompactWiki,
} from "../src/compact-pass.js";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { DAEMON_SLOT_PREFIX } from "@lararium/mesh/device-daemon-docs";
import { standKilo, type KiloTw5Wiki } from "../src/modules/kilo.js";
import { KILO_POINTER } from "../src/kilo-place.js";

const HEAVY = "lar:///ha.ka.ba/bags/daemon-heavy";
const LIGHT = "lar:///ha.ka.ba/bags/light";
const SEALED = "lar:///ha.ka.ba/bags/sealed-one";

function mapWiki(seed: Record<string, string>[] = []): CompactWiki & { held: Map<string, Record<string, string>>; writes: () => number } {
  const held = new Map(seed.map((f) => [f["title"]!, { ...f }]));
  let writes = 0;
  return {
    held, writes: () => writes,
    get: (t) => held.get(t),
    put: (f) => { writes++; held.set(f["title"]!, { ...f }); },
    remove: (t) => { writes++; held.delete(t); },
    titles: (p) => [...held.keys()].filter((t) => t.startsWith(p)).sort(),
  };
}

const fact = (document: string, bag: string | null, ops: number, sealed: boolean | null = false): Record<string, string> =>
  loadBillFact({ documentId: document, ops, changes: Math.round(ops / 100), loadMs: 0, engineBytes: ops * 124, raisedBytes: 0 }, { bag, sealed });

describe("the compaction pass proposes, bag by bag, from the bill", () => {
  it("P1 — a bag past the line stands one proposal in the one msg shape, asking the hand", () => {
    const wiki = mapWiki([fact("docHeavy", HEAVY, 3_000_000)]);
    const out = compactPass(wiki);
    const p = wiki.get(compactProposalTitle(HEAVY))!;
    expect(out.proposals).toHaveLength(1);
    expect(p["title"]!.startsWith(COMPACT_PROPOSAL)).toBe(true);
    expect(p).toMatchObject({
      "msg-to": HEAVY, "msg-from": COMPACT_FROM, "caused-by": "docHeavy@3000000", listenable: "load-bill", subscribable: "compact",
      place: COMPACT_PLACE, breath: "ask", asked: "docHeavy@3000000", hand: `lares bag compact ${HEAVY}`, line: String(COMPACT_LINE_OPS),
    });
    expect(wiki.get(COMPACT_KULANA)!["text"]).toContain(`\`${HEAVY}\`: 3,000,000 ops`);
  });

  it("P2 — a bag under the line and a document no bag names stand no proposal; the kulana names each", () => {
    const wiki = mapWiki([fact("docLight", LIGHT, 300_000), fact("docLoose", null, 5_000_000)]);
    expect(compactPass(wiki).proposals).toEqual([]);
    expect(wiki.titles(COMPACT_PROPOSAL)).toEqual([]);
    const kulana = wiki.get(COMPACT_KULANA)!["text"]!;
    expect(kulana).toContain(`\`${LIGHT}\`: 300,000 ops`);
    expect(kulana).toContain("under the line");
    expect(kulana).toContain("docLoose");
    expect(kulana).toContain("no bag names it");
  });

  it("P3 — a sealed bag's proposal stands refused by name and asks no hand", () => {
    const wiki = mapWiki([fact("docSealed", SEALED, 2_000_000, true)]);
    compactPass(wiki);
    const p = wiki.get(compactProposalTitle(SEALED))!;
    expect(p["breath"]).toBe("refused");
    expect(p["refused"]).toBe(COMPACT_SEALED);
    expect(p["asked"]).toBeUndefined();
    expect(p["hand"]).toBeUndefined();
    expect(wiki.get(COMPACT_KULANA)!["text"]).toContain(`refused \`${COMPACT_SEALED}\``);
  });

  it("P4 — the same bill writes nothing and a hand's answer stands; a heavier bill asks again", () => {
    const wiki = mapWiki([fact("docHeavy", HEAVY, 3_000_000)]);
    compactPass(wiki);
    const title = compactProposalTitle(HEAVY);
    wiki.put({ ...wiki.get(title)!, answer: "held the operator weighs it" });
    const writes = wiki.writes();
    expect(compactPass(wiki).wrote).toEqual([]);
    expect(wiki.writes()).toBe(writes);
    expect(wiki.get(title)!["answer"]).toBe("held the operator weighs it");
    wiki.put(fact("docHeavy", HEAVY, 3_500_000));
    expect(compactPass(wiki).wrote).toContain(title);
    expect(wiki.get(title)!["caused-by"]).toBe("docHeavy@3500000");
    expect(wiki.get(title)!["answer"]).toBeUndefined();
  });

  it("P5 — a proposal leaves once its bag reads under the line", () => {
    const wiki = mapWiki([fact("docHeavy", HEAVY, 3_000_000)]);
    compactPass(wiki);
    // The granted compaction repoints the bag; the next boot's meter reads its minted document at a scalar's ops.
    wiki.remove(`${LOAD_BILL}docHeavy`);
    wiki.put(fact("docMinted", HEAVY, 4_000));
    const out = compactPass(wiki);
    expect(out.removed).toEqual([compactProposalTitle(HEAVY)]);
    expect(wiki.get(COMPACT_KULANA)!["text"]).toContain(`\`${HEAVY}\`: 4,000 ops`);
  });

  it("P6 — a bag's heaviest document carries its bill", () => {
    const wiki = mapWiki([fact("docSmall", HEAVY, 1_200_000), fact("docBig", HEAVY, 2_400_000)]);
    compactPass(wiki);
    expect(wiki.get(compactProposalTitle(HEAVY))!["caused-by"]).toBe("docBig@2400000");
  });
});

describe("the vessel's book lands the bill", () => {
  const reading = (documentId: string, ops: number) => ({ documentId, ops, changes: 1, loadMs: 0, engineBytes: null, raisedBytes: null });

  it("P7 — one fact per document through the door, the latest reading, and a refused landing waits for the next bind", async () => {
    const landed: Record<string, string>[] = [];
    let refuse = true;
    const door: BillLand = async (v) => { if (refuse) throw new Error("herm not standing"); landed.push(v.args); };
    const lines: string[] = [];
    const book = loadBillBook({ place: (id) => ({ bag: id === "d1" ? HEAVY : null, sealed: id === "d1" ? false : null }), log: (l) => lines.push(l) });
    book.hear(reading("d1", 10));
    book.hear(reading("d1", 20));
    book.hear(reading("d2", 5));
    expect(book.owed().sort()).toEqual(["d1", "d2"]);
    await book.bind(door);
    expect(landed).toEqual([]);
    expect(lines[0]).toContain("waits: herm not standing");
    refuse = false;
    await book.bind(door);
    expect(book.owed()).toEqual([]);
    expect(landed.map((f) => `${f["document"]}:${f["ops"]}:${f["bag"]}:${f["sealed"]}`)).toEqual([`d1:20:${HEAVY}:no`, "d2:5::"]);
    expect(landed[0]!["title"]).toBe(`${LOAD_BILL}d1`);
  });
});

describe("kilo wakes the compaction pass only where its pointer names it", () => {
  function tw5(seed: Record<string, string>[]): KiloTw5Wiki & { fire: (titles: string[]) => void; has: (t: string) => boolean } {
    const held = new Map(seed.map((f) => [f["title"]!, { ...f }]));
    let listener: (c: Record<string, unknown>) => void = () => {};
    return {
      getTiddler: (t) => (held.has(t) ? { fields: held.get(t)! } : undefined),
      addTiddler: (f) => { held.set(String(f["title"]), Object.fromEntries(Object.entries(f).map(([k, v]) => [k, String(v)]))); },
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
  const heavy = fact("docHeavy", HEAVY, 3_000_000);

  it("P8 — a herm pointer naming compact proposes as the bill lands; a pointer naming none writes nothing", () => {
    const named = tw5([{ title: KILO_POINTER, passes: `placement ${COMPACT_PASS}` }, heavy]);
    standKilo(named)({ [heavy["title"]!]: { modified: true } });
    expect(named.has(compactProposalTitle(HEAVY))).toBe(true);
    const unnamed = tw5([{ title: KILO_POINTER, passes: "placement pulama" }, heavy]);
    standKilo(unnamed)({ [heavy["title"]!]: { modified: true } });
    expect(unnamed.has(compactProposalTitle(HEAVY))).toBe(false);
    expect(unnamed.has(COMPACT_KULANA)).toBe(false);
  });

  it("P9 — a load past the byte line asks under the op line; a sealed device slot asks, a sealed catalog bag refuses", () => {
    const SLOT = wikiSlotUri("daemon", "working");
    // The live reading: 882,825 ops raised the engine 3,023 MB.
    const raised = (document: string, bag: string, sealed: boolean): Record<string, string> =>
      loadBillFact({ documentId: document, ops: 882_825, changes: 5_107, loadMs: 0, engineBytes: 3077 * 1048576, raisedBytes: 3023 * 1048576 }, { bag, sealed });
    const wiki = mapWiki([raised("aC6pi6TJ1ZNx", SLOT, true), raised("docSealed", SEALED, true)]);
    expect(882_825 < COMPACT_LINE_OPS && 3023 * 1048576 >= COMPACT_LINE_BYTES).toBe(true);
    compactPass(wiki);
    expect(wiki.get(compactProposalTitle(SLOT))).toMatchObject({ breath: "ask", hand: `lares bag compact ${SLOT}`, "raised-bytes": String(3023 * 1048576) });
    expect(wiki.get(compactProposalTitle(SLOT))!["why"]).toContain("raised the engine 3,023 MB");
    expect(wiki.get(compactProposalTitle(SEALED))).toMatchObject({ breath: "refused", refused: COMPACT_SEALED });
    expect(wiki.get(COMPACT_KULANA)!["text"]).toContain("cut it through its naming in the vessel state");
    expect(DEVICE_SLOT_PREFIX).toBe(DAEMON_SLOT_PREFIX);
    // Two wikis' slots of one kind stand two proposals.
    expect(compactProposalTitle(SLOT)).not.toBe(compactProposalTitle(wikiSlotUri("forge", "working")));
    expect(compactProposalTitle(HEAVY)).toBe(`${COMPACT_PROPOSAL}daemon-heavy`);
  });
});
