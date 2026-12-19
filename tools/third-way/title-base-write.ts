// title-base-write — a scratch sketch of the third write road (no house edit). The house's base check reads per TITLE:
// did the records this write touches move since the hand's base? `changeAt(base)` answers a wider question: it forks the
// WHOLE history at the base, under an isolated actor whose start op sits at the global max op + 1, so a document chunk
// later infers that change's op count as every op written since the base (automerge 3.5.0, change_graph.rs:1013) and the
// wasm load reserves it (collector.rs:150-154, 286). This road reads the titles first, then:
//   * no touched title moved      -> a plain `change` at the current heads: no new actor, no op gap, the same record;
//   * some touched title moved    -> refuse as `conflict`, naming the moved titles (the caller re-reads and retries,
//                                    or keeps today's changeAt road for that write alone).
// Runs under node >= 23 (type stripping): node title-base-write.ts demo <K> <M> <titles> <outDir>
import type * as AM from "@automerge/automerge";

export type Rec = Record<string, unknown>;
export type BasedWrite = { ok: true; heads: string[]; plain: boolean } | { ok: false; conflict: string[] };

/** One record's content at a version, as one comparable string (the house compares content, `contentEquals`). */
function recordKey(tiddlers: Rec | undefined, title: string): string {
  const r = tiddlers?.[title];
  return r === undefined ? "\u0000absent" : JSON.stringify(r);
}

/** The titles among `titles` whose record at `base` differs from the record at the current heads. */
export function movedTitles<T extends { tiddlers: Rec }>(A: typeof AM, doc: AM.Doc<T>, base: AM.Heads, titles: readonly string[]): string[] {
  const then = A.view(doc, base) as unknown as T;
  return titles.filter((t) => recordKey(then.tiddlers, t) !== recordKey(doc.tiddlers, t));
}

/** Write `fn` (touching exactly `titles`) against the hand's `base`, by title rather than by whole-doc fork. */
export function writeAtTitleBase<T extends { tiddlers: Rec }>(
  A: typeof AM, doc: AM.Doc<T>, base: AM.Heads, titles: readonly string[], fn: AM.ChangeFn<T>,
): { doc: AM.Doc<T>; result: BasedWrite } {
  const heads = A.getHeads(doc);
  const atHeads = base.length === heads.length && base.every((h) => heads.includes(h));
  if (!atHeads) {
    const moved = movedTitles(A, doc, base, titles);
    if (moved.length > 0) return { doc, result: { ok: false, conflict: moved } };
  }
  const next = A.change(doc, fn);
  return { doc: next, result: { ok: true, heads: A.getHeads(next), plain: !atHeads } };
}

// ---- demo: the house's write shape, both roads, one engine --------------------------------------------------------------
if (process.argv[2] === "demo") {
  const { mkdirSync, writeFileSync } = await import("node:fs");
  const { join } = await import("node:path");
  const { execFileSync } = await import("node:child_process");
  const ENTRY = process.env.AUTOMERGE_ENTRY ?? "/tmp/claude-1000/s/473914110650/scratchpad/pub/node_modules/@automerge/automerge/dist/mjs/entrypoints/fullfat_node.js";
  const A = (await import(ENTRY)) as typeof AM;
  const [K, M, TITLES] = process.argv.slice(3, 6).map(Number);
  const out = process.argv[6]!;
  mkdirSync(out, { recursive: true });
  type D = { tiddlers: Rec };
  // A seeded walk: each write picks a title and builds on that title's own last written heads (the house's `writtenAt`),
  // so between two writes of one title the other titles move and the base goes stale, as the daemon doc's history shows.
  const pick = (() => { let s = 0x9e3779b9; return () => ((s = (s * 1103515245 + 12345) >>> 0) % TITLES); })();
  const seedDoc = (): AM.Doc<D> => {
    let d = A.change(A.init<D>(), (x) => { x.tiddlers = {}; });
    for (let i = 0; i < K; i += 1000) d = A.change(d, (x) => { for (let j = i; j < Math.min(K, i + 1000); j++) x.tiddlers["seed" + j] = { tiddler: { text: "s" + j } } as never; });
    return d;
  };
  const write = (t: string, i: number) => (x: D) => {
    if (!x.tiddlers[t]) x.tiddlers[t] = { tiddler: { title: t, text: "" } } as never;
    (x.tiddlers[t] as { tiddler: Rec }).tiddler.text = "v" + i;
  };
  // Each road returns the doc and where the hand's own write stands (`writtenAt`): the next write of that title builds on it.
  type Road = (d: AM.Doc<D>, base: AM.Heads, t: string, i: number) => { doc: AM.Doc<D>; at: AM.Heads };
  const roads: Record<string, Road> = {
    "change-at": (d, base, t, i) => { const m = A.changeAt(d, base, write(t, i) as never); return { doc: m.newDoc, at: (m.newHeads ?? A.getHeads(m.newDoc)) as AM.Heads }; },
    "third-way": (d, base, t, i) => { const r = writeAtTitleBase(A, d, base, [t], write(t, i) as never); if (!r.result.ok) throw new Error("conflict " + r.result.conflict); return { doc: r.doc, at: r.result.heads as AM.Heads }; },
  };
  const picks: number[] = []; for (let i = 0; i < M; i++) picks.push(pick());
  for (const [name, road] of Object.entries(roads)) {
    let d = seedDoc(); const writtenAt = new Map<string, AM.Heads>();
    for (let i = 0; i < M; i++) {
      const t = "t" + picks[i];
      const base = writtenAt.get(t) ?? A.getHeads(d);
      const r = road(d, base, t, i); d = r.doc;
      writtenAt.set(t, r.at);
    }
    const ch = A.getAllChanges(d); const maxOp = new Map<string, number>(); let inferred = 0, real = 0; const actors = new Set<string>();
    for (const c of ch) { const x = A.decodeChange(c); const mo = x.startOp + x.ops.length - 1; maxOp.set(x.hash!, mo); actors.add(x.actor);
      inferred += mo - x.deps.reduce((m, h) => Math.max(m, maxOp.get(h)!), 0); real += x.ops.length; }
    writeFileSync(join(out, `${name}.doc`), A.save(d));
    const load = execFileSync(process.execPath, [new URL("../idle-rust/gap-synth.mjs", import.meta.url).pathname, "load", join(out, `${name}.doc`)], { env: { ...process.env, AUTOMERGE_ENTRY: ENTRY } }).toString().trim();
    console.log(JSON.stringify({ road: name, changes: ch.length, actors: actors.size, realSlots: real, inferredSlots: inferred, view: JSON.stringify(A.toJS(d)).length, load: JSON.parse(load) }));
  }
  // a real per-title conflict: two hands at one base, the same title
  let d = seedDoc(); const base = A.getHeads(d);
  d = writeAtTitleBase(A, d, base, ["t0"], write("t0", 0) as never).doc;
  const second = writeAtTitleBase(A, d, base, ["t0"], write("t0", 1) as never).result;
  const other = writeAtTitleBase(A, d, base, ["t1"], write("t1", 1) as never).result;
  console.log(JSON.stringify({ sameTitleSameBase: second, otherTitleSameBase: other }));
}
