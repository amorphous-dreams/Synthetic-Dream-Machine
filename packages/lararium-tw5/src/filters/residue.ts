/*\
title: lar:///ha.ka.ba/lararium/tw5/filters/residue
type: application/javascript
module-type: filteroperator
\*/
/**
 * residue — THE RESIDUE ARITHMETIC AS A FILTER OPERATOR in the wiki VM (lar:///ha.ka.ba/kahua/memory/work/residue-in-wiki).
 *
 *   [<record>lares.residue[ratio]]       the bytes standing over the bytes written, four places; empty where nothing counted
 *   [<record>lares.residue[net-delta]]   the wiki's signed net change across the stream
 *   [<record>lares.residue[churn]]       its inverse
 *
 * Each input title reads from its stored `written-bytes`, `standing-bytes`, `wiki-bytes-at-om` and `wiki-bytes-after` fields; the
 * math stands in `../residue-math.ts`, which the CLI gauge imports as well. A view the grammar does not name THROWS.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/working-memory-stage
 */
import type { TW5FilterOperator, TW5FilterSource, TW5Wiki } from "../types/tiddlywiki.js";
import { deltaOfRecord, ratioOfRecord } from "../residue-math.js";

const VIEWS = ["ratio", "net-delta", "churn"] as const;
type DeltaView = "net-delta" | "churn";

function residue(source: TW5FilterSource, operator: TW5FilterOperator, options: { wiki: TW5Wiki }): string[] {
  const view = (operator.operand || "").trim() || "ratio";
  if (!(VIEWS as readonly string[]).includes(view)) throw new Error(`lares.residue: unknown view "${view}"; views: ${VIEWS.join(" · ")}`);
  const out: string[] = [];
  source((tiddler, title) => {
    const f = ((tiddler ?? options.wiki.getTiddler(title)) as { fields?: Record<string, unknown> } | undefined)?.fields ?? {};
    if (view === "ratio") { out.push(ratioOfRecord(f)); return; }
    const d = deltaOfRecord(f);
    if (d !== null) out.push(d[view as DeltaView]);
  });
  return out;
}

export { residue as "lares.residue" };
