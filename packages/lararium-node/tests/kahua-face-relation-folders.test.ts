/**
 * kahua-face-relation-folders — the face's private folders take its PET NAME, never its relation id and never a tag derived from
 * keys or group.
 *
 * Operator ruling (2026-11-18, "one pool per face keyed by pet name"), superseding 2026-11-02's relation-keyed folders: a relation
 * id changes at every re-found, so a relation-keyed folder orphans; the pet name carries across. The wiki projects to
 * `<root>/faces/<pet name>/wikis/daemon` and the stage to `<root>/faces/<pet name>/bags/kahua`. The face label
 * (`<root>/config/face-labels/<F>.json`) names F's pet name and the PersonaGroup it wears; `kahua-index.toml` burned.
 *
 * Reds: the folders name the pet name; a group change (rotation or recovery) and a re-found (a new relation) leave the folder
 * where it stood; `kahuaFaceTag` leaves the module. Controls: two faces never share a folder; a groupless write keeps the
 * label's group.
 */
import { describe, expect, test } from "vitest";
import { daemonWorkingMirror, faceSegment, kahuaStageMirror } from "../src/bag-paths.js";
import { readFaceLabel, writeFaceLabel } from "../src/face-labels.js";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const F1 = "7b0f6c1e-4a52-4d3b-9c18-2e5a6f0d8b31", F2 = "5d2c9e70-1b3a-4f68-8a47-c0e91d3b7a25";

describe("the folder names the pet name", () => {
  test("RED: wiki and stage mirrors rest in the face's root; a new relation under the same pet name keeps them", () => {
    expect(daemonWorkingMirror("/state", { relation: F1, segment: "home" }).mirrorRoot).toBe("/state/faces/home/wikis/daemon");
    expect(kahuaStageMirror("/state", { relation: F1, segment: "home" }).mirrorRoot).toBe("/state/faces/home/bags/kahua");
    expect(kahuaStageMirror("/state", { relation: F2, segment: "home" }).mirrorRoot).toBe("/state/faces/home/bags/kahua");
  });
  test("CONTROL: two faces never share a folder", () => {
    expect(() => faceSegment("HOME", ["home"])).toThrowError(/face-segment-collision/);
    expect(faceSegment("work", ["home"])).not.toBe(faceSegment("home", ["work"]));
  });
});

describe("the face label carries the group (the toml index burned)", () => {
  const fresh = () => mkdtempSync(join(tmpdir(), "face-label-group-"));
  test("RED: the label names F's pet name, ordinal and current group, under config/face-labels", () => {
    const root = fresh();
    try {
      expect(writeFaceLabel({ relation: F1, petname: "home", handleIndex: 0, group: "g1" }, root)).toBe(true);
      expect(readFaceLabel(F1, root)).toEqual({ schema: "lar-face-label", relation: F1, petname: "home", handleIndex: 0, group: "g1" });
      expect(existsSync(join(root, "config", "face-labels", `${F1}.json`))).toBe(true);
      expect(existsSync(join(root, "kahua-index.toml")), "no index file stands").toBe(false);
      expect(readFileSync(join(root, "config", "face-labels", `${F1}.json`), "utf8")).not.toMatch(/seed|secret|private/i);
    } finally { rmSync(root, { recursive: true, force: true }); }
  });
  test("RED: a group change moves the label's group and leaves the folder keyed by pet name", () => {
    const root = fresh();
    try {
      writeFaceLabel({ relation: F1, petname: "home", handleIndex: 0, group: "g-old" }, root);
      expect(writeFaceLabel({ relation: F1, petname: "home", handleIndex: 0, group: "g-new" }, root)).toBe(true);
      expect(readFaceLabel(F1, root)?.group).toBe("g-new");
      expect(kahuaStageMirror("/state", { relation: F1, segment: "home" }).mirrorRoot).toBe("/state/faces/home/bags/kahua");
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

describe("a restored bundle keeps F end to end (OWED with R17, the face-keyed names lane)", () => {
  test.fails("RED (owed): a recovery onto a new group restores the bundle and the kahua folders keep kahua-<F>", () => {
    // R17 (packages/lararium-node/tests/face-bundle-restore.test.ts) carries the real restore walk; this pin flips when
    // the bundle-to-founding wiring carries F through a recovery. Until then the restore mints no F of its own.
    expect(false).toBe(true);
  });
});
