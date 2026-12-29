/** Whom a face signs its pages as: one word on every device of the face, another in every other wiki, and none where no name stands. */
import { expect, test } from "vitest";
import { faceFromCard } from "../src/face-card.js";
import { layerDocUrl, wikiAddressKey } from "../src/layer-address.js";
import { handedSlugOf } from "../src/handed-wiki.js";
import { derivedIslandLabels, islandBookOfRecords, islandLabelTitle } from "../src/island.js";
import { hexToBytes } from "../src/crypto.js";
import { UserIdRefused, userIdOf } from "../src/user-id.js";

const nameOf = async (card: number, face: number, generation = 0): Promise<string> => (await faceFromCard(new Uint8Array(32).fill(card), face, generation)).name.slice(2);

test("two devices of one face reach one id apart, a card grows it again, and the face's rotated keys leave it standing", async () => {
  const laptop = userIdOf(await nameOf(7, 0), "garden");
  expect(laptop).toMatch(/^[0-9a-f]{12}$/);
  expect([userIdOf(await nameOf(7, 0), "garden"), userIdOf(await nameOf(7, 0, 3), "garden")]).toEqual([laptop, laptop]);
});

test("each wiki, each maker's wiki of one word and each face draw an id of their own, and none repeats a layer's address", async () => {
  const ana = "0x" + "a1".repeat(32), ben = "0x" + "b2".repeat(32), name = await nameOf(7, 0);
  const ids = [
    ...["daemon", "garden", "forge", handedSlugOf(ana, "garden"), handedSlugOf(ben, "garden")].map((slug) => userIdOf(name, slug)),
    userIdOf(await nameOf(7, 1), "garden"), userIdOf(await nameOf(8, 0), "garden"),
  ];
  expect(new Set(ids).size).toBe(ids.length);
  // Whoever holds one wiki's key, as a share hands it over, holds no key that grows the id.
  const key = Buffer.from(wikiAddressKey(hexToBytes(name), "garden")).toString("hex");
  expect(userIdOf(key, "garden")).not.toBe(ids[1]);
  expect(layerDocUrl(hexToBytes(key), "working")).not.toContain(ids[1]!);
});

test("no name signs nobody, a place's wiki names no writer, and a torn name or a blank wiki refuses", async () => {
  const name = await nameOf(7, 0);
  expect([userIdOf(undefined, "garden"), userIdOf(null, "garden"), userIdOf("", "garden"), userIdOf(name, "herm"), userIdOf(name, "crossroads")]).toEqual([null, null, null, null, null]);
  expect(() => userIdOf("0a", "garden")).toThrow(UserIdRefused);
  expect(() => userIdOf(name, "")).toThrow(UserIdRefused);
});

test("a wiki its person renames keeps the id, an own one and a handed one: the name rests on a label, and the slug stays", async () => {
  const maker = "1b1b1b1b-0000-4000-8000-000000000001", handed = { slug: handedSlugOf(maker, "garden"), word: "garden", maker }, name = await nameOf(7, 0);
  for (const slug of ["notes", handed.slug]) {
    const bookNow = (hand: Record<string, string>[]) => islandBookOfRecords([...hand, ...derivedIslandLabels(["notes", handed.slug], hand, [handed])]);
    const before = bookNow([]).spaceOf(slug === "notes" ? "notes" : "garden");
    const renamed = bookNow([{ title: islandLabelTitle("mine", "herbs"), petname: "herbs", space: slug }]).spaceOf("herbs");
    expect([before, renamed]).toEqual([slug, slug]);
    expect(userIdOf(name, renamed!)).toBe(userIdOf(name, before!));
  }
});
