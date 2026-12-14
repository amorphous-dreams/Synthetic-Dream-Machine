/**
 * read-gradient — A READ ANSWERS ON A GRADIENT, BY APERTURE, NEVER BY A CLIFF.
 *
 * A small thing answers whole; a large one answers its has-stack (the card: one `has` line for the thing and one per slot), and
 * unfolds by range. No answer cuts a slot in half: the whole carrier past a page pages on slot boundaries, and a single slot
 * larger than a page rides its own page whole. The range reads on the seed's own dial (`modules/aperture.ts`,
 * lar:///ha.ka.ba/lares/api/noosphere-boot #/aperture):
 *
 *   pulse · beat · measure   the card: the root, top-level slots, or the full has-stack; a pointer answers its handle
 *   arc · theme              the whole: the record with its text, a pointer's body from the local CAS by CID, a meme's carrier
 *                            paged on slot boundaries; beside a slot, that one span
 *   none named               the gradient: whole within a page, the card past it
 *
 * A range no band reads refuses loudly (`aperture-malformed`), and every answer echoes the range it applied and why.
 *
 * THE `has` LINE, in the pono grammar: `<<~ has name=`…` params=`…`>>` (the spaced tilde, the operator's ruling for standards; the
 * memetic-wikitext plugin turns it into `<<~has …>>`). The entity default restates nothing; the params run provenance first, then
 * the record's own tags, then the wire's measure keys, then a `~` tagline quoting the description or role.
 *
 * Platform-blind pure functions: no store, no engine.
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/read-gradient
 */

import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { findTopLevelAhuBlocks, scanAhu, type AhuBlock } from "./meme-ast/ahu-scan.js";
import { byteLength, carrierSlots, allCarrierSlots, hasLine, param, blockSpan, type CarrierSlot } from "./has-line.js";
import { isApertureFault, reachesWhole, readAperture, type ApertureRank } from "./modules/aperture.js";

// THE `has` LINE AND THE SLOT MEASURES stand in `has-line.ts` (a fold bundles them without this module's refusals); they ride on from here.
export { byteLength, carrierSlots, hasLine, param, type CarrierSlot };

/** THE ONE PAGE: the bytes a read answers whole within (the house page a filter page and a render hold too). */
export const READ_PAGE_BYTES = 65_536;

/** The rank a call named, or null where it named none. A range no band reads refuses by name. */
export function rankAsked(raw: unknown): ApertureRank | null {
  if (raw === undefined || raw === null || raw === "") return null;
  const read = readAperture(raw);
  if (isApertureFault(read)) throw new VerbRefusal(read.reason, `${read.reason}: ${read.message}.`);
  return read.rank;
}

/** What an answer echoes of its range: the rank asked (null for none), the one that rode (the card or the whole), and why. */
export interface ApertureEcho {
  readonly asked: ApertureRank | null;
  readonly applied: "measure" | "arc";
  readonly why: string;
}


// ── the card's base ──────────────────────────────────────────────────────────────────────────────────

/** The mark a base carries where the answer left the text home: the card names the record, never its text. */
export const CARD_BASE_PREFIX = "card:";

/** A base as an answer hands it: marked as the card's where the text stayed home. */
export const cardBase = (hash: string, card: boolean): string => (card ? `${CARD_BASE_PREFIX}${hash}` : hash);

/** The mark a base carries where the answer carried PART of the carrier: one slot, or a page short of the end. */
export const PARTIAL_BASE_PREFIX = "partial:";

/**
 * A meme answer's base: the card's where the carrier stayed home; PARTIAL, BOUND TO WHAT WAS READ, where one slot
 * (`partial:#/a:<hash>`) or a page short of the end (`partial:p<N>:<hash>`) rode; else the bare hash.
 */
export function memeBase(
  hash: string,
  read: { readonly aperture: Pick<ApertureEcho, "applied">; readonly next: { readonly after?: string } | null; readonly page?: { readonly page: number } },
  slot?: string | null,
): string {
  if (read.aperture.applied === "measure") return `${CARD_BASE_PREFIX}${hash}`;
  if (slot) return `${PARTIAL_BASE_PREFIX}${slot}:${hash}`;
  if (read.next?.after) return `${PARTIAL_BASE_PREFIX}p${read.page?.page ?? 1}:${hash}`;
  return hash;
}

/** The span a partial base read: one slot, or one page (1-based); null where the base carries no partial mark. */
export type PartialSpan = { readonly slot: string } | { readonly page: number };
export function partialSpanOf(raw: string | null): PartialSpan | null {
  const m = raw === null ? null : /^partial:(?:(#\/[^:]+)|p([0-9]+)):/.exec(raw);
  if (!m) return null;
  return m[1] !== undefined ? { slot: m[1] } : { page: Number(m[2]) };
}

/** The page (1-based) of a carrier read whole, paged on slot boundaries, that holds a top-level slot; null where none does. */
export function pageOfSlot(text: string, slot: string, pageBytes = READ_PAGE_BYTES): number | null {
  const top = slot.split("/").slice(0, 2).join("/");
  const { segments, slots } = carrierSegments(text);
  let page = 1;
  let size = 0;
  let current = false;
  for (let i = 0; i < segments.length; i++) {
    const bytes = byteLength(segments[i]!);
    if (current && size + bytes > pageBytes) { page++; size = 0; }
    current = current || bytes > 0;
    size += bytes;
    if (slots[i] === top) return page;
  }
  return null;
}

/**
 * READ-MODIFY-WRITE STAYS SAFE ON THE GRADIENT. A base a card answer handed out names a record whose text the reader never saw,
 * so a write that moves text against it refuses `base-from-card` and names the read that carries the text (`aperture=arc`); a write
 * that moves no text (a field patch, a delete) reads the bare hash. Answers the hash to compare, or null where no base rides.
 */
export function readBase(raw: string | null, verb: string, writesText: boolean, partial: "accept" | "refuse" = writesText ? "refuse" : "accept"): string | null {
  if (raw !== null && raw.startsWith(PARTIAL_BASE_PREFIX)) {
    // A PARTIAL BASE (one slot, or a page short of the end) names a carrier the reader saw only in part: a slot patch takes it
    // within the span it read (`base-outside-span` beyond it); a write of the whole carrier, or the whole family's removal, refuses
    // it. The last page of a paged read hands the bare base.
    if (partial === "refuse") {
      throw new VerbRefusal("base-from-partial", `base-from-partial: ${verb} acts on the whole carrier, and this base came from an answer that carried part of it (one slot, or a page short of the end); read it whole (\`lares get title=<uri> aperture=arc\`, or MCP \`get\` at aperture="arc") and act against that base. Nothing moved.`);
    }
    const span = /^partial:(?:#\/[^:]+|p[0-9]+):(.+)$/.exec(raw);
    return span ? span[1]! : raw.slice(PARTIAL_BASE_PREFIX.length);
  }
  if (raw === null || !raw.startsWith(CARD_BASE_PREFIX)) return raw;
  if (writesText) {
    throw new VerbRefusal("base-from-card", `base-from-card: ${verb} moves text, and this base came from an answer that left the text home (a card or a has-stack); read the text first (\`lares get title=<title> aperture=arc\`, a meme's whole carrier alike; MCP aperture="arc") and write against that base. Nothing moved.`);
  }
  return raw.slice(CARD_BASE_PREFIX.length);
}

// ── the plane entries ───────────────────────────────────────────────────────────────────────────────────

/** A bounded page of plane entries. The cursor carries the offset and a fingerprint of the full answer. */
export function pagePlaneEntries<T>(entries: readonly T[], after?: string | null, limit = 32): { entries: T[]; count: number; next: string | null } {
  if (!Number.isInteger(limit) || limit < 1) throw new VerbRefusal("plane-limit-malformed", "plane-limit-malformed: name a positive whole entry count");
  const text = JSON.stringify(entries);
  let fingerprint = 2166136261;
  for (let i = 0; i < text.length; i++) fingerprint = Math.imul(fingerprint ^ text.charCodeAt(i), 16777619);
  const tag = (fingerprint >>> 0).toString(16);
  const match = after ? /^([0-9]+)\.([0-9a-f]+)$/.exec(after) : null;
  if (after && (!match || match[2] !== tag)) throw new VerbRefusal("plane-cursor-stale", "plane-cursor-stale: the list moved; read its first page again");
  const offset = match ? Math.min(Number(match[1]), entries.length) : 0;
  const size = Math.min(limit, 32);
  const page: T[] = [];
  let bytes = 2;
  for (const entry of entries.slice(offset, offset + size)) {
    const cost = new TextEncoder().encode(JSON.stringify(entry)).length + (page.length ? 1 : 0);
    if (page.length && bytes + cost > READ_PAGE_BYTES) break;
    page.push(entry); bytes += cost;
  }
  const end = offset + page.length;
  return { entries: page, count: entries.length, next: end < entries.length ? `${end}.${tag}` : null };
}

/** A record's own tags as stack tokens, in the order the record writes them (TiddlyWiki's bracketed list). */
export function tagTokens(tags: string | undefined): string[] {
  if (typeof tags !== "string" || tags.trim() === "") return [];
  const out: string[] = [];
  const re = /\[\[([^\]]*)\]\]|(\S+)/g;
  for (let m = re.exec(tags); m; m = re.exec(tags)) {
    const tag = m[1] ?? m[2] ?? "";
    if (tag !== "") out.push(/\s/.test(tag) ? `[[${tag}]]` : tag);
  }
  return out;
}

// ── the carrier's slots ──────────────────────────────────────────────────────────────────────────────

/**
 * THE CARRIER CUT AT ITS SLOT BOUNDARIES: segments whose join reads the carrier byte for byte. The cut reads the decomposer's own
 * ahu scan (`scanAhu`: the fence and inline-code mask, the line law, one pairing stack), so the slots a read names ARE the slots
 * the family stores, and a quoted opener or closer moves nothing. The first segment holds the frame and meta before the first
 * top-level slot; each other segment opens on one and runs to the next. The trailer rides the last segment.
 */
export function carrierSegments(text: string): { readonly segments: string[]; readonly slots: (string | null)[]; readonly blocks: readonly AhuBlock[] } {
  const blocks = findTopLevelAhuBlocks(text);
  const segments: string[] = [];
  const slots: (string | null)[] = [];
  let from = 0;
  let slot: string | null = null;
  for (const block of blocks) {
    segments.push(text.slice(from, block.openStart));
    slots.push(slot);
    from = block.openStart;
    slot = block.slot;
  }
  segments.push(text.slice(from));
  slots.push(slot);
  return { segments, slots, blocks };
}

/** One slot's own span of the carrier (its opening line through its close), or null where the carrier holds no such slot. */
export function carrierSlotText(text: string, slot: string): string | null {
  const name = slot.startsWith("#") ? slot : `#/${slot.replace(/^\/+/, "")}`;
  const block = scanAhu(text).allBlocks.find((b) => b.slot === name);
  return block ? blockSpan(text, block) : null;
}

// ── the whole carrier, paged on slot boundaries ──────────────────────────────────────────────────────

/** One page of a whole carrier: the text, which page of how many, and the cursor of the page behind (null on the last). */
export interface CarrierPage {
  readonly text: string;
  readonly page: number;
  readonly pages: number;
  readonly next: string | null;
}

/** The pages a carrier reads in: whole segments gathered up to a page each; a segment past a page rides its own page whole. */
function pagesOf(text: string, pageBytes: number): string[] {
  const { segments } = carrierSegments(text);
  const pages: string[] = [];
  let current = "";
  let size = 0;
  for (const segment of segments) {
    const bytes = byteLength(segment);
    if (current !== "" && size + bytes > pageBytes) { pages.push(current); current = ""; size = 0; }
    current += segment;
    size += bytes;
  }
  pages.push(current);
  return pages;
}

/**
 * THE WHOLE CARRIER, ONE PAGE AT A TIME, ON SLOT BOUNDARIES. A carrier within a page answers in one; a longer one answers its first
 * page with `next`, a cursor `<page>.<tail of the canonical hash>` the caller hands back as `after`. The pages join to the carrier
 * byte for byte. The cursor names the carrier it continues: a carrier that moved refuses `read-cursor-stale`.
 */
export function pageCarrier(text: string, canonicalHash: string, after: string | null, pageBytes = READ_PAGE_BYTES): CarrierPage {
  const tail = canonicalHash.slice(-16);
  const pages = pagesOf(text, pageBytes);
  let index = 0;
  if (after) {
    const cursor = /^([0-9]{1,6})\.(.{1,16})$/.exec(after);
    if (!cursor) throw new VerbRefusal("read-cursor-malformed", `read-cursor-malformed: "${after}" reads as no cursor; hand back a page's own \`next\`, or drop \`after\` to read from the first page.`);
    if (cursor[2] !== tail) throw new VerbRefusal("read-cursor-stale", "read-cursor-stale: the carrier moved and reads another text now; drop `after` and read again from the first page.");
    index = Math.min(Number(cursor[1]), pages.length - 1);
  }
  return { text: pages[index]!, page: index + 1, pages: pages.length, next: index + 1 < pages.length ? `${index + 1}.${tail}` : null };
}

// ── a meme's gradient ────────────────────────────────────────────────────────────────────────────────

/** A meme read at a range: the echo, the text where the range carries one, the slots, and the next unfold. */
export interface MemeGradient {
  readonly aperture: ApertureEcho;
  readonly bytes: number;
  readonly slots: CarrierSlot[];
  /** The carrier text, one page of it, or one slot's span beside a named slot; absent on the card. */
  readonly text?: string;
  readonly page?: { readonly page: number; readonly pages: number };
  /** The next unfold: the range to ask and the cursor to hand back, or null where this answer reads the end. */
  readonly next: { readonly aperture: "arc"; readonly after?: string } | null;
}

/**
 * A MEME ON THE GRADIENT. Pulse to measure gather the card's slots for the caller's band projection; arc and theme page the carrier on slot boundaries, and beside a
 * named slot answer that one span. No range named: the span a slot names, the page a cursor names, else the whole carrier where it
 * fits one page and the has-stack past it. A slot the carrier does not hold refuses `slot-missing`.
 */
export function memeGradient(
  meme: { readonly text: string; readonly canonicalHash: string },
  ask: { readonly aperture: ApertureRank | null; readonly after?: string | null; readonly slot?: string | null; readonly pageBytes?: number },
): MemeGradient {
  const pageBytes = ask.pageBytes ?? READ_PAGE_BYTES;
  const bytes = byteLength(meme.text);
  const slots = allCarrierSlots(meme.text);
  const asked = ask.aperture;
  const whole = asked === null ? null : reachesWhole(asked);
  const card = (why: string): MemeGradient => ({ aperture: { asked, applied: "measure", why }, bytes, slots, next: { aperture: "arc" } });
  if (whole === false) return card("asked: the meme's has-stack, the carrier left home");
  if (ask.slot) {
    const text = carrierSlotText(meme.text, ask.slot);
    if (text === null) throw new VerbRefusal("slot-missing", `slot-missing: the carrier holds no slot ${ask.slot}; its slots: ${slots.map((s) => s.slot).join(" · ") || "none"}.`);
    return { aperture: { asked, applied: "arc", why: `the slot ${ask.slot} as carrier text` }, bytes, slots, text, next: null };
  }
  if (whole || ask.after) {
    const page = pageCarrier(meme.text, meme.canonicalHash, ask.after ?? null, pageBytes);
    const why = page.pages === 1 ? "the whole carrier, byte for byte" : `the whole carrier, page ${page.page} of ${page.pages}, cut on slot boundaries`;
    return { aperture: { asked, applied: "arc", why }, bytes, slots, text: page.text, ...(page.pages > 1 ? { page: { page: page.page, pages: page.pages } } : {}), next: page.next ? { aperture: "arc", after: page.next } : null };
  }
  if (bytes <= pageBytes) return { aperture: { asked, applied: "arc", why: `fits one page (${bytes} of ${pageBytes} bytes): the whole carrier` }, bytes, slots, text: meme.text, next: null };
  return card(`runs past one page (${bytes} of ${pageBytes} bytes): the has-stack first`);
}

/** The slot lines a meme's has-stack carries: one `has` line per top-level slot, its bytes and first line. */
export function slotHasLines(slots: readonly CarrierSlot[]): string[] {
  return slots.map((s) => "  ".repeat(s.depth ?? 0) + hasLine(s.slot, [param("bytes", s.bytes), param("first", s.lines)], s.first));
}
