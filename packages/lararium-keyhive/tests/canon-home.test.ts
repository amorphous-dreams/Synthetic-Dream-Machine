/** canon-home: the canon a face makes begins in that face's own home, at an address its private name and the bag's title compute. */
import { expect, test } from "vitest";
import { emptyLarDoc } from "@lararium/mesh/base-doc";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { canonDocUrl, wikiAddressKey } from "@lararium/mesh/layer-address";
import { wikiBagUri } from "@lararium/mesh/wiki-recipe";
import { canonHomeOver } from "../src/canon-home.js";
import { faceHomeOver } from "../src/face-home.js";
import { memoryRepo } from "./memory-repo.js";

const name = (): Uint8Array => new Uint8Array(32).fill(7);

test("a canon keys on its wiki's slug, a bag under any other title on that whole title, and each private name leaves wiped", () => {
  const handed: Uint8Array[] = [], home = canonHomeOver({ stand: async () => { throw new Error("no document opens here"); } }, () => { handed.push(name()); return handed.at(-1)!; });
  const first = home.addressOf(wikiBagUri("garden"));
  expect(first).toBe(canonDocUrl(wikiAddressKey(name(), "garden")));
  expect(home.addressOf(wikiBagUri("garden"), first)).toBe(canonDocUrl(wikiAddressKey(name(), "garden"), first));
  expect(home.addressOf("lar:///a.bag.elsewhere/garden")).not.toBe(first);
  expect(handed.map((one) => Math.max(...one))).toEqual([0, 0, 0]);
});

test("the home hears of the document before its first word, and a second stand opens the one that rests there", async () => {
  const repo = memoryRepo(), begun: string[] = [];
  const home = canonHomeOver(faceHomeOver(repo, { begins: (id) => { begun.push(id); }, holds: async (id) => begun.includes(id) }), name);
  const url = home.addressOf(wikiBagUri("garden")), made = await home.stand(url, emptyLarDoc());
  await made.change((d) => { d.tiddlers["a page"] = { tiddler: { title: "a page" } } as never; });
  const again = await home.stand(url, emptyLarDoc());
  expect([made.url, again.url, begun]).toEqual([url, url, [documentIdOfUrl(url)]]);
  expect(Object.keys(again.doc()!.tiddlers)).toEqual(["a page"]);
});
