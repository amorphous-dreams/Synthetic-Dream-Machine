/**
 * offering — a received body rests in its receiving realm's git on arrival, and the realm's waves fold it or return it.
 *
 * A body no git head carries yet (a browser upload, a peer's blob ahead of its bag, an automerge chunk, generated output) rests
 * nowhere durable in the replica cache: `vessel/replica/cas` drops whole and rebuilds from heads. So the body offers itself to a
 * realm (lar:///ha.ka.ba/memory/state/git-cas-owed, step 5):
 *
 *   ARRIVAL   `offerBody` writes the bytes as a loose git object in the realm's store and points `refs/offered/<cid>` at it,
 *             both before it answers, so the put that carried the body answers only once the body rests on disk. No commit
 *             per arrival. The ref stands before any gc the house runs, so `gc.pruneExpire` never reaches an offered object.
 *   THE FOLD  `foldOfferings` runs at kairos (a bag's freeze, the realm's keep or a wave's crest, heard by kilo's `offering`
 *             pass and answered by the vessel's fold hand, `offering-hand.ts`), never on a clock: every body the realm holds on offer folds into ONE parentless commit under
 *             `refs/offerings`, so a keep that pushes the realm carries every offered body in one object graph. Each fold counts
 *             one wave; its `waves` manifest names the wave each body first rode.
 *   RETURN    an offering a bag took (the HEAD history of ANY realm the vessel holds carries its blob) leaves the offer at the
 *             next fold. An untaken offering returns once it has ridden past one wave AND the peer sync window: the window
 *             reads the peers the realm syncs with (its git remotes), each one's last-heard fold at
 *             `refs/remotes/<peer>/offerings` (the keep lays it as it pushes), so a body returns only once every peer heard the
 *             wave that first carried it; a realm with no peer counts one wave. Counted in waves, never wall time: the ref drops
 *             and the fold leaves the body out, so nothing reaches the blob and git's own prune collects it.
 *
 * Every read hashes the bytes back to the cid before it answers (the reader trusts no ref and no path).
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/blob-carriage
 */
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { readGitBlobAt, readGitBlobByOid, readGitRef } from "./git-tree-reader.js";

/**
 * The realm a body offers itself to when its arrival names none: the library realm, the house's own body realm, whose git the
 * pools' heal founds at each stand. An arrival that knows its wiki's realm names that realm's root to `offerBody` instead.
 */
export const RECEIVING_REALM = "library";

/** The ref namespace each offered body rests under: `refs/offered/<cid>`. */
export const OFFERED_REFS = "refs/offered";
/** The ref the fold commit rides: one parentless commit, re-cut each wave. */
export const OFFERINGS_FOLD_REF = "refs/offerings";
/** Where the keep carries the fold on a peer: a remote refuses a one-level ref (`refs/offerings`), so the fold rests there under two. */
export const OFFERINGS_PEER_REF = "refs/lares/offerings";
/** The manifest the fold commit carries beside the bodies: `<cid> <first wave>` per line, then `wave <n>`. */
const WAVES_FILE = "waves";
const CID = /^[0-9a-f]{64}$/;

/** A git act on a realm, its config and author fixed so the operator's global config never steers a realm's write. */
function git(cwd: string, args: readonly string[], input?: string | Buffer): { readonly code: number; readonly out: string; readonly err: string } {
  const env: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) if (v !== undefined && !k.startsWith("GIT_")) env[k] = v;
  env["GIT_CONFIG_GLOBAL"] = "/dev/null";
  env["GIT_CONFIG_NOSYSTEM"] = "1";
  const r = spawnSync("git", [...args], { cwd, env, encoding: "utf8", ...(input !== undefined ? { input } : {}) });
  return { code: r.status ?? -1, out: r.stdout ?? "", err: r.stderr ?? (r.error?.message ?? "") };
}

const must = (r: ReturnType<typeof git>, what: string): string => {
  if (r.code !== 0) throw new Error(`${what} answered ${r.code}: ${(r.err || r.out).trim()}`);
  return r.out.trim();
};

/** Whether a realm root holds a git store an offering can rest in. */
export function realmTakesOfferings(realmRoot: string): boolean {
  return existsSync(join(realmRoot, ".git"));
}

/**
 * OFFER ONE BODY: its bytes rest as a git object in the realm's store and `refs/offered/<cid>` names it, both on disk before
 * this answers. Idempotent by content: the same bytes offered twice land one object and one ref. Throws where the realm holds
 * no git store or git refuses either write, so the put that called it answers the refusal rather than a body that rests nowhere.
 */
export function offerBody(realmRoot: string, bytes: Uint8Array): { readonly cid: string; readonly oid: string } {
  if (!realmTakesOfferings(realmRoot)) throw new Error(`the realm at ${realmRoot} holds no git store, so no offering rests there`);
  const cid = sha256HexBytesSync(bytes);
  const oid = must(git(realmRoot, ["hash-object", "-w", "--stdin"], Buffer.from(bytes)), "git hash-object");
  must(git(realmRoot, ["update-ref", `${OFFERED_REFS}/${cid}`, oid]), "git update-ref");
  return { cid, oid };
}

/** Every offering the realm holds now, as `cid -> oid`, read through git (loose and packed refs alike). */
export function listOfferings(realmRoot: string): Map<string, string> {
  const out = new Map<string, string>();
  if (!realmTakesOfferings(realmRoot)) return out;
  const r = git(realmRoot, ["for-each-ref", "--format=%(objectname) %(refname)", OFFERED_REFS]);
  for (const line of r.code === 0 ? r.out.split("\n") : []) {
    const [oid, ref] = line.split(" ");
    const cid = ref?.slice(OFFERED_REFS.length + 1) ?? "";
    if (oid && CID.test(cid)) out.set(cid, oid);
  }
  return out;
}

/** The bytes a realm holds on offer under `cid`, read with no git binary and hashed back to the cid; null where none verifies. */
export function readOffered(realmRoot: string, cid: string): Uint8Array | null {
  const want = cid.toLowerCase();
  if (!CID.test(want)) return null;
  const oid = readGitRef(realmRoot, `${OFFERED_REFS}/${want}`);
  try {
    if (oid !== null) {
      const bytes = readGitBlobByOid(realmRoot, oid);
      if (sha256HexBytesSync(bytes) === want) return new Uint8Array(bytes);
    }
    const fold = readGitRef(realmRoot, OFFERINGS_FOLD_REF);
    if (fold === null) return null;
    const bytes = readGitBlobAt(realmRoot, fold, want);
    return sha256HexBytesSync(bytes) === want ? new Uint8Array(bytes) : null;
  } catch { return null; }
}

/**
 * The CAS face of every realm's offerings under a realms home: each `realms/<pet>/` that holds a git store answers a cid it holds
 * on offer, re-hashed. The vessel hands one to its `cas` resolver, so a cache that dropped whole refetches an offered body from git.
 */
export function offeredBlobReader(realmsHome: string): (cid: string) => Uint8Array | null {
  return (cid) => {
    let realms: string[];
    try { realms = readdirSync(realmsHome).sort(); } catch { return null; }
    for (const pet of realms) {
      const bytes = readOffered(join(realmsHome, pet), cid);
      if (bytes !== null) return bytes;
    }
    return null;
  };
}

/** What one fold did. */
export interface FoldReading {
  /** The wave this fold counted (1 for the first), or null where the realm held nothing on offer and no fold stood. */
  readonly wave:      number | null;
  /** The fold commit `refs/offerings` names now, or null where none stands. */
  readonly commit:    string | null;
  /** Cids this fold carried for the first time. */
  readonly folded:    readonly string[];
  /** Cids a bag took, which left the offer. */
  readonly taken:     readonly string[];
  /** Untaken cids past one wave and the sync window, which returned. */
  readonly returned:  readonly string[];
  /** Cids still on offer after the fold. */
  readonly held:      readonly string[];
}

export interface FoldOptions {
  /**
   * The peer sync window, in waves: an untaken offering returns only once it has ridden this many waves past the one that first
   * folded it, and never fewer than one. Absent, the fold reads it off the realm's peers (`peerSyncWindow`); a torn reading
   * counts one, so a window never reads zero.
   */
  readonly syncWindowWaves?: number;
  /** Whether a bag took the body; default reads the HEAD history of every realm beside this one (`takenInAnyRealm`). */
  readonly taken?: (cid: string, oid: string) => boolean;
}

/** The fold a ref names: its wave count and each held cid's first wave, read off the fold commit's manifest. */
function foldAt(realmRoot: string, ref: string): { readonly wave: number; readonly first: Map<string, number> } {
  const first = new Map<string, number>();
  const fold = readGitRef(realmRoot, ref);
  if (fold === null) return { wave: 0, first };
  let wave = 0;
  try {
    for (const line of readGitBlobAt(realmRoot, fold, WAVES_FILE).toString("utf8").split("\n")) {
      const [a, b] = line.split(" ");
      const n = Number(b);
      if (!Number.isInteger(n) || n < 0) continue;
      if (a === "wave") wave = n;
      else if (a !== undefined && CID.test(a)) first.set(a, n);
    }
  } catch { /* a fold with no readable manifest counts from zero */ }
  return { wave, first };
}

/** The fold standing now under `refs/offerings`. */
const standingFold = (realmRoot: string): ReturnType<typeof foldAt> => foldAt(realmRoot, OFFERINGS_FOLD_REF);

/** The ref a peer's last-heard fold rests under in the realm: `refs/remotes/<peer>/offerings`, laid by the keep as it pushes. */
export const heardOfferingsRef = (peer: string): string => `refs/remotes/${peer}/offerings`;

/** Whether a realm's HEAD history carries the blob: a bag took the body into a commit of its own. */
function headCarries(realmRoot: string, oid: string): boolean {
  if (!realmTakesOfferings(realmRoot)) return false;
  const r = git(realmRoot, ["log", "-1", "--format=%H", `--find-object=${oid}`, "HEAD"]);
  return r.code === 0 && r.out.trim() !== "";
}

/**
 * TAKEN, READ ACROSS THE HOUSE: whether the HEAD history of any realm the vessel holds (each git store under the realms home, the
 * receiving realm first) carries the blob. A git blob's oid follows its bytes alone, so a bag in another realm that committed
 * the same body names the same oid. Answers a reader for one receiving realm.
 */
export function takenInAnyRealm(realmRoot: string): (cid: string, oid: string) => boolean {
  const home = dirname(realmRoot);
  return (_cid, oid) => {
    if (headCarries(realmRoot, oid)) return true;
    let pets: string[];
    try { pets = readdirSync(home).sort(); } catch { return false; }
    return pets.some((pet) => join(home, pet) !== realmRoot && headCarries(join(home, pet), oid));
  };
}

/** The peers a realm syncs with: its git remotes, by name. */
function peersOf(realmRoot: string): string[] {
  const r = git(realmRoot, ["remote"]);
  return r.code === 0 ? r.out.split("\n").map((l) => l.trim()).filter(Boolean).sort() : [];
}

/**
 * THE PEER SYNC WINDOW, in waves, for a realm standing at `wave`: how far its slowest peer lags, read off each peer's last-heard
 * fold (`heardOfferingsRef`; a peer that heard none lags the whole count). A realm with no peer reads one wave, and no window
 * reads below one. An untaken offering first folded at wave `f` returns once `wave - f` reaches this, so once every peer heard `f`.
 */
export function peerSyncWindow(realmRoot: string, wave: number): number {
  const peers = peersOf(realmRoot);
  if (peers.length === 0) return 1;
  const slowest = Math.min(...peers.map((p) => foldAt(realmRoot, heardOfferingsRef(p)).wave));
  return Math.max(1, wave - slowest);
}

/**
 * THE STAND'S RECOVERY READ: every offering the realm holds whose body no fold carries yet, as `cid -> oid`. The vessel lays an
 * `offered` record for each of these the herm lacks, so an offer whose record a crash dropped still reaches kilo's next kairos.
 */
export function unfoldedOfferings(realmRoot: string): Map<string, string> {
  const folded = standingFold(realmRoot).first;
  return new Map([...listOfferings(realmRoot)].filter(([cid]) => !folded.has(cid)));
}

/**
 * FOLD THE REALM'S OFFERINGS, one wave: every body on offer folds into ONE parentless commit under `refs/offerings` (the bodies at
 * `<cid>`, the manifest at `waves`), each taken body leaves the offer, and each untaken body past one wave and the sync window
 * returns (its ref drops, the fold leaves it out). A realm with nothing on offer and no fold standing moves nothing; a pass whose
 * offerings all left cuts the fold ref, so nothing reaches a returned blob.
 */
export function foldOfferings(realmRoot: string, opts: FoldOptions = {}): FoldReading {
  const none: FoldReading = { wave: null, commit: null, folded: [], taken: [], returned: [], held: [] };
  if (!realmTakesOfferings(realmRoot)) return none;
  const taken = opts.taken ?? takenInAnyRealm(realmRoot);
  const offered = listOfferings(realmRoot);
  const standing = standingFold(realmRoot);
  if (offered.size === 0 && readGitRef(realmRoot, OFFERINGS_FOLD_REF) === null) return none;
  const wave = standing.wave + 1;
  const asked = opts.syncWindowWaves;
  const window = asked === undefined ? peerSyncWindow(realmRoot, wave) : Number.isInteger(asked) && asked > 0 ? asked : 1;
  const out = { folded: [] as string[], taken: [] as string[], returned: [] as string[], held: new Map<string, { oid: string; first: number }>() };
  for (const [cid, oid] of [...offered].sort(([a], [b]) => a.localeCompare(b))) {
    const first = standing.first.get(cid);
    if (taken(cid, oid)) { out.taken.push(cid); continue; }
    if (first !== undefined && wave - first >= window) { out.returned.push(cid); continue; }
    if (first === undefined) out.folded.push(cid);
    out.held.set(cid, { oid, first: first ?? wave });
  }
  for (const cid of [...out.taken, ...out.returned]) must(git(realmRoot, ["update-ref", "-d", `${OFFERED_REFS}/${cid}`]), "git update-ref -d");
  const held = [...out.held.keys()];
  if (held.length === 0) {
    if (readGitRef(realmRoot, OFFERINGS_FOLD_REF) !== null) must(git(realmRoot, ["update-ref", "-d", OFFERINGS_FOLD_REF]), "git update-ref -d");
    return { wave, commit: null, folded: out.folded, taken: out.taken, returned: out.returned, held };
  }
  const manifest = [...[...out.held].map(([cid, h]) => `${cid} ${h.first}`), `wave ${wave}`, ""].join("\n");
  const manifestOid = must(git(realmRoot, ["hash-object", "-w", "--stdin"], manifest), "git hash-object");
  const entries = [...[...out.held].map(([cid, h]) => `100644 blob ${h.oid}\t${cid}`), `100644 blob ${manifestOid}\t${WAVES_FILE}`];
  const tree = must(git(realmRoot, ["mktree"], entries.join("\n") + "\n"), "git mktree");
  const who = ["-c", "user.name=lares", "-c", "user.email=lares@ha.ka.ba"];
  const named = git(realmRoot, ["config", "--local", "--get", "user.name"]).code === 0 ? [] : who;
  const commit = must(git(realmRoot, [...named, "commit-tree", tree, "-m",
    `lar:///offering.rests.in-git/fold — wave ${wave}: ${held.length} offered bod${held.length === 1 ? "y" : "ies"} rest in one commit`]), "git commit-tree");
  must(git(realmRoot, ["update-ref", OFFERINGS_FOLD_REF, commit]), "git update-ref");
  return { wave, commit, folded: out.folded, taken: out.taken, returned: out.returned, held };
}
