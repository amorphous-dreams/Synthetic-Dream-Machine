/**
 * left-draft — A PERSON HEARS WHEN THEIR DELETE LET GO OF WORDS THEY NEVER READ. Somebody wrote on the page, the person's delete had not met
 * those words, and they come back whole as a draft (`_raiseUnseen`, `@lararium/mesh/automerge-doc-store`). One alert a draft names it, for a
 * page of this wiki and for one deleted in another wiki alike, and leaves with the draft.
 *
 * Meme: lar:///ha.ka.ba/kina/a-delete-covers-words-in-silence
 */
import { dressOf } from "./notice-dress.js";
import { LEFT_DRAFT_ALERT_PREFIX } from "./record-port-projection.js";

export const leftDraftAlertTitle = (draft: string): string => LEFT_DRAFT_ALERT_PREFIX + draft;

/** The line over `draft`, the words `page` held when a delete that never read them took it. */
export const leftDraftAlert = ({ page, draft }: { readonly page: string; readonly draft: string }): Record<string, unknown> => ({
  title: leftDraftAlertTitle(draft), tags: ["$:/tags/Alert"], component: "lararium", "alert-kind": "delete-left-a-draft", page, "draft-title": draft,
  text: dressOf("delete-left-a-draft"),
});
