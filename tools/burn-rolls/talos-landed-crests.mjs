#!/usr/bin/env node
// talos-landed-crests — the per-crest records Talos (a sprite: kilo's talos pass and the land hand) lays in the forge wiki,
// for crests older in develop's ancestry than Talos's current one. Talos's own burn (packages/lararium-tw5/src/talos-burn.ts)
// names these families and their kairos, and holds DRY until `lar:///ha.ka.ba/shrine/sprite/talos#/kulana` carries
// `burn: live` (ruling lar:///ha.ka.ba/memory/rulings/burn-live-when-fully-featured); its dry list
// (`$:/state/lares/talos/would-burn`) names the newest landing's crest, which this roll reads as CURRENT.
//
// NO CLOCK DECIDES. Each head a crest carries (`caused-by` = `<branch>@<sha> …`) takes a position on develop's first-parent
// chain: the first chain commit that holds its sha, else (a head re-cut or superseded) the landing of its branch
// (lanes-lib.mjs `benchOf`). A crest rolls where its breath reads answered (`landed`, `refused`, `held`), it differs from the
// current crest, and every head it carries sits at or before the current crest's position. An `ask` crest (unanswered) stays:
// deleting one once hung the gates' flight in vessel memory. A crest newer than the current one stays for Talos's next landing.
//
// Bench slots (`shrine/spirit/<pet>/<stream>#/bench/<forge>/<repo>`, the forge's readying facts) roll where their `head` sits
// inside develop at or before the current crest's position; the sprite-era pets' slots left with the sprite-era roll.
//
// Off this roll by law: the heard marks (`$:/state/lares/talos/heard/*`) and Vulcan's facts (`$:/state/lares/vulcan/*`). The
// door refuses every `$:/` title, so only Talos's own burn reaches them: the dry names the ones it would burn (a writer cure
// owed: the `burn: live` line), never a hand delete. Talos's live state stands: its card, `pushed/…`, `readying/…`, the dry list.
//
//   node tools/burn-rolls/talos-landed-crests.mjs           # --dry: each crest's heads and positions, each delete walked dry
//   node tools/burn-rolls/talos-landed-crests.mjs --burn    # print the forge realm's head, refuse an uncommitted rolled file, delete, read back at 0

import { modeOf, sword, recordOf, citeOf, directRoll, say, HOUSE } from "./roll-lib.mjs";
import { positionOf, benchOf, trunkLine } from "./lanes-lib.mjs";
import { join } from "node:path";

const USAGE = "usage: node tools/burn-rolls/talos-landed-crests.mjs [--dry | --burn]";
const mode = modeOf(process.argv, USAGE);
const CREST = "lar:///ha.ka.ba/shrine/sprite/talos/crest-";
const DRY_LIST = "$:/state/lares/talos/would-burn";
const ANSWERED = new Set(["landed", "refused", "held"]);

const entriesOf = async (filter, fields) => {
  const j = await sword(["get", "title=lar://forge/", `filter=${filter}`, `fields=${fields}`, "all=true"]);
  if (!j.ok) throw new Error(`${filter} refused: ${JSON.stringify(j.error)}`);
  return j.data.entries;
};
/** A head's chain position: its sha's, else its branch's landing; null where develop holds neither. */
const headPos = (head) => {
  const at = head.lastIndexOf("@");
  const branch = at < 0 ? head : head.slice(0, at);
  const sha = at < 0 ? null : head.slice(at + 1);
  const own = sha ? positionOf(sha) : null;
  if (own !== null) return { head, pos: own, by: "sha" };
  const b = branch === "develop" ? null : benchOf(branch);
  return b?.state === "landed" && b.pos !== null ? { head, pos: b.pos, by: "branch landed" } : { head, pos: null, by: b ? `branch ${b.state}` : "sha off develop" };
};

say("trunk", [trunkLine()]);
const list = await recordOf(DRY_LIST, "forge");
const current = list?.fields.crest ?? null;
if (current === null) throw new Error(`${DRY_LIST} names no crest: Talos has landed none, so no crest reads older`);
const crests = (await entriesOf(`[prefix[${CREST}]]`, "title,breath,caused-by,subscribable")).filter((e) => !e.title.includes("#"));
const cur = crests.find((e) => e.title === current);
if (!cur) throw new Error(`the current crest ${current} reads absent`);
const curPos = Math.max(...String(cur.fields["caused-by"] ?? "").split(/\s+/).filter(Boolean).map(headPos).map((h) => h.pos ?? -1));
if (curPos < 0) throw new Error(`the current crest's heads sit nowhere on develop`);
say("current crest", [`${current} · breath ${cur.fields.breath} · chain position ${curPos} · ${cur.fields["caused-by"]}`]);

const acts = [];
const off = [];
const lines = [];
for (const c of crests) {
  const heads = String(c.fields["caused-by"] ?? "").split(/\s+/).filter(Boolean).map(headPos);
  const breath = c.fields.breath ?? "-";
  const tag = `${breath}/${c.fields.subscribable ?? "-"}`;
  let why = null;
  if (c.title === current) why = "Talos's current crest";
  else if (!ANSWERED.has(breath)) why = `breath ${breath}: unanswered`;
  else if (heads.length === 0) why = "carries no head";
  else if (heads.some((h) => h.pos === null)) why = `a head sits off develop: ${heads.filter((h) => h.pos === null).map((h) => `${h.head} (${h.by})`).join(" ")}`;
  else if (heads.some((h) => h.pos > curPos)) why = "newer in develop's ancestry than the current crest";
  else why = citeOf(c.title);
  lines.push(`${why ? "stays" : "rolls"}  ${c.title.slice(CREST.length)}  ${tag}  ${heads.map((h) => `${h.head.replace(/@([0-9a-f]{10})[0-9a-f]*/, "@$1")}→${h.pos ?? "off"}`).join(" ")}${why ? `  — ${why}` : ""}`);
  if (why) off.push({ recipe: "forge", title: c.title, why }); else acts.push({ title: c.title, slots: [] });
}
say("crests", lines);

// BENCH SLOTS: the forge's readying facts, rolled where the head they name sits inside develop by the current crest.
const slots = (await entriesOf("[prefix[lar:///ha.ka.ba/shrine/spirit/]] +[search:title[#/bench/]]", "title,branch,head,state")).filter((e) => !e.title.includes("-sprite-awakens"));
const slotActs = [];
const slotLines = [];
for (const s of slots) {
  const h = headPos(`${s.fields.branch ?? ""}@${s.fields.head ?? ""}`);
  const why = h.pos === null ? `head ${String(s.fields.head ?? "").slice(0, 10)} sits off develop (${h.by})` : h.pos > curPos ? "landed after the current crest" : citeOf(s.title);
  slotLines.push(`${why ? "stays" : "rolls"}  ${s.title}  ${s.fields.state ?? "-"} ${s.fields.branch}@${String(s.fields.head ?? "").slice(0, 10)}→${h.pos ?? "off"}${why ? `  — ${why}` : ""}`);
  if (why) off.push({ recipe: "forge", title: s.title, why }); else slotActs.push({ title: s.title, slots: [] });
}
say("bench slots", slotLines);

// THE $:/ STATE TALOS'S OWN BURN OWNS: named, never deleted by hand.
const state = await entriesOf("[prefix[$:/state/lares/talos/heard/]] [prefix[$:/state/lares/vulcan/]]", "title,branch,rev,head");
say("talos-burn's own families ($:/: the door refuses; the writer cure owed is `burn: live` on Talos's kulana)", state.map((e) => {
  const rev = e.fields.rev ?? e.fields.head ?? "";
  const h = e.fields.branch && rev ? headPos(`${e.fields.branch}@${rev}`) : { pos: null, by: "names no head" };
  return `${h.pos !== null && h.pos <= curPos ? "its burn takes" : "stands       "}  ${e.title}  ${e.fields.branch ?? ""}@${String(rev).slice(0, 10)}→${h.pos ?? "off"}`;
}));

process.exit(await directRoll({
  roll: "talos-landed-crests", mode, off, heads: [join(HOUSE, "realms", "forge")],
  groups: [{ name: "crests older than the current one", recipe: "forge", acts }, { name: "bench slots whose head landed", recipe: "forge", acts: slotActs }],
}));
