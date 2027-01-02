/**
 * face-surfaces — each lit face's page reaches its own island, and hears its own alone.
 *
 *   FS1 the word `daemon` reaches the daemon island for the worn face and the hat's own island for a face lit beside it, and each
 *       island names itself `daemon` back; a named wiki reads the same way. CONTROL: a wiki the place holds reads one way for every face.
 *   FS2 a page's word never names another face's island, and a face that stands dark reaches nothing, the place's wikis among them.
 *   FS3 one face's switch moves no other face's page.
 *   FS4 a port's grant reads the face whose page opened it: on another face's island it finds none.
 *   FS5 a vessel that wears no face serves its faceless session alone.
 *   FS6 a press reaches the face it names, and the worn face where it names none; a face this tab lights not refuses by name.
 */
import { describe, expect, test } from "vitest";
import { hatOfMount, litHats } from "@lararium/mesh/lit-hat";
import { faceIslands } from "../src/face-surfaces.js";

const DAEMON = "daemon";
const hat = (group: string, ordinal: number, key: string) => ({
  ...hatOfMount({ handleIndex: ordinal, personaGroupId: group, meshCabalDocIdHex: "", signerDid: "did", personaKelPrefix: "", deviceEdge: {} } as never),
  atom: { key, sign: (() => { throw new Error("signs nothing here"); }) as never },
});
const A = "group-a", B = "group-b", B_KEY = `0x${"b7".repeat(32)}`, B_ISLAND = `${"b7".repeat(6)}@daemon`, B_NOTES = `${"b7".repeat(6)}@notes`;
const PLACE = "ee".repeat(32);
const two = () => {
  const hats = litHats();
  hats.stand(hat(A, 0, "a1".repeat(32))); hats.wear(A); hats.stand(hat(B, 1, B_KEY));
  return { hats, islands: faceIslands({ hats, daemon: DAEMON, place: PLACE }) };
};

describe("each lit face's page reaches its own island", () => {
  test("FS6 a press reaches the face it names, and the worn one where it names none; a face this tab lights not refuses", () => {
    const { hats, islands } = two();
    expect([islands.pressedBy(B_KEY), islands.pressedBy("b7".repeat(32)), islands.pressedBy(`0x${"a1".repeat(32)}`)], "a named face").toEqual([B, B, A]);
    for (const houseWord of [undefined, "", "vessel", "glass", PLACE, `0x${PLACE}`]) expect(islands.pressedBy(houseWord), String(houseWord)).toBe(A);
    const stranger = "c5".repeat(32);
    expect(() => islands.pressedBy(stranger)).toThrow(/^face-dark/);
    hats.leave(B);
    expect(() => islands.pressedBy(B_KEY), "a face that closed since").toThrow(/^face-dark/);
    expect(() => faceIslands({ hats: litHats(), daemon: DAEMON, place: PLACE }).pressedBy(stranger), "nobody lit").toThrow(/^face-dark/);
    expect(faceIslands({ hats: litHats(), daemon: DAEMON, place: PLACE }).pressedBy(undefined), "CONTROL: a faceless vessel's own press").toBeNull();
  });

  test("FS1 `daemon` and a named wiki name each face's own, both ways — CONTROL: a wiki the place holds reads one way", () => {
    const { islands } = two();
    expect([islands.islandOf(A, DAEMON), islands.islandOf(B, DAEMON)]).toEqual([DAEMON, B_ISLAND]);
    expect([islands.wordOf(DAEMON), islands.wordOf(B_ISLAND)]).toEqual([DAEMON, DAEMON]);
    expect([islands.ownerOf(DAEMON), islands.ownerOf(B_ISLAND), islands.ownerOf("herm")]).toEqual([A, B, undefined]);
    expect([islands.islandOf(A, "notes"), islands.islandOf(B, "notes")]).toEqual(["notes", B_NOTES]);
    expect([islands.wordOf("notes"), islands.wordOf(B_NOTES)]).toEqual(["notes", "notes"]);
    expect([islands.ownerOf("notes"), islands.ownerOf(B_NOTES)]).toEqual([A, B]);
    for (const place of ["herm", "crossroads"]) expect([islands.islandOf(A, place), islands.islandOf(B, place), islands.wordOf(place)]).toEqual([place, place, place]);
  });

  test("FS2 a page names no other face's island, and a dark face reaches nothing", () => {
    const { hats, islands } = two();
    expect([islands.islandOf(A, B_ISLAND), islands.islandOf(B, B_ISLAND)]).toEqual([null, null]);
    expect([islands.islandOf(null, "herm"), islands.islandOf("group-c", "herm")]).toEqual([null, null]);
    hats.leave(B);
    expect([islands.stands(B), islands.islandOf(B, DAEMON), islands.islandOf(B, "herm")]).toEqual([false, null, null]);
    expect(islands.ownerOf(B_ISLAND), "an island outliving its face belongs to no session").toBe("");
  });

  test("FS3 one face's switch moves no other's page", () => {
    const { islands } = two();
    expect([islands.show(B, "herm"), islands.show(B, "herm")]).toEqual([true, false]);
    expect([islands.shownBy(A), islands.shownBy(B)]).toEqual([DAEMON, "herm"]);
  });

  test("FS4 a port's grant reads the face that opened it", () => {
    const { islands } = two();
    islands.bind("a", A); islands.bind("b", B);
    expect([islands.boundFace("a", DAEMON), islands.boundFace("b", B_ISLAND)]).toEqual([A, B]);
    expect([islands.boundFace("a", B_ISLAND), islands.boundFace("b", DAEMON)]).toEqual([undefined, undefined]);
    expect([islands.boundFace("a", "notes"), islands.boundFace("b", B_NOTES)]).toEqual([A, B]);
    expect([islands.boundFace("a", B_NOTES), islands.boundFace("b", "notes")]).toEqual([undefined, undefined]);
    expect([islands.boundFace("a", "herm"), islands.boundFace("b", "herm")]).toEqual([A, B]);
  });

  test("FS5 a vessel that wears no face serves its faceless session alone", () => {
    const islands = faceIslands({ hats: litHats(), daemon: DAEMON, place: PLACE });
    expect([islands.stands(null), islands.stands(A), islands.islandOf(null, "herm"), islands.ownerOf(DAEMON)]).toEqual([true, false, "herm", null]);
  });
});
