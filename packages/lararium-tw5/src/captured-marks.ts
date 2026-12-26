/** A replaceable reading of one captured block. Offsets use JS UTF-16 indices, never sender identity. */
import { fencedSpans, inMask } from "@lararium/memetic-frame";
import { collectEvents } from "./meme-ast/index.js";
import { readSigilAttrs } from "./sigil-attrs.js";

export type CapturedMarkKind = "frame" | "persona" | "phase" | "oracle" | "water";
export type CapturedMarkGrade = "clean" | "repaired" | "water";
export interface CapturedMark {
  readonly kind: CapturedMarkKind;
  readonly grade: CapturedMarkGrade;
  readonly grammar: string;
  readonly raw: string;
  readonly start: number;
  readonly end: number;
  readonly value?: string;
}
export interface CapturedMarks { readonly marks: readonly CapturedMark[]; /** UTF-16 units outside recognized marks. */ readonly water: number }

const HOUSE_NAMES = new Set(["Lares", "Ink-Clerk", "Map-Wisp", "Mischief-Muse", "Tide-Caller", "Breach-Watch"]);
const HOUSE_ROLES = new Set([
  "Gatekeeper", "Lorekeeper", "Scryer", "Council", "Muse", "Artificer", "Advocate",
  "Diplomat", "Pedagogue", "Hierophant", "Triage", "Stranger", "Liminal",
]);

/** Names marks without rewriting the input or inferring the sender of the block. */
export function readCapturedMarks(text: string): CapturedMarks {
  const mask = fencedSpans(text);
  const events = collectEvents(text);
  const marks: CapturedMark[] = [];
  const occupied: Array<readonly [number, number]> = [];
  const add = (kind: CapturedMarkKind, grade: CapturedMarkGrade, grammar: string, start: number, end: number, value?: string) => {
    marks.push({ kind, grade, grammar, raw: text.slice(start, end), start, end, ...(value === undefined ? {} : { value }) });
    occupied.push([start, end]);
  };
  for (const event of events) {
    if (event.unclosed) {
      add("water", "water", "unclosed-sigil", event.pos, event.end);
      continue;
    }
    // All sigils occupy their span, including calls outside this reader's vocabulary.
    occupied.push([event.pos, event.end]);
    const head = /^<<~\s*([\w-]+)/.exec(event.raw)?.[1];
    if (head === "lares" || head === "aim" || head === "yield") {
      const legacy = head === "lares" ? /^<<~\s*lares\s+(aim|yield)\b/.exec(event.raw)?.[1] : head;
      if (legacy) add("frame", "clean", head === "lares" ? "lares-vector" : "bare-vector", event.pos, event.end, legacy);
      continue;
    }
    if (head !== "set" && head !== "oracle") continue;
    const attrs = readSigilAttrs(event.raw.slice(head.length + (event.raw.indexOf(head)), -2));
    if (head === "oracle") {
      const attr = attrs.find(a => a.name === "throw");
      const body = event.raw.slice(event.raw.indexOf(head) + head.length, -2);
      const spelling = attr ? body.slice(attr.start, attr.end) : "";
      const complete = /^throw=`↯[1-9][0-9]*\s+✲\s+[⚀⚁⚂⚃⚄⚅]\([1-6]\)\s+⁂:\S+`$/u.test(spelling);
      add("oracle", complete ? "clean" : "repaired", "oracle-throw", event.pos, event.end, attr?.value);
      continue;
    }
    const attr = attrs.find(a => a.name === "lares" || a.name === "hud");
    if (!attr) continue;
    const valid = ["aim", "steer", "yield"].includes(attr.value);
    const spelling = event.raw.slice(event.raw.indexOf(head) + head.length, -2).slice(attr.start, attr.end);
    const canonical = attr.name === "lares" ? /^lares=`(?:aim|steer|yield)`$/ : /^hud="(?:aim|yield)"$/;
    add("frame", valid && canonical.test(spelling) ? "clean" : "repaired", attr.name === "lares" ? "set-lares" : "set-hud", event.pos, event.end, attr.value);
  }
  const free = (start: number, end: number) => !inMask(mask, start) && !occupied.some(([a,b]) => start < b && end > a);
  // Role headers can carry a user-defined pet name; they report a surface, never an identity.
  const voice = /(?:^|\n)[ \t]*(?:\*\*)?([\p{L}\p{N}][\p{L}\p{N}'’_-]*(?:[ \t]+[\p{L}\p{N}'’_-]+)*)[ \t]+\(([^()\n]+)\):(?:\*\*)?/gu;
  for (const m of text.matchAll(voice)) {
    const lead = m[0].startsWith("\n") ? 1 : 0;
    const start = m.index! + lead + (m[0].slice(lead).match(/^[ \t]*/)?.[0].length ?? 0);
    const end = m.index! + m[0].length;
    // A house name or role reads whole; a lone word with a lone Capitalized role may be a
    // custom mask; any other parenthesis before a colon stays prose.
    const house = HOUSE_NAMES.has(m[1]!) || HOUSE_ROLES.has(m[2]!);
    const maskLike = /^\S+$/u.test(m[1]!) && /^\p{Lu}[\p{L}-]*$/u.test(m[2]!);
    if ((house || maskLike) && free(start, end)) add("persona", house ? "clean" : "repaired", "persona-role", start, end, m[1]);
  }
  for (const m of text.matchAll(/(?:^|\n)[ \t]*(?:\*\*)?([\p{L}][\p{L}\p{N}’-]*):/gu)) {
    const start = m.index! + m[0].lastIndexOf(m[1]!);
    const end = m.index! + m[0].length;
    if (HOUSE_NAMES.has(m[1]!) && free(start, end)) add("persona", "repaired", "persona-name", start, end, m[1]);
  }
  for (const m of text.matchAll(/->\s*([✶⏿◇▶↺])/gu)) {
    const start = m.index!, end = start + m[0].length;
    if (free(start, end)) add("phase", "clean", "ooda-ha", start, end, m[1]);
  }
  marks.sort((a,b) => a.start - b.start || a.end - b.end);
  // Water measures every unrecognized code unit, plus explicitly degraded mark spans.
  const recognized = marks.filter(m => m.grade !== "water").reduce((n,m) => n + m.end - m.start, 0);
  return { marks, water: text.length - recognized };
}
