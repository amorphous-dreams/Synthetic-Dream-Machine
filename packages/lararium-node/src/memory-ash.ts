/**
 * memory-ash — THE ASH BEFORE ANY BURN (lar:///ha.ka.ba/lares/docs/pono/working-memory-stage#/ash, backlog wave
 * `memory-stage-ash-restore`).
 *
 * THE PIN: a disposal first writes its manifest (each record's title, whole fields and content hash, the slug and the tests that
 * prove the restore) into the face's projection git as one commit under `lar:///memory.ash.pins/<slug>`, its body naming every
 * TITLE and TEST, and tags that revision `ash/<slug>`. The tag holds the revision as a retention root: ordinary cleanup keeps it
 * reachable, where a branch moves and a bare object hash proves nothing. The pin commits only its own paths (the manifest and the
 * candidates' own projection files); another writer's uncommitted changes stay out of the commit and never block it.
 *
 * ISLAND AND CAPABILITY: the pin runs where the projection git stands, on the host that holds the pool (a git run in the face's
 * pool root). The records it captures come off the engine's read; the restore writes back through the engine. No organ here
 * places itself by TW5's node/browser axis.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/working-memory-stage
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runGit, type GitRun } from "./watch-core.js";

/** The subject every ash pin commits under: it names the slug, never a face. */
export const ASH_SUBJECT_PREFIX = "lar:///memory.ash.pins/";
/** The pool-relative folder the manifests stand in, outside every watched plane (no ingest reads them back as records). */
export const ASH_DIR = "ash";
/** The tag namespace that roots each ash revision. */
export const ASH_TAG_PREFIX = "ash/";

type Fields = Readonly<Record<string, unknown>>;

export interface AshRecord {
  readonly title: string;
  readonly fields: Fields;
  /** sha256 over the record's canonical fields (`recordHash`). */
  readonly hash: string;
}

export interface AshManifest {
  readonly slug: string;
  readonly tests: readonly string[];
  readonly records: readonly AshRecord[];
  /** Read-only decision/source snapshots, never part of the disposal set. */
  readonly evidence?: readonly AshRecord[];
  /** Evidence titles a finished burn ashes with its records (the request, its yes records, the lanes' invitations): restore brings them back. */
  readonly paperwork?: readonly string[];
}

export type AshFault = { readonly ok: false; readonly code: string; readonly detail: string; readonly cure: string };
export type PinReading = { readonly ok: true; readonly sha: string; readonly path: string; readonly tag: string } | AshFault;

const SLUG = /^[a-z0-9][a-z0-9.-]{0,79}$/;

/** The fields the engine stamps on every write (and the layer that answered): a restore never carries them as identity. */
export const VOLATILE_FIELDS: ReadonlySet<string> = new Set(["modified", "revision", "bag", "$origin-bag"]);

/** The canonical byte form of a field set: keys sorted, values as they stand, the engine's own stamps left out. */
export function canonicalFields(fields: Fields): string {
  return JSON.stringify(Object.keys(fields).filter((key) => !VOLATILE_FIELDS.has(key)).sort().map((key) => [key, fields[key]]));
}

/** The content hash a record carries into its ash and back out of it. */
export const recordHash = (fields: Fields): string => `sha256-${createHash("sha256").update(canonicalFields(fields)).digest("hex")}`;

/**
 * The link fields a neighbour's delete once re-wrote: the stream delete door before delete-native spliced a removed entry's
 * successor past it (`prev` took the removed entry's own `prev`, or left), moving the successor's base after the mark. The
 * native door moves no other record, yet rows that splice moved still stand in live asks, so the burn reads a marked record
 * by its MARK (every field but these and the engine's stamps), never by the base it captured.
 */
export const LINK_FIELDS: ReadonlySet<string> = new Set(["prev"]);

/** The mark's identity: the record's canonical fields with the splice-moved links left out. */
export const markHash = (fields: Fields): string =>
  recordHash(Object.fromEntries(Object.entries(fields).filter(([key]) => !LINK_FIELDS.has(key))));

/** The manifest a disposal pins: a slug, the tests that prove its restore, and each record whole with its hash. */
export function ashManifest(slug: string, records: ReadonlyArray<{ title: string; fields: Fields }>, tests: readonly string[], evidence: ReadonlyArray<{ title: string; fields: Fields }> = [], paperwork: readonly string[] = []): AshManifest {
  if (!SLUG.test(slug)) throw new Error(`ash-slug-malformed: "${slug}" (a slug reads lowercase letters, digits, dots and hyphens, 80 at most)`);
  if (tests.length === 0) throw new Error("ash-untested: an ash names the tests that prove its restore (tests=<path>…)");
  if (records.length === 0) throw new Error("ash-empty: an ash names one record at least");
  const snapshot = (rs: ReadonlyArray<{ title: string; fields: Fields }>) => rs.map(({ title, fields }) => ({ title, fields: { ...fields }, hash: recordHash(fields) }));
  const unevidenced = paperwork.find(t => !evidence.some(e => e.title === t));
  if (unevidenced !== undefined) throw new Error(`paperwork-unevidenced: ${unevidenced} stands in no captured evidence`);
  return { slug, tests: [...tests], records: snapshot(records), ...(evidence.length ? { evidence: snapshot(evidence) } : {}), ...(paperwork.length ? { paperwork: [...paperwork] } : {}) };
}

/** The manifest's pool-relative path. */
export const ashPath = (slug: string): string => `${ASH_DIR}/${slug}.json`;

const fault = (code: string, detail: string, cure: string): AshFault => ({ ok: false, code, detail, cure });
const firstLine = (s: string): string => s.split("\n").find((l) => l.trim() !== "")?.trim() ?? "git answered nothing";

/** The dirty paths (from `git status --porcelain`) that belong to these titles: the projection file stands at `…/<title minus lar:///>` plus an extension, or a folder of its slots. */
export function ownDirtyPaths(porcelain: string, titles: readonly string[]): string[] {
  const keys = [...new Set(titles.map((t) => t.split("#", 1)[0]!.replace(/^lar:\/\/\//, "")))];
  const paths = porcelain.split("\n").filter((l) => l.trim() !== "").map((l) => l.slice(3).replace(/^"|"$/g, "").replace(/.* -> /, ""));
  return paths.filter((p) => keys.some((k) => { const i = p.indexOf(`/${k}`); if (i < 0) return false; const rest = p.slice(i + k.length + 1); return rest === "" || rest.startsWith("/") || /^\.[a-z]+$/.test(rest); }));
}

/** Commit the ghosts a burn left (and nothing else) so the projection carries the burn's own record of the act. */
export function pinGhosts(pool: string, titles: readonly string[], slug: string, git: GitRun = runGit): boolean {
  const status = git(["status", "--porcelain", "--untracked-files=all"], pool);
  if (status.code !== 0) return false;
  const own = ownDirtyPaths(status.stdout, titles);
  if (!own.length) return true;
  if (git(["add", "-A", "--", ...own], pool).code !== 0) return false;
  return git(["commit", "-q", "-m", `${ASH_SUBJECT_PREFIX}${slug} — the burn's own paths settled (candidates, ghosts)`, "--", ...own], pool).code === 0;
}

/**
 * THE PIN BEFORE THE ASH: refuse an unhistoried pool or a taken slug; else write the
 * manifest, commit it alone under the ash subject (the pool's own hooks run, never skipped) and tag the revision.
 */
export function pinAsh(pool: string, manifest: AshManifest, git: GitRun = runGit): PinReading {
  if (!existsSync(join(pool, ".git"))) return fault("no-pool-history", `${pool} holds no git history`, "lares surface init (it founds the pool's history)");
  const tag = `${ASH_TAG_PREFIX}${manifest.slug}`;
  if (git(["rev-parse", "-q", "--verify", `refs/tags/${tag}`], pool).code === 0) {
    return fault("ash-slug-taken", `the tag ${tag} already roots an ash`, `name a fresh slug, or restore from that one (restoreAsh slug=${manifest.slug})`);
  }
  const status = git(["status", "--porcelain", "--untracked-files=all"], pool);
  if (status.code !== 0) return fault("pool-unread", firstLine(status.stderr), `git -C ${pool} status`);
  // Another writer's dirt stays where it stands: the pin commits only its own paths (the ash file and the candidates' own
  // projection files), so a neighbour lane writing the pool never blocks a burn nor rides into its commit.
  const own = ownDirtyPaths(status.stdout, manifest.records.map((r) => r.title));
  const path = ashPath(manifest.slug);
  mkdirSync(join(pool, ASH_DIR), { recursive: true });
  writeFileSync(join(pool, path), `${JSON.stringify(manifest, null, 1)}\n`);
  const added = git(["add", "-A", "--", path, ...own], pool);
  if (added.code !== 0) return fault("ash-commit-refused", firstLine(added.stderr), `git -C ${pool} add ${path}`);
  const body = [
    ...manifest.records.map((r) => `TITLE ${r.title} ${r.hash}`),
    ...(manifest.evidence ?? []).map((r) => `EVIDENCE ${r.title} ${r.hash}`),
    ...(manifest.paperwork ?? []).map((t) => `PAPERWORK ${t}`),
    ...manifest.tests.map((t) => `TEST ${t}`),
  ].join("\n");
  const subject = `${ASH_SUBJECT_PREFIX}${manifest.slug} — the ash of ${manifest.records.length} record(s), pinned before any burn`;
  const done = git(["commit", "-q", "-m", subject, "-m", body, "--", path, ...own], pool);
  if (done.code !== 0) return fault("ash-commit-refused", firstLine(done.stderr || done.stdout), `git -C ${pool} commit (the pool's hooks named the refusal)`);
  const sha = git(["rev-parse", "HEAD"], pool).stdout.trim();
  const tagged = git(["tag", tag, sha], pool);
  if (tagged.code !== 0) return fault("ash-root-refused", firstLine(tagged.stderr), `git -C ${pool} tag ${tag} ${sha}`);
  return { ok: true, sha, path, tag };
}

// ── the read-back and the restore ─────────────────────────────────────────────────────────────────────────────────────────

export type AshRead = { readonly ok: true; readonly sha: string; readonly manifest: AshManifest } | AshFault;

/**
 * THE READ-BACK, independent of the outgoing copy: the tag resolves the revision (no tag: `ash-unreachable`), the manifest reads
 * from that revision's tree, each record's hash recomputes (a moved byte: `ash-corrupt`), and the commit body's TITLE lines and
 * the manifest name the same set (a title the body names and the manifest lacks: `ash-incomplete`).
 */
export function readAsh(pool: string, slug: string, git: GitRun = runGit): AshRead {
  if (!SLUG.test(slug)) return fault("ash-slug-malformed", "the ash slug cannot name a revision or path", "name a lowercase ash slug, 80 characters at most");
  const tag = `${ASH_TAG_PREFIX}${slug}`;
  const rev = git(["rev-parse", "-q", "--verify", `refs/tags/${tag}^{commit}`], pool);
  if (rev.code !== 0) return fault("ash-unreachable", `no tag ${tag} roots an ash in ${pool}`, `git -C ${pool} tag -l '${ASH_TAG_PREFIX}*' (the ashes this pool roots)`);
  const sha = rev.stdout.trim();
  const blob = git(["show", `${sha}:${ashPath(slug)}`], pool);
  if (blob.code !== 0) return fault("ash-incomplete", `${sha} holds no ${ashPath(slug)}: ${firstLine(blob.stderr)}`, `git -C ${pool} show --stat ${sha}`);
  let manifest: AshManifest;
  try { manifest = JSON.parse(blob.stdout) as AshManifest; }
  catch (err) { return fault("ash-corrupt", `${ashPath(slug)} at ${sha} parses as no manifest: ${err instanceof Error ? err.message : String(err)}`, `git -C ${pool} show ${sha}:${ashPath(slug)}`); }
  if (manifest?.slug !== slug || !Array.isArray(manifest.records) || !manifest.records.length || !Array.isArray(manifest.tests) || !manifest.tests.length || (manifest.evidence !== undefined && !Array.isArray(manifest.evidence)) || (manifest.paperwork !== undefined && (!Array.isArray(manifest.paperwork) || manifest.paperwork.some(t => !(manifest.evidence ?? []).some(e => e.title === t))))) return fault("ash-corrupt", `${ashPath(slug)} at ${sha} lacks a complete manifest`, `git -C ${pool} show ${sha}:${ashPath(slug)}`);
  const bent = [...manifest.records, ...(manifest.evidence ?? [])].filter((r) => !r || typeof r.title !== "string" || !r.fields || typeof r.fields !== "object" || recordHash(r.fields) !== r.hash || r.fields["title"] !== undefined && r.fields["title"] !== r.title);
  if (bent.length > 0) return fault("ash-corrupt", `${bent.length} record(s) read back off their hash: ${bent.map((r) => r?.title).slice(0, 3).join(", ")}`, `git -C ${pool} show ${sha}:${ashPath(slug)} (the ash cannot restore them; the live copy, if it stands, keeps them)`);
  const body = git(["log", "-1", "--format=%B", sha], pool).stdout;
  const named = body.split("\n").filter((l) => /^(TITLE|EVIDENCE|PAPERWORK|TEST) /.test(l)).sort();
  const held = [...manifest.records.map(r => `TITLE ${r.title} ${r.hash}`), ...(manifest.evidence ?? []).map(r => `EVIDENCE ${r.title} ${r.hash}`), ...(manifest.paperwork ?? []).map(t => `PAPERWORK ${t}`), ...manifest.tests.map(t => `TEST ${t}`)].sort();
  if (JSON.stringify(named) !== JSON.stringify(held) || new Set(manifest.records.map(r => r.title)).size !== manifest.records.length) {
    return fault("ash-incomplete", `the ash commit and its manifest disagree on titles, hashes, evidence or checks`, `git -C ${pool} log -1 ${sha}`);
  }
  return { ok: true, sha, manifest };
}

/** A wiki as the ash reads and writes it: the engine's read and its put door (a CLI hands the door; a drill hands a map). */
export interface AshWiki {
  fields(title: string): Fields | undefined;
  /** The `#`-slot titles standing under a base. */
  slotsOf?(base: string): readonly string[];
  put(title: string, fields: Fields): void | Promise<void>;
  /** Where a wiki can remove a record: a restore lowers the ghost of each title it brings back (kāpae #/ash-sense). */
  remove?(title: string, expected?: Fields): void | Promise<void>;
}

export type Capture = { readonly ok: true; readonly records: ReadonlyArray<{ title: string; fields: Fields }> } | AshFault;

/** THE CAPTURE: each named title whole, a base with every `#` slot standing under it; an absent record refuses the capture. */
export function captureFamily(live: Pick<AshWiki, "fields" | "slotsOf">, titles: readonly string[]): Capture {
  const out = new Map<string, Fields>();
  for (const title of titles) {
    const fields = live.fields(title);
    if (fields === undefined) return fault("record-absent", `no record stands at ${title}`, `lares get title=${title}`);
    out.set(title, fields);
    if (title.includes("#")) continue;
    for (const slot of [...(live.slotsOf?.(title) ?? [])].sort()) {
      const slotFields = live.fields(slot);
      if (slotFields !== undefined) out.set(slot, slotFields);
    }
  }
  return { ok: true, records: [...out].map(([title, fields]) => ({ title, fields })) };
}

export type Restore = { readonly ok: true; readonly restored: readonly string[]; readonly standing: readonly string[]; /** The paperwork records the restore brought back beside the rows. */ readonly paperwork: readonly string[] } | AshFault;

const baseOf = (title: string): string => title.split("#", 1)[0]!;

/**
 * THE RESTORE: the asked titles widen to their family (a base brings its slots from the ash; a slot brings its base where the
 * base stands burned), each live version reads first (a byte-equal one stands; a different one refuses `newer-live` before any
 * write, since a concurrent version takes reconciliation, never a silent overwrite), then each record writes through the put
 * door, base first, and reads back against its hash (`restore-unverified` names a write that came back moved).
 */
export async function restoreAsh(manifest: AshManifest, titles: readonly string[] | null, live: AshWiki): Promise<Restore> {
  const byTitle = new Map(manifest.records.map((r) => [r.title, r]));
  const want = new Set<string>();
  for (const title of titles ?? [...byTitle.keys()]) {
    if (!byTitle.has(title)) return fault("ash-lacks-title", `the ash ${manifest.slug} holds no ${title}`, `readAsh slug=${manifest.slug} (its manifest lists what it holds)`);
    want.add(title);
    if (!title.includes("#")) { for (const t of byTitle.keys()) if (baseOf(t) === title && t !== title) want.add(t); }
    else {
      const base = baseOf(title);
      if (live.fields(base) === undefined) {
        if (!byTitle.has(base)) return fault("family-incomplete", `${title} stands without its base ${base}, which neither the wiki nor the ash holds`, `restore ${base} from the ash that burned it first`);
        want.add(base);
      }
    }
  }
  // Bases write before slots, so a slot never lands under an absent root.
  const order = [...want].sort((a, b) => Number(a.includes("#")) - Number(b.includes("#")) || (a < b ? -1 : a > b ? 1 : 0));
  const standing: string[] = [];
  const conflicts: string[] = [];
  for (const title of order) {
    const now = live.fields(title);
    if (now === undefined) continue;
    if (recordHash(now) === byTitle.get(title)!.hash) standing.push(title);
    else conflicts.push(title);
  }
  if (conflicts.length > 0) {
    return fault("newer-live", `${conflicts.length} live record(s) differ from the ash and stay as they stand: ${conflicts.slice(0, 3).join(", ")}`,
      `lares get title=${conflicts[0]} (reconcile by hand against the ash; nothing landed)`);
  }
  // The paperwork rides back with the rows: each record absent from the wiki returns whole; a standing one (even a changed one) stays.
  const paper = (manifest.paperwork ?? []).map(t => (manifest.evidence ?? []).find(e => e.title === t)).filter((r): r is AshRecord => r !== undefined && live.fields(r.title) === undefined);
  const restored: string[] = [];
  const brought: string[] = [];
  for (const record of paper) {
    await live.put(record.title, record.fields);
    const back = live.fields(record.title);
    if (back === undefined || recordHash(back) !== record.hash) return fault("restore-unverified", `${record.title} (paperwork) read back off its ash hash after the put`, `lares get title=${record.title} (compare against the ash ${manifest.slug})`);
    brought.push(record.title);
  }
  for (const title of order) {
    if (standing.includes(title)) continue;
    const record = byTitle.get(title)!;
    await live.put(title, record.fields);
    const back = live.fields(title);
    if (back === undefined || recordHash(back) !== record.hash) {
      return fault("restore-unverified", `${title} read back off its ash hash after the put (${restored.length} restored before it)`, `lares get title=${title} (compare against the ash ${manifest.slug})`);
    }
    restored.push(title);
  }
  // Restore lowers the kāpae: each title back in the wiki takes its own ghost down in the same act.
  if (live.remove) {
    for (const title of [...order, ...(manifest.paperwork ?? [])]) {
      const ghost = live.fields(ghostTitle(title));
      if (ghost !== undefined && ghost["ghost-of"] === title) await live.remove(ghostTitle(title), ghost);
    }
  }
  return { ok: true, restored, standing, paperwork: brought };
}

export type Drill = { readonly ok: true; readonly sha: string; readonly verified: readonly string[] } | AshFault;

/**
 * THE RESTORE DRILL: read the ash back from its rooted revision and restore the whole candidate set into an isolated target (an
 * empty in-memory wiki), each record verified on its hash. A burn runs only after its drill reads ok: a pointer proves nothing.
 */
export async function restoreDrill(pool: string, slug: string, git: GitRun = runGit): Promise<Drill> {
  const read = readAsh(pool, slug, git);
  if (!read.ok) return read;
  const target = new Map<string, Fields>();
  const restored = await restoreAsh(read.manifest, null, { fields: (t) => target.get(t), put: (t, f) => { target.set(t, { ...f }); } });
  if (!restored.ok) return restored;
  // Evidence restores into a separate isolated target: it proves source bytes without treating them as burned records.
  const evidence = new Map<string, Fields>();
  for (const record of read.manifest.evidence ?? []) evidence.set(record.title, { ...record.fields });
  if ((read.manifest.evidence ?? []).some(r => recordHash(evidence.get(r.title)!) !== r.hash)) return fault("ash-corrupt", "evidence read-back moved", "retain the live sources and inspect the rooted ash");
  return { ok: true, sha: read.sha, verified: restored.restored };
}

// ── the ghosts ────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Where ghost entries stand: one record per burned title, keyed by the title's hash (any title, brackets and all, keys it). */
export const GHOST_PREFIX = "lar:///ha.ka.ba/kahua/memory/ghost/";

/** The ghost entry a burned title leaves. */
export const ghostTitle = (title: string): string => `${GHOST_PREFIX}${createHash("sha256").update(title).digest("hex").slice(0, 32)}`;

/** The command that restores one burned title from its ash (the host tool that holds the projection git's hand). */
export const restoreCommand = (slug: string, title: string, pool?: string): string =>
  `node tools/memory-ash.mjs restore slug=${slug} title=${title}${pool !== undefined ? ` pool=${pool}` : ""}`;

/**
 * THE GHOSTS a burn leaves (research A5, B17: ARC's ghost list): each burned title's entry names it, the day, the ash slug and
 * revision and the restore command, so a later reach answers "burned on…, restore?" and a restored miss can feed scent.
 */
export function ghostRecords(manifest: AshManifest, sha: string, day: string, pool?: string): Array<{ title: string; fields: Record<string, string> }> {
  return manifest.records.map((record) => ({
    title: ghostTitle(record.title),
    fields: {
      title: ghostTitle(record.title),
      "ghost-of": record.title,
      ash: sha,
      "ash-slug": manifest.slug,
      burned: day,
      ...(pool !== undefined ? { "ash-pool": pool } : {}),
      "memory-kind": "log",
      text: `''Ghost.'' \`${record.title}\` burned on ${day} into the ash \`${manifest.slug}\` (projection-git ${sha}, root \`${ASH_TAG_PREFIX}${manifest.slug}\`).\n\nRestore: \`${restoreCommand(manifest.slug, record.title, pool)}\`\n`,
    },
  }));
}

/** The answer a reach for a burned title takes, read off its ghost entry; null where no ghost of that title stands. */
export function ghostAnswer(title: string, ghost: Fields | undefined): string | null {
  if (ghost === undefined || ghost["ghost-of"] !== title) return null;
  const slug = String(ghost["ash-slug"] ?? "");
  const sha = String(ghost["ash"] ?? "");
  const pool = typeof ghost["ash-pool"] === "string" ? ghost["ash-pool"] : undefined;
  return `${title} burned on ${String(ghost["burned"] ?? "?")} into ash ${slug} (${sha.slice(0, 12)}); restore? ${restoreCommand(slug, title, pool)}`;
}

// ── reachability and the burn ─────────────────────────────────────────────────────────────────────────────────────────────

export type Gate = { readonly ok: true } | AshFault;

/** The wiki a burn reads and writes: the engine's read, its filter, its put door and its splicing delete door. */
export interface BurnWiki extends AshWiki {
  filter(expr: string): readonly string[] | Promise<readonly string[]>;
  remove(title: string, expected?: Fields): void | Promise<void>;
  /** The record as it stands now, past any snapshot `fields` answers from; absent, `fields` serves. */
  reread?(title: string): Fields | undefined | Promise<Fields | undefined>;
}

export type Burn = { readonly ok: true; readonly sha: string; readonly burned: readonly string[]; readonly ghosts: readonly string[] } | AshFault;

/**
 * THE BURN, in the design's order (#/decisions, Execute and verify): capture the family; gate every title on the retain verdict;
 * pin the ash (only its own paths commit; a neighbour's dirt stays); drill the restore from the rooted revision into an isolated target; only
 * then remove each record through the delete door, slots before their base, and leave a ghost per title. A refusal at any step
 * before the removals removes nothing. The decision ladder (wave memory-stage-aftermath) stands above this call: a REVIEW verdict
 * grants eligibility, never approval.
 */
export async function burnWithAsh(opts: {
  readonly pool: string; readonly slug: string; readonly titles: readonly string[]; readonly tests: readonly string[];
  readonly day: string; readonly wiki: BurnWiki; readonly git?: GitRun;
  /** Resume only this rooted manifest; receipts reconcile interruptions without recapturing concurrent state. */
  readonly resume?: boolean;
  /** The wiki decision ladder rechecks the exact record immediately before each deletion. REVIEW alone never supplies it. */
  readonly authorize?: (record: AshRecord) => Gate | Promise<Gate>;
  readonly evidence?: ReadonlyArray<{ title: string; fields: Fields }>;
  /** The request's paperwork (first the request itself): evidence titles the burn ashes after its candidates, leaving one receipt on the first. */
  readonly paperwork?: readonly string[];
  /** Titles of the ash a resume leaves standing (with their slots): the retain law reaches them now, so no delete touches them. */
  readonly hold?: readonly string[];
}): Promise<Burn> {
  const git = opts.git ?? runGit;
  const odd = opts.titles.find((t) => /[[\]]/.test(t));
  if (odd !== undefined) return fault("title-unfilterable", `${odd} carries a bracket the filter grammar cannot quote`, "rename the record first (lares rename), then burn it by its new title");
  let manifest: AshManifest;
  let pinned: PinReading;
  const rooted = opts.resume && git(["rev-parse", "-q", "--verify", `refs/tags/${ASH_TAG_PREFIX}${opts.slug}`], opts.pool).code === 0;
  if (rooted) {
    const read = readAsh(opts.pool, opts.slug, git);
    if (!read.ok) return read;
    manifest = read.manifest;
    const roots = (ts: readonly string[]) => [...new Set(ts.map(t => t.split("#", 1)[0]!))].sort();
    if (JSON.stringify(roots(opts.titles)) !== JSON.stringify(roots(manifest.records.map(r => r.title))) || JSON.stringify(opts.tests) !== JSON.stringify(manifest.tests)) {
      return fault("burn-resume-scope", "the requested scope or test/context binding differs from the rooted manifest", "resume with the original title set and tests; never reuse a slug for another burn");
    }
    pinned = { ok: true, sha: read.sha, tag: `${ASH_TAG_PREFIX}${opts.slug}`, path: ashPath(opts.slug) };
  } else {
    const captured = captureFamily(opts.wiki, opts.titles);
    if (!captured.ok) return captured;
    try { manifest = ashManifest(opts.slug, captured.records, opts.tests, opts.evidence, opts.paperwork); }
    catch (err) { const [code, ...rest] = (err instanceof Error ? err.message : String(err)).split(": "); return fault(code!, rest.join(": "), "name a slug and the tests that prove the restore"); }
    // The pin follows every preflight check below.
    pinned = { ok: true, sha: "", tag: "", path: "" };
  }
  const family = manifest.records.map(r => r.title);
  const odder = family.find(t => /[[\]]/.test(t));
  if (odder !== undefined) return fault("title-unfilterable", `${odder} carries a bracket the filter grammar cannot quote`, "rename the slot first, then burn the family");
  const completed: string[] = [];
  const remaining: AshRecord[] = [];
  const holds = new Set(opts.hold ?? []);
  for (const record of manifest.records) {
    if (holds.has(record.title) || holds.has(record.title.split("#", 1)[0]!)) continue;
    const live = opts.wiki.fields(record.title);
    if (!live) {
      const receipt = opts.wiki.fields(ghostTitle(record.title));
      if (!rooted || receipt?.["ash"] !== pinned.sha || receipt?.["ash-record-hash"] !== record.hash) return fault("burn-unreceipted", `${record.title} disappeared without this burn's receipt`, "inspect the rooted ash and the live record before resuming");
      completed.push(record.title);
    } else if (markHash(live) !== markHash(record.fields)) {
      return fault("burn-moved", `${record.title} moved since capture; no concurrent version gets removed`, "keep the live version and prepare a fresh preview");
    } else remaining.push(record);
    if (!record.title.includes("#") && (opts.wiki.slotsOf?.(record.title) ?? []).some(t => !family.includes(t))) return fault("burn-family-moved", `${record.title} gained a slot outside the ash`, "keep the family and prepare a fresh preview");
  }
  const gateNow = async (records: readonly AshRecord[]): Promise<Gate> => {
    if (!records.length) return { ok: true };
    const rows = await opts.wiki.filter(`${records.map(r => `[[${r.title}]]`).join(" ")} +[lares.burn-gate[]]`);
    let gate: Gate;
    try {
      const value: unknown = rows.length === 1 ? JSON.parse(rows[0]!) : null;
      if (!value || typeof value !== "object" || !("ok" in value)) throw new Error("invalid gate reply");
      const reply = value as Record<string, unknown>;
      if (reply.ok === true) gate = { ok: true };
      else if (reply.ok === false && typeof reply.code === "string" && typeof reply.detail === "string" && typeof reply.cure === "string") gate = { ok: false, code: reply.code, detail: reply.detail, cure: reply.cure };
      else throw new Error("invalid gate reply");
    } catch {
      return fault("burn-gate-unread", "the wiki returned no valid burn gate verdict", "inspect the wiki memory-stage module before burning");
    }
    if (!gate.ok) return gate;
    for (const record of records) {
      const yes = await opts.authorize?.(record);
      if (yes && !yes.ok) return yes;
    }
    return { ok: true };
  };
  const gate = await gateNow(remaining);
  if (!gate.ok) return gate;
  if (!rooted) pinned = pinAsh(opts.pool, manifest, git);
  if (!pinned.ok) return pinned;
  const drilled = await restoreDrill(opts.pool, opts.slug, git);
  if (!drilled.ok) return drilled;
  if (drilled.verified.length !== family.length) return fault("drill-short", `the drill verified ${drilled.verified.length} of ${family.length} record(s)`, `node tools/memory-ash.mjs drill slug=${opts.slug} pool=${opts.pool}`);
  const ghosts = ghostRecords(manifest, pinned.sha, opts.day, opts.pool);
  const ghostFor = (record: AshRecord, state: string) => {
    const ghost = ghosts.find(g => g.fields["ghost-of"] === record.title)!;
    return { title: ghost.title, fields: { ...ghost.fields, "ash-record-hash": record.hash, "burn-state": state } };
  };
  const burned: string[] = [];
  // A ghost standing over a live record reads stale (a restore left it): the burn replaces it with its own.
  for (const record of remaining) {
    const old = opts.wiki.fields(ghostTitle(record.title));
    const ownPending = old?.["ash"] === pinned.sha && old?.["burn-state"] === "pending"; // this burn's own interrupted receipt stands
    if (old !== undefined && old["ghost-of"] === record.title && !ownPending) await opts.wiki.remove(ghostTitle(record.title), old);
  }
  // Complete a receipt interrupted after delete. Never touch a completed title's live state on retry.
  for (const title of completed) {
    const ghost = ghostFor(manifest.records.find(r => r.title === title)!, "complete");
    await opts.wiki.put(ghost.title, ghost.fields);
  }
  const order = [...remaining].sort((a, b) => Number(b.title.includes("#")) - Number(a.title.includes("#")));
  for (const record of order) {
    try {
      if (opts.resume) {
        const pending = ghostFor(record, "pending");
        await opts.wiki.put(pending.title, pending.fields);
      }
      const fresh = await gateNow([record]);
      if (!fresh.ok) return fresh;
      // THE MARK, read fresh: an earlier removal in this burn may have spliced this record's link, so the delete carries the
      // base it reads now, and only a move outside the links refuses.
      const live = opts.wiki.reread ? await opts.wiki.reread(record.title) : opts.wiki.fields(record.title);
      if (!live || markHash(live) !== markHash(record.fields)) return fault("burn-moved", `${record.title} moved after the restore drill`, "keep the live version and prepare a fresh preview");
      await opts.wiki.remove(record.title, live);
      if (opts.wiki.fields(record.title) !== undefined) return fault("burn-not-removed", `${record.title} still stands after delete`, "inspect the delete door's consequence; retain until its absence verifies");
      burned.push(record.title);
      const ghost = ghostFor(record, "complete");
      await opts.wiki.put(ghost.title, ghost.fields);
    } catch (err) {
      return fault("burn-partial", `${completed.length + burned.length} of ${family.length} removed before ${record.title} refused: ${err instanceof Error ? err.message : String(err)}`,
        `resume the same slug, scope and context, or ${restoreCommand(opts.slug, record.title.split("#", 1)[0]!, opts.pool)}`);
    }
  }
  // THE PAPERWORK: only once every candidate stands burned. A record that moved since capture stays; the first (the request) takes the one receipt.
  const taken: string[] = [];
  for (const title of manifest.paperwork ?? []) {
    const held = (manifest.evidence ?? []).find(e => e.title === title);
    const now = opts.wiki.fields(title);
    if (!held || !now || recordHash(now) !== held.hash) continue;
    try { await opts.wiki.remove(title, held.fields); } catch (err) {
      return fault("burn-partial", `the candidates burned; paperwork ${title} refused: ${err instanceof Error ? err.message : String(err)}`, `resume the same slug, scope and context`);
    }
    taken.push(title);
  }
  const receipt = (manifest.paperwork ?? [])[0];
  if (receipt !== undefined && taken.includes(receipt)) {
    const held = (manifest.evidence ?? []).find(e => e.title === receipt)!;
    const fields = { title: ghostTitle(receipt), "ghost-of": receipt, ash: pinned.sha, "ash-slug": manifest.slug, "ash-record-hash": held.hash, "ash-paperwork": String(manifest.paperwork!.length), burned: opts.day, "burn-state": "complete", "ash-pool": opts.pool, "memory-kind": "log",
      text: `''Ghost.'' The paperwork \`${receipt}\` (with ${manifest.paperwork!.length - 1} more record(s)) burned on ${opts.day} into the ash \`${manifest.slug}\` (projection-git ${pinned.sha}).\n\nRestore: \`${restoreCommand(manifest.slug, receipt, opts.pool)}\`\n` };
    const old = opts.wiki.fields(fields.title);
    if (old !== undefined) await opts.wiki.remove(fields.title, old);
    await opts.wiki.put(fields.title, fields);
  }
  if (!pinGhosts(opts.pool, [...family, ...ghosts.map(g => g.title), ...(manifest.paperwork ?? [])], opts.slug, git)) return fault("burn-ghosts-unsettled", "the ghosts stand in the wiki but their paths did not commit", `git -C ${opts.pool} status`);
  return { ok: true, sha: pinned.sha, burned, ghosts: ghosts.map(g => g.title) };
}
