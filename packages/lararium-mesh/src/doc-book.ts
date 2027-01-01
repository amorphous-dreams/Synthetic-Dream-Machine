/**
 * doc-book — THE PAGES A LAYER'S DOCUMENT HOLDS, READ AS A BOOK OF NAMES. A deleted page names nothing. It reads the document afresh at each
 * ask, so a page turned a moment ago answers.
 *
 * Pure: no clock, no disk, no engine.
 * Meme: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import type { LarDoc } from "./base-doc.js";
import type { PlaceBook } from "./place-book.js";
import { ownEntry, plainRecordOrNull, storedDeleted, type StoredLarRecord } from "./stored-value.js";

export function bookOfDoc(read: () => LarDoc | null | undefined): PlaceBook {
  const page = (title: string) => {
    const held = ownEntry(read()?.tiddlers, title) as StoredLarRecord | undefined;
    return held !== undefined && !storedDeleted(held) ? plainRecordOrNull(held)?.tiddler ?? null : null;
  };
  return { titles: () => Object.keys(read()?.tiddlers ?? {}).filter((title) => page(title) !== null), page };
}
