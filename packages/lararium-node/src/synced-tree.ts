/**
 * synced-tree — the per-carrier merge base (the three-way gate's third leg; handoff
 * #pattern-integrities §6, the Nucleus triangle).
 *
 * For every file the two legs last agreed on, this tree persists the BASE: the path the agreement stood at and the ONE state
 * both sides held there. A file holds its tiddler's own drawing, whole, so one hash names the agreement for disk and records
 * alike. AN AGREEMENT STANDS AT ONE PATH, AND A CARRIER HOLDS ONE ENTRY PER PATH: a base at the mirror file and one at a holding
 * file beside the mirror stand side by side, and neither displaces the other. A carrier re-sited to another path holds no
 * base there, so a file absent at the new path reads as never written, while a file absent at a base's own path reads as
 * vanished. Each gate compares the disk's bytes and the records' drawing against that one hash to decide
 * noop / ingest / project / conflict — three-way diffs, never timestamps, never
 * event windows (state-match law; Dropbox Nucleus, Syncthing #10351).
 *
 * Law: persist OBSERVATIONS, never work-queues — crash recovery = full
 * scan + re-diff against this tree; no journal replay.
 *
 * ONE FILE PER ENTRY, MANY WRITERS. Every projector in the vessel shares this tree: the
 * daemon island mirrors faces/<pet name>/{wikis/daemon,bags/daemon} + bags/crossroads, each wiki island mirrors
 * its recipe's bags, and the CLI's ingest gesture records what it landed. They live in
 * separate workers and separate processes. The tree rests as a DIRECTORY, one file per
 * entry, each named by its carrier and its path and written whole (a temp file in the same
 * directory, then a rename). A writer touches only the entries it changed and reads no
 * other entry to do so, so no read-merge-write window exists and two writers in one
 * moment drop no entry: no lock, no holder to outlive, no clock.
 *
 * AN OBSERVATION RESTS THE MOMENT IT GETS RECORDED. `set` lands its entry and `deleteAt` unlinks
 * its entry before either returns; no instance holds a change back for a later write, save a pin that waits on its
 * seal (THE BASE PINS ONLY WHAT SEALED, below). Two writers of
 * the SAME entry therefore leave the LATER OBSERVATION standing, whole: an entry never lands behind a
 * sibling's newer word, and an entry a sibling removed never returns from another instance's memory.
 * THE DIRECTORY'S WORD STANDS. A landing the disk refuses gets named, and the instance reads that one entry
 * back from the directory: an observation the disk never took rests nowhere, an entry the disk would not give
 * up stands in memory as it stands on disk, and an entry a sibling moved meanwhile answers as the sibling left
 * it. Where the disk refuses that read too, the instance keeps the entry it held before the act. Nothing
 * retries on a timer (an observation written late would claim a moment that passed); the next gate that
 * weighs the carrier meets the base the directory holds, finds it behind, and pins anew.
 *
 * A BASE LEAVES WITH ITS OWN FILE. A carrier's entries stand one per path, and each leaves alone
 * (`deleteAt`): the file a hand keeps in a holding directory keeps its base while the mirror's
 * file and base leave, so its next scan still reads it against the agreement it reached.
 *
 * An entry that reads torn, or in any shape but the one this tree writes, names no base: its
 * carrier reads as never agreed there, which converges and never corrupts.
 *
 * A BASE NAMES THE DOCUMENT ITS RECORDS SIDE READ (`doc`), where its writer names one. Several documents may
 * serve one bag id over one mirror root: each face of a vessel mounts its own working layer document for an unshared
 * wiki. The agreement a base records holds between a file and ONE document's records, so a projector that reads
 * another document treats the file as that other document's (`disk-projector.ts`, `otherDocument`). A writer that
 * names no document (the ingest gesture, a mirror over a store with none) leaves `doc` off the entry.
 *
 * A BASE NAMES THE HISTORY ITS RECORDS SIDE READ (`heads`), where its writer holds one: the document's heads when the
 * agreement stood. Two hashes say what each side held and nothing of which came first, so a document that reads back
 * WITHOUT the write an agreement saw (a save that never rested, a snapshot restored, a blank doc standing in for one
 * that failed to load) looks exactly like records that moved on. The heads tell the two apart by causal identity, no
 * clock: a document that still holds the base's heads moved forward from the agreement, and one that lacks them fell
 * behind it. The projector reads the second as a file the records never captured: it writes nothing over it and hands
 * it to capture, which lands its words back (`disk-projector.ts`, `pastRecords`). An entry with no heads vouches as it always did.
 *
 * THE BASE PINS ONLY WHAT SEALED. A tree handed a rest (`rests`: the vessel's reading of a document's heads at rest) holds a
 * entry that names a document and its heads in memory as PENDING, and lands it in the directory only once those heads rest in
 * the vessel's sealed rest. A base that vouched for heads no rest holds would read, after a crash, as records that fell
 * behind, and stand off a file the house itself wrote. The pending entry answers every read in this instance at once, so the
 * projector decides as it always did; only its landing waits. The tree asks at the pin, and again at each settle (`settle`:
 * the projector's idle, the shore's flush), never on a timer. A pending entry a crash takes costs nothing: the projector wrote
 * the canonical render, so the next boot reads disk == records with no base between them and pins again. An entry that names
 * no document or no heads (the ingest gesture, a store with no history) lands at once, as before. A rest that answers
 * nothing it can read (none stands, it faulted, the ask never crossed) reads `unread`, never rested: the pin stays pending,
 * named so where the shore shows pins. The landing compares and sets on the directory's entry the pin was set over, so a
 * sibling island's newer entry for the same path stands and the superseded pin drops with no write.
 *
 * ONE OWNER OF PENDING STATE. A pending pin lives in its island's memory and nowhere else: the directory holds no word of
 * it, so no reader of the directory meets a claim whose writer stopped. A wave that lands carriers (the face pool's, on the
 * vessel's thread; a gesture, in another process) opens its own instance and never sees the pin, so it lands no base by its
 * own hand where an island stands: it asks the island that took its INGEST to land each base in the island's own tree
 * (`landBases`, `ingest-scan.ts`; the shore's `base` act). That island answers from the one tree that holds the pin: an
 * agreement the pin already names waits with it, and a newer one supersedes it, with its document and its heads. An island
 * that stops takes its pins with it and blocks nothing; the next boot reads disk == records and pins again. The tree
 * re-asks a pending pin's rest whenever the vessel says that document's saves rested (`rested`), never on a timer.
 */

import { existsSync, readFileSync, writeFileSync, renameSync, mkdirSync, readdirSync, unlinkSync, statSync } from "fs";
import { dirname, join, resolve, sep } from "path";
import { randomBytes } from "crypto";
import { tagDigest, formatDigest } from "@lararium/mesh/agile-digest";
import { sha256HexSync } from "@lararium/mesh/crypto";

/** A text's tagged sha256 digest (`sha256:<hex>`) — the body-only hash the projector's byte-skip compares. */
export function contentHash(text: string): string {
  return formatDigest("sha256", sha256HexSync(text));
}

/** The canonical Synced-tree key: bag-id + carrier-root URI, NUL-joined.
 *  ONE source of truth — readers (ingest) and writers (projector) MUST call
 *  this, never hand-build the key (a separator drift silently reads every
 *  carrier as `new`, breaking ingest quiescence). */
export function syncedTreeKey(bagId: string, uri: string): string {
  return `${bagId}\0${uri}`;
}

/** The one spelling of a path a base carries: absolute and normalized, symlinks unread. The projector's
 *  confined write path and the ingest gesture's scanned file both pass through here. */
export function syncedPath(file: string): string {
  return resolve(file);
}

/** The directory a vessel's Synced tree rests in, under its projection directory. */
export function syncedTreeDir(projectionDir: string): string {
  return join(projectionDir, "synced-tree");
}

/** One base: where the agreement stood, and the state both sides held there. */
/** The vessel's reading of a document's heads at rest (the island's own flush). */
export type HeadsRestReading = "rested" | "waiting" | "unread";

export interface SyncedBase {
  /** The content file the agreement stood at (`syncedPath`). */
  readonly path: string;
  /** Whole-carrier hash of the agreed bytes (body plus `.meta`): the drawing, as the disk holds it. */
  readonly disk: string;
  /** Last successfully read/written whole-carrier digest; never inferred from the agreement's disk side.
   * It proves one observation, never continuity across an interval without a reader. */
  readonly observed?: string;
  /** The digest of the `.meta` the agreement stood beside, where its writer named one. */
  readonly meta?: string;
  /** The document whose records the agreement read, where the writer named one. */
  readonly doc?: string;
  /** The heads that document stood at when the agreement was read, where the writer held them. */
  readonly heads?: readonly string[];
}

/** One entry as it rests: the carrier's key beside its base. */
interface Entry { readonly key: string; readonly base: SyncedBase }

const filled = (v: unknown): v is string => typeof v === "string" && v !== "";

function observedDigest(value: unknown): string | undefined {
  if (!filled(value)) return undefined;
  try { tagDigest(value); return value; } catch { return undefined; }
}

/** An entry file reads as an entry only in the one shape this tree writes; any other value names no base. */
function entryOf(value: unknown): Entry | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const { key, path, disk, doc, heads, observed, meta } = value as Record<string, unknown>;
  if (!(filled(key) && filled(path) && filled(disk)) || (doc !== undefined && !filled(doc))) return null;
  if (heads !== undefined && !(Array.isArray(heads) && heads.length > 0 && heads.every(filled))) return null;
  const observation = observedDigest(observed);
  return { key, base: { path, disk, ...(observation !== undefined ? { observed: observation } : {}), ...(observedDigest(meta) !== undefined ? { meta: meta as string } : {}), ...(doc !== undefined ? { doc } : {}), ...(heads !== undefined ? { heads: heads as string[] } : {}) } };
}

const stem = (s: string): string => sha256HexSync(s).slice(0, 32);
/** The directory the kāpae shadows' entries rest in, inside the tree's own (`shadows`). No entry file takes its name. */
const SHADOW_DIR = "kapae";
/** An entry's file name: its carrier, then its path. The name never moves, so a write replaces the entry whole,
 *  and every entry of one carrier shares the leading stem. */
const entryFile = (key: string, path: string): string => `${stem(key)}.${stem(path)}.json`;
/** One entry's place inside an instance's map. */
const entryId = (key: string, path: string): string => `${key}\0${path}`;
/** An entry file's name, as against a temp file or a stranger's. */
const ENTRY_NAME = /^[0-9a-f]{32}\.[0-9a-f]{32}\.json$/;

/** A pin waiting on its seal: its entry, the directory's entry it was set over (undefined where the disk refused that read),
 *  why it still waits, and how many of a wave's bases met it waiting (`metWaiting`). */
interface PendingPin { readonly entry: Entry; readonly over: Entry | null | undefined; why: string; met: number }
const PENDING_ASKED = "pending: rest asked";
const PENDING_WAITING = "pending: heads not yet sealed";
/** Why a pin waits where its rest answered nothing readable (none stands, it faulted, the ask never crossed). */
export const PENDING_UNREAD = "pending: rest unread";
const PENDING_UNREAD_ENTRY = "pending: the directory's entry unread";

/** Two entries name one agreement: the same carrier, path, hash, document and heads. */
function sameEntry(a: Entry | null | undefined, b: Entry | null | undefined): boolean {
  if (a === undefined || b === undefined) return false;
  if (a === null || b === null) return a === b;
  const heads = (r: Entry): string => [...(r.base.heads ?? [])].sort().join(" ");
  return a.key === b.key && a.base.path === b.base.path && a.base.disk === b.base.disk
    && a.base.observed === b.base.observed && a.base.meta === b.base.meta && a.base.doc === b.base.doc && heads(a) === heads(b);
}

/** Read ONE entry's file: the entry, null where no file stands (or it reads as no entry), undefined where the disk refuses the read. */
function readEntry(dir: string, key: string, path: string): Entry | null | undefined {
  const name = entryFile(key, path);
  let text: string;
  try { text = readFileSync(join(dir, name), "utf8"); } catch (err) {
    return (err as NodeJS.ErrnoException).code === "ENOENT" ? null : undefined;
  }
  let entry: Entry | null = null;
  try { entry = entryOf(JSON.parse(text)); } catch { /* torn */ }
  return entry !== null && entry.key === key && entry.base.path === path ? entry : null;
}

/** Read the named entry files of a tree directory (those of one carrier where `key` names it), and count the files
 *  that read as no entry. A name that left since its listing reads as nothing, never as unread. */
function readNamed(dir: string, names: Iterable<string>, key?: string): { entries: Entry[]; unread: number } {
  const entries: Entry[] = [];
  let unread = 0;
  for (const name of names) {
    let text: string;
    try { text = readFileSync(join(dir, name), "utf8"); } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") unread++;
      continue;
    }
    let entry: Entry | null = null;
    try { entry = entryOf(JSON.parse(text)); } catch { /* torn */ }
    // An entry rests under the name its own key and path fold to; any other pairing names no base.
    if (entry !== null && entryFile(entry.key, entry.base.path) === name && (key === undefined || entry.key === key)) entries.push(entry);
    else unread++;
  }
  return { entries, unread };
}

/** The entry names a tree directory lists, or null where it lists nothing (absent, or refused). */
function listEntryNames(dir: string): string[] | null {
  try { return readdirSync(dir).filter((name) => ENTRY_NAME.test(name)); } catch { return null; }
}

/**
 * The directory's change mark: its inode and the times the kernel stamps on every name that enters or leaves it. A sibling's
 * landing or removal moves it; an unmoved mark lets a listing taken under it answer again.
 */
function dirMark(dir: string): string | null {
  try { const s = statSync(dir, { bigint: true }); return `${s.ino}:${s.mtimeNs}:${s.ctimeNs}`; } catch { return null; }
}

export class SyncedTree {
  /** `entryId` → the entry. A carrier may hold several: one per path an agreement stands at. */
  private map = new Map<string, Entry>();
  /** A carrier's key → the ids of its entries. Mirrors `map`. */
  private byKey = new Map<string, Set<string>>();
  /**
   * R2 rename-index — the CONTENT-addressed reverse view: `${bagId}\0${canonical-hash}`
   * → the set of carrier URIs in that bag that hold a base observing that exact content.
   * A rename keeps the whole-carrier `carrierHash` identical while the location (uri) moves, so
   * this index recovers the moved observation by CONTENT before the echo gate mis-reads
   * the new location as `new` and re-lands it (#46 content-addressing, deferred R2).
   *
   * DERIVED, never persisted: rebuilt from `map` on the first lookup after a change. The index keys on
   * the base's DISK side: a rename moves a file, and the scan that looks a moved file up holds its
   * bytes. The hash canonicalizes through `tagDigest`, so every tagged spelling of one digest lands on
   * ONE index key; a bare value parses as nothing and stays out of the index.
   */
  private byHash: Map<string, Set<string>> | null = null;
  /** The keys whose base stands at each path: DERIVED like `byHash`, rebuilt on the first `uriAt` after a change. */
  private byPath: Map<string, Set<string>> | null = null;

  /**
   * THE DIRECTORY'S NAMES, BY CARRIER: each carrier's stem → the entry files the directory listed under it, kept true by
   * this instance's own landings and removals. A carrier's reread reads its own names from here and never lists the
   * directory, which holds every bag's entries; it lists again only once the directory's mark (`dirMark`) moved past the
   * mark this index stands under, so a sibling's entry at a path this instance never knew still arrives. A kernel that
   * stamps coarse times may hide a sibling's landing inside one tick of this instance's own; the next move of the
   * directory, or a whole reread, finds it.
   */
  private readonly named = new Map<string, Set<string>>();
  /** The mark the index stands under: null while no listing answered, "" over an absent directory. */
  private listedAt: string | null = null;

  /** List the directory whole and rebuild the index under the mark read before the listing. Answers the names. */
  private relist(): string[] {
    const dir = this.dirPath!;
    const mark = dirMark(dir) ?? "";
    const names = listEntryNames(dir);
    this.named.clear();
    for (const name of names ?? []) this.indexName(name, true);
    this.listedAt = names === null && mark !== "" ? null : mark;
    return names ?? [];
  }

  private indexName(name: string, present: boolean): void {
    const lead = name.slice(0, 32);
    let names = this.named.get(lead);
    if (present) { if (!names) this.named.set(lead, names = new Set()); names.add(name); return; }
    names?.delete(name);
    if (names?.size === 0) this.named.delete(lead);
  }

  /** Whether the index still stands under the directory's mark: nothing moved it since the last listing or own act. */
  private indexHolds(): boolean {
    return this.listedAt !== null && (dirMark(this.dirPath!) ?? "") === this.listedAt;
  }

  /** This instance's own act moved one name: the index takes it, and where nothing else moved the directory before the
   *  act, the index stands under the mark the act left. */
  private ownAct(name: string, present: boolean, held: boolean): void {
    this.indexName(name, present);
    if (held) this.listedAt = dirMark(this.dirPath!) ?? "";
  }

  /** `entryId` → a pin whose heads rest nowhere yet: it stands in `map`, and lands in the directory once its heads rest. */
  private readonly pendingEntries = new Map<string, PendingPin>();
  /** The rest a pending pin asks, or null: every pin lands at once. */
  private readonly rests: ((doc: string, heads: readonly string[]) => Promise<HeadsRestReading>) | null;

  constructor(
    /** The directory the tree rests in. Null holds the bases in memory for this instance's life and persists nothing. */
    private dirPath: string | null,
    opts: {
      /** The vessel's reading of a document's heads at rest (the island's own flush). Present, an entry
       *  that names a document and its heads waits pending until they rest. */
      readonly rests?: (doc: string, heads: readonly string[]) => Promise<HeadsRestReading>;
    } = {},
  ) {
    this.rests = opts.rests ?? null;
    if (dirPath === null) return;
    // A file standing at the directory's own path leaves this tree nowhere to rest: it holds its bases in memory.
    let isFile = false;
    try { isFile = statSync(dirPath).isFile(); } catch { /* absent */ }
    if (isFile) {
      console.warn(`[synced-tree] ${dirPath} stands as a file; the tree holds its bases in memory`);
      this.dirPath = null;
      return;
    }
    const { entries, unread } = readNamed(dirPath, this.relist());
    for (const entry of entries) this.put(entry);
    // A FORGOTTEN BASE SPEAKS ONCE. An entry this tree cannot read leaves its carrier with no merge base
    // at that path, and a projection or an ingest there then decides as a fresh adoption.
    if (unread > 0) console.warn(`[synced-tree] ${unread} entry(s) of ${dirPath} name no base in this tree's shape; each such carrier reads as never agreed`);
  }

  private put(entry: Entry): void {
    const id = entryId(entry.key, entry.base.path);
    this.map.set(id, entry);
    let ids = this.byKey.get(entry.key);
    if (!ids) { ids = new Set(); this.byKey.set(entry.key, ids); }
    ids.add(id);
    this.byHash = null;
    this.byPath = null;
  }

  private drop(key: string, path: string): boolean {
    const id = entryId(key, path);
    if (!this.map.delete(id)) return false;
    const ids = this.byKey.get(key);
    ids?.delete(id);
    if (ids?.size === 0) this.byKey.delete(key);
    this.byHash = null;
    this.byPath = null;
    return true;
  }

  /** Every base the carrier holds, one per path an agreement stands at. */
  bases(key: string): SyncedBase[] {
    return [...(this.byKey.get(key) ?? [])].map((id) => this.map.get(id)!.base);
  }

  /** The carrier's base where it holds exactly one, or null where it holds none or several. A caller that
   *  means one file asks `baseAt`; a caller that means every file asks `bases`. */
  base(key: string): SyncedBase | null {
    const all = this.bases(key);
    return all.length === 1 ? all[0]! : null;
  }

  /** The DISK side of the carrier's one base (`base`), or null. */
  get(key: string): string | null {
    return this.base(key)?.disk ?? null;
  }

  /** The base that stands AT `file`, or null: an agreement reached at another path names no base here. */
  baseAt(key: string, file: string): SyncedBase | null {
    return this.map.get(entryId(key, syncedPath(file)))?.base ?? null;
  }

  /**
   * THE REVERSE LOOKUP A BASE ENTRY GIVES: the one carrier whose base stands AT `file` (scoped to `bagId` where named), or null
   * where none stands there or several carriers' bases do. A mirror file reads back under the carrier the projector last
   * agreed at its path (`siteFileToTitle`, rule 0), so a title the projector sited by a uniquifier or a flatten reads home.
   */
  uriAt(file: string, bagId?: string): string | null {
    const uris = new Set<string>();
    for (const key of this.pathIndex().get(syncedPath(file)) ?? []) {
      const at = this.splitKey(key);
      if (bagId === undefined || at.bagId === bagId) uris.add(at.uri);
    }
    return uris.size === 1 ? uris.values().next().value ?? null : null;
  }

  /**
   * Record an agreement, and land its entry before returning. `file` names the content file the
   * agreement stands at; `hash` names the state both sides hold there. `doc` names the document whose records the agreement read, where the writer holds one, and
   * `heads` the heads it stood at then. The carrier's bases at other paths stand as they stood.
   */
  set(key: string, file: string, hash: string, doc?: string, heads?: readonly string[], observed?: string, meta?: string): void {
    const observation = observedDigest(observed);
    const entry: Entry = { key, base: {
      path: syncedPath(file), disk: hash,
      ...(observation !== undefined ? { observed: observation } : {}),
      ...(meta !== undefined ? { meta } : {}),
      ...(doc !== undefined && doc !== "" ? { doc } : {}),
      ...(heads !== undefined && heads.length > 0 ? { heads: [...heads] } : {}),
    } };
    const id = entryId(key, entry.base.path);
    const before = this.map.get(id) ?? null;
    this.put(entry);
    if (this.rests !== null && entry.base.doc !== undefined && entry.base.heads !== undefined) {
      // THE PIN WAITS ON ITS SEAL: it answers every read here at once, and reaches the directory once its heads rest. It
      // remembers the directory's entry it was set over, for the compare at its landing.
      const pin: PendingPin = { entry, over: this.dirPath === null ? null : readEntry(this.dirPath, key, entry.base.path), why: PENDING_ASKED, met: 0 };
      this.pendingEntries.set(id, pin);
      void this.landSealed(id, pin);
      return;
    }
    this.pendingEntries.delete(id);
    if (!this.land(entry)) this.takeBack(key, entry.base.path, before);
  }

  /** Record bytes just read at an existing base without advancing either side of its agreement.
   * Reread first so an old reader never resurrects a retired base or restores a sibling's old agreement.
   * A pending base retains its seal gate; no observation makes unsealed heads durable. A caller that just reread the
   * entry at `file` passes `read` false, and the entry reads once. */
  observe(key: string, file: string, diskHash: string, read = true): void {
    if (observedDigest(diskHash) === undefined) return;
    if (read) this.reread(key, file);
    const base = this.baseAt(key, file);
    if (base === null || base.observed === diskHash) return;
    this.set(key, file, base.disk, base.doc, base.heads, diskHash, base.meta);
  }

  /** How many pins stand in memory waiting on their seal. */
  get pending(): number { return this.pendingEntries.size; }

  /** The tree's projector stopped: every pin still waiting leaves with it
   *  (an ask in flight lands nothing). The entries this instance read stay readable; the directory holds what sealed. */
  dispose(): void { this.pendingEntries.clear(); }

  /** Whether this tree rests in a directory: a tree held in memory persists nothing, and no island owns its entries. */
  get persists(): boolean { return this.dirPath !== null; }

  /**
   * Whether a pin of THIS instance waits on its seal at `file` for this carrier. The pin lives in this instance's memory
   * alone (ONE OWNER OF PENDING STATE): another instance over the same directory answers false, and asks the owner.
   */
  pendingAt(key: string, file: string): boolean {
    return this.pendingEntries.has(entryId(key, syncedPath(file)));
  }

  /** A wave's base met this instance's pin waiting at `file` and waits with it: the pin counts the meeting for the shore. */
  metWaiting(key: string, file: string): void {
    const pin = this.pendingEntries.get(entryId(key, syncedPath(file)));
    if (pin !== undefined) pin.met += 1;
  }

  /** How many of the waves' bases met a pin that still waits: each waits on that pin's seal, and none landed an entry. */
  get waitingBases(): number {
    let n = 0;
    for (const pin of this.pendingEntries.values()) n += pin.met;
    return n;
  }

  /** Every pin standing in memory waiting on its seal, with why it waits (`pending: rest unread`, ...): the shore shows them. */
  pendingPins(): Array<{ readonly bagId: string; readonly uri: string; readonly path: string; readonly why: string }> {
    return [...this.pendingEntries.values()].map(({ entry, why }) => ({ ...this.splitKey(entry.key), path: entry.base.path, why }));
  }

  /**
   * THE SETTLE: ask the rest again for every pending pin, and land each whose heads now rest. The projector's idle and the
   * shore's flush call it; nothing calls it on a timer. Answers how many landed.
   */
  async settle(): Promise<number> {
    // AN ASK IN FLIGHT MAY READ THE REST AS IT STOOD BEFORE THIS SETTLE (ahead of a stand-down's seal): it answers first, and
    // every pin still pending after it asks afresh.
    const before = this.sealedLandings;
    await Promise.all([...this.asking.values()]);
    await Promise.all([...this.pendingEntries].map(([id, pin]) => this.landSealed(id, pin)));
    return this.sealedLandings - before;
  }

  /** The asks in flight, one per document and heads: a wave pins many carriers at one document's heads, and asks once. */
  private readonly asking = new Map<string, Promise<HeadsRestReading>>();

  /** Ask the rest whether `heads` of `doc` rest, joining an ask already in flight for the same pair. A fault reads `unread`. */
  private askRest(doc: string, heads: readonly string[]): Promise<HeadsRestReading> {
    const at = `${doc}\0${[...heads].sort().join(" ")}`;
    let ask = this.asking.get(at);
    if (ask === undefined) {
      ask = this.rests!(doc, heads).then((reading) => (reading === "rested" || reading === "waiting" ? reading : "unread"), () => "unread" as const).finally(() => { this.asking.delete(at); });
      this.asking.set(at, ask);
    }
    return ask;
  }

  /**
   * Ask whether one pending pin's heads rest, and land it where they do and it still stands as asked. THE LANDING COMPARES
   * AND SETS ON THE BASE IT READ, never last-writer-wins: the directory's entry for that path must still stand as the pin found
   * it when set (`over`). A sibling island that landed its own entry there meanwhile wrote the newer word, so the pending pin
   * drops with no write, and memory takes the directory's entry.
   */
  private async landSealed(id: string, pin: PendingPin): Promise<boolean> {
    const { entry } = pin;
    const reading = await this.askRest(entry.base.doc!, entry.base.heads!);
    // A NEWER PIN OR A REMOVAL OF THE SAME ENTRY SINCE THE ASK SUPERSEDES IT: only the pin still pending lands.
    if (this.pendingEntries.get(id) !== pin) return false;
    if (reading !== "rested") { pin.why = reading === "unread" ? PENDING_UNREAD : PENDING_WAITING; return false; }
    const stands = this.dirPath === null ? null : readEntry(this.dirPath, entry.key, entry.base.path);
    if (stands === undefined) { pin.why = PENDING_UNREAD_ENTRY; return false; }
    this.pendingEntries.delete(id);
    if (!sameEntry(stands, pin.over)) { this.takeBack(entry.key, entry.base.path, stands); return false; }
    if (!this.land(entry)) { this.takeBack(entry.key, entry.base.path, null); return false; }
    this.sealedLandings += 1;
    return true;
  }

  /** How many pending pins landed over this instance's life. */
  private sealedLandings = 0;

  /**
   * The disk refused an act on one entry: memory takes the directory's word for it. Where the disk refuses
   * that read too, memory keeps the entry this instance held before the act.
   */
  private takeBack(key: string, path: string, before: Entry | null): void {
    const stands = this.dirPath === null ? undefined : readEntry(this.dirPath, key, path);
    const entry = stands === undefined ? before : stands;
    if (entry !== null) this.put(entry); else this.drop(key, path);
  }

  /**
   * The base at `file` leaves, and its entry file with it, before this returns; the carrier's bases at
   * other paths stay. The entry file unlinks whether or not this instance ever read it: a sibling may
   * have pinned it since this instance loaded.
   */
  deleteAt(key: string, file: string): void {
    const path = syncedPath(file);
    const before = this.map.get(entryId(key, path)) ?? null;
    this.pendingEntries.delete(entryId(key, path));
    this.drop(key, path);
    if (this.dirPath === null) return;
    const leaf = entryFile(key, path), name = join(this.dirPath, leaf);
    const held = this.indexHolds();
    try { unlinkSync(name); } catch (err) {
      // An entry that already left needs no word. Any other refusal leaves the entry standing, and memory says so.
      if ((err as NodeJS.ErrnoException).code === "ENOENT") { this.indexName(leaf, false); return; }
      this.refused("remove", name, err);
      this.takeBack(key, path, before);
      return;
    }
    this.ownAct(leaf, false, held);
  }

  /**
   * R2 rename resolution — given a bag and a carrier's whole-carrier hash, answer the
   * UNIQUE live carrier URI that holds a base observing that exact content in that bag, else
   * null. Null on no match OR an AMBIGUOUS match (>1 live carrier shares the content —
   * two-carriers-same-content; the caller MUST NOT guess, mirroring the delete-gate's
   * decline-on-collision). Spelling-agnostic: every tagged spelling of one digest reads
   * one index key; a bare hash names no algorithm and resolves nothing.
   * A rename is confirmed by the CALLER (the moved uri differs AND the source file is
   * gone from disk — a copy leaves the source live and never resolves here).
   */
  renameSourceUri(bagId: string, hash: string): string | null {
    const ik = this.hashIndexKey(bagId, hash);
    if (ik === null) return null;
    const bucket = this.index().get(ik);
    if (!bucket || bucket.size !== 1) return null;         // unseen or ambiguous → decline, never guess
    return bucket.values().next().value ?? null;
  }

  /** Split a primary key `${bagId}\0${uri}` back into its two terms (NUL never
   *  appears inside a bagId or a lar: uri, so the first NUL is the sole boundary). */
  private splitKey(key: string): { bagId: string; uri: string } {
    const i = key.indexOf("\0");
    return i < 0 ? { bagId: "", uri: key } : { bagId: key.slice(0, i), uri: key.slice(i + 1) };
  }

  /** The reverse-index key for a (bagId, hash) pair — the hash canonicalized so every
   *  tagged spelling of one digest collapses together. A malformed or bare
   *  hash returns null (that observation simply stays out of the rename-index — it
   *  degrades to a fresh-adoption decision, never a crash). */
  private hashIndexKey(bagId: string, hash: string): string | null {
    try { return `${bagId}\0${tagDigest(hash)}`; } catch { return null; }
  }

  /** The reverse index over the entries as they stand (the index never persists). */
  private index(): Map<string, Set<string>> {
    if (this.byHash !== null) return this.byHash;
    const byHash = new Map<string, Set<string>>();
    for (const { key, base } of this.map.values()) {
      const { bagId, uri } = this.splitKey(key);
      const ik = this.hashIndexKey(bagId, base.disk);
      if (ik === null) continue;
      let bucket = byHash.get(ik);
      if (!bucket) { bucket = new Set(); byHash.set(ik, bucket); }
      bucket.add(uri);
    }
    return (this.byHash = byHash);
  }

  /** The path index over the entries as they stand (it never persists). */
  private pathIndex(): Map<string, Set<string>> {
    if (this.byPath !== null) return this.byPath;
    const byPath = new Map<string, Set<string>>();
    for (const { key, base } of this.map.values()) {
      let keys = byPath.get(base.path);
      if (!keys) { keys = new Set(); byPath.set(base.path, keys); }
      keys.add(key);
    }
    return (this.byPath = byPath);
  }

  /**
   * THE KĀPAE SHADOWS' OWN TREE (`kapae-shadow.ts`): a shadow file names no carrier home, so its entries rest apart from the
   * carriers' bases, in a `kapae/` directory inside this tree's own. Each entry keys by the bag and the title the shadow
   * sets aside, stands at the shadow file's path, and names the hash of the bytes the projector last wrote there (or
   * found already standing as its own write would leave them); the projector removes the entry as it lowers the shadow.
   * So the house remembers its last write of every shadow, and `lares surface commit` stages the lowering where the
   * disk still holds those bytes, as it stages a carrier the house agrees with. A tree held in memory keeps its shadow
   * entries in memory too.
   */
  shadows(): SyncedTree {
    return (this.shadowTree ??= new SyncedTree(this.dirPath === null ? null : join(this.dirPath, SHADOW_DIR)));
  }

  private shadowTree: SyncedTree | null = null;

  /**
   * A FOLDER MOVED WHOLE, ITS AGREEMENTS WITH IT: every base standing at or below `from` (this tree's entries and its shadows')
   * re-stands at the same place below `to`, its two hashes and its document kept, and leaves its old path, so no file reads
   * as vanished from where it stood and none as never agreed where it now stands. Answers how many entries moved.
   */
  movePaths(from: string, to: string): number {
    return this.moveOwnPaths(from, to) + this.shadows().moveOwnPaths(from, to);
  }

  /**
   * EVERY AGREEMENT AT OR BELOW `dir` LEAVES: a wiki founded for a folder that just arrived has agreed to nothing yet, whatever a
   * retired wiki of that name once held there. Answers how many entries left.
   */
  leavePaths(dir: string): number {
    const at = syncedPath(dir), below = (tree: SyncedTree): number => {
      const gone = [...tree.map.values()].filter(({ base }) => base.path === at || base.path.startsWith(at + sep));
      for (const { key, base } of gone) tree.deleteAt(key, base.path);
      return gone.length;
    };
    return below(this) + below(this.shadows());
  }

  private moveOwnPaths(from: string, to: string): number {
    const src = syncedPath(from), dst = syncedPath(to);
    let moved = 0;
    for (const { key, base } of [...this.map.values()]) {
      if (base.path !== src && !base.path.startsWith(src + sep)) continue;
      // THE MOVE CARRIES THE AGREEMENT WHOLE, its heads with it: a moved base still names the history it vouches for.
      this.set(key, dst + base.path.slice(src.length), base.disk, base.doc, base.heads, base.observed, base.meta);
      this.deleteAt(key, base.path);
      moved++;
    }
    return moved;
  }

  /** Every entry the tree holds: the carrier's bag and address beside its base. */
  entries(): Array<{ readonly bagId: string; readonly uri: string; readonly base: SyncedBase }> {
    return [...this.map.values()].map(({ key, base }) => ({ ...this.splitKey(key), base }));
  }

  /** How many entries the tree holds. */
  get size(): number {
    return this.map.size;
  }

  /**
   * One entry lands as its own file, whole: a temp file in the tree's directory, then a rename onto the
   * entry's name. No other entry gets read or rewritten, so a sibling writer's entries stand whatever this
   * instance held when it loaded.
   */
  private land(entry: Entry): boolean {
    if (this.dirPath === null) return true;
    const dir = this.dirPath;
    // The temp name carries a per-write nonce beside the pid: island projectors run as worker THREADS
    // of ONE process, so a pid-keyed name names one file twice. A leading dot keeps it out of every read.
    const tmp = join(dir, `.entry.${process.pid}.${++SyncedTree.writeSeq}.${randomBytes(4).toString("hex")}.tmp`);
    const file = entryFile(entry.key, entry.base.path), name = join(dir, file);
    const text = JSON.stringify({ key: entry.key, ...entry.base });
    const held = this.indexHolds();
    try {
      try { writeFileSync(tmp, text, "utf-8"); } catch (err) {
        if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
        mkdirSync(dir, { recursive: true });               // the first entry of a tree, or a directory a hand removed
        writeFileSync(tmp, text, "utf-8");
      }
      renameSync(tmp, name);
      this.ownAct(file, true, held);
      return true;
    } catch (err) {
      try { unlinkSync(tmp); } catch { /* it never landed, or it already left */ }
      this.refused("write", name, err);
      return false;
    }
  }

  /**
   * THE DISK REFUSED A ENTRY, AND THE TREE SAYS SO BY NAME. The caller takes the entry back from the directory
   * (`takeBack`), so its memory never claims a base no reader could meet, nor forgets one every reader
   * still meets. The first refusal of a write and the first of a removal each speak, naming the entry;
   * `refusals` counts all.
   */
  private refused(act: "write" | "remove", name: string, err: unknown): void {
    this.refusedCount += 1;
    if (this.spoke.has(act)) return;
    this.spoke.add(act);
    const why = (err as NodeJS.ErrnoException).code ?? (err instanceof Error ? err.message : String(err));
    console.warn(act === "write"
      ? `[synced-tree] the disk refused to write entry ${name} (${why}); the carrier keeps the base the directory holds, and the next agreement pins anew`
      : `[synced-tree] the disk refused to remove entry ${name} (${why}); the entry stays, and the carrier keeps that base`);
  }

  private refusedCount = 0;
  private readonly spoke = new Set<"write" | "remove">();
  /** How many entries the disk refused to write or to remove over this instance's life. */
  get refusals(): number { return this.refusedCount; }

  /**
   * Read the directory afresh: every entry, the entries of one carrier where `key` names it, or the one entry at `file`
   * where both name it. A sibling writer (another island, the ingest gesture) may have pinned or removed a base since this
   * instance loaded; a caller about to surface a divergence reads through here first, so a base a sibling pinned answers
   * before an alert does. Every change this instance made already rests in the directory, save a pin still waiting on its
   * seal, so the directory's word replaces this instance's own, and each pending pin stands over it.
   *
   * ONE CARRIER READS ITS OWN FILES. The directory holds every bag's entries, so a carrier's reread reads by name: the
   * file its path folds to, or every file its index names and every path this instance knows it at. Only the whole reread
   * lists the directory, and a carrier's reread lists it only once the directory moved under the index.
   */
  reread(key?: string, file?: string): void {
    if (this.dirPath === null) return;
    const dir = this.dirPath;
    if (key !== undefined && file !== undefined) { this.rereadAt(key, syncedPath(file)); return; }
    let entries: Entry[];
    if (key === undefined) entries = readNamed(dir, this.relist()).entries;
    else {
      if (!this.indexHolds()) this.relist();
      const names = new Set(this.named.get(stem(key)) ?? []);
      for (const id of this.byKey.get(key) ?? []) names.add(entryFile(key, this.map.get(id)!.base.path));
      entries = readNamed(dir, names, key).entries;
    }
    for (const entry of key === undefined ? [...this.map.values()] : [...(this.byKey.get(key) ?? [])].map((id) => this.map.get(id)!)) {
      this.drop(entry.key, entry.base.path);
    }
    for (const entry of entries) this.put(entry);
    // A PIN WAITING ON ITS SEAL STANDS OVER THE DIRECTORY'S WORD: it rests nowhere yet, and stays this instance's own.
    for (const { entry } of this.pendingEntries.values()) if (key === undefined || entry.key === key) this.put(entry);
  }

  /** Read the one entry at `path` afresh: the directory's word replaces this instance's own, and a pending pin stands over it. */
  private rereadAt(key: string, path: string): void {
    const pin = this.pendingEntries.get(entryId(key, path));
    if (pin !== undefined) { this.put(pin.entry); return; }
    const stands = readEntry(this.dirPath!, key, path);
    if (stands) this.put(stands); else this.drop(key, path);
  }

  /** Per-process write counter — one half of the temp file's unique name. */
  private static writeSeq = 0;
}

/** The agreements at or below `dir` whose file stands on disk, or stands at the same place below `files`. */
const standingBases = (tree: SyncedTree, dir: string, files = dir): number => {
  const at = syncedPath(dir);
  return [...tree.entries(), ...tree.shadows().entries()].filter(({ base }) => (base.path === at || base.path.startsWith(at + sep)) && existsSync(syncedPath(files) + base.path.slice(at.length))).length;
};

/**
 * ONE ROAD MOVES A FOLDER THE HOUSE PROJECTS, a face's and a realm's alike: what the house last agreed with each file goes ahead of the
 * folder, so words typed while the house slept read as an edit there. A move cut between the two finishes at the next settle, which finds
 * agreements naming the place ahead while their files stand here. Where the agreements standing after differ in number from those before,
 * the folder goes back and `why` says so. Answers how many agreements went along.
 */
export function carryFolder(tree: SyncedTree, from: string, to: string): { readonly bases: number; readonly why: string | null } {
  const before = standingBases(tree, from) + standingBases(tree, to, from), bases = tree.movePaths(from, to);
  let why: string | null = null;
  try {
    mkdirSync(dirname(to), { recursive: true });
    renameSync(from, to);
    const after = standingBases(tree, to);
    if (after !== before) { why = `${before} agreed file(s) stood before the move and ${after} after`; renameSync(to, from); }
  } catch (e) { why = e instanceof Error ? e.message : String(e); }
  if (why !== null) tree.movePaths(to, from);
  return { bases, why };
}
