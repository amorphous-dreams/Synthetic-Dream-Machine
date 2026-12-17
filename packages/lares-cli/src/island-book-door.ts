/**
 * island-book-door — THE NODE SEATS READ THE ISLAND BOOK THROUGH THE DOOR (lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/
 * triad.stands.in-every-wiki). The book's data rests as label records in each wiki (`lar:///ha.ka.ba/lararium/islands/<owner>/<slug>`,
 * `@lararium/mesh` `islandBookOfRecords`), and no book stands in code. The CLI, the door child and the summons read the worn face's
 * daemon wiki's records through the one door (`wiki-filter` over `ISLAND_LABELS_FILTER`, the label fields named), once per process,
 * so a space added as a record reads reachable at the next call, with no rebuild. A door that answers nothing reads an empty book:
 * every authority word then refuses as out of reach, naming the book it read.
 */
import { islandBookOfRecords, ISLAND_LABELS_FILTER, type IslandBook } from "@lararium/mesh/spirit-summons";
import { houseAsk } from "./house-door.js";
import { readVerbOutcome } from "./verb-result.js";

/** The fields a label record carries. */
export const ISLAND_LABEL_FIELDS = ["petname", "space", "owner", "slug", "group-kind", "group-id", "who", "nym"] as const;

/** One read of the label records: the `wiki-filter` answer's entries, as records. */
export type LabelRead = () => Promise<ReadonlyArray<Readonly<Record<string, unknown>>>>;

/** The labels the worn face's daemon wiki holds, read through this process's door; none where no door answers. */
export const labelsAtHouse: LabelRead = async () => {
  const ask = await houseAsk();
  if (ask === null) return [];
  const out = readVerbOutcome(await ask("wiki-filter", { recipe: "default", filter: ISLAND_LABELS_FILTER, fields: [...ISLAND_LABEL_FIELDS] }));
  if (!out.ok) return [];
  const entries = (out.output["entries"] as Array<{ title: string; fields?: Record<string, unknown> }> | undefined) ?? [];
  return entries.map((e) => ({ ...(e.fields ?? {}), title: e.title }));
};

let reader: LabelRead = labelsAtHouse;
let held: Promise<IslandBook> | null = null;
/** Seat the label reader this process reads (a test seats its records); the held book drops, so the next read takes it. */
export function seatLabelRead(read: LabelRead = labelsAtHouse): void { reader = read; held = null; }
/** THE BOOK THIS PROCESS HOLDS: read once through the door (or the reader seated), then held. */
export function islandBookAtDoor(): Promise<IslandBook> {
  held ??= reader().then((records) => islandBookOfRecords(records), () => islandBookOfRecords([]));
  return held;
}
