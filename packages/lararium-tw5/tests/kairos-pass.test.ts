import { describe, expect, it } from "vitest";
import { KILO_POINTER } from "../src/kilo-place.js";
import { CREST, HEARD } from "../src/talos-pass.js";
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
