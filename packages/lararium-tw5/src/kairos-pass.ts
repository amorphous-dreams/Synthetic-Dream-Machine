/**
 * kairos-pass: THE MOMENT TIPS THE FAMILIAR (lar:///ha.ka.ba/memory/state/e-jing-cast, "Kairos and pranayama, agreed between both arms"),
 * one of kilo's ports, shared by both familiar arms. A moment lands one msg whose note begins `kairos:` in the touched familiar's
 * stream, and the seat's held watch wakes the session on it. Six moments tip it, none by a clock:
 *   · a handback carrying something unproven: a msg record `listenable=handback` with a non-blank `unproven`;
 *   · a trunk turning red: a talos trunk-fault record (`$:/state/lares/talos/trunk-fault/<repo>`);
 *   · a readied head (a heard `ready=yes`) whose crest closed `refused` or `bounced` over it, or that N other landed crests passed
 *     over since the pass first saw it (`kairos-passed` on the pointer, 3 where it names none);
 *   · an operator answer: a record under `memory/ask/` at `column=answered`, `answered-by=operator`;
 *   · a kina or course page moving column (its first sight only baselines);
 *   · the trunk passing the house unraised: N develop heads landed (`kairos-unraised` on the pointer, 3 where it names none)
 *     since the pass first saw the raised revision (Vulcan's house fact, else the raise's `raised <rev>` answer). A crest
 *     carries no order, so the landings standing at that first sight only baseline. One tip per raised revision.
 * Two guards. ONE KAIROS PER MOMENT PER CAUSED-BY: a guard record rests while the moment's source stands and leaves with it, so a
 * red trunk tips once however many pushes read it. ROUTING: a moment names the paths it touches; the arm whose
 * `$:/state/lares/kairos/holds/<arm>` (`paths`, space-joined prefixes) holds them takes it, and both arms take it where nobody
 * holds them or the moment names no paths. The arms are the pointer's `kairos-forge` and `kairos-grammar`; where it names none
 * the pass stays silent. A leaf over any wiki that gets, puts, removes and lists titles.
 */
import { sha256HexSync } from "@lararium/mesh/crypto";
import { KILO_POINTER, passesOf } from "./kilo-place.js";
import { CREST, HEARD } from "./talos-pass.js";
import { HOUSE_FACT, RAISE } from "./raise/raise-proposal.ts";
import { sameRevision } from "./raise/raise-revision.ts";

export const KAIROS_PASS = "kairos";
export const KAIROS_FROM = "lar:///ha.ka.ba/lararium/kilo/kairos";
export const KAIROS_STATE = "$:/state/lares/kairos/";
/** An arm's held files: `<root><arm stream address>`, `paths` its prefixes. The arm lays it. */
export const KAIROS_HOLDS = `${KAIROS_STATE}holds/`;
export const KAIROS_TRUNK_FAULT = "$:/state/lares/talos/trunk-fault/";
const SEEN = `${KAIROS_STATE}seen/`, GEN = `${KAIROS_STATE}gen/`, WAIT = `${KAIROS_STATE}wait/`, COLUMN = `${KAIROS_STATE}column/`;
const UNRAISED = `${KAIROS_STATE}unraised`;
const SPIRITS = "lar:///ha.ka.ba/shrine/spirit/";
const ASKS = "lar:///ha.ka.ba/memory/ask/";
/** The roots whose moving wakes the pass. */
export const KAIROS_HEARS: readonly string[] = [KAIROS_TRUNK_FAULT, HEARD, CREST, ASKS, SPIRITS, HOUSE_FACT, RAISE, "lar:///ha.ka.ba/kina/", "lar:///ha.ka.ba/course/"];
const COLUMNED = ["lar:///ha.ka.ba/kina/", "lar:///ha.ka.ba/course/"];
const PASSED_OVER = 3;
const UNRAISED_PAST = 3;

type Fields = Readonly<Record<string, string>>;
export interface KairosWiki {
  get(title: string): Fields | undefined;
  put(fields: Fields): void;
  remove(title: string): void;
  titles(prefix: string): string[];
}
interface Moment { kind: string; cause: string; why: string; touches: string[] }

const words = (s: string | undefined): string[] => (s ?? "").split(/\s+/).filter(Boolean);
const hash = (s: string, n = 16): string => sha256HexSync(s).slice(0, n);

/** The trunk passing the house's raised revision: the develop heads landed since the pass first saw it, never a time. */
function unraisedOf(wiki: KairosWiki, landed: readonly Fields[], pastAt: number): Moment[] {
  const house = wiki.get(HOUSE_FACT);
  const revision = (house?.["revision"] ?? /^raised\s+(\S+)/.exec(wiki.get(RAISE)?.["answer"] ?? "")?.[1] ?? "").trim();
  if (revision === "") return [];
  const repo = house?.["repo"];
  const heads = landed
    .filter((f) => !repo || !f["repo"] || f["repo"] === repo)
    .map((f) => f["landed"] ?? "")
    .filter((sha) => sha !== "" && !sameRevision(sha, revision));
  const was = wiki.get(UNRAISED);
  const same = was?.["revision"] === revision;
  const seen = same ? words(was["seen"]) : [...new Set(heads)];
  // What passed accumulates, so a crest record leaving never walks the count back.
  const past = [...new Set([...(same ? words(was["past"]) : []), ...heads.filter((sha) => !seen.includes(sha))])];
  if (!same || past.join(" ") !== (was["past"] ?? "")) wiki.put({ title: UNRAISED, revision, seen: seen.join(" "), past: past.join(" ") });
  if (past.length < pastAt) return [];
  return [{ kind: "unraised", cause: revision, why: `${past.length} landings passed the house unraised; it last raised ${revision.slice(0, 10)}`, touches: [] }];
}

/** The moments this wiki's records stand in now. Writes only the baselines it must (a head's wait, a page's column). */
function momentsOf(wiki: KairosWiki, passedAt: number, unraisedAt: number): Moment[] {
  const out: Moment[] = [];
  for (const t of wiki.titles(SPIRITS)) {
    const f = wiki.get(t);
    if (f?.["listenable"] === "handback" && (f["unproven"] ?? "").trim() !== "") out.push({ kind: "handback", cause: t, why: `a handback carries something unproven: ${f["unproven"]}`, touches: words(f["touches"]) });
  }
  for (const t of wiki.titles(KAIROS_TRUNK_FAULT)) out.push({ kind: "trunk", cause: t, why: `a trunk turned red (${t.slice(KAIROS_TRUNK_FAULT.length)})`, touches: [] });
  const crests = wiki.titles(CREST).map((t) => ({ title: t, f: wiki.get(t) ?? {} }));
  const landed = crests.filter((c) => c.f["breath"] === "landed");
  out.push(...unraisedOf(wiki, landed.map((c) => c.f), unraisedAt));
  const headKeys = new Set<string>();
  for (const t of wiki.titles(HEARD)) {
    const h = wiki.get(t);
    if (h?.["ready"] !== "yes" || !h["branch"] || !h["rev"]) continue;
    const key = `${h["branch"]}@${h["rev"]}`, touches = words(h["touches"]), at = `${WAIT}${hash(key)}`;
    headKeys.add(at);
    if (crests.some((c) => ["refused", "bounced"].includes(c.f["breath"] ?? "") && words(c.f["caused-by"]).includes(key)))
      out.push({ kind: "closed-without", cause: key, why: `a crest closed without landing ${key}`, touches });
    const wait = wiki.get(at);
    if (!wait) { wiki.put({ title: at, head: key, seen: landed.map((c) => c.title).join(" ") }); continue; }
    const baseline = new Set(words(wait["seen"]));
    const passed = landed.filter((c) => !baseline.has(c.title) && !words(c.f["caused-by"]).includes(key)).length;
    if (passed >= passedAt) out.push({ kind: "passed-over", cause: key, why: `${passed} other landings passed ${key} over`, touches });
  }
  for (const t of wiki.titles(WAIT)) if (!headKeys.has(t)) wiki.remove(t);
  for (const t of wiki.titles(ASKS)) {
    const f = wiki.get(t);
    if (f?.["column"] === "answered" && f["answered-by"] === "operator") out.push({ kind: "operator", cause: t, why: "the operator answered", touches: [] });
  }
  for (const root of COLUMNED) for (const t of wiki.titles(root)) {
    const column = wiki.get(t)?.["column"];
    if (!column) continue;
    const at = `${COLUMN}${hash(t)}`, was = wiki.get(at)?.["column"];
    if (was === column) continue;
    wiki.put({ title: at, column });
    if (was !== undefined) out.push({ kind: "column", cause: `${t} ${was}->${column}`, why: `${t} moved from ${was} to ${column}`, touches: [] });
  }
  return out;
}

/** The arms a moment reaches: the holders of the paths it touches, else both. */
function routeOf(wiki: KairosWiki, arms: string[], touches: string[]): string[] {
  if (touches.length === 0) return arms;
  const holders = arms.filter((arm) => {
    const held = words(wiki.get(`${KAIROS_HOLDS}${arm}`)?.["paths"]);
    return touches.some((p) => held.some((h) => p === h || p.startsWith(`${h}/`)));
  });
  return holders.length > 0 ? holders : arms;
}

export function kairosPass(wiki: KairosWiki): void {
  const pointer = wiki.get(KILO_POINTER);
  const live = new Set<string>();
  const arms = [...new Set([pointer?.["kairos-forge"], pointer?.["kairos-grammar"]].map((a) => (a ?? "").trim()).filter(Boolean))];
  const count = (field: string, dflt: number): number => {
    const named = Number(pointer?.[field]);
    return Number.isInteger(named) && named > 0 ? named : dflt;
  };
  // A moment's guard leaves with its source; with no arm named the pass tips nothing, and any guard it laid leaves too.
  const moments = arms.length === 0 ? [] : momentsOf(wiki, count("kairos-passed", PASSED_OVER), count("kairos-unraised", UNRAISED_PAST));
  for (const m of moments) {
    const guard = `${SEEN}${hash(`${m.kind}\n${m.cause}`)}`;
    live.add(guard);
    if (wiki.get(guard)) continue;
    // A cause that heals and stands again tips as a new msg: its generation counts the tips it has had.
    const genAt = `${GEN}${hash(`${m.kind}\n${m.cause}`)}`, gen = Number(wiki.get(genAt)?.["n"] ?? 0) + 1;
    wiki.put({ title: genAt, n: String(gen) });
    for (const arm of routeOf(wiki, arms, m.touches)) {
      const key = hash(`${KAIROS_FROM}\n${m.kind}\n${m.cause}\n${arm}\n${gen}`, 14);
      wiki.put({
        title: `${arm}/msg/hear/${key}`, "msg-from": KAIROS_FROM, "msg-to": arm, "caused-by": m.cause,
        listenable: "msg", subscribable: "hear", place: "forge", note: `kairos: ${m.why}`,
      });
    }
    wiki.put({ title: guard, kind: m.kind, cause: m.cause });
  }
  for (const t of wiki.titles(SEEN)) if (!live.has(t)) wiki.remove(t);
}

/** Whether the wiki's own kilo pointer wakes the kairos pass. */
export const kairosWakes = (wiki: Pick<KairosWiki, "get">): boolean => passesOf(wiki.get(KILO_POINTER)).has(KAIROS_PASS);
