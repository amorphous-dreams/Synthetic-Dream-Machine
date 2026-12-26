/** wait-handle — wait for one named document, past any absence. */
import type { AutomergeUrl, DocHandle, Repo } from "@automerge/automerge-repo";

/**
 * The handle of `url` once its history arrives. `unavailable` means "not yet": a later record still makes the document
 * ready, so the wait holds (`repo.find` rejects there). A deleted or failed query rejects by name. No clock ends it.
 */
export function waitHandle<T>(repo: Pick<Repo, "query">, url: AutomergeUrl | string): Promise<DocHandle<T>> {
  return new Promise((resolve, reject) => {
    let done = false;
    let off: () => void = () => {};
    off = repo.query<T>(url as AutomergeUrl).subscribe((state) => {
      if (done || state.status === "loading" || state.status === "unavailable") return;
      done = true; off();
      if (state.status === "ready") resolve(state.handle);
      else reject(new Error(`waitHandle: ${url} ${state.status === "failed" ? `load failed: ${state.error.message}` : state.status}`));
    });
    // The first answer arrives inside `subscribe`, ahead of its unsubscribe.
    if (done) off();
  });
}
