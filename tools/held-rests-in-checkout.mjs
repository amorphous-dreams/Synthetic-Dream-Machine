#!/usr/bin/env node
// held-rests-in-checkout — the migration that carries each hold cut before lar:///iris.canon-floor.rests-in-checkout-git home
// to ONE HOME PER BYTE (lar:///iris.old-floors.rest-in-checkout-git).
//
// The cure made a NEW hold rest every body develop's history carries in the checkout's git at `genesis/cas/<cid>`, its commit
// naming `rests-in <commit>`, and copy only the rest into the holding realm. The holds standing before it copied whole. For each
// `refs/held/{floor,founding,staging}/*` this tool re-expresses the ref: a body the checkout carries rests in its commit, a body
// no develop commit carries stays copied, and the ref re-cuts to one parentless commit over the copied bodies, naming every
// `rests-in` commit and keeping each `stager` line its old commit named. Then the copies no ref reaches any more release.
//
// ONE RESOLVER, NO SECOND ROAD: the commits come from the cure's own `durableCheckoutBodies` (develop's tips, the commits the ref
// already names, and the commit that added each body to develop, each vetted as develop's ancestor), so a body rests exactly
// where the next census would rest it.
//
// LOSS LAW: a copy leaves the realm only where `git cat-file -e <commit>:genesis/cas/<cid>` reads it in the checkout under the
// very blob oid the realm holds (same oid, same bytes); a body the checkout names under other bytes, or carries only on a bench,
// stays copied. Each ref moves by `update-ref <ref> <new> <old>`, so a hold that re-cut it meanwhile keeps its own cut.
// RELEASE FOLLOWS THE PIN: once every ref re-cuts, the copies it shed that no ref, index or other object reaches leave the
// realm's git (`repack -a -d`, then `prune`): a set difference, never an age.
//
// Usage: node tools/held-rests-in-checkout.mjs [--dry] [realm=<realm root>] [checkout=<checkout>]
//   realm     default: the holding realm under $LAR_ROOT (`holdingRealm(larRealmsHome())`)
//   checkout  default: this tool's own checkout
//   --dry     reads only; prints, per ref, the bodies that rest in the checkout, the ones that stay copied and the bytes freed
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DURABLE_GENESIS_REFS, GENESIS_CAS_PATH, HELD_REFS, durableCheckoutBodies, heldEntries, heldRestsIn, heldStagers, holdingRealm } from "../packages/lararium-node/dist/src/held-git.js";
import { listGitRefs } from "../packages/lararium-node/dist/src/git-tree-reader.js";
import { larRealmsHome } from "../packages/lararium-node/dist/src/vessel-paths.js";

/** The classes whose holds re-express: each pins a floor's or a founding's closure, the bodies the checkout's bakes carry. */
export const MIGRATED_CLASSES = ["floor", "founding", "staging"];

function git(cwd, args, input) {
  const env = {};
  for (const [k, v] of Object.entries(process.env)) if (v !== undefined && !k.startsWith("GIT_")) env[k] = v;
  Object.assign(env, { GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1",
    GIT_AUTHOR_NAME: "lares", GIT_AUTHOR_EMAIL: "lares@ha.ka.ba", GIT_AUTHOR_DATE: "@0 +0000",
    GIT_COMMITTER_NAME: "lares", GIT_COMMITTER_EMAIL: "lares@ha.ka.ba", GIT_COMMITTER_DATE: "@0 +0000" });
  const r = spawnSync("git", args, { cwd, env, maxBuffer: 1024 * 1024 * 1024, ...(input !== undefined ? { input } : {}) });
  return { code: r.status ?? -1, out: r.stdout?.toString("utf8") ?? "", err: r.stderr?.toString("utf8") ?? "" };
}
const must = (cwd, args, input) => {
  const r = git(cwd, args, input);
  if (r.code !== 0) throw new Error(`git ${args.join(" ")} in ${cwd} answered ${r.code}: ${r.err.trim()}`);
  return r.out;
};

/** `cid -> the newest develop commit that added genesis/cas/<cid>`: one `git log` over the durable refs that stand. */
export function addingCommits(checkout) {
  const refs = DURABLE_GENESIS_REFS.filter((ref) => git(checkout, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]).code === 0);
  const out = new Map();
  if (refs.length === 0) return out;
  const r = git(checkout, ["log", "-m", "--no-renames", "--diff-filter=A", "--format=C %H", "--name-only", ...refs, "--", `${GENESIS_CAS_PATH}/`]);
  let commit = null;
  for (const line of r.out.split("\n")) {
    if (line.startsWith("C ")) { commit = line.slice(2).trim(); continue; }
    if (!line.startsWith(`${GENESIS_CAS_PATH}/`) || commit === null) continue;
    const cid = line.slice(GENESIS_CAS_PATH.length + 1);
    if (/^[0-9a-f]{64}$/.test(cid) && !out.has(cid)) out.set(cid, commit);
  }
  return out;
}

/** The loss law's own read, batched: each `<commit>:genesis/cas/<cid>` answers the blob oid the checkout holds there, or none. */
function checkoutOids(checkout, rests) {
  const asks = [...rests].map(([cid, at]) => `${at.commit}:${GENESIS_CAS_PATH}/${cid}`);
  const out = new Map();
  if (asks.length === 0) return out;
  const lines = git(checkout, ["cat-file", "--batch-check=%(objectname) %(objecttype)"], asks.join("\n") + "\n").out.split("\n");
  [...rests.keys()].forEach((cid, i) => {
    const [oid, type] = (lines[i] ?? "").split(" ");
    if (type === "blob") out.set(cid, oid);
  });
  return out;
}

/** Each object's logical and on-disk size in the realm's git, read in one batch. */
function sizesOf(realm, oids) {
  const out = new Map();
  if (oids.length === 0) return out;
  const lines = git(realm, ["cat-file", "--batch-check=%(objectname) %(objectsize) %(objectsize:disk)"], oids.join("\n") + "\n").out.split("\n");
  for (const line of lines) {
    const [oid, size, disk] = line.split(" ");
    if (oid && /^\d+$/.test(size ?? "")) out.set(oid, { size: Number(size), disk: Number(disk) });
  }
  return out;
}

/** Every object the realm's git reaches from `tips`, plus each blob its index stages. */
function reachedFrom(realm, tips) {
  const out = new Set();
  if (tips.length > 0) for (const line of must(realm, ["rev-list", "--objects", "--stdin"], tips.join("\n") + "\n").split("\n")) if (line) out.add(line.split(" ")[0]);
  for (const line of git(realm, ["ls-files", "-s"]).out.split("\n")) { const oid = line.split(" ")[1]; if (oid) out.add(oid); }
  return out;
}

/**
 * THE PLAN FOR ONE REF: its copied bodies split into those that rest in a develop commit (the checkout holds the very blob oid at
 * `<commit>:genesis/cas/<cid>`) and those that stay copied, read through the cure's resolver.
 */
function planRef(realm, checkout, ref, commit, adding) {
  const copied = heldEntries(realm, ref);
  const named = heldRestsIn(realm, ref);
  const pins = [...new Set([...named, ...[...copied.keys()].map((cid) => adding.get(cid)).filter(Boolean)])];
  const durable = durableCheckoutBodies(checkout, pins);
  const candidates = new Map([...copied.keys()].filter((cid) => durable.has(cid)).map((cid) => [cid, durable.get(cid)]));
  const read = checkoutOids(checkout, candidates);
  const rests = new Map(), stays = new Map();
  for (const [cid, oid] of copied) {
    const at = candidates.get(cid);
    if (at !== undefined && read.get(cid) === oid && at.oid === oid) rests.set(cid, { oid, commit: at.commit });
    else stays.set(cid, oid);
  }
  const restsIn = [...new Set([...named, ...[...rests.values()].map((r) => r.commit)])].sort();
  return { ref, commit, copied, rests, stays, restsIn, stagers: heldStagers(realm, ref) };
}

/** Re-cut one ref to a parentless commit over its stays, naming its stagers and rests-in commits; guarded by the commit it read. */
function recut(realm, plan) {
  const tree = must(realm, ["mktree", "-z"], [...plan.stays].sort(([a], [b]) => a.localeCompare(b)).map(([cid, oid]) => `100644 blob ${oid}\t${cid}\0`).join("")).trim();
  const n = plan.stays.size;
  const notes = [...plan.stagers.map((s) => `stager ${s}`), ...plan.restsIn.map((c) => `rests-in ${c}`)];
  const message = `lar:///held.body.rests/hold — ${plan.ref}: ${n} bod${n === 1 ? "y" : "ies"}\n` + (notes.length > 0 ? `\n${notes.join("\n")}\n` : "");
  const next = must(realm, ["commit-tree", tree], message).trim();
  must(realm, ["update-ref", plan.ref, next, plan.commit]);
  return next;
}

export function migrate({ realm, checkout, dry }) {
  if (!existsSync(join(realm, ".git"))) return { plans: [], released: [], sizes: new Map() };
  const adding = addingCommits(checkout);
  const all = listGitRefs(realm, HELD_REFS);
  const migrated = [...all].filter(([ref]) => MIGRATED_CLASSES.some((cls) => ref.startsWith(`${HELD_REFS}/${cls}/`))).sort(([a], [b]) => a.localeCompare(b));
  const plans = migrated.map(([ref, commit]) => planRef(realm, checkout, ref, commit, adding));
  // THE SET DIFFERENCE: the copies the re-cut sheds, less every object any ref still reaches (every other ref, each stays-copied
  // body, the index); git's objects carry no age, so `now` here names only "unreachable", never a clock.
  const shed = [...new Set(plans.flatMap((p) => [...p.rests.values()].map((r) => r.oid)))];
  const others = must(realm, ["for-each-ref", "--format=%(objectname) %(refname)"]).split("\n").filter(Boolean)
    .filter((line) => !migrated.some(([ref]) => line.endsWith(` ${ref}`))).map((line) => line.split(" ")[0]);
  const head = git(realm, ["rev-parse", "--verify", "--quiet", "HEAD"]).out.trim();
  const reached = reachedFrom(realm, [...new Set([...others, ...(head ? [head] : [])])]);
  for (const p of plans) for (const oid of p.stays.values()) reached.add(oid);
  const released = shed.filter((oid) => !reached.has(oid));
  const sizes = sizesOf(realm, released);
  if (!dry) {
    for (const p of plans) if (p.rests.size > 0) recut(realm, p);
    if (released.length > 0) {
      must(realm, ["repack", "-a", "-d", "-q"]);
      must(realm, ["prune", "--expire=now"]);
    }
  }
  return { plans, released, sizes };
}

function main(argv) {
  const dry = argv.includes("--dry");
  const named = Object.fromEntries(argv.filter((a) => a.includes("=")).map((a) => [a.slice(0, a.indexOf("=")), a.slice(a.indexOf("=") + 1)]));
  const stray = argv.filter((a) => a !== "--dry" && !a.includes("="));
  if (stray.length > 0) { console.error(`held-rests-in-checkout: unknown word(s): ${stray.join(" ")}`); return 2; }
  const checkout = resolve(named.checkout ?? fileURLToPath(new URL("../", import.meta.url)));
  const realm = resolve(named.realm ?? holdingRealm(larRealmsHome()));
  const { plans, released, sizes } = migrate({ realm, checkout, dry });
  const releasedSet = new Set(released);
  const counted = new Set();
  const freedOf = (oids) => {
    let size = 0, disk = 0;
    for (const oid of oids) {
      if (counted.has(oid) || !releasedSet.has(oid)) continue;
      counted.add(oid);
      size += sizes.get(oid)?.size ?? 0; disk += sizes.get(oid)?.disk ?? 0;
    }
    return { size, disk };
  };
  console.log(`held-rests-in-checkout ${dry ? "(dry: reads only)" : "(write)"} realm=${realm} checkout=${checkout}`);
  for (const p of plans) {
    const freed = freedOf([...p.rests.values()].map((r) => r.oid));
    console.log(`  ${p.ref} bodies=${p.copied.size} rests-in=${p.rests.size} commits=${p.restsIn.length} stays-copied=${p.stays.size} bytes-freed=${freed.size} disk-freed=${freed.disk} `);
  }
  const uniqueRests = new Set(plans.flatMap((p) => [...p.rests.keys()]));
  const uniqueStays = new Set(plans.flatMap((p) => [...p.stays.keys()]));
  const total = [...releasedSet].reduce((a, oid) => ({ size: a.size + (sizes.get(oid)?.size ?? 0), disk: a.disk + (sizes.get(oid)?.disk ?? 0) }), { size: 0, disk: 0 });
  console.log(`TOTAL refs=${plans.length} bodies=${new Set([...uniqueRests, ...uniqueStays]).size} rests-in=${uniqueRests.size} stays-copied=${uniqueStays.size} released=${released.length} bytes-freed=${total.size} disk-freed=${total.disk} `);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
