/**
 * check-sigil-alignment — verifies that every SharktoothSigil tiddler names a law meme that stands in canon, and that
 * the meme names the tiddler back.
 *
 * Checks:
 *   1. Every sigil-*.tid has a lar-pono-uri field.
 *   2. The lar-pono-uri target (its fragment dropped) rests as a canon meme: `lar:///ha.ka.ba/<path>` at
 *      `bags/<bag>/ha.ka.ba/<path>.mem` in some bag.
 *   3. The meme names the tiddler back by its exact address, quoted or ticked: in its `tags` field, a
 *      ``<<~ loulou uri=`…/sigil-*`>>`` link, or a ``<<~ pranala slot=`#tiddler` … to=`…/sigil-*`>>`` edge. The boot seed
 *      (`lar:///ha.ka.ba/lares/api/noosphere-boot`) stands exempt: a byte-stable cacheable seed names no tiddler, so a sigil
 *      it defines points at it one way.
 *
 * Exit 1 if any check fails (for CI integration).
 */

import { readFileSync, existsSync, readdirSync } from "fs";
import { join, basename } from "path";

const ROOT = join(import.meta.dirname, "../../..");
const TIDDLERS_DIR = join(ROOT, "packages/lararium-tw5/tiddlers");

interface CheckResult {
  tiddler: string;
  pass: boolean;
  issues: string[];
}

// ── helpers ──────────────────────────────────────────────────────────────────

function parseFrontmatterField(content: string, field: string): string | null {
  // Matches "field: value" in the tiddler frontmatter (before first blank line + body)
  const re = new RegExp(`^${field}:\\s*(.+)$`, "m");
  const m = content.match(re);
  return m ? m[1]!.trim() : null;
}

const BAGS_DIR = join(ROOT, "bags");
/** The boot seed: byte-stable and cacheable, so it carries no back-link to the sigils it defines. */
const BOOT_SEED = "lar:///ha.ka.ba/lares/api/noosphere-boot";

/** The canon meme a `lar:///ha.ka.ba/<path>[#frag]` address rests at, in whichever bag holds it; null where none does. */
function memePathOf(uri: string): string | null {
  const path = uri.replace(/#.*$/, "").replace(/^lar:\/\/\//, "");
  for (const bag of readdirSync(BAGS_DIR)) {
    const at = join(BAGS_DIR, bag, `${path}.mem`);
    if (existsSync(at)) return at;
  }
  return null;
}

/** Whether the meme names this tiddler's exact address, quoted or ticked (a tags entry, a loulou link, a pranala edge). */
function namesTiddlerBack(memeContent: string, tiddlerName: string): boolean {
  const tiddlerUri = `lar:///ha.ka.ba/lararium/tw5/tiddlers/${tiddlerName}`;
  return memeContent.includes(`"${tiddlerUri}"`) || memeContent.includes(`\`${tiddlerUri}\``);
}

// ── main ─────────────────────────────────────────────────────────────────────

const results: CheckResult[] = [];
let totalIssues = 0;

// Check 1 + 2: every sigil tiddler has lar-pono-uri and target file exists
const tiddlerFiles = readdirSync(TIDDLERS_DIR)
  .filter(f => f.startsWith("sigil-") && f.endsWith(".tid"))
  .sort();

for (const filename of tiddlerFiles) {
  const filepath = join(TIDDLERS_DIR, filename);
  const content = readFileSync(filepath, "utf-8");
  const issues: string[] = [];

  const isSharktoothSigil = content.includes("lar:///ha.ka.ba/tags/SharktoothSigil");
  if (!isSharktoothSigil) {
    // Skip tiddlers not tagged as SharktoothSigil
    continue;
  }

  const ponoUri = parseFrontmatterField(content, "lar-pono-uri");
  if (!ponoUri) {
    issues.push("missing lar-pono-uri field");
  } else {
    const memePath = memePathOf(ponoUri);
    if (memePath === null) {
      issues.push(`lar-pono-uri target rests as no canon meme: ${ponoUri}`);
    } else {
      // Check 3: the meme names this tiddler back
      const tiddlerName = basename(filename, ".tid"); // e.g. "sigil-aka"
      if (ponoUri.replace(/#.*$/, "") !== BOOT_SEED && !namesTiddlerBack(readFileSync(memePath, "utf-8"), tiddlerName)) {
        issues.push(`${memePath.slice(ROOT.length + 1)} names no lar:///ha.ka.ba/lararium/tw5/tiddlers/${tiddlerName} back (tags, loulou or pranala)`);
      }
    }
  }

  results.push({ tiddler: filename, pass: issues.length === 0, issues });
  totalIssues += issues.length;
}

// ── report ───────────────────────────────────────────────────────────────────

const passes = results.filter(r => r.pass).length;
const fails  = results.filter(r => !r.pass).length;

console.log(`\nSigil alignment check — ${tiddlerFiles.length} SharktoothSigil tiddlers\n`);

for (const r of results) {
  if (r.pass) {
    console.log(`  ✓  ${r.tiddler}`);
  } else {
    console.log(`  ✗  ${r.tiddler}`);
    for (const issue of r.issues) {
      console.log(`       → ${issue}`);
    }
  }
}

console.log(`\n${passes} pass  ${fails} fail  (${totalIssues} issue${totalIssues === 1 ? "" : "s"})`);

if (fails > 0) {
  process.exit(1);
}
