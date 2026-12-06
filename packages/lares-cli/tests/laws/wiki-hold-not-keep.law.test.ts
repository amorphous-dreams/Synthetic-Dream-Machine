/**
 * WIKIS ARE HELD, THE RITE KEEPS (lar:///ha.ka.ba/kahua/memory/work/hold-not-keep).
 *
 * Operator ruling 2026-12-04 (`hold|held` wela or anu): the cooling-exempt sense of a wiki takes the word HOLD, and `keep` returns
 * to the keep rite alone (`carriage.house.keeps`, `realm.seal.keeps`, the keep lei). This law reads every tracked file and names
 * each line that still spells the wiki-keep sense: the old carrier addresses, the old config titles, the old verbs and the old
 * budget and cap names. A renamed surface that drifts back reads red here, with its file and line.
 *
 * Inputs: `git ls-files`, minus the scratch research logs and this file. Control: a planted line reads red.
 *
 * Law: lar:///ha.ka.ba/lares/docs/pono/cli-test-laws#/the-laws
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join, resolve, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const HERE = fileURLToPath(import.meta.url);
const REPO = resolve(dirname(HERE), "../../../..");

/** Each spelling of the wiki-keep sense, with the word that replaces it. */
const OLD_SPELLINGS: ReadonlyArray<readonly [RegExp, string]> = [
  [/engine\.wiki\.(un)?keeps/, "lar:///engine.wiki.holds · lar:///engine.wiki.releases"],
  [/\$:\/config\/lares\/keep\b/, "$:/config/lares/hold"],
  [/config\/lares\/wiki\/keep-budget/, "$:/config/lares/wiki/hold-budget"],
  [/keep-budget|keepBudget|KEEP_BUDGET|KeepBudget/, "hold-budget · holdBudget · HOLD_BUDGET"],
  [/keep-warm/, "held"],
  [/unkeepAll/, "releaseAll"],
  [/wiki-(un)?keep\b/, "wiki-hold · wiki-release"],
  [/lares wiki (un)?keep\b/, "lares wiki hold · lares wiki release"],
  [/KEEP_LIST|keepList|KeepList|keep-list/, "hold list names"],
];

/** The lines of `text` that spell an old wiki-keep word: one `line: spelling -> word` row each. */
export function oldSpellingsIn(text: string): string[] {
  const rows: string[] = [];
  text.split("\n").forEach((line, i) => {
    for (const [pattern, word] of OLD_SPELLINGS) if (pattern.test(line)) rows.push(`${i + 1}: ${pattern.source} -> ${word}`);
  });
  return rows;
}

function trackedFiles(): string[] {
  const out = execFileSync("git", ["ls-files", "-z"], { cwd: REPO, maxBuffer: 256 * 1024 * 1024 }).toString("utf8");
  return out.split("\0").filter((f) => f !== "" && !f.startsWith("genesis/cas/") && join(REPO, f) !== HERE);
}

describe("the wiki-keep sense stands renamed to hold", () => {
  test("no tracked file names the wiki-keep sense", () => {
    const found: string[] = [];
    for (const file of trackedFiles()) {
      let text: string;
      try { text = readFileSync(join(REPO, file), "utf8"); } catch { continue; }
      for (const row of oldSpellingsIn(text)) found.push(`${relative(REPO, join(REPO, file))}:${row}`);
    }
    expect(found, "wikis are held and the rite keeps; rename each line to its hold word").toEqual([]);
  }, 60_000); // the sweep reads every tracked file: a loaded disk takes past the 5 s default

  test("CONTROL: a planted line reads red", () => {
    expect(oldSpellingsIn("see lar:///engine.wiki.keeps and `lares wiki keep x`")).toHaveLength(2);
    expect(oldSpellingsIn("the rite keeps: lar:///carriage.house.keeps and the keep lei")).toEqual([]);
  });
});
