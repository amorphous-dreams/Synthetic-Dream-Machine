import { describe, expect, it } from "vitest";
import { faceRealmsOfLabels, type FaceLabel } from "@lararium/mesh/face-label";
import { userIdOf } from "@lararium/mesh/user-id";
import { faceNamesOf } from "../src/wiki-grants.js";

/** Mara stands in garden as fern and in choir as wren; moss rests locked, so only its label stands. */
const SECRET = { fern: "11".repeat(32), wren: "22".repeat(32), moss: "33".repeat(32) };
const labels = ["fern", "wren", "moss"].map((petname, handleIndex) => ({ petname, relation: `rel-${petname}`, handleIndex })) as unknown as FaceLabel[];
const lit = (petname: "fern" | "wren", handleIndex: number) => ({ handleIndex, faceRelation: `rel-${petname}`, faceAddressSecret: SECRET[petname] });
type Ports = Parameters<typeof faceNamesOf>[0];
const names = (caller: number | null = 0) => faceNamesOf({
  auth: lit("fern", 0), siblings: () => new Map([["key-of-wren", lit("wren", 1)]]),
  callingFace: () => caller === null ? null : { handleIndex: caller }, faceRealms: (faces: Parameters<typeof faceRealmsOfLabels>[1]) => faceRealmsOfLabels(labels, faces),
} as unknown as Ports)!.visits({}).whoOf!;

describe("an id names a face beside the wiki it signs in", () => {
  it("answers the open face that signs by it there: the asker's own, or one beside it", () => {
    expect(names()(userIdOf(SECRET.fern, "garden")!, "garden")).toBe("fern");
    expect(names()(userIdOf(SECRET.wren, "choir")!, "choir")).toBe("wren");
    expect(names(1)(userIdOf(SECRET.fern, "garden")!, "garden")).toBe("fern");
  });
  it("an id planted in another wiki answers nobody, so a stranger who shares both learns nothing", () => {
    expect(names()(userIdOf(SECRET.fern, "garden")!, "choir")).toBeNull();
    expect(names()(userIdOf(SECRET.wren, "choir")!, "garden")).toBeNull();
  });
  it("a locked face's id reads as a stranger's, and so does every id in a wiki the place holds", () => {
    expect(names()(userIdOf(SECRET.moss, "garden")!, "garden")).toBeNull();
    expect(names()("abcdefabcdef", "garden")).toBeNull();
    expect(names()(userIdOf(SECRET.fern, "garden")!, "herm")).toBeNull();
    expect(names()(userIdOf(SECRET.fern, "garden")!, "")).toBeNull();
  });
  it("with no face asking, no id answers", () => { expect(names(null)(userIdOf(SECRET.fern, "garden")!, "garden")).toBeNull(); });
});
