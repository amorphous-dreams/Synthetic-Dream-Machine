/**
 * oracle-record — the cast as the record of one consultation, its slots read from canon: the lines of
 * api/pono/oracle-record#/record name each slot, its order and its fill; the ask's pointers and uncertainty fill #/ground and
 * #/question; the throw fills #/figure and every reading (each distinct text quoted once, every source's credit beneath it)
 * fills #/readings. No slot name lives in the module: these
 * tests read the canon file itself.
 */
import { readdirSync, readFileSync } from "node:fs";
import { describe, test, expect } from "vitest";
import { castFromCoins, ORACLE_THROW_STANDS } from "../src/oracle-cast.js";
import {
  CAST_MEME_TAGS, ORACLE_AFFORDANCE, ORACLE_CARRIER, castMemeBody, castMeta, fillRecord, kaheaTarget, recordOfRungs, recordSlots, parseHasLines, quotedReadings, readingsText,
  type CastReading,
} from "../src/oracle-record.js";

/** A canon file: `afford/<bearing>.mem` names a carrier, which rests at its bearing at the bag's top; any other path rests under `ha.ka.ba/lares/`. */
const canon = (rel: string): string => readFileSync(new URL(rel.startsWith("afford/") ? `../../../bags/lares/${rel.slice("afford/".length)}` : `../../../bags/lares/ha.ka.ba/lares/${rel}`, import.meta.url), "utf8");
const RECORD_LAW = canon("api/pono/oracle-record.mem");
const CARRIER = canon("afford/library.oracle.speaks.mem");

/** The text of one ahu slot of a canon file, up to its own closer. */
function slotOf(text: string, slot: string): string {
  const open = text.indexOf(`<<~ ahu slot=\`${slot}\`>>`);
  expect(open).toBeGreaterThanOrEqual(0);
  return text.slice(open, text.indexOf("<<~/ahu>>", open));
}

const AT = "2026-11-26T10:00:00.000Z";
const CAST = castFromCoins([8, 8, 9, 6, 8, 8], { caster: "lares-alpha#00003", at: AT });
const PROSE = "First paragraph of the reading.\n\nSecond paragraph, longer.";
const READINGS: CastReading[] = [
  { title: "lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-15", caption: "15. Turn Me On", text: `! ䷎ 15\n\n${PROSE}`, attribution: "DOA", license: "Kopyleft" },
  { title: "lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-15", caption: "15. Turn Me On", text: `! ䷎ 15\n\n${PROSE}`, attribution: "e-jing", license: "(K)opyLeft" },
  { title: "lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-16", absent: true },
];
const SLOTS = recordSlots(parseHasLines(slotOf(RECORD_LAW, "#/record")));

describe("oracle-record", () => {
  test("the carrier's #/record calls the procedure's own slot by kahea, and the canon lines name the consultation's four slots, no phase claimed", () => {
    expect(kaheaTarget(slotOf(CARRIER, "#/record"))).toEqual({ uri: "lar:///ha.ka.ba/lares/api/pono/oracle-record", slot: "#/record" });
    expect(SLOTS.map((s) => [s.name, s.fills])).toEqual([
      ["#/ground", "ground"],
      ["#/question", "uncertain"],
      ["#/figure", "figure"],
      ["#/readings", "readings"],
    ]);
    expect(RECORD_LAW).not.toMatch(/name=`#\/(observe|orient|decide|act|hooko)`/);
  });

  test("a has line reads its bracketed values whole and its tagline after the tilde", () => {
    const [line] = parseHasLines("<<has entity=`arg` name=`asking` params=`takes/words cure/[[a b c]] ~ the query, named first`>>");
    expect(line).toEqual({ entity: "arg", name: "asking", params: { takes: "words", cure: "a b c" }, tagline: "the query, named first" });
  });

  test("the ask fills ground and question, the house fills figure and readings, and every slot holds the house's own words", () => {
    const filled = fillRecord(SLOTS, { ground: ["lar:///x/y", "spirit/lane"], uncertain: "two leans, neither grounded", asking: "which lane first?", cast: CAST, readings: READINGS });
    expect(filled.map((f) => f.slot)).toEqual(["#/ground", "#/question", "#/figure", "#/readings"]);
    expect(filled.some((f) => f.text.includes("owed"))).toBe(false);
    expect(filled[0]!.text).toBe("* lar:///x/y\n* spirit/lane");
    expect(filled[1]!.text).toContain("two leans, neither grounded");
    expect(filled[1]!.text).toContain("which lane first?");
    const figure = filled[2]!.text;
    expect(figure).toContain("changing: 3, 4");
    expect(figure).toContain("operator:three-coins");
    expect(figure).toContain("testimony");
  });

  test("a bare ask leaves ground and question out of the record; the figure and readings still land", () => {
    const filled = fillRecord(SLOTS, { ground: [], uncertain: "", asking: "", cast: CAST, readings: [] });
    expect(filled.map((f) => f.slot)).toEqual(["#/figure", "#/readings"]);
    expect(filled[1]!.text).toContain("no reading answered");
  });

  test("a reading two sources carry alike quotes once, with EVERY source's credit, and an absent one stays named", () => {
    const q = quotedReadings(READINGS);
    expect(q).toHaveLength(1);
    expect(q[0]!.credits).toEqual(["DOA · Kopyleft", "e-jing · (K)opyLeft"]);
    // THE CAST POINTS AT THE LIBRARY: no reading's prose or credit copies into the cast; each rides a transclusion.
    const t = readingsText(READINGS);
    const doa = "lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-15";
    const ejing = "lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-15";
    expect(t).not.toContain("Second paragraph");
    expect(t).not.toContain("Kopyleft");
    expect(t.split("#/reading}}").length - 1).toBe(1);
    expect(t).toContain(`{{${doa}#/reading}}`);
    expect(t).toContain(`''{{${doa}!!caption}}''`);
    expect(t).toContain(`//{{${doa}!!attribution}} · {{${doa}!!license}}//`);
    expect(t).toContain(`//{{${ejing}!!attribution}} · {{${ejing}!!license}}//`);
    expect(t).toContain("this wiki holds none of: lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-16");
  });

  test("the meme body carries the cast's facts as meta, tags the address, and opens one slot per canon line", () => {
    const title = "lar:///ha.ka.ba/lares/oracle/casts/asked-0123456789abcdef";
    const meta = castMeta(CAST, { title, intent: "i".repeat(64), asking: "which lane first?", uncertain: "two leans", ground: ["a", "b"] });
    expect(meta).toMatchObject({ lines: "8 8 9 6 8 8", caster: "lares-alpha#00003", "cast-at": AT, uncertain: "two leans", ground: "a b", asking: "which lane first?" });
    expect(meta["text"]).toBeUndefined();
    const body = castMemeBody({ title, meta, cast: CAST, slots: fillRecord(SLOTS, { ground: ["a"], uncertain: "u", asking: "q", cast: CAST, readings: [] }) });
    expect(body.startsWith("```toml meta\n")).toBe(true);
    expect(body).toContain(`uri-path = "ha.ka.ba/lares/oracle/casts/asked-0123456789abcdef"`);
    expect(body).toContain(`tags = [${CAST_MEME_TAGS.map((t) => JSON.stringify(t)).join(", ")}]`);
    expect(CAST_MEME_TAGS).toContain(ORACLE_AFFORDANCE);
    expect(body).toContain(ORACLE_THROW_STANDS);
    expect(SLOTS.map((s) => body.indexOf(`<<~ ahu slot=\`${s.name}\`>>`))).toEqual([...SLOTS.map((s) => body.indexOf(`<<~ ahu slot=\`${s.name}\`>>`))].sort((a, b) => a - b));
    expect(SLOTS.every((s) => body.includes(`<<~ ahu slot=\`${s.name}\`>>`))).toBe(true);
    expect(() => castMemeBody({ title: "casts/x", meta, cast: CAST, slots: [] })).toThrow(/lar:\/\/\//);
  });

  test("no unfold axis survives: the module exports no unfold word, and its slots come from canon lines alone", async () => {
    const mod = await import("../src/oracle-record.js") as Record<string, unknown>;
    expect(Object.keys(mod).filter((k) => /unfold|ENVELOPE/i.test(k))).toEqual([]);
    const meta = castMeta(CAST, { title: "lar:///ha.ka.ba/lares/oracle/casts/x", intent: "i".repeat(64), asking: "q", ground: [] });
    expect(() => castMemeBody({ title: "casts/x", meta, cast: CAST, slots: [] })).toThrow();
  });

  test("the carrier tags its address beside the affordance type, and every afford record carries its own address", () => {
    const meta = (key: string): string | undefined => new RegExp(`^${key}\\s*=\\s*"([^"]*)"`, "m").exec(CARRIER)?.[1];
    expect(meta("title")).toBe(ORACLE_CARRIER);
    expect(ORACLE_CARRIER.endsWith(ORACLE_AFFORDANCE.replace("lar:///", "/"))).toBe(true);
    expect(CARRIER).toMatch(/^tags\s*=\s*\["lar:\/\/\/ha\.ka\.ba\/lares\/api"(, "candidate")?\]/m);
    // CONTROL: an afford record forwards nowhere; a rename moves the carrier whole and sweeps every reference.
    const afford = new URL("../../../bags/lares/", import.meta.url);
    const aliases = readdirSync(afford).filter((f) => f.endsWith(".mem") && /^alias-from\s*=/m.test(readFileSync(new URL(f, afford), "utf8")));
    expect(aliases).toEqual([]);
  });
});

describe("the loop reads the stack first, the pack the floor (`recordOfRungs`)", () => {
  const LAW_LINES = slotOf(RECORD_LAW, "#/record");
  const PACKED = LAW_LINES.split("\n").map((l) => l.trim()).filter((l) => l.startsWith("<<has "));
  const FLOOR = { text: PACKED.join("\n"), receipt: { carrier: `${ORACLE_CARRIER}#/record`, bag: "pack", base: "sha256-floor" } };
  const WITNESS = "<<has entity=`slot` name=`#/witness` params=`fills/ground ~ the pointers a working layer re-reads`>>";

  test("RED: a working-layer `#/record` line changes the act record's slots, and the receipt names the working bag", () => {
    const stack = { text: `${LAW_LINES}\n${WITNESS}`, receipt: { carrier: "lar:///library.oracle.speaks#/record", bag: "daemon-working", base: "sha256-work" } };
    const read = recordOfRungs([stack, FLOOR])!;
    expect(read.slots.map((s) => s.name)).toEqual([...SLOTS.map((s) => s.name), "#/witness"]);
    expect(read.receipt).toEqual(stack.receipt);
    const title = "lar:///ha.ka.ba/lares/oracle/casts/asked-0123456789abcdef";
    const meta = castMeta(CAST, { title, intent: "i".repeat(64), asking: "q" });
    const body = castMemeBody({ title, meta, cast: CAST, slots: fillRecord(read.slots, { ground: ["lar:///x/y"], uncertain: "", asking: "q", cast: CAST, readings: [] }) });
    expect(body).toContain("<<~ ahu slot=`#/witness`>>");
    expect(body).not.toContain("owed");
  });

  test("RED: a stack whose carrier answers no lines falls to the pack's floor, whose receipt names the pack; nothing answers null", () => {
    const empty = { text: "", receipt: { carrier: "lar:///library.oracle.speaks#/record", bag: "daemon-working", base: "sha256-work" } };
    const read = recordOfRungs([empty, FLOOR])!;
    expect(read.slots.map((s) => s.name)).toEqual(SLOTS.map((s) => s.name));
    expect(read.receipt).toEqual(FLOOR.receipt);
    expect(recordOfRungs([empty])).toBeNull();
  });
});
