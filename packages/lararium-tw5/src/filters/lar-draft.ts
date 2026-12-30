/*\
title: lar:///ha.ka.ba/lararium/tw5/filters/lar-draft
type: application/javascript
module-type: filteroperator
\*/
/**
 * What a draft may ask about the page it left (`draft-fork.ts`), each from the draft's own title:
 *
 *   [<draft>lar.draft.state[]]            -> still | moved | clash | page-gone | no-fork-point | copy | renamed
 *   [<draft>lar.draft.changed[]]          -> each field the page moved and the draft has yet to hold
 *   [<draft>lar.draft.clashes[]]          -> each field where both moved one line, or one short value
 *   [<draft>lar.draft.side:theirs[text]]  -> that field as `base`, `mine`, `theirs` or `merged` says it
 *   [<draft>lar.draft.seen[]]             -> the reading a preview draws, for `lar-draft-accept` to hand back
 *
 * Who drafts, and which drafts a reader may call their own, ask nothing of the layers: filters/lar-draft-owner (the grammar's) answers both.
 *
 * A title that drafts nothing, and a wiki no layers feed, answer nothing. Every answer reads the layers as they stand and writes nothing.
 */
import type { DraftAnswer, DraftAnswers, DraftSide } from "../draft-fork.js";

type Source = (callback: (tiddler: unknown, title: string) => void) => void;
interface Operator { readonly operand: string; readonly suffix?: string }
interface Options { readonly wiki?: { readonly draftAnswers?: DraftAnswers } }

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

export { state as "lar.draft.state", changed as "lar.draft.changed", clashes as "lar.draft.clashes", side as "lar.draft.side", seen as "lar.draft.seen" };
