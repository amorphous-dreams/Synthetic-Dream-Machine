#!/usr/bin/env node
// test-reads-source — gate A of the test-bloat gate.
//
// DETECTION. A test file READS SOURCE when a text read (`readFileSync`, `readFile(`, `read_text(`, a bare `open(`) takes
// an argument that names production text: its call window (the next 240 characters), or the one `const NAME = …;` an
// identifier argument points at, holds a `src` path segment (`"src"` as a join argument, `../src/`, `/src/x.ts`) or a
// canon path (`bags/…`, `wikis/…`, `ha.ka.ba/….mem`). A `?raw` import of a `/src/` file counts too. A bare fixture name
// such as `npc.mem` never counts.
// A method read (`PATH.read_text()`, `(ROOT / "src" / "a.py").open()`) takes its receiver, and an identifier receiver the
// line that assigns it. A HELPER that reads its own argument (`const src = (rel) => readFileSync(…rel…)`, a `def` alike, a
// typed one `(path: string): Rec[] =>`) reads at each of its calls, a spread call (`...canon(`) too, each call's window closing
// with its own parenthesis and a lone identifier argument read through its definition. The witness follows a helper's body to
// the read it makes: a helper handing a parameter into a reading helper's call reads as well, and so does a named import of a
// test-local module (`./test-wiki.js`, `../harness/promote.js`) whose export reads its argument. A path literal the same file WRITES
// (`writeFileSync(join(dev, "bags/lararium/a.mem"), …)`) reads back as its own fixture tree, never as canon.
// Import lines, `from "…"`, `import("…")`, `require("…")` and `vi.mock("…")` never count: loading a module exercises
// it, and only the text read asserts on its letters. A tree a test writes (`mkdirSync(join(repo, "packages", "a", "src"))`
// or a fixture path string) never counts, since no read argument names it.
//
// EXEMPTION. Workflow, CI-config, script and Dockerfile text under `tools/` and `.github/` is the artifact those laws
// test, so reads of `.yml`, `.yaml`, `.json`, `.sh`, `Dockerfile` and `.github/` files carry no reference above and
// never flag. The exemption lives in the reference rule itself (only `src` paths and `.mem` canon count), not in a
// path list.
//
// RATCHET. `tools/test-reads-source-allowlist.json` lists the test files that read source today. A reader outside it
// fails; a listed file that reads no source (or is absent) fails until its line leaves the list. The list only shrinks.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const TEST_FILE = /(?:^|\/)tests?\/.*\.(?:[cm]?[jt]sx?|py)$|\.test\.[cm]?[jt]sx?$|(?:^|\/)test_[^/]*\.py$/;
const READ_CALL = /\b(?:readFileSync|readFile|read_text|read_bytes)\s*\(|(?<![\w])open\s*\(/g;
const REFERENCE = /["'`]src["'`]|["'`]\.{1,2}\/src\/|\/src\/[\w./-]+\.(?:[cm]?[jt]sx?|py)\b|(?:bags|wikis)\/[\w./-]*\.mem\b|ha\.ka\.ba\/[\w./-]*\.mem\b/g;
const WRITE_CALL = /\b(?:writeFileSync|writeFile|mkdirSync|mkdir|write_text|write_bytes|cpSync|copyFileSync)\s*\(/g;
const HELPER = /\bfunction\s+([A-Za-z_$][\w$]*)\s*\(([^)]*)\)|\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\(([^)]*)\)(?:\s*:\s*[^=;\n]+?)?|([A-Za-z_$][\w$]*))\s*=>|\bdef\s+([A-Za-z_]\w*)\s*\(([^)]*)\)/g;
const IMPORT_NAMED = /\bimport\s+(?:type\s+)?\{([^}]*)\}\s*from\s*["'`](\.{1,2}\/[^"'`\n]+)["'`]/g;
const LOADS = /\bfrom\s*["'`][^"'`\n]*["'`]|\bimport\s*\(\s*["'`][^"'`\n]*["'`]\s*\)|\bimport\s+["'`][^"'`\n]*["'`]|\brequire\s*\(\s*["'`][^"'`\n]*["'`]\s*\)|\bvi\.(?:mock|doMock|importActual)\s*\(\s*["'`][^"'`\n]*["'`]/g;
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', '.claude', 'scratch']);

export const isTestFile = (path) => TEST_FILE.test(path);

const esc = (s) => s.replace(/[$]/g, '\\$');
/** A call of the helper `name`: a bare call or one a spread opens (`...canon(`), never a method of some other receiver. */
const callOf = (name, flags = '') => new RegExp(`(?:(?<=\\.\\.\\.)|(?<![.\\w$]))${esc(name)}\\s*\\(`, flags);
const literalAt = (text, at) => {
  // The quoted literal around a reference hit: its letters name a path, compared by value against the file's writes.
  let i = at; while (i > 0 && !`"'\``.includes(text[i - 1]) && text[i - 1] !== '\n') i--;
  let j = at; while (j < text.length && !`"'\``.includes(text[j]) && text[j] !== '\n') j++;
  return text.slice(i, j);
};
/** Where the call opened at `at` (just past its parenthesis) closes, within 240 characters. */
function closeOf(text, at) {
  for (let i = at, depth = 0; i < Math.min(text.length, at + 240); i++) { if (text[i] === '(') depth++; else if (text[i] === ')' && !depth--) return i; }
  return Math.min(text.length, at + 240);
}
/** The receiver a method read (`x.read_text()`, `(ROOT / "src" / "a.py").open()`) reads: the expression before its dot. */
function receiverOf(text, dot) {
  let i = dot, depth = 0;
  while (i > 0 && dot - i < 400) {
    const c = text[i - 1];
    if (c === ')' || c === ']') depth++;
    else if (c === '(' || c === '[') { if (!depth) break; depth--; }
    else if (!depth && /[\s;,=:{}]/.test(c)) break;
    i--;
  }
  return text.slice(i, dot);
}
/** The definition an identifier argument or receiver points at: `const NAME = …;` or a python `NAME = …` line. */
const definitionOf = (text, name) =>
  (new RegExp(`\\b(?:const|let|var)\\s+${esc(name)}\\s*=([^;]*;)`).exec(text)?.[1] ?? '') + '\n' +
  (new RegExp(`^[ \\t]*${esc(name)}\\s*(?::[^=\\n]*)?=(?!=)([^\\n]*)`, 'm').exec(text)?.[1] ?? '');

/** The helpers `text` defines: name, parameters, the 300 characters after the header (the body a read rides in), the header's span. */
function helpersOf(text) {
  return [...text.matchAll(HELPER)].map((h) => ({
    name: h[1] ?? h[3] ?? h[6],
    params: (h[2] ?? h[4] ?? h[5] ?? h[7] ?? '').split(',').map((p) => p.trim().split(/[\s:=?]/)[0]).filter((p) => /^[A-Za-z_$][\w$]*$/.test(p)),
    body: text.slice(h.index + h[0].length, h.index + h[0].length + 300),
    header: [h.index, h.index + h[0].length],
  }));
}

/**
 * The names in `text` that read their argument: a local helper whose body reads with a parameter in reach, or hands a parameter to
 * a helper that reads (followed to a fixed point), and a named import of a test-local module (`imported(spec)`, its text, or
 * `{ text, imported }` to follow that module's own imports) whose export reads its argument.
 */
function readingHelpers(text, imported, depth = 0) {
  const reading = new Set();
  if (imported && depth < 4) {
    for (const m of text.matchAll(IMPORT_NAMED)) {
      const got = imported(m[2]);
      if (!got) continue;
      const theirs = readingHelpers(typeof got === 'string' ? got : got.text, typeof got === 'string' ? undefined : got.imported, depth + 1).reading;
      for (const bind of m[1].split(',')) {
        const [from, as] = bind.replace(/^\s*type\s+/, '').split(/\s+as\s+/).map((x) => x.trim());
        if (from && theirs.has(from)) reading.add(as || from);
      }
    }
  }
  const helpers = helpersOf(text);
  for (let grew = true; grew;) {
    grew = false;
    for (const h of helpers) {
      if (reading.has(h.name) || !h.params.length) continue;
      if (!h.params.some((p) => new RegExp(`\\b${esc(p)}\\b`).test(h.body))) continue;
      // A chain counts only where a parameter rides into the reading helper's own call, never a call beside it.
      const hands = (n) => [...h.body.matchAll(callOf(n, 'g'))].some((c) => {
        const at = c.index + c[0].length;
        return h.params.some((p) => new RegExp(`\\b${esc(p)}\\b`).test(h.body.slice(at, closeOf(h.body, at))));
      });
      const reads = new RegExp(READ_CALL.source).test(h.body) || [...reading].some(hands);
      if (reads) { reading.add(h.name); grew = true; }
    }
  }
  return { reading, headers: helpers.filter((h) => reading.has(h.name)).map((h) => h.header) };
}

/** The reason `text` (a test file's body) reads source, or null; `opts.imported(spec)` hands a relative import's text. */
export function readsSource(text, opts = {}) {
  if (/["'`][^"'`\n]*\/src\/[^"'`\n]*\?raw["'`]/.test(text)) return '?raw import of src';
  const reads = [...text.matchAll(READ_CALL)].map((m) => ({ at: m.index + m[0].length, dot: text[m.index - 1] === '.' ? m.index - 1 : -1 }));
  // A HELPER that wraps a read (`const read = (p) => readFileSync(join(ROOT, p))`, a `def` reading its argument, a helper handing
  // its argument on to one that reads, or one a test-local file exports) reads at each of its calls: the call's arguments name
  // the text, so each call joins the reads.
  const { reading, headers } = readingHelpers(text, opts.imported);
  for (const name of reading) {
    for (const c of text.matchAll(callOf(name, 'g'))) {
      if (headers.some(([from, to]) => c.index >= from && c.index < to)) continue;
      reads.push({ at: c.index + c[0].length, dot: -1, args: true });
    }
  }
  if (!reads.length) return null;
  // A path the test itself WRITES (a fixture tree under a temp root) reads back as its own fixture, never as source.
  const written = new Set();
  for (const w of text.matchAll(WRITE_CALL)) {
    const at = w.index + w[0].length;
    for (const q of text.slice(at, closeOf(text, at)).matchAll(/["'`]([^"'`\n]+)["'`]/g)) written.add(q[1]);
  }
  for (const { at, dot, args } of reads) {
    // A helper call reads only what its own arguments name: the window closes with its parenthesis.
    const window = text.slice(at, args ? closeOf(text, at) : at + 240).replace(LOADS, '""');
    let seen = window;
    const id = /^\s*([A-Za-z_$][\w$]*)\s*(?:[,)]|$)/.exec(window);
    if (id) seen += '\n' + definitionOf(text, id[1]);
    if (dot >= 0) {
      const recv = receiverOf(text, dot);
      seen += '\n' + recv;
      const rid = /^\s*([A-Za-z_$][\w$]*)\s*$/.exec(recv);
      if (rid) seen += '\n' + definitionOf(text, rid[1]);
    }
    for (const hit of seen.matchAll(REFERENCE)) {
      if (written.has(literalAt(seen, hit.index + (/^["'`]/.test(hit[0]) ? 1 : 0)))) continue;
      return hit[0].replace(/["'`]/g, '');
    }
  }
  return null;
}

function listFiles(root) {
  try {
    return execFileSync('git', ['-C', root, 'ls-files'], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }).split('\n').filter(Boolean);
  } catch { /* a fixture root with no git: walk it */ }
  const out = [];
  (function walk(dir) {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (SKIP_DIRS.has(e.name)) continue;
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p); else out.push(relative(root, p));
    }
  })(root);
  return out;
}

/**
 * A relative import's text, resolved from `dir` (root-relative): a `.js`/`.mjs` spec lands on its TypeScript twin as the compiler
 * resolves it, and only a test-local module (one `isTestFile` names) answers; a production module loads, and loading exercises it.
 */
function importedFrom(root, dir) {
  return (spec) => {
    const base = join(dir, spec);
    const stem = base.replace(/\.[cm]?[jt]sx?$/, '');
    for (const rel of [base, `${stem}.ts`, `${stem}.mts`, `${stem}.tsx`, `${stem}.js`, `${stem}.mjs`]) {
      if (!isTestFile(rel)) continue;
      try { return { text: readFileSync(join(root, rel), 'utf8'), imported: importedFrom(root, dirname(rel)) }; } catch { /* the next twin */ }
    }
    return null;
  };
}

/** Every test file under `root` that reads source: sorted [{path, why}]. */
export function scan(root) {
  const found = [];
  for (const path of listFiles(root).filter(isTestFile)) {
    let text;
    try { text = readFileSync(join(root, path), 'utf8'); } catch { continue; }
    const why = readsSource(text, { imported: importedFrom(root, dirname(path)) });
    if (why) found.push({ path, why });
  }
  return found.sort((a, b) => (a.path < b.path ? -1 : 1));
}

/** The ratchet: {fresh: readers outside the allowlist, stale: listed files that read no source}. */
export function ratchet(found, allow) {
  const reading = new Set(found.map((f) => f.path));
  const listed = new Set(allow);
  return { fresh: found.filter((f) => !listed.has(f.path)), stale: [...listed].filter((p) => !reading.has(p)).sort() };
}

function main() {
  const args = process.argv.slice(2);
  const here = fileURLToPath(new URL('../', import.meta.url));
  let root = here, allowPath = join(here, 'tools/test-reads-source-allowlist.json'), print = false;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--root') root = resolve(args[++i]);
    else if (args[i] === '--allowlist') allowPath = resolve(args[++i]);
    else if (args[i] === '--print') print = true;
    else { console.error('usage: test-reads-source.mjs [--root dir] [--allowlist file] [--print]'); process.exit(2); }
  }
  const found = scan(root);
  if (print) { console.log(JSON.stringify(found.map((f) => f.path), null, 2)); return; }
  const allow = JSON.parse(readFileSync(allowPath, 'utf8'));
  const { fresh, stale } = ratchet(found, allow);
  console.log(`[test-reads-source] ${found.length} test file(s) read source, ${allow.length} allowlisted`);
  for (const f of fresh) console.error(`new-reader  ${f.path}  (reads ${f.why})`);
  for (const p of stale) console.error(`stale-allow ${p}  (reads no source: remove it from the allowlist)`);
  if (fresh.length || stale.length) {
    console.error('pono: exercise behaviour instead of reading source text; when a burn or conversion ends a read, drop the line from tools/test-reads-source-allowlist.json (the list only shrinks)');
    process.exitCode = 1;
  }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
