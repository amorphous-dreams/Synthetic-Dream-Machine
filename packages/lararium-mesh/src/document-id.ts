/**
 * document-id — the document an `automerge:` url names, read by one hand. The text alone answers: no engine loads and no
 * checksum reads (`documentIdIn` in `automerge-repo.ts` reads one). A url MAY carry the heads it was taken at
 * (`automerge:<id>#<heads>`); the id leaves them behind.
 */
const SCHEME = "automerge:";

/** The document id a url names, or null where it names none. */
export function documentIdOfUrl(url: unknown): string | null {
  if (typeof url !== "string" || !url.startsWith(SCHEME)) return null;
  return url.slice(SCHEME.length).split("#", 1)[0] || null;
}
