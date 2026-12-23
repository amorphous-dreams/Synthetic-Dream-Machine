/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/place-meme
type: application/javascript
module-type: library
\*/
/**
 * place-meme — a meme arrives as text and lands as its records.
 *
 * ONE FUNCTION, EVERY SKIN. The plain TW5 server route (`PUT /recipes/:recipe/memes/:uri`), the
 * island's INGEST verb, and any MCP or CLI door that carries meme text all call `placeMeme`. The
 * placement law lives here once:
 *
 *   1. the meme's current FAMILY in the sink: the root and its component slots, by the one family law
 *      (`@lararium/mesh/family`). A `uri/path` title stands as its own meme and never joins it,
 *   2. the three-way gate (`decideIngest`) over the family's present render vs the new text,
 *   3. land every fresh record, tombstone every family member the new text leaves undeclared.
 *
 * A `MemeSink` is the only thing a skin supplies: four verbs over whatever holds tiddlers — a live
 * `$tw.wiki` (`wikiMemeSink`), a bag store behind BagAccess, a Map in a test. The split itself runs
 * through the deserializer, so it happens inside the engine on every skin (the in-VM parse law).
 *
 * THE BASE HASH. A writer that read the meme before editing hands back the canonical hash it read
 * (`baseHash`, the route's `If-Match`). The gate treats it as the merge base: records that moved
 * past it read as a CONFLICT, never a silent overwrite. No base = a fresh adoption — the gate lands
 * it unless the records already carry an equivalent render (a noop).
 *
 * ONE RAW `#`, EVER. A `lar:` URI never carries a second raw `#` (bags/lararium/ha.ka.ba/lares/docs/pono/
 * child-grade-decision.mem entry 16): `placeMeme` may land against ANY group member's own address, not
 * only a founding's — a slot child of a slot child places by calling `placeMeme` with a slot URI
 * (already carrying `#/a`) as the root. A nested slot then composes onto the fragment the root
 * ALREADY HAS (`#/a/z`), never opens a second one beside it (`#/a#/z`). The deserializer's split
 * reads the fragment off the given root — not a bare `""` prefix — before it recurses, so the one
 * fragment a URI carries stays the only one it ever carries.
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/place-meme
 */

import { STAGE_ROOT } from "@lararium/mesh/stage-roots";
import { conflictWhy, decideIngest, QUOTEBLOCKED_CODE } from "./ingest-gate.js";
import type { IngestOps } from "./ingest-gate.js";
import { KAHEA_REF_RE } from "./meme-ast/ahu-scan.js";
import { readCarrierEdges } from "./carrier-edges.js";
import type { MemeDiagnostic } from "./meme-ast/diagnostics.js";
import { gradeOf, MEMETIC_SOURCE } from "./meme-ast/diagnostics.js";
import type { TiddlerFields } from "./deserializer.js";
import { carriageUri, expandMemeRefs } from "./deserializer.js";
import type { TW5Wiki } from "./types/tiddlywiki.js";

import { carrierMarkPattern, headUriOf, maskedExec, maskedExecAll } from "@lararium/memetic-frame";
import { CARRIER_TYPE } from "@lararium/mesh/carrier-type";
import { isContentAddress } from "@lararium/mesh/pointer-address";
import {
  componentsBeneath, consequence, edgeDescendantsOf, familyOf, isFamilyRoot, memeOrphanAlertTitle, MEME_ORPHAN_ALERT_PREFIX, orphanFamilies, orphansUnder, rootAddressOf, tombstonesOf,
  type Consequence, type FamilyFields, type FamilyReading, type FamilyReference, type FamilyView,
} from "@lararium/mesh/family";
import { carrierHash } from "@lararium/mesh/crypto";

/** The memetic congruence this library carries inside the engine — the one a host door asks the engine for
 *  (`Tw5Deserializer.memeticOps`), so the gate it runs parses through the VM's deserializer and grammar. */
export { memeticIngestOps } from "./ingest-gate.js";

type MaybePromise<T> = T | Promise<T>;

/** What a leaving change carries: its own message (a leave's mark), and the heads its hand read. */
export interface LeaveChange { readonly message?: string; readonly base?: readonly string[] }

/** The four verbs a placement needs over whatever holds tiddlers. Every verb may answer sync or async. */
export interface MemeSink {
  /** Every live title the sink holds (the placement filters the meme's group out of it). */
  titles(): MaybePromise<readonly string[]>;
  /** The fields under one title, or undefined. */
  read(title: string): MaybePromise<TiddlerFields | undefined>;
  /** Land one record (create or replace under its title); `base` names the heads the writer's words stand on, so a page that moved since merges or shards by the store's own road. */
  land(fields: TiddlerFields, base?: readonly string[], message?: string): MaybePromise<void>;
  /** Where the holder keeps history: true where a change of its document carries `message` (a leave's mark rides its change). */
  carriesMessage?(message: string): Promise<boolean>;
  /** True where the holder keeps the title as a raised kāpae: the page reads absent while its words rest beneath the mark. */
  setAside?(title: string): Promise<boolean>;
  /** Where the holder keeps history: the document's heads now, whether it holds given heads in its past, and a record as it stood at them. */
  headsNow?(): readonly string[] | null;
  holdsHeads?(heads: readonly string[]): boolean;
  /** Whose edit a meme or tiddler took since `base` (null where it held still): a delete that read older heads raises the kāpae over it. */
  editedSince?(title: string, base: readonly string[]): string | null;
  readAt?(title: string, heads: readonly string[]): Record<string, unknown> | null;
  /** Remove one title. */
  tombstone(title: string, message?: string, base?: readonly string[]): MaybePromise<void>;
  /**
   * Remove a family's titles as ONE change, where the holder can carry one (a bag's document). Absent, a
   * removal tombstones title by title, and the holder's own shore gathers them (the island's drain lands a
   * root and the slots that left with it as one family write).
   */
  tombstoneFamily?(titles: readonly string[]): MaybePromise<void>;
  /**
   * WHERE THE SINK KNOWS ITS LAYERS: whether a live record of the title rests in a layer beneath the one this sink
   * writes. A removal tombstones only the titles that answer yes (a kāpae keeps the lower record hidden) and retracts
   * the rest plainly, so no kāpae rises over nothing. A sink that does not know (`beneath` absent) tombstones every title,
   * and the holder's own shore decides what leaves.
   */
  beneath?(title: string): MaybePromise<boolean>;
  /** Remove a family as ONE change: `tombstones` raise a kāpae, `retracts` leave their layer to absent. */
  leaveFamily?(tombstones: readonly string[], retracts: readonly string[], change?: LeaveChange): MaybePromise<void>;
  /** Land a family as ONE change: its records, the members the text cut, the message the change carries, and the heads it stands on. Absent, they land one by one. */
  landFamily?(records: readonly TiddlerFields[], leaving: readonly string[], message?: string, base?: readonly string[]): MaybePromise<void>;
  /**
   * THE ALERT RAIL, where the sink has one: raise (or, with `null`, clear) the one coalesced alert a
   * meme root carries. A live wiki has it (`wikiMemeSink`); a bag store does not, and its placements
   * carry the finding on the receipt alone.
   */
  surface?(root: string, finding: MemeAlertFinding | null): MaybePromise<void>;
}

// ---------------------------------------------------------------------------
// THE ALERT RAIL — one coalesced alert per meme root
// ---------------------------------------------------------------------------

/** TW5's built-in alert tag — tiddlers carrying it surface in the alerts area. */
const TW5_ALERT_TAG = "$:/tags/Alert";

/** The one coalesced alert a root carries — stable per root, so a burst of saves (or two checks grading
 *  the same root) updates one tiddler rather than piling up a new one each time. */
export function memeAlertTitle(root: string): string {
  return `$:/temp/lares/alert/meme-child-gate/${root}`;
}

/** One finding the rail raises: the record whose write earned it (the root itself for a whole-chunk
 *  fence, a slot child for the child gate), and the codes + prose a reader sees. */
export interface MemeAlertFinding {
  readonly child: string;
  readonly codes: readonly string[];
  readonly why: string;
}

/** The wiki surface the rail writes through. */
export interface MemeAlertWiki {
  getTiddler(title: string): unknown;
  addTiddler(fields: Record<string, unknown>): void;
  deleteTiddler(title: string): void;
  /** The wiki's own change log, per title: the cursor an alert names in place of a clock (no global now). */
  getChangeCount?(title: string): number;
}

/** WHERE AN ALERT SAW ITS FINDING: the record's title and the count of changes this wiki's log holds for it. */
export function alertCursor(wiki: Pick<MemeAlertWiki, "getChangeCount">, title: string): string {
  return `${title}@${wiki.getChangeCount?.(title) ?? 0}`;
}

/**
 * THE RAIL every meme check shares — the backstop's child gate (the in-place ahu grain) and the
 * placement's quoteblock floor (the whole-chunk grain) raise and clear it alike. The LAST call standing
 * wins the slot, same as any other `$:/temp/…` alert in this house. Clearing touches only an alert that
 * stands, so a clean placement writes nothing. Never lands or refuses a record — surfacing, not gating.
 */
export function surfaceMemeAlert(wiki: MemeAlertWiki, root: string, finding: MemeAlertFinding | null): void {
  const alertTitle = memeAlertTitle(root);
  if (!finding) {
    if (wiki.getTiddler(alertTitle)) wiki.deleteTiddler(alertTitle);
    return;
  }
  const codes = finding.codes.join(", ");
  wiki.addTiddler({
    title: alertTitle,
    text: finding.child === root
      ? `${root} arrived un-decomposable (${codes}): ${finding.why}`
      : `${finding.child} moved ${root} out of frame (${codes}): ${finding.why}`,
    tags: TW5_ALERT_TAG,
    "alert-kind": "meme-child-gate",
    root,
    child: finding.child,
    codes,
    "seen-at": alertCursor(wiki, finding.child),
  });
}

/**
 * THE ORPHAN RAIL, beside the child gate's: one alert per root whose slot children stand with no root above
 * them (`$:/temp/lares/alert/meme-orphan/<root>`). The children stay live and named until a hand decides;
 * the alert carries the root, the orphans as a list, and the log cursor it saw them at. The `$:/temp` layer
 * keeps it per device and nothing persists it: each boot re-derives it from the view. An unchanged finding
 * writes nothing; an empty one clears an alert that stands.
 */
export function surfaceOrphanAlert(wiki: MemeAlertWiki, root: string, orphans: readonly string[]): void {
  const alertTitle = memeOrphanAlertTitle(root);
  const standing = (wiki.getTiddler(alertTitle) as { fields?: Record<string, unknown> } | undefined)?.fields;
  if (orphans.length === 0) {
    if (standing) wiki.deleteTiddler(alertTitle);
    return;
  }
  const list = orphans.map((title) => (/[\s\[\]]/.test(title) ? `[[${title}]]` : title)).join(" ");
  if (standing && standing["orphans"] === list) return;
  const one = orphans.length === 1;
  wiki.addTiddler({
    title: alertTitle,
    text: `${orphans.length} slot record${one ? "" : "s"} of ${root} stand${one ? "s" : ""} with no root above: ${orphans.join(", ")}. ` +
      `Each stays live as a plain tiddler until a hand keeps, re-roots or drops it.`,
    tags: TW5_ALERT_TAG,
    "alert-kind": "meme-orphan",
    root,
    orphans: list,
    "seen-at": alertCursor(wiki, root),
  });
}

/**
 * RE-DERIVE EVERY ORPHAN FLAG FROM THE VIEW: one pass, the predicate the node projector and the browser
 * mirror share (`orphanFamilies`). Raises the alert of each root that holds orphans and clears each standing
 * alert whose root holds none. Answers the orphans by root.
 */
export function tendOrphanAlerts(wiki: MemeAlertWiki & Pick<TW5Wiki, "allTitles" | "getTiddler">): Map<string, string[]> {
  const found = orphanFamilies(wikiFamilyView(wiki));
  for (const title of wiki.allTitles()) {
    if (!title.startsWith(MEME_ORPHAN_ALERT_PREFIX)) continue;
    const root = title.slice(MEME_ORPHAN_ALERT_PREFIX.length);
    if (!found.has(root)) surfaceOrphanAlert(wiki, root, []);
  }
  for (const [root, orphans] of found) surfaceOrphanAlert(wiki, root, orphans);
  return found;
}

/** Re-derive ONE root's orphan flag from the view; answers the orphans standing under it. */
export function tendOrphanAlert(wiki: MemeAlertWiki & Pick<TW5Wiki, "allTitles" | "getTiddler">, root: string): string[] {
  const orphans = orphansUnder(wikiFamilyView(wiki), root);
  surfaceOrphanAlert(wiki, root, orphans);
  return orphans;
}

export interface PlaceMemeInput {
  /** The meme's root lar: URI — the title its parent record carries. */
  readonly uri: string;
  /** The whole meme text, framed. */
  readonly text: string;
  /** The canonical hash the writer last read (the merge base); null/absent = fresh adoption. */
  readonly baseHash?: string | null;
  /** The base's RECORDS side, where a disk gesture's base holds two hashes (the disk stood in a
   *  framing the render would normalize). Null/absent = `baseHash` names both sides. */
  readonly baseRecordsHash?: string | null;
  /** The digest the gate compares by; defaults to the tagged sha256 every other shore uses. */
  readonly hash?: (text: string) => string;
  /** THE CONGRUENCE THE GATE READS THROUGH, from the engine. A host door hands over the VM's own memetic ops
   *  (`Tw5Deserializer.memeticOps`), so the carrier parses, fences and grades inside the engine under the wiki's
   *  grammar. A skin already inside the VM leaves it unset: the library's own ops ARE the engine's there. */
  readonly ops?: IngestOps<TiddlerFields>;
  /** True where no person stands behind the placement (a watcher's wave): with no base it never adopts
   *  over records that say something else, and answers `conflict`, `no-base` (`ingest-gate`, rule 4½). */
  readonly unattended?: boolean;
  /** How long this write waits on the root's turn before `onHeld` prints the owed note; defaults to `FAMILY_TURN_NOTICE_MS`.
   *  A pace for the note only: no clock ends the wait. */
  readonly heldNoticeMs?: number;
  /** Also hears "the family's turn is held; the write stays owed" once the notice pace passes (the answer below rides it too). */
  readonly onHeld?: (note: string) => void;
  /** True where the caller holds its own answer for the settle (a syncer pass, the backstop): no `owed` answer at the pace, the
   *  write keeps waiting. Absent, a door hears `owed` at the pace and the write stays queued. */
  readonly holdAnswer?: boolean;
  /** An interrupt: aborting ends the wait by name (`family-turn-interrupted`) and moves nothing. */
  readonly signal?: AbortSignal;
  /** Reads every record an `ingest` decision would land, before the first lands; a throw lands nothing (a door's own wall). */
  readonly vet?: (records: readonly Record<string, unknown>[]) => void | Promise<void>;
  /**
   * ABSENCE NEVER DELETES (a door's write law; a disk wave leaves it unset and reads the file as the whole family). A slot
   * the arriving text neither declares nor calls stays standing, as if folded: its parent's landing record gains the
   * `kahea` call that keeps it, and the receipt names it under `kept`. A slot leaves only where `cut` names it.
   */
  readonly keepAbsent?: boolean;
  /** The slots this write cuts, each a rooted path (`#/a`, `#/a/b`). Every entry must name a standing slot the arriving
   *  text omits; one that names anything else refuses `cut-not-omitted` and nothing lands. Read only beside `keepAbsent`. */
  readonly cut?: readonly string[];
  /** The message the landing's change carries, where the holder keeps history (a leave's mark). */
  readonly message?: string;
}

/**
 * THE OWED ANSWER. The pace of a held family turn times the ANSWER, never the outcome: the door answers `owed` with the
 * family's root and the base the write will meet (`canonicalHash`, a read-back to poll), and the write stays queued, landing
 * when the earlier turn settles or ending `family-turn-interrupted` on an interrupt. `settled` carries that outcome to an
 * in-process caller (non-enumerable, so a door's JSON answer never prints it).
 */
export interface PlaceMemeOwed {
  readonly uri: string;
  readonly decision: "owed";
  readonly root: string;
  readonly reason: string;
  readonly canonicalHash?: string;
  readonly landed: readonly string[];
  readonly tombstoned: readonly string[];
  readonly warnings: readonly string[];
  readonly diagnostics: readonly MemeDiagnostic[];
  readonly grade?: undefined;
  readonly settled?: Promise<PlaceMemeReceipt>;
}

export interface PlaceMemeReceipt {
  readonly uri: string;
  readonly decision: "ingest" | "noop" | "refuse" | "conflict";
  readonly grade: "clean" | MemeDiagnostic["severity"];
  /** The gate's reason on a noop, and on a conflict (`both-moved` · `no-base`). */
  readonly reason?: string;
  /** Titles landed (ingest only). */
  readonly landed: readonly string[];
  /** Group members removed because the new text leaves them undeclared (ingest only). */
  readonly tombstoned: readonly string[];
  /** Slots the new text omitted that stay standing by reference (`keepAbsent`, ingest only). */
  readonly kept?: readonly string[];
  /** Hash of the canonical render the records now carry — the next writer's base. */
  readonly canonicalHash?: string;
  readonly warnings: readonly string[];
  readonly diagnostics: readonly MemeDiagnostic[];
}

/**
 * THE WIRE PATH — the meme's URI projected onto an HTTP path, a sibling of the native
 * `/{recipes|bags}/:name/tiddlers/:title` collection: `<scheme>:///<path>` ⇄ `/memes/<scheme>/<path>`.
 * Groups: container kind · container name · scheme · uri-path.
 */
export const MEME_PATH = /^\/(recipes|bags)\/([^/]+)\/memes\/([a-z][a-z0-9+.-]*)\/(.+)$/;

/** The URI a matched `MEME_PATH` names, or null when a segment carries a malformed escape. */
export function memeUriOfParams(params: readonly string[]): string | null {
  const scheme = params[2];
  const rest = params[3];
  if (!scheme || !rest) return null;
  try { return `${scheme}:///${rest.split("/").map(decodeURIComponent).join("/")}`; } catch { return null; }
}

/** The path a meme's URI projects to, under one container. Null for a URI with an authority. */
export function memePathOf(uri: string, container: { kind: "bags" | "recipes"; name: string }): string | null {
  const m = /^([a-z][a-z0-9+.-]*):\/\/\/(.+)$/.exec(uri);
  if (!m) return null;
  return `/${container.kind}/${container.name}/memes/${m[1]}/${m[2]!.split("/").map(encodeURIComponent).join("/")}`;
}

/**
 * A FRAMED ROOT — a record the ROOT LAW names (`isMemeRoot`) whose text still opens with a SOH head
 * (masked: a head shown inside a fence opens nothing). The whole meme sits in one record, unsplit; the
 * placement law never ran over it. A split root carries a `<<~ kahea …>>` body and no head, so it never
 * reads as framed. Answers the URI the head names (else the title), or null.
 *
 * THE MARK IS NOT THE THING. A slot child carries the carrier type by construction and its text is the
 * author's, so a child into which someone pasted a whole framed carrier wears every mark a founding
 * wears. Reading the mark alone, this answered the CHILD's own address — and three doors believed it:
 * the charm re-addressed a fragment to `/memes/` and the split once minted `uri#/a#/z`, a title the
 * group law admits and the address grammar forbids (ENTRY 16 — one raw `#`, ever, see above); the native
 * door's gate answered 422 over the same record,
 * which stalls the stock syncer's queue permanently; the backstop took a child for a founding. So the
 * root law arrives FIRST, in the one spelling `isMemeRoot` already carries — a second copy of it would
 * drift the day one of them moved, which is exactly how this seam opened.
 *
 * What the child's frame then IS, is authored text: it lands verbatim through the native door and the
 * grade speaks where a child's save re-places its root (the backstop).
 */
export function framedRootOf(fields: Record<string, unknown>): string | null {
  const title = typeof fields["title"] === "string" ? fields["title"] : "";
  if (!isMemeRoot(title, fields as TiddlerFields)) return null;
  const text = typeof fields["text"] === "string" ? fields["text"] : "";
  if (!maskedExec(text, carrierMarkPattern("head", "g"))) return null;
  return headUriOf(text) ?? (title || null);
}

/**
 * THE TEXT GRAMMAR THE FAMILY LAW READS THROUGH. A `kahea ahu` call names a COMPONENT of the record's own
 * meme (the slot path composes onto the root's address); a `loulou` or a `pranala` names ANOTHER meme. Both
 * scans read under the fence mask: a call quoted in a code fence names nothing.
 */
export function familyRefsOf(title: string, fields: FamilyFields): FamilyReference[] {
  const text = typeof fields["text"] === "string" ? fields["text"] : "";
  if (!text.includes("<<~")) return [];
  const refs: FamilyReference[] = [];
  const root = rootAddressOf(title);
  if (text.includes("kahea")) for (const match of maskedExecAll(text, KAHEA_REF_RE)) refs.push({ kind: "kahea", to: root + match[1]! });
  for (const edge of readCarrierEdges(text)) {
    if (edge.form === "loulou" || edge.form === "pranala") refs.push({ kind: edge.form, to: `lar:///${edge.written}` });
  }
  return refs;
}

/** A family view over a plain `title -> fields` reader: the shape a wiki, a Map and a snapshot all lend. */
export function familyViewOf(
  titles: () => Iterable<string>, read: (title: string) => FamilyFields | undefined, extra: Partial<FamilyView> = {},
): FamilyView {
  return { titles, read, refs: familyRefsOf, ...extra };
}

/** The family view of a live wiki. */
export function wikiFamilyView(wiki: Pick<TW5Wiki, "allTitles" | "getTiddler">, extra: Partial<FamilyView> = {}): FamilyView {
  return familyViewOf(() => wiki.allTitles(), (title) => (wiki.getTiddler(title) as { fields?: FamilyFields } | undefined)?.fields, extra);
}

/** What a wiki lends a family re-title: its titles, its records, and the two writes a hand makes. */
export interface FamilyRenameWiki {
  allTitles(): string[];
  getTiddler(title: string): unknown;
  addTiddler(fields: Record<string, unknown>): void;
  deleteTiddler(title: string): void;
}

const fieldsIn = (wiki: Pick<FamilyRenameWiki, "getTiddler">, title: string): Record<string, unknown> | undefined =>
  (wiki.getTiddler(title) as { fields?: Record<string, unknown> } | undefined)?.fields;

/** One record under a new title: the address-bearing fields follow the title. */
function retitled(fields: Record<string, unknown>, to: string, extra: Record<string, unknown> = {}): Record<string, unknown> {
  const next: Record<string, unknown> = { ...fields, ...extra, title: to };
  if (typeof fields["uri-path"] === "string" && to.startsWith("lar:///")) next["uri-path"] = to.slice("lar:///".length);
  return next;
}

/** One member of a family that moves from `from` to `to`, under its new title `next`: the parent edge follows the root. */
export function retitledMember(fields: Record<string, unknown>, from: string, to: string, next: string): Record<string, unknown> {
  const parent = fields["$fragment-parent"];
  const follows = typeof parent === "string" && (parent === from || parent.startsWith(`${from}#`));
  return retitled(fields, next, follows ? { "$fragment-parent": to + parent.slice(from.length) } : {});
}

/**
 * THE SLOTS FOLLOW THEIR ROOT. Re-title every slot record standing beneath `from` (by its parent edges, at
 * every depth, whether or not `from` itself still stands) under `to`: the title, the parent edge and the
 * `uri-path` move together, and the body rides untouched. A `kahea` call names its slot by a rooted path, so
 * the root's text needs no rewrite. A title a record already holds is never landed over. Answers the new
 * titles. A stock rename of a root re-titles the one record and strands every slot beneath it; this carries them.
 */
export function retitleSlotsInWiki(wiki: FamilyRenameWiki, from: string, to: string): string[] {
  const moved: string[] = [];
  const prefix = `${from}#`;
  for (const old of edgeDescendantsOf(wikiFamilyView(wiki as never), from)) {
    const fields = fieldsIn(wiki, old);
    if (!fields || !old.startsWith(prefix)) continue;
    const next = to + old.slice(from.length);
    if (wiki.getTiddler(next) !== undefined) continue;
    wiki.addTiddler(retitledMember(fields, from, to, next));
    wiki.deleteTiddler(old);
    moved.push(next);
  }
  return moved;
}

/**
 * ONE CONSISTENT READ of a meme's neighbourhood in a sink: the record under the URI and every record whose
 * title composes onto the same root address (`<root>#…`), which the address grammar makes the only titles a
 * component can hold. The view names every title the sink holds, so a consequence can name a path child,
 * and reads the records of this neighbourhood alone.
 */
async function familySnapshot(
  uri: string, sink: Pick<MemeSink, "titles" | "read">,
): Promise<{ view: FamilyView; records: Map<string, TiddlerFields> }> {
  const titles = [...await sink.titles()];
  const address = rootAddressOf(uri);
  const prefix = `${address}#`;
  const records = new Map<string, TiddlerFields>();
  for (const title of titles) {
    if (title !== uri && title !== address && !title.startsWith(prefix)) continue;
    const fields = await sink.read(title);
    if (fields) records.set(title, fields);
  }
  return { view: familyViewOf(() => titles, (title) => records.get(title)), records };
}

/** The family the placement law acts on: the record under the URI and its components; the orphans a dead root left. */
function familyGroup(view: FamilyView, uri: string): string[] {
  return view.read(uri) !== undefined ? componentsBeneath(view, uri) : orphansUnder(view, uri);
}

const defaultHash = (text: string): string => carrierHash(text);

/** The meme's family in the sink and its present render — the text the records carry now. */
async function currentRender(
  uri: string, sink: Pick<MemeSink, "titles" | "read">,
): Promise<{ group: string[]; text: string; view: FamilyView }> {
  const { view, records } = await familySnapshot(uri, sink);
  return { group: familyGroup(view, uri), text: expandMemeRefs((t) => records.get(t), uri) ?? heldText(records.get(uri)), view };
}

/**
 * A HELD RECORD RENDERS AS ITS OWN BYTES. The recompose answers a carrier alone; a record under the URI
 * that no frame reads as a meme (bare data, the gate's verbatim hold) carries nothing to recompose, and
 * its text stands as its canonical render. The gate's bare leg compares the arriving bytes against this
 * render, a writer's base hashes it, and the read half answers it: one reading for all three, so the
 * bytes a person put read back as the bytes a person gets.
 */
function heldText(root: TiddlerFields | undefined): string {
  return typeof root?.text === "string" ? root.text : "";
}

/**
 * A POINTER'S BODY RESTS ELSEWHERE. True where the record under the URI names its bytes by content address
 * and holds none of them in this sink. `readMeme` stays total over such a record (the gate, the listing
 * and the backstop read through it); a door that hands a person the TEXT asks here first and refuses by
 * name, since an empty answer would state bytes nobody wrote.
 */
export async function holdsUnreadPointer(uri: string, sink: Pick<MemeSink, "read">): Promise<boolean> {
  const root = await sink.read(uri);
  // An authored pointer names its bytes in `_canonical_uri` alone (`ni:///sha-256;…`, `cid:…`); it reads unread too.
  return root !== undefined && typeof root.text !== "string"
    && (root["_is_skinny"] === "yes" || typeof root["textCid"] === "string"
      || (typeof root["_canonical_uri"] === "string" && isContentAddress(root["_canonical_uri"])));
}

/** The code a read of an unread pointer refuses under. */
export const POINTER_BODY_CODE = "pointer-body";

/** The code a put that carries no bytes refuses under. */
export const EMPTY_BODY_CODE = "empty-body";

/**
 * THE STAGE MEME LAW (road `L9`). The memory stage keys every meme by its path: a stage meme's title and
 * `uri-path` carry the class and slug (a memory's class and slug, an event, a commit), never a clock or a
 * counter, so a re-pour of an exported projection after a re-found lands the same tiddlers.
 *
 * A stage path reads as one or more lowercase, hyphen-joined path segments (a class, then as deep as the memory's own
 * place wants: `feedback/never-stash`, `claude/feedback/never-stash`), and the meme stands at `STAGE_MEME_PREFIX` + path.
 * The gate refuses by name a title under the stage prefix whose path reads otherwise (`stage-path-shape`). The stage
 * holds no depth cap: the four-segment cap belongs to a chat exchange's session-form `lar:` URI, never to a stage title.
 */
export const STAGE_MEME_PREFIX = STAGE_ROOT;
export const STAGE_PATH_SHAPE_CODE = "stage-path-shape";

const STAGE_PATH_SEGMENT = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Why a stage path reads no path, or null where it reads one. */
function stagePathFault(path: string): string | null {
  const segments = path.split("/");
  const bad = segments.find((seg) => !STAGE_PATH_SEGMENT.test(seg));
  return bad === undefined ? null : `"${path}" holds the segment "${bad}"; a segment reads lowercase letters and digits, hyphen-joined`;
}

/** The title a stage meme stands at: the stage prefix and its path. Throws `stage-path-shape` on a path that reads no path. */
export function stageMemeTitle(path: string): string {
  const fault = stagePathFault(path);
  if (fault !== null) throw new Error(`${STAGE_PATH_SHAPE_CODE}: ${fault}`);
  return `${STAGE_MEME_PREFIX}${path}`;
}

/** The stage meme law over a title: the refusal, or null where the title stands outside the stage or reads a stage path. */
function stageMemeRefusal(uri: string): MemeDiagnostic | null {
  if (!uri.startsWith(STAGE_MEME_PREFIX)) return null;
  const fault = stagePathFault(uri.slice(STAGE_MEME_PREFIX.length));
  if (fault === null) return null;
  return { from: 0, to: 0, severity: "error", source: MEMETIC_SOURCE, code: STAGE_PATH_SHAPE_CODE, message: `${STAGE_PATH_SHAPE_CODE}: ${uri}: ${fault}` };
}

/** The three-way gate's own verdict, read once — shared by `placeMeme` (which lands it) and
 *  `evaluateMeme` (which never does). Internal: callers get the two typed entry points below. */
async function evaluate(
  input: PlaceMemeInput, sink: Pick<MemeSink, "titles" | "read">,
): Promise<{ group: readonly string[]; view: FamilyView; decision: ReturnType<typeof decideIngest<TiddlerFields>>; currentRenderHash: string }> {
  const { uri, text } = input;
  const hash = input.hash ?? defaultHash;
  const baseHash = input.baseHash ?? null;

  const { group, view, text: currentText } = await currentRender(uri, sink);
  const currentRenderHash = hash(currentText);

  // A PUT THAT CARRIES NO BYTES REFUSES BY NAME. An empty text and an address nothing holds hash alike,
  // so the bare leg would answer "the records already say this" over a title that holds no record.
  if (text === "") {
    const wall: MemeDiagnostic = {
      from: 0, to: 0, severity: "error", source: MEMETIC_SOURCE, code: EMPTY_BODY_CODE,
      message: `${uri}: the put carries no bytes; nothing lands (a removal rides the delete verb)`,
    };
    return { group, view, decision: { kind: "refuse", warnings: [wall.message], diagnostics: [wall] }, currentRenderHash };
  }

  const decision = decideIngest({
    uri,
    diskText: text,
    diskHash: hash(text),
    syncedHash: baseHash,
    syncedRecordsHash: input.baseRecordsHash ?? null,
    currentRenderHash,
    hash,
    ...(input.unattended === true ? { unattended: true } : {}),
    recordsAbsent: !group.includes(uri),
  }, input.ops);
  if (decision.kind === "ingest") {
    const wall = stageMemeRefusal(uri);
    if (wall !== null) return { group, view, decision: { kind: "refuse", warnings: [wall.message], diagnostics: [wall] }, currentRenderHash };
  }
  return { group, view, decision, currentRenderHash };
}

function receiptOfNonIngest(
  uri: string, currentRenderHash: string, decision: Exclude<ReturnType<typeof decideIngest<TiddlerFields>>, { kind: "ingest" }>,
): PlaceMemeReceipt {
  if (decision.kind === "noop") {
    return { uri, decision: "noop", grade: "clean", reason: decision.reason, landed: [], tombstoned: [], canonicalHash: currentRenderHash, warnings: [], diagnostics: [] };
  }
  const grade = gradeOf(decision.diagnostics);
  if (decision.kind === "refuse") {
    return { uri, decision: "refuse", grade, landed: [], tombstoned: [], canonicalHash: currentRenderHash, warnings: decision.warnings, diagnostics: decision.diagnostics };
  }
  return { uri, decision: "conflict", grade, reason: decision.reason, landed: [], tombstoned: [], canonicalHash: currentRenderHash, warnings: [conflictWhy(uri, decision.reason)], diagnostics: decision.diagnostics };
}

/**
 * Place one meme into a sink through the three-way gate. Never throws on a bad meme — the receipt
 * carries the refusal; a sink verb that throws propagates.
 */
export function placeMeme(input: PlaceMemeInput & { readonly holdAnswer: true }, sink: MemeSink): Promise<PlaceMemeReceipt>;
export function placeMeme(input: PlaceMemeInput, sink: MemeSink): Promise<PlaceMemeReceipt | PlaceMemeOwed>;
export function placeMeme(input: PlaceMemeInput, sink: MemeSink): Promise<PlaceMemeReceipt | PlaceMemeOwed> {
  if (input.holdAnswer) return inFamilyTurn(input.uri, () => placeMemeNow(input, sink), input);
  return new Promise((resolve, reject) => {
    let answered = false;
    const run = inFamilyTurn(input.uri, () => placeMemeNow(input, sink), input, () => {
      if (answered) return;
      answered = true;
      void owedOf(input, sink, run).then(resolve, reject);
    });
    run.then((receipt) => { if (!answered) { answered = true; resolve(receipt); } }, (err: unknown) => { if (!answered) { answered = true; reject(err); } });
  });
}

async function owedOf(input: PlaceMemeInput, sink: MemeSink, settled: Promise<PlaceMemeReceipt>): Promise<PlaceMemeOwed> {
  const read = await readMeme(input.uri, sink, input.hash).catch(() => null);
  const owed: PlaceMemeOwed = {
    uri: input.uri, decision: "owed", root: rootAddressOf(input.uri), reason: FAMILY_TURN_HELD_NOTE,
    ...(read ? { canonicalHash: read.canonicalHash } : {}), landed: [], tombstoned: [], warnings: [FAMILY_TURN_HELD_NOTE], diagnostics: [],
  };
  settled.catch(() => undefined); // an owed write ending in a refusal reaches whoever reads `settled`, never the process
  return Object.defineProperty(owed, "settled", { value: settled, enumerable: false });
}

/**
 * ONE FAMILY WRITE AT A TIME, PER ROOT, PER DOOR-FAMILY IN ONE PROCESS. A family write reads the carrier, checks the writer's
 * base, vets, and lands its records one by one, with awaits between; two writes of one root left to interleave would each pass
 * the base check on the same bytes and the later would land over the earlier. So every place and every removal of a root that
 * runs through this module instance waits its turn behind the one before it: the base check and the landing it guards run as
 * one serialized step, and a write that read bytes the turn before it moved answers `conflict`. The turns live in this module
 * instance: the plugin bundle and the host's meme verbs each keep their own, and a writer that reaches the store directly meets
 * the shore drain's per-field merge, where two writes of one field resolve last-writer-wins. A turn that throws hands the root on
 * all the same: the next write reads the sink as it stands, and its own base check answers `conflict` where bytes moved. A write
 * waits on the turn before it by that turn's SETTLE, a causal signal, never by a clock: a clock an attacker holds may pace and
 * annotate (the notice below), never decide. The wait ends in one of two ways: the earlier turn settles and this write runs,
 * or the caller interrupts (`signal`) and the write refuses `family-turn-interrupted`, moving nothing. Either way the root
 * stays held behind the earlier turn, never skipping it.
 */
export const FAMILY_TURN_NOTICE_MS = 30_000;
const FAMILY_TURN_HELD_NOTE = "the family's turn is held; the write stays owed";
const FAMILY_TURN_INTERRUPTED = "family-turn-interrupted";
const familyTurns = new Map<string, Promise<void>>();
function inFamilyTurn<T>(uri: string, act: () => Promise<T>, wait: Pick<PlaceMemeInput, "heldNoticeMs" | "onHeld" | "signal"> = {}, onPace?: () => void): Promise<T> {
  const key = rootAddressOf(uri);
  const before = familyTurns.get(key) ?? Promise.resolve();
  const turn = (async () => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let onAbort: (() => void) | undefined;
    const interrupted = new Promise<false>((resolve) => {
      const { signal } = wait;
      if (!signal) return;
      onAbort = () => resolve(false);
      if (signal.aborted) onAbort(); else signal.addEventListener("abort", onAbort, { once: true });
    });
    // The pacing timer prints the owed note; it never settles the wait.
    // clockless: P — the owed note reaches the person after a pause; the turn's own readiness settles the wait.
    if (wait.onHeld || onPace) timer = setTimeout(() => { wait.onHeld?.(FAMILY_TURN_HELD_NOTE); onPace?.(); }, wait.heldNoticeMs ?? FAMILY_TURN_NOTICE_MS);
    let ready: boolean;
    try { ready = await Promise.race([before.then(() => true as const), interrupted]); }
    finally { clearTimeout(timer); if (onAbort) wait.signal?.removeEventListener("abort", onAbort); }
    if (!ready) {
      // A refusal by name, in the shape every door reads (`isVerbRefusal`: the name and a string reason).
      throw Object.assign(new Error(`${FAMILY_TURN_INTERRUPTED}: the caller interrupted the wait on another write of ${key}; nothing moved. The earlier turn still holds the root.`), { name: "VerbRefusal", reason: FAMILY_TURN_INTERRUPTED });
    }
    return act();
  })();
  const settled = Promise.all([before, turn.catch(() => undefined)]).then(() => undefined);
  familyTurns.set(key, settled);
  void settled.then(() => { if (familyTurns.get(key) === settled) familyTurns.delete(key); });
  return turn;
}

async function placeMemeNow(input: PlaceMemeInput, sink: MemeSink): Promise<PlaceMemeReceipt> {
  const { uri } = input;
  const hash = input.hash ?? defaultHash;
  const { view, decision, currentRenderHash } = await evaluate(input, sink);

  if (decision.kind !== "ingest") return receiptOfNonIngest(uri, currentRenderHash, decision);
  const grade = gradeOf(decision.diagnostics);

  const lands: string[] = [];
  for (const fields of decision.records) {
    const title = typeof fields.title === "string" ? fields.title : "";
    if (!title) throw new Error(`placeMeme: ${uri} produced a record without a title`);
    lands.push(title);
  }
  // THE CONSEQUENCE NAMES THE STALE SLOTS: the family members the new text leaves undeclared, by the one
  // family law. A title the address merely prefixes (`uri/path`, an edge-less `uri#…`) stays where it stands.
  const undeclared = tombstonesOf(consequence(view, { kind: "put", title: uri, lands }));
  let records: readonly TiddlerFields[] = decision.records;
  let stale: readonly string[] = undeclared;
  const kept: string[] = [];
  if (input.keepAbsent) {
    // ABSENCE NEVER DELETES. Among the members the new text leaves undeclared, a slot stays unless `cut` names it or a slot
    // above it; a carriage part stays with the slot it belongs to and leaves with a parent that lands anew. Each kept slot
    // whose parent lands gains its `kahea` call at the end of that parent's text, so the family reads it folded, by reference.
    const address = rootAddressOf(uri);
    const cut = new Set((input.cut ?? []).map((slot) => `${address}${slot}`));
    const held = new Map<string, TiddlerFields>();
    for (const title of undeclared) { const fields = await sink.read(title); if (fields) held.set(title, fields); }
    const isSlot = (title: string): boolean => { const slot = held.get(title)?.["$slot"]; return typeof slot === "string" && !slot.startsWith("$"); };
    const parentOf = (title: string): string | null => { const parent = held.get(title)?.["$fragment-parent"]; return typeof parent === "string" ? parent : null; };
    const missed = [...cut].filter((title) => !isSlot(title));
    if (missed.length > 0) {
      const wall: MemeDiagnostic = {
        from: 0, to: 0, severity: "error", source: MEMETIC_SOURCE, code: CUT_NOT_OMITTED_CODE,
        message: `${CUT_NOT_OMITTED_CODE}: a cut names a standing slot the new text omits, and ${missed.join(", ")} ${missed.length === 1 ? "names" : "name"} none (the text still declares it, or no such slot stands); drop the slot's block from the text, or drop the cut. Nothing moved.`,
      };
      return { uri, decision: "refuse", grade: "error", landed: [], tombstoned: [], canonicalHash: currentRenderHash, warnings: [wall.message], diagnostics: [...decision.diagnostics, wall] };
    }
    const stays = (title: string, seen = 0): boolean => {
      if (seen > 64 || !held.has(title)) return false;
      const parent = parentOf(title);
      const above = parent === null || !held.has(parent) || stays(parent, seen + 1);
      return isSlot(title) ? !cut.has(title) && above : parent !== null && held.has(parent) && stays(parent, seen + 1);
    };
    const calls = new Map<string, string[]>();
    for (const title of undeclared) {
      if (!stays(title)) continue;
      if (!isSlot(title)) continue;
      kept.push(title);
      const parent = parentOf(title) ?? uri;
      if (lands.includes(parent)) calls.set(parent, [...(calls.get(parent) ?? []), `<<~ kahea ahu slot=\`${String(held.get(title)!["$slot"])}\`>>`]);
    }
    stale = undeclared.filter((title) => !stays(title));
    if (calls.size > 0) {
      records = decision.records.map((fields) => {
        const add = calls.get(String(fields.title));
        if (!add) return fields;
        const standing = typeof fields.text === "string" ? fields.text.replace(/\s+$/, "") : "";
        return { ...fields, text: [standing, ...add].filter((part) => part !== "").join("\n\n") };
      });
    }
  }
  await input.vet?.(records);
  const landed = records.map((fields) => fields.title as string);
  const tombstoned = [...stale];
  if (sink.landFamily) await sink.landFamily(records, tombstoned, input.message);
  else {
    for (const fields of records) await sink.land(fields);
    for (const title of tombstoned) await sink.tombstone(title);
  }
  // THE QUOTEBLOCK FLOOR SURFACES (`ahu.mem#/quoteblock-floor`): a fence nobody sees reads as a drop
  // wearing a cure's face. The finding rides the receipt's warnings on every door, and the sink's rail
  // where it has one; a placement that decomposes clean clears the root's standing alert.
  const fenced = decision.diagnostics.filter((d) => d.code === QUOTEBLOCKED_CODE);
  const warnings = fenced.map((d) => d.message);
  await sink.surface?.(uri, fenced.length === 0 ? null : { child: uri, codes: [QUOTEBLOCKED_CODE], why: warnings.join("; ") });
  // A kept slot rides the render the records now carry, which the gate's candidate text never held: the base reads off the sink.
  const canonicalHash = kept.length > 0 ? ((await readMeme(uri, sink, hash))?.canonicalHash ?? hash(decision.canonicalText)) : hash(decision.canonicalText);
  return { uri, decision: "ingest", grade, landed, tombstoned, ...(input.keepAbsent ? { kept } : {}), canonicalHash, warnings, diagnostics: decision.diagnostics };
}

/** The code a write refuses under when a cut names something other than a standing slot the new text omits. */
export const CUT_NOT_OMITTED_CODE = "cut-not-omitted";

/** A text with the `kahea` calls of the named slots (rooted paths) gone, read under the fence mask: the text a cut leaves. */
export function dropKaheaCalls(text: string, slots: ReadonlySet<string>): string {
  if (slots.size === 0 || !text.includes("kahea")) return text;
  const gone = maskedExecAll(text, KAHEA_REF_RE).filter((match) => slots.has(match[1]!));
  let out = text;
  // Last call first, so each earlier index still reads true; the words either side of a call rejoin on one blank line.
  for (const match of gone.reverse()) {
    const head = out.slice(0, match.index).replace(/\n+$/, "");
    const tail = out.slice(match.index + match[0].length).replace(/^\n+/, "");
    out = head !== "" && tail !== "" ? `${head}\n\n${tail}` : head + tail;
  }
  return out;
}

/**
 * Read the three-way gate's verdict WITHOUT landing or tombstoning anything — `placeMeme`'s read
 * half, for a caller that must grade a meme (surface an alert, refuse a save) but never write on its
 * own account. An `ingest`-graded verdict still answers `decision: "ingest"` with its diagnostics and
 * the canonical hash the records WOULD carry; `landed`/`tombstoned` stand empty always, because this
 * call never reaches `sink.land`/`sink.tombstone` at all — the grading and the writing are two
 * different acts, and a caller that wants only the first must never be handed a sink verb that writes.
 */
export async function evaluateMeme(
  input: PlaceMemeInput, sink: Pick<MemeSink, "titles" | "read">,
): Promise<PlaceMemeReceipt> {
  const { uri } = input;
  const hash = input.hash ?? defaultHash;
  const { decision, currentRenderHash } = await evaluate(input, sink);
  if (decision.kind !== "ingest") return receiptOfNonIngest(uri, currentRenderHash, decision);
  const grade = gradeOf(decision.diagnostics);
  return { uri, decision: "ingest", grade, landed: [], tombstoned: [], canonicalHash: hash(decision.canonicalText), warnings: [], diagnostics: decision.diagnostics };
}

/**
 * THE PARAGRAPH JOIN, for words that land at the end of a slot's body: the standing text sheds its trailing whitespace, the
 * words their leading newlines and trailing whitespace, and exactly one blank line stands between them. An empty standing
 * text takes the words alone.
 */
export function joinedParagraph(standing: string, words: string): string {
  const held = standing.replace(/\s+$/, "");
  const addition = words.replace(/^\n+/, "").replace(/\s+$/, "");
  return held === "" ? addition : `${held}\n\n${addition}`;
}

/**
 * WHERE A SLOT'S APPEND LANDS. The body a slot carries spans its record's text and its `$preamble` / `$postamble` carriage
 * (the text before its meta, and the text after its last child). Words appended to the slot join the body's end: the
 * postamble's record where one stands with non-blank text, the slot's own record otherwise. Answers the title that takes the
 * words and the record it holds now, or null where the sink holds no record of the slot.
 */
export async function slotAppendTarget(slotTitle: string, sink: Pick<MemeSink, "read">): Promise<{ readonly title: string; readonly fields: TiddlerFields } | null> {
  const slot = await sink.read(slotTitle);
  if (!slot) return null;
  const post = carriageUri(slotTitle, "postamble");
  const tail = await sink.read(post);
  return tail && typeof tail.text === "string" && tail.text.trim() !== "" ? { title: post, fields: tail } : { title: slotTitle, fields: slot };
}

/** Where a title stands in a sink, by the one family law over the title's own neighbourhood (`familySnapshot`). */
export async function familyReadingIn(title: string, sink: Pick<MemeSink, "titles" | "read">): Promise<FamilyReading> {
  const { view } = await familySnapshot(title, sink);
  return familyOf(view, title);
}

/** One member record as a writer would leave it: the root, a slot or a carriage part, whole. */
export interface MemberCarrierInput {
  /** The family's root address. */
  readonly uri: string;
  /** The member's own title: the root, or `<root>#/slot`. */
  readonly title: string;
  /** The member's whole record after the write. */
  readonly fields: TiddlerFields;
  readonly hash?: (text: string) => string;
}

export type MemberCarrierReading =
  /** No carrier stands or would stand at the root (the root rests absent, or holds another type): nothing recomposes. */
  | { readonly kind: "no-carrier" }
  /** The family's carrier with the member's record in place; `canonicalHash` names the render it composed over (null: the root founds here). */
  | { readonly kind: "carrier"; readonly text: string; readonly canonicalHash: string | null };

/**
 * A MEMBER'S WRITE RECOMPOSES THE FAMILY. A family reads as tiddlers: the root, its slots, their carriage. A writer that moves
 * one member's record (its text, a field) hands that record here; it takes its place in a copy of the family and the one
 * recompose (`expandMemeRefs`) frames the whole carrier, minting the block check over the bytes it frames. The caller lands
 * that text through `placeMeme` under `canonicalHash`, so the member's write passes the three-way gate, re-splits the family
 * (a slot the new text stops calling leaves by the consequence) and reseals, in the family's own turn. A record of the
 * carrier type at a root address nothing holds yet founds its family the same way.
 */
export async function composeMemberCarrier(input: MemberCarrierInput, sink: Pick<MemeSink, "titles" | "read">): Promise<MemberCarrierReading> {
  const hash = input.hash ?? defaultHash;
  const { records } = await familySnapshot(input.uri, sink);
  const reader = (map: ReadonlyMap<string, TiddlerFields>) => (title: string): TiddlerFields | undefined => map.get(title);
  const root = records.get(input.uri);
  // A slot or a carriage part recomposes only beneath a root that stands; the root's own record may found the family.
  if (root === undefined && input.title !== input.uri) return { kind: "no-carrier" };
  const next = new Map(records);
  next.set(input.title, input.fields);
  const text = expandMemeRefs(reader(next), input.uri);
  if (text === null) return { kind: "no-carrier" };
  // The base reads as the gate reads the family's present render (`currentRender`): the recompose, or a held record's own bytes.
  const canonicalHash = root === undefined ? null : hash(expandMemeRefs(reader(records), input.uri) ?? heldText(root));
  return { kind: "carrier", text, canonicalHash };
}

/** True where a text carries a carrier's own head mark: it speaks as a whole carrier, never as one record's body. */
export function framesCarrier(text: string): boolean {
  return maskedExec(text, carrierMarkPattern("head", "g")) !== null;
}

/** The read half: the whole meme as text (children recomposed inline) and the canonical hash a
 *  writer hands back as its base. `null` when the sink holds no record under the URI. */
export async function readMeme(
  uri: string, sink: Pick<MemeSink, "titles" | "read">, hash: (text: string) => string = defaultHash,
): Promise<{ text: string; canonicalHash: string } | null> {
  const { group, text } = await currentRender(uri, sink);
  if (!group.includes(uri)) return null;
  return { text, canonicalHash: hash(text) };
}

/**
 * THE REMOVAL — the meme's whole FAMILY (the root and its component slots) leaves through the sink, as ONE
 * change where the sink carries one (`tombstoneFamily`). A `uri/path` title stands as its own meme: the
 * removal leaves it and the consequence names it. The same base law as a placement: a `baseHash` that fails
 * to match the standing render answers `conflict` and removes nothing. `absent` when no root stands under
 * the URI. The answer carries the `consequence` the removal read, so a caller sees what it left behind.
 */
export function removeMeme(
  input: RemoveMemeInput, sink: MemeSink,
): Promise<RemoveMemeReceipt> {
  return inFamilyTurn(input.uri, () => removeMemeNow(input, sink));
}

interface RemoveMemeInput { readonly uri: string; readonly baseHash?: string | null; readonly covers?: boolean; readonly message?: string; readonly hash?: (text: string) => string }
type RemoveMemeReceipt = { decision: "removed" | "absent" | "conflict"; tombstoned: readonly string[]; retracted?: readonly string[]; canonicalHash?: string; consequence?: Consequence };

/**
 * HOW EACH TITLE LEAVES ITS LAYER. A KĀPAE ONLY WHERE A LOWER LAYER WOULD SURFACE (operator ruling 2026-11-20): over nothing
 * beneath, a title retracts plainly. `covers`: the layer moved past the base the caller read, so each title leaves as a kāpae
 * and no newer word leaves with its key.
 */
export async function leavingOf(sink: MemeSink, titles: readonly string[], covers: boolean): Promise<{ tombstoned: string[]; retracted: string[] }> {
  const tombstoned: string[] = [], retracted: string[] = [];
  for (const title of titles) (covers || !sink.beneath || !sink.leaveFamily || (await sink.beneath(title)) ? tombstoned : retracted).push(title);
  return { tombstoned, retracted };
}

/** THE ONE CALL A REMOVAL LEAVES BY, a page's or a family's: one change where the holder carries one, its message riding it. */
export async function leaveBy(sink: MemeSink, leaving: { readonly tombstoned: readonly string[]; readonly retracted: readonly string[] }, change: LeaveChange = {}): Promise<void> {
  if (sink.leaveFamily) await sink.leaveFamily(leaving.tombstoned, leaving.retracted, change);
  else if (sink.tombstoneFamily) await sink.tombstoneFamily(leaving.tombstoned);
  else for (const title of leaving.tombstoned) await sink.tombstone(title, change.message, change.base);
}

async function removeMemeNow(input: RemoveMemeInput, sink: MemeSink): Promise<RemoveMemeReceipt> {
  const hash = input.hash ?? defaultHash;
  const { group, text, view } = await currentRender(input.uri, sink);
  if (!group.includes(input.uri)) return { decision: "absent", tombstoned: [] };
  const canonicalHash = hash(text);
  if (input.baseHash && input.baseHash !== canonicalHash) return { decision: "conflict", tombstoned: [], canonicalHash };
  const read = consequence(view, { kind: "delete", title: input.uri });
  const leaving = await leavingOf(sink, tombstonesOf(read), input.covers === true);
  await leaveBy(sink, leaving, input.message !== undefined ? { message: input.message } : {});
  return { decision: "removed", ...leaving, canonicalHash, consequence: read };
}

/**
 * THE ROOT LAW, one spelling. A root reads as a record of the carrier type with no `#` in its title and
 * no `$fragment-parent`; a slot child carries the parent, a carriage part carries a `$`-opening `$slot`,
 * and a plain tiddler carries neither the type nor the parent. The listing reads it, and so does the
 * native delete door — a second spelling of it would drift the day one of them moved.
 */
export function isMemeRoot(title: string, fields: TiddlerFields | undefined): boolean {
  return isFamilyRoot(title, fields);
}

/** One slot of a listed meme's tree: the slot name, the record's title, the slots it holds. */
export interface MemeSlotNode {
  readonly slot: string;
  readonly uri: string;
  readonly slots: readonly MemeSlotNode[];
}

/** One listed meme: its root URI, the hash a writer hands back as its base, the slot tree on request. */
export interface MemeListing {
  readonly uri: string;
  readonly canonicalHash: string;
  readonly slots?: readonly MemeSlotNode[];
}

/**
 * THE LISTING — every meme ROOT the sink holds, with the canonical hash a writer hands back as its base;
 * `tree` nests each root's `uri#/slot` children beneath it, at their own depth.
 *
 * A root reads as a record of the carrier type with no `$fragment-parent` and no `#` in its title. A
 * slot child carries `$fragment-parent`; a carriage part (`$preamble` · `$postamble`) carries a `$slot`
 * that opens with `$`; a plain tiddler carries neither the type nor the parent. None of those lists as a
 * root, and a slot nests under the parent its own record names — never under a neighbour whose title it
 * merely extends. Roots answer in title order.
 */
export async function listMemes(
  sink: Pick<MemeSink, "titles" | "read">, opts: { readonly tree?: boolean } = {}, hash: (text: string) => string = defaultHash,
): Promise<MemeListing[]> {
  return (await listMemePage(sink, opts, hash)).roots;
}

/** One page of a listing: the roots it carries, and the cursor the next page takes (null where none remains). */
export interface MemeListPage {
  readonly roots: MemeListing[];
  /** The last root this page names where more roots stand behind it; a caller hands it back as `after`. */
  readonly next: string | null;
}

/**
 * THE LISTING, ONE PAGE AT A TIME. Roots answer in title order, so a root's own URI serves as the cursor:
 * `after` names the last root a caller read, `limit` bounds the page, and `next` names the cursor of the
 * page behind it. With neither, the page holds every root (`listMemes`). A door whose answer rides a
 * bounded channel pages here, so a seat that holds more roots than one answer carries still names each.
 *
 * The sink's titles get read once for the whole page. A root's title carries no `#`, so the root law reads
 * the records under such titles alone; a page then reads the groups of the roots it names and no other.
 */
export async function listMemePage(
  sink: Pick<MemeSink, "titles" | "read">,
  opts: { readonly tree?: boolean; readonly after?: string | null; readonly limit?: number } = {},
  hash: (text: string) => string = defaultHash,
): Promise<MemeListPage> {
  const titles = [...await sink.titles()].sort();
  const once: Pick<MemeSink, "titles" | "read"> = { titles: () => titles, read: (title) => sink.read(title) };
  const after = opts.after ?? null;
  const limit = opts.limit !== undefined && opts.limit > 0 ? opts.limit : Infinity;
  const roots: MemeListing[] = [];
  let next: string | null = null;
  for (const uri of titles) {
    if (uri.includes("#") || (after !== null && uri <= after)) continue;
    if (!isMemeRoot(uri, await sink.read(uri))) continue;
    if (roots.length >= limit) { next = roots[roots.length - 1]!.uri; break; }
    const listed = await listOneMeme(uri, once, opts.tree === true, hash);
    if (listed) roots.push(listed);
  }
  return { roots, next };
}

/**
 * One root as a listing answers it: its URI, the hash of its present render, and on request its slot tree.
 * A slot nests under the parent its own record names, so the tree reads the root's group and nothing else.
 * Null where the sink holds no record under the URI.
 */
export async function listOneMeme(
  uri: string, sink: Pick<MemeSink, "titles" | "read">, tree: boolean, hash: (text: string) => string = defaultHash,
): Promise<MemeListing | null> {
  const meme = await readMeme(uri, sink, hash);
  if (!meme) return null;
  if (!tree) return { uri, canonicalHash: meme.canonicalHash };
  const fields = new Map<string, TiddlerFields>();
  const slotPrefix = `${rootAddressOf(uri)}#`;
  for (const title of await sink.titles()) {
    if (title !== uri && !title.startsWith(slotPrefix)) continue;
    const f = await sink.read(title);
    if (f && f["type"] === CARRIER_TYPE) fields.set(title, f);
  }
  const childrenOf = (parent: string): MemeSlotNode[] =>
    [...fields.entries()]
      .filter(([, f]) => f["$fragment-parent"] === parent && typeof f["$slot"] === "string" && !String(f["$slot"]).startsWith("$"))
      .map(([title, f]) => ({ slot: String(f["$slot"]), uri: title, slots: childrenOf(title) }));
  return { uri, canonicalHash: meme.canonicalHash, slots: childrenOf(uri) };
}

/** The non-enumerable key an island's wiki carries its floor hydrator under (`installLazyResolver`). */
export const FLOOR_HYDRATOR = "larariumHydrateFloor" as const;

/** The `$tw.wiki` skin — a live wiki, on the plain server or inside the island. Its rail is the wiki's
 *  own alerts area. */
export function wikiMemeSink(wiki: Pick<TW5Wiki, "allTitles" | "getTiddler" | "addTiddler" | "deleteTiddler">): MemeSink {
  // A FLOOR HEADER READS WHOLE: an island's lazy resolver seats its floor hydrator on the wiki (`FLOOR_HYDRATOR`), and a canon
  // record the wiki holds skinny (`$floor-cid`, no text) opens its envelope before placement reads it. Absent, the fields stand.
  const hydrate = (wiki as { [FLOOR_HYDRATOR]?: (fields: TiddlerFields) => Promise<TiddlerFields | null> })[FLOOR_HYDRATOR];
  return {
    titles: () => wiki.allTitles(),
    read: (title) => {
      const fields = (wiki.getTiddler(title) as { fields?: TiddlerFields } | undefined)?.fields;
      if (!fields || !hydrate || typeof fields["$floor-cid"] !== "string" || typeof fields["text"] === "string") return fields;
      return hydrate(fields).then((whole) => whole ?? fields);
    },
    land: (fields) => { wiki.addTiddler(fields as Record<string, unknown>); },
    tombstone: (title) => { wiki.deleteTiddler(title); },
    surface: (root, finding) => { surfaceMemeAlert(wiki, root, finding); },
  };
}
