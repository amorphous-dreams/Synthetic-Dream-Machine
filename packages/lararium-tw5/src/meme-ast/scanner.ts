/**
 * meme-ast/scanner.ts — regex scan patterns + collectEvents().
 *
 * Local-first, isomorphic: no fs/path/DOM imports.
 * Runs in Node, Deno, browser, and TW5-era JS environments.
 *
 * A SigilScan is one regex pass over the source text. collectEvents() runs all
 * scans, deduplicates by position, and returns a position-sorted ParseEvent[].
 * The caller (builder.ts) feeds these into the push/pop scope stack.
 *
 * Heleuma ka: sync-heleuma tracks this file.
 * Bundle entry: packages/lararium-tw5/src/meme-ast-entry.ts
 */

import type { GrammarRules, SigilRule } from "./types.js";
import { fencedSpans, inMaskInterior, maskedExecAll, type MaskSpan } from "@lararium/memetic-frame";
import { GENERATED_MARK_OPEN_SOURCE, GENERATED_SIGILS } from "./grammar-table.generated.js";
import { SIGIL_TRAILING_TEXT_CODE } from "./diagnostics.js";
import type { ParseFailure } from "./types.js";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface SigilScan {
  sigilName:     string;
  canonicalName?: string;   // alias erasure: event emits this name instead
  regex:         RegExp;
  eventType:     "open" | "close" | "leaf" | "pragma";
  generic?:      boolean;   // catch-all: emit the MATCHED word as sigilName, graded `missing` (partial rung)
}

export interface ParseEvent {
  pos:       number;
  end:       number;
  raw:       string;
  sigilName: string;        // canonical (alias already erased), or the matched word for a generic event
  eventType: "open" | "close" | "leaf" | "pragma";
  groups:    (string | undefined)[];
  generic?:  boolean;       // matched by the generic catch-all → builder grades it `missing` (partial rung)
  unclosed?: boolean;       // the opener met a recovery boundary before its close
}

// ---------------------------------------------------------------------------
// BOOTSTRAP_SCANS — the reasoned HAND-WRITTEN residue: ASCII control-character
// framing alone (SOH/STX/ETX/EOT + SOH's kapu-extended DC1 variant). DC4 (EOT2) and ETB (0x17) carry
// no bootstrap scan here; `$carrier-sila` mints the ETB fence only behind a computed, verified check,
// never this hand-carried list, and no attestation block closes on either control.
//
// Every OTHER bootstrap scan (ahu, scale, aka, kahea, pono, lele, hui/holo/puka, papalohe, toml,
// waiho, kau, heihei/kahawai/mukuwai, huli, wehe, meme, every English alias, kumu/widget, hana/task,
// kukali) derives from GENERATED_SIGILS (grammar-table.generated.ts, itself derived from the
// tiddlers, see lar:///sigil.grammar.lane) rather than standing as a literal hand-carried in this file —
// `collectEvents` falls to it when no live GrammarRules is loaded, in place of a second hand-kept list
// that could silently drift from the tiddlers. See collectEvents below. `pranala` alone stays a SECOND
// reasoned hand-kept exception (below, beside control-*) — see its own comment.
//
// ⚠ THESE control-* PATTERNS STAY HAND-WRITTEN, and that is the point. `frame-parity` reads the
// control codes out of THIS FILE as the independent second recogniser — comparing the spec against
// tiddlers alone reads tautological while one hand writes both. Sourcing them from the shared shore
// would delete the very seam that witness exists to measure. The bearing READ collapsed
// (@lararium/memetic-frame head.ts); the bootstrap SCAN did not, by the same ruling that keeps every frame scan local
// (@lararium/memetic-frame marks.ts). (`sigil-frame-soh.tid` etc. DO carry a `lar-pattern` — a deliberately narrower
// spec-side anchor frame-parity's OWN witness reads; it is not this file's independent recognizer.)
/** One run of a call's attributes: a tick run (the triple first) is a value, and a `>` ends a call only doubled. */
export const ATTR_RUN = "(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*";
/**
 * THE ONE PRANALA OPENER, shared by the inline scan, the block scan and the block-span exclusion, so the
 * three cannot drift. The pair carries the relation (the kupono cut): `slot`, `from` and `to` are named,
 * ticked values in either order, read by lookahead into groups 1-3; group 4 is the whole attribute run,
 * where `attrOf` reads `family` and `role`. A pranala naming no `from` or no `to` opens nothing.
 */
export const PRANALA_OPEN_SRC =
  `<<~\\s*pranala(?=\\s)` +
  `(?:(?=${ATTR_RUN}?\\sslot=\`([^\`]*)\`)|)` +
  `(?=${ATTR_RUN}?\\sfrom=\`([^\`]*)\`)` +
  `(?=${ATTR_RUN}?\\sto=\`([^\`]*)\`)` +
  `(${ATTR_RUN})>>`;

export const BOOTSTRAP_SCANS: SigilScan[] = [
  { sigilName: "control-soh", regex: /<<\^(?:[^>]|>(?!>))*&#x0001;(?=(?:[^>]|>(?!>))*?\sfrom=`\?`)(?:[^>]|>(?!>))*?\sto=`([^`\s>]+)`(?:[^>]|>(?!>))*>>/g, eventType: "pragma" },
  { sigilName: "control-stx", regex: /<<\^(?:[^>]|>(?!>))*&#x0002;(?:[^>]|>(?!>))*>>/g,                        eventType: "pragma" },
  { sigilName: "control-etx", regex: /<<\^(?:[^>]|>(?!>))*&#x0003;(?:[^>]|>(?!>))*>>/g,                        eventType: "pragma" },
  { sigilName: "control-eot", regex: /<<\^(?:[^>]|>(?!>))*&#x0004;(?:[^>]|>(?!>))*>>/g,                        eventType: "pragma" },
  // Kapu extended range — DC1 (&#x0011;) SOH₂ variant (the Kapu opener). No second EOT spelling
  // stands: every carrier closes on plain EOT, at rest and in flight; stream/batch framing belongs
  // to a future transport envelope, not a second at-rest EOT spelling.
  { sigilName: "control-soh", regex: /<<\^(?:[^>]|>(?!>))*&#x0011;(?=(?:[^>]|>(?!>))*?\sfrom=`\?`)(?:[^>]|>(?!>))*?\sto=`([^`\s>]+)`(?:[^>]|>(?!>))*>>/g, eventType: "pragma" },
  // pranala stays a reasoned SECOND hand-kept exception (RED: pranala-attribute-spellings.test.ts).
  // `sigil-pranala.tid`'s own `lar-inline-pattern` /
  // `lar-block-pattern` carry a DIFFERENT capture shape than builder.ts's makeLeaf "pranala" case
  // expects (family/role pre-split into their own groups, vs. one raw tail-attrs string `attrOf`
  // reads) — and the tiddler's own comment says why: "Parsed directly in lar-sigil.ts
  // findNextMatch before compound dispatch fires" — pranala's LIVE-WIKI rendering already bypasses
  // the generic tiddler-pattern dispatch, so the tiddler's pattern fields describe the sigil for
  // reference/generation, not the shape a scanner-and-builder contract can derive blind. Order
  // matters below: block before inline — block wins at same position.
  { sigilName: "pranala", regex: new RegExp(`${PRANALA_OPEN_SRC}([\\s\\S]*?)<<~\\/pranala\\s*>>`, "gs"), eventType: "leaf" },
  { sigilName: "pranala", regex: new RegExp(PRANALA_OPEN_SRC, "g"), eventType: "leaf" },
];

// ---------------------------------------------------------------------------
// buildScansFromGrammar — hydrate grammar-meme sigil rules into SigilScan[]
// ---------------------------------------------------------------------------

function safeRegex(src: string, flags: string): RegExp | null {
  try { return new RegExp(src, flags); } catch { return null; }
}

export function buildScansFromGrammar(sigils: SigilRule[]): SigilScan[] {
  const scans: SigilScan[] = [];
  for (const s of sigils) {
    const extra = s.aliasFor ? { canonicalName: s.aliasFor } : {};
    if (s.openPattern)   { const rx = safeRegex(s.openPattern,   "g");  if (rx) scans.push({ sigilName: s.name, ...extra, regex: rx, eventType: "open"   }); }
    if (s.closePattern)  { const rx = safeRegex(s.closePattern,  "g");  if (rx) scans.push({ sigilName: s.name, ...extra, regex: rx, eventType: "close"  }); }
    if (s.pragmaPattern) { const rx = safeRegex(s.pragmaPattern, "g");  if (rx) scans.push({ sigilName: s.name, ...extra, regex: rx, eventType: "pragma" }); }
    if (s.blockPattern)  { const rx = safeRegex(s.blockPattern,  "gs"); if (rx) scans.push({ sigilName: s.name, ...extra, regex: rx, eventType: "leaf"   }); }
    if (s.inlinePattern) { const rx = safeRegex(s.inlinePattern, "g");  if (rx) scans.push({ sigilName: s.name, ...extra, regex: rx, eventType: "leaf"   }); }
    if (s.pattern && !s.openPattern && !s.blockPattern && !s.inlinePattern) {
      const flags = s.name === "pranala" ? "gs" : "g";
      const rx = safeRegex(s.pattern, flags);
      if (rx) scans.push({ sigilName: s.name, ...extra, regex: rx, eventType: "leaf" });
    }
  }
  // GENERIC catch-all — appended LAST so every specific grammar scan claims its position first (the same
  // partial-rung the bootstrap carries, now in grammar-mode too: an unmatched sharktooth grades `missing`
  // in the FULL-grammar in-VM parse, not only bootstrap). The attribute run is ATTR_RUN, so a `>>` a
  // ticked value carries rides as content and the call ends at its own `>>`, as `sigilOpenEnd` reads it.
  scans.push({ sigilName: "(generic)", generic: true, regex: new RegExp(GENERIC_SOURCE, "g"), eventType: "leaf" });
  // Control scans must win at identical positions even in grammar-hydrated mode
  return scans.sort((a, b) => (a.sigilName.startsWith("control-") ? 0 : 1) - (b.sigilName.startsWith("control-") ? 0 : 1));
}

// The prefix reader accepts only two unquantified literal characters and rejects
// top-level alternatives; every uncertain pattern disables the shortcut.
function requiredPrefix(source: string): string | null {
  let depth = 0;
  let inClass = false;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i]!;
    if (ch === "\\") { i++; continue; }
    if (ch === "[" && !inClass) { inClass = true; continue; }
    if (ch === "]" && inClass) { inClass = false; continue; }
    if (inClass) continue;
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    else if (ch === "|" && depth === 0) return null;
  }
  if (source.length < 2 || /[\\^$.*+?()[\]{}|]/.test(source.slice(0, 2))) return null;
  if (source[2] === "?" || source[2] === "*" || source[2] === "{") return null;
  return source.slice(0, 2);
}

const GENERIC_SOURCE = `<<~\\s*(\\\\?[A-Za-z][\\w-]*)(${ATTR_RUN}?)\\s*>>`;

type ScanTable = { openers: string[] | null; scans?: SigilScan[] };
const scanTables = new WeakMap<SigilRule[], ScanTable>();

function tableFor(sigils: SigilRule[]): ScanTable {
  let table = scanTables.get(sigils);
  if (table) return table;
  const sources = [...BOOTSTRAP_SCANS.map((scan) => scan.regex.source), GENERIC_SOURCE];
  for (const s of sigils) {
    for (const pattern of [s.openPattern, s.closePattern, s.pragmaPattern, s.blockPattern, s.inlinePattern]) {
      if (pattern) sources.push(pattern);
    }
    if (s.pattern && !s.openPattern && !s.blockPattern && !s.inlinePattern) sources.push(s.pattern);
  }
  const prefixes = sources.map(requiredPrefix);
  table = { openers: prefixes.some((prefix) => prefix === null) ? null : [...new Set(prefixes as string[])] };
  scanTables.set(sigils, table);
  return table;
}

// ---------------------------------------------------------------------------
// collectEvents — scan text + inline alias erasure in one pass
// ---------------------------------------------------------------------------

export function collectEvents(text: string, grammar?: GrammarRules): ParseEvent[] {
  const sigils = grammar ? grammar.sigils : GENERATED_SIGILS;
  const table = tableFor(sigils);
  if (table.openers && !table.openers.some((opener) => text.includes(opener))) return [];
  table.scans ??= [...BOOTSTRAP_SCANS, ...buildScansFromGrammar(sigils)];
  return scanEvents(text, table.scans);
}

/** Fresh scan tables supply a reference path for scanner parity tests. */
export function collectEventsUncached(text: string, grammar?: GrammarRules): ParseEvent[] {
  return scanEvents(text, [...BOOTSTRAP_SCANS, ...buildScansFromGrammar(grammar ? grammar.sigils : GENERATED_SIGILS)]);
}

// Keep the shared fence-mask traversal while reusing each compiled global scan.
function* scanUnmasked(text: string, rx: RegExp, mask: readonly MaskSpan[]): Generator<RegExpExecArray> {
  rx.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = rx.exec(text)) !== null) {
    if (!inMaskInterior(mask, match.index)) {
      yield match;
      if (rx.lastIndex === match.index) rx.lastIndex++;
    } else {
      rx.lastIndex = match.index + 1;
    }
  }
}

function scanEvents(text: string, scans: SigilScan[]): ParseEvent[] {
  // ── A FENCED SIGIL TEACHES; IT DECLARES AND FIRES NOTHING ──────────────────────────────────────
  // Every scan below reads through the quoted-code mask, computed ONCE for the carrier. A grammar
  // spec shows the sigils it names, and an unmasked scan compiles the lesson: measured over the 718
  // declared carriers, 739 of 15,666 events stood inside a quoted span across 122 carriers — 34
  // `ahu` openers and 23 closers among them, opening scopes no author wrote, plus 19 SOH / 11 ETX
  // control pragmas the framing never meant. The render side already rules that a fenced sigil calls
  // nothing; the compile side gives the same answer, from the same module, so the two cannot drift.
  //
  // `allowSpanStart` — a scan whose TARGET is a fence. The meta block spells itself ```toml, so a
  // mask that refused every span erased 840 of the corpus's 852 meta reads. A match landing exactly
  // on a span's opening character stands; one in the interior — a ````-quoted ```toml example — does
  // not. No `<<~` form can begin at a span opener, so the admission reaches the fence scans alone.
  const mask = fencedSpans(text);

  // Pranala block spans: inline events inside a pranala block body are excluded
  const blockSpans: [number, number][] = [];
  for (const m of maskedExecAll(text, new RegExp(`${PRANALA_OPEN_SRC}([\\s\\S]*?)<<~\\/pranala\\s*>>`, "gs"), mask, true)) {
    blockSpans.push([m.index!, m.index! + m[0].length]);
  }
  const inBlock = (pos: number): boolean => blockSpans.some(([s, e]) => pos >= s && pos < e);

  // Hana body spans: a hana body carries a FOREIGN grammar (guest-grammar.mem #/hana-worksite), not
  // TW5 wikitext, parsed by a registered guest interpreter — so a `<<~ …>>` an author writes INSIDE
  // that body must stay opaque to the scanner, the same worksite exclusion pranala's block body gets
  // just above. `\task` is hana's English alias and shares the same worksite shape.
  //
  // Unlike pranala's whole-match blockSpans (leaf/pragma only, below), this excludes EVERY event
  // type INCLUDING open/close — a guest payload can carry `<<~ ahu #/x>>`-shaped text, and an ahu
  // open/close pair must not fire as a real child inside a foreign grammar. The span covers the
  // BODY ONLY (between the opener's `>>` and the closer's `<<~/`), never the block's own opener or
  // closer positions, so the hana/task sigil's own open and close events still scan normally.
  const hanaBodySpans: [number, number][] = [];
  const HANA_OPEN_RE  = /^<<~\s*(?:hana|task)\s+[^\n>]+?\s*>>/;
  const HANA_CLOSE_RE = /<<~\/(?:hana|task)\s*>>$/;
  for (const m of maskedExecAll(text, /<<~\s*(?:hana|task)\s+[^\n>]+?\s*>>[\s\S]*?<<~\/(?:hana|task)\s*>>/g, mask, true)) {
    const openMatch  = HANA_OPEN_RE.exec(m[0]);
    const closeMatch = HANA_CLOSE_RE.exec(m[0]);
    if (!openMatch || !closeMatch) continue;
    const bodyStart = m.index! + openMatch[0].length;
    const bodyEnd   = m.index! + m[0].length - closeMatch[0].length;
    if (bodyStart < bodyEnd) hanaBodySpans.push([bodyStart, bodyEnd]);
  }
  const inHanaBody = (pos: number): boolean => hanaBodySpans.some(([s, e]) => pos >= s && pos < e);

  // Find malformed heads independently of the individual grammar patterns. A closed quoted value
  // may teach with a literal opener; if the head never closes, that opener becomes a recovery boundary.
  const unclosed = new Map<number, ParseEvent>();
  const opener = new RegExp(GENERATED_MARK_OPEN_SOURCE, "g");
  let head: RegExpExecArray | null;
  while ((head = opener.exec(text)) !== null) {
    const pos = head.index;
    if (inMaskInterior(mask, pos) || inBlock(pos) || inHanaBody(pos)) continue;
    let i = opener.lastIndex;
    let ticks = 0;
    let closed = false;
    let quotedOpener = -1;
    while (i < text.length) {
      if ((text[i] === "\n" || text[i] === "\r") && /^\r?\n[\t ]*\r?\n/.test(text.slice(i))) break;
      if (text.startsWith("<<~", i)) {
        if (!ticks) break;
        if (quotedOpener < 0) quotedOpener = i;
      }
      if (!ticks && text.startsWith(">>", i)) { i += 2; closed = true; break; }
      if (text.startsWith("```", i)) {
        if (ticks === 0) ticks = 3;
        else if (ticks === 3) ticks = 0;
        i += 3;
      } else if (text[i] === "`" && ticks !== 3) {
        ticks = ticks === 1 ? 0 : 1;
        i++;
      } else i++;
    }
    if (!closed) {
      if (quotedOpener >= 0) i = quotedOpener;
      const raw = text.slice(pos, i);
      unclosed.set(pos, { pos, end: i, raw, sigilName: head[1]!, eventType: "leaf", groups: [raw], unclosed: true });
    }
    opener.lastIndex = Math.max(i, opener.lastIndex);
  }

  const seen   = new Set<number>();
  const events: ParseEvent[] = [];

  for (const scan of scans) {
    const rx       = scan.regex;
    const emitName = scan.canonicalName ?? scan.sigilName;
    for (const m of scanUnmasked(text, rx, mask)) {
      const pos = m.index!;
      const broken = unclosed.get(pos);
      if (broken) {
        // A greedy grammar match can consume the next real call. Resume there, not at its close.
        rx.lastIndex = broken.end;
        continue;
      }
      if (seen.has(pos)) continue;
      if (inHanaBody(pos)) continue;
      if (scan.eventType !== "open" && scan.eventType !== "close" && inBlock(pos)) continue;
      seen.add(pos);
      // The generic catch-all emits the MATCHED sigil-name (group 1), flagged so the builder grades it
      // `missing` (the partial rung); specific scans emit their fixed (alias-erased) name.
      const name = scan.generic ? (m[1] ?? emitName) : emitName;
      const evt: ParseEvent = { pos, end: pos + m[0].length, raw: m[0], sigilName: name, eventType: scan.eventType, groups: [...m] };
      if (scan.generic) evt.generic = true;
      events.push(evt);
    }
  }

  for (const event of unclosed.values()) events.push(event);

  return events.sort((a, b) => a.pos - b.pos || a.end - b.end);
}

// ---------------------------------------------------------------------------
// trailingTextFailures — the graceful floor under the block law
// ---------------------------------------------------------------------------

/**
 * A sigil is a block only when its `>>` ends the line (`\r?\n` or the end of the source) — TW5's own
 * split of `<<m>>` from `<<m>>;abc`. A line that opens on a sigil and leaves text behind reads as a
 * paragraph holding the sigil inline, every byte kept.
 *
 * For a head that rides inline (a link, a citation, a call — loulou, saksi, kahea, …) that IS the
 * reading, and it draws nothing. The floor speaks only for a BLOCK-ONLY head (`lar-flow: block` on its
 * sigil tiddler: the frame marks and the child-slot opener and closer), whose meaning needs its own
 * line: one warning per such sigil, so the text stands rendered AND the author hears about it. The set
 * comes from the grammar, never a list here; a frame mark answers by the `lar-code` its rule carries.
 * The events arrive fence-masked, so a quoted lesson raises nothing.
 */
export function trailingTextFailures(text: string, events: readonly ParseEvent[], sigils: readonly SigilRule[] = GENERATED_SIGILS): ParseFailure[] {
  const blockNames = new Set(sigils.filter((s) => s.flow === "block").map((s) => s.name));
  const blockCodes = sigils.filter((s) => s.flow === "block" && s.code).map((s) => s.code!);
  const blockOnly = (e: ParseEvent): boolean =>
    blockNames.has(e.sigilName) || (e.raw.startsWith("<<^") && blockCodes.some((c) => e.raw.includes(c)));
  const out: ParseFailure[] = [];
  for (const e of events) {
    if (!e.raw.startsWith("<<") || e.raw.includes("\n") || !blockOnly(e)) continue;
    const lineStart = text.lastIndexOf("\n", e.pos - 1) + 1;
    if (!/^[ \t]*$/.test(text.slice(lineStart, e.pos))) continue;
    if (e.end >= text.length || text[e.end] === "\n" || (text[e.end] === "\r" && text[e.end + 1] === "\n")) continue;
    out.push({ pos: e.pos, raw: e.raw, reason: SIGIL_TRAILING_TEXT_CODE, recoveredAs: "repaired", sigilName: e.sigilName });
  }
  return out;
}
