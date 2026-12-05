/**
 * spirit-shrine/stanzas-slot-write — The conflict stanza, the fold by content and the slot write's body.
 *
 * A module of the spirit door's pure core (`../spirit-shrine.ts` re-exports every name). Platform-blind and pure.
 */

import { slotDigest } from "./digests.js";

const STANZA_HEAD = "!! conflict · ";
const STANZA_END = "!! end conflict";
/** The versions a standing conflict stanza holds (each writer and its words), or null where the text holds none. */
export function stanzaVersions(text: string): Array<{ who: string; words: string }> | null {
  const t = text.trim();
  if (!t.startsWith(STANZA_HEAD)) return null;
  const inner = t.slice(t.indexOf("\n") + 1).replace(new RegExp(`${STANZA_END}\\s*$`), "");
  const out: Array<{ who: string; words: string }> = [];
  for (const part of inner.split(/^''(.+) wrote:''$/m).slice(1).reduce<string[][]>((acc, v, i) => (i % 2 === 0 ? [...acc, [v]] : (acc[acc.length - 1]!.push(v), acc)), [])) {
    out.push({ who: part[0]!, words: (part[1] ?? "").trim() });
  }
  return out;
}
/**
 * The marked stanza a whole-slot clash lands: every version, each named by its writer, for an instance or the operator to settle
 * with hum. A standing stanza flattens into the new one (its versions join), so stanzas never nest.
 */
export function conflictStanza(slot: string, versions: ReadonlyArray<{ who: string; words: string }>): string {
  const flat = versions.flatMap((v) => stanzaVersions(v.words) ?? [v]);
  const seen = new Set<string>();
  const kept = flat.filter((v) => (seen.has(v.words.trim()) ? false : (seen.add(v.words.trim()), true)));
  return [
    `${STANZA_HEAD}${slot}: two instances wrote this slot whole at once; settle it with hum (fold the lines that lose)`,
    ...kept.flatMap((v) => [`''${v.who} wrote:''`, v.words.trim()]),
    STANZA_END,
  ].join("\n\n");
}
/** A slot write: one line appended, or the slot's whole words named against the digest of the slot they read. */
export type SlotWrite = { add: string } | { words: string; base: string | null; who: string };
/**
 * The body a slot write lands over the slot as read: an add appends; a whole write lands its words where the slot still reads
 * the digest it named, else (a clash) both versions in a conflict stanza naming this writer and the slot's `last` writer.
 */
export function slotWriteBody(slot: string, readBody: string, write: SlotWrite, clash: boolean, last: string): string {
  const body = "add" in write ? `${readBody}\n${write.add}`
    : !clash ? write.words
    : conflictStanza(slot, [{ who: write.who, words: write.words }, { who: last, words: readBody }]);
  return body.replace(/^\n+/, "").replace(/\s+$/, "");
}
/** The line a fold takes, found by content: the slot's body without it, or null where the body holds no such line. */
export function foldOut(body: string, line: string): string | null {
  const lines = body.split("\n");
  const at = lines.indexOf(line);
  if (at < 0) return null;
  return lines.filter((_, i) => i !== at).join("\n").replace(/^\n+/, "").replace(/\s+$/, "");
}
/** The listed line a fold names: the numbered line where it still reads the digest expected, else the first line reading it; -1 where none does. */
export function pickLine(lines: readonly string[], lineWord: string, expect: string): number {
  const n = /^[1-9][0-9]*$/.test(lineWord) ? Number(lineWord) : NaN;
  return Number.isInteger(n) && lines[n - 1] !== undefined && slotDigest(lines[n - 1]!) === expect ? n - 1 : lines.findIndex((l) => slotDigest(l) === expect);
}
/** A slot line a bare hum holds back, with the reason it names. */
export interface HeldLine { readonly line: string; readonly why: "gem" | "undated" | "current" }
/**
 * THE SETTLED LINES OF AN OVER-BUDGET SLOT. A line settles where it names a date (`YYYY-MM-DD`, read in its first 160 chars)
 * before `day`; it folds oldest-first. A line that names the operator in any form (operator, Telarus, the human, approved, asked, wants), a ruling, or any quote mark stands a gem: the fold
 * holds it for a lift and never burns it; the test errs toward holding. An undated line or one dated today or later holds too: a fold that cannot tell
 * gem from trace holds. Headings and blank lines never fold.
 */
export function settledSlotLines(body: string, day: string): { readonly fold: string[]; readonly held: HeldLine[] } {
  const dates = new Map<string, string>();
  const fold: string[] = [];
  const held: HeldLine[] = [];
  for (const line of body.split("\n")) {
    if (line.trim() === "" || /^\s*!/.test(line)) continue;
    if (/\brul(?:ing|ed|ings)\b|\boperator|\btelarus\b|\bthe human\b|\bapprov(?:ed|al|es|e)\b|\basked\b|\basks\b|\bwants?\b|["“”]/i.test(line)) { held.push({ line, why: "gem" }); continue; }
    const dated = /\b(20\d\d-\d\d-\d\d)\b/.exec(line.slice(0, 160))?.[1];
    if (dated === undefined) held.push({ line, why: "undated" });
    else if (dated < day) { fold.push(line); dates.set(line, dated); }
    else held.push({ line, why: "current" });
  }
  return { fold: fold.sort((a, b) => (dates.get(a)! < dates.get(b)! ? -1 : dates.get(a)! > dates.get(b)! ? 1 : 0)), held };
}
