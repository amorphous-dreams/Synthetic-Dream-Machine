/**
 * composed-relation — a stage read names a face's relation only while the composed set would count that face: its actor reads lit, and its
 * own place session stands.
 */
import { expect, test } from "vitest";
import { provedComposedRelation } from "../src/composed-relation.js";

const R0 = "00000000-0000-4000-8000-000000000000", R1 = "11111111-1111-4111-8111-111111111111";
const at = (composed: readonly number[], session = true) => ({
  siblings: [{ ordinal: 0, relation: R0, session: true }, { ordinal: 1, relation: R1, session }], composed: (o: number) => composed.includes(o),
});

test("RED: a face whose session has not stood, or one closing (its actor no longer lit), names no relation", () => {
  expect(provedComposedRelation(1, at([0, 1], false))).toBeNull();
  expect(provedComposedRelation(1, at([0]))).toBeNull();
  expect(provedComposedRelation(0, at([1]))).toBeNull();
});

test("CONTROL: two lit faces with their sessions standing name their relations; a face never held names none", () => {
  expect(provedComposedRelation(0, at([0, 1]))).toBe(R0);
  expect(provedComposedRelation(1, at([0, 1]))).toBe(R1);
  expect(provedComposedRelation(2, at([0, 1, 2]))).toBeNull();
});
