import { expect, test } from "vitest";
import { islandBookOfRecords } from "@lararium/mesh/island";
import { bookRecordsFor } from "../src/island-book-cap.js";

const wiki = { filterTiddlers: () => [], getTiddler: () => undefined } as unknown as Parameters<typeof bookRecordsFor>[0];

test("a face beside the seat names the house's own wikis, though its catalog lists none of them", () => {
  const book = islandBookOfRecords(bookRecordsFor(wiki, { slugs: ["notes"], handed: [] }), { realms: [{ owner: "herm", slug: "herm" }, { owner: "herm", slug: "crossroads" }] });
  expect(book.spaceOf("herm:crossroads")).toBe("crossroads");
  expect(book.spaceOf("crossroads")).toBe("crossroads");
  expect(book.spaceOf("notes")).toBe("notes");
});
