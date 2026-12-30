/*\
title: lar:///ha.ka.ba/lararium/tw5/filters/lar-draft-owner
type: application/javascript
module-type: filteroperator
\*/
/**
 * Who drafts, and which drafts a reader may call their own, each off the draft's own title and the name the wiki holds:
 *
 *   [<draft>lar.draft.by[]]               -> the key of the face that drafts, off the title alone; `lar.who` draws the name
 *   [all[tiddlers]lar.draft.mine[]]       -> the drafts this wiki's own face wrote, or that name nobody
 *
 * Both ask nothing of a house: a title, a `draft.of` field and the core's `$:/status/UserName`. So they rest in the grammar, and a
 * wiki that loads the grammar alone answers as a house does. The store's questions about a draft (filters/lar-draft) stay with the house.
 *
 * THE LIMIT. A drafter reads only as a house's 12-character key (`drafterOf`). The core's own "Draft of 'X' by Mara" names nobody
 * this rule can hear, so on a wiki with no house every such draft counts as the reader's own.
 */
import { drafterOf } from "@lararium/mesh/draft-title";

type Source = (callback: (tiddler: unknown, title: string) => void) => void;
interface Operator { readonly operand: string; readonly suffix?: string }
interface Options { readonly wiki?: { getTiddlerText?(title: string): string | undefined } }

const by = (source: Source): string[] => {
  const out: string[] = [];
  source((_tiddler, title) => { const key = drafterOf(title); if (key !== null) out.push(key); });
  return out;
};
const mine = (source: Source, _operator: Operator, options: Options): string[] => {
  const me = options.wiki?.getTiddlerText?.("$:/status/UserName"), out: string[] = [];
  source((tiddler, title) => {
    const drafts = (tiddler as { fields?: Record<string, unknown> } | undefined)?.fields?.["draft.of"] !== undefined, key = drafterOf(title);
    if (drafts && (key === null || key === me)) out.push(title);
  });
  return out;
};

export { by as "lar.draft.by", mine as "lar.draft.mine" };
