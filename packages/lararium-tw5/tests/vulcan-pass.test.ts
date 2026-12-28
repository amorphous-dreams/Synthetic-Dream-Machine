import { forgePasses } from "../src/modules/forge-passes.js";
/**
 * vulcan-pass: VULCAN'S HOUSE ARM (ruling lar:///ha.ka.ba/memory/rulings/sprites-gain-the-new-affordances). A hand lays each bench's
 * host facts as a record; the pass reads them beside the wake msgs and proposes reap or keep in the one msg shape (ruling
 * lar:///ha.ka.ba/memory/rulings/one-msg-shape), writes only what lacks, and touches no host. The open-ask read the forge keeper
 * runs stands here too. Driven over the pass's own Map wiki.
 */
import { describe, expect, test } from "vitest";
import { HOUSE_REPO, NODE_FORGE, TrunkUnnamed, forgeRepoTitle, trunkFactTitle } from "@lararium/mesh/config-defaults";
import { bootTestWiki, wikiSkip, skipNote } from "./test-wiki.js";
import { standKilo, type KiloTw5Wiki } from "../src/modules/kilo.js";
import { askOf, benchDecision, wakeHoldOf, benchFactTitle, bytesOf, decide, diskGaugeOf, diskTitle, digestOf, dockerDfOf, duOf, gitObjectsOf, inside, memoryWiki, openAsksOf, plainPath, proposalTitle, vulcanPass, vulcanWakes, wakesOf, BENCH_FACT, CREST, DISK, DISK_KINDS, KILO_POINTER, PROPOSAL, STREAMS, VULCAN_FROM, WAKE, type Fields } from "../src/vulcan-pass.js";
import { raiseAnsweredOff, raiseAskOf, raisePass, raiseProposalOf, trunkOf, HOUSE_FACT, RAISE, RAISE_PLACE, TRUNK_FACTS } from "../src/raise/raise-proposal.js";
import { sameRevision } from "../src/raise/raise-revision.js";

const fact = (bench: string, extra: Record<string, string> = {}): Fields => ({
  title: benchFactTitle(bench), bench, repo: "/m", head: "abc", branch: "refs/heads/bench/p/p.crosses.east",
  readable: "yes", dirty: "no", held: "no", body: "closed", landed: "yes", ...extra,
});
const wake = (slug: string, bench: string, returned = ""): Fields => ({ title: `${STREAMS}${slug}`, subscribable: "om", breath: returned ? "hum" : "om", bench, returned });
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

  test("RED a head standing only at its cut reaps as nothing landed (codex.breathes-its.wake)", () => {
    expect(decide({ dirty: false, live: false, closed: true, landed: true, carried: false })).toEqual(["reap", "body closed, nothing landed"]);
    expect(decide({ dirty: false, live: false, closed: false, landed: true, carried: false })).toEqual(["reap", "no body, nothing landed"]);
    expect(benchDecision(fact("/b/x", { "at-cut": "yes" }), []).decision).toEqual(["reap", "body closed, nothing landed"]);
    expect(benchDecision(fact("/b/x", { "at-cut": "no" }), []).decision).toEqual(["reap", "body closed and head landed"]);
    // A failed body and unsaved work keep it whatever its head carries.
    expect(decide({ dirty: true, live: false, closed: true, landed: true, carried: false })[0]).toBe("kept");
  });

  test("an open wake on the bench, beneath it, or above it keeps the bench as a living body; a returned one names it closed", () => {
    for (const at of ["/b/x", "/b/x/sub", "/b"]) expect(benchDecision(fact("/b/x", { body: "none" }), [hold("w", at)])).toEqual({ decision: ["kept", "body lives"], open: true });
    expect(benchDecision(fact("/b/x", { body: "none" }), [hold("w", "/b/x/", "2026-12-15")])).toEqual({ decision: ["reap", "body closed and head landed"], open: false });
    expect(benchDecision(fact("/b/x"), [hold("w", "/b/xy")]).open).toBe(false);
  });

  test("a wake whose body hummed or whose crest cut ends its hold, though it carries no returned (forge-benches-never-reap)", () => {
    for (const breath of ["hum", "cut"]) {
      const ended = wakeHoldOf({ title: `${STREAMS}w`, subscribable: "om", breath, bench: "/b/x" });
      expect(benchDecision(fact("/b/x", { body: "none" }), [ended])).toEqual({ decision: ["reap", "body closed and head landed"], open: false });
      expect(benchDecision(fact("/b/y"), [{ ...ended, bench: "" }]).decision[0]).toBe("reap");
    }
    expect(benchDecision(fact("/b/x", { body: "none" }), [wakeHoldOf({ title: `${STREAMS}w`, subscribable: "om", breath: "ah", bench: "/b/x" })]).decision).toEqual(["kept", "body lives"]);
  });

  test("RED an open wake naming no bench holds the bench its own name rides, never every arm's (one-breath.holds-one.bench)", () => {
    const lost = hold("p/lost.in.fog", "");
    const on = (branch: string) => benchDecision(fact("/b/x", { branch }), [lost]).decision;
    expect(on("refs/heads/bench/p/lost.in.fog")).toEqual(["kept", `open wake has no bench: ${STREAMS}p/lost.in.fog`]);
    expect(on("refs/heads/bench/p/other.arm.lands")[0]).toBe("reap");
  });

  test("an open wake naming no bench could hold any bench on no arm branch: never guessed away", () => {
    expect(benchDecision(fact("/b/x", { branch: "" }), [hold("lost", "")]).decision).toEqual(["kept", `open wake has no bench: ${STREAMS}lost`]);
    expect(benchDecision(fact("/b/x", { branch: "" }), [hold("back", "", "2026-12-15")]).decision[0]).toBe("reap");
    // A held ask naming no bench never launched a body: it holds the bench its own name rides, and no detached one.
    const paused = { ...hold("p/lost.in.fog", ""), breath: "held" };
    expect(benchDecision(fact("/b/x", { branch: "" }), [paused]).decision[0]).toBe("reap");
    expect(benchDecision(fact("/b/x", { branch: "refs/heads/bench/p/lost.in.fog" }), [paused]).decision[0]).toBe("kept");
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
    // each proposal rests in the temp/state plane (derived, awaiting a hand: never a fleet's), its address fields msg-to / msg-from alone
    expect(proposalTitle("/b/done")).toMatch(/^\$:\/state\/lares\/vulcan\/bench-[0-9a-f]{16}$/);
    expect(benchFactTitle("/b/done")).toMatch(/^\$:\/state\/lares\/vulcan\/fact\/[0-9a-f]{16}$/);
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

describe("the wakes, the pointer and the store's own fields", () => {
  test("only a summoned stream breathing, unrefused, holds a bench", () => {
    const wiki = memoryWiki([wake("a", "/b/a"), { ...wake("b", "/b/b"), breath: "refused" }, { ...wake("c", "/b/c"), subscribable: "summons" }, { title: `${WAKE}d`, bench: "/b/d", returned: "" }]);
    expect(wakesOf(wiki).map((w) => w.bench)).toEqual(["/b/a"]);
  });
  test("the pass wakes in kilo only where the pointer names vulcan", () => {
    expect(vulcanWakes(memoryWiki())).toBe(false);
    expect(vulcanWakes(memoryWiki([{ title: KILO_POINTER, passes: "placement talos" }]))).toBe(false);
    expect(vulcanWakes(memoryWiki([{ title: KILO_POINTER, passes: "placement talos vulcan" }]))).toBe(true);
  });
  test("a store's own fields on a standing proposal never re-write it; a dropped place does", () => {
    const wiki = memoryWiki([fact("/b/x", { place: "forge-node" })]);
    vulcanPass(wiki);
    wiki.put({ ...wiki.get(proposalTitle("/b/x"))!, modified: "20261216", bag: "lar:///ha.ka.ba/wikis/forge/working" });
    expect(vulcanPass(wiki).wrote).toEqual([]);
    wiki.put(fact("/b/x"));
    expect(vulcanPass(wiki).wrote).toEqual([proposalTitle("/b/x")]);
  });
});

describe("disk by kind: one gauge per kind, overwritten whole", () => {
  test("a reading lays its whole gauge; an unread kind names its cause", () => {
    expect(diskGaugeOf("benches", { bytes: 1234.4, of: "/forge/benches" }, "forge-node")).toEqual({ title: `${DISK}benches`, kind: "benches", bytes: "1234", of: "/forge/benches", readable: "yes", why: "", place: "forge-node" });
    expect(diskGaugeOf("docker-images", { why: "docker absent here" })).toEqual({ title: diskTitle("docker-images"), kind: "docker-images", bytes: "", of: "", readable: "no", why: "docker absent here" });
    expect(diskGaugeOf("git-objects", { bytes: Number.NaN, of: "m" })["readable"]).toBe("no");
  });
  test("the hands' readings parse: docker's df, git's count-objects, du", () => {
    const df = ['{"Type":"Images","Size":"12.5GB"}', '{"Type":"Containers","Size":"3MB"}', '{"Type":"Local Volumes","Size":"512kB"}', '{"Type":"Build Cache","Size":"0B"}', "noise"].join("\n");
    expect(dockerDfOf(df)).toEqual({ "docker-images": 12.5e9, "docker-volumes": 512e3, "build-cache": 0 });
    expect(bytesOf("1.5 MiB")).toBe(1.5e6);
    expect(bytesOf("lots")).toBeNull();
    expect(gitObjectsOf("count: 3\nsize: 10\nin-pack: 9\npacks: 1\nsize-pack: 100\nprune-packable: 0\ngarbage: 0\nsize-garbage: 2\n")).toBe(112 * 1024);
    expect(gitObjectsOf("count: 3\n")).toBeNull();
    expect(duOf("4096\t/forge/benches\n")).toBe(4096);
    expect(duOf("")).toBeNull();
  });
  test("the pass clears a gauge whose kind left the list, and leaves every listed kind as laid", () => {
    const laid = DISK_KINDS.map((k) => diskGaugeOf(k, { bytes: 1, of: "x" }));
    const wiki = memoryWiki([...laid, { title: `${DISK}floppies`, kind: "floppies" }]);
    expect(vulcanPass(wiki).removed).toEqual([`${DISK}floppies`]);
    for (const g of laid) expect(wiki.get(g["title"]!)).toEqual(g);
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
    // One title holding a single ] stays whole, so the word inside it tags nothing.
    expect(askOf({ ...ask, tags: "[[a] wake ]]" })).toBeNull();
  });
  test("a crest msg asks the land hand; the pass names every open ask its records hold", () => {
    const land = { title: `${CREST}c1`, tags: "crest", breath: "ask", subscribable: "land", "caused-by": "bench/p/x@abc1234", target: "develop" };
    expect(askOf(land)).toEqual({ title: land.title, asked: "", kind: "land", ask: { heads: [{ branch: "bench/p/x", sha: "abc1234" }], target: "develop", forge: null, repo: null } });
    const { target: _, ...untargeted } = land;
    expect(askOf(untargeted)!.ask).toMatchObject({ target: null });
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

describe.skipIf(wikiSkip)(`kilo runs Vulcan's pass in a booted wiki where the pointer names it${skipNote}`, () => {
  const settle = () => new Promise((r) => setTimeout(r, 20));
  test("a bench fact landing earns its proposal; a wake opening moves it; the fact leaving clears it; a pointer without vulcan writes nothing", async () => {
    const quiet = await bootTestWiki({ tiddlers: [{ title: KILO_POINTER, kumu: "kilo", passes: "placement talos" }] });
    standKilo(quiet.wiki as unknown as KiloTw5Wiki, { passes: () => forgePasses });
    quiet.wiki.addTiddler(fact("/b/x"));
    await settle();
    expect(quiet.wiki.tiddlerExists(proposalTitle("/b/x"))).toBe(false);

    const e = await bootTestWiki({ tiddlers: [{ title: KILO_POINTER, kumu: "kilo", passes: "placement talos vulcan" }] });
    standKilo(e.wiki as unknown as KiloTw5Wiki, { passes: () => forgePasses });
    e.wiki.addTiddler(fact("/b/x"));
    await settle();
    expect(e.wiki.getTiddler(proposalTitle("/b/x"))?.fields).toMatchObject({ "msg-to": "/b/x", "msg-from": VULCAN_FROM, subscribable: "reap" });
    e.wiki.addTiddler(wake("w", "/b/x"));
    await settle();
    expect(e.wiki.getTiddler(proposalTitle("/b/x"))?.fields).toMatchObject({ subscribable: "keep", "wake-open": "yes" });
    e.wiki.deleteTiddler(benchFactTitle("/b/x"));
    await settle();
    expect(e.wiki.tiddlerExists(proposalTitle("/b/x"))).toBe(false);
  });
});

// THE RAISE (lar:///ha.ka.ba/shrine/sprite/vulcan #/raise): a landed head the house does not stand on asks ONE raise, in the one msg
// shape, caused-by the head; the hand at the host seat answers it. No clock: the trunk fact moving wakes the pass.
describe("a landed head the house does not stand on asks one raise", () => {
  const LANDED = "1a2b3c4d5e6f708192a3b4c5d6e7f80912345678", STANDS = "9f8e7d6c5b";
  const SEAT = { forge: NODE_FORGE, repo: HOUSE_REPO };
  const trunk = (head = LANDED, at = SEAT): Fields => ({ title: trunkFactTitle(at), head, branch: "develop", ...at });
  const house = (revision = STANDS, at = SEAT): Fields => ({ title: HOUSE_FACT, revision, ...at });

  test("revisions match by prefix, never below seven hex", () => {
    expect(sameRevision(LANDED, LANDED.slice(0, 10))).toBe(true);
    expect(sameRevision(LANDED.slice(0, 9), LANDED)).toBe(true);
    expect(sameRevision(LANDED, STANDS)).toBe(false);
    expect(sameRevision("1a2b3c", LANDED)).toBe(false);
    expect(sameRevision("", "")).toBe(false);
  });

  test("the proposal carries the one msg shape, caused-by the landed head, aimed at the hand's seat", () => {
    expect(raiseProposalOf(trunk(), house())).toMatchObject({
      title: RAISE, "msg-from": VULCAN_FROM, "caused-by": LANDED, listenable: "trunk-landed", subscribable: "raise",
      place: RAISE_PLACE, breath: "ask", asked: LANDED, revision: STANDS,
    });
  });

  test("a house standing on the head, an unread house or an unread trunk asks none", () => {
    expect(raiseProposalOf(trunk(), house(LANDED.slice(0, 12)))).toBeNull();
    expect(raiseProposalOf(trunk(), undefined)).toBeNull();
    expect(raiseProposalOf(undefined, house())).toBeNull();
    expect(raiseProposalOf(trunk("not-a-sha"), house())).toBeNull();
  });

  test("one per head: the same head never rewrites it (the hand's answer stands); a new head rewrites it whole", () => {
    const wiki = memoryWiki([trunk(), house()]);
    expect(vulcanPass(wiki).raise?.["caused-by"]).toBe(LANDED);
    wiki.put({ ...wiki.get(RAISE)!, breath: "answered", answer: `raised ${LANDED.slice(0, 10)}` });
    expect(vulcanPass(wiki).raise).toBeNull();
    expect(wiki.get(RAISE)?.["answer"]).toBe(`raised ${LANDED.slice(0, 10)}`);
    const next = "abcdef0123456789abcdef0123456789abcdef01";
    wiki.put(trunk(next));
    const answer = vulcanPass(wiki);
    expect(answer.wrote).toContain(RAISE);
    expect(wiki.get(RAISE)).toMatchObject({ "caused-by": next, breath: "ask" });
    expect(wiki.get(RAISE)?.["answer"]).toBeUndefined();
  });

  test("the house reaching the head writes nothing more, and no trunk fact never clears a standing proposal", () => {
    const wiki = memoryWiki([trunk(), house(LANDED)]);
    expect(raisePass(wiki)).toBeNull();
    expect(wiki.get(RAISE)).toBeUndefined();
    const reap = memoryWiki([{ title: RAISE, "caused-by": LANDED, breath: "answered" }]);
    vulcanPass(reap);
    expect(reap.get(RAISE)?.["caused-by"]).toBe(LANDED);
  });

  test("the trunk reads the forge wiki's entry for the house fact's seat; a fact's own branch wins, and no entry refuses", () => {
    const { branch: _, ...bare } = trunk();
    const entry = (name: string): Fields => ({ title: forgeRepoTitle(SEAT), trunk: name });
    const wiki = memoryWiki([bare, house(), entry("develop")]);
    expect(trunkOf(wiki, SEAT)).toBe("develop");
    expect(raisePass(wiki)?.["branch"]).toBe("develop");
    const named = memoryWiki([bare, house(), entry("main")]);
    expect(trunkOf(named, SEAT)).toBe("main");
    expect(raisePass(named)?.["branch"]).toBe("main");
    expect(raisePass(memoryWiki([trunk(), house(), entry("main")]))?.["branch"]).toBe("develop");
    expect(() => trunkOf(memoryWiki([]), SEAT)).toThrow(TrunkUnnamed);
    expect(() => raisePass(memoryWiki([bare, house()]))).toThrow(TrunkUnnamed);
    // a global `$:/config/lares/trunk` names nothing: only the (forge, repo) entry seats a trunk
    expect(() => trunkOf(memoryWiki([{ title: "$:/config/lares/trunk", text: "main" }]), SEAT)).toThrow(TrunkUnnamed);
  });

  test("RED a second repo's landing raises nothing: the house raises only off the trunk fact its own seat keys", () => {
    const tw5 = { forge: NODE_FORGE, repo: "amorphous-dreams-TiddlyWiki5" };
    const other = memoryWiki([trunk(LANDED, tw5), house()]);
    expect(trunkFactTitle(tw5).startsWith(TRUNK_FACTS)).toBe(true);
    expect(raisePass(other)).toBeNull();
    // the house built from that repo raises off it, and the proposal names the seat
    const built = memoryWiki([trunk(LANDED, tw5), house(STANDS, tw5)]);
    expect(raisePass(built)).toMatchObject({ "caused-by": LANDED, forge: NODE_FORGE, repo: tw5.repo });
    // a house fact naming no seat licenses no raise
    expect(raisePass(memoryWiki([trunk(), { title: HOUSE_FACT, revision: STANDS }]))).toBeNull();
  });

  test("RED THE RAISE ANSWERS ITS HEAD (vulcan.raise.answers-its-head): a proposal answered raised at another revision than it asked reads unanswered, so the pass asks again", () => {
    // live 2026-12-18: asked c8b80a1b4b, answered `raised d1995fa75a`, breathing answered; the house stood on d1995fa75a and no raise followed
    const stale = { ...raiseProposalOf(trunk(), house())!, breath: "answered", answer: `raised ${STANDS}` };
    expect(raiseAnsweredOff(stale)).toBe(true);
    const wiki = memoryWiki([trunk(), house(), stale]);
    expect(raisePass(wiki)).toMatchObject({ "caused-by": LANDED, breath: "ask", asked: LANDED });
    expect(raiseAskOf(wiki.get(RAISE))?.head).toBe(LANDED);
    // CONTROL: raised at the head it asked (prefix-safe) stands, and a refusal stands, so neither asks twice
    for (const answer of [`raised ${LANDED.slice(0, 10)}`, `raised ${LANDED}`, "refused the fast-forward refused"]) {
      const done = { ...raiseProposalOf(trunk(), house())!, breath: "answered", answer };
      expect(raiseAnsweredOff(done)).toBe(false);
      expect(raisePass(memoryWiki([trunk(), house(), done]))).toBeNull();
    }
  });

  test("the hand reads an open raise only where it breathes ask at its seat", () => {
    const open = raiseProposalOf(trunk(), house())!;
    expect(raiseAskOf(open)).toEqual({ title: RAISE, head: LANDED, asked: LANDED });
    expect(raiseAskOf({ ...open, breath: "answered" })).toBeNull();
    expect(raiseAskOf({ ...open, place: "forge-node" })).toBeNull();
    expect(raiseAskOf({ ...open, title: `${RAISE}-other` })).toBeNull();
  });
});

describe.skipIf(wikiSkip)(`kilo hears the trunk moving and writes the raise${skipNote}`, () => {
  const settle = () => new Promise((r) => setTimeout(r, 20));
  test("the trunk fact landing beside a house fact earns one raise proposal", async () => {
    const at = { forge: NODE_FORGE, repo: HOUSE_REPO };
    const e = await bootTestWiki({ tiddlers: [{ title: KILO_POINTER, kumu: "kilo", passes: "placement talos vulcan" }, { title: HOUSE_FACT, revision: "9f8e7d6c5b", ...at }] });
    standKilo(e.wiki as unknown as KiloTw5Wiki, { passes: () => forgePasses });
    expect(e.wiki.tiddlerExists(RAISE)).toBe(false);
    e.wiki.addTiddler({ title: trunkFactTitle(at), head: "1a2b3c4d5e6f7081", branch: "develop", ...at });
    await settle();
    expect(e.wiki.getTiddler(RAISE)?.fields).toMatchObject({ "caused-by": "1a2b3c4d5e6f7081", subscribable: "raise", breath: "ask" });
  });
});
