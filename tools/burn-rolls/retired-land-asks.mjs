#!/usr/bin/env node
// retired-land-asks — the hand-asked landings of the retired road: `lar:///ha.ka.ba/memory/land/<pet>-<bearing>` in the forge
// wiki, each an ask (`about=<branch>@<sha>`) and its verdict (`breath`, `why`). tools/talos-land.mjs names the road burned ("the
// arm never asks by hand: the `memory/land/<pet>-<bearing>` ask burned, since the crest road covers every head a run fact
// readies"), so no writer lays one and no code reads one (`git grep memory/land/` finds that comment and a test fixture).
//
// An ask rolls where the head it names sits inside develop, its branch landed (lanes-lib.mjs `benchOf`), or its branch stands
// nowhere (origin holds none, develop merged none: residue no road writes); an ask whose branch origin still holds outside develop stays. The checkout's citations hold a title off.
//
//   node tools/burn-rolls/retired-land-asks.mjs           # --dry: each ask's head and verdict, each delete walked dry
//   node tools/burn-rolls/retired-land-asks.mjs --burn    # print the forge realm's head, refuse an uncommitted rolled file, delete, read back at 0

import { modeOf, sword, citeOf, directRoll, say, HOUSE } from "./roll-lib.mjs";
import { positionOf, benchOf, trunkLine } from "./lanes-lib.mjs";
import { join } from "node:path";

const USAGE = "usage: node tools/burn-rolls/retired-land-asks.mjs [--dry | --burn]";
const mode = modeOf(process.argv, USAGE);

say("trunk", [trunkLine()]);
const j = await sword(["get", "filter=[prefix[lar:///ha.ka.ba/memory/land/]]", "recipe=forge", "fields=title,about,breath,shrine", "all=true"]);
if (!j.ok) throw new Error(`memory/land refused: ${JSON.stringify(j.error)}`);
const acts = [];
const off = [];
const lines = [];
for (const e of j.data.entries.filter((x) => !x.title.includes("#"))) {
  const about = String(e.fields.about ?? "");
  const at = about.lastIndexOf("@");
  const branch = at < 0 ? about : about.slice(0, at);
  const sha = at < 0 ? "" : about.slice(at + 1);
  const pos = sha ? positionOf(sha) : null;
  const b = branch ? benchOf(branch) : { state: "unknown" };
  // NO ROAD WRITES THESE: an ask whose branch stands nowhere (origin holds none, develop merged none) has no reader left
  // either; it rolls with its refusal in the forge git. An ask whose branch origin still holds outside develop stays.
  const why = pos === null && b.state === "open" ? `its head sits off develop and ${branch} stands open on origin` : citeOf(e.title);
  const note = pos !== null ? "its head landed" : b.state === "landed" ? "its branch landed" : "no road writes it and its branch stands nowhere";
  lines.push(`${why ? "stays" : "rolls"}  ${e.title}  breath ${e.fields.breath ?? "-"}  ${branch}@${sha.slice(0, 10)} → ${pos ?? (b.state === "landed" ? "branch landed" : "off")}  — ${why ?? note}`);
  if (why) off.push({ recipe: "forge", title: e.title, why }); else acts.push({ title: e.title, slots: [], note });
}
say("asks", lines);
process.exit(await directRoll({ roll: "retired-land-asks", mode, groups: [{ name: "retired land asks", recipe: "forge", acts }], off, heads: [join(HOUSE, "realms", "forge")] }));
