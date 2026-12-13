/**
 * hand-admits — `custody.hand.admits` owns ONE hand-code table, keyed by verb: every act a person's hand alone runs, the code
 * it refuses any other asker by, and the wing it rides. Each wing's table reads as a view of that one table, so a code changes
 * in one entry and every door that refuses by it reads the change.
 *

 */
import { describe, expect, test } from "vitest";
import { HAND_ADMITS, handActOf, handCodeOf, handCodesOf, askerRefusal } from "../src/hand-refusal.js";
import { HAND_STORE_VERB_HAND_CODES } from "../src/hand-store-door.js";
import { PROMOTE_PANEL_HAND_CODES, PROMOTE_PANEL_VERBS } from "../src/promote-main-verbs.js";
import { SENSE_HAND_CODES } from "../src/sensorium-lifecycle.js";

describe("one table holds every hand code", () => {
  test("each of the nine wings answers its own code, stable as every caller reads it", () => {
    const codes = new Map<string, Set<string>>();
    for (const entry of Object.values(HAND_ADMITS)) codes.set(entry.wing, (codes.get(entry.wing) ?? new Set()).add(entry.code));
    expect(Object.fromEntries([...codes].map(([wing, set]) => [wing, [...set]]))).toEqual({
      promote: ["promote-needs-hand"], kapae: ["kapae-needs-hand"], lei: ["lei-needs-hand"], sense: ["sense-needs-hand"],
      shore: ["hand-act-only"], retire: ["retire-needs-hand"],
      share: ["share-needs-hand"], floor: ["floor-needs-hand"], "render-output": ["render-output-needs-hand"],
    });
  });

  test("a verb reads its code; a verb outside the table reads none", () => {
    expect(handCodeOf("lei-kui")).toBe("lei-needs-hand");
    expect(handCodeOf("wiki-render-out")).toBe("render-output-needs-hand");
    expect(handCodeOf("shore remove")).toBe("hand-act-only");
    // NO WORD DROPS A HELD SAVE: the table seats no loss act.
    expect(handCodeOf("wear accept-loss")).toBeUndefined();
    for (const open of ["lei-show", "promote-prepare", "kapae-flag", "floor-status", "rite-begin", "toString", "constructor"]) expect(handCodeOf(open), open).toBeUndefined();
  });

  test("the mesh wings read as views of the one table", () => {
    expect(HAND_STORE_VERB_HAND_CODES).toEqual({ "lei-kui": "lei-needs-hand", "lei-unstring": "lei-needs-hand", "lei-restring": "lei-needs-hand" });
    expect(SENSE_HAND_CODES).toEqual(Object.fromEntries(handCodesOf("sense")));
    expect(PROMOTE_PANEL_HAND_CODES).toEqual(Object.fromEntries(PROMOTE_PANEL_VERBS.map((v) => [v, handCodeOf(v)])));
  });

  test("an arg-turned act names its verb and its turn, so no bare op word reaches a verb table", () => {
    for (const [act, entry] of Object.entries(HAND_ADMITS)) {
      if (entry.wing === "shore") expect(act, act).toMatch(/^shore [a-z-]+$/);
      else expect(act, act).toMatch(/^[a-z-]+$/);
    }
  });
});

describe("a terminal-only act reads the booked asker through the gate", () => {
  test("RED: a hand act admits cli and a pass-booked tab; a terminal-only act admits both too (terminal OR glass)", () => {
    expect(askerRefusal("cli")).toBeNull();
    expect(askerRefusal("tab")).toBeNull();
    expect(askerRefusal("cli", { terminal: true })).toBeNull();
    expect(askerRefusal("tab", { terminal: true })).toBeNull();
    expect(askerRefusal("seat", { terminal: true })).toBe("hand-act-only");
    expect(askerRefusal("watcher", { terminal: true })).toBe("hand-unattested");
    expect(askerRefusal(undefined, { terminal: true })).toBe("hand-unattested");
  });
});

describe("an invocation names its hand act (`handActOf`): the glass routes a surface summon by it", () => {
  test("a verb the table keys names itself; a verb and its op name an op-keyed act; anything else names none", () => {
    expect(handActOf("retire-wiki", { slug: "notes" })).toBe("retire-wiki");
    expect(handActOf("Promote-Commit", {})).toBe("promote-commit");
    expect(handActOf("shore", { op: "Remove" })).toBe("shore remove");
    expect(handActOf("shore", { op: "list" })).toBeNull();
    expect(handActOf("shore", { op: ["remove"] })).toBeNull();
    expect(handActOf("persona-state", {})).toBeNull();
    expect(handActOf("constructor", {})).toBeNull();
  });
});

