/**
 * has-stack — the single-entity component-stack resolution core.
 *
 * The has-stack law: a carrier reads as a NAMELESS ENTITY; its `tags` field
 * carries the component stack; component definitions live as their own
 * memes at lar:/// addresses (one component, one entity — no shim/pointer
 * tiddlers at rest). A stack entry is a full lar:/// tag; system (`$:/…`)
 * and free-form tags ride outside the stack. A tag whose definition has
 * not landed reads declared-unresolved — fertile, not broken.
 *
 * Platform-blind pure functions; the TW5 surface rides filters/stack.ts.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/has-stack
 */

/** One stack entry: the authored tag and its qualified lar:/// uri (null = outside the stack). */
export interface StackEntry {
  readonly tag: string;
  readonly uri: string | null;
}

/** Resolve a carrier's whole tags field into stack entries, order preserved: a `lar:///` tag stands as its own uri, any other tag rides outside the stack. */
export function stackOf(tags: readonly string[]): StackEntry[] {
  return tags.map((tag) => ({ tag, uri: tag.startsWith("lar:///") ? tag : null }));
}
