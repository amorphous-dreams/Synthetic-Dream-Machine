/**
 * lit-faces — the set of faces a pūlama lights one vessel, and the one face a session wears inside it.
 *
 * The pure core alone runs here: a wire value parses into the canonical set or refuses by class, membership reads, partial
 * lighting serves the lit faces and names the waiting ones, and a session's worn face resolves inside the lit set.
 */
import { describe, expect, test } from "vitest";
import { inLitSet, litFacesOf, litFacesWire, renderLitFaces, servedOf, wearInside, type LitFaces } from "../src/lit-faces.js";

const lent = (raw: unknown): LitFaces => {
  const r = litFacesOf(raw);
  if (!r.ok) throw new Error(r.refusal);
  return r.faces;
};

describe("litFacesOf: the wire value parses into the canonical set", () => {
  test("bare ordinals and admitted faces both parse, sorted by ordinal", () => {
    expect(lent([2, 0])).toEqual([{ ordinal: 0 }, { ordinal: 2 }]);
    expect(lent([{ custodyId: "fc-2", ordinal: 2 }, { custodyId: "fc-0", ordinal: 0 }])).toEqual([{ custodyId: "fc-0", ordinal: 0 }, { custodyId: "fc-2", ordinal: 2 }]);
  });

  test("the canonical wire form stays stable across input order, so a hash input holds", () => {
    const a = litFacesWire(lent([{ ordinal: 2, custodyId: "fc-2" }, { custodyId: "fc-0", ordinal: 0 }]));
    const b = litFacesWire(lent([{ custodyId: "fc-0", ordinal: 0 }, { custodyId: "fc-2", ordinal: 2 }]));
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(JSON.stringify(a)).toBe('[{"custodyId":"fc-0","ordinal":0},{"custodyId":"fc-2","ordinal":2}]');
  });

  test("an empty or missing set refuses lit-faces-empty: no set ever means every face", () => {
    for (const raw of [[], null, undefined]) {
      const r = litFacesOf(raw);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.refusal).toBe("lit-faces-empty");
    }
  });

  test("a repeated ordinal or custodyId refuses lit-faces-duplicate", () => {
    for (const raw of [[0, 0], [{ custodyId: "a", ordinal: 0 }, { custodyId: "a", ordinal: 1 }], [{ custodyId: "a", ordinal: 1 }, { custodyId: "b", ordinal: 1 }]]) {
      const r = litFacesOf(raw);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.refusal).toBe("lit-faces-duplicate");
    }
  });

  test("a non-integer, negative or misshapen member refuses lit-faces-malformed", () => {
    for (const raw of [[1.5], [-1], ["h0"], [{ ordinal: "0" }], [{ ordinal: 0, custodyId: "" }], [{ ordinal: 0, custodyId: 7 }], { faces: [0] }, 0]) {
      const r = litFacesOf(raw);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.refusal).toBe("lit-faces-malformed");
    }
  });
});

describe("membership, rendering and partial lighting", () => {
  const set = lent([0, 2]);

  test("inLitSet reads membership by ordinal", () => {
    expect(inLitSet(set, 0)).toBe(true);
    expect(inLitSet(set, 2)).toBe(true);
    expect(inLitSet(set, 1)).toBe(false);
  });

  test("the set renders as `h0, h2` for refusal messages", () => {
    expect(renderLitFaces(set)).toBe("h0, h2");
  });

  test("servedOf serves the lit faces the set lends and names the ones that wait", () => {
    expect(servedOf(set, [0, 1])).toEqual({ served: [{ ordinal: 0 }], waiting: [{ ordinal: 2 }] });
    expect(servedOf(set, [2, 0])).toEqual({ served: [{ ordinal: 0 }, { ordinal: 2 }], waiting: [] });
    expect(servedOf(set, [])).toEqual({ served: [], waiting: [{ ordinal: 0 }, { ordinal: 2 }] });
  });
});

describe("wearInside: the face a session wears inside the lit set", () => {
  const two = lent([{ custodyId: "fc-0", ordinal: 0 }, { custodyId: "fc-2", ordinal: 2 }]);

  test("a named face the set lends passes", () => {
    expect(wearInside(two, 2, 0)).toEqual({ ok: true, face: { custodyId: "fc-2", ordinal: 2 } });
  });

  test("a named face outside the set refuses face-dark and names the lit set", () => {
    const r = wearInside(two, 1, 0);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.refusal).toBe("face-dark");
      expect(r.message).toContain("h1");
      // The set reads as what this vessel serves: a vessel with no pūlama serves a set too.
      expect(r.message).toBe("face-dark: this call names h1, and this vessel serves h0, h2 lit alone");
    }
  });

  test("no face named takes the worn face when the set lends it", () => {
    expect(wearInside(two, null, 2)).toEqual({ ok: true, face: { custodyId: "fc-2", ordinal: 2 } });
  });

  test("no face named and none worn takes the single lit face", () => {
    expect(wearInside(lent([2]), null, null)).toEqual({ ok: true, face: { ordinal: 2 } });
  });

  test("RED: a worn face that stands dark refuses by name, and the one face still lit never answers in its place", () => {
    expect(wearInside(lent([2]), null, 5)).toEqual({ ok: false, refusal: "face-dark", message: "face-dark: h5 wears, and this vessel serves h2 lit alone" });
  });

  test("no face named, several lent and none worn refuses face-not-named", () => {
    expect(wearInside(two, null, null)).toEqual({ ok: false, refusal: "face-not-named", message: "face-not-named: this vessel serves h0, h2; name the face this session wears (`face=N`)" });
  });
});
