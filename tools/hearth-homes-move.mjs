#!/usr/bin/env node
/**
 * hearth-homes-move — the step-4 hand move: the flat vessel pile splits into the homes by fate.
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/fate-storage#/rites · mandate lar:///ha.ka.ba/kahua/memory/research/vessel-homes-by-fate
 *
 * WHAT MOVES. The homes-by-fate code reads a vessel's documents from `hearth/vessel/custody/` and
 * `hearth/vessel/replica/` alone, never from the flat pile (`hearth/vessel/<xx>/<rest>`). Custody holds what nothing
 * rebuilds: the vessel's SECRET HOME, sealed inline under the vessel's held key. Its id rests only inside the sealed
 * custody row `hearth/identity/secret-home.json` beside its key, so this script never reads that row: it reads the
 * store instead, four bytes per chunk. A document whose chunk files ALL open with the sealed-value format mark
 * (`facf2c4b` = SHA-256("lar:///ha.ka.ba/lares/domain/sealed-chunk")[0..4]) rests sealed INLINE under a held key: the
 * secret home (and any whole-sealed control document standing beside it; it moves too,
 * inert, since nothing distinguishes the two without the key). A face-sealed document (Road A) rests as a
 * `lares-sealed-value:` pointer, never inline, and stays behind. `ids=<docId,docId>` names further custody ids by hand
 * (a face's persona plane or selves record, read off the operator's own record); each moves the same way.
 *
 * WHAT STAYS. Every other shard of the flat pile stays where it stands and is never moved into `replica/`: those
 * documents carry Road A seals and inbox values the clear replica never opens, and the replica rebuilds whole from the
 * checkout's `bags/` and the projection trees. The flat shards leave only by `prune=true`, after the new vessel stands
 * and `lares shore` reads owed-zero, so nothing the rebuild has not poured back goes first. `cad/`, the catalog
 * pointer, the journals and every non-shard file stay put.
 *
 * ORDER AGAINST THE KŪKULU. The host shim's kūkulu walks build → down → re-stand → up with no step between its down
 * and its up (tools/lares-container.sh `pulama_restand`, `down_vessel`), so the move cannot ride inside the rite. It
 * runs with the vessel DOWN, between a graceful down and the kūkulu that raises the new image:
 *   1. vessel standing (the image before this landing): `node tools/hearth-homes-move.mjs` (dry; reads `lares shore`, prints the plan);
 *   2. `lares shore flush` until the shore reads empty (settle any row with `lares shore`);
 *   3. `tools/lares-container.sh down` (the graceful down: census and keep). NEVER `docker stop`;
 *   4. vessel down: `node tools/hearth-homes-move.mjs apply=true shore=read` (`shore=read` testifies that step 2 read
 *      empty just before the down; the script cannot read the shore with no vessel standing);
 *   5. `lares rite kukulu` (it finds no vessel standing and walks from where the house stands);
 *   6. once the new vessel stands and `lares shore` reads empty: `node tools/hearth-homes-move.mjs prune=true`, then
 *      `prune=true apply=true`, to remove the flat shards.
 *
 * MODES (keywords, never dashes):
 *   dry=true (default)  print every source → target and move nothing
 *   apply=true          move (refuses while a vessel stands, or a target already exists)
 *   shore=read          with apply=true: the hand read `lares shore` empty before the down
 *   ids=<a,b>           extra custody document ids
 *   prune=true          list (dry) or, with apply=true, remove the flat pile's shard dirs; needs a standing vessel and an
 *                       empty shore, and both homes present
 * Env: LARES_HOUSE (default ~/.lares), LARES_BIN (default `lares`).
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, openSync, readSync, closeSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const MARK = Buffer.from("facf2c4b", "hex");
const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  if (a.startsWith("-")) { console.error(`hearth-homes-move: ${a}: keywords only (apply=true, dry=true, shore=read, ids=…, prune=true)`); process.exit(2); }
  const at = a.indexOf("=");
  return at < 0 ? [a, "true"] : [a.slice(0, at), a.slice(at + 1)];
}));
const apply = args.apply === "true" && args.dry !== "true";
const prune = args.prune === "true";
const house = process.env.LARES_HOUSE || join(homedir(), ".lares");
const vesselDir = join(house, "hearth", "vessel");
const custodyDir = join(vesselDir, "custody");
const replicaDir = join(vesselDir, "replica");
const lares = process.env.LARES_BIN || "lares";

const refuse = (why, cure) => { console.error(`hearth-homes-move refuses: ${why}\n  cure: ${cure}`); process.exit(1); };
const list = (p) => { try { return readdirSync(p); } catch { return []; } };
const isDir = (p) => { try { return statSync(p).isDirectory(); } catch { return false; } };
const isShard = (name) => name.length === 2 && !name.startsWith(".");

/** Does a vessel container stand? Compose labels the service `lares`. Unknown (no docker) reads as standing. */
function vesselStands() {
  try {
    return execFileSync("docker", ["ps", "-q", "--filter", "label=com.docker.compose.service=lares", "--filter", "status=running"], { encoding: "utf8" }).trim() !== "";
  } catch { return null; }
}

/** The shore's rows, read through the read door: null when no answer reads. */
function shoreRows() {
  try {
    const out = execFileSync(lares, ["shore", "json=true"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    const parsed = JSON.parse(out.trim().split("\n").filter((l) => l.startsWith("{")).pop() ?? "{}");
    const data = parsed.data ?? parsed;
    if (typeof data.pendingCount !== "number") return null;
    return data.pendingCount + (data.kahuaPendingCount ?? 0);
  } catch { return null; }
}

function requireEmptyShore() {
  const rows = shoreRows();
  if (rows === null) refuse("`lares shore json=true` gave no reading (does the vessel stand?)", "stand the vessel and read `lares shore`; run `lares shore flush`, settle each row with `lares shore`, and re-run");
  if (rows > 0) refuse(`the shore holds ${rows} row(s) for a hand`, "run `lares shore flush`, then settle every row `lares shore` lists (`lares shore remove|restore …`), and re-run once it reads empty");
}

/** The flat pile's documents: `<xx>/<rest>` dirs directly under the vessel dir. */
function oldDocs() {
  const docs = [];
  for (const xx of list(vesselDir).sort()) {
    if (!isShard(xx) || !isDir(join(vesselDir, xx))) continue;
    for (const rest of list(join(vesselDir, xx)).sort()) if (isDir(join(vesselDir, xx, rest))) docs.push({ id: xx + rest, xx, rest });
  }
  return docs;
}

/** Does EVERY chunk file of the document open with the sealed-value format mark (sealed whole, inline)? Reads four bytes each. */
function restsSealedWhole(docDir) {
  // A held home seals whole. A document mixing clear Automerge chunks with sealed ones holds replica words whose saves
  // once waited in the vessel's inbox under its key (`save-unnamed`, e.g. the lararium canon doc): it rebuilds from the
  // checkout and stays for the replica rebuild.
  let sealed = 0;
  for (const kind of ["snapshot", "incremental"]) {
    for (const name of list(join(docDir, kind))) {
      if (name.endsWith(".tmp")) continue;
      const p = join(docDir, kind, name);
      let fd;
      try {
        fd = openSync(p, "r");
        const head = Buffer.alloc(4);
        if (readSync(fd, head, 0, 4, 0) === 4 && head.equals(MARK)) sealed += 1;
        else return false;
      } catch { return false; } finally { if (fd !== undefined) closeSync(fd); }
    }
  }
  return sealed > 0;
}

if (!isDir(vesselDir)) refuse(`no vessel dir at ${vesselDir}`, "set LARES_HOUSE to the house root that holds hearth/vessel");

if (prune) {
  if (vesselStands() !== true) refuse("prune reads the shore through a standing vessel, and none stands", "stand the new vessel (`lares rite kukulu`), read `lares shore` empty, and re-run");
  if (!isDir(custodyDir) || !isDir(replicaDir)) refuse("custody/ or replica/ is missing: the new vessel has not rested a home yet", "let the new vessel stand and rest its documents, then re-run");
  requireEmptyShore();
  const shards = list(vesselDir).filter((n) => isShard(n) && isDir(join(vesselDir, n))).sort();
  for (const xx of shards) console.log(`${apply ? "remove" : "would remove"} ${join(vesselDir, xx)}`);
  if (apply) for (const xx of shards) rmSync(join(vesselDir, xx), { recursive: true, force: true });
  console.log(`${shards.length} flat shard dir(s) ${apply ? "removed" : "listed; nothing removed (prune=true apply=true removes)"}`);
  process.exit(0);
}

const stands = vesselStands();
if (apply) {
  if (stands !== false) refuse(stands === null ? "docker gave no reading, so whether a vessel stands reads unknown" : "a vessel stands over this hearth", "read `lares shore` empty, run `tools/lares-container.sh down` (never `docker stop`), then re-run with apply=true shore=read");
  if (args.shore !== "read") refuse("apply moves with no vessel standing, so it cannot read the shore itself", "with the vessel standing, run `lares shore flush` and read `lares shore` empty, run `tools/lares-container.sh down`, then re-run with apply=true shore=read");
} else if (stands === true) {
  const rows = shoreRows();
  console.log(rows === null ? "shore: no reading (apply needs `lares shore` read empty before the down)"
    : rows > 0 ? `shore: ${rows} row(s) for a hand; apply refuses until \`lares shore flush\` and \`lares shore\` settle them`
    : "shore: empty");
}

const extra = new Set((args.ids ?? "").split(",").map((s) => s.trim()).filter(Boolean));
const docs = oldDocs();
const custody = docs.filter((d) => extra.has(d.id) || restsSealedWhole(join(vesselDir, d.xx, d.rest)));
for (const id of extra) if (!docs.some((d) => d.id === id)) console.log(`note: ids= names ${id}, which the flat pile holds no dir for`);
const moves = custody.map((d) => ({ id: d.id, from: join(vesselDir, d.xx, d.rest), to: join(custodyDir, d.xx, d.rest), why: extra.has(d.id) ? "named by ids=" : "sealed whole, inline (facf2c4b)" }));
for (const m of moves) if (existsSync(m.to)) refuse(`${m.to} already exists`, "read what stands there by hand; the move never overwrites a home");

console.log(`house: ${house}`);
console.log(`vessel: ${stands === true ? "stands" : stands === false ? "down" : "unknown (no docker reading)"}`);
console.log(`flat pile: ${docs.length} document(s); custody: ${moves.length}; stays for the replica rebuild: ${docs.length - moves.length}`);
for (const m of moves) console.log(`${apply ? "move" : "would move"} ${m.from} -> ${m.to}  [${m.why}]`);
if (apply) {
  for (const m of moves) { mkdirSync(join(m.to, ".."), { recursive: true }); renameSync(m.from, m.to); }
  console.log(`${moves.length} custody document(s) moved; ${docs.length - moves.length} stay in the flat pile until prune=true after the new vessel stands`);
} else {
  console.log("dry: nothing moved (apply=true shore=read moves, with the vessel down)");
}
