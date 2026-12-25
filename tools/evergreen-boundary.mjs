// evergreen-boundary — the standing evergreen witness over `packages/*/src` and `tools/`.
//
// THE LAW IT HOLDS (lar:///ha.ka.ba/lares/docs/research/evergreen-sweep-2026, record G37). Code says what IS: a shape
// names itself by its bytes and edges, never by an authored counter; a wall clock never decides; a comment states
// the present. This reads three SEMANTIC SINKS, never bare tokens:
//   version    — an authored version field or numbered format: `schemaVersion`, a `<name>/v<N>` format or preimage
//                string, a minted `<name>/<N>` tag, a `version`/`<word>Version` key held as a number, a
//                `<NAME>_VERSION = <N>` constant;
//   clock-decides — `Date.now()` or `new Date()` flowing on its statement into an id (a template, a concat, a radix
//                string, an id/nonce/epoch name), a validity gate (a comparison or subtraction against the reading)
//                or a clock handed to a keyed reader. The ceiling only falls, toward the sites that truly decide.
//   clock-witness — the same clock written as a stamp into a durable record field (a time-named key, quoted or bare,
//                or an ISO-stamped now) or held as a seam the caller reads once. A witness stamp testifies and the report
//                counts it, uncapped; a reader that starts deciding by it reads `clock-decides` and goes red.
//   clock-timer — a timer site (`setTimeout(`, `setInterval(`, `AbortSignal.timeout(`, `scheduler.wait(`, a `.timeout(` call) in
//                `packages/*/src` or `tools/` source, never a test: a timer can end, gate or pace work as a clock read does.
//                Each site names its pattern (H E D C P S T of design/clockless) in a `clockless: <letter> — <reason>` comment
//                on its own line or the line before; a marked site counts under `clock-timer-marked` and an unmarked one
//                reads under the ceiling, which only falls toward zero;
//   clock-age  — an age that chooses: a file's time or `performance.now()` compared by size, or a sort by a file's time or a
//                `created` stamp (the newest wins). Whoever sets a clock or touches a file then picks the answer.
//   clock-count — a deadline dressed as a count: a loop bounded by a number that sleeps between its looks, so looks times
//                pause ends the wait. The `clockless:` mark vouches for its timer, never for the giving up.
//   clock-compare — a clock reading, followed through local bindings into a choosing comparison or subtraction.
//   clock-gives-up — a timer ending read by a decision, or a timer callback that kills a process.
//   clock-field-age — wall time or elapsed wall time stored in an age/touch field.
//   test-limit — in tracked tests, a time limit on a test or a hook. The runner seats none (tools/vitest-still-running.mjs): a
//                slow machine would turn a sound test red. A test ends by its own event, or by the end of whoever owes that event.
//   clock-bound — a `timeout:` handed to a child or a call, or an awaited `delay(`/`sleep(`/`pause(` of a literal span. A child
//                ends when its own work ends; a caller that must not hang abandons it by a cause it owns. A `timeout` field a
//                harness demands, on its own line or the line before a `clockless: H — <the harness decides>` comment, counts
//                under `clock-harness` and never caps.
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
// Most reads scan lines; the clock-flow reads parse source and track bindings within lexical scopes.
//
//   retired-name — a name the operator ruled out, anywhere in tracked source, tests, hooks, plugin tiddlers or a sprite's shrine: an identifier, a string
//                or a comment. `RETIRED_NAMES` lists each with the names that stand and the ruling; the ruling's own address may be cited.
//
//   retired-home — a tracked file under a bag folder the house no longer reads (`RETIRED_HOMES`).
//
// MORE CLASSES hold the places a past shape lingers after its code burns (each over its own corpus):
//   retired-test    — in tracked tests, a title or an assertion's comment that names the house's own earlier shape
//                     (an old-shape refusal, a retired name, spelling, route, command or env, a no-alias claim), and a
//                     retired-name list;
//   upgrade-delete  — in `packages/*/src`, an `onupgradeneeded` body that deletes stores or records (`deleteObjectStore`,
//                     a record `.delete(`, `.clear(`), since a present schema creates what it holds and carries no deletions;
//   canon-history   — in live canon (`bags/*/…/{api,mesh,browser,cli}/**/*.mem`, never a record carrier under `docs/`), a
//                     word that narrates the house's past (used to, formerly, legacy, no longer, retired, earlier shape…);
//   canon-dated-history — in the same corpus, a verb of history (landed, burned, retired, cured, …) within 40 characters
//                     of an ISO date: a line that dates the canon's making. A date with a ruling or correction marker
//                     (`RULED`, `ruled`, `ruling`, `CORRECTION`, `CORRECTED`) within 40 characters carries provenance and reads nothing;
//   canon-dated-meta — in the same corpus, a line of the `toml meta` fence that names a date key (`date`, `written`,
//                     a `-date` or `-on` key, `created`, `updated`, `revised`, `proposed`, `revision-note`) or carries an ISO date in any value, an authored date field:
//                     git dates every revision, so an authored date in the meta drifts the way a version field drifts;
//   canon-narration — in the evergreen canon (`bags/*/…/api/**/*.mem` alone; a `docs/` tree carries history, research and
//                     sketches), a phrase that tells how the house came to stand: the old era or road, an earlier or
//                     former thing, a thing in another's place, a thing that replaces a named one, a thing burned, folded,
//                     retired or renamed as, into or from another. Canon states the standing relation; a ruling's date and
//                     words may stand as a citation.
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
// Usage: node tools/evergreen-boundary.mjs [--list] [--root <dir> --ceilings version=N,clock-decides=N,narration=N,old-shape=N,retired-test=N,upgrade-delete=N,canon-history=N,canon-dated-history=N,canon-dated-meta=N,canon-narration=N,clock-timer=N,test-limit=N --no-exceptions]
import { execFileSync } from "node:child_process";
import { parse } from "acorn";
import { stripTypeScriptTypes } from "node:module";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const RULES = ["version", "clock-decides", "clock-witness", "clock-timer", "clock-timer-marked", "clock-age", "clock-count", "clock-bound", "clock-harness", "clock-compare", "clock-gives-up", "clock-field-age", "test-limit", "narration", "old-shape", "retired-test", "upgrade-delete", "canon-history", "canon-dated-history", "canon-dated-meta", "canon-narration", "retired-name", "retired-home"];
/** Today's measured open debt, per rule. RATCHET: each number may only ever come DOWN. */
/** Rules the report counts and never caps: a stamp that testifies stays allowed. */
export const COUNTED_ONLY = new Set(["clock-witness", "clock-timer-marked", "clock-harness"]);
export const CEILINGS = { version: 0, "clock-decides": 0, "clock-timer": 0, "clock-age": 0, "clock-count": 0, "clock-bound": 0, "clock-compare": 1, "clock-gives-up": 1, "clock-field-age": 0, "test-limit": 0, narration: 0, "old-shape": 0, "retired-test": 0, "upgrade-delete": 0, "canon-history": 0, "canon-dated-history": 0, "canon-dated-meta": 0, "canon-narration": 0, "retired-name": 0, "retired-home": 0 };
export const EXCEPTIONS = [
  { rule: "clock-compare", file: "packages/lararium-mesh/src/cert-expiry-gauge.ts", match: "if (elapsed >=", count: 4, reason: "X.509 certificates carry an outside validity window enforced by TLS clients; the gauge reads that window to warn before those clients reject it." },
  { rule: "clock-gives-up", file: "tools/held-out-steps.mjs", match: "else if (r.timedOut && state", reason: "GitHub Actions defines job and step timeouts; the held-out workflow runner reproduces that outside runner's cancellation semantics." },
  { rule: "version", file: "packages/lararium-browser/src/browser-vessel-identity.ts", match: "const IDB_VERSION", reason: "IndexedDB's open call takes a numeric version argument; the browser API names it." },
  { rule: "version", file: "tools/domain-registry-witness.test.mjs", match: "const names = ['lar-planted-versioned/v1'", reason: "The domain witness's self-test plants versioned domain literals in a scratch fixture to prove the witness refuses each by name." },
  { rule: "retired-test", file: "packages/lararium-memetic-frame/tests/verdict.test.ts", match: "const retired: Record<string, string> = {", reason: "The frame verdict suite feeds malformed heads that a reader meets as foreign bytes; the record names input bytes." },
  { rule: "canon-history", file: "bags/lararium/ha.ka.ba/lararium/api/action-handler.mem", match: "retired", count: 5, reason: "DROP leaves a bag retired: the bag-retired disposition at <bag>/ledger/residency/retired (effect-record.ts RETIRED_EVENT_ID) names a present state the code reads, never history." },
  { rule: "canon-history", file: "bags/lararium/ha.ka.ba/lares/api/pono/wild-bytes.mem", match: "rules no back-compat and no shims", reason: "This law line states the alpha-line ruling and names the compatibility readings it bans." },
  { rule: "canon-history", file: "bags/lararium/ha.ka.ba/lares/api/pono/working-procedures.mem", match: "Build new, then retire.", reason: "This law line names the reserved retired term it governs." },
  { rule: "canon-history", file: "bags/lararium/ha.ka.ba/lares/api/pono/working-procedures.mem", match: "Evergreen, with no old shapes", reason: "This law line names the history words it bans." },
  { rule: "canon-history", file: "bags/lararium/ha.ka.ba/lares/api/pono/working-procedures.mem", match: "lives for one commit", reason: "This law line states the one-commit refusal it permits." },
  { rule: "canon-history", file: "bags/lararium/ha.ka.ba/lares/api/pono/working-procedures.mem", match: "Recursive o-takiage", reason: "This law line names the retired-name lists it bans." },
  { rule: "canon-history", file: "bags/lararium/ha.ka.ba/lares/api/pono/dreamdom-port-contract.mem", match: "a retired bag or a refused title", reason: "A retired bag names the present bag-retired disposition the island's family precheck refuses (effect-record.ts RETIRED_EVENT_ID), never history." },
  { rule: "canon-history", file: "bags/lararium/ha.ka.ba/lares/cli/problems.mem", match: "retired-trailer", reason: "The problem table names the live `retired-trailer` frame-problem code the checker emits (memetic-frame check.ts and span.ts, tw5 ingest-gate.ts)." },
  { rule: "canon-history", file: "bags/lararium/ha.ka.ba/lares/api/pono/face-intent-plane.mem", match: "A receipt rests no longer than the shorter-lived of its two parties.", reason: "\"No longer than\" bounds a receipt's lifetime by its parties' (a comparative), never history." },
  { rule: "canon-history", file: "bags/lararium/ha.ka.ba/lares/api/pono/face-intent-plane.mem", match: "Operator ruling 2026-12-08 (the seat-to-island shore", reason: "The operator's ruling quoted verbatim; its \"no longer than\" bounds a receipt's lifetime, never history." },
  { rule: "canon-narration", file: "bags/lararium/ha.ka.ba/lares/api/pono/working-procedures.mem", match: "names an old spelling to explain it", reason: "This law line names the docblock a raw-source weld misreads; the old spelling stands as its subject." },
  { rule: "canon-narration", file: "bags/lararium/ha.ka.ba/lares/api/pono/working-procedures.mem", match: "may refuse the earlier spelling by name", reason: "This law line states the one-commit refusal it permits; the earlier spelling stands as its subject." },
  { rule: "canon-narration", file: "bags/lararium/ha.ka.ba/lares/api/pono/working-procedures.mem", match: "may refuse the old spelling by name", reason: "The operator's ruling quoted as the one-commit refusal's citation." },
  { rule: "canon-narration", file: "bags/lararium/ha.ka.ba/lares/api/pono/otakiage.mem", match: "folded to `lar:///…`", count: 2, reason: "The burn writes a folded slot's pointer words, \"folded to `lar:///…`\"; the table names the present words a reader meets." },
  { rule: "canon-narration", file: "bags/lararium/ha.ka.ba/lares/api/pono/talk-story/SKILL.mem", match: "burn the old skill", reason: "The moolelo block carries the skill's founding story as its kind: a moʻolelo tells, and its held words quote the operator." },
  { rule: "canon-narration", file: "bags/lararium/ha.ka.ba/lares/api/pono/talk-story/skill-peek.mem", match: "burn the old skill", reason: "The peek projects the skill's moolelo block, which quotes the operator's founding words." },
  { rule: "canon-dated-meta", file: "bags/lararium/ha.ka.ba/lares/api/pono/memetic-wikitext.mem", match: "date", reason: "The submittable spec projects to an RFC I-D whose kramdown-rfc2629 front matter requires a date; weave's I-D profile reads this key (packages/lararium-tw5/src/weave/index.ts requiredMeta)." },
  { rule: "canon-dated-meta", file: "bags/lararium/ha.ka.ba/lares/api/pono/memetic-wikitext-framing.mem", match: "date", reason: "The submittable framing spec projects to an RFC I-D whose kramdown-rfc2629 front matter requires a date; weave's I-D profile reads this key (packages/lararium-tw5/src/weave/index.ts requiredMeta)." },
  { rule: "canon-dated-meta", file: "bags/lararium/ha.ka.ba/lares/api/pono/lar-uri.mem", match: "date", reason: "The submittable lar: URI spec projects to an RFC I-D whose kramdown-rfc2629 front matter requires a date; weave's I-D profile reads this key (packages/lararium-tw5/src/weave/index.ts requiredMeta)." },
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
// The carry-forward words: each names a record, a face or a record by a cut it stood on the far side of. An order of acts
// inside one run says `precedes`, `before` or `while`, and reads nothing.
const CARRIED_FORWARD = /\bpredat(?:es?|ed|ing)\b|\bprior shapes?\b|\bpre-face-root\b|\bfounded before\b|\bfrom before\b/i;
const OLDER_PEER = /\bolder (?:(?:daemon|vessel|node|pūlama|pulama|peer) )?(?:builds?|vessels?|daemons?|peers?|pūlamas?|pulamas?|writers?|clients?|houses?|key holders?)\b|\b(?:frames?|payloads?|sessions?) from (?:an? )?older\b/i;

// `statement` has its string literals blanked, so a clock named inside a string reads nothing; `keyed` keeps them,
// so a quoted record key (`"requested-at":`) still names its field.
function clockSink(statement, keyed = statement) {
  if (/\b(?:now|clock)\s*=\s*Date\.now\b(?!\s*\()/.test(statement)) return "clock-decides"; // a Date.now default parameter hands the clock to a decision
  if (!CLOCK.test(statement)) return null;
  if (/\bnow\s*:\s*\(\s*\)\s*=>\s*Date\.now\s*\(/.test(statement)) return "clock-decides"; // a clock handed to a keyed reader
  if (/(?:Date\.now\s*\(\s*\)\s*-|-\s*Date\.now\s*\(\s*\))/.test(statement) && !/[<>]/.test(statement.replace(/=>/g, "")) && !ID_NAME.test(statement) && !/\$\{\s*Date\.now/.test(keyed)) return "clock-witness";
  if (/\bDate\.now\s*\(\s*\)\s*(?:[<>]=?|[-])|(?<![=\w])(?:[<>]=?|[-])\s*\bDate\.now\s*\(\s*\)/.test(statement)) return "clock-decides";
  if (/\bnew\s+Date\s*\([^)]*\)\s*(?:[<>]=?|[-])/.test(statement)) return "clock-decides";
  if (/\bDate\.now\s*\(\s*\)\s*\.toString\s*\(\s*\d+\s*\)/.test(statement)) return "clock-decides";
  if (ID_NAME.test(statement) || /[`][^`]*\$\{[^}]*\bDate\.now\s*\(/s.test(keyed)) return "clock-decides";
  if (/=>\s*Date\.now\s*\(/.test(statement)) return "clock-witness"; // a clock seam the caller reads once
  if (FIELD.test(keyed) || /\bnew\s+Date\s*\(\s*\)\s*\.toISOString\s*\(/.test(statement)) return "clock-witness";
  return null;
}

// A timer call: the names a source calls, never a type, a property read or a string.
const TIMER_CALL = /\b(?:setTimeout|setInterval)\s*\(|\bAbortSignal\.timeout\s*\(|\bscheduler\.wait\s*\(|\.timeout\s*\(/;
const TIMER_MARK = /\bclockless:\s*[HEDCPST]\b/;
// A `timeout` field a harness (a hook runner, a browser driver) demands of its caller: the harness decides, the site only names it.
const HARNESS_MARK = /\bclockless:\s*H\b/;
// An age that chooses. `=>` never reads as a comparison, and an equality asks for the same bytes, never for an age.
const FILE_TIME = /\b(?:mtime|ctime|birthtime)(?:Ms)?\b/;
const SIZE_COMPARE = /(?<![=<>-])(?:<|>)=?(?![<>=])/;
const STAMP_SORT = /\.(?:sort|toSorted)\s*\(.*\b(?:mtime|ctime|birthtime|created|createdAt|modified|updatedAt)(?:Ms)?\b/;
function ageChooses(code) {
  if (STAMP_SORT.test(code)) return true;
  return (FILE_TIME.test(code) || /\bperformance\.now\s*\(/.test(code)) && SIZE_COMPARE.test(code.replace(/=>/g, "  "));
}
const COUNTED_LOOP = /\bfor\s*\([^;]*;[^;]*(?:<|>)=?[^;]*;/;
const PAUSE = /\b(?:sleep|pause|delay|nap|setTimeout|scheduler\.wait|Atomics\.wait)\s*\(/;
/** The lines that open a counted loop whose own braces hold a pause. Reads blanked code, so a brace in a string counts nothing. */
function countedWaits(codes) {
  const hits = [];
  codes.forEach((code, at) => {
    const opened = COUNTED_LOOP.exec(code);
    if (opened === null) return;
    let depth = 0, body = "";
    for (let i = at; i < codes.length; i++) {
      const part = i === at ? code.slice(opened.index) : codes[i];
      body += `${part}\n`;
      depth += (part.match(/\{/g) ?? []).length - (part.match(/\}/g) ?? []).length;
      if (depth <= 0) break;
    }
    if (PAUSE.test(body)) hits.push(at);
  });
  return hits;
}
/** The syntax tree of a script, its types stripped in place so every line number holds. */
function treeOf(rel, text) {
  try {
    const source = text.replace(/\b(?:(?:public|private|protected|readonly)\s+)+(?=[A-Za-z_$][\w$]*\s*[?:=,)])/g, part => " ".repeat(part.length));
    let code = source;
    if (/\.[cm]?tsx?$/.test(rel)) {
      try { code = stripTypeScriptTypes(source, { mode: "strip" }); }
      catch (error) {
        if (!error.message.includes("Return statement is not allowed here")) throw error;
        code = stripTypeScriptTypes(`function fixture(){${source}\n}`, { mode: "strip" });
      }
    }
    return parse(code, { ecmaVersion: "latest", sourceType: "module", locations: true, allowReturnOutsideFunction: true, allowAwaitOutsideFunction: true });
  } catch (error) { throw new Error(`clock read cannot parse ${rel}: ${error.message}`); }
}

const RUNNER_CALLS = new Set(["it", "test", "describe", "suite", "bench", "beforeAll", "afterAll", "beforeEach", "afterEach", "aroundAll", "aroundEach"]);
const RUNNER_LIMIT = /\btimeout\b|\b(?:test|hook)Timeout\b|\}\s*,\s*[\w$][\w$.*+ ]*,?\s*\)/;
/** A time limit on a test or a hook: a last argument after its function, a `timeout` option, or a `vi.setConfig` limit. A 0 limits nothing. */
export function scanTestLimits(rel, text) {
  if (!/\.[cm]?[jt]s$/.test(rel) || !RUNNER_LIMIT.test(text)) return [];
  const lines = text.split(/\r?\n/), findings = [];
  const zero = n => n.type === "Literal" && n.value === 0;
  const find = n => findings.push({ rule: "test-limit", file: rel, line: n.loc.start.line, text: lines[n.loc.start.line - 1].trim() });
  const limits = (object, names) => { for (const p of object.properties) if (names.includes(p.key?.name ?? p.key?.value) && !zero(p.value)) find(p); };
  (function visit(n) {
    if (n.type === "CallExpression") {
      let head = n.callee;
      while (head && head.type !== "Identifier") head = head.object ?? head.callee ?? head.tag;
      const args = n.arguments, last = args.at(-1);
      if (RUNNER_CALLS.has(head?.name)) {
        if (/^(?:Arrow)?Function/.test(args.at(-2)?.type) && !/^(?:Arrow)?Function|^ObjectExpression$/.test(last.type) && !zero(last)) find(last);
        for (const a of args) if (a.type === "ObjectExpression") limits(a, ["timeout"]);
      } else if (head?.name === "vi" && n.callee.property?.name === "setConfig" && last?.type === "ObjectExpression") limits(last, ["testTimeout", "hookTimeout"]);
    }
    for (const value of Object.values(n).flat()) if (typeof value?.type === "string") visit(value);
  })(treeOf(rel, text));
  return findings;
}

// Track bindings within their lexical function, including captured aliases and injected clock parameters.
// Parse only files carrying a possible clock or timer outcome; the other reads stay line-oriented.
function clockFlows(rel, text, codes) {
  if (!/\.now\s*\(|Date\.(?:now|parse)|new\s+Date\s*\(|(?<![\w$.])now\s*(?:\(|[<>=+*/,-]|\))|timedOut|aborted|AbortError|\.kill\s*\(/.test(codes.join("\n")) && !/AbortError/.test(text)) return [];
  if (!/\bif\s*\(|\.(?:filter|sort|toSorted)\s*\(|\?(?!\.)|timedOut|aborted|AbortError|\.kill\s*\(|\b(?:idleFor|lastTouched)\b/.test(codes.join("\n")) && !/AbortError/.test(text)) return [];
  const tree = treeOf(rel, text);
  const result = [], parent = new WeakMap(), scopes = new WeakMap(), clockBindings = new WeakMap(), decisionBindings = new WeakMap();
  const children = node => Object.values(node).flatMap(value => Array.isArray(value) ? value : [value]).filter(value => value && typeof value === "object" && typeof value.type === "string");
  function link(node, owner) { parent.set(node, owner); for (const child of children(node)) link(child, node); }
  link(tree, null);
  const isScope = n => n && (n.type === "Program" || n.type === "BlockStatement" || /Function/.test(n.type));
  function scopeOf(node) { while (node && !isScope(node)) node = parent.get(node); return node; }
  function declarations(scope) {
    if (scopes.has(scope)) return scopes.get(scope);
    const vars = new Map(); scopes.set(scope, vars);
    for (const p of scope.params ?? []) if (p.type === "Identifier") vars.set(p.name, p);
    function visit(n) {
      if (n !== scope && isScope(n)) return;
      if (n.type === "VariableDeclarator" && n.id.type === "Identifier") vars.set(n.id.name, n);
      for (const child of children(n)) visit(child);
    }
    visit(scope); return vars;
  }
  function binding(node, name) {
    for (let scope = scopeOf(node); scope; scope = scopeOf(parent.get(scope))) {
      const found = declarations(scope).get(name); if (found) return found;
    }
  }
  const member = n => n?.type === "MemberExpression" && !n.computed && n.object.type === "Identifier" ? `${n.object.name}.${n.property.name}` : "";
  function clock(node, seen = new Set()) {
    if (!node) return false;
    if (/^(?:Date\.now|readers\.now)$/.test(member(node))) return true;
    if (["ObjectExpression", "ArrayExpression", "FunctionExpression", "ArrowFunctionExpression", "FunctionDeclaration"].includes(node.type)) return false;
    if (node.type === "MemberExpression") return false;
    if (node.type === "CallExpression") {
      if (/^(?:Date\.(?:now|parse)|readers\.now)$/.test(member(node.callee))) return true;
      if (node.callee.type === "Identifier" && node.callee.name === "now") {
        const b = binding(node, "now"); if (!b || b.type === "Identifier") return true;
      }
    }
    if (node.type === "NewExpression" && node.callee.name === "Date" && !node.arguments.length) return true;
    if (node.type === "Identifier" && !(parent.get(node)?.type === "MemberExpression" && parent.get(node).property === node && !parent.get(node).computed)) {
      const b = binding(node, node.name);
      if (b && !seen.has(b)) {
        seen.add(b);
        if (b.type === "Identifier" && node.name === "now") return true;
        if (b.init) {
          if (!clockBindings.has(b)) clockBindings.set(b, clock(b.init, seen));
          if (clockBindings.get(b)) return true;
        }
      }
    }
    return children(node).some(child => clock(child, new Set(seen)));
  }
  const contains = (node, predicate) => predicate(node) || children(node).some(child => contains(child, predicate));
  // Only explicit wall-clock sources taint fields; a causal counter named now does not.
  function wall(node, seen = new Set()) {
    if (!node) return false;
    if (node.type === "CallExpression" && /^(?:Date\.(?:now|parse)|readers\.now)$/.test(member(node.callee))) return true;
    if (node.type === "NewExpression" && node.callee.name === "Date" && !node.arguments.length) return true;
    if (node.type === "Identifier") {
      const b = binding(node, node.name);
      if (b?.init && !seen.has(b)) { seen.add(b); return wall(b.init, seen); }
    }
    if (["FunctionExpression", "ArrowFunctionExpression", "FunctionDeclaration"].includes(node.type)) return false;
    return children(node).some(child => wall(child, new Set(seen)));
  }
  const comparison = node => node.type === "BinaryExpression" && /^(?:<|>|<=|>=|==|===|!=|!==|-)$/.test(node.operator) && ![node.left, node.right].some(n => n.type === "Literal" && n.value === null || n.type === "Identifier" && n.name === "undefined");
  function timedSignal(node, seen = new Set()) {
    if (node.type === "CallExpression" && member(node.callee) === "AbortSignal.timeout") return true;
    if (node.type === "Identifier") {
      const b = binding(node, node.name);
      if (b?.init && !seen.has(b)) { seen.add(b); return timedSignal(b.init, seen); }
    }
    return false;
  }
  function decides(node, seen = new Set()) {
    if (node.type === "BinaryExpression") return comparison(node) && clock(node);
    if (node.type === "MemberExpression") return false;
    if (node.type === "CallExpression") return node.arguments.some(arg => decides(arg, new Set(seen)));
    if (["ObjectExpression", "ArrayExpression", "FunctionExpression", "FunctionDeclaration"].includes(node.type)) return false;
    if (node.type === "Identifier") {
      const b = binding(node, node.name);
      if (b?.init && !seen.has(b)) {
        seen.add(b);
        if (!decisionBindings.has(b)) decisionBindings.set(b, decides(b.init, seen));
        if (decisionBindings.get(b)) return true;
      }
    }
    return children(node).some(child => decides(child, new Set(seen)));
  }
  function visit(node) {
    const field = node.type === "Property" ? node.key : node.type === "AssignmentExpression" && node.left.type === "MemberExpression" ? node.left.property : null;
    const value = node.type === "Property" ? node.value : node.type === "AssignmentExpression" ? node.right : null;
    if (field && /^(?:idleFor|lastTouched)$/.test(field.name ?? field.value) && wall(value)) result.push({ rule: "clock-field-age", line: node.loc.start.line });
    let condition;
    if (node.type === "IfStatement" || node.type === "ConditionalExpression") condition = node.test;
    if (node.type === "CallExpression" && node.callee.type === "MemberExpression" && /^(?:filter|sort|toSorted)$/.test(node.callee.property.name)) condition = node.arguments[0];
    if (condition && decides(condition)) result.push({ rule: "clock-compare", line: node.loc.start.line });
    const timerRead = n => n.type === "Identifier" && n.name === "timedOut" || n.type === "Literal" && n.value === "AbortError" || n.type === "MemberExpression" && n.property.name === "aborted" && timedSignal(n.object);
    if ((condition && contains(condition, timerRead)) || (comparison(node) && contains(node, timerRead))) result.push({ rule: "clock-gives-up", line: node.loc.start.line });
    if (node.type === "CallExpression" && node.callee.type === "MemberExpression" && node.callee.property.name === "kill") {
      let p = parent.get(node);
      while (p && p.type !== "CallExpression" && p.type !== "Program") p = parent.get(p);
      if (p?.callee?.name === "setTimeout") result.push({ rule: "clock-gives-up", line: node.loc.start.line });
    }
    for (const child of children(node)) visit(child);
  }
  visit(tree); return result;
}
// `timeout: 0` lifts a bound: the event alone ends that wait, so it counts nothing.
const BOUND = /\btimeout\s*:\s*(?:[1-9]|[A-Za-z_$])|\bawait\s+(?:sleep|pause|delay)\s*\(\s*\d/;

/** Whether a file reads for timers: package source and tool scripts, never a test or a generated bundle. */
function timerCorpus(rel) {
  return /\.(?:ts|mts|cts|js|mjs|cjs)$/.test(rel) && !/\.(?:test|generated)\.[a-z]+$/.test(rel);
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
  let priorComments = "";
  const codes = lines.map(() => "");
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
    if (/\.(?:sh|py)$/.test(rel)) { const kind = clockSink(code); if (kind) add(finding(kind)); continue; }
    const before = priorComments; priorComments = comments;
    const blanked = code.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g, "\"\"");
    if (timerCorpus(rel) && TIMER_CALL.test(blanked)) add(finding(TIMER_MARK.test(comments) || TIMER_MARK.test(before) ? "clock-timer-marked" : "clock-timer"));
    if (timerCorpus(rel)) {
      codes[index] = blanked;
      if (ageChooses(blanked)) add(finding("clock-age"));
      if (BOUND.test(blanked) && !/\btimeout\s*:\s*(?:number|string|undefined|null)\b/.test(blanked)) add(finding(HARNESS_MARK.test(comments) || HARNESS_MARK.test(before) ? "clock-harness" : "clock-bound"));
    }
    const literals = code.match(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g) ?? [];
    const names = code.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g, "\"\"");
    if (OLD_SHAPE_NAME.test(names) || literals.some(literal => OLD_SHAPE_LITERAL.test(literal) || OLDER_PEER.test(literal) || EARLIER_SHAPE.test(literal) || CARRIED_FORWARD.test(literal)) || OLD_SHAPE_COMMENT.test(comments) || OLDER_PEER.test(comments) || EARLIER_SHAPE.test(comments) || CARRIED_FORWARD.test(comments)) add(finding("old-shape"));
    if (/\bschemaVersion\b/.test(names) || /["']schemaVersion["']\s*:/.test(code) || /\[\s*["']schemaVersion["']\s*\]/.test(code) || /\b(?:version|[A-Za-z_$][\w$]*Version)\s*\??\s*:\s*(?:\d[\d_]*\b|number\b)/.test(names) || VERSION_CONST.test(names) || literals.some(literal => FORMAT.test(literal.slice(1, -1)) || NUMBERED_TAG.test(literal.slice(1, -1)))) add(finding("version"));
    const clockCode = code.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, "\"\"");
    const kind = clockSink(`${carry.clock} ${clockCode}`, `${carry.keyed} ${code}`);
    if (kind) add(finding(kind));
    carry = /(?:[=:(]|\?\?|\|\|)\s*$/.test(code) ? { clock: clockCode, keyed: code } : { clock: "", keyed: "" };
  }
  if (timerCorpus(rel)) for (const at of countedWaits(codes)) add({ rule: "clock-count", file: rel, line: at + 1, text: lines[at].trim() });
  if (timerCorpus(rel)) for (const hit of clockFlows(rel, text, codes)) add({ ...hit, file: rel, text: lines[hit.line - 1].trim() });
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

// How the house came to stand, said in the evergreen canon: each phrase names a thing by the thing it followed.
const CANON_NARRATION = /(?<![-\w])(?:(?:the|an?) (?:old|earlier|former) (?:era|road|module|name|skill|spelling|memory|house|build|surface|design|plugin|listener|engine|layout|table|tree)s?\b|old (?:memory )?era\b|(?:the|an?) (?:earlier|former) (?:model|draft|chain|research|over-reach|wording)s?\b|\buncollapsed\b|\bstands? struck\b|\bstruck (?:quorum|design)\b|\b(?:burned|retired) (?:whole|unbuilt)\b|\b(?:have|has) been (?:burned|retired|struck)\b|\b(?:road|ask|table|probe|fold) burned\b|\breversed that\b|in [`\w.-]+'s place\b|replaces `|replaced (?:by|with)\b|was (?:burned|folded|split|renamed|moved|replaced|retired|cut)\b|(?:burned|folded|retired|renamed) (?:as|into|to|from)\b)/i;
/** Evergreen canon lines that tell how the house came to stand. */
export function scanCanonNarrationText(rel, text) {
  const findings = [];
  text.split(/\r?\n/).forEach((raw, index) => {
    if (CANON_NARRATION.test(raw)) findings.push({ rule: "canon-narration", file: rel, line: index + 1, text: raw.trim() });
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
/** Each name the operator ruled out: how it reads in source, the names that stand, and the ruling. */
export const RETIRED_NAMES = [
  { name: "ear", reads: /(?<![A-Za-z])(?:[Ee]ar(?:s|ed)?|EARS?|[Dd]eaf(?:ness)?|DEAF)(?![A-Za-z])|(?<![A-Za-z])ear(?=[A-Z])|[a-z]Ears?(?![a-z])/, stands: "ewer, pour, watch, wire, tideline, hearing", ruling: "lar:///ha.ka.ba/memory/rulings/the-ewer-marks-a-tideline" },
];
/** A page's own address may carry a name it retired. */
const RULING_ADDRESS = /talos-ears-folds-into-kilo/g;
/** Lines that carry a retired name. */
export function scanRetiredNames(rel, text) {
  const findings = [];
  text.split(/\r?\n/).forEach((raw, index) => {
    const line = raw.replace(RULING_ADDRESS, "");
    for (const { name, reads, stands, ruling } of RETIRED_NAMES) if (reads.test(line)) findings.push({ rule: "retired-name", file: rel, line: index + 1, text: `${raw.trim()}  ["${name}" stands retired; the names that stand: ${stands}; ${ruling}]` });
  });
  return findings;
}
const BUILT = /(?:^|\/)(?:dist|node_modules)\//;
/** A trial measures against the clock by its nature, and no house code runs it: `tools/third-way/` holds the trials. */
const TRIALS = "tools/third-way/";
function eligible(rel) {
  return !rel.startsWith(TRIALS) && SOURCE.test(rel) && !BUILT.test(rel) && !WITNESS_FILES.has(rel) && (/^packages\/[^/]+\/(?:src|\.claude-plugin)\//.test(rel) || /^tools\//.test(rel));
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
/** Evergreen canon: a `.mem` under a bag's `api` tree; the operator's scope reads `docs/` trees as history, research and sketches. */
function isApiCanonFile(rel) { return /^bags\/[^/]+\/[^/]+\/[^/]+\/(?:.*\/)?api\/(?:.*\/)?[^/]+\.mem$/.test(rel) && !/\/docs\//.test(rel); }
/** The one canon bag's homes: a file under a name listed here speaks to no reader, since the floor cuts from `bags/lararium` alone. */
const RETIRED_HOMES = [{ home: "bags/lares/", stands: "bags/lararium/", ruling: "lar:///ha.ka.ba/memory/rulings/one-canon-bag" }];
function isBagFile(rel) { return /^bags\//.test(rel); }
function scanHome(rel) {
  return RETIRED_HOMES.filter(({ home }) => rel.startsWith(home)).map(({ home, stands, ruling }) => ({ rule: "retired-home", file: rel, line: 1, text: `move it under ${stands}: nothing reads ${home} (${ruling})` }));
}
/** A sprite's own shrine names its organs, so a name ruled out returns there first; other canon speaks of people, who have ears. */
function isSpriteFile(rel) { return /^bags\/[^/]+\/ha\.ka\.ba\/shrine\/sprite\/.*\.mem$/.test(rel); }
/** Everything the house writes by hand in code: source, tests, hooks and plugin tiddlers; never a fixture, a trial or a built bundle. */
function isNamedFile(rel) {
  return !rel.startsWith(TRIALS) && !BUILT.test(rel) && !WITNESS_FILES.has(rel) && !/(?:^|\/)(?:fixtures|plugins|vendor)\//.test(rel) && (SOURCE.test(rel) || /\.tid$/.test(rel))
    && /^(?:packages|tools|tests|\.claude|\.github)\//.test(rel);
}
const CLASSES = {
  "retired-name": { has: (rel) => isNamedFile(rel) || isSpriteFile(rel), scan: scanRetiredNames },
  "retired-home": { has: isBagFile, scan: scanHome },
  "old-shape": { has: eligible, scan: () => [] },
  "retired-test": { has: isTestFile, scan: scanTestText },
  "test-limit": { has: isTestFile, scan: scanTestLimits },
  "upgrade-delete": { has: isUpgradeFile, scan: scanUpgradeText },
  "canon-history": { has: isCanonFile, scan: scanCanonText },
  "canon-dated-history": { has: isCanonFile, scan: scanCanonDatedText },
  "canon-dated-meta": { has: isCanonFile, scan: scanCanonMetaText },
  "canon-narration": { has: isApiCanonFile, scan: scanCanonNarrationText },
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
  return (fixture ? walkFiles(root) : execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8", maxBuffer: 1 << 28 }).split("\0").filter(Boolean)).sort();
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
  const part = (rule) => COUNTED_ONLY.has(rule) ? `${rule} ${count(open, rule) + count(excepted, rule)}` : `${rule} ${count(open, rule)}/${cap(rule)} · ${rule}-excepted ${count(excepted, rule)}`;
  console.log(`[evergreen-boundary] ${files.size} file(s) read · ${RULES.map(part).join(" · ")}`);
  if (!files.size) { console.error("the corpus read nothing"); return 1; }
  // A zero from no reading proves nothing: in the real tree every class reads its own corpus.
  const blind = fixture ? [] : blindClasses(all);
  if (blind.length) { console.error(`the corpus of ${blind.join(", ")} read nothing`); return 1; }
  if (stale.length) { for (const e of stale) console.error(`stale or invalid exception: ${e.rule} ${e.file} ${e.match}`); return 1; }
  const capped = RULES.filter(rule => !COUNTED_ONLY.has(rule));
  const over = capped.filter(rule => count(open, rule) > cap(rule));
  if (list || over.length) for (const f of open) if (list || over.includes(f.rule)) console.log(`${f.rule.padEnd(14)} ${f.file}:${f.line}  ${f.text}`);
  if (over.length) return 1;
  const under = capped.filter(rule => count(open, rule) < cap(rule));
  if (under.length) console.log(`Lower CEILINGS in tools/evergreen-boundary.mjs: ${under.join(", ")}`);
  return 0;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { process.exitCode = main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 1; }
}
