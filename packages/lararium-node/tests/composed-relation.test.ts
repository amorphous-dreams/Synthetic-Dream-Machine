/**
 * composed-relation — a stage read names a face's relation only while the composed set would count that face: its actor reads lit, and a
 * sibling's own place session stands.
 */
import { expect, test } from "vitest";
import { provedComposedRelation } from "../src/composed-relation.js";

const R0 = "00000000-0000-4000-8000-000000000000", R1 = "11111111-1111-4111-8111-111111111111";
const at = (composed: readonly number[], session = true) => ({
  mount: 0, wornRelation: R0, siblings: [{ ordinal: 1, relation: R1, session }], composed: (o: number) => composed.includes(o),
});

test("RED: a sibling whose session has not stood, a face closing (its actor no longer lit), or a worn face that closed names no relation", () => {
  expect(provedComposedRelation(1, at([0, 1], false))).toBeNull();
  expect(provedComposedRelation(1, at([0]))).toBeNull();
  expect(provedComposedRelation(0, at([1]))).toBeNull();
});

test("CONTROL: the lit worn face and a lit sibling with its session standing name their relations; a face never held names none", () => {
  expect(provedComposedRelation(0, at([0, 1]))).toBe(R0);
  expect(provedComposedRelation(1, at([0, 1]))).toBe(R1);
  expect(provedComposedRelation(2, at([0, 1, 2]))).toBeNull();
});
