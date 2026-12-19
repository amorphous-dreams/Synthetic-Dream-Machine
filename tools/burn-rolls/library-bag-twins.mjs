#!/usr/bin/env node
// library-bag-twins — roll (2): the 130 oracle reading files under the library realm's bag
// (`bags/library/ha.ka.ba/lares/library/oracles/{doa,e-jing}/hexagram-*.mem`) that pour 260 records (each root and its
// `#/reading`) into lar:///ha.ka.ba/bags/library, while the shelf (`shelves/<kind>/<name>`, pinned per line in its kind's
// index) serves the same bytes as shadows (tools/third-way/shelf-shows-its-bodies.md).
//
// A twin rides the roll only where its bytes equal the shelf body its index pins (the blob at `library@<commit>`), the
// pin's anchor and byte count agree, the file declares the title it pours, and both records rest in the bag. The kinds'
// `oracles/<kind>/index.mem` method carriers stay: no shelf holds them.
//
// The burn removes the files and commits that removal in the realm git (so no founding ingests them back), then retracts
// each root with its `#/reading` from the bag under its base, and reads both back absent from the bag.
//
//   node tools/burn-rolls/library-bag-twins.mjs           # --dry: verify, list, walk each delete's law dry; writes nothing
//   node tools/burn-rolls/library-bag-twins.mjs --burn    # print the realm head, write the ash, commit the removal, retract

import { modeOf, recordOf, pool, dryDelete, liveDelete, headOf, writeAsh, say, HOUSE } from "./roll-lib.mjs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const USAGE = "usage: node tools/burn-rolls/library-bag-twins.mjs [--dry | --burn]";
const mode = modeOf(process.argv, USAGE);

const REALM = join(HOUSE, "realms", "library");
const BAG = "lar:///ha.ka.ba/bags/library";
const KINDS = ["doa", "e-jing"];
const git = (...a) => execFileSync("git", ["-C", REALM, ...a], { maxBuffer: 256 << 20 });
const anchorOf = (bytes) => `ni:///sha-256;${createHash("sha256").update(bytes).digest("base64url")}`;

const twins = [];
const held = [];
for (const kind of KINDS) {
  const index = await recordOf(`lar:///ha.ka.ba/lares/library/${kind}`, "library");
  if (index === null) throw new Error(`the ${kind} index reads absent`);
  const pins = new Map();
  for (const line of String(index.fields.text).split("\n")) {
    const m = /^\| (hexagram-[^ |]+\.mem) \| (\d+) \| `(ni:\/\/\/sha-256;[^`]+)` \| `library@([0-9a-f]{40}):(shelves\/[^`]+)` \|/.exec(line);
    if (m) pins.set(m[1], { bytes: Number(m[2]), anchor: m[3], commit: m[4], path: m[5] });
  }
  const dir = `bags/library/ha.ka.ba/lares/library/oracles/${kind}`;
  for (const name of readdirSync(join(REALM, dir)).filter((n) => /^hexagram-.*\.mem$/.test(n)).sort()) {
    const file = `${dir}/${name}`;
    const bytes = readFileSync(join(REALM, file));
    const pin = pins.get(name);
    const title = /^title\s*=\s*"([^"]+)"/m.exec(bytes.toString("utf8"))?.[1] ?? null;
    const want = `lar:///ha.ka.ba/lares/library/oracles/${kind}/${name.replace(/\.mem$/, "")}`;
    let why = null;
    if (!pin) why = "its kind's index pins no shelf body by this name";
    else if (pin.path !== `shelves/${kind}/${name}`) why = `the pin names ${pin.path}`;
    else {
      let shelf = null;
      try { shelf = git("show", `${pin.commit}:${pin.path}`); } catch { why = `the realm git serves no ${pin.commit}:${pin.path}`; }
      if (shelf !== null && !shelf.equals(bytes)) why = "its bytes differ from the shelf body";
      else if (shelf !== null && (anchorOf(bytes) !== pin.anchor || bytes.length !== pin.bytes)) why = "the pin's anchor or byte count misses";
    }
    if (!why && title !== want) why = `the file declares ${title}`;
    if (!why && git("ls-files", "--", file).toString().trim() !== file) why = "the realm git tracks no such file";
    if (!why && git("status", "--porcelain", "--", file).toString().trim() !== "") why = "the realm git holds an uncommitted change on it";
    if (why) { held.push(`${file}  — ${why}`); continue; }
    twins.push({ kind, file, title, slot: `${title}#/reading` });
  }
}

// Walk each root's bag delete dry: both the root and its `#/reading` leave, nothing else.
const args = (t, rec) => [`title=${t.title}`, "recipe=library", `bag=${BAG}`, "because=realm-book", "family=true", `base=${rec.hash}`];
const walked = await pool(twins, 6, async (t) => {
  const rec = await recordOf(t.title, "library", BAG);
  const slotRec = await recordOf(t.slot, "library", BAG);
  if (rec === null || slotRec === null) return { ...t, rec, slotRec, dry: { ok: false, refusal: `the bag holds ${rec ? "" : "no root "}${slotRec ? "" : "no #/reading"}` } };
  return { ...t, rec, slotRec, dry: await dryDelete(args(t, rec)) };
});
const ready = walked.filter((w) => w.dry.ok && w.dry.moves.length === 2 && w.dry.moves.includes(w.title) && w.dry.moves.includes(w.slot));
for (const w of walked.filter((x) => !ready.includes(x))) held.push(`${w.file}  — ${w.dry.ok ? `the delete would move ${JSON.stringify(w.dry.moves)}` : w.dry.refusal}`);

say(`library bag twins · realm ${REALM} · bag ${BAG}`, ready.map((w) => `roll  ${w.file}  ->  ${w.title} (+#/reading)`));
say("held off the roll", held);
say("counts", [
  ...KINDS.map((k) => `${k}: ${ready.filter((w) => w.kind === k).length} files roll · ${ready.filter((w) => w.kind === k).length * 2} records`),
  `files: ${ready.length} · records: ${ready.length * 2} · held: ${held.length}`,
]);
if (mode === "dry") { say("dry", ["nothing landed; `--burn` runs this roll"]); process.exit(0); }

// BURN: the realm head first, the ash, the realm commit, then the retraction and the read-back.
const head = headOf(REALM);
say("restore head (read before any removal)", [`git -C ${REALM} rev-parse HEAD  ->  ${head.head}  (${head.dirty} paths dirty)`]);
const ash = writeAsh("library-bag-twins", [head], ready.flatMap((w) => [w.rec, w.slotRec]));
say("ash", [`${ready.length * 2} records written whole to ${ash}`]);
const files = ready.map((w) => w.file);
git("rm", "-q", "--", ...files);
git("commit", "-q", "-m", `lar:///house.sheds.what-it-made/library-bag-twins — the ${files.length} oracle reading twins leave the library bag; the shelf serves each body from its pinned commit`, "--", ...files);
const after = headOf(REALM);
const stillTracked = git("ls-tree", "-r", "--name-only", "HEAD", "--", ...files).toString().trim();
say("realm commit", [`${head.head} -> ${after.head}`, `files still in HEAD: ${stillTracked === "" ? 0 : stillTracked.split("\n").length}`]);
let landed = 0;
const failed = [];
for (const w of ready) {
  if ((await recordOf(w.title, "library", BAG)) === null) continue;
  const got = await liveDelete(args(w, w.rec));
  if (got.ok) landed += got.moves.length; else failed.push(`${w.title}  ${got.refusal}`);
}
const standing = [];
for (const w of ready) for (const t of [w.title, w.slot]) if ((await recordOf(t, "library", BAG)) !== null) standing.push(t);
say("burn", [`${landed} records retracted · ${failed.length} refused · ${standing.length} still in the bag`, ...failed.map((f) => `REFUSED  ${f}`), ...standing.map((s) => `STANDS  ${s}`)]);
process.exit(failed.length + standing.length === 0 && stillTracked === "" ? 0 : 1);
