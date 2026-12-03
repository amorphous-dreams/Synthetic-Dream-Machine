import { describe, expect, test } from "vitest";
import { ASK, findingsOf, foldWrites, type FoldWorld } from "../src/memory-close-fold.js";
import type { AftermathPreview } from "../src/memory-aftermath.js";

const root = "lar:///ha.ka.ba/kahua/memory/";
const sha = "a".repeat(40);
const request = `${root}aftermath/ferry`;
const s = (h8: string, slug: string) => `${root}stream/ferry-1-${h8}-${slug}`;

function house() {
  const store = new Map<string, Record<string, string>>();
  const world: FoldWorld = { get: (t) => store.get(t), titles: (p) => [...store.keys()].filter((t) => t.startsWith(p)).sort() };
  const put = (title: string, f: Record<string, string>) => store.set(title, { title, ...f });
  put(`${root}lane-head/ferry`, { about: `spirit/ferry@${sha}`, ancestry: "in-develop" });
  put(`${root}seat/ferry/1`, { status: "revoked", "revoked-at": "2026-12-03T10:00:00.000Z" });
  put(`${root}stream/ferry-1`, { stream: "ferry#1", seat: "codex-cli" });
  put(s("11111111", "claim"), { stream: "ferry#1", writer: "ferry:writer", note: "claim: move 1 lands the fold" });
  put(s("22222222", "finding-the-test"), { stream: "ferry#1", writer: "ferry:reader", note: "finding: the test never runs" });
  put(s("33333333", "answer"), { stream: "ferry#1", writer: "ferry:writer", note: "answer: the test runs now", re: s("22222222", "finding-the-test") });
  put(s("44444444", "finding-open"), { stream: "ferry#1", writer: "ferry:reader", note: "finding: the cure names no command" });
  put(s("55555555", "ruling"), { stream: "ferry#1", writer: "ferry:writer", note: "ruling: the fold rides the close" });
  put(s("66666666", "operator"), { stream: "ferry#1", note: "operator said \"fold it\"" });
  put(s("77777777", "hand-back"), { stream: "ferry#1", writer: "ferry:writer", note: "hand-back: shas and tests" });
  put(`${root}touch/ferry`, { text: "touched" });
  put(`${root}work/ferry`, { text: "! Ferry" });
  return { store, world, put };
}
const preview = (rows: AftermathPreview["rows"]): AftermathPreview => ({ lane: "ferry", lanes: ["ferry"], paperwork: [], request, profile: "p", profileDigest: "d", rows, gapsElsewhere: 0, stops: [], offers: [] });
const apply = (h: ReturnType<typeof house>, writes: ReturnType<typeof foldWrites>["writes"]) => { for (const w of writes) h.store.set(w.title, { ...w.fields }); };

describe("the last close folds its lane: classes", () => {
  test("RED: a landed lane with every seat revoked proposes plain rows and answered findings; rulings, hand-backs, operator words and open findings stay", () => {
    const h = house();
    const { writes, report } = foldWrites(h.world, "ferry", null);
    expect(report).toMatchObject({ landed: true, closer: "ferry#1", day: "2026-12-03", classes: { plain: 5, "finding-answered": 1, "finding-open": 1, ruling: 1, "operator-words": 1, "hand-back": 1, "lane-record": 1 } });
    const req = writes.find((w) => w.title === request)!;
    const titles = JSON.parse(req.fields["text"]!).map((c: { title: string }) => c.title);
    expect(titles).toEqual(expect.arrayContaining([s("11111111", "claim"), s("33333333", "answer"), s("22222222", "finding-the-test"), `${root}seat/ferry/1`, `${root}touch/ferry`, `${root}stream/ferry-1`]));
    for (const kept of [s("44444444", "finding-open"), s("55555555", "ruling"), s("66666666", "operator"), s("77777777", "hand-back"), `${root}work/ferry`]) expect(titles).not.toContain(kept);
  });
  test("RED: the answered finding keeps its own line, with its answer, in the work record's #/findings; a second fold writes no line twice", () => {
    const h = house();
    apply(h, foldWrites(h.world, "ferry", null).writes);
    const slot = h.store.get(findingsOf("ferry"))!["text"]!;
    expect(slot).toContain("* 22222222 · finding: the test never runs -> answer: the test runs now");
    expect(slot).not.toContain("44444444");
    expect(foldWrites(h.world, "ferry", null).writes).toEqual([]);
  });
  test("RED: a lane not landed, or with a seat still open, writes nothing", () => {
    const a = house(); a.store.get(`${root}lane-head/ferry`)!["ancestry"] = "ahead";
    expect(foldWrites(a.world, "ferry", null).writes).toEqual([]);
    const b = house(); b.put(`${root}seat/ferry/2`, { status: "seated" });
    expect(foldWrites(b.world, "ferry", null).writes).toEqual([]);
  });
});

describe("decide by class", () => {
  const row = (title: string, reason: string) => ({ title, action: "ash", version: "v", digest: `${title.slice(-8)}${"0".repeat(56)}`, decision: "review" as const, reasons: [reason], sources: [] });
  test("RED: rows awaiting a familiar yes take the closing instance's yes; rows awaiting the named human gather into one ask record for the day", () => {
    const h = house();
    apply(h, foldWrites(h.world, "ferry", null).writes);
    const p = preview([row(s("11111111", "claim"), "named familiar yes required: any spirit of mara"), row(`${root}seat/ferry/1`, "named human yes required: mara"), row(`${root}touch/ferry`, "named human yes required: mara")]);
    const { writes, report } = foldWrites(h.world, "ferry", p);
    const yes = writes.filter((w) => w.title.startsWith(`${request}/yes/`));
    expect(yes).toHaveLength(1);
    expect(yes[0]!.fields).toMatchObject({ candidate: s("11111111", "claim"), by: "ferry#1", action: "ash" });
    const ask = writes.filter((w) => w.title.startsWith(ASK));
    expect(ask).toHaveLength(1);
    expect(ask[0]!.title).toBe(`${ASK}2026-12-03`);
    expect(ask[0]!.fields["asks"]).toBe("2");
    expect(report).toMatchObject({ yes: 1, asked: 2, ask: `${ASK}2026-12-03` });
    apply(h, writes);
    expect(foldWrites(h.world, "ferry", p).writes).toEqual([]);
  });
  test("RED: a second lane's rows the same day join the same ask record, never a second", () => {
    const h = house();
    h.put(`${ASK}2026-12-03`, { "memory-kind": "working", asks: "1", text: "!! Aftermath ask · 2026-12-03\n* [[lar:///ha.ka.ba/kahua/memory/touch/quay]] · request/[[x]] · digest/d · action/ash · class/plain\n" });
    apply(h, foldWrites(h.world, "ferry", null).writes);
    const { writes } = foldWrites(h.world, "ferry", preview([row(`${root}touch/ferry`, "named human yes required: mara")]));
    expect(writes).toHaveLength(1);
    expect(writes[0]!.fields["asks"]).toBe("2");
    expect(writes[0]!.fields["text"]).toContain("touch/quay");
  });
});

describe("the fold reports bytes", () => {
  test("RED: the report measures the lane's records, and the measure falls once the ladder burns its rows", () => {
    const h = house();
    const before = foldWrites(h.world, "ferry", null).report.bytes;
    expect(before).toBeGreaterThan(0);
    h.store.delete(s("11111111", "claim")); h.store.delete(`${root}touch/ferry`);
    expect(foldWrites(h.world, "ferry", null).report.bytes).toBeLessThan(before);
  });
});
