#!/usr/bin/env node
// third-way replay — for every isolated-actor change in a stored doc's history (seq 1, fresh actor, deps != the heads at
// its point in causal order), reads whether the titles it writes moved between its deps and those heads; then rewrites the
// history as the per-title-checked write road would have landed it (a plain change at the then-heads under the writer's
// own actor, no fresh actor) and saves it as a document chunk for a fresh-process peak read.
//   node tools/third-way/history-replay.mjs <docDir> <outDir>   (AUTOMERGE_ENTRY picks the engine, e.g. the published 3.5.0; default the vendored pin)
// The order reads getAllChanges' causal order; a cross-check widens "moved" to every non-ancestor whose max op sits below
// the change's start op. Read 2026-12-18 on the daemon working doc (aC6pi6TJ1ZNx): 1,392/1,392 seq-1 isolated changes touched
// no moved title (1,391 under the cross-check); 4 of 3,433 stale-based changes did. Rewritten (third-way): 67 actors, 1 head,
// 1,183,428 inferred slots; its document chunk peaks at 168.9 MiB on published 3.5.0 against 3,038.6 for the original.
// Then: node tools/idle-rust/gap-synth.mjs load <outDir>/third-way.doc   and   node tools/third-way/view-diff.mjs a.doc b.doc
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
const ENTRY = process.env.AUTOMERGE_ENTRY ?? (await import("../idle-replay/engine-entry.mjs")).ENTRY;
const A = await import(ENTRY);
const [dir, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const bufs = [];
for (const k of ["snapshot", "incremental"]) for (const f of readdirSync(join(dir, k)).sort()) bufs.push(readFileSync(join(dir, k, f)));
const orig = A.loadIncremental(A.init(), new Uint8Array(Buffer.concat(bufs)));
const raw = A.getAllChanges(orig);
const ch = raw.map((c) => A.decodeChange(c));
const N = ch.length, idx = new Map(ch.map((d, i) => [d.hash, i]));
for (const [i, d] of ch.entries()) for (const h of d.deps) if (!(idx.get(h) < i)) throw new Error(`order not causal at ${i}`);

// 1. which record (title) each op writes; nested objects inherit their title. Root keys read as "#root/<key>".
const objTitle = new Map(); let tiddlersObj = null;
const touched = ch.map((d) => {
  const t = new Set();
  d.ops.forEach((o, k) => {
    const id = `${d.startOp + k}@${d.actor}`;
    let title;
    if (o.obj === "_root") { title = "#root/" + o.key; if (o.key === "tiddlers" && o.action.startsWith("make")) tiddlersObj ??= id; }
    else if (o.obj === tiddlersObj) title = o.key;
    else title = objTitle.get(o.obj) ?? "#unmapped";
    if (o.action.startsWith("make")) objTitle.set(id, title);
    t.add(title);
  });
  return t;
});

// 2. ancestry bitsets (each change's ancestors, itself included).
const W = Math.ceil(N / 32);
const anc = ch.map(() => null);
for (let i = 0; i < N; i++) { const b = new Uint32Array(W); b[i >>> 5] |= 1 << (i & 31); for (const h of ch[i].deps) { const a = anc[idx.get(h)]; for (let w = 0; w < W; w++) b[w] |= a[w]; } anc[i] = b; }
const has = (b, j) => (b[j >>> 5] >>> (j & 31)) & 1;

// 3. walk the order: heads, isolated changes, moved titles, inferred slots.
const maxOp = ch.map((d) => d.startOp + d.ops.length - 1);
const inferredOf = (i) => maxOp[i] - ch[i].deps.reduce((m, h) => Math.max(m, maxOp[idx.get(h)]), 0);
let heads = new Set(); const seen = new Set();
const readings = [];
for (let i = 0; i < N; i++) {
  const d = ch[i];
  const atHeads = d.deps.length === heads.size && d.deps.every((h) => heads.has(h));
  const fresh = d.seq === 1 && !seen.has(d.actor);
  if (!atHeads) {
    const depAnc = new Uint32Array(W); for (const h of d.deps) { const a = anc[idx.get(h)]; for (let w = 0; w < W; w++) depAnc[w] |= a[w]; }
    let movedChanges = 0; const hit = new Set();
    for (let j = 0; j < i; j++) if (!has(depAnc, j)) { movedChanges++; for (const t of touched[j]) if (touched[i].has(t)) hit.add(t); }
    readings.push({ i, fresh, movedChanges, conflict: hit.size > 0, hitTitles: [...hit].slice(0, 3), titles: touched[i].size, ops: d.ops.length, inferred: inferredOf(i) });
  }
  seen.add(d.actor);
  for (const h of d.deps) heads.delete(h); heads.add(d.hash);
}
const iso = readings.filter((r) => r.fresh), staleOther = readings.filter((r) => !r.fresh);
const sum = (a, f) => a.reduce((s, r) => s + f(r), 0);
const clean = iso.filter((r) => !r.conflict);
const totalInferred = ch.reduce((s, _, i) => s + inferredOf(i), 0);
const summary = {
  changes: N, ops: sum(ch, (d) => d.ops.length), actors: seen.size, totalInferredSlots: totalInferred,
  staleBased: readings.length, isolatedFresh: iso.length, staleNotFresh: staleOther.length,
  isolatedNoMovedTitle: clean.length, fraction: +(clean.length / iso.length).toFixed(4),
  inferredSlotsIsolated: sum(iso, (r) => r.inferred), inferredSlotsClean: sum(clean, (r) => r.inferred),
  slotShareClean: +(sum(clean, (r) => r.inferred) / sum(iso, (r) => r.inferred)).toFixed(4),
  conflicts: iso.filter((r) => r.conflict).slice(0, 6).map((r) => ({ i: r.i, moved: r.movedChanges, hit: r.hitTitles })),
  staleNotFreshConflict: staleOther.filter((r) => r.conflict).length,
  isolatedActorsWithLaterSeqs: (() => { const fa = new Set(iso.map((r) => ch[r.i].actor)); return ch.filter((d) => d.seq > 1 && fa.has(d.actor)).length; })(),
  unmappedOps: ch.reduce((s, d, i) => s + (touched[i].has("#unmapped") ? 1 : 0), 0),
  movedChangesMedian: iso.map((r) => r.movedChanges).sort((a, b) => a - b)[iso.length >> 1],
};
// cross-check off the op counter: every change outside the base whose max op sits below this change's start op (the
// writer's doc held at least one op that high), and that does not descend from this change, counts as moved too.
let xConf = 0;
for (const r of iso) { const d = ch[r.i]; const depAnc = new Uint32Array(W); for (const h of d.deps) { const a = anc[idx.get(h)]; for (let w = 0; w < W; w++) depAnc[w] |= a[w]; }
  let hit = false; for (let j = 0; j < N && !hit; j++) if (j !== r.i && !has(depAnc, j) && !has(anc[j], r.i) && maxOp[j] < d.startOp) for (const t of touched[j]) if (touched[r.i].has(t)) { hit = true; break; }
  if (hit) xConf++; }
summary.crossCheckConflictsByOpCounter = xConf;
const fa = new Set(iso.map((r) => ch[r.i].actor));
summary.staleNotFreshConflicts = staleOther.filter((r) => r.conflict).map((r) => ({ i: r.i, seq: ch[r.i].seq, ofIsolatedActor: fa.has(ch[r.i].actor), hit: r.hitTitles }));
summary.isolatedActorChangeCounts = (() => { const m = new Map(); for (const d of ch) if (fa.has(d.actor)) m.set(d.actor, (m.get(d.actor) ?? 0) + 1); const c = [...m.values()]; return { one: c.filter((x) => x === 1).length, more: c.filter((x) => x > 1).length, max: Math.max(...c) }; })();
console.log(JSON.stringify(summary, null, 1));
writeFileSync(join(out, "readings.json"), JSON.stringify(readings));

const readingAt = new Map(readings.map((r) => [r.i, r]));
// 4. rewrite: chosen changes land at the then-heads under one writer actor (the doc's own hand, never fresh).
function rewrite(choose, name, isolateConflicts) { let isoN = 1;
  const WRITER = "ab".repeat(16); const chosenActors = new Set();
  const idMap = new Map(), hashMap = new Map();
  const mapId = (id) => idMap.get(id) ?? id;
  let heads = new Set(), wSeq = 0, gMax = 0; const maxNew = new Map(); const outCh = []; let bumped = 0;
  for (let i = 0; i < N; i++) {
    const d = ch[i];
    // "isolate": a real per-title conflict keeps today's changeAt road (fresh actor, start at the global max + 1).
    const iso1 = isolateConflicts && readingAt.get(i)?.conflict === true && chosenActors.has(d.actor);
    const re = !iso1 && (choose(null, i) || chosenActors.has(d.actor));
    if (re && d.seq === 1) chosenActors.add(d.actor);
    const deps = re ? [...heads] : d.deps.map((h) => hashMap.get(h) ?? h);
    const depMax = deps.reduce((m, h) => Math.max(m, maxNew.get(h)), 0);
    let actor = d.actor, seq = d.seq, start = d.startOp;
    if (re) { actor = WRITER; seq = ++wSeq; start = Math.max(d.startOp, depMax + 1); }
    if (iso1) { actor = (isoN++).toString(16).padStart(8, "0") + "cd".repeat(12); seq = 1; start = gMax + 1; }
    if (start <= depMax) { start = depMax + 1; bumped++; }
    if (actor !== d.actor || start !== d.startOp) d.ops.forEach((_, k) => idMap.set(`${d.startOp + k}@${d.actor}`, `${start + k}@${actor}`));
    const ops = d.ops.map((o) => ({ ...o, obj: mapId(o.obj), ...(o.elemId ? { elemId: mapId(o.elemId) } : {}), pred: (o.pred ?? []).map(mapId) }));
    const enc = A.encodeChange({ ...d, actor, seq, startOp: start, deps: deps.sort(), ops, hash: undefined });
    const nd = A.decodeChange(enc);
    hashMap.set(d.hash, nd.hash); maxNew.set(nd.hash, start + d.ops.length - 1); gMax = Math.max(gMax, start + d.ops.length - 1);
    for (const h of deps) heads.delete(h); heads.add(nd.hash);
    outCh.push(enc);
  }
  let doc = A.init();
  try { [doc] = A.applyChanges(doc, outCh); } catch (e) {
    doc = A.init(); for (let k = 0; k < outCh.length; k++) { try { [doc] = A.applyChanges(doc, [outCh[k]]); } catch (e2) { const x = A.decodeChange(outCh[k]); console.log("FAIL at", k, JSON.stringify({ ...x, ops: x.ops.slice(0, 3) }).slice(0, 900), "orig", JSON.stringify({ ...ch[k], ops: ch[k].ops.slice(0, 3) }).slice(0, 900)); throw e2; } } }
  const actors = new Set(outCh.map((c) => A.decodeChange(c).actor)).size;
  const m = new Map(); let inf = 0;
  for (const c of outCh) { const x = A.decodeChange(c); const mo = x.startOp + x.ops.length - 1; m.set(x.hash, mo); inf += mo - x.deps.reduce((s, h) => Math.max(s, m.get(h)), 0); }
  const save = A.save(doc);
  writeFileSync(join(out, `${name}.doc`), save);
  const viewSame = JSON.stringify(A.toJS(doc)) === JSON.stringify(A.toJS(orig));
  console.log(JSON.stringify({ variant: name, rewritten: wSeq, isolatedKept: isoN - 1, actors, inferredSlots: inf, startBumped: bumped, viewSameAsOriginal: viewSame, saveBytes: save.length }));
}

writeFileSync(join(out, "original.doc"), A.save(orig));
if (process.env.IDENT) rewrite(() => false, "identity");
rewrite((_, i) => readingAt.get(i)?.fresh === true && !readingAt.get(i).conflict, "third-way", true);  // a per-title conflict keeps changeAt
rewrite((_, i) => readingAt.get(i)?.fresh === true, "all-plain");                                  // a refused conflict retries plain at fresh heads
