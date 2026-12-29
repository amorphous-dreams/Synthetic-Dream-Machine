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

const BY = "' by ";
/** What a draft's title may carry behind the hand: a set-aside copy's digest, or the count TiddlyWiki gives a second draft. */
export const BEHIND_HAND = /( #[0-9a-f]+| \d+)$/;

/**
 * A draft's title with the hand it names turned by `word`; every other title stands
 * (lar:///ha.ka.ba/memory/rulings/drafts-rest-in-the-working-layer: the title carries the whole word, and no field repeats it).
 */
export function titleThrough(title: string, word: (hand: string) => string): string {
  const at = title.startsWith("Draft of '") ? title.lastIndexOf(BY) : -1;
  if (at < 0) return title;
  const tail = title.slice(at + BY.length), behind = BEHIND_HAND.exec(tail)?.[0] ?? "", hand = tail.slice(0, tail.length - behind.length);
  return hand === "" ? title : title.slice(0, at + BY.length) + word(hand) + behind;
}

/** WHO DRAFTS, READ OFF THE TITLE ALONE: a name inside a wiki, a key inside a document; null where the title names nobody. */
export function handOfDraft(title: string): string | null {
  let named: string | null = null;
  titleThrough(title, (hand) => (named = hand));
  return named;
}
