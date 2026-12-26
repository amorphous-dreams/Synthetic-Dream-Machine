/** Pure field projection for the record port. Full carries every field; a narrower width serves a host that runs no TiddlyWiki and knows the fields it named. */
export type PortWidth = "full" | "skinny" | "story" | "none";
export interface PortShape {
  readonly width: PortWidth;
  readonly localFilter?: readonly string[];
  readonly fields?: readonly string[];
}
export interface PortRecord {
  readonly title: string;
  readonly fields: Readonly<Record<string, unknown>>;
}
const SKINNY = new Set(["tags", "modified", "type", "caption"]);

const DEVICE_LOCAL = /^\$:\/(?:state|temp|status|info\/browser)(?:\/|$)/;

export function localFilter(title: string): boolean {
  return title === "$:/StoryList" || title === "$:/HistoryList" || DEVICE_LOCAL.test(title);
}

export function projectRecord(record: PortRecord, shape: PortShape): PortRecord {
  if (shape.width === "full") return { title: record.title, fields: record.fields };
  const fields: Record<string, unknown> = {};
  const selected = shape.width === "skinny" ? SKINNY :
    shape.width === "story" ? new Set(shape.fields ?? []) :
    new Set<string>();
  for (const key of Object.keys(record.fields).sort()) if (selected.has(key)) fields[key] = record.fields[key];
  return { title: record.title, fields };
}

/** The fields a load names, or the whole record where it names none. */
export function load(record: PortRecord, fields?: readonly string[]): PortRecord {
  const chosen = fields === undefined ? { ...record.fields } : Object.fromEntries(fields.filter(key => Object.hasOwn(record.fields, key)).map(key => [key, record.fields[key]]));
  return { title: record.title, fields: chosen };
}

/** What a value weighs on the wire. */
export const portBytes = (value: unknown): number => new TextEncoder().encode(JSON.stringify(value)).length;

/** `records` in their order, cut so that each message stays light; a record heavier than `max` goes alone, at once. */
export function portBatches<R>(records: readonly R[], max: number): R[][] {
  const batches: R[][] = [];
  let weight = Infinity;
  for (const record of records) {
    const size = portBytes(record);
    if (weight + size > max || batches.at(-1)!.length >= 4096) { batches.push([]); weight = 0; }
    batches.at(-1)!.push(record);
    weight += size;
  }
  return batches;
}
/** Where one message of changes, answers or writes ends and the next begins; a record heavier than this rides alone. */
export const PORT_MESSAGE_BYTES = 8 * 1024 * 1024;
