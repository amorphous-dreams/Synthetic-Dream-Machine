/**
 * vulcan-pass: VULCAN'S HOUSE ARM (ruling lar:///ha.ka.ba/memory/rulings/sprites-gain-the-new-affordances). A hand lays each bench's
 * host facts as a record; the pass reads them beside the wake msgs and proposes reap or keep in the one msg shape (ruling
 * lar:///ha.ka.ba/memory/rulings/one-msg-shape), writes only what lacks, and touches no host. The open-ask read the forge keeper
 * runs stands here too. Driven over the pass's own Map wiki.
 */
import { describe, expect, test } from "vitest";
import {
  askOf, benchDecision, wakeHoldOf, benchFactTitle, decide, digestOf, inside, memoryWiki, openAsksOf, plainPath, proposalTitle, vulcanPass,
  BENCH_FACT, CREST, PROPOSAL, VULCAN_FROM, WAKE, type Fields,
} from "../src/vulcan-pass.js";

const fact = (bench: string, extra: Record<string, string> = {}): Fields => ({
  title: benchFactTitle(bench), bench, repo: "/m", head: "abc", branch: "refs/heads/bench/p/p.crosses.east",
  readable: "yes", dirty: "no", held: "no", body: "closed", landed: "yes", ...extra,
});
const wake = (slug: string, bench: string, returned = ""): Fields => ({ title: `${WAKE}${slug}`, bench, returned });
const hold = (slug: string, bench: string, returned = "") => wakeHoldOf(wake(slug, bench, returned));

describe("the decision a bench's recorded state makes", () => {
  test("unsaved work, a living body, a held claim and an unlanded head each keep it, ranked; past those it goes", () => {
    expect(decide({ dirty: true, live: true, closed: true, landed: true })).toEqual(["kept", "uncommitted work"]);
    expect(decide({ dirty: false, live: true, closed: false, landed: true })).toEqual(["kept", "body lives"]);
    expect(decide({ dirty: false, live: false, held: true, closed: false, landed: true })[1]).toBe("cut by this forge, body not yet logged");
    expect(decide({ dirty: false, live: false, closed: true, landed: false })).toEqual(["kept", "head neither landed nor pushed"]);
    expect(decide({ dirty: false, live: false, closed: true, landed: true })).toEqual(["reap", "body closed and head landed"]);
    expect(decide({ dirty: false, live: false, closed: false, landed: true })).toEqual(["reap", "no body, head landed"]);
    expect(decide({ dirty: false, live: false, closed: true, landed: true, readable: false })[0]).toBe("kept");
  });

  test("an open wake on the bench, beneath it, or above it keeps the bench as a living body; a returned one names it closed", () => {
    for (const at of ["/b/x", "/b/x/sub", "/b"]) expect(benchDecision(fact("/b/x", { body: "none" }), [hold("w", at)])).toEqual({ decision: ["kept", "body lives"], open: true });
    expect(benchDecision(fact("/b/x", { body: "none" }), [hold("w", "/b/x/", "2026-12-15")])).toEqual({ decision: ["reap", "body closed and head landed"], open: false });
    expect(benchDecision(fact("/b/x"), [hold("w", "/b/xy")]).open).toBe(false);
  });

  test("an open wake naming no bench could hold any bench: never guessed away", () => {
    expect(benchDecision(fact("/b/x"), [hold("lost", "")]).decision).toEqual(["kept", `open wake has no bench: ${WAKE}lost`]);
    expect(benchDecision(fact("/b/x"), [hold("back", "", "2026-12-15")]).decision[0]).toBe("reap");
  });

  test("a fact the hand could not read keeps its bench and names the cause", () => {
    expect(benchDecision(fact("/b/x", { readable: "no", why: "current worktree" }), []).decision).toEqual(["kept", "current worktree"]);
  });
});

describe("the pass: proposals in the one msg shape, written only where they lack", () => {
  test("each bench fact earns one proposal aimed at its bench, naming who fired, what fired and what the hand runs", () => {
    const wiki = memoryWiki([fact("/b/done"), fact("/b/work", { dirty: "yes" }), fact("/b/far", { place: "forge-node" }), wake("w", "/b/open"), fact("/b/open", { body: "none" })]);
    const answer = vulcanPass(wiki);
    expect(answer.proposals.map((p) => [p["msg-to"], p["subscribable"], p["why"]])).toEqual([
      ["/b/done", "reap", "body closed and head landed"],
      ["/b/far", "reap", "body closed and head landed"],
      ["/b/open", "keep", "body lives"],
      ["/b/work", "keep", "uncommitted work"],
    ]);
    const done = wiki.get(proposalTitle("/b/done"))!;
    // each proposal rests as an act stream of Vulcan's own shrine, its address fields msg-to / msg-from alone
    expect(proposalTitle("/b/done")).toMatch(/^lar:\/\/\/ha\.ka\.ba\/shrine\/sprite\/vulcan\/bench-[0-9a-f]{16}$/);
    expect(Object.keys(done).filter((k) => k === "to" || k === "from")).toEqual([]);
    expect(done).toMatchObject({ "msg-to": "/b/done", "msg-from": VULCAN_FROM, listenable: "bench-fact", subscribable: "reap", "wake-open": "no" });
    expect(done["caused-by"]).toMatch(/^[0-9a-f]{16}$/);
    expect(done["place"]).toBeUndefined();
    expect(wiki.get(proposalTitle("/b/far"))!["place"]).toBe("forge-node");
    expect(wiki.get(proposalTitle("/b/open"))!["wake-open"]).toBe("yes");
    expect(answer.wrote).toHaveLength(4);
  });

  test("a second pass over standing records writes nothing; a moved fact re-proposes under a new caused-by", () => {
    const wiki = memoryWiki([fact("/b/x")]);
    const first = vulcanPass(wiki).proposals[0]!;
    expect(vulcanPass(wiki).wrote).toEqual([]);
    wiki.put(fact("/b/x", { dirty: "yes" }));
    const again = vulcanPass(wiki);
    expect(again.wrote).toEqual([proposalTitle("/b/x")]);
    expect(again.proposals[0]!["subscribable"]).toBe("keep");
    expect(again.proposals[0]!["caused-by"]).not.toBe(first["caused-by"]);
  });

  test("a wake opening on a bench moves its proposal; a proposal whose fact left leaves with it", () => {
    const wiki = memoryWiki([fact("/b/x"), fact("/b/y")]);
    vulcanPass(wiki);
    wiki.put(wake("w", "/b/x"));
    wiki.remove(benchFactTitle("/b/y"));
    const answer = vulcanPass(wiki);
    expect(answer.wrote).toEqual([proposalTitle("/b/x")]);
    expect(answer.removed).toEqual([proposalTitle("/b/y")]);
    expect(wiki.titles(PROPOSAL)).toEqual([proposalTitle("/b/x")]);
    expect(wiki.get(proposalTitle("/b/x"))!["subscribable"]).toBe("keep");
  });

  test("the pass writes only proposals: the facts and the wakes stand as laid", () => {
    // another act stream in Vulcan's shrine stands as laid too: the pass trims only the proposals it wrote
    const wiki = memoryWiki([fact("/b/x"), wake("w", "/b/z"), { title: "lar:///ha.ka.ba/shrine/sprite/vulcan/hand-act-disk", breath: "ask" }]);
    const before = new Map([...wiki.store].map(([k, v]) => [k, { ...v }]));
    vulcanPass(wiki);
    for (const [title, fields] of before) expect(wiki.get(title)).toEqual(fields);
    expect([...wiki.store.keys()].filter((t) => !before.has(t)).every((t) => t.startsWith(PROPOSAL))).toBe(true);
    expect(benchFactTitle("/b/x").startsWith(BENCH_FACT)).toBe(true);
    expect(benchFactTitle("/b/x/")).toBe(benchFactTitle("/b/./x"));
  });
});

describe("the open ask", () => {
  const ask = { title: `${WAKE}0123`, tags: "wake", place: "forge-node", breath: "ask", asked: "m1", cap: "claude-cli", prompt: "p", cwd: "/home/forge", branch: "bench/f" };
  test("a wake breathing ask at forge-node asks a launch; any other breath, tag or place asks nothing", () => {
    expect(askOf(ask)).toEqual({ title: ask.title, asked: "m1", kind: "launch", ask: { cap: "claude-cli", prompt: "p", cwd: "/home/forge", model: null, log: null, branch: "bench/f" } });
    for (const breath of ["om", "hum", "refused"]) expect(askOf({ ...ask, breath })).toBeNull();
    expect(askOf({ ...ask, tags: "summons" })).toBeNull();
    expect(askOf({ ...ask, place: "herm-lanai" })).toBeNull();
    expect(askOf({ ...ask, tags: "[[wake]] x", "doors-only": "true" })!.ask).toMatchObject({ doorsOnly: true });
  });
  test("a crest msg asks the land hand; the pass names every open ask its records hold", () => {
    const land = { title: `${CREST}c1`, tags: "crest", breath: "ask", subscribable: "land", "caused-by": "bench/p/x@abc1234", target: "develop" };
    expect(askOf(land)).toEqual({ title: land.title, asked: "", kind: "land", ask: { heads: [{ branch: "bench/p/x", sha: "abc1234" }], target: "develop", repo: null } });
    expect(askOf({ title: "lar:///ha.ka.ba/memory/land/l1", tags: "land", breath: "ask", about: "bench/p/x@abc1234" })).toBeNull();
    expect(openAsksOf([ask, { ...ask, breath: "om" }, land, undefined]).map((a) => a.kind)).toEqual(["launch", "land"]);
    expect(vulcanPass(memoryWiki([ask, land])).asks.map((a) => a.title)).toEqual([ask.title, land.title]);
  });
});

describe("pure path and digest helpers", () => {
  test("paths read plain and nest strictly", () => {
    expect(plainPath("/a/./b//c/../d/")).toBe("/a/b/d");
    expect(inside("/b", "/b/x")).toBe(true);
    expect(inside("/b", "/b")).toBe(false);
    expect(inside("/b", "/bx")).toBe(false);
    expect(inside("/", "/x")).toBe(true);
  });
  test("the digest reads stable and distinct", () => {
    expect(digestOf("a")).toBe(digestOf("a"));
    expect(digestOf("a")).not.toBe(digestOf("b"));
  });
});
