/**
 * A page walks names on its own main thread, in the same tick a filter asks: the walk's engine starts there with no fetch and no wait.
 * Canon: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import { expect, test } from "vitest";
import { nameThing, type PageToSave } from "@lararium/mesh/place-book";
import { realmTag } from "@lararium/mesh/stands-in";
import { MY_BOOK, thingAt } from "@lararium/mesh/thing-at";
import { mintFace, mintThing } from "@lararium/mesh/thing-id";

test("a page's main thread walks from a realm to a wiki, and names both of two that share a word", () => {
  expect(typeof document).toBe("object");
  const me = mintFace(), play = mintThing(me.id), rest = mintThing(me.id), camp = mintThing(me.id), twin = mintThing(me.id);
  const pages: PageToSave[] = [nameThing({ ...me, word: "ana", names: "face" }), nameThing({ ...play, word: "play", names: "realm" }), nameThing({ ...rest, word: "kīnā", names: "realm" }),
    { ...nameThing({ ...camp, word: "camp", names: "wiki" }), tags: realmTag(play.id) }, { ...nameThing({ ...twin, word: "camp", names: "wiki" }), tags: realmTag(rest.id) }];
  const held = new Map(pages.map((page) => [page.title, page])), book = { titles: () => held.keys(), page: (title: string) => held.get(title) };
  expect(thingAt(book, { realm: "play", wiki: "camp" })).toEqual({ route: [MY_BOOK, play.id, camp.id] });
  expect(thingAt(book, { realm: "KĪNĀ", wiki: "camp" })).toEqual({ route: [MY_BOOK, rest.id, twin.id] });
  expect(thingAt(book, { wiki: "camp" })).toMatchObject({ stopped: "several", ids: [camp.id, twin.id].sort() });
});
