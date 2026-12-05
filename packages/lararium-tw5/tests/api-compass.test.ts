/**
 * api-compass — the compass the API root renders (`lar.ha`, `lar.ka`, `lar.ba` in lar:///ha.ka.ba/lares/api/filters) read from the
 * pack the same way: the terminal's `lares help` and the MCP seat's menu group the acts by the title alone, no stored field.
 */
import { describe, expect, test } from "vitest";
import { affordancePack, larBearing, larCompass, packCompass } from "../src/affordance-pack.js";

describe("the compass reads the title alone", () => {
  test("larBearing keeps the three-term root and drops the scheme, any path and any fragment", () => {
    expect(larBearing("lar:///engine.record.reads")).toBe("engine.record.reads");
    expect(larBearing("lar:///engine.record.reads#/takes")).toBe("engine.record.reads");
    expect(larBearing("lar:///ha.ka.ba/lares/api")).toBe("ha.ka.ba");
  });

  test("a root of other than three terms bears nothing, as `lar.bearing` filters it", () => {
    expect(larBearing("lar:///two.terms")).toBeNull();
    expect(larBearing("lar:///four.terms.of.root")).toBeNull();
    expect(larBearing("$:/config/x")).toBeNull();
  });

  test("larCompass names the heading, the angle and the dynamic", () => {
    expect(larCompass("lar:///engine.record.reads")).toEqual({ ha: "engine", ka: "record", ba: "reads" });
    expect(larCompass("lar:///nothing")).toBeNull();
  });
});

describe("packCompass facets the baked acts", () => {
  const pack = affordancePack();

  test("each axis partitions every carrier the pack holds, each under its own term", () => {
    for (const axis of ["ha", "ka", "ba"] as const) {
      const facets = packCompass(axis, pack);
      const listed = [...facets.values()].flat();
      expect(listed.length, axis).toBe(Object.keys(pack.carriers).length);
      expect(new Set(listed).size, axis).toBe(listed.length);
      for (const [facet, addresses] of facets) for (const a of addresses) expect(larCompass(a)![axis], a).toBe(facet);
    }
  });

  test("facets and the acts under each stand sorted; the default axis reads the heading", () => {
    const facets = packCompass("ha", pack);
    expect([...facets.keys()]).toEqual([...facets.keys()].sort());
    expect(facets.get("engine")).toContain("lar:///engine.record.reads");
    for (const addresses of facets.values()) expect(addresses).toEqual([...addresses].sort());
    expect(packCompass(undefined, pack)).toEqual(facets);
  });
});
