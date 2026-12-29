/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/draft-accept
type: application/javascript
module-type: startup
\*/
/**
 * draft-accept — `<$action-sendmessage $message="lar-draft-accept" $param=<<draft>> seen={{{ [<draft>lar.draft.seen[]] }}}/>` hands a person's
 * "take these changes" to the wiki's draft answers (`draft-fork.ts`). The draft takes the page as the preview read it.
 *
 * `<$action-sendmessage $message="lar-keep-over" $param=<<page>> seen=<<hash>>/>` says a person read the shipped page beneath their copy
 * and keeps the copy (`keepOver`): the copy counts from what they read, until the shipped page moves again.
 */
import type { DraftAnswers } from "../draft-fork.js";

export const name = "draft-accept";
export const after = ["startup"];
export const synchronous = true;

interface Asked { readonly param?: string; readonly paramObject?: { readonly seen?: string } }
interface Page { readonly wiki: { readonly draftAnswers?: DraftAnswers; keepOver?(title: string, seen: string): boolean }; readonly rootWidget?: { addEventListener(type: string, hear: (event: Asked) => boolean): void } }

export function stand(tw: Page): void {
  tw.rootWidget?.addEventListener("lar-draft-accept", ({ param, paramObject }) => { tw.wiki.draftAnswers?.accept(param ?? "", paramObject?.seen ?? ""); return false; });
  tw.rootWidget?.addEventListener("lar-keep-over", ({ param, paramObject }) => { tw.wiki.keepOver?.(param ?? "", paramObject?.seen ?? ""); return false; });
}
export function startup(): void { stand($tw); }
declare const $tw: Page;
