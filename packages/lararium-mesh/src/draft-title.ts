/** draft-title — HOW A WAITING DRAFT GETS ITS NAME. It loads no store engine, so a module packed into a page can carry it. */

/** The draft title TW5 itself mints for a user's draft — the shape canon names for a parallel draft. */
export function parallelDraftTitle(title: string, who: string): string {
  return `Draft of '${title}' by ${who}`;
}

/**
 * The draft one clash leaves: who wrote it, and the digest of its words and the operations that wrote them. Two devices that meet one clash
 * name one draft, and the next clash of the same writer on the same page names another, with nothing counted and nothing looked up.
 */
export const clashDraftTitle = (title: string, who: string, digest: string): string => parallelDraftTitle(title, `${who} #${digest.slice(0, 8)}`);

/** Who a hearth's own draft names: the hand, and the hearth it moved at, so two hearths that stood apart never write one title. A place with no face lit holds no draft layer and names the hand alone. */
export const handAt = (hand: string, hearth: string | undefined): string => hearth ? `${hand} at ${hearth}` : hand;

/** The draft of words a delete never saw: `digest` names the page's own object and the words, and the writer stands in its `modifier` alone. */
export const unseenDraftTitle = (title: string, digest: string): string => `Draft of '${title}' #${digest}`;

/**
 * WHO DRAFTS, READ OFF THE TITLE ALONE (lar:///ha.ka.ba/memory/rulings/drafts-rest-in-the-working-layer): the face's key (`trailKeyOf`)
 * after the last `by`. A copy set aside after a clash carries its digest behind the key, and TiddlyWiki counts a second draft there. Null
 * where the title names no key: no field repeats it.
 */
export const drafterOf = (title: string): string | null => /' by ([0-9a-f]{12})(?: #[0-9a-f]+| \d+)?$/.exec(title)?.[1] ?? null;
