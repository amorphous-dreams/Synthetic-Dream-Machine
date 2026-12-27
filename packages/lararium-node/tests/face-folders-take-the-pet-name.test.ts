/**
 * face-folders-take-the-pet-name — the face's private folders take its PET NAME, never its relation id and never a tag derived from
 * keys or group.
 *
 * Operator ruling (2026-11-18, "one pool per face keyed by pet name"), superseding 2026-11-02's relation-keyed folders: a relation
 * id changes at every re-found, so a relation-keyed folder orphans; the pet name carries across. The wiki projects to
 * `<root>/faces/<pet name>/wikis/daemon` and its canon to `<root>/faces/<pet name>/bags/daemon`. The face label
 * (`<root>/config/face-labels/<F>.json`) names F's pet name and the PersonaGroup it wears.
 *
 * Reds: the folders name the pet name; a group change (rotation or recovery) and a re-found (a new relation) leave the folder
 * where it stood. Controls: two faces never share a folder; a groupless write keeps the
 * label's group.
 */
import { describe, expect, test } from "vitest";
import { daemonCanonMirror, daemonWorkingMirror, faceSegment } from "../src/bag-paths.js";
import { readFaceLabel, writeFaceLabel } from "../src/face-labels.js";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const F1 = "7b0f6c1e-4a52-4d3b-9c18-2e5a6f0d8b31", F2 = "5d2c9e70-1b3a-4f68-8a47-c0e91d3b7a25";

describe("the folder names the pet name", () => {
  test("RED: wiki and canon mirrors rest in the face's root; a new relation under the same pet name keeps them", () => {
    expect(daemonWorkingMirror("/state", { relation: F1, segment: "home" }).mirrorRoot).toBe("/state/faces/home/wikis/daemon");
    expect(daemonCanonMirror("/state", { relation: F1, segment: "home" }).mirrorRoot).toBe("/state/faces/home/bags/daemon");
    expect(daemonCanonMirror("/state", { relation: F2, segment: "home" }).mirrorRoot).toBe("/state/faces/home/bags/daemon");
  });
  test("CONTROL: two faces never share a folder", () => {
    expect(() => faceSegment("HOME", ["home"])).toThrowError(/face-segment-collision/);
    expect(faceSegment("work", ["home"])).not.toBe(faceSegment("home", ["work"]));
  });
});

describe("the face label carries the group", () => {
  const fresh = () => mkdtempSync(join(tmpdir(), "face-label-group-"));
  test("RED: the label names F's pet name, ordinal and current group, under config/face-labels", () => {
    const root = fresh();
    try {
      expect(writeFaceLabel({ relation: F1, petname: "home", handleIndex: 0, group: "g1" }, root)).toBe(true);
      expect(readFaceLabel(F1, root)).toEqual({ schema: "lar-face-label", relation: F1, petname: "home", handleIndex: 0, group: "g1" });
      expect(existsSync(join(root, "config", "face-labels", `${F1}.json`))).toBe(true);
      expect(readFileSync(join(root, "config", "face-labels", `${F1}.json`), "utf8")).not.toMatch(/seed|secret|private/i);
    } finally { rmSync(root, { recursive: true, force: true }); }
  });
  test("RED: a group change moves the label's group and leaves the folder keyed by pet name", () => {
    const root = fresh();
    try {
      writeFaceLabel({ relation: F1, petname: "home", handleIndex: 0, group: "g-old" }, root);
      expect(writeFaceLabel({ relation: F1, petname: "home", handleIndex: 0, group: "g-new" }, root)).toBe(true);
      expect(readFaceLabel(F1, root)?.group).toBe("g-new");
      expect(daemonCanonMirror("/state", { relation: F1, segment: "home" }).mirrorRoot).toBe("/state/faces/home/bags/daemon");
    } finally { rmSync(root, { recursive: true, force: true }); }
  });
  test("CONTROL: a writer holding no group keeps the standing group, and a replay writes nothing", () => {
    const root = fresh();
    try {
      writeFaceLabel({ relation: F1, petname: "home", handleIndex: 0, group: "g1" }, root);
      expect(writeFaceLabel({ relation: F1, petname: "home", handleIndex: 0 }, root), "a groupless replay lands nothing").toBe(false);
      expect(readFaceLabel(F1, root)?.group).toBe("g1");
      writeFaceLabel({ relation: F2, petname: "work", handleIndex: 1, group: "g2" }, root);
      expect(readFaceLabel(F1, root)?.group, "another face's label never drops this one").toBe("g1");
    } finally { rmSync(root, { recursive: true, force: true }); }
  });
});
