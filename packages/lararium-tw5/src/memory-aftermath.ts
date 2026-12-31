/**
 * memory-aftermath — a lane-scoped, version-bound decision ladder in the wiki VM. Landing invites review, never disposal.
 * Exact duplicate logs form the first deterministic family; every differing provenance field defeats that predicate.
 * Offers keep their sources and await review. Stops pin candidates until the named resolver releases that exact stop version.
 * A yes names one accountable familiar, or the face's own human for protected/disputed records. These names record decisions;
 * the island's existing capability gate controls who can write the decision namespace (this fold mints no authority).
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/working-memory-stage
 */
import { FORGE_BRANCH, stageTitleOf } from "@lararium/mesh/stage-roots";
import { CARRIER_TYPE } from "@lararium/mesh/carrier-type";
import { readQualifiedLar } from "@lararium/mesh/realm-prefix";
import { sha256HexSync } from "@lararium/mesh/crypto";
import { laneLanded } from "./living-lanes.js";
import { aftermathOwns } from "./memory-aftermath-scope.js";
import { type MemoryProfile } from "./memory-profile.js";
import { isPetName } from "./breath-grammar.js";

export const AFTERMATH = stageTitleOf("aftermath/");
/** The ancestry gate's fact, one record per lane (`tools/lane-ancestry.mjs`). */
export const LANE_HEAD = stageTitleOf("lane-head/");
/** The invitation a landed lane's stir writes (`memory-aftermath-pass.ts`); a finished burn takes it with its request. */
const INVITATION = stageTitleOf("aftermath-invitation/");
/** A Spirit's shrine (`shrine/spirit/<pet>`): one spirit, one shrine, and it tells a familiar's yes from a face's. */
const SHRINE = "lar:///ha.ka.ba/shrine/spirit/";
type Fields = Readonly<Record<string, unknown>>;
export interface AftermathRead {
  fields(title: string): Fields | undefined;
  titles(): readonly string[];
  /** The live structural gate; REVIEW grants eligibility only. */
  retain(titles: readonly string[]): readonly string[];
  gaps(): readonly string[];
  /** The wiki's own face: its human and dissent route read off it, so no profile appoints either. */
  face(): string;
}
export interface AftermathCandidate {
  title: string; action: "keep" | "distill" | "ash"; reason: string; sources: string[]; duplicateOf?: string; lift?: string; holding?: string;
}
export interface AftermathTiddler {
  title: string; action: string; version: string; digest: string; decision: "retain" | "review" | "burn";
  reasons: string[]; sources: Array<{ title: string; version: string }>; actor?: string; route?: string;
}
export interface AftermathPreview {
  lane: string; /** Every lane the request names: its own lane first, then the `lanes` field's. */ lanes: string[];
  /** The records a finished burn ashes with its candidates (the request first, its yes records, each lane's invitation); empty while the request still carries work. */ paperwork: string[]; request: string; profile: string; profileDigest: string; entries: AftermathTiddler[];
  /** The GAP entries that name no candidate here: they report in the stage's own gap view (`lares.pins[gaps]`), not in this verdict. */
  gapsElsewhere: number;
  stops: Array<{ title: string; version: string; resolver: string; reason: string; source: string }>;
  offers: Array<{ title: string; reason: string; lift: string; holding: string; sources: Array<{ title: string; version: string }>; status: "pending-review" }>;
}
const volatile = new Set(["modified", "revision", "bag"]);
/** Whole semantic fields, including provenance; identical to the host ash hash's canonical field ordering. */
export const memoryVersion = (f: Fields): string => `sha256-${sha256HexSync(JSON.stringify(Object.keys(f).filter(k => !volatile.has(k)).sort().map(k => [k, f[k]])))}`;
/** A GAP entry reaches a candidate when it names that title whole: a longer title sharing the prefix never counts. */
const gapNames = (gap: string, title: string): boolean => {
  for (let at = gap.indexOf(title); at >= 0; at = gap.indexOf(title, at + 1)) {
    const before = gap[at - 1] ?? " ", after = gap[at + title.length] ?? " ";
    if (!/[A-Za-z0-9_/#-]/.test(before) && !/[A-Za-z0-9_/#-]/.test(after) && !(after === "." && /[A-Za-z0-9]/.test(gap[at + title.length + 1] ?? ""))) return true;
  }
  return false;
};
const words = (s: string): string[] => s.split(/\s+/).filter(Boolean);
const text = (f: Fields | undefined, key: string): string => String(f?.[key] ?? "");
const slug = /^[a-z0-9][a-z0-9.-]{0,79}$/;
const recordVersion = (read: AftermathRead, title: string): string => { const f = read.fields(title); return f ? memoryVersion(f) : "absent"; };
function protectedRecord(title: string, f: Fields, profile: MemoryProfile): boolean {
  // A profile may add protection, never silently strip the house's protected kinds.
  const protectedKinds = new Set(["ruling", "rulings", "story", "stories", "return", "returns", "player", "referee", ...words(profile.values["protected-kinds"] ?? "")]);
  const markers = [...words(text(f, "tags")), text(f, "memory-class"), text(f, "memory-kind"), text(f, "memory-protection")];
  // Returns can live inside a work record; a stream lane does not establish the author of each entry.
  const returned = title.startsWith(FORGE_BRANCH) && /^!{1,6}\s+return\b/im.test(text(f, "text"));
  const streamEntry = title.startsWith(stageTitleOf("stream/")) && !!text(f, "note");
  return returned || streamEntry || markers.some(m => protectedKinds.has(m) || protectedKinds.has(m.split("/").pop()!)) ||
    [...protectedKinds].some(k => title.includes(`/${k}/`)) || /\/spirit\/[^/]+-return-[a-f0-9]{12}$/.test(title) || text(f, "memory-protection") === "human";
}
export function parseCandidates(raw: string): AftermathCandidate[] {
  const value: unknown = JSON.parse(raw);
  if (!Array.isArray(value) || value.length === 0) throw new Error("aftermath: text must carry a nonempty JSON candidate array");
  const seen = new Set<string>();
  for (const c of value) {
    if (!c || typeof c.title !== "string" || seen.has(c.title) || !["keep", "distill", "ash"].includes(c.action) || typeof c.reason !== "string" || !c.reason.trim() || !Array.isArray(c.sources) || c.sources.length === 0 || c.sources.some((s: unknown) => typeof s !== "string" || !s) || (c.duplicateOf !== undefined && typeof c.duplicateOf !== "string") || (c.lift !== undefined && (typeof c.lift !== "string" || !c.lift.trim())) || (c.holding !== undefined && (typeof c.holding !== "string" || !/^lar:\/\/\/ha\.ka\.ba\/memory\/reference\/[a-z0-9][a-z0-9.-]*$/.test(c.holding)))) throw new Error("aftermath: each unique candidate needs title, action, reason and nonempty source titles");
    seen.add(c.title);
  }
  return value as AftermathCandidate[];
}
/** A pure read: nothing writes, asks a model, counts votes or disposes. Unknown or missing evidence retains. */
export function aftermathPreview(read: AftermathRead, profile: MemoryProfile, request: string): AftermathPreview {
  const req = read.fields(request);
  const lane = text(req, "lane");
  if (!slug.test(lane) || request !== `${AFTERMATH}${lane}`) throw new Error("aftermath: request must name aftermath/<lane> with its exact lane field");
  const lanes = [...new Set([lane, ...words(text(req, "lanes"))])];
  if (lanes.some(l => !slug.test(l))) throw new Error("aftermath: the lanes field names slugs only");
  const candidates = parseCandidates(text(req, "text"));
  const titles = read.titles();
  const shrines = new Set(titles.filter(t => t.startsWith(SHRINE)));
  // THE LANDING PROOF: the fact the ancestry gate writes (`lane-head/<lane>`: the lane's head sits inside develop), read whole.
  const landedLane = (l: string): boolean => {
    return laneLanded(read.fields(`${LANE_HEAD}${l}`), l);
  };
  const landed = lanes.every(landedLane);
  // A profile fault rides every candidate; a GAP entry rides only the candidates it names.
  const gaps = read.gaps();
  const reaching = gaps.filter(g => !g.startsWith("GAP"));
  const gapEntries = gaps.filter(g => g.startsWith("GAP"));
  const named = new Set(gapEntries.filter(g => candidates.some(c => gapNames(g, c.title))));
  const face = read.face();
  const gates = read.retain(candidates.map(c => c.title));
  /** The runnable cure: the request rewritten with the offending claim struck, every value read off the entry in hand. */
  const rewrite = (kept: AftermathCandidate[]): string => `lares put title=${request} text=${JSON.stringify(JSON.stringify(kept))}`;
  const entries: AftermathTiddler[] = [];
  /** Candidates outside the lift's own set, or whose sources fail to resolve, retain and offer nothing; a lift names only its own records. */
  const refused = new Set<string>();
  const openStops = new Map<string, { title: string; version: string; resolver: string; reason: string; source: string }>();
  for (const c of candidates) {
    const f = read.fields(c.title);
    const version = recordVersion(read, c.title);
    const sources = [...new Set(c.sources)].sort().map(title => ({ title, version: recordVersion(read, title) }));
    const reasons: string[] = [];
    if (!f) reasons.push(`candidate absent; cure: ${rewrite(candidates.filter(o => o !== c))}`);
    if (!lanes.some(l => aftermathOwns(c.title, l, f, profile.owns))) { refused.add(c.title); reasons.push(`outside lane scope; a record another lane wrote grants no disposal scope; cure: ${rewrite(candidates.filter(o => o !== c))}`); }
    if (!landed || profile.values["fold-events"] !== "lane-landing") reasons.push("proved lane landing required");
    if (profile.faults.length || !face) reasons.push("profile incomplete or the wiki names no face");
    reasons.push(...reaching, ...gapEntries.filter(g => gapNames(g, c.title)));
    if (!gates.some(r => r.startsWith(`REVIEW ${c.title} · `)) || gates.some(r => r.startsWith(`RETAIN ${c.title} · `))) reasons.push("structural proof retains; approval cannot override it");
    if (sources.some(s => s.version === "absent")) { const gone = sources.filter(x => x.version === "absent").map(x => x.title); refused.add(c.title); reasons.push(`source absent: ${gone.join(" ")}; cure: ${rewrite(candidates.flatMap(o => o !== c ? [o] : o.sources.some(x => !gone.includes(x)) ? [{ ...o, sources: o.sources.filter(x => !gone.includes(x)) }] : []))}`); }
    // A pending lift keeps its whole source even in another request. Neither a summary nor a newer proposal clears that hold.
    for (const t of titles.filter(t => (t.startsWith(AFTERMATH) || text(read.fields(t), "memory-kind") === "holding") && text(read.fields(t), "status") === "pending-review")) {
      const pending = read.fields(t);
      let anchors: unknown = [];
      try {
        anchors = JSON.parse(text(pending, "sources") || "[]");
        if (!Array.isArray(anchors) || anchors.some(a => !a || typeof a.title !== "string" || typeof a.version !== "string")) reasons.push(`unreadable pending sources: ${t}`);
      } catch { reasons.push(`unreadable pending sources: ${t}`); }
      if (text(pending, "return") === c.title || text(pending, "offer-of") === c.title ||
          (Array.isArray(anchors) && anchors.some(a => a?.title === c.title))) reasons.push(`source held by pending lift: ${t}`);
    }
    // Meme family deletions need a family-aware approval/transaction. This first family deliberately handles plain leaves only.
    if (text(f, "type") === CARRIER_TYPE || c.title.includes("#") || titles.some(t => t.startsWith(`${c.title}#`))) reasons.push("family needs a family-aware review; retain");
    const stops = titles.filter(t => t.startsWith(`${request}/stop/`)).filter(t => {
      const s = read.fields(t);
      return !text(s, "candidate") || text(s, "candidate") === c.title;
    });
    let disputed = false;
    for (const stop of stops) {
      disputed = true;
      const resolved = titles.some(t => t.startsWith(`${request}/release/`) && text(read.fields(t), "resolves") === stop && text(read.fields(t), "stop-version") === recordVersion(read, stop) && text(read.fields(t), "by") === face && !!text(read.fields(t), "reason"));
      if (!resolved) {
        reasons.push(`stop ${stop}; resolver ${face}`);
        openStops.set(stop, { title: stop, version: recordVersion(read, stop), resolver: face, reason: text(read.fields(stop), "reason") || "stop needs a reason", source: text(read.fields(stop), "source") });
      }
    }
    const human = !!f && (protectedRecord(c.title, f, profile) || disputed);
    const digest = sha256HexSync(JSON.stringify({ request: recordVersion(read, request), profile: profile.digest, landing: lanes.map(l => recordVersion(read, `${LANE_HEAD}${l}`)).join(" "), candidate: version, sources, duplicate: c.duplicateOf ? recordVersion(read, c.duplicateOf) : "", stops: stops.map(t => [t, recordVersion(read, t)]).sort(), human }));
    let actor: string | undefined;
    // Complete exact-duplicate predicate: delegated family, unprotected log leaf, retained survivor OUTSIDE this burn set,
    // whole semantic fields equal except title, live source explicitly cited. A similarity score never participates.
    const survivor = c.duplicateOf && read.fields(c.duplicateOf);
    const content = (fields: Fields): string => memoryVersion(Object.fromEntries(Object.entries(fields).filter(([k]) => k !== "title")));
    const duplicate = !human && words(profile.values["deterministic-families"] ?? "").includes("duplicate-log") && text(f, "memory-kind") === "log" && !!f && !!survivor && c.sources.includes(c.duplicateOf!) && !candidates.some(other => other.title === c.duplicateOf) && !titles.some(t => t.startsWith(`${c.duplicateOf}#`)) && content(f) === content(survivor);
    if (c.duplicateOf && !duplicate) reasons.push("duplicate-log predicate failed; no yes can override it");
    if (duplicate) actor = `deterministic:duplicate-log:${face}`;
    // The face's own human answers the human yes; any spirit seated under the face answers the familiar yes (one mind, many bodies).
    // A familiar signs as its pet alone (the pet-name law): the signer's shrine (one spirit, one shrine) tells a familiar from a face, never a `#`.
    const named = human ? face : "";
    const speaks = (by: string): boolean => { const read = readQualifiedLar(by); return read.ok && read.lar.owner === null && read.lar.who !== null; };
    const seated = (by: string): boolean => by !== face && isPetName(by) && shrines.has(`${SHRINE}${by}`);
    const spirit = (by: string): boolean => speaks(by) || seated(by);
    const yes = titles.filter(t => t.startsWith(`${request}/yes/`)).filter(t => {
      const a = read.fields(t);
      return text(a, "candidate") === c.title && text(a, "candidate-digest") === digest && text(a, "action") === c.action && (human ? !!named && text(a, "by") === named : spirit(text(a, "by"))) && !!text(a, "reason");
    });
    if (!actor && yes.length === 1) actor = text(read.fields(yes[0]!), "by");
    if (yes.length > 1) reasons.push("multiple yes records; name one accountable decision, not a quorum");
    const decision = c.action !== "ash" || reasons.length ? "retain" : actor ? "burn" : "review";
    if (decision === "review") reasons.push(human ? `named human yes required: ${named}` : `named familiar yes required: any spirit of ${face}`);
    entries.push({ title: c.title, action: c.action, version, digest, decision, reasons, sources, ...(actor ? { actor } : {}), ...(stops.length ? { route: face } : {}) });
  }
  // THE PAPERWORK: a request that every entry burns, with no pending offer, stop or release left under it, closes with its candidates.
  const children = titles.filter(t => t.startsWith(`${request}/`));
  const closes = entries.every(r => r.action === "ash" && r.decision === "burn") && children.every(t => t.startsWith(`${request}/yes/`));
  const paperwork = closes ? [request, ...children.sort(), ...lanes.map(l => `${INVITATION}${l}`).filter(t => read.fields(t) !== undefined)] : [];
  return { lane, lanes, paperwork, request, profile: profile.title, profileDigest: profile.digest, entries, gapsElsewhere: gapEntries.length - named.size, stops: [...openStops.values()], offers: candidates.filter(c => c.action === "distill" && !refused.has(c.title) && landed && !profile.faults.length && recordVersion(read, c.title) !== "absent" && !entries.find(r => r.title === c.title)!.sources.some(s => s.version === "absent")).map(c => ({ title: c.title, reason: c.reason, lift: c.lift || c.reason, holding: c.holding || stageTitleOf("reference/practices"), sources: [...new Map([{ title: c.title, version: recordVersion(read, c.title) }, ...entries.find(r => r.title === c.title)!.sources].map(s => [s.title, s])).values()], status: "pending-review" })) };
}
