/**
 * THE LANDED SET ARRIVES AS DATA (forge-hand.landing.hums-its-lane): `lares spirit otakiage scope=landed` runs in the vessel,
 * whose `repoRoot` holds no git, so the vessel never reads git for it. The host's hand, which holds the checkout's git
 * (`tools/otakiage-landed.mjs`), reads the lane candidates through the door, judges them here (`landedReadIn`), and hands the
 * landed lanes to the vessel as words (`landed=<lane,…>`, read by `landedOfData`). Node built-ins alone, so the host hand loads
 * this file straight from the checkout.
 */
import { execFileSync } from "node:child_process";

/** A lane the sweep wonders about, with the head sha its `lane-head` record names (a pointer only: git reads the commit). */
export interface LandedCandidate { readonly lane: string; readonly about: string | null }
/** Which candidates sit inside develop, and how stale the develop ref reads. A dry run never fetches. */
export type LandedRead = (candidates: readonly LandedCandidate[], opts: { readonly fetch: boolean }) => Promise<{ readonly lanes: string[]; readonly staleness: string }>;

/** The memory stage root the lane families rest under. */
export const LANE_ROOT = "lar:///ha.ka.ba/memory/";
/** The families that name a lane at all: a bare `work/` design record (a rite's own words) never makes a candidate. */
export const LANE_FAMILIES = ["seat/", "lane-head/"] as const;
/** The filter that lists every candidate record (`fields: title about`). */
export const LANE_CANDIDATES_FILTER = LANE_FAMILIES.map((f) => `[prefix[${LANE_ROOT}${f}]]`).join(" ");

/** The candidates the listed records name, each lane once, its `lane-head` sha where one rides. Pure. */
export function candidatesOf(listed: ReadonlyArray<{ readonly title: string; readonly fields: Readonly<Record<string, unknown>> }>): LandedCandidate[] {
  const slugs = new Set<string>();
  const about = new Map<string, string>();
  for (const r of listed) {
    if (!LANE_FAMILIES.some((f) => r.title.startsWith(`${LANE_ROOT}${f}`))) continue;
    const lane = /^[a-z0-9][a-z0-9.-]{0,79}(?=[/#]|$)/.exec(r.title.slice(LANE_ROOT.length).replace(/^[a-z-]+\//, ""))?.[0];
    if (lane === undefined) continue;
    slugs.add(lane);
    const sha = /^spirit\/.+@([0-9a-f]{40,64})$/.exec(String(r.fields["about"] ?? ""))?.[1];
    if (r.title.startsWith(`${LANE_ROOT}lane-head/`) && sha !== undefined) about.set(lane, sha);
  }
  return [...slugs].sort().map((lane) => ({ lane, about: about.get(lane) ?? null }));
}

/** The lanes a `landed=` word names (comma or space separated), each once, in order. Pure. */
export const landedLanesOf = (word: string): string[] => [...new Set(word.split(/[\s,]+/).map((l) => l.trim()).filter((l) => l !== ""))];

/** THE HOST'S VERDICT AS DATA: the candidates the named lanes cover read landed; the read touches no git. */
export const landedOfData = (lanes: readonly string[]): LandedRead => async (candidates) => {
  const named = new Set(lanes);
  return { lanes: candidates.map((c) => c.lane).filter((lane) => named.has(lane)), staleness: `the landed set arrived from the host as data (${named.size} lane${named.size === 1 ? "" : "s"} named)` };
};

/**
 * THE GIT READ, the host's (never the vessel's): a real run fetches first, a dry run reads the local refs and names how old
 * `origin/develop` stands. A lane counts landed where its head is an ancestor of `origin/develop` yet sits off develop's
 * first-parent chain (the floor gate merges, never squashes, so a head came in by a merge; a branch at its base sits on that
 * chain and never counts), and no commit on that chain reverts the head or the merge that took it. The head reads from every arm
 * `origin/bench/<lane>/<bearing>`, else from the sha the lane-head record names (a pointer only: git judges the commit).
 */
export const landedReadIn = (root: string): LandedRead => async (candidates, opts) => {
  const git = (...a: string[]): string | null => { try { return execFileSync("git", ["-C", root, ...a], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 256 << 20 }).trim(); } catch { return null; } };
  if (opts.fetch) git("fetch", "-q", "origin");
  const at = git("log", "-1", "--format=%h %cI", "origin/develop");
  const staleness = `origin/develop reads ${at ?? "unresolved"}${opts.fetch ? " (fetched)" : " (not fetched: a dry run reads the local refs)"}`;
  const chain = new Set<string>();
  const mergedAs = new Map<string, string>();
  const mergeBase = new Map<string, string>();
  for (const line of (git("rev-list", "--first-parent", "--parents", "origin/develop") ?? "").split("\n")) {
    const [sha, , second] = line.split(" ");
    if (sha === undefined || sha === "") continue;
    chain.add(sha);
    if (second !== undefined) { mergedAs.set(second, sha); mergeBase.set(sha, line.split(" ")[1]!); }
  }
  const reverted = new Set([...(git("log", "--first-parent", "--format=%B", "--grep=This reverts commit", "origin/develop") ?? "").matchAll(/This reverts commit ([0-9a-f]{40})/g)].map((m) => m[1]!));
  const lanes: string[] = [];
  for (const c of candidates) {
    // THE LANE'S ARMS: every bench branch its Spirit pushed (`origin/bench/<lane>/<bearing>`), else the head its `about` names.
    const arms = (git("for-each-ref", "--format=%(objectname)", `refs/remotes/origin/bench/${c.lane}/`) ?? "").split("\n").filter((sha) => sha !== "");
    const about = c.about === null ? null : git("rev-parse", "--verify", "-q", `${c.about}^{commit}`);
    const tips = arms.length > 0 ? arms : about === null || about === "" ? [] : [about];
    if (tips.length === 0 || !tips.every((tip) => !chain.has(tip) && git("merge-base", "--is-ancestor", tip, "origin/develop") !== null)) continue;
    // A first-parent revert of a head, its merge, or ANY commit of an arm's own range (the merge's first parent..head) takes the lane back out.
    const range = new Set(tips.flatMap((tip) => { const merge = mergedAs.get(tip); return [tip, ...(merge === undefined ? [] : [merge, ...(git("rev-list", `${mergeBase.get(merge)!}..${tip}`) ?? "").split("\n")])]; }));
    if ([...range].some((sha) => reverted.has(sha))) continue;
    lanes.push(c.lane);
  }
  return { lanes, staleness };
};

/**
 * THE LANE'S HEADS ARRIVE AS DATA (forge-hand.hum.heads-arrive-as.data): a bare `lares spirit hum <pet>` gates its landed fold on
 * every sha the lane's arms stand at, a continuing round reading unlanded until its `lane-head` fact names the latest. The vessel
 * reads no git for them: the host's hand (`tools/hum-heads.mjs`) reads them here and hands them over as `heads=<sha,…>`; a hum
 * naming none reads the fact's own heads.
 */
export const LANE_HEAD_SHA = /^[0-9a-f]{7,64}$/;

/** The shas a `heads=` word names (comma or space separated), each once, in order; null where one reads no sha. Pure. */
export function headsOfWord(word: string): string[] | null {
  const shas = [...new Set(word.split(/[\s,]+/).map((s) => s.trim().toLowerCase()).filter((s) => s !== ""))];
  return shas.every((sha) => LANE_HEAD_SHA.test(sha)) ? shas : null;
}

/** THE HOST'S HEADS READ: the shas every `origin/bench/<lane>/<bearing>` and local `bench/<lane>/<bearing>` stands at, in the checkout. */
export const headsReadIn = (root: string) => (lane: string): string[] => {
  let out = "";
  try { out = execFileSync("git", ["-C", root, "for-each-ref", "--format=%(objectname)", `refs/remotes/origin/bench/${lane}/`, `refs/heads/bench/${lane}/`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }); } catch { /* no such branch */ }
  return [...new Set(out.split("\n").map((sha) => sha.trim()).filter((sha) => sha !== ""))];
};
