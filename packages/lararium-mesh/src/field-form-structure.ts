/**
 * field-form-structure — the engine-free helpers the container forms share: whether a value rests as a container, and one
 * canonical JSON spelling of a content (the doc hands its maps back key-sorted, a caller's record arrives in authoring order).
 * Landing 3c adds the structure form's parse and render beside them.
 *
 * DAM: no clock, no state; imports nothing (the read door and the wiki's packed modules load it where no engine runs).
 * Meme: lar:///ha.ka.ba/lararium/mesh/field-form-structure
 */

/** Does a value rest as a container (a list or a map), never a scalar, a date or a wrapped string? */
export function isContainer(value: unknown): value is Record<string, unknown> | unknown[] {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? Object.prototype.toString.call(value) === "[object Object]" && typeof (value as { val?: unknown }).val !== "string"
    : Array.isArray(value);
}

/** The key sorted JSON of a value: one spelling for one content (a doc hands its maps back key-sorted). */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v !== null && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : v);
}
