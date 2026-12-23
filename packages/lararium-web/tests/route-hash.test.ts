/**
 * route-hash — a copied link carries its wiki, a pasted address reads whole, and a house address never reads as external
 * (lar:///ha.ka.ba/course/the-glass-speaks-the-address). The mesh's reader decides; the page builds no second one.
 */
import { describe, expect, test } from "vitest";
import { isHouseAddress, routeFragment, routeTailOf, spokenTitle } from "../src/route-hash.js";
import { ADDRESSES, PLAIN, REFUSED } from "../../lararium-mesh/tests/address-doors.js";

const label = (slug: string): Record<string, unknown> => ({ title: `lar:///ha.ka.ba/lararium/islands/worn/${slug}`, owner: "worn", slug, petname: slug, space: slug });
const wikiOf = (slugs: readonly string[]) => {
  const store = new Map(slugs.map((s) => [label(s)["title"] as string, label(s)]));
  return { filterTiddlers: () => [...store.keys()], getTiddler: (t: string) => store.has(t) ? { fields: store.get(t)! } : undefined };
};

describe("the address bar and a copied link", () => {
  test("RED: copying a title out of a named wiki writes the wiki into the address, and the hash reads back whole", () => {
    const address = spokenTitle(wikiOf(["notes"]), "notes", "Room 4");
    expect(address).toBe("lar://notes/#Room%204");
    expect(routeTailOf(routeFragment(address, null))).toBe(address);
    expect(spokenTitle(wikiOf(["notes"]), "notes", "$:/config/x")).toBe("lar://notes/#$%3A/config/x");
  });

  test("CONTROL: a wiki the book holds no word for still speaks under its own word", () => {
    expect(spokenTitle(wikiOf([]), "orphan", "Room 4")).toBe("lar://orphan/#Room%204");
  });

  test("RED: a pasted address reads whole, colons and fragment included; a story hash still splits at its colon", () => {
    expect(routeTailOf("#lar://notes/#Room%204")).toBe("lar://notes/#Room%204");
    expect(routeTailOf("#kahu:lar:///ha.ka.ba/x")).toBe("kahu:lar:///ha.ka.ba/x");
    expect(routeTailOf(routeFragment("B C", ["A", "B C"]))).toBe("B C");
    expect(routeTailOf("#%24%3A%2Fconfig%2Fx")).toBe("$:/config/x");
  });

  test("RED: a lar: link reads as the house's, never external; http and mailto still read external", () => {
    expect(isHouseAddress("lar://notes/#Room%204")).toBe(true);
    expect(isHouseAddress("kahu:lar:///ha.ka.ba/x")).toBe(true);
    expect(isHouseAddress("https://example.test/")).toBe(false);
    expect(isHouseAddress("mailto:a@b.test")).toBe(false);
  });
});

test("the glass reads the shared address table: each word crosses the address bar whole, pasted or copied, and only an address reads as the house's", () => {
  for (const word of [...ADDRESSES.map((a) => a.word), ...REFUSED.map(([w]) => w)]) {
    expect(routeTailOf(`#${word}`), word).toBe(word);
    expect(routeTailOf(routeFragment(word, null)), word).toBe(word);
  }
  for (const { word } of ADDRESSES) expect(isHouseAddress(word), word).toBe(true);
  for (const word of [...REFUSED.map(([w]) => w), ...PLAIN]) expect(isHouseAddress(word), word).toBe(false);
});
