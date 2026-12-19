#!/usr/bin/env node
// floor-run-gauges — the floor gate's per-run gauges: `lar:///ha.ka.ba/herm/floor/gauge/<key>` in the herm, one per metered run
// (`key` = `<pid>-<start>`), each carrying `key`, `holder`, `command`, `verdict`, `code` and the bytes. Landing eecb71e stopped
// their writer (packages/lares-cli/src/floor-gate.ts: "No per-run copy lands beside it: a `gauge/<key>` per run grew write-only,
// and `last/<holder>` carries the same entry"), and no reader ever read them:
//   - `git grep -n gaugeTitleOf` answers nothing: the writer's title function burned with the landing;
//   - `git grep -n "floor/gauge"` answers only comments, fixtures and the arm gauges below; `floor-ledger.ts` `floorPass` judges
//     `ask/` and `hold/` alone, so a gauge change wakes kilo's floor pass and moves nothing.
// The prefix still holds a LIVE family: kilo's per-arm gauges (`gaugeTitle(<pet>)`, packages/lararium-tw5/src/kilo.ts and
// flowstate-gauges.ts), each carrying an `arm` field. The roll keys on content, never on a clock: a gauge rolls where it carries
// `key` and `verdict`, carries no `arm`, and its title's last segment equals its own `key` (the run gauge's shape); every
// other gauge stays. The roll refuses whole where the checkout's sources name `gaugeTitleOf` again (a writer came back).
//
//   node tools/burn-rolls/floor-run-gauges.mjs           # --dry: each gauge's verdict, each delete walked dry; writes nothing
//   node tools/burn-rolls/floor-run-gauges.mjs --burn    # print the herm realm's head, refuse an uncommitted rolled file, delete, read back at 0

import { modeOf, sword, citeOf, directRoll, say, HOUSE, CHECKOUT } from "./roll-lib.mjs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";

const USAGE = "usage: node tools/burn-rolls/floor-run-gauges.mjs [--dry | --burn]";
const mode = modeOf(process.argv, USAGE);
const PREFIX = "lar:///ha.ka.ba/herm/floor/gauge/";

// THE WRITER STAYS GONE: a source (tests aside) that names `gaugeTitleOf` writes run gauges again, and the roll would race it.
let writers = "";
try { writers = execFileSync("git", ["-C", CHECKOUT, "grep", "-n", "gaugeTitleOf", "--", "packages/*/src/**", "tools/**", ":!tools/burn-rolls/**"], { encoding: "utf8" }).trim(); } catch { writers = ""; }
if (writers) { say("REFUSED: a source names the run gauge's writer again", writers.split("\n")); process.exit(1); }

const j = await sword(["get", `filter=[prefix[${PREFIX}]]`, "recipe=herm", "fields=title,key,verdict,arm,holder", "all=true"]);
if (!j.ok) throw new Error(`floor/gauge refused: ${JSON.stringify(j.error)}`);
if (j.data.next !== null) throw new Error("floor/gauge left pages unread");
const acts = [];
const off = [];
const holders = new Map();
for (const e of j.data.entries.filter((x) => !x.title.includes("#"))) {
  const f = e.fields;
  const key = String(f.key ?? "");
  const shaped = key !== "" && f.verdict !== undefined && f.arm === undefined && e.title.slice(PREFIX.length) === encodeURIComponent(key);
  const why = f.arm !== undefined ? "an arm gauge: kilo writes and reads it" : !shaped ? "not a run gauge's shape (key, verdict, no arm, title = key)" : citeOf(e.title);
  if (why) { off.push({ recipe: "herm", title: e.title, why }); continue; }
  acts.push({ title: e.title, slots: [], note: `${f.verdict} ${f.holder ?? "-"}` });
  holders.set(String(f.holder ?? "-"), (holders.get(String(f.holder ?? "-")) ?? 0) + 1);
}
say("run gauges by holder", [...holders].sort((a, b) => b[1] - a[1]).map(([h, n]) => `${String(n).padStart(4)}  ${h}`));
process.exit(await directRoll({
  roll: "floor-run-gauges", mode, groups: [{ name: "floor run gauges", recipe: "herm", acts }], off, heads: [join(HOUSE, "realms", "herm")],
  counts: [`gauges read: ${acts.length + off.length}`],
}));
