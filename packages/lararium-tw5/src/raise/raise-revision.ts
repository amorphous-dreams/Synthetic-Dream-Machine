/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/raise-revision
type: application/javascript
module-type: library
\*/
/** raise-revision: how two readings of one commit compare, and how a line names one. A leaf: it imports nothing. */

/** Two revisions name one commit: the shorter a prefix (seven hex at least) of the longer. Pure. */
export function sameRevision(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = (a ?? "").trim().toLowerCase(), y = (b ?? "").trim().toLowerCase();
  if (!/^[0-9a-f]{7,40}$/.test(x) || !/^[0-9a-f]{7,40}$/.test(y)) return false;
  return x.length <= y.length ? y.startsWith(x) : x.startsWith(y);
}

export const shortRev = (rev: string | null | undefined): string => String(rev ?? "").slice(0, 10);
