/**
 * promote-verbs — the store door names the promote and kapae entries: each rides a face (it acts as the worn face), the hand-only set
 * carries its own refusal codes, and the prepare, flag and list entries stay open to a seat.
 * Meme: lar:///ha.ka.ba/lares/docs/pono/kahua-memory-stage
 */
import { expect, test } from "vitest";
import { PROMOTE_HAND_CODES, STORE_DOOR_FACE_VERBS, STORE_DOOR_VERBS, KAHUA_OPERATOR_VERBS } from "../src/store-door-verbs.js";
import { runPromoteVerb } from "../src/commands/promote.js";

const ENTRIES = ["promote-prepare", "promote-commit", "promote-drop", "promote-orphan", "promote-list", "kapae-raise", "kapae-lower", "kapae-flag"] as const;

test("RED: every promote and kapae entry is a store-door verb that acts as a face; CONTROL: the kahua entries stay as they stood", () => {
  for (const entry of ENTRIES) {
    expect(STORE_DOOR_VERBS as readonly string[], entry).toContain(entry);
    expect(STORE_DOOR_FACE_VERBS.has(entry as never), entry).toBe(true);
  }
  expect(KAHUA_OPERATOR_VERBS).toEqual(new Set(["kahua-lift", "kahua-withdraw", "kahua-carry"]));
});

test("RED: the hand-only entries carry `promote-needs-hand` or `kapae-needs-hand`; CONTROL: prepare, flag and list are not hand-only", () => {
  expect(Object.fromEntries(PROMOTE_HAND_CODES)).toEqual({
    "promote-commit": "promote-needs-hand", "promote-drop": "promote-needs-hand", "promote-orphan": "promote-needs-hand",
    "nexus-approve-open": "promote-needs-hand", "nexus-approve-sign": "promote-needs-hand",
    "kapae-raise": "kapae-needs-hand", "kapae-lower": "kapae-needs-hand",
  });
  for (const open of ["promote-prepare", "kapae-flag", "promote-list", "nexus-approve-check"]) expect(PROMOTE_HAND_CODES.has(open)).toBe(false);
});

test("RED: an entry placed with wiki= refuses by name before it reads anything", async () => {
  await expect(runPromoteVerb({ repo: undefined as never, action: "commit", args: { wiki: "garden" }, casDir: "" })).rejects.toMatchObject({ code: "param-unknown" });
});
