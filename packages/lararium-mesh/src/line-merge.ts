/**
 * line-merge — three texts meet by line, pure, so every vessel merges alike (a browser as a node).
 *
 * Lines neither side touched anchor the walk. Between two anchors: one side moved -> that side's lines; both moved to one text ->
 * that text; both moved apart -> an overlap, and the merge answers null rather than write either over the other. Two edits with no
 * untouched line between them read as one place, as git's own merge reads them.
 */

/** Pairs [i, j] of equal lines both texts keep in order (Myers' greedy walk), or null past `EDITS` changes: too far apart to pair. */
const EDITS = 4000;
function kept(a: readonly string[], b: readonly string[]): Array<[number, number]> | null {
  let head = 0, tail = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head++;
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
  const n = a.length - head - tail, m = b.length - head - tail;
  const pairs: Array<[number, number]> = [];
  for (let i = 0; i < head; i++) pairs.push([i, i]);
  const reach = new Map<number, number>([[1, 0]]), trail: Array<Map<number, number>> = [];
  walk: for (let d = 0; ; d++) {
    if (d > EDITS) return null;
    trail.push(new Map(reach));
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && reach.get(k - 1)! < reach.get(k + 1)!) ? reach.get(k + 1)! : reach.get(k - 1)! + 1;
      while (x < n && x - k < m && a[head + x] === b[head + x - k]) x++;
      reach.set(k, x);
      if (x >= n && x - k >= m) break walk;
    }
  }
  const middle: Array<[number, number]> = [];
  for (let d = trail.length - 1, x = n, y = m; d >= 0; d--) {
    const at = trail[d]!, k = x - y;
    const from = k === -d || (k !== d && at.get(k - 1)! < at.get(k + 1)!) ? k + 1 : k - 1;
    const px = d === 0 ? 0 : at.get(from)!, py = d === 0 ? 0 : px - from;
    while (x > px && y > py && a[head + x - 1] === b[head + y - 1]) { x--; y--; middle.push([head + x, head + y]); }
    x = px; y = py;
  }
  pairs.push(...middle.reverse());
  for (let i = tail; i > 0; i--) pairs.push([a.length - i, b.length - i]);
  return pairs;
}

/** The two edits of `base` as one text, or null where both changed the same lines to different words. */
export function mergeLines(base: string, ours: string, theirs: string): string | null {
  if (ours === theirs || theirs === base) return ours;
  if (ours === base) return theirs;
  const b = base.split("\n"), o = ours.split("\n"), t = theirs.split("\n");
  const inOurs = kept(b, o), inTheirs = kept(b, t);
  if (inOurs === null || inTheirs === null) return null;
  const theirsAt = new Map(inTheirs);
  const anchors = inOurs.flatMap(([i, j]) => { const k = theirsAt.get(i); return k === undefined ? [] : [[i, j, k] as const]; });
  const out: string[] = [];
  let [bi, oi, ti] = [0, 0, 0];
  for (const [i, j, k] of [...anchors, [b.length, o.length, t.length] as const]) {
    const was = b.slice(bi, i).join("\n"), mine = o.slice(oi, j), other = t.slice(ti, k);
    const same = (x: readonly string[], y: string, count: number): boolean => x.length === count && x.join("\n") === y;
    if (same(other, was, i - bi) || same(mine, other.join("\n"), other.length)) out.push(...mine);
    else if (same(mine, was, i - bi)) out.push(...other);
    else return null;
    if (i < b.length) out.push(b[i]!);
    [bi, oi, ti] = [i + 1, j + 1, k + 1];
  }
  return out.join("\n");
}
