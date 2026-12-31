import { describe, expect, test } from "vitest";
import { AFTERMATH, aftermathPreview, memoryVersion } from "../src/memory-aftermath.js";
import { bootTestWiki, wikiSkip, skipNote } from "./test-wiki.js";
import type { MemoryProfile } from "../src/memory-profile.js";

const lane = "ferry";
const request = AFTERMATH + lane;
const root = "lar:///ha.ka.ba/memory/";
const title = root + "notes/ferry/old";
const copy = root + "reference/kept";
const landing = root + "lane-head/ferry";
const base: MemoryProfile = { title: "profile", values: { "landing-stream": "wave", "deterministic-families": "duplicate-log", "fold-events": "lane-landing", "protected-kinds": "ruling story return" }, roots: [], reach: [], outside: [], scans: [], kindOf: [], owns: [root + "notes/"], holds: [], readers: [], digest: "profile-v1", faults: [] };
const fields = { text: "same log", "memory-kind": "log", source: "original" };
function fixture(action = "ash", deterministic = true) {
  const candidate = { title, action, reason: "duplicate preserved whole", sources: [copy], ...(deterministic ? { duplicateOf: copy } : {}) };
  const store = new Map<string, Record<string, unknown>>([
    [request, { lane, text: JSON.stringify([candidate]) }],
    [title, { ...fields, title }], [copy, { ...fields, title: copy }],
    [landing, { about: `spirit/ferry@${"a".repeat(40)}`, ancestry: "in-develop" }],
    // The familiar's shrine: one spirit, one shrine, and it tells ferry's yes (signed by its pet alone) from a face's.
    ["lar:///ha.ka.ba/shrine/spirit/ferry", { text: "ferry's shrine" }],
  ]);
  let gaps: string[] = [];
  let retained = false;
  const read = { face: () => "mara", fields: (t: string) => store.get(t), titles: () => [...store.keys()], gaps: () => gaps, retain: (ts: readonly string[]) => ts.map(t => `${retained ? "RETAIN" : "REVIEW"} ${t} · proof`) };
  const preview = (profile = base) => aftermathPreview(read, profile, request);
  const yes = (by: string, digest = preview().entries[0]!.digest, suffix = "1") => store.set(`${request}/yes/${suffix}`, { candidate: title, "candidate-digest": digest, action, by, reason: "read the whole record and source" });
  return { store, preview, yes, gaps: (v: string[]) => { gaps = v; }, retain: () => { retained = true; } };
}
describe("scoped Aftermath ladder", () => {
  test("a delegated exact duplicate alone burns; changed provenance defeats its complete predicate", () => {
    const f = fixture();
    expect(f.preview().entries[0]).toMatchObject({ decision: "burn", actor: "deterministic:duplicate-log:mara" });
    f.store.get(title)!["source"] = "unique provenance";
    f.yes("ferry");
    expect(f.preview().entries[0]!.reasons.join(" ")).toContain("predicate failed");
    expect(f.preview().entries[0]!.decision).toBe("retain");
  });
  test("a distill naming a record the lane does not own offers nothing; its cure rewrites the request without it", () => {
    const foreign = root + "reference/shared";
    const f = fixture("distill", false);
    f.store.set(foreign, { ...fields, title: foreign });
    f.store.get(request)!.text = JSON.stringify([{ title: foreign, action: "distill", reason: "lift", sources: [copy] }]);
    expect(f.preview().offers).toEqual([]);
    expect(f.preview().entries[0]!.reasons.join(" ")).toContain(`cure: lares put title=${request} text=${JSON.stringify("[]")}`);
  });
  test("a distill citing a source that does not resolve offers nothing; its cure strikes that source", () => {
    const ghost = root + "reference/ghost";
    const f = fixture("distill", false);
    f.store.get(request)!.text = JSON.stringify([{ title, action: "distill", reason: "lift", sources: [copy, ghost] }]);
    expect(f.preview().offers).toEqual([]);
    const kept = JSON.stringify([{ title, action: "distill", reason: "lift", sources: [copy] }]);
    expect(f.preview().entries[0]!.reasons.join(" ")).toContain(`source absent: ${ghost}; cure: lares put title=${request} text=${JSON.stringify(kept)}`);
  });
  test("a landed lane whose branch is gone proves its landing by develop's own merge", () => {
    const f = fixture();
    f.store.set(landing, { about: `develop@${"b".repeat(40)}`, ancestry: "in-develop" });
    expect(f.preview().entries[0]!.decision).toBe("burn");
    f.store.set(landing, { about: `other@${"b".repeat(40)}`, ancestry: "in-develop" });
    expect(f.preview().entries[0]!.reasons.join(" ")).toContain("proved lane landing required");
  });
  test("a spirit's session address answers the familiar yes as its seated pet does", () => {
    for (const [by, decision] of [["lar://residue-pass:writer@bench18/residue.burns.landed", "burn"], ["lar://ferry@bench_18/residue.burns.landed", "burn"], ["lar://bench_18/residue.burns.landed", "review"], ["lar:///residue.burns.landed", "review"]] as const) {
      const f = fixture("ash", false);
      f.yes(by);
      expect(f.preview().entries[0]!.decision, by).toBe(decision);
    }
  });
  test("a familiar signs as its pet alone; its shrine, never a seat record or a `#`, tells it from a face", () => {
    for (const [by, decision] of [["ferry", "burn"], ["ferry#1", "review"], ["skiff", "review"], ["mara", "review"]] as const) {
      const f = fixture("ash", false);
      // `skiff` holds a seat record and no shrine; `mara` names the face itself, so it answers only the human yes.
      f.store.set(root + "seat/skiff/skiff", { pet: "skiff" });
      f.store.set("lar:///ha.ka.ba/shrine/spirit/mara", { text: "mara's shrine" });
      f.yes(by);
      expect(f.preview().entries[0]!.decision, by).toBe(decision);
    }
  });
  test("shared touches and near-prefix names never enlarge disposal scope", () => {
    for (const elsewhere of [root + "reference/shared", root + "notes/ferry-other/old"]) {
      const f = fixture();
      f.store.set(elsewhere, { ...fields, title: elsewhere });
      const req = f.store.get(request)!;
      req.text = JSON.stringify([{ title: elsewhere, action: "ash", reason: "touched", sources: [copy], duplicateOf: copy }]);
      expect(f.preview().entries[0]!.reasons.join(" ")).toContain("outside lane scope");
    }
  });
  test("semantic lifts retain versioned sources as pending offers; no summary grants ash", () => {
    const f = fixture("distill", false);
    expect(f.preview().offers).toEqual([{ title, reason: "duplicate preserved whole", lift: "duplicate preserved whole", holding: root + "reference/practices", sources: [{ title, version: memoryVersion(f.store.get(title)!) }, { title: copy, version: memoryVersion(f.store.get(copy)!) }], status: "pending-review" }]);
    f.yes("ferry");
    expect(f.preview().entries[0]!.decision).toBe("retain");
  });
  test("one named familiar yes binds exact candidate, source, request, landing and profile versions", () => {
    const f = fixture("ash", false);
    expect(f.preview().entries[0]!.decision).toBe("review");
    f.yes("wrong");
    expect(f.preview().entries[0]!.decision).toBe("review");
    f.yes("ferry");
    expect(f.preview().entries[0]!.decision).toBe("burn");
    expect(f.preview({ ...base, digest: "changed" }).entries[0]!.decision).toBe("review");
    f.store.get(copy)!.text = "changed source";
    expect(f.preview().entries[0]!.decision).toBe("review");
  });
  test("a dissent pins only its version and names its resolver; release requires that resolver and exact stop version", () => {
    const f = fixture("ash", false);
    const stop = `${request}/stop/1`;
    f.store.set(stop, { candidate: title, "candidate-version": memoryVersion(f.store.get(title)!), reason: "lost evidence", source: copy, resolver: "mara" });
    f.yes("mara");
    expect(f.preview().entries[0]).toMatchObject({ decision: "retain", route: "mara" });
    f.store.set(`${request}/release/1`, { resolves: stop, "stop-version": memoryVersion(f.store.get(stop)!), by: "wrong", reason: "checked" });
    expect(f.preview().entries[0]!.decision).toBe("retain");
    f.store.get(`${request}/release/1`)!.by = "mara";
    expect(f.preview().entries[0]!.decision).toBe("burn");
    f.store.get(stop)!.reason = "new objection";
    expect(f.preview().entries[0]!.decision).toBe("retain");
  });
  test("editing a candidate never releases its unresolved dissent", () => {
    const f = fixture("ash", false);
    const stop = `${request}/stop/edited`;
    f.store.set(stop, { candidate: title, "candidate-version": memoryVersion(f.store.get(title)!), reason: "preserve evidence", source: copy });
    f.store.get(title)!.text = "edited after objection";
    f.yes("ferry");
    expect(f.preview().entries[0]!.decision).toBe("retain");
    expect(f.preview().stops.map(s => s.title)).toContain(stop);
    f.store.set(`${request}/release/edited`, { resolves: stop, "stop-version": memoryVersion(f.store.get(stop)!), by: "mara", reason: "reviewed edit" });
    expect(f.preview().entries[0]!.decision).toBe("review");
    f.yes("mara");
    expect(f.preview().entries[0]!.decision).toBe("burn");
  });
  test("protected return waits for its appointed human, never a familiar or deterministic family", () => {
    const f = fixture("ash", false);
    f.store.get(title)!["memory-class"] = "return";
    f.yes("ferry");
    expect(f.preview().entries[0]!.decision).toBe("review");
    f.yes("mara");
    expect(f.preview().entries[0]!.decision).toBe("burn");
  });
  test("embedded returns and stream entries require the human", () => {
    for (const [candidate, fields] of [
      [root + "forge/ferry", { text: "! Work\n!!! Return (ferry)\n* Whole report", "memory-kind": "working" }],
      [root + "stream/operator-12345678-note", { stream: "operator", note: "instruction", about: `spirit/ferry@${"a".repeat(40)}`, text: "operator words" }],
      [root + "stream/ferry-12345678-note", { stream: "ferry", note: "instruction", text: "operator words on a lane stream" }],
    ] as const) {
      const f = fixture("ash", false);
      f.store.set(candidate, { title: candidate, ...fields });
      f.store.get(request)!.text = JSON.stringify([{ title: candidate, action: "ash", sources: [copy], reason: "review" }]);
      const digest = f.preview().entries[0]!.digest;
      f.store.set(`${request}/yes/foreign`, { candidate, "candidate-digest": digest, action: "ash", by: "ferry", reason: "read" });
      expect(f.preview().entries[0]!.reasons.join(" ")).toContain("named human yes required: mara");
    }
  });
  test("a profile cannot strip built-in protection, including canonical old returns", () => {
    for (const kind of ["return", "ruling", "story", "player", "referee"]) {
      const f = fixture("ash", false);
      f.store.get(title)!["memory-class"] = kind;
      const profile = { ...base, values: { ...base.values, "protected-kinds": "" } };
      f.yes("ferry", f.preview(profile).entries[0]!.digest);
      expect(f.preview(profile).entries[0]!.decision).toBe("review");
    }
    const f = fixture("ash", false);
    const old = root + "spirit/ferry-return-012345abcdef";
    f.store.set(old, { title: old, text: "whole old report", "memory-kind": "log" });
    f.store.get(request)!.text = JSON.stringify([{ title: old, action: "ash", sources: [copy], reason: "settled report" }]);
    expect(f.preview().entries[0]!.reasons.join(" ")).toContain("named human yes required: mara");
  });
  test("a gap retains only the candidates it names; every other gap stays in the stage's own gap view", () => {
    const far = `GAP reach-missing · ${root}road/never-stood named by ${root}course/old, no record · cure: lares get title=${root}course/old`;
    const f = fixture(); f.gaps([far]);
    expect(f.preview().entries[0]!.decision).toBe("burn");
    expect(f.preview().gapsElsewhere).toBe(1);
    const near = `GAP reach-missing · ${root}road/never-stood named by ${title}, no record · cure: lares get title=${title}`;
    const g = fixture(); g.gaps([near]);
    expect(g.preview().entries[0]!.decision).toBe("retain");
    expect(g.preview().entries[0]!.reasons.join(" ")).toContain("never-stood");
    // A longer title sharing the prefix never counts as the candidate.
    const longer = `GAP reach-missing · ${root}road/x named by ${title}2, no record`;
    const h = fixture(); h.gaps([longer]);
    expect(h.preview().entries[0]!.decision).toBe("burn");
    // A profile fault rides every candidate.
    const k = fixture(); k.gaps(["FAULT schema-absent · no text"]);
    expect(k.preview().entries[0]!.decision).toBe("retain");
  });
  test("a profile's OWNS entries bring the lane's seat mirror into scope", () => {
    const seat = root + "seat/ferry/4";
    const f = fixture("ash", false); f.store.set(seat, { title: seat, text: "revoked", "memory-kind": "log" });
    f.store.get(request)!.text = JSON.stringify([{ title: seat, action: "ash", sources: [copy], reason: "the seat stands revoked" }]);
    expect(f.preview().entries[0]!.reasons.join(" ")).toContain("outside lane scope");
    expect(f.preview({ ...base, owns: [root + "seat/"] }).entries[0]!.reasons.join(" ")).not.toContain("outside lane scope");
  });
  test("unproved landing, a missing landing, structural holds and frontier gaps defeat every yes", () => {
    const f = fixture("ash", false); f.yes("ferry"); f.retain();
    expect(f.preview().entries[0]!.decision).toBe("retain");
    const g = fixture(); g.gaps(["outside scan incomplete"]);
    expect(g.preview().entries[0]!.decision).toBe("retain");
    const h = fixture(); h.store.delete(landing);
    expect(h.preview().entries[0]!.decision).toBe("retain");
    // The appointments burn: a profile carrying none still burns; the face's own human stands as reviewer and dissent route.
    expect(fixture().preview({ ...base, values: { ...base.values } }).entries[0]!.decision).toBe("burn");
  });
  test("family roots, slots, two yes records, malformed requests and absent sources fail closed", () => {
    const f = fixture("ash", false); f.yes("ferry"); f.yes("ferry", undefined, "2");
    expect(f.preview().entries[0]!.decision).toBe("retain");
    const g = fixture(); g.store.set(title + "#/entry", { text: "slot" });
    expect(g.preview().entries[0]!.decision).toBe("retain");
    const h = fixture(); h.store.delete(copy);
    expect(h.preview().entries[0]!.decision).toBe("retain");
    h.store.get(request)!.text = "{}";
    expect(() => h.preview()).toThrow(/candidate array/);
  });
  test("a head the gate reads ahead, or one naming another lane, defeats disposal; a moved head moves the digest", () => {
    const f = fixture();
    f.store.get(landing)!.ancestry = "ahead";
    expect(f.preview().entries[0]!.decision).toBe("retain");
    const g = fixture();
    g.store.get(landing)!.about = `spirit/other@${"a".repeat(40)}`;
    expect(g.preview().entries[0]!.reasons.join(" ")).toContain("proved lane landing required");
    const k = fixture("ash", false), before = k.preview().entries[0]!.digest;
    k.store.get(landing)!.about = `spirit/ferry@${"b".repeat(40)}`;
    expect(k.preview().entries[0]!.digest).not.toBe(before);
  });
  test("a pending source offer defeats disposal", () => {
    const h = fixture();
    h.store.set(`${root}reference/pending-lesson`, { "memory-kind": "holding", status: "pending-review", sources: JSON.stringify([{ title, version: memoryVersion(h.store.get(title)!) }]) });
    expect(h.preview().entries[0]!.decision).toBe("retain");
    h.store.get(`${root}reference/pending-lesson`)!.sources = "{}";
    expect(h.preview().entries[0]!.reasons.join(" ")).toContain("unreadable pending sources");
  });
});

describe.skipIf(wikiSkip)(`Aftermath through the packed wiki operator${skipNote}`, () => {
  test("uses live face, ownership, pins and profile digests without mutating the wiki", async () => {
    const f = fixture();
    const profile = root + "profile/aftermath-test";
    const e = await bootTestWiki();
    e.setTiddler({ title: root + "state/fixture-anchor", text: "living root" });
    for (const [t, fields] of f.store) e.setTiddler({ title: t, ...fields } as Record<string, string>);
    e.setTiddler({ title: profile, ...base.values, "memory-profile": "test", version: "1", wiki: "test", kinds: "holding working log", "log-home": "wiki", "scent-mode": "off", "ash-home": "projection-git", "retention-root": "fixture", "frontier-policy": "declared", text: `REACH ${root}\nROOT anchor [[${root}state/fixture-anchor]]\nOWNS ${root}notes/\n` });
    const preview = () => JSON.parse(e.wiki.filterTiddlers(`[[${request}]lares.aftermath[preview],[${profile}]]`)[0]!);
    const before = e.wiki.allTitles().length;
    expect(preview().entries[0].decision, JSON.stringify(preview())).toBe("burn");
    expect(preview()).toEqual(preview());
    expect(e.wiki.allTitles().length).toBe(before);
    e.setTiddler({ title, ...fields, hold: "open obligation" });
    expect(preview().entries[0].decision).toBe("retain");
    expect(() => e.wiki.filterTiddlers(`[[${request}]lares.aftermath[execute],[${profile}]]`)).toThrow(/preview/);
  });

describe("a burn takes its paperwork", () => {
  const invite = root + "aftermath-invitation/ferry";
  test("a fully burning request names its request, yes records and lane invitations as paperwork", () => {
    const f = fixture("ash", false);
    f.store.set(invite, { about: `spirit/ferry@${"a".repeat(40)}` });
    f.yes("ferry");
    expect(f.preview().entries[0]!.decision).toBe("burn");
    expect(f.preview().paperwork).toEqual([request, `${request}/yes/1`, invite]);
  });
  test("paperwork stays empty while a keep entry, a pending offer or a stop still needs the request", () => {
    const f = fixture("ash", false);
    f.yes("ferry");
    f.store.set(`${request}/offer/x`, { status: "pending-review", sources: "[]" });
    expect(f.preview().paperwork).toEqual([]);
    const g = fixture("keep", false);
    expect(g.preview().paperwork).toEqual([]);
  });
  test("one request names many lanes: each lane owns its candidates and proves its own landing", () => {
    const f = fixture("ash", false);
    const other = root + "notes/quay/old";
    f.store.set(other, { ...fields, title: other });
    const req = f.store.get(request)!;
    req["lanes"] = "ferry quay";
    req.text = JSON.stringify([{ title, action: "ash", reason: "r", sources: [copy] }, { title: other, action: "ash", reason: "r", sources: [copy] }]);
    expect(f.preview().entries[1]!.reasons.join(" ")).toContain("proved lane landing required");
    f.store.set(root + "lane-head/quay", { about: `spirit/quay@${"c".repeat(40)}`, ancestry: "in-develop" });
    expect(f.preview().entries[1]!.reasons.join(" ")).not.toContain("outside lane scope");
    expect(f.preview().entries[1]!.reasons.join(" ")).not.toContain("proved lane landing");
    expect(f.preview().lanes).toEqual(["ferry", "quay"]);
    f.store.set(root + "aftermath-invitation/quay", { about: "x" });
    f.yes("ferry");
    f.store.set(`${request}/yes/2`, { candidate: other, "candidate-digest": f.preview().entries[1]!.digest, action: "ash", by: "ferry", reason: "read the whole record" });
    expect(f.preview().entries.map(r => r.decision)).toEqual(["burn", "burn"]);
    expect(f.preview().paperwork).toContain(root + "aftermath-invitation/quay");
  });
});
});
