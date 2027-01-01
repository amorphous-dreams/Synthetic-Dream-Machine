/**
 * face-relation — a face's folders, its daemon canon and every wiki it shares name it by ONE opaque relation id F, pinned once by the
 * founding act.
 *
 * Operator law (2026-11-02): no pet-names and no key-derived names that move, in dir structure.
 *
 * OUR DESIGN under that law, and not the operator's word: F grows from the face's private name, which no turn of its keys moves and its
 * paper card grows again; it reads as a random UUID to anybody else. The root signs it into
 * the founding log as a `plane` act (`FACE_PLANE`), beside the board pin, and every reader takes F from the VERIFIED projection. A
 * rotation or a recovery updates the binding and never F.
 *
 * Every red pairs with a CONTROL.
 */
import { describe, expect, test } from "vitest";
import { FACE_PLANE, faceRelationOf, faceRelationOfName, mintFaceRelation } from "../src/face-relation.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const F = "7b0f6c1e-4a52-4d3b-9c18-2e5a6f0d8b31";
const pinned = (f: string) => ({ planes: { [FACE_PLANE]: f } });

describe("the relation id reads from the verified pin alone", () => {
  test("RED: a pinned UUID answers; an absent pin, a non-UUID value and a derived group tag answer null", () => {
    expect(faceRelationOf(pinned(F))).toBe(F);
    expect(faceRelationOf({ planes: {} })).toBeNull();
    expect(faceRelationOf(pinned("automerge:other"))).toBeNull();
    expect(faceRelationOf(pinned("2a1f0c9e4b7d"))).toBeNull();
  });

  test("CONTROL: the same pin answers the same id every time, whatever the group is", () => {
    expect(faceRelationOf(pinned(F))).toBe(faceRelationOf(pinned(F)));
  });
});

describe("a mint happens once, in the founding", () => {
  test("RED: a fresh founding mints a random v4 UUID, and two mints differ", () => {
    const a = mintFaceRelation({ planes: {} }), b = mintFaceRelation({ planes: {} });
    expect(a).toMatch(UUID);
    expect(b).toMatch(UUID);
    expect(a).not.toBe(b);
  });

  test("RED: a later mint over a pinned face refuses `face-relation-already-minted`; CONTROL: the unpinned projection mints", () => {
    expect(() => mintFaceRelation(pinned(F))).toThrowError(expect.objectContaining({ code: "face-relation-already-minted" }));
    expect(() => mintFaceRelation({ planes: {} })).not.toThrow();
  });
});

describe("the relation grows from the face's private name", () => {
  const NAME = `0x${"5a".repeat(32)}`;
  test("RED: one private name grows one relation, a UUID the log's reader takes; CONTROL: another name grows another", () => {
    expect(faceRelationOfName(NAME)).toBe(faceRelationOfName(NAME.slice(2)));
    expect(faceRelationOf(pinned(faceRelationOfName(NAME)))).toBe(faceRelationOfName(NAME));
    expect(faceRelationOfName(`0x${"5b".repeat(32)}`)).not.toBe(faceRelationOfName(NAME));
    expect(() => faceRelationOfName("0x5a")).toThrow(/32 bytes/);
  });
});
