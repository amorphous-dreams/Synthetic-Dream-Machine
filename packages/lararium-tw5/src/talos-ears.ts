/**
 * talos-ears: TALOS HEARS EACH BENCH'S RUN (lar:///ha.ka.ba/forge/talos-sprite). The host hand lands ONE run fact per bench,
 * replaced whole; ready reads over that fact and nothing writes it. A pass keeps one heard record per bench in the forge
 * wiki, writes nothing where nothing moved, and acts nowhere. A leaf over any wiki that gets, puts, removes and lists titles.
 */

/** The run fact's title root, in the herm: `<root><pet>`. */
export const RUN = "$:/state/lares/ready/";
/** What Talos heard, in the forge wiki: `<root><pet>`. */
export const HEARD = "$:/state/lares/talos/heard/";
export const FORGE_SLUG = "forge";

/**
 * A run fact's fields: `rev` and `tree` name what the run read, `staged` the tree the bench stages now, `build` the build's
 * exit code, `tests` one `<exit>:<path>` per test file floor-owes named (empty where it named none).
 */
export const RUN_FIELDS = ["rev", "tree", "staged", "build", "tests"] as const;

type Fields = Readonly<Record<string, string>>;

export interface TalosWiki {
  get(title: string): Fields | undefined;
  put(fields: Fields): void;
  remove(title: string): void;
  titles(prefix: string): string[];
}

/** Why a run fact reads unready; empty where it reads ready. */
export function unreadyWhy(fact: Fields | undefined): string {
  if (!fact) return "no run";
  if (fact["build"] !== "0") return `build ${fact["build"] ?? "unrun"}`;
  if (!fact["tree"] || fact["tree"] !== fact["staged"]) return "tree moved";
  const tests = fact["tests"];
  if (tests === undefined) return "tests unnamed";
  const red = tests.split(/\s+/).find((row) => row !== "" && !row.startsWith("0:"));
  return red ? `test ${red}` : "";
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
    const heard: Record<string, string> = { title, ready: why === "" ? "yes" : "no", why, rev: judged?.["rev"] ?? "", tree: judged?.["tree"] ?? "" };
    if (was && Object.entries(heard).every(([key, value]) => was[key] === value)) continue;
    wiki.put(heard);
  }
}
