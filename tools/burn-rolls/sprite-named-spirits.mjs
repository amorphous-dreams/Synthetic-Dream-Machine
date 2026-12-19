#!/usr/bin/env node
// sprite-named-spirits — the blur the 2026-12-19 ontology names: spirits that wore a sprite's name as their pet. Talos and
// Vulcan stand as SPRITES (deterministic code with a seat; shrine `lar:///ha.ka.ba/shrine/sprite/<name>`, whose live state
// stays), yet streams om'd `talos` and `vulcan` as spirit pets and left `lar:///ha.ka.ba/shrine/spirit/{talos,vulcan}`: a card,
// its `#/intent` `#/kulana` `#/streams` slots, sibling `ah/` lines, and one stream per bearing with its children.
//
// The sawdust law still decides each record: a stream rolls only where lanes-lib.mjs `lanesOf` reads its lane `landed` (it
// hummed, every bench it names landed in develop's ancestry, its gem lines stand lifted in `memory/gems/<pet>`). The card, its
// slots and its sibling `ah/` lines roll only once nothing of the pet stays (no stream stays, no bench of the pet stands open):
// until then the pet still breathes, and the dry names what holds it. A `gem:` line in a sibling `ah/` holds the card too.
// The forge wiki holds only bench slots under these pets; talos-landed-crests.mjs reads those.
//
//   node tools/burn-rolls/sprite-named-spirits.mjs           # --dry: list each lane's verdict, walk each delete dry
//   node tools/burn-rolls/sprite-named-spirits.mjs --burn    # print the restore heads, refuse an uncommitted rolled file, delete, read back at 0

import { modeOf, titlesOf, recordOf, faceLabelOf, citeOf, directRoll, say, HOUSE } from "./roll-lib.mjs";
import { lanesOf, gemHomeOf, gemsOf, openPets, trunkLine } from "./lanes-lib.mjs";
import { join } from "node:path";

const USAGE = "usage: node tools/burn-rolls/sprite-named-spirits.mjs [--dry | --burn]";
const mode = modeOf(process.argv, USAGE);
const PETS = ["talos", "vulcan"];
const SHRINE = "lar:///ha.ka.ba/shrine/spirit/";

say("trunk", [trunkLine()]);
const { face } = await titlesOf("default", "[[lar:///ha.ka.ba/memory]]");
const open = openPets();
const acts = [];
const off = [];
const lines = [];
for (const pet of PETS) {
  const gemHome = await gemHomeOf(pet);
  const lanes = await lanesOf(pet, "default", gemHome);
  const staying = [];
  for (const lane of lanes) {
    const titles = [...(lane.root ? [lane.title] : []), ...lane.children.map((c) => c.title)];
    const cited = titles.map((t) => citeOf(t)).find(Boolean);
    const benches = lane.benches.map((b) => `${b.branch}=${b.state}`).join(" ") || "none";
    if (lane.verdict !== "landed" || cited) {
      staying.push(lane.name);
      lines.push(`stays  ${pet}/${lane.name}  — ${cited ?? lane.why}  [${benches}]`);
      for (const t of titles) off.push({ recipe: "default", title: t, why: cited ?? lane.why });
      continue;
    }
    lines.push(`lands  ${pet}/${lane.name}  — ${titles.length} records  [${benches}]`);
    if (lane.root) acts.push({ title: lane.title, slots: lane.slots.map((s) => s.title), note: "the stream" });
    for (const c of lane.children) acts.push({ title: c.title, slots: [] });
  }
  // THE CARD: its slots ride its family act; its sibling ah lines leave beside it, each alone.
  const card = `${SHRINE}${pet}`;
  const { titles } = await titlesOf("default", `[[${card}]] [prefix[${card}#]] [prefix[${card}/ah/]]`);
  const present = [];
  for (const t of titles) if ((await recordOf(t, "default")) !== null) present.push(t);
  const ahs = present.filter((t) => t.startsWith(`${card}/ah/`));
  const slots = present.filter((t) => t.startsWith(`${card}#`));
  const unlifted = [];
  for (const t of ahs) { const r = await recordOf(t, "default"); for (const g of gemsOf(r?.fields.text)) if (!gemHome.includes(g)) unlifted.push(`${t}: ${g.slice(0, 80)}`); }
  const why = open.has(pet) ? `${pet} holds an open bench` : staying.length > 0 ? `${staying.length} stream(s) stay: ${staying.join(" ")}` : unlifted.length > 0 ? `${unlifted.length} gem line(s) in its ah lines stand unlifted` : citeOf(card);
  if (why) {
    lines.push(`stays  ${pet} card (+${slots.length} slots, ${ahs.length} ah lines)  — ${why}`);
    for (const t of present) off.push({ recipe: "default", title: t, why: `the card stays: ${why}` });
  } else {
    lines.push(`lands  ${pet} card (+${slots.length} slots, ${ahs.length} ah lines)`);
    if (present.includes(card)) acts.push({ title: card, slots, note: "the card" });
    for (const t of ahs) acts.push({ title: t, slots: [] });
  }
}
say("lanes", lines);

const label = await faceLabelOf(face);
process.exit(await directRoll({ roll: "sprite-named-spirits", mode, groups: [{ name: "spirit/{talos,vulcan} (default)", recipe: "default", acts }], off, heads: [join(HOUSE, "faces", label)] }));
