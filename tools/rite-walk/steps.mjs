// rite-walk/steps — the step table of the three-face rite, and the join that binds each step to its runbook line.
//
// THE BINDING. The founding runbook's slot `#/the-three-face-rite` instructs in two inks: `lares …` lines inside `sh`
// fences, and prose that names an act (a memory put, a face's own word, a browser crossing). A step binds one of them:
//   fence   one command of one fence line (a line holding `a && b` carries two commands), named by its text and its
//           occurrence in the slot (`lares wiki hold notes` stands twice; `nth` counts from zero);
//   prose   a phrase the slot's prose carries, quoted here whole.
// `bindSteps` reads the runbook's bytes and answers each step's line. A fence command no step claims reads `unmapped`;
// a step whose command or phrase the slot dropped reads `orphan`; an expected answer the step says the runbook quotes
// (`quoted`) and the slot does not carry reads `unquoted`. Any of the three refuses the walk before an act.
//
// THE OUTCOMES. A step reads `pass`, `fail` or `unreached`. `via` names the stand-in a pass rode (`staged-custody` for
// every passphrase ward the test custody answered, `seat-stdio` for the MCP seat spoken over its own stdio), so such a
// step prints `pass (staged-custody)` and never a bare `pass`. `unreached` always carries its cause.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { stageTitleOf } from "../stage-root.mjs";
import { wikiTitle } from "../../packages/lararium-mesh/src/wiki-title.ts";

export const RUNBOOK = "bags/lararium/ha.ka.ba/lararium/mesh/founding-runbook.mem";
export const RITE_SLOT = "#/the-three-face-rite";
export const RITE_URI = `lar:///ha.ka.ba/lararium/mesh/founding-runbook${RITE_SLOT}`;

/** What the walk cannot reach, by cause. `blocked:<step>` joins these at run time for a step whose ground never stood. */
export const CAUSES = Object.freeze({
  "host-shim": "the host shim alone answers this verb (tools/lares-container.sh), at a terminal, on the operator's house",
  image: "the walk runs the checkout's built dist; the product image builds and walks elsewhere",
  browser: "the page's carriage door and its two ceremonies take a browser profile this walk does not stand",
  hand: "a person's hand alone answers this act, and the door read none behind this walk: walk it from a terminal no AI holds",
  "seat-interpreter": "no interpreter resolves for the MCP seat on this box",
});
export const VIAS = Object.freeze(["staged-custody", "seat-stdio"]);

export class RiteWalkRefusal extends Error {
  constructor(message) { super(`RiteWalkRefusal: ${message}`); this.name = "RiteWalkRefusal"; }
}

// ── the runbook join ────────────────────────────────────────────────────────────────────────────────────────────────

/** The rite slot's lines, each with its 1-based line in the carrier. A carrier holding no such slot refuses. */
export function riteSlot(text) {
  const lines = text.split("\n");
  const open = lines.findIndex((l) => l.includes("<<~ ahu slot=`" + RITE_SLOT + "`>>"));
  if (open < 0) throw new RiteWalkRefusal(`the runbook carries no slot ${RITE_SLOT}`);
  const span = lines.slice(open).findIndex((l) => l.trim() === "<<~/ahu>>");
  if (span < 0) throw new RiteWalkRefusal(`the slot ${RITE_SLOT} never closes`);
  return lines.slice(open, open + span + 1).map((textOf, i) => ({ line: open + 1 + i, text: textOf }));
}

/** Every `lares …` command the slot's `sh` fences instruct, in order: `{ line, command, nth }`. */
export function riteCommands(text) {
  const out = [];
  const seen = new Map();
  let fenced = false;
  for (const { line, text: raw } of riteSlot(text)) {
    const t = raw.trim();
    if (t.startsWith("```")) { fenced = !fenced && t === "```sh"; continue; }
    if (!fenced || !t.startsWith("lares ")) continue;
    for (const part of t.replace(/\s+#\s.*$/, "").split(/\s+&&\s+/)) {
      const command = part.trim().replace(/\s+/g, " ");
      const nth = seen.get(command) ?? 0;
      seen.set(command, nth + 1);
      out.push({ line, command, nth });
    }
  }
  return out;
}

/**
 * Join the step table to the runbook's bytes. Answers `{ bound, unmapped, orphans, unquoted }`: each bound step carries
 * its `line`; the three lists name every drift, and a walk refuses while any holds an entry.
 */
export function bindSteps(text, steps = STEPS) {
  const slot = riteSlot(text);
  const prose = slot.filter((l) => !l.text.trim().startsWith("lares "));
  const commands = riteCommands(text);
  const claimed = new Set();
  const bound = [], orphans = [], unquoted = [];
  for (const step of steps) {
    let line = null;
    if (step.fence !== undefined) {
      const at = commands.findIndex((c) => c.command === step.fence && c.nth === (step.nth ?? 0));
      if (at >= 0) { claimed.add(at); line = commands[at].line; }
    } else if (step.prose !== undefined) {
      line = prose.find((l) => l.text.includes(step.prose))?.line ?? null;
    }
    if (line === null) { orphans.push({ step: step.id, names: step.fence ?? step.prose }); continue; }
    for (const q of step.quoted ?? []) {
      if (!slot.some((l) => l.text.includes(q))) unquoted.push({ step: step.id, expect: q });
    }
    bound.push({ ...step, line });
  }
  const unmapped = commands.filter((_, i) => !claimed.has(i)).map((c) => ({ line: c.line, command: c.command, nth: c.nth }));
  return { bound, unmapped, orphans, unquoted };
}

/** Throw by name where the join carries any drift; answer the bound steps where it holds. */
export function assertBound(join_) {
  const faults = [
    ...join_.unmapped.map((u) => `unmapped: runbook line ${u.line} instructs \`${u.command}\` and no step walks it`),
    ...join_.orphans.map((o) => `orphan: step ${o.step} names \`${o.names}\`, which the rite slot does not carry`),
    ...join_.unquoted.map((u) => `unquoted: step ${u.step} expects \`${u.expect}\`, which the rite slot does not quote`),
  ];
  if (faults.length > 0) throw new RiteWalkRefusal(`the step table and the runbook disagree\n  ${faults.join("\n  ")}`);
  return join_.bound;
}

// ── the scratch guard ───────────────────────────────────────────────────────────────────────────────────────────────

const within = (outer, inner) => inner === outer || inner.startsWith(outer + sep);
/** Resolve a path that may not stand yet: the nearest standing ancestor's real path, plus the tail. */
function physical(path) {
  let head = resolve(path);
  const tail = [];
  while (!existsSync(head)) { const up = dirname(head); if (up === head) break; tail.unshift(head.slice(up.length).replace(/^[\\/]/, "")); head = up; }
  return resolve(realpathSync(head), ...tail);
}

/**
 * THE SCRATCH GUARD: the one root a walk may found. It stands under a scratch prefix (the OS temp dir, or the stage
 * dir the caller names), outside the checkout, outside every home the box names, and either empty or already marked
 * `.lar-test-scratch` by a harness. Refuses by name before any act; answers the physical root.
 */
export function assertScratchRoot(root, { checkout, home, prefixes, env = process.env } = {}) {
  if (!root) throw new RiteWalkRefusal("no root named");
  for (const name of ["LAR_BAGS", "LAR_GENESIS"]) {
    if (env[name]) throw new RiteWalkRefusal(`${name} stands set (${env[name]}); a walk reads its canon and genesis under its own scratch root alone`);
  }
  const at = physical(root);
  const bases = (prefixes ?? []).filter(Boolean).map(physical);
  if (bases.length === 0) throw new RiteWalkRefusal("no scratch prefix named");
  if (!bases.some((b) => within(b, at) && at !== b)) throw new RiteWalkRefusal(`${at} stands outside every scratch prefix (${bases.join(", ")})`);
  if (checkout && (within(physical(checkout), at) || within(at, physical(checkout)))) throw new RiteWalkRefusal(`${at} overlaps the checkout ${checkout}`);
  if (home) {
    const h = physical(home);
    if (within(at, h)) throw new RiteWalkRefusal(`${at} holds the home ${h}`);
    for (const house of [join(h, ".lares"), join(h, ".claude"), join(h, ".config")]) {
      if (within(house, at)) throw new RiteWalkRefusal(`${at} stands inside ${house}`);
    }
  }
  if (existsSync(at)) {
    const held = readdirSync(at);
    if (held.length > 0 && !held.includes(".lar-test-scratch")) throw new RiteWalkRefusal(`${at} holds entries and no .lar-test-scratch marker; no harness staged it`);
  }
  return at;
}

// ── the receipt ─────────────────────────────────────────────────────────────────────────────────────────────────────

const ANSWER_BYTES = 400;
/** Quote an answer: one line, at most 400 bytes. */
export function quote(answer) {
  const flat = String(answer ?? "").replace(/\s+/g, " ").trim();
  return Buffer.byteLength(flat) <= ANSWER_BYTES ? flat : Buffer.from(flat).subarray(0, ANSWER_BYTES).toString("utf8").replace(/�$/, "");
}
/** The line of `text` that carries `needle`, else the last line that says anything. */
export function lineOf(text, needle) {
  const lines = String(text ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
  return (needle && lines.find((l) => l.includes(needle))) || lines.at(-1) || "";
}
/** What a refused act said: its first line that names a fault, never a stack frame. */
export function refusalOf(r) {
  const lines = `${r.stderr}\n${r.stdout}`.split("\n").map((l) => l.trim()).filter((l) => l && !/^at /.test(l) && !/^(file|node):/.test(l) && l !== "^");
  return `exit ${r.code}: ${lines.find((l) => /error|refus|lares |cannot|never|unknown|no /i.test(l)) ?? lines[0] ?? ""}`;
}
/**
 * The words a refused act carried, whole: the `switchRefused` or `refused` an answer's JSON names (a wear whose switch
 * refused, a composition that refused), else its `errorMessage`. The answer's cut never reaches them.
 */
export function refusalIn(answer) {
  const text = String(answer ?? "");
  for (let at = text.indexOf("{"); at !== -1; at = text.indexOf("{", at + 1)) {
    let a;
    try { a = JSON.parse(text.slice(at)); } catch { continue; }
    const words = a?.switchRefused ?? a?.refused ?? a?.errorMessage;
    return typeof words === "string" ? words : null;
  }
  return null;
}
export const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

/** One step's verdict as a word: `pass`, `pass (staged-custody)`, `fail`, `unreached: host-shim`. */
export function verdict(entry) {
  if (entry.outcome === "unreached") return `unreached: ${entry.cause}`;
  return entry.outcome === "pass" && entry.via ? `pass (${entry.via})` : entry.outcome;
}

/**
 * Hold a receipt's entries to the outcome law: every entry names its runbook line; `unreached` carries a cause; a step the
 * table marks unreachable never reads `pass` or `fail`; a step that rides a stand-in never reads a bare `pass`.
 * Answers the faults by name (empty where the receipt holds).
 */
export function receiptFaults(entries, steps = STEPS) {
  const table = new Map(steps.map((s) => [s.id, s]));
  const faults = [];
  for (const entry of entries) {
    const step = table.get(entry.step);
    if (!step) { faults.push(`${entry.step}: no such step in the table`); continue; }
    if (!/:\d+$/.test(entry.runbook ?? "")) faults.push(`${entry.step}: names no runbook line`);
    if (!["pass", "fail", "unreached"].includes(entry.outcome)) faults.push(`${entry.step}: outcome ${JSON.stringify(entry.outcome)}`);
    if (entry.outcome === "unreached" && !entry.cause) faults.push(`${entry.step}: unreached and names no cause`);
    if (step.unreached && entry.outcome !== "unreached") faults.push(`${entry.step}: the table marks it unreached (${step.unreached}) and the receipt reads ${entry.outcome}`);
    if (step.unreached && entry.cause !== step.unreached) faults.push(`${entry.step}: unreached by ${entry.cause}, and the table names ${step.unreached}`);
    if (step.via && entry.outcome === "pass" && entry.via !== step.via) faults.push(`${entry.step}: a bare pass over a ${step.via} stand-in`);
  }
  for (const step of steps) if (!entries.some((r) => r.step === step.id)) faults.push(`${step.id}: the receipt carries no entry`);
  return faults;
}

/**
 * THE RECEIPT. `inputs` names what a replay must hold equal (the head, the runbook's bytes, the walker's bytes);
 * `outcomes` digests what a replay compares (each step's line, command, outcome, stand-in and cause, never an answer
 * or a duration: a founding mints new ids every run). A vessel's signature, where one later stands, signs those two.
 */
export function receipt({ head, dirty, runbook, walker, entries, legs }) {
  const tally = { pass: 0, fail: 0, unreached: 0 };
  for (const r of entries) tally[r.outcome] += 1;
  const compared = entries.map((r) => [r.step, r.runbook, r.command, r.outcome, r.via ?? null, r.cause ?? null]);
  return {
    kind: "rite-walk-receipt",
    rite: RITE_URI,
    inputs: { head, dirty, runbook, walker },
    ...(legs ? { legs } : {}),
    tally: { ...tally, firstFail: entries.find((r) => r.outcome === "fail")?.step ?? null },
    outcomes: `sha256:${sha256(JSON.stringify(compared))}`,
    steps: entries,
  };
}

/**
 * Walk bound steps in order. `run(step)` performs one and answers `{ ok, answer }` (a throw reads as a fail carrying
 * the error's words). A step the table marks unreached never runs: its `standIn`, where it names one, keeps the ground
 * the later steps stand on, and the entry still reads `unreached`. A step whose `needs` did not pass reads
 * `unreached: blocked:<step>`. `passed` names the steps an earlier leg
 * already passed. `now` answers monotonic milliseconds.
 */
export async function walk(bound, { run, standIn = async () => {}, now = () => performance.now(), say = () => {}, carrier = "founding-runbook.mem", passed: before = [] }) {
  const entries = [];
  const passed = new Set(before);
  for (const step of bound) {
    const base = { step: step.id, runbook: `${carrier}:${step.line}`, command: step.command ?? step.fence ?? step.prose, expect: step.expect ?? null };
    const from = now();
    let entry;
    const blocker = (step.needs ?? []).find((id) => !passed.has(id));
    if (step.unreached) {
      let note = CAUSES[step.unreached] ?? "";
      if (step.standIn && !blocker) { try { note = `${note}; ${await standIn(step)}`; } catch (e) { note = `${note}; the stand-in refused: ${e?.message ?? e}`; } }
      entry = { ...base, outcome: "unreached", cause: step.unreached, answer: quote(note) };
      if (step.standIn && !blocker) passed.add(step.id);
    } else if (blocker) {
      entry = { ...base, outcome: "unreached", cause: `blocked:${blocker}`, answer: "" };
    } else {
      let result;
      try { result = await run(step); } catch (e) { result = { ok: false, answer: e?.message ?? String(e) }; }
      if (result?.unreached) entry = { ...base, outcome: "unreached", cause: result.unreached, answer: quote(result.answer ?? CAUSES[result.unreached] ?? "") };
      else if (result?.ok) { entry = { ...base, outcome: "pass", ...(step.via ? { via: step.via } : {}), answer: quote(result.answer) }; passed.add(step.id); }
      else {
        // A FAILED STEP KEEPS EVERY WORD: where the cut would end an answer that names no refusal of its own, the whole of it rides here.
        const said = String(result?.answer ?? "").replace(/\s+/g, " ").trim(), refusal = refusalIn(result?.answer) || (quote(said) === said ? "" : said);
        entry = { ...base, outcome: "fail", answer: quote(result?.answer), ...(refusal ? { refusal } : {}) };
      }
    }
    entry.ms = Math.round(now() - from);
    entries.push(entry);
    say(entry);
  }
  return entries;
}

// ── the step table ──────────────────────────────────────────────────────────────────────────────────────────────────

export const FACES = Object.freeze({ steward: "joshua-fontany", engineer: "joshua-fontany-engineer", referee: "joshua-fontany-referee" });
const NOTE = (face) => `lar:///ha.ka.ba/rite-walk/notes/${face}`;
const MEMORY = stageTitleOf("project/rite-walk");
const OFFERED = "lar:///ha.ka.ba/lares/docs/rite-walk-offered";
const ENGINEER_WORD = stageTitleOf("project/rite-walk-engineer");
const ENGINEER_LINE = "the rite walk wrote this at the engineer's wear";

/** A meme carrier body for `uri`, with optional extra toml meta lines. */
export function memeText(uri, body, meta = []) {
  const path = uri.replace(/^lar:\/\/\//, "");
  return "<<^ code=`&#x0001;` from=`?` to=`" + uri + "`>>\n<<^ code=`&#x0002;`>>\n\n```toml meta\n" +
    [...meta, `uri-path = "${path}"`].join("\n") + "\n```\n\n<<~ ahu slot=`#/entry`>>\n\n! " + body + "\n\n<<~/ahu>>\n\n<<^ code=`&#x0003;`>>\n\n<<^ code=`&#x0004;` to=`?`>>\n";
}

/** A meme's whole text off a `get` at arc: the carrier as the house draws it, its title named, the way a canon file rests. */
export const wholeText = (said) => {
  const held = (o) => o === null || typeof o !== "object" ? "" : typeof o.meme?.text === "string" ? o.meme.text : Object.values(o).map(held).find(Boolean) ?? "";
  try { return held(JSON.parse(said)); } catch { return ""; }
};

/** A CLI act: exit 0 and the expected text in its answer. */
const cli = (args, expect) => async (ctx) => {
  const r = await ctx.cli(typeof args === "function" ? args(ctx) : args);
  const text = `${r.stdout}\n${r.stderr}`;
  const wants = [expect].flat().filter(Boolean);
  if (r.code !== 0) return /\bhand-(?:unattested|act-only)\b/.test(text) ? { unreached: "hand" } : { ok: false, answer: refusalOf(r) };
  return { ok: wants.every((w) => text.includes(w)), answer: [...new Set(wants.map((w) => lineOf(text, w)))].join(" · ") || lineOf(text) };
};
/** Where a put landed, as its receipt names it: `layer: working in <bag>`. */
const landing = (put) => `layer: ${put.json?.data?.layer ?? "(unnamed)"} in ${put.json?.data?.bag ?? "(no bag)"}`;
/** Wear a face through the staged custody's unlock door: a switch that refused wears the face it left, and fails the step. */
const wear = (face, all = false) => async (ctx) => {
  const a = await ctx.wear(face);
  const lit = (a?.faceReadings ?? []).filter((f) => f.reading === "opened").length;
  return { ok: a?.held !== false && a?.switchRefused === undefined && a?.wears === face && (!all || lit === 3), answer: JSON.stringify(a) };
};
/** Whether the engineer's daemon wiki reads the word the walk wrote before the export; every caller wears the engineer first, since a daemon wiki reads at its own face's wear. */
const engineerReads = async (ctx) => {
  const got = await ctx.cli(["get", `title=${ENGINEER_WORD}`, "aperture=arc", "json=true"]);
  return got.code === 0 && `${got.stdout}`.includes(ENGINEER_LINE);
};
/** The engineer's wear pours its daemon memory with no count to type: the settled wear reads the word the walk wrote before the export, or fails by name. */
const pourEngineer = async (ctx) => {
  const worn = await wear(1)(ctx);
  if (!worn.ok) return worn;
  return (await engineerReads(ctx)) ? { ok: true, answer: `the engineer's wear poured its daemon memory, which reads ${ENGINEER_WORD}` }
    : { ok: false, answer: `the engineer's word ${ENGINEER_WORD}, written before the re-found, never reached its daemon wiki at the engineer's wear` };
};
const found = cli((ctx) => ["found", "hearth=true", `name=${FACES.steward}`, "chair=dreamnet-kahu-0", `faces=${FACES.engineer},${FACES.referee}`, `root=${ctx.root}`, "skip-build=true", "json=false"], "Next, type:");
/** THE STAND, as the shim's `up` walks it: the vessel stands, then `lares wear pour=true` pours every lit face once, names each off
 *  its sealed pet-name, and rests on face 0, so no `persona new` walks a face the founding sealed. */
const POURED = "pour: the vessel rests on ";
/** A torn pour's own words whole: each face it names, and the indented reasons beneath it. */
export const pourFault = (r) => {
  const said = `${r.stderr}\n${r.stdout}`.split("\n"), torn = said.flatMap((l, at) => /did not land whole/.test(l) ? [l, ...said.slice(at + 1, 1 + at + [...said.slice(at + 1), ""].findIndex((next) => !/^ {2}/.test(next)))] : []);
  return torn.length ? `exit ${r.code}: ${torn.map((l) => l.trim()).join(" | ")}` : refusalOf(r);
};
const up = async (ctx) => {
  const stood = await ctx.up();
  const r = await ctx.cli(["wear", "pour=true", "json=false"]);
  if (r.code !== 0) return { ok: false, answer: `${stood}; ${pourFault(r)}` };
  const text = `${r.stdout}\n${r.stderr}`;
  return { ok: text.includes(POURED), answer: `${stood}; ${lineOf(text, POURED)}` };
};
const down = async (ctx) => ({ ok: true, answer: await ctx.down() });
const hold = cli(["wiki", "hold", "notes", "json=false"]);

const FOUND = "lares found hearth=true name='joshua-fontany' chair='dreamnet-kahu-0' faces='joshua-fontany-engineer,joshua-fontany-referee'";
// The rite's first stand walks #/found by its pointer line; each stand step binds that prose and runs the walk's own act.
const STAND = "''Stand.'' Walk #/found with";
const SC = "staged-custody";
const MEMORY_LINE = "the rite walk wrote this stage meme through the seat";

/** The re-founding has one walk, the runbook's #/found, so the rite names it in prose and these steps bind that prose. */
const REFOUND = "Then walk #/found whole", POURS = "Its `lares up` pours each face the founding sealed";

export const STEPS = Object.freeze([
  { id: "image", prose: "stamps the image at that head", unreached: "image" },

  // Stand.
  { id: "found", prose: STAND, via: SC, expect: "Next, type:", run: found },
  { id: "up", prose: STAND, via: SC, needs: ["found"], expect: "phase → live, then the unlock", run: up },
  { id: "floor-status", fence: "lares vessel floor status", needs: ["up"], expect: "genesis floor", quoted: ["the pin reads the genesis floor"], run: cli(["vessel", "floor", "status", "json=false"], "genesis floor") },
  { id: "unlock-all", prose: STAND, via: SC, needs: ["up"], expect: "wears 1", run: wear(1, true) },
  { id: "wear-steward", prose: "wearing the steward (`lares wear 0`)", via: SC, needs: ["unlock-all"], expect: "wears 0", run: wear(0) },

  // Memory, the engineer's word, another face.
  { id: "memory", prose: "''Memory.''", via: "seat-stdio", needs: ["wear-steward"], expect: "put lands a stage meme; get(aperture=arc) reads it back",
    run: async (ctx) => {
      const text = memeText(MEMORY, MEMORY_LINE);
      const seat = await ctx.seat([
        { name: "put", arguments: { title: MEMORY, text } },
        { name: "get", arguments: { title: MEMORY, aperture: "arc" } },
      ]);
      if (seat.unreached) return seat;
      // The one door answers its whole envelope; the read-back reads the carrier's own field (`meme.text`), never the has line or a slot entry.
      const said = seat.results[1]?.content?.[0]?.text;
      const answered = typeof said === "string" ? JSON.parse(said) : seat.results[1];
      const back = typeof answered?.meme?.text === "string" ? answered.meme.text : "";
      const ok = back.includes(MEMORY_LINE);
      return { ok, answer: ok ? `put → ${JSON.stringify(seat.results[0])}` : `read back → ${Object.keys(answered ?? {}).join(" ")} · meme: ${Object.keys(answered?.meme ?? {}).join(" ")}` };
    } },
  { id: "engineer-word", prose: "''The engineer's word.''", via: SC, needs: ["unlock-all"], expect: "the put lands in the engineer's own daemon wiki and reads back",
    run: async (ctx) => {
      const worn = await ctx.wear(1);
      if (worn?.wears !== 1) return { ok: false, answer: `the engineer never stood worn: ${JSON.stringify(worn)}` };
      const file = ctx.file("engineer-word.mem", memeText(ENGINEER_WORD, ENGINEER_LINE));
      const put = await ctx.cli(["put", `title=${ENGINEER_WORD}`, `file=${file}`, "json=true"]);
      if (put.code !== 0) return { ok: false, answer: refusalOf(put) };
      return (await engineerReads(ctx)) ? { ok: true, answer: landing(put) } : { ok: false, answer: `the engineer's word never read back from ${ENGINEER_WORD}` };
    } },
  { id: "wear-referee", prose: "''Wearing another face.''", via: SC, needs: ["unlock-all"], expect: "wears 2", run: wear(2) },

  // A shared working layer.
  { id: "notes-init", fence: "lares wiki init notes", needs: ["unlock-all"], expect: "status: minted",
    run: async (ctx) => { await ctx.wear(0); return await cli(["wiki", "init", "notes", "json=false"], "minted")(ctx); } },
  { id: "notes-share", fence: "lares wiki share notes write=joshua-fontany-engineer read='joshua-fontany-referee h0'", needs: ["notes-init"], expect: "working layer: wiki notes shares its owner's layer",
    run: cli(["wiki", "share", "notes", `write=${FACES.engineer}`, `read=${FACES.referee} h0`, "json=false"], "working layer: wiki notes shares its owner's layer") },
  { id: "notes-list", fence: "lares wiki share notes list=true", needs: ["notes-share"], expect: "wiki notes:", run: cli(["wiki", "share", "notes", "list=true", "json=false"], "wiki notes:") },
  { id: "two-face-put", prose: "Write from two faces and watch one merged working layer", via: SC, needs: ["notes-share"],
    expect: "layer: working · layer: personal", quoted: ["`layer: working` for a seated writer", "`layer: personal` for the referee"],
    run: async (ctx) => {
      const said = [];
      for (const [face, name, layer] of [[1, "engineer", "layer: working"], [2, "referee", "layer: personal"]]) {
        const worn = await ctx.wear(face);
        if (worn?.wears !== face) return { ok: false, answer: `face ${face} never stood worn: ${JSON.stringify(worn)}` };
        const file = ctx.file(`note-${name}.mem`, memeText(NOTE(name), `the ${name} wrote this page`));
        const put = await ctx.cli(["put", `title=${wikiTitle("notes", NOTE(name))}`, `file=${file}`, "json=true"]);
        said.push(`${name}: ${put.code === 0 ? landing(put) : refusalOf(put)}`);
        if (put.code !== 0 || !landing(put).startsWith(layer)) return { ok: false, answer: said.join(" · ") };
      }
      return { ok: true, answer: said.join(" · ") };
    } },

  // Offer, carry, release, accept.
  { id: "offer", prose: "''Offer, carry, release, accept.''", via: SC, needs: ["unlock-all"], expect: "layer: working, then the offer",
    quoted: ["`layer: working`, the herm's, where every face's edits to house canon rest"],
    run: async (ctx) => {
      const worn = await ctx.wear(1);
      if (worn?.wears !== 1) return { ok: false, answer: `the engineer never stood worn: ${JSON.stringify(worn)}` };
      const file = ctx.file("offered.mem", memeText(OFFERED, "the engineer offers this record to house canon"));
      const put = await ctx.cli(["put", `title=${wikiTitle("herm", OFFERED)}`, `file=${file}`, "json=true"]);
      if (put.code !== 0 || !landing(put).startsWith("layer: working")) return { ok: false, answer: `put: ${put.code === 0 ? landing(put) : refusalOf(put)}` };
      const offer = await ctx.cli(["meme", "offer", OFFERED, "bag=lararium", "json=false"]);
      return { ok: offer.code === 0, answer: `${landing(put)} · ${offer.code === 0 ? lineOf(`${offer.stdout}\n${offer.stderr}`, "offer") : refusalOf(offer)}` };
    } },
  { id: "carry", prose: "Wearing the steward (`lares wear 0`, no route asked)", via: SC, needs: ["offer"], expect: "the offer shows; the checkout carries it; the offer reads carried and canon holds the bytes",
    run: async (ctx) => {
      const worn = await ctx.wear(0);
      if (worn?.wears !== 0) return { ok: false, answer: `the steward never stood worn: ${JSON.stringify(worn)}` };
      const list = await ctx.cli(["meme", "offer", "show", "bag=lararium", "json=true"]);
      const cid = /"cid"\s*:\s*"([^"]+)"/.exec(list.stdout)?.[1];
      if (list.code !== 0 || !cid) return { ok: false, answer: `meme offer show: ${list.code === 0 ? "names no offer" : refusalOf(list)}` };
      // The carry: the steward reads the offered page out whole and writes it into the checkout's `bags/` (the scratch root's own copy, where this walk's canon source stands), then canon holds them and the offer reads `carried`.
      const read = await ctx.cli(["get", `title=${wikiTitle("herm", OFFERED)}`, "aperture=arc", "json=true"]);
      const text = read.code === 0 ? wholeText(read.stdout) : "";
      if (!text) return { ok: false, answer: `the offered page reads back no whole text: ${refusalOf(read)}` };
      const at = join(ctx.root, "bags", "lararium", OFFERED.replace(/^lar:\/\/\//, "") + ".mem");
      mkdirSync(dirname(at), { recursive: true });
      writeFileSync(at, text);
      execFileSync("git", ["-C", ctx.root, "add", at]);   // the floor lists canon as git tracks it
      // THE SETTLE DOOR holds until the vessel's canon source has followed this write: the daemon's floor entry names a floor whose
      // record index carries the offered record at the bytes just written. The entry's change event ends the hold; no clock does.
      const settled = await ctx.cli(["vessel", "floor", "status", `title=${OFFERED}`, `file=${at}`, "json=true"]);
      if (settled.code !== 0) return { ok: false, answer: `the settle door: ${refusalOf(settled)}` };
      const shown = await ctx.cli(["meme", "offer", "show", cid, "json=true"]);
      // The lararium wiki stacks canon and never the herm's working copy, so these words come from canon alone.
      const got = await ctx.cli(["get", `title=${wikiTitle("lararium", OFFERED)}`, "aperture=arc", "json=false"]);
      const carried = shown.code === 0 && /\bcarried\b/.test(shown.stdout);
      const holds = got.code === 0 && got.stdout.includes("the engineer offers this record to house canon");
      return carried && holds
        ? { ok: true, answer: `offer ${cid.slice(0, 16)}… reads carried; canon holds the offered text on floor ${(/"floor"\s*:\s*"([^"]+)"/.exec(settled.stdout)?.[1] ?? "?").slice(0, 16)}…` }
        : { ok: false, answer: `after the carry the offer reads ${carried ? "carried" : "open"}; canon ${holds ? "holds" : "lacks"} the offered text${holds ? "" : ` (${refusalOf(got)})`}` };
    } },
  { id: "release-cut", fence: "lares nexus release floor.json cut=true", needs: ["wear-steward"], expect: "the manifest cuts from the checkout",
    run: cli((ctx) => ["nexus", "release", ctx.path("floor.json"), "cut=true", "json=false"]) },
  { id: "promote-open", fence: "lares nexus approve open floor.json purpose=floor-release surface=floor-release class=high-impact out=approval.json", via: SC, needs: ["release-cut"],
    expect: "ok — 1 of 1 seats", quoted: ["ok — 1 of 1 seats"],
    run: cli((ctx) => ["nexus", "approve", "open", ctx.path("floor.json"), "purpose=floor-release", "surface=floor-release", "class=high-impact", `out=${ctx.path("approval.json")}`, "json=false"], "1 of 1 seats") },
  { id: "release-land", fence: "lares nexus release floor.json approval=approval.json", needs: ["promote-open"], expect: "the release lands on the publication board",
    run: cli((ctx) => ["nexus", "release", ctx.path("floor.json"), `approval=${ctx.path("approval.json")}`, "json=false"]) },
  { id: "floor-accept", prose: "Then `lares vessel floor accept`", needs: ["release-land"], expect: "the pin walks to the release", run: cli(["vessel", "floor", "accept", "yes=true", "json=false"]) },

  { id: "browser", prose: "''A browser crosses in.''", unreached: "browser" },

  // Carry across a re-founding.
  { id: "hold-wear-referee", fence: "lares wear 2", via: SC, needs: ["unlock-all"], expect: "wears 2", run: wear(2) },
  { id: "hold-referee", fence: "lares wiki hold notes", needs: ["hold-wear-referee", "notes-share"], run: hold },
  { id: "hold-wear-steward", fence: "lares wear 0", via: SC, needs: ["unlock-all"], expect: "wears 0", run: wear(0) },
  { id: "hold-steward", fence: "lares wiki hold notes", nth: 1, needs: ["hold-wear-steward", "notes-share"], run: hold },
  { id: "down-to-refound", prose: REFOUND, needs: ["unlock-all"], expect: "the vessel stops", run: down },
  { id: "reset", prose: REFOUND, unreached: "host-shim", standIn: true, needs: ["down-to-refound"] },
  { id: "refound", prose: REFOUND, via: SC, needs: ["reset"], expect: "Next, type:", run: found },
  { id: "up-refounded", prose: POURS, via: SC, needs: ["refound"], expect: "phase → live, then the unlock", run: up },
  { id: "pour-wear-steward", prose: POURS, via: SC, needs: ["up-refounded"], expect: "wears 0", run: wear(0) },
  { id: "pour-wear-engineer", prose: POURS, via: SC, needs: ["up-refounded"], run: pourEngineer },
  { id: "pour-wear-referee", prose: POURS, via: SC, needs: ["up-refounded"], expect: "wears 2", run: wear(2) },

  // The read-backs.
  { id: "read-back", prose: "Read back per face", via: SC, needs: ["pour-wear-referee", "two-face-put", "memory", "carry"], expect: "each face reads its own page of the shared wiki, the steward its memory, and the floor the carried page",
    run: async (ctx) => {
      const said = [];
      for (const [face, name] of [[1, "engineer"], [2, "referee"]]) {
        const worn = await ctx.wear(face);
        if (worn?.wears !== face) return { ok: false, answer: `face ${face} never stood worn: ${JSON.stringify(worn)}` };
        const got = await ctx.cli(["get", `title=${NOTE(name).replace("lar:///", "lar://notes/")}`, "meme=true", "aperture=arc", "json=false"]);
        const ok = got.code === 0 && got.stdout.includes(`the ${name} wrote this page`);
        said.push(`${name}: ${ok ? "its page reads back" : refusalOf(got)}`);
        if (!ok) return { ok: false, answer: said.join(" · ") };
      }
      // The memory the seat wrote rode the steward's own folder, and the page carried into the checkout's canon rides the new floor.
      const worn = await ctx.wear(0);
      if (worn?.wears !== 0) return { ok: false, answer: `the steward never stood worn: ${JSON.stringify(worn)}` };
      for (const [what, title, words] of [["the steward's memory", MEMORY, MEMORY_LINE], ["the carried canon page", wikiTitle("lararium", OFFERED), "the engineer offers this record to house canon"]]) {
        const got = await ctx.cli(["get", `title=${title}`, "aperture=arc", "json=false"]);
        const ok = got.code === 0 && got.stdout.includes(words);
        said.push(`${what}: ${ok ? "reads back" : refusalOf(got)}`);
        if (!ok) return { ok: false, answer: said.join(" · ") };
      }
      return { ok: true, answer: said.join(" · ") };
    } },
  { id: "pour-again", prose: "A final wear pours nothing.", needs: ["pour-wear-referee"], expect: "the engineer's daemon wiki still reads its word, and the referee wears again",
    run: async (ctx) => {
      // The engineer's word rode its tree across the re-founding: worn again, its daemon wiki must still read it.
      const worn = await ctx.wear(1);
      if (worn?.wears !== 1) return { ok: false, answer: `the engineer never stood worn: ${JSON.stringify(worn)}` };
      if (!(await engineerReads(ctx))) return { ok: false, answer: `at the engineer's wear again its daemon wiki never reads ${ENGINEER_WORD}` };
      const back = await ctx.wear(2);
      return back?.wears === 2 ? { ok: true, answer: `the engineer's daemon wiki reads ${ENGINEER_WORD}; the referee wears again` } : { ok: false, answer: `the referee never stood worn: ${JSON.stringify(back)}` };
    } },
  { id: "pin-at-genesis", prose: "''The floor pin starts again at genesis.''", needs: ["up-refounded"], expect: "pinSource: genesis · board: absent",
    quoted: ["`pinSource: genesis`, `board: absent`"],
    run: async (ctx) => {
      const r = await ctx.cli(["vessel", "floor", "status", "json=true"]);
      const pin = /"pinSource"\s*:\s*"([^"]+)"/.exec(r.stdout)?.[1];
      const board = /"board"\s*:\s*"([^"]+)"/.exec(r.stdout)?.[1];
      return { ok: r.code === 0 && pin === "genesis" && board === "absent", answer: `pinSource: ${pin} · board: ${board}` };
    } },
]);
