/**
 * exports-map — what a package's `exports` map answers for one subpath, as Node reads it: the subpath's own entry, else the longest
 * pattern that fits; null where the map holds it shut.
 *
 * WHY PATTERNS. Node parses a package's whole map again at each import that names the package. A list of mesh's 438 modules cost each
 * island's start about two seconds, so mesh opens its modules by one pattern and names what stays shut.
 */
export const importOf = (entry) => (typeof entry === "string" ? entry : entry && typeof entry === "object" ? entry.import ?? entry.default ?? entry.types ?? null : null);

/** The entry for `key` (`.`, `./x`), its pattern filled; undefined where the map names none. */
export function exportEntry(map, key) {
  if (Object.hasOwn(map, key)) return importOf(map[key]);
  const pattern = Object.keys(map).filter((k) => k.endsWith("*") && key.startsWith(k.slice(0, -1))).sort((a, b) => b.length - a.length)[0];
  return pattern === undefined ? undefined : importOf(map[pattern])?.replace("*", key.slice(pattern.length - 1)) ?? null;
}
