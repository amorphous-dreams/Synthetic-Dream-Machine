/*\
title: lar:///ha.ka.ba/lararium/tw5/filters/stack
type: application/javascript
module-type: filteroperator
\*/
import type { TW5FilterSource, TW5FilterOperator } from "../types/tiddlywiki.js";
import { stackOf } from "../has-stack.js";

declare const $tw: { utils: { parseStringArray(value: string): string[] | null } };

/** Read a tiddler's tags defensively (TW5 holds an array; raw fields may hold a string). */
function tagsOf(fields: Record<string, unknown> | undefined): string[] {
  const t = fields?.["tags"];
  if (Array.isArray(t)) return t.filter((x): x is string => typeof x === "string");
  return typeof t === "string" ? $tw.utils.parseStringArray(t) ?? [] : [];
}

/**
 * stack[] — emit each input carrier's has-stack URIs (deduped).
 * stack:has[<uri>] — keep carriers whose stack holds the lar:/// operand
 * (TW5 speaks `has` natively; this operator speaks it by full address).
 */
export function stack(source: TW5FilterSource, operator: TW5FilterOperator): string[] {
  const suffix  = operator.suffix ?? "";
  const operand = operator.operand ?? "";
  const results: string[] = [];

  if (suffix === "has") {
    source(function (tiddler, title: string) {
      if (!tiddler) return;
      if (!operand.startsWith("lar:///")) return;
      const entries = stackOf(tagsOf(tiddler.fields as Record<string, unknown>));
      if (entries.some((e) => e.uri === operand)) results.push(title);
    });
    return results;
  }

  const seen = new Set<string>();
  source(function (tiddler) {
    if (!tiddler) return;
    for (const e of stackOf(tagsOf(tiddler.fields as Record<string, unknown>))) {
      if (e.uri && !seen.has(e.uri)) {
        seen.add(e.uri);
        results.push(e.uri);
      }
    }
  });
  return results;
}
