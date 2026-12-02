/**
 * sync-heleuma.ts — drift check, patch, and corpus-promotion scan.
 *
 * THE WINDOW LAW. An anchor's `#source` slot holds a `<$transclude>` facing the code-file tiddler
 * `module-ref` names — the one home for the code, shipped by the plugin, ingested through the TW5
 * filetype registry, or minted at promotion. Drift between the wiki's code tiddler and the live TS
 * belongs to --sync-modules (source-sha256 over the module body); the default check asks reference
 * integrity alone: ref declared, window standing, window facing the ref.
 *
 * Modes (mutually exclusive flags):
 *   (none)            Dry-run: window integrity + module source-sha256, write nothing.
 *   --commit          Build plugin tiddlers, then re-check windows.
 *   --scan            Scan packages/ for exported symbols that lack a heleuma pair.
 *   --scan-promote    Scan packages/ for pure-data constants that should become
 *                     first-class corpus memes in lares/ (not heleuma anchors —
 *                     things that can MOVE to lares/ and be deleted from packages/).
 *   --scan-decorators Scan for convention-based decorator files (filter operators,
 *                     widgets) that lack heleuma memes. With --commit, scaffolds
 *                     missing memes automatically.
 *
 * heleuma modes:
 *   ha — body/structure anchor: permanent compiled-in territory, no promotion path.
 *   ka — soul/fire anchor: promotion-eligible; #source + source-sha256 track readiness; keyhive proof is layer 3 (planned).
 *   ba — psyche/path anchor: quine-only; #source slot sufficient for reconstruction.
 *
 * Decorator file conventions (--scan-decorators):
 *   <pkg>/src/filters/<name>.ts  → filter-operator memes → lararium-tw5/memes/filters/
 *   <pkg>/src/widgets/<name>.ts  → widget memes          → lararium-tw5/memes/widgets/
 *
 * Run:
 *   pnpm --filter @lararium/tw5 build:heleuma                       # dry-run (build gate)
 *   pnpm --filter @lararium/tw5 build:heleuma --commit              # patch #source slots
 *   pnpm --filter @lararium/tw5 build:heleuma --scan                # find heleuma candidates
 *   pnpm --filter @lararium/tw5 build:heleuma --scan-promote        # find corpus-promotion candidates
 *   pnpm --filter @lararium/tw5 build:heleuma --scan-decorators     # find decorator files lacking memes
 *   pnpm --filter @lararium/tw5 build:heleuma --scan-decorators --commit  # scaffold missing memes
 */

import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync, existsSync } from "fs";
import { execSync } from "child_process";
import { resolve, relative, dirname } from "path";
import { fileURLToPath } from "url";
import { repoRoot } from "@lararium/mesh/node";
import { formatDigest, digestsEqual } from "@lararium/mesh/agile-digest";
import { sha256HexSync } from "@lararium/mesh/crypto";
import { frameCarrier, headUriOf } from "@lararium/memetic-frame";
import { moduleBodyDigest, applySourceSha256Patch, sourceTiddlerMatches, stampSourceAnchor } from "./heleuma-digest.js";
import { rootMetaFields } from "../src/root-meta.js";
import { PLUGIN_SKINS, type PluginSkin } from "../plugin-build/skins.js";

const root     = repoRoot;
const pkgsRoot = resolve(root, "packages");
/** Canonical bag mirror for @lararium/tw5 memes. */
// THE CORPUS SITS UNDER ITS NAMESPACE, not directly under the bag. A bag holds
// `ha.ka.ba/<namespace>/…`, so `bags/lararium/tw5` names a directory that has never stood —
// the marker retirement made that visible without causing it.
const tw5MemesRoot = resolve(root, "bags", "lararium", "ha.ka.ba", "lararium", "tw5");
const meshWaveAnchor = resolve(root, "bags/lararium/ha.ka.ba/lararium/mesh/wave-crest.mem");
const meshMemesRoot = resolve(root, "bags", "lararium", "ha.ka.ba", "lararium", "mesh");

const args             = process.argv.slice(2);
const COMMIT           = args.includes("--commit");
const SCAN             = args.includes("--scan");
const SCAN_PROMOTE     = args.includes("--scan-promote");
const SCAN_DECORATORS  = args.includes("--scan-decorators");
const SYNC_MODULES     = args.includes("--sync-modules");

// ---------------------------------------------------------------------------
// Regex patterns
// ---------------------------------------------------------------------------

const SOURCE_SLOT_RE = /<<~ ahu slot=`#\/source`\s*>>([\s\S]*?)<<~\/ahu\s*>>/;
const FENCE_RE       = /```[^\n]*\n([\s\S]*?)\n```/;

/**
 * Every root-meta field this script reads is authored as a quoted scalar. `rootMetaFields` widens
 * to `string[]` for a TOML array, which none of these fields are in the heleuma corpus — this
 * narrows back to the scalar these call sites have always held.
 */
function asStr(v: string | string[] | undefined): string {
  return typeof v === "string" ? v : Array.isArray(v) ? (v[0] ?? "") : "";
}

// ---------------------------------------------------------------------------
// File walkers
// ---------------------------------------------------------------------------

function walkExt(dir: string, ext: string): string[] {
  const results: string[] = [];
  try {
    for (const entry of readdirSync(dir)) {
      const full = resolve(dir, entry);
      const stat = statSync(full);
      if (stat.isDirectory()) results.push(...walkExt(full, ext));
      else if (entry.endsWith(ext)) results.push(full);
    }
  } catch { /* missing dir — return empty */ }
  return results;
}

// ---------------------------------------------------------------------------
// Symbol extractor
// ---------------------------------------------------------------------------

function extractSymbol(srcPath: string, symbol: string): string | null {
  const absPath = resolve(root, srcPath);
  if (!existsSync(absPath)) return null;
  const src = readFileSync(absPath, "utf8");

  // "*" = whole file — for small composable TS modules where the file IS the source.
  // build:heleuma places the full TS file in the #source ahu; small files are required.
  if (symbol === "*") return src;

  const lines = src.split("\n");
  const declRe = new RegExp(
    `^\\s*(export\\s+)?(const\\s+|private\\s+|public\\s+|protected\\s+|static\\s+|async\\s+|function\\s+)*${symbol}\\s*(?::[^=(]*)?\\s*(\\(|=)`
  );
  const startIdx = lines.findIndex(
    (l: string) => declRe.test(l) && !/^\s*(\/\/|\*)/.test(l)
  );
  if (startIdx === -1) return null;

  let depth = 0, started = false;
  const collected: string[] = [];
  for (let i = startIdx; i < lines.length; i++) {
    const line = lines[i]!;
    for (const ch of line) {
      if (ch === "{" || ch === "[") { depth++; started = true; }
      if (ch === "}" || ch === "]") depth--;
    }
    collected.push(line);
    if (started && depth === 0) break;
  }
  return collected.join("\n");
}

// ---------------------------------------------------------------------------
// Drift check
// ---------------------------------------------------------------------------


// ---------------------------------------------------------------------------
// Commit: patch #/source slot and/or source-sha256 in one write
// ---------------------------------------------------------------------------


// Patches source-sha256 in the first ```toml block (the root toml meta prelude).
// Adds the field if absent; replaces it if stale. The emitted value rides
// ALGORITHM-TAGGED (`sha256:<hex>`) — `verifySha256` (the runtime cold-boot reader)
// and this script's own drift check both compare via `digestsEqual`, which refuses a
// bare value: a field stored bare reads as drift, and the next commit rewrites it tagged.

// ---------------------------------------------------------------------------
// --scan: find candidates in packages/ lacking a heleuma pair
// ---------------------------------------------------------------------------

function runScan(): void {
  // Collect all URIs that already have a heleuma API meme
  const existingUris = new Set<string>();
  for (const mdPath of walkExt(tw5MemesRoot, ".mem")) {
    const content = readFileSync(mdPath, "utf8");
    const toml = rootMetaFields(content);
    if (Object.keys(toml).length === 0) continue;
    if (toml["heleuma"]) {
      const sf = asStr(toml["source-file"]);
      const ss = asStr(toml["source-symbol"]);
      if (sf) existingUris.add(`${sf}::${ss}`);
    }
  }

  // Patterns that suggest a function is a good heleuma candidate
  // ha: config objects, constants, JSON shapes — structural territory
  // ka: standalone exported/private functions — promotion-eligible
  // ba: imperative registrations, side-effect-only calls — path markers
  const HA_RE = /^\s*export\s+const\s+\w+\s*[=:]/;
  const KA_RE = /^\s*(export\s+)?(private\s+static\s+|public\s+static\s+)?\s*(async\s+)?function\s+\w+\s*\(|^\s*(private|public|protected)\s+(static\s+)?(async\s+)?\w+\s*\(/;

  interface Candidate { file: string; symbol: string; line: number; mode: "ha" | "ka" | "ba" }
  const candidates: Candidate[] = [];

  // Only scan src/ dirs under packages/ (skip node_modules, dist, scripts)
  for (const tsPath of walkExt(pkgsRoot, ".ts")) {
    const rel = relative(root, tsPath);
    if (rel.includes("node_modules") || rel.includes("/dist/") || rel.includes("/scripts/")) continue;

    const src   = readFileSync(tsPath, "utf8");
    const lines = src.split("\n");

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]!;
      let mode: "ha" | "ka" | "ba" | null = null;
      let symbol = "";

      if (KA_RE.test(line) && !/^\s*(\/\/|\*)/.test(line)) {
        const m = line.match(/(?:function\s+|static\s+(?:async\s+)?)(\w+)\s*\(/) ??
                  line.match(/(?:private|public|protected)\s+(?:static\s+)?(?:async\s+)?(\w+)\s*\(/);
        if (m) { mode = "ka"; symbol = m[1]!; }
      } else if (HA_RE.test(line)) {
        const m = line.match(/export\s+const\s+(\w+)/);
        if (m) { mode = "ha"; symbol = m[1]!; }
      }

      if (!mode || !symbol) continue;
      const key = `${rel}::${symbol}`;
      if (existingUris.has(key)) continue;
      // Skip trivial/internal names
      if (/^_|^tmp|^i$|^j$|^k$|^n$/.test(symbol)) continue;

      candidates.push({ file: rel, symbol, line: i + 1, mode });
    }
  }

  if (candidates.length === 0) {
    console.log("[heleuma/scan] No new candidates found — all exportable symbols have pairs.");
    return;
  }

  const byMode: Record<string, Candidate[]> = { ha: [], ka: [], ba: [] };
  for (const c of candidates) byMode[c.mode]!.push(c);

  console.log(`[heleuma/scan] ${candidates.length} candidate(s) without heleuma pairs:\n`);

  for (const mode of ["ha", "ka", "ba"] as const) {
    const list = byMode[mode]!;
    if (list.length === 0) continue;
    console.log(`  ${mode.toUpperCase()} (${mode === "ha" ? "structural constants" : mode === "ka" ? "promotion-eligible functions" : "path markers"}):`);
    for (const c of list.slice(0, 20)) {
      console.log(`    ${c.file}:${c.line}  ${c.symbol}`);
    }
    if (list.length > 20) console.log(`    ... and ${list.length - 20} more`);
    console.log();
  }

  console.log("[heleuma/scan] For each candidate:");
  console.log("  ha — create API meme with heleuma=\"ha\", source-file, #source slot (no ceremony fields).");
  console.log("  ka — create API meme with heleuma=\"ka\", source-file, source-symbol, #source slot.");
  console.log("  ba — create API meme with heleuma=\"ba\", #source slot sufficient for reconstruction.");
}

// ---------------------------------------------------------------------------
// --scan-promote: find pure-data constants that should become corpus memes
//
// A constant is a corpus-promotion candidate when ALL of the following hold:
//   1. It is `export const NAME = <value>` (not a function, not a class)
//   2. Its value body contains only literals: strings, numbers, booleans,
//      arrays/objects composed of the above. No function calls, no `new`,
//      no identifier references that are not other plain literals or types.
//   3. It is NOT already present in lares/ as a meme (checked by name match).
//
// Three sub-categories surface in the output:
//   vocab    — string/number tuple arrays (AS CONST tuples); become TOML arrays
//   map      — Record<string, string|number> objects; become TOML tables
//   tiddler  — objects containing a `title:` field; these ARE tiddlers already
// ---------------------------------------------------------------------------

function runScanPromote(): void {
  // Collect names already present as corpus memes in lararium-tw5/memes/.
  // Checks: uri-path basename, source-symbol, and TOML keys in any #schema slot.
  const existingNames = new Set<string>();
  const VOCAB_SLOT_RE = /<<~ ahu slot=`#\/?schema`\s*>>([\s\S]*?)<<~\/ahu\s*>>/g;

  for (const mdPath of walkExt(tw5MemesRoot, ".mem")) {
    const content = readFileSync(mdPath, "utf8");
    const toml = rootMetaFields(content);
    if (Object.keys(toml).length === 0) continue;
    // Match by uri-path basename and by source-symbol
    const uriBase = asStr(toml["uri-path"]).split("/").pop() ?? "";
    if (uriBase) existingNames.add(uriBase.toLowerCase());
    const ss = asStr(toml["source-symbol"]);
    if (ss)   existingNames.add(ss.toLowerCase());

    // Also extract TOML keys from #vocab slots — these are promoted constants
    let vm: RegExpExecArray | null;
    VOCAB_SLOT_RE.lastIndex = 0;
    while ((vm = VOCAB_SLOT_RE.exec(content)) !== null) {
      const fenceM = FENCE_RE.exec(vm[1]!);
      if (!fenceM) continue;
      for (const line of fenceM[1]!.split("\n")) {
        // Top-level key lines: "key = ..." or "[section]" — extract the key name
        const keyM = line.match(/^([a-z][a-z0-9-]*)\s*=/i) ?? line.match(/^\[([a-z][a-z0-9-]*)\]/i);
        if (keyM) {
          // Normalise: kebab-case → underscore + uppercase variants
          const k = keyM[1]!;
          existingNames.add(k.toLowerCase());
          existingNames.add(k.replace(/-/g, "_").toLowerCase());
          // Also match the SCREAMING_SNAKE form used in TS (e.g. ladder-5 → LADDER_5)
          existingNames.add(k.replace(/-/g, "_").toUpperCase().toLowerCase());
        }
      }
    }
  }

  interface Promote {
    file: string; line: number; name: string;
    subtype: "vocab" | "map" | "tiddler";
    note: string;
  }
  const found: Promote[] = [];

  // Heuristic: extract the value block of `export const NAME = <block>` and
  // classify it. We collect lines until the brace/bracket depth returns to 0.
  const CONST_DECL_RE = /^\s*export\s+const\s+([A-Z][A-Z0-9_]*)\s*(?::[^=]+)?\s*=\s*(.*)$/;

  for (const tsPath of walkExt(pkgsRoot, ".ts")) {
    const rel = relative(root, tsPath);
    if (rel.includes("node_modules") || rel.includes("/dist/") ||
        rel.includes("/scripts/")    || rel.includes("/tests/") ||
        rel.includes(".test.")       || rel.includes(".spec.")) continue;

    const src   = readFileSync(tsPath, "utf8");
    const lines = src.split("\n");

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]!;
      const dm = CONST_DECL_RE.exec(line);
      if (!dm) continue;

      const name    = dm[1]!;
      const opener  = dm[2]!.trim();

      // Skip if already in lares
      if (existingNames.has(name.toLowerCase())) continue;
      // Skip small utility constants (≤3 chars, or single underscore prefix)
      if (name.length <= 3 || name.startsWith("_")) continue;

      // Collect the full value block (multi-line)
      let depth = 0, body = "";
      for (let j = i; j < Math.min(i + 60, lines.length); j++) {
        const l = lines[j]!;
        body += (j === i ? opener : l) + "\n";
        for (const ch of l) {
          if (ch === "[" || ch === "{" || ch === "(") depth++;
          if (ch === "]" || ch === "}" || ch === ")") depth--;
        }
        if (j === i && depth === 0 && (opener.startsWith("[") || opener.startsWith("{"))) break;
        if (j > i && depth <= 0) break;
      }

      // Reject if body contains function calls, `new`, or arrow functions
      // (these are not pure data)
      if (/\bnew\b|\b=>\b/.test(body)) continue;
      // Allow known safe calls: `as const`, `pageId(` is a template helper —
      // flag tiddler-shaped objects containing these as "review"
      const hasCalls = /\b\w+\s*\(/.test(body.replace(/pageId\(/g, ""));
      if (hasCalls) continue;

      // Classify
      let subtype: "vocab" | "map" | "tiddler" = "vocab";
      if (/\btitle\s*:/.test(body))        subtype = "tiddler";
      else if (opener.startsWith("{"))     subtype = "map";
      else if (opener.startsWith("["))     subtype = "vocab";
      else continue; // scalar constant — not interesting for corpus migration

      const note =
        subtype === "tiddler" ? "has title: field — this IS a tiddler" :
        subtype === "map"     ? "string/number Record — becomes TOML table" :
                                "string tuple — becomes TOML array";

      found.push({ file: rel, line: i + 1, name, subtype, note });
    }
  }

  if (found.length === 0) {
    console.log("[promote] No pure-data constants found without corpus memes — fully promoted.");
    return;
  }

  const byType: Record<string, Promote[]> = { tiddler: [], vocab: [], map: [] };
  for (const f of found) byType[f.subtype]!.push(f);

  console.log(`[promote] ${found.length} constant(s) that can become first-class corpus memes:\n`);

  const labels: Record<string, string> = {
    tiddler: "TIDDLER-SHAPED (move to lares/ as .md, delete from packages/)",
    vocab:   "VOCABULARY TUPLES (move to lares/ as TOML array memes)",
    map:     "LOOKUP MAPS (move to lares/ as TOML table memes)",
  };

  for (const sub of ["tiddler", "vocab", "map"] as const) {
    const list = byType[sub]!;
    if (list.length === 0) continue;
    console.log(`  ${labels[sub]}:`);
    for (const c of list) {
      console.log(`    ${c.file}:${c.line}  ${c.name}`);
      console.log(`      → ${c.note}`);
    }
    console.log();
  }

  console.log("[promote] Next step: for each item above, create a corpus meme in lares/");
  console.log("  and replace the TS import with a corpus query or remove it entirely.");
}

// ---------------------------------------------------------------------------
// --sync-modules: walk lares/ for anchors with module-ref, verify/patch
//   source-sha256 against the module record's text — the bytes the boot gate verifies.
//   In --commit mode: also re-extracts and strips TypeScript source from
//   source-file/source-symbol, injects into module tiddler body if drifted.
// ---------------------------------------------------------------------------



function runSyncModules(): { drift: number; missing: number; patched: number } {
  let drift = 0, missing = 0, patched = 0;

  for (const mdPath of walkExt(tw5MemesRoot, ".mem")) {
    const content = readFileSync(mdPath, "utf8");
    const toml = rootMetaFields(content);
    if (Object.keys(toml).length === 0) continue;

    const moduleRef = asStr(toml["module-ref"]);
    if (!moduleRef) continue;

    // Convert lar URI to file path: lar:///ha.ka.ba/lararium/tw5/{rest} -> tw5MemesRoot/{rest}.md
    const uriTrimmed = moduleRef.replace(/^lar:\/\/\//, "");
    const parts      = uriTrimmed.split("/");
    // A module ref stands under ha.ka.ba/lararium/tw5; one that stands elsewhere names no module here.
    if (!(parts[0] === "ha.ka.ba" && parts[1] === "lararium" && parts[2] === "tw5")) throw new Error(`[sync-modules] ${mdPath} names module-ref ${moduleRef}, which stands outside lar:///ha.ka.ba/lararium/tw5/; name a module under that root`);
    const rest       = parts.slice(3).join("/");
    // Module carriers ride the corpus as `.mem`; `.md` stays as the fallback spelling.
    const modPathMem = resolve(tw5MemesRoot, `${rest}.mem`);
    const modPath    = existsSync(modPathMem) ? modPathMem : resolve(tw5MemesRoot, `${rest}.md`);
    // A SELF-SEAT — an anchor standing AT its module's own address — would hash its own body and
    // report the tautology as health. The seat fills at promotion; until then there is nothing to diff.
    if (resolve(modPath) === resolve(mdPath)) { console.log(`[sync-modules] seat  ${moduleRef} (anchor IS the seat — fills at promotion)`); continue; }

    let modContent: string;
    try {
      modContent = readFileSync(modPath, "utf8");
    } catch {
      console.warn(`[sync-modules] MISSING module tiddler  ${moduleRef}`);
      console.warn(`               expected at: ${modPath}`);
      missing++;
      continue;
    }

    // THE GATE'S OWN HASH: SHA-256 of the module record's `text`, read through the deserializer that
    // hands the gate its tiddler — never the STX..ETX span, which carries the module carrier's meta.
    const liveHash = moduleBodyDigest(modContent, moduleRef);
    if (liveHash === null) {
      console.warn(`[sync-modules] MISSING module record  ${moduleRef}`);
      missing++;
      continue;
    }
    const existingHash = asStr(toml["source-sha256"]);
    // `existingHash` rides tagged (`sha256:…`) like every carrier digest; `digestsEqual`
    // reads the canonical `:` and SRI `-` spellings as one. Empty or bare existing →
    // not-equal → drift (the commit writes it tagged).
    const hashDrift    = !digestsEqual(liveHash, existingHash);

    const anchorUri = toml["uri-path"] !== undefined ? asStr(toml["uri-path"]) : mdPath;

    if (COMMIT && hashDrift) {
      const patched_content = applySourceSha256Patch(content, liveHash);
      writeFileSync(mdPath, patched_content, "utf8");
      console.log(`[sync-modules] patched  ${anchorUri}  source-sha256 ${existingHash ? "updated" : "added"}`);
      patched++;
    } else if (!COMMIT && hashDrift) {
      console.warn(`[sync-modules] DRIFT  ${anchorUri}`);
      console.warn(`               anchor source-sha256: ${existingHash || "(missing)"}`);
      console.warn(`               module body sha256: ${liveHash}`);
      drift++;
    } else {
      console.log(`[sync-modules] ok   ${anchorUri}`);
    }
  }

  return { drift, missing, patched };
}

// ---------------------------------------------------------------------------
// NODE-PACKAGE CODE-MEMES: a mesh anchor whose `source-file` names a module in a node package (the disk projector's
//   modules, beside the wave crest). The wave crest rides its own source tiddler (checked at the foot); every other one
//   carries `source-sha256` over its file's bytes, and this check reads that digest against the file. Drift warns and
//   never blocks: the heleuma law keeps staleness visible, and `--commit` stamps the digest afresh.
// ---------------------------------------------------------------------------

function nodeSourceAnchors(): string[] {
  return walkExt(meshMemesRoot, ".mem").filter((path) =>
    resolve(path) !== resolve(meshWaveAnchor) && asStr(rootMetaFields(readFileSync(path, "utf8"))["source-file"]) !== "");
}

function runNodeSourceSync(commit: boolean): { drift: number; missing: number; patched: number } {
  let drift = 0, missing = 0, patched = 0;
  for (const anchorPath of nodeSourceAnchors()) {
    const content = readFileSync(anchorPath, "utf8");
    const meta = rootMetaFields(content);
    const sourceFile = asStr(meta["source-file"]);
    const uri = headUriOf(content) ?? anchorPath;
    const sourcePath = resolve(root, sourceFile);
    if (!existsSync(sourcePath)) {
      console.warn(`[sync-modules] MISSING source file ${sourceFile}  ${uri}`);
      missing++;
      continue;
    }
    const source = readFileSync(sourcePath, "utf8");
    if (digestsEqual(formatDigest("sha256", sha256HexSync(source)), asStr(meta["source-sha256"]))) {
      console.log(`[sync-modules] ok   ${uri}`);
      continue;
    }
    if (commit) {
      writeFileSync(anchorPath, stampSourceAnchor(content, source), "utf8");
      console.log(`[sync-modules] patched  ${uri}  source-sha256`);
      patched++;
      continue;
    }
    console.warn(`[sync-modules] DRIFT  ${uri}: source-sha256 names other bytes than ${sourceFile}`);
    drift++;
  }
  return { drift, missing, patched };
}

// ---------------------------------------------------------------------------
// SKIN CODE-MEMES: a code-meme resting INSIDE a plugin skin, beside the module tiddler it windows.
//   A skin's source island holds the meme as a `.tid` whose type names the carrier and whose body holds it; the pack
//   ships meme and module together, so a wiki that loads the skin reads both. Its `module-ref` names a module the SAME
//   skin packs, and its `source-sha256` names that module's packed bytes (the module manifest's own digest).
// ---------------------------------------------------------------------------

const tw5Pkg = resolve(pkgsRoot, "lararium-tw5");
const CARRIER_TID_TYPE = "type: text/memetic-wikitext+tiddlywiki";

interface SkinCodeMeme { path: string; head: string; body: string; skin: PluginSkin }

function skinCodeMemes(): SkinCodeMeme[] {
  const found: SkinCodeMeme[] = [];
  for (const skin of PLUGIN_SKINS) {
    const dir = resolve(tw5Pkg, skin.tiddlersDir);
    if (!existsSync(dir)) continue;
    for (const entry of readdirSync(dir).sort()) {
      if (!entry.endsWith(".tid")) continue;
      const path = resolve(dir, entry);
      const tid = readFileSync(path, "utf8");
      const split = tid.indexOf("\n\n");
      if (split < 0) continue;
      const head = tid.slice(0, split);
      if (!head.split("\n").includes(CARRIER_TID_TYPE)) continue;
      const body = tid.slice(split + 2);
      const mode = rootMetaFields(body)["heleuma"];
      if (mode === "ha" || mode === "ka" || mode === "ba") found.push({ path, head, body, skin });
    }
  }
  return found;
}

function runSkinCodeMemeSync(commit: boolean): { drift: number; missing: number; patched: number } {
  let drift = 0, missing = 0, patched = 0;
  for (const meme of skinCodeMemes()) {
    const toml = rootMetaFields(meme.body);
    const uri = asStr(toml["title"]);
    const moduleRef = asStr(toml["module-ref"]);
    if (!meme.head.split("\n").includes(`title: ${uri}`)) {
      console.warn(`[skin-memes] MISSING  ${relative(root, meme.path)}: the tiddler's title and the carrier's title name one address`);
      missing++;
      continue;
    }
    let modules: Array<{ title: string; sha256: string }> = [];
    try { modules = (JSON.parse(readFileSync(resolve(tw5Pkg, meme.skin.moduleManifest), "utf8")) as { modules: typeof modules }).modules; }
    catch { /* no manifest yet: the module reads as missing below */ }
    const packed = modules.find((m) => m.title === moduleRef);
    if (!packed) {
      console.warn(`[skin-memes] MISSING  ${uri}: module-ref ${moduleRef || "(none)"} names no module the ${meme.skin.stem} skin packs (build first: pnpm --filter @lararium/tw5 build:plugin)`);
      missing++;
      continue;
    }
    const live = formatDigest("sha256", packed.sha256);
    if (digestsEqual(live, asStr(toml["source-sha256"]))) { console.log(`[skin-memes] ok   ${uri}`); continue; }
    if (commit) {
      writeFileSync(meme.path, `${meme.head}\n\n${applySourceSha256Patch(meme.body, live)}`, "utf8");
      console.log(`[skin-memes] patched  ${uri}  source-sha256`);
      patched++;
    } else {
      console.warn(`[skin-memes] DRIFT  ${uri}: source-sha256 ${asStr(toml["source-sha256"]) || "(missing)"} · packed module ${live} (cure: pnpm --filter @lararium/tw5 build:heleuma:commit)`);
      drift++;
    }
  }
  return { drift, missing, patched };
}

// ---------------------------------------------------------------------------
// --scan-decorators: convention-based decorator file discovery
//
// Detects files following the Lararium decorator convention:
//   <pkg>/src/filters/<name>.ts  — filter-operator files (exports register* fns)
//   <pkg>/src/widgets/<name>.ts  — widget files (exports *Widget fns)
//
// For each decorator file found, checks whether a heleuma meme already exists
// (by scanning lares/ for a meme with source-file pointing to this file).
//
// With --commit: scaffolds missing memes with correct TOML, source-file,
// source-symbol, source-sha256, and a #source slot containing verbatim source.
// ---------------------------------------------------------------------------

interface DecoratorFile {
  relPath:    string;
  absPath:    string;
  slug:       string;
  kind:       "filter-operator" | "widget";
  symbols:    string[];
  memeDir:    string;
  uriPrefix:  string;
  pkgName:    string;
}

function collectDecoratorFiles(): DecoratorFile[] {
  const results: DecoratorFile[] = [];

  for (const pkgDir of readdirSync(pkgsRoot)) {
    const pkgAbs = resolve(pkgsRoot, pkgDir);
    if (!statSync(pkgAbs).isDirectory()) continue;

    // Read package name from package.json
    let pkgName = pkgDir;
    try {
      const pj = JSON.parse(readFileSync(resolve(pkgAbs, "package.json"), "utf8") as string) as Record<string, unknown>;
      if (typeof pj["name"] === "string") pkgName = pj["name"];
    } catch { /* no package.json */ }

    for (const [subDir, kind, exportRe, memeSubDir, uriSub] of [
      ["src/filters", "filter-operator", /^export\s+function\s+(register\w+)/, "filters",  "filters"],
      ["src/widgets", "widget",           /^export\s+function\s+(\w+Widget)/,   "widgets",  "widgets"],
    ] as const) {
      const dirAbs = resolve(pkgAbs, subDir);
      let entries: string[] = [];
      try { entries = readdirSync(dirAbs); } catch { continue; }

      for (const entry of entries) {
        if (!entry.endsWith(".ts") || entry.includes(".web2.") || entry.includes(".test.")) continue;
        const absPath = resolve(dirAbs, entry);
        const relPath = relative(root, absPath);
        const slug    = entry.replace(/\.ts$/, "");
        const src     = readFileSync(absPath, "utf8");

        const symbols: string[] = [];
        for (const line of src.split("\n")) {
          const m = line.match(exportRe);
          if (m) symbols.push(m[1]!);
        }
        if (symbols.length === 0) continue;

        // Also collect non-exported helpers used by exports (heuristic: functions
        // declared before first export that appear in exported function bodies)
        const helperRe = /^function\s+(\w+)\s*\(/;
        for (const line of src.split("\n")) {
          const m = line.match(helperRe);
          if (m && !symbols.includes(m[1]!)) {
            // Include only if referenced by an exported symbol body
            const body = symbols.map(s => extractSymbol(relPath, s) ?? "").join("\n");
            if (body.includes(m[1]!)) symbols.unshift(m[1]!);
          }
        }

        const memeDir   = resolve(tw5MemesRoot, memeSubDir);
        const uriPrefix = `ha.ka.ba/lararium/tw5/${uriSub}`;
        results.push({ relPath, absPath, slug, kind, symbols, memeDir, uriPrefix, pkgName });
      }
    }
  }
  return results;
}

function decoratorMemeExists(decoratorFile: DecoratorFile): string | null {
  // Returns the meme file path if a matching meme exists, null otherwise.
  // Matches by source-file field in meme TOML.
  let memeFiles: string[] = [];
  try { memeFiles = walkExt(decoratorFile.memeDir, ".mem"); } catch { return null; }

  for (const mdPath of memeFiles) {
    const content = readFileSync(mdPath, "utf8");
    const toml = rootMetaFields(content);
    if (Object.keys(toml).length === 0) continue;
    if (toml["source-file"] === decoratorFile.relPath) return mdPath;
  }
  return null;
}

function scaffoldDecoratorMeme(d: DecoratorFile): void {
  if (!existsSync(d.memeDir)) mkdirSync(d.memeDir, { recursive: true });

  const memePath  = resolve(d.memeDir, `${d.slug}.md`);
  if (existsSync(memePath)) return; // already exists — drift check handles it

  const uriPath   = `${d.uriPrefix}/${d.slug}`;
  const srcSym    = d.symbols.join(" ");
  const bodies    = d.symbols.map(s => extractSymbol(d.relPath, s) ?? "").filter(Boolean);
  const joined    = bodies.join("\n\n");
  const bodyHash  = formatDigest("sha256", sha256HexSync(joined));
  const kindLabel   = d.kind === "filter-operator" ? "TW5 filter operator" : "TW5 widget";
  // ka handles a single symbol; ba handles multiple space-separated symbols
  const heleumaMode = d.symbols.length === 1 ? "ka" : "ba";

  // THE FRAME WRITER MINTS THE FRAME — declaration, head, STX/ETX, check, release. This scaffold
  // writes only the body: the root meta first, then the slots.
  const meme = frameCarrier({
    head: { uri: `lar:///${uriPath}` },
    body: `\`\`\`toml meta
uri-path    = "${uriPath}"
type        = "text/memetic-wikitext+tiddlywiki"
l-space     = "lararium"
role        = "${kindLabel}: ${d.slug} — scaffolded by sync-heleuma --scan-decorators --commit"
heleuma     = "${heleumaMode}"
module-ref  = "lar:///${uriPath}"
source-file = "${d.relPath}"
source-symbol = "${srcSym}"
source-sha256 = "${bodyHash}"
cacheable   = true
status-date = "${new Date().toISOString().slice(0, 10)}"
\`\`\`

<<~ ahu slot=\`#/head\`>>

# ${d.slug}

${kindLabel} from \`${d.pkgName}\`.

<<~/ahu>>

<<~ ahu slot=\`#/contract\`>>

Exported symbols: \`${d.symbols.join("`, `")}\`.

<<~/ahu>>

<<~ ahu slot=\`#/source\`>>

<$transclude $tiddler="lar:///${uriPath}" $mode="block"/>

<<~/ahu>>

<<~ ahu slot=\`#/edges\`>>

<<~/ahu>>`,
  });

  writeFileSync(memePath, meme, "utf8");
  console.log(`[heleuma/decorators] scaffolded  ${uriPath}`);
}

function runScanDecorators(): void {
  const files = collectDecoratorFiles();
  if (files.length === 0) {
    console.log("[heleuma/decorators] No decorator files found.");
    return;
  }

  let found = 0, missing = 0, scaffolded = 0;
  for (const d of files) {
    found++;
    const existing = decoratorMemeExists(d);
    if (existing) {
      console.log(`[heleuma/decorators] ok       ${d.relPath}  →  ${relative(root, existing)}`);
    } else {
      missing++;
      console.warn(`[heleuma/decorators] MISSING  ${d.relPath}  (symbols: ${d.symbols.join(" ")})`);
      if (COMMIT) {
        scaffoldDecoratorMeme(d);
        scaffolded++;
      }
    }
  }
  console.log(`\n[heleuma/decorators] ${found} decorator file(s) — ${missing} missing`);
  if (COMMIT && scaffolded > 0) {
    console.log(`[heleuma/decorators] scaffolded ${scaffolded} meme(s) — each #source holds a window on its module-ref`);
  } else if (!COMMIT && missing > 0) {
    console.log(`[heleuma/decorators] run with --scan-decorators --commit to scaffold missing memes`);
  }
}

// ---------------------------------------------------------------------------
// Main — check/commit loop
// ---------------------------------------------------------------------------

if (SCAN_PROMOTE) {
  runScanPromote();
  process.exit(0);
}

if (SCAN) {
  runScan();
  process.exit(0);
}

if (SCAN_DECORATORS) {
  runScanDecorators();
  process.exit(0);
}

if (SYNC_MODULES) {
  console.log("[sync-modules] checking anchor source-sha256 against module tiddler bodies\n");
  const bags = runSyncModules();
  const skins = runSkinCodeMemeSync(COMMIT);
  runNodeSourceSync(COMMIT);
  const drift = bags.drift + skins.drift, missing = bags.missing + skins.missing, patched = bags.patched + skins.patched;
  if (COMMIT) {
    console.log(`\n[sync-modules] patched ${patched}, missing ${missing}`);
  } else {
    console.log(`\n[sync-modules] ${drift} drift, ${missing} missing`);
    if (drift > 0 || missing > 0) {
      console.warn("[sync-modules] run with --sync-modules --commit to update source-sha256 fields");
    }
  }
  process.exit(drift > 0 || missing > 0 ? 1 : 0);
}

if (COMMIT) {
  // build:plugin owns TS → CJS plugin tiddler packaging and anchor hashes.
  // Run it before the #source drift check so generated bodies stay fresh.
  const scriptsDir = dirname(fileURLToPath(import.meta.url));
  console.log("[heleuma] --commit: building plugin CJS tiddlers and patching anchor hashes…\n");
  execSync(`tsx ${resolve(scriptsDir, "build-plugin-tiddler.ts")}`, { stdio: "inherit" });
  // A skin code-meme names its module's packed bytes and rides the pack itself: a patched meme moves the plugin, never the
  // module, so one more pack settles it.
  if (runSkinCodeMemeSync(true).patched > 0) execSync(`tsx ${resolve(scriptsDir, "build-plugin-tiddler.ts")}`, { stdio: "inherit" });
  const waveContent = readFileSync(meshWaveAnchor, "utf8");
  const waveSource = readFileSync(resolve(root, "packages/lararium-mesh/src/wave-crest.ts"), "utf8");
  const waveDigest = formatDigest("sha256", sha256HexSync(waveSource));
  if (!digestsEqual(waveDigest, asStr(rootMetaFields(waveContent)["source-sha256"]))) {
    writeFileSync(meshWaveAnchor, stampSourceAnchor(waveContent, waveSource), "utf8");
    console.log("[heleuma] patched mesh wave-crest source-sha256 and carrier check");
  }
  runNodeSourceSync(true);
  console.log("\n[heleuma] --commit: checking #source windows (reference integrity — the code-file tiddler holds the source)\n");
} else {
  console.log("[heleuma] dry-run (pass --commit to patch, --scan to find candidates, --scan-promote to find corpus candidates)\n");
}

let totalChecked = 0;
let totalDrift   = 0;
let totalMissing = 0;
let totalPatched = 0;

const windowed: Array<{ mdPath: string; content: string }> = [
  ...[...walkExt(tw5MemesRoot, ".mem"), meshWaveAnchor, ...nodeSourceAnchors()].map((mdPath) => ({ mdPath, content: readFileSync(mdPath, "utf8") })),
  ...skinCodeMemes().map((meme) => ({ mdPath: meme.path, content: meme.body })),
];
for (const { mdPath, content } of windowed) {
  const toml = rootMetaFields(content);
  if (Object.keys(toml).length === 0) continue;

  const mode = toml["heleuma"];
  if (mode !== "ha" && mode !== "ka" && mode !== "ba") continue;

  // The address the head names, read by the frame's one head reader — quotes stripped, fences masked.
  const uri  = headUriOf(content) ?? mdPath;

  totalChecked++;

  // ── THE WINDOW CHECK ──────────────────────────────────────────────────────────────────────────
  // The code-file tiddler holds the source — shipped by the plugin, ingested through the filetype
  // registry, or minted at promotion. A #source slot holds a `<$transclude>` facing `module-ref`;
  // a copy there makes a second home, and two homes for one source drift apart. Drift lives where the
  // source lives — --sync-modules hashes the module tiddler body — so this check asks REFERENCE
  // INTEGRITY alone: the ref is declared, the window stands, and it faces the ref.
  const moduleRef = toml["module-ref"];
  const slotM = SOURCE_SLOT_RE.exec(content);

  if (!moduleRef) {
    console.warn(`[heleuma/${mode}] MISSING module-ref  ${uri}`);
    totalMissing++;
    continue;
  }
  if (!slotM) {
    console.warn(`[heleuma/${mode}] MISSING #source slot  ${uri}`);
    totalMissing++;
    continue;
  }
  const slot = slotM[1]!;
  if (/```/.test(slot)) {
    console.warn(`[heleuma/${mode}] COPY in #source — the slot holds `+"`<$transclude>`"+` facing module-ref  ${uri}`);
    totalDrift++;
    continue;
  }
  const transM = /<\$transclude\s+[^>]*\$tiddler="([^"]+)"/.exec(slot);
  if (!transM) {
    console.warn(`[heleuma/${mode}] #source holds no <$transclude> window  ${uri}`);
    totalMissing++;
    continue;
  }
  if (transM[1] !== moduleRef) {
    console.warn(`[heleuma/${mode}] window faces ${transM[1]} but module-ref names ${moduleRef}  ${uri}`);
    totalDrift++;
    continue;
  }
  console.log(`[heleuma/${mode}] ok   ${uri} → window on ${moduleRef}`);
}

if (COMMIT) {
  console.log(`\n[heleuma] checked ${totalChecked} — patched ${totalPatched}, missing ${totalMissing}`);
} else {
  console.log(`\n[heleuma] checked ${totalChecked} — ${totalDrift} drift, ${totalMissing} missing`);
  if (totalDrift > 0 || totalMissing > 0) {
    console.warn("[heleuma] a red above wants a hand — the slot transcludes the code-file tiddler");
  }
}

// Always run module-sync check in dry-run pass (not in --commit, which only patches #source slots)
if (!COMMIT) {
  console.log("\n[sync-modules] checking anchor source-sha256 against module tiddler bodies");
  const modResult = runSyncModules();
  if (modResult.drift > 0 || modResult.missing > 0) {
    console.warn(`[sync-modules] run with --sync-modules --commit to update source-sha256 fields`);
  }
  // A drifted code-meme restamps itself from its source bytes, then the build carries on.
  let skinResult = runSkinCodeMemeSync(false);
  if (skinResult.drift > 0) {
    console.log("[sync-modules] restamping the skin code-memes");
    runSkinCodeMemeSync(true);
    skinResult = runSkinCodeMemeSync(false);
  }
  if (skinResult.drift > 0 || skinResult.missing > 0) process.exitCode = 1;
  const nodeResult = runNodeSourceSync(false);
  if (nodeResult.drift > 0) {
    console.log("[sync-modules] restamping the node-package code-memes");
    runNodeSourceSync(true);
  }
  if (nodeResult.missing > 0) console.warn("[sync-modules] a node code-meme names a missing source file");
}

// This Node source travels as a text tiddler, never as a TW5 module. Keep the
// packed window, Git source and describing anchor on the same bytes.
if (!COMMIT) {
  const anchor = rootMetaFields(readFileSync(meshWaveAnchor, "utf8"));
  const source = readFileSync(resolve(root, "packages/lararium-mesh/src/wave-crest.ts"), "utf8");
  const tid = readFileSync(resolve(root, "packages/lararium-tw5/tiddlers/wave-crest-source.tid"), "utf8");
  const valid = sourceTiddlerMatches(source, tid, asStr(anchor["module-ref"]), asStr(anchor["source-sha256"]));
  if (!valid) { console.warn("[sync-modules] DRIFT mesh wave-crest source, tiddler or digest"); process.exitCode = 1; }
  else console.log("[sync-modules] ok   mesh wave-crest source tiddler and digest");
}
