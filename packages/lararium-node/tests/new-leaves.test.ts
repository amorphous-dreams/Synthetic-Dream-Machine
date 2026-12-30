/** new-leaves: a wiki folder laid while the house stands gets handed over once, as soon as it holds a file, and never before. */
import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { watchNewLeaves } from "../src/new-leaves.js";

let house: string, standing: { close(): void };
let came: string[] = [], wake: () => void = () => {};
const at = (rel: string): string => join(house, ...rel.split("/"));
const dir = (rel: string): void => { mkdirSync(at(rel), { recursive: true }); };
const put = (rel: string): void => { mkdirSync(dirname(at(rel)), { recursive: true }); writeFileSync(at(rel), "title: x\n\nbody\n"); };
const comes = async (n: number): Promise<string[]> => { while (came.length < n) await new Promise<void>((done) => { wake = done; }); return came; };

beforeEach(() => {
  house = mkdtempSync(join(tmpdir(), "lar-new-leaves-"));
  came = [];
  for (const rel of ["faces/ahi/wikis/daemon", "faces/ahi/wikis/stood", "faces/other/wikis", "realms/garden/wikis/garden"]) put(`${rel}/a.tid`);
  const boot = new Set([at("faces/ahi/wikis/stood"), at("realms/garden/wikis/garden")]);
  standing = watchNewLeaves({
    houseRoot: house, face: "ahi", known: (leaf) => boot.has(leaf.dir), log: () => {},
    left: (dir) => { boot.delete(dir); came.push(`left ${dir.slice(house.length + 1)}`); wake(); },
    arrived: (leaf) => { came.push(`${leaf.owner}:${leaf.pet}/${leaf.slug}${leaf.malformed ? " malformed" : ""}`); wake(); },
  });
});
afterEach(() => { standing.close(); rmSync(house, { recursive: true, force: true }); });

test("a folder laid with its files, one moved in whole, and one in a realm nobody had yet each arrive once; CONTROL: what the boot read stays quiet", async () => {
  expect(came).toEqual([]);
  put("faces/ahi/wikis/plot/deep/one.tid");
  await comes(1);
  put("away/two.tid");
  renameSync(at("away"), at("faces/ahi/wikis/moved"));
  await comes(2);
  put("realms/orchard/wikis/orchard/three.tid");
  await comes(3);
  put("faces/ahi/wikis/plot/four.tid");
  put("faces/ahi/wikis/stood/five.tid");
  put("faces/ahi/wikis/last/six.tid");
  expect(await comes(4)).toEqual(["face:ahi/plot", "face:ahi/moved", "realm:orchard/orchard", "face:ahi/last"]);
});

test("an empty folder waits for its first file, under the name a person gives it; hidden files declare nothing", async () => {
  dir("faces/ahi/wikis/untitled-folder");
  put("faces/ahi/wikis/untitled-folder/.hidden");
  renameSync(at("faces/ahi/wikis/untitled-folder"), at("faces/ahi/wikis/seeds"));
  put("faces/ahi/wikis/Not A Name/one.tid");
  await comes(1);
  put("faces/ahi/wikis/seeds/one.tid");
  expect(await comes(2)).toEqual(["face:ahi/Not A Name malformed", "face:ahi/seeds"]);
});

test("a folder set aside leaves its name free: what comes to stand there arrives as new, whether the boot or a person laid the first", async () => {
  renameSync(at("faces/ahi/wikis/stood"), at("faces/ahi/wikis/stood.retired-0a1b"));
  expect(await comes(1)).toEqual(["left faces/ahi/wikis/stood"]);
  put("faces/ahi/wikis/stood/fresh.tid");
  await comes(2);
  renameSync(at("faces/ahi/wikis/stood"), at("away"));
  await comes(3);
  renameSync(at("away"), at("faces/ahi/wikis/stood"));
  expect(await comes(4)).toEqual(["left faces/ahi/wikis/stood", "face:ahi/stood", "left faces/ahi/wikis/stood", "face:ahi/stood"]);
});

test("a folder replaced in one breath reads as another folder: the old one left, the new one arrives", async () => {
  rmSync(at("faces/ahi/wikis/stood"), { recursive: true });
  put("faces/ahi/wikis/stood/backup.tid");
  expect(await comes(2)).toEqual(["left faces/ahi/wikis/stood", "face:ahi/stood"]);
});

test("a whole shelf replaced in one breath gets heard again, with every folder on it", async () => {
  renameSync(at("faces/ahi/wikis"), at("old"));
  put("faces/ahi/wikis/stood/backup.tid");
  expect(await comes(2)).toEqual(["left faces/ahi/wikis/stood", "face:ahi/stood"]);
  put("faces/ahi/wikis/later/one.tid");
  expect((await comes(3))[2]).toBe("face:ahi/later");
});
