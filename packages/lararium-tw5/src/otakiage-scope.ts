/**
 * otakiage-scope — O-TAKIAGE BURNS BY A NAMED SCOPE (lar:///ha.ka.ba/kahua/memory/work/crest-otakiage; ruled 2026-12-03:
 * "o-takiage stands apart", a rite the house applies to many things, each run naming its scope). hum marks; o-takiage burns:
 * a scope names which ash-ready rows one run may take, and nothing outside it.
 *
 *   crest:<develop sha>   the lanes that crest landed: the wave's `landed spirit/<lane>: FLOOR GATE LANDED <sha> on develop
 *                         (was <prev>)` verdicts, walked back from the crest's sha along each landing's was-chain, stopping
 *                         at `since=` (the crest raised before it, exclusive) or where no verdict names the sha
 *   lane:<slug>           one lane: its own traces (`isLaneTrace`, the close fold's own law) and every row its own hum marked
 *                         (the `folded` field names the lane's spirit record)
 *   family:<prefix>       every title under the prefix (an archive family, cast residue, a bench's traces)
 *
 * A LEAF, pure over the rows a caller hands it: the door (`lares spirit otakiage scope=…`) reads, burns and writes.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/working-memory-stage
 */
import { isLaneTrace } from "./memory-close-fold.js";

export type OtakiageScope =
  | { readonly kind: "crest"; readonly sha: string; readonly since: string | null }
  | { readonly kind: "lane"; readonly lane: string }
  | { readonly kind: "family"; readonly prefix: string }
  /** A spirit's own residue, the titles its per-pet rite named (the door hands them; no row filter reads them). */
  | { readonly kind: "pet"; readonly pet: string };

/** One landed verdict as the wave wrote it: the lane (a sub-branch folds to its pet), the develop sha it landed at, the sha before. */
export interface Landing { readonly title: string; readonly lane: string; readonly branch: string; readonly sha: string; readonly was: string }

import { stageTitlesOf } from "@lararium/mesh/stage-roots";
const LANE = /^[a-z0-9][a-z0-9.-]{0,79}$/;
const SHA = /^[0-9a-f]{7,64}$/;
/** The words a scope takes, which every refusal teaches. */
export const SCOPE_FORMS = "scope=crest:<develop sha> [since=<sha>] · scope=lane:<slug> · scope=family:<title prefix> · scope=landed [dry=true] (every lane git shows inside develop)";
/** The filter that lists the wave's landed verdicts (each one's whole line rides its text where the note clips it). */
export const LANDING_FILTER = stageTitlesOf("stream/").map((t) => `[prefix[${t}]search:note,text:literal[FLOOR GATE LANDED]]`).join(" ");

/** A scope word read whole, or the refusal naming the forms it takes. */
export function parseScope(word: string, since: string | null = null): OtakiageScope | { readonly refusal: string } {
  const refuse = (why: string) => ({ refusal: `otakiage-scope-malformed: ${why}; o-takiage takes ${SCOPE_FORMS}. Nothing burned.` });
  const at = word.indexOf(":");
  const kind = at < 0 ? word : word.slice(0, at);
  const value = at < 0 ? "" : word.slice(at + 1);
  if (kind === "crest") {
    if (!SHA.test(value)) return refuse(`"${value}" reads as no develop sha (7 to 64 hex)`);
    if (since !== null && !SHA.test(since)) return refuse(`since="${since}" reads as no sha`);
    return { kind, sha: value, since };
  }
  if (kind === "lane") return LANE.test(value) ? { kind, lane: value } : refuse(`"${value}" reads as no lane slug`);
  if (kind === "family") return value.trim() !== "" && !/[[\]]/.test(value) ? { kind, prefix: value } : refuse("a family names a title prefix the filter grammar can quote");
  if (kind === "pet") return LANE.test(value) ? { kind, pet: value } : refuse(`"${value}" reads as no pet name`);
  return refuse(`"${word}" names no scope`);
}

/** The scope as one word, the way the line typed it (the ash slug and the receipts carry it). */
export const scopeWord = (scope: OtakiageScope): string =>
  scope.kind === "crest" ? `crest:${scope.sha}` : scope.kind === "lane" ? `lane:${scope.lane}` : scope.kind === "pet" ? `pet:${scope.pet}` : `family:${scope.prefix}`;

const LANDED = /^landed (spirit\/([a-z0-9][a-z0-9-]{0,79})(?:\.\d+)?): FLOOR GATE LANDED ([0-9a-f]{7,64}) on \S+ \(was ([0-9a-f]{7,64})\)/;

/** The landing a verdict entry names, off its whole line (the text, else the note), or null where it names none. */
export function landingOf(title: string, fields: Readonly<Record<string, unknown>>): Landing | null {
  const line = [fields["text"], fields["note"]].map((v) => String(v ?? "")).find((v) => LANDED.test(v));
  const m = line === undefined ? null : LANDED.exec(line);
  return m === null ? null : { title, branch: m[1]!, lane: m[2]!, sha: m[3]!, was: m[4]! };
}

/** Two shas name one commit where the shorter opens the longer (the verdicts carry nine hex, the wave the whole sha). */
const same = (a: string, b: string): boolean => a.length >= 7 && b.length >= 7 && (a.startsWith(b) || b.startsWith(a));

/**
 * THE CREST'S LANES: from the crest's sha, each landing at that sha joins, then the walk steps to the sha it landed over
 * (`was`), until `since` (exclusive), a sha no verdict names, or a sha already walked.
 */
export function crestLanes(landings: readonly Landing[], sha: string, since: string | null): { lanes: string[]; landings: Landing[] } {
  const joined: Landing[] = [];
  const walked: string[] = [];
  let at: string | undefined = sha;
  while (at !== undefined && !(since !== null && same(at, since)) && !walked.some((w) => same(w, at!))) {
    walked.push(at);
    const here = landings.filter((l) => same(l.sha, at!));
    joined.push(...here);
    at = here[0]?.was;
  }
  return { lanes: [...new Set(joined.map((l) => l.lane))], landings: joined };
}

/** The spirit records a hum names in `folded` (`<record>#/<slot>`), whatever root the record stands under. */
const FOLDED = /^lar:\/\/\/ha\.ka\.ba\/(?:shrine\/spirit|kahua\/memory\/(?:familiar|spirit))\/([a-z0-9][a-z0-9-]*)(?:#|$)/;

/** True where one lane's scope holds the row: its own trace (seats, touch, lane-head, invitation, talk, and the work record, which burns only once the final hum marked it), or a row its own hum marked. */
function laneHolds(lane: string, title: string, fields: Readonly<Record<string, unknown>>): boolean {
  return isLaneTrace(title, fields, lane) || FOLDED.exec(String(fields["folded"] ?? ""))?.[1] === lane;
}

/** True where the scope holds the row; `lanes` names the lanes a crest resolved (a lane scope names its own). */
export function inScope(scope: OtakiageScope, lanes: readonly string[], title: string, fields: Readonly<Record<string, unknown>>): boolean {
  if (scope.kind === "pet") return false;
  if (scope.kind === "family") return title.startsWith(scope.prefix);
  return (scope.kind === "lane" ? [scope.lane] : lanes).some((lane) => laneHolds(lane, title, fields));
}
