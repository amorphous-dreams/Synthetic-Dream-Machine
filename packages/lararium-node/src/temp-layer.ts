/**
 * temp-layer — the USER temp layer's life on disk: read-back at mount, housekeeping at start, and one content-free audit
 * line per act. A settled carrier leaves by fate alone (its record left the layer, or the operator withdrew consent), never
 * by age: no clock decides what goes.
 *
 * A wiki's temp layer (`wikis/{slug}/temp`) lives in the island's memory and comes up empty at every restart. Where the
 * wiki's recipe designates the layer AND the operator's consent tiddler names the wiki's slug (`projection.temp.<slug>` in
 * `<root>/config/config.json`), its mirror projects it like any other layer under the wearing face's root,
 * `<root>/faces/<pet name>/temp/<slug>/`, one file per carrier as the one render shore sites it. The projector bars the layer's internal volatile
 * state by namespace (`isTempLayerInternalTitle`); this module carries the rest:
 *
 *   READ-BACK  at mount, ahead of the projector's first pass, every `.tid` under the mirror re-enters the layer's store,
 *              so the projector's start scan finds each record standing and never reads a carrier as dropped. A file
 *              with an internal-volatile title never re-enters, and an
 *              atomic write's stray temp never parses.
 *   HOUSEKEEP  once, at start, after the projector's first pass settles: an orphan temp goes, one whose writer
 *              left (`disk-projector/temp-name`: no process at its pid, or another life there; no clock and no age
 *              decides), and so does a settled carrier whose record left the layer (a tombstone stands) or whose consent
 *              the operator withdrew. A file a hand edited (its hash differs from the projector's last write), a pending
 *              or conflicted carrier, and a sole copy (the layer holds no word of the record at all) stay untouched.
 *   AUDIT      each act appends one line to `<root>/run/temp-layer/audit/<date>.ndjson`: time, action, bag slug, the hash of
 *              the record's title (or of an orphan's path), outcome. No body, no title, no field value.
 *
 * Meme: lar:///ha.ka.ba/lararium/api/disk-projection
 */

import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, unlinkSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join, relative } from "node:path";
import { carrierHash } from "@lararium/mesh/crypto";
import { isAtomicTemp, isTempLayerInternalTitle } from "./bag-paths.js";
import { tempWriterGone } from "./disk-projector/temp-name.js";

/** The clock the audit stamps read: injected, so no suite reads the wall clock. No removal reads it. */
export interface TempHousekeepingClock {
  now(): number;
}

/** The node clock, the temp layer's ONE wall read: each audit line stamps it (a suite injects its own). */
export const systemHousekeepingClock: TempHousekeepingClock = { now: () => Date.now() };

/** What the config says for one temp layer at the moment a run reads it. */
export interface TempHousekeepingPolicy {
  /** `projection.temp.<slug>` stands true. */
  readonly consent: boolean;
}

/** What the layer's store holds of a title: a live record, a tombstone (the record left), or no word at all. */
export type TempRecordState = "live" | "gone" | "absent";

/** One audit line, content-free. */
export interface TempAuditLine {
  readonly ts: string;
  readonly action: "orphan-removed" | "obsolete-removed";
  readonly bag: string;
  readonly id: string;
  readonly outcome: string;
}

/** Where the temp layer's audit rests under the house root: the run class, never a pool (`faces/`, `realms/`). */
export const TEMP_KEEP_DIR = join("run", "temp-layer");

/** `<root>/run/temp-layer/audit/<date>.ndjson`. */
export function tempAuditPath(projectionsRoot: string, date: string): string {
  return join(projectionsRoot, TEMP_KEEP_DIR, "audit", `${date}.ndjson`);
}

/** A clock reading's ISO forms: every time this layer writes comes off the one clock seam, never off a wall read. */
const isoTime = (ms: number): string => new Date(ms).toISOString();
const isoDate = (ms: number): string => isoTime(ms).slice(0, 10);
const idOf = (text: string): string => `sha256:${createHash("sha256").update(text, "utf8").digest("hex")}`;

/**
 * Parse one `.tid` carrier — the header block `name: value` up to the first blank line, then the text — into fields.
 * Null for bytes that name no title.
 */
export type TidFields = Record<string, string> & { readonly title: string };

export function parseTidCarrier(text: string): TidFields | null {
  const fields: Record<string, string> = {};
  const lines = text.split(/\r?\n/);
  let i = 0;
  for (; i < lines.length; i++) {
    const line = lines[i]!;
    if (line === "") { i++; break; }
    const colon = line.indexOf(":");
    if (colon <= 0) return null;
    fields[line.slice(0, colon).trim()] = line.slice(colon + 1).trim();
  }
  if (i < lines.length) fields["text"] = lines.slice(i).join("\n");
  return typeof fields["title"] === "string" && fields["title"] !== "" ? fields as TidFields : null;
}

/** Every file under `dir`, recursively, as absolute paths; an absent dir reads empty. */
function walkFiles(dir: string): string[] {
  const out: string[] = [];
  let names: string[];
  try { names = readdirSync(dir); } catch { return out; }
  for (const name of names) {
    const path = join(dir, name);
    let st;
    try { st = statSync(path); } catch { continue; }
    if (st.isDirectory()) out.push(...walkFiles(path));
    else if (st.isFile()) out.push(path);
  }
  return out;
}

/**
 * READ-BACK: every `.tid` carrier under a temp mirror re-enters the layer through `put`, synchronously before this
 * returns its count. An internal-volatile title never re-enters, an
 * orphan temp and a `.meta` sidecar never parse, and a title the layer already holds stays as the layer holds it.
 */
export function readBackTempCarriers(opts: {
  readonly mirrorRoot: string;
  readonly holds: (title: string) => boolean;
  readonly put: (fields: TidFields) => void;
}): { readonly read: number; readonly refused: number } {
  let read = 0;
  let refused = 0;
  for (const file of walkFiles(opts.mirrorRoot)) {
    if (!file.endsWith(".tid") || isAtomicTemp(file)) continue;
    let fields: TidFields | null = null;
    try { fields = parseTidCarrier(readFileSync(file, "utf8")); } catch { /* unreadable: no record */ }
    if (fields === null || isTempLayerInternalTitle(fields["title"]!)) { refused++; continue; }
    if (opts.holds(fields["title"]!)) continue;
    opts.put(fields);
    read++;
  }
  return { read, refused };
}

/**
 * HOUSEKEEPING for one temp mirror. `run` reads the policy afresh, so a consent the operator withdrew reaches the next
 * run without a restart; a policy the config cannot answer (a malformed file) skips the run whole, since a misread
 * consent would read every settled carrier as obsolete.
 */
export class TempLayerHousekeeper {
  private started = false;
  private running: Promise<void> = Promise.resolve();

  constructor(private readonly opts: {
    /** The mirror's bag (`wikis/<slug>/temp`), its slug (the consent key) and its root on disk. */
    readonly bagId: string;
    readonly slug: string;
    readonly mirrorRoot: string;
    /** The house root: the mirror's path reads relative to it, and the audit rests under its `run/temp-layer/`. */
    readonly projectionsRoot: string;
    readonly policy: () => TempHousekeepingPolicy;
    /** What the layer's store holds of a title. */
    readonly record: (title: string) => Promise<TempRecordState>;
    /** The whole-carrier hash the projector last wrote at `path` (its Synced-tree base), or null where it wrote none. */
    readonly lastWritten: (title: string, path: string) => string | null;
    /** Drop the projector's base at `path`: the file left by housekeeping's hand, not a person's. */
    readonly forget: (title: string, path: string) => void;
    /** True while the projector holds the carrier open: a pending removal, a write in flight. */
    readonly holdsOpen: (title: string) => boolean;
    readonly clock?: TempHousekeepingClock;
    readonly onError?: (err: unknown) => void;
  }) {}

  private get clock(): TempHousekeepingClock { return this.opts.clock ?? systemHousekeepingClock; }

  /** Run once, at start; no schedule wakes it again. */
  start(): void {
    if (this.started) return;
    this.started = true;
    this.running = this.running.then(() => this.run()).catch((err) => this.opts.onError?.(err));
  }

  /** Wait for the run in flight. */
  async stop(): Promise<void> {
    await this.running;
  }

  /** One pass: orphan temps, then settled obsolete carriers. */
  async run(): Promise<void> {
    let policy: TempHousekeepingPolicy;
    try { policy = this.opts.policy(); } catch (err) { this.opts.onError?.(err); return; }
    const now = this.clock.now();
    const files = walkFiles(this.opts.mirrorRoot);
    for (const file of files) {
      if (isAtomicTemp(file)) { this.orphan(file, now); continue; }
      if (file.endsWith(".meta")) continue;   // a sidecar goes with its content file
      await this.carrier(file, policy, now);
    }
  }

  /** A temp goes only where its writer left; a live writer's temp, and one whose writer no rule reads, stay. */
  private orphan(file: string, now: number): void {
    if (!tempWriterGone(file)) return;
    const id = idOf(relative(this.opts.projectionsRoot, file));
    this.act("orphan-removed", id, () => unlinkSync(file), now);
  }

  private async carrier(file: string, policy: TempHousekeepingPolicy, now: number): Promise<void> {
    let body: string;
    let fields: TidFields | null;
    try { body = readFileSync(file, "utf8"); fields = parseTidCarrier(body); } catch { return; }
    if (fields === null) return;
    const title = fields["title"]!;
    if (this.opts.holdsOpen(title)) return;                                    // pending or conflicted
    const metaPath = `${file}.meta`;
    let meta: string | undefined;
    try { if (existsSync(metaPath)) meta = readFileSync(metaPath, "utf8"); } catch { return; }
    const last = this.opts.lastWritten(title, file);
    if (last === null || carrierHash(body, meta) !== last) return;            // a hand edited it, or the projector never wrote it
    const state = await this.opts.record(title);
    if (state === "absent") return;                                            // the sole copy
    const id = idOf(title);
    if (state === "gone" || !policy.consent) {
      this.act("obsolete-removed", id, () => {
        unlinkSync(file);
        if (meta !== undefined) rmSync(metaPath, { force: true });
        this.opts.forget(title, file);
      }, now);
    }
  }

  /** Run one act and append its audit line, whatever its outcome. */
  private act(action: TempAuditLine["action"], id: string, fn: () => void, now: number): void {
    let outcome = "ok";
    try { fn(); } catch (err) { outcome = `error:${(err as NodeJS.ErrnoException).code ?? "unknown"}`; }
    const line: TempAuditLine = { ts: isoTime(now), action, bag: this.opts.slug, id, outcome };
    const path = tempAuditPath(this.opts.projectionsRoot, isoDate(now));
    try {
      mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
      appendFileSync(path, `${JSON.stringify(line)}\n`, { mode: 0o600 });
    } catch (err) { this.opts.onError?.(err); }
  }
}
