// talos-side: what a stream asks gathers into one side run, and each asker hears its own answer, read against trunk's newest whole run.
import { describe, expect, it } from "vitest";
import { RUN, SIDE, type CiWiki } from "../src/talos-ci.js";
import { SIDE_WORD, sideJob, sidePass, type SideHead } from "../src/talos-side.js";
import { askOf } from "../src/vulcan-pass.js";

type F = Record<string, string>;
const AT = { forge: "node", repo: "r" }, A = "a".repeat(40), B = "b".repeat(40), C = "c".repeat(40);
const slot = (pet: string, bearing: string) => `lar:///ha.ka.ba/shrine/spirit/${pet}/${bearing}#/cloud`;
const house = () => {
  const held = new Map<string, F>(); let writes = 0;
  const wiki: CiWiki = { get: (t) => held.get(t), put: (f) => { writes++; held.set(f["title"]!, { ...f }); }, remove: (t) => { writes++; held.delete(t); }, titles: (p) => [...held.keys()].filter((t) => t.startsWith(p)).sort() };
  const lay = (title: string, fields: F) => { held.set(title, { ...held.get(title), title, ...fields }); sidePass(wiki, AT); };
  const heads = () => JSON.parse(held.get(SIDE)!["heads"]!) as SideHead[];
  const pushed = (behind = 0, refused: F = {}) => ({ pushed: JSON.stringify({ turn: held.get(SIDE)!["turn"], sha: C, trunk: C, heads: heads().map((h) => ({ ...h, behind })), refused }) });
  const answer = (conclusion: string, jobs: unknown[] = [], green: string[] = []) => ({ answer: JSON.stringify({ turn: held.get(SIDE)!["turn"], conclusion, url: "https://run/1", jobs, green }) });
  const word = (pet: string, bearing: string, turn = "1") => held.get(`${SIDE_WORD}${turn}-${pet}-${bearing}`);
  return { held, wiki, lay, heads, pushed, answer, word, passes: () => { const was = writes; sidePass(wiki, AT); return writes - was; } };
};
const red = (h: SideHead, tests: string[], more = {}) => ({ job: sideJob(h), conclusion: "failure", steps: ["Run the files this head names"], tests, ...more });

describe("talos-side", () => {
  it("one run stands open: later asks wait, a newer head replaces its own, and the next turn takes them all", () => {
    const h = house();
    h.lay(slot("ahi", "a.b.c"), { head: A, files: "tools/x.test.mjs" });
    expect(h.held.get(SIDE)).toMatchObject({ turn: "1", forge: "node", repo: "r" });
    expect(h.heads()).toEqual([{ branch: "bench/ahi/a.b.c", sha: A, files: ["tools/x.test.mjs"] }]);
    h.lay(slot("kai", "d.e.f"), { head: A, files: "tools/y.test.mjs" });
    h.lay(slot("kai", "d.e.f"), { head: B, files: "tools/y.test.mjs tools/z.test.mjs" });
    expect(h.held.get(SIDE)!["turn"], "the open run keeps the lane").toBe("1");
    expect(h.passes(), "a second pass writes nothing").toBe(0);
    h.lay(SIDE, { ...h.pushed(), ...h.answer("success") });
    expect(h.word("ahi", "a.b.c")!["note"]).toBe("Side run on a.b.c@aaaaaaaaaa: 1 file ran, green; run https://run/1.");
    expect(askOf(h.word("ahi", "a.b.c")), "the tell hand reads the word as its own").toMatchObject({ kind: "tell", ask: { pet: "ahi", cause: slot("ahi", "a.b.c") } });
    expect(h.held.get(SIDE)!["turn"]).toBe("2");
    expect(h.held.get(SIDE)!["answer"], "the last turn's answer left with it").toBeUndefined();
    expect(h.heads()).toEqual([{ branch: "bench/kai/d.e.f", sha: B, files: ["tools/y.test.mjs", "tools/z.test.mjs"] }]);
  });

  it("each head answers for its own reds alone, read against trunk's newest whole run", () => {
    const h = house();
    h.held.set(`${RUN}7-1`, { title: `${RUN}7-1`, ...AT, event: "workflow_dispatch", run: "7", attempt: "1", target: "develop", head: C, conclusion: "failure", jobs: JSON.stringify([{ job: "Test cell mesh", conclusion: "failure", steps: ["Run tests"], tests: ["p/old.test.ts > stays red"] }]) });
    h.held.set(slot("kai", "d.e.f"), { title: slot("kai", "d.e.f"), head: B, files: "p/ok.test.ts" });
    h.lay(slot("ahi", "a.b.c"), { head: A, files: "p/old.test.ts p/new.test.ts tools/x.test.mjs" });
    const [ahi, kai] = h.heads();
    h.lay(SIDE, { ...h.pushed(3), ...h.answer("failure", [red(ahi!, ["p/old.test.ts > stays red", "p/new.test.ts > broke", "tools/x.test.mjs > node --test read it red"])], [sideJob(kai!)]) });
    const note = h.word("ahi", "a.b.c")!["note"]!;
    expect(note).toContain("newly failing: p/new.test.ts (broke) (red here; trunk stands 3 landings ahead and may already carry the cure)");
    expect(note).toContain("1 also failed on develop@cccccccccc");
    expect(note).toContain("unsure, since develop@cccccccccc names nothing to compare: tools/x.test.mjs");
    expect(h.word("kai", "d.e.f")!["note"]).toContain("1 file ran, green");
    expect(h.held.get(slot("ahi", "a.b.c"))!["text"]).toBe(note);
  });

  it("trunk's cell cut short leaves every name it lacks unsure, and no whole run at all blames nobody", () => {
    const h = house();
    const RUN7 = { title: `${RUN}7-1`, ...AT, event: "workflow_dispatch", run: "7", attempt: "1", target: "develop", head: C, conclusion: "failure", jobs: JSON.stringify([{ job: "E2E / 1", conclusion: "cancelled", steps: ["Run shard"], tests: ["q.test.ts > x"], cut: true }]) };
    h.held.set(RUN7.title, RUN7);
    h.lay(slot("ahi", "a.b.c"), { head: A, files: "p/new.test.ts" });
    h.lay(SIDE, { ...h.pushed(), ...h.answer("failure", [red(h.heads()[0]!, ["p/new.test.ts > broke"])]) });
    expect(h.word("ahi", "a.b.c")!["note"]).toMatch(/nothing newly failing; unsure.*p\/new\.test\.ts/);
    const bare = house();
    bare.lay(slot("ahi", "a.b.c"), { head: A, files: "p/new.test.ts" });
    bare.lay(SIDE, { ...bare.pushed(), ...bare.answer("failure", [red(bare.heads()[0]!, ["p/new.test.ts > broke"])]) });
    expect(bare.word("ahi", "a.b.c")!["note"]).toContain("no whole run of trunk names what stood red before it");
  });

  it("RED: a run that ended before a head's cell, or that a hand set aside, never reads green", () => {
    for (const end of [(h: ReturnType<typeof house>) => ({ ...h.pushed(), ...h.answer("cancelled") }), (h: ReturnType<typeof house>) => ({ ...h.pushed(), ...h.answer("failure", [{ job: "Plan", conclusion: "failure", steps: ["Derive one cell per head"] }]) }), () => ({ aside: "GitHub never listed it" })]) {
      const h = house();
      h.lay(slot("ahi", "a.b.c"), { head: A, files: "p/a.test.ts" });
      h.lay(SIDE, end(h));
      expect(h.word("ahi", "a.b.c")!["note"]).toMatch(/unmeasured.*ask again/);
      expect(h.word("ahi", "a.b.c")!["note"]).not.toContain("green");
      h.lay(slot("ahi", "a.b.c"), { read: "" });
      expect(h.held.get(SIDE)!["turn"], "the same ask laid again runs again").toBe("2");
    }
  });

  it("an answer that names an older turn reads as nothing; a refused name rides beside what ran; a malformed ask refuses in its slot", () => {
    const h = house();
    h.lay(slot("ahi", "a.b.c"), { head: "abc", files: "p/a.test.ts" });
    expect(h.held.get(SIDE)).toBeUndefined();
    expect(h.held.get(slot("ahi", "a.b.c"))).toBeUndefined();
    h.held.set("lar:///ha.ka.ba/shrine/spirit/ahi/a.b.c#/bench/node/r", { title: "x" });
    h.lay(slot("ahi", "a.b.c"), { head: "abc", files: "p/a.test.ts" });
    expect(h.held.get(slot("ahi", "a.b.c"))!["text"]).toMatch(/^Refused: an ask names/);
    h.lay(slot("ahi", "a.b.c"), { head: A, files: "p/a.test.ts p/gone.test.ts" });
    h.lay(SIDE, { ...h.pushed(), answer: JSON.stringify({ turn: "0", conclusion: "success", url: "", jobs: [], green: [] }) });
    expect(h.word("ahi", "a.b.c")).toBeUndefined();
    h.lay(SIDE, { ...h.pushed(0, { "bench/ahi/a.b.c": "refused, no test file of that name at that head: p/gone.test.ts" }), ...h.answer("success") });
    expect(h.word("ahi", "a.b.c")!["note"]).toMatch(/refused, no test file.*p\/gone\.test\.ts; .*green/);
  });

  it("their yin: a told word leaves, and an answered slot leaves with its stream's last bench slot, never before its word went out", () => {
    const h = house(), bench = "lar:///ha.ka.ba/shrine/spirit/ahi/a.b.c#/bench/node/r";
    h.held.set(bench, { title: bench });
    h.lay(slot("ahi", "a.b.c"), { head: A, files: "p/a.test.ts" });
    h.lay(SIDE, { ...h.pushed(), ...h.answer("success") });
    h.held.delete(bench); sidePass(h.wiki, AT);
    expect(h.held.has(slot("ahi", "a.b.c")), "its word still waits").toBe(true);
    h.lay(`${SIDE_WORD}1-ahi-a.b.c`, { breath: "told" });
    expect([...h.held.keys()]).toEqual([SIDE]);
    expect(h.passes()).toBe(0);
  });
});
