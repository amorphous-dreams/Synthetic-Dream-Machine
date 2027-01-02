/**
 * A PAGE ANY FACE WRITES IN A SHARED WIKI REACHES ITS FILE. One face holds a wiki's folder and writes it: the maker, or, where the
 * realm's label names no founder, the first face worn. A page another face lands there reaches the folder while the holder's
 * engine of that wiki rests. While the holder's key stands locked the page waits in the house, and its file lands as that face unlocks.
 */
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

const ANA = 0, BEN = 1, PETS = ["ana", "ben"] as const;
const LIBRARY = "realms/library/wikis/library", GARDEN = "realms/garden/wikis/garden";

let two: TwoFaces;
const done = async (asked: Promise<string>): Promise<string> => { const said = await asked; expect(said, said.slice(0, 600)).toContain('"status":"done"'); return said; };
const reads = (face: number, page: string, words: string): Promise<void> =>
  vi.waitFor(async () => expect(await two.call({ title: page }, "get", face), `${PETS[face]} reads ${page}`).toContain(words), { timeout: 60_000 });
const writes = (face: number, page: string, text: string): Promise<string> => done(two.call({ title: page, text, create: true }, "put", face));
/** A face's own key, read off a wiki it lists. */
const keyOf = async (face: number, slug: string): Promise<string> => /"maker":"([^"]+)"/.exec(await two.place("share-list", { face, slug }))?.[1] ?? "";
/** The running house shares a realm's wikis among its faces as it starts; this rig leaves that step to its caller. */
const land = async (keys: readonly string[], household: readonly string[] = []): Promise<void> => {
  expect(await two.place("share-apply", { faces: [ANA, BEN].map((handleIndex) => ({ handleIndex, petname: PETS[handleIndex], key: keys[handleIndex] })), household })).toContain('"pending":0');
};
const shareLibrary = async (): Promise<void> => {
  await land([await keyOf(ANA, "library"), await keyOf(BEN, "library")], ["library"]);
  for (const face of [ANA, BEN]) await reads(face, "lar://library/ha.ka.ba/old", "an old book");
};
/** The house stands again: every wiki's engine rests until somebody asks for it, and ben gets worn. */
const allRest = async (): Promise<void> => { await two.restand(); await two.vessel.poolSettled(); await two.wear(BEN); };

const filesUnder = (dir: string): string[] => !existsSync(dir) ? [] : readdirSync(dir, { withFileTypes: true }).filter((e) => e.name !== ".git")
  .flatMap((e) => e.isDirectory() ? filesUnder(join(dir, e.name)) : [join(dir, e.name)]);
/** One file in the whole house holds the page, in that folder, with those words. */
const lands = async (folder: string, leaf: string, words: string): Promise<void> => {
  const at = join(two.root, folder, "ha.ka.ba", "notes", `${leaf}.tid`);
  await vi.waitFor(() => expect(filesUnder(two.root).filter((path) => path.endsWith(`/${leaf}.tid`)), `one file holds ${leaf}`).toEqual([at]), { timeout: 40_000 });
  expect(readFileSync(at, "utf8")).toContain(words);
};

beforeAll(async () => {
  two = await standTwoFaces();
  const old = join(two.root, LIBRARY, "ha.ka.ba", "old.tid");
  mkdirSync(dirname(old), { recursive: true });
  writeFileSync(old, "title: lar:///ha.ka.ba/old\ntype: text/vnd.tiddlywiki\n\nan old book\n");
  await two.refound();
  await shareLibrary();
});
afterAll(async () => { await two?.close(); });

test("a realm nobody founded: ben's page lands in the folder ana's face claimed, her engine of it at rest", async () => {
  await allRest();
  await writes(BEN, "lar://library/ha.ka.ba/notes/shelf", "ben puts a book on the shelf");
  await lands(LIBRARY, "shelf", "ben puts a book on the shelf");
});

test("a garden ana made and shares: ben's page lands in her folder, her engine of it at rest", async () => {
  await done(two.place("init-wiki", { face: BEN, slug: "shed" }));
  const keys = [await keyOf(ANA, "library"), await keyOf(BEN, "shed")];
  await two.wear(ANA);
  expect(await two.place("init-wiki", { face: ANA, slug: "garden" })).toContain("minted");
  await writes(ANA, "lar://garden/ha.ka.ba/notes/rose", "a rose of ana");
  await done(two.place("share-set", { face: ANA, slug: "garden", kind: "wiki", owner: keys[ANA], read: keys[BEN], write: keys[BEN], handle: "garden" }));
  await land(keys, ["library"]);
  await reads(BEN, "lar://garden/ha.ka.ba/notes/rose", "a rose of ana");
  await lands(GARDEN, "rose", "a rose of ana");
  await allRest();
  await writes(BEN, "lar://garden/ha.ka.ba/notes/tulip", "ben plants a tulip");
  await lands(GARDEN, "tulip", "ben plants a tulip");
});

test("ana's key locked: ben reads his page at once, and its file lands as ana unlocks", async () => {
  await two.dropKey(ANA);
  await vi.waitFor(() => expect(two.vessel.composedOrdinals()).not.toContain(ANA), { timeout: 60_000 });
  await writes(BEN, "lar://garden/ha.ka.ba/notes/fern", "ben plants a fern while ana sleeps");
  await reads(BEN, "lar://garden/ha.ka.ba/notes/fern", "ben plants a fern while ana sleeps");
  // ONE FACE WRITES A FOLDER, so nobody writes ana's for her: the page waits in the house, and her light brings it out.
  await two.openKeys();
  expect(await two.vessel.lightFace(ANA)).toBe("lit");
  await lands(GARDEN, "fern", "ben plants a fern while ana sleeps");
});

test("a house founded again reads ben's page back for both faces", async () => {
  await two.refound();
  await shareLibrary();
  for (const face of [ANA, BEN]) await reads(face, "lar://library/ha.ka.ba/notes/shelf", "ben puts a book on the shelf");
});
