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
import { markWikiFounded, nameFaceHere, readRealmLabels, wikiOwnerOf } from "../src/realm-labels.js";
import { markFolder } from "../src/folder-marks.js";
import { handedWords, runsUnder } from "../src/wiki-home.js";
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
  expect(petnameWornElsewhere("egret", 1, standing, root), "before the founding the old number still claims the name").toHaveLength(1);
  markWikiFounded(root, "notes", { folder: "Heron", petname: "Heron", relation: heron });
  retireFaceLabels(root);
  writeFaceLabel({ relation: now, petname: "mara", handleIndex: 0 }, root);
  expect(wikiOwnerOf(root, "notes"), "a wiki still names its founder").toBe("Heron");
  expect(petnameWornElsewhere("egret", 1, standing, root)).toEqual([]);
  expect(faceSiteOf({ relation: randomUUID(), petname: "heron", handleIndex: 2 }, root)).toMatchObject({ site: { segment: "heron" } });
  expect(readFaceLabel(heron, root)).toMatchObject({ petname: "Heron", group: "g" });
  expect([labelledFaceName(0, root), labelledFaceName(1, root)]).toEqual(["mara", null]);
});

test("P4 RED: a wiki founded by name belongs to the face that stands, beside labels of that name from earlier foundings", () => {
  const root = shelf(), [low, now, high] = ["00000000-0000-4000-8000-000000000001", "7f000000-0000-4000-8000-000000000002", "ff000000-0000-4000-8000-000000000003"];
  for (const old of [low, high]) writeFaceLabel({ relation: old!, petname: "ana", handleIndex: 0 }, root);
  retireFaceLabels(root);
  writeFaceLabel({ relation: now!, petname: "ana", handleIndex: 0 }, root);
  markWikiFounded(root, "garden", { folder: "ana", petname: "ana" });
  expect(readRealmLabels(root).flatMap((label) => label.realms).find((realm) => realm.slug === "garden")?.owner).toBe(now);
});

test("P5 RED: a key founded again under another name brings none of its wikis along, and a face that turns its own name does", () => {
  const root = shelf(), [first, fresh] = [randomUUID(), randomUUID()];
  nameFaceHere({ relation: first, petname: "ana", handleIndex: 0 }, root);
  markWikiFounded(root, "diary", { folder: "ana", petname: "ana", relation: first });
  nameFaceHere({ relation: first, petname: "anna", handleIndex: 0 }, root);
  expect(wikiOwnerOf(root, "diary"), "CONTROL: a standing face turned its name").toBe("anna");
  retireFaceLabels(root);
  nameFaceHere({ relation: first, petname: "ben", handleIndex: 0 }, root);
  nameFaceHere({ relation: fresh, petname: "anna", handleIndex: 1 }, root);
  expect(wikiOwnerOf(root, "diary"), "ben stands where anna stood").toBe("anna");
  expect(markWikiFounded(root, "diary", { folder: "anna", petname: "anna" }), "its person takes it up").toBe(true);
  expect(readRealmLabels(root).flatMap((label) => label.realms).find((realm) => realm.slug === "diary")?.owner).toBe(fresh);
});

test("P6 RED: a wiki shared by its maker runs under its id and lists once, whichever way the old label sorts", () => {
  for (const [old, now] of [["00000000-0000-4000-8000-000000000001", "7f000000-0000-4000-8000-000000000002"], ["ff000000-0000-4000-8000-000000000003", "7f000000-0000-4000-8000-000000000002"]] as const) {
    const root = shelf(), id = "id-3cuicohjdxum3s2xlxatbqwaia";
    writeFaceLabel({ relation: old, petname: "ana", handleIndex: 0 }, root);
    retireFaceLabels(root);
    writeFaceLabel({ relation: now, petname: "ana", handleIndex: 0 }, root);
    markFolder(root, { folder: "ana", petname: "ana", relation: now }, { id, word: "garden" });
    markWikiFounded(root, "garden", { folder: "ana", petname: "ana" });
    expect(runsUnder(root, "garden", "ana", "ben"), `old label ${old.slice(0, 2)}`).toBe(id);
    expect(handedWords(root).filter((one) => one.maker).map((one) => one.space), `old label ${old.slice(0, 2)}`).toEqual([id]);
  }
});
