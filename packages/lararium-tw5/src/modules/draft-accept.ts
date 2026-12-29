/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/draft-accept
type: application/javascript
module-type: startup
\*/
/**
 * draft-accept — `<$action-sendmessage $message="lar-draft-accept" $param=<<draft>> seen={{{ [<draft>lar.draft.seen[]] }}}/>` hands a person's
 * "take these changes" to the wiki's draft answers (`draft-fork.ts`). The draft takes the page as the preview read it.
 */
import type { DraftAnswers } from "../draft-fork.js";

export const name = "draft-accept";
export const after = ["startup"];
export const synchronous = true;

interface Asked { readonly param?: string; readonly paramObject?: { readonly seen?: string } }
interface Page { readonly wiki: { readonly draftAnswers?: DraftAnswers }; readonly rootWidget?: { addEventListener(type: string, hear: (event: Asked) => boolean): void } }

export function stand(tw: Page): void {
  tw.rootWidget?.addEventListener("lar-draft-accept", ({ param, paramObject }) => { tw.wiki.draftAnswers?.accept(param ?? "", paramObject?.seen ?? ""); return false; });
}
export function startup(): void { stand($tw); }
declare const $tw: Page;
