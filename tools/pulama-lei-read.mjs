#!/usr/bin/env node
/**
 * pulama-lei-read — the kukulu lei where it rests with no vessel to ask.
 *
 *   node tools/pulama-lei-read.mjs <records-dir> <rite> <branch>     prints one word on stdout
 *
 * The pūlama's record store (`<house>/hearth/pulama/records/<sha256(title)>.json`, tiddlers of `{ title, text }`) holds each lei the
 * hand strung through its door, each return spent against it and each unstringing. The store lands only tiddlers the hand store family
 * verified, and counts a lei's returns here alone, so the shim reads the lei off these tiddlers when the vessel answers no reading
 * (a hung main thread, a vessel that stands nowhere). This reader checks no signature; the keeper's own rite checks them again
 * at the spend, and this word licenses nothing past the shim's gate.
 *
 * The word: `yes` (a wide lei ends a chain with a return left) · `returns-spent` · `unstrung` · `head-reach` (only a head lei
 * stands, which pins one head) · `absent` (the store holds no lei at that branch); nothing where the store reads nowhere.
 * Titles read as `$:/lares/hand/lei/<rite>/<branch>/<cid>`, `$:/lares/hand/lei-returned/<cid>/<n>`, `$:/lares/hand/lei-unstrung/<cid>`
 * (packages/lararium-mesh/src/hand-store-tiddlers.ts).
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const [dir, rite, branch] = process.argv.slice(2);
if (!dir || !rite || !branch || !existsSync(dir)) process.exit(0);

const PREFIX = "$:/lares/hand/";
const tiddlers = [];
for (const file of readdirSync(dir)) {
  if (!file.endsWith(".json")) continue;
  try {
    const raw = JSON.parse(readFileSync(join(dir, file), "utf8"));
    if (typeof raw?.title === "string" && typeof raw?.text === "string") tiddlers.push({ title: raw.title, text: raw.text });
  } catch { /* a tiddler that reads as nothing counts as nothing */ }
}
const titles = new Set(tiddlers.map((r) => r.title));
const linePrefix = `${PREFIX}lei/${rite}/${encodeURIComponent(branch)}/`;
const leis = [];
for (const tiddler of tiddlers) {
  if (!tiddler.title.startsWith(linePrefix)) continue;
  const body = (() => { try { return JSON.parse(tiddler.text)?.body; } catch { return null; } })();
  if (body?.act !== "lei" || body.rite !== rite || body.branch !== branch) continue;
  leis.push({ cid: decodeURIComponent(tiddler.title.slice(linePrefix.length)), body });
}
if (leis.length === 0) { process.stdout.write("absent"); process.exit(0); }
// A tip follows no other lei's `after`: a restring supersedes the lei it follows.
const followed = new Set(leis.map((l) => l.body.after).filter((a) => typeof a === "string"));
const tips = leis.filter((l) => !followed.has(l.cid));
const causes = [];
for (const lei of tips) {
  const seg = encodeURIComponent(lei.cid);
  if (titles.has(`${PREFIX}lei-unstrung/${seg}`)) { causes.push("unstrung"); continue; }
  if (lei.body.reach !== "wide") { causes.push("head-reach"); continue; }
  const taken = tiddlers.filter((r) => r.title.startsWith(`${PREFIX}lei-returned/${seg}/`)).length;
  if (Number(lei.body.returns) - taken > 0) { process.stdout.write("yes"); process.exit(0); }
  causes.push("returns-spent");
}
process.stdout.write(causes.find((c) => c === "returns-spent") ?? causes[0] ?? "absent");
