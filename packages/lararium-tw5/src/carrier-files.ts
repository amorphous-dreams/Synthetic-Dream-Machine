/**
 * carrier-files — THE ONE PLACE THAT ANSWERS WHICH FILES ARE CARRIERS.
 *
 * ── READ THE DECLARATION, NEVER THE PATH ─────────────────────────────────────────────────────────
 * The house rules that a carrier declares itself, and twenty-two readers enumerated "the corpus" by
 * hardcoded glob instead — in THREE disagreeing answers: `bags/(star)(star)/(star).mem` alone, that
 * plus a `wikis/` tree holding ZERO carriers, and that plus one `.tid` glob.
 *
 * A real carrier can stand outside the narrow `bags/**​/*.mem` glob — a `.tid` tiddler on its own
 * declares just as validly as a `.mem` under `bags/`. A path-shaped reader misses that carrier or,
 * going the other way, wrongly enrols a file that merely QUOTES a declaration — README.md, correctly
 * NOT a carrier, whose doctype sits inside a code fence as a lesson.
 *
 * A path answers neither case. A declaration answers both.
 *
 * ── TRACKED, NEVER WALKED ────────────────────────────────────────────────────────────────────────
 * The enumeration runs `git ls-files`. Untracked scratch — a half-written draft, a generated
 * artifact, a stray editor backup — is not corpus, and a filesystem walk would enrol it and then
 * fail every per-carrier law on files nobody committed.
 *
 * ── A DECLARATION INSIDE A FENCE DECLARES NOTHING ────────────────────────────────────────────────
 * The spec memes teach the doctype by QUOTING it. Without the fence mask this finder enrols every
 * teaching doc and then fails it for lacking a frame the lesson never claimed. `fence-mask` already
 * holds that law for the framing and edge scanners; it holds it here too, from the same module, so
 * the corpus boundary and the sigil scans cannot drift apart.
 *
 * ── TWO WAYS TO DECLARE, ONE CORPUS ─────────────────────────────────────────────────────────────
 * A carrier declares with a doctype standing on its own line, or with its `type` — a `.tid` field
 * line or the meta block's key. A file carrying neither is undeclared, whatever else it holds, and
 * every per-carrier law reads the whole of what this finder returns.
 */

import { fencedSpans, maskedExec, type MaskSpan, META_OPEN_RE } from "@lararium/memetic-frame";
/**
 * The media type comes from the ONE place that spells it. A hand-spelled constant drifts the moment
 * the real one moves, and a `type` that drifts from it simply stops projecting — no throw, no
 * diagnostic.
 */
import { CARRIER_TYPE } from "@lararium/mesh/carrier-type";

/**
 * Vendored trees that answer to their own house. Each holds its own corpus, its own gates, and its
 * own release cadence; enrolling one here would fail this repo's laws on another repo's files.
 */
export const SUBMODULES: readonly string[] = [
  "VSCode-TW5-Syntax",
  "TiddlyWiki5",
  "mempalace",
  "elyncia",
  "ftls",
];

/**
 * Frozen specimens: files that stand as written on purpose. A fixture pins a grammar version for its
 * own reader (the tree-sitter grammar's specimens), and a holding folder keeps lane logs and notes
 * verbatim until the house reads them, so each one's form marks it frozen, never a straggler (working-procedures, "a `git ls-files '*.mem'` sweep
 * reaches frozen fixtures"). They still declare, so a declaration-only finder enrolled them and every
 * per-carrier law read their older form as drift. A grammar cut leaves them as they stand.
 */
export const FROZEN_SPECIMENS: readonly string[] = [
  "packages/tree-sitter-memetic-wikitext/fixtures/specimens",
];

/** How a file says it carries: a doctype line, or its `type`. */
export type CarrierDeclarationForm = "doctype" | "type-field";

export interface CarrierDeclaration {
  readonly form: CarrierDeclarationForm;
  /** Byte offset of the declaration in the file's text. */
  readonly at: number;
  /** The declaration line, trimmed — enough for a gate to report what it met. */
  readonly text: string;
}

/**
 * ── A QUOTED DECLARATION STANDS INSIDE SOMETHING ELSE'S LINE ─────────────────────────────────────
 * A carrier's declaration OWNS its line. Every one of the 18 files measured quoting the declaration
 * without carrying it embeds it in a line of another language — `const DECL = "<<!DOCTYPE …>>";`,
 * a python `_ENVELOPE_HEAD = """…`, a JSON `"text": "…"`, a `//` comment about the form. The fence
 * mask covers how a TEXT file quotes; this covers how a PROGRAM does, without asking what language
 * any file is written in.
 */
function standsAlone(form: CarrierDeclarationForm, line: string): boolean {
  if (form === "doctype") return /^<<!DOCTYPE\s+type=`memetic-wikitext[^\n>]*>>$/.test(line);
  return ALONE_TYPE_RE.test(line);
}

/**
 * The doctype sigil a carrier opens with. It declares only standing alone on its line: inside a
 * comment it renders as nothing and reaches no reader, so it declares nothing.
 */
const DOCTYPE_RE = /<<!DOCTYPE\s+type=`memetic-wikitext[^\n>]*>>/;

/** A `.tid` field line, where no sigil may precede the fields. */
const TID_TYPE_RE = new RegExp(String.raw`^\s*type\s*:\s*` + CARRIER_TYPE.replace("+", "\\+"), "m");
/** The same fact as a toml key, inside the meta block. */
const TOML_TYPE_RE = new RegExp(String.raw`^\s*type\s*=\s*"` + CARRIER_TYPE.replace("+", "\\+") + `"`, "m");
/** The meta block's opener — the ONE spelling, from `@lararium/memetic-frame`. A LABELLED fence carries slot
 *  identity; a plain ```toml fence does not. The local spelling admitted `\s*` before the newline,
 *  which matches a newline itself: an opener followed by a blank line swallowed the blank into the
 *  match and every offset taken from it shifted by a line. `[ \t]*` cannot. */
/** The type spelling as a WHOLE line, either separator — what `standsAlone` holds a declaration to. */
const ALONE_TYPE_RE = new RegExp(String.raw`^type\s*[:=]\s*"?` + CARRIER_TYPE.replace("+", "\\+") + `"?$`);

/** The line `at` falls on, trimmed. */
function lineAt(text: string, at: number): string {
  const from = text.lastIndexOf("\n", at) + 1;
  const to = text.indexOf("\n", at);
  return text.slice(from, to < 0 ? text.length : to).trim();
}

/**
 * The declaration a text carries, or `null` when it carries none.
 *
 * Path-free by construction — a caller holding bytes from a bag, a stream, or a tiddler gets the
 * same verdict as one holding a file. The verdict rests on the text alone, which is the whole point.
 */
export function declaresCarrier(text: string, spans?: readonly MaskSpan[]): CarrierDeclaration | null {
  const mask = spans ?? fencedSpans(text);
  let best: CarrierDeclaration | null = null;
  const offer = (form: CarrierDeclarationForm, at: number) => {
    const line = lineAt(text, at);
    if (!standsAlone(form, line)) return;
    if (best === null || at < best.at) best = { form, at, text: line };
  };

  const doctype = maskedExec(text, DOCTYPE_RE, mask);
  if (doctype) offer("doctype", doctype.index);

  const tid = maskedExec(text, TID_TYPE_RE, mask);
  if (tid) offer("type-field", tid.index);

  // THE META BLOCK IS STRUCTURE, NOT A QUOTATION. Every carrier writes its coordinates inside a
  // ```toml meta fence, so a mask applied flat would blind the finder to the very block that names
  // the type. The opener rides as a SPAN START — admitted — while a ````-quoted example of a meta
  // block sits in a span's INTERIOR and stays refused.
  // THIS FINDER IS PATH-FREE AND POSITION-FREE: it reads from the opener to EOF when no closer
  // stands, so a carrier mid-write still declares — a different question than `root-meta`'s
  // closed-fence locator (@lararium/tw5/root-meta), which owns CONTENT reads and requires a close.
  const open = maskedExec(text, META_OPEN_RE, mask, true);
  if (open) {
    const span = mask.find((s) => s.start === open.index);
    const body = text.slice(open.index + open[0].length, span ? span.end : text.length);
    const key = TOML_TYPE_RE.exec(body);
    if (key) offer("type-field", open.index + open[0].length + key.index);
  }

  return best;
}

/** Whether a repo-relative path belongs to a vendored tree. */
export function inSubmodule(rel: string): boolean {
  return SUBMODULES.some((s) => rel === s || rel.startsWith(s + "/"));
}

/** Whether a repo-relative path stands under a frozen-specimen dir. */
export function inFrozenSpecimen(rel: string): boolean {
  return FROZEN_SPECIMENS.some((s) => rel === s || rel.startsWith(s + "/"));
}

/**
 * Whether a repo-relative path stands outside this repo's corpus: a vendored tree or a frozen
 * specimen. The ONE path test the finder applies, and the one a gate walking `git ls-files` on its
 * own reuses, so the corpus boundary reads the same everywhere.
 */
export function outsideCorpus(rel: string): boolean {
  return inSubmodule(rel) || inFrozenSpecimen(rel);
}

/** A file that declares, with the declaration it carries. */
export interface CarrierFile extends CarrierDeclaration {
  /** Repo-relative, forward-slashed — the spelling `git ls-files` reports. */
  readonly path: string;
}

/**
 * Every tracked file in `repo` that DECLARES itself a carrier, with the declaration it carries.
 *
 * Ordered as `git ls-files` orders them, so two runs over one tree agree byte for byte and a gate's
 * report reads the same twice.
 */
/**
 * ONE WALK PER TREE PER PROCESS. The enumeration reads every tracked file's bytes; a witness
 * that asks three times pays for three walks, and two corpus laws timed out at five seconds the first
 * time they did. A git working tree does not move under a running gate, so the answer is cached by
 * resolved root. A caller that has changed the tree and needs a fresh read calls `forgetCarrierFiles`.
 */
const WALKED = new Map<string, CarrierFile[]>();

/**
 * WHAT EACH FILE'S BYTES DECLARED, by path, beside the hash of the bytes it was read from. A text declares by its bytes alone, so
 * this answer never goes stale: a fresh walk (`forgetCarrierFiles`) reads and hashes every file, and scans only the moved ones. A file outside the walk leaves.
 */
const DECLARED = new Map<string, { readonly hash: string; readonly declares: CarrierDeclaration | null }>();

/** Drop the cached walk — for a caller that writes carriers and must re-read the tree it changed. */
export function forgetCarrierFiles(repo?: string): void {
  if (repo === undefined) WALKED.clear();
  else for (const key of [...WALKED.keys()]) if (key === repo || key.startsWith(`${repo}\0`)) WALKED.delete(key);
}

/**
 * `under` narrows the walk to one tracked subtree (a git pathspec, `bags` for the house's canon): the same law reads each file,
 * and only the files beneath it pay the read. A whole-tree walk reads hundreds of megabytes a canon reader never asks for, and
 * charged that cost to whichever test asked first (finding hand-gate.test-reads.true, 2026-12-18).
 */
export function readCarrierFiles(repo: string, under?: string): CarrierFile[] {
  const key = under === undefined ? repo : `${repo}\0${under}`;
  const cached = WALKED.get(key);
  if (cached) return cached;

  // THE MODULE STAYS IMPORTABLE WHERE IT CANNOT RUN. `declaresCarrier` reads bytes and holds in every
  // host; only the ENUMERATION needs a git working tree. A static `node:fs` import would pull the
  // filesystem into every browser bundle that reaches this package's index for the reader alone, so
  // the builtins resolve at CALL time and a browser meets the cost only if it asks the impossible.
  const builtin = (globalThis as { process?: { getBuiltinModule?: (id: string) => unknown } }).process?.getBuiltinModule;
  if (!builtin) throw new Error("carrier-files: the corpus enumeration reads a git working tree — Node only");
  const { execFileSync } = builtin("node:child_process") as typeof import("node:child_process");
  const { readFileSync } = builtin("node:fs") as typeof import("node:fs");
  const { join } = builtin("node:path") as typeof import("node:path");
  const { createHash } = builtin("node:crypto") as typeof import("node:crypto");

  const tracked = execFileSync("git", ["ls-files", "-z", ...(under === undefined ? [] : ["--", under])], { cwd: repo, encoding: "utf8", maxBuffer: 1 << 28 })
    .split("\0").filter(Boolean);

  const out: CarrierFile[] = [];
  const met = new Set<string>();
  for (const rel of tracked) {
    // A `.tid` RESTS AS TIDDLYWIKI'S OWN FILE: its header fields frame it, and its `type` names the text beneath, never a carrier's frame.
    if (outsideCorpus(rel) || rel.endsWith(".tid")) continue;
    let bytes: Buffer;
    // A file git tracks may still refuse to read — a symlink to nowhere. Refusing to read is refusing to declare.
    try { bytes = readFileSync(join(repo, rel)); } catch { continue; }
    // THE PREFILTER READS BYTES, AND ONLY A FILE THAT NAMES THE DOCTYPE OR THE TYPE DECODES. Both needles spell in
    // ASCII, and UTF-8 decoding keeps every ASCII byte as itself, so the bytes hold a needle exactly where the text
    // would. The tracked tree carries hundreds of megabytes of maps, scans and fixtures; decoding each to a string to
    // ask one `includes` cost the walk two seconds, charged to whichever corpus law asked first.
    if (!bytes.includes("DOCTYPE") && !bytes.includes(CARRIER_TYPE)) continue;
    const at = join(repo, rel);
    const hash = createHash("sha256").update(bytes).digest("hex");
    met.add(at);
    const told = DECLARED.get(at);
    const d = told?.hash === hash ? told.declares : declaresCarrier(bytes.toString("utf8"));
    if (told?.hash !== hash) DECLARED.set(at, { hash, declares: d });
    if (d) out.push({ path: rel, ...d });
  }
  const beneath = join(repo, under ?? "", "/");
  for (const at of DECLARED.keys()) if (at.startsWith(beneath) && !met.has(at)) DECLARED.delete(at);
  WALKED.set(key, out);
  return out;
}

/**
 * Every carrier's repo-relative path — the shape twenty-two readers wanted from their globs.
 *
 * `repo` defaults to the process working directory so a tool run from the repo root needs no
 * argument; every gate in `tools/` passes its own resolved root. `under` narrows the walk to one tracked subtree.
 */
export function carrierFiles(repo?: string, under?: string): string[] {
  return readCarrierFiles(repo ?? process.cwd(), under).map((c) => c.path);
}
