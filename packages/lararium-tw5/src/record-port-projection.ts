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

/** One alert per waiting plugin: `<prefix><plugin id>` (`plugin-watch.ts`). Volatile (temp): the reload that takes the floor clears it. */
export const PLUGIN_WAITING_ALERT_PREFIX = "$:/temp/lares/alert/plugin-waiting/";
/** One alert per plugin a wiki loads without, per floor: `<prefix><floor, short>/<plugin id>` (`pluginLeftAlertTitle`). */
export const PLUGIN_LEFT_ALERT_PREFIX = "$:/temp/lares/alert/plugin-left/";
/** The plugins that change with a waiting canon floor, for the canon offer's one alert to list: `<prefix><floor>`. */
export const PLUGINS_RIDING_CANON_PREFIX = "$:/temp/lares/canon/plugins-waiting/";
/** One alert per private layer whose copies cover shared pages: `<prefix><layer>`, its `list` naming the pages (`own-copy.ts`). */
export const OWN_COPY_ALERT_PREFIX = "$:/temp/lares/alert/own-copy/";
/** One alert per layer whose pages took new words under a copy above: `<prefix><layer>`, its `list` naming the pages (`layer-landing.ts`). */
export const COVERED_WORDS_ALERT_PREFIX = "$:/temp/lares/alert/covered-words/";
/** One alert a page whose draft two devices held apart (`island-adaptor.ts`). */
export const DRAFT_BESIDE_ALERT_PREFIX = "$:/temp/lares/alert/draft-beside/";
/** One alert a draft of words somebody's delete never read (`left-draft.ts`). */
export const LEFT_DRAFT_ALERT_PREFIX = "$:/temp/lares/alert/left-draft/";
/** The engine-waiting alert (`engine-watch.ts`). One stable title keeps one alert; the reboot that adopts the engine clears it. */
export const ENGINE_WAITING_ALERT_TITLE = "$:/temp/lares/alert/engine-waiting";

/** The reboot-pending alert: a stable title, so many causes stand as one. */
export const REBOOT_ALERT_TITLE = "$:/temp/lares/alert/reboot-pending";
/** Every other notice the vessel lays in a wiki (`system-alert`): `<prefix><kind>`, or `<prefix><kind>/<key>` for one instance. */
export const HOUSE_SAYS_PREFIX = "$:/temp/lares/alert/house/";

/** Who claims which word, as the crossroads wiki reads its Nexus's boards (`claims-board-cap.ts`): the list, and one tiddler a claim beneath it. */
export const CLAIMS_TITLE = "$:/status/lares/crossroads/claims";
/** The worn face's own public names, as its daemon wiki reads them off the same boards, in the same shape. */
export const FACE_NAMES_TITLE = "$:/temp/lares/face/names";
/** What the people in a face's own names book go by today: the list, and one tiddler a person beneath it, their lasting id at its end. */
export const PEOPLE_HEARD_TITLE = "$:/status/lares/names";

/**
 * WHAT THE ISLAND SAYS OF ITS ENGINE, ITS PLUGINS AND ITS COVERED PAGES CROSSES TO THE PAGE. The watches rest these words in the island's temp layer,
 * and a person reads only the page, so these families pass the device-local filter outward. They cross one way: the page shows
 * them and lets a person close them, and no save of such a title leaves the page. Every other temp title stays home.
 */
const ISLAND_SAYS: readonly string[] = [PLUGIN_WAITING_ALERT_PREFIX, PLUGIN_LEFT_ALERT_PREFIX, PLUGINS_RIDING_CANON_PREFIX, OWN_COPY_ALERT_PREFIX, COVERED_WORDS_ALERT_PREFIX, DRAFT_BESIDE_ALERT_PREFIX, LEFT_DRAFT_ALERT_PREFIX, HOUSE_SAYS_PREFIX];
export const islandSays = (title: string): boolean => title === ENGINE_WAITING_ALERT_TITLE || title === REBOOT_ALERT_TITLE || [CLAIMS_TITLE, FACE_NAMES_TITLE, PEOPLE_HEARD_TITLE].some((list) => title === list || title.startsWith(`${list}/`)) || ISLAND_SAYS.some((prefix) => title.startsWith(prefix));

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
/** Where one message of changes ends and the next begins; a record heavier than this rides alone. */
export const PORT_MESSAGE_BYTES = 8 * 1024 * 1024;
