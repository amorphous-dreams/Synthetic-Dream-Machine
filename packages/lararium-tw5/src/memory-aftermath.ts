/**
 * memory-aftermath — a lane-scoped, version-bound decision ladder in the wiki VM. Landing invites review, never disposal.
 * Exact duplicate logs form the first deterministic family; every differing provenance field defeats that predicate.
 * Offers keep their sources and await review. Stops pin candidates until the named resolver releases that exact stop version.
 * A yes names one accountable familiar, or the appointed human for protected/disputed records. These names record decisions;
 * the island's existing capability gate controls who can write the decision namespace (this fold mints no authority).
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/working-memory-stage
 */
import { sha256HexSync } from "@lararium/mesh/crypto";
import { aftermathOwns } from "./memory-aftermath-scope.js";
import { type MemoryProfile } from "./memory-profile.js";

export const AFTERMATH = "lar:///ha.ka.ba/kahua/memory/aftermath/";
type Fields = Readonly<Record<string, unknown>>;
export interface AftermathRead {
  fields(title: string): Fields | undefined;
  titles(): readonly string[];
  /** The live structural gate; REVIEW grants eligibility only. */
  retain(titles: readonly string[]): readonly string[];
  gaps(): readonly string[];
}
export interface AftermathCandidate {
  title: string; action: "keep" | "distill" | "ash"; reason: string; sources: string[]; duplicateOf?: string; lift?: string; holding?: string;
}
export interface AftermathRow {
  title: string; action: string; version: string; digest: string; decision: "retain" | "review" | "burn";
  reasons: string[]; sources: Array<{ title: string; version: string }>; actor?: string; route?: string;
}
export interface AftermathPreview {
  lane: string; request: string; profile: string; profileDigest: string; rows: AftermathRow[];
  stops: Array<{ title: string; version: string; resolver: string; reason: string; source: string }>;
  offers: Array<{ title: string; reason: string; lift: string; holding: string; sources: Array<{ title: string; version: string }>; status: "pending-review" }>;
}
const volatile = new Set(["modified", "revision", "bag", "$origin-bag"]);
/** Whole semantic fields, including provenance; identical to the host ash hash's canonical field ordering. */
export const memoryVersion = (f: Fields): string => `sha256-${sha256HexSync(JSON.stringify(Object.keys(f).filter(k => !volatile.has(k)).sort().map(k => [k, f[k]])))}`;
const words = (s: string): string[] => s.split(/\s+/).filter(Boolean);
const text = (f: Fields | undefined, key: string): string => String(f?.[key] ?? "");
const slug = /^[a-z0-9][a-z0-9.-]{0,79}$/;
const recordVersion = (read: AftermathRead, title: string): string => { const f = read.fields(title); return f ? memoryVersion(f) : "absent"; };
function protectedRecord(title: string, f: Fields, profile: MemoryProfile, lane: string): boolean {
  // A profile may add protection, never silently strip the house's protected kinds.
  const protectedKinds = new Set(["ruling", "rulings", "story", "stories", "hand-back", "handback", "player", "referee", ...words(profile.values["protected-kinds"] ?? "")]);
  const markers = [...words(text(f, "tags")), text(f, "memory-class"), text(f, "memory-kind"), text(f, "memory-protection")];
  // Hand-backs can live inside a work record; foreign stream authorship cannot be delegated by a lane.
  const handback = title.startsWith("lar:///ha.ka.ba/kahua/memory/work/") && /^!{1,6}\s+hand[ -]?back\b/im.test(text(f, "text"));
  const foreignStream = title.startsWith("lar:///ha.ka.ba/kahua/memory/stream/") && !!text(f, "note") && !text(f, "stream").startsWith(`${lane}#`);
  return handback || foreignStream || markers.some(m => protectedKinds.has(m) || protectedKinds.has(m.split("/").pop()!)) ||
    [...protectedKinds].some(k => title.includes(`/${k}/`)) || /\/spirit\/[^/]+-handback-[a-f0-9]{12}$/.test(title) || text(f, "memory-protection") === "human";
}
function parseCandidates(raw: string): AftermathCandidate[] {
  const value: unknown = JSON.parse(raw);
  if (!Array.isArray(value) || value.length === 0) throw new Error("aftermath: text must carry a nonempty JSON candidate array");
  const seen = new Set<string>();
  for (const c of value) {
    if (!c || typeof c.title !== "string" || seen.has(c.title) || !["keep", "distill", "ash"].includes(c.action) || typeof c.reason !== "string" || !c.reason.trim() || !Array.isArray(c.sources) || c.sources.length === 0 || c.sources.some((s: unknown) => typeof s !== "string" || !s) || (c.duplicateOf !== undefined && typeof c.duplicateOf !== "string") || (c.lift !== undefined && (typeof c.lift !== "string" || !c.lift.trim())) || (c.holding !== undefined && (typeof c.holding !== "string" || !/^lar:\/\/\/ha\.ka\.ba\/kahua\/memory\/reference\/[a-z0-9][a-z0-9.-]*$/.test(c.holding)))) throw new Error("aftermath: each unique candidate needs title, action, reason and nonempty source titles");
    seen.add(c.title);
  }
  return value as AftermathCandidate[];
}
/** A pure read: nothing writes, asks a model, counts votes or disposes. Unknown or missing evidence retains. */
export function aftermathPreview(read: AftermathRead, profile: MemoryProfile, request: string): AftermathPreview {
  const req = read.fields(request);
  const lane = text(req, "lane");
  if (!slug.test(lane) || request !== `${AFTERMATH}${lane}`) throw new Error("aftermath: request must name aftermath/<lane> with its exact lane field");
  const candidates = parseCandidates(text(req, "text"));
  const titles = read.titles();
  const landing = text(req, "landing");
  const land = read.fields(landing);
  const event = read.fields(text(land, "landing"));
  const about = text(land, "about");
  const landed = landing === `lar:///ha.ka.ba/kahua/memory/aftermath-invitation/${lane}` &&
    text(land, "aftermath-lane") === lane && text(land, "aftermath-status") === "landed" &&
    new RegExp(`^spirit/${lane.replace(/\./g, "\\.")}@[a-f0-9]{40,64}$`).test(about) &&
    !!profile.values["landing-stream"] && text(event, "stream") === profile.values["landing-stream"] &&
    text(event, "about") === about && text(event, "text").startsWith(`landed spirit/${lane}:`);
  const gaps = read.gaps();
  const gates = read.retain(candidates.map(c => c.title));
  const rows: AftermathRow[] = [];
  const openStops = new Map<string, { title: string; version: string; resolver: string; reason: string; source: string }>();
  for (const c of candidates) {
    const f = read.fields(c.title);
    const version = recordVersion(read, c.title);
    const sources = [...new Set(c.sources)].sort().map(title => ({ title, version: recordVersion(read, title) }));
    const reasons: string[] = [];
    if (!f) reasons.push("candidate absent");
    if (!aftermathOwns(c.title, lane, f)) reasons.push("outside lane scope; touches grant no disposal scope");
    if (!landed || profile.values["fold-events"] !== "lane-landing") reasons.push("proved lane landing required");
    if (profile.faults.length || !profile.values["keeper"] || !profile.values["familiar"] || !profile.values["dissent-route"]) reasons.push("profile or appointments incomplete");
    if (gaps.length) reasons.push(...gaps);
    if (!gates.some(r => r.startsWith(`REVIEW ${c.title} · `)) || gates.some(r => r.startsWith(`RETAIN ${c.title} · `))) reasons.push("structural proof retains; approval cannot override it");
    if (sources.some(s => s.version === "absent")) reasons.push("source absent");
    // A pending lift keeps its whole source even in another request. Neither a summary nor a newer proposal clears that hold.
    for (const t of titles.filter(t => (t.startsWith(AFTERMATH) || text(read.fields(t), "memory-kind") === "holding") && text(read.fields(t), "status") === "pending-review")) {
      const pending = read.fields(t);
      let anchors: unknown = [];
      try {
        anchors = JSON.parse(text(pending, "sources") || "[]");
        if (!Array.isArray(anchors) || anchors.some(a => !a || typeof a.title !== "string" || typeof a.version !== "string")) reasons.push(`unreadable pending sources: ${t}`);
      } catch { reasons.push(`unreadable pending sources: ${t}`); }
      if (text(pending, "handback") === c.title || text(pending, "offer-of") === c.title ||
          (Array.isArray(anchors) && anchors.some(a => a?.title === c.title))) reasons.push(`source held by pending lift: ${t}`);
    }
    // Meme family deletions need a family-aware approval/transaction. This first family deliberately handles plain leaves only.
    if (text(f, "type") === "text/memetic-wikitext+tiddlywiki" || c.title.includes("#") || titles.some(t => t.startsWith(`${c.title}#`))) reasons.push("family needs a family-aware review; retain");
    const stops = titles.filter(t => t.startsWith(`${request}/stop/`)).filter(t => {
      const s = read.fields(t);
      return !text(s, "candidate") || text(s, "candidate") === c.title;
    });
    let disputed = false;
    for (const stop of stops) {
      disputed = true;
      const resolved = titles.some(t => t.startsWith(`${request}/release/`) && text(read.fields(t), "resolves") === stop && text(read.fields(t), "stop-version") === recordVersion(read, stop) && text(read.fields(t), "by") === profile.values["dissent-route"] && !!text(read.fields(t), "reason"));
      if (!resolved) {
        reasons.push(`stop ${stop}; resolver ${profile.values["dissent-route"] || "unappointed"}`);
        openStops.set(stop, { title: stop, version: recordVersion(read, stop), resolver: profile.values["dissent-route"] || "", reason: text(read.fields(stop), "reason") || "stop needs a reason", source: text(read.fields(stop), "source") });
      }
    }
    const human = !!f && (protectedRecord(c.title, f, profile, lane) || disputed);
    const digest = sha256HexSync(JSON.stringify({ request: recordVersion(read, request), profile: profile.digest, landing: recordVersion(read, landing), event: recordVersion(read, text(land, "landing")), candidate: version, sources, duplicate: c.duplicateOf ? recordVersion(read, c.duplicateOf) : "", stops: stops.map(t => [t, recordVersion(read, t)]).sort(), human }));
    let actor: string | undefined;
    // Complete exact-duplicate predicate: delegated family, unprotected log leaf, retained survivor OUTSIDE this burn set,
    // whole semantic fields equal except title, live source explicitly cited. A similarity score never participates.
    const survivor = c.duplicateOf && read.fields(c.duplicateOf);
    const content = (fields: Fields): string => memoryVersion(Object.fromEntries(Object.entries(fields).filter(([k]) => k !== "title")));
    const duplicate = !human && words(profile.values["deterministic-families"] ?? "").includes("duplicate-log") && text(f, "memory-kind") === "log" && !!f && !!survivor && c.sources.includes(c.duplicateOf!) && !candidates.some(other => other.title === c.duplicateOf) && !titles.some(t => t.startsWith(`${c.duplicateOf}#`)) && content(f) === content(survivor);
    if (c.duplicateOf && !duplicate) reasons.push("duplicate-log predicate failed; no yes can override it");
    if (duplicate) actor = `deterministic:duplicate-log:${profile.values["keeper"]}`;
    const appointed = profile.values[human ? "human-reviewer" : "familiar"];
    const yes = titles.filter(t => t.startsWith(`${request}/yes/`)).filter(t => {
      const a = read.fields(t);
      return text(a, "candidate") === c.title && text(a, "candidate-digest") === digest && text(a, "action") === c.action && !!appointed && text(a, "by") === appointed && !!text(a, "reason");
    });
    if (!actor && yes.length === 1) actor = appointed;
    if (yes.length > 1) reasons.push("multiple yes records; name one accountable decision, not a quorum");
    const decision = c.action !== "ash" || reasons.length ? "retain" : actor ? "burn" : "review";
    if (decision === "review") reasons.push(human ? `named human yes required: ${appointed || "unappointed"}` : `named familiar yes required: ${appointed || "unappointed"}`);
    rows.push({ title: c.title, action: c.action, version, digest, decision, reasons, sources, ...(actor ? { actor } : {}), ...(stops.length ? { route: profile.values["dissent-route"] } : {}) });
  }
  return { lane, request, profile: profile.title, profileDigest: profile.digest, rows, stops: [...openStops.values()], offers: candidates.filter(c => c.action === "distill" && landed && !profile.faults.length && recordVersion(read, c.title) !== "absent" && !rows.find(r => r.title === c.title)!.sources.some(s => s.version === "absent")).map(c => ({ title: c.title, reason: c.reason, lift: c.lift || c.reason, holding: c.holding || "lar:///ha.ka.ba/kahua/memory/reference/practices", sources: [...new Map([{ title: c.title, version: recordVersion(read, c.title) }, ...rows.find(r => r.title === c.title)!.sources].map(s => [s.title, s])).values()], status: "pending-review" })) };
}
