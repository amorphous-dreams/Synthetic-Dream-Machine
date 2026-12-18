#!/usr/bin/env node
// slot-gap — reads the per-change encoder slots the document-chunk load allocates (automerge 3.5.0 rust).
// A document chunk stores no num_ops: ChangeGraphCols::load infers it as max_op - max(deps' max_op)
// (rust/automerge/src/change_graph.rs ~989-1013), and ChangeCollector::try_from_change_meta pre-allocates that
// many Option<OpBuilder> slots per change on wasm (op_set2/change/collector.rs CAN_OOM -> VecEncoder::try_new).
// A change cut at old heads (changeAt / isolate) carries start_op = global max_op + 1, so the inferred count
// spans the whole gap. This script sums inferred vs real slots over one stored doc (a COPY of its repo dir).
//   node tools/idle-rust/slot-gap.mjs <docDir>
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
const ENTRY = process.env.AUTOMERGE_ENTRY ??
  "/home/joshu/Synthetic-Dream-Machine/node_modules/.pnpm/@automerge+automerge@file+third-party+automerge+automerge-3.5.0-split-capacity.tgz/node_modules/@automerge/automerge/dist/mjs/entrypoints/fullfat_node.js";
const A = await import(ENTRY);
const dir = process.argv[2];
const bufs = [];
for (const k of ["snapshot", "incremental"]) for (const f of readdirSync(join(dir, k)).sort()) bufs.push(readFileSync(join(dir, k, f)));
const doc = A.loadIncremental(A.init(), new Uint8Array(Buffer.concat(bufs)));
const ch = A.getAllChanges(doc);
const maxOp = new Map();
let real = 0, inferred = 0, gapped = 0, noDepGap = 0; const top = [];
const actorSeq1 = new Set();
for (const c of ch) {
  const d = A.decodeChange(c);
  const n = d.ops.length; const mo = d.startOp + n - 1;
  maxOp.set(d.hash, mo);
  const depMax = d.deps.reduce((m, h) => Math.max(m, maxOp.get(h) ?? 0), 0);
  const inf = mo - depMax;
  real += n; inferred += inf;
  if (inf > n) { gapped++; top.push([inf - n, d.seq, d.deps.length, n]); }
  if (d.seq === 1) actorSeq1.add(d.actor);
}
top.sort((a, b) => b[0] - a[0]);
const slotB = Number(process.env.SLOT_BYTES ?? 0);
console.log(JSON.stringify({ changes: ch.length, actors: actorSeq1.size, realSlots: real, inferredSlots: inferred,
  ratio: +(inferred / real).toFixed(1), gappedChanges: gapped,
  topGaps: top.slice(0, 8).map(([g, seq, deps, n]) => ({ gap: g, seq, deps, ops: n })),
  ...(slotB ? { inferredMiBAtSlotBytes: +(inferred * slotB / 1048576).toFixed(1) } : {}) }));
