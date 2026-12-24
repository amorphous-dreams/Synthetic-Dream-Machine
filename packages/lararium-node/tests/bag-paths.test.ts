import { describe, test, expect, afterEach } from "vitest";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { carrierBaseRelPath, projectionRoots, daemonWorkingMirror } from "../src/bag-paths.js";

describe("carrierBaseRelPath — the extension-less carrier siting function", () => {
  // Post-#37: the siting returns the carrier's base path with NO extension — the caller adds the
  // filetype's own (a .mem/.tid/.md all site at the same uri-path, only the extension differs).

  test("a stable name sites at its full uri-path (no extension)", () => {
    expect(carrierBaseRelPath("lar:///ha.ka.ba/lares/api/pono/meme"))
      .toBe("ha.ka.ba/lares/api/pono/meme");
  });

  test("a FOREIGN name sites whole — any bag holds any name (the crack, closed)", () => {
    expect(carrierBaseRelPath("lar:///ha.ka.ba/bags/other/v2/notes/thing"))
      .toBe("ha.ka.ba/bags/other/v2/notes/thing");
  });

  test("fragments live inside their parent carrier — null", () => {
    expect(carrierBaseRelPath("lar:///ha.ka.ba/lares/api/pono/meme#head")).toBeNull();
  });

  test("a foreign scheme carries no siting; a loose root, a lone word included, sites", () => {
    expect(carrierBaseRelPath("lar:///nope/x")).toBe("nope/x");   // a loose root sites at its own path
    expect(carrierBaseRelPath("lar:///nope")).toBe("nope");
    expect(carrierBaseRelPath("$:/temp/x")).toBeNull();
  });

  test("a bare bearing sites at its own root, the act a carrier titles by its bearing", () => {
    expect(carrierBaseRelPath("lar:///engine.record.reads")).toBe("engine.record.reads");
    expect(carrierBaseRelPath("lar:///face.bundle.backs-up")).toBe("face.bundle.backs-up");
    expect(carrierBaseRelPath("lar:///engine.record.reads#/takes")).toBeNull();
    expect(carrierBaseRelPath("lar:///two.terms")).toBe("two.terms");   // a loose root sites too
    expect(carrierBaseRelPath("lar:///four.terms.read.wrong")).toBe("four.terms.read.wrong");
  });

  test("unstable attitude roots DO site when projected (session-bag adoption path)", () => {
    expect(carrierBaseRelPath("lar:///threshold.uncertain.opens/note"))
      .toBe("threshold.uncertain.opens/note");
  });
});

describe("the projection pre-check — what the founding rite reads before it trusts the layout", () => {
  const TAG = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
  const made: string[] = [];
  afterEach(() => { for (const d of made.splice(0)) rmSync(d, { recursive: true, force: true }); });
  const fixtureCanon = (): string => {
    const dir = mkdtempSync(join(tmpdir(), "bag-paths-canon-"));
    made.push(dir);
    for (const slug of ["lararium", "sdm"]) mkdirSync(join(dir, "bags", slug), { recursive: true });
    return join(dir, "bags");
  };

  test("a canon source sources no `daemon` slug, and the daemon working mirror lands under the projections root, in the face's root", () => {
    const canonBags = fixtureCanon();
    const roots = projectionRoots({ projectionRoot: "/state", canonBags });
    expect(roots.sourcedSlugs()).not.toContain("daemon");
    expect(daemonWorkingMirror("/state", { relation: TAG, segment: "Heron" }).mirrorRoot).toBe("/state/faces/Heron/wikis/daemon");
  });

  test("the checkout's real bags/ sources no `daemon` slug either", () => {
    const realBags = join(import.meta.dirname, "..", "..", "..", "bags");
    const roots = projectionRoots({ projectionRoot: "/state", canonBags: realBags });
    expect(roots.sourcedSlugs().length, "the checkout's bags/ stands").toBeGreaterThan(0);
    expect(roots.sourcedSlugs()).not.toContain("daemon");
  });

  test("a wiki the place holds keeps its bag's canon source and rests its pages in the realm it stands in", () => {
    const canonBags = fixtureCanon();
    mkdirSync(join(canonBags, "crossroads"));
    const roots = projectionRoots({ projectionRoot: "/state", canonBags });
    expect(roots.sourcedSlugs()).toContain("crossroads");
    expect(roots.sourcedWikis()).not.toContain("crossroads");
    expect(roots.sourcedRoots("wikis")["crossroads"]).toBeUndefined();
    expect(roots.sourcedWikis()).toContain("lararium");
  });

  test("CONTROL: a sourced slug lands under the canon parent, its wiki beside the canon source", () => {
    const canonBags = fixtureCanon();
    const roots = projectionRoots({ projectionRoot: "/state", canonBags });
    expect(roots.sourcedSlugs()).toContain("lararium");
    expect(roots.bagRoot("lararium")).toBe(join(canonBags, "lararium"));
    expect(roots.sourcedRoots("wikis")["lararium"]).toBe(join(dirname(canonBags), "wikis"));
    expect(roots.sourcedRoots("wikis")["daemon"]).toBeUndefined();
  });
});
