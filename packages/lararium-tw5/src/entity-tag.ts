/**
 * entity-tag: the hash a page's save or delete builds on, read off its HTTP entity tag. Every route that takes `If-Match` reads it here.
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/entity-tag
 */

/** Strip the entity-tag quotes and any weak marker: `W/"abc"` → `abc`. An absent, empty or `*` tag names no base. */
export function baseHashOf(header: string | string[] | undefined): string | null {
  const raw = Array.isArray(header) ? header[0] : header;
  if (!raw) return null;
  const bare = raw.trim().replace(/^W\//, "").replace(/^"(.*)"$/, "$1");
  return bare === "" || bare === "*" ? null : bare;
}
