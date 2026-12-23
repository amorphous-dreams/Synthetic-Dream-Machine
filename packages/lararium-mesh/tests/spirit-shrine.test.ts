/**
 * spirit-shrine.test.ts — the spirit door's pure core answers as the door answered before the lift.
 *
 * THE WELD BEFORE THE MOVE. `fixtures/spirit-shrine-golden.json` holds what lares-cli's `commands/spirit.ts` exports answered on
 * these cases before its pure half moved here (a text past 600 chars rides as its sha256 and length). The core must give the
 * same answers on the same cases; spirit-door.test.ts drives the host loops over it, unchanged.
 *
 */
import { describe, expect, test } from "vitest";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import * as S from "../src/spirit-shrine.js";
import { streamsViewBody } from "../src/spirit-stack.js";

const GOLDEN = JSON.parse(readFileSync(new URL("./fixtures/spirit-shrine-golden.json", import.meta.url), "utf8")) as Record<string, unknown>;

const M = S.MEMORY_PREFIX;
const URI = `${M}familiar/lares-alpha`;
const ID = "abcdef012345";
const framed = (slot: string, body: string) => `<<~ ahu slot=\`${slot}\`>>\n\n${body}\n\n<<~/ahu>>\n`;
const slots = [
  { slot: "#/entry", bytes: 900, first: "entry" },
  { slot: "#/kulana", bytes: 2400, first: "kulana" },
  { slot: "#/attention", bytes: 300, first: "attention" },
  { slot: "#/instances", bytes: 4000, first: "instances" },
];
const round = `${M}${S.COMPACTION_WORD}/lares-alpha-0123456789ab`;
const hand = `${M}spirit/${ID}-return-ba9876543210`;
const other = `${M}${S.COMPACTION_WORD}/lares-alpha-two-0123456789ab`;
const hex = "ab".repeat(32);
const carry = { title: `${M}${S.COMPACTION_WORD}/${ID}-0123456789ab`, fields: { depth: "5", instance: "sess-1", parent: "aaaaaaaaaaaa", "record-base": "sha256:" + "11".repeat(32) }, text: "" };
/** A text past 600 chars rides as its sha256 and length, as the golden holds it. */
const squash = (v: unknown): unknown =>
  typeof v === "string" && v.length > 600 ? { sha256: createHash("sha256").update(v, "utf8").digest("hex"), length: v.length }
  : Array.isArray(v) ? v.map(squash)
  : v !== null && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, squash(x)]))
  : v;

describe("the lifted core answers as spirit.ts answered", () => {
  const now: Record<string, unknown> = {
    compactionTitle: S.compactionTitle(ID, "0123456789abcdef".repeat(4)),
    residueTitle: S.residueTitle("om-wright", "fedcba9876543210".repeat(4)),
    shq: S.shq("it's a 'quote'"),
    slotDigest: [S.slotDigest("!! X\n\n* a"), S.slotDigest(""), S.slotDigest("kūlana ʻokina ✶")],
    slotBody: [S.slotBody(framed("#/x", "!! X\n\n* a")), S.slotBody("no frame\n\n"), S.slotBody(framed("#/y", ""))],
    residueOf: [S.residueOf(["lares-alpha", ID], [round, hand, other, URI]), S.residueOf("lares-alpha", [round, round, other])],
    secretCount: [S.secretCount(`a ward ticket ${hex}`), S.secretCount("a clean loop")],
    testimonyLines: [S.testimonyLines({ base: "sha256:" + "22".repeat(32) }, carry, 2), S.testimonyLines({ base: "x" }, null, 0)],
    omText: [S.omText({ pet: "p", uri: URI, has: "has" }, { open: "x".repeat(20_000) }), S.omText({ pet: "p", uri: URI, has: "has" }, { open: "open", testimony: ["t1", "t2"], attention: "att", lead: "lead" }, 400)],
    advisoryLine: [S.advisoryLine({ slots }), S.advisoryLine({ slots: slots.slice(0, 1) }), S.advisoryLine({ slots: slots.slice(0, 1) }, true)],
    measure: S.measure({ slots, budgets: { slot: null, record: 7000 } }),
    stanzaVersions: [S.stanzaVersions("plain"), S.stanzaVersions(S.conflictStanza("#/kulana", [{ who: "a", words: "one" }, { who: "b", words: "two" }]))],
    conflictStanza: S.conflictStanza("#/kulana", [{ who: "c", words: "three" }, { who: "older", words: S.conflictStanza("#/kulana", [{ who: "a", words: "one" }, { who: "b", words: "two" }]) }, { who: "dup", words: "one" }]),
    starterText: S.starterText("om-wright"),
    shrineSlots: S.SHRINE_SLOTS,
    constants: { OM_CAP_CHARS: S.OM_CAP_CHARS, RECORD_BUDGET_BYTES: S.RECORD_BUDGET_BYTES, TRUE_UP_EVERY: S.TRUE_UP_EVERY, RESIDUE_CAP_CHARS: S.RESIDUE_CAP_CHARS, DEEP_CARRY: S.DEEP_CARRY, PRECOMPACT_CARD_CHARS: S.PRECOMPACT_CARD_CHARS, ATTENTION_TITLES: S.ATTENTION_TITLES, MEMORY_PREFIX: S.MEMORY_PREFIX },
  };
  for (const key of Object.keys(GOLDEN)) {
    test(`${key} answers the golden`, () => {
      expect(squash(JSON.parse(JSON.stringify(now[key])))).toEqual(GOLDEN[key]);
    });
  }
  test("large waking slot writes pass while secret-shaped additions refuse", () => {
    const rec = { pet: "lares-alpha", uri: URI, slots, budgets: { slot: 1, record: 7000 } };
    expect(() => S.guardWords(rec, "#/kulana", "", "x".repeat(30000))).not.toThrow();
    expect(() => S.guardWords(rec, "#/attention", "", `ticket ${hex}`)).toThrow(/spirit-secret-shaped/);
  });
  test("every golden case stands in the run", () => {
    expect(Object.keys(now).sort()).toEqual(Object.keys(GOLDEN).sort());
  });
  test("the slot digest rides the house's sync sha256 and answers as node:crypto did", () => {
    for (const body of ["!! X\n\n* a", "", "kūlana ʻokina ✶", "x".repeat(70_000)]) {
      expect(S.slotDigest(body)).toBe(createHash("sha256").update(body, "utf8").digest("hex").slice(0, 16));
      expect(S.spiritHash(body)).toBe(createHash("sha256").update(body, "utf8").digest("hex"));
      expect(S.bytesOf(body)).toBe(Buffer.byteLength(body, "utf8"));
    }
  });
});

describe("the merges the host loops ran inline", () => {
  const NOW = new Date("2026-11-24T12:00:00Z");
  test("a slot write appends, replaces, or lands both versions in one stanza", () => {
    expect(S.slotWriteBody("#/kulana", "!! Open\n\n* a", { add: "* b" }, false, "x")).toBe("!! Open\n\n* a\n* b");
    expect(S.slotWriteBody("#/kulana", "old", { words: "new\n\n", base: null, who: "p#me" }, false, "x")).toBe("new");
    const clash = S.slotWriteBody("#/kulana", "theirs", { words: "mine", base: "0".repeat(16), who: "p#me" }, true, "p#sib");
    expect(S.stanzaVersions(clash)).toEqual([{ who: "p#me", words: "mine" }, { who: "p#sib", words: "theirs" }]);
  });
  test("the fold and the ash ledger burned: the core names no fold, no ledger, no settled-line pick", () => {
    for (const name of ["foldOut", "pickLine", "settledSlotLines", "ashLedgerOf", "foldAshLine", "ledgerDescription", "ASH_ROUNDS"]) expect(name in S).toBe(false);
  });
  test("a carry lands with its lineage; a return's hash keys on its salt", () => {
    const parent = { title: `${M}${S.COMPACTION_WORD}/${ID}-0123456789ab`, fields: { depth: "2", instance: "me" } };
    expect(S.carryParent([{ title: "t-other", fields: { instance: "sib" } }, parent], "me")).toBe(parent);
    expect(S.carryParent([], "")).toBeNull();
    // Two streams of one pet hold two trains of thought: another mind takes up its bearing's newest, never a sibling's.
    const forge = { title: "t-forge", fields: { instance: "sib", bearing: "house.forges.east" } }, glass = { title: "t-glass", fields: { instance: "old", bearing: "glass.reads.true" } };
    expect(S.carryParent([forge, glass], "new", "glass.reads.true")).toBe(glass);
    expect(S.carryParent([forge, glass], "sib", "glass.reads.true"), "its own instance leads").toBe(forge);
    expect(S.carryParent([forge, glass], "new", "none.rests.here")).toBeNull();
    expect(S.carryParent([forge, glass], "new")).toBe(forge);
    expect(S.testimonyLines({ base: "x" } as never, null, 0, forge as never)[0]).toMatch(/none stands on this bearing.*came from house\.forges\.east: lares get title=t-forge/);
    expect(S.carryFields({ pet: "p", key: ID, instance: "me", base: "partial:#/x:sha256-" + "ab".repeat(32), parent, now: NOW })).toEqual({
      description: `a ${S.COMPACTION_DISPLAY} of p, 2026-11-24: the summary one instance's context turned on`,
      landed: "2026-11-24T12:00:00.000Z", "spirit-id": ID, pet: "p", parent: "0123456789ab", "record-base": "sha256:" + "ab".repeat(32), depth: "3", instance: "me",
    });
    expect(S.residueHash("t", null)).toBe(S.spiritHash("t"));
    expect(S.residueHash("t", "s:a")).toBe(S.spiritHash("s:a\nt"));
    expect(S.residueCut("x".repeat(S.RESIDUE_CAP_CHARS + 1))).toEqual({ text: "x".repeat(S.RESIDUE_CAP_CHARS), cut: true });
  });
  test("the burn holds what the distill mark leaves uncovered and tallies what stands", () => {
    expect(S.distillHold(null, "2026-11-01")).toBe("no distill mark stands yet");
    expect(S.distillHold("2026-11-10", "2026-11-20")).toBe("landed after the last distill mark");
    expect(S.distillHold("2026-11-10", "2026-11-01")).toBeNull();
    expect(S.carryParents([{ title: "a", fields: { parent: "x" } }, { title: "b", fields: {} }], ["a", "b"])).toEqual(new Set(["x"]));
  });
  test("the record shapes from the doors' answers, and the spirit-id mints from address and base", () => {
    const rec = S.spiritRecordOf(
      { pet: "lares-alpha", kind: "familiar", uri: URI, out: { has: "h", meme: { canonicalHash: "sha256:" + "aa".repeat(32), bytes: 10, slots } } },
      { "spirit-id": ID, "slot-budget": "500", distilled: "2026-11-01" },
    );
    expect(rec).toMatchObject({ id: ID, budgets: { slot: 500, record: S.RECORD_BUDGET_BYTES }, every: S.TRUE_UP_EVERY, distilled: "2026-11-01" });
    expect(S.spiritIdOf(URI, "card:sha256-" + "aa".repeat(32))).toBe(createHash("sha256").update(`${URI}\nsha256:${"aa".repeat(32)}`).digest("hex").slice(0, 12));
  });
});

describe("the instance names a spirit's model stream (ruling 2026-11-25-body-becomes-instance)", () => {
  const NOW = new Date("2026-11-25T12:00:00Z");
  const C = S as unknown as Record<string, any>;
  test("the shrine reads as one sentence: intent, kulana, the streams view; every distill lands in kulana", () => {
    const founded = S.SHRINE_SLOTS.map(([slot]) => slot);
    expect(founded).toEqual(["#/intent", "#/kulana", "#/streams"]);
    for (const burned of ["#/entry", "#/work-drives", "#/open", "#/attention", "#/grant", "#/orders", "#/carry-shape", "#/instances", "#/bodies"]) expect(founded).not.toContain(burned);
    expect(S.DISTILL_SLOT).toBe("#/kulana");
    const starter = S.starterText("ferry");
    expect(starter).toContain("<<~ ahu slot=`#/streams`>>\n\n" + streamsViewBody("ferry") + "\n\n<<~/ahu>>");
    expect(streamsViewBody("ferry")).toContain("<$list filter=\"[prefix[lar:///ha.ka.ba/shrine/spirit/ferry/]!has[bearing]] -[enlist<msgs>] +[sort[title]]\">");
    expect(starter).not.toContain("work-drives");
    expect(C["instancesLine"]).toBeUndefined();
    expect(C["INSTANCES_SLOT"]).toBeUndefined();
    expect(C["bodiesLine"]).toBeUndefined();
  });
  test("the presence record burns whole: the shrine carries the lifecycle, and no sibling record orders instances", () => {
    for (const burned of ["sideOf", "presenceJoin", "presenceRead", "presenceOf", "presenceLine", "presenceSeenLine", "PRESENCE_CAP", "leaseClaim", "leaseOf", "crossingWrite", "crossingRefusal", "crossingsOf", "CROSSING_CAP", "writerField"]) expect(C[burned]).toBeUndefined();
    const rec = S.cardRecordOf("p", URI, { tiddler: { fields: { pet: "p", distilled: "2026-11-25" }, hash: "sha256-x" } });
    expect(rec.distilled).toBe("2026-11-25");
    expect(Object.keys(rec)).not.toContain("side");
  });
  test("a carry names its instance by `instance` alone, and the lineage listing asks for no `body`", () => {
    const parent = { title: "t-mine", fields: { instance: "me" } };
    expect(S.carryParent([{ title: "t-other", fields: { instance: "sib" } }, parent], "me")).toBe(parent);
    expect(S.carryInstanceOf({ body: "me" })).toBe("");
    expect(S.carryFields({ pet: "p", key: ID, instance: "me", base: "x", parent: null, now: NOW } as never)).toMatchObject({ instance: "me" });
    expect(S.LINEAGE_FIELDS).toContain("instance");
    expect(S.LINEAGE_FIELDS).not.toContain("body");
    expect(C["LEGACY_INSTANCE_NAMES"]).toBeUndefined();
    expect(C["slotHeldAs"]).toBeUndefined();
  });

});

test("starter shrine metadata leaves residency to its bag", () => {
  const source = S.shrineSource("test-spirit", S.starterText("test-spirit"), "text/memetic-wikitext+tiddlywiki");
  expect(source).toContain("```toml meta");
  expect(source).not.toMatch(/^l-space\s*=/m);
});
