/**
 * spirit-shrine/om-card — OM: the card text a wake reads, the carry read as testimony, the attention titles.
 *
 * A module of the spirit door's pure core (`../spirit-shrine.ts` re-exports every name). Platform-blind and pure.
 */

import { ATTENTION_TITLES, COMPACTION_DISPLAY, COMPACTION_WORD, DEEP_CARRY, MEMORY_PREFIX, OM_CAP_CHARS, carryInstanceOf } from "./words.js";
import { digestOf, isCarry, residueOf, shq } from "./digests.js";
import { carryParent } from "./carry-residue.js";
import type { SpiritRecord } from "./record.js";

export interface SpiritCarry { readonly title: string; readonly fields: Readonly<Record<string, string>>; readonly text: string }
export interface SpiritTiddler { readonly title: string; readonly fields: Readonly<Record<string, string>> }
/** The lineage a carry's listing reads in one filter call, no read per carry. */
export const LINEAGE_FIELDS = ["title", "landed", "parent", "depth", "instance", "record-base", "bearing"] as const;
/** Tiddlers a filter answers with fields: each title beside the fields it asked. */
export function tiddlersOf(out: Record<string, unknown>): SpiritTiddler[] {
  const tiddlers = Array.isArray(out["entries"]) ? (out["entries"] as Array<{ title?: string; fields?: Record<string, string> }>) : [];
  return tiddlers.map((r) => ({ title: String(r.title ?? r.fields?.["title"] ?? ""), fields: r.fields ?? {} }));
}
/** The titles a filter answers. */
export const titlesOf = (out: Record<string, unknown>): string[] => (Array.isArray(out["titles"]) ? (out["titles"] as string[]) : []);
/** The filter listing every carry under a spirit's keys, newest first. */
export const carryFilter = (keys: readonly string[]): string => keys.map((key) => `[prefix[${MEMORY_PREFIX}${COMPACTION_WORD}/${key}-]]`).join(" ") + " +[!sort[landed]]";
/** The carries a listing holds under a spirit's keys, and the one a mind takes up there (`carryParent`, the one pick). */
export function carryTiddlers(keys: readonly string[], listed: Record<string, unknown>, instance: string | null = null, bearing: string | null = null): { top: SpiritTiddler | undefined; tiddlers: SpiritTiddler[] } {
  const keep = new Set(residueOf(keys, tiddlersOf(listed).map((r) => r.title)).filter(isCarry));
  const carries = tiddlersOf(listed).filter((r) => keep.has(r.title));
  return { top: carryParent(carries, instance ?? "", bearing) ?? undefined, tiddlers: carries };
}
/** The carry read as testimony: what it names, and each joint where it breaks against the card. */
export function testimonyLines(rec: Pick<SpiritRecord, "base">, carry: SpiritCarry | null, siblings: number, elsewhere: SpiritTiddler | null = null): string[] {
  // Another stream's carry never stands in for this one's: it rides named, with where it came from, for a mind that wants it.
  if (carry === null && elsewhere !== null) return [`Latest ${COMPACTION_DISPLAY}: none stands on this bearing. The pet's newest came from ${elsewhere.fields["bearing"] || "a stream it never named"}: lares get title=${elsewhere.title}`];
  if (carry === null) return [`Latest ${COMPACTION_DISPLAY}: none stands yet; this wake reads the card alone.`];
  const out = [`Latest ${COMPACTION_DISPLAY} (testimony, never mandate): ${carry.title} (hash ${carry.title.slice(-12)}, depth ${carry.fields["depth"] ?? "?"}, instance ${carryInstanceOf(carry.fields) || "?"}); read it: lares get title=${shq(carry.title)}`];
  const read = carry.fields["record-base"];
  if (read && digestOf(read) !== digestOf(rec.base)) out.push(`⚠ the record moved since this ${COMPACTION_DISPLAY} read it (${digestOf(read).slice(7, 19)} -> ${digestOf(rec.base).slice(7, 19)}): the card outranks the carry.`);
  const depth = Number(carry.fields["depth"] ?? 0);
  if (depth > DEEP_CARRY) out.push(`⚠ this ${COMPACTION_DISPLAY} stands ${depth} deep: a chain past ${DEEP_CARRY} remembers only itself, so it outranks nothing; re-true its handles against gh.`);
  if (siblings > 1) out.push(`⚠ ${siblings} carries name the parent ${carry.fields["parent"]}: a fork; two instances carried from one wake.`);
  return out;
}
/** Fit the wake's sections under the cap: the fixed lines whole, then #/kulana, then the intent's grounds, each cut where it runs over. */
export function omText(rec: Pick<SpiritRecord, "pet" | "uri" | "has">, parts: { open: string | null; testimony?: readonly string[]; attention?: string | null; lead?: string | null; home?: string | null }, cap = OM_CAP_CHARS): string {
  const head = `Lares spirit om · ${rec.pet} (${rec.uri}): the card a waking instance reads first, before any summary.`;
  const homeArg = parts.home ? ` home=${parts.home}` : "";
  const doors = `Read a slot whole: lares get title=${rec.uri} slot='#/<name>' aperture=arc · true one: lares spirit ah ${rec.pet}${homeArg} slot='#/<name>' file=<path> (or add=<line>) · fold: lares spirit hum ${rec.pet}${homeArg}`;
  const fixed = [parts.lead ?? null, head, rec.has, ...(parts.testimony ?? [])].flatMap((l) => (l === null ? [] : [l])).join("\n");
  let room = cap - fixed.length - doors.length - 4;
  const fit = (text: string | null | undefined, what: string): string | null => {
    if (!text) return null;
    if (room <= 0) return null;
    const cut = `\n… ${what} cut at the ${cap}-char wake cap`;
    const kept = text.length <= room ? text : `${text.slice(0, Math.max(0, room - cut.length))}${cut}`;
    room -= kept.length + 1;
    return kept;
  };
  const open = fit(parts.open, "#/kulana");
  const attention = fit(parts.attention, "the attention unfold");
  return [fixed, "", open, attention, doors].flatMap((l) => (l === null ? [] : [l])).join("\n").slice(0, cap);
}
/** The titles a record's #/intent body names (the grounds to read first), at most `ATTENTION_TITLES`, each once. */
export const attentionTitles = (body: string): string[] =>
  [...new Set([...body.matchAll(/lar:\/\/\/[^\s`'")\]<>·,]+/g)].map((m) => m[0].replace(/[.;:]+$/, "")))].slice(0, ATTENTION_TITLES);
/** The attention unfold: each title beside the description a filter read answered. */
export function attentionLines(titles: readonly string[], listed: Record<string, unknown>): string {
  const tiddlers = Array.isArray(listed["entries"]) ? (listed["entries"] as Array<{ title?: string; fields?: Record<string, string> }>) : [];
  const described = new Map(tiddlers.map((r) => [String(r.title ?? r.fields?.["title"] ?? ""), String(r.fields?.["description"] ?? "")]));
  return [`The titles #/intent names:`, ...titles.map((t) => `${t}${described.get(t) ? ` — ${described.get(t)!.slice(0, 160)}` : described.has(t) ? "" : " (unread here)"}`)].join("\n");
}
