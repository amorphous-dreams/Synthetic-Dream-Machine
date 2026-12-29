/**
 * Where a draft began: the base its save builds on, from the draft's first keystroke until its deletion rests.
 *
 * A draft is an ordinary tiddler carrying `draft.of`. The base is the target's bag and
 * heads at the moment the draft opened. It persists on the draft's own record as two ordinary fields, so
 * it follows the draft across devices and survives the draft's absence from the wiki inside the dispatch
 * that deletes it.
 *
 *   `lar-draft-base-bag`    the bag the target lived in (or would land in) when the draft opened
 *   `lar-draft-base-heads`  that bag's heads for the target, space-joined; a target that was absent
 *                           reads `absent` followed by the bag's heads at that moment
 *   `lar-draft-base-title`  the title the target stood under then, only where the draft has followed it to another name since
 *
 * None persists on a record that carries no `draft.of`, and none is ever held by the wiki tiddler.
 */

export const DRAFT_BASE_BAG = "lar-draft-base-bag";
export const DRAFT_BASE_HEADS = "lar-draft-base-heads";
export const DRAFT_BASE_TITLE = "lar-draft-base-title";
/** The persisted fields that carry an entry's base. */
export const DRAFT_BASE_FIELDS = [DRAFT_BASE_BAG, DRAFT_BASE_HEADS, DRAFT_BASE_TITLE] as const;
const ABSENT = "absent";

/** The base a draft carries: where its target lived, at which heads, and whether it stood at all. */
export interface DraftBase {
  readonly baseBag?: string;
  readonly baseHeads: readonly string[];
  readonly absent: boolean;
  /** The title the target stood under at those heads, where the draft has followed it to another since. */
  readonly title?: string;
}

/** The base carried by a draft's persisted fields, or undefined when it carries none. */
export function readDraftBase(fields: Readonly<Record<string, unknown>>): DraftBase | undefined {
  const bag = String(fields[DRAFT_BASE_BAG] ?? "");
  const heads = String(fields[DRAFT_BASE_HEADS] ?? "");
  const title = String(fields[DRAFT_BASE_TITLE] ?? "");
  if (!bag || !heads) return undefined;
  const tokens = heads.split(" ").filter(Boolean);
  const absent = tokens[0] === ABSENT;
  return { baseBag: bag, baseHeads: absent ? tokens.slice(1) : tokens, absent, ...(title ? { title } : {}) };
}

/** The base of a draft that followed its page from `earlier` to `of`: it keeps the title it began under, until it comes back to it. */
export function followedBase(base: DraftBase, earlier: string, of: string): DraftBase {
  const { title = earlier, ...rest } = base;
  return title === of ? rest : { ...rest, title };
}

/** The persisted fields that carry an entry's base. */
export function draftBaseFields(base: DraftBase): Record<string, string> {
  if (!base.baseBag) return {};
  const heads = base.absent ? [ABSENT, ...base.baseHeads] : base.baseHeads;
  return { [DRAFT_BASE_BAG]: base.baseBag, [DRAFT_BASE_HEADS]: heads.join(" "), ...(base.title ? { [DRAFT_BASE_TITLE]: base.title } : {}) };
}

/** A copy of `fields` without the draft-base fields. */
export function withoutDraftBase<T extends Record<string, unknown>>(fields: T): T {
  const { [DRAFT_BASE_BAG]: _bag, [DRAFT_BASE_HEADS]: _heads, [DRAFT_BASE_TITLE]: _title, ...rest } = fields;
  return rest as T;
}

/**
 * The content of a record as the wiki sees it: its tiddler fields and whether it reads live or deleted.
 * `meta` ceremony keys never take part. Two records with the same key hold the same content.
 */
export function contentKey(record: { tiddler?: Record<string, unknown>; meta?: { deleted?: unknown } } | null | undefined): string {
  if (!record) return "absent";
  if (record.meta?.deleted) return "deleted";
  const tiddler = record.tiddler ?? {};
  return JSON.stringify(Object.keys(tiddler).sort().map((key) => [key, tiddler[key]]));
}
