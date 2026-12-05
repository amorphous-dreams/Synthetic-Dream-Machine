// evergreen-boundary — the standing evergreen witness over `packages/*/src` and `tools/`.
//
// THE LAW IT HOLDS (lar:///ha.ka.ba/lares/docs/research/evergreen-sweep-2026, row G37). Code says what IS: a shape
// names itself by its bytes and edges, never by an authored counter; a wall clock never decides; a comment states
// the present. This reads three SEMANTIC SINKS, never bare tokens:
//   version    — an authored version field or numbered format: `schemaVersion`, a `<name>/v<N>` format or preimage
//                string, a minted `<name>/<N>` tag, a `version`/`<word>Version` key held as a number, a
//                `<NAME>_VERSION = <N>` constant;
//   clock      — `Date.now()` or `new Date()` flowing on its statement into an id (a template, a concat, a radix
//                string, an id/nonce/epoch name), a durable record field (a time-named key, quoted or bare, or an
//                ISO-stamped now), or a validity gate (a comparison or subtraction against the reading);
//   narration  — a comment that narrates history (used to, previously, legacy, the old, back-compat, …) or names the
//                lane, wave or slice that built its line (`Wave C`, `slice 2`, `this lane`); the `#` comments of the
//                workflows, the Dockerfile and the root compose files join this corpus.
//   old-shape  — source identifiers, literal readings, or comments that recognize a shape from before a format cut, and a
//                comment or string literal that names an OLDER PEER (an older build, vessel, daemon, pūlama, peer, writer,
//                client or house; a frame, payload or session from an older one) or an EARLIER SHAPE (earlier, previous
//                or pre-cut, with one word between at most): a house runs one revision, so a parse refuses on its own
//                terms and never by the build or the shape that wrote the bytes. A comment or string literal that
//                CARRIES A SHAPE FORWARD reads here too: `predates`, `prior shape`, `pre-face-root`, `founded before`
//                and `from before` each name a thing by the cut it stood on the far side of.
// It reads lines, not a syntax tree, so a sink split across lines escapes it; false green is the tolerable side.
//
// FOUR MORE CLASSES hold the places a past shape lingers after its code burns (each over its own corpus):
//   retired-test    — in tracked tests, a title or an assertion's comment that names the house's own earlier shape
//                     (an old-shape refusal, a retired name, spelling, route, command or env, a no-alias claim), and a
//                     retired-name list;
//   upgrade-delete  — in `packages/*/src`, an `onupgradeneeded` body that deletes stores or rows (`deleteObjectStore`,
//                     a row `.delete(`, `.clear(`), since a present schema creates what it holds and carries no deletions;
//   canon-history   — in live canon (`bags/*/…/{api,mesh,browser,cli}/**/*.mem`, never a record carrier under `docs/`), a
//                     word that narrates the house's past (used to, formerly, legacy, no longer, retired, earlier shape…);
//   canon-dated-history — in the same corpus, a verb of history (landed, burned, retired, cured, …) within 40 characters
//                     of an ISO date: a line that dates the canon's making. A date with a ruling or correction marker
//                     (`RULED`, `ruled`, `ruling`, `CORRECTION`, `CORRECTED`) within 40 characters carries provenance and reads nothing;
//   canon-dated-meta — in the same corpus, a line of the `toml meta` fence that names a date key (`date`, `written`,
//                     a `-date` or `-on` key, `created`, `updated`, `revised`, `proposed`, `revision-note`) or carries an ISO date in any value, an authored date field:
//                     git dates every revision, so an authored date in the meta drifts the way a version field drifts.
// A class whose corpus reads no file fails the run; each class carries a planted red and a lawful control in the self-test.
//
// NAMED EXCEPTIONS. Each names its rule, its file, a substring of the line it allows (never a line number), how many
// lines it allows (`count`, one unless named) and its reason in the present tense. An exception that allows fewer
// lines than it names is STALE and fails the run, so the list never outlives the lines it names, and a new line that
// carries the same substring reads open.
//
// A COUNTED DEBT AGAINST CEILINGS THAT ONLY COME DOWN, one per rule (the `symbol-anchor` shape). A rule over its
// ceiling fails and names every open finding of that rule; a rule under it passes and asks for the ceiling to come
// down; a corpus that reads no file fails, since a zero from no reading proves nothing.
//
// Usage: node tools/evergreen-boundary.mjs [--list] [--root <dir> --ceilings version=N,clock=N,narration=N,old-shape=N,retired-test=N,upgrade-delete=N,canon-history=N,canon-dated-history=N,canon-dated-meta=N --no-exceptions]
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const RULES = ["version", "clock", "narration", "old-shape", "retired-test", "upgrade-delete", "canon-history", "canon-dated-history", "canon-dated-meta"];
/** Today's measured open debt, per rule. RATCHET: each number may only ever come DOWN. */
export const CEILINGS = { version: 0, clock: 44, narration: 0, "old-shape": 0, "retired-test": 0, "upgrade-delete": 0, "canon-history": 0, "canon-dated-history": 0, "canon-dated-meta": 0 };
export const EXCEPTIONS = [
  { rule: "version", file: "packages/lararium-browser/src/browser-vessel-identity.ts", match: "const IDB_VERSION", reason: "IndexedDB's open call takes a numeric version argument; the browser API names it." },
  { rule: "version", file: "tools/domain-registry-witness.test.mjs", match: "const names = ['lar-planted-versioned/v1'", reason: "The domain witness's self-test plants versioned domain literals in a scratch fixture to prove the witness refuses each by name." },
  { rule: "clock", file: "packages/lararium-tw5/src/wiki-draft-handlers.ts", match: "const cutoffMs =", reason: "The prune-stale report lists idle drafts for a person to read; the clock picks what the report shows, never what leaves, since nothing here prunes (operator ruling 2026-10-18)." },
  { rule: "clock", file: "packages/lararium-tw5/src/wiki-draft-handlers.ts", match: "const daysIdle =", reason: "The prune-stale report shows each draft's idle days to a person; the reading decides nothing (operator ruling 2026-10-18)." },
  { rule: "clock", file: "packages/lararium-tw5/src/verb-dispatcher.ts", match: "export const callHostNow = (): string => new Date().toISOString();", reason: "The call host's one clock seam: a carrier's `takes/time needs/always` arg left unnamed reads it once as testimony of when the act happened (the oracle's `at`), handed to the core through CallSource.now; the core reads no clock and the time decides nothing." },
  { rule: "clock", file: "packages/lares-cli/src/commands/oracle-cmd.ts", match: "const plan = oraclePlan(args, new Date().toISOString());", reason: "The oracle cast's clock seam at the CLI edge: the command reads the time of the cast once and hands it to the verb, whose core reads no clock (operator ruling 2026-11-20, the oracle designs); the time records when the act happened and decides nothing." },
  { rule: "clock", file: "packages/lararium-tw5/src/widgets/action-oracle-cast.ts", match: "oracleCastFor(this.castCoins, this.castCaster, new Date().toISOString())", reason: "The oracle cast's clock seam at the widget edge: the action reads the time of the cast once when it fires and hands it to the core, which reads no clock (operator ruling 2026-11-20, the oracle designs); the time records when the act happened and decides nothing." },
  { rule: "clock", file: "packages/lararium-mesh/src/boot-wait.ts", match: "const now = ports.now ?? (() => Date.now());", reason: "The boot wait's one clock seam: a step's measured span annotates its landing line and decides nothing; the pacing figures ride the pace seam, and a step lands when its own work answers." },
  { rule: "clock", file: "packages/lararium-node/src/temp-layer.ts", match: "now: () => Date.now()", reason: "The temp layer's one clock seam: age expiry and the orphan settle window measure a file's age against wall time, the clock decides only when a settled file moves to the trash, and every housekeeping run reads it here alone." },
  { rule: "clock", file: "packages/lares-cli/src/keep-sessions.ts", match: "now: () => Date.now()", reason: "The session mirror's one clock seam: a transcript mirrors once its file has rested idle, so a live session never copies mid-write; the reading picks when a copy happens, never what a record holds or names." },
  { rule: "clock", file: "tools/browser-ci-join.mjs", match: "Date.now() >= deadline", reason: "The join reader bounds only its own wait for a host response." },
  { rule: "clock", file: "tools/browser-ci-smoke.mjs", match: "Date.now() < deadline", count: 4, reason: "The smoke runner's four polls each bound only its own wait on the browser it drives." },
  { rule: "clock", file: "tools/browser-ci-smoke.mjs", match: "Date.now() > graceEnd", reason: "The smoke runner bounds only its own connection status poll." },
  { rule: "clock", file: "tools/browser-weld-witness.test.mjs", match: "Date.now() < until", reason: "The test bounds only its own wait for a predicate." },
  { rule: "clock", file: "tools/browser-weld/c4-served-anchor-control.mjs", match: "Date.now() < until", reason: "The control bounds only its own wait for browser source records." },
  { rule: "clock", file: "tools/browser-weld/leaf-continuity.mjs", match: "Date.now() < until", reason: "The browser probe bounds only its own wait for a predicate." },
  { rule: "clock", file: "tools/held-out-steps.mjs", match: "const left = deadline - Date.now()", reason: "The runner computes only its own child process timeout." },
  { rule: "clock", file: "tools/held-out-steps.test.mjs", match: "Date.now() - started <", count: 2, reason: "The two timeout tests each measure only their own completion time." },
  { rule: "clock", file: "tools/seat-walls.test.mjs", match: "Date.now() - t0 < 2000", reason: "The run-bound test measures only its own completion time." },
  { rule: "clock", file: "tools/seat-walls.test.mjs", match: "Date.now() - t0 < 3000", count: 2, reason: "The two pipe-holder tests each measure only their own completion time against the drain bound." },
  { rule: "clock", file: "tools/wait-receipt.test.mjs", match: "Date.now() - t0 < 900", reason: "The silence-bound test measures only its own completion time." },
  { rule: "clock", file: "tools/wait-receipt.test.mjs", match: "const took = Date.now() - t0", reason: "The forged-claim test measures only its own completion time against the cap." },
  { rule: "clock", file: "tools/forge-launch.mjs", match: "return Date.now() - (await stat(path)).mtimeMs;", reason: "The mirror lock reads its own file's age to pace a stale-holder check; the age picks when a peer re-reads the owner record, and the pid probe and the owner record decide who holds." },
  { rule: "clock", file: "tools/forge-launch.mjs", match: "if (Date.now() >= deadline) throw", reason: "The mirror lock bounds only its own wait for a peer's short git act; the bound names the refusal and decides nothing about who holds the lock." },
  { rule: "clock", file: "packages/lares-cli/src/wave-step-in.ts", match: "const since = new Date().toISOString();", reason: "The step-in testimony annotates when a hand took the wave's lock for a reader; the lock itself carries the truth and the stamp decides nothing." },
  { rule: "clock", file: "packages/lararium-tw5/src/wiki-mint-handlers.ts", match: "const updatedAt = new Date().toISOString();", reason: "The minted catalog row annotates its own `updated-at` for a reader; no reader orders or expires by it, and the row's identity rides its title." },
  { rule: "retired-test", file: "packages/lares-cli/tests/residue-title-guard.test.ts", match: "const retired = [", reason: "The title guard must name the retired segment as the search needle that proves no tracked file carries it; the literal rides assembled so the guard never matches itself." },
  { rule: "retired-test", file: "packages/lararium-memetic-frame/tests/verdict.test.ts", match: "const retired: Record<string, string> = {", reason: "The frame verdict suite feeds malformed heads that a reader meets as foreign bytes; the record names input bytes." },
  { rule: "canon-history", file: "bags/lararium/ha.ka.ba/lararium/api/action-handler.mem", match: "retired", count: 5, reason: "DROP leaves a bag retired: the bag-retired disposition at <bag>/ledger/residency/retired (effect-record.ts RETIRED_EVENT_ID) names a present state the code reads, never history." },
  { rule: "canon-history", file: "bags/lares/ha.ka.ba/lares/api/pono/wild-bytes.mem", match: "rules no back-compat and no shims", reason: "This law line states the alpha-line ruling and names the compatibility readings it bans." },
  { rule: "canon-history", file: "bags/lares/ha.ka.ba/lares/api/pono/working-procedures.mem", match: "Build new, then retire.", reason: "This law line names the reserved retired term it governs." },
  { rule: "canon-history", file: "bags/lares/ha.ka.ba/lares/api/pono/working-procedures.mem", match: "Evergreen, with no old shapes", reason: "This law line names the history words it bans." },
  { rule: "canon-history", file: "bags/lares/ha.ka.ba/lares/api/pono/working-procedures.mem", match: "lives for one commit", reason: "This law line states the one-commit refusal it permits." },
  { rule: "canon-history", file: "bags/lares/ha.ka.ba/lares/api/pono/working-procedures.mem", match: "Recursive o-takiage", reason: "This law line names the retired-name lists it bans." },
  { rule: "canon-history", file: "bags/lares/ha.ka.ba/lares/api/pono/dreamdom-port-contract.mem", match: "a retired bag or a refused title", reason: "A retired bag names the present bag-retired disposition the island's family precheck refuses (effect-record.ts RETIRED_EVENT_ID), never history." },
  { rule: "canon-history", file: "bags/lares/ha.ka.ba/lares/cli/problems.mem", match: "retired-trailer", reason: "The problem table names the live `retired-trailer` frame-problem code the checker emits (memetic-frame check.ts and span.ts, tw5 ingest-gate.ts)." },
  { rule: "canon-dated-meta", file: "bags/lares/ha.ka.ba/lares/api/pono/memetic-wikitext.mem", match: "date", reason: "The submittable spec projects to an RFC I-D whose kramdown-rfc2629 front matter requires a date; weave's I-D profile reads this key (packages/lararium-tw5/src/weave/index.ts requiredMeta)." },
  { rule: "canon-dated-meta", file: "bags/lares/ha.ka.ba/lares/api/pono/memetic-wikitext-framing.mem", match: "date", reason: "The submittable framing spec projects to an RFC I-D whose kramdown-rfc2629 front matter requires a date; weave's I-D profile reads this key (packages/lararium-tw5/src/weave/index.ts requiredMeta)." },
];
const REPO = fileURLToPath(new URL("../", import.meta.url));
const SOURCE = /\.(?:ts|mts|cts|js|mjs|cjs|sh|py)$/;
const WITNESS_FILES = new Set([
  "tools/evergreen-boundary.mjs", "tools/evergreen-boundary-witness.sh", "tools/evergreen-boundary.test.mjs",
]); // The witness carries its own planted patterns.
const NARRATION = /\b(?:used to|previously|formerly|legacy|no longer|back-compat|backcompat|backward compat|deprecated|historically|the fix|the old|was (?:renamed|moved|replaced)|once (?:sat|lived|stood))\b/i;
// A comment that names the lane, wave or slice that built a line narrates its making; the code states what IS.
const LANE_NARRATION = /\b(?:Wave [A-D]|[Ss]lice \d+|[Tt]his lane)\b/;
const FORMAT = /(?:[a-z][\w.-]*|\})\/v(?:\d+|\$\{[^}]+\})(?![\w.])/;
// A minted tag that ends in a bare number: a whole literal, one hyphen-joined lowercase name, one slash, digits.
// A path, a url, a date or a ratio carries more slashes, a scheme, or no hyphen-joined name, and reads nothing.
const NUMBERED_TAG = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)+\/\d+$/;
const VERSION_CONST = /\b[A-Z][A-Z0-9_]*VERSION\s*=\s*(?:0x[\da-fA-F]+|\d)/;
const CLOCK = /(?:\bDate\.now\s*\(\s*\)|\bnew\s+Date\s*\()/;
const FIELD = /(?:\b[A-Za-z_$][\w$]*(?:At|Time|time|timestamp|Timestamp|ts|stamp|Stamp|date|Date)|\bts|["'][\w-]*(?:-at|-time|-ts|-stamp|-date|At|Time|timestamp|Timestamp)["'])\s*:/;
const ID_NAME = /\b(?:[A-Za-z_$][\w$]*)?(?:id|Id|ID|nonce|Nonce|epoch|Epoch)\s*=(?!=)/;
const OLD_SHAPE_NAME = /\b(?:Legacy\w*Refus\w*|OldShape\w*|oldShape\w*|refuseLegacy\w*)\b/;
const OLD_SHAPE_LITERAL = /^["']old-shape(?:-inception)?["']$/;
const OLD_SHAPE_COMMENT = /retired (?:spelling|shape|layout|name)|falls? back to the retired|tolerates every grammar/i;
// An older PEER, never an older run, version or runtime: the nouns name who wrote the bytes, so an older Node, an IndexedDB
// store's older version and a run still in flight read nothing.
const EARLIER_SHAPE = /\b(?:earlier|previous|pre-cut(?:over)?)[- ](?:[a-z]+ )?shapes?\b/i;
// The carry-forward words: each names a row, a face or a record by a cut it stood on the far side of. An order of acts
// inside one run says `precedes`, `before` or `while`, and reads nothing.
const CARRIED_FORWARD = /\bpredat(?:es?|ed|ing)\b|\bprior shapes?\b|\bpre-face-root\b|\bfounded before\b|\bfrom before\b/i;
const OLDER_PEER = /\bolder (?:(?:daemon|vessel|node|pūlama|pulama|peer) )?(?:builds?|vessels?|daemons?|peers?|pūlamas?|pulamas?|writers?|clients?|houses?|key holders?)\b|\b(?:frames?|payloads?|sessions?) from (?:an? )?older\b/i;

// `statement` has its string literals blanked, so a clock named inside a string reads nothing; `keyed` keeps them,
// so a quoted record key (`"requested-at":`) still names its field.
function clockSink(statement, keyed = statement) {
  if (/\b(?:now|clock)\s*=\s*Date\.now\b(?!\s*\()/.test(statement)) return true; // a Date.now default parameter hands the clock to a decision
  if (!CLOCK.test(statement)) return false;
  if (FIELD.test(keyed) || /\bDate\.now\s*\(\s*\)\s*\.toString\s*\(\s*\d+\s*\)/.test(statement)) return true;
  if (/\bnew\s+Date\s*\(\s*\)\s*\.toISOString\s*\(/.test(statement)) return true;
  if (/\bDate\.now\s*\(\s*\)\s*(?:[<>]=?|[-])|(?:[<>]=?|[-])\s*\bDate\.now\s*\(\s*\)/.test(statement)) return true;
  if (/\bnew\s+Date\s*\([^)]*\)\s*(?:[<>]=?|[-])/.test(statement)) return true;
  if (ID_NAME.test(statement) || /[`][^`]*\$\{[^}]*\bDate\.now\s*\(/s.test(keyed)) return true;
  return false;
}

export function scanText(rel, text) {
  const findings = [];
  const seen = new Set();
  const add = (finding) => { const key = `${finding.rule}:${finding.line}`; if (!seen.has(key)) { seen.add(key); findings.push(finding); } };
  const lines = text.split(/\r?\n/);
  let block = false;
  // A statement that breaks after `=`, `:`, `(`, `??` or `||` carries its head into the next line's clock read, so
  // `const id =` over a clock on the line below still names its sink.
  let carry = { clock: "", keyed: "" };
  for (let index = 0; index < lines.length; index++) {
    const raw = lines[index];
    let code = "", comments = "", quote = "", escaped = false;
    for (let i = 0; i < raw.length; i++) {
      const c = raw[i], next = raw[i + 1];
      if (block) {
        comments += c;
        if (c === "*" && next === "/") { comments += next; i++; block = false; }
      } else if (quote) {
        code += c;
        if (escaped) escaped = false;
        else if (c === "\\") escaped = true;
        else if (c === quote) quote = "";
      } else if (c === '"' || c === "'" || c === "`") { quote = c; code += c; }
      else if ((c === "/" && next === "/") || (/\.(?:sh|py)$/.test(rel) && c === "#")) { comments += raw.slice(i); break; }
      else if (c === "/" && next === "*") { block = true; comments += "/*"; i++; }
      else code += c;
    }
    const finding = (rule) => ({ rule, file: rel, line: index + 1, text: raw.trim() });
    if (NARRATION.test(comments) || LANE_NARRATION.test(comments)) add(finding("narration"));
    if (/\.(?:sh|py)$/.test(rel)) { if (clockSink(code)) add(finding("clock")); continue; }
    const literals = code.match(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g) ?? [];
    const names = code.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g, "\"\"");
    if (OLD_SHAPE_NAME.test(names) || literals.some(literal => OLD_SHAPE_LITERAL.test(literal) || OLDER_PEER.test(literal) || EARLIER_SHAPE.test(literal) || CARRIED_FORWARD.test(literal)) || OLD_SHAPE_COMMENT.test(comments) || OLDER_PEER.test(comments) || EARLIER_SHAPE.test(comments) || CARRIED_FORWARD.test(comments)) add(finding("old-shape"));
    if (/\bschemaVersion\b/.test(names) || /["']schemaVersion["']\s*:/.test(code) || /\[\s*["']schemaVersion["']\s*\]/.test(code) || /\b(?:version|[A-Za-z_$][\w$]*Version)\s*\??\s*:\s*(?:\d[\d_]*\b|number\b)/.test(names) || VERSION_CONST.test(names) || literals.some(literal => FORMAT.test(literal.slice(1, -1)) || NUMBERED_TAG.test(literal.slice(1, -1)))) add(finding("version"));
    const clockCode = code.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, "\"\"");
    if (clockSink(`${carry.clock} ${clockCode}`, `${carry.keyed} ${code}`)) add(finding("clock"));
    carry = /(?:[=:(]|\?\?|\|\|)\s*$/.test(code) ? { clock: clockCode, keyed: code } : { clock: "", keyed: "" };
  }
  return findings.sort((a, b) => a.line - b.line || RULES.indexOf(a.rule) - RULES.indexOf(b.rule));
}

const RETIRED_PHRASE = /(?<![-\w])(?:old[- ]shape|earlier[- ]shape|retired (?:name|spelling|route|command|env|verb|alias|door)s?|old[ -](?:spelling|route|env|alias|command|verb)s?|no alias|legacy (?:name|spelling|route|env|alias|command|verb)s?)\b/i;
const RETIRED_LIST = /\b(?:const|let|var)\s+\w*(?:RETIRED|Retired|retired)\w*\s*(?::[^=]+)?=\s*(?:\[|new Set\(|\{)/;
const TEST_TITLE = /^\s*(?:(?:test|it|describe)(?:\.\w+)*\s*\(\s*["'`]|def test_)/;
const CANON_WORDS = /(?<![-\w])(?:used to|previously|formerly|legacy|no longer|back-compat|backcompat|retired|earlier shape|old shape|pre-cutover|migration path|was (?:renamed|moved|replaced)|once (?:sat|lived|stood))\b/i;

/** Tracked tests that name the house's own earlier shape: a title, an assertion's comment, or a retired-name list. */
export function scanTestText(rel, text) {
  const findings = [];
  text.split(/\r?\n/).forEach((raw, index) => {
    const comment = /(?:\/\/|#)(.*)$/.exec(raw)?.[1] ?? "";
    const hit = (TEST_TITLE.test(raw) && RETIRED_PHRASE.test(raw))
      || (/\b(?:expect|assert)\b/.test(raw) && RETIRED_PHRASE.test(comment))
      || RETIRED_LIST.test(raw);
    if (hit) findings.push({ rule: "retired-test", file: rel, line: index + 1, text: raw.trim() });
  });
  return findings;
}

const UPGRADE_DELETE = /\bdeleteObjectStore\s*\(|\.delete\s*\(|\.clear\s*\(/;
/** The deleting lines inside each `onupgradeneeded` body (the brace-matched block after the token). */
export function scanUpgradeText(rel, text) {
  const findings = [];
  if (!/onupgradeneeded|["']upgradeneeded["']/.test(text)) return findings;
  let depth = 0, inside = false, opened = false;
  text.split(/\r?\n/).forEach((raw, index) => {
    const code = raw.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g, '""').replace(/\/\/.*$/, "");
    if (!inside && /onupgradeneeded|upgradeneeded/.test(raw)) { inside = true; opened = false; depth = 0; }
    if (!inside) return;
    if ((opened || code.includes("{")) && UPGRADE_DELETE.test(code)) findings.push({ rule: "upgrade-delete", file: rel, line: index + 1, text: raw.trim() });
    for (const c of code) {
      if (c === "{") { depth++; opened = true; }
      else if (c === "}") { depth--; if (opened && depth <= 0) { inside = false; break; } }
    }
  });
  return findings;
}

// A verb of the house's history within 40 characters of an ISO date: a line that dates a landing, a burn or a cure
// narrates the making of the canon. THE MARKER EXEMPTION: a date with a ruling or correction marker within 40
// characters of it (`PROVENANCE_MARK`: `RULED`, `ruled`, `ruling`, `CORRECTION`, `CORRECTED`) dates a decision or a
// correction, which is provenance, so it reads nothing whatever verb sits beside it. Each date reads alone: a marker
// near one date never covers another date on the same line.
const HISTORY_VERB = "(?:landed|burned|burnt|retired|removed|died|cured|shipped|renamed|replaced|dropped|deleted|collapsed|was|were|went|became)";
const ISO_DATE = /20\d\d-\d\d(?:-\d\d)?/g;
const VERB_BEFORE = new RegExp(`\\b${HISTORY_VERB}\\b.{0,40}$`, "i");
const VERB_AFTER = new RegExp(`^.{0,40}\\b${HISTORY_VERB}\\b`, "i");
const PROVENANCE_MARK = /\b(?:RULED|[Rr]uled|[Rr]uling|CORRECTION|CORRECTED)\b/;
/** Whether one line dates a piece of the house's history: some date with a history verb beside it and no marker. */
export function datesHistory(raw) {
  for (const m of raw.matchAll(ISO_DATE)) {
    const start = m.index, end = start + m[0].length;
    const verb = VERB_BEFORE.test(raw.slice(Math.max(0, start - 60), start)) || VERB_AFTER.test(raw.slice(end, end + 60));
    if (verb && !PROVENANCE_MARK.test(raw.slice(Math.max(0, start - 40), end + 40))) return true;
  }
  return false;
}
/** Live canon lines that date a piece of the house's history. */
export function scanCanonDatedText(rel, text) {
  const findings = [];
  text.split(/\r?\n/).forEach((raw, index) => {
    if (datesHistory(raw)) findings.push({ rule: "canon-dated-history", file: rel, line: index + 1, text: raw.trim() });
  });
  return findings;
}

// A meta date key: a bare `date`, `written`, `created`, `updated`, `revised` or `proposed`, or any key ending `-date`
// or `-on` (`status-date`, `revised-on`, `proposed-on`).
// The `revision-note` key reads too, and an ISO date in ANY meta value reads whatever key carries it.
const META_DATE_KEY = /^\s*(?:date|written|created|updated|revised|proposed|revision-note|[a-z][\w-]*-(?:date|on))\s*=/i;
const META_ISO_DATE = /^\s*[\w-]+\s*=.*20\d\d-\d\d(?:-\d\d)?/;
/** Live canon `toml meta` lines that carry an authored date field. */
export function scanCanonMetaText(rel, text) {
  const findings = [];
  let inMeta = false;
  text.split(/\r?\n/).forEach((raw, index) => {
    if (!inMeta) { if (/^```toml meta\s*$/.test(raw)) inMeta = true; return; }
    if (/^```\s*$/.test(raw)) { inMeta = false; return; }
    if (META_DATE_KEY.test(raw) || META_ISO_DATE.test(raw)) findings.push({ rule: "canon-dated-meta", file: rel, line: index + 1, text: raw.trim() });
  });
  return findings;
}

/** Live canon lines that narrate the house's past. */
export function scanCanonText(rel, text) {
  const findings = [];
  text.split(/\r?\n/).forEach((raw, index) => {
    if (CANON_WORDS.test(raw)) findings.push({ rule: "canon-history", file: rel, line: index + 1, text: raw.trim() });
  });
  return findings;
}

// Each exception allows exactly `count` findings (one unless it says more), so a new line that happens to carry the
// same substring reads open; an exception that allows fewer than it names is stale, like one that allows none.
export function classify(findings, exceptions) {
  const open = [], excepted = [], stale = [];
  const used = exceptions.map(() => 0);
  for (const finding of findings) {
    const i = exceptions.findIndex((e, n) => e.rule === finding.rule && e.file === finding.file && e.match && finding.text.includes(e.match)
      && e.reason?.trim() && used[n] < (e.count ?? 1));
    if (i >= 0) { used[i]++; excepted.push(finding); } else open.push(finding);
  }
  exceptions.forEach((e, n) => { if (used[n] !== (e.count ?? 1) || !e.reason?.trim() || !e.match) stale.push(e); });
  return { open, excepted, stale };
}
const BUILT = /(?:^|\/)(?:dist|node_modules)\//;
function eligible(rel) {
  return SOURCE.test(rel) && !BUILT.test(rel) && !WITNESS_FILES.has(rel) && (/^packages\/[^/]+\/src\//.test(rel) || /^tools\//.test(rel));
}
/** Workflow, Dockerfile and compose files: their `#` comments join the narration corpus, never the version or clock reads. */
export function isConfigFile(rel) {
  return /^\.github\/workflows\/[^/]+\.ya?ml$/.test(rel) || (/^Dockerfile[^/]*$/.test(rel) && !/\.dockerignore$/.test(rel)) || /^docker-compose[^/]*\.ya?ml$/.test(rel);
}
/** A config file's narrating comments: a `#` at the line's start or after a space opens the comment. */
export function scanConfigText(rel, text) {
  const findings = [];
  text.split(/\r?\n/).forEach((raw, index) => {
    const comment = /(?:^|\s)#(.*)$/.exec(raw)?.[1] ?? "";
    if (NARRATION.test(comment) || LANE_NARRATION.test(comment)) findings.push({ rule: "narration", file: rel, line: index + 1, text: raw.trim() });
  });
  return findings;
}
/** Tracked tests: package tests, the e2e tree, the tool self-tests and the Python test scripts. */
function isTestFile(rel) {
  return SOURCE.test(rel) && !BUILT.test(rel) && !WITNESS_FILES.has(rel)
    && (/^packages\/[^/]+\/tests?\//.test(rel) || /^tests\//.test(rel) || /^tools\/.*\.test\.[a-z]+$/.test(rel) || /^packages\/[^/]+\/scripts\/test_[^/]*\.py$/.test(rel));
}
function isUpgradeFile(rel) { return /\.(?:ts|mts|js|mjs)$/.test(rel) && !BUILT.test(rel) && /^packages\/[^/]+\/src\//.test(rel); }
/** Live canon: a `.mem` under a bag's `api`, `mesh`, `browser` or `cli` directory; `docs/` and every other directory hold record carriers. */
function isCanonFile(rel) { return /^bags\/[^/]+\/[^/]+\/[^/]+\/(?:.*\/)?(?:api|mesh|browser|cli)\/(?:.*\/)?[^/]+\.mem$/.test(rel) && !/\/docs\//.test(rel); }
const CLASSES = {
  "old-shape": { has: eligible, scan: () => [] },
  "retired-test": { has: isTestFile, scan: scanTestText },
  "upgrade-delete": { has: isUpgradeFile, scan: scanUpgradeText },
  "canon-history": { has: isCanonFile, scan: scanCanonText },
  "canon-dated-history": { has: isCanonFile, scan: scanCanonDatedText },
  "canon-dated-meta": { has: isCanonFile, scan: scanCanonMetaText },
};
function walkFiles(root, dir = root) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "dist" || entry.name === "node_modules" || entry.name === ".git") continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(root, path));
    else if (entry.isFile()) out.push(relative(root, path).replaceAll("\\", "/"));
  }
  return out;
}
/** Every finding the file earns, from each scanner whose corpus holds it. */
export function scanAll(rel, text) {
  return [
    ...(eligible(rel) ? scanText(rel, text) : []),
    ...(isConfigFile(rel) ? scanConfigText(rel, text) : []),
    ...Object.values(CLASSES).flatMap(c => (c.has(rel) ? c.scan(rel, text) : [])),
  ];
}
/** The new classes whose corpus holds no file among `all`: a zero from a class that read nothing proves nothing. */
export function blindClasses(all) {
  return Object.keys(CLASSES).filter(rule => !all.some(CLASSES[rule].has));
}
function tracked(root, fixture) {
  return (fixture ? walkFiles(root) : execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8" }).split("\0").filter(Boolean)).sort();
}
function main(args) {
  let root = REPO, fixture = false, ceilings = CEILINGS, exceptions = EXCEPTIONS, list = false;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--root") { root = resolve(args[++i]); fixture = true; }
    else if (args[i] === "--ceilings") { ceilings = Object.fromEntries(args[++i].split(",").map(part => part.split("=").map((v, n) => n ? Number(v) : v))); }
    else if (args[i] === "--no-exceptions") exceptions = [];
    else if (args[i] === "--list") list = true;
    else throw new Error(`unknown argument: ${args[i]}`);
  }
  const all = tracked(root, fixture);
  const cap = (rule) => ceilings[rule] ?? 0;
  const sourceFiles = all.filter((rel) => eligible(rel) || isConfigFile(rel));
  const classFiles = Object.fromEntries(Object.entries(CLASSES).map(([rule, c]) => [rule, all.filter(c.has)]));
  const read = (rel) => readFileSync(join(root, rel), "utf8");
  const findings = [...new Set([...sourceFiles, ...Object.values(classFiles).flat()])].flatMap(rel => scanAll(rel, read(rel)));
  const { open, excepted, stale } = classify(findings, exceptions);
  const count = (items, rule) => items.filter(f => f.rule === rule).length;
  const files = new Set([...sourceFiles, ...Object.values(classFiles).flat()]);
  console.log(`[evergreen-boundary] ${files.size} file(s) read · ${RULES.map(rule => `${rule} ${count(open, rule)}/${cap(rule)} · ${rule}-excepted ${count(excepted, rule)}`).join(" · ")}`);
  if (!files.size) { console.error("the corpus read nothing"); return 1; }
  // A zero from no reading proves nothing: in the real tree every class reads its own corpus.
  const blind = fixture ? [] : blindClasses(all);
  if (blind.length) { console.error(`the corpus of ${blind.join(", ")} read nothing`); return 1; }
  if (stale.length) { for (const e of stale) console.error(`stale or invalid exception: ${e.rule} ${e.file} ${e.match}`); return 1; }
  const over = RULES.filter(rule => count(open, rule) > cap(rule));
  if (list || over.length) for (const f of open) if (list || over.includes(f.rule)) console.log(`${f.rule.padEnd(14)} ${f.file}:${f.line}  ${f.text}`);
  if (over.length) return 1;
  const under = RULES.filter(rule => count(open, rule) < cap(rule));
  if (under.length) console.log(`Lower CEILINGS in tools/evergreen-boundary.mjs: ${under.join(", ")}`);
  return 0;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { process.exitCode = main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 1; }
}
