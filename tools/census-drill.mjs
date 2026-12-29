#!/usr/bin/env node
// census-drill — road 13b's census drill, the QA proof of a restore at one revision: read two houses (`--old`, the house a keep read, and
// `--new`, the brand-new house its cloned trees founded) and answer `par`, or name every difference, per class, as missing (the
// kept house holds it, the new one does not), changed (both hold it, the bytes differ) or extra (the new house holds it,
// and neither the kept house nor the new house's own founding does).
//
// WHERE IT READS FROM: THE HOUSE'S OWN READ DOORS. Every meme, index entry and plain record comes back through the
// `lares` CLI (`persona list`, `vessel roster`, `wiki status`, `meme list`, `get filter=…`, and `get title=…` for a record too large
// for one filter page), the doors a person reads
// with. So it reads the store through the gate every face reads through, and never parses a store format (the house
// promises its doors, never its layout). Two classes and each face's relation stand behind no read door, and those it reads from the house's own files, through the house's
// own parser: each face's relation (`config/face-labels/<F>.json`, the label the vessel writes where a face stands), the share entries (`config/share.tid`, the person's hand door, which wins at boot; parsed by `@lararium/mesh`),
// and the kāpae shadows (`<root>/{faces,realms}/**/*.kapae`, the marker the mirror writes where a raised kāpae stands; no verb lists
// them).
//
// WHAT IT READS, for the face the house WEARS (a census reads one worn face; wear each face in turn for the others):
//   memes   every root each recipe the face reads lists (`default` is its daemon wiki), keyed `<recipe> <uri>`, valued by
//           `canonicalHash`; a bag the listing names unreached reads as its own entry, so an asymmetry in reach reads red;
//   index   the `stage/index` entries of the daemon wiki: title -> description;
//   plain   each non-system record of the daemon wiki carrying no `uri-path`, outside the house plumbing (`PLAIN_FILTER`):
//           `default <title>` -> sha256(text) (`get filter=…` answers the daemon recipe alone in this phase);
//   kapae   each kāpae shadow under the projections: `<layer> <title>`, the face relation in the layer named by pet-name;
// and house-wide:
//   shares  each share entry: `<kind> <slug>` -> owner, readers and writers by pet-name;
//   wikis   each wiki the catalog lists (`wiki status`): slug -> kind, so a wiki that holds no page still reads, and a restore that
//           leaves one behind reads red by name.
//
// WHAT MAY DIFFER, BY NAME (`MAY_DIFFER`): what a founding re-mints and a restore never carries. The census records the face
// relations under `allowed` so a person sees them; nothing there decides the verdict.
//
// USAGE
//   node tools/census-drill.mjs --old <root|census.json> --new <root|census.json> [--old-port N] [--new-port N]
//                               [--base <census.json>] [--json] [--out <receipt.json>] [--lares <cmd>]
//       both houses standing (or a census taken earlier on either side): census each, then compare.
//   node tools/census-drill.mjs census --root <LAR_ROOT> [--port N] [--label L] [--out <census.json>] [--lares <cmd>]
//       one reading of the standing house's worn face, for a rite where the two houses never stand at once.
//   node tools/census-drill.mjs compare --old <census.json>... --new <census.json>... [--base <census.json>...] [--json] [--out F]
//       several readings per side merge by face pet-name (one census per worn face); one flag takes every path after it
//       up to the next flag, so `--old old-*.json` reads each face the glob names, and a path no flag takes refuses.
//   node tools/census-drill.mjs pages <get line>
//       the built CLI's pager: every page of a listing through the CLI's own door client, in one process, joined.
// `--lares <cmd>` names the CLI to call (a host shim, e.g. `lares`); by default the built CLI under this checkout, with
// LAR_ROOT (and LAR_PORT where named) set to the house read. `--base` is a census of the new house taken after its founding
// and seed and before the pour: its entries leave `extra`, so a red never hides behind the new house's own genesis. Both houses
// stand at one revision, so every `changed` and `missing` entry reads red: a working copy that lands as plain canon is a loss.
// THE RITE'S ORDER: the kept house goes down before the new one stands (one image tag, one port), so take its census
// with `census --out` while it stands and hand that file to `--old` afterwards.
// Exit: 0 par · 1 red · 2 a usage error or a door that would not read.
import { wikiTitle } from "../packages/lararium-mesh/src/wiki-title.ts";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const CENSUS_SCHEMA = "lar-census";
export const RECEIPT_SCHEMA = "lar-census-compare";
/**
 * The plain records a census reads: non-system, no `uri-path` (a meme reads in `memes`, its slot records `<uri>#/…` under its
 * root's hash), and outside the records each house mints for itself: bag plumbing under `lar:///ha.ka.ba/bags/` (descriptors,
 * persona bindings, floor blobs, genesis cids), keyhive bag-docs, the vessel's current-wiki config, each daemon layer's
 * residency ledger (a pour's own landing writes entries there), and the verb trail
 * `lar:///lararium.local.vm/verbs/<request>`, the volatile VM plane each house mints per call; the filter door keeps that
 * plane home, and the prefix here keeps the census naming the same set whichever door answers.
 */
export const PLAIN_FILTER = "[!is[system]!has[uri-path]!prefix[lar:///ha.ka.ba/bags/]!prefix[lar:///lararium.local.vm/]!prefix[lar:///ha.ka.ba/keyhive/]!prefix[lar:///ha.ka.ba/lararium/config/]!prefix[lar:///ha.ka.ba/wikis/daemon/working/ledger/]!prefix[lar:///ha.ka.ba/wikis/daemon/personal/ledger/]!regexp[#/]sort[]]";
const RELATION = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;
/** A layer name with each face relation F spelled by the pet-name of the face that carries it (`<F>` where none reads). */
const byPetname = (s, relationToPetname) => s.replace(RELATION, (rel) => relationToPetname[rel] ?? "<F>");

export const FACE_CLASSES = ["memes", "unread", "index", "plain", "kapae"];
export const HOUSE_CLASSES = ["shares", "wikis"];

/** What a founding re-mints and a restore never carries: named, recorded where a door reads it, never compared. */
export const MAY_DIFFER = [
  { name: "face relations", why: "a new founding mints each face's relation F; the founding maps faces by pet-name, and a face's layers rest under its pet name (`faces/<pet name>/`), so any relation a path still names reads by pet-name here" },
  { name: "actors", why: "every landed entry is a new act under the new face's authority, so change actors and signers differ" },
  { name: "CRDT heads", why: "no CRDT history rides a tree; the pour writes new changes, so every document's heads differ" },
  { name: "Nexus AID", why: "the new house founds a new Nexus; the AID, the charter, the KELs and the seed card are re-minted" },
  { name: "floor pin", why: "signed control records never travel; the floor pin starts again at genesis" },
  { name: "house plumbing records", why: "bag descriptors, persona bindings, floor blobs and genesis cids (`lar:///ha.ka.ba/bags/…`), keyhive bag-docs, the current-wiki config, each layer's residency ledger (`…/wikis/daemon/<layer>/ledger/…`, which a pour's landing writes) and the verb trail (`lar:///lararium.local.vm/verbs/…`) each house mints for itself; the plain class reads around them (`PLAIN_FILTER`)" },
];

const sha256 = (s) => createHash("sha256").update(s).digest("hex");

// ── the comparison ────────────────────────────────────────────────────────────────────────────────────────────

/** Merge several census readings of one side: faces by pet-name (a later reading of one face wins), house entries unioned. */
export function mergeReadings(readings) {
  const out = { faces: [], face: {}, house: Object.fromEntries(HOUSE_CLASSES.map((c) => [c, {}])), allowed: { relations: {} }, labels: [] };
  for (const r of readings) {
    if (r?.schema !== CENSUS_SCHEMA) throw new Error(`a reading names schema ${JSON.stringify(r?.schema)}, not ${CENSUS_SCHEMA}`);
    out.labels.push(r.label ?? "");
    for (const f of r.faces ?? []) if (!out.faces.some((g) => g.petname === f.petname)) out.faces.push(f);
    for (const [pet, classes] of Object.entries(r.face ?? {})) out.face[pet] = classes;
    for (const c of HOUSE_CLASSES) Object.assign(out.house[c], r.house?.[c] ?? {});
    for (const [k, v] of Object.entries(r.allowed ?? {})) out.allowed[k] = { ...(out.allowed[k] ?? {}), ...v };
  }
  return out;
}

/** A census that read nothing proves nothing: two of them compare equal, so a side with no face or no meme refuses. */
export class CensusEmpty extends Error {
  constructor(side, what, labels) {
    super(`census-empty: the ${side} side read ${what} (${labels.filter(Boolean).join(", ") || "unlabelled"}); a census of nothing never reads par — read the face entries the image answers, or name the census that read the house`);
    this.fault = "census-empty";
    this.side = side;
  }
}
function refuseEmpty(side, merged) {
  const faces = Object.values(merged.face);
  if (faces.length === 0) throw new CensusEmpty(side, "no face", merged.labels);
  if (faces.every((f) => Object.keys(f.memes ?? {}).length === 0)) throw new CensusEmpty(side, "no meme", merged.labels);
}

function compareMap(scope, cls, old, fresh, base, differences) {
  for (const [key, value] of Object.entries(old)) {
    if (!(key in fresh)) differences.push({ scope, class: cls, kind: "missing", key, old: value });
    else if (fresh[key] !== value) differences.push({ scope, class: cls, kind: "changed", key, old: value, new: fresh[key] });
  }
  for (const [key, value] of Object.entries(fresh)) {
    if (key in old) continue;
    if (base && key in base && base[key] === value) continue;
    differences.push({ scope, class: cls, kind: "extra", key, new: value });
  }
}

/**
 * Compare the `--old` side's readings with the `--new` side's, taking the new-base readings' entries out of `extra`.
 * Answers the receipt body: the verdict, every difference by scope, class, kind and key, the counts the `--old` side held,
 * and the may-differ list.
 */
export function compareCensus(oldReadings, newReadings, baseReadings = []) {
  const old = mergeReadings(oldReadings), fresh = mergeReadings(newReadings);
  for (const [side, r] of [["old", old], ["new", fresh]]) refuseEmpty(side, r);
  const base = baseReadings.length > 0 ? mergeReadings(baseReadings) : null;
  const differences = [];
  for (const [pet, classes] of Object.entries(old.face)) {
    const scope = `face:${pet}`;
    const theirs = fresh.face[pet];
    if (!theirs) { differences.push({ scope, class: "face", kind: "missing", key: pet }); continue; }
    for (const c of FACE_CLASSES) compareMap(scope, c, classes[c] ?? {}, theirs[c] ?? {}, base?.face[pet]?.[c] ?? null, differences);
  }
  for (const pet of Object.keys(fresh.face)) {
    if (!(pet in old.face) && !(base && pet in base.face)) differences.push({ scope: `face:${pet}`, class: "face", kind: "extra", key: pet });
  }
  for (const c of HOUSE_CLASSES) compareMap("house", c, old.house[c], fresh.house[c], base?.house[c] ?? null, differences);
  const counts = { faces: Object.keys(old.face).length };
  for (const c of FACE_CLASSES) counts[c] = Object.values(old.face).reduce((n, f) => n + Object.keys(f[c] ?? {}).length, 0);
  for (const c of HOUSE_CLASSES) counts[c] = Object.keys(old.house[c]).length;
  return {
    schema: RECEIPT_SCHEMA,
    verdict: differences.length === 0 ? "par" : "red",
    from: { labels: old.labels }, to: { labels: fresh.labels }, ...(base ? { base: { labels: base.labels } } : {}),
    counts, differences,
    allowed: { old: old.allowed, new: fresh.allowed },
    mayDiffer: MAY_DIFFER,
  };
}

/** The receipt as a person reads it: one verdict line, then one line per difference. */
export function receiptLines(receipt) {
  const c = receipt.counts;
  if (receipt.verdict === "par") {
    return [`census-drill: par — ${c.faces} face(s): ${c.memes} memes, ${c.index} index entries, ${c.plain} plain records, ${c.kapae} kāpae, ${c.shares} share entries, ${c.wikis} wikis read equal`];
  }
  const lines = [`census-drill: red — ${receipt.differences.length} difference(s)`];
  for (const d of receipt.differences) {
    const values = d.kind === "changed" ? ` (old ${d.old} · new ${d.new})` : "";
    lines.push(`  ${d.scope} · ${d.class}: ${d.kind} ${d.key}${values}`);
  }
  return lines;
}

// ── the census: one reading of a standing house, through its read doors ──────────────────────────────────────

const repo = fileURLToPath(new URL("../", import.meta.url));
const builtCli = join(repo, "packages/lares-cli/dist/src/bin/lares.js");

class DoorRefused extends Error {}

/** A `lares` caller for one house: the named CLI, or the built one with LAR_ROOT (and LAR_PORT) set. */
export function laresFor({ root, port, lares }) {
  const env = { ...process.env, ...(root ? { LAR_ROOT: root } : {}), ...(port ? { LAR_PORT: String(port) } : {}) };
  const [cmd, ...pre] = lares ? lares.split(/\s+/).filter(Boolean) : [process.execPath, builtCli];
  const run = (argv) => {
    const r = spawnSync(argv[0], argv.slice(1), { cwd: repo, encoding: "utf8", env, maxBuffer: 512 * 1024 * 1024 });
    let json = null;
    for (const line of (r.stdout ?? "").trim().split("\n").reverse()) {
      try { json = JSON.parse(line); break; } catch { /* not json */ }
    }
    return { code: r.status ?? -1, stdout: r.stdout ?? "", stderr: r.stderr ?? "", json };
  };
  const caller = (args) => run([cmd, ...pre, ...args]);
  // THE BUILT CLI'S PAGER: one process walks every page of a listing through the CLI's own door (`census-drill.mjs pages`); a
  // named CLI walks the pages one call each.
  if (!lares) caller.pages = (args) => run([process.execPath, fileURLToPath(import.meta.url), "pages", ...args]);
  return caller;
}

/**
 * EVERY PAGE OF A LISTING: the roots and unreached bags of each page joined, `next` null. The listing pages at
 * `MEME_LIST_PAGE` (meme-verbs) and names the cursor of the page behind it in `next`; the walk follows `after=` until `next`
 * reads empty, and a cursor that stands still refuses by name.
 */
function readPages(lares, args) {
  if (typeof lares.pages === "function") {
    const r = lares.pages(args);
    if (r.code !== 0 || r.json === null || r.json.ok !== true) throw new DoorRefused(`lares ${args.join(" ")} (paged) answered ${r.code}: ${(r.json?.error?.message ?? r.stderr ?? r.stdout).toString().trim().slice(0, 600)}`);
    return r.json.data;
  }
  const roots = [], unreached = new Set();
  let after = null, last = {};
  for (;;) {
    last = read(lares, [...args, ...(after === null ? [] : [`after=${after}`])]);
    roots.push(...(last.roots ?? []));
    for (const bag of last.unreached ?? []) unreached.add(bag);
    const next = typeof last.next === "string" && last.next !== "" ? last.next : null;
    if (next === null) break;
    if (next === after) throw new DoorRefused(`lares ${args.join(" ")}: the listing's cursor stood still at ${next}`);
    after = next;
  }
  return { ...last, roots, unreached: [...unreached], next: null };
}

/** `census-drill.mjs pages <get line>`: the built CLI's pager, one process and one door client for every page. */
async function pages(argv) {
  const dist = join(repo, "packages/lares-cli/dist/src");
  const load = (rel) => import(pathToFileURL(join(dist, rel)).href);
  const [{ parseArgs }, { callPlan }, { tryDoor }, { releaseRelays }] = await Promise.all([
    load("parse-args.js"), load("commands/call.js"), load("commands/door-call.js"), load("vessel-dial.js"),
  ]);
  const say = (body) => process.stdout.write(`${JSON.stringify(body)}\n`);
  try {
    const given = parseArgs(argv);
    const { plan, face } = await callPlan(given);
    const args = face === null ? given : { ...given, options: { ...given.options, face } };
    const roots = [], unreached = new Set();
    let after = null, last = {}, count = 0;
    for (;;) {
      const params = { ...plan.args.params, ...(after === null ? {} : { after }) };
      const answer = await tryDoor(args, { ...plan, args: { ...plan.args, params } });
      if (!answer.ok) { say({ ok: false, error: { message: answer.message } }); return 1; }
      last = answer.output;
      count++;
      roots.push(...(last.roots ?? []));
      for (const bag of last.unreached ?? []) unreached.add(bag);
      const next = typeof last.next === "string" && last.next !== "" ? last.next : null;
      if (next === null) break;
      if (next === after) { say({ ok: false, error: { message: `the listing's cursor stood still at ${next}` } }); return 1; }
      after = next;
    }
    say({ ok: true, data: { ...last, roots, unreached: [...unreached], next: null, pages: count } });
    return 0;
  } catch (e) {
    say({ ok: false, error: { message: e instanceof Error ? e.message : String(e) } });
    return 1;
  } finally { releaseRelays(); }
}

/** Run a read door and answer its data, or refuse by name. */
function read(lares, args, { raw = false } = {}) {
  const r = lares(args);
  if (r.code !== 0 || r.json === null) throw new DoorRefused(`lares ${args.join(" ")} answered ${r.code}: ${(r.json?.error?.message ?? r.stderr ?? r.stdout).toString().trim().slice(0, 600)}`);
  return raw ? r.json : r.json.data;
}

/** A paged filter whose wiki moved mid-walk refuses `filter-cursor-stale`; read it again from the first page. */
function readFilter(lares, args) {
  for (let attempt = 0; ; attempt++) {
    try { return read(lares, args); }
    catch (e) { if (attempt >= 5 || !/filter-cursor-stale/.test(e.message)) throw e; }
  }
}

/** Every face label the house wrote (`config/face-labels/<F>.json`): the relation, the pet-name and the ordinal each names. */
function faceLabels(root) {
  const dir = join(root, "config", "face-labels");
  if (!existsSync(dir)) return [];
  const out = [];
  for (const name of readdirSync(dir)) {
    if (!name.endsWith(".json") || name.endsWith(".bases.json")) continue;
    try {
      const l = JSON.parse(readFileSync(join(dir, name), "utf8"));
      if (typeof l.relation === "string" && typeof l.petname === "string" && Number.isSafeInteger(l.handleIndex)) out.push(l);
    } catch { /* a label that will not parse names no face */ }
  }
  return out;
}

function kapaeShadows(root, relationToPetname) {
  const out = {};
  const walk = (dir) => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      let st;
      try { st = statSync(p); } catch { continue; }
      if (st.isDirectory()) { walk(p); continue; }
      if (!name.endsWith(".kapae")) continue;
      let title;
      try { title = JSON.parse(readFileSync(p, "utf8")).title; } catch { title = `(unreadable ${name})`; }
      // The layer: the mirror folder the shadow stands under (`faces/<pet name>/wikis/daemon`, `bags/<slug>`, `faces/<pet name>/<realm>/wikis/<slug>/personal`, …).
      const parts = relative(root, p).split(sep);
      const at = parts.findIndex((s) => s === "ha.ka.ba" || s === "recovery" || s === "temp");
      const layer = parts.slice(0, at > 0 ? at : parts.length - 1)
        .map((s) => byPetname(s, relationToPetname))
        .join("/");
      out[`${layer} ${title}`] = "raised";
    }
  };
  for (const owners of ["faces", "realms"]) walk(join(root, owners));
  return out;
}

async function shareEntries(root) {
  const mesh = await import(pathToFileURL(join(repo, "packages/lararium-mesh/dist/index.js")).href);
  const file = join(root, "config", mesh.SHARE_CONFIG_FILE);
  const out = {};
  if (!existsSync(file)) return out;
  // Two houses give one face two keys, so the reading speaks each face's word: its label's, else the one the file keeps beside the key.
  const text = readFileSync(file, "utf8"), kept = mesh.shareFileNames(text), labels = faceLabels(root);
  const word = (key) => labels.find((l) => l.relation === key)?.petname ?? kept(key)?.petname ?? key;
  const list = (s) => { const p = mesh.parseShareFilter(s ?? ""); return [...(p.all ? ["*"] : []), ...p.names.map(word).sort()].join(","); };
  for (const entry of mesh.parseShareFile(text)) {
    out[`${entry.kind} ${entry.slug}`] = `owner=${entry.owner ? word(entry.owner) : ""} read=${list(entry.read)} write=${list(entry.write)}${entry.workspace ? ` workspace=${entry.workspace}` : ""}`;
  }
  return out;
}

/** One census of the standing house: its faces, the worn face's classes, the house-wide entries. */
export async function census({ root, port, lares: laresCmd, label = "" }) {
  const lares = laresFor({ root, port, lares: laresCmd });
  const personas = read(lares, ["persona", "list", "json=true"]).personas ?? [];
  const faces = [];
  const relations = {};
  let mounted = null;
  // THE WORN FACE ALONE (rulings/the-worn-face-is-the-default-reach): the roster names the one slot the house wears
  // (`rotation.worn`); a sibling face reads at its own wear, so its entry marks it unworn. A roster that will not read leaves
  // every face unworn and names why.
  let worn = null, unread = null;
  try { worn = read(lares, ["vessel", "roster", "json=true"]).rotation?.worn ?? null; }
  catch (e) { if (!(e instanceof DoorRefused)) throw e; unread = e.message.slice(0, 300); }
  const labelled = root ? faceLabels(root) : [];
  for (const p of personas) {
    const isWorn = worn !== null && worn === p.handleIndex;
    const relation = labelled.find((l) => l.handleIndex === p.handleIndex && l.petname === p.petname)?.relation ?? null;
    const face = { petname: p.petname, handleIndex: p.handleIndex, mounted: isWorn, relation, ...(unread !== null ? { unread } : {}) };
    faces.push(face);
    if (face.relation && face.petname) relations[face.petname] = face.relation;
    if (face.mounted) mounted = { face };
  }
  const relationToPetname = Object.fromEntries(Object.entries(relations).map(([pet, rel]) => [rel, pet]));
  const reading = { schema: CENSUS_SCHEMA, label, faces, face: {}, house: {}, allowed: { relations } };
  const wikis = read(lares, ["wiki", "status", "json=true"]).catalog?.wikis ?? [];
  if (mounted) {
    const pet = mounted.face.petname ?? `h${mounted.face.handleIndex}`;
    const classes = { memes: {}, unread: {}, index: {}, plain: {}, kapae: {} };
    const unreadDetail = {};
    const slugs = wikis.map((w) => String(w.slug)).filter((s) => s !== "daemon").sort();
    for (const recipe of ["default", ...slugs]) {
      // A wiki whose listing refuses reads as an entry of its own (`unread`), never as an empty listing: the door's code
      // compares across the houses, and the receipt names every wiki that stood unread on either side.
      // EVERY PAGE (`readPages`): the daemon wiki's listing reads its whole composite, canon among it (thousands of roots, 32 a
      // page), so a first page alone stops among the canon memes and never reaches the stage titles sorted after them.
      let listing;
      try { listing = readPages(lares, ["get", `title=${wikiTitle(recipe)}`, "meme=true", "json=true"]); }
      catch (e) {
        if (!(e instanceof DoorRefused) || recipe === "default") throw e;
        classes.unread[recipe] = /\[([a-z-]+)\]|\b([a-z]+(?:-[a-z]+)+):/.exec(e.message)?.slice(1).find(Boolean) ?? "refused";
        unreadDetail[recipe] = e.message;
        continue;
      }
      if (listing.recipe !== undefined && listing.recipe !== recipe) throw new Error(`census: lar://${recipe}/ answered the wiki ${listing.recipe}: a label claims that word, so the listing names another wiki`);
      for (const root of listing.roots ?? []) classes.memes[`${recipe} ${root.uri}`] = root.canonicalHash;
      for (const bag of listing.unreached ?? []) classes.memes[`${recipe} !unreached ${bag}`] = "unreached";
    }
    // PLAIN RECORDS READ OVER THE DAEMON WIKI ALONE: the drill reads recipe `default` only. A named wiki answers `get filter=…`
    // through its own engine since #390 (an unreachable recipe refuses `wiki-unreached`; `wiki-not-anchored` stays for a bag), see wiki-surface-scout #/phases.
    {
      const recipe = "default";
      // The text rides the filter's own entries; an entry too large for one page sheds it (`omitted`), and that one record reads
      // whole through `get title=… aperture=arc` (the fat grain: past a page the door's default leaves the text home, and an empty text
      // would hash two differing records alike).
      const plain = readFilter(lares, ["get", `filter=${PLAIN_FILTER}`, "all=true", "fields=text", "max-bytes=262144", "json=true"]);
      for (const entry of plain.entries ?? []) {
        let hash = `sha256:${sha256(String(entry.fields?.text ?? ""))}`;
        if ((entry.omitted ?? []).includes("text")) {
          const got = read(lares, ["get", `title=${entry.title}`, "aperture=arc", "json=true"]);
          // A TRUE POINTER answers its handle at every tiddler grain: the census hashes the handle's identity (its CID, else its
          // canonical address), never "". Any other record that answers no text at the fat grain refuses.
          const fields = got.tiddler?.fields ?? {};
          const handle = typeof fields.text !== "string" ? (fields.textCid ?? fields._canonical_uri ?? null) : null;
          if (typeof fields.text !== "string" && handle === null) throw new Error(`census: ${entry.title} answered no text at the fat grain (${got.grain?.applied ?? "?"}): a text the census cannot hash`);
          if (handle !== null) { classes.plain[`${recipe} ${entry.title}`] = `handle:${handle}`; continue; }
          hash = `sha256:${sha256(String(got.tiddler?.fields?.text ?? ""))}`;
        }
        classes.plain[`${recipe} ${entry.title}`] = hash;
      }
    }
    for (const entry of readFilter(lares, ["get", "filter=[tag[stage/index]sort[]]", "all=true", "fields=description", "json=true"]).entries ?? []) {
      classes.index[entry.title] = String(entry.fields?.description ?? "");
    }
    if (root) classes.kapae = kapaeShadows(root, relationToPetname);
    reading.face[pet] = classes;
    if (Object.keys(unreadDetail).length > 0) reading.unread = { [pet]: unreadDetail };
  }
  reading.house.shares = root ? await shareEntries(root) : {};
  reading.house.wikis = Object.fromEntries(wikis.map((w) => [String(w.slug), String(w.kind ?? "")]).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  return reading;
}

// ── the command ───────────────────────────────────────────────────────────────────────────────────────────────

function parse(argv) {
  const opts = { _: [], old: [], new: [], base: [] };
  const many = new Set(["old", "new", "base"]);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) { opts._.push(a); continue; }
    const [k, inline] = a.slice(2).split(/=(.*)/s, 2);
    if (k === "json" || k === "help") { opts[k] = true; continue; }
    const v = inline ?? argv[++i];
    if (v === undefined) throw new Error(`--${k} takes a value`);
    if (!many.has(k)) { opts[k] = v; continue; }
    opts[k].push(v);
    // ONE FLAG, EVERY PATH AFTER IT: `--old old-*.json` reaches here as `--old old-0.json old-1.json`, and each one reads.
    while (i + 1 < argv.length && !argv[i + 1].startsWith("--")) opts[k].push(argv[++i]);
  }
  // A path no flag took refuses loudly: a compare that silently read less than it was handed reads par over faces it never saw.
  if (opts._.length > 1) throw new Error(`${opts._.slice(1).map((s) => JSON.stringify(s)).join(", ")} stands where no flag takes it: the verb takes no path; name each census after --old, --new or --base`);
  return opts;
}

const USAGE = [
  "usage: node tools/census-drill.mjs --old <root|census.json> --new <root|census.json> [--old-port N] [--new-port N] [--base <census.json>] [--json] [--out <receipt.json>] [--lares <cmd>]",
  "       node tools/census-drill.mjs census --root <LAR_ROOT> [--port N] [--label L] [--out <census.json>] [--lares <cmd>]",
  "       node tools/census-drill.mjs compare --old <census.json>... --new <census.json>... [--base <census.json>...] [--json] [--out <receipt.json>]",
];

const isCensusFile = (p) => existsSync(p) && statSync(p).isFile();
const loadCensus = (p) => JSON.parse(readFileSync(p, "utf8"));

async function side(paths, port, laresCmd, label) {
  if (paths.length === 0) throw new Error(`name the ${label} house (--${label})`);
  const out = [];
  for (const p of paths) out.push(isCensusFile(p) ? loadCensus(p) : await census({ root: resolve(p), port, lares: laresCmd, label: `${label} ${resolve(p)}` }));
  return out;
}

export async function main(argv) {
  if (argv[0] === "pages") return await pages(argv.slice(1));
  let opts;
  try { opts = parse(argv); } catch (e) { console.error(`census-drill: ${e.message}`); console.error(USAGE.join("\n")); return 2; }
  if (opts.help) { console.log(USAGE.join("\n")); return 0; }
  const verb = opts._[0];
  try {
    if (verb === "census") {
      if (!opts.root) throw new Error("census names the house it reads (--root <LAR_ROOT>)");
      const reading = await census({ root: resolve(opts.root), port: opts.port, lares: opts.lares, label: opts.label ?? "" });
      const text = `${JSON.stringify(reading, null, 2)}\n`;
      if (opts.out) { writeFileSync(opts.out, text); console.error(`census-drill: census of ${Object.keys(reading.face).join(", ") || "no worn face"} written to ${opts.out}`); }
      else process.stdout.write(text);
      return 0;
    }
    if (verb !== undefined && verb !== "compare") throw new Error(`unknown verb ${JSON.stringify(verb)}`);
    if (verb === "compare" && [...opts.old, ...opts.new].some((p) => !isCensusFile(p))) throw new Error("compare reads census files; to read a standing house, drop the verb");
    const old = await side(opts.old, opts["old-port"], opts.lares, "old");
    const fresh = await side(opts.new, opts["new-port"], opts.lares, "new");
    const base = opts.base.map(loadCensus);
    const receipt = compareCensus(old, fresh, base);
    if (opts.out) writeFileSync(opts.out, `${JSON.stringify(receipt, null, 2)}\n`);
    if (opts.json) process.stdout.write(`${JSON.stringify(receipt)}\n`);
    else for (const line of receiptLines(receipt)) console.log(line);
    return receipt.verdict === "par" ? 0 : 1;
  } catch (e) {
    console.error(`census-drill: ${e instanceof Error ? e.message : String(e)}`);
    if (!(e instanceof DoorRefused) && !(e instanceof CensusEmpty)) console.error(USAGE.join("\n"));
    return 2;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) process.exitCode = await main(process.argv.slice(2));
