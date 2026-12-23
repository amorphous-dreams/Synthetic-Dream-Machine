/**
 * talos-pass: TALOS HEARS EACH BENCH'S RUN (lar:///ha.ka.ba/forge/talos-sprite), one of kilo's ports
 * (lar:///ha.ka.ba/memory/rulings/talos-ears-folds-into-kilo). Each seat's bench branch keeps its facts in the stream child the
 * branch names, one `#/bench` slot per seat (config-defaults.ts `benchTitleOf`), overwritten in place; ready reads over that slot
 * and the pass never writes it. A pass keeps one heard record per bench slot in the wiki whose kilo pointer
 * names the `talos` pass (the forge wiki's), writes nothing where nothing moved, and acts nowhere: each ready crest goes out as
 * one msg record to the land hand (the crest road, below), a stream in Talos's own shrine, and the hand's answer on that record
 * comes back as what the pass hears. A leaf over any wiki that gets, puts, removes and lists titles; no wiki slug picks it.
 */

import { sha256HexSync } from "@lararium/mesh/crypto";
import { BENCH_KAPAE, BENCH_READY, READYING_ROOT, READYING_WALKS, SPIRIT_ROOT, TALOS_ERA_TITLE, benchKeyOf, benchTitleOf, isBenchBranch, isBenchSlot, readyingTitleOf, sameSeat, seatOfFields, talosEra, type ForgeRepo, type TalosEra } from "@lararium/mesh/config-defaults";
import { KILO_POINTER, passesOf } from "./kilo-place.js";
import type { BenchAnswer, BenchVotum, GitNalu, GitNaluDoors, GitVerdict } from "./talos-gates.js";

/** What Talos heard, in the forge wiki's state: `<root><key>`, one per bench slot, keyed on its seat and branch (`benchKeyOf`). */
export const HEARD = "$:/state/lares/talos/heard/";
/** The heard record's title for a seat's bench branch, or null where the pair titles no bench slot. Pure. */
export function heardTitleOf(at: ForgeRepo | null | undefined, branch: unknown): string | null {
  const key = benchKeyOf(at, branch);
  return key === null ? null : `${HEARD}${key}`;
}
/** Every bench slot the wiki holds, under every shrine (`<child>#/bench/<forge>/<repo>`), in title order. Pure over the wiki. */
export const benchSlotsOf = (wiki: Pick<TalosWiki, "titles">): string[] => wiki.titles(SPIRIT_ROOT).filter(isBenchSlot);
/** The pet a bench branch names (`bench/<pet>/<bearing>`), or null where it names no bench. Pure. */
export const petOfBench = (branch: unknown): string | null => (isBenchBranch(branch) ? branch.split("/")[1]! : null);
/**
 * THE BRANCH SETS ASIDE (talos.branch.sets-aside): a bench slot at `state=kapae` names the head the house set down (`head`),
 * why (`why`) and who set it down (`by`: a ruling's `lar:` address, a stream, or the operator's hand in the glass). A remote
 * delete carries no reason, so the house speaks its own word: the forge readies no head it names (tools/talos-land.mjs
 * `pushedReadies`, `benchReadies`), the pass gathers none, and no crest carries it. The stream and the operator set it aside by the
 * same act, a put on the slot. A different head pushed on the branch overwrites the slot at `ready`, so the set-aside falls out;
 * the forge lifts the slot once its branch leaves its own seat's mirror.
 */

/** The pass word a kilo pointer names to wake Talos. */
export const TALOS_PASS = "talos";

/**
 * A bench slot's fields: `seat` (`<forge>/<repo>`), `forge` and `repo` name the seat that hosts the bench, `branch` the arm's
 * bench branch (`bench/<pet>/<bearing>`: the ref the forge cut and the arm pushes), `head` the commit it names, `state` whether
 * the forge readied that head (`ready`) or the house set it aside (`kapae`, with `why` and `by`). A ready record's run: `tree`
 * names the tree the run read, `staged` the tree the bench stages now, `build` the build's
 * exit code, `tests` one `<exit>:<name>` per test file or gate step that ran past the build (empty where none did), The forge alone readies
 * one (tools/talos-land.mjs `benchReadies` at a body's end, `pushedReadies` for every pushed bench head its mirror finds).
 * `touches` names the paths the head changes against the target (space-joined): the gates' `touches` door reads it, so heads
 * sharing a file crest in sequence. `tier` names the bench tier the run took (`small` | `whole`), so the era reads what judged it. The head queues with
 * its seat's gates and lands on that seat's trunk.
 */
export const BENCH_FIELDS = ["seat", "forge", "repo", "branch", "head", "state", "why", "by", "tree", "staged", "build", "tests", "touches", "tier"] as const;

/** The era this wiki's `$:/config/lares/talos/era` names (`alpha` where it names none). Pure over the wiki. */
export const eraOf = (wiki: Pick<TalosWiki, "get">): TalosEra => talosEra(wiki.get(TALOS_ERA_TITLE)?.["text"]);

type Fields = Readonly<Record<string, string>>;

export interface TalosWiki {
  get(title: string): Fields | undefined;
  put(fields: Fields): void;
  remove(title: string): void;
  titles(prefix: string): string[];
}

/** Whether the wiki's own kilo pointer wakes the talos pass. */
export const talosWakes = (wiki: Pick<TalosWiki, "get">): boolean => passesOf(wiki.get(KILO_POINTER)).has(TALOS_PASS);

/** The slice of a TW5 wiki the adapter reaches. */
export interface TalosTw5Wiki {
  getTiddler(title: string): { fields: Record<string, unknown>; getFieldStrings?(): Record<string, string> } | undefined;
  addTiddler(fields: Record<string, unknown>): void;
  deleteTiddler(title: string): void;
  filterTiddlers(filter: string): string[];
}

/**
 * The view reads every field as its string form where the tiddler carries TW5's own `getFieldStrings` (tags and lists stringify,
 * dates take TW5's form), so a record put back from a read keeps its tags and stamps; a bare record keeps its string fields.
 */
export function talosWikiOf(wiki: TalosTw5Wiki): TalosWiki {
  return {
    get(title) {
      const t = wiki.getTiddler(title);
      if (!t) return undefined;
      if (typeof t.getFieldStrings === "function") return t.getFieldStrings();
      return Object.fromEntries(Object.entries(t.fields).filter(([, v]) => typeof v === "string")) as Record<string, string>;
    },
    put(fields) { wiki.addTiddler({ ...fields }); },
    remove(title) { wiki.deleteTiddler(title); },
    titles(prefix) { return wiki.filterTiddlers(`[prefix[${prefix}]sort[title]]`); },
  };
}

/**
 * The build word every run fact the forge lays names (tools/talos-land.mjs `benchReadies`, `pushedReadies`): the arm ran the tests it
 * wrote or touched and hummed, and THE LANDING builds, bakes and reads parity, CI judging the pushed trunk after
 * (lar:///ha.ka.ba/memory/rulings/land-early-ci-delivers). Such a fact names no step it never ran, so its tests read owed, not red.
 */
export const LANDING_BUILDS = "landing";

/**
 * Why a bench slot reads unready; empty where it reads ready. Only a `ready` record stands to be judged. THE ERA JUDGES THE JUDGE (Talos #/kulana): in `alpha` a small-tier
 * run, or a landing-build fact, readies its head and CI judges the pushed trunk after; in `beta` only a whole-tier run does.
 */
export function unreadyWhy(fact: Fields | undefined, era: TalosEra = "alpha"): string {
  if (!fact) return "no run";
  if (fact["state"] !== BENCH_READY) return `state ${fact["state"] || "unnamed"}`;
  if (seatOfFields(fact) === null) return "names no forge and repo";
  if (era === "beta" && fact["tier"] !== "whole") return `the beta era reads a whole-tier run; this one ran ${fact["build"] === LANDING_BUILDS ? "no gate (landing)" : `the ${fact["tier"] || "unnamed"} tier`}`;
  if (fact["build"] === LANDING_BUILDS) return fact["tree"] && fact["tree"] === fact["staged"] ? "" : "tree moved";
  if (fact["build"] !== "0") return `build ${fact["build"] ?? "unrun"}`;
  if (!fact["tree"] || fact["tree"] !== fact["staged"]) return "tree moved";
  const tests = fact["tests"];
  if (tests === undefined) return "tests unnamed";
  const red = tests.split(/\s+/).find((entry) => entry !== "" && !entry.startsWith("0:"));
  return red ? `test ${red}` : "";
}

/** The title root every seat's readying record rests under: a move there judges again, as a run fact's does. */
export const READYING = READYING_ROOT;

/**
 * THE SHRINE READS FORMED (mantle.holds.intent): one pet, one circle, until its intent lands as a crest. A pet's shrine reads formed
 * on a seat where every bench slot its stream children hold there reads ready (`unreadyWhy` empty) or set aside (`kapae`): no
 * bearing of the pet still owes that seat a run. Pure over the wiki.
 */
export function shrineFormed(wiki: Pick<TalosWiki, "get" | "titles">, pet: string, at: ForgeRepo): boolean {
  const era = eraOf(wiki);
  return benchSlotsOf(wiki).every((title) => {
    const slot = wiki.get(title);
    if (petOfBench(slot?.["branch"]) !== pet || !sameSeat(seatOfFields(slot), at)) return true;
    return slot?.["state"] === BENCH_KAPAE || unreadyWhy(slot, era) === "";
  });
}

/**
 * Each heard yes queues its head with its seat's gates (`gatesFor({ forge, repo })`), and each heard no withdraws it there. The
 * gates' offer rides the crest road below. A head rides the arm's own bench branch (`bench/<pet>/<bearing>`, the slot's
 * `branch`); a heard record naming no branch or no seat queues nothing (its heard `why` names the missing seat). THE BURST RIDES
 * WHOLE: while the forge's readying walk over a seat stands `walking`, that seat's heard yeses wait off its gates, so the walk's
 * facts, each its own put, queue together once the walk rests and ride one wave; a no still withdraws at once. TALOS GATHERS BY
 * PET: a pet's yeses wait off a seat's gates until its shrine reads formed there (`shrineFormed`), so every bearing of one intent
 * queues together and rides one crest.
 */
export function talosFeed(wiki: TalosWiki, gatesFor: (at: ForgeRepo) => Pick<GitNalu, "ingest" | "withdraw">): void {
  const formed = new Map<string, boolean>();
  for (const title of wiki.titles(HEARD)) {
    const heard = wiki.get(title);
    const branch = heard?.["branch"];
    const pet = petOfBench(branch);
    const at = seatOfFields(heard);
    if (pet === null || !branch || at === null) continue;
    const gates = gatesFor(at);
    if (heard?.["ready"] !== "yes") { gates.withdraw(branch); continue; }
    if (wiki.get(readyingTitleOf(at))?.["state"] === READYING_WALKS) continue;
    const key = `${pet}\n${at.forge}/${at.repo}`;
    if (!formed.has(key)) formed.set(key, shrineFormed(wiki, pet, at));
    if (!formed.get(key)) continue;
    gates.ingest([{ title: `${title}@${heard["rev"]}`, owner: pet, about: `${branch}@${heard["rev"]}` }]);
  }
}

/** The bench slot that sets this head aside: the seat's slot for the branch, at `kapae`, naming `rev`; undefined for any other. Pure over the wiki. */
export function setAsideOf(wiki: Pick<TalosWiki, "get">, at: ForgeRepo | null | undefined, branch: string | undefined, rev: string | undefined): Fields | undefined {
  const title = benchTitleOf(at, branch);
  if (title === null || !rev) return undefined;
  const aside = wiki.get(title);
  return aside?.["state"] === BENCH_KAPAE && aside["head"] === rev ? aside : undefined;
}
/** The words a set-aside head carries: who set it down, and why. Pure. */
export const asideWhy = (aside: Fields): string => `set aside by ${aside["by"] || "an unnamed hand"}: ${aside["why"] || "no why named"}`;
/** The heads a crest's `caused-by` carries, `<branch>@<sha>` each. Pure. */
const causedHeads = (cause: string | undefined): Array<{ branch: string; sha: string }> =>
  String(cause ?? "").split(/\s+/).flatMap((about) => { const at = about.lastIndexOf("@"); return at > 0 ? [{ branch: about.slice(0, at), sha: about.slice(at + 1) }] : []; });
/**
 * The heads a crest answered for: those its `caused-by` asked, and those it `walked` where origin had moved a branch off the asked
 * head before the walk took it (forge-hand.the-crest.reads-the-head-origin-holds). Pure.
 */
const answeredHeads = (f: Fields | undefined): Array<{ branch: string; sha: string }> => causedHeads(`${f?.["caused-by"] ?? ""} ${f?.["walked"] ?? ""}`);
/** The words a crest refuses with where it carries set-aside heads, or "" where it carries none. Pure over the wiki. */
function crestAsideWhy(wiki: Pick<TalosWiki, "get">, at: ForgeRepo | null, heads: ReadonlyArray<{ branch: string; sha: string }>): string {
  return heads.flatMap((h) => { const aside = setAsideOf(wiki, at, h.branch, h.sha); return aside ? [`the crest drops ${h.branch}@${h.sha}, ${asideWhy(aside)}`] : []; }).join(" · ");
}

/**
 * A crest still at `ask` that carries a set-aside head refuses on its own record, naming no culprit: the gates bisect it, the
 * rest crest again without that head, and the set-aside head bounces alone. An answered crest stays as the hand left it.
 */
function dropAsideCrests(wiki: TalosWiki): void {
  if (!benchSlotsOf(wiki).some((t) => wiki.get(t)?.["state"] === BENCH_KAPAE)) return;
  for (const title of wiki.titles(CREST)) {
    const crest = wiki.get(title);
    if (crest?.["breath"] !== "ask") continue;
    const why = crestAsideWhy(wiki, seatOfFields(crest), causedHeads(crest["caused-by"]));
    if (why) wiki.put({ ...crest, breath: "refused", why });
  }
}

export function talosPass(wiki: TalosWiki): void {
  dropAsideCrests(wiki);
  const era = eraOf(wiki);
  // each slot keys its heard mark on the seat and branch its fields name; a slot titled for another pair keys nothing
  const slots = new Map<string, Fields>();
  for (const title of benchSlotsOf(wiki)) {
    const bench = wiki.get(title);
    const key = benchKeyOf(seatOfFields(bench), bench?.["branch"]);
    if (bench && key !== null && benchTitleOf(seatOfFields(bench), bench["branch"]) === title) slots.set(key, bench);
  }
  const keys = new Set([...slots.keys(), ...wiki.titles(HEARD).map((t) => t.slice(HEARD.length))]);
  for (const key of keys) {
    const bench = slots.get(key);
    const title = `${HEARD}${key}`;
    const was = wiki.get(title);
    // a slot that left keeps the head and tree last judged, and reads no
    const judged = bench ?? was;
    const rev = (bench ? bench["head"] : was?.["rev"]) ?? "";
    // A SPENT MARK LEAVES WITH ITS LANDED CREST (forge-hand.landing.hums-its-lane): a head a landed crest carried never queues
    // again, so its mark reads no once (the gates withdraw it), then leaves; a landed slot standing on (the burn rides dry) writes
    // none again. The pass alone writes `$:/state/lares/talos/heard/*`, and the door refuses every `$:/` title, so the writer burns them.
    const landed = landedCrestOf(wiki, String(judged?.["branch"] ?? ""), rev);
    if (landed !== undefined && (!was || (was["ready"] === "no" && was["rev"] === rev))) { if (was) wiki.remove(title); continue; }
    const why = landed !== undefined ? `landed: ${landed} carried ${rev}` : bench?.["state"] === BENCH_KAPAE ? asideWhy(bench) : unreadyWhy(bench, era);
    const heard: Record<string, string> = { title, ready: why === "" ? "yes" : "no", why, rev, tree: judged?.["tree"] ?? "", branch: judged?.["branch"] ?? "", touches: judged?.["touches"] ?? "", forge: judged?.["forge"] ?? "", repo: judged?.["repo"] ?? "" };
    if (was && Object.entries(heard).every(([key, value]) => was[key] === value)) continue;
    wiki.put(heard);
  }
}

// ── THE CREST ROAD (lar:///ha.ka.ba/memory/rulings/one-msg-shape; lar:///ha.ka.ba/memory/rulings/a-sprite-keeps-a-shrine) ──────
// The gates' offer door writes each ready crest as ONE msg record, a stream in Talos's shrine (`shrine/sprite/talos/crest-<key>`)
// in the forge wiki's working layer, and waits on that record: the hand (tools/talos-land.mjs, through the forge's shore) answers
// on it, and the pass hears the answer as the record moving. A red crest bisects through the same road: each smaller crest the
// gates ask is its own msg. A crest already answered answers again from its record, so a restart re-offering the same heads
// re-reads, never re-runs. ONE WRITER PER CREST (talos.crest.reads-one-record): the pass writes a crest once, where none stands;
// the land hand answers on it; the burn (talos-burn.ts) only removes it whole.

/** Talos's shrine: its root stands as canon in the lararium bag, its act streams land live in the forge wiki. */
export const TALOS_SHRINE = "lar:///ha.ka.ba/shrine/sprite/talos";
/** Where crest msgs rest: `<root><key>`, a stream of Talos's shrine, the key hashing msg-from, caused-by and msg-to. */
export const CREST = `${TALOS_SHRINE}/crest-`;
/** The tag a crest msg carries; the forge's open-ask read keys on it. */
export const CREST_TAG = "crest";
/** Who fires a crest: kilo's talos pass. */
export const TALOS_FROM = "lar:///ha.ka.ba/lararium/kilo/talos";
/** The hand a crest asks: the forge's land walk. */
export const LAND_HAND = "lar:///ha.ka.ba/lararium/hand/talos-land";
/** Where the land hand stands: across the place boundary from the wiki, so the msg names it. */
export const LAND_PLACE = "forge-node";

/** A crest's heads as its msg carries them, in order: `<branch>@<sha>` each, space-joined (the msg's `caused-by`). Pure. */
export const crestCause = (votum: Pick<BenchVotum, "heads">): string => votum.heads.map((h) => `${h.branch}@${h.sha}`).join(" ");

/** A crest's seat as its title hashes it: `<forge>/<repo>`, since a fork shares its upstream's shas. Pure. */
const seatKeyOf = (votum: Pick<BenchVotum, "forge" | "repo">): string => `${votum.forge}/${votum.repo}`;

/** The one msg a small-tier crest writes. One per (msg-from, seat, caused-by, msg-to): the title hashes all four. Pure. */
export function crestMsgOf(votum: BenchVotum): Record<string, string> {
  const cause = crestCause(votum);
  const key = sha256HexSync(`${TALOS_FROM}\n${seatKeyOf(votum)}\n${cause}${votum.at ? `\nat ${votum.at}` : ""}\n${LAND_HAND}`).slice(0, 16);
  const n = votum.heads.length;
  return {
    title: `${CREST}${key}`, tags: CREST_TAG, breath: "ask", asked: key,
    "msg-to": LAND_HAND, "msg-from": TALOS_FROM, "caused-by": cause, listenable: "crest-ready", subscribable: "land", place: LAND_PLACE,
    forge: votum.forge, repo: votum.repo, target: votum.branch, owners: votum.heads.map((h) => h.owner).join(" "),
    text: `Talos asks the land hand to land ${n} head${n === 1 ? "" : "s"} on ${votum.branch}, in this order: ${cause}`,
  };
}

/** The seat a held crest awaits where its record names none: the familiar's host seat. */
export const HOST_SEAT = "lar:///ha.ka.ba/lararium/hand/host-seat";

/**
 * The answer a crest record carries, or null while it waits (`ask`, `om`). The hand answers `landed` (with `landed=<sha>`),
 * `refused` (with `why`, and `red=<branch …>` where it names the culprits; none names every head), or `held` (with `gate=` the
 * gate the forge cannot run and `seat=` the host seat it awaits), or `fault` when the hand could not run: the flight resolves held, and the seat's later landing moves
 * the same record. Pure.
 */
export function crestAnswerOf(fields: Readonly<Record<string, string>> | undefined): BenchAnswer | null {
  const breath = fields?.["breath"];
  if (breath === "fault") return { green: false, gone: true, note: fields?.["why"] || "the land hand could not run; its heads gather again" };
  if (breath === "landed") return { green: true, ...(fields!["landed"] ? { sha: fields!["landed"] } : {}), ...(fields!["why"] ? { note: fields!["why"] } : {}) };
  if (breath === "held") {
    const gate = fields!["gate"] || "a host gate";
    const seat = fields!["seat"] || HOST_SEAT;
    return { green: false, held: { gate, seat }, note: fields!["why"] || `held for ${seat}: ${gate} runs only there` };
  }
  if (breath !== "refused") return null;
  const red = (fields!["red"] ?? "").split(/\s+/).filter(Boolean);
  return { green: false, ...(fields!["base"] ? { base: fields!["base"] } : {}), ...(red.length ? { red } : {}), note: fields!["why"] || "the land hand refused the crest" };
}

/** The gates' offer door over a wiki, and the ear that hears the hand's answers. */
export interface CrestDoors {
  offer(votum: BenchVotum): Promise<BenchAnswer>;
  /** Hear titles that moved: each answered crest a flight waits on resolves. */
  hear(titles: readonly string[]): void;
}

/**
 * THE WHOLE-TIER SWEEP as one msg (the alpha era, Talos #/kulana): after a landing, the land hand reads GitHub CI's verdict on the
 * trunk's head the landing named, and answers on this record as it answers a crest (`landed` green, `refused` red, `held` while CI
 * has not read it). One per seat and landed trunk sha: `caused-by=<target>@<sha>`, `subscribable=sweep`. Pure.
 */
export function sweepMsgOf(votum: BenchVotum): Record<string, string> | null {
  if (!votum.at) return null;
  const cause = `${votum.branch}@${votum.at}`;
  const key = sha256HexSync(`${TALOS_FROM}\n${seatKeyOf(votum)}\nsweep ${cause}\n${LAND_HAND}`).slice(0, 16);
  return {
    title: `${CREST}${key}`, tags: CREST_TAG, breath: "ask", asked: key,
    "msg-to": LAND_HAND, "msg-from": TALOS_FROM, "caused-by": cause, listenable: "crest-ready", subscribable: "sweep", place: LAND_PLACE,
    forge: votum.forge, repo: votum.repo, target: votum.branch,
    text: `Talos asks the land hand to sweep ${votum.branch} whole at ${votum.at}: read CI's verdict on that head`,
  };
}

export function crestDoors(wiki: TalosWiki): CrestDoors {
  const waiting = new Map<string, Array<(answer: BenchAnswer) => void>>();
  return {
    offer(votum) {
      // The whole-tier sweep rides its own msg, keyed on the trunk sha the last landing named; with none named, nothing landed to sweep.
      const msg = votum.tier === "whole" ? sweepMsgOf(votum) : votum.heads.length === 0 ? null : crestMsgOf(votum);
      if (msg === null) return Promise.reject(new Error(`talos: no ${votum.tier === "whole" ? "landed trunk sha names the whole-tier sweep" : "head rides the crest"}`));
      // A head the house set aside forms no crest: the offer refuses naming no culprit, so the gates bisect it out.
      const aside = crestAsideWhy(wiki, votum, votum.heads);
      if (aside) return Promise.resolve({ green: false, note: aside });
      const title = msg["title"]!;
      const was = wiki.get(title);
      const answered = crestAnswerOf(was);
      if (answered && !answered.gone) return Promise.resolve(answered);
      const asked = new Promise<BenchAnswer>((resolve) => waiting.set(title, [...(waiting.get(title) ?? []), resolve]));
      if (was === undefined) wiki.put(msg);
      else if (answered?.gone) wiki.put({ ...msg, asked: `${was["asked"] || msg["asked"]}.r` });
      return asked;
    },
    hear(titles) {
      for (const title of titles) {
        const resolvers = waiting.get(title);
        if (!resolvers) continue;
        // a record that left unanswered frees its flight: its heads gather again (talos.ready.crests-whole)
        const now = wiki.get(title);
        const answer: BenchAnswer | null = now === undefined ? { green: false, gone: true, note: `${title} left unanswered: its heads gather again` } : crestAnswerOf(now);
        if (!answer) continue;
        waiting.delete(title);
        for (const resolve of resolvers) resolve(answer);
      }
    },
  };
}

// ── THE GATES' OWN DOORS OVER THE FORGE WIKI (Talos #/kulana, Owed) ─────────────────────────────────────────────────────────────
/** Where the forge lands a hand act the operator owes (tools/forge-launch.mjs `HAND_ACT_DIR`). */
export const HAND_ACT_DIR = "lar:///ha.ka.ba/memory/forge/hand-acts";
/** The raise stays a hand act (the lei lives in the vessel): a crest's raise lands here and waits on the familiar. */
export const RAISE_ACT = `${HAND_ACT_DIR}/raise`;
/** Every spirit's shrine root: a verdict line lands in the asking arm's stream, `<root><pet>/<stream>` (talos-land.mjs `streamOf`). */
const SPIRIT = "lar:///ha.ka.ba/shrine/spirit/";
/** The arm's own stream a bench branch names, or null. Pure. */
export const armStreamOf = (branch: string): string | null => {
  const m = /^bench\/([a-z0-9][a-z0-9-]*)\/([a-zA-Z0-9][a-zA-Z0-9._-]*)$/.exec(branch);
  return m ? `${SPIRIT}${m[1]}/${m[2]}` : null;
};

/** The landed crest (never a sweep) that carried `<branch>@<rev>`, by title; undefined where none did. Pure over the wiki. */
function landedCrestOf(wiki: Pick<TalosWiki, "get" | "titles">, branch: string, rev: string): string | undefined {
  if (!branch || !rev) return undefined;
  return wiki.titles(CREST).find((title) => {
    const f = wiki.get(title);
    return f?.["breath"] === "landed" && f["subscribable"] !== "sweep" && answeredHeads(f).some((h) => h.branch === branch && h.sha === rev);
  });
}

/**
 * CONTAINED: the target already holds `sha` where a crest the land hand answered `landed` carried it, so a head re-heard after its
 * landing (a restart, a re-sent fact) answers landed before any crest forms. Answers the landed trunk sha. Pure over the wiki.
 */
export function containedIn(wiki: Pick<TalosWiki, "get" | "titles">, sha: string): string | undefined {
  if (sha.length < 7) return undefined;
  for (const title of wiki.titles(CREST)) {
    const f = wiki.get(title);
    if (f?.["breath"] !== "landed" || f["subscribable"] === "sweep") continue;
    if (answeredHeads(f).some((h) => h.sha === sha)) return f["landed"] || f["asked"] || "landed";
  }
  return undefined;
}

/** TOUCHES: the paths a head's heard record names for its branch at this sha; undefined where the run named none. Pure. */
export function touchesOf(wiki: Pick<TalosWiki, "get" | "titles">, sha: string, branch: string): readonly string[] | undefined {
  for (const title of wiki.titles(HEARD)) {
    const heard = wiki.get(title);
    if (heard?.["branch"] !== branch || heard["rev"] !== sha) continue;
    const paths = String(heard["touches"] ?? "").split(/\s+/).filter(Boolean);
    return paths.length ? paths : undefined;
  }
  return undefined;
}

/**
 * THE GATES' VERDICT DOOR WRITES the two verdicts no land hand speaks: a head the trunk already held (`landed`, contained) and a
 * bounce past its retries. Each lands one line in the asking arm's own stream, where that stream rests in this wiki; the land hand
 * already wrote every other verdict there. Answers whether a line landed.
 */
export function writeVerdict(wiki: TalosWiki, v: GitVerdict, at: string): boolean {
  if (!v.head || !(v.kind === "bounced" || (v.kind === "landed" && v.contained))) return false;
  const stream = armStreamOf(v.head.branch);
  const was = stream ? wiki.get(stream) : undefined;
  if (!stream || !was) return false;
  const about = `${v.head.branch}@${v.head.sha}`;
  const line = v.kind === "bounced" ? `[${at}] Talos: bounced ${about}: ${v.note}. Cure it on your bench, push, and ask again.` : `[${at}] Talos: landed ${about}: contained, ${v.note}.`;
  wiki.put({ ...was, text: `${was["text"] ?? ""}\n${line}\n` });
  return true;
}

/** A raise that waits on the hand: the gates read it as `raise-awaits-hand`, never a failure. */
export class RaiseAwaitsHand extends Error {
  readonly awaitsHand = true;
}

/**
 * The gates' doors beyond the offer, over the forge wiki: `contained` and `touches` read its records, `verdict` writes the arm's
 * line, and `raise` lands the familiar's hand act (one record, rewritten per raise) and answers that the raise awaits the hand.
 */
export function gateDoors(wiki: TalosWiki, now: () => Date = () => new Date()): Required<Pick<GitNaluDoors, "contained" | "touches" | "verdict" | "raise">> {
  return {
    contained: (sha) => containedIn(wiki, sha),
    touches: (sha, branch) => touchesOf(wiki, sha, branch),
    verdict: (v) => { writeVerdict(wiki, v, now().toISOString().slice(11, 16)); },
    raise: async (repo) => {
      wiki.put({ title: RAISE_ACT, kind: "hand-act", asker: "talos-sprite", relation: "raise", repo, seat: HOST_SEAT, cure: "the familiar raises the house from the landed trunk", state: "asked" });
      throw new RaiseAwaitsHand(`${RAISE_ACT} asks the familiar's hand`);
    },
  };
}
