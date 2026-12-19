// roll-lib — the shared hands of the burn rolls (tools/burn-rolls/*.mjs).
//
// A roll reads the live house through `lares` doors alone, lists exact titles and recipes, and walks each delete's law dry
// (`mu=overview` lands nothing). A burn first prints the git heads that hold each record's restore (git carries the ashes:
// `git -C <root> show <head>:<path>` reads a burned record back), refuses while a root's working tree carries an uncommitted
// change to a rolled record's file (the sitting's lock commits it first), then deletes under each record's own base (a record
// that moved answers `conflict` and stays), and reads every rolled title back until each answers absent. No clock decides:
// the base hashes and the git heads gate each act.

import { execFile, execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

/** The host house root: LARES_HOUSE, else the operator's `~/.lares`. */
export const HOUSE = process.env["LARES_HOUSE"] || join(homedir(), ".lares");
/** The checkout this roll runs from (its `git grep` reads the code's citations). */
export const CHECKOUT = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();

/** Parse `--dry` (the default) or `--burn`; any other word refuses. */
export function modeOf(argv, usage) {
  const words = argv.slice(2);
  const bad = words.filter((w) => !["--dry", "--burn", "--help"].includes(w));
  if (words.includes("--help") || bad.length > 0) {
    process.stderr.write(`${usage}\n`);
    process.exit(bad.length > 0 ? 2 : 0);
  }
  return words.includes("--burn") ? "burn" : "dry";
}

/** One `lares` call, stdin closed, the answer's stdout and exit code. */
export function lares(args) {
  return new Promise((resolve) => {
    const child = execFile("lares", args, { encoding: "utf8", maxBuffer: 256 << 20 }, (err, stdout, stderr) => {
      resolve({ code: err ? (typeof err.code === "number" ? err.code : 1) : 0, stdout, stderr });
    });
    child.stdin?.end();
  });
}

/** A machine answer (`mu=sword`) parsed, or null where the door printed none. */
export async function sword(args) {
  const got = await lares([...args, "mu=sword"]);
  try { return JSON.parse(got.stdout); } catch { return { ok: false, error: { code: "unparsed", message: (got.stderr || got.stdout).trim().slice(0, 400) } }; }
}

/** Every title a filter answers in one recipe, all pages walked. */
export async function titlesOf(recipe, filter) {
  const j = await sword(["get", `filter=${filter}`, `recipe=${recipe}`, "all=true"]);
  if (!j.ok) throw new Error(`filter ${filter} in ${recipe} refused: ${JSON.stringify(j.error)}`);
  if (j.data.next !== null) throw new Error(`filter ${filter} in ${recipe} left pages unread`);
  return { titles: j.data.titles, face: j.data.face };
}

/** One record read whole: its fields, hash and layer; null where the title reads absent. */
export async function recordOf(title, recipe, bag) {
  const j = await sword(["get", `title=${title}`, `recipe=${recipe}`, ...(bag ? [`bag=${bag}`] : [])]);
  if (!j.ok) {
    if (j.error?.code === "not-found") return null;
    throw new Error(`read ${title} (${recipe}${bag ? ` ${bag}` : ""}) refused: ${JSON.stringify(j.error)}`);
  }
  const t = j.data.tiddler;
  return { title, recipe, bag: t.bag, position: t.position, hash: t.hash, fields: t.fields };
}

/** Run `fn` over `items`, `width` at a time, answers kept in order. */
export async function pool(items, width, fn) {
  const out = new Array(items.length);
  let next = 0;
  const lane = async () => { while (next < items.length) { const i = next++; out[i] = await fn(items[i], i); } };
  await Promise.all(Array.from({ length: Math.min(width, items.length) }, lane));
  return out;
}

/** The text lens's `key: value` lines, JSON values parsed where they parse. */
function linesOf(text) {
  const out = {};
  for (const line of text.split("\n")) {
    const m = /^([a-zA-Z]+): (.*)$/.exec(line);
    if (!m) continue;
    try { out[m[1]] = JSON.parse(m[2]); } catch { out[m[1]] = m[2]; }
  }
  return out;
}

/** Walk one delete's law dry (`mu=overview`): the titles it would move, or the refusal it names. Lands nothing. */
export async function dryDelete(args) {
  const got = await lares(["delete", ...args, "mu=overview"]);
  const said = linesOf(got.stdout);
  if (said["dry"] === "summary" && said["decision"] === "removed") return { ok: true, moves: said["retracted"] ?? [], mode: said["mode"], acts: said["consequence"]?.acts ?? [] };
  return { ok: false, refusal: (got.stderr || got.stdout).trim().split("\n")[0].slice(0, 400) };
}

/** Land one delete (`mu=sword`): the titles it moved, or the refusal it names. */
export async function liveDelete(args) {
  const j = await sword(["delete", ...args]);
  if (j.ok && j.data?.decision === "removed") return { ok: true, moves: j.data.retracted ?? [], mode: j.data.mode };
  return { ok: false, refusal: JSON.stringify(j.error ?? j.data).slice(0, 400) };
}

/** The face label a door answer's `face` index names (`lares persona list`: `h<N>  <label>`). */
export async function faceLabelOf(index) {
  const got = await lares(["persona", "list"]);
  const m = new RegExp(`^\\s*h${index}\\s+(\\S+)`, "m").exec(got.stdout);
  if (!m) throw new Error(`no persona answers h${index}`);
  return m[1];
}

/** A git root's HEAD and whether its tree stands clean, read before any burn. */
export function headOf(root) {
  const git = (...a) => execFileSync("git", ["-C", root, ...a], { encoding: "utf8" }).trim();
  return { root, head: git("rev-parse", "HEAD"), dirty: git("status", "--porcelain").split("\n").filter(Boolean).length };
}

/**
 * Every lar: path the checkout's tracked files cite, as exact tokens: `ha.ka.ba/…` paths (slot cut off), and the
 * `<pet>/<tail>` forms a comment cites with the shrine prefix dropped. A title whose token stands here stays off the roll.
 */
export function citedTokens(pattern) {
  let raw = "";
  try { raw = execFileSync("git", ["-C", CHECKOUT, "grep", "-ohE", pattern], { encoding: "utf8", maxBuffer: 256 << 20 }); } catch { raw = ""; }
  const out = new Set();
  for (let tok of raw.split("\n")) {
    tok = tok.replace(/#.*$/, "").replace(/[./-]+$/, "");
    if (tok) out.add(tok);
  }
  return out;
}

/** Where `lar:///ha.ka.ba/…` names a title, the path after the scheme with its slot cut off. */
export const pathOf = (title) => title.replace(/^lar:\/\/[^/]*\//, "").replace(/#.*$/, "");

/** The title a record file states in its own bytes (`title: …` in a `.tid` or `.meta`, `title = "…"` in a `.mem`'s meta), or null. */
function statedTitle(text) {
  const m = /^title\s*(?::\s*(.+?)|=\s*"(.+?)")\s*$/m.exec(text);
  return m ? (m[1] ?? m[2]) : null;
}

/**
 * GIT MUST HOLD THE BYTES BEFORE THE BURN MOVES THEM. Each working-tree change under `root` (`git status`) whose file states a
 * rolled title (read from the working file, or from HEAD where the change deleted it), or whose path `paths` names (relative
 * to the root or absolute), answers one line: the record's restore would not sit at HEAD.
 */
export function uncommittedRolled(root, titles, paths = []) {
  const want = new Set(titles);
  const named = new Set(paths.map((p) => (p.startsWith(`${root}/`) ? p.slice(root.length + 1) : p)));
  const raw = execFileSync("git", ["-C", root, "status", "--porcelain", "-z", "--untracked-files=all"], { encoding: "utf8", maxBuffer: 256 << 20 });
  const out = [];
  const entries = raw.split("\0");
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (e.length < 4) continue;
    const code = e.slice(0, 2), path = e.slice(3);
    if (code[0] === "R" || code[0] === "C") i++; // the rename's source path rides as the next entry
    let title = null;
    try {
      const abs = join(root, path);
      const text = existsSync(abs) ? readFileSync(abs, "utf8") : execFileSync("git", ["-C", root, "show", `HEAD:${path}`], { encoding: "utf8", maxBuffer: 256 << 20, stdio: ["ignore", "pipe", "ignore"] });
      title = statedTitle(text);
    } catch { title = null; }
    if (named.has(path) || (title !== null && want.has(title))) out.push({ root, path, code: code.trim(), title });
  }
  return out;
}

/**
 * The gate every burn passes after its restore heads print: where any root carries an uncommitted change to a rolled record's
 * file, the burn refuses and names each, and the sitting's lock commits them (`lares vault lock` closes the sitting; its seam
 * commits each pool as it stands, `lar:///pool.closes.the-sitting/lock`, `lar:///workspace.closes.the-sitting/lock`). The roll
 * writes no commit of its own. Answers true where every root stands clear.
 */
export function gitHoldsTheBytes(heads, titles, paths = []) {
  const dirty = heads.flatMap((h) => uncommittedRolled(h.root, titles, paths));
  if (dirty.length === 0) return true;
  say("REFUSED: git does not yet hold every rolled record's bytes", [
    ...dirty.map((d) => `uncommitted ${d.code}  ${d.root}/${d.path}${d.title ? `  (${d.title})` : ""}`),
    "the sitting's lock commits them: `lares vault lock` (the seam commits each pool as it stands), `lares wear` to stand again, then rerun this roll",
  ]);
  return false;
}

/** The restore heads' lines: each root's HEAD, and the read-back road for a burned record. */
export function sayHeads(heads) {
  say("restore heads (read before any burn; git carries the ashes)", [
    ...heads.map((h) => `git -C ${h.root} rev-parse HEAD  ->  ${h.head}  (${h.dirty} paths dirty)`),
    "a burned record reads back: git -C <root> show <head>:<path>  (its path from git -C <root> ls-tree -r --name-only <head>)",
  ]);
}

/** Print a heading and its lines. */
export function say(head, lines = []) {
  process.stdout.write(`\n== ${head}\n`);
  for (const l of lines) process.stdout.write(`  ${l}\n`);
}

/** The checkout's citation of a title, or null: its exact `ha.ka.ba/…` path stands in a tracked file. */
let citedOnce = null;
export function citeOf(title) {
  if (citedOnce === null) citedOnce = citedTokens("ha\\.ka\\.ba/[A-Za-z0-9._/#%$-]+");
  const path = pathOf(title);
  return citedOnce.has(path) ? `the checkout cites ${path}` : null;
}

/**
 * THE DIRECT ROAD, shared by every roll that deletes by hand: `groups` hold acts (`{ title, slots }`, a root leaving with its
 * slots by `family=true`), each walked dry under its base; an act refused dry, or one that would move a title off the roll,
 * holds. `off` names each title the roll leaves standing, with its reason. On `--burn`: the restore heads (`heads`, git roots
 * read before anything moves), the gate that git holds every rolled record's bytes, each delete against a fresh read under its
 * base, and the read-back at 0.
 * Answers the exit code.
 */
export async function directRoll({ roll, mode, groups, off = [], heads = [], counts = [] }) {
  for (const g of groups) {
    const rolled = new Set(g.acts.flatMap((a) => [a.title, ...(a.slots ?? [])]));
    const walked = await pool(g.acts, 6, async (a) => {
      const rec = await recordOf(a.title, g.recipe);
      if (rec === null) return { ...a, slots: a.slots ?? [], rec, dry: { ok: false, refusal: "absent" } };
      const fam = (a.slots ?? []).length > 0 || a.family === true;
      return { ...a, slots: a.slots ?? [], rec, dry: await dryDelete([`title=${a.title}`, `recipe=${g.recipe}`, ...(fam ? ["family=true"] : []), `base=${rec.hash}`]) };
    });
    g.refused = walked.filter((w) => !w.dry.ok || w.dry.moves.some((t) => !rolled.has(t)) || [w.title, ...w.slots].some((t) => !w.dry.moves.includes(t)));
    g.ready = walked.filter((w) => !g.refused.includes(w));
    say(`${g.name} · recipe=${g.recipe}`, [
      `${g.ready.length} acts ready moving ${g.ready.reduce((n, w) => n + w.dry.moves.length, 0)} titles · ${g.refused.length} acts refused dry`,
      ...g.ready.map((w) => `roll  ${w.title}${w.slots.length ? `  (+${w.slots.length} slots in its family)` : ""}${w.note ? `  — ${w.note}` : ""}`),
      ...g.refused.map((w) => `HOLD  ${w.title}  ${w.dry.ok ? `moves ${JSON.stringify(w.dry.moves)}` : w.dry.refusal}`),
    ]);
  }
  say("off the roll", off.map((o) => `${o.recipe ?? ""}  ${o.title}  — ${o.why}`));
  const total = groups.reduce((n, g) => n + g.ready.reduce((m, w) => m + w.dry.moves.length, 0), 0);
  say("counts", [...counts, ...groups.map((g) => `${g.name}: ${g.ready.reduce((m, w) => m + w.dry.moves.length, 0)} titles roll · ${g.refused.length} acts held dry`), `off the roll: ${off.length}`, `total rolled: ${total}`]);
  if (mode === "dry" || total === 0) { say(mode === "dry" ? "dry" : "burn", [mode === "dry" ? "nothing landed; `--burn` runs this roll" : "nothing to burn"]); return 0; }

  const restore = heads.map(headOf);
  sayHeads(restore);
  if (!gitHoldsTheBytes(restore, groups.flatMap((g) => g.ready.flatMap((w) => w.dry.moves)))) return 1;
  let landed = 0, gone = 0;
  const failed = [];
  for (const g of groups) {
    for (const w of g.ready) {
      const now = await recordOf(w.title, g.recipe);
      if (now === null) { gone += w.dry.moves.length; continue; }
      const fam = w.slots.length > 0 || w.family === true;
      const got = await liveDelete([`title=${w.title}`, `recipe=${g.recipe}`, ...(fam ? ["family=true"] : []), `base=${now.hash}`]);
      if (got.ok) landed += got.moves.length; else failed.push(`${g.recipe}  ${w.title}  ${got.refusal}`);
    }
  }
  const standing = [];
  for (const g of groups) for (const w of g.ready) for (const t of w.dry.moves) if ((await recordOf(t, g.recipe)) !== null) standing.push(`${g.recipe}  ${t}`);
  say("burn", [
    `${landed} titles removed · ${gone} already gone · ${failed.length} acts refused · ${standing.length} rolled titles still read (the read-back wants 0)`,
    ...failed.map((f) => `REFUSED  ${f}`), ...standing.map((s) => `STANDS   ${s}`),
  ]);
  return failed.length + standing.length === 0 ? 0 : 1;
}
