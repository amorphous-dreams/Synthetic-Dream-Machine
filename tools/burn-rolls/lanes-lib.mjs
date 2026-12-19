// lanes-lib — the git reads the sawdust rolls judge by (tools/burn-rolls/*.mjs): which bench landed, where a head sits in
// develop's ancestry, and which spirit stream's lane hummed and landed. No clock decides: git ancestry and the merge history
// develop carries answer every question here; a record's stamps never enter a verdict.
//
// A bench LANDED where its remote tip stands inside origin/develop, or, where origin no longer holds the branch, where a merge
// in develop's history names it (a merge subject `Merge … '[origin/]bench/<pet>/<bearing>' …`). A bench origin holds outside
// develop stands OPEN. A bench neither origin nor develop's merges know stands UNKNOWN, and anything naming it stays.

import { execFileSync } from "node:child_process";
import { CHECKOUT, titlesOf, recordOf, sword } from "./roll-lib.mjs";

/** One git read in the checkout; null where git refuses. */
export function git(...args) {
  try { return execFileSync("git", ["-C", CHECKOUT, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 256 << 20 }).trim(); } catch { return null; }
}
const isAncestor = (a, b) => { try { execFileSync("git", ["-C", CHECKOUT, "merge-base", "--is-ancestor", a, b], { stdio: "ignore" }); return true; } catch { return false; } };

/** The trunk the rolls judge against, named once with its head, so every dry prints what it read. */
export const TRUNK = "origin/develop";
export function trunkLine() {
  return `${TRUNK} reads ${git("log", "-1", "--format=%h %s", TRUNK) ?? "unresolved"} (run \`git fetch origin\` first; the roll never fetches)`;
}

// develop's first-parent chain, oldest first: a head's position reads as the first chain commit that holds it.
let chain = null;
function chainOf() {
  if (chain === null) chain = (git("rev-list", "--first-parent", "--reverse", TRUNK) ?? "").split("\n").filter(Boolean);
  return chain;
}
const posCache = new Map();
/** The index on develop's first-parent chain of the first commit that holds `rev`; null where develop never took it. */
export function positionOf(rev) {
  const sha = git("rev-parse", "--verify", "-q", `${rev}^{commit}`);
  if (!sha) return null;
  if (posCache.has(sha)) return posCache.get(sha);
  const c = chainOf();
  let pos = null;
  if (c.length > 0 && isAncestor(sha, c[c.length - 1])) {
    let lo = 0, hi = c.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (isAncestor(sha, c[mid])) hi = mid; else lo = mid + 1; }
    pos = lo;
  }
  posCache.set(sha, pos);
  return pos;
}

// The bench census: origin's refs and develop's merge history, read once.
let census = null;
function censusOf() {
  if (census !== null) return census;
  const remote = new Map();
  for (const line of (git("for-each-ref", "--format=%(objectname) %(refname:short)", "refs/remotes/origin/bench", "refs/remotes/origin/crest") ?? "").split("\n")) {
    const [sha, ref] = line.split(" ");
    if (sha && ref) remote.set(ref.replace(/^origin\//, ""), sha);
  }
  const merged = new Map();
  for (const line of (git("log", TRUNK, "--merges", "--format=%H %s") ?? "").split("\n")) {
    const sha = line.slice(0, 40);
    for (const m of line.slice(41).matchAll(/'(?:origin\/)?((?:bench|crest)\/[^']+)'/g)) if (!merged.has(m[1])) merged.set(m[1], sha);
  }
  census = { remote, merged };
  return census;
}

/** A bench's state: `landed` (with the chain position it landed at), `open` (origin holds it outside develop), or `unknown`. */
export function benchOf(branch) {
  const { remote, merged } = censusOf();
  const tip = remote.get(branch);
  if (tip !== undefined) {
    const pos = positionOf(tip);
    return pos === null ? { branch, state: "open", tip } : { branch, state: "landed", tip, pos };
  }
  const merge = merged.get(branch);
  if (merge !== undefined) return { branch, state: "landed", tip: null, pos: positionOf(merge), by: merge };
  return { branch, state: "unknown", tip: null };
}

/** Every bench name origin or develop's merges know for one pet. */
export function benchesOfPet(pet) {
  const { remote, merged } = censusOf();
  return [...new Set([...remote.keys(), ...merged.keys()])].filter((b) => b.startsWith(`bench/${pet}/`));
}
/** A bearing folded for matching: a leading `the-` or `<pet>.` dropped, every `.` and `-` gone (`the-tests.type-true` ~ `tests.type.true`). */
const foldOf = (pet, name) => name.replace(/^the-/, "").replace(new RegExp(`^${pet.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\.`), "").replace(/[.-]/g, "");

/** Every pet with a bench origin still holds outside develop: a lane of that pet stays open. */
export function openPets() {
  const out = new Set();
  for (const ref of censusOf().remote.keys()) if (ref.startsWith("bench/") && benchOf(ref).state === "open") out.add(ref.split("/")[1]);
  return out;
}

/** The gem lines a text carries (`gem:` after an optional bullet), as talos-burn.ts `gemsOf` reads them. */
export function gemsOf(text) {
  const out = [];
  for (const line of String(text ?? "").split("\n")) { const m = /^[ \t]*(?:[*#]+[ \t]*)?gem:[ \t]*(\S.*)$/i.exec(line); if (m) out.push(m[1].trim()); }
  return out;
}

const SHRINE = "lar:///ha.ka.ba/shrine/spirit/";
/** A stream name: a three-term bearing (`iris.arm.wakes`, `the-tests.type-true`); `ah`, `msg`, `course` and the rest never read as one. */
const STREAM_NAME = /^[a-z0-9-]+\.[a-z0-9-]+\.[a-z0-9-]+$/;
const FIELDS = "title,breath,bearing,text,msg-to,branch,head";

/**
 * Every stream a pet's shrine holds in one recipe, with its children (`<stream>/ah/<id>`) and slots (`<stream>#/…`), and the
 * lane verdict: `landed` where the lane hummed (the stream's own breath reads `hum`, or a child breathes `hum`), every bench
 * the stream names landed (`bench/<pet>/<name>` by its own name, and every `bench/<pet>/…` token its text or its children's
 * text carries), and every gem line it carries already stands in `memory/gems/<pet>`. Otherwise `stays`, with the reason.
 */
export async function lanesOf(pet, recipe, gemHome) {
  const j = await sword(["get", `filter=[prefix[${SHRINE}${pet}/]]`, `recipe=${recipe}`, `fields=${FIELDS}`, "all=true"]);
  if (!j.ok) throw new Error(`shrine ${pet} in ${recipe} refused: ${JSON.stringify(j.error)}`);
  const entries = j.data.entries;
  const base = `${SHRINE}${pet}/`;
  const streams = new Map();
  for (const e of entries) {
    const rest = e.title.slice(base.length);
    const name = rest.split(/[/#]/)[0];
    if (!STREAM_NAME.test(name)) continue;
    const s = streams.get(name) ?? { pet, name, recipe, title: `${base}${name}`, root: null, children: [], slots: [] };
    if (rest === name) s.root = e;
    else if (rest.startsWith(`${name}#`)) s.slots.push(e);
    else if (rest.startsWith(`${name}/ah/`)) s.children.push(e);
    else s.children.push(e);
    streams.set(name, s);
  }
  const gemText = String(gemHome ?? "");
  const out = [];
  for (const s of streams.values()) {
    const all = [s.root, ...s.children].filter(Boolean);
    const texts = all.map((e) => String(e.fields.text ?? ""));
    const hummed = all.some((e) => e.fields.breath === "hum");
    const names = new Set();
    const own = `bench/${pet}/${s.name}`;
    if (benchOf(own).state !== "unknown") names.add(own);
    else for (const b of benchesOfPet(pet)) if (foldOf(pet, b.slice(own.length - s.name.length)) === foldOf(pet, s.name)) names.add(b);
    const esc = pet.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    for (const t of texts) for (const m of t.matchAll(new RegExp(`bench/${esc}/[A-Za-z0-9._-]+`, "g"))) names.add(m[0].replace(/[.-]+$/, ""));
    for (const slot of s.slots) if (slot.fields.branch) names.add(String(slot.fields.branch));
    const benches = [...names].map(benchOf);
    const gems = texts.flatMap(gemsOf).filter((g) => !gemText.includes(g));
    let why = null;
    if (s.root === null && s.children.length === 0) why = "only slots stand (the crest roll reads bench slots)";
    else if (benches.length === 0) why = "names no bench git knows";
    else if (benches.some((b) => b.state === "open")) why = `bench open: ${benches.filter((b) => b.state === "open").map((b) => b.branch).join(" ")}`;
    else if (benches.some((b) => b.state === "unknown")) why = `bench unknown to origin and develop: ${benches.filter((b) => b.state === "unknown").map((b) => b.branch).join(" ")}`;
    else if (!hummed) why = `landed, never hummed (breath ${s.root?.fields.breath ?? "-"}): the hum owes its fold first`;
    else if (gems.length > 0) why = `${gems.length} gem line(s) stand unlifted in memory/gems/${pet}`;
    out.push({ ...s, hummed, benches, gems, verdict: why === null ? "landed" : "stays", why });
  }
  return out.sort((a, b) => a.title.localeCompare(b.title));
}

/** Every spirit pet a recipe's shrine holds a record for. */
export async function petsOf(recipe) {
  const { titles } = await titlesOf(recipe, `[prefix[${SHRINE}]]`);
  return [...new Set(titles.map((t) => t.slice(SHRINE.length).split(/[/#]/)[0]))].sort();
}

/** A pet's gem home text (`memory/gems/<pet>`), empty where none stands. */
export async function gemHomeOf(pet) {
  const r = await recordOf(`lar:///ha.ka.ba/memory/gems/${pet}`, "default");
  return r === null ? "" : String(r.fields.text ?? "");
}
