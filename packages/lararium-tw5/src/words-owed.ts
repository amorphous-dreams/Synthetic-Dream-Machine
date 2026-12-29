/**
 * words-owed — what closing a wiki now would lose: its titles whose words the store will not take.
 *
 * The ask tries first (`titlesRested`, then the documents' own flush), so a wiki whose store takes words again answers none. Only a
 * refusing STORE counts: a title no layer keeps, or one its face may not write, waits on no disk and holds nobody.
 */
import { owedTitles, owingDocuments, type Repo } from "@lararium/mesh/automerge-repo";
import type { IslandContext } from "./island-context.js";
import { BackendError, WordsWait, onlyWaits } from "@lararium/mesh/document-backend";

/** The verb a vessel asks a worker by, ahead of a turn that would close it. */
export const WORDS_OWED_VERB = "words-owed";
/** One wiki that holds words alone, and the store's reason. `titles` may stand empty where no name reads off what it owes. `waits`: the vessel keeps them sealed past this wiki, so its close loses none. */
export interface OwedWords { readonly wiki: string; readonly titles: readonly string[]; readonly why: string; readonly waits?: true }
/** The shore of one wiki: an island's own, or one of the engines the daemon island keeps. */
export interface OwingShore {
  readonly wiki: string;
  readonly owedTitles: () => string[];
  readonly titlesRested: (titles: readonly string[]) => Promise<unknown>;
  readonly documentIds: () => Iterable<string>;
}

/** An island's own shore, over the documents it holds. */
export const islandShore = (ctx: Pick<IslandContext, "recipe" | "handles" | "owedTitles" | "titlesRested">): OwingShore => ({
  wiki: ctx.recipe.wikiSlug, owedTitles: () => ctx.owedTitles?.() ?? [], titlesRested: async (titles) => ctx.titlesRested?.(titles),
  documentIds: () => [...ctx.handles.values()].map((handle) => handle.documentId),
});

/** Answers no store will change its mind about. */
const SETTLED: ReadonlySet<string> = new Set(["unsupported", "deleted", "invalid-id", "invalid-record", "conflict"]);
const reasons = (error: unknown): unknown[] => error instanceof AggregateError ? error.errors.flatMap(reasons) : [error];
/** The reason a flush of these documents failed at the store, or null where they rest; `waits` where the vessel keeps all of them sealed. */
async function refusalOf(repo: Repo, ids?: readonly string[]): Promise<{ readonly why: string; readonly waits: boolean } | null> {
  try { await repo.flush(ids as Parameters<Repo["flush"]>[0]); return null; }
  catch (error) {
    const held = reasons(error).filter((one) => !(one instanceof BackendError && SETTLED.has(one.code)));
    const hard = held.filter((one) => !onlyWaits(one)), waits = hard.length === 0;
    return held.length === 0 ? null : { why: [...new Set((waits ? held : hard).map((one) => one instanceof WordsWait ? one.why : one instanceof Error ? one.message : String(one)))].join("; "), waits };
  }
}

/** Try to rest what these wikis owe in one Repo; answers those the store still refuses. Words of a document no shore names answer as `rest`. */
export async function wordsOwed(repo: Repo, shores: readonly OwingShore[], rest: string): Promise<OwedWords[]> {
  const owed: OwedWords[] = [], asked = new Set<string>();
  for (const shore of shores) {
    await shore.titlesRested([]);   // an edit whose change TiddlyWiki has not told yet reads as owed after this
    for (const title of shore.owedTitles()) await shore.titlesRested([title]);
    const ids = [...new Set(shore.documentIds())], refusal = ids.length === 0 ? null : await refusalOf(repo, ids);
    if (refusal === null) continue;
    const { why, waits } = refusal;
    // Another island's refused write may answer this flush too: only what waits here counts.
    const mine = owingDocuments(repo).filter((id) => ids.includes(id)), titles = new Set([...shore.owedTitles(), ...mine.flatMap((id) => owedTitles(repo, id))]);
    for (const id of mine) asked.add(id);
    if (mine.length + titles.size > 0) owed.push({ wiki: shore.wiki, titles: [...titles], why, ...(waits ? { waits } : {}) });
  }
  const refusal = await refusalOf(repo), others = owingDocuments(repo).filter((id) => !asked.has(id));
  if (refusal !== null && others.length > 0) owed.push({ wiki: rest, titles: [...new Set(others.flatMap((id) => owedTitles(repo, id)))], why: refusal.why });
  return owed;
}
