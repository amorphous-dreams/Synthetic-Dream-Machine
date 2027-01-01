/** The vessel reads an address over the wikis it holds (lar:///ha.ka.ba/course/a-page-asks-the-house-where-a-link-leads). */
import { describe, expect, test } from "vitest";
import { addressInVessel, wordsInVessel } from "../src/address-in-vessel.js";
/** The id one maker's book gave their wiki, as everyone holds it: opaque, and apart for each maker. */
const heldAs = (maker: string, word: string): string => `${word}-of-${maker.replace(/[^0-9a-z]/g, "").slice(0, 8)}`;

const wikis = ["daemon", "herm", "library", "yard"];

describe("an address a page could not settle", () => {
  test("names a wiki by its word, or a realm by its prefix, with the title to land on", () => {
    expect(addressInVessel("lar://yard/#Room%204", wikis)).toEqual({ wiki: "yard", title: "Room 4" });
    for (const realm of ["herm", "library"])
      expect(addressInVessel(`${realm}:lar:///ha.ka.ba/lares/library/kumulipo`, wikis)).toEqual({ wiki: realm, title: "lar:///ha.ka.ba/lares/library/kumulipo" });
  });

  test("a realm this vessel does not hold refuses by its name, and a hostless title names no wiki", () => {
    expect(addressInVessel("mara:lar:///ha.ka.ba/notes", wikis)).toEqual({ refused: expect.stringMatching(/^address-owner-unknown: .*the realm mara/) });
    expect(addressInVessel("lar:///ha.ka.ba/notes", wikis)).toEqual({ refused: expect.stringMatching(/^address-names-no-wiki/) });
  });

  test("RED: two wikis of one word open apart, by the word, by the maker's, and by the slug a page inside one settled", () => {
    const maker = "1b1b1b1b-0000-4000-8000-000000000001", slug = heldAs(maker, "notes"), handed = [{ slug, handle: "notes", maker }], title = "lar:///ha.ka.ba/page";
    const reads = (address: string, own: string[]) => addressInVessel(address, [...own, slug], handed);
    expect(reads("lar://notes/ha.ka.ba/page", ["notes"])).toEqual({ wiki: "notes", title });
    for (const word of ["by-1b1b1b1b-notes", slug]) expect(reads(`lar://${word}/ha.ka.ba/page`, ["notes"])).toEqual({ wiki: slug, title });
    expect(reads("lar://notes/ha.ka.ba/page", [])).toEqual({ wiki: slug, title });
  });

  test("RED: each handed wiki shows a word that opens it here, never the slug it runs under", () => {
    const makers = ["1b1b1b1b-0000-4000-8000-000000000001", "2c2c2c2c-0000-4000-8000-000000000002"], handed = makers.map((maker) => ({ slug: heldAs(maker, "notes"), handle: "notes", maker }));
    const shown = (own: string[], given: typeof handed): (string | undefined)[] => {
      const all = [...own, ...given.map((h) => h.slug)], said = wordsInVessel(all, given);
      for (const [slug, word] of Object.entries(said)) expect(addressInVessel(`lar://${word}/ha.ka.ba/page`, all, given)).toMatchObject({ wiki: slug });
      return given.map((h) => said[h.slug]);
    };
    expect(shown([], handed.slice(0, 1))).toEqual(["notes"]);
    expect(shown(["notes"], handed.slice(0, 1))).toEqual(["by-1b1b1b1b-notes"]);
    expect(shown([], handed)).toEqual(["by-1b1b1b1b-notes", "by-2c2c2c2c-notes"]);
  });
});
