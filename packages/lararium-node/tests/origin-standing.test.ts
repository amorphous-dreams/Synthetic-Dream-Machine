/**
 * origin-standing — the vessel's standing is an input to its origin composition.
 *
 * A lararium composes relay + read (flow) + Web. A herm is a waystone: it composes relay + read, and its
 * Web origin is absent by law — typed absent, never a refused value the boot must route around. Every surface a
 * standing has shares the relay face's origin, unless the house's settings name another origin for one of them.
 *
 * Origin custody stays with a present keeper: a herm handed a Web origin or any Pronaos input refuses with
 * the waystone message, and the crossing banner (Web origin + relay + gate key) speaks only for a lararium.
 */
import { describe, expect, test } from "vitest";
import {
  originCompositionForFace, crossingBannerLines, floorCarriageBannerLines, assertWaystoneCustody,
  OriginCustodyRefusal, type ReachFace,
} from "../src/lan-address.js";
import { floorCardCarriageText, readFloorCardCarriage } from "@lararium/mesh/hearth-floor-pins";
import { pronaosShoreBootNotice } from "../src/pronaos-composition.js";

const FACE: ReachFace = { kind: "lan", host: "192.168.1.42:8080", origin: "http://192.168.1.42:8080" };
const DECLARED: ReachFace = { kind: "declared", host: "waystone.example", origin: "https://waystone.example" };
const WAYSTONE = /a waystone serves no arrival page; light a Pronaos on a lararium/;

describe("herm (waystone) origin composition", () => {
  test("a herm with no Web declaration resolves to relay + read and no Web origin", () => {
    const composition = originCompositionForFace(FACE, { flowOrigin: "http://flow.local:8081" }, "herm");
    expect(composition).toEqual({ relayOrigin: "http://192.168.1.42:8080", flowOrigin: "http://flow.local:8081" });
    expect("webOrigin" in composition).toBe(false);
  });

  test("a herm that names no read origin reads relay = read, and still no Web origin", () => {
    const composition = originCompositionForFace(DECLARED, {}, "herm");
    expect(composition).toEqual({ relayOrigin: "https://waystone.example", flowOrigin: "https://waystone.example" });
    expect("webOrigin" in composition).toBe(false);
  });


  test("a herm handed a Web origin refuses with the waystone message", () => {
    expect(() => originCompositionForFace(FACE, { webOrigin: "http://web.local", flowOrigin: "http://flow.local" }, "herm"))
      .toThrow(WAYSTONE);
    expect(() => originCompositionForFace(FACE, { webOrigin: "http://web.local" }, "herm")).toThrow(WAYSTONE);
    expect(() => assertWaystoneCustody("herm", { webOrigin: "http://web.local" }, {})).toThrow(OriginCustodyRefusal);
    expect(() => assertWaystoneCustody("herm", { webOrigin: "http://web.local" }, {})).toThrow(/\$:\/config\/lares\/origins\/web/);
  });

  test("a herm handed any Pronaos input refuses with the waystone message", () => {
    expect(() => assertWaystoneCustody("herm", {}, { LAR_PRONAOS_WEB_ROOT: "/srv/web" })).toThrow(WAYSTONE);
    expect(() => assertWaystoneCustody("herm", {}, { LAR_PRONAOS_ARTIFACT_RECORD: "/srv/r.json" })).toThrow(/LAR_PRONAOS_ARTIFACT_RECORD/);
    expect(() => assertWaystoneCustody("herm", {}, { LAR_PRONAOS_ANYTHING: "x" })).toThrow(WAYSTONE);
  });

  test("a herm with only relay/read declarations, and no Pronaos input, passes custody", () => {
    expect(() => assertWaystoneCustody("herm", {}, {})).not.toThrow();
    expect(() => assertWaystoneCustody("herm", {}, { LAR_PUBLIC_URL: "https://w.example" })).not.toThrow();
    expect(() => assertWaystoneCustody("herm", { flowOrigin: "http://flow.local" }, { LAR_PRONAOS_WEB_ROOT: undefined })).not.toThrow();
  });
});

describe("lararium controls — the composition stays as it stood", () => {

  test("CONTROL: a lararium that names no other origin gets all three surfaces on the relay face", () => {
    expect(originCompositionForFace(DECLARED, {}, "lararium")).toEqual({
      webOrigin: "https://waystone.example", relayOrigin: "https://waystone.example", flowOrigin: "https://waystone.example",
    });
  });

  test("CONTROL: a lararium passes custody with a Web origin and Pronaos inputs", () => {
    expect(() => assertWaystoneCustody("lararium", { webOrigin: "http://web.local" }, { LAR_PRONAOS_WEB_ROOT: "/srv/web" })).not.toThrow();
  });

  test("CONTROL: an origin named for one surface moves that surface alone", () => {
    expect(originCompositionForFace(DECLARED, { webOrigin: "http://web.local/" }, "lararium")).toEqual({
      webOrigin: "http://web.local", relayOrigin: "https://waystone.example", flowOrigin: "https://waystone.example",
    });
    expect(originCompositionForFace(DECLARED, { flowOrigin: "http://flow.local" }, "lararium")).toEqual({
      webOrigin: "https://waystone.example", relayOrigin: "https://waystone.example", flowOrigin: "http://flow.local",
    });
  });
});

describe("the crossing banner (the page's own URL, never a gate key, a query string or a fragment) speaks only for a lararium", () => {
  test("a herm composition yields no crossing line", () => {
    const herm = originCompositionForFace(DECLARED, {}, "herm");
    expect(crossingBannerLines("herm", [{ face: DECLARED, composition: herm }])).toEqual([]);
  });

  test("RED: a lararium composition yields one page URL per face, with no relay key and no fragment", () => {
    const lar = originCompositionForFace(DECLARED, {}, "lararium");
    expect(crossingBannerLines("lararium", [{ face: DECLARED, composition: lar }])).toEqual([
      "https://waystone.example/   (declared)",
    ]);
  });

  test("RED: the floor card travels as a carriage file on its own line and the anchor apart from it; CONTROL: no floor gate, no line", () => {
    const AID = "ab".repeat(32);
    const lines = floorCarriageBannerLines({ cardFile: floorCardCarriageText("Y2FyZA"), aid: AID });
    expect(lines[1]!.trim()).toBe('{"kind":"floor-card","card":"Y2FyZA"}');
    expect(readFloorCardCarriage(lines[1]!.trim())).toBe("Y2FyZA");
    expect(lines[1], "the card's line names no anchor").not.toContain(AID);
    expect(lines[2]).toMatch(new RegExp(`^floor anchor: ${AID} `));
    expect(lines.join("\n")).not.toMatch(/#floor=|#anchor=|\?relay=/);
    expect(floorCarriageBannerLines(null)).toEqual([]);
  });
});

describe("the founding walk, W4 — a lararium with no Pronaos shore says so at boot", () => {
  // Measured 2026-10-29: with the origin declared, the hearth stood and answered `GET /` with 404
  // `route unavailable`, and its boot log carried no line about the shore it never composed. The browser
  // leaf of the walk has no page to open until LAR_PRONAOS_WEB_ROOT and LAR_PRONAOS_ARTIFACT_RECORD stand.
  test("a lararium composing no shore gets a notice naming both declarations; a herm gets none", () => {
    const lararium = pronaosShoreBootNotice("lararium", null);
    expect(lararium).toMatch(/LAR_PRONAOS_WEB_ROOT/);
    expect(lararium).toMatch(/LAR_PRONAOS_ARTIFACT_RECORD/);
    expect(pronaosShoreBootNotice("herm", null)).toBeNull();
  });
  test("CONTROL: a lararium that composed its shore gets no notice", () => {
    expect(pronaosShoreBootNotice("lararium", { dispose() {} } as never)).toBeNull();
  });
});
