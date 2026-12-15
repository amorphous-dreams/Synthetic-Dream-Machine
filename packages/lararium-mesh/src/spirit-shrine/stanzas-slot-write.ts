/**
 * spirit-shrine/stanzas-slot-write — The conflict stanza and the slot write's body.
 *
 * A module of the spirit door's pure core (`../spirit-shrine.ts` re-exports every name). Platform-blind and pure.
 */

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
 * with a whole write. A standing stanza flattens into the new one (its versions join), so stanzas never nest.
 */
export function conflictStanza(slot: string, versions: ReadonlyArray<{ who: string; words: string }>): string {
  const flat = versions.flatMap((v) => stanzaVersions(v.words) ?? [v]);
  const seen = new Set<string>();
  const kept = flat.filter((v) => (seen.has(v.words.trim()) ? false : (seen.add(v.words.trim()), true)));
  return [
    `${STANZA_HEAD}${slot}: two instances wrote this slot whole at once; settle it by writing the slot whole under its digest`,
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
