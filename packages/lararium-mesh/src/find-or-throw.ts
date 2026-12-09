/**
 * find-or-throw — the ONE document resolve, decided by the library's events alone.
 *
 * A boot that mounts a named document resolves it here: the document arrives, or the library itself answers that it
 * cannot deliver it, and this resolve refuses by name. No clock decides absence (No-Global-Now, Causal Island Law): a
 * slow store or a slow sync keeps the wait open, since unknown means wait. A missing document never becomes a blank one.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/find-or-throw
 */

import type { AutomergeUrl, DocHandle, Repo } from "@automerge/automerge-repo";
import type { LarDoc } from "./base-doc.js";

/** The library answered that it cannot deliver a named document: every source it asked said unavailable, or the query failed. */
export class DocumentUnavailableRefusal extends Error {
  /** `answered` names each source the library asked and what it said (`storage: unavailable`), or the query's failure. */
  constructor(
    readonly url: string,
    readonly what: string,
    readonly answered: string,
    cause?: unknown,
  ) {
    super(`[document-unavailable] ${what} unavailable: doc ${url} ${answered}; make the document reachable from a peer, then restart.`, { cause });
    this.name = "DocumentUnavailableRefusal";
  }
}

/** A wiki's working slot must resolve to its named CRDT document before it can accept writes. */
export class WorkingDocumentUnavailableRefusal extends DocumentUnavailableRefusal {
  constructor(url: string, what: string, answered: string, cause?: unknown) {
    super(url, what, answered, cause);
    this.name = "WorkingDocumentUnavailableRefusal";
  }
}

export interface FindOrThrowOptions {
  /** The refusal class to raise; defaults to {@link DocumentUnavailableRefusal}. */
  readonly refusal?: typeof DocumentUnavailableRefusal;
}

/** The library's verdict: each source it asked and what that source answered, read off the query where the Repo offers one. */
function answeredBy(repo: Repo, url: string, cause: unknown): string {
  const said = cause instanceof Error ? cause.message : String(cause);
  if (!/is unavailable/.test(said)) return `could not resolve: the library's query failed (${said})`;
  const sources = typeof repo.findWithProgress === "function" ? repo.findWithProgress<LarDoc>(url as AutomergeUrl).peek().sources : null;
  const named = sources ? Object.entries(sources).map(([source, state]) => `${source}: ${state}`).join(", ") : "";
  return named
    ? `was reported unavailable by every source this repo asked (${named})`
    : "was reported unavailable by every source this repo asked";
}

/**
 * The resolve rides `find` (automerge-repo 2.6: it resolves only when READY and rejects once every source answered
 * unavailable, or the query failed). A store still loading or a peer still syncing holds the wait open; only the
 * library's own answer ends it.
 */
export async function findOrThrow(repo: Repo, url: string, what: string, opts: FindOrThrowOptions = {}): Promise<DocHandle<LarDoc>> {
  const Refusal = opts.refusal ?? DocumentUnavailableRefusal;
  try {
    return await repo.find<LarDoc>(url as AutomergeUrl);
  } catch (cause) {
    throw new Refusal(url, what, answeredBy(repo, url, cause), cause);
  }
}
