/**
 * talos-ears: TALOS HEARS EACH BENCH'S RUN (lar:///ha.ka.ba/forge/talos-sprite), one of kilo's ports
 * (lar:///ha.ka.ba/memory/rulings/talos-ears-folds-into-kilo). The host hand lands ONE run fact per bench, replaced whole;
 * ready reads over that fact and nothing writes it. A pass keeps one heard record per bench in the wiki whose kilo pointer
 * names the `talos` pass (the forge wiki's), writes nothing where nothing moved, and acts nowhere: each ready crest goes out as
 * one msg record to the land hand (the crest road, below), a stream in Talos's own shrine, and the hand's answer on that record
 * comes back as what the pass hears. A leaf over any wiki that gets, puts, removes and lists titles; no wiki slug picks it.
 */

import { sha256HexSync } from "@lararium/mesh/crypto";
import { KILO_POINTER, passesOf } from "./kilo-place.js";
import type { BenchAnswer, BenchVotum, GitNalu } from "./talos-gates.js";

/** The run fact's title root, in the herm: `<root><pet>`. */
export const RUN = "$:/state/lares/ready/";
/** What Talos heard, in the forge wiki: `<root><pet>`. */
export const HEARD = "$:/state/lares/talos/heard/";
/** The pass word a kilo pointer names to wake Talos. */
export const TALOS_PASS = "talos";

/**
 * A run fact's fields: `rev` and `tree` name what the run read, `staged` the tree the bench stages now, `build` the build's
 * exit code, `tests` one `<exit>:<name>` per test file or gate step that ran past the build (empty where none did), `branch`
 * the arm's bench branch the run read (`bench/<pet>/<bearing>`: the ref the forge cut and the arm pushes). A gate the floor
 * could not run rides `tests` as `held:<step>` (tools/bench-gate.mjs, tools/forge-holds.json), `held` naming its needs and
 * `seat` the host seat they await: HELD, never red, since the floor lacked the need and the change never read red there.
 */
export const RUN_FIELDS = ["rev", "tree", "staged", "build", "tests", "branch", "held", "seat"] as const;

/** The arm's bench branch a heard record names for its pet, or null where it names none (a blank, or another ref). */
export function benchBranchOf(pet: string, branch: string | undefined): string | null {
  if (typeof branch !== "string" || !branch.startsWith(`bench/${pet}/`)) return null;
  return /^bench\/[a-z0-9][a-z0-9-]{0,79}\/[a-z0-9][a-z0-9.-]{0,159}$/.test(branch) ? branch : null;
}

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
  getTiddler(title: string): { fields: Record<string, unknown> } | undefined;
  addTiddler(fields: Record<string, unknown>): void;
  deleteTiddler(title: string): void;
  filterTiddlers(filter: string): string[];
}

export function talosWikiOf(wiki: TalosTw5Wiki): TalosWiki {
  return {
    get(title) {
      const t = wiki.getTiddler(title);
      return t ? Object.fromEntries(Object.entries(t.fields).filter(([, v]) => typeof v === "string")) as Record<string, string> : undefined;
    },
    put(fields) { wiki.addTiddler({ ...fields }); },
    remove(title) { wiki.deleteTiddler(title); },
    titles(prefix) { return wiki.filterTiddlers(`[prefix[${prefix}]sort[title]]`); },
  };
}

/** Why a run fact reads unready; empty where it reads ready. */
export function unreadyWhy(fact: Fields | undefined): string {
  if (!fact) return "no run";
  if (fact["build"] !== "0") return `build ${fact["build"] ?? "unrun"}`;
  if (!fact["tree"] || fact["tree"] !== fact["staged"]) return "tree moved";
  const tests = fact["tests"];
  if (tests === undefined) return "tests unnamed";
  const red = tests.split(/\s+/).find((entry) => entry !== "" && !entry.startsWith("0:") && !entry.startsWith("held:"));
  return red ? `test ${red}` : "";
}

/**
 * Each heard yes queues its head with the gates, and each heard no withdraws it. The gates' offer rides the crest road below.
 * A head rides the arm's own bench branch (`bench/<pet>/<bearing>`, the run fact's `branch`); a heard record naming none queues nothing.
 */
export function talosFeed(wiki: TalosWiki, gates: Pick<GitNalu, "ingest" | "withdraw">): void {
  for (const title of wiki.titles(HEARD)) {
    const pet = title.slice(HEARD.length);
    const heard = wiki.get(title);
    const branch = benchBranchOf(pet, heard?.["branch"]);
    if (branch === null) continue;
    if (heard?.["ready"] !== "yes") gates.withdraw(branch);
    else gates.ingest([{ title: `${title}@${heard["rev"]}`, owner: pet, about: `${branch}@${heard["rev"]}` }]);
  }
}

export function talosPass(wiki: TalosWiki): void {
  const pets = new Set([...wiki.titles(RUN).map((t) => t.slice(RUN.length)), ...wiki.titles(HEARD).map((t) => t.slice(HEARD.length))]);
  for (const pet of pets) {
    const fact = wiki.get(`${RUN}${pet}`);
    const title = `${HEARD}${pet}`;
    const was = wiki.get(title);
    const why = unreadyWhy(fact);
    // a missing result keeps the rev and tree last judged, and reads no
    const judged = fact ?? was;
    const heard: Record<string, string> = { title, ready: why === "" ? "yes" : "no", why, rev: judged?.["rev"] ?? "", tree: judged?.["tree"] ?? "", branch: judged?.["branch"] ?? "", held: judged?.["held"] ?? "", seat: judged?.["seat"] ?? "" };
    if (was && Object.entries(heard).every(([key, value]) => was[key] === value)) continue;
    wiki.put(heard);
  }
}

// ── THE CREST ROAD (lar:///ha.ka.ba/memory/rulings/one-msg-shape; lar:///ha.ka.ba/memory/rulings/a-sprite-keeps-a-shrine) ──────
// The gates' offer door writes each ready crest as ONE msg record, a stream in Talos's shrine (`shrine/sprite/talos/crest-<key>`)
// in the forge wiki's working layer, and waits on that record: the hand (tools/talos-land.mjs, through the forge's shore) answers
// on it, and the pass hears the answer as the record moving. A red crest bisects through the same road: each smaller crest the
// gates ask is its own msg. A crest already answered answers again from its record, so a restart re-offering the same heads
// re-reads, never re-runs.

/** Talos's shrine: its root stands as canon in the lares bag, its act streams land live in the forge wiki. */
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

/** The one msg a small-tier crest writes. One per (msg-from, caused-by, msg-to): the title hashes all three. Pure. */
export function crestMsgOf(votum: BenchVotum): Record<string, string> {
  const cause = crestCause(votum);
  const key = sha256HexSync(`${TALOS_FROM}\n${cause}\n${LAND_HAND}`).slice(0, 16);
  const n = votum.heads.length;
  return {
    title: `${CREST}${key}`, tags: CREST_TAG, breath: "ask", asked: key,
    "msg-to": LAND_HAND, "msg-from": TALOS_FROM, "caused-by": cause, listenable: "crest-ready", subscribable: "land", place: LAND_PLACE,
    repo: votum.repo, target: votum.branch, owners: votum.heads.map((h) => h.owner).join(" "),
    text: `Talos asks the land hand to land ${n} head${n === 1 ? "" : "s"} on ${votum.branch}, in this order: ${cause}`,
  };
}

/** The seat a held crest awaits where its record names none: the familiar's host seat. */
export const HOST_SEAT = "lar:///ha.ka.ba/lararium/hand/host-seat";

/**
 * The answer a crest record carries, or null while it waits (`ask`, `om`). The hand answers `landed` (with `landed=<sha>`),
 * `refused` (with `why`, and `red=<branch …>` where it names the culprits; none names every head), or `held` (with `gate=` the
 * gate the forge cannot run and `seat=` the host seat it awaits): the flight resolves held, and the seat's later landing moves
 * the same record. Pure.
 */
export function crestAnswerOf(fields: Readonly<Record<string, string>> | undefined): BenchAnswer | null {
  const breath = fields?.["breath"];
  if (breath === "landed") return { green: true, ...(fields!["landed"] ? { sha: fields!["landed"] } : {}), ...(fields!["why"] ? { note: fields!["why"] } : {}) };
  if (breath === "held") {
    const gate = fields!["gate"] || "a host gate";
    const seat = fields!["seat"] || HOST_SEAT;
    return { green: false, held: { gate, seat }, note: fields!["why"] || `held for ${seat}: ${gate} runs only there` };
  }
  if (breath !== "refused") return null;
  const red = (fields!["red"] ?? "").split(/\s+/).filter(Boolean);
  return { green: false, ...(red.length ? { red } : {}), note: fields!["why"] || "the land hand refused the crest" };
}

/** The gates' offer door over a wiki, and the ear that hears the hand's answers. */
export interface CrestDoors {
  offer(votum: BenchVotum): Promise<BenchAnswer>;
  /** Hear titles that moved: each answered crest a flight waits on resolves. */
  hear(titles: readonly string[]): void;
}

export function crestDoors(wiki: TalosWiki): CrestDoors {
  const waiting = new Map<string, Array<(answer: BenchAnswer) => void>>();
  return {
    offer(votum) {
      // The whole-tier sweep names no heads; no hand answers it yet, so it refuses by name.
      if (votum.tier !== "small" || votum.heads.length === 0) return Promise.reject(new Error("talos: no hand answers the whole-tier sweep yet"));
      const msg = crestMsgOf(votum);
      const title = msg["title"]!;
      const was = wiki.get(title);
      const answered = crestAnswerOf(was);
      if (answered) return Promise.resolve(answered);
      const asked = new Promise<BenchAnswer>((resolve) => waiting.set(title, [...(waiting.get(title) ?? []), resolve]));
      if (was === undefined) wiki.put(msg);
      return asked;
    },
    hear(titles) {
      for (const title of titles) {
        const resolvers = waiting.get(title);
        if (!resolvers) continue;
        const answer = crestAnswerOf(wiki.get(title));
        if (!answer) continue;
        waiting.delete(title);
        for (const resolve of resolvers) resolve(answer);
      }
    },
  };
}
