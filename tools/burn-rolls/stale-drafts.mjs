#!/usr/bin/env node
// stale-drafts — the parallel drafts the disk shore stood beside their targets (`Draft of '<title>' by disk`), resting as files
// in each face's recovery plane (`$LARES_HOUSE/faces/<face>/recovery/<wiki>/`; packages/lararium-mesh/src/parallel-drafts.ts:
// "it stands as a quiet badge until a human discards it"). No wiki filter shows them (`[is[draft]]`, `has[lar-conflict-actor]`
// read 0 in every recipe): the recovery plane places back as files, never through a layer (ingest-scan.ts), so they hide.
//
// A draft rolls where nothing of its words would go missing:
//   - it carries `rendered-from`: a render of canon the renderer re-derives from its source, so the source holds the words;
//   - or its text equals, byte for byte after a trim, the text some layer of its target already holds (the wiki's answer, or
//     any bag beneath it the roll reads), so the draft's words stand in the records.
// Any other draft holds words no record holds: it stays for the human discard its law names.
//
// The burn writes each file into the ash, removes it, and reads the path back absent; the face's git (which tracks the recovery
// plane) holds the restore, its head printed first.
//
//   node tools/burn-rolls/stale-drafts.mjs           # --dry: each draft, its target and its verdict; writes nothing
//   node tools/burn-rolls/stale-drafts.mjs --burn    # print each face's git head, write the ash, remove, read back at 0

import { modeOf, recordOf, headOf, say, HOUSE, ASH_DIR } from "./roll-lib.mjs";
import { readdirSync, readFileSync, existsSync, statSync, rmSync, mkdirSync, writeFileSync, appendFileSync } from "node:fs";
import { join, relative } from "node:path";

const USAGE = "usage: node tools/burn-rolls/stale-drafts.mjs [--dry | --burn]";
const mode = modeOf(process.argv, USAGE);
const LIBRARY_LAYERS = ["lar:///ha.ka.ba/wikis/library/working", "lar:///ha.ka.ba/bags/library"];

/** A draft file's fields and text: a `.meta` sidecar (text = the file), or a `.mem`/`.tid` with its meta block and body. */
function draftOf(file) {
  const raw = readFileSync(file, "utf8");
  const fields = {};
  let text = raw;
  if (existsSync(`${file}.meta`)) {
    for (const line of readFileSync(`${file}.meta`, "utf8").split("\n")) { const m = /^([^:]+):\s?(.*)$/.exec(line); if (m) fields[m[1]] = m[2]; }
  } else if (file.endsWith(".mem")) {
    const meta = /```toml meta\n([\s\S]*?)\n```\n/.exec(raw);
    for (const line of (meta?.[1] ?? "").split("\n")) { const m = /^([A-Za-z0-9._-]+)\s*=\s*(.*)$/.exec(line); if (m) { try { fields[m[1]] = JSON.parse(m[2]); } catch { fields[m[1]] = m[2]; } } }
    text = meta ? raw.slice(meta.index + meta[0].length).replace(/<<\^ code=`&#x0003;`[\s\S]*$/, "") : raw;
  } else if (file.endsWith(".tid")) {
    const cut = raw.indexOf("\n\n");
    for (const line of raw.slice(0, cut < 0 ? raw.length : cut).split("\n")) { const m = /^([^:]+):\s?(.*)$/.exec(line); if (m) fields[m[1]] = m[2]; }
    text = cut < 0 ? "" : raw.slice(cut + 2);
  }
  return { fields, text: text.trim() };
}

const walk = (dir) => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
const faces = existsSync(join(HOUSE, "faces")) ? readdirSync(join(HOUSE, "faces")) : [];
const rolled = [];
const lines = [];
for (const face of faces) {
  const root = join(HOUSE, "faces", face, "recovery");
  if (!existsSync(root)) continue;
  for (const file of walk(root).filter((f) => !f.endsWith(".meta") && /Draft of '/.test(f))) {
    const wiki = relative(root, file).split("/")[0];
    const { fields, text } = draftOf(file);
    const target = String(fields["draft.of"] ?? "");
    let why = null;
    if (fields["rendered-from"]) why = null;
    else if (!target) why = "names no draft.of";
    else {
      const recipe = wiki === "library" ? "library" : "default";
      const layers = [null, ...(recipe === "library" ? LIBRARY_LAYERS : [])];
      const held = [];
      for (const bag of layers) { const r = await recordOf(target, recipe, bag ?? undefined); if (r && String(r.fields.text ?? "").trim() === text) held.push(bag ?? `${recipe} (answer)`); }
      why = held.length > 0 ? null : `its text stands in no layer of ${target} the roll reads: words only this draft holds`;
      if (!why) fields["held-by"] = held.join(", ");
    }
    const tag = fields["rendered-from"] ? `a render of ${fields["rendered-from"]}` : fields["held-by"] ? `its words stand in ${fields["held-by"]}` : "";
    lines.push(`${why ? "stays" : "rolls"}  faces/${face}/recovery/${relative(root, file)}  draft.of ${target || "-"}${why ? `  — ${why}` : `  — ${tag}`}`);
    if (!why) rolled.push({ face, file, sidecar: existsSync(`${file}.meta`) ? `${file}.meta` : null });
  }
}
say("recovery-plane drafts", lines);
say("counts", [`drafts read: ${lines.length} · roll: ${rolled.length} · stay: ${lines.length - rolled.length}`]);
if (mode === "dry" || rolled.length === 0) { say(mode === "dry" ? "dry" : "burn", [mode === "dry" ? "nothing landed; `--burn` runs this roll" : "nothing to burn"]); process.exit(0); }

const heads = [...new Set(rolled.map((r) => r.face))].map((f) => headOf(join(HOUSE, "faces", f)));
say("restore heads (read before any burn)", heads.map((h) => `git -C ${h.root} rev-parse HEAD  ->  ${h.head}  (${h.dirty} paths dirty)`));
mkdirSync(ASH_DIR, { recursive: true });
const ash = join(ASH_DIR, `stale-drafts.${heads.map((h) => h.head.slice(0, 12)).join("-")}.jsonl`);
writeFileSync(ash, `${JSON.stringify({ roll: "stale-drafts", heads })}\n`);
for (const r of rolled) for (const p of [r.file, r.sidecar].filter(Boolean)) appendFileSync(ash, `${JSON.stringify({ path: p, bytes: readFileSync(p, "base64") })}\n`);
say("ash", [`${rolled.length} drafts written whole (base64) to ${ash}`]);
for (const r of rolled) for (const p of [r.file, r.sidecar].filter(Boolean)) rmSync(p);
const standing = rolled.flatMap((r) => [r.file, r.sidecar].filter(Boolean)).filter((p) => existsSync(p));
say("burn", [`${rolled.length - standing.length} drafts removed · ${standing.length} paths still read (the read-back wants 0)`, ...standing.map((p) => `STANDS  ${p}`)]);
process.exit(standing.length === 0 ? 0 : 1);
