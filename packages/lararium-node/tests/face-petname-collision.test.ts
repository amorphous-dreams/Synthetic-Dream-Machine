/**
 * face-petname-collision — A PET NAME ANOTHER FACE OF THIS HEARTH WEARS, read off the label shelf and the floor index alone.
 *
 *   P1  a label under another relation at another STANDING ordinal with the same pet name (or one folding onto it without case)
 *       collides; the sentence names the ordinal and the label file.
 *   P2  a label at the same ordinal (this face's former instance) and a label at an ordinal no face stands at (a face that left)
 *       collide with nothing.
 *   P3  a founding takes the ordinal off every label an earlier hearth left and keeps its name, so faces founded in another order take
 *       their names again.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { afterEach, expect, test } from "vitest";
import { markWikiFounded, wikiOwnerOf } from "../src/realm-labels.js";
import { faceSiteOf, labelledFaceName, petnameCollisionWhy, petnameWornElsewhere, readFaceLabel, retireFaceLabels, writeFaceLabel } from "../src/face-labels.js";

const dirs: string[] = [];
afterEach(() => { for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true }); });
const shelf = (): string => { const d = mkdtempSync(join(tmpdir(), "lar-petname-")); dirs.push(d); return d; };

test("P1 a pet name a standing face at another ordinal wears collides, exactly or by fold", () => {
  const root = shelf();
  expect(writeFaceLabel({ relation: randomUUID(), petname: "heron", handleIndex: 1 }, root)).toBe(true);
  const standing = new Set([0, 1]);
  const worn = petnameWornElsewhere("heron", 2, standing, root);
  expect(worn.map((l) => l.handleIndex)).toEqual([1]);
  expect(petnameWornElsewhere("Heron", 2, standing, root).map((l) => l.handleIndex)).toEqual([1]);
  expect(petnameCollisionWhy("heron", 2, worn, root)).toMatch(/face-petname-collision: .*h2.*h1 \(.*face-labels.*\.json\)/);
  expect(petnameWornElsewhere("egret", 2, standing, root)).toEqual([]);
});

test("P2 a former instance at the same ordinal and a face that left collide with nothing", () => {
  const root = shelf();
  writeFaceLabel({ relation: randomUUID(), petname: "heron", handleIndex: 2 }, root);
  writeFaceLabel({ relation: randomUUID(), petname: "egret", handleIndex: 5 }, root);
  const standing = new Set([0, 1, 2]);
  expect(petnameWornElsewhere("heron", 2, standing, root)).toEqual([]);
  expect(petnameWornElsewhere("egret", 3, standing, root)).toEqual([]);
  expect(petnameWornElsewhere("anything", 1, new Set(), root)).toEqual([]);
});

test("P3 faces founded again in another order, one under another spelling, each take their name", () => {
  const root = shelf(), [heron, egret, now] = [randomUUID(), randomUUID(), randomUUID()], standing = new Set([0, 1, 2]);
  writeFaceLabel({ relation: heron, petname: "Heron", handleIndex: 1, group: "g" }, root);
  writeFaceLabel({ relation: egret, petname: "egret", handleIndex: 2 }, root);
  writeFaceLabel({ relation: now, petname: "mara", handleIndex: 0 }, root);
  expect(petnameWornElsewhere("egret", 1, standing, root), "before the founding the old number still claims the name").toHaveLength(1);
  markWikiFounded(root, "notes", { folder: "Heron", petname: "Heron", relation: heron });
  retireFaceLabels(root, now);
  expect(wikiOwnerOf(root, "notes"), "a wiki still names its founder").toBe("Heron");
  expect(petnameWornElsewhere("egret", 1, standing, root)).toEqual([]);
  expect(faceSiteOf({ relation: randomUUID(), petname: "heron", handleIndex: 2 }, root)).toMatchObject({ site: { segment: "heron" } });
  expect(readFaceLabel(heron, root)).toMatchObject({ petname: "Heron", group: "g" });
  expect([labelledFaceName(0, root), labelledFaceName(1, root)]).toEqual(["mara", null]);
});
