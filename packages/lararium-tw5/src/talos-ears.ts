/**
 * talos-ears: TALOS HEARS EACH BENCH'S RUN (lar:///ha.ka.ba/forge/talos-sprite), one of kilo's ports
 * (lar:///ha.ka.ba/memory/rulings/talos-ears-folds-into-kilo). The host hand lands ONE run fact per bench, replaced whole;
 * ready reads over that fact and nothing writes it. A pass keeps one heard record per bench in the wiki whose kilo pointer
 * names the `talos` pass (the forge wiki's), writes nothing where nothing moved, and acts nowhere. A leaf over any wiki that
 * gets, puts, removes and lists titles; no wiki slug picks it.
 */

import { KILO_POINTER, passesOf } from "./kilo-place.js";
import type { GitNalu } from "./talos-gates.js";

/** The run fact's title root, in the herm: `<root><pet>`. */
export const RUN = "$:/state/lares/ready/";
/** What Talos heard, in the forge wiki: `<root><pet>`. */
export const HEARD = "$:/state/lares/talos/heard/";
/** The pass word a kilo pointer names to wake Talos. */
export const TALOS_PASS = "talos";

/**
 * A run fact's fields: `rev` and `tree` name what the run read, `staged` the tree the bench stages now, `build` the build's
 * exit code, `tests` one `<exit>:<name>` per test file or gate step that ran past the build (empty where none did), `branch`
 * the arm's bench branch the run read (`bench/<pet>/<bearing>`: the ref the forge cut and the arm pushes).
 */
export const RUN_FIELDS = ["rev", "tree", "staged", "build", "tests", "branch"] as const;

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
  const red = tests.split(/\s+/).find((entry) => entry !== "" && !entry.startsWith("0:"));
  return red ? `test ${red}` : "";
}

/**
 * Each heard yes queues its head with the gates, and each heard no withdraws it. Nothing ticks them: no hand answers a votum yet.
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
    const heard: Record<string, string> = { title, ready: why === "" ? "yes" : "no", why, rev: judged?.["rev"] ?? "", tree: judged?.["tree"] ?? "", branch: judged?.["branch"] ?? "" };
    if (was && Object.entries(heard).every(([key, value]) => was[key] === value)) continue;
    wiki.put(heard);
  }
}
