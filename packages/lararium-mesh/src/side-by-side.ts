/** How many store reads one pass holds open at once: a browser's file read costs milliseconds each, and a wiki lists thousands. */
export const READS_IN_FLIGHT = 32;

/** Run `each` over `items`, at most `width` at once, and answer in the items' own order. A throw starts nothing more and rejects. */
export async function sideBySide<T, R>(items: readonly T[], width: number, each: (item: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const lane = async (): Promise<void> => {
    try { while (next < items.length) { const at = next++; out[at] = await each(items[at]!); } }
    catch (error) { next = items.length; throw error; }
  };
  await Promise.all(Array.from({ length: Math.min(width, items.length) }, lane));
  return out;
}
