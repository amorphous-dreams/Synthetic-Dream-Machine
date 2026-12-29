/*\
title: lar:///ha.ka.ba/lararium/tw5/filters/lar-draft
type: application/javascript
module-type: filteroperator
\*/
/**
 * What a draft may ask about the page it left (`draft-fork.ts`), each from the draft's own title:
 *
 *   [<draft>lar.draft.state[]]            -> still | moved | clash | page-gone | no-fork-point | copy
 *   [<draft>lar.draft.changed[]]          -> each field the page moved and the draft has yet to hold
 *   [<draft>lar.draft.clashes[]]          -> each field where both moved one line, or one short value
 *   [<draft>lar.draft.side:theirs[text]]  -> that field as `base`, `mine`, `theirs` or `merged` says it
 *   [<draft>lar.draft.seen[]]             -> the reading a preview draws, for `lar-draft-accept` to hand back
 *
 *   [<draft>lar.draft.by[]]               -> the key of the face that drafts, off the title alone; `lar.who` draws the name
 *   [all[tiddlers]lar.draft.mine[]]       -> the drafts this wiki's own face wrote, or that name nobody
 *
 * A title that drafts nothing, and a wiki no layers feed, answer nothing. Every answer reads the layers as they stand and writes nothing.
 */
import { handOfDraft } from "@lararium/mesh/draft-title";
import type { DraftAnswer, DraftAnswers, DraftSide } from "../draft-fork.js";

type Source = (callback: (tiddler: unknown, title: string) => void) => void;
interface Operator { readonly operand: string; readonly suffix?: string }
interface Options { readonly wiki?: { readonly draftAnswers?: DraftAnswers; getTiddlerText?(title: string): string | undefined } }

const asks = (say: (answer: DraftAnswer, operator: Operator) => readonly string[]) => (source: Source, operator: Operator, options: Options): string[] => {
  const out: string[] = [];
  source((_tiddler, title) => { const answer = options.wiki?.draftAnswers?.of(title); if (answer) out.push(...say(answer, operator)); });
  return out;
};
const SIDES = new Set<string>(["base", "mine", "theirs", "merged"]);

const state = asks(({ state }) => [state]);
const changed = asks(({ changed }) => changed);
const clashes = asks(({ clashes }) => clashes);
const side = asks((answer, { suffix, operand }) => SIDES.has(suffix ?? "") ? [answer.side(suffix as DraftSide, operand)] : []);
const seen = asks(({ seen }) => seen === "" ? [] : [seen]);

const by = (source: Source): string[] => {
  const out: string[] = [];
  source((_tiddler, title) => { const hand = handOfDraft(title); if (hand !== null) out.push(hand); });
  return out;
};
const mine = (source: Source, _operator: Operator, options: Options): string[] => {
  const me = options.wiki?.getTiddlerText?.("$:/status/UserName"), out: string[] = [];
  source((tiddler, title) => {
    const drafts = (tiddler as { fields?: Record<string, unknown> } | undefined)?.fields?.["draft.of"] !== undefined, hand = handOfDraft(title);
    if (drafts && (hand === null || hand === me)) out.push(title);
  });
  return out;
};

export { by as "lar.draft.by", mine as "lar.draft.mine", state as "lar.draft.state", changed as "lar.draft.changed", clashes as "lar.draft.clashes", side as "lar.draft.side", seen as "lar.draft.seen" };
