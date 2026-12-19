#!/usr/bin/env node
// f2-sprite-era — roll (1): the sprite-era (`*-sprite-awakens`) records family F2 of
// lar:///ha.ka.ba/memory/forge/plans/percussive-maintenance names: the shrine streams (daemon and forge), the forge's
// `memory/seat/*/ear-*` cursors, and the daemon's memory traces.
//
// Off the roll, each named with its reason: a title the checkout still cites (`git grep`, exact token), a home the
// lifted opens name (…/percussive-maintenance/sprite-era-opens, `Home:` lines), the lane's lift homes (`memory/gems/`,
// `memory/finding/`: hum lifted the lane's gems and the operator's words into them), and a slot whose root stays off.
// A slot whose root rides the roll leaves inside its root's family act.
//
//   node tools/burn-rolls/f2-sprite-era.mjs           # --dry: list, walk each delete's law dry, count; writes nothing
//   node tools/burn-rolls/f2-sprite-era.mjs --burn    # print the git heads, write the ash, delete, read each back at 0

import { modeOf, titlesOf, recordOf, pool, dryDelete, liveDelete, faceLabelOf, headOf, citedTokens, pathOf, writeAsh, say, HOUSE } from "./roll-lib.mjs";
import { join } from "node:path";

const USAGE = "usage: node tools/burn-rolls/f2-sprite-era.mjs [--dry | --burn]";
const mode = modeOf(process.argv, USAGE);

const OPENS = "lar:///ha.ka.ba/memory/forge/plans/percussive-maintenance/sprite-era-opens";
const GROUPS = [
  { name: "shrine streams (daemon)", recipe: "default", filter: "[prefix[lar:///ha.ka.ba/shrine/spirit/]search:title[-sprite-awakens]]" },
  { name: "shrine streams (forge)", recipe: "forge", filter: "[prefix[lar:///ha.ka.ba/shrine/spirit/]search:title[-sprite-awakens]]" },
  { name: "ear cursors (forge)", recipe: "forge", filter: "[prefix[lar:///ha.ka.ba/memory/seat/]search:title[sprite-awakens]]" },
  { name: "memory traces (daemon)", recipe: "default", filter: "[prefix[lar:///ha.ka.ba/memory/]search:title[-sprite-awakens]]" },
];
const LIFT_HOMES = [/^ha\.ka\.ba\/memory\/gems\//, /^ha\.ka\.ba\/memory\/finding\//];

// The checkout's citations, read once.
const citedPaths = citedTokens("ha\\.ka\\.ba/[A-Za-z0-9._/#%-]+");
const citedTails = citedTokens("[A-Za-z0-9-]*sprite-awakens[A-Za-z0-9._/#%-]*");
/** The tail from the segment naming the sprite pet onward (`iris-sprite-awakens/ewer.pours.every-breath`). */
const tailOf = (path) => { const segs = path.split("/"); const i = segs.findIndex((s) => s.includes("sprite-awakens")); return i < 0 ? "" : segs.slice(i).join("/"); };
const citeOf = (title) => {
  const path = pathOf(title);
  if (citedPaths.has(path)) return `the checkout cites ${path}`;
  const tail = tailOf(path);
  if (tail !== "" && !/^[a-z0-9-]*-sprite-awakens$/.test(tail) && citedTails.has(tail)) return `the checkout cites ${tail}`;
  return null;
};

// The homes the lifted opens name: never burned.
const opens = await recordOf(OPENS, "default");
if (opens === null) throw new Error(`${OPENS} reads absent: the lift must stand before this roll runs`);
const homes = new Set();
for (const line of String(opens.fields.text).split("\n").filter((l) => l.startsWith("Home:"))) for (const m of line.matchAll(/lar:\/\/\/[^\s,;()`]+/g)) homes.add(pathOf(m[0]));

const roll = [];
const off = [];
let face = null;
for (const g of GROUPS) {
  const { titles, face: f } = await titlesOf(g.recipe, g.filter);
  if (g.recipe === "default") face = f;
  const set = new Set(titles);
  const offRoots = new Set();
  const acts = [];
  for (const title of titles.filter((t) => !t.includes("#"))) {
    const path = pathOf(title);
    const why = citeOf(title) ?? (homes.has(path) ? "a lifted open's home" : null) ?? (LIFT_HOMES.some((re) => re.test(path)) ? "the lane's lift home (gems, findings)" : null);
    if (why) { off.push({ group: g.name, recipe: g.recipe, title, why }); offRoots.add(title); continue; }
    acts.push({ title, slots: titles.filter((t) => t.startsWith(`${title}#`)) });
  }
  for (const slot of titles.filter((t) => t.includes("#"))) {
    const root = slot.replace(/#.*$/, "");
    if (set.has(root) && !offRoots.has(root)) continue;
    const path = pathOf(slot);
    const why = offRoots.has(root) ? `its root stays off` : citeOf(slot) ?? (LIFT_HOMES.some((re) => re.test(path)) ? "the lane's lift home (gems, findings)" : null);
    if (why) { off.push({ group: g.name, recipe: g.recipe, title: slot, why }); continue; }
    acts.push({ title: slot, slots: [] });
  }
  roll.push({ ...g, total: titles.length, acts });
}

// Walk each act's law dry: every rolled title must leave inside its act, and no act may move a title off the roll.
const width = mode === "dry" ? 6 : 1;
for (const g of roll) {
  const rolled = new Set(g.acts.flatMap((a) => [a.title, ...a.slots]));
  const walked = await pool(g.acts, 6, async (a) => {
    const rec = await recordOf(a.title, g.recipe);
    if (rec === null) return { ...a, rec, dry: { ok: false, refusal: "absent" } };
    return { ...a, rec, dry: await dryDelete([`title=${a.title}`, `recipe=${g.recipe}`, "family=true", `base=${rec.hash}`]) };
  });
  g.walked = walked;
  g.refused = walked.filter((w) => !w.dry.ok || w.dry.moves.some((t) => !rolled.has(t)) || [w.title, ...w.slots].some((t) => !w.dry.moves.includes(t)));
  g.ready = walked.filter((w) => !g.refused.includes(w));
  say(`${g.name} · recipe=${g.recipe} · filter ${g.filter}`, [
    `${g.total} titles answer · ${g.ready.length} acts ready moving ${g.ready.reduce((n, w) => n + w.dry.moves.length, 0)} titles · ${g.refused.length} acts refused dry`,
    ...g.ready.map((w) => `roll  ${w.title}${w.slots.length ? `  (+${w.slots.length} slots in its family)` : ""}`),
    ...g.refused.map((w) => `HOLD  ${w.title}  ${w.dry.ok ? `moves ${JSON.stringify(w.dry.moves)}` : w.dry.refusal}`),
  ]);
}
say("off the roll", off.map((o) => `${o.recipe}  ${o.title}  — ${o.why}`));
const rolledCount = roll.reduce((n, g) => n + g.ready.reduce((m, w) => m + w.dry.moves.length, 0), 0);
say("counts", [
  ...roll.map((g) => `${g.name}: ${g.total} answer · ${g.ready.reduce((m, w) => m + w.dry.moves.length, 0)} roll · ${g.refused.length} acts held`),
  `off the roll: ${off.length}`,
  `total rolled: ${rolledCount}`,
]);
if (mode === "dry") { say("dry", ["nothing landed; `--burn` runs this roll"]); process.exit(0); }

// BURN: the heads that hold each record's restore, the ash, then each act under its base, then the read-back.
const label = await faceLabelOf(face);
const heads = [headOf(join(HOUSE, "faces", label)), headOf(join(HOUSE, "realms", "forge"))];
say("restore heads (read before any delete)", heads.map((h) => `git -C ${h.root} rev-parse HEAD  ->  ${h.head}  (${h.dirty} paths dirty)`));
const records = [];
for (const g of roll) for (const w of g.ready) for (const t of w.dry.moves) records.push(t === w.title ? w.rec : await recordOf(t, g.recipe));
const ash = writeAsh("f2-sprite-era", heads, records.filter(Boolean));
say("ash", [`${records.length} records written whole to ${ash}`]);
let landed = 0;
const failed = [];
for (const g of roll) {
  await pool(g.ready, width, async (w) => {
    const got = await liveDelete([`title=${w.title}`, `recipe=${g.recipe}`, "family=true", `base=${w.rec.hash}`]);
    if (got.ok) landed += got.moves.length; else failed.push(`${g.recipe}  ${w.title}  ${got.refusal}`);
  });
}
const standing = [];
for (const g of roll) for (const w of g.ready) for (const t of w.dry.moves) if ((await recordOf(t, g.recipe)) !== null) standing.push(`${g.recipe}  ${t}`);
say("burn", [`${landed} titles removed · ${failed.length} acts refused · ${standing.length} rolled titles still read`, ...failed.map((f) => `REFUSED  ${f}`), ...standing.map((s) => `STANDS  ${s}`)]);
process.exit(failed.length + standing.length === 0 ? 0 : 1);
