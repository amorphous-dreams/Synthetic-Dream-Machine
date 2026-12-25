/*\
title: lar:///ha.ka.ba/lararium/tw5/filters/prefix
type: application/javascript
module-type: filteroperator
\*/
/**
 * TiddlyWiki's own `prefix` operator over the title index (`../modules/title-indexer.ts`): where a run opens on the wiki itself, it
 * reads the titles the prefix names and walks no others. Every other run, and `!prefix` and `prefix:caseinsensitive`, reads its input as the core does.
 */
import type { TW5FilterOperator, TW5FilterSource } from "../types/tiddlywiki.js";

export const prefix = (source: TW5FilterSource & { byPrefix?: (prefix: string) => string[] }, operator: TW5FilterOperator): string[] => {
  const loose = operator.suffixes?.[0]?.includes("caseinsensitive") === true, not = operator.prefix === "!";
  if (!loose && !not && operator.operand !== "" && source.byPrefix) return source.byPrefix(operator.operand);
  const head = loose ? operator.operand.toLowerCase() : operator.operand, out: string[] = [];
  source((_tiddler, title) => { if ((loose ? title.toLowerCase() : title).startsWith(head) !== not) out.push(title); });
  return out;
};
