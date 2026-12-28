import { describe, expect, test } from "vitest";
import { ASK, findingsOf, laneFold, type FoldWorld } from "../src/memory-close-fold.js";

const root = "lar:///ha.ka.ba/memory/";
const s = (h8: string, slug: string) => `${root}stream/ferry-${h8}-${slug}`;
const DAY = "2026-12-03";

function house() {
  const store = new Map<string, Record<string, string>>();
  const world: FoldWorld = { get: (t) => store.get(t), titles: (p) => [...store.keys()].filter((t) => t.startsWith(p)).sort() };
  const put = (title: string, f: Record<string, string>) => store.set(title, { title, ...f });
  put(`${root}lane-head/ferry`, { about: `spirit/ferry@${"a".repeat(40)}`, ancestry: "in-develop" });
  put(`${root}seat/ferry/writer-lands-work`, { text: "{\"pins\":{}}" });
  put(`${root}stream/ferry`, { stream: "ferry", seat: "codex-cli" });
  put(s("11111111", "claim"), { stream: "ferry", from: "lar://forge/ha.ka.ba/shrine/spirit/ferry/writer.lands.work", note: "claim: move 1 lands the fold" });
  put(s("22222222", "finding-the-test"), { stream: "ferry", from: "lar:///ha.ka.ba/shrine/spirit/ferry/reader.reads.work", note: "finding: the test never runs" });
  put(s("33333333", "answer"), { stream: "ferry", from: "lar://forge/ha.ka.ba/shrine/spirit/ferry/writer.lands.work", note: "answer: the test runs now", "caused-by": s("22222222", "finding-the-test"), prev: s("11111111", "claim") });
  put(s("44444444", "finding-open"), { stream: "ferry", from: "lar:///ha.ka.ba/shrine/spirit/ferry/reader.reads.work", note: "finding: the cure names no command" });
  put(s("55555555", "ruling"), { stream: "ferry", from: "lar://forge/ha.ka.ba/shrine/spirit/ferry/writer.lands.work", note: "ruling: the fold rides hum" });
  put(s("66666666", "operator"), { stream: "ferry", note: "operator said \"fold it\"" });
  put(s("77777777", "return"), { stream: "ferry", from: "lar://forge/ha.ka.ba/shrine/spirit/ferry/writer.lands.work", note: "return: shas and tests" });
  put(`${root}aftermath/ferry/note`, { text: "a note" });
  put(`${root}aftermath-invitation/ferry`, { "aftermath-status": "landed" });
  put(`${root}aftermath/ferry`, { lane: "ferry", text: "[]" });
  put(`${root}forge/ferry`, { text: "! Ferry" });
  return { store, world, put };
}
const ALL = new Set([s("11111111", "claim"), s("22222222", "finding-the-test"), s("33333333", "answer"), s("44444444", "finding-open"), s("55555555", "ruling"), s("66666666", "operator"), s("77777777", "return")]);
const fold = (h: ReturnType<typeof house>, settled: ReadonlySet<string> = ALL) => laneFold(h.world, "ferry", { day: DAY, settled });
const apply = (h: ReturnType<typeof house>, f: ReturnType<typeof laneFold>) => {
  for (const t of f.ashReady) h.store.get(t)!["tags"] = "ash-ready";
  for (const w of [f.findings, f.ask]) if (w) h.store.set(w.title, { ...w.fields });
};

describe("a bare hum folds the lane by class", () => {
  test("RED: plain talk and the other traces take ash-ready; rulings, returns, operator words and open findings stay", () => {
    const f = fold(house());
    expect(f.classes).toMatchObject({ plain: 8, "finding-answered": 1, "finding-open": 1, ruling: 1, "operator-words": 1, return: 1, "lane-record": 1 });
    expect(f.ashReady).toEqual(expect.arrayContaining([s("11111111", "claim"), s("33333333", "answer"), s("22222222", "finding-the-test"), `${root}seat/ferry/writer-lands-work`, `${root}aftermath/ferry/note`, `${root}stream/ferry`, `${root}aftermath-invitation/ferry`, `${root}aftermath/ferry`]));
    for (const kept of [s("44444444", "finding-open"), s("55555555", "ruling"), s("66666666", "operator"), s("77777777", "return"), `${root}forge/ferry`]) expect(f.ashReady).not.toContain(kept);
    expect(f.lines).toContain(`* ferry · 3 folded through [[${s("33333333", "answer")}]] · answer: the test runs now`);
    expect(f.lines.find((l) => l.startsWith("* ferry traces"))).toContain("seat/1");
  });
  test("a [[two words]] tag naming ash-ready inside it leaves the trace unmarked, so it still folds", () => {
    const h = house();
    h.store.get(s("11111111", "claim"))!["tags"] = "[[two ash-ready words]]";
    expect(fold(h).ashReady).toContain(s("11111111", "claim"));
  });
  test("RED: the answered finding keeps its own line, with its answer, in the work record's #/findings; a second hum folds nothing", () => {
    const h = house();
    const f = fold(h);
    expect(f.findings!.title).toBe(findingsOf("ferry"));
    expect(f.findings!.fields["text"]).toContain("* 22222222 · finding: the test never runs -> answer: the test runs now");
    expect(f.findings!.fields["text"]).not.toContain("44444444");
    apply(h, f);
    const again = fold(h);
    expect([again.ashReady, again.lines, again.findings]).toEqual([[], [], null]);
  });
});

describe("own talk folds always; the other traces fold only for a landed lane", () => {
  test("RED: a lane whose head has not landed in develop (or names no head) folds its settled talk by class and no other trace", () => {
    for (const head of [{ about: `spirit/ferry@${"a".repeat(40)}`, ancestry: "ahead" }, { about: `spirit/other@${"a".repeat(40)}`, ancestry: "in-develop" }, null]) {
      const h = house();
      if (head === null) h.store.delete(`${root}lane-head/ferry`); else h.put(`${root}lane-head/ferry`, head);
      const f = fold(h);
      expect(f.landed).toBe(false);
      expect(f.ashReady).toEqual(expect.arrayContaining([s("11111111", "claim"), s("33333333", "answer"), s("22222222", "finding-the-test")]));
      for (const trace of [`${root}seat/ferry/writer-lands-work`, `${root}aftermath/ferry/note`, `${root}stream/ferry`, `${root}aftermath-invitation/ferry`, `${root}aftermath/ferry`]) expect(f.ashReady).not.toContain(trace);
      for (const kept of [s("44444444", "finding-open"), s("55555555", "ruling"), s("66666666", "operator"), s("77777777", "return")]) expect(f.ashReady).not.toContain(kept);
      expect(f.lines.some((l) => l.startsWith("* ferry traces"))).toBe(false);
    }
  });
  test("RED: develop's own landing merge proves the landing as the ladder reads it", () => {
    const h = house(); h.put(`${root}lane-head/ferry`, { about: `develop@${"b".repeat(40)}`, ancestry: "in-develop" });
    expect(fold(h).landed).toBe(true);
  });
});

describe("entries a named human yes holds gather into one ask per day", () => {
  test("RED: a plain entry carrying a protection mark joins the day's ask, never ash-ready, and a second lane's entries join the same record", () => {
    const h = house();
    h.store.get(`${root}aftermath/ferry/note`)!["memory-protection"] = "human";
    h.put(`${ASK}${DAY}`, { asks: "1", text: `!! Aftermath ask · ${DAY}\n* [[${root}aftermath/quay/note]] · lane/quay · class/plain\n` });
    const f = fold(h);
    expect(f.asked).toEqual([`${root}aftermath/ferry/note`]);
    expect(f.ashReady).not.toContain(`${root}aftermath/ferry/note`);
    expect(f.ask!.title).toBe(`${ASK}${DAY}`);
    expect(f.ask!.fields["asks"]).toBe("2");
    expect(f.ask!.fields["text"]).toContain("aftermath/quay/note");
    apply(h, f);
    expect(fold(h).ask).toBeNull();
  });
});

describe("hum reports bytes", () => {
  test("RED: before measures the lane; after reads what stands once o-takiage burns the marked entries", () => {
    const f = fold(house());
    expect(f.bytes.before).toBeGreaterThan(0);
    expect(f.bytes.after).toBeLessThan(f.bytes.before);
  });
});

describe("span sets the scale of the lines a fold writes (aperture sets how much it reads)", () => {
  const long = "claim: move 1 lands the fold and the long note keeps going past sixty characters of words";
  const withLong = () => { const h = house(); h.put(s("11111111", "claim"), { stream: "ferry", from: "lar://forge/ha.ka.ba/shrine/spirit/ferry/writer.lands.work", note: long }); return h; };
  const at = (span: string) => laneFold(withLong().world, "ferry", { day: DAY, settled: ALL, span } as never);
  test("RED: pulse writes the count and the last entry alone; beat cuts the note; measure and wider write it whole", () => {
    expect(at("pulse").lines).toContain(`* ferry · 3 folded through [[${s("33333333", "answer")}]]`);
    const beat = at("beat").lines.find((l) => l.startsWith("* ferry"))!;
    expect(beat).toContain(`3 folded through [[${s("33333333", "answer")}]] · answer: the test runs now`);
    const cut = laneFold(withLong().world, "ferry", { day: DAY, settled: new Set([s("11111111", "claim")]), span: "beat" } as never).lines[0]!;
    expect(cut.endsWith("…")).toBe(true);
    expect(cut).not.toContain(long);
    expect(laneFold(withLong().world, "ferry", { day: DAY, settled: new Set([s("11111111", "claim")]), span: "arc" } as never).lines[0]).toContain(long);
    expect(at("measure").lines).toEqual(at("theme").lines);
  });
  test("RED: an unnamed span writes the lines whole, as measure does", () => {
    expect(laneFold(withLong().world, "ferry", { day: DAY, settled: ALL }).lines).toEqual(at("measure").lines);
  });
  test("RED: the findings line follows the span: pulse names the id alone", () => {
    const f = at("pulse").findings!.fields["text"]!;
    expect(f).toContain("* 22222222 · answered");
    expect(f).not.toContain("the test never runs");
  });
});

describe("the lane's final fold sheds the work record too", () => {
  test("RED: final marks lane-head and the work record and counts every stream entry settled", () => {
    const h = house();
    const live = laneFold(h.world, "ferry", { day: DAY, settled: ALL });
    expect(live.ashReady).not.toContain(`${root}forge/ferry`);
    const fin = laneFold(h.world, "ferry", { day: DAY, settled: new Set(), final: true });
    expect(fin.ashReady).toEqual(expect.arrayContaining([`${root}forge/ferry`, `${root}lane-head/ferry`, s("11111111", "claim")]));
    expect(findingsOf("ferry")).toBe("lar:///ha.ka.ba/memory/finding/ferry#/findings");
  });
});

describe("a continuing lane's earlier round never reads landed", () => {
  test("RED: the lane-head fact must name every branch head standing now", () => {
    const h = house();
    const A = "a".repeat(40), B = "b".repeat(40);
    h.put(`${root}lane-head/ferry`, { about: `spirit/ferry@${A}`, ancestry: "in-develop" });
    expect(laneFold(h.world, "ferry", { day: DAY, settled: ALL, heads: [A] }).landed).toBe(true);
    expect(laneFold(h.world, "ferry", { day: DAY, settled: ALL, heads: [A, B] }).landed).toBe(false);
    expect(laneFold(h.world, "ferry", { day: DAY, settled: ALL, heads: [B] }).ashReady.filter((t) => t.includes("aftermath/"))).toEqual([]);
  });
});

