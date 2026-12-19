#!/usr/bin/env node
// library-working-copies — roll (3): the shelf indexes whose working copies in lar:///ha.ka.ba/wikis/library/working hide
// the index lar:///ha.ka.ba/bags/library holds (lar:///ha.ka.ba/lares/library/{discordia,kumulipo,mark-twain}). The
// shelf cap reads the index the wiki answers, so a hiding copy pins the bodies its own lines name.
//
// The dry shows, per index, the diff the working copy hides: each field that differs, then the text line by line (the
// bag's lines `-`, the working copy's `+`). The burn retracts each working copy under its base (`way=reveal`), so the
// bag's index surfaces, and reads the working layer back absent.
//
//   node tools/burn-rolls/library-working-copies.mjs           # --dry: diff and walk each delete's law dry; writes nothing
//   node tools/burn-rolls/library-working-copies.mjs --burn    # print the realm head, write the ash, reveal, read back

import { modeOf, recordOf, dryDelete, liveDelete, headOf, writeAsh, say, HOUSE } from "./roll-lib.mjs";
import { join } from "node:path";

const USAGE = "usage: node tools/burn-rolls/library-working-copies.mjs [--dry | --burn]";
const mode = modeOf(process.argv, USAGE);

const WORKING = "lar:///ha.ka.ba/wikis/library/working";
const BAG = "lar:///ha.ka.ba/bags/library";
const KINDS = ["discordia", "kumulipo", "mark-twain"];

/** A line diff by longest common subsequence: `-` the bag's line, `+` the working copy's, ` ` both. */
function lineDiff(a, b) {
  const x = a.split("\n"), y = b.split("\n");
  const lcs = Array.from({ length: x.length + 1 }, () => new Array(y.length + 1).fill(0));
  for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) lcs[i][j] = x[i] === y[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
  const out = [];
  let i = 0, j = 0;
  while (i < x.length && j < y.length) {
    if (x[i] === y[j]) { out.push(`  ${x[i]}`); i++; j++; }
    else if (lcs[i + 1][j] >= lcs[i][j + 1]) out.push(`- ${x[i++]}`);
    else out.push(`+ ${y[j++]}`);
  }
  while (i < x.length) out.push(`- ${x[i++]}`);
  while (j < y.length) out.push(`+ ${y[j++]}`);
  return out;
}

const ready = [];
const held = [];
for (const kind of KINDS) {
  const title = `lar:///ha.ka.ba/lares/library/${kind}`;
  const top = await recordOf(title, "library");
  const work = await recordOf(title, "library", WORKING);
  const bag = await recordOf(title, "library", BAG);
  if (work === null) { held.push(`${title}  — the working layer holds no copy`); continue; }
  if (bag === null) { held.push(`${title}  — the bag holds no index beneath it, so a reveal surfaces nothing`); continue; }
  if (top?.bag !== WORKING) { held.push(`${title}  — the wiki answers ${top?.bag ?? "nothing"}, not the working copy`); continue; }
  const fieldLines = [...new Set([...Object.keys(work.fields), ...Object.keys(bag.fields)])].filter((k) => k !== "text" && work.fields[k] !== bag.fields[k])
    .map((k) => `field ${k}: bag ${JSON.stringify(bag.fields[k] ?? null)}  ->  working ${JSON.stringify(work.fields[k] ?? null)}`);
  const dry = await dryDelete([`title=${title}`, "recipe=library", "way=reveal", "family=true", `base=${work.hash}`]);
  const reveals = dry.ok ? dry.acts.map((a) => a.reveals) : [];
  if (!dry.ok || dry.moves.length !== 1 || dry.moves[0] !== title || reveals[0] !== BAG) {
    held.push(`${title}  — ${dry.ok ? `the delete would move ${JSON.stringify(dry.moves)} and reveal ${JSON.stringify(reveals)}` : dry.refusal}`);
    continue;
  }
  ready.push({ title, work, bag });
  say(`${title} · the working copy (${work.hash.slice(0, 19)}) hides the bag's index (${bag.hash.slice(0, 19)})`, [
    ...fieldLines,
    "text:",
    ...lineDiff(String(bag.fields.text ?? ""), String(work.fields.text ?? "")).map((l) => `  ${l}`),
    `roll  lares delete title=${title} recipe=library way=reveal family=true base=${work.hash}  (reveals ${BAG})`,
  ]);
}
say("held off the roll", held);
say("counts", [`working copies roll: ${ready.length} · held: ${held.length}`]);
if (mode === "dry") { say("dry", ["nothing landed; `--burn` runs this roll"]); process.exit(0); }

// BURN: the realm head, the ash (each working copy and the bag index it hid), the reveal, the read-back.
const head = headOf(join(HOUSE, "realms", "library"));
say("restore head (read before any delete)", [`git -C ${head.root} rev-parse HEAD  ->  ${head.head}  (${head.dirty} paths dirty)`]);
const ash = writeAsh("library-working-copies", [head], ready.flatMap((r) => [r.work, r.bag]));
say("ash", [`${ready.length} working copies (with the bag index each hid) written whole to ${ash}`]);
const failed = [];
for (const r of ready) {
  const got = await liveDelete([`title=${r.title}`, "recipe=library", "way=reveal", "family=true", `base=${r.work.hash}`]);
  if (!got.ok) failed.push(`${r.title}  ${got.refusal}`);
}
const standing = [];
for (const r of ready) {
  if ((await recordOf(r.title, "library", WORKING)) !== null) standing.push(`${r.title}  the working layer still holds it`);
  const top = await recordOf(r.title, "library");
  if (top?.bag !== BAG) standing.push(`${r.title}  the wiki answers ${top?.bag ?? "nothing"}`);
}
say("burn", [`${ready.length - failed.length} working copies retracted · ${failed.length} refused · ${standing.length} read-back misses`, ...failed.map((f) => `REFUSED  ${f}`), ...standing.map((s) => `STANDS  ${s}`)]);
process.exit(failed.length + standing.length === 0 ? 0 : 1);
