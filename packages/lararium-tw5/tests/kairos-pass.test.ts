import { describe, expect, it } from "vitest";
import { KILO_POINTER } from "../src/kilo-place.js";
import { CREST, HEARD } from "../src/talos-pass.js";
import { HOUSE_FACT, RAISE } from "../src/raise/raise-proposal.js";
import { kairosPass, KAIROS_HOLDS, KAIROS_TRUNK_FAULT, type KairosWiki } from "../src/kairos-pass.js";

const FORGE = "lar:///ha.ka.ba/shrine/spirit/ahi-nalu/forge-arm";
const GRAMMAR = "lar:///ha.ka.ba/shrine/spirit/ahi-nalu/grammar-arm";
type Fields = Record<string, string>;

/** A Map-backed wiki holding the pointer that names both arms; `extra` lays more records. */
function house(extra: Fields[] = [], pointer: Fields = {}): KairosWiki & { map: Map<string, Fields> } {
  const map = new Map<string, Fields>();
  const wiki = {
    map,
    get: (t: string) => map.get(t),
    put: (f: Fields) => { map.set(f["title"]!, { ...f }); },
    remove: (t: string) => { map.delete(t); },
    titles: (p: string) => [...map.keys()].filter((t) => t.startsWith(p)).sort(),
  };
  wiki.put({ title: KILO_POINTER, passes: "kairos", "kairos-forge": FORGE, "kairos-grammar": GRAMMAR, ...pointer });
  for (const f of extra) wiki.put(f);
  return wiki;
}
/** The kairos msgs standing in an arm's stream. */
const tips = (w: KairosWiki & { map: Map<string, Fields> }, arm: string): Fields[] =>
  [...w.map.values()].filter((f) => f["title"]!.startsWith(`${arm}/msg/hear/`));

const handback = { title: "lar:///ha.ka.ba/shrine/spirit/x/msg/hear/h1", listenable: "handback", unproven: "the keeper restart", touches: "packages/a/src" };
const fault = { title: `${KAIROS_TRUNK_FAULT}ewer`, text: "trunk read red" };
const heard = (key: string, rev: string) => ({ title: `${HEARD}${key}`, ready: "yes", branch: `bench/p/${key}`, rev });
const crest = (key: string, breath: string, cause: string) => ({ title: `${CREST}${key}`, breath, "caused-by": cause });

describe("the moments", () => {
  it("a handback carrying something unproven tips; a proven one stays quiet", () => {
    const w = house([handback, { ...handback, title: `${handback.title}2`, unproven: "" }]);
    kairosPass(w);
    const all = [...tips(w, FORGE), ...tips(w, GRAMMAR)];
    expect(all.length).toBeGreaterThan(0);
    for (const m of all) { expect(m["note"]).toMatch(/^kairos:/); expect(m["caused-by"]).toBe(handback.title); }
  });

  it("a trunk turning red tips", () => {
    const w = house([fault]);
    kairosPass(w);
    expect(tips(w, FORGE)[0]!["note"]).toMatch(/^kairos: .*trunk/);
  });

  it("a readied head whose crest closed without landing it tips", () => {
    const w = house([heard("a", "r1"), crest("c1", "refused", "bench/p/a@r1")]);
    kairosPass(w);
    expect(tips(w, FORGE).length + tips(w, GRAMMAR).length).toBeGreaterThan(0);
  });

  it("a readied head tips once N other landings pass it over, and not before (no clock)", () => {
    const w = house([heard("a", "r1")], { "kairos-passed": "2" });
    kairosPass(w); // the head is first seen: baseline, no tip
    w.put(crest("c1", "landed", "bench/p/b@r2"));
    kairosPass(w);
    expect(tips(w, FORGE).length + tips(w, GRAMMAR).length).toBe(0);
    w.put(crest("c2", "landed", "bench/p/c@r3"));
    kairosPass(w);
    expect(tips(w, FORGE).length + tips(w, GRAMMAR).length).toBeGreaterThan(0);
  });

  it("an operator answer tips", () => {
    const w = house([{ title: "lar:///ha.ka.ba/memory/ask/q1", column: "answered", "answered-by": "operator" }]);
    kairosPass(w);
    expect(tips(w, FORGE).length + tips(w, GRAMMAR).length).toBeGreaterThan(0);
  });

  it("a kina page changing column tips; its first sight only baselines", () => {
    const page = { title: "lar:///ha.ka.ba/kina/a-page", column: "open" };
    const w = house([page]);
    kairosPass(w);
    expect(tips(w, FORGE).length + tips(w, GRAMMAR).length).toBe(0);
    w.put({ ...page, column: "mending" });
    kairosPass(w);
    expect(tips(w, FORGE).length + tips(w, GRAMMAR).length).toBeGreaterThan(0);
  });
});

describe("the trunk passing the house unraised", () => {
  const REV = "a1a642d31fe5d37834618068de25e916dd203daf";
  const houseAt = (revision: string) => ({ title: HOUSE_FACT, revision, repo: "sdm" });
  const landing = (sha: string, repo = "sdm") => ({ title: `${CREST}${repo}-${sha}`, breath: "landed", landed: sha, repo, "caused-by": `bench/p/x@${sha}` });
  const count = (w: ReturnType<typeof house>) => tips(w, FORGE).length + tips(w, GRAMMAR).length;
  const land = (w: ReturnType<typeof house>, ...shas: string[]) => { for (const s of shas) { w.put(landing(s)); kairosPass(w); } };

  it("tips both arms once three landings pass the raised revision, naming the count and the revision", () => {
    const w = house([houseAt(REV), landing("0000000001")]);
    kairosPass(w); // first sight of the revision: the landings standing baseline
    land(w, "1111111111", "2222222222");
    expect(count(w)).toBe(0);
    land(w, "3333333333");
    expect(tips(w, FORGE).length).toBe(1);
    expect(tips(w, GRAMMAR).length).toBe(1);
    expect(tips(w, FORGE)[0]!["note"]).toMatch(/^kairos: 3 landings .*a1a642d31f/);
    expect(tips(w, FORGE)[0]!["caused-by"]).toBe(REV);
  });

  it("tips once per raised revision, and again after a raise moves it", () => {
    const w = house([houseAt(REV)], { "kairos-unraised": "1" });
    kairosPass(w);
    land(w, "1111111111", "2222222222");
    w.remove(`${CREST}sdm-1111111111`);
    w.remove(`${CREST}sdm-2222222222`);
    kairosPass(w);
    land(w, "3333333333");
    expect(count(w)).toBe(2);
    w.put(houseAt("3333333333"));
    kairosPass(w);
    expect(count(w)).toBe(2);
    land(w, "4444444444");
    expect(count(w)).toBe(4);
  });

  it("counts distinct heads on the house's repo only, never the raised head itself", () => {
    const w = house([houseAt(REV)], { "kairos-unraised": "2" });
    kairosPass(w);
    land(w, "1111111111");
    w.put({ ...landing("1111111111"), title: `${CREST}again` });
    w.put(landing("2222222222", "other"));
    w.put(landing(REV.slice(0, 10)));
    kairosPass(w);
    expect(count(w)).toBe(0);
  });

  it("a raise answered `raised <rev>` moves the revision where no house fact stands", () => {
    const w = house([{ title: RAISE, answer: "raised aaaaaaaaaa" }], { "kairos-unraised": "1" });
    kairosPass(w);
    land(w, "1111111111");
    expect(tips(w, FORGE)[0]!["note"]).toMatch(/aaaaaaaaaa/);
  });

  it("stays silent where no raised revision stands", () => {
    const w = house([], { "kairos-unraised": "1" });
    kairosPass(w);
    land(w, "1111111111");
    expect(count(w)).toBe(0);
  });
});

describe("the guards", () => {
  it("one kairos per moment per caused-by: a red trunk tips once however often the pass runs or the note moves", () => {
    const w = house([fault]);
    kairosPass(w);
    const n = tips(w, FORGE).length + tips(w, GRAMMAR).length;
    kairosPass(w);
    w.put({ ...fault, text: "trunk read red again after another push" });
    kairosPass(w);
    expect(tips(w, FORGE).length + tips(w, GRAMMAR).length).toBe(n);
  });

  it("a healed trunk lets the next red tip again", () => {
    const w = house([fault]);
    kairosPass(w);
    const n = tips(w, FORGE).length + tips(w, GRAMMAR).length;
    w.remove(fault.title);
    kairosPass(w);
    w.put(fault);
    kairosPass(w);
    expect(tips(w, FORGE).length + tips(w, GRAMMAR).length).toBe(n * 2);
  });

  it("routes to the familiar holding the touched files, and to both arms where nobody holds them", () => {
    const held = house([{ title: `${KAIROS_HOLDS}${GRAMMAR}`, paths: "packages/a" }, handback]);
    kairosPass(held);
    expect(tips(held, GRAMMAR).length).toBe(1);
    expect(tips(held, FORGE).length).toBe(0);
    const bare = house([handback]);
    kairosPass(bare);
    expect(tips(bare, GRAMMAR).length).toBe(1);
    expect(tips(bare, FORGE).length).toBe(1);
  });

  it("stands silent where the pointer names no arm", () => {
    const w = house([handback], { "kairos-forge": "", "kairos-grammar": "" });
    kairosPass(w);
    expect(tips(w, FORGE).length + tips(w, GRAMMAR).length).toBe(0);
  });
});
