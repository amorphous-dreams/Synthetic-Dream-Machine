/**
 * merge-grain — the grain at which a field's concurrent writes merge (pono: lar:///ha.ka.ba/lares/api/pono/merge-grain).
 *
 * Every field merges whole by default: one register, last writer wins at the field, and two writers that set it to
 * different values leave a conflict `parallel-drafts.ts` surfaces. A field merges FINER only where the pono's five gates
 * hold (members carry acts · the engine already holds the CRDT · every island resolves alike · the loss names an act ·
 * declared here), and this table alone declares it. MEMBERS grain: the field rests as an Automerge list, a write edits it
 * in place (the longest common run stays, the rest deletes and inserts), so two vessels that each add a member both land;
 * the read door collapses a member two writers both inserted to its first place.
 *
 * Imports no CRDT engine: the read door (`stored-value.ts`) reads `uniqueMembers`, and the wiki's packed modules run where
 * no engine loads. `spliceMembers` works on whatever list the change proxy hands it.
 */
import { FACE_STORY_TITLE } from "./face-story.js";

export type MergeGrain = "field" | "members";

/** THE TABLE: the one place a field's grain gets declared, by title class and field name; never read off a value. */
export function mergeGrainOf(title: string, field: string): MergeGrain {
  return title === FACE_STORY_TITLE && field === "list" ? "members" : "field";
}

/** A list as an Automerge change proxy offers it (and a plain array, for a test). */
export interface MemberList {
  readonly length: number;
  readonly [index: number]: unknown;
  insertAt(index: number, ...values: unknown[]): unknown;
  deleteAt(index: number, count?: number): unknown;
}

/**
 * Edit `list` in place until it reads `next`: the longest common subsequence stays put, every other stored member deletes
 * and every new one inserts at its place. `read` unwraps a stored member, `wrap` stores a new one. Concurrent edits from
 * another vessel merge member by member: its inserts and this one's both stand.
 */
export function spliceMembers(list: MemberList, next: readonly string[], read: (stored: unknown) => unknown, wrap: (member: string) => unknown): void {
  const cur: string[] = [];
  for (let i = 0; i < list.length; i++) cur.push(String(read(list[i])));
  const n = cur.length, m = next.length;
  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
    lcs[i]![j] = cur[i] === next[j] ? lcs[i + 1]![j + 1]! + 1 : Math.max(lcs[i + 1]![j]!, lcs[i]![j + 1]!);
  }
  let i = 0, j = 0, at = 0;
  while (i < n || j < m) {
    if (i < n && j < m && cur[i] === next[j]) { i++; j++; at++; }
    else if (j < m && (i === n || lcs[i]![j + 1]! >= lcs[i + 1]![j]!)) { list.insertAt(at, wrap(next[j]!)); j++; at++; }
    else { list.deleteAt(at, 1); i++; }
  }
}

/** The read door's collapse: a member two writers both inserted stands once, at its first place, on every island alike. */
export function uniqueMembers(members: readonly unknown[]): unknown[] {
  const seen = new Set<unknown>();
  return members.filter((m) => (seen.has(m) ? false : (seen.add(m), true)));
}
