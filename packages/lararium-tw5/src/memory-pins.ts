/**
 * memory-pins — THE ROOT INVENTORY AND WHAT IT KEEPS (lar:///ha.ka.ba/lares/docs/pono/working-memory-stage#/pins, wave
 * `memory-stage-profile-roots`; the alpha set-aside's kairos gate item 2 reads it).
 *
 * THE INVENTORY: each ROOT line's filter names live roots; each OUTSIDE line reads one field of each record its filter answers
 * (the seed, the spirit briefs) for the `lar:` pointers it carries; each SCAN record carries the pointers a host scan found
 * outside the wiki (the `~/.claude` memory files, the checkout's seed and agent seats). From there the closure follows every
 * `lar:` pointer a pinned record's fields carry, under the profile's REACH prefixes, and pins each family's slots with its root.
 * So every record something live reaches for stays pinned, and the alpha-era pack reads this set as what never moves.
 *
 * THE READ IS WIDE ON PURPOSE: it reads every string field but `title` and `prev`, code spans included, since a pointer quoted
 * in code still names a record someone reaches for. `prev` stays out: stream topology belongs to the splicing delete door,
 * never to a pin. Over-pinning keeps a record live; under-pinning hides one.
 *
 * THE GAPS name what the inventory could not close, each with its cure: a root filter that refuses or answers nothing, a root
 * or pointer naming no record, an absent scan record. A gap never shrinks the set; it marks where the audit stays open.
 *
 * THE RETAIN VERDICT reads one candidate against the profile, its kind, its owner, the holds, the reader frontier, the
 * inventory and its own citations; any unknown or failing term retains it with every reason and its cure. A candidate that
 * passes reads REVIEW: eligible for the decision ladder, never for disposal on this verdict alone.
 *
 * A LEAF: pure over a read the caller hands it (`PinRead`); the filter operators (`filters/memory-stage`) hand it the wiki.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/working-memory-stage
 */
import { OLD_STAGE_ROOT } from "@lararium/mesh/stage-roots";
import { faultRow, type Fault, type MemoryProfile, type MemorySchema } from "./memory-profile.js";
import { kindCure, kindOf } from "./memory-kinds.js";

/** The record a host scan writes: the outside pointers no in-wiki read reaches (`tools/memory-outside-pointers.mjs`). */
export const OUTSIDE_SCAN = `${OLD_STAGE_ROOT}state/outside-pointers`;
/** The host scan that writes it. */
export const OUTSIDE_SCAN_CURE = "node tools/memory-outside-pointers.mjs --put (from the checkout; it reads the ~/.claude memory files, the seed and the agent seats)";

type Fields = Readonly<Record<string, unknown>>;

export interface PinRead {
  fields(title: string): Fields | undefined;
  /** A filter's titles; a refusal throws. */
  filter(expr: string): string[];
  /** Every record title the wiki holds (the family index reads slots from it). */
  titles(): string[];
}

export interface PinInventory {
  /** Each pinned title with the first reason that reached it: `root:<class>`, `outside:<label>`, `reach:<title>`, `family:<root>`. */
  readonly pins: ReadonlyMap<string, string>;
  /**
   * The pinned titles whose every reach comes from the prose of a log or working record (`ghostable`): their burn leaves a ghost
   * that answers such a pointer (kapae#/ash-sense), so the pin never holds them. A root, a holding record or a structural
   * field (a mandate, a list, a tag) keeps its pin hard; a title absent here, or never pinned, reads as before.
   */
  readonly ghosted?: ReadonlySet<string>;
  readonly gaps: readonly Fault[];
}

/** Fields whose value never carries a pin. */
const SKIPPED_FIELDS = new Set(["title", "prev", "$origin-bag", "bag", "revision", "created", "modified"]);

/** Every `lar:` pointer a text names, code spans and sigil values included; trailing prose punctuation leaves. */
export function referencesOf(text: string): string[] {
  return Array.from(text.matchAll(/lar:\/\/[^\s`"'<>\[\]{}|*\\]+/g), (match) => {
    let ref = match[0].replace(/[.,;:!?]+$/, "");
    while (ref.endsWith(")") && (ref.match(/\)/g)?.length ?? 0) > (ref.match(/\(/g)?.length ?? 0)) ref = ref.slice(0, -1);
    return ref.replace(/[.,;:!?]+$/, "");
  });
}

/** The pointers a field set carries, every string field but the skipped ones. */
function pointersOf(fields: Fields | undefined): string[] {
  if (fields === undefined) return [];
  const out: string[] = [];
  for (const [name, value] of Object.entries(fields)) {
    if (SKIPPED_FIELDS.has(name)) continue;
    if (typeof value === "string") out.push(...referencesOf(value));
    else if (Array.isArray(value)) for (const item of value) if (typeof item === "string") out.push(...referencesOf(item));
  }
  return out;
}

/** A version-pinned citation `title@<hash>` (the seat card's `mandate/<id>@<hash>`): the title it names and the version it pins. */
export function versionedRef(ref: string): { readonly title: string; readonly version: string | null } {
  const m = /^(.*[^#@/])@([0-9a-f]{16,64})((?:#.*)?)$/.exec(ref);
  return m ? { title: `${m[1]}${m[3]}`, version: m[2]! } : { title: ref, version: null };
}

/** Whether the record at a versioned citation carries another version (`mandate-hash`); a record naming none checks nothing. */
function versionDiffers(fields: Fields | undefined, version: string | null): boolean {
  const own = String(fields?.["mandate-hash"] ?? "").trim();
  return version !== null && own !== "" && !own.startsWith(version) && !version.startsWith(own);
}

export interface OutsideScan {
  readonly sources: readonly string[];
  readonly points: ReadonlyArray<{ readonly uri: string; readonly source: string }>;
}

/** A scan record's text: `SOURCE <label> …` and `POINT <uri> <label>` lines; `#` comments and other words pass. */
export function outsideScanOf(text: string): OutsideScan {
  const sources: string[] = [];
  const points: Array<{ uri: string; source: string }> = [];
  for (const raw of text.replace(/\r\n?/g, "\n").split("\n")) {
    const words = raw.trim().split(/\s+/);
    if (words[0] === "SOURCE" && words[1]) sources.push(words[1]);
    else if (words[0] === "POINT" && words[1] && words[2]) points.push({ uri: words[1], source: words[2] });
  }
  return { sources, points };
}

/**
 * The scan record a host writes, as text: one POINT line per distinct pointer under the reach, a SOURCE line only for a source
 * that names one, a COUNT line tallying every read, and, given the prior record, a SINCE tally with one CHANGED line per pointing
 * source new or edited since and one GONE line per prior source that stopped pointing. A source naming nothing writes no line: the
 * full listing recomputes by running the scan, never by reading this record.
 */
export function outsideScanText(reads: ReadonlyArray<{ label: string; sha256: string; text: string }>, prefixes: readonly string[], prior?: string): string {
  const lines = [
    "# THE OUTSIDE-POINTER SCAN (tools/memory-outside-pointers.mjs): lar: pointers named outside the wiki, under the stage's reach.",
    "# The pin inventory (lar:///ha.ka.ba/lararium/tw5/filters/memory-stage, [lares.pins[]]) keeps each target live. Regenerate; never hand-edit.",
  ];
  const kept = new Map<string, string>();
  const body: string[] = [];
  for (const read of reads) {
    const refs = [...new Set(referencesOf(read.text).filter((ref) => prefixes.some((p) => ref.startsWith(p) && ref.length > p.length)))].sort();
    if (refs.length === 0) continue;
    kept.set(read.label, read.sha256);
    body.push(`SOURCE ${read.label} sha256=${read.sha256} points=${refs.length}`);
    for (const ref of refs) body.push(`POINT ${ref} ${read.label}`);
  }
  lines.push(`COUNT sources=${reads.length} pointed=${kept.size} unpointed=${reads.length - kept.size}`);
  if (prior !== undefined) {
    const before = new Map<string, string>();
    for (const raw of prior.replace(/\r\n?/g, "\n").split("\n")) {
      const words = raw.trim().split(/\s+/);
      if (words[0] === "SOURCE" && words[1]) before.set(words[1], (words[2] ?? "").replace(/^sha256=/, ""));
    }
    const changed = [...kept].filter(([label, sha]) => before.get(label) !== sha).map(([label]) => label);
    const gone = [...before.keys()].filter((label) => !kept.has(label));
    lines.push(`SINCE changed=${changed.length} gone=${gone.length}`);
    for (const label of changed) lines.push(`CHANGED ${label}`);
    for (const label of gone) lines.push(`GONE ${label}`);
  }
  return `${[...lines, ...body].join("\n")}\n`;
}

/** The pointers a field set carries, each marked prose where it rides in `text` (the one field a ghost answers for). */
function edgesOf(fields: Fields | undefined): Array<{ ref: string; prose: boolean }> {
  if (fields === undefined) return [];
  const out: Array<{ ref: string; prose: boolean }> = [];
  for (const [name, value] of Object.entries(fields)) {
    if (SKIPPED_FIELDS.has(name)) continue;
    const items = typeof value === "string" ? [value] : Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
    for (const item of items) for (const ref of referencesOf(item)) out.push({ ref, prose: name === "text" });
  }
  return out;
}

/**
 * The inventory a profile's lines name over a wiki read. `ghostable` says whether a record's prose answers to ghosts (a log or
 * working record); with it the inventory also names the `ghosted` pins, reached by such prose alone.
 */
export function pinInventory(read: PinRead, profile: MemoryProfile, ghostable?: (title: string) => boolean): PinInventory {
  const pins = new Map<string, string>();
  const gaps = new Map<string, Fault>();
  const gap = (fault: Fault): void => { const key = `${fault.code} ${fault.detail}`; if (!gaps.has(key)) gaps.set(key, fault); };
  const inReach = (ref: string): boolean => profile.reach.some((p) => ref.startsWith(p) && ref.length > p.length && !ref.endsWith("/"));
  const exists = (title: string): boolean => read.fields(title) !== undefined;
  const family = new Map<string, string[]>();
  for (const title of read.titles()) {
    const cut = title.indexOf("#");
    if (cut <= 0) continue;
    const base = title.slice(0, cut);
    let slots = family.get(base);
    if (!slots) family.set(base, slots = []);
    slots.push(title);
  }
  const queue: string[] = [];
  const pin = (title: string, reason: string): void => {
    if (pins.has(title)) return;
    pins.set(title, reason);
    queue.push(title);
  };
  /** A pointer pins its record (the root before `#`) and the exact slot where one stands; true where either stands. */
  const point = (given: string, reason: string): boolean => {
    const ref = versionedRef(given).title;
    const base = ref.split("#", 1)[0]!;
    let hit = false;
    if (exists(base)) { pin(base, reason); hit = true; }
    if (ref !== base && exists(ref)) { pin(ref, reason); hit = true; }
    return hit;
  };
  for (const root of profile.roots) {
    let titles: string[];
    try { titles = read.filter(root.filter); }
    catch (err) {
      gap({ code: "root-filter-refused", detail: `ROOT ${root.cls} ${root.filter} refused: ${err instanceof Error ? err.message : String(err)}`, cure: `lares get title=${profile.title} (true the ROOT ${root.cls} line), then lares get filter='${root.filter}'` });
      continue;
    }
    if (titles.length === 0) gap({ code: "root-empty", detail: `ROOT ${root.cls} answers no record`, cure: `lares get filter='${root.filter}' (an empty class may read true; a stale filter reads false)` });
    for (const title of titles) {
      if (exists(title)) pin(title, `root:${root.cls}`);
      else gap({ code: "root-missing", detail: `ROOT ${root.cls} names ${title}, no record`, cure: `lares get title=${title} (restore it from the projection git, or true the ROOT ${root.cls} line of ${profile.title})` });
    }
  }
  for (const line of profile.outside) {
    let titles: string[];
    try { titles = read.filter(line.filter); }
    catch (err) {
      gap({ code: "outside-filter-refused", detail: `OUTSIDE ${line.label} ${line.filter} refused: ${err instanceof Error ? err.message : String(err)}`, cure: `lares get title=${profile.title} (true the OUTSIDE ${line.label} line)` });
      continue;
    }
    for (const title of titles) {
      const value = read.fields(title)?.[line.field];
      const text = typeof value === "string" ? value : Array.isArray(value) ? value.join(" ") : "";
      for (const ref of referencesOf(text)) {
        if (inReach(ref) && !point(ref, `outside:${line.label}`)) {
          gap({ code: "outside-missing", detail: `${ref} named by ${title} (${line.field}), no record`, cure: `lares get title=${title} (true the pointer, or restore ${ref} from the projection git)` });
        }
      }
    }
  }
  for (const scan of profile.scans) {
    const fields = read.fields(scan);
    if (fields === undefined) {
      gap({ code: "scan-absent", detail: `SCAN ${scan} names no record: the pointers outside the wiki stay unread`, cure: OUTSIDE_SCAN_CURE });
      continue;
    }
    for (const { uri, source } of outsideScanOf(String(fields["text"] ?? "")).points) {
      if (inReach(uri) && !point(uri, `outside:${source}`)) {
        gap({ code: "outside-missing", detail: `${uri} named by ${source} (outside the wiki), no record`, cure: `true the pointer in ${source}, or restore ${uri} from the projection git; then ${OUTSIDE_SCAN_CURE}` });
      }
    }
  }
  while (queue.length > 0) {
    const title = queue.shift()!;
    if (!title.includes("#")) for (const slot of family.get(title) ?? []) pin(slot, `family:${title}`);
    for (const ref of pointersOf(read.fields(title))) {
      if (!inReach(ref) || versionedRef(ref).title === title) continue;
      if (!point(ref, `reach:${title}`)) {
        gap({ code: "reach-missing", detail: `${ref} named by ${title}, no record`, cure: `lares get title=${title} (true the pointer, or restore ${ref} from the projection git)` });
      }
    }
  }
  if (ghostable === undefined) return { pins, gaps: [...gaps.values()] };
  // The hard pass: seeds (roots, outside pointers, scans) and the edges a ghost cannot answer for: a structural field, a holding
  // record's prose, a family slot. A pin outside this closure rests on log or working prose alone.
  const hard = new Set<string>();
  const hardQueue: string[] = [];
  const harden = (title: string): void => { if (pins.has(title) && !hard.has(title)) { hard.add(title); hardQueue.push(title); } };
  for (const [title, reason] of pins) if (reason.startsWith("root:") || reason.startsWith("outside:")) harden(title);
  while (hardQueue.length > 0) {
    const title = hardQueue.shift()!;
    if (!title.includes("#")) for (const slot of family.get(title) ?? []) harden(slot);
    const soft = ghostable(title);
    for (const { ref, prose } of edgesOf(read.fields(title))) {
      if (!inReach(ref) || (prose && soft)) continue;
      const target = versionedRef(ref).title;
      const base = target.split("#", 1)[0]!;
      harden(base);
      harden(target);
    }
  }
  return { pins, ghosted: new Set([...pins.keys()].filter((title) => !hard.has(title))), gaps: [...gaps.values()] };
}

/** The candidates' owner: an `owner` field, a stream's entity, or the lane segment after an OWNS prefix; null where none reads. */
export function ownerOf(title: string, fields: Fields | undefined, profile: MemoryProfile): string | null {
  const owned = String(fields?.["owner"] ?? "").trim();
  if (owned !== "") return owned;
  const stream = String(fields?.["stream"] ?? "").trim();
  if (stream !== "") return stream.split("#", 1)[0]!;
  for (const prefix of profile.owns) {
    if (!title.startsWith(prefix)) continue;
    const lane = title.slice(prefix.length).split(/[/#]/, 1)[0]!;
    if (lane !== "") return lane;
  }
  return null;
}

/**
 * One row per candidate: `RETAIN <title> · <reason> (cure: …) ; …` where any term retains it, else `REVIEW <title> · kind=<k> ·
 * owner=<o>`. A faulted profile retains every candidate on its first fault.
 */
export function retainRows(
  read: PinRead, profile: MemoryProfile, schema: MemorySchema, candidates: readonly string[],
  inventory: PinInventory, kinds: ReadonlyMap<string, ReadonlySet<string>>,
): string[] {
  const kept = new Set((profile.values["kinds"] ?? "").split(/\s+/).filter((k) => k !== ""));
  const holds = new Map(profile.holds.map((hold) => [hold.title, hold.reason]));
  return candidates.map((title) => {
    if (profile.faults.length > 0) {
      const first = profile.faults[0]!;
      return `RETAIN ${title} · profile ${first.code}: ${first.detail} (cure: ${first.cure})`;
    }
    const fields = read.fields(title);
    const reasons: string[] = [];
    const kind = kindOf(title, fields, schema, kinds);
    if (kind.kind === null) reasons.push(`kind ${kind.source} (cure: ${kindCure(title, schema)})`);
    else if (!kept.has(kind.kind)) reasons.push(`kind ${kind.kind} unkept by ${profile.title} (cure: lares get title=${profile.title})`);
    const owner = ownerOf(title, fields, profile);
    if (owner === null) reasons.push(`owner unknown (cure: lares put title=${title} fields='{"owner":"<lane or name>"}')`);
    const base = title.split("#", 1)[0]!;
    const held = holds.get(title) ?? holds.get(base) ?? (String(fields?.["hold"] ?? "").trim() || null);
    if (held !== null) reasons.push(`hold ${held} (cure: release it with a reason)`);
    if ((profile.values["frontier-policy"] ?? "") !== "declared") reasons.push(`frontier undeclared (cure: lares put title=${profile.title} fields='{"frontier-policy":"declared"}' beside a READER line per known reader)`);
    for (const reader of profile.readers) if (reader.frontier === null) reasons.push(`frontier unknown for reader ${reader.name} (cure: the READER ${reader.name} line names its observed frontier)`);
    const pinned = inventory.pins.get(title) ?? inventory.pins.get(base);
    const ghosted = inventory.ghosted?.has(title) === true || (!inventory.pins.has(title) && inventory.ghosted?.has(base) === true);
    if (pinned !== undefined && !ghosted) reasons.push(`pinned ${pinned} (cure: lares get filter='[lares.pins[reasons],[${profile.title}]]')`);
    for (const ref of [...new Set(pointersOf(fields))]) {
      if (!profile.reach.some((p) => ref.startsWith(p) && ref.length > p.length)) continue;
      const { title: cited, version } = versionedRef(ref);
      const stands = read.fields(cited) ?? read.fields(cited.split("#", 1)[0]!);
      if (stands === undefined) reasons.push(`citation unresolved ${ref} (cure: true the pointer, or restore ${cited} from the projection git)`);
      else if (versionDiffers(read.fields(cited.split("#", 1)[0]!), version)) reasons.push(`citation version differs ${ref} (cure: true the pointer to the version ${cited} carries now)`);
    }
    if (fields === undefined) reasons.unshift(`record absent (cure: lares get title=${title})`);
    return reasons.length > 0 ? `RETAIN ${title} · ${reasons.join(" ; ")}` : `REVIEW ${title} · kind=${kind.kind} · owner=${owner}`;
  });
}

/** The inventory's gaps as rows; a faulted profile's faults lead. */
export const gapRows = (profile: MemoryProfile, inventory: PinInventory | null): string[] =>
  [...profile.faults.map((fault) => faultRow(fault)), ...(inventory?.gaps ?? []).map((fault) => faultRow(fault, "GAP"))];
