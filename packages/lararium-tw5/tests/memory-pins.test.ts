/**
 * memory-pins — the root inventory and the retain verdict (working-memory-stage#/pins, wave memory-stage-profile-roots; the alpha
 * set-aside's kairos gate item 2): live roots, their transitive reach and family slots, the briefs' and the host scan's outside
 * pointers stay pinned; a landed lane, an orphan and a stream's earlier entries do not; every gap names its cure; a missing or
 * faulted profile, an unknown kind or owner, a hold, an undeclared or unknown frontier, a pin and an
 * unresolved citation each retain a candidate. RED-FIRST: written before the fold, by memory-stage#6.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/working-memory-stage
 */
import { describe, expect, test, beforeAll } from "vitest";
import { FACE_PROFILE, REALM_PROFILE } from "../src/memory-profile.js";
import { OUTSIDE_SCAN, outsideScanOf, outsideScanText, referencesOf } from "../src/memory-pins.js";
import { bootTestWiki, wikiSkip, skipNote } from "./test-wiki.js";
import type { TW5Engine } from "../src/tw5-vm.js";

const M = "lar:///ha.ka.ba/memory/";
const STAGE: Array<Record<string, string>> = [
  { title: `${M}state/course`, text: `the course names [[${M}forge/lane-a]] and ${M}work/gone.` },
  { title: `${M}forge/lane-a`, text: `plan: read \`${M}misc/reached\` then {{${M}reference/x#/slot}}`, brief: "", tags: "work/held" },
  { title: `${M}forge/lane-a#/plan`, text: "a slot of the lane" },
  { title: `${M}forge/lane-done`, text: `landed; it named ${M}misc/orphan`, tags: "work/landed" },
  { title: `${M}forge/lane-b`, text: "open", brief: `<<~ set to=\`${M}misc/briefed\`>> read your work`, tags: "work/summoned" },
  { title: `${M}reference/x`, text: "what holds" },
  { title: `${M}reference/x#/slot`, text: "a held slot" },
  { title: `${M}misc/reached`, text: "reached from an open lane" },
  { title: `${M}misc/briefed`, text: "named by a brief" },
  { title: `${M}misc/orphan`, text: "nothing live names me" },
  { title: `${M}misc/from-memory`, text: "a ~/.claude memory file names me" },
  { title: `${M}stream/skein-1`, stream: "skein#1", text: "" },
  { title: `${M}stream/skein-1-aaaaaaaa-first`, stream: "skein#1", note: "first", text: "" },
  { title: `${M}stream/skein-1-bbbbbbbb-second`, stream: "skein#1", note: "second", prev: `${M}stream/skein-1-aaaaaaaa-first`, text: "" },
];

describe("the pointer rule and the scan record", () => {
  test("RED 1: every lar: pointer reads, code spans and sigil values too; prose punctuation leaves", () => {
    expect(referencesOf(`see \`${M}a\`, [[${M}b]] and ${M}c. Also <<~ set to=\`${M}d#/e\`>> and **${M}f**`)).toEqual([`${M}a`, `${M}b`, `${M}c`, `${M}d#/e`, `${M}f`]);
  });

  test("RED 2: the scan text carries one SOURCE per read and one POINT per distinct pointer under the reach; it reads back", () => {
    const text = outsideScanText([
      { label: "claude-memory/MEMORY.md", sha256: "ab", text: `read ${M}state/course and ${M}state/course and lar:///ha.ka.ba/lares/api/filters, not ${M}` },
    ], [M]);
    const scan = outsideScanOf(text);
    expect(scan.sources).toEqual(["claude-memory/MEMORY.md"]);
    expect(scan.points).toEqual([{ uri: `${M}state/course`, source: "claude-memory/MEMORY.md" }]);
    expect(text).toContain("SOURCE claude-memory/MEMORY.md sha256=ab points=1");
  });
});

describe("the scan record stores what a reader acts on", () => {
  const reads = [
    { label: "a.md", sha256: "aa", text: `read ${M}state/course` },
    { label: "b.md", sha256: "bb", text: "no pointers here" },
    { label: "c.md", sha256: "cc", text: "none either" },
  ];
  test("RED 8: a source naming no pointer writes no SOURCE line; one COUNT line tallies every read", () => {
    const text = outsideScanText(reads, [M]);
    expect(text).not.toContain("b.md");
    expect(text).toContain("COUNT sources=3 pointed=1 unpointed=2");
    expect(outsideScanOf(text).sources).toEqual(["a.md"]);
  });

  test("RED 9: a prior record turns into CHANGED and GONE lines, the diff since the last scan", () => {
    const prior = outsideScanText(reads, [M]);
    expect(outsideScanText(reads, [M], prior)).toContain("SINCE changed=0 gone=0");
    const next = [{ label: "a.md", sha256: "a2", text: `read ${M}state/course and ${M}work/new` }, { label: "d.md", sha256: "dd", text: `see ${M}misc/d` }];
    const text = outsideScanText(next, [M], prior);
    expect(text).toContain("SINCE changed=2 gone=0");
    expect(text).toContain("CHANGED a.md");
    expect(text).toContain("CHANGED d.md");
    expect(outsideScanText([next[1]!], [M], prior)).toContain("GONE a.md");
  });
});

describe.skipIf(wikiSkip)(`the inventory and the verdict in a booted house wiki${skipNote}`, () => {
  let e: TW5Engine;
  const PROFILE = `${M}state/test-profile`;
  beforeAll(async () => { e = await bootTestWiki({ tiddlers: STAGE }); }, 60_000);
  const pins = (view = "all", profile = FACE_PROFILE): string[] => e.wiki.filterTiddlers(`[lares.pins[${view}],[${profile}]]`);
  /** A profile the face adopted: the face's values, the frontier declared, extra lines appended. */
  const adopt = (extra = "", fields: Record<string, string> = {}): void => {
    const face = e.wiki.getTiddler(FACE_PROFILE)!.fields as Record<string, unknown>;
    e.setTiddler({ ...(face as Record<string, string>), title: PROFILE, "frontier-policy": "declared", ...fields, text: `${String(face["text"])}\n${extra}` });
  };

  test("RED 3: live roots, their reach and family slots stay pinned; a landed lane, an orphan and a stream's earlier entry do not", () => {
    const all = pins();
    for (const title of [`${M}state/course`, `${M}stream/skein-1`, `${M}forge/lane-a`, `${M}forge/lane-a#/plan`, `${M}misc/reached`, `${M}reference/x`, `${M}reference/x#/slot`, `${M}forge/lane-b`, `${M}stream/skein-1-bbbbbbbb-second`]) {
      expect(all).toContain(title);
    }
    for (const title of [`${M}forge/lane-done`, `${M}misc/orphan`, `${M}stream/skein-1-aaaaaaaa-first`, `${M}misc/from-memory`]) expect(all).not.toContain(title);
    const reasons = pins("reasons");
    expect(reasons).toContain(`${M}misc/reached · reach:${M}forge/lane-a`);
    expect(reasons).toContain(`${M}forge/lane-a#/plan · family:${M}forge/lane-a`);
    expect(pins("roots")).toContain(`${M}state/course`);
  });

  test("RED 4: a brief's pointer pins its target as outside; the host scan's POINT lines pin theirs once the record stands", () => {
    expect(pins("reasons")).toContain(`${M}misc/briefed · outside:brief`);
    expect(pins("gaps").join("\n")).toContain(`GAP scan-absent · SCAN ${OUTSIDE_SCAN}`);
    e.setTiddler({ title: OUTSIDE_SCAN, text: outsideScanText([{ label: "claude-memory/x.md", sha256: "00", text: `wake from ${M}misc/from-memory and ${M}misc/never-was` }], [M]) });
    expect(pins("outside")).toContain(`${M}misc/from-memory`);
    expect(pins("reasons")).toContain(`${M}misc/from-memory · outside:claude-memory/x.md`);
    const gaps = pins("gaps").join("\n");
    expect(gaps).not.toContain("scan-absent");
    expect(gaps).toContain(`GAP outside-missing · ${M}misc/never-was named by claude-memory/x.md (outside the wiki), no record · cure: true the pointer in claude-memory/x.md`);
    e.wiki.deleteTiddler(OUTSIDE_SCAN);
  });

  test("RED 5: a pointer to no record reads as a gap with its cure; an unbound wiki throws on a title view and reports on gaps", () => {
    expect(pins("gaps")).toContain(`GAP reach-missing · ${M}work/gone named by ${M}state/course, no record · cure: lares get title=${M}state/course (true the pointer, or restore ${M}work/gone from the projection git)`);
    expect(() => e.wiki.filterTiddlers("[lares.pins[]]")).toThrow(/profile-unbound/);
    expect(e.wiki.filterTiddlers("[lares.pins[gaps]]").join("\n")).toContain("FAULT profile-unbound");
    expect(() => pins("colour")).toThrow(/unknown view/);
  });

  test("RED 6: the realm profile runs the same machinery on its own values", () => {
    const realm = pins("all", REALM_PROFILE);
    expect(realm).toContain(`${M}state/course`);
    expect(realm).toContain(`${M}misc/reached`);
    expect(realm).not.toContain(`${M}forge/lane-b`.replace("lane-b", "lane-done"));
    expect(realm).not.toContain(`${M}stream/skein-1-bbbbbbbb-second`);
  });

  test("RED 7: every term retains: the shipped profile's undeclared frontier, a pin, an unknown kind or owner", () => {
    const rows = e.wiki.filterTiddlers(`[[${M}misc/orphan]] [[${M}forge/lane-a]] [[${M}misc/nowhere]] +[lares.retain[${FACE_PROFILE}]]`);
    expect(rows[0]).toMatch(new RegExp(`^RETAIN ${M}misc/orphan · kind unclassified .* ; owner unknown .* ; frontier undeclared`));
    expect(rows[1]).toContain(`pinned root:work`);
    expect(rows[2]).toMatch(/^RETAIN .*misc\/nowhere · record absent/);
    expect(e.wiki.filterTiddlers(`[[${M}misc/orphan]lares.retain[${M}state/no-such-profile]]`)[0]).toContain("profile profile-absent");
  });

  test("RED 8: under an adopted profile a classified, owned, unpinned record reads REVIEW; a hold, an unknown frontier and an unresolved citation each retain", () => {
    e.setTiddler({ title: `${M}misc/orphan`, text: "nothing live names me", "memory-kind": "log", owner: "lane-done" });
    adopt();
    expect(e.wiki.filterTiddlers(`[[${M}misc/orphan]lares.retain[${PROFILE}]]`)).toEqual([`REVIEW ${M}misc/orphan · kind=log · owner=lane-done`]);
    adopt(`HOLD ${M}misc/orphan the face reads it first`);
    expect(e.wiki.filterTiddlers(`[[${M}misc/orphan]lares.retain[${PROFILE}]]`)[0]).toContain("hold the face reads it first");
    adopt("READER glass ?");
    expect(e.wiki.filterTiddlers(`[[${M}misc/orphan]lares.retain[${PROFILE}]]`)[0]).toContain("frontier unknown for reader glass");
    adopt();
    e.setTiddler({ title: `${M}misc/orphan`, text: `cites ${M}misc/never-was`, "memory-kind": "log", owner: "lane-done" });
    expect(e.wiki.filterTiddlers(`[[${M}misc/orphan]lares.retain[${PROFILE}]]`)[0]).toContain(`citation unresolved ${M}misc/never-was`);
    adopt("", { "scent-mode": "always" });
    expect(e.wiki.filterTiddlers(`[[${M}misc/orphan]lares.retain[${PROFILE}]]`)[0]).toContain("profile field-invalid");
  });

  test("RED 9: a version-pinned citation `title@hash` resolves to its title and checks the record's own version", () => {
    const hash = "50441833ef123e3f4f2bd38c417110bda8c343a823c40e133895af8a3a9832a2";
    e.setTiddler({ title: `${M}mandate/50441833ef123e3f`, text: "the summons", "mandate-hash": hash });
    adopt();
    e.setTiddler({ title: `${M}misc/orphan`, text: `ran under ${M}mandate/50441833ef123e3f@${hash}`, "memory-kind": "log", owner: "lane-done" });
    expect(e.wiki.filterTiddlers(`[[${M}misc/orphan]lares.retain[${PROFILE}]]`)).toEqual([`REVIEW ${M}misc/orphan · kind=log · owner=lane-done`]);
    e.setTiddler({ title: `${M}misc/orphan`, text: `ran under ${M}mandate/50441833ef123e3f@${"0".repeat(64)}`, "memory-kind": "log", owner: "lane-done" });
    expect(e.wiki.filterTiddlers(`[[${M}misc/orphan]lares.retain[${PROFILE}]]`)[0]).toContain(`citation version differs ${M}mandate/50441833ef123e3f@${"0".repeat(64)}`);
    e.setTiddler({ title: `${M}misc/orphan`, text: `ran under ${M}mandate/ffffffffffffffff@${hash}`, "memory-kind": "log", owner: "lane-done" });
    expect(e.wiki.filterTiddlers(`[[${M}misc/orphan]lares.retain[${PROFILE}]]`)[0]).toContain(`citation unresolved ${M}mandate/ffffffffffffffff@${hash}`);
  });

  test("RED 10: a live lane's versioned pointer pins the record, never a missing-record gap", () => {
    const hash = "50441833ef123e3f4f2bd38c417110bda8c343a823c40e133895af8a3a9832a2";
    e.setTiddler({ title: `${M}forge/lane-a`, text: `plan: ${M}mandate/50441833ef123e3f@${hash}`, brief: "", tags: "work/held" });
    expect(pins("reasons")).toContain(`${M}mandate/50441833ef123e3f · reach:${M}forge/lane-a`);
    expect(pins("gaps").join("\n")).not.toContain("50441833ef123e3f@");
  });

  test("RED 11: prose in a log or working record pins nothing its burn's ghost cannot answer; a holding record's prose and a structural field still pin", () => {
    const row = (title: string): string => e.wiki.filterTiddlers(`[[${title}]lares.retain[${PROFILE}]]`)[0]!;
    const cand = (title: string): void => e.setTiddler({ title, text: "a spent note", "memory-kind": "log", owner: "lane-done" });
    adopt();
    for (const name of ["by-working", "by-holding", "by-field", "by-both"]) cand(`${M}misc/${name}`);
    e.setTiddler({ title: `${M}forge/lane-a`, text: `plan: ${M}misc/by-working and ${M}misc/by-both`, brief: "", tags: "work/held", "memory-kind": "working", list: `${M}misc/by-field` });
    e.setTiddler({ title: `${M}reference/x`, text: `holds ${M}misc/by-holding and ${M}misc/by-both`, "memory-kind": "holding" });
    expect(pins("reasons")).toContain(`${M}misc/by-working · reach:${M}forge/lane-a`);
    expect(row(`${M}misc/by-working`)).toBe(`REVIEW ${M}misc/by-working · kind=log · owner=lane-done`);
    expect(row(`${M}misc/by-holding`)).toContain(`pinned reach:${M}reference/x`);
    expect(row(`${M}misc/by-field`)).toContain(`pinned reach:${M}forge/lane-a`);
    expect(row(`${M}misc/by-both`)).toContain("pinned reach:");
  });
});
