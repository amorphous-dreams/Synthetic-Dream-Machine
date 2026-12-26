/**
 * line-text — a field of several lines rests as its LINES, `text` and any other string field alike, so a save keeps the edit and never a second copy of the whole.
 *
 * A LEAF IS ONE LINE, a string with its own newline. EVERY EDIT ASSIGNS A LEAF AND NOTHING ELSE: a changed line takes its new
 * words, a removed line takes "", and added lines join the leaf they follow. So the engine itself keeps two hands' versions of one
 * line as a conflict: no letters braid, a commit two devices both read lands once, and edits of different lines both stand.
 *
 * NO LIST GETS REPLACED ONCE IT RESTS. A replaced list would take another hand's edit of one of its lines away unseen. A leaf that
 * grows past its measure becomes a list of its own lines, in one assignment another hand's edit still meets. A deeper leaf may grow
 * longer, so a text that only ever grows at its end stays shallow.
 *
 * A SAVE SETTLES EVERY CLASH ITS WRITER SAW, as a save of a whole field does: each contested place takes the words the writer sent.
 *
 * A FIELD OF ONE LINE RESTS AS A STRING, and becomes a list with its second line. The lines rest inside a list of one, `[[line, …]]`,
 * so no list a field holds for its own sake reads as lines.
 *
 * DAM: no clock, no state, no engine; the change proxy and `conflicts` come from the caller.
 * Meme: lar:///ha.ka.ba/lararium/mesh/line-text
 */

/** How long a leaf at the top may grow before it becomes a list; a leaf one list deeper may grow this much longer. */
const LEAF_CHARS = 512;
/** Past this many line pairs a changed stretch compares as one block, so no save waits on the comparison. */
const PAIRS = 4_000_000;

type Lines = ArrayLike<unknown>;
/** The engine's ops at one place in a list (`getConflicts`). */
export type LineConflicts = (list: Lines, at: number) => Record<string, unknown> | undefined;
interface Leaf { readonly list: Lines; readonly at: number; readonly depth: number; readonly text: string; readonly contested?: true }

export const linesOf = (text: string): string[] => text.match(/[^\n]*\n|[^\n]+$/g) ?? [];
const isList = (value: unknown): value is Lines => Array.isArray(value);
const words = (leaf: unknown): string => typeof leaf === "string" ? leaf : String((leaf as { val?: unknown } | null)?.val ?? "");

function* leaves(list: Lines, conflicts?: LineConflicts, depth = 0): Generator<Leaf> {
  for (let at = 0, end = list.length; at < end; at++) {
    const item = list[at];
    if (conflicts && Object.keys(conflicts(list, at) ?? {}).length > 1) yield { list, at, depth, text: isList(item) ? textOfLines(item) : words(item), contested: true };
    else if (isList(item)) yield* leaves(item, conflicts, depth + 1); else yield { list, at, depth, text: words(item) };
  }
}

/** Read by index: inside a change the list stands as a document proxy, whose own iterator never ends. */
const allLines = (list: Lines): boolean => {
  for (let at = 0, end = list.length; at < end; at++) { const item = list[at]; if (typeof item !== "string" && typeof (item as { val?: unknown } | null)?.val !== "string" && !(isList(item) && allLines(item))) return false; }
  return true;
};
/** Does a resting value hold a field's lines? */
export const holdsLines = (value: unknown): value is Lines => isList(value) && value.length === 1 && isList(value[0]) && value[0].length > 0 && allLines(value[0]);
/** A string as it first rests: whole while it holds one line, its lines past that. */
export const restingText = (text: string): string | string[][] => { const lines = linesOf(text); return lines.length > 1 ? [lines] : text; };

/** The text a list of lines holds. */
export function textOfLines(list: Lines): string { let out = ""; for (const leaf of leaves(list)) out += leaf.text; return out; }

/** Where `next` parts from `cur`: each stretch of old lines beside the lines that take its place. */
function stretches(cur: readonly string[], next: readonly string[]): Array<{ from: number; to: number; lines: string[] }> {
  let head = 0, a = cur.length, b = next.length;
  while (head < a && head < b && cur[head] === next[head]) head++;
  while (a > head && b > head && cur[a - 1] === next[b - 1]) { a--; b--; }
  const n = a - head, m = b - head;
  if (n === 0 && m === 0) return [];
  if (n === 0 || m === 0 || n * m > PAIRS) return [{ from: head, to: a, lines: next.slice(head, b) }];
  const width = m + 1, run = new Uint32Array((n + 1) * width);
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
    run[i * width + j] = cur[head + i] === next[head + j] ? run[(i + 1) * width + j + 1]! + 1 : Math.max(run[(i + 1) * width + j]!, run[i * width + j + 1]!);
  }
  const out: Array<{ from: number; to: number; lines: string[] }> = [];
  for (let i = 0, j = 0; i < n || j < m;) {
    if (i < n && j < m && cur[head + i] === next[head + j]) { i++; j++; continue; }
    const from = i, start = j;
    while ((i < n || j < m) && !(i < n && j < m && cur[head + i] === next[head + j])) {
      if (j === m || (i < n && run[(i + 1) * width + j]! >= run[i * width + j + 1]!)) i++; else j++;
    }
    out.push({ from: head + from, to: head + i, lines: next.slice(head + start, head + j) });
  }
  return out;
}

/** Edit the resting `list` until it reads `next`. `wrap` stores a leaf, or a list of them. */
export function editLines(list: Lines, next: string, wrap: (value: string | string[]) => unknown, conflicts?: LineConflicts): void {
  const held = [...leaves(list[0] as Lines, conflicts)], cur: string[] = [], owner: number[] = [];
  held.forEach((leaf, index) => { for (const line of linesOf(leaf.text)) { cur.push(line); owner.push(index); } });
  const wanted = linesOf(next);
  const settle = (texts: ReadonlyMap<number, string>): void => held.forEach((leaf, index) => {
    const text = texts.get(index) ?? leaf.text;
    if (leaf.contested || text !== leaf.text) lay(leaf, text, wrap);
  });
  if (cur.length === 0) { settle(new Map(held.length > 0 ? [[0, next]] : [])); return; }
  const placed: string[] = [...cur], moved = new Set<number>();
  for (const { from, to, lines } of stretches(cur, wanted)) {
    if (from === to) {
      // Added lines join the line before them; at the top, the line they push down.
      const beside = from > 0 ? from - 1 : 0;
      placed[beside] = from > 0 ? placed[beside]! + lines.join("") : lines.join("") + placed[beside]!;
      moved.add(owner[beside]!);
      continue;
    }
    for (let at = from; at < to; at++) {
      const last = at === to - 1;
      placed[at] = last ? lines.slice(at - from).join("") : lines[at - from] ?? "";
      moved.add(owner[at]!);
    }
  }
  const texts = new Map<number, string>();
  placed.forEach((line, at) => { const of = owner[at]!; if (moved.has(of)) texts.set(of, (texts.get(of) ?? "") + line); });
  settle(texts);
}
function lay({ list, at, depth }: Leaf, text: string, wrap: (value: string | string[]) => unknown): void {
  const lines = text.length > LEAF_CHARS * (depth + 1) ? linesOf(text) : [];
  (list as unknown[])[at] = wrap(lines.length > 1 ? lines : text);
}

/** One side of a clash: the ops it wrote, and the whole text as it reads with that side's lines standing. */
export interface LineSide { readonly actor: string; readonly ops: readonly string[]; readonly text: string }

/**
 * The sides standing on a resting text, one for each writer whose version of a line differs from another's; none where all agree.
 */
export function lineSides(list: Lines, conflicts: LineConflicts): LineSide[] {
  const spelled = (value: unknown): string => isList(value) ? textOfLines(value) : words(value);
  const parts: Array<string | { readonly live: string; readonly by: Map<string, string> }> = [], sides = new Map<string, string[]>();
  const walk = (inside: Lines): void => {
    for (let at = 0, end = inside.length; at < end; at++) {
      const ops = Object.entries(conflicts(inside, at) ?? {}), live = spelled(inside[at]);
      if (ops.length < 2 || ops.every(([, value]) => spelled(value) === live)) { if (isList(inside[at])) walk(inside[at] as Lines); else parts.push(live); continue; }
      const by = new Map<string, string>();
      for (const [op, value] of ops) {
        const actor = op.slice(op.indexOf("@") + 1);
        by.set(actor, spelled(value));
        sides.set(actor, [...sides.get(actor) ?? [], op]);
      }
      parts.push({ live, by });
    }
  };
  walk(list[0] as Lines);
  return [...sides].map(([actor, ops]) => ({ actor, ops, text: parts.map((part) => typeof part === "string" ? part : part.by.get(actor) ?? part.live).join("") }));
}
