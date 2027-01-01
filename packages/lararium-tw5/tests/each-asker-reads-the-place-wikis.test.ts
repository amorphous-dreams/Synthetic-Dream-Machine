import { expect, test } from "vitest";
import { placeAt } from "@lararium/mesh/book-reader";
import { namesFor } from "../src/tiddler-verbs.js";

test("a face beside the seat names the house's own wikis, though its catalog lists none of them", async () => {
  const names = await namesFor({ wikisOf: async () => ({ slugs: ["notes"], handed: [] }), realmLabels: () => [{ owner: "herm", slug: "herm" }, { owner: "herm", slug: "crossroads" }] } as never, {} as never);
  expect(["herm:crossroads", "crossroads", "notes", "elsewhere"].map((word) => placeAt(word, names))).toEqual(["crossroads", "crossroads", "notes", null]);
});
