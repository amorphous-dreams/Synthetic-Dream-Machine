/**
 * ingest-scan — THE DISK→RECORDS GESTURE'S PURE MACHINERY, in the node (tideline-surface #/seam point 1). The scan, the
 * candidates, the deletions, the standing helpers, the settle and the siting call stand here, behind a SUBMIT PORT
 * (`IngestSubmit`) the caller fills; the island's gate supplies the third leg:
 *
 *   scan    walk source for carriers, derive each uri by the address siting rule, NFC-assert at the shore, hash, diff the
 *           disk hash against the base's disk side
 *   submit  pack NEW+CHANGED carriers (hashes riding with the text) into one INGEST verb (`ingestWaveArgs`); the CLI submits
 *           it over the verb socket (`lares ingest`), the vessel to its own daemon island
 *           (`islandIngestSubmit`)
 *
 * The gesture holds the disk grant and the Synced tree; the island holds neither (readiness reads local on both sides of
 * the shore). A watcher fires this gesture on a settle instead of on an operator keystroke; the vessel fires it over the
 * worn face's pool (`poolIngestPorts`), so an edit made there flows back into the house by itself, as an UNATTENDED wave.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/working-procedures
 */

import { CANON_EDITS, canonDrawnOver } from "./settled-mark.js";
import { readFileSync, readdirSync, statSync, existsSync, lstatSync } from "node:fs";
import { damagedAt, isGone, lockedAt, readsAsText, SPLIT_LETTERS, splitsLetters, standsAt } from "./file-stands.js";
import { dirname, join, resolve, sep, extname, relative } from "node:path";
import { serialLane } from "@lararium/mesh/nalu";
import { newChangeId } from "@lararium/mesh/residency-actions";
import { newRequestId, VERB_RESULT_KEY } from "@lararium/mesh/verb-tiddler";
import { carrierHash } from "@lararium/mesh/crypto";
import { digestsEqual } from "@lararium/mesh/agile-digest";
import { BAG_MANIFEST_FILE } from "@lararium/mesh/bag-manifest";
import { ridesAsPointer, mediaTypeFromExt, isOversizedBody } from "@lararium/mesh/content-handle";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { type WaveLimits, type WaveWeight, takeCrest, scaleLimits, addWeight, fitsWave } from "@lararium/mesh/wave-crest";
import { yieldToHost } from "@lararium/mesh/host-task";
import { INGEST_WAVE_LIMITS, INGEST_WAVE_OVER_BUDGET, RECORD_OBJECTS, ingestCarrierWeight } from "@lararium/mesh/ingest-wave-budget";
import { canonicalizeCarrierText } from "@lararium/tw5/carrier-canonical";
import { SyncedTree, syncedTreeKey, syncedTreeDir } from "./synced-tree.js";
import type { WikiAtPlace } from "./face-realm-folders.js";
import { bagsFileToUri, carrierBaseRelPath, houseIgnored, isViewStateTitle, isAtomicTemp, siteFileToTitle, facePlaneOf, facePlaneSiteDir, facePrivateFolders, facePrivatePlaceOf, facePrivateRel, type FacePrivatePlace, FACES_PROJECTION_DIR, FACE_PLANES, REALMS_PROJECTION_DIR, REALM_PLANES, TEMP_LAYER_DIR, type FacePlane, type FileSiting } from "./bag-paths.js";
import { larProjectionCheckpointDir } from "./vessel-paths.js";
import { KAPAE_EXT, readKapaeShadow } from "./kapae-shadow.js";
import { IslandVerbRefused } from "./island-verb-ask.js";
import { sidecarStaged } from "./disk-projector/temp-name.js";
import { WORKSPACE_SKIP, type FacePoolPorts } from "./watch-core.js";
import type { BaseFromGit } from "./pool-head.js";

export type ScanStatus = "new" | "unchanged" | "changed" | "non-nfc" | "deleted" | "renamed";

/** A vanished carrier the Synced tree still projects — the WIRE shape: rides an INGEST wave's
 *  `deletions[]` exactly as `resolveRenames`/`submitIngest` send it. No `file` here (§2.2) — a
 *  rename-deletion's `file` would be the NEW home a renamed entry's OWN uri already names, never a
 *  usable path for the VANISHED source uri this record carries, so a reader that re-stat'd it (the
 *  watcher's causal rescan) would stat the wrong file entirely. The island gate splits rename
 *  re-links from tombstones off `uri` alone. */
export interface PendingDeletion {
  readonly uri:        string;
  readonly syncedHash: string;
}

/** The WATCHER-LOCAL shape (§2.2): a `PendingDeletion` this process can re-find on disk because IT
 *  (never the island, never a whole-source rename) scanned it FROM a real path — `deletionsOf`,
 *  `pendingDeletes`, and `dueDeletions` all deal in this shape, with `file` REQUIRED and no `?? uri`
 *  fallback (L7): a `lar://` uri stat'd as a path always reads absent, so a silent fallback there
 *  would have let a `file`-less pending delete ride on the grace timer's patience alone, never the
 *  causal rescan M9 built. */
export interface ArmedDeletion extends PendingDeletion {
  readonly file: string;
}

export interface ScanEntry {
  readonly file:       string;
  readonly uri:        string;
  readonly text:       string;
  readonly diskHash:   string;
  readonly syncedHash: string | null;
  /** The heads that agreement names, where its page's layer keeps a history. */
  readonly syncedHeads?: readonly string[];
  /** THE BASE CAME FROM THE POOL'S HEAD (`pool-head`, face-pools A5): no synced base stood, so HEAD's bytes count as the last agreed state.
   *  The island drops such a base where the records hold nothing under the carrier (no record, no base). Absent for a base the Synced tree holds. */
  readonly headBase?:   true;
  readonly status:     ScanStatus;
  /** The file's extension (".mem" / ".tid" / ".json" / ".md" …); rides the
   *  INGEST carrier so the island routes by TW5's own filetype registry. */
  readonly ext:        string;
  /** The body failed the utf8 round-trip (a raw binary shard rides base64) — the CAS stager
   *  decodes it back to raw bytes before hashing a pointer-kind carrier. */
  readonly binary?:    boolean;
  /** Raw `<file>.meta` sidecar text when one sits beside a content file — rides
   *  the carrier so the island keeps the sidecar's fields across a body edit.
   *  Absent for a self-contained filetype (`.mem`/`.tid`) or no sidecar. */
  readonly meta?:      string;
  /** R2 — set on a `renamed` entry: the VANISHED source URI whose byte-identical
   *  observation this carrier re-homes. The entry rides as an ADD (so the island
   *  re-links records change-id-preserving, `pairRenames`), the source rides
   *  the wave as a rename-deletion, and the CLI moves the observation post-confirm. */
  readonly renameFrom?: string;
}

/** The two maps TiddlyWiki names for its own loader. In a folder they speak for the house that wrote them, never for the reader. */
const TRAVELLED_MAP = /[\\/]\$__config_OriginalTiddler(Hashes|Paths)\.[^\\/]+$/;

/** A file a scan read no carrier from, and why: every file a scan lists lands as an entry, a shadow, or one of these. */
export interface ScanSkip {
  readonly file: string;
  readonly why:  string;
  /** The file holds words no address claims (`FileSiting`): a pour tells a person. */
  readonly left?: true;
}

/** The lines a person reads for a scan's skips: each file beside its reason, never a bare count. */
export function skipLines(skipped: readonly ScanSkip[]): string[] {
  return skipped.map((s) => `skips: ${s.file} (${s.why})`);
}

export interface ScanResult {
  readonly entries:    ScanEntry[];
  /** NO SILENT SKIPS: each file the scan read no carrier from, named with why. Over a source holding no kāpae shadow,
   *  `skipped.length + entries.length` equals the files the scan was handed (a shadow speaks in `shadows` or
   *  `refusedShadows`, and a carrier its own shadow stands beside rides out under that shadow's raise). */
  readonly skipped: ScanSkip[];
  /** R2 — the rename-deletions a FULL scan discovered (each `renamed` entry's gone
   *  source), threaded into the INGEST wave's `deletions[]` so the island pairs
   *  them and re-homes records. Absent on a partial (watcher) scan, which pairs
   *  its own vanished set by content (`pairedDeletions`). */
  readonly renameDeletions?: PendingDeletion[];
  /** THE KĀPAE THE SOURCE SPEAKS: each title a shadow file (`<stem>.kapae`) names, where its bytes prove a
   *  raise and agree with the title its siting derives. The wave raises a kāpae over each, and no entry
   *  carries a shadowed title (remove-wins inside one export). Absent where the source holds no shadow. */
  readonly shadows?: string[];
  /** The shadow files that proved no kāpae, each with the refusal that names why. */
  readonly refusedShadows?: Array<{ readonly file: string; readonly refusal: string }>;
}

/** Open the Synced tree at the canonical projection checkpoint (larProjectionCheckpointDir() —
 *  runtime vessel state inside the hearth, not corpus). */
export function openSyncedTree(): SyncedTree {
  return new SyncedTree(syncedTreeDir(larProjectionCheckpointDir()));
}

/**
 * Read a carrier's bytes as the string form the gesture carries — utf8 for a text
 * file, base64 for a binary one (image/PDF). The detection needs no registry and no
 * extension list: bytes that survive a utf8 round-trip ARE text; bytes that do not
 * ARE binary, and ride as base64. THE BLOB LAW then reads the TYPE: a pointer-kind
 * carrier's base64 decodes back to raw bytes at the CAS stager (`stageBodyToCas`) and
 * rides a pointer; a utf8 body rides inline. A base64 body carries no SOH heading, so
 * it never routes to the memetic path.
 */
export function readCarrierText(file: string): { text: string; binary: boolean } {
  const buf  = readFileSync(file);
  const utf8 = buf.toString("utf8");
  if (readsAsText(buf)) return { text: utf8, binary: false };
  return { text: buf.toString("base64"), binary: true };
}

/**
 * List the carriers under a source — a directory walks recursively for every
 * REAL file (a `.meta` sidecar rides with its content file, never as a carrier
 * of its own), a single file lists itself. Returns null when the source does
 * not resolve. Filetype routing is the ISLAND's job (TW5's registry); the Node
 * gesture only enumerates + carries the extension. Observations only, never a
 * work queue (scan reads truth, events carry hints).
 */
export function listCarriers(source: string): string[] | null {
  const listed = listSourceFiles(source);
  return listed === null ? null : listed.filter((f) => !f.endsWith(KAPAE_EXT));
}

/** Every file a source lists: the carriers and the kāpae shadow files beside them. */
export function listSourceFiles(source: string): string[] | null {
  let st;
  try { st = statSync(source); } catch { return null; }
  if (!st.isDirectory()) return [source];
  // A bag's OWN declaration is DISK-OWNED and never becomes a record (operator ruling, 2026-08-08). Seeded,
  // it would land in the bag's document and then round-trip through the projection — after which a wiki edit
  // could re-home the bag or loosen its cap-tier. A declaration a rendered surface can move is a declaration
  // nothing holds, so the authority stays on disk where `lares bag declare` writes it. Only the holding
  // ROOT's manifest is excluded: a meme deeper in the tree may legitimately carry that name.
  const bagDeclaration = join(source, BAG_MANIFEST_FILE);
  return (readdirSync(source, { recursive: true }) as string[])
    .map((f) => join(source, f))
    .filter((f) => { try { return statSync(f).isFile(); } catch { return false; } })
    // A `.meta` sidecar carries a content file's fields — it lands WITH that
    // file at the shore, never as a standalone carrier.
    .filter((f) => !f.endsWith(".meta"))
    .filter((f) => f !== bagDeclaration)
    // THE ONE LIST THE HOUSE IGNORES (`HOUSE_IGNORED`): a workspace's tooling, the shore's renders, orphan folders, atomic temps.
    .filter((f) => houseIgnored(relative(source, f)) === null);
}

/** Derive a file's carrier-root URI for one mirror plane (bags/ canon vs
 *  wikis/ working write-layer). The watcher and CLI both feed a source; this
 *  names which address reverse-derivation an entry carries. A file no rule reads answers null, or `{ why }` naming the reason
 *  the scan's skip carries (a bare null reads "no address derives"). */
export type FileToUriFn = (root: string, file: string) => string | null | { readonly why: string; readonly left?: true };

/** The mirror directories a vessel reads — `LAR_BAGS` / `LAR_WIKIS` (cli `larBagsDir()` / `larWikisDir()`),
 *  which may sit outside `LAR_ROOT`, and the house's projections root (`<root>/projections`), whose `bags/` and
 *  `wikis/` read the same way. */
export interface MirrorDirs { readonly bags: string; readonly wikis: string; readonly projections?: string }

/**
 * Pick the address reverse-derivation by which mirror plane the source sits in.
 * Under the wikis dir → the working write-layer ingest-back derivation
 * (the editing plane); else the bags dir canon derivation. Designation of the
 * target bag stays the caller's (`to=`); the plane only drives the URI.
 * `dirs` defaults to `<root>/bags` and `<root>/wikis`; the returned function derives against `dirs`
 * and ignores the root its caller hands it.
 *
 * A REALM ROOT (`<root>/realms/<realm pet name>/`) reads as its `wikis` and `bags` planes, one folder per slug each.
 *
 * A FACE ROOT (`<root>/faces/<pet name>/`) reads as its own planes: the root holds the `wiki` and `canon`
 * folders, and each realm folder holds that face's `personal` layer per wiki
 * (`<realm>/wikis/<slug>/personal`). A `temp` layer never reads back. Every plane
 * reads through the projector's siting run backward (`siteMirrorFile`), so a plain-title file derives its title as a loci
 * carrier derives its address; `tree` lends rule 0, the base at the path.
 */
export function fileToUriForSource(
  root: string, source: string,
  dirs: MirrorDirs = { bags: join(root, "bags"), wikis: join(root, "wikis") },
  tree?: SyncedTree,
): FileToUriFn {
  const abs = resolve(source);
  const under = (dir: string): boolean => { const r = resolve(dir); return abs === r || abs.startsWith(r + sep); };
  const faces = dirs.projections === undefined ? null : resolve(dirs.projections, FACES_PROJECTION_DIR);
  if (faces !== null && under(faces)) {
    return (_root, file) => {
      const abs = resolve(file);
      const [face = "", ...rest] = abs.startsWith(faces + sep) ? abs.slice(faces.length + 1).split(sep) : [];
      if (face === "" || rest.length === 0) return { why: `stands outside any face's planes under ${faces}` };
      return titleOf(siteFaceFile(join(faces, face), file, tree));
    };
  }
  // A REALM ROOT (`<root>/realms/<realm pet name>/`) reads as its two planes: `wikis` (one workspace folder per slug) and
  // `bags` (one canon folder per slug), each by the projector's siting run backward over that plane.
  const realms = dirs.projections === undefined ? null : resolve(dirs.projections, REALMS_PROJECTION_DIR);
  if (realms !== null && under(realms)) {
    return (_root, file) => {
      const abs = resolve(file);
      const [realm = "", plane = ""] = abs.startsWith(realms + sep) ? abs.slice(realms.length + 1).split(sep) : [];
      if (realm === "" || (plane !== REALM_PLANES.wikis && plane !== REALM_PLANES.bags)) return { why: `stands outside any realm's wikis or bags under ${realms}` };
      return titleOf(siteMirrorFile(join(realms, realm, plane), file, tree));
    };
  }
  const projected = dirs.projections === undefined ? null
    : under(join(dirs.projections, "bags")) ? join(dirs.projections, "bags")
    : null;
  const dir = projected ?? (under(dirs.wikis) ? dirs.wikis : dirs.bags);
  return (_root, file) => titleOf(siteMirrorFile(dir, file, tree));
}

/**
 * THE TITLE A FACE ROOT'S FILE READS BACK UNDER, by the plane its path rests under (`facePlaneOf`): a private layer's file
 * (`<realm>/wikis/<slug>/personal/`) against its wiki's folder, the daemon wiki
 * (`wikis/daemon/`) and its canon (`bags/daemon/`) by the projector's siting run backward over their shelf (`facePlaneSiteDir`). A `temp`
 * layer never reads back, nor does a `draft` folder (the pour empties it into `personal`), and a path under no plane reads none. `tree` lends rule 0, the base at the path.
 */
export function siteFaceFile(root: string, file: string, tree?: SyncedTree): FileSiting {
  const own = facePrivatePlaceOf(relative(root, file));
  if (own?.layer === "personal") return siteMirrorFile(facePlaneSiteDir(root, own), file, tree);
  if (own !== null) return { why: `a face's ${own.layer} folder holds what a session drops, never read back` };
  const plane = facePlaneOf(relative(root, file)) as keyof typeof FACE_PLANES | null;
  if (plane === null) return { why: `stands under no plane of the face root ${root}` };
  return siteMirrorFile(facePlaneSiteDir(root, plane), file, tree);
}

/** A siting as a `FileToUriFn` answers it: the title, or the `{ why }` the scan's skip carries. */
export const titleOf = (sited: FileSiting): string | { readonly why: string; readonly left?: true } => ("why" in sited ? sited : sited.title);

/**
 * THE TITLE A MIRROR FILE READS BACK UNDER, or why it reads none: the projector's siting run backward (`siteFileToTitle`) over
 * one plane, the synced base at the file's path first where a tree stands. VIEW STATE (`HOUSE_IGNORED.viewState`: the story
 * list, a fold state) reads back only where a base stands at its path; every other `$:/` title reads home, the reader's own
 * book of names (`$:/lares/names/<key>`) among them.
 */
export function siteMirrorFile(planeDir: string, file: string, tree: SyncedTree | undefined): FileSiting {
  const sited = siteFileToTitle({ planeDir, ...(tree !== undefined ? { uriAt: (path: string) => tree.uriAt(path) } : {}) }, file);
  if ("title" in sited && sited.by !== "base" && isViewStateTitle(sited.title)) return { why: `${sited.title} names view state, which stays with the face that set it` };
  return sited;
}

/**
 * The two-leg diff over an explicit carrier list: derive uri, NFC-assert, hash,
 * compare against the Synced tree. The watcher feeds the buffered changed paths
 * here; the CLI feeds the whole walked source. `fileToUri` names the mirror
 * plane (default bags/ canon; wikis/ for working ingest-back).
 */
export function scanFiles(
  root:  string,
  files: readonly string[],
  toBag: string,
  tree:  SyncedTree,
  fileToUri: FileToUriFn = bagsFileToUri,
  /** HEAD's words for a file with no synced base (`poolHeads`): absent, no git history stands in for a base. */
  heads?: BaseFromGit,
): ScanResult {
  const entries: ScanEntry[] = [];
  const skipped: ScanSkip[] = [];
  const shadows = new Set<string>();
  const refusedShadows: Array<{ file: string; refusal: string }> = [];
  const listings = new Map<string, readonly string[]>();
  const listed = (dir: string): readonly string[] => {
    let names = listings.get(dir);
    if (names === undefined) { try { names = readdirSync(dir); } catch { names = []; } listings.set(dir, names); }
    return names;
  };
  for (const file of files) {
    // AN ATOMIC WRITER'S TEMP CARRIES NO RECORD, on every road that hands a path here: read as one, its suffix would land
    // as the record's `type` (`.lar-tmp-7`, through the extension's text/plain fallback). It passes unnamed.
    if (isAtomicTemp(file)) continue;
    // A CARRIER THE PROJECTOR HOLDS MID-WRITE reads nothing: its body stands, its `.meta` stands staged beside it, and a read
    // between the two would site it by its filename and land a stray record. The projector pins its base once both land.
    if (sidecarStaged(file, listed(dirname(file)))) { skipped.push({ file, why: "the projector holds it mid-write: its .meta stands staged beside it" }); continue; }
    // A FILE THAT STANDS LOCKED holds words nobody here read: named with its reason, it reads as no removal and as no page. A
    // locked `.meta` holds its body back too, for the page would enter without its own fields.
    const shut = [file, `${file}.meta`].map((path) => ({ file: path, why: lockedAt(path) })).find((path) => path.why !== null);
    if (shut !== undefined) { skipped.push({ file: shut.file, why: shut.why!, left: true }); continue; }
    if (TRAVELLED_MAP.test(file)) { skipped.push({ file, why: "a map of files that nothing here reads; it may leave by a person's hand" }); continue; }
    const sited = fileToUri(root, file);
    if (sited === null || typeof sited !== "string") { skipped.push({ file, why: sited?.why ?? "no address derives from its path", ...(sited === null || sited.left ? { left: true } : {}) }); continue; }
    const uri = sited;
    const ext = extname(file);
    // A KĀPAE SHADOW speaks an exclusion: it names a title and carries no record of its own.
    if (ext === KAPAE_EXT) {
      let text: string;
      try { text = readFileSync(file, "utf8"); } catch { skipped.push({ file, why: "a kāpae shadow gone from disk speaks nothing" }); continue; }
      const read = readKapaeShadow(text);
      if ("refusal" in read) { refusedShadows.push({ file, refusal: read.refusal }); continue; }
      if (read.title !== uri) { refusedShadows.push({ file, refusal: "kapae-shadow-title-disagrees-with-siting" }); continue; }
      shadows.add(uri);
      continue;
    }
    let text: string;
    let binary: boolean;
    try { ({ text, binary } = readCarrierText(file)); } catch (error) {
      if (!isGone(error)) { skipped.push({ file, why: `its bytes did not read (${error instanceof Error ? error.message : String(error)})`, left: true }); continue; }
      // A path gone from disk where a base stands AT THAT PATH = a vanished carrier (the watcher feeds
      // vanished paths; it tombstones none and hands each to the vessel's shore, where it stands pending
      // until a person answers). A gone path that holds no base skips: no agreement ever stood there.
      const goneSynced = tree.baseAt(syncedTreeKey(toBag, uri), file)?.disk ?? null;
      if (goneSynced !== null) entries.push({ file, uri, text: "", diskHash: "", syncedHash: goneSynced, status: "deleted", ext });
      else skipped.push({ file, why: "gone from disk, and no base ever stood at its path" });
      continue;
    }
    // A DAMAGED FILE enters as no page: carried as base64, a `.tid` would read as a page with nothing in it, and the house would draw that page
    // over the file.
    const hurt = [file, `${file}.meta`].map((path) => ({ file: path, why: path === file && !binary ? null : damagedAt(path) })).find((path) => path.why !== null);
    if (hurt !== undefined) { skipped.push({ file: hurt.file, why: hurt.why!, left: true }); continue; }
    // The NFC shore assertion (spec: memetic-wikitext-framing #carrier-bytes) — foreign
    // TEXT bytes first walk in HERE; non-NFC refuses loudly, never enters. A binary
    // carrier rides base64 (pure ASCII), so the NFC law does not touch it.
    if (!binary && splitsLetters(text)) {
      entries.push({ file, uri, text, diskHash: "", syncedHash: null, status: "non-nfc", ext });
      continue;
    }
    // Pair a `.meta` sidecar sitting beside a content file — its fields ride WITH
    // the carrier, AND fold into the observation hash: `.meta` holds LIVE metadata
    // for the entity, so an edit to it alone must read as CHANGED (a body-only
    // hash let a field-only edit slip past the echo gate).
    let meta: string | undefined;
    try {
      const metaPath = file + ".meta";
      if (existsSync(metaPath)) meta = readFileSync(metaPath, "utf8");
    } catch { /* no readable sidecar — a self-contained filetype needs none */ }
    let diskHash     = carrierHash(text, meta);
    // A file whose bytes stand where the last agreement left them reads `unchanged`.
    // A BASE STANDS AT ONE PATH: an agreement the carrier reached at another path names no base for this file.
    const base       = tree.baseAt(syncedTreeKey(toBag, uri), file);
    // Hashes ride tagged (`carrierHash` emits `sha256:…`; the tree stores the same
    // tagged form); `digestsEqual` compares them as `(algo, hex)`.
    // A STRAY `.meta` (beside a carrier whose render holds no metaBody) stays out of the disk's state, as the projecting leg
    // and `pinAgreement` read it: the base then names the body alone, so the body-only hash stands in where it agrees.
    // It stays out only where it names nothing the carrier does not already hold (its own title, or a line its own header
    // carries): a field the hand added there reads `changed` and ingests, as a hand edit does.
    if (base !== null && meta !== undefined && !digestsEqual(diskHash, base.disk) && metaHoldsNothingNew(meta, text, uri)) {
      const bodyOnly = carrierHash(text, undefined);
      if (digestsEqual(bodyOnly, base.disk)) diskHash = bodyOnly;
    }
    const status: ScanStatus =
      base === null ? "new" : digestsEqual(diskHash, base.disk) ? "unchanged" : "changed";
    const syncedHash = base?.disk ?? null;
    entries.push({ file, uri, text, diskHash, syncedHash, status, ext, binary, ...(base?.heads !== undefined ? { syncedHeads: base.heads } : {}), ...(meta !== undefined ? { meta } : {}) });
  }
  // NO SYNCED BASE: the pool's HEAD stands in where it holds the file (a re-found cleared the tree, the pool kept its
  // history). The entry still reads `new` and rides the wave, so the island weighs it against the records and drops the
  // HEAD base where they hold nothing. The entries read after the walk, so one batch answers them all.
  if (heads !== undefined) {
    const baseless = (entry: ScanEntry): boolean => entry.status === "new" && !entry.binary;
    heads.prime?.(entries.filter(baseless).map((entry) => entry.file));
    entries.forEach((entry, i) => {
      const head = baseless(entry) ? heads(entry.file) : null;
      if (head === null) return;
      entries[i] = { ...entry, syncedHash: carrierHash(head.body, head.meta), headBase: true as const };
    });
    heads.endPass?.();
  }
  // REMOVE-WINS INSIDE ONE EXPORT: a carrier standing beside the shadow of its own title carries nothing.
  // `familiesOf` leans on this strip: see its note.
  const kept = shadows.size > 0 ? entries.filter((entry) => !shadows.has(entry.uri)) : entries;
  return {
    entries: kept, skipped,
    ...(shadows.size > 0 ? { shadows: [...shadows].sort() } : {}),
    ...(refusedShadows.length > 0 ? { refusedShadows } : {}),
  };
}

/**
 * ONE BASE A WAVE NAMES: the carrier, the file the agreement stands at, the bytes the disk held there, and the drawing
 * the wave knows the records carry. A caller that owns its tree lands it whole (`landBases`). The door to an island sends the
 * carrier, the file and a rename's source alone (`islandBaseDoor`): the island reads every hash, the document and the heads
 * itself, so nothing a caller computed lands in an island's tree.
 */
export interface BaseAsk {
  readonly uri: string;
  /** The content file the agreement stands at. */
  readonly file: string;
  /** The whole-carrier hash of the bytes the wave's scan read there. */
  readonly disk: string;
  /** The hash of the drawing the records carry, where the wave holds one. A base pins only where the file already stands as that
   *  drawing; any other file waits for the house to draw it. */
  readonly records?: string;
  /** The causal heads the wave's records landed at (the entry's own, else its wave's): the base vouches for that history. */
  readonly heads?: readonly string[];
  /** A RENAME THE ISLAND CONFIRMED: the vanished source this carrier re-homed from. The source's base of these bytes gives
   *  its document and its heads to the new entry, and leaves where its own file stands no more. */
  readonly from?: string;
  /** THE WAVE TURNED THIS FILE DOWN, and no record moved to wake the projector: it weighs the file as it stands, and its words wait as a
   *  draft that says why. Only an unattended wave asks so; a person's own gesture answers them where they ran it. */
  readonly refused?: true;
}

/** What the owner answers a wave's bases, by count: every ask lands in exactly one. */
export interface BaseAnswer {
  /** An entry the owner's tree took: it landed, or it waits pending on its seal as the owner's own pin. */
  readonly recorded: number;
  /** A base the tree already named, entry for entry: nothing moved. */
  readonly kept: number;
  /** A pin of the same agreement already waits on its seal there: the ask waits with it. */
  readonly waiting: number;
  /** The file moved since the wave's scan: its next reader owns that observation, and nothing recorded. */
  readonly moved: number;
  /** The island that projects the bag reads no file there (it left, or it rests where that island cannot read): nothing lands, and the next scan asks again. */
  readonly unread: number;
  /** The file lies outside every ordinary mirror root of the bag: no pin lands there, and a rescan changes nothing. */
  readonly outsideMirror: number;
  /** The island read the file and its own records, and they say different things (or it holds no such record): no agreement
   *  stands to pin, and the gate weighs the carrier as it stands. */
  readonly differs: number;
  /** No owner answered (the door faulted or refused, or no island projects the bag): nothing recorded, and the next wave
   *  over the file asks again. */
  readonly owed: number;
  /** Why the owner gave no answer, where `owed` counts any. */
  readonly why?: string;
}

const NO_BASES: BaseAnswer = { recorded: 0, kept: 0, waiting: 0, moved: 0, unread: 0, outsideMirror: 0, differs: 0, owed: 0 };
const sumBases = (a: BaseAnswer, b: BaseAnswer): BaseAnswer => ({
  recorded: a.recorded + b.recorded, kept: a.kept + b.kept, waiting: a.waiting + b.waiting, moved: a.moved + b.moved,
  unread: a.unread + b.unread, outsideMirror: a.outsideMirror + b.outsideMirror, differs: a.differs + b.differs, owed: a.owed + b.owed,
  ...((a.why ?? b.why) !== undefined ? { why: (a.why ?? b.why)! } : {}),
});
/** The asks a wave's next scan reads as agreed: taken, already named, or waiting on the owner's pin. */
const basesAnswered = (a: BaseAnswer): number => a.recorded + a.kept + a.waiting;

/**
 * LAND A WAVE'S BASES IN A TREE THE CALLER ITSELF OWNS (`SyncedTree`, ONE OWNER OF PENDING STATE): the gesture's own process,
 * over a tree no island stands over (a tree held in memory, a rig, a caller that lends its own submit). An island never
 * runs this on a caller's word: it reads each agreement itself (`pinAgreement`, `disk-projector.ts`; the shore's `base`
 * act). `doc` names the document the owner reads for the bag, where it names one.
 *
 *   · THE FILE MOVED SINCE THE WAVE HASHED IT (the wave hashed it last, `baseAsksOf`): its next reader owns that observation.
 *   · A PIN OF THE SAME AGREEMENT WAITS THERE: the ask waits with it (`metWaiting`). The pin lands the entry, with its heads,
 *     once they rest; the projector's own echo meets this.
 *   · THE TREE ALREADY NAMES THE AGREEMENT, with heads or with none to add: the entry stays put.
 *   · THE FILE STANDS OTHERWISE THAN THE RECORDS' DRAWING, or nothing names that drawing: no agreement stands to pin (`differs`).
 *   · ELSE THE ENTRY SETS, with the owner's document and the wave's heads. A newer agreement supersedes a waiting pin.
 */
export function landBases(tree: SyncedTree, bag: string, asks: readonly BaseAsk[], doc?: string): BaseAnswer {
  const tally = { recorded: 0, kept: 0, waiting: 0, moved: 0, unread: 0, outsideMirror: 0, differs: 0, owed: 0 };
  for (const ask of asks) {
    if (ask.refused === true) { tally.differs += 1; continue; }
    const now = diskNow(ask.file);
    if (now !== null && !digestsEqual(now.disk, ask.disk)) { tally.moved += 1; continue; }
    const key = syncedTreeKey(bag, ask.uri);
    // The base the source held for these bytes travels with a confirmed rename: its document, its heads.
    const fromKey = ask.from !== undefined ? syncedTreeKey(bag, ask.from) : null;
    const carried = fromKey === null ? [] : tree.bases(fromKey).filter((b) => digestsEqual(b.disk, ask.disk));
    const source = carried[0];
    const standing = tree.baseAt(key, ask.file);
    const stood = standing !== null && digestsEqual(standing.disk, ask.disk);
    if (ask.records !== undefined ? !digestsEqual(ask.records, ask.disk) : source === undefined && !stood) { tally.differs += 1; continue; }
    const heads = ask.heads !== undefined && ask.heads.length > 0 ? ask.heads : source?.heads;
    const entryDoc = source?.doc ?? doc;
    // A BASE LEAVES WITH ITS OWN FILE: the source gives up each base of these bytes whose file stands no more.
    if (fromKey !== null) for (const b of carried) if (!existsSync(b.path)) tree.deleteAt(fromKey, b.path);
    const agrees = stood;
    if (agrees && tree.pendingAt(key, ask.file)) { tree.metWaiting(key, ask.file); tally.waiting += 1; continue; }
    // A ENTRY THAT ALREADY NAMES THIS AGREEMENT STAYS PUT, unless the wave names heads the entry lacks: an entry rewritten headless
    // would drop the history its writer vouched for.
    if (agrees && (heads === undefined || standing!.heads !== undefined)) { tally.kept += 1; continue; }
    tree.set(key, ask.file, ask.disk, entryDoc, heads, undefined, now?.meta);
    tally.recorded += 1;
  }
  return tally;
}

/**
 * THE BASE DOOR: where a wave's bases land. One owner holds each tree's pending pins, so a wave hands its bases to that
 * owner and lands none by its own hand where an island stands.
 */
export interface BaseDoor {
  land(bag: string, asks: readonly BaseAsk[]): Promise<BaseAnswer>;
  /** The files a wave found its pages in, told to the island that projects the bag before the wave lands them. */
  found?(bag: string, asks: ReadonlyArray<Pick<BaseAsk, "uri" | "file">>): Promise<void>;
}

/** The door over a tree the caller itself owns: a tree held in memory, a house with no island over the tree, a test's rig. */
export function treeBaseDoor(tree: SyncedTree, doc?: string): BaseDoor {
  return { land: async (bag, asks) => landBases(tree, bag, asks, doc) };
}

/** How many bases one `base` act carries: each names a carrier and a file, well inside a verb's frame. */
export const BASE_PAGE = 256;

/** One road to an island's shore: the `base` act out, the island's answer back. */
export type BaseRoad = (args: Record<string, unknown>) => Promise<unknown>;

/**
 * THE DOOR TO THE ISLAND THAT PROJECTS THE BAG. Every island's Synced tree rests in one directory, and each island's pins
 * live in its own memory, so a base lands only through the island whose projector mirrors its bag: that island alone holds
 * the pin an entry there would meet, and the document and heads the entry vouches for. `roads` names the islands to ask for a
 * bag, the likeliest first (the island that took the wave); an island that mounts no disk shore (`no-disk-shore`) or whose
 * projector holds no mirror of the bag (`bag-unprojected`) passes the ask to the next road.
 *
 * Each page of bases rides the shore's `base` act carrying the carrier, the file and a rename's source ALONE: the island
 * hashes the file, renders its own records and names its own document and heads (`pinAgreement`), so no hash this caller
 * computed lands. Where no island projects the bag, where an island refuses, and where a road faults, nothing lands and the
 * page counts `owed`, with why: the door never writes an entry by its own hand. After an answer the gesture's own tree reads
 * each carrier's entries afresh, so what the island landed answers the gesture's next read.
 */
export function islandBaseDoor(roads: (bag: string) => readonly BaseRoad[], tree: SyncedTree): BaseDoor {
  const count = (o: Record<string, unknown>, name: string): number => (typeof o[name] === "number" && Number.isSafeInteger(o[name]) && (o[name] as number) >= 0 ? (o[name] as number) : 0);
  return {
    found: async (bag, asks) => {
      const asked = roads(bag);
      for (let at = 0; at < asks.length; at += BASE_PAGE) {
        const bases = asks.slice(at, at + BASE_PAGE).map(({ uri, file }) => ({ uri, file }));
        // A road that faults or projects no such bag passes the ask on. Where none answers the page lands all the same.
        for (const road of asked) {
          try { if (((await road({ op: "found", bag, bases })) as { ok?: unknown } | null)?.ok === true) break; } catch { /* the next road */ }
        }
      }
    },
    land: async (bag, asks) => {
      const asked = roads(bag);
      let total = NO_BASES;
      for (let at = 0; at < asks.length; at += BASE_PAGE) {
        const page = asks.slice(at, at + BASE_PAGE);
        const bases = page.map((a) => ({ uri: a.uri, file: a.file, ...(a.from !== undefined ? { from: a.from } : {}), ...(a.refused === true ? { refused: true } : {}) }));
        const owed = (why: string): BaseAnswer => ({ ...NO_BASES, owed: page.length, why });
        let answer: BaseAnswer | null = null;
        // A road that faulted names why, and the next road still gets asked: the island that projects the bag may stand behind it.
        let fault: string | null = null;
        for (const road of asked) {
          let o: Record<string, unknown>;
          try { o = ((await road({ op: "base", bag, bases })) ?? {}) as Record<string, unknown>; }
          catch (err) { fault ??= err instanceof Error ? err.message : String(err); continue; }
          if (o["ok"] === true) { answer = { ...NO_BASES, recorded: count(o, "recorded"), kept: count(o, "kept"), waiting: count(o, "waiting"), unread: count(o, "unread"), outsideMirror: count(o, "outsideMirror"), differs: count(o, "differs") }; break; }
          if (o["refusal"] === "no-disk-shore" || o["refusal"] === "bag-unprojected") continue;
          answer = owed(`${typeof o["refusal"] === "string" ? o["refusal"] : "base-answer-unread"}: ${typeof o["why"] === "string" ? o["why"] : "the island answered no base act"}`);
          break;
        }
        total = sumBases(total, answer ?? owed(fault ?? `no island projects ${bag}: its bases wait for an island that mirrors it`));
        for (const a of page) { tree.reread(syncedTreeKey(bag, a.uri)); if (a.from !== undefined) tree.reread(syncedTreeKey(bag, a.from)); }
      }
      return total;
    },
  };
}

/** The carriers a shore `base` act names, read whole or not at all: each `{ uri, file, from?, refused? }`. Any other field a caller
 *  sends (a hash, heads, a document) gets read by no one: the island computes each itself. */
export function basePathsNamed(value: unknown): Array<Pick<BaseAsk, "uri" | "file" | "from" | "refused">> | null {
  if (!Array.isArray(value)) return null;
  const filled = (v: unknown): v is string => typeof v === "string" && v !== "";
  const paths: Array<Pick<BaseAsk, "uri" | "file" | "from" | "refused">> = [];
  for (const raw of value as unknown[]) {
    if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return null;
    const { uri, file, from, refused } = raw as Record<string, unknown>;
    if (!filled(uri) || !filled(file) || (from !== undefined && !filled(from))) return null;
    paths.push({ uri, file, ...(from !== undefined ? { from } : {}), ...(refused === true ? { refused } : {}) });
  }
  return paths;
}

/**
 * The bases a wave's answered entries name. The gesture records what it landed; the projector records what it projects; both
 * name the same key and the same hash where they agree. A bag no mounted wiki mirrors never projects, and a pack file never
 * projects back, so without the gesture's base the next scan reads every landed carrier `new` and a vanished file never
 * reads as a deletion.
 *
 * One base for each result that decided `ingest` or `noop` (a noop says the records already say what the disk says): the
 * candidate's disk hash on the disk side, and on the records side the hash the island answered for the render its records
 * hold (`canonicalHash`). An entry that names no render (an echo noop, a pointer) leaves the records side to the tree's owner
 * (`landBases`). Never `conflict`, `refuse`, or a result naming no candidate. Each base carries the heads its entry names,
 * else its wave's (`waveHeads`): the document's history when the agreement stood.
 */
export function baseAsksOf(
  candidates: readonly ScanEntry[],
  resultCarriers: ReadonlyArray<Record<string, unknown>>,
  waveHeads?: readonly string[],
): BaseAsk[] {
  const byUri = new Map(candidates.map((c) => [c.uri, c] as const));
  const asks: BaseAsk[] = [];
  for (const c of resultCarriers) {
    if (c["decision"] !== "ingest" && c["decision"] !== "noop") continue;
    const cand = byUri.get(String(c["uri"]));
    if (!cand || cand.diskHash === "") continue;
    // THE FILE GETS HASHED AS IT STANDS NOW: where the disk moved since the scan, or reads no more, its next reader owns that
    // observation, and this wave names no base for it.
    if (diskNow(cand.file)?.disk !== cand.diskHash) continue;
    const records = typeof c["canonicalHash"] === "string" && c["canonicalHash"] ? c["canonicalHash"] : undefined;
    const heads = headsNamed(c["heads"]) ?? waveHeads;
    asks.push({ uri: cand.uri, file: cand.file, disk: cand.diskHash, ...(records !== undefined ? { records } : {}), ...(heads !== undefined ? { heads } : {}) });
  }
  return asks;
}

/**
 * Record a wave's landed carriers in a tree the caller itself owns (`baseAsksOf`, `landBases`): the settle's own road where
 * no island stands over the tree. Returns the count the next scan reads as agreed.
 */
export function recordLandedCarriers(
  tree: SyncedTree,
  toBag: string,
  candidates: readonly ScanEntry[],
  resultCarriers: ReadonlyArray<Record<string, unknown>>,
  waveHeads?: readonly string[],
): number {
  return basesAnswered(landBases(tree, toBag, baseAsksOf(candidates, resultCarriers, waveHeads)));
}

/**
 * The island's per-carrier answer, as an outcome carries it.
 *
 * AN OUTCOME KEEPS EVERY ENTRY ONLY UNDER ITS AUDIT CAP. Past the cap (`boundOutcomeOutput`, `@lararium/tw5`
 * `verb-vm.ts`) the durable outcome holds a count, a tally per decision, a hash, a short sample, and every
 * `refuse` and `conflict` entry up to the cap (`held`, with `heldMore` counting the ones it leaves unnamed), and
 * the CLI reads that same outcome as its answer. A whole-bag seed crosses the cap, so every reader of
 * `carriers` reads through here: `entries` holds what the outcome names (all entries under the cap; past it, the held
 * entries), and `bounded` holds the count, the tally and `heldMore` where the rest stayed behind.
 */
export interface CarrierAnswer {
  readonly entries:    ReadonlyArray<Record<string, unknown>>;
  readonly bounded: { readonly count: number; readonly tallies: Readonly<Record<string, number>>; readonly heldMore: number } | null;
}

export function readCarrierAnswer(carriers: unknown): CarrierAnswer {
  if (Array.isArray(carriers)) return { entries: carriers as Array<Record<string, unknown>>, bounded: null };
  if (carriers !== null && typeof carriers === "object") {
    const o = carriers as Record<string, unknown>;
    const count = o["boundedArrayCount"];
    const tallies = o["tallies"];
    const held = o["held"];
    const heldMore = o["heldMore"];
    if (typeof count === "number" && tallies !== null && typeof tallies === "object" && !Array.isArray(tallies)
        && Array.isArray(held) && typeof heldMore === "number") {
      const clean: Record<string, number> = {};
      for (const [k, v] of Object.entries(tallies as Record<string, unknown>)) if (typeof v === "number") clean[k] = v;
      return { entries: held as Array<Record<string, unknown>>, bounded: { count, tallies: clean, heldMore } };
    }
  }
  return { entries: [], bounded: null };
}

/** A wave under this many carriers answers with every entry whole. It never exceeds the outcome's audit cap
 *  (`AUDIT_ARRAY_CAP`, `@lararium/tw5` `verb-vm.ts`); `tests/ingest-settles-every-entry.test.ts` welds the two. */
export const INGEST_PAGE = 32;

/** One refused or conflicting carrier, as a person reads it: where, what the island decided, and why. */
export interface AskingCarrier {
  readonly uri:      string;
  readonly file?:    string;
  readonly decision: string;
  readonly why:      string;
}

/** Why the island refused or stood off, in its own words: every warning it gave, else its reason, else its code. */
function whyOf(entry: Record<string, unknown>): string {
  const warnings = Array.isArray(entry["warnings"]) ? (entry["warnings"] as unknown[]).filter((w): w is string => typeof w === "string" && w !== "") : [];
  if (warnings.length > 0) return warnings.join("; ");
  if (typeof entry["reason"] === "string" && entry["reason"]) return entry["reason"];
  if (typeof entry["code"] === "string" && entry["code"]) return entry["code"];
  return entry["decision"] === "conflict"
    ? "the disk and the records both moved past the base this file last agreed on"
    : "the island named no reason";
}

/** What an INGEST gesture settled: every wave it sent, and every entry those waves named. */
export interface IngestSettlement {
  /** The first wave: its request id names the gesture's audit record, and its error ends the gesture. */
  readonly first:    IngestSubmitResult;
  /** Every later wave the gesture sent to read an entry the first answer left behind. */
  readonly pages:    readonly IngestSubmitResult[];
  /** How many carriers the gesture submitted. */
  readonly submitted: number;
  /** Every carrier address the gesture submitted, and every vanished address it sent as a deletion. */
  readonly asked:    readonly string[];
  readonly askedDeletions: readonly string[];
  /** The carriers the answer accounts for as taken: an entry that says it landed, already matched, or stands
   *  `derived` (a render the renderer writes, rendered-derives.ts), a tally that proves every unnamed carrier
   *  landed, or a rename the island confirmed. */
  readonly landed:   ReadonlySet<string>;
  /** The carriers no answer accounts for: neither landed, refused, nor standing in a conflict. A wave the
   *  island answered without their entries, or a later wave that failed before reaching them. */
  readonly unanswered: readonly string[];
  /** The decision the island gave each carrier it NAMED, by uri. Past the cap a landed carrier may go unnamed. */
  readonly named:    ReadonlyMap<string, Record<string, unknown>>;
  /** Every carrier the island refused, each with its refusal. Complete: no refusal stays unnamed. */
  readonly refused:  readonly AskingCarrier[];
  /** Every carrier that stood off in a conflict, each named. Complete. */
  readonly conflicts: readonly AskingCarrier[];
  /** Every `derived` carrier whose rung warns (a hand edit to a render, a render awaiting its source), each with
   *  its warning. It fails nothing: the island landed nothing for it and the renderer owns its words. */
  readonly derived:  readonly AskingCarrier[];
  /** Carriers per decision over the whole gesture. */
  readonly tallies:  Readonly<Record<string, number>>;
  /** The first wave's deletion summary: the re-links, the absent sources, the declined addresses. */
  readonly deletions: Record<string, unknown> | undefined;
  /** How many bases the gesture's next scan reads as agreed: taken by the tree's owner, already named there, or waiting on
   *  the owner's own pin. */
  readonly recorded: number;
  /** What the tree's owner answered the gesture's bases, by count (`BaseAnswer`): `waiting` bases ride an island's pending
   *  pin until its heads rest, and `owed` ones reached no owner and ask again at the next wave over their files. */
  readonly bases?: BaseAnswer;
  /** Each carrier whose records the gesture moved (`ingest`), with the hash its records render as the island
   *  named it, or as the one pure door read it where the entries stayed behind the cap. The settle word asks the
   *  projection after exactly these (`settle`, `shore-verb.ts`). */
  readonly rendered: ReadonlyArray<{ readonly uri: string; readonly records: string; readonly heads?: readonly string[] }>;
  /** A later wave that ended in an error: the gesture stops there and names what stays unread. */
  readonly pageError?: { readonly message: string; readonly unread: number; readonly requestId?: string; readonly outcome?: "running" | "unknown" };
  /** Every first-pass wave the gesture crested, in order: its request id, what it carried, and how it ended. */
  readonly waves?: ReadonlyArray<IngestWaveRecord>;
  /** How the gesture's tiddlers entered, summed over its waves (`Roads`). */
  readonly roads?: Roads;
  /** What no wave reached: the carriers and deletions a stopped gesture still owes, by address. */
  readonly debt?: { readonly carriers: readonly string[]; readonly deletions: readonly string[] };
}

/** One crested wave of a paged gesture. */
export interface IngestWaveRecord {
  readonly requestId: string;
  readonly carriers: number;
  readonly deletions: number;
  readonly status: "done" | "error" | "running" | "unknown";
}

/** How a gesture crests its first pass (`wave-crest`): the per-wave limits and the host yield between waves. */
export interface IngestCrest {
  readonly limits?: WaveLimits;
  readonly yieldFn?: () => Promise<void>;
}

/** What a settled gesture says of itself: whether the run took everything it was handed, and why it did not. */
export interface IngestVerdict {
  /** True where the run refused a carrier, a later wave failed, or a carrier drew no answer. */
  readonly failed:  boolean;
  /** The sentence a person reads where the run failed; null where it took everything. */
  readonly message: string | null;
}

/**
 * A REFUSAL NEVER READS AS APPLIED. Three states fail a run: a refused carrier (each one named), a later
 * wave that failed (the count that stays unread named), and a carrier no answer accounts for. A conflict
 * gets named and leaves this verdict alone: the island surfaced it for a hand, and the run took every
 * carrier it could decide. A door that speaks for one person's one gesture reads the conflicts beside the
 * verdict and ends non-zero on its own account (`lares ingest`).
 */
export function ingestVerdict(s: IngestSettlement): IngestVerdict {
  if (s.pageError !== undefined) {
    const id = s.pageError.requestId !== undefined && s.pageError.requestId !== "" ? ` (request ${s.pageError.requestId})` : "";
    // A WAIT THAT ENDED IS NO FAILURE: the wave's own receipt names what the vessel holds, and the run owes the rest.
    if (s.pageError.outcome !== undefined) {
      return { failed: true, message: `INGEST stopped at a wave whose outcome reads ${s.pageError.outcome}${id}: read it with \`lares vessel request ${s.pageError.requestId ?? ""}\`; ${s.pageError.unread} carrier(s) stay owed past it: run the ingest again once it settles (diff-gated)` };
    }
    return { failed: true, message: `INGEST read ${s.refused.length} refusal(s) and then a later wave${id} failed (${s.pageError.message}); ${s.pageError.unread} carrier(s) stay unread: run the ingest again` };
  }
  if (s.refused.length > 0) {
    return { failed: true, message: `INGEST refused ${s.refused.length} of ${s.submitted} carrier(s): ${s.refused.map((r) => r.uri).join(", ")}` };
  }
  if (s.unanswered.length > 0) {
    return { failed: true, message: `INGEST drew no answer for ${s.unanswered.length} of ${s.submitted} carrier(s): ${s.unanswered.join(", ")}; run the ingest again` };
  }
  return { failed: false, message: null };
}

/** The re-links a wave's deletion summary names: each vanished source with the address its records moved to. */
export function renamesOf(deletions: Record<string, unknown> | undefined): Array<{ fromUri: string; toUri: string }> {
  const renames = deletions?.["renames"];
  if (!Array.isArray(renames)) return [];
  return (renames as Array<Record<string, unknown>>).map((r) => ({ fromUri: String(r["fromUri"]), toUri: String(r["toUri"]) }));
}

/** The vanished sources a wave's deletion summary names as re-linked. */
export function renamedSources(deletions: Record<string, unknown> | undefined): Set<string> {
  return new Set(renamesOf(deletions).map((r) => r.fromUri));
}

/** The vanished addresses a wave's deletion summary names `absent`: the records hold nothing under them. */
export function absentSources(deletions: Record<string, unknown> | undefined): Set<string> {
  const absent = deletions?.["absent"];
  return new Set(Array.isArray(absent) ? (absent as unknown[]).map(String) : []);
}

/**
 * What a watcher still owes across its waves: each carrier that did not land, and each vanished address
 * whose deletion did not apply, by address, with the reason in the island's or the wave's own words.
 */
export interface StandingAsks {
  readonly owed:          ReadonlyMap<string, string>;
  readonly owedDeletions: ReadonlyMap<string, string>;
}

export const NO_STANDING_ASKS: StandingAsks = { owed: new Map(), owedDeletions: new Map() };

/** True where nothing stays owed. */
export function standsClean(standing: StandingAsks): boolean {
  return standing.owed.size === 0 && standing.owedDeletions.size === 0;
}

/** A wave that never answered (a thrown fault, a wait that ended): everything it carried stays owed. */
export function standingAfterFault(
  standing: StandingAsks, wave: { readonly asked: readonly string[]; readonly askedDeletions: readonly string[] }, message: string,
): StandingAsks {
  const owed = new Map(standing.owed);
  const owedDeletions = new Map(standing.owedDeletions);
  for (const uri of wave.asked) owed.set(uri, message);
  for (const uri of wave.askedDeletions) owedDeletions.set(uri, message);
  return { owed, owedDeletions };
}

/**
 * Fold one settled wave into what stays owed, BY ADDRESS. A debt clears only where a wave proves that very
 * carrier landed, or that very deletion applied: a later wave over other files clears nothing.
 *
 *   · a carrier the wave refused, or that drew no answer, stands owed with the reason;
 *   · a carrier the answer accounts for as taken (an entry that landed, matched or stands `derived`, a proving tally,
 *     a confirmed rename) leaves the set;
 *   · a wave the island answered with an error leaves everything it carried owed, its deletions too;
 *   · a vanished address the summary names settled (a rename's source, or one whose records hold
 *     nothing) leaves the set; one the island declined stays owed, and the vessel's shore hears of it.
 *
 * A conflict stays out: the island surfaced it for a hand, and the wave took every carrier it could decide.
 * A long-lived watcher reads this at its stop and ends non-zero where anything stays owed.
 */
export function standingAfterWave(standing: StandingAsks, s: IngestSettlement): StandingAsks {
  if (s.first.status === "error") return standingAfterFault(standing, s, s.first.errorMessage ?? "the daemon refused and named no reason");
  const owed = new Map(standing.owed);
  const owedDeletions = new Map(standing.owedDeletions);
  for (const uri of s.landed) owed.delete(uri);
  for (const r of s.refused) owed.set(r.uri, r.why);
  const unread = s.pageError !== undefined ? `a later wave failed (${s.pageError.message})` : "the island answered the wave without this carrier's entry";
  for (const uri of s.unanswered) owed.set(uri, unread);
  // The vanished addresses the summary names settled. A summary that names none leaves each one owed.
  const applied = new Set<string>([...renamedSources(s.deletions), ...absentSources(s.deletions)]);
  for (const uri of applied) owedDeletions.delete(uri);
  for (const uri of s.askedDeletions) if (!applied.has(uri)) owedDeletions.set(uri, "the island re-linked no record for it; it stands pending at the vessel's shore");
  return { owed, owedDeletions };
}

/**
 * The records side the gesture can read for itself: a framed meme with no sidecar renders through the one
 * pure door the projector reads (`canonicalizeCarrierText`), so both pin the same hash. A carrier beside a
 * sidecar, a native filetype, a binary body and a carrier the door cannot read whole all answer null: the
 * island's own entry names their render.
 */
function ownRecordsSide(c: ScanEntry): string | null {
  return recordsSideOf(c.uri, c.text, c.meta, c.binary === true);
}

function recordsSideOf(uri: string, text: string, meta: string | undefined, binary: boolean): string | null {
  if (meta !== undefined || binary) return null;
  let canonical: string | null;
  try { canonical = canonicalizeCarrierText(uri, text); } catch { canonical = null; }
  return canonical === null ? null : carrierHash(canonical);
}

/**
 * THE FIRST PASS CRESTS AS A NALU (lar:///ha.ka.ba/lares/api/pono/nalu#/the-wave-shape, `wave-crest`).
 *
 * One INGEST of 194 lares carriers took the daemon's shared Automerge engine down on 2026-11-22: the engine holds every
 * object a wave writes at once, and upstream bounds no sync batch. So the gesture hands the daemon bounded waves:
 *
 *   · FAMILIES: a renamed carrier rides with the deletion of the file it left (the island pairs a rename inside one wave);
 *     each kāpae and each deletion no carrier pairs stands as a family of its own, so a mass delete or a mass set-aside
 *     crests across waves too. The kāpae queue first, so a handful of them still ride the first wave.
 *   · THE CREST: whole families off the head of the queue while the wave still fits every limit of the per-document wave
 *     budget (`INGEST_WAVE_LIMITS`: carriers, encoded bytes, estimated objects); a family heavier than the limits rides alone.
 *   · BACKPRESSURE: a wave the daemon refuses `ingest-wave-over-budget` returns to the head of the queue and crests again at
 *     half the depth; a lone family the daemon still refuses stops the gesture by name.
 *   · NO SERVO: no clock steps a depth; the same payload cuts the same waves, and the next wave follows the last landing.
 *   · THE BREATH: the gesture yields to the host between waves.
 *
 * Each wave settles whole (`settleWave`: its own audit-cap re-asks, its own pins), so a reader never meets half a wave.
 * A wave that fails, or whose wait ended, stops the gesture: the settlement names every wave it sent (`waves`, each with its
 * request id and how it ended), the stop (`pageError`, with the wave's id and a read-back's `running`/`unknown`), and what
 * no wave reached (`debt`). A later run passes the diff gate: what landed reads unchanged and rides no wave again.
 *
 * A gesture that fits one wave rides one wave, exactly as before.
 */
export async function settleIngest(
  opts: SubmitIngestOpts,
  tree: SyncedTree,
  submit: IngestSubmit,
  crest: IngestCrest = {},
  /** Where the gesture's bases land (`BaseDoor`): the island that takes its waves, else the tree the caller itself owns. */
  base: BaseDoor = treeBaseDoor(tree),
): Promise<IngestSettlement> {
  const limits = crest.limits ?? INGEST_WAVE_LIMITS;
  const families = familiesOf(opts);
  const whole = families.reduce<WaveWeight>((w, f) => addWeight(w, familyWeight(f)), { count: 0 });
  if (families.length <= 1 || fitsWave(whole, limits)) {
    const s = await settleWave(opts, submit, base);
    return { ...s, waves: [{ requestId: s.first.requestId, carriers: opts.candidates.length, deletions: opts.deletions?.length ?? 0, status: s.first.status }] };
  }

  const yieldFn = crest.yieldFn ?? yieldToHost;
  const queue = [...families];
  const settled: IngestSettlement[] = [];
  const waves: IngestWaveRecord[] = [];
  let depth = limits.count;
  let pageError: IngestSettlement["pageError"];
  let firstError: IngestSettlement | undefined;
  let owed: IngestFamily[] = [];
  while (queue.length > 0) {
    const wave = takeCrest(queue, familyWeight, scaleLimits(limits, depth / limits.count));
    const page = pageOpts(opts, wave, waves.length);
    const carriers = page.candidates.length;
    const deletions = page.deletions?.length ?? 0;
    let s: IngestSettlement;
    try {
      s = await settleWave(page, submit, base);
    } catch (err) {
      // The first wave's own fault reads as it always did; a later one stops the gesture and names what it knows.
      if (settled.length === 0) throw err;
      const told = err as { requestId?: unknown; receiptState?: unknown };
      const requestId = typeof told.requestId === "string" ? told.requestId : undefined;
      const outcome = told.receiptState === "running" ? "running" as const : "unknown" as const;
      waves.push({ requestId: requestId ?? "", carriers, deletions, status: outcome });
      owed = [...wave, ...queue];
      pageError = { message: err instanceof Error ? err.message : String(err), unread: carriersOf(owed), ...(requestId !== undefined ? { requestId } : {}), outcome };
      break;
    }
    if (s.first.status === "error") {
      // BACKPRESSURE: the daemon's own budget answered; the same families crest again at half the depth.
      if (s.first.refusal?.reason === INGEST_WAVE_OVER_BUDGET && wave.length > 1) {
        queue.unshift(...wave);
        depth = Math.max(1, Math.floor(Math.min(depth, wave.length) / 2));
        continue;
      }
      waves.push({ requestId: s.first.requestId, carriers, deletions, status: "error" });
      owed = [...wave, ...queue];
      if (settled.length === 0) firstError = s;
      else pageError = { message: s.first.errorMessage ?? "the daemon refused and named no reason", unread: carriersOf(owed), requestId: s.first.requestId };
      break;
    }
    settled.push(s);
    waves.push({ requestId: s.first.requestId, carriers, deletions, status: "done" });
    if (queue.length > 0) await yieldFn();
  }
  const debt = owed.length > 0
    ? { carriers: owed.flatMap((f) => f.candidates.map((c) => c.uri)), deletions: owed.flatMap((f) => f.deletions.map((d) => d.uri)) }
    : undefined;
  const asked = opts.candidates.map((c) => c.uri);
  const askedDeletions = (opts.deletions ?? []).map((d) => d.uri);
  if (firstError !== undefined) {
    return { ...firstError, submitted: asked.length, asked, askedDeletions, unanswered: asked, waves, ...(debt ? { debt } : {}) };
  }
  return mergeSettlements(settled, opts, waves, pageError, debt);
}

/** One grain of the first pass: a carrier with the deletion its rename pairs, a loose deletion, or one kāpae. */
interface IngestFamily {
  readonly candidates: readonly ScanEntry[];
  readonly deletions: readonly PendingDeletion[];
  readonly kapae: readonly string[];
}

/**
 * Each kāpae a family (first), each carrier a family with the deletion its rename pairs, each loose deletion a family.
 *
 * TWO ROADS NAME A RENAME, AND THE CREST KEEPS BOTH. The whole-source scan marks the arrival (`renameFrom`, `resolveRenames`);
 * the watchers pair by content and leave the arrival unmarked (`pairedDeletions`). So a deletion no `renameFrom` claims pairs
 * with the arrival whose disk hash equals its synced hash, under `pairedDeletions`' own rule: the content stands unique among
 * the vanished, one candidate holds it, and that candidate arrived. The island pairs a rename inside one wave only
 * (`pairRenames`), so a pair the crest split would decline the vanish and land a fresh carrier.
 *
 * A KĀPAE AND ITS CARRIER NEVER RIDE APART. The island executor's kāpae remove-wins check reads only the wave it runs, and
 * the families split across waves here, so a kāpae and a carrier for one title in different waves would both land. The
 * check holds because the scan already strips every carrier that stands beside its own shadow (`scanFiles`, REMOVE-WINS
 * INSIDE ONE EXPORT): no candidate reaches this split under a title a kāpae in the same submit names. A scan change that
 * kept such a carrier would break the executor's check unseen; `scan-strips-shadowed-carrier.test.ts` pins the strip.
 */
function familiesOf(opts: SubmitIngestOpts): IngestFamily[] {
  const deletions = opts.deletions ?? [];
  const byUri = new Map(deletions.map((d) => [d.uri, d] as const));
  const claimed = new Set<string>();
  const marked = new Map<ScanEntry, PendingDeletion[]>();
  for (const c of opts.candidates) {
    const d = c.renameFrom === undefined ? undefined : byUri.get(c.renameFrom);
    if (d !== undefined && !claimed.has(d.uri)) { claimed.add(d.uri); marked.set(c, [d]); }
  }
  // The content road: `pairedDeletions`' uniqueness over what no mark claimed.
  const gone = new Map<string, number>();
  for (const d of deletions) if (!claimed.has(d.uri)) gone.set(d.syncedHash, (gone.get(d.syncedHash) ?? 0) + 1);
  const holding = new Map<string, ScanEntry[]>();
  for (const c of opts.candidates) holding.set(c.diskHash, [...(holding.get(c.diskHash) ?? []), c]);
  for (const d of deletions) {
    if (claimed.has(d.uri) || gone.get(d.syncedHash) !== 1) continue;
    const holders = holding.get(d.syncedHash) ?? [];
    const arrival = holders.length === 1 ? holders[0]! : undefined;
    if (arrival === undefined || (arrival.status !== "new" && arrival.status !== "renamed") || marked.has(arrival)) continue;
    claimed.add(d.uri);
    marked.set(arrival, [d]);
  }
  const families: IngestFamily[] = (opts.kapae ?? []).map((k) => ({ candidates: [], deletions: [], kapae: [k] }));
  for (const c of opts.candidates) families.push({ candidates: [c], deletions: marked.get(c) ?? [], kapae: [] });
  for (const d of deletions) if (!claimed.has(d.uri)) families.push({ candidates: [], deletions: [d], kapae: [] });
  return families;
}

/** A family's weight as the daemon will read it (`ingest-wave-budget`): every entry counts, each deletion and kāpae one record. */
function familyWeight(f: IngestFamily): WaveWeight {
  let w: WaveWeight = { count: f.deletions.length + f.kapae.length };
  for (const c of f.candidates) {
    w = addWeight(w, ingestCarrierWeight({ uri: c.uri, file: c.file, diskHash: c.diskHash, syncedHash: c.syncedHash, ext: c.ext, text: c.text, ...(c.meta !== undefined ? { meta: c.meta } : {}) }));
  }
  for (const d of f.deletions) w = addWeight(w, { count: 0, bytes: JSON.stringify(d).length, ops: RECORD_OBJECTS });
  for (const k of f.kapae) w = addWeight(w, { count: 0, bytes: JSON.stringify(k).length, ops: RECORD_OBJECTS });
  return w;
}

const carriersOf = (families: readonly IngestFamily[]): number => families.reduce((n, f) => n + f.candidates.length, 0);

/** One crest's own opts: its carriers, deletions and kāpae; each later wave its own change id. */
function pageOpts(opts: SubmitIngestOpts, crest: readonly IngestFamily[], sent: number): SubmitIngestOpts {
  const { deletions: _d, kapae: _k, changeId, ...rest } = opts;
  const deletions = crest.flatMap((f) => f.deletions);
  const kapae = crest.flatMap((f) => f.kapae);
  // THE EFFECT INDEX KEYS ON THE CHANGE ID: a later wave under the first wave's id would read as that wave's effect.
  const pageChangeId = changeId === undefined ? undefined : sent === 0 ? changeId : `${changeId}.p${sent + 1}`;
  return {
    ...rest,
    candidates: crest.flatMap((f) => f.candidates),
    ...(deletions.length > 0 ? { deletions } : {}),
    ...(kapae.length > 0 ? { kapae } : {}),
    ...(pageChangeId !== undefined ? { changeId: pageChangeId } : {}),
  };
}

/**
 * HOW A WAVE'S TIDDLERS ENTERED, counted by the island (`waveOver`, action-handler.ts): `wiki` through the wiki that shows the layer,
 * `beneath` by that wiki's shore under a page a layer above covers, `store` by the store of a layer no wiki there shows, in `changes`
 * landings. The act's own ledger entry rides apart.
 */
export type Roads = Readonly<Record<string, number>>;

const sumRoads = (all: ReadonlyArray<unknown>): Roads => {
  const sum: Record<string, number> = {};
  for (const roads of all) for (const [road, n] of Object.entries(roads ?? {})) if (typeof n === "number") sum[road] = (sum[road] ?? 0) + n;
  return sum;
};

/** The settlements of every crest that landed, read as one gesture's. */
function mergeSettlements(
  all: readonly IngestSettlement[], opts: SubmitIngestOpts, waves: readonly IngestWaveRecord[],
  pageError: IngestSettlement["pageError"], debt: IngestSettlement["debt"],
): IngestSettlement {
  const asked = opts.candidates.map((c) => c.uri);
  const askedDeletions = (opts.deletions ?? []).map((d) => d.uri);
  const landed = new Set<string>();
  const named = new Map<string, Record<string, unknown>>();
  const tallies: Record<string, number> = {};
  const renames: unknown[] = [];
  const absent: unknown[] = [];
  let deletions: Record<string, unknown> | undefined;
  for (const s of all) {
    for (const uri of s.landed) landed.add(uri);
    for (const [uri, entry] of s.named) named.set(uri, entry);
    for (const [k, v] of Object.entries(s.tallies)) tallies[k] = (tallies[k] ?? 0) + v;
    if (s.deletions !== undefined) {
      deletions = { ...s.deletions, ...(deletions ?? {}) };
      if (Array.isArray(s.deletions["renames"])) renames.push(...(s.deletions["renames"] as unknown[]));
      if (Array.isArray(s.deletions["absent"])) absent.push(...(s.deletions["absent"] as unknown[]));
    }
  }
  if (deletions !== undefined) deletions = { ...deletions, renames, absent };
  const refused = all.flatMap((s) => s.refused);
  const conflicts = all.flatMap((s) => s.conflicts);
  const asking = new Set([...refused, ...conflicts].map((r) => r.uri));
  return {
    first: all[0]!.first,
    pages: all.flatMap((s, i) => (i === 0 ? [...s.pages] : [s.first, ...s.pages])),
    submitted: asked.length, asked, askedDeletions, landed,
    unanswered: asked.filter((uri) => !landed.has(uri) && !asking.has(uri)),
    named, refused, conflicts, derived: all.flatMap((s) => s.derived), tallies, deletions,
    recorded: all.reduce((n, s) => n + s.recorded, 0),
    bases: all.reduce<BaseAnswer>((sum, s) => sumBases(sum, s.bases ?? NO_BASES), NO_BASES),
    rendered: all.flatMap((s) => s.rendered), roads: sumRoads(all.map((s) => s.roads)),
    waves,
    ...(pageError !== undefined ? { pageError } : {}),
    ...(debt !== undefined ? { debt } : {}),
  };
}

/**
 * THE WHOLE GESTURE: submit, read every entry a person or the base needs, pin what landed.
 *
 * One wave carries every candidate. Under the audit cap its outcome names every entry and the gesture ends
 * there. Past the cap the outcome holds a tally and the entries that ask for a hand, and two readings may stay
 * behind:
 *
 *   · A REFUSAL THE SUMMARY LEFT UNNAMED (`heldMore` above zero). The gesture asks again for every carrier
 *     the summary did not name, in waves under the cap, so each answers with its entry whole.
 *   · A LANDED CARRIER'S RENDER. A base holds two sides, and the records side comes from the island's entry.
 *     Where the entries stayed behind the gesture reads that side through the pure door for a framed meme with
 *     no sidecar, and asks again, in waves under the cap, for each carrier the door cannot read.
 *
 * A carrier asked again reads against the records the first wave left: a landed one answers `noop` and its
 * render, a refused one answers its refusal again. Nothing lands twice. Deletions ride the first wave alone.
 */
async function settleWave(
  opts: SubmitIngestOpts,
  submit: IngestSubmit,
  base: BaseDoor,
): Promise<IngestSettlement> {
  // Only a page standing away from its title's own place needs saying: the house sites every other by its address.
  const found = opts.candidates.filter((c) => c.syncedHash === null && c.ext !== ".mem" && !c.file.endsWith(`/${carrierBaseRelPath(c.uri)}${c.ext}`)).map(({ uri, file }) => ({ uri, file }));
  if (found.length > 0) await base.found?.(opts.toBag, found);
  const first = await submit(opts);
  const asked = opts.candidates.map((c) => c.uri);
  const askedDeletions = (opts.deletions ?? []).map((d) => d.uri);
  if (first.status === "error") {
    return {
      first, pages: [], submitted: asked.length, asked, askedDeletions, landed: new Set(), unanswered: asked,
      named: new Map(), refused: [], conflicts: [], derived: [], tallies: {}, deletions: undefined, recorded: 0, rendered: [],
    };
  }

  const summary = summaryOf(first) ?? {};
  const waveHeads = headsNamed((summary as { heads?: unknown }).heads);
  const deletions = (summary as { deletions?: Record<string, unknown> }).deletions;
  const answer = readCarrierAnswer((summary as { carriers?: unknown }).carriers);
  const byUri = new Map(opts.candidates.map((c) => [c.uri, c] as const));
  const named = new Map<string, Record<string, unknown>>();
  for (const entry of answer.entries) named.set(String(entry["uri"]), entry);
  const pages: IngestSubmitResult[] = [];
  /** What the tree's owner answered this wave's bases. */
  let bases: BaseAnswer = NO_BASES;
  const land = async (asks: readonly BaseAsk[]): Promise<void> => { if (asks.length > 0) bases = sumBases(bases, await base.land(opts.toBag, asks)); };
  /** The records sides the pure door read for landed carriers no entry named. */
  const ownRendered: Array<{ uri: string; records: string; heads?: readonly string[] }> = [];
  /** The wave heads each later page's summary named, by carrier: an entry that names none rides its page's. */
  const pageHeads = new Map<string, readonly string[]>();
  /** The carriers a later wave asked again: the first wave may have landed them, so their `noop` names a render. */
  const askedAgain = new Set<string>();
  let pageError: IngestSettlement["pageError"];
  /** Carriers a tally proves landed though no entry names them. */
  const provenLanded = new Set<string>();
  // A carrier the island re-homed from a vanished source rides the deletion summary and pins there
  // (`applyConfirmedRenames`).
  const rehomed = new Set<string>(renamesOf(deletions).map((r) => r.toUri));

  if (!answer.bounded) {
    await land(baseAsksOf(opts.candidates, answer.entries, waveHeads));
  } else {
    // Who stays unread. Each unnamed carrier landed only where the answer PROVES it: no refusal stays
    // unnamed, and the tally's landed count equals the unnamed carriers. Where the tally proves less (an entry
    // this reader cannot place, an entry short), every unnamed carrier gets asked again and its own entry decides.
    const unnamed = opts.candidates.filter((c) => !named.has(c.uri) && !rehomed.has(c.uri));
    const { tallies: told, heldMore } = answer.bounded;
    const proven = heldMore === 0 && (told["ingest"] ?? 0) + (told["noop"] ?? 0) === unnamed.length;
    const askAgain: ScanEntry[] = [];
    if (!proven) {
      askAgain.push(...unnamed);
    } else {
      for (const c of unnamed) provenLanded.add(c.uri);
      const own: Array<Record<string, unknown>> = [];
      for (const c of unnamed) {
        const records = ownRecordsSide(c);
        if (records === null) askAgain.push(c);
        else { own.push({ uri: c.uri, decision: "ingest", canonicalHash: records }); ownRendered.push({ uri: c.uri, records, ...(waveHeads !== undefined ? { heads: waveHeads } : {}) }); }
      }
      await land(baseAsksOf(opts.candidates, own, waveHeads));
    }
    for (let at = 0; at < askAgain.length && pageError === undefined; at += INGEST_PAGE) {
      const page = askAgain.slice(at, at + INGEST_PAGE);
      for (const c of page) askedAgain.add(c.uri);
      const { deletions: _first, changeId: _id, ...rest } = opts;
      const result = await submit({ ...rest, candidates: page });
      pages.push(result);
      if (result.status === "error") {
        pageError = { message: result.errorMessage ?? "the daemon refused and named no reason", unread: askAgain.length - at };
        break;
      }
      const pageOut = summaryOf(result) as { carriers?: unknown; heads?: unknown } | undefined;
      const entries = readCarrierAnswer(pageOut?.carriers).entries;
      const heads = headsNamed(pageOut?.heads);
      for (const entry of entries) { named.set(String(entry["uri"]), entry); if (heads !== undefined) pageHeads.set(String(entry["uri"]), heads); }
      await land(baseAsksOf(page, entries, heads ?? waveHeads));
    }
  }

  // A RENAME THE ISLAND CONFIRMED MOVES ITS BASE through the same door: the source's base leaves with its file, and the moved
  // carrier's stands at the new location with the history the source's base vouched for (`renameBaseAsksOf`).
  await land(renameBaseAsksOf(opts.candidates, deletions, waveHeads));
  // A FILE THE WATCH TURNED DOWN GETS WEIGHED ALL THE SAME: no record moved, so nothing else would wake the projector over it.
  if (opts.unattended === true) await land([...named.values()].flatMap((entry): BaseAsk[] => {
    const turned = entry["decision"] === "refuse" ? byUri.get(String(entry["uri"])) : undefined;
    return turned !== undefined && diskNow(turned.file)?.disk === turned.diskHash ? [{ uri: turned.uri, file: turned.file, disk: turned.diskHash, refused: true }] : [];
  }));
  const recorded = basesAnswered(bases);

  const asking = (decision: string): AskingCarrier[] => [...named.values()]
    .filter((entry) => entry["decision"] === decision)
    .map((entry) => {
      const uri = String(entry["uri"] ?? "(carrier)");
      const file = byUri.get(uri)?.file;
      return { uri, ...(file !== undefined ? { file } : {}), decision, why: whyOf(entry) };
    });
  const refused = asking("refuse");
  const conflicts = asking("conflict");
  const derived = asking("derived").filter((entry) => Array.isArray(named.get(entry.uri)?.["warnings"]));
  // The tally over the whole gesture: the entries where every carrier got named, else the first wave's own
  // count with the asking decisions corrected to what the later waves named.
  const tallies: Record<string, number> = {};
  if (!answer.bounded) {
    for (const entry of answer.entries) { const d = String(entry["decision"]); tallies[d] = (tallies[d] ?? 0) + 1; }
  } else {
    Object.assign(tallies, answer.bounded.tallies);
    if (pageError === undefined) {
      if (refused.length > 0) tallies["refuse"] = refused.length; else delete tallies["refuse"];
      if (conflicts.length > 0) tallies["conflict"] = conflicts.length; else delete tallies["conflict"];
    }
  }
  // What the answer accounts for. An entry that says a carrier landed, a tally that proves it, a rename the
  // island confirmed; a refusal and a conflict each named. Every other carrier drew no answer.
  const landed = new Set<string>([...provenLanded, ...rehomed].filter((uri) => byUri.has(uri)));
  for (const [uri, entry] of named) {
    const decision = String(entry["decision"]);
    if (decision === "ingest" || decision === "noop" || decision === "derived" || decision === "rename-target" || decision === "rename") landed.add(uri);
    else landed.delete(uri);
  }
  const askingUris = new Set([...refused, ...conflicts].map((r) => r.uri));
  const unanswered = asked.filter((uri) => !landed.has(uri) && !askingUris.has(uri));
  const rendered: Array<{ uri: string; records: string; heads?: readonly string[] }> = [...ownRendered];
  for (const [uri, entry] of named) {
    const records = entry["canonicalHash"];
    // A later wave reads against the records the first wave left: a carrier the first wave landed answers
    // `noop` there, and its records moved all the same.
    const moved = entry["decision"] === "ingest" || (entry["decision"] === "noop" && askedAgain.has(uri));
    // The entry names the causal heads that carried the carrier's records when the island's store keeps history:
    // the settle word follows them through the view and ends on the far side's close (G36).
    // An entry behind the audit cap names none of its own: it rides its page's wave heads, else the first wave's.
    const entryHeads = headsNamed(entry["heads"]) ?? pageHeads.get(uri) ?? waveHeads;
    if (moved && byUri.has(uri) && typeof records === "string" && records !== "") rendered.push({ uri, records, ...(entryHeads !== undefined ? { heads: entryHeads } : {}) });
  }
  return {
    first, pages, submitted: asked.length, asked, askedDeletions, landed, unanswered,
    named, refused, conflicts, derived, tallies, deletions, recorded, bases, rendered, roads: sumRoads([first, ...pages].map((page) => summaryOf(page)?.["roads"])),
    ...(pageError !== undefined ? { pageError } : {}),
  };
}

/** The heads an entry or a summary names: a whole list of head hashes, or none. */
function headsNamed(value: unknown): readonly string[] | undefined {
  return Array.isArray(value) && value.length > 0 && value.every((h) => typeof h === "string" && h !== "") ? (value as string[]) : undefined;
}

/** A `.meta` that adds no field to its carrier: each `key: value` line names the carrier's own title or stands in its own text. */
function metaHoldsNothingNew(meta: string, text: string, uri: string): boolean {
  const held = new Set(text.split("\n").map((l) => l.trim()));
  return meta.split("\n").map((l) => l.trim()).filter((l) => l !== "").every((l) => l === `title: ${uri}` || held.has(l));
}

/** A carrier file as it stands now: its observation hash (body plus `.meta` pairing) and the digest of that `.meta`, or null where unreadable. */
function diskNow(file: string): { readonly disk: string; readonly meta?: string } | null {
  try {
    const { text } = readCarrierText(file);
    const metaPath = file + ".meta";
    const meta = existsSync(metaPath) ? readFileSync(metaPath, "utf8") : undefined;
    return { disk: carrierHash(text, meta), ...(meta !== undefined ? { meta: carrierHash("", meta) } : {}) };
  } catch { return null; }
}

/** The entries an INGEST submission carries — NEW, CHANGED, and RENAMED. A `renamed`
 *  entry rides as an ADD so the island pairs it with its gone source and
 *  re-links the records (change-id preserved); it returns `rename-target`, never a
 *  fresh re-land. */
export function candidatesOf(entries: readonly ScanEntry[]): ScanEntry[] {
  return entries.filter((r) => r.status === "new" || r.status === "changed" || r.status === "renamed");
}

/**
 * R2 — the bases of the renames the island CONFIRMED. Reads the authoritative `deletions.renames` the island returned (never
 * the gesture's own guess), so a pair the island declined names nothing. Each `fromUri → toUri` names one base at the file
 * that arrived, re-homed from its source (`BaseAsk.from`): the tree's owner drops the source's base AT THE PATH THE FILE LEFT
 * and stands the moved carrier's at the new location, with the records side, the document and the heads the source's base
 * held, so the NEXT scan reads the moved carrier `unchanged` and its base still vouches for its history. A base the source
 * holds at another path (a holding copy that still stands) stays with its file.
 */
export function renameBaseAsksOf(
  candidates: readonly ScanEntry[],
  deletionSummary: Record<string, unknown> | undefined,
  waveHeads?: readonly string[],
): BaseAsk[] {
  const byUri = new Map(candidates.map((c) => [c.uri, c] as const));
  const asks: BaseAsk[] = [];
  for (const { fromUri, toUri } of renamesOf(deletionSummary)) {
    const arrived = byUri.get(toUri);
    if (arrived === undefined || arrived.diskHash === "") continue;   // a rename this wave did not submit: it stays as it stood
    asks.push({ uri: toUri, file: arrived.file, disk: arrived.diskHash, from: fromUri, ...(waveHeads !== undefined ? { heads: waveHeads } : {}) });
  }
  return asks;
}

/**
 * Move the base of each rename the island confirmed, in a tree the caller itself owns (`renameBaseAsksOf`, `landBases`). The
 * settle moves them through its base door (`settleIngest`); this road serves a caller that holds the tree alone. Returns
 * the count moved.
 */
export function applyConfirmedRenames(
  tree: SyncedTree,
  toBag: string,
  candidates: readonly ScanEntry[],
  deletionSummary: Record<string, unknown> | undefined,
): number {
  return basesAnswered(landBases(tree, toBag, renameBaseAsksOf(candidates, deletionSummary)));
}

/** The vanished carriers in a scan — DELETED entries, as the watcher's ARMED set (§2.2): each one DID
 *  scan from a real on-disk `file`, so it carries the shape that can honestly re-stat itself later. */
export function deletionsOf(entries: readonly ScanEntry[]): ArmedDeletion[] {
  return entries
    .filter((r) => r.status === "deleted" && r.syncedHash !== null)
    .map((r) => ({ uri: r.uri, syncedHash: r.syncedHash as string, file: r.file }));
}

export interface SubmitIngestOpts {
  readonly source:    string;
  readonly toBag:     string;
  readonly candidates: readonly ScanEntry[];
  readonly did:       string;
  /** Omit for a fresh change-id; pass one to thread a known id. */
  readonly changeId?: string;
  /** Vanished carriers riding the same wave: the sources of renames the gesture paired by content, one
   *  vanished file to one arrived file. No gesture sends a deletion it did not pair. */
  readonly deletions?: readonly PendingDeletion[];
  /** The titles the source's kāpae shadow files name: the island raises a kāpae over each in `toBag`. */
  readonly kapae?: readonly string[];
  /**
   * The wiki whose island runs the INGEST over ITS composite (`wiki-act` wraps it): the path for a
   * `working` layer the daemon never reaches. Absent, the daemon's own island runs it (canon bags).
   */
  readonly wiki?: string;
  /**
   * NO PERSON STANDS BEHIND THIS WAVE. The watcher sets it on every wave it settles by itself; `lares
   * ingest` and every other gesture a person names leave it absent. The island's gate then never adopts
   * a file that holds no base over records that say something else: it answers `conflict`, `no-base`.
   */
  readonly unattended?: boolean;
  /** THE FACE-NAMED WAVE (the lit set): the handle index of the open face whose own layer takes this wave. The island lands it
   *  only where its device table names that face as the target document's owner; it never falls back to the daemon mount. */
  readonly face?: number;
  /** WHO WROTE THE WORDS (operator ruling 2026-11-28, the disk as one more replica): `disk` where a watch read them off a file; the
   *  island carries it into the wave's summary, so a canon record a disk edit landed names its writer. Absent: a gesture a hand named. */
  readonly writer?: "disk";
  /** The canon floor the folder lay over, by CID (`canonDrawnOver`): the island begins each new slot of the layer there. */
  readonly canonFloor?: string;
}

// ── the submit port ────────────────────────────────────────────────────────────────────────────────────────────

/** One wave's answer, as the settle reads it: the verb's outcome, its summary under `VERB_RESULT_KEY`. The CLI's verb socket
 *  answers this shape (`SubmitResult`), and so does the vessel's island submit. */
export interface IngestSubmitResult {
  readonly status:        "done" | "error";
  readonly results?:      Record<string, { readonly ok: boolean; readonly output?: Record<string, unknown>; readonly error?: string }>;
  readonly errorMessage?: string;
  readonly requestId:     string;
  readonly refusal?:      { readonly reason: string };
  readonly effectOf?:     string;
}

/** THE SUBMIT PORT: one INGEST wave out, its outcome back. The settle calls it once per wave it sends. */
export type IngestSubmit = (o: SubmitIngestOpts) => Promise<IngestSubmitResult>;

/** The summary a wave's outcome carries. */
function summaryOf(result: IngestSubmitResult): Record<string, unknown> | undefined {
  return result.results?.[VERB_RESULT_KEY]?.output;
}

/** The one override. A utf8 body reaches the cid/ tier only when the operator marks `_lar_cas = "yes"`
 *  in a `.meta` sidecar (`_lar_cas: yes`, TW5 field form) OR a per-ahu `toml meta`
 *  (`_lar_cas = "yes"`). The flag reads off text the gesture already holds — never a CAS
 *  resolve. Matches either `:` or `=`, with or without quotes. */
const CAS_FLAG_RE = /(?:^|\n)\s*_lar_cas\s*[:=]\s*"?yes"?/i;

/** Does a carrier opt IN to CAS externalization? Reads the `.meta` sidecar and the body meta
 *  (both in hand at scan time — a flag read is never a body resolve). */
export function carrierCasFlagged(text: string, meta?: string): boolean {
  return CAS_FLAG_RE.test(meta ?? "") || CAS_FLAG_RE.test(text);
}

/** The `type:` a `.meta` sidecar declares — the declaration the kind decision reads FIRST (a
 *  `.svg` declared `text/xml` inlines; a `.bin` declared `image/png` rides a pointer). Undefined
 *  when the sidecar is absent or names no type. */
export function declaredType(meta?: string): string | undefined {
  const m = /(?:^|\n)type\s*:\s*(\S+)/.exec(meta ?? "");
  return m?.[1];
}

/** A carrier body's disposition under THE BLOB LAW (the CLI's `stageBodyToCas` decides it and writes the CAS blob). */
export interface StagedCarrier {
  /** Content-address (hex sha256 of the staged bytes) — the CAS key + the verb handle. Valid only when `staged`. */
  readonly cid:    string;
  /** The staged bytes' length — the RAW byte length for a pointer-kind binary. */
  readonly size:   number;
  /** The daemon writes a POINTER: the kind rides as one, or the flag fired. */
  readonly skinny: boolean;
  /** A CAS blob was written — the verb rides `textCid`, not the inline body. */
  readonly staged: boolean;
}

/** How a wave stages each carrier's body. */
export type CarrierStage = (entry: ScanEntry) => StagedCarrier;

/** Every body rides inline. A caller that holds no CAS stager sends only the carriers `ridesInline` admits. */
export const inlineStage: CarrierStage = (entry) => ({ cid: "", size: Buffer.byteLength(entry.text, "utf8"), skinny: false, staged: false });

/** Whether a carrier rides INLINE under the blob law: no pointer kind, no `_lar_cas` flag, no body past the wall. */
export function ridesInline(entry: ScanEntry): boolean {
  if (carrierCasFlagged(entry.text, entry.meta)) return false;
  if (ridesAsPointer(declaredType(entry.meta) ?? mediaTypeFromExt(entry.ext, entry.binary ?? false))) return false;
  return !isOversizedBody(Buffer.byteLength(entry.text, "utf8"));
}

/**
 * THE INGEST VERB'S ARGS for one wave — hashes travel WITH the content; the island runs the full three-way gate and answers
 * per-carrier decisions. THE BLOB LAW rides `stage`: a pointer-kind or flagged body staged to the CAS rides a skinny
 * `textCid`, a utf8 body under the wall rides INLINE `text`, an oversized un-flagged body stages for transport but rides no
 * `skinny`, so the island faults it (a verb rides a reference, never a body).
 */
export function ingestWaveArgs(opts: SubmitIngestOpts, stage: CarrierStage = inlineStage): Record<string, unknown> {
  const deletions = opts.deletions ?? [];
  return {
    "source-uri": resolve(opts.source),
    "to-bag":     opts.toBag,
    "change-id":  opts.changeId ?? newChangeId(),
    carriers: opts.candidates.map((r) => {
      const staged = stage(r);
      return {
        uri: r.uri, file: r.file, size: staged.size, diskHash: r.diskHash, syncedHash: r.syncedHash,
        ...(r.syncedHeads !== undefined ? { syncedHeads: r.syncedHeads } : {}), ...(r.headBase === true ? { headBase: true } : {}), ext: r.ext,
        ...(staged.staged ? { textCid: staged.cid } : { text: r.text }),
        ...(staged.skinny ? { skinny: true } : {}),
        ...(r.meta !== undefined ? { meta: r.meta } : {}),
      };
    }),
    ...(deletions.length > 0 ? { deletions: deletions.map((d) => ({ uri: d.uri, syncedHash: d.syncedHash })) } : {}),
    ...(opts.kapae !== undefined && opts.kapae.length > 0 ? { kapae: [...opts.kapae] } : {}),
    ...(opts.unattended === true ? { unattended: true } : {}),
    ...(opts.face !== undefined ? { face: opts.face } : {}),
    ...(opts.writer === "disk" ? { writer: "disk" } : {}),
    ...(opts.canonFloor !== undefined ? { "canon-floor": opts.canonFloor } : {}),
  };
}

/** The verb and args one wave sends THROUGH THE DAEMON'S DOOR, as the terminal does: INGEST itself, or `wiki-act` carrying it on to a wiki's island. */
export function ingestWaveVerb(opts: SubmitIngestOpts, stage: CarrierStage = inlineStage): { readonly verb: string; readonly args: Record<string, unknown> } {
  const actionArgs = ingestWaveArgs(opts, stage);
  return opts.wiki !== undefined
    ? { verb: "wiki-act", args: { verb: "INGEST", args: actionArgs, wiki: opts.wiki } }
    : { verb: "INGEST", args: actionArgs };
}

/** The vessel's own road to one island: one verb placed, its output awaited (`askIslandVerb`), a refusal thrown. */
export type IslandVerbAsk = (verb: string, args: Record<string, unknown>, requestId: string) => Promise<Record<string, unknown>>;

/**
 * THE VESSEL'S SUBMIT PORT: `ask` already stands at the island the wave lands in, so INGEST travels bare to every wiki, and its answer reads
 * as the settle's result: a done outcome carries the verb's summary, a refusal (or an ask its composition abandoned) reads as
 * an error in the island's own words.
 */
export function islandIngestSubmit(ask: IslandVerbAsk, stage: CarrierStage = inlineStage): IngestSubmit {
  return async (opts) => {
    const requestId = newRequestId();
    try {
      const output = await ask("INGEST", ingestWaveArgs(opts, stage), requestId);
      return { status: "done", requestId, results: { [VERB_RESULT_KEY]: { ok: true, output } } };
    } catch (e) {
      const reason = e instanceof IslandVerbRefused ? e.reason : null;
      return { status: "error", requestId, errorMessage: e instanceof Error ? e.message : String(e), ...(reason !== null ? { refusal: { reason } } : {}) };
    }
  };
}

// ── a watcher's vanished set ───────────────────────────────────────────────────────────────────────────────────

/**
 * Which vanished addresses ride THIS wave as a rename's source: PAIRED BY CONTENT, and by nothing else.
 * A vanished address pairs where exactly one vanished address holds its base hash, exactly one of the
 * wave's candidates holds that same hash, and that candidate ARRIVED (a file at an address that held no
 * base: `new`). A standing carrier a hand edited into the vanished one's bytes names no move, so it pairs
 * with nothing. Every other vanished address rides nowhere: no span of waiting turns a vanish into a
 * deletion.
 */
export function pairedDeletions(
  vanished:   ReadonlyMap<string, { readonly syncedHash: string; readonly file: string }>,
  candidates: ReadonlyArray<{ readonly diskHash: string; readonly status: string }>,
): ArmedDeletion[] {
  const gone = new Map<string, number>();
  for (const v of vanished.values()) gone.set(v.syncedHash, (gone.get(v.syncedHash) ?? 0) + 1);
  // Every candidate counts toward ambiguity (the island's delete gate reads them all); only an arrival pairs.
  const holding = new Map<string, { count: number; arrived: boolean }>();
  for (const c of candidates) {
    const h = holding.get(c.diskHash) ?? { count: 0, arrived: false };
    holding.set(c.diskHash, { count: h.count + 1, arrived: h.arrived || c.status === "new" });
  }
  const ride: ArmedDeletion[] = [];
  for (const [uri, v] of vanished) {
    const pair = holding.get(v.syncedHash);
    if (gone.get(v.syncedHash) === 1 && pair !== undefined && pair.count === 1 && pair.arrived) ride.push({ uri, syncedHash: v.syncedHash, file: v.file });
  }
  return ride;
}

// ── the lay: one mirror folder into its layer ──────────────────────────────────────────────────────────────────

/** One mirror folder laid into the one layer it mirrors. */
export interface MirrorWave {
  /** The folder the wave reads. */
  readonly source: string;
  /** The plane dir the uri derives against (`<root>/realms/<realm pet name>/wikis` or `/bags`): the first segment under it
   *  names the holding slot and never enters the name. */
  readonly uriDir: string;
  readonly toBag: string;
  /** The wiki the INGEST runs in (a wiki's working layer other than the daemon's); absent: daemon-side. */
  readonly wiki?: string;
  /** Top-level dirs under the folder that carry no layer of their own (`recovery`, `temp`). */
  readonly skipTop: readonly string[];
  /** THE FACE-NAMED WAVE (the lit set): the open face, other than the mount, whose own layer takes this wave. The island
   *  lands it only where that face owns the document, never on the daemon mount. Absent: the daemon mount's layer. */
  readonly face?: number;
}

/** What a wave planned and landed. A preview plans alone. */
export interface MirrorLaid {
  /** The carriers the scan read new or moved against the synced base. */
  readonly planned: readonly string[];
  /** The titles the folder's kāpae shadows name. */
  readonly kapae: readonly string[];
  readonly landed: readonly string[];
  /** The kāpae the wave newly raised (one already standing reads nothing). */
  readonly kapaeRaised: readonly string[];
  readonly conflicts: ReadonlyArray<{ readonly uri: string; readonly why: string }>;
  readonly refused: ReadonlyArray<{ readonly uri: string; readonly why: string }>;
  readonly unanswered: readonly string[];
  /** NO SILENT SKIPS: each file the scan read no carrier from, with why (`ScanResult.skipped`). */
  readonly skipped: readonly ScanSkip[];
}

/** The two ports a live lay reaches the vessel by: the vessel's DID and the INGEST submit. */
export interface LayPorts {
  readonly did: () => Promise<string>;
  readonly submit: IngestSubmit;
  /** Where the lay's bases land, over the tree the lay opened (`BaseDoor`); absent, that tree itself. */
  readonly base?: (tree: SyncedTree, wave: Pick<MirrorWave, "wiki">) => BaseDoor;
}

/** A wave the island refused whole: one refused entry per candidate and per kāpae title, each with the island's words. */
export function foldWaveRefusal(why: string, candidates: ReadonlyArray<{ readonly uri: string }>, kapae: readonly string[]): {
  readonly refused: Array<{ uri: string; why: string }>; readonly kapaeRefused: Array<{ uri: string; why: string }>;
} {
  return { refused: candidates.map((c) => ({ uri: c.uri, why })), kapaeRefused: kapae.map((t) => ({ uri: t, why })) };
}

/** Every plain file under `dir` (posix rel paths, sorted), the top dirs `skipTop` names and every path `HOUSE_IGNORED` names left
 *  out; an absent dir reads empty. A folder that will not open rides the list by its own path, so the scan names it. */
export function mirrorFiles(dir: string, skipTop: readonly string[] = []): string[] {
  const out: string[] = [];
  const visit = (abs: string, rel: string): void => {
    let names: string[];
    try { names = readdirSync(abs).sort(); } catch (error) { if (!isGone(error) && rel !== "") out.push(rel); return; }
    for (const name of names) {
      const a = join(abs, name), r = rel === "" ? name : `${rel}/${name}`;
      if (rel === "" && skipTop.includes(name)) continue;
      const st = lstatSync(a);
      if (st.isDirectory()) visit(a, r);
      else if (st.isFile() && houseIgnored(r) === null) out.push(r);
    }
  };
  visit(dir, "");
  return out;
}

/**
 * THE TITLE A WAVE'S FILE READS BACK UNDER, or why it reads none: the projector's siting run backward (`siteFileToTitle`) over
 * the wave's plane, the vessel's synced base first. A plain-title working tiddler (`My Notes.tid`, `Time_ dusk.tid` stating
 * `Time: dusk`) reads home under its own title, so a re-found's lay lands it beside the loci carriers instead of dropping it.
 * View state reads back only where a base stands at its path (`siteMirrorFile`).
 */
export function siteWaveFile(wave: Pick<MirrorWave, "uriDir">, file: string, tree: SyncedTree): FileSiting {
  return siteMirrorFile(wave.uriDir, file, tree);
}

/**
 * Lay one folder through INGEST's three-way gate against the vessel's synced base: a carrier whose disk equals its base
 * takes no wave (the second lay lands nothing), a moved one lands, and one whose records moved too stands off. The wave
 * rides unattended, so a file that holds no base over records that say something else stands off rather than adopting.
 */
export async function liveLay(wave: MirrorWave, apply: boolean, ports: LayPorts): Promise<MirrorLaid> {
  const tree = openSyncedTree();
  const abs = mirrorFiles(wave.source, wave.skipTop).filter((r) => !r.endsWith(".meta")).map((r) => join(wave.source, ...r.split("/")));
  const scan = scanFiles(wave.source, abs, wave.toBag, tree, (_r, f) => { const s = siteWaveFile(wave, f, tree); return "why" in s ? s : s.title; });
  const candidates = candidatesOf(scan.entries);
  const kapae = scan.shadows ?? [];
  const refused = [
    ...scan.entries.filter((r) => r.status === "non-nfc").map((r) => ({ uri: r.uri, why: SPLIT_LETTERS })),
    ...(scan.refusedShadows ?? []).map((r) => ({ uri: r.file, why: r.refusal })),
  ];
  const read: MirrorLaid = { planned: candidates.map((c) => c.uri), kapae, landed: [], kapaeRaised: [], conflicts: [], refused, unanswered: [], skipped: scan.skipped };
  if (!apply || (candidates.length === 0 && kapae.length === 0)) return read;
  const settled = await settleIngest({
    source: wave.source, toBag: wave.toBag, candidates, did: await ports.did(), unattended: true,
    ...(wave.face !== undefined ? { face: wave.face } : {}),
    ...(wave.wiki !== undefined ? { wiki: wave.wiki } : {}), ...(kapae.length > 0 ? { kapae } : {}),
  }, tree, ports.submit, {}, ports.base?.(tree, wave));
  if (settled.first.status === "error") {
    const folded = foldWaveRefusal(settled.first.errorMessage ?? "INGEST refused", candidates, kapae);
    return { ...read, refused: [...refused, ...folded.refused, ...folded.kapaeRefused] };
  }
  const k = (summaryOf(settled.first) as { kapae?: { raised?: unknown; refused?: unknown } } | undefined)?.kapae;
  return {
    ...read,
    landed: [...settled.landed],
    kapaeRaised: Array.isArray(k?.raised) ? k.raised.map(String) : [],
    conflicts: settled.conflicts.map((c) => ({ uri: c.uri, why: c.why })),
    refused: [...refused, ...settled.refused.map((c) => ({ uri: c.uri, why: c.why })),
      ...(Array.isArray(k?.refused) ? (k.refused as Array<Record<string, unknown>>).map((r) => ({ uri: String(r["uri"]), why: String(r["code"]) })) : [])],
    unanswered: [...settled.unanswered],
  };
}

// ── the vessel's ports over the worn face's pool ───────────────────────────────────────────────────────────────

/** The face planes whose waves land through a daemon layer, each in the bag the daemon island grants its mirror. */
export type PoolPlaneBags = { readonly wiki?: string; readonly canon?: string };

export interface PoolIngestOptions {
  /** The worn face's root: `faces/<pet name>/`. */
  readonly pool: string;
  /** The bag each plane's wave lands in, as the daemon island's mirrors grant it (`daemonDiskMirrors`): the working layer
   *  under `wikis/daemon/`, the face's daemon canon under `bags/daemon/` (`FACE_PLANES`). A
   *  plane this map leaves out rides no wave. */
  readonly bags: PoolPlaneBags;
  /** The submit port (`islandIngestSubmit` in the vessel). */
  readonly submit: IngestSubmit;
  /** The disk shore's look (`shore` op `sense`): a conflict, a vanish, a personal-layer file, a pointer body and a refused wave go there. */
  readonly sense: (uris?: readonly string[]) => Promise<unknown>;
  readonly did: string;
  /** The Synced tree each wave reads afresh; absent, the projection checkpoint's (`openSyncedTree`). */
  readonly tree?: () => SyncedTree;
  /** Where each wave's bases land, over the tree that wave read (`islandBaseDoor` over the daemon island's shore in the
   *  vessel); absent, that tree itself. */
  readonly base?: (tree: SyncedTree) => BaseDoor;
  /** HEAD's words for a pool file with no synced base (`poolHeads(pool)` in the vessel): absent, no history stands in. */
  readonly heads?: BaseFromGit;
  /**
   * THE WORN FACE'S PERSONAL LAYERS (`<realm>/wikis/<slug>/personal/`): the ports of the wiki island that takes each slug's wave into that
   * wiki's personal layer (`wikis/<slug>/personal`), where the vessel grants the worn face's root that mirror. Absent: a
   * personal-layer file takes the shore's look.
   */
  readonly personal?: (slug: string) => PersonalPorts;
  /** The wiki a private folder's place leads back to (`face-realm-folders.ts`); absent, the folder's word names it. One folder answers a
   *  layer: a file under another realm's folder pours nothing and names itself. */
  readonly wikiAt?: (at: FacePrivatePlace) => WikiAtPlace;
  readonly log?: (line: string) => void;
}

/** One wiki island's ports for a personal layer's wave: its submit, its shore's look, and where the wave's bases land. */
export interface PersonalPorts {
  readonly submit: IngestSubmit;
  readonly sense: (uris?: readonly string[]) => Promise<unknown>;
  readonly base?: (tree: SyncedTree) => BaseDoor;
}

const POOL_WAVE_PLANES = ["wiki", "canon"] as const satisfies readonly FacePlane[];
type PoolWavePlane = typeof POOL_WAVE_PLANES[number];

/**
 * THE VESSEL'S WAVE OVER THE WORN FACE'S POOL: each settle's touched files land as UNATTENDED INGEST waves, one per granted
 * plane, through the submit port, so an edit made in the pool flows back into the house by itself. The island's gate decides
 * each carrier: a moved file lands and pins its base; a file that holds no base over records that say something else, and one
 * whose records moved too, conflict, and those go to the disk shore's look (`sense`), where the keyed alert rises and a person
 * settles each (`lares shore`; W4 merges a both-moved carrier per slot). A vanished file tombstones nothing: it stays in the
 * vanished set (a later arrival of its bytes re-links it, paired by content), and the shore's whole look sees it pending. A
 * private layer's file (`personal`) rides its own wiki's island; a plane no mirror grants and a body that rides a pointer (the vessel
 * stages no CAS blob) take the shore's look too.
 *
 * The catch-up reads every file of each granted plane through the same wave (the `liveLay` read of the whole pool), then asks
 * the shore's whole look. Waves and catch-ups run one at a time.
 */
/** One folder a pool's wave lands from: the bag it lands in, how a file there reads its title, and the wiki the wave runs in. */
interface WaveFolder {
  readonly dir: string;
  readonly bag: string;
  readonly site: (file: string, tree: SyncedTree) => FileSiting;
  /** The wiki whose island takes the wave; absent: the daemon island. */
  readonly wiki?: string;
  /** How the log names the folder. */
  readonly label: string;
}

/** The pending-pin count last printed per folder label. */
const waitingPins = new Map<string, number>();

/**
 * WHAT A POUR DID, counted off the island's own answers: the carriers it landed, each it refused and each that stood off (by
 * address and reason), the ones no answer reached, and the island's refusal of a whole wave (its words and its reason code),
 * where one came. A catch-up hands it back, so a founding reads its pour from the pour itself, never from a watch that armed.
 */
export interface PourReading {
  readonly landed: number;
  readonly refused: ReadonlyArray<{ readonly uri: string; readonly why: string }>;
  readonly standsOff: ReadonlyArray<{ readonly uri: string; readonly why: string }>;
  readonly unanswered: number;
  /** EVERY FILE THE POUR LEFT UNREAD, whole on the disk, with why: no address claims it, its text cannot enter, or no island answered for it. */
  readonly left?: ReadonlyArray<{ readonly file: string; readonly why: string }>;
  /** How its tiddlers entered, by the layer they landed in: the address names the wiki. */
  readonly roads?: Readonly<Record<string, Roads>>;
  /** The folders that wait, whole on the disk, for a wiki that stands nowhere yet. */
  readonly waits?: ReadonlyArray<{ readonly folder: string; readonly why: string }>;
  /** The island refused a wave whole: its words, and the reason code its refusal carried (`cap-denied`, …). */
  readonly waveRefused?: { readonly why: string; readonly reason?: string };
}

/** The words an island says where no wiki of that name stands. */
export const NO_WIKI_STANDS = /\bno-such-bag\b/;

/** The pour that landed nothing and met nothing. */
export const QUIET_POUR: PourReading = { landed: 0, refused: [], standsOff: [], unanswered: 0 };

/** A pour that landed nothing, naming each file it left unread. */
const quietPourOf = (scan: Pick<ScanResult, "skipped" | "entries">): PourReading => {
  const left = [
    ...scan.skipped.filter((s) => s.left).map(({ file, why }) => ({ file, why })),
    ...scan.entries.filter((r) => r.status === "non-nfc").map(({ file }) => ({ file, why: SPLIT_LETTERS })),
    ...candidatesOf(scan.entries).filter((r) => !ridesInline(r)).map(({ file }) => ({ file, why: "too large or raw for a wave: `lares shore` lands it" })),
  ];
  return left.length > 0 ? { ...QUIET_POUR, left } : QUIET_POUR;
};

/** One layer's roads in words: how many tiddlers entered by the wiki, how many its shore wrote beneath a covering page, how many the store took, and in how many saved changes. */
export function roadLine(layer: string, roads: Roads): string {
  const beneath = roads["beneath"] ?? 0, store = roads["store"] ?? 0;
  const under = beneath > 0 ? ` and ${beneath} beneath pages a layer above covers` : "";
  return `${layer}: ${roads["wiki"] ?? 0} tiddler(s) by the wiki${under}, ${store > 0 ? `${store} by the store where no wiki shows the layer` : "none by the store"}, in ${roads["changes"] ?? 0} change(s)`;
}

/** Two readings of the roads, layer by layer. */
export function joinRoads(a: PourReading["roads"] = {}, b: PourReading["roads"] = {}): NonNullable<PourReading["roads"]> {
  return Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((layer) => [layer, sumRoads([a[layer], b[layer]])]));
}

/** Two pours read as one: counts add, lists join, the first whole-wave refusal stands. */
export function joinPours(a: PourReading, b: PourReading): PourReading {
  const waveRefused = a.waveRefused ?? b.waveRefused;
  const waits = [...(a.waits ?? []), ...(b.waits ?? [])], left = [...(a.left ?? []), ...(b.left ?? [])];
  return {
    landed: a.landed + b.landed, refused: [...a.refused, ...b.refused], standsOff: [...a.standsOff, ...b.standsOff],
    unanswered: a.unanswered + b.unanswered, ...(a.roads ?? b.roads ? { roads: joinRoads(a.roads, b.roads) } : {}), ...(waveRefused !== undefined ? { waveRefused } : {}), ...(waits.length > 0 ? { waits } : {}), ...(left.length > 0 ? { left } : {}),
  };
}

/** What one folder's wave owes the shore, whether a carrier newly vanished, and what the wave poured. */
/** `looks` rides a catch-up alone: the carriers whose file differs from its base (`looksOwed`), or null where no list covers them. */
type FolderWaveReading = { readonly sense: string[]; readonly vanishedNow: boolean; readonly pour: PourReading; readonly looks?: readonly string[] | null };

/** What a folder's waves remember between them: each carrier whose file left, and each path that would not open. */
interface FolderMemory { readonly gone: Map<string, { syncedHash: string; file: string }>; readonly shut: Set<string> }
const folderMemory = (): FolderMemory => ({ gone: new Map(), shut: new Set() });

/**
 * THE FILES UNDER A PATH THAT OPENS AGAIN. While it stood shut the house may have saved newer words and written none of them out, and
 * a file that kept its old bytes reads as unmoved, so the wave names each to the file writer. An opened folder names every file in it.
 */
function openedAgain(shut: Set<string>): string[] {
  const opened = [...shut].filter((path) => lockedAt(path) === null);
  return opened.flatMap((path) => {
    shut.delete(path);
    let folder = false;
    try { folder = lstatSync(path).isDirectory(); } catch { /* it left meanwhile, and the scan reads it so */ }
    return (folder ? mirrorFiles(path).map((rel) => join(path, ...rel.split("/"))) : [path]).map((file) => file.replace(/\.meta$/, ""));
  });
}

/**
 * ONE FOLDER'S UNATTENDED WAVE (a face pool's plane, a workspace): the touched files and every vanished one re-statted, scanned
 * against the synced base, the clean carriers landed through the submit port, each conflict, refusal, pointer body and vanish
 * owed to the shore. A vanished file tombstones nothing: it waits in `gone` until its bytes arrive elsewhere (paired by content).
 */
async function folderWave(
  folder: WaveFolder, { gone, shut }: FolderMemory, touched: readonly string[],
  o: { readonly submit: IngestSubmit; readonly did: string; readonly tree?: () => SyncedTree; readonly base?: (tree: SyncedTree) => BaseDoor; readonly heads?: BaseFromGit; readonly log: (line: string) => void; readonly whole?: boolean },
): Promise<FolderWaveReading> {
  const log = o.log;
  // Every wave re-stats each vanished file too: a lost event never leaves a returned file reading as gone.
  const files = new Set(touched), opened = new Set(openedAgain(shut));
  for (const file of opened) files.add(file);
  for (const v of gone.values()) files.add(v.file);
  const tree = o.tree?.() ?? openSyncedTree();
  const scan = scanFiles(folder.dir, [...files], folder.bag, tree, (_r, file) => titleOf(folder.site(file, tree)), o.heads);
  for (const line of skipLines(scan.skipped)) log(line);
  for (const { file } of scan.skipped) if (lockedAt(file) !== null) shut.add(file);
  const quiet = quietPourOf(scan);
  // READ BEFORE THE WAVE LANDS, for the landing moves the bases these files differ from.
  const owed = o.whole === true ? { looks: looksOwed(folder, [...files], scan, tree) } : {};
  const sense: string[] = scan.entries.filter((r) => r.status !== "deleted" && opened.has(r.file)).map((r) => r.uri);
  let vanishedNow = false;
  for (const r of scan.entries) if (r.status === "non-nfc") log(`refuses: ${r.file}: ${SPLIT_LETTERS}`);
  for (const r of scan.entries) if (r.status !== "deleted" && gone.delete(r.uri)) sense.push(r.uri);
  for (const d of deletionsOf(scan.entries)) if (!gone.has(d.uri)) { gone.set(d.uri, { syncedHash: d.syncedHash, file: d.file }); vanishedNow = true; }
  const all = candidatesOf(scan.entries);
  const candidates = all.filter(ridesInline);
  for (const c of all) if (!ridesInline(c)) { log(`${c.file} rides a pointer to its bytes, which the vessel's wave stages none of: the shore weighs it`); sense.push(c.uri); }
  const ride = pairedDeletions(gone, candidates), kapae = broughtKapae(folder, [...files], scan, tree);
  if (candidates.length === 0 && ride.length === 0 && kapae.length === 0) return { ...owed, sense, vanishedNow, pour: quiet };
  // A FILE NO AGREEMENT COVERS (a house founded again over its folders) begins where the folder's last close says canon stood.
  const canonFloor = candidates.some((c) => c.syncedHash === null || c.headBase === true) ? canonDrawnOver(folder.dir, folder.bag) : null;
  // EVERY WATCHED WAVE READ ITS WORDS OFF DISK: the wave names its writer `disk`, so the records it lands carry that provenance.
  const settled = await settleIngest({
    source: folder.dir, toBag: folder.bag, candidates, did: o.did, deletions: ride, unattended: true, writer: "disk", ...(canonFloor !== null ? { canonFloor } : {}),
    ...(kapae.length > 0 ? { kapae } : {}), ...(folder.wiki !== undefined ? { wiki: folder.wiki } : {}),
  }, tree, o.submit, {}, o.base?.(tree));
  if (settled.first.status === "error") {
    log(`a wave over ${folder.label} refused (${settled.first.errorMessage ?? "the island named no reason"}): the shore weighs its ${candidates.length} carrier(s)${kapae.length > 0 ? `, and ${kapae.length} page(s) set aside wait on the disk` : ""}`);
    sense.push(...candidates.map((c) => c.uri));
    const reason = settled.first.refusal?.reason;
    return { ...owed, sense, vanishedNow, pour: { ...quiet, waveRefused: { why: settled.first.errorMessage ?? "the island named no reason", ...(typeof reason === "string" ? { reason } : {}) } } };
  }
  const aside = (summaryOf(settled.first) as { kapae?: { raised?: unknown; refused?: unknown } } | undefined)?.kapae;
  if (Array.isArray(aside?.raised) && aside.raised.length > 0) log(`sets ${aside.raised.length} page(s) aside in ${folder.bag}, by ${folder.label}: ${aside.raised.map(String).join(", ")}`);
  for (const r of Array.isArray(aside?.refused) ? aside.refused as Array<Record<string, unknown>> : []) log(`refuses to set aside: ${String(r["uri"])} (${String(r["code"])})`);
  const relinked = renamedSources(settled.deletions);
  const absent = absentSources(settled.deletions);
  for (const d of ride) {
    if (relinked.has(d.uri)) gone.delete(d.uri);
    else if (absent.has(d.uri)) { gone.delete(d.uri); sense.push(d.uri); }
    else sense.push(d.uri);
  }
  // NO BASE WAITS SILENT: the settle landed each base, and each confirmed rename's, through the base door. One that rides
  // the island's pending pin, and one that reached no owner, each get named here, and the shore counts the pins that wait.
  const bases = settled.bases;
  // A count prints when it moves, never again for the same count: a pin that waits across a hundred waves names itself once.
  if (bases === undefined || bases.waiting === 0) waitingPins.delete(folder.label);
  else if (waitingPins.get(folder.label) !== bases.waiting) {
    waitingPins.set(folder.label, bases.waiting);
    log(`${bases.waiting} base(s) from ${folder.label} wait on the island's pending pin until its heads rest; \`lares shore flush\` names each pin that waits`);
  }
  if (bases !== undefined && bases.unread + bases.differs > 0) log(`${bases.unread + bases.differs} base(s) from ${folder.label} pinned nothing: the island that projects ${folder.bag} read ${bases.differs} carrier(s) whose file and records differ and ${bases.unread} file(s) it could not read; its gate weighs each as it stands`);
  if (bases !== undefined && bases.outsideMirror > 0) log(`${bases.outsideMirror} base(s) from ${folder.label} pinned nothing: each file lies outside every mirror root of ${folder.bag}, so a rescan changes nothing; move the file under a mirror root or leave it unpinned`);
  if (bases !== undefined && bases.owed > 0) log(`${bases.owed} base(s) from ${folder.label} reached no owner (${bases.why ?? "the island gave no answer"}); the next wave over those files asks again`);
  // A CARRIER THAT STOOD OFF GOES TO THE SHORE: the gate landed nothing for it, and the projector raises its keyed alert.
  // A CANON MEME'S FILE SHOWS TWO LAYERS, the edits over canon, and the wave reads one: the file writer, which draws the whole
  // meme, reads the hand's words in, and speaks up itself where both sides moved. Nothing here counts as a stand-off.
  const whole = folder.bag === CANON_EDITS;
  for (const c of settled.conflicts) { sense.push(c.uri); log(whole ? `${c.uri}: the file writer reads this file in, over the canon beneath it` : `stands off: ${c.uri} (${c.why}); \`lares shore\` names it with its key`); }
  for (const r of settled.refused) log(`refuses: ${r.uri} (${r.why})`);
  for (const r of settled.derived) log(`derived: ${r.uri} (${r.why})`);
  for (const uri of settled.unanswered) { sense.push(uri); log(`unanswered: ${uri}; the shore weighs it`); }
  if (settled.pageError !== undefined) log(`a later wave failed (${settled.pageError.message}); ${settled.pageError.unread} carrier(s) stay unread until the next settle`);
  // A NOOP WROTE NOTHING (floor-equal, same-but-stamps, canonical-equivalent): the settle accounts it as taken, and the pour
  // counts it landed by none, so a re-pour over an unchanged tree lands 0. A noop a later page read over the first wave's
  // own landing (its records moved, `rendered`) still counts.
  const moved = new Set(settled.rendered.map((r) => r.uri));
  const fileOf = new Map(candidates.map((c) => [c.uri, c.file]));
  const left = [...(quiet.left ?? []), ...settled.unanswered.map((uri) => ({ file: fileOf.get(uri) ?? uri, why: "the island gave no answer for it" }))];
  const landed = [...settled.landed].filter((uri) => settled.named.get(uri)?.["decision"] !== "noop" || moved.has(uri));
  if (landed.length > 0) log(`lands ${landed.length} carrier(s) from ${folder.label} into ${folder.bag}: ${landed.join(", ")}`);
  if ((settled.roads?.["changes"] ?? 0) > 0) log(`enters ${roadLine(folder.bag, settled.roads!)}`);
  return {
    ...owed, sense, vanishedNow,
    pour: {
      ...quiet, landed: landed.length, refused: settled.refused.map((r) => ({ uri: r.uri, why: r.why })),
      standsOff: whole ? [] : settled.conflicts.map((c) => ({ uri: c.uri, why: c.why })), unanswered: settled.unanswered.length, ...(left.length > 0 ? { left } : {}),
      ...((settled.roads?.["changes"] ?? 0) > 0 ? { roads: { [folder.bag]: settled.roads! } } : {}),
    },
  };
}

/** The private layer whose files read back into the wiki. A temp layer never does, and a `draft/` folder empties into `personal/` first (`settleFaceFolders`). */
const poursBack = (at: FacePrivatePlace): at is FacePrivatePlace & { readonly layer: "personal" } => at.layer === "personal";

export function poolIngestPorts(o: PoolIngestOptions): Pick<FacePoolPorts, "catchUp" | "wave" | "waitingFor"> {
  const log = o.log ?? (() => {});
  const waiting = new Map<string, Set<string>>();
  const remembered = new Map<PoolWavePlane, FolderMemory>(POOL_WAVE_PLANES.map((p) => [p, folderMemory()]));
  const serial = serialLane();

  /** One plane's wave: what it owes the shore, and whether a carrier newly vanished. */
  const planeWave = (plane: PoolWavePlane, bag: string, touched: readonly string[], whole: boolean): Promise<FolderWaveReading> => folderWave(
    { dir: join(o.pool, FACE_PLANES[plane]), bag, site: (file, tree) => siteFaceFile(o.pool, file, tree), label: `${FACE_PLANES[plane]}/` },
    remembered.get(plane)!, touched, { whole, submit: o.submit, did: o.did, ...(o.tree ? { tree: o.tree } : {}), ...(o.base ? { base: o.base } : {}), ...(o.heads ? { heads: o.heads } : {}), log },
  );

  // EACH PRIVATE LAYER POURS IN ITS OWN WIKI'S ISLAND: `<realm>/wikis/<slug>/personal/` lands in that wiki's personal
  // layer, so an unfinished edit resting there comes back to the editor as a page does (its `draft.of` and `draft.title` ride as fields), its vanished
  // carriers kept per slug, and what it owes goes to that wiki's own shore.
  const privateMemory = new Map<string, FolderMemory>();
  const placeOf = new Map<string, FacePrivatePlace>();
  const wikiAt = (at: FacePrivatePlace): WikiAtPlace => o.wikiAt?.(at) ?? { slug: at.slug };
  const privateWave = (at: FacePrivatePlace, slug: string, touched: readonly string[], whole: boolean): Promise<FolderWaveReading> => {
    const rel = facePrivateRel(at);
    const ports = o.personal!(slug);
    const memory = privateMemory.get(rel) ?? folderMemory();
    privateMemory.set(rel, memory);
    // The daemon wiki runs in the daemon island, so its wave names no wiki to be carried into.
    return folderWave(
      { dir: join(o.pool, rel), bag: wikiSlotUri(slug, "personal"), ...(slug === "daemon" ? {} : { wiki: slug }), site: (file, tree) => siteFaceFile(o.pool, file, tree), label: `${rel}/` },
      memory, touched, { whole, submit: ports.submit, did: o.did, ...(o.tree ? { tree: o.tree } : {}), ...(ports.base ? { base: ports.base } : {}), ...(o.heads ? { heads: o.heads } : {}), log },
    );
  };

  const waveOver = async (files: readonly string[], whole: boolean): Promise<PourReading> => {
    const byPlane = new Map<PoolWavePlane, string[]>();
    const byPlace = new Map<string, { readonly at: FacePrivatePlace; readonly files: string[] }>();
    const shoreTitles = new Set<string>();
    let look = false;
    for (const file of files) {
      const rel = relative(o.pool, file).split(sep);
      const plane = facePlaneOf(rel.join("/"));
      const wave = plane !== null && (POOL_WAVE_PLANES as readonly FacePlane[]).includes(plane) ? plane as PoolWavePlane : null;
      const bag = wave !== null ? o.bags[wave] : undefined;
      if (wave !== null && bag !== undefined) { const list = byPlane.get(wave) ?? []; list.push(file); byPlane.set(wave, list); continue; }
      const own = facePrivatePlaceOf(rel.join("/"));
      if (own !== null && poursBack(own) && rel.length > 4 && o.personal !== undefined) {
        const wiki = wikiAt(own);
        if ("heldBy" in wiki) { log(`${rel.join("/")} waits: the realm "${wiki.heldBy}" holds the wiki "${own.slug}", and one folder answers a layer`); continue; }
        const key = facePrivateRel(own), wave = byPlace.get(key) ?? { at: own, files: [] }; wave.files.push(file); byPlace.set(key, wave); placeOf.set(key, own); continue;
      }
      // No daemon layer takes this plane: the shore's look, as a title, or whole where the file left (it states no title).
      if (!existsSync(file)) { look = true; continue; }
      const sited: FileSiting = plane === null ? { why: "it rests under no plane of the face root" }
        : siteFileToTitle({ planeDir: facePlaneSiteDir(o.pool, own ?? plane as keyof typeof FACE_PLANES) }, file);
      if ("title" in sited) shoreTitles.add(sited.title);
      else log(`a wave reads no carrier from ${rel.join("/")}: ${sited.why}`);
    }
    // A CATCH-UP READS EVERY PLANE, one whose last file left too.
    if (whole) for (const plane of POOL_WAVE_PLANES) if (o.bags[plane] !== undefined && !byPlane.has(plane)) byPlane.set(plane, []);
    // A plane with a vanished carrier re-stats it at each wave, touched or not.
    for (const plane of POOL_WAVE_PLANES) if (o.bags[plane] !== undefined && remembered.get(plane)!.gone.size > 0 && !byPlane.has(plane)) byPlane.set(plane, []);
    for (const [key, { gone }] of privateMemory) if (gone.size > 0 && !byPlace.has(key)) byPlace.set(key, { at: placeOf.get(key)!, files: [] });
    let pour = QUIET_POUR;
    for (const [plane, list] of byPlane) {
      const r = await planeWave(plane, o.bags[plane]!, list, whole), looks = looksOf(r);
      if (looks === null) look = true; else for (const uri of looks) shoreTitles.add(uri);
      pour = joinPours(pour, r.pour);
    }
    // ONE WIKI'S FOLDER NEVER HOLDS ANOTHER'S: a folder whose wiki stands nowhere yet waits by name on the disk, its files whole
    // for the next catch-up; any other fault rises once every sibling folder has poured.
    const faults: unknown[] = [];
    for (const { at, files: list } of byPlace.values()) {
      const { slug } = at, folder = `${facePrivateRel(at)}/`;
      const waits = (why: string): void => {
        waiting.set(slug, new Set([...(waiting.get(slug) ?? []), ...list]));
        pour = joinPours(pour, { ...QUIET_POUR, waits: [{ folder, why: `no wiki "${slug}" stands for this face yet (${why})` }] });
        log(`${folder} waits, its files whole on the disk: no wiki "${slug}" stands for this face yet`);
      };
      try {
        const wiki = wikiAt(at), runs = "slug" in wiki ? wiki.slug : slug;
        const r = await privateWave(at, runs, list, whole);
        const refused = r.pour.waveRefused;
        if (refused !== undefined && (refused.reason === "no-such-bag" || NO_WIKI_STANDS.test(refused.why))) { waits(refused.why); continue; }
        for (const file of list) waiting.get(slug)?.delete(file);
        const wikiSense = o.personal!(runs).sense, looks = looksOf(r);
        if (looks === null) await wikiSense();
        else if (looks.length > 0) await wikiSense(looks);
        pour = joinPours(pour, r.pour);
      } catch (e) {
        const why = e instanceof Error ? e.message : String(e);
        if (NO_WIKI_STANDS.test(why)) waits(why); else faults.push(e);
      }
    }
    if (look) await o.sense();
    else if (shoreTitles.size > 0) await o.sense([...shoreTitles]);
    if (faults.length > 0) throw faults[0];
    return pour;
  };

  return {
    catchUp: () => serial(() => {
      const files: string[] = [];
      for (const plane of POOL_WAVE_PLANES) {
        if (o.bags[plane] === undefined) continue;
        const dir = join(o.pool, FACE_PLANES[plane]);
        for (const rel of mirrorFiles(dir, plane === "wiki" ? [TEMP_LAYER_DIR] : [])) if (!rel.endsWith(".meta")) files.push(join(dir, ...rel.split("/")));
      }
      if (o.personal !== undefined) {
        for (const at of facePrivateFolders(o.pool)) if (poursBack(at)) {
          const dir = join(o.pool, facePrivateRel(at));
          for (const rel of mirrorFiles(dir)) if (!rel.endsWith(".meta")) files.push(join(dir, ...rel.split("/")));
        }
      }
      return waveOver(files, true);
    }),
    wave: (files) => serial(async () => { await waveOver(files, false); }),
    waitingFor: (slug) => [...(waiting.get(slug) ?? [])],
  };
}

// ── the vessel's ports over a named workspace ──────────────────────────────────────────────────────────────────

export interface WorkspaceIngestOptions {
  /** The workspace folder (`<root>/workspaces/<name>`): the shared wiki's workspace mirror rests at its top. */
  readonly workspace: string;
  /** The wiki whose layer the folder holds: its waves land in `wikis/<slug>/working` (or `bag`), run in that wiki's island. */
  readonly slug: string;
  /** The layer the folder mirrors, where it holds no working layer: a realm bag leaf (`realms/<pet>/bags/<slug>`) names the wiki's canon bag. */
  readonly bag?: string;
  /** The submit port: in the vessel, the wiki's own island. */
  readonly submit: IngestSubmit;
  /** A5: where the synced tree holds no base (after a re-found), the base read from the workspace's git HEAD (`poolHeads`). */
  readonly heads?: BaseFromGit;
  /** The wiki island's disk shore look (`shore` op `sense`): a conflict, a vanish, a pointer body and a refused wave go there. */
  readonly sense: (uris?: readonly string[]) => Promise<unknown>;
  /** The worn face's actor: every wave lands under it, whichever face last wrote the shared copy. */
  readonly did: string;
  readonly tree?: () => SyncedTree;
  /** Where each wave's bases land, over the tree that wave read (`islandBaseDoor` over the wiki island's shore in the
   *  vessel); absent, that tree itself. */
  readonly base?: (tree: SyncedTree) => BaseDoor;
  readonly log?: (line: string) => void;
}

/**
 * WHETHER EVERY FILE UNDER `dir` STANDS AS A MIRROR LEFT IT, whichever bag that mirror wrote: each file reads as a base at its own path
 * says, and no base there misses its file. So no hand's edit waits in it. A folder may mirror a layer two faces run under two slugs, and a
 * watch that knows it by one alone would read every save the other face's mirror wrote there as an edit.
 */
export function standsAsMirrored(dir: string, tree: SyncedTree = openSyncedTree()): boolean {
  const root = resolve(dir) + sep, bases = new Map<string, string[]>();
  for (const { base } of [...tree.entries(), ...tree.shadows().entries()]) if (base.path.startsWith(root)) bases.set(base.path, [...(bases.get(base.path) ?? []), base.disk]);
  const files = new Set(mirrorFiles(dir, WORKSPACE_SKIP).map((rel) => join(resolve(dir), ...rel.split("/"))));
  for (const path of bases.keys()) if (!files.has(path) && !WORKSPACE_SKIP.includes(relative(root, path).split(sep)[0]!)) return false;
  for (const file of files) {
    if (file.endsWith(".meta")) continue;
    try {
      const { text } = readCarrierText(file), meta = files.has(`${file}.meta`) ? readFileSync(`${file}.meta`, "utf8") : undefined, disk = carrierHash(text, meta);
      if (!(bases.get(file) ?? []).some((base) => digestsEqual(disk, base))) return false;
    } catch { return false; }
  }
  return true;
}

/**
 * THE CARRIERS A CATCH-UP OWES A LOOK: each whose file, or whose shadow's file, differs from the base the house holds, and each whose
 * file left. A file equal to its base owes none: its wiki's own start looks at what moved in the document (`settled.ts`). Null where a
 * shadow refused its read, since no name covers it, and the wiki then looks at every carrier.
 */
function looksOwed(folder: WaveFolder, files: readonly string[], scan: ReturnType<typeof scanFiles>, tree: SyncedTree, skip: (file: string) => boolean = () => false): readonly string[] | null {
  if ((scan.refusedShadows?.length ?? 0) > 0) return null;
  const root = resolve(folder.dir) + sep, looks = new Set<string>();
  const inside = (path: string): boolean => path.startsWith(root) && !skip(path);
  for (const r of scan.entries) if (r.status !== "unchanged") looks.add(r.uri);
  const shadowTree = tree.shadows();
  for (const file of files) {
    if (extname(file) !== KAPAE_EXT) continue;
    const title = titleOf(folder.site(file, tree));
    let text: string;
    try { text = readFileSync(file, "utf8"); } catch { continue; }
    if (typeof title !== "string") return null;
    if (shadowTree.baseAt(syncedTreeKey(folder.bag, title), file)?.disk !== carrierHash(text)) looks.add(title);
  }
  for (const held of [tree, shadowTree]) for (const entry of held.entries()) if (entry.bagId === folder.bag && inside(entry.base.path) && !standsAt(entry.base.path)) looks.add(entry.uri);
  return [...looks];
}

/**
 * THE KĀPAE A FOLDER BRINGS: each title a shadow file names where the house holds no agreement over those bytes. The house's own write of a
 * shadow pins one, so it asks nothing; a shadow that came with a folder asks its layer to raise it.
 */
function broughtKapae(folder: WaveFolder, files: readonly string[], scan: ReturnType<typeof scanFiles>, tree: SyncedTree): readonly string[] {
  const named = new Set(scan.shadows ?? []), held = tree.shadows(), brought = new Set<string>();
  for (const file of named.size === 0 ? [] : files) {
    if (extname(file) !== KAPAE_EXT) continue;
    const title = titleOf(folder.site(file, tree));
    if (typeof title !== "string" || !named.has(title)) continue;
    try { if (held.baseAt(syncedTreeKey(folder.bag, title), file)?.disk !== carrierHash(readFileSync(file, "utf8"))) brought.add(title); } catch { /* it left since the scan read it */ }
  }
  return [...brought].sort();
}

/** The carriers a wave leaves for the shore's look, or null for every carrier: a watched wave that saw a file leave names none. */
const looksOf = (r: FolderWaveReading): readonly string[] | null =>
  r.looks === null || r.looks === undefined && r.vanishedNow ? null : [...new Set([...r.looks ?? [], ...r.sense])];

/**
 * DOES THE FOLDER STAND AS THE LAST SYNC LEFT IT? The catch-up's question, answered from what the house already holds of the
 * mirror (the Synced tree's entries, and its `kapae/` shadow entries) and the files on disk, so no island wakes to ask it. A file
 * the tree holds no base for, or holds another hash for, is an add or an edit; a base whose file stands no more, or a shadow
 * entry whose file stands no more or reads other bytes, is a removal or an edit. Any of these is a diff; none is no diff.
 * `skip` names the folder's own tooling, which no wave carries (`recovery/`, `temp/`). Answers the quiet pour where nothing
 * differs (each file it leaves unread named, for a person still owes it a home), or null on a diff.
 */
function quietFolder(
  folder: WaveFolder, files: readonly string[], tree: SyncedTree, skip: (file: string) => boolean, heads: BaseFromGit | undefined,
): PourReading | null {
  const scan = scanFiles(folder.dir, files, folder.bag, tree, (_r, file) => titleOf(folder.site(file, tree)), heads);
  return looksOwed(folder, files.filter((file) => !skip(file)), scan, tree, skip)?.length === 0 ? quietPourOf(scan) : null;
}

/**
 * THE VESSEL'S WAVE OVER A NAMED WORKSPACE: a shared wiki's workspace mirror, one disk copy whichever face wears. Each settle's
 * touched files land as ONE unattended INGEST wave in the wiki's working layer (`wikis/<slug>/working`), run in that wiki's own
 * island (`wiki`), under the worn face's actor; the island's gate decides each carrier as it does over a face pool's plane, and
 * a carrier the gate answers `conflict` goes to that wiki's shore, where the projector's capture door lands its words or stands
 * them as parallel drafts.
 * A file reads its title by the projector's siting run backward over the workspace's parent (the workspace stands as the
 * holding folder, as `wikis/<slug>` does). The workspace's `recovery/` and `temp/` ride no wave.
 */
export function workspaceIngestPorts(o: WorkspaceIngestOptions): Pick<FacePoolPorts, "catchUp" | "wave"> {
  const log = o.log ?? (() => {});
  const memory = folderMemory(), { gone, shut } = memory;
  const serial = serialLane();
  const folder: WaveFolder = {
    dir: o.workspace, bag: o.bag ?? wikiSlotUri(o.slug, "working"), wiki: o.slug,
    site: (file, tree) => siteMirrorFile(dirname(o.workspace), file, tree), label: `the workspace of ${o.slug}`,
  };
  const skipped = (file: string): boolean => {
    const rel = relative(o.workspace, file).split(sep);
    return rel.length > 1 && WORKSPACE_SKIP.includes(rel[0]!);
  };
  const waveOver = async (files: readonly string[], whole: boolean): Promise<PourReading> => {
    const touched = files.filter((f) => !skipped(f));
    if (touched.length === 0 && gone.size === 0 && !whole) return QUIET_POUR;
    // THE CATCH-UP WAKES ON A DIFF: a folder that stands as the last sync left it asks nothing of its wiki, so a cold wiki
    // stays cold (`wsSense` and the wave's submit both activate it).
    const quiet = whole && gone.size === 0 ? quietFolder(folder, touched, (o.tree?.() ?? openSyncedTree()), skipped, o.heads) : null;
    if (quiet !== null) {
      for (const { file } of quiet.left ?? []) if (lockedAt(file) !== null) shut.add(file);
      return quiet;
    }
    const r = await folderWave(folder, memory, touched, { whole, submit: o.submit, did: o.did, ...(o.tree ? { tree: o.tree } : {}), ...(o.base ? { base: o.base } : {}), ...(o.heads ? { heads: o.heads } : {}), log });
    const looks = looksOf(r);
    if (looks === null) await o.sense();
    else if (looks.length > 0) await o.sense(looks);
    return r.pour;
  };
  return {
    catchUp: () => serial(() => waveOver(mirrorFiles(o.workspace, WORKSPACE_SKIP).filter((rel) => !rel.endsWith(".meta")).map((rel) => join(o.workspace, ...rel.split("/"))), true)),
    wave: (files) => serial(async () => { await waveOver(files, false); }),
  };
}
