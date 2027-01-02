/**
 * A PAGE A FACE WRITES INTO A HOUSE WIKI REACHES THAT FACE'S OWN FOLDER. The wiki `lararium` takes its canon from the checkout, and each
 * face holds a working layer of its own over it: `faces/<pet>/wikis/lararium/`. The pour reads that folder as that layer and makes no wiki of it.
 */
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

const PETS = ["ana", "ben"] as const, WIKI = "lararium";
const PAGE = `lar://${WIKI}/ha.ka.ba/notes/hearth`, FILE = "hearth.tid";

let two: TwoFaces;
beforeAll(async () => {
  two = await standTwoFaces();
  await vi.waitFor(() => expect([...two.vessel.composedOrdinals()].sort()).toEqual([0, 1]), { timeout: 60_000 });
});
afterAll(async () => { await two?.close(); });

const folderOf = (face: number): string => join(two.root, "faces", PETS[face]!, "wikis", WIKI);
/** Every file under a folder, a git tree left out. */
const filesUnder = (dir: string): string[] => !existsSync(dir) ? [] : readdirSync(dir, { withFileTypes: true }).filter((e) => e.name !== ".git")
  .flatMap((e) => e.isDirectory() ? filesUnder(join(dir, e.name)) : [join(dir, e.name)]);
const pages = (dir: string): string[] => filesUnder(dir).filter((path) => path.endsWith(`/${FILE}`));
const words = (face: number): string => `what ${PETS[face]} sees in the hearth`;
const reads = (face: number): Promise<string> => two.call({ title: PAGE }, "get", face);
/** How many wikis of its own a face lists. */
const wikisOf = async (face: number): Promise<number> => {
  const said = await two.place("list-wikis", { face });
  expect(said).toContain('"status":"done"');
  return new Set(said.match(/lar:\/\/\/ha\.ka\.ba\/bags\/id-[a-z2-7]+/g) ?? []).size;
};

describe("a page in a house wiki", () => {
  test("each face's page lands in a file of its own, and no shared folder holds either", async () => {
    for (const face of [0, 1]) {
      await two.wear(1 - face);
      expect(await two.call({ title: PAGE, text: words(face), create: true }, "put", face), `put h${face}`).toContain('"status":"done"');
    }
    for (const face of [0, 1]) {
      await vi.waitFor(() => expect(pages(folderOf(face)), `the folder of h${face}`).toHaveLength(1), { timeout: 60_000 });
      const file = readFileSync(pages(folderOf(face))[0]!, "utf8");
      expect(file).toContain(words(face));
      expect(file).not.toContain(words(1 - face));
    }
    expect(pages(two.root).filter((path) => ![0, 1].some((face) => path.startsWith(folderOf(face)))), "no other folder holds the page").toEqual([]);
  });

  test("an edit by hand in that folder reaches its face, and no other", async () => {
    const file = pages(folderOf(0))[0]!;
    writeFileSync(file, readFileSync(file, "utf8").replace(words(0), "ana wrote this by hand"));
    await vi.waitFor(async () => expect(await reads(0)).toContain("ana wrote this by hand"), { timeout: 60_000 });
    expect(await reads(1)).toContain(words(1));
  });

  test("a house founded again reads both pages back from their files, and makes no wiki of the folder", async () => {
    expect(await two.place("init-wiki", { face: 0, slug: "garden" })).toContain('"status":"minted"');
    expect(await two.call({ title: "lar://garden/ha.ka.ba/rose", text: "a rose", create: true }, "put", 0)).toContain('"status":"done"');
    const before = [await wikisOf(0), await wikisOf(1)];
    expect(before, "ana lists the garden she made").toEqual([1, 0]);
    await vi.waitFor(() => expect(filesUnder(two.root).some((path) => path.endsWith("/rose.tid"))).toBe(true), { timeout: 60_000 });
    await two.refound();
    await vi.waitFor(async () => expect(await reads(0)).toContain("ana wrote this by hand"), { timeout: 60_000 });
    await vi.waitFor(async () => expect(await reads(1)).toContain(words(1)), { timeout: 60_000 });
    for (const face of [0, 1]) {
      expect(pages(folderOf(face)), `the folder of h${face}`).toHaveLength(1);
      expect(await reads(face), "the page rests in the house wiki's own working layer").toContain(`lar:///ha.ka.ba/wikis/${WIKI}/working`);
    }
    expect([await wikisOf(0), await wikisOf(1)], "the pour makes no wiki of a house wiki's folder").toEqual(before);
  });
});
