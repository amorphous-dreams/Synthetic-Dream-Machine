/**
 * held-git — every body a live record names and no head re-derives rests under a git ref in the realm that holds it.
 *
 * The replica cache (`vessel/replica/cas`) drops whole: it holds only bytes git re-derives. A received body no head carries
 * rests as an offering (`offering.ts`, `refs/offered/<cid>`). A body a LIVE RECORD pins rests here instead, under a ref keyed
 * by that record, in the receiving realm's git (the house's own body realm, `RECEIVING_REALM`), so a keep pushes it, a peer
 * fetches it and the mesh replicates it; no flat blob dir stands beside git.
 *
 *   founding  `refs/held/founding/<set>`   the engine, plugins and index envelopes the founding record names; `<set>` reads
 *                                           the sha-256 over its sorted member cids, so a re-founding keys a ref of its own
 *
 * ONE HOME PER BYTE (lar:///iris.canon-floor.rests-in-checkout-git): a body develop's genesis carries (`durableCheckoutBodies`:
 * the tip of develop, the commit the founding's seed witness pins, or a commit the ref already names) rests in the checkout's
 * own git and takes no copy under any held ref ~ a founding member and a canon floor body alike. The ref's commit names each
 * checkout commit its rested bodies rest at, one `rests-in <commit>` line each, so a later bake that prunes them from develop's
 * tree still resolves them through history develop never rewrites. A hold copies into the realm's git only the bodies no such
 * commit carries (a cut past the last bake, an accept's or a peer's floor, a received offering); an image founding, a shallow
 * clone or a bench-only pin answers no checkout body, and copies whole as before.
 *   floor     `refs/held/floor/<manifest>` a floor's whole closure: manifest, plugins offering and each plugin blob, each record
 *                                           index and each envelope an index names (a checkout cut, an accept's floor, its
 *                                           base and prior, a superseded seed floor, a released manifest)
 *   staging   `refs/held/staging/<manifest>` a floor a stager (a checkout cut, an accept, a release, a carried head) holds whole
 *                                           before its pin lands; its commit names each stager by the kernel's witness
 *                                           (`stagerOf`), the collect that first reads its manifest in the live set carries it
 *                                           to `refs/held/floor/<manifest>`, and one whose every stager the kernel witnesses gone and
 *                                           whose pin never landed releases
 *   promoted  `refs/held/promoted/<group>/<cid>` the code a face's promotion ledger pins by digest, under that face's
 *                                           PersonaGroup digest
 *   base      `refs/held/base/<cid>`       a canon page version a live edit names (`canon-under-edit.ts` `editBases`): the edit
 *                                           meets a moved canon against it, so it stays past the floor that cut it
 *   offering  `refs/held/offering/<cid>`   a plugin offering this vessel published, keyed by its plugins cid
 *
 * RELEASE FOLLOWS THE PIN (`releaseHeld`): the act that moves a class's pinning record drops every ref of that class its live
 * set omits, a set difference and never an age. The founding census releases each founding set but the one the
 * founding record names; the floor collect (`settleFloorHolds`) carries each staged floor the live set names to its floor ref
 * and releases each floor no mount entry, accept (its base and prior), house pointer, genesis floor or board release names. A
 * staged floor whose pin has yet to land rests under its staging ref while any stager it names stands, so a stager in another
 * process never races the collect; once the kernel witnesses every one gone (`stagerStands`), the collect releases it, and the
 * vessel's boot collect runs that settle, so a raise sweeps what the container it replaced staged. Each raise stages two floors:
 * the boot cut over the genesis floor's code, which the house floor's carry supersedes at once (its stager stands until the
 * vessel leaves), and the carried cut, which the catch-up re-cut lays under staging again, unmoved, after the boot collect
 * carried it to its floor ref (lar:///iris.staging.leaves-with-its-stager). Each promotion ledger turn (a commit, a
 * supersession, an unpromote, an orphan dropped) releases every promoted ref under its own face's group the turned ledger omits
 * (`nodePromoteCas`), since a ledger rests per face, sealed, and no one act reads them all. Each publish releases every offering
 * ref its publication board never announced.
 *
 * Each ref names ONE parentless commit whose tree carries each body flat at its cid; a hold that adds bodies re-cuts that
 * commit over the union (`git fast-import`, one process per hold). The cid stays sha-256 over the raw bytes, never git's oid;
 * the tree entry's name joins the two, and every read hashes the bytes back to the cid before it answers.
 *
 * ONE PLACE ANSWERS A BODY BY CID (`houseBodyReader`): the shelf, then the house's git (`houseGitReader`: the held refs, the checkout
 * commits they name, then a canon page cut out of the checkout's own history, `canon-git-reader`). The vessel's cas door, the page's
 * `/cas` door, the floor acts and the census all read there.
 *
 * THE STAND'S CENSUS (`holdNamed`) walks each named root's closure by content, resolves every cid from those same homes
 * and the shipped genesis, writes into git each body it found outside every ref (the ingest that carries a
 * cache-only body home), lays each body the cache lacks back into it, and answers the misses by class and cid.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/blob-carriage
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readlinkSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { readFloorIndex, readFloorManifest } from "@lararium/mesh/floor-manifest";
import { readFloorOffering } from "@lararium/mesh/floor-offering";
import { floorReleaseEntriesFromBoard } from "@lararium/mesh/floor-release";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { listGitRefs, readGitBlobByOid, readGitRef, readGitTreeBlobs } from "./git-tree-reader.js";
import { FLOOR_INDEX_HEAD, FLOOR_MANIFEST_HEAD, layReplicaEntriesFs, readVerifiedCasBlobFromFs, writeCasEntriesFs } from "./node-cas.js";
import type { CanonGit } from "./canon-git-reader.js";
import { RECEIVING_REALM } from "./offering.js";
import { initRealmPool } from "./pool-tree.js";

/** The ref namespace every held body rests under. */
export const HELD_REFS = "refs/held";

/** The class a held body rests under: the record kind that pins it. */
export type HeldClass = "founding" | "floor" | "staging" | "promoted" | "offering" | "base";

/** The ref a class's pinning record keys: `refs/held/<class>/<key>`. */
export const heldRef = (cls: HeldClass, key: string): string => `${HELD_REFS}/${cls}/${key}`;

/** The founding ref's key: the sha-256 over the founding record's sorted member cids, one per line. */
export const foundingKey = (cids: Iterable<string>): string => sha256HexBytesSync(Buffer.from([...new Set(cids)].sort().join("\n"), "utf8"));

/** The realm whose git holds what a vessel's live records pin: the receiving realm under the realms home. */
export const holdingRealm = (realmsHome: string): string => join(realmsHome, RECEIVING_REALM);

/**
 * Where a hold writes and the census reads: the holding realm's root, the replica cache, the shipped genesis's `cas/` dir, and
 * the checkout whose git tracks that `genesis/` (`genesisGit`), so a genesis body a later bake pruned still reads from the
 * repo's own history (lar:///iris.genesis.rests-in-git).
 */
export interface HeldHomes {
  readonly realmRoot:      string;
  readonly cacheDir:       string;
  readonly genesisCasDir?: string | null;
  readonly genesisGit?:    string | null;
  /** The checkout commit the founding's seed witness pins (`genesisCommit`, `readGenesisPinCommit`); null for an image founding. */
  readonly genesisPin?:    string | null;
  /** The canon pages this house's own git history holds (`houseCanonGit`); absent, a page rests in the other homes or nowhere. */
  readonly canon?:         CanonGit;
}

/** The refs whose history never rewrites: a commit they reach keeps every genesis body it carried. */
export const DURABLE_GENESIS_REFS = ["refs/heads/develop", "refs/remotes/origin/develop"] as const;

/** Where a checkout body rests: its blob oid, and the checkout commit whose tree carries it at `genesis/cas/<cid>`. */
export interface CheckoutRest { readonly oid: string; readonly commit: string }

/**
 * THE BODIES THE NAMED CHECKOUT COMMITS CARRY, as `cid -> { oid, commit }`: every `genesis/cas/<cid>` each commit's tree
 * carries, one `ls-tree` each, the first commit named winning a cid. No ancestry reads here: the caller vets the commits, and
 * each read hashes the bytes back to the cid, so a commit no checkout holds answers nothing.
 */
export function checkoutBodiesAt(checkout: string, commits: Iterable<string>): Map<string, CheckoutRest> {
  const out = new Map<string, CheckoutRest>();
  for (const commit of new Set(commits)) {
    if (!CID_OR_OID.test(commit)) continue;
    const r = git(checkout, ["ls-tree", "-z", commit, `${GENESIS_CAS_PATH}/`]);
    if (r.code !== 0) continue;
    for (const entry of r.out.toString("utf8").split("\0")) {
      // `100644 blob <oid>\tgenesis/cas/<cid>`
      const tab = entry.indexOf("\t");
      if (tab < 0) continue;
      const [, type, oid] = entry.slice(0, tab).split(" ");
      const cid = basename(entry.slice(tab + 1));
      if (type === "blob" && oid !== undefined && CID.test(cid) && !out.has(cid)) out.set(cid, { oid, commit });
    }
  }
  return out;
}

/**
 * THE BODIES THAT REST IN THE CHECKOUT'S GIT FOR GOOD, as `cid -> { oid, commit }`: every `genesis/cas/<cid>` a `pins` commit
 * carries where a durable ref (`DURABLE_GENESIS_REFS`) reaches that commit, then every one the tip of a durable ref carries,
 * each named by the resolved commit (never the moving ref), pins first so a re-census names the commits its ref already names.
 * A held ref need copy none of them: develop's history keeps the bytes, and each read hashes them back to the cid. A pin only
 * a bench reaches, a shallow clone missing the pin, or no git at all answers nothing here, so the hold copies as before.
 */
export function durableCheckoutBodies(checkout: string, pins: Iterable<string | null | undefined> = []): Map<string, CheckoutRest> {
  const tips = DURABLE_GENESIS_REFS
    .map((ref) => git(checkout, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]))
    .filter((r) => r.code === 0).map((r) => r.out.toString("utf8").trim());
  if (tips.length === 0) return new Map();
  const reached = [...new Set(pins)].filter((pin): pin is string => typeof pin === "string" && CID_OR_OID.test(pin) &&
    tips.some((tip) => git(checkout, ["merge-base", "--is-ancestor", pin, tip]).code === 0))
    .map((pin) => git(checkout, ["rev-parse", "--verify", "--quiet", `${pin}^{commit}`]).out.toString("utf8").trim());
  return checkoutBodiesAt(checkout, [...reached, ...tips]);
}

/** The tracked path every genesis body rests at in a checkout's git: `genesis/cas/<cid>`. */
export const GENESIS_CAS_PATH = "genesis/cas";

/**
 * THE CHECKOUT THAT TRACKS A GENESIS DIR: the dir's parent where a git stands there (a `.git` dir, or a worktree's `.git` file)
 * and the dir sits at `<checkout>/genesis`; null otherwise (an image's `/app/genesis` ships no `.git`).
 */
export function genesisGitOf(genesisDir: string | null | undefined): string | null {
  if (!genesisDir || basename(genesisDir) !== "genesis") return null;
  const checkout = dirname(genesisDir);
  return existsSync(join(checkout, ".git")) ? checkout : null;
}

/**
 * EVERY BODY GENESIS EVER CARRIED IN A CHECKOUT'S HISTORY, as `cid -> blob oid`: each blob any reachable commit added or
 * removed under `genesis/cas/<cid>` (one `git log -m --raw` over every ref; `-m` reads a merge against each parent, so a body
 * only a merge brought in still counts, and a removal names the oid it removed). A bake prunes a superseded engine, plugin or
 * floor member from the tree; the commit that carried it keeps it. A shallow clone answers only the history it fetched; no git
 * answers none.
 */
export function genesisGitBodies(checkout: string): Map<string, string> {
  const out = new Map<string, string>();
  const r = git(checkout, ["log", "--all", "-m", "--no-renames", "--diff-filter=AD", "--format=", "--raw", "--no-abbrev", "--", GENESIS_CAS_PATH]);
  if (r.code !== 0) return out;
  for (const line of r.out.toString("utf8").split("\n")) {
    // `:000000 100644 <old> <new> A\tgenesis/cas/<cid>` · `:100644 000000 <old> <new> D\t…`: the side that holds the blob
    const tab = line.indexOf("\t");
    if (tab < 0) continue;
    const head = line.slice(0, tab).split(" ");
    const oid = head[4] === "D" ? head[2] : head[3];
    const cid = basename(line.slice(tab + 1));
    if (oid !== undefined && CID.test(cid) && line.slice(tab + 1) === `${GENESIS_CAS_PATH}/${cid}`) out.set(cid, oid);
  }
  return out;
}

type Body = { readonly cid: string; readonly bytes: Uint8Array };
const CID = /^[0-9a-f]{64}$/;
const CID_OR_OID = /^[0-9a-f]{40,64}$/;

/**
 * THE STAGER'S NAME, AS THE KERNEL WITNESSES IT: `pid N start M boot B ns X` — the pid, the start tick the kernel gave that pid
 * (`/proc/<pid>/stat` field 22), the boot it runs under (`/proc/sys/kernel/random/boot_id`) and its pid namespace
 * (`/proc/<pid>/ns/pid`). NO CLOCK DECIDES (lar:///ha.ka.ba/memory/claude/project/no-global-now-attacker-clock): the same pid
 * under the same start tick and boot names the same process, so a recycled pid reads gone. Null where no `/proc` answers: such
 * a stager names no one, and its hold stands through every collect.
 */
export function stagerOf(pid: number = process.pid, proc = "/proc"): string | null {
  const start = startTickOf(pid, proc);
  const boot = bootOf(proc), ns = pidNsOf(String(pid), proc);
  return start === null || boot === null || ns === null ? null : `pid ${pid} start ${start} boot ${boot} ns ${ns}`;
}

const STAGER = /^pid (\d+) start (\d+) boot (\S+) ns (\S+)$/;

/**
 * DOES THE STAGER STILL STAND, by the kernel's own words: a record naming another boot reads gone (no process outlives its
 * boot); one naming another pid namespace reads gone too: the holding realm binds into one vessel container, and a raise
 * replaces that container whole, so a namespace this process cannot read names a container a raise already cleared (its pid
 * 7 and this one's pid 7 name two processes). Otherwise it stands while `/proc/<pid>/stat` carries the start tick it names.
 * Words no kernel wrote read standing: no witness, no release.
 */
export function stagerStands(stager: string, proc = "/proc"): boolean {
  const m = STAGER.exec(stager.trim());
  if (m === null) return true;
  const boot = bootOf(proc);
  if (boot === null) return true;
  if (m[3] !== boot) return false;
  if (m[4] !== pidNsOf("self", proc)) return false;
  return startTickOf(Number(m[1]), proc) === m[2];
}

/** `/proc/<pid>/stat`'s start tick (field 22); the comm field may hold spaces and parens, so the fields after its last `)` read by position. */
function startTickOf(pid: number, proc: string): string | null {
  try {
    const raw = readFileSync(join(proc, String(pid), "stat"), "utf8");
    const start = raw.slice(raw.lastIndexOf(")") + 2).split(" ")[19];
    return start !== undefined && /^\d+$/.test(start) ? start : null;
  } catch { return null; }
}
function bootOf(proc: string): string | null {
  try { const b = readFileSync(join(proc, "sys", "kernel", "random", "boot_id"), "utf8").trim(); return /^\S+$/.test(b) ? b : null; } catch { return null; }
}
function pidNsOf(pid: string, proc: string): string | null {
  try { return /^pid:\[(\d+)\]$/.exec(readlinkSync(join(proc, pid, "ns", "pid")))?.[1] ?? null; } catch { return null; }
}

/** The stagers a held ref's commit names (`stager <name>` lines in its message), sorted; none where the ref stands nowhere. */
export function heldStagers(realmRoot: string, ref: string): string[] {
  const commit = readGitRef(realmRoot, ref);
  return commit === null ? [] : noteOfCommit(realmRoot, commit, "stager");
}
/** The checkout commits a held ref's rested bodies rest at (`rests-in <commit>` lines), sorted; none where the ref stands nowhere. */
export function heldRestsIn(realmRoot: string, ref: string): string[] {
  const commit = readGitRef(realmRoot, ref);
  return commit === null ? [] : noteOfCommit(realmRoot, commit, "rests-in");
}
type Note = "stager" | "rests-in";
/** The `<note> <value>` lines a held commit's message carries, values deduped and sorted. */
function noteOfCommit(realmRoot: string, commit: string, note: Note): string[] {
  const r = git(realmRoot, ["cat-file", "commit", commit]);
  if (r.code !== 0) return [];
  const text = r.out.toString("utf8");
  const message = text.slice(text.indexOf("\n\n") + 2);
  return [...new Set(message.split("\n").filter((l) => l.startsWith(`${note} `)).map((l) => l.slice(note.length + 1).trim()))].sort();
}

/** A git act on the realm, its config and author fixed so the operator's global config never steers a held write. */
function git(cwd: string, args: readonly string[], input?: Buffer): { readonly code: number; readonly out: Buffer; readonly err: string } {
  const env: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) if (v !== undefined && !k.startsWith("GIT_")) env[k] = v;
  env["GIT_CONFIG_GLOBAL"] = "/dev/null";
  env["GIT_CONFIG_NOSYSTEM"] = "1";
  const r = spawnSync("git", [...args], { cwd, env, maxBuffer: 1024 * 1024 * 1024, ...(input !== undefined ? { input } : {}) });
  return { code: r.status ?? -1, out: r.stdout ?? Buffer.alloc(0), err: r.stderr?.toString("utf8") ?? (r.error?.message ?? "") };
}

/** Found the holding realm's git where none stands yet, through the one pool init every realm takes. */
function ensureRealmGit(realmRoot: string): void {
  if (!existsSync(join(realmRoot, ".git", "HEAD"))) initRealmPool(realmRoot, basename(realmRoot));
}

/** The bodies a held ref carries now, as `cid -> blob oid`; none where the ref stands nowhere or its commit reads torn. */
export function heldEntries(realmRoot: string, ref: string): Map<string, string> {
  const commit = readGitRef(realmRoot, ref);
  if (commit === null) return new Map();
  try {
    return new Map([...readGitTreeBlobs(realmRoot, commit)].filter(([name]) => CID.test(name)));
  } catch { return new Map(); }
}

/** Every body any held ref carries, as `cid -> blob oid`, read through one tree per ref. */
export function heldEverywhere(realmRoot: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const commit of new Set(listGitRefs(realmRoot, HELD_REFS).values())) {
    try { for (const [cid, oid] of readGitTreeBlobs(realmRoot, commit)) if (CID.test(cid)) out.set(cid, oid); } catch { /* a torn ref holds nothing */ }
  }
  return out;
}

/**
 * ONE READING FOR SEVERAL HOLDS: what every held ref carries and what the checkout's git rests, each read once and shared by the
 * holds of one act. A ref a hold of the same act writes meanwhile reads absent here, so its bodies cross again as bytes, and git
 * keeps one object per body either way. No reading outlives its act.
 */
export interface HeldCensus {
  everywhere(realmRoot: string): Map<string, string>;
  durable(checkout: string, pins: readonly (string | null | undefined)[]): Map<string, CheckoutRest>;
}
export function heldCensus(): HeldCensus {
  const held = new Map<string, Map<string, string>>(), rests = new Map<string, Map<string, CheckoutRest>>();
  const once = <V>(at: Map<string, V>, key: string, read: () => V): V => { const had = at.get(key); if (had !== undefined) return had; const v = read(); at.set(key, v); return v; };
  return {
    everywhere: (realmRoot) => once(held, realmRoot, () => heldEverywhere(realmRoot)),
    durable: (checkout, pins) => once(rests, [checkout, ...new Set(pins)].join("\n"), () => durableCheckoutBodies(checkout, pins)),
  };
}

/**
 * HOLD BODIES UNDER ONE REF: each body whose bytes hash to its cid joins the ref's commit, beside every body it carries already
 * and each `link` (a cid another ref holds, named by its blob oid, so no byte crosses twice). The ref moves to one parentless
 * commit over the union, through one `git fast-import`, before this answers. Each `stagers` name (`stagerOf`) joins the
 * stagers the commit names already, one `stager <name>` line each, so a second stager of one floor re-cuts the commit even
 * where it adds no body; each `restsIn` checkout commit joins the same way, one `rests-in <commit>` line each, so a floor whose
 * every body rests in the checkout still stands as a ref that names where. A hold that adds nothing writes nothing.
 * Founds the realm's git where none stands. Throws where git refuses, so a write that called it answers the refusal.
 */
export function holdInGit(realmRoot: string, ref: string, bodies: readonly Body[], link: ReadonlyMap<string, string> = new Map(), stagers: readonly string[] = [], restsIn: readonly string[] = []): { readonly written: number } {
  ensureRealmGit(realmRoot);
  const standing = heldEntries(realmRoot, ref);
  const fresh = new Map<string, Uint8Array>();
  for (const b of bodies) if (!standing.has(b.cid) && !fresh.has(b.cid) && sha256HexBytesSync(b.bytes) === b.cid) fresh.set(b.cid, b.bytes);
  const linked = [...link].filter(([cid]) => !standing.has(cid) && !fresh.has(cid));
  const commit = readGitRef(realmRoot, ref);
  const named = commit === null ? [] : noteOfCommit(realmRoot, commit, "stager");
  const rested = commit === null ? [] : noteOfCommit(realmRoot, commit, "rests-in");
  const stagedBy = [...new Set([...named, ...stagers.map((s) => s.trim()).filter((s) => s.length > 0 && !s.includes("\n"))])].sort();
  const restsAt = [...new Set([...rested, ...restsIn.filter((c) => CID_OR_OID.test(c))])].sort();
  const total = standing.size + fresh.size + linked.length;
  if (fresh.size === 0 && linked.length === 0 && stagedBy.length === named.length && restsAt.length === rested.length) return { written: 0 };
  const notes = [...stagedBy.map((s) => `stager ${s}\n`), ...restsAt.map((c) => `rests-in ${c}\n`)];
  const message = Buffer.from(`lar:///held.body.rests/hold — ${ref}: ${total} bod${total === 1 ? "y" : "ies"}\n` +
    (notes.length > 0 ? `\n${notes.join("")}` : ""), "utf8");
  const parts: Buffer[] = [
    Buffer.from(`commit ${ref}\ncommitter lares <lares@ha.ka.ba> 0 +0000\ndata ${message.length}\n`, "utf8"), message,
  ];
  for (const [cid, oid] of [...standing, ...linked]) parts.push(Buffer.from(`M 100644 ${oid} ${cid}\n`, "utf8"));
  for (const [cid, bytes] of fresh) {
    parts.push(Buffer.from(`M 100644 inline ${cid}\ndata ${bytes.length}\n`, "utf8"), Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength), Buffer.from("\n", "utf8"));
  }
  parts.push(Buffer.from("\ndone\n", "utf8"));
  const r = git(realmRoot, ["fast-import", "--force", "--quiet", "--done"], Buffer.concat(parts));
  if (r.code !== 0) throw new Error(`git fast-import over ${ref} in ${realmRoot} answered ${r.code}: ${r.err.trim()}`);
  return { written: fresh.size + linked.length };
}

/** Many blobs by oid out of the realm's git through one `git cat-file --batch`; an oid git holds no blob under stays out. */
function readBlobsBatch(realmRoot: string, oids: readonly string[]): Map<string, Buffer> {
  const out = new Map<string, Buffer>();
  if (oids.length === 0) return out;
  const r = git(realmRoot, ["cat-file", "--batch"], Buffer.from(oids.join("\n") + "\n", "utf8"));
  if (r.code !== 0) return out;
  let at = 0;
  while (at < r.out.length) {
    const nl = r.out.indexOf(0x0a, at);
    if (nl < 0) break;
    const [oid, type, size] = r.out.subarray(at, nl).toString("latin1").split(" ");
    if (type === undefined || size === undefined) { at = nl + 1; continue; } // `<oid> missing`
    const n = Number(size);
    if (type === "blob" && oid !== undefined) out.set(oid, r.out.subarray(nl + 1, nl + 1 + n));
    at = nl + 1 + n + 1;
  }
  return out;
}

/**
 * THE HELD TIER of the vessel's CAS: a cid any held ref carries reads out of the holding realm's git, hashed back to the cid.
 * Each ref's tree reads once per commit; a ref that moves reads afresh. Given the `checkout` whose git the refs' rested bodies
 * rest in, a cid no ref's tree carries reads at the checkout commits the refs name (`rests-in`), out of the checkout's git, hashed
 * back to the cid the same way; those commits' trees read once per set named.
 */
export function heldBlobReader(realmRoot: string, checkout?: string | null): (cid: string) => Uint8Array | null {
  const trees = new Map<string, Map<string, string>>();
  const notes = new Map<string, string[]>();
  let rests: { readonly key: string; readonly bodies: Map<string, CheckoutRest> } | null = null;
  const fromCheckout = (want: string, commits: Iterable<string>): Uint8Array | null => {
    if (!checkout) return null;
    const named = [...new Set([...commits].flatMap((commit) => {
      let n = notes.get(commit);
      if (n === undefined) { n = noteOfCommit(realmRoot, commit, "rests-in"); notes.set(commit, n); }
      return n;
    }))].sort();
    if (named.length === 0) return null;
    const key = named.join(" ");
    if (rests?.key !== key) rests = { key, bodies: checkoutBodiesAt(checkout, named) };
    const at = rests.bodies.get(want);
    if (at === undefined) return null;
    const bytes = readBlobsBatch(checkout, [at.oid]).get(at.oid);
    return bytes !== undefined && sha256HexBytesSync(new Uint8Array(bytes)) === want ? new Uint8Array(bytes) : null;
  };
  return (cid) => {
    const want = cid.toLowerCase();
    if (!CID.test(want)) return null;
    const commits = new Set(listGitRefs(realmRoot, HELD_REFS).values());
    for (const commit of commits) {
      let tree = trees.get(commit);
      if (tree === undefined) {
        try { tree = readGitTreeBlobs(realmRoot, commit); } catch { tree = new Map(); }
        trees.set(commit, tree);
      }
      const oid = tree.get(want);
      if (oid === undefined) continue;
      try {
        const bytes = readGitBlobByOid(realmRoot, oid);
        if (sha256HexBytesSync(bytes) === want) return new Uint8Array(bytes);
      } catch { /* a blob that reads torn answers nothing here */ }
    }
    return fromCheckout(want, commits);
  };
}

/** A body by CID out of the house's git: the held refs and the checkout commits they name, then a canon page cut out of the history. */
export function houseGitReader(homes: HeldHomes): (cid: string) => Uint8Array | null {
  const held = heldBlobReader(homes.realmRoot, homes.genesisGit);
  return (cid) => held(cid) ?? homes.canon?.bodyOf(cid) ?? null;
}

/** A BODY BY CID, FROM THE ONE PLACE: the shelf where its file still hashes to its name, else the house's git. */
export function houseBodyReader(homes: HeldHomes): (cid: string) => Uint8Array | null {
  const git = houseGitReader(homes);
  return (cid) => readVerifiedCasBlobFromFs(cid, homes.cacheDir) ?? git(cid);
}

/** What one census read for one ref: how many cids it counted, which it carried into git or laid in the cache, which miss. */
export interface HoldReading {
  readonly ref:      string;
  readonly counted:  number;
  readonly ingested: readonly string[];
  readonly laid:     readonly string[];
  /** The cids that rest in the checkout's git for good (`durableCheckoutBodies`): counted, laid where the cache lacks them, never copied. */
  readonly rested:   readonly string[];
  readonly missing:  readonly { readonly class: HeldClass; readonly cid: string }[];
  /** The pages a record index names that no home holds yet. A mount stands without them and names them as arriving, so they refuse no stand. */
  readonly travelling: readonly TravellingPage[];
}
/** A page a floor names and no home holds. */
export interface TravellingPage { readonly cid: string; readonly title: string }

type Node = { readonly cid: string; readonly as: "root" | "offering" | "index" | "leaf" | "page"; readonly title?: string };
/** A body whose own content names nothing further. */
const ends = (node: Node): boolean => node.as === "leaf" || node.as === "page";

const opensWith = (bytes: Uint8Array, head: Buffer): boolean =>
  bytes.length >= head.length && Buffer.from(bytes.buffer, bytes.byteOffset, head.length).equals(head);

/** The cids a body names by its own content: a manifest's offering and indexes; an offering's blobs; an index's envelopes. */
function closureOf(node: Node, bytes: Uint8Array): Node[] {
  if (node.as === "offering") {
    const read = readFloorOffering(bytes, node.cid);
    return "refusal" in read ? [] : read.offering.blobs.map((b) => ({ cid: b.sha256, as: "leaf" as const }));
  }
  if (node.as === "index" || (node.as === "root" && opensWith(bytes, FLOOR_INDEX_HEAD))) {
    const read = readFloorIndex(bytes, node.cid);
    return "refusal" in read ? [] : Object.entries(read.index).map(([title, { cid }]) => ({ cid, as: "page" as const, title }));
  }
  if (node.as === "root" && opensWith(bytes, FLOOR_MANIFEST_HEAD)) {
    const read = readFloorManifest(bytes);
    if ("refusal" in read) return [];
    return [{ cid: read.manifest.plugins, as: "offering" }, ...Object.values(read.manifest.records).map((cid) => ({ cid, as: "index" as const }))];
  }
  return [];
}

/**
 * THE CENSUS OVER ONE PINNING RECORD: walk `roots` and their closure by content (a floor manifest names its offering and
 * record indexes; an offering, its plugin blobs; an index, its envelopes), resolve each cid from `staged`, the held refs, the
 * replica cache, the shipped genesis, the canon in the house's own git history (`canon`) and the genesis's checkout history
 * (`genesisGit`), and hold under `refs/held/<cls>/<key>` every cid the ref lacks: a body
 * develop's history carries (`durableCheckoutBodies`) rests there and the ref names the commit (`rests-in`), a body another ref
 * carries links by oid, a body found outside git writes in (the ingest). Each body the cache lacks lays back into it. A cid no
 * home holds reads `missing` under `cls`, and any closure behind it stays unread; a page no home holds reads `travelling`, since a
 * mount stands on what arrived. Idempotent by content.
 */
export function holdNamed(cls: HeldClass, key: string, roots: Iterable<string>, homes: HeldHomes, staged: ReadonlyMap<string, Uint8Array> = new Map(), census: HeldCensus = heldCensus()): HoldReading {
  const ref = heldRef(cls, key);
  const own = heldEntries(homes.realmRoot, ref);
  const everywhere = existsSync(join(homes.realmRoot, ".git")) ? census.everywhere(homes.realmRoot) : new Map<string, string>();
  const verified = (cid: string, bytes: Uint8Array | undefined): Uint8Array | null => (bytes !== undefined && sha256HexBytesSync(bytes) === cid ? bytes : null);
  const fresh: Body[] = [], link = new Map<string, string>(), lay: Body[] = [];
  const missing: { class: HeldClass; cid: string }[] = [], travelling: TravellingPage[] = [];
  const seen = new Set<string>();
  // THE CHECKOUT'S OWN HISTORY answers last, and only a cid every nearer home misses: its index reads once per census, on the first
  // miss, and each body reads by its oid and hashes back to the cid.
  let genesisHistory: Map<string, string> | null = null;
  // WHAT RESTS IN THE CHECKOUT'S GIT FOR GOOD reads once per census, for every class: the commits this ref already names, the
  // pinned founding commit and develop's tips, one ls-tree each. ONE HOME PER BYTE: a canon floor body the checkout carries takes
  // no copy; a peer that fetches the ref reads the commits it names out of the shared develop history, and a body no checkout
  // commit carries (a cut past the last bake, a peer's floor) copies in whole.
  const ownRests = existsSync(join(homes.realmRoot, ".git")) ? heldRestsIn(homes.realmRoot, ref) : [];
  const durable = homes.genesisGit ? census.durable(homes.genesisGit, [...ownRests, homes.genesisPin]) : new Map<string, CheckoutRest>();
  const rested: string[] = [];
  const restsIn = new Set<string>();
  const fromGenesisGit = (cid: string): Uint8Array | null => {
    if (!homes.genesisGit) return null;
    genesisHistory ??= genesisGitBodies(homes.genesisGit);
    const gOid = genesisHistory.get(cid);
    if (gOid === undefined) return null;
    const read = readBlobsBatch(homes.genesisGit, [gOid]).get(gOid);
    return read === undefined ? null : verified(cid, new Uint8Array(read));
  };
  // THE WALK RUNS BY LEVEL, so each level's git reads ride one `git cat-file --batch`: a leaf git holds and the cache holds too
  // reads no byte at all; every other body reads from the stage or the cache first, then git, then the shipped genesis.
  let level: Node[] = [...new Set(roots)].map((cid) => ({ cid, as: "root" as const }));
  while (level.length > 0) {
    const nodes = level.filter((n) => { if (seen.has(n.cid)) return false; seen.add(n.cid); return true; });
    const plan = nodes.map((n) => {
      // A body this ref already carries stays as it stands; any other body develop's genesis carries rests in the checkout's git.
      const at = own.has(n.cid) ? undefined : durable.get(n.cid);
      const rests = at?.oid;
      if (at !== undefined) restsIn.add(at.commit);
      const oid = rests !== undefined ? undefined : own.get(n.cid) ?? everywhere.get(n.cid);
      const cached = existsSync(join(homes.cacheDir, n.cid));
      const known = oid !== undefined || rests !== undefined;
      const near = ends(n) && known ? null : verified(n.cid, staged.get(n.cid)) ?? (cached ? readVerifiedCasBlobFromFs(n.cid, homes.cacheDir) : null);
      return { n, oid, rests, cached, near };
    });
    const wanted = (p: (typeof plan)[number]) => p.near === null && !(ends(p.n) && p.cached);
    const fromGit = readBlobsBatch(homes.realmRoot, plan.filter((p) => p.oid !== undefined && wanted(p)).map((p) => p.oid!));
    const fromCheckout = homes.genesisGit ? readBlobsBatch(homes.genesisGit, plan.filter((p) => p.rests !== undefined && wanted(p)).map((p) => p.rests!)) : new Map<string, Buffer>();
    const next: Node[] = [];
    for (const { n, oid, rests, cached, near } of plan) {
      if (oid !== undefined && !own.has(n.cid)) link.set(n.cid, oid);
      if (rests !== undefined) rested.push(n.cid);
      if (ends(n) && (oid !== undefined || rests !== undefined) && cached) continue;
      const git = oid !== undefined ? verified(n.cid, fromGit.get(oid)) : rests !== undefined ? verified(n.cid, fromCheckout.get(rests)) : null;
      const bytes = near ?? git ?? (oid === undefined && homes.genesisCasDir ? readVerifiedCasBlobFromFs(n.cid, homes.genesisCasDir) : null)
        ?? (n.as === "page" ? homes.canon?.bodyOf(n.cid) : null) ?? (oid === undefined ? fromGenesisGit(n.cid) : null);
      if (bytes === null) { link.delete(n.cid); if (n.as === "page") travelling.push({ cid: n.cid, title: n.title ?? n.cid }); else missing.push({ class: cls, cid: n.cid }); continue; }
      if (oid === undefined && rests === undefined) fresh.push({ cid: n.cid, bytes });
      if (!cached) lay.push({ cid: n.cid, bytes });
      if (!ends(n)) next.push(...closureOf(n, bytes));
    }
    level = next;
  }
  // A staging hold names this process as its stager, so the collect keeps it while this process stands (`stagerStands`).
  const stager = cls === "staging" ? stagerOf() : null;
  if (fresh.length > 0 || link.size > 0 || stager !== null || restsIn.size > 0) holdInGit(homes.realmRoot, ref, fresh, link, stager !== null ? [stager] : [], [...restsIn]);
  if (lay.length > 0) layReplicaEntriesFs(lay, homes.cacheDir);
  return { ref, counted: seen.size, ingested: fresh.map((b) => b.cid), laid: lay.map((b) => b.cid), rested, missing, travelling };
}

/**
 * HOLD BODIES AT THEIR WRITE: each lands in the replica cache the islands read and under `refs/held/<cls>/<key>` in the
 * holding realm's git, both before this answers.
 */
export function holdBodies(cls: HeldClass, key: string, bodies: readonly Body[], homes: Pick<HeldHomes, "realmRoot" | "cacheDir">): void {
  if (bodies.length === 0) return;
  writeCasEntriesFs(bodies, homes.cacheDir);
  holdInGit(homes.realmRoot, heldRef(cls, key), bodies);
}

/**
 * HOLD A FLOOR STAGE AT ITS WRITE: the staged bodies land in the replica cache, and each floor manifest among them holds its
 * whole closure under `refs/held/staging/<manifest>`, its commit naming this process as a stager (`stagerOf`), until the floor
 * collect reads its pin or witnesses every stager gone (`settleFloorHolds`), read from the stage, the held refs, the cache and the genesis. A member
 * no home holds yet reads in the answer; the stand's census refuses on it.
 */
export function holdStagedFloors(bodies: readonly Body[], homes: HeldHomes): HoldReading[] {
  if (bodies.length === 0) return [];
  writeCasEntriesFs(bodies, homes.cacheDir);
  const staged = new Map(bodies.map((b) => [b.cid, b.bytes] as const));
  return bodies
    .filter((b) => opensWith(b.bytes, FLOOR_MANIFEST_HEAD) && !("refusal" in readFloorManifest(b.bytes)))
    .map((m) => holdNamed("staging", m.cid, [m.cid], homes, staged));
}

/**
 * RELEASE FOLLOWS THE PIN: every `refs/held/<cls>/<key>` whose key `live` never names leaves the holding realm, read as a set
 * difference over the refs standing now and never by age (lar:///ha.ka.ba/memory/claude/project/no-global-now-attacker-clock).
 * The act that moves a class's pinning record calls it with the whole live set that record names, so no sweep guesses. A body
 * a released ref shared with a live one stays reachable through the live ref's tree; a body no ref reaches any more leaves git
 * at its next gc. Each delete names the commit it read, so a hold that re-cut the ref meanwhile keeps it. Answers the keys it
 * released; a realm with no git releases none.
 */
export function releaseHeld(realmRoot: string, cls: HeldClass, live: Iterable<string>): string[] {
  if (!existsSync(join(realmRoot, ".git"))) return [];
  const keep = new Set([...live].map((k) => k.toLowerCase()));
  const prefix = `${HELD_REFS}/${cls}`;
  const released: string[] = [];
  for (const [ref, commit] of [...listGitRefs(realmRoot, prefix)].sort(([a], [b]) => a.localeCompare(b))) {
    const key = ref.slice(prefix.length + 1);
    if (keep.has(key)) continue;
    if (git(realmRoot, ["update-ref", "-d", ref, commit]).code === 0) released.push(key);
  }
  return released;
}

/**
 * THE FLOOR COLLECT'S SETTLE: each `refs/held/staging/<manifest>` whose manifest `live` names moves to
 * `refs/held/floor/<manifest>` (where the census has yet to hold one there), and its staging ref leaves; then every floor ref
 * `live` omits releases (`releaseHeld`). A staging ref `live` omits stands while any stager its commit names stands
 * (`stagerStands`), or where it names none: that stager, in this process or another, may write its pin next. One whose every
 * stager the kernel witnesses gone leaves (`abandoned`): a stager writes its pin before it exits, so the witness reads FIRST,
 * before `live` (a thunk reads at that moment), and a pin that landed before its stager left reads in the set. Each delete names
 * the commit it read, so a stager that re-cut the ref meanwhile keeps it. Answers the manifests it carried, the floor keys it
 * released and the staging keys it let go.
 */
export function settleFloorHolds(realmRoot: string, live: Iterable<string> | (() => Iterable<string>)): { readonly carried: string[]; readonly released: string[]; readonly abandoned: string[] } {
  if (!existsSync(join(realmRoot, ".git"))) return { carried: [], released: [], abandoned: [] };
  const prefix = `${HELD_REFS}/staging`;
  const staging = [...listGitRefs(realmRoot, prefix)].sort(([a], [b]) => a.localeCompare(b)).map(([ref, commit]) => {
    const stagers = noteOfCommit(realmRoot, commit, "stager");
    return { ref, commit, key: ref.slice(prefix.length + 1), gone: stagers.length > 0 && stagers.every((s) => !stagerStands(s)) };
  });
  const named = new Set([...(typeof live === "function" ? live() : live)].map((k) => k.toLowerCase()));
  const carried: string[] = [], abandoned: string[] = [];
  for (const { ref, commit, key, gone } of staging) {
    if (!named.has(key)) {
      if (gone && git(realmRoot, ["update-ref", "-d", ref, commit]).code === 0) abandoned.push(key);
      continue;
    }
    const floor = heldRef("floor", key);
    if (readGitRef(realmRoot, floor) === null && git(realmRoot, ["update-ref", floor, commit, "0".repeat(40)]).code !== 0 && readGitRef(realmRoot, floor) === null) continue;
    if (git(realmRoot, ["update-ref", "-d", ref, commit]).code === 0) carried.push(key);
  }
  return { carried, released: releaseHeld(realmRoot, "floor", named), abandoned };
}

/** The floor manifest each release on a publication board names: a release pins its manifest while the board carries it. */
export function boardReleaseManifests(board: LarDoc | null | undefined): string[] {
  const out = new Set<string>();
  for (const { record } of floorReleaseEntriesFromBoard(board)) {
    const manifest = (record as { body?: { manifest?: unknown } } | null)?.body?.manifest;
    if (typeof manifest === "string" && CID.test(manifest)) out.add(manifest);
  }
  return [...out];
}

/** The stand's refusal where a census reads a miss, naming each class and cid and the homes it read; null where none misses. */
export function heldCensusRefusal(readings: readonly HoldReading[], homes: HeldHomes): string | null {
  const missing = readings.flatMap((r) => r.missing);
  if (missing.length === 0) return null;
  return `[held] a live record names CAS member(s) no home holds: ${missing.map((m) => `${m.class} ${m.cid}`).join(", ")} — ` +
    `no ${HELD_REFS} ref in ${homes.realmRoot}, the replica cache (${homes.cacheDir}) nor the shipped genesis` +
    `${homes.genesisCasDir ? ` (${homes.genesisCasDir})` : ""} carries them; offer those exact bytes before starting a worker`;
}

/** How many pages a line names before it counts the rest. */
const NAMED_PAGES = 3;
/** The one line for the pages no home holds: the count, the first few by title and CID, and where git got asked; null where none lacks. */
export function lackingPagesLine(readings: readonly HoldReading[], homes: HeldHomes): string | null {
  const pages = [...new Map(readings.flatMap((r) => r.travelling).map((page) => [page.cid, page] as const)).values()];
  if (pages.length === 0) return null;
  const more = pages.length - NAMED_PAGES;
  return `${pages.length} canon page${pages.length === 1 ? " has" : "s have"} not arrived: ${pages.slice(0, NAMED_PAGES).map((p) => `${p.title} (${p.cid})`).join(", ")}${more > 0 ? ` and ${more} more` : ""}; ` +
    `${homes.canon?.looked() ?? "no git history of the canon stands beside this house"}. Each wiki stands and names its own`;
}

/**
 * WHAT THE CENSUS CAN LAY BACK, as one predicate the CAS shed reads (`installCasSweep` `stand`): a cid re-derives where a held
 * ref carries it, the shipped genesis dir holds it, or the checkout's git history carries it under `genesis/cas/<cid>`
 * (`genesisGitBodies`) ~ the homes `holdNamed` reads that keep the very bytes, so a blob leaves the replica cache only where the next census can
 * lay it back. Each answer hashes the bytes back to the cid; the history index reads once, on the first cid the nearer homes miss.
 * A canon page git could cut again counts for nothing here: that cut answers only while this house's code reads a carrier the same way.
 */
export function heldRederives(homes: HeldHomes): (cid: string) => boolean {
  const held = heldBlobReader(homes.realmRoot, homes.genesisGit);
  let history: Map<string, string> | null = null;
  return (cid) => {
    const want = cid.toLowerCase();
    if (!CID.test(want)) return false;
    if (held(want) !== null) return true;
    if (homes.genesisCasDir && readVerifiedCasBlobFromFs(want, homes.genesisCasDir) !== null) return true;
    if (!homes.genesisGit) return false;
    history ??= genesisGitBodies(homes.genesisGit);
    const oid = history.get(want);
    if (oid === undefined) return false;
    const read = readBlobsBatch(homes.genesisGit, [oid]).get(oid);
    return read !== undefined && sha256HexBytesSync(new Uint8Array(read)) === want;
  };
}
