/** The vessel reads an address over the wikis it can open (lar:///ha.ka.ba/course/a-page-asks-the-house-where-a-link-leads). */
import { describe, expect, test } from "vitest";
import { addressInVessel } from "../src/address-in-vessel.js";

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
});
