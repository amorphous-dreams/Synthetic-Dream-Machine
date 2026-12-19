#!/usr/bin/env node
// landed-lanes — the sawdust a spirit's lane leaves once it hums and its bench lands: the stream record
// (`shrine/spirit/<pet>/<stream>`), its children (`<stream>/ah/<id>`) and slots, in the daemon wiki and the forge wiki, and the
// stream's ear cursor (`memory/seat/<pet>/ear-<pet>-<stream, dots as dashes>`). The om weave reads the pet's own `ah/` line
// and its card, never a landed stream's children, so those stay; so does the `course` stream (the open acts om reads).
//
// A stream rolls only where lanes-lib.mjs `lanesOf` reads it `landed`: it hummed, every bench it names landed in develop's
// ancestry (none open, none unknown), and every gem line it carries already stands in `memory/gems/<pet>`. The checkout's
// citations hold a title off. The sprite-era pets (`*-sprite-awakens`, f2-sprite-era.mjs) and the spirits that wore sprite
// names (`talos`, `vulcan`, sprite-named-spirits.mjs) ride their own rolls.
//
// The lane bookkeeping under `memory/{seat,lane-head,stream,aftermath-invitation}/<pet>` leaves by the house's own road,
// `lares spirit otakiage scope=landed` (spirit-otakiage.ts `shedLanded`), never here: the dry names each such record and the
// one hand line.
//
//   node tools/burn-rolls/landed-lanes.mjs           # --dry: list each lane's verdict and walk each delete dry; writes nothing
//   node tools/burn-rolls/landed-lanes.mjs --burn    # print the restore heads, refuse an uncommitted rolled file, delete, read back at 0

import { modeOf, titlesOf, recordOf, faceLabelOf, citeOf, directRoll, say, HOUSE } from "./roll-lib.mjs";
import { lanesOf, petsOf, gemHomeOf, openPets, trunkLine } from "./lanes-lib.mjs";
import { join } from "node:path";

const USAGE = "usage: node tools/burn-rolls/landed-lanes.mjs [--dry | --burn]";
const mode = modeOf(process.argv, USAGE);
const OWN_ROLLS = (pet) => pet.endsWith("-sprite-awakens") || pet === "talos" || pet === "vulcan";
const M = "lar:///ha.ka.ba/memory/";

say("trunk", [trunkLine()]);
const { face } = await titlesOf("default", "[[lar:///ha.ka.ba/memory]]");
const groups = [];
const off = [];
const lines = [];
for (const recipe of ["default", "forge"]) {
  const acts = [];
  for (const pet of (await petsOf(recipe)).filter((p) => !OWN_ROLLS(p))) {
    const gemHome = await gemHomeOf(pet);
    for (const lane of await lanesOf(pet, recipe, gemHome)) {
      const titles = [...(lane.root ? [lane.title] : []), ...lane.children.map((c) => c.title)];
      const cited = titles.map((t) => citeOf(t)).find(Boolean);
      const benches = lane.benches.map((b) => `${b.branch}=${b.state}`).join(" ") || "none";
      if (lane.verdict !== "landed" || cited) {
        lines.push(`stays  ${recipe}  ${pet}/${lane.name}  — ${cited ?? lane.why}  [${benches}]`);
        for (const t of titles) off.push({ recipe, title: t, why: cited ?? lane.why });
        continue;
      }
      lines.push(`lands  ${recipe}  ${pet}/${lane.name}  — ${titles.length} records  [${benches}]`);
      if (lane.root) acts.push({ title: lane.title, slots: lane.slots.map((s) => s.title), note: "the stream" });
      else for (const s of lane.slots) acts.push({ title: s.title, slots: [] });
      for (const c of lane.children) acts.push({ title: c.title, slots: [] });
      if (recipe === "default") {
        const ear = `${M}seat/${pet}/ear-${pet}-${lane.name.replace(/\./g, "-")}`;
        if ((await recordOf(ear, "default")) !== null) acts.push({ title: ear, slots: [], note: "the stream's ear cursor" });
      }
    }
  }
  groups.push({ name: `landed lane streams (${recipe})`, recipe, acts });
}
say("lanes", lines);

// The lane bookkeeping the house's own road sheds: named, never deleted here.
const open = openPets();
const { titles: book } = await titlesOf("default", ["seat/", "lane-head/", "stream/", "aftermath-invitation/"].map((f) => `[prefix[${M}${f}]]`).join(" "));
const shed = book.filter((t) => { const pet = t.slice(M.length).split("/")[1]?.split(/[-#]/)[0]; return pet && !t.includes("-sprite-awakens") && !/\/ear-/.test(t); });
say("lane bookkeeping · the house's own road: lares spirit otakiage scope=landed dry=true, then without dry", shed.map((t) => {
  const pet = t.slice(M.length).split("/")[1].split(/[#]/)[0];
  const lane = /^[a-z0-9-]+/.exec(pet)?.[0] ?? pet;
  return `${open.has(lane) ? "open " : "house"}  ${t}${open.has(lane) ? `  — ${lane} holds an open bench` : ""}`;
}));

const label = await faceLabelOf(face);
process.exit(await directRoll({ roll: "landed-lanes", mode, groups, off, heads: [join(HOUSE, "faces", label), join(HOUSE, "realms", "forge")] }));
