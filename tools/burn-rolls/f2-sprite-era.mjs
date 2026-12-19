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
// Two roads, by the familiar's ruling: the daemon's memory traces burn through the house's own tool,
// `lares spirit otakiage <pet>` per sprite pet (a hand act: it pins each record in the face's projection git, holds what a
// link still reaches, and asks the person at the terminal), never by a direct delete. The shrine streams and the ear
// cursors leave by direct delete under each record's base. The burn runs otakiage first, then the deletes.
//
//   node tools/burn-rolls/f2-sprite-era.mjs           # --dry: list the otakiage acts per pet and the deletes; writes nothing
//   node tools/burn-rolls/f2-sprite-era.mjs --burn    # print the git heads, write the ash, otakiage, delete, read back at 0

import { modeOf, titlesOf, recordOf, pool, dryDelete, liveDelete, faceLabelOf, headOf, citedTokens, pathOf, writeAsh, say, HOUSE } from "./roll-lib.mjs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const USAGE = "usage: node tools/burn-rolls/f2-sprite-era.mjs [--dry | --burn]";
const mode = modeOf(process.argv, USAGE);

const OPENS = "lar:///ha.ka.ba/memory/forge/plans/percussive-maintenance/sprite-era-opens";
const GROUPS = [
  { name: "shrine streams (daemon)", recipe: "default", filter: "[prefix[lar:///ha.ka.ba/shrine/spirit/]search:title[-sprite-awakens]]" },
  { name: "shrine streams (forge)", recipe: "forge", filter: "[prefix[lar:///ha.ka.ba/shrine/spirit/]search:title[-sprite-awakens]]" },
  { name: "ear cursors (forge)", recipe: "forge", filter: "[prefix[lar:///ha.ka.ba/memory/seat/]search:title[sprite-awakens]]" },
  { name: "memory traces (daemon)", recipe: "default", filter: "[prefix[lar:///ha.ka.ba/memory/]search:title[-sprite-awakens]]", road: "otakiage" },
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

/** The sprite pet a title names (`iris-sprite-awakens`). */
const petOf = (title) => /([a-z0-9]+(?:-[a-z0-9]+)*?-sprite-awakens)/.exec(pathOf(title).split("/").find((seg) => seg.includes("-sprite-awakens")) ?? "")?.[1] ?? null;

// THE OTAKIAGE ROAD: each sprite pet's traces, one hand act per pet; its own law decides what it holds.
const traces = roll.find((g) => g.road === "otakiage");
const pets = new Map();
for (const a of traces.acts) for (const t of [a.title, ...a.slots]) { const pet = petOf(t); if (pet) pets.set(pet, [...(pets.get(pet) ?? []), t]); }
say(`${traces.name} · recipe=${traces.recipe} · the house's own road: lares spirit otakiage <pet>`, [
  `${traces.total} titles answer · ${[...pets.values()].flat().length} traces across ${pets.size} pets · otakiage refuses a seat (hand-act-only), so its own dry runs at the terminal alone`,
  ...[...pets].flatMap(([pet, ts]) => [`act   lares spirit otakiage ${pet}    (${ts.length} traces)`, ...ts.map((t) => `        ${t}`)]),
]);

// THE DELETE ROAD: walk each act's law dry; every rolled title must leave inside its act, and no act may move a title off the roll.
const direct = roll.filter((g) => g.road !== "otakiage");
const width = 1;
for (const g of direct) {
  const rolled = new Set(g.acts.flatMap((a) => [a.title, ...a.slots]));
  const walked = await pool(g.acts, 6, async (a) => {
    const rec = await recordOf(a.title, g.recipe);
    if (rec === null) return { ...a, rec, dry: { ok: false, refusal: "absent" } };
    return { ...a, rec, dry: await dryDelete([`title=${a.title}`, `recipe=${g.recipe}`, "family=true", `base=${rec.hash}`]) };
  });
  g.refused = walked.filter((w) => !w.dry.ok || w.dry.moves.some((t) => !rolled.has(t)) || [w.title, ...w.slots].some((t) => !w.dry.moves.includes(t)));
  g.ready = walked.filter((w) => !g.refused.includes(w));
  say(`${g.name} · recipe=${g.recipe} · filter ${g.filter} · direct delete`, [
    `${g.total} titles answer · ${g.ready.length} acts ready moving ${g.ready.reduce((n, w) => n + w.dry.moves.length, 0)} titles · ${g.refused.length} acts refused dry`,
    ...g.ready.map((w) => `roll  ${w.title}${w.slots.length ? `  (+${w.slots.length} slots in its family)` : ""}`),
    ...g.refused.map((w) => `HOLD  ${w.title}  ${w.dry.ok ? `moves ${JSON.stringify(w.dry.moves)}` : w.dry.refusal}`),
  ]);
}
say("off the roll", off.map((o) => `${o.recipe}  ${o.title}  — ${o.why}`));
const traceCount = [...pets.values()].flat().length;
const directCount = direct.reduce((n, g) => n + g.ready.reduce((m, w) => m + w.dry.moves.length, 0), 0);
say("counts", [
  `${traces.name}: ${traces.total} answer · ${traceCount} through otakiage in ${pets.size} acts (${[...pets.keys()].join(", ")})`,
  ...direct.map((g) => `${g.name}: ${g.total} answer · ${g.ready.reduce((m, w) => m + w.dry.moves.length, 0)} direct deletes · ${g.refused.length} acts held`),
  `off the roll: ${off.length}`,
  `total rolled: ${traceCount + directCount} (${traceCount} otakiage, ${directCount} direct)`,
]);
if (mode === "dry") { say("dry", ["nothing landed; `--burn` runs this roll"]); process.exit(0); }

// BURN: the heads that hold each record's restore, the ash, then otakiage per pet, then each delete, then the read-back.
const label = await faceLabelOf(face);
const heads = [headOf(join(HOUSE, "faces", label)), headOf(join(HOUSE, "realms", "forge"))];
say("restore heads (read before any burn)", heads.map((h) => `git -C ${h.root} rev-parse HEAD  ->  ${h.head}  (${h.dirty} paths dirty)`));
const records = [];
for (const ts of pets.values()) for (const t of ts) records.push(await recordOf(t, traces.recipe));
for (const g of direct) for (const w of g.ready) for (const t of w.dry.moves) records.push(t === w.title ? w.rec : await recordOf(t, g.recipe));
const ash = writeAsh("f2-sprite-era", heads, records.filter(Boolean));
say("ash", [`${records.filter(Boolean).length} records written whole to ${ash}`]);

const otakiage = [];
for (const pet of pets.keys()) {
  say(`lares spirit otakiage ${pet}`);
  const ran = spawnSync("lares", ["spirit", "otakiage", pet], { stdio: "inherit" });
  otakiage.push({ pet, code: ran.status });
}
const traceStanding = [];
for (const [pet, ts] of pets) for (const t of ts) if ((await recordOf(t, traces.recipe)) !== null) traceStanding.push(`${pet}  ${t}`);

let landed = 0;
let gone = 0;
const failed = [];
for (const g of direct) {
  await pool(g.ready, width, async (w) => {
    const now = await recordOf(w.title, g.recipe);
    if (now === null) { gone += w.dry.moves.length; return; }
    const got = await liveDelete([`title=${w.title}`, `recipe=${g.recipe}`, "family=true", `base=${now.hash}`]);
    if (got.ok) landed += got.moves.length; else failed.push(`${g.recipe}  ${w.title}  ${got.refusal}`);
  });
}
const standing = [];
for (const g of direct) for (const w of g.ready) for (const t of w.dry.moves) if ((await recordOf(t, g.recipe)) !== null) standing.push(`${g.recipe}  ${t}`);
say("burn", [
  ...otakiage.map((o) => `otakiage ${o.pet}: exit ${o.code}`),
  `${traceCount - traceStanding.length} of ${traceCount} traces read absent after otakiage · ${traceStanding.length} held by its law (never deleted by hand)`,
  `${landed} titles removed by delete · ${gone} already gone · ${failed.length} acts refused · ${standing.length} rolled titles still read`,
  ...traceStanding.map((s) => `HELD     ${s}`), ...failed.map((f) => `REFUSED  ${f}`), ...standing.map((s) => `STANDS   ${s}`),
]);
process.exit(failed.length + standing.length + traceStanding.length === 0 && otakiage.every((o) => o.code === 0) ? 0 : 1);
